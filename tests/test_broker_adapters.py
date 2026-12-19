from __future__ import annotations

import pytest

from blockdesk.brokers.alpaca import AlpacaAdapter
from blockdesk.brokers.base import BrokerAdapter
from blockdesk.brokers.ccxt_adapter import CcxtAdapter
from blockdesk.brokers.ibkr import IbkrAdapter
from blockdesk.brokers.kite import ZerodhaKiteAdapter
from blockdesk.brokers.openalgo import OpenAlgoAdapter
from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import Market, OrderRequest, OrderSide, OrderType

REQUIRED_METHODS = (
    "connect",
    "subscribe_bars",
    "subscribe_ticks",
    "place_order",
    "cancel_order",
    "positions",
    "balances",
    "orders",
    "fills",
    "instruments",
    "market_calendar",
)


@pytest.mark.parametrize(
    "adapter",
    [
        PaperBroker(),
        ZerodhaKiteAdapter(api_key="", access_token=""),
        OpenAlgoAdapter(api_key=""),
        CcxtAdapter(exchange_id="binance", api_key="", api_secret=""),
        AlpacaAdapter(api_key="", api_secret=""),
        IbkrAdapter(),
    ],
)
def test_all_adapters_implement_broker_protocol(adapter: BrokerAdapter) -> None:
    for name in REQUIRED_METHODS:
        assert callable(getattr(adapter, name, None)), f"{type(adapter).__name__} missing {name}"


def test_live_adapters_fail_closed_without_credentials() -> None:
    with pytest.raises(PermissionError, match="KITE_API_KEY|KITE_ACCESS_TOKEN|2FA"):
        ZerodhaKiteAdapter(api_key="", access_token="").connect()

    with pytest.raises(PermissionError, match="OPENALGO_API_KEY"):
        OpenAlgoAdapter(api_key="").connect()

    with pytest.raises(PermissionError, match="ALPACA"):
        AlpacaAdapter(api_key="", api_secret="").connect()


def test_kite_maps_order_and_handles_autoslice_children() -> None:
    adapter = ZerodhaKiteAdapter(api_key="demo", access_token="demo")
    req = OrderRequest(
        idempotency_key="kite-1",
        symbol="NSE:RELIANCE",
        market=Market.INDIA,
        side=OrderSide.BUY,
        order_type=OrderType.LIMIT,
        quantity=10,
        limit_price=2900.0,
    )
    payload = adapter.map_order_payload(req)
    assert payload["exchange"] == "NSE"
    assert payload["tradingsymbol"] == "RELIANCE"
    assert payload["transaction_type"] == "BUY"
    assert payload["order_type"] == "LIMIT"

    # Auto-slice summary reconciles partial child rejection cleanly
    summary = adapter.summarize_autoslice_response(
        {"order_id": "parent-1", "children": [{"order_id": "c1"}, {"error": {"message": "RMS reject"}}]}
    )
    assert summary["placed_count"] == 1
    assert summary["rejected_count"] == 1
    assert summary["has_partial_reject"] is True


def test_openalgo_maps_order_payload_without_agpl_imports() -> None:
    adapter = OpenAlgoAdapter(api_key="demo", base_url="http://127.0.0.1:5000")
    req = OrderRequest(
        idempotency_key="oa-1",
        symbol="NSE:INFY",
        market=Market.INDIA,
        side=OrderSide.SELL,
        order_type=OrderType.MARKET,
        quantity=5,
        strategy_id="ema_swing",
    )
    payload = adapter.map_order_payload(req)
    assert payload["exchange"] == "NSE"
    assert payload["symbol"] == "INFY"
    assert payload["action"] == "SELL"
    assert payload["pricetype"] == "MARKET"
    assert payload["apikey"] == "demo"
