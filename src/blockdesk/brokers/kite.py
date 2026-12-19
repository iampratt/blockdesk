from __future__ import annotations

import os
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any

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


class ZerodhaKiteAdapter:
    """Direct adapter for Zerodha Kite Connect (MIT SDK, lazy-imported).

    Notes:
    - Daily 2FA session required: set KITE_API_KEY and daily KITE_ACCESS_TOKEN in env/keychain.
    - SEBI compliance: requires a whitelisted static IP for API order placement and <= 10 OPS.
    """

    def __init__(
        self,
        api_key: str | None = None,
        access_token: str | None = None,
        product: str = "MIS",
    ) -> None:
        self.api_key = os.environ.get("KITE_API_KEY", "") if api_key is None else api_key
        self.access_token = os.environ.get("KITE_ACCESS_TOKEN", "") if access_token is None else access_token
        self.product = product
        self._client: Any = None
        self._orders: dict[str, Order] = {}

    def connect(self) -> None:
        if not self.api_key or not self.access_token:
            raise PermissionError(
                "Missing KITE_API_KEY or daily KITE_ACCESS_TOKEN (complete daily 2FA login first)."
            )
        try:
            from kiteconnect import KiteConnect  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError("Install optional dependency: pip install kiteconnect") from exc
        kite = KiteConnect(api_key=self.api_key)
        kite.set_access_token(self.access_token)
        self._client = kite

    @staticmethod
    def _split_symbol(symbol: str) -> tuple[str, str]:
        if ":" in symbol:
            ex, sym = symbol.split(":", 1)
            return ex.upper(), sym.upper()
        return "NSE", symbol.upper()

    def map_order_payload(self, request: OrderRequest) -> dict[str, Any]:
        exchange, tradingsymbol = self._split_symbol(request.symbol)
        order_type_map = {
            OrderType.MARKET: "MARKET",
            OrderType.LIMIT: "LIMIT",
            OrderType.STOP: "SL-M",
            OrderType.STOP_LIMIT: "SL",
        }
        payload: dict[str, Any] = {
            "variety": "regular",
            "exchange": exchange,
            "tradingsymbol": tradingsymbol,
            "transaction_type": request.side.value.upper(),
            "quantity": int(request.quantity),
            "product": self.product,
            "order_type": order_type_map[request.order_type],
            "tag": request.idempotency_key[:20],
        }
        if request.limit_price is not None:
            payload["price"] = request.limit_price
        if request.stop_price is not None:
            payload["trigger_price"] = request.stop_price
        return payload

    @staticmethod
    def summarize_autoslice_response(response: dict[str, Any]) -> dict[str, Any]:
        children = response.get("children", [])
        placed = [c["order_id"] for c in children if "order_id" in c]
        errors = [c["error"] for c in children if "error" in c]
        return {
            "parent_order_id": response.get("order_id"),
            "placed_child_ids": placed,
            "placed_count": len(placed),
            "rejected_count": len(errors),
            "has_partial_reject": bool(placed and errors),
            "errors": errors,
        }

    def subscribe_bars(self, symbols: list[str], timeframe: str, callback: Callable[[Bar], None]) -> None:
        raise NotImplementedError("Use KiteTicker MODE_FULL via live worker in Phase 5.")

    def subscribe_ticks(self, symbols: list[str], callback: Callable[[dict[str, Any]], None]) -> None:
        raise NotImplementedError("Use KiteTicker MODE_FULL via live worker in Phase 5.")

    def place_order(self, request: OrderRequest) -> Order:
        if self._client is None:
            raise RuntimeError("ZerodhaKiteAdapter is not connected.")
        payload = self.map_order_payload(request)
        order_id = str(self._client.place_order(**payload))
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
        if self._client is None:
            raise RuntimeError("ZerodhaKiteAdapter is not connected.")
        self._client.cancel_order(variety="regular", order_id=order_id)
        order = self._orders[order_id]
        order.status = OrderStatus.CANCELLED
        return order

    def positions(self) -> dict[str, Position]:
        if self._client is None:
            return {}
        raw = self._client.positions().get("net", [])
        out: dict[str, Position] = {}
        for row in raw:
            qty = float(row.get("quantity", 0.0))
            if qty == 0.0:
                continue
            sym = f"{row['exchange']}:{row['tradingsymbol']}"
            out[sym] = Position(symbol=sym, market=Market.INDIA, quantity=qty, avg_price=float(row.get("average_price", 0.0)))
        return out

    def balances(self) -> dict[str, float]:
        if self._client is None:
            return {}
        eq = self._client.margins().get("equity", {})
        return {"available_cash": float(eq.get("available", {}).get("live_balance", 0.0))}

    def orders(self) -> list[Order]:
        return list(self._orders.values())

    def fills(self) -> list[Fill]:
        return []

    def instruments(self) -> list[Instrument]:
        return []

    def market_calendar(self) -> dict[str, Any]:
        return {"market": "india", "timezone": "Asia/Kolkata", "session": "09:15-15:30"}
