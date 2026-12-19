from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import typer

from blockdesk.backtest.engine import check_lookahead, run_backtest, walk_forward_split
from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import Market
from blockdesk.data.store import MarketDataStore
from blockdesk.journal.store import TradeJournal
from blockdesk.oms.kill_switch import KillSwitchAction, execute_kill_switch
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.risk.live_gate import GateGChecklist, LiveGateError, assert_live_allowed
from blockdesk.risk.meter import RiskMeterInput, RiskPreset, recommend_risk_pct
from blockdesk.risk.stress import run_stress_test
from blockdesk.strategies.samples import build_strategy, list_strategies

app = typer.Typer(name="bd", help="blockdesk multi-market trading suite CLI", no_args_is_help=True)
data_app = typer.Typer(help="Market data commands")
risk_app = typer.Typer(help="Risk engine and Risk Meter commands")
backtest_app = typer.Typer(help="Backtest and walk-forward commands")
strategies_app = typer.Typer(help="Strategy registry commands")
live_app = typer.Typer(help="Gated live trading commands")
paper_app = typer.Typer(help="Paper trading commands")
journal_app = typer.Typer(help="Trade journal commands")

app.add_typer(data_app, name="data")
app.add_typer(risk_app, name="risk")
app.add_typer(backtest_app, name="backtest")
app.add_typer(strategies_app, name="strategies")
app.add_typer(live_app, name="live")
app.add_typer(paper_app, name="paper")
app.add_typer(journal_app, name="journal")


def _emit(payload: dict | list, as_json: bool) -> None:
    if as_json:
        typer.echo(json.dumps(payload, indent=2, default=str))
    else:
        typer.echo(json.dumps(payload, indent=2, default=str))


def _demo_bars(n: int = 180) -> pd.DataFrame:
    rng = np.random.default_rng(7)
    times = pd.date_range("2026-01-05 09:15", periods=n, freq="5min", tz="UTC")
    base = 500.0 + np.cumsum(rng.normal(0.05, 0.9, size=n))
    if n >= 50:
        base[40:50] += np.linspace(0, 15.0, 10)
    if n >= 90:
        base[80:90] -= np.linspace(0, 12.0, 10)
    opens = base
    closes = base + rng.normal(0.0, 0.5, size=n)
    highs = np.maximum(opens, closes) + np.abs(rng.normal(0.3, 0.2, size=n))
    lows = np.minimum(opens, closes) - np.abs(rng.normal(0.3, 0.2, size=n))
    vol = rng.integers(500, 5000, size=n).astype(float)
    return pd.DataFrame(
        {"time": times, "open": opens, "high": highs, "low": lows, "close": closes, "volume": vol}
    )


@app.command()
def doctor(json_out: bool = typer.Option(False, "--json", help="Emit JSON output")) -> None:
    """Check runtime environment, live-gate flag, data store, and risk defaults."""
    live_flag = os.environ.get("LIVE_ENABLED", "false").lower() == "true"
    payload = {
        "python_version": sys.version.split()[0],
        "mode_default": "backtest",
        "live_enabled_env": live_flag,
        "checks": {
            "python_312_plus": sys.version_info >= (3, 12),
            "data_dir_exists": Path("data").exists(),
            "state_dir_exists": Path("state").exists(),
            "live_safety_default_off": not live_flag,
        },
        "disclaimer": "Trading has risk of loss. This software gives no financial advice.",
    }
    _emit(payload, json_out)


@data_app.command("list")
def data_list(json_out: bool = typer.Option(False, "--json")) -> None:
    store = MarketDataStore("data")
    _emit(store.list_datasets(), json_out)


@risk_app.command("show")
def risk_show(json_out: bool = typer.Option(False, "--json")) -> None:
    _emit(RiskConfig().model_dump(), json_out)


@risk_app.command("meter")
def risk_meter(
    preset: RiskPreset = typer.Option(RiskPreset.BALANCED, "--preset"),
    wins: int = typer.Option(0, "--wins"),
    losses: int = typer.Option(0, "--losses"),
    payoff: float = typer.Option(1.5, "--payoff"),
    current_dd: float = typer.Option(0.0, "--drawdown"),
    max_risk: float = typer.Option(0.01, "--max-risk"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    rec = recommend_risk_pct(
        RiskMeterInput(
            preset=preset,
            max_risk_per_trade_pct=max_risk,
            current_drawdown_pct=current_dd,
            wins=wins,
            losses=losses,
            payoff_ratio=payoff,
        )
    )
    _emit(rec.model_dump(), json_out)


@risk_app.command("audit-verify")
def risk_audit_verify(json_out: bool = typer.Option(False, "--json")) -> None:
    """Verify tamper-evident hash chain of the SQLite risk audit log."""
    risk = RiskEngine(RiskConfig(), db_path="state/blockdesk.sqlite")
    valid = risk.audit.verify_chain()
    _emit({"audit_chain_valid": valid, "recent_rows": len(risk.audit.read_recent(limit=25))}, json_out)
    if not valid:
        raise typer.Exit(code=1)


@risk_app.command("stress")
def risk_stress(
    equity: float = typer.Option(100_000.0, "--equity"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    """Run zero-side-effect -10% / -20% stress shock summary."""
    _emit(run_stress_test(positions={}, prices={}, equity=equity), json_out)


@strategies_app.command("list")
def strategies_list(
    mode: str = typer.Option("all", "--mode"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    items = [s for s in list_strategies() if mode == "all" or s["mode"] == mode]
    _emit({"count": len(items), "strategies": items}, json_out)


@backtest_app.command("run")
def backtest_run(
    strategy: str = typer.Option("ema_trend_swing", "--strategy"),
    symbol: str = typer.Option("DEMO", "--symbol"),
    market: Market = typer.Option(Market.US, "--market"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    try:
        strat = build_strategy(strategy)
    except KeyError as exc:
        raise typer.BadParameter(str(exc)) from exc
    report = run_backtest(_demo_bars(), strat, symbol=symbol, market=market)
    _emit(report.model_dump(), json_out)


@backtest_app.command("lookahead")
def backtest_lookahead(
    strategy: str = typer.Option("ema_trend_swing", "--strategy"),
    symbol: str = typer.Option("DEMO", "--symbol"),
    market: Market = typer.Option(Market.US, "--market"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    try:
        strat = build_strategy(strategy)
    except KeyError as exc:
        raise typer.BadParameter(str(exc)) from exc
    res = check_lookahead(_demo_bars(120), strat, symbol=symbol, market=market)
    _emit(res, json_out)
    if not res.get("ok"):
        raise typer.Exit(code=1)


@backtest_app.command("walkforward")
def backtest_walkforward(
    strategy: str = typer.Option("ema_trend_swing", "--strategy"),
    symbol: str = typer.Option("DEMO", "--symbol"),
    market: Market = typer.Option(Market.US, "--market"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    try:
        strat = build_strategy(strategy)
    except KeyError as exc:
        raise typer.BadParameter(str(exc)) from exc
    res = walk_forward_split(_demo_bars(), strat, symbol=symbol, market=market)
    _emit({k: v.model_dump() for k, v in res.items()}, json_out)


@paper_app.command("status")
def paper_status(json_out: bool = typer.Option(False, "--json")) -> None:
    _emit({"mode": "paper", "status": "ready", "disclaimer": "Simulated fills; no real money at risk."}, json_out)


@live_app.command("start")
def live_start(
    strategy: str = typer.Option(..., "--strategy"),
    config_path: str = typer.Option("", "--config"),
    signature: str = typer.Option("", "--signature"),
    confirm: str = typer.Option("", "--confirm"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    gate = GateGChecklist(strategy_id=strategy)
    try:
        assert_live_allowed(
            gate=gate,
            config_path=config_path or None,
            config_signature=signature or None,
            signing_secret=os.environ.get("BLOCKDESK_SIGNING_SECRET"),
            confirmation_text=confirm or None,
        )
    except LiveGateError as exc:
        _emit({"allowed": False, "reason": str(exc)}, json_out)
        raise typer.Exit(code=2)
    _emit({"allowed": True, "strategy": strategy, "mode": "live"}, json_out)


@app.command("kill")
def kill(
    action: KillSwitchAction = typer.Option(KillSwitchAction.CLOSE, "--action"),
    reason: str = typer.Option("cli_kill_switch", "--reason"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    """Emergency kill switch: cancel open orders, freeze/close positions, trip breaker."""
    broker = PaperBroker()
    broker.connect()
    risk = RiskEngine(RiskConfig(), db_path="state/blockdesk.sqlite")
    summary = execute_kill_switch(broker=broker, risk_engine=risk, action=action, reason=reason)
    _emit(summary, json_out)


@journal_app.command("export")
def journal_export(
    out: str = typer.Option("state/journal_export.csv", "--out"),
    market: str = typer.Option("", "--market"),
    json_out: bool = typer.Option(False, "--json"),
) -> None:
    journal = TradeJournal("state/journal.sqlite")
    path = journal.export_csv(out, market=market or None)
    _emit({"exported": str(path)}, json_out)
