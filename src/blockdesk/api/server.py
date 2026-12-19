from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from blockdesk.ai.advisor import advise_on_risk_digest
from blockdesk.backtest.engine import run_backtest, walk_forward_split
from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import Bar, Market, OrderRequest, OrderSide, OrderType
from blockdesk.journal.store import JournalEntry, TradeJournal
from blockdesk.oms.kill_switch import KillSwitchAction, execute_kill_switch
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.risk.meter import RiskMeterInput, RiskPreset, recommend_risk_pct
from blockdesk.scanner.engine import ScanRule, run_scan
from blockdesk.signals.indicators import ema, vwap
from blockdesk.signals.smc import detect_smc
from blockdesk.strategies.samples import (
    EmaTrendSwingStrategy,
    FvgFillStrategy,
    OpeningRangeBreakoutStrategy,
    SmcOrderBlockRetestStrategy,
    VwapMeanReversionStrategy,
)

STATE_DB = Path("state/blockdesk.sqlite")
JOURNAL_DB = Path("state/journal.sqlite")

app = FastAPI(title="blockdesk API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_broker = PaperBroker(initial_cash=1_000_000.0, default_market=Market.INDIA)
_broker.connect()
_risk = RiskEngine(RiskConfig(), db_path=STATE_DB)
_journal = TradeJournal(JOURNAL_DB)

_STRATEGIES = {
    "smc_ob_retest": SmcOrderBlockRetestStrategy,
    "fvg_fill": FvgFillStrategy,
    "orb": OpeningRangeBreakoutStrategy,
    "vwap_reversion": VwapMeanReversionStrategy,
    "ema_swing": EmaTrendSwingStrategy,
}

_SYMBOLS: dict[str, tuple[Market, float, int]] = {
    "NSE:NIFTY": (Market.INDIA, 24150.0, 11),
    "NSE:RELIANCE": (Market.INDIA, 2940.0, 17),
    "NSE:INFY": (Market.INDIA, 1890.0, 23),
    "US:AAPL": (Market.US, 238.0, 29),
    "US:NVDA": (Market.US, 142.0, 31),
    "CRYPTO:BTCUSDT": (Market.CRYPTO, 96400.0, 37),
}


def _generate_bars(symbol: str, n: int = 160) -> tuple[Market, pd.DataFrame]:
    market, start_px, seed = _SYMBOLS.get(symbol, (Market.INDIA, 1000.0, 41))
    rng = np.random.default_rng(seed)
    times = pd.date_range("2026-12-18 09:15", periods=n, freq="5min", tz="UTC")
    step = start_px * 0.0022
    base = start_px + np.cumsum(rng.normal(step * 0.04, step, size=n))
    if n >= 45:
        base[35:45] += np.linspace(0, step * 7.5, 10)
    if n >= 85:
        base[75:85] -= np.linspace(0, step * 6.5, 10)
    if n >= 128:
        base[115:128] += np.linspace(0, step * 9.0, 13)
    opens = base
    closes = base + rng.normal(0.0, step * 0.45, size=n)
    highs = np.maximum(opens, closes) + np.abs(rng.normal(step * 0.25, step * 0.2, size=n))
    lows = np.minimum(opens, closes) - np.abs(rng.normal(step * 0.25, step * 0.2, size=n))
    vol = rng.integers(800, 12000, size=n).astype(float)
    df = pd.DataFrame(
        {"time": times, "open": opens, "high": highs, "low": lows, "close": closes, "volume": vol}
    )
    last = df.iloc[-1]
    _broker.on_bar(
        Bar(
            symbol=symbol,
            market=market,
            timeframe="5m",
            time=last["time"].to_pydatetime(),
            open=float(last["open"]),
            high=float(last["high"]),
            low=float(last["low"]),
            close=float(last["close"]),
            volume=float(last["volume"]),
        )
    )
    return market, df


class BacktestReq(BaseModel):
    symbol: str = "NSE:NIFTY"
    strategy: str = "smc_ob_retest"


class ManualOrderReq(BaseModel):
    symbol: str
    side: OrderSide
    order_type: OrderType = OrderType.MARKET
    quantity: float
    limit_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None


class KillReq(BaseModel):
    action: KillSwitchAction = KillSwitchAction.CLOSE
    reason: str = "web_kill_switch"


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "mode": "paper",
        "live_enabled": False,
        "audit_chain_valid": _risk.audit.verify_chain(),
        "server_time_utc": datetime.now(timezone.utc).isoformat(),
        "disclaimer": "Trading has risk of loss. This software gives no financial advice. Past results do not show future results.",
    }


@app.get("/api/chart/{symbol:path}")
def chart_data(symbol: str, swing_length: int = 4) -> dict[str, Any]:
    market, df = _generate_bars(symbol, n=160)
    ema20 = ema(df, length=20)
    vw = vwap(df)
    zones = detect_smc(df, swing_length=swing_length, timeframe="5m")
    candles = [
        {
            "time": int(row["time"].timestamp()),
            "open": round(float(row["open"]), 2),
            "high": round(float(row["high"]), 2),
            "low": round(float(row["low"]), 2),
            "close": round(float(row["close"]), 2),
            "volume": round(float(row["volume"]), 2),
            "ema20": round(float(ema20.iloc[i]), 2),
            "vwap": round(float(vw.iloc[i]), 2),
        }
        for i, row in df.iterrows()
    ]
    smc_payload = [
        {
            "zone_type": z.zone_type,
            "direction": z.direction,
            "bottom": round(z.bottom, 2),
            "top": round(z.top, 2),
            "anchor_time": int(pd.Timestamp(z.anchor_time).timestamp()),
            "confirmed_at_time": int(pd.Timestamp(z.confirmed_at_time).timestamp()),
            "strength": z.strength,
            "mitigated": z.mitigated,
        }
        for z in zones[-40:]
    ]
    return {
        "symbol": symbol,
        "market": market.value,
        "timeframe": "5m",
        "data_source_tier": "exchange_public_demo",
        "is_synthetic_orderflow": True,
        "candles": candles,
        "smc_zones": smc_payload,
    }


@app.get("/api/symbols")
def symbols() -> list[dict[str, str]]:
    return [{"symbol": s, "market": m.value} for s, (m, _, _) in _SYMBOLS.items()]


@app.post("/api/risk/meter")
def risk_meter(inp: RiskMeterInput) -> dict[str, Any]:
    return recommend_risk_pct(inp).model_dump()


@app.get("/api/risk/status")
def risk_status() -> dict[str, Any]:
    state = _risk._load_state()
    return {
        "config": _risk.config.model_dump(),
        "breaker_tripped": bool(state[3]) if state else False,
        "breaker_reason": state[4] if state else None,
        "high_water_mark": state[2] if state else _broker.equity(),
        "balances": _broker.balances(),
        "audit_chain_valid": _risk.audit.verify_chain(),
        "recent_audit": _risk.audit.read_recent(limit=12),
    }


@app.post("/api/risk/reset-breaker")
def risk_reset() -> dict[str, Any]:
    _risk.reset_breaker(reason="web_manual_reset")
    return {"reset": True}


@app.get("/api/scanner")
def scanner() -> list[dict[str, Any]]:
    universe = {s: _generate_bars(s, n=120)[1] for s in _SYMBOLS}
    matches = run_scan(universe=universe, rules=[ScanRule.ABOVE_VWAP])
    return [
        {
            "symbol": m.symbol,
            "market": _SYMBOLS[m.symbol][0].value,
            "last_close": round(m.last_close, 2),
            "score": m.score,
            "reasons": m.reasons,
        }
        for m in matches
    ]


@app.post("/api/backtest")
def backtest(req: BacktestReq) -> dict[str, Any]:
    if req.strategy not in _STRATEGIES:
        raise HTTPException(status_code=400, detail=f"Unknown strategy '{req.strategy}'")
    market, df = _generate_bars(req.symbol, n=180)
    rep = run_backtest(df, _STRATEGIES[req.strategy](), symbol=req.symbol, market=market)
    wf = walk_forward_split(df, _STRATEGIES[req.strategy](), symbol=req.symbol, market=market)
    return {
        "full": rep.model_dump(),
        "in_sample": wf["in_sample"].model_dump(),
        "out_of_sample": wf["out_of_sample"].model_dump(),
    }


@app.post("/api/orders")
def place_order(req: ManualOrderReq) -> dict[str, Any]:
    market, _ = _generate_bars(req.symbol, n=60)
    last_px = _broker.last_price(req.symbol)
    eq = _broker.equity()
    _risk.update_equity(eq)
    order_req = OrderRequest(
        idempotency_key=f"web-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        symbol=req.symbol,
        market=market,
        side=req.side,
        order_type=req.order_type,
        quantity=req.quantity,
        limit_price=req.limit_price,
        stop_loss=req.stop_loss,
        take_profit=req.take_profit,
        strategy_id="manual_web",
    )
    decision = _risk.evaluate(
        order=order_req,
        equity=eq,
        last_price=last_px,
        bar_age_seconds=1.0,
        open_positions=_broker.positions(),
    )
    if not decision.allowed:
        return {"allowed": False, "reason": decision.reason, "order": None}
    order = _broker.place_order(order_req)
    return {"allowed": True, "reason": decision.reason, "order": order.model_dump()}


@app.get("/api/portfolio")
def portfolio() -> dict[str, Any]:
    return {
        "balances": _broker.balances(),
        "positions": [p.model_dump() for p in _broker.positions().values()],
        "orders": [o.model_dump() for o in reversed(_broker.orders()[-20:])],
        "fills": [f.model_dump() for f in reversed(_broker.fills()[-20:])],
    }


@app.get("/api/journal")
def journal_list() -> dict[str, Any]:
    return {"entries": _journal.list_entries(), "attribution": _journal.weekly_attribution()}


@app.post("/api/journal")
def journal_add(entry: JournalEntry) -> dict[str, Any]:
    row_id = _journal.record(entry)
    return {"id": row_id}


class AiAdviseReq(BaseModel):
    prompt: str = ""
    digest: dict[str, Any] = {}


@app.post("/api/ai/advise")
def ai_advise(req: AiAdviseReq) -> dict[str, Any]:
    return advise_on_risk_digest(digest=req.digest or {"mode": "paper"}, prompt=req.prompt).model_dump()


@app.post("/api/kill")
def kill_switch(req: KillReq) -> dict[str, Any]:
    return execute_kill_switch(broker=_broker, risk_engine=_risk, action=req.action, reason=req.reason)
