from __future__ import annotations

import os
from collections.abc import Callable
from typing import Any

from blockdesk.core.models import Bar, Fill, Instrument, Order, OrderRequest, Position


class AlpacaAdapter:
    """US equities/options adapter via alpaca-py (Apache-2.0, lazy-imported). Defaults to FREE IEX paper tier."""

    def __init__(
        self,
        api_key: str | None = None,
        api_secret: str | None = None,
        paper: bool = True,
    ) -> None:
        self.api_key = os.environ.get("ALPACA_API_KEY", "") if api_key is None else api_key
        self.api_secret = os.environ.get("ALPACA_SECRET_KEY", "") if api_secret is None else api_secret
        self.paper = paper
        self._client: Any = None

    def connect(self) -> None:
        if not self.api_key or not self.api_secret:
            raise PermissionError("Missing ALPACA_API_KEY or ALPACA_SECRET_KEY.")
        try:
            from alpaca.trading.client import TradingClient  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError("Install optional dependency: pip install alpaca-py") from exc
        self._client = TradingClient(self.api_key, self.api_secret, paper=self.paper)

    def subscribe_bars(self, symbols: list[str], timeframe: str, callback: Callable[[Bar], None]) -> None:
        raise NotImplementedError("Use Alpaca IEX StockDataStream in Phase 5.")

    def subscribe_ticks(self, symbols: list[str], callback: Callable[[dict[str, Any]], None]) -> None:
        raise NotImplementedError("Use Alpaca IEX StockDataStream in Phase 5.")

    def place_order(self, request: OrderRequest) -> Order:
        raise NotImplementedError("Live Alpaca order placement is unlocked in Phase 5 after Gate G.")

    def cancel_order(self, order_id: str) -> Order:
        raise NotImplementedError("Live Alpaca cancel is unlocked in Phase 5 after Gate G.")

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
        return {"market": "us", "timezone": "America/New_York", "session": "09:30-16:00", "feed": "IEX_free"}
