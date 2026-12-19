from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path

from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import Market, Position
from blockdesk.oms.reconcile import reconcile_positions
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.risk.stress import run_stress_test


def test_reconcile_passes_on_match_and_trips_breaker_on_mismatch(tmp_path: Path) -> None:
    broker = PaperBroker(initial_cash=100_000.0, default_market=Market.INDIA)
    broker.connect()
    broker._positions["NSE:INFY"] = Position(symbol="NSE:INFY", market=Market.INDIA, quantity=10.0, avg_price=1500.0)

    risk = RiskEngine(RiskConfig(), db_path=tmp_path / "state.sqlite")
    risk.update_equity(100_000.0, now=datetime(2026, 12, 19, 10, 0, tzinfo=timezone.utc))

    ok = reconcile_positions(
        expected={"NSE:INFY": Position(symbol="NSE:INFY", market=Market.INDIA, quantity=10.0, avg_price=1500.0)},
        broker=broker,
        risk_engine=risk,
    )
    assert ok.matched is True
    assert not ok.mismatches

    bad = reconcile_positions(
        expected={"NSE:INFY": Position(symbol="NSE:INFY", market=Market.INDIA, quantity=5.0, avg_price=1500.0)},
        broker=broker,
        risk_engine=risk,
    )
    assert bad.matched is False
    assert "NSE:INFY" in bad.mismatches[0]
    state = risk._load_state()
    assert state is not None and state[3] is True  # breaker tripped!


def test_stress_test_zero_side_effect_shocks() -> None:
    pos = {"NSE:RELIANCE": Position(symbol="NSE:RELIANCE", market=Market.INDIA, quantity=10.0, avg_price=3000.0)}
    prices = {"NSE:RELIANCE": 3000.0}
    res = run_stress_test(positions=pos, prices=prices, equity=100_000.0, shocks=(-0.10, -0.20))
    assert res["shocks"][-10.0]["pnl_impact"] == -3000.0
    assert res["shocks"][-20.0]["pnl_impact"] == -6000.0
    assert res["shocks"][-20.0]["equity_after"] == 94_000.0
    # Zero side effect on input positions
    assert pos["NSE:RELIANCE"].quantity == 10.0
