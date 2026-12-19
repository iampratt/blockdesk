from __future__ import annotations

import hmac
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from typer.testing import CliRunner

from blockdesk.brokers.paper import PaperBroker
from blockdesk.cli import app
from blockdesk.core.models import Bar, DataSourceTier, Market, OrderRequest, OrderSide, OrderType
from blockdesk.journal.store import JournalEntry, TradeJournal
from blockdesk.oms.kill_switch import KillSwitchAction, execute_kill_switch
from blockdesk.risk.decay import StrategyExpectation, check_strategy_decay
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.risk.live_gate import GateGChecklist, LiveGateError, assert_live_allowed, sign_config_digest
from blockdesk.scanner.engine import ScanRule, run_scan


def test_live_gate_refuses_unless_every_condition_met(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    cfg_file = tmp_path / "config.yaml"
    cfg_file.write_text("mode: live\nmax_risk_per_trade_pct: 0.01\n", encoding="utf-8")
    secret = "test-signing-key-32-chars-minimum!!"
    good_sig = sign_config_digest(cfg_file, secret)

    # 1) Missing LIVE_ENABLED env
    monkeypatch.delenv("LIVE_ENABLED", raising=False)
    gate = GateGChecklist(
        strategy_id="ema_swing",
        net_of_cost_backtest_passed=True,
        walkforward_oos_passed=True,
        paper_trading_days=25,
        user_approved=True,
    )
    with pytest.raises(LiveGateError, match="LIVE_ENABLED"):
        assert_live_allowed(gate, cfg_file, good_sig, secret, confirmation_text="CONFIRM LIVE")

    # 2) Bad signature
    monkeypatch.setenv("LIVE_ENABLED", "true")
    with pytest.raises(LiveGateError, match="signature"):
        assert_live_allowed(gate, cfg_file, "bad-sig", secret, confirmation_text="CONFIRM LIVE")

    # 3) Insufficient paper trading days (< 20)
    short_gate = gate.model_copy(update={"paper_trading_days": 5})
    with pytest.raises(LiveGateError, match="20"):
        assert_live_allowed(short_gate, cfg_file, good_sig, secret, confirmation_text="CONFIRM LIVE")

    # 4) Missing typed confirmation
    with pytest.raises(LiveGateError, match="confirmation"):
        assert_live_allowed(gate, cfg_file, good_sig, secret, confirmation_text="yes")

    # 5) All conditions met -> allowed!
    assert_live_allowed(gate, cfg_file, good_sig, secret, confirmation_text="CONFIRM LIVE")


def test_kill_switch_cancels_orders_freezes_or_closes_and_trips_breaker(tmp_path: Path) -> None:
    broker = PaperBroker(initial_cash=100_000.0, default_market=Market.US)
    broker.connect()
    ts = datetime(2026, 12, 19, 10, 0, tzinfo=timezone.utc)
    broker.on_bar(
        Bar(symbol="AAPL", market=Market.US, timeframe="1m", time=ts, open=100, high=101, low=99, close=100, volume=1000)
    )
    # One open position + one resting limit order
    broker.place_order(
        OrderRequest(idempotency_key="open-1", symbol="AAPL", market=Market.US, side=OrderSide.BUY, order_type=OrderType.MARKET, quantity=10)
    )
    broker.place_order(
        OrderRequest(idempotency_key="rest-1", symbol="AAPL", market=Market.US, side=OrderSide.BUY, order_type=OrderType.LIMIT, quantity=5, limit_price=90.0)
    )
    risk = RiskEngine(RiskConfig(), db_path=tmp_path / "state.sqlite")
    risk.update_equity(broker.equity(), now=ts)

    result = execute_kill_switch(broker=broker, risk_engine=risk, action=KillSwitchAction.CLOSE, reason="test_kill", now=ts)
    assert result["cancelled_orders"] == 1
    assert result["closed_positions"] == 1
    assert len(broker.positions()) == 0
    # Breaker must now block new entries!
    blocked = risk.evaluate(
        order=OrderRequest(idempotency_key="after-kill", symbol="AAPL", market=Market.US, side=OrderSide.BUY, order_type=OrderType.MARKET, quantity=1),
        equity=broker.equity(),
        last_price=100.0,
        bar_age_seconds=1.0,
        open_positions={},
        now=ts,
    )
    assert not blocked.allowed
    assert "breaker_tripped" in blocked.reason


def test_strategy_decay_monitor_sizes_down_or_pauses() -> None:
    exp = StrategyExpectation(expected_expectancy_r=0.30, expectancy_floor_r=-0.05, max_expected_drawdown_pct=0.08)
    ok = check_strategy_decay(exp, live_expectancy_r=0.20, live_drawdown_pct=0.03)
    assert ok.action == "continue"

    sd = check_strategy_decay(exp, live_expectancy_r=-0.10, live_drawdown_pct=0.04)
    assert sd.action == "size_down"
    assert sd.size_multiplier < 1.0
    assert sd.auto_reenable is False

    paused = check_strategy_decay(exp, live_expectancy_r=-0.20, live_drawdown_pct=0.10)
    assert paused.action == "pause"
    assert paused.size_multiplier == 0.0
    assert paused.auto_reenable is False


def test_scanner_piped_rules_and_journal_export(tmp_path: Path) -> None:
    times = pd.date_range("2026-01-01 09:15", periods=40, freq="5min", tz="UTC")
    base = np.linspace(100.0, 110.0, 40)
    vol = np.array([1000.0] * 39 + [4500.0])  # volume spike on last bar
    df = pd.DataFrame(
        {"time": times, "open": base - 0.3, "high": base + 0.5, "low": base - 0.4, "close": base + 0.2, "volume": vol}
    )
    matches = run_scan(
        universe={"INFY": df, "BLOCKED": df},
        rules=[ScanRule.ABOVE_VWAP, ScanRule.VOLUME_SPIKE],
        blacklist={"BLOCKED"},
    )
    assert len(matches) == 1
    assert matches[0].symbol == "INFY"
    assert len(matches[0].reasons) == 2

    journal = TradeJournal(tmp_path / "journal.sqlite")
    journal.record(
        JournalEntry(
            symbol="INFY",
            market="india",
            setup_tag="smc_ob_retest",
            r_multiple=1.8,
            net_pnl=1800.0,
            notes="clean London KZ retest",
        )
    )
    csv_path = tmp_path / "export.csv"
    journal.export_csv(csv_path)
    assert csv_path.exists()
    assert "smc_ob_retest" in csv_path.read_text(encoding="utf-8")


def test_bd_cli_json_outputs(tmp_path: Path) -> None:
    runner = CliRunner()
    r_doctor = runner.invoke(app, ["doctor", "--json"])
    assert r_doctor.exit_code == 0
    payload = json.loads(r_doctor.stdout)
    assert "python_version" in payload
    assert "checks" in payload

    r_meter = runner.invoke(app, ["risk", "meter", "--preset", "balanced", "--wins", "40", "--losses", "20", "--json"])
    assert r_meter.exit_code == 0
    mp = json.loads(r_meter.stdout)
    assert mp["advice_only"] is True
    assert mp["recommended_high_pct"] <= mp["hard_cap_pct"]

    r_live = runner.invoke(app, ["live", "start", "--strategy", "ema_swing", "--json"])
    assert r_live.exit_code != 0  # MUST fail closed without Gate G!
