from __future__ import annotations

import uuid
from datetime import datetime, timezone
from enum import Enum
from typing import Any

from blockdesk.brokers.base import BrokerAdapter
from blockdesk.core.models import OrderRequest, OrderSide, OrderStatus, OrderType
from blockdesk.risk.engine import RiskEngine


class KillSwitchAction(str, Enum):
    FREEZE = "freeze"
    CLOSE = "close"


def execute_kill_switch(
    broker: BrokerAdapter,
    risk_engine: RiskEngine,
    action: KillSwitchAction = KillSwitchAction.CLOSE,
    reason: str = "manual_kill_switch",
    now: datetime | None = None,
) -> dict[str, Any]:
    """Cancel all open orders, freeze or close positions, trip persisted breaker, and audit."""
    ts = now or datetime.now(timezone.utc)
    cancelled = 0
    for order in broker.orders():
        if order.status in (OrderStatus.OPEN, OrderStatus.SUBMITTED):
            broker.cancel_order(order.order_id)
            cancelled += 1

    closed = 0
    if action == KillSwitchAction.CLOSE:
        for sym, pos in list(broker.positions().items()):
            if abs(pos.quantity) <= 1e-12:
                continue
            close_side = OrderSide.SELL if pos.quantity > 0 else OrderSide.BUY
            broker.place_order(
                OrderRequest(
                    idempotency_key=f"kill-{uuid.uuid4().hex[:8]}-{sym}",
                    symbol=sym,
                    market=pos.market,
                    side=close_side,
                    order_type=OrderType.MARKET,
                    quantity=abs(pos.quantity),
                    strategy_id="kill_switch",
                    metadata={"reason": reason},
                )
            )
            closed += 1

    # Trip persistent circuit breaker so no new entries can fire even after restart
    state = risk_engine._load_state()
    day_key = ts.strftime("%Y-%m-%d")
    if state is None:
        risk_engine._save_state(day_key, 1.0, 1.0, True, f"kill_switch:{reason}")
    else:
        _, day_start, hwm, _, _ = state
        risk_engine._save_state(day_key, day_start, hwm, True, f"kill_switch:{reason}")

    summary = {
        "action": action.value,
        "reason": reason,
        "cancelled_orders": cancelled,
        "closed_positions": closed,
        "breaker_tripped": True,
        "timestamp": ts.isoformat(),
    }
    risk_engine.audit.append("kill_switch", summary, ts=ts)
    return summary
