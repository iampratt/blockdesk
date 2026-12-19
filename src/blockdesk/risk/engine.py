from __future__ import annotations

from contextlib import closing
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from pydantic import BaseModel, Field

from blockdesk.core.models import OrderRequest, OrderSide, Position
from blockdesk.risk.audit import SqliteAuditLog


class RiskConfig(BaseModel):
    max_risk_per_trade_pct: float = Field(default=0.01, gt=0, le=0.05)
    max_daily_loss_pct: float = Field(default=0.03, gt=0, le=0.20)
    max_drawdown_pct: float = Field(default=0.15, gt=0, le=0.50)
    max_open_positions: int = Field(default=5, ge=1)
    max_exposure_per_symbol_pct: float = Field(default=0.25, gt=0, le=1.0)
    max_orders_per_minute: int = Field(default=10, ge=1)
    max_bar_age_seconds: float = Field(default=120.0, gt=0)
    max_order_notional: float = Field(default=1_000_000.0, gt=0)


class RiskDecision(BaseModel):
    allowed: bool
    reason: str
    is_risk_reducing: bool = False
    estimated_risk_pct: float | None = None
    estimated_notional: float | None = None


class RiskEngine:
    """Mandatory pre-trade RiskEngine with persisted breaker state and hash-chained audit."""

    def __init__(self, config: RiskConfig, db_path: str | Path = "state/blockdesk.sqlite") -> None:
        self.config = config
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.audit = SqliteAuditLog(self.db_path)
        self._order_timestamps: list[datetime] = []
        self._init_state_table()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.execute("PRAGMA journal_mode=WAL;")
        return conn

    def _init_state_table(self) -> None:
        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS risk_state (
                        id INTEGER PRIMARY KEY CHECK (id = 1),
                        day_key TEXT NOT NULL,
                        day_start_equity REAL NOT NULL,
                        high_water_mark REAL NOT NULL,
                        breaker_tripped INTEGER NOT NULL DEFAULT 0,
                        breaker_reason TEXT
                    )
                    """
                )

    def _load_state(self) -> tuple[str, float, float, bool, str | None] | None:
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT day_key, day_start_equity, high_water_mark, breaker_tripped, breaker_reason FROM risk_state WHERE id = 1"
            ).fetchone()
        if not row:
            return None
        return row[0], float(row[1]), float(row[2]), bool(row[3]), row[4]

    def _save_state(
        self, day_key: str, day_start_equity: float, high_water_mark: float, tripped: bool, reason: str | None
    ) -> None:
        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    INSERT INTO risk_state (id, day_key, day_start_equity, high_water_mark, breaker_tripped, breaker_reason)
                    VALUES (1, ?, ?, ?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET
                        day_key=excluded.day_key,
                        day_start_equity=excluded.day_start_equity,
                        high_water_mark=excluded.high_water_mark,
                        breaker_tripped=excluded.breaker_tripped,
                        breaker_reason=excluded.breaker_reason
                    """,
                    (day_key, day_start_equity, high_water_mark, int(tripped), reason),
                )

    def update_equity(self, equity: float, now: datetime | None = None) -> None:
        ts = now or datetime.now(timezone.utc)
        day_key = ts.strftime("%Y-%m-%d")
        state = self._load_state()
        if state is None:
            self._save_state(day_key, equity, equity, False, None)
            return

        prev_day, day_start, hwm, tripped, reason = state
        if day_key != prev_day:
            # New trading day resets daily loss baseline, but NEVER auto-resets a max-drawdown breaker
            day_start = equity
            if reason and "daily_loss" in reason:
                tripped = False
                reason = None

        hwm = max(hwm, equity)
        if day_start > 0 and (day_start - equity) / day_start >= self.config.max_daily_loss_pct:
            tripped = True
            reason = f"daily_loss_limit_breached:{(day_start - equity) / day_start:.4f}"
            self.audit.append("circuit_breaker", {"reason": reason, "equity": equity}, ts=ts)
        elif hwm > 0 and (hwm - equity) / hwm >= self.config.max_drawdown_pct:
            tripped = True
            reason = f"max_drawdown_breached:{(hwm - equity) / hwm:.4f}"
            self.audit.append("circuit_breaker", {"reason": reason, "equity": equity}, ts=ts)

        self._save_state(day_key, day_start, hwm, tripped, reason)

    @staticmethod
    def _is_risk_reducing(order: OrderRequest, open_positions: dict[str, Position]) -> bool:
        pos = open_positions.get(order.symbol)
        if pos is None or pos.quantity == 0:
            return False
        if pos.quantity > 0 and order.side == OrderSide.SELL and order.quantity <= abs(pos.quantity):
            return True
        if pos.quantity < 0 and order.side == OrderSide.BUY and order.quantity <= abs(pos.quantity):
            return True
        return False

    def evaluate(
        self,
        order: OrderRequest,
        equity: float,
        last_price: float | None,
        bar_age_seconds: float,
        open_positions: dict[str, Position],
        now: datetime | None = None,
    ) -> RiskDecision:
        ts = now or datetime.now(timezone.utc)
        reducing = self._is_risk_reducing(order, open_positions)

        # Fail-closed pricing check (even for entries; exits still allowed if price unavailable on market orders? keep strict except market close)
        if reducing:
            decision = RiskDecision(
                allowed=True,
                reason="allowed:risk_reducing_order",
                is_risk_reducing=True,
            )
            self.audit.append("risk_allow", {"order_key": order.idempotency_key, "reason": decision.reason}, ts=ts)
            return decision

        if last_price is None or last_price <= 0:
            return self._reject(order, "missing_price_fail_closed", ts)

        if bar_age_seconds > self.config.max_bar_age_seconds:
            return self._reject(order, f"stale_data:{bar_age_seconds:.1f}s", ts)

        state = self._load_state()
        if state is not None and state[3]:
            return self._reject(order, f"breaker_tripped:{state[4]}", ts)

        # Rate limit check
        recent = [t for t in self._order_timestamps if (ts - t).total_seconds() < 60.0]
        if len(recent) >= self.config.max_orders_per_minute:
            return self._reject(order, "max_orders_per_minute", ts)
        self._order_timestamps = recent + [ts]

        ref_price = order.limit_price or last_price
        notional = order.quantity * ref_price
        if notional > self.config.max_order_notional:
            return self._reject(order, f"max_order_notional:{notional:.2f}", ts)

        if equity <= 0:
            return self._reject(order, "non_positive_equity", ts)

        if order.symbol not in open_positions and len([p for p in open_positions.values() if p.quantity != 0]) >= self.config.max_open_positions:
            return self._reject(order, "max_open_positions", ts)

        exposure_pct = notional / equity
        if exposure_pct > self.config.max_exposure_per_symbol_pct:
            return self._reject(order, f"max_exposure_per_symbol:{exposure_pct:.4f}", ts)

        est_risk_pct = None
        if order.stop_loss is not None:
            risk_per_unit = abs(ref_price - order.stop_loss)
            est_risk_pct = (risk_per_unit * order.quantity) / equity
            if est_risk_pct > self.config.max_risk_per_trade_pct:
                return self._reject(order, f"max_risk_per_trade:{est_risk_pct:.4f}", ts)

        decision = RiskDecision(
            allowed=True,
            reason="allowed",
            is_risk_reducing=False,
            estimated_risk_pct=est_risk_pct,
            estimated_notional=notional,
        )
        self.audit.append(
            "risk_allow",
            {"order_key": order.idempotency_key, "notional": notional, "risk_pct": est_risk_pct},
            ts=ts,
        )
        return decision

    def _reject(self, order: OrderRequest, reason: str, ts: datetime) -> RiskDecision:
        self.audit.append(
            "risk_reject",
            {"order_key": order.idempotency_key, "symbol": order.symbol, "reason": reason},
            ts=ts,
        )
        return RiskDecision(allowed=False, reason=reason, is_risk_reducing=False)

    def reset_breaker(self, reason: str = "manual_reset", now: datetime | None = None) -> None:
        ts = now or datetime.now(timezone.utc)
        state = self._load_state()
        if state is None:
            return
        day_key, day_start, hwm, _, _ = state
        self._save_state(day_key, day_start, hwm, False, None)
        self.audit.append("breaker_reset", {"reason": reason}, ts=ts)
