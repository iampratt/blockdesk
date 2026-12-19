from __future__ import annotations

from datetime import datetime, timezone

from pydantic import BaseModel

from blockdesk.brokers.base import BrokerAdapter
from blockdesk.core.models import Position
from blockdesk.risk.engine import RiskEngine


class ReconciliationReport(BaseModel):
    matched: bool
    mismatches: list[str]
    breaker_tripped: bool
    timestamp: str


def reconcile_positions(
    expected: dict[str, Position],
    broker: BrokerAdapter,
    risk_engine: RiskEngine,
    tolerance: float = 1e-6,
    now: datetime | None = None,
) -> ReconciliationReport:
    """Compare local positions with broker-reported positions.

    On ANY mismatch: trip persisted circuit breaker, audit, and return alert details.
    """
    ts = now or datetime.now(timezone.utc)
    actual = broker.positions()
    symbols = sorted(set(expected.keys()) | set(actual.keys()))
    mismatches: list[str] = []

    for sym in symbols:
        e_qty = expected[sym].quantity if sym in expected else 0.0
        a_qty = actual[sym].quantity if sym in actual else 0.0
        if abs(e_qty - a_qty) > tolerance:
            mismatches.append(f"{sym}: expected={e_qty}, broker={a_qty}")

    if mismatches:
        state = risk_engine._load_state()
        day_key = ts.strftime("%Y-%m-%d")
        reason = f"reconciliation_mismatch:{len(mismatches)}"
        if state is None:
            risk_engine._save_state(day_key, 1.0, 1.0, True, reason)
        else:
            _, day_start, hwm, _, _ = state
            risk_engine._save_state(day_key, day_start, hwm, True, reason)
        risk_engine.audit.append("reconciliation_mismatch", {"mismatches": mismatches}, ts=ts)
        return ReconciliationReport(
            matched=False,
            mismatches=mismatches,
            breaker_tripped=True,
            timestamp=ts.isoformat(),
        )

    risk_engine.audit.append("reconciliation_ok", {"symbols_checked": len(symbols)}, ts=ts)
    return ReconciliationReport(
        matched=True,
        mismatches=[],
        breaker_tripped=False,
        timestamp=ts.isoformat(),
    )
