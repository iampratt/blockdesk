from __future__ import annotations

from contextlib import closing
import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


class SqliteAuditLog:
    """Append-only, hash-chained SQLite audit log (tamper-evident)."""

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.execute("PRAGMA journal_mode=WAL;")
        return conn

    def _init_schema(self) -> None:
        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS audit_log (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        ts TEXT NOT NULL,
                        event_type TEXT NOT NULL,
                        payload_json TEXT NOT NULL,
                        prev_hash TEXT NOT NULL,
                        entry_hash TEXT NOT NULL
                    )
                    """
                )
                conn.execute(
                    """
                    CREATE TRIGGER IF NOT EXISTS audit_no_update
                    BEFORE UPDATE ON audit_log
                    BEGIN
                        SELECT RAISE(ABORT, 'audit_log is append-only');
                    END;
                    """
                )
                conn.execute(
                    """
                    CREATE TRIGGER IF NOT EXISTS audit_no_delete
                    BEFORE DELETE ON audit_log
                    BEGIN
                        SELECT RAISE(ABORT, 'audit_log is append-only');
                    END;
                    """
                )

    @staticmethod
    def _compute_hash(ts: str, event_type: str, payload_json: str, prev_hash: str) -> str:
        raw = f"{ts}|{event_type}|{payload_json}|{prev_hash}".encode("utf-8")
        return hashlib.sha256(raw).hexdigest()

    def append(
        self,
        event_type: str,
        payload: dict[str, Any],
        ts: datetime | None = None,
    ) -> str:
        ts_str = (ts or datetime.now(timezone.utc)).isoformat()
        payload_json = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
        with closing(self._connect()) as conn:
            with conn:
                row = conn.execute(
                    "SELECT entry_hash FROM audit_log ORDER BY id DESC LIMIT 1"
                ).fetchone()
                prev_hash = row[0] if row else "GENESIS"
                entry_hash = self._compute_hash(ts_str, event_type, payload_json, prev_hash)
                conn.execute(
                    "INSERT INTO audit_log (ts, event_type, payload_json, prev_hash, entry_hash) VALUES (?, ?, ?, ?, ?)",
                    (ts_str, event_type, payload_json, prev_hash, entry_hash),
                )
                return entry_hash

    def verify_chain(self) -> bool:
        expected_prev = "GENESIS"
        with closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT ts, event_type, payload_json, prev_hash, entry_hash FROM audit_log ORDER BY id ASC"
            ).fetchall()
        for ts, event_type, payload_json, prev_hash, entry_hash in rows:
            if prev_hash != expected_prev:
                return False
            recomputed = self._compute_hash(ts, event_type, payload_json, prev_hash)
            if recomputed != entry_hash:
                return False
            expected_prev = entry_hash
        return True

    def read_recent(self, limit: int = 50) -> list[dict[str, Any]]:
        with closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT id, ts, event_type, payload_json, entry_hash FROM audit_log ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [
            {
                "id": r[0],
                "ts": r[1],
                "event_type": r[2],
                "payload": json.loads(r[3]),
                "entry_hash": r[4],
            }
            for r in rows
        ]
