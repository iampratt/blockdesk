from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

import blockdesk.api.server as server
from blockdesk.core.models import CostModel, DataSourceTier, GttOrder, GttType, Market, OrderSide
from blockdesk.data.live import generate_demo_bars, round_for_price
from blockdesk.data.store import resample_ohlcv
from blockdesk.strategies.samples import STRATEGY_REGISTRY, build_strategy

client = TestClient(server.app)


def test_health_and_mode_are_paper_default() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["mode"] == "paper"
    assert data["live_enabled"] is False
    assert data["audit_chain_valid"] is True
    assert data["strategies_count"] == 18


def test_chart_returns_candles_dynamic_precision_and_timeframe() -> None:
    res = client.get("/api/chart/CRYPTO:DOGEUSDT?timeframe=15m&source=demo&bars=120")
    assert res.status_code == 200
    data = res.json()
    assert data["timeframe"] == "15m"
    assert data["data_source_tier"] == DataSourceTier.RESEARCH_ONLY.value
    assert data["is_synthetic_orderflow"] is True
    assert len(data["candles"]) == 120
    # Sub-dollar prices keep 4-decimal precision (not collapsed to 0.31)
    sample_close = data["candles"][-1]["close"]
    assert sample_close == round_for_price(sample_close)
    assert isinstance(data["smc_zones"], list)


def test_chart_rejects_invalid_timeframe() -> None:
    res = client.get("/api/chart/NSE:NIFTY?timeframe=7m&source=demo")
    assert res.status_code == 400


def test_all_18_strategies_registered_and_backtestable() -> None:
    resp = client.get("/api/strategies")
    assert resp.status_code == 200
    sids = [s["id"] for s in resp.json()["strategies"]]
    assert len(sids) == 18
    assert set(sids) == set(STRATEGY_REGISTRY.keys())

    # Backtest a newly added strategy with custom fee/slippage override
    bt = client.post(
        "/api/backtest",
        json={
            "symbol": "US:SPY",
            "strategy": "donchian_turtle",
            "timeframe": "1D",
            "source": "demo",
            "cost_override": {"brokerage_bps": 1.0, "slippage_bps": 3.0},
        },
    )
    assert bt.status_code == 200
    body = bt.json()
    assert body["cost_model"]["brokerage_bps"] == 1.0
    assert body["cost_model"]["slippage_bps"] == 3.0
    assert "full" in body and "out_of_sample" in body


def test_unknown_strategy_returns_400() -> None:
    bt = client.post("/api/backtest", json={"symbol": "NSE:NIFTY", "strategy": "not_a_strategy", "source": "demo"})
    assert bt.status_code == 400


def test_lookahead_check_endpoint_passes_for_causal_strategy() -> None:
    res = client.post(
        "/api/backtest/lookahead",
        json={"symbol": "NSE:NIFTY", "strategy": "ema_trend_swing", "timeframe": "5m", "source": "demo"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert body["mismatches"] == 0


def test_orders_fail_closed_when_price_missing_and_support_dry_run_and_idempotency() -> None:
    server._LAST_BAR_META.clear()
    server._ORDER_RATE_WINDOW.clear()
    server._ORDER_IDEMPOTENCY_CACHE.clear()
    server._broker._last_prices.pop("US:UNKNOWN", None)

    missing = client.post(
        "/api/orders",
        json={"symbol": "US:UNKNOWN", "side": "buy", "order_type": "market", "quantity": 1},
    )
    assert missing.status_code == 200
    assert missing.json()["allowed"] is False
    assert missing.json()["reason"] == "missing_market_price_load_chart_first"

    # Load chart first so a real bar timestamp is recorded
    c = client.get("/api/chart/NSE:NIFTY?source=demo")
    assert c.status_code == 200

    # Dry-run preview returns estimate without creating an order
    dry = client.post(
        "/api/orders",
        json={
            "symbol": "NSE:NIFTY",
            "side": "buy",
            "order_type": "market",
            "quantity": 1,
            "dry_run": True,
        },
    )
    assert dry.status_code == 200
    assert dry.json()["dry_run"] is True
    assert dry.json()["order"] is None

    # Idempotency deduplication
    server._risk.reset_breaker(reason="test_prep")
    first = client.post(
        "/api/orders",
        json={
            "idempotency_key": "idem-test-001",
            "symbol": "NSE:NIFTY",
            "side": "buy",
            "order_type": "market",
            "quantity": 1,
        },
    )
    second = client.post(
        "/api/orders",
        json={
            "idempotency_key": "idem-test-001",
            "symbol": "NSE:NIFTY",
            "side": "buy",
            "order_type": "market",
            "quantity": 1,
        },
    )
    assert first.status_code == 200 and first.json()["allowed"] is True
    assert second.status_code == 200 and second.json().get("deduplicated") is True
    assert first.json()["order"]["order_id"] == second.json()["order"]["order_id"]


def test_orders_reject_stale_bar_fail_closed() -> None:
    server._risk.reset_breaker(reason="test_prep")
    c = client.get("/api/chart/US:AAPL?source=demo")
    assert c.status_code == 200
    stale_ts = datetime.now(timezone.utc) - timedelta(minutes=30)
    server._LAST_BAR_META["US:AAPL"] = (stale_ts, DataSourceTier.RESEARCH_ONLY)
    res = client.post(
        "/api/orders",
        json={"symbol": "US:AAPL", "side": "buy", "order_type": "market", "quantity": 1},
    )
    assert res.status_code == 200
    assert res.json()["allowed"] is False
    assert "stale_data" in res.json()["reason"]


def test_api_auth_blocks_mutating_routes_when_token_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("BLOCKDESK_API_TOKEN", "super-secret-local-token")
    res_unauth = client.post("/api/kill", json={"action": "freeze", "reason": "no_auth"})
    assert res_unauth.status_code == 401

    res_wrong = client.post(
        "/api/risk/reset-breaker",
        headers={"X-API-Key": "wrong-token"},
    )
    assert res_wrong.status_code == 401

    res_ok = client.post(
        "/api/risk/reset-breaker",
        headers={"Authorization": "Bearer super-secret-local-token"},
    )
    assert res_ok.status_code == 200


def test_state_sync_and_exports_work() -> None:
    put = client.put(
        "/api/state/sync",
        json={
            "watchlist": ["NSE:RELIANCE", "US:NVDA"],
            "alerts": [{"id": "a1", "symbol": "US:NVDA", "target": 150.0, "direction": "above", "active": True}],
            "prefs": {"theme": "dark", "market": "all"},
        },
    )
    assert put.status_code == 200
    assert set(put.json()["updated"]) == {"watchlist", "alerts", "prefs"}

    get = client.get("/api/state/sync")
    assert get.status_code == 200
    assert get.json()["watchlist"] == ["NSE:RELIANCE", "US:NVDA"]

    jcsv = client.get("/api/export/journal?format=csv")
    assert jcsv.status_code == 200
    assert "text/csv" in jcsv.headers["content-type"]

    rjson = client.get("/api/export/risk")
    assert rjson.status_code == 200
    assert "audit_chain_valid" in rjson.json()


def test_alert_notify_gracefully_reports_unconfigured_webhook(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("BLOCKDESK_ALERT_WEBHOOK_URL", raising=False)
    res = client.post("/api/alerts/notify", json={"symbol": "US:NVDA", "message": "hit target", "price": 150.0})
    assert res.status_code == 200
    assert res.json()["delivered"] is False


def test_gtt_oco_rejects_inverted_triggers() -> None:
    with pytest.raises(ValueError):
        GttOrder(
            symbol="NSE:NIFTY",
            market=Market.INDIA,
            side=OrderSide.BUY,
            gtt_type=GttType.OCO,
            quantity=1,
            stop_loss_trigger=25000.0,
            target_trigger=24000.0,
        )


def test_resample_1m_parity_and_no_secret_leaks() -> None:
    _, df1m = generate_demo_bars("US:AAPL", timeframe="1m", n=60)
    df5m = resample_ohlcv(df1m, "5m")
    assert len(df5m) > 0
    assert abs(df5m["volume"].sum() - df1m["volume"].sum()) < 1e-6

    # Secret-leak scan across src/ and web/src/ (OBL-16)
    secret_patterns = [
        re.compile(r"sk-[A-Za-z0-9]{20,}"),
        re.compile(r"AKIA[0-9A-Z]{16}"),
        re.compile(r"BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY"),
        re.compile(r"api[_-]?secret\s*=\s*['\"][^'\"]{12,}['\"]", re.IGNORECASE),
    ]
    roots = [Path("src/blockdesk"), Path("web/src")]
    leaks: list[str] = []
    for root in roots:
        if not root.exists():
            continue
        for p in root.rglob("*"):
            if p.suffix not in {".py", ".ts", ".tsx", ".json"}:
                continue
            text = p.read_text(encoding="utf-8", errors="ignore")
            for pat in secret_patterns:
                if pat.search(text):
                    leaks.append(f"{p}: matched {pat.pattern}")
    assert not leaks, f"Potential secrets found: {leaks}"


def test_journal_delete_and_strategy_search() -> None:
    add = client.post(
        "/api/journal",
        json={
            "symbol": "US:NVDA",
            "market": "us",
            "setup_tag": "SuperTrend",
            "r_multiple": 2.1,
            "net_pnl": 420.0,
            "notes": "delete-test",
        },
    )
    assert add.status_code == 200
    eid = add.json()["id"]

    d_ok = client.delete(f"/api/journal/{eid}")
    assert d_ok.status_code == 200 and d_ok.json()["deleted"] is True

    d_missing = client.delete(f"/api/journal/{eid}")
    assert d_missing.status_code == 404

    srch = client.get("/api/strategies/search?q=ema&mode=interday")
    assert srch.status_code == 200
    assert srch.json()["count"] >= 1


def test_stress_test_and_positions_summary_endpoints() -> None:
    st = client.get("/api/risk/stress")
    assert st.status_code == 200
    assert st.json()["advice_only"] is True
    assert "-10.0" in st.json()["shocks"] or -10.0 in st.json()["shocks"]

    pos = client.get("/api/portfolio/positions")
    assert pos.status_code == 200
    assert "total_unrealized_pnl" in pos.json() and "positions" in pos.json()


def test_fee_profiles_and_audit_verify_endpoints() -> None:
    fees = client.get("/api/backtest/fees")
    assert fees.status_code == 200
    assert {"india", "us", "crypto"} == set(fees.json().keys())

    av = client.get("/api/risk/audit/verify")
    assert av.status_code == 200
    assert av.json()["valid"] is True


def test_cli_strategies_lookahead_and_audit() -> None:
    from typer.testing import CliRunner
    from blockdesk.cli import app as cli_app

    runner = CliRunner()
    r1 = runner.invoke(cli_app, ["strategies", "list", "--json"])
    assert r1.exit_code == 0
    assert '"count": 18' in r1.stdout

    r2 = runner.invoke(cli_app, ["backtest", "lookahead", "--strategy", "donchian_turtle", "--json"])
    assert r2.exit_code == 0
    assert '"ok": true' in r2.stdout

    r3 = runner.invoke(cli_app, ["risk", "audit-verify", "--json"])
    assert r3.exit_code == 0
    assert '"audit_chain_valid": true' in r3.stdout


def test_security_headers_and_portfolio_summary() -> None:
    res = client.get("/api/portfolio/summary")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "no-referrer"
    body = res.json()
    assert "balances" in body and "stress" in body and "audit_chain_valid" in body


def test_catalog_summary_endpoint() -> None:
    res = client.get("/api/catalog/summary")
    assert res.status_code == 200
    body = res.json()
    assert body["api_symbols_count"] >= 20
    assert "mutual_funds" in body["broker_sections"]
    assert "options_chain" in body["broker_sections"]
