from __future__ import annotations

from contextlib import closing
import csv
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from pydantic import BaseModel, Field


class JournalEntry(BaseModel):
    symbol: str
    market: str
    setup_tag: str
    r_multiple: float
    net_pnl: float
    session: str = "regular"
    notes: str = ""
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class TradeJournal:
    """SQLite trade journal with setup attribution and per-market CSV export."""

    def __init__(self, db_path: str | Path = "state/journal.sqlite") -> None:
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
                    CREATE TABLE IF NOT EXISTS journal (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        ts TEXT NOT NULL,
                        symbol TEXT NOT NULL,
                        market TEXT NOT NULL,
                        setup_tag TEXT NOT NULL,
                        r_multiple REAL NOT NULL,
                        net_pnl REAL NOT NULL,
                        session TEXT NOT NULL,
                        notes TEXT NOT NULL
                    )
                    """
                )
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS ui_state (
                        key TEXT PRIMARY KEY,
                        value_json TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    )
                    """
                )

    def get_ui_state(self, key: str, default: object = None) -> object:
        with closing(self._connect()) as conn:
            row = conn.execute("SELECT value_json FROM ui_state WHERE key = ?", (key,)).fetchone()
        if not row:
            return default
        return json.loads(str(row[0]))

    def set_ui_state(self, key: str, value: object) -> None:
        now = datetime.now(timezone.utc).isoformat()
        payload = json.dumps(value)
        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    INSERT INTO ui_state (key, value_json, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(key) DO UPDATE SET
                        value_json = excluded.value_json,
                        updated_at = excluded.updated_at
                    """,
                    (key, payload, now),
                )

    def record(self, entry: JournalEntry) -> int:
        with closing(self._connect()) as conn:
            with conn:
                cur = conn.execute(
                    """
                    INSERT INTO journal (ts, symbol, market, setup_tag, r_multiple, net_pnl, session, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        entry.timestamp.isoformat(),
                        entry.symbol,
                        entry.market,
                        entry.setup_tag,
                        entry.r_multiple,
                        entry.net_pnl,
                        entry.session,
                        entry.notes,
                    ),
                )
                return int(cur.lastrowid or 0)

    def delete_entry(self, entry_id: int) -> bool:
        with closing(self._connect()) as conn:
            with conn:
                cur = conn.execute("DELETE FROM journal WHERE id = ?", (entry_id,))
                return cur.rowcount > 0

    def list_entries(self, market: str | None = None) -> list[dict[str, object]]:
        with closing(self._connect()) as conn:
            if market:
                rows = conn.execute(
                    "SELECT id, ts, symbol, market, setup_tag, r_multiple, net_pnl, session, notes FROM journal WHERE market = ? ORDER BY id DESC",
                    (market,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT id, ts, symbol, market, setup_tag, r_multiple, net_pnl, session, notes FROM journal ORDER BY id DESC"
                ).fetchall()
        cols = ["id", "ts", "symbol", "market", "setup_tag", "r_multiple", "net_pnl", "session", "notes"]
        return [dict(zip(cols, r)) for r in rows]

    def weekly_attribution(self) -> list[dict[str, object]]:
        with closing(self._connect()) as conn:
            rows = conn.execute(
                """
                SELECT setup_tag, COUNT(*) as trades, AVG(r_multiple) as avg_r, SUM(net_pnl) as total_pnl
                FROM journal
                GROUP BY setup_tag
                ORDER BY avg_r DESC
                """
            ).fetchall()
        return [
            {"setup_tag": r[0], "trades": r[1], "avg_r": round(float(r[2]), 3), "total_pnl": round(float(r[3]), 2)}
            for r in rows
        ]

    def export_csv(self, output_path: str | Path, market: str | None = None) -> Path:
        rows = self.list_entries(market=market)
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        fieldnames = ["id", "ts", "symbol", "market", "setup_tag", "r_multiple", "net_pnl", "session", "notes"]
        with out.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rows)
        return out
