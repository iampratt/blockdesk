from __future__ import annotations

import os
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any

import httpx

from blockdesk.core.models import (
    Bar,
    Fill,
    Instrument,
    Market,
    Order,
    OrderRequest,
    OrderStatus,
    OrderType,
    Position,
)


class OpenAlgoAdapter:
    """REST bridge to a SEPARATE self-hosted OpenAlgo server (AGPL-3.0 service; zero AGPL code copied)."""

    def __init__(
        self,
        base_url: str | None = None,
        api_key: str | None = None,
        product: str = "MIS",
    ) -> None:
        self.base_url = (base_url or os.environ.get("OPENALGO_BASE_URL", "http://127.0.0.1:5000")).rstrip("/")
        self.api_key = os.environ.get("OPENALGO_API_KEY", "") if api_key is None else api_key
        self.product = product
        self._orders: dict[str, Order] = {}
        self._connected = False

    def connect(self) -> None:
        if not self.api_key:
            raise PermissionError("Missing OPENALGO_API_KEY environment variable.")
        self._connected = True

    def map_order_payload(self, request: OrderRequest) -> dict[str, Any]:
        exchange, symbol = request.symbol.split(":", 1) if ":" in request.symbol else ("NSE", request.symbol)
        pricetype_map = {
            OrderType.MARKET: "MARKET",
            OrderType.LIMIT: "LIMIT",
            OrderType.STOP: "SL-M",
            OrderType.STOP_LIMIT: "SL",
        }
        return {
            "apikey": self.api_key,
            "strategy": request.strategy_id,
            "symbol": symbol.upper(),
            "action": request.side.value.upper(),
            "exchange": exchange.upper(),
            "pricetype": pricetype_map[request.order_type],
            "product": self.product,
            "quantity": str(int(request.quantity)),
            "price": str(request.limit_price or 0),
            "trigger_price": str(request.stop_price or 0),
        }

    def subscribe_bars(self, symbols: list[str], timeframe: str, callback: Callable[[Bar], None]) -> None:
        raise NotImplementedError("Attach OpenAlgo WebSocket stream in Phase 5 live runner.")

    def subscribe_ticks(self, symbols: list[str], callback: Callable[[dict[str, Any]], None]) -> None:
        raise NotImplementedError("Attach OpenAlgo WebSocket stream in Phase 5 live runner.")

    def place_order(self, request: OrderRequest) -> Order:
        if not self._connected:
            raise RuntimeError("OpenAlgoAdapter is not connected.")
        payload = self.map_order_payload(request)
        with httpx.Client(timeout=10.0) as client:
            r = client.post(f"{self.base_url}/api/v1/placeorder", json=payload)
            r.raise_for_status()
            data = r.json()
        order_id = str(data.get("orderid", request.idempotency_key))
        now = datetime.now(timezone.utc)
        order = Order(
            order_id=order_id,
            idempotency_key=request.idempotency_key,
            symbol=request.symbol,
            market=Market.INDIA,
            side=request.side,
            order_type=request.order_type,
            quantity=request.quantity,
            limit_price=request.limit_price,
            status=OrderStatus.SUBMITTED,
            strategy_id=request.strategy_id,
            created_at=now,
            updated_at=now,
        )
        self._orders[order_id] = order
        return order

    def cancel_order(self, order_id: str) -> Order:
        if not self._connected:
            raise RuntimeError("OpenAlgoAdapter is not connected.")
        with httpx.Client(timeout=10.0) as client:
            client.post(f"{self.base_url}/api/v1/cancelorder", json={"apikey": self.api_key, "orderid": order_id}).raise_for_status()
        order = self._orders[order_id]
        order.status = OrderStatus.CANCELLED
        return order

    def positions(self) -> dict[str, Position]:
        return {}

    def balances(self) -> dict[str, float]:
        return {}

    def orders(self) -> list[Order]:
        return list(self._orders.values())

    def fills(self) -> list[Fill]:
        return []

    def instruments(self) -> list[Instrument]:
        return []

    def market_calendar(self) -> dict[str, Any]:
        return {"market": "india", "timezone": "Asia/Kolkata", "session": "09:15-15:30", "bridge": "openalgo_rest"}
