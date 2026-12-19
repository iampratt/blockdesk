from __future__ import annotations

from fastapi.testclient import TestClient

from blockdesk.api.server import app

client = TestClient(app)


def test_health_and_mode_are_paper_default() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["mode"] == "paper"
    assert data["live_enabled"] is False
    assert data["audit_chain_valid"] is True


def test_chart_returns_candles_and_causal_smc_zones() -> None:
    res = client.get("/api/chart/NSE:NIFTY?source=demo")
    assert res.status_code == 200
    data = res.json()
    assert len(data["candles"]) == 160
    assert data["is_synthetic_orderflow"] is True
    assert isinstance(data["smc_zones"], list)


def test_risk_meter_and_backtest_endpoints() -> None:
    rm = client.post(
        "/api/risk/meter",
        json={"preset": "balanced", "wins": 50, "losses": 25, "payoff_ratio": 1.8},
    )
    assert rm.status_code == 200
    assert rm.json()["advice_only"] is True
    assert rm.json()["recommended_high_pct"] <= rm.json()["hard_cap_pct"]

    bt = client.post("/api/backtest", json={"symbol": "NSE:NIFTY", "strategy": "ema_swing"})
    assert bt.status_code == 200
    assert "full" in bt.json() and "out_of_sample" in bt.json()


def test_kill_switch_endpoint_trips_breaker_and_blocks_entry() -> None:
    k = client.post("/api/kill", json={"action": "freeze", "reason": "api_test"})
    assert k.status_code == 200
    assert k.json()["breaker_tripped"] is True

    o = client.post(
        "/api/orders",
        json={"symbol": "NSE:NIFTY", "side": "buy", "order_type": "market", "quantity": 1},
    )
    assert o.status_code == 200
    assert o.json()["allowed"] is False

    # Reset breaker cleanly so subsequent local sessions start healthy
    r = client.post("/api/risk/reset-breaker")
    assert r.status_code == 200
