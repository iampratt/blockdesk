from __future__ import annotations

import os
from collections.abc import Callable
from typing import Any

from blockdesk.core.models import Bar, Fill, Instrument, Order, OrderRequest, Position


class CcxtAdapter:
    """Crypto exchange adapter via ccxt (MIT, lazy-imported). Use trade-only API keys (NO withdrawal)."""

    def __init__(
        self,
        exchange_id: str = "binance",
        api_key: str | None = None,
        api_secret: str | None = None,
    ) -> None:
        self.exchange_id = exchange_id
        self.api_key = os.environ.get("CCXT_API_KEY", "") if api_key is None else api_key
        self.api_secret = os.environ.get("CCXT_API_SECRET", "") if api_secret is None else api_secret
        self._exchange: Any = None

    def connect(self) -> None:
        if not self.api_key or not self.api_secret:
            raise PermissionError("Missing CCXT_API_KEY or CCXT_API_SECRET.")
        try:
            import ccxt  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError("Install optional dependency: pip install ccxt") from exc
        cls = getattr(ccxt, self.exchange_id)
        self._exchange = cls(
            {"apiKey": self.api_key, "secret": self.api_secret, "enableRateLimit": True}
        )

    def subscribe_bars(self, symbols: list[str], timeframe: str, callback: Callable[[Bar], None]) -> None:
        raise NotImplementedError("Use ccxt polling/WS runner in Phase 5.")

    def subscribe_ticks(self, symbols: list[str], callback: Callable[[dict[str, Any]], None]) -> None:
        raise NotImplementedError("Use ccxt polling/WS runner in Phase 5.")

    def place_order(self, request: OrderRequest) -> Order:
        raise NotImplementedError("Live ccxt order placement is unlocked in Phase 5 after Gate G.")

    def cancel_order(self, order_id: str) -> Order:
        raise NotImplementedError("Live ccxt cancel is unlocked in Phase 5 after Gate G.")

    def positions(self) -> dict[str, Position]:
        return {}

    def balances(self) -> dict[str, float]:
        return {}

    def orders(self) -> list[Order]:
        return []

    def fills(self) -> list[Fill]:
        return []

    def instruments(self) -> list[Instrument]:
        return []

    def market_calendar(self) -> dict[str, Any]:
        return {"market": "crypto", "timezone": "UTC", "session": "24/7"}
