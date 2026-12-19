from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

import pytest

from blockdesk.core.models import Market, Mode, OrderRequest, OrderSide, OrderType, Position
from blockdesk.risk.audit import SqliteAuditLog
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.risk.meter import RiskMeterInput, RiskPreset, recommend_risk_pct


def _now() -> datetime:
    return datetime(2026, 12, 19, 10, 0, tzinfo=timezone.utc)


def _buy_order(qty: float = 10.0, price: float | None = 100.0, stop: float | None = 95.0) -> OrderRequest:
    return OrderRequest(
        idempotency_key="ord-1",
        symbol="AAPL",
        market=Market.US,
        side=OrderSide.BUY,
        order_type=OrderType.LIMIT,
        quantity=qty,
        limit_price=price,
        stop_loss=stop,
        strategy_id="ob_retest",
    )


def test_risk_engine_rejects_missing_or_stale_price_fail_closed(tmp_path: Path) -> None:
    engine = RiskEngine(RiskConfig(max_risk_per_trade_pct=0.01), db_path=tmp_path / "state.sqlite")
    # Missing price
    decision = engine.evaluate(
        order=_buy_order(price=None),
        equity=100_000.0,
        last_price=None,
        bar_age_seconds=1.0,
        open_positions={},
        now=_now(),
    )
    assert not decision.allowed
    assert "missing_price" in decision.reason

    # Stale price
    decision = engine.evaluate(
        order=_buy_order(),
        equity=100_000.0,
        last_price=100.0,
        bar_age_seconds=999.0,
        open_positions={},
        now=_now(),
    )
    assert not decision.allowed
    assert "stale_data" in decision.reason


def test_risk_engine_rejects_excessive_risk_per_trade(tmp_path: Path) -> None:
    engine = RiskEngine(
        RiskConfig(max_risk_per_trade_pct=0.01, max_exposure_per_symbol_pct=0.50),
        db_path=tmp_path / "state.sqlite",
    )
    # 500 shares * $5 stop distance = $2,500 risk = 2.5% > 1%
    decision = engine.evaluate(
        order=_buy_order(qty=500.0, price=100.0, stop=95.0),
        equity=100_000.0,
        last_price=100.0,
        bar_age_seconds=2.0,
        open_positions={},
        now=_now(),
    )
    assert not decision.allowed
    assert "max_risk_per_trade" in decision.reason


def test_breaker_blocks_new_entries_but_allows_risk_reducing_exit(tmp_path: Path) -> None:
    db_path = tmp_path / "state.sqlite"
    engine = RiskEngine(RiskConfig(max_daily_loss_pct=0.03), db_path=db_path)
    engine.update_equity(100_000.0, now=_now())
    engine.update_equity(96_000.0, now=_now())  # -4% daily loss -> breaker trips!

    # New entry blocked
    entry = engine.evaluate(
        order=_buy_order(qty=10.0),
        equity=96_000.0,
        last_price=100.0,
        bar_age_seconds=1.0,
        open_positions={},
        now=_now(),
    )
    assert not entry.allowed
    assert "daily_loss" in entry.reason

    # Restart simulation: new RiskEngine instance loads persisted tripped breaker!
    restarted = RiskEngine(RiskConfig(max_daily_loss_pct=0.03), db_path=db_path)
    entry_after_restart = restarted.evaluate(
        order=_buy_order(qty=10.0),
        equity=96_000.0,
        last_price=100.0,
        bar_age_seconds=1.0,
        open_positions={},
        now=_now(),
    )
    assert not entry_after_restart.allowed

    # Risk-reducing SELL to close existing long position MUST pass!
    close_order = OrderRequest(
        idempotency_key="close-1",
        symbol="AAPL",
        market=Market.US,
        side=OrderSide.SELL,
        order_type=OrderType.MARKET,
        quantity=10.0,
        strategy_id="ob_retest",
    )
    exit_decision = restarted.evaluate(
        order=close_order,
        equity=96_000.0,
        last_price=100.0,
        bar_age_seconds=1.0,
        open_positions={"AAPL": Position(symbol="AAPL", market=Market.US, quantity=10.0, avg_price=100.0)},
        now=_now(),
    )
    assert exit_decision.allowed
    assert "risk_reducing" in exit_decision.reason


def test_audit_log_hash_chain_detects_tampering(tmp_path: Path) -> None:
    db_path = tmp_path / "audit.sqlite"
    audit = SqliteAuditLog(db_path)
    audit.append("signal", {"symbol": "INFY", "dir": "long"})
    audit.append("risk_reject", {"reason": "max_daily_loss"})
    assert audit.verify_chain()

    # Tamper directly with SQLite row (bypassing Python API)
    import sqlite3

    conn = sqlite3.connect(db_path)
    conn.execute("DROP TRIGGER IF EXISTS audit_no_update")
    conn.execute("UPDATE audit_log SET payload_json = '{\"tampered\":true}' WHERE id = 1")
    conn.commit()
    conn.close()
    assert not audit.verify_chain()


def test_bayesian_kelly_and_risk_meter_never_exceed_hard_cap() -> None:
    # Cold start (0 trades) -> recommends 0% (paper/floor only)
    cold = recommend_risk_pct(
        RiskMeterInput(
            preset=RiskPreset.AGGRESSIVE,
            max_risk_per_trade_pct=0.015,
            max_drawdown_cap_pct=0.10,
            current_drawdown_pct=0.0,
            wins=0,
            losses=0,
            payoff_ratio=1.5,
            volatility_percentile=0.5,
        )
    )
    assert cold.recommended_high_pct == 0.0
    assert cold.n_eff == 0

    # Proven strong strategy + aggressive preset -> STILL hard-capped by config ceiling!
    strong = recommend_risk_pct(
        RiskMeterInput(
            preset=RiskPreset.AGGRESSIVE,
            max_risk_per_trade_pct=0.01,
            max_drawdown_cap_pct=0.15,
            current_drawdown_pct=0.0,
            wins=120,
            losses=60,
            payoff_ratio=2.0,
            volatility_percentile=0.3,
        )
    )
    assert 0.0 < strong.recommended_low_pct <= strong.recommended_high_pct <= 0.01
    assert 0.0 <= strong.ruin_probability <= 1.0

    # Drawdown taper shrinks recommendation monotonically
    in_dd = recommend_risk_pct(
        RiskMeterInput(
            preset=RiskPreset.AGGRESSIVE,
            max_risk_per_trade_pct=0.01,
            max_drawdown_cap_pct=0.15,
            current_drawdown_pct=0.08,
            wins=120,
            losses=60,
            payoff_ratio=2.0,
            volatility_percentile=0.3,
        )
    )
    assert in_dd.recommended_high_pct < strong.recommended_high_pct
