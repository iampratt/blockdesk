from __future__ import annotations

import hmac
import io
import csv
import os
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from blockdesk.ai.advisor import advise_on_risk_digest
from blockdesk.backtest.engine import check_lookahead, run_backtest, walk_forward_split
from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import (
    Bar,
    CostModel,
    DataSourceTier,
    Market,
    OrderRequest,
    OrderSide,
    OrderType,
)
from blockdesk.data.live import (
    DEFAULT_SYMBOLS,
    infer_market,
    load_bars,
    normalize_timeframe,
    round_for_price,
)
from blockdesk.data.store import MarketDataStore
from blockdesk.journal.store import JournalEntry, TradeJournal
from blockdesk.oms.kill_switch import KillSwitchAction, execute_kill_switch
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.risk.meter import RiskMeterInput, recommend_risk_pct
from blockdesk.risk.stress import run_stress_test
from blockdesk.scanner.engine import ScanRule, run_scan
from blockdesk.signals.indicators import ema, vwap
from blockdesk.signals.smc import detect_smc
from blockdesk.strategies.samples import (
    STRATEGY_ALIASES,
    STRATEGY_REGISTRY,
    build_strategy,
    list_strategies,
)

STATE_DB = Path("state/blockdesk.sqlite")
JOURNAL_DB = Path("state/journal.sqlite")
DATA_DIR = Path("data")

_DEFAULT_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]


def _configured_cors_origins() -> list[str]:
    raw = os.environ.get("BLOCKDESK_CORS_ORIGINS", "").strip()
    if not raw:
        return list(_DEFAULT_ORIGINS)
    return [o.strip() for o in raw.split(",") if o.strip()]


app = FastAPI(title="blockdesk API", version="0.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_configured_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def _security_headers(request: Any, call_next: Any) -> Any:
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response

_broker = PaperBroker(initial_cash=1_000_000.0, default_market=Market.INDIA)
_broker.connect()
_risk = RiskEngine(RiskConfig(), db_path=STATE_DB)
_journal = TradeJournal(JOURNAL_DB)
_store = MarketDataStore(DATA_DIR)

# Per-symbol last ingested bar metadata (no synthetic bar injection on POST /api/orders)
_LAST_BAR_META: dict[str, tuple[datetime, DataSourceTier]] = {}
# Lightweight sliding-window API rate limiter for POST /api/orders
_ORDER_RATE_WINDOW: deque[float] = deque()
_MAX_API_ORDERS_PER_MINUTE = int(os.environ.get("BLOCKDESK_MAX_API_ORDERS_PER_MIN", "20"))
# Idempotency cache mirroring broker order dedupe
_ORDER_IDEMPOTENCY_CACHE: dict[str, dict[str, Any]] = {}


def require_api_auth(
    x_api_key: str | None = Header(default=None),
    authorization: str | None = Header(default=None),
) -> None:
    """Enforce optional bearer/API-key auth on mutating endpoints whenever BLOCKDESK_API_TOKEN is set."""
    expected = os.environ.get("BLOCKDESK_API_TOKEN", "").strip()
    if not expected:
        return
    provided = x_api_key
    if not provided and authorization and authorization.lower().startswith("bearer "):
        provided = authorization[7:].strip()
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Unauthorized: invalid or missing API token.")


def _ingest_last_bar(symbol: str, market: Market, timeframe: str, df: pd.DataFrame, tier: DataSourceTier) -> tuple[datetime, float]:
    last = df.iloc[-1]
    ts = pd.Timestamp(last["time"]).to_pydatetime()
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    _broker.on_bar(
        Bar(
            symbol=symbol,
            market=market,
            timeframe=timeframe,
            time=ts,
            open=float(last["open"]),
            high=float(last["high"]),
            low=float(last["low"]),
            close=float(last["close"]),
            volume=float(last["volume"]),
            data_source_tier=tier,
        )
    )
    _LAST_BAR_META[symbol] = (ts, tier)
    age_sec = max(0.0, (datetime.now(timezone.utc) - ts).total_seconds())
    return ts, round(age_sec, 1)


class CostOverride(BaseModel):
    brokerage_bps: float | None = Field(default=None, ge=0, le=500)
    brokerage_flat: float | None = Field(default=None, ge=0, le=1000)
    exchange_fee_bps: float | None = Field(default=None, ge=0, le=500)
    tax_bps: float | None = Field(default=None, ge=0, le=500)
    slippage_bps: float | None = Field(default=None, ge=0, le=500)


class BacktestReq(BaseModel):
    symbol: str = "NSE:NIFTY"
    strategy: str = "smc_ob_retest"
    timeframe: str = "5m"
    source: str = "auto"
    cost_override: CostOverride | None = None


class LookaheadReq(BaseModel):
    symbol: str = "NSE:NIFTY"
    strategy: str = "smc_ob_retest"
    timeframe: str = "5m"
    source: str = "demo"


class ManualOrderReq(BaseModel):
    idempotency_key: str | None = Field(default=None, min_length=1, max_length=128)
    symbol: str = Field(min_length=1, max_length=32)
    side: OrderSide
    order_type: OrderType = OrderType.MARKET
    quantity: float = Field(gt=0)
    limit_price: float | None = Field(default=None, gt=0)
    stop_loss: float | None = Field(default=None, gt=0)
    take_profit: float | None = Field(default=None, gt=0)
    dry_run: bool = False


class KillReq(BaseModel):
    action: KillSwitchAction = KillSwitchAction.CLOSE
    reason: str = "web_kill_switch"


class StateSyncPayload(BaseModel):
    watchlist: list[str] | None = None
    alerts: list[dict[str, Any]] | None = None
    prefs: dict[str, Any] | None = None


class AlertNotifyReq(BaseModel):
    symbol: str
    message: str
    price: float | None = None
    direction: str = "cross"


@app.get("/api/health")
def health() -> dict[str, Any]:
    token_set = bool(os.environ.get("BLOCKDESK_API_TOKEN", "").strip())
    return {
        "status": "ok",
        "version": "0.2.0",
        "mode": "paper",
        "live_enabled": False,
        "auth_enabled": token_set,
        "strategies_count": len(STRATEGY_REGISTRY),
        "audit_chain_valid": _risk.audit.verify_chain(),
        "server_time_utc": datetime.now(timezone.utc).isoformat(),
        "disclaimer": "Trading has risk of loss. This software gives no financial advice. Past results do not show future results.",
    }


@app.get("/api/strategies")
def strategies() -> dict[str, Any]:
    return {
        "strategies": list_strategies(),
        "aliases": STRATEGY_ALIASES,
    }


@app.get("/api/strategies/search")
def strategies_search(
    q: str = Query(default=""),
    mode: str = Query(default="all"),
) -> dict[str, Any]:
    ql = q.strip().lower()
    ml = mode.strip().lower()
    items = [
        s for s in list_strategies()
        if (ml in ("", "all") or s["mode"].lower() == ml)
        and (not ql or ql in s["id"].lower() or ql in s["name"].lower() or ql in s["mode"].lower())
    ]
    return {"count": len(items), "strategies": items}


@app.get("/api/chart/{symbol:path}")
def chart_data(
    symbol: str,
    timeframe: str = Query(default="5m"),
    source: str = Query(default="auto"),
    swing_length: int = Query(default=4, ge=2, le=20),
    bars: int = Query(default=160, ge=30, le=500),
) -> dict[str, Any]:
    try:
        tf = normalize_timeframe(timeframe)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        market, df, tier, is_synthetic = load_bars(
            symbol, timeframe=tf, n=bars, source=source, store=_store
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Feed error for {symbol}: {exc}") from exc

    last_ts, bar_age = _ingest_last_bar(symbol, market, tf, df, tier)
    ema20 = ema(df, length=20)
    vw = vwap(df)
    zones = detect_smc(df, swing_length=swing_length, timeframe=tf)

    candles = [
        {
            "time": int(pd.Timestamp(row["time"]).timestamp()),
            "open": round_for_price(float(row["open"])),
            "high": round_for_price(float(row["high"])),
            "low": round_for_price(float(row["low"])),
            "close": round_for_price(float(row["close"])),
            "volume": round(float(row["volume"]), 2),
            "ema20": round_for_price(float(ema20.iloc[i])),
            "vwap": round_for_price(float(vw.iloc[i])),
        }
        for i, row in df.iterrows()
    ]
    smc_payload = [
        {
            "zone_type": z.zone_type,
            "direction": z.direction,
            "bottom": round_for_price(z.bottom),
            "top": round_for_price(z.top),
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
        "timeframe": tf,
        "data_source_tier": tier.value,
        "is_synthetic_orderflow": is_synthetic,
        "last_bar_time": last_ts.isoformat(),
        "bar_age_seconds": bar_age,
        "candles": candles,
        "smc_zones": smc_payload,
    }


@app.get("/api/symbols")
def symbols() -> list[dict[str, str]]:
    return [{"symbol": s, "market": m.value} for s, (m, _, _) in DEFAULT_SYMBOLS.items()]


@app.get("/api/catalog/summary")
def catalog_summary() -> dict[str, Any]:
    by_market: dict[str, int] = {}
    for _, (m, _, _) in DEFAULT_SYMBOLS.items():
        by_market[m.value] = by_market.get(m.value, 0) + 1
    return {
        "api_symbols_count": len(DEFAULT_SYMBOLS),
        "api_symbols_by_market": by_market,
        "executable_strategies_count": len(STRATEGY_REGISTRY),
        "broker_sections": ["equities", "etfs", "crypto", "options_chain", "mutual_funds", "ipos", "bonds_sgb", "commodities_fx"],
    }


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


@app.post("/api/risk/reset-breaker", dependencies=[Depends(require_api_auth)])
def risk_reset() -> dict[str, Any]:
    _risk.reset_breaker(reason="web_manual_reset")
    return {"reset": True}


@app.get("/api/scanner")
def scanner(
    timeframe: str = Query(default="5m"),
    source: str = Query(default="auto"),
) -> list[dict[str, Any]]:
    try:
        tf = normalize_timeframe(timeframe)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    universe: dict[str, pd.DataFrame] = {}
    tiers: dict[str, str] = {}
    for sym in DEFAULT_SYMBOLS:
        _, df, tier, _ = load_bars(sym, timeframe=tf, n=120, source=source, store=_store)
        universe[sym] = df
        tiers[sym] = tier.value
    matches = run_scan(universe=universe, rules=[ScanRule.ABOVE_VWAP])
    return [
        {
            "symbol": m.symbol,
            "market": infer_market(m.symbol).value,
            "data_source_tier": tiers.get(m.symbol, DataSourceTier.RESEARCH_ONLY.value),
            "last_close": round_for_price(m.last_close),
            "score": m.score,
            "reasons": m.reasons,
        }
        for m in matches
    ]


def _resolve_cost_model(market: Market, override: CostOverride | None) -> CostModel:
    base = CostModel.for_market(market)
    if override is None:
        return base
    return CostModel(
        brokerage_bps=base.brokerage_bps if override.brokerage_bps is None else override.brokerage_bps,
        brokerage_flat=base.brokerage_flat if override.brokerage_flat is None else override.brokerage_flat,
        exchange_fee_bps=base.exchange_fee_bps if override.exchange_fee_bps is None else override.exchange_fee_bps,
        tax_bps=base.tax_bps if override.tax_bps is None else override.tax_bps,
        slippage_bps=base.slippage_bps if override.slippage_bps is None else override.slippage_bps,
    )


@app.get("/api/backtest/fees")
def backtest_fees() -> dict[str, Any]:
    return {m.value: CostModel.for_market(m).model_dump() for m in Market}


@app.get("/api/risk/audit/verify")
def risk_audit_verify() -> dict[str, Any]:
    valid = _risk.audit.verify_chain()
    recent = _risk.audit.read_recent(limit=25)
    return {
        "valid": valid,
        "recent_count": len(recent),
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/backtest")
def backtest(req: BacktestReq) -> dict[str, Any]:
    try:
        tf = normalize_timeframe(req.timeframe)
        strat_full = build_strategy(req.strategy)
        strat_wf = build_strategy(req.strategy)
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    market, df, tier, is_synthetic = load_bars(
        req.symbol, timeframe=tf, n=180, source=req.source, store=_store
    )
    cost_model = _resolve_cost_model(market, req.cost_override)
    rep = run_backtest(
        df, strat_full, symbol=req.symbol, market=market, timeframe=tf, cost_model=cost_model
    )
    wf = walk_forward_split(
        df, strat_wf, symbol=req.symbol, market=market, timeframe=tf, cost_model=cost_model
    )
    return {
        "data_source_tier": tier.value,
        "is_synthetic_orderflow": is_synthetic,
        "cost_model": cost_model.model_dump(),
        "full": rep.model_dump(),
        "in_sample": wf["in_sample"].model_dump(),
        "out_of_sample": wf["out_of_sample"].model_dump(),
    }


@app.post("/api/backtest/lookahead")
def backtest_lookahead(req: LookaheadReq) -> dict[str, Any]:
    try:
        tf = normalize_timeframe(req.timeframe)
        strat = build_strategy(req.strategy)
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    market, df, tier, _ = load_bars(req.symbol, timeframe=tf, n=120, source=req.source, store=_store)
    result = check_lookahead(df, strat, symbol=req.symbol, market=market, timeframe=tf)
    result["data_source_tier"] = tier.value
    return result


@app.post("/api/orders", dependencies=[Depends(require_api_auth)])
def place_order(req: ManualOrderReq) -> dict[str, Any]:
    # Sliding-window API rate limit (bypassed for dry-run previews)
    now_mono = time.monotonic()
    if not req.dry_run:
        while _ORDER_RATE_WINDOW and now_mono - _ORDER_RATE_WINDOW[0] > 60.0:
            _ORDER_RATE_WINDOW.popleft()
        if len(_ORDER_RATE_WINDOW) >= _MAX_API_ORDERS_PER_MINUTE:
            raise HTTPException(status_code=429, detail="API order rate limit exceeded (try again in 60s).")
        _ORDER_RATE_WINDOW.append(now_mono)

    # Deduplicate retried client idempotency keys
    if req.idempotency_key and req.idempotency_key in _ORDER_IDEMPOTENCY_CACHE and not req.dry_run:
        cached = dict(_ORDER_IDEMPOTENCY_CACHE[req.idempotency_key])
        cached["deduplicated"] = True
        return cached

    # Fail-closed price & bar-age resolution (NEVER inject fake bars during order execution)
    last_px = _broker.last_price(req.symbol)
    meta = _LAST_BAR_META.get(req.symbol)
    market = infer_market(req.symbol)
    if last_px is None or meta is None:
        return {
            "allowed": False,
            "reason": "missing_market_price_load_chart_first",
            "bar_age_seconds": None,
            "data_source_tier": None,
            "dry_run": req.dry_run,
            "order": None,
        }

    bar_ts, tier = meta
    bar_age_seconds = max(0.0, (datetime.now(timezone.utc) - bar_ts).total_seconds())
    eq = _broker.equity()
    _risk.update_equity(eq)
    idem_key = req.idempotency_key or f"web-{int(datetime.now(timezone.utc).timestamp() * 1000)}"
    order_req = OrderRequest(
        idempotency_key=idem_key,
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
        bar_age_seconds=bar_age_seconds,
        open_positions=_broker.positions(),
    )
    if req.dry_run or not decision.allowed:
        return {
            "allowed": decision.allowed,
            "reason": decision.reason,
            "dry_run": req.dry_run,
            "bar_age_seconds": round(bar_age_seconds, 1),
            "data_source_tier": tier.value,
            "last_price": round_for_price(last_px),
            "estimated_risk_pct": decision.estimated_risk_pct,
            "estimated_notional": decision.estimated_notional,
            "order": None,
        }

    order = _broker.place_order(order_req)
    payload = {
        "allowed": True,
        "reason": decision.reason,
        "dry_run": False,
        "bar_age_seconds": round(bar_age_seconds, 1),
        "data_source_tier": tier.value,
        "last_price": round_for_price(last_px),
        "order": order.model_dump(),
    }
    if req.idempotency_key:
        _ORDER_IDEMPOTENCY_CACHE[req.idempotency_key] = payload
    return payload


@app.get("/api/risk/stress")
def risk_stress() -> dict[str, Any]:
    prices = {sym: _broker.last_price(sym) or p.avg_price for sym, p in _broker.positions().items()}
    return run_stress_test(
        positions=_broker.positions(),
        prices=prices,
        equity=_broker.equity(),
        shocks=(-0.10, -0.20),
    )


@app.get("/api/portfolio/positions")
def portfolio_positions() -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    total_unrealized = 0.0
    for sym, pos in _broker.positions().items():
        mark = _broker.last_price(sym) or pos.avg_price
        unreal = round((mark - pos.avg_price) * pos.quantity, 2)
        total_unrealized += unreal
        rows.append(
            {
                "symbol": sym,
                "market": pos.market.value,
                "quantity": pos.quantity,
                "avg_price": round_for_price(pos.avg_price),
                "mark_price": round_for_price(mark),
                "unrealized_pnl": unreal,
                "realized_pnl": round(pos.realized_pnl, 2),
            }
        )
    return {
        "count": len(rows),
        "total_unrealized_pnl": round(total_unrealized, 2),
        "equity": round(_broker.equity(), 2),
        "positions": rows,
    }


@app.get("/api/portfolio/summary")
def portfolio_summary() -> dict[str, Any]:
    state = _risk._load_state()
    prices = {sym: _broker.last_price(sym) or p.avg_price for sym, p in _broker.positions().items()}
    return {
        "balances": _broker.balances(),
        "open_positions_count": len(_broker.positions()),
        "breaker_tripped": bool(state[3]) if state else False,
        "audit_chain_valid": _risk.audit.verify_chain(),
        "stress": run_stress_test(_broker.positions(), prices, _broker.equity()),
    }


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


@app.post("/api/journal", dependencies=[Depends(require_api_auth)])
def journal_add(entry: JournalEntry) -> dict[str, Any]:
    row_id = _journal.record(entry)
    return {"id": row_id}


@app.delete("/api/journal/{entry_id}", dependencies=[Depends(require_api_auth)])
def journal_delete(entry_id: int) -> dict[str, Any]:
    deleted = _journal.delete_entry(entry_id)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"Journal entry {entry_id} not found.")
    return {"deleted": True, "id": entry_id}


@app.get("/api/state/sync")
def state_sync_get() -> dict[str, Any]:
    return {
        "watchlist": _journal.get_ui_state("watchlist", None),
        "alerts": _journal.get_ui_state("alerts", None),
        "prefs": _journal.get_ui_state("prefs", None),
        "storage": "sqlite",
    }


@app.put("/api/state/sync", dependencies=[Depends(require_api_auth)])
def state_sync_put(payload: StateSyncPayload) -> dict[str, Any]:
    updated: list[str] = []
    if payload.watchlist is not None:
        _journal.set_ui_state("watchlist", payload.watchlist)
        updated.append("watchlist")
    if payload.alerts is not None:
        _journal.set_ui_state("alerts", payload.alerts)
        updated.append("alerts")
    if payload.prefs is not None:
        _journal.set_ui_state("prefs", payload.prefs)
        updated.append("prefs")
    return {"ok": True, "updated": updated}


@app.post("/api/alerts/notify", dependencies=[Depends(require_api_auth)])
def alerts_notify(req: AlertNotifyReq) -> dict[str, Any]:
    """Optional server-side webhook dispatch (configured via BLOCKDESK_ALERT_WEBHOOK_URL)."""
    webhook_url = os.environ.get("BLOCKDESK_ALERT_WEBHOOK_URL", "").strip()
    if not webhook_url:
        return {
            "delivered": False,
            "channel": "none",
            "reason": "BLOCKDESK_ALERT_WEBHOOK_URL not configured (browser notifications active).",
        }
    try:
        res = httpx.post(
            webhook_url,
            json={
                "text": f"[blockdesk] {req.symbol} ({req.direction}): {req.message}"
                + (f" @ {req.price}" if req.price is not None else ""),
                "symbol": req.symbol,
                "price": req.price,
                "direction": req.direction,
                "ts": datetime.now(timezone.utc).isoformat(),
            },
            timeout=5.0,
        )
        res.raise_for_status()
        return {"delivered": True, "channel": "webhook", "status_code": res.status_code}
    except Exception as exc:
        return {"delivered": False, "channel": "webhook", "reason": str(exc)}


@app.get("/api/export/journal")
def export_journal(format: str = Query(default="csv")) -> Any:
    rows = _journal.list_entries()
    if format.lower() == "json":
        return JSONResponse({"entries": rows, "attribution": _journal.weekly_attribution()})
    buf = io.StringIO()
    cols = ["id", "ts", "symbol", "market", "setup_tag", "r_multiple", "net_pnl", "session", "notes"]
    writer = csv.DictWriter(buf, fieldnames=cols)
    writer.writeheader()
    writer.writerows(rows)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=blockdesk-journal.csv"},
    )


@app.get("/api/export/risk")
def export_risk() -> JSONResponse:
    state = _risk._load_state()
    return JSONResponse(
        {
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "config": _risk.config.model_dump(),
            "breaker_tripped": bool(state[3]) if state else False,
            "breaker_reason": state[4] if state else None,
            "high_water_mark": state[2] if state else _broker.equity(),
            "balances": _broker.balances(),
            "audit_chain_valid": _risk.audit.verify_chain(),
            "recent_audit": _risk.audit.read_recent(limit=50),
        }
    )


class AiAdviseReq(BaseModel):
    prompt: str = ""
    digest: dict[str, Any] = {}


@app.post("/api/ai/advise")
def ai_advise(req: AiAdviseReq) -> dict[str, Any]:
    return advise_on_risk_digest(digest=req.digest or {"mode": "paper"}, prompt=req.prompt).model_dump()


@app.post("/api/kill", dependencies=[Depends(require_api_auth)])
def kill_switch(req: KillReq) -> dict[str, Any]:
    return execute_kill_switch(broker=_broker, risk_engine=_risk, action=req.action, reason=req.reason)
