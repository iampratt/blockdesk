from __future__ import annotations

from collections.abc import Callable
from typing import Any

from blockdesk.core.models import Bar, Fill, Instrument, Order, OrderRequest, Position


class IbkrAdapter:
    """Optional Interactive Brokers adapter via ib_async (BSD-2-Clause, lazy-imported)."""

    def __init__(self, host: str = "127.0.0.1", port: int = 7497, client_id: int = 1) -> None:
        self.host = host
        self.port = port
        self.client_id = client_id
        self._ib: Any = None

    def connect(self) -> None:
        try:
            from ib_async import IB  # type: ignore[import-not-found]
        except ImportError as exc:
            raise RuntimeError("Install optional dependency: pip install ib_async") from exc
        ib = IB()
        ib.connect(self.host, self.port, clientId=self.client_id)
        self._ib = ib

    def subscribe_bars(self, symbols: list[str], timeframe: str, callback: Callable[[Bar], None]) -> None:
        raise NotImplementedError("Attach ib_async real-time bar feed in Phase 5.")

    def subscribe_ticks(self, symbols: list[str], callback: Callable[[dict[str, Any]], None]) -> None:
        raise NotImplementedError("Attach ib_async tick feed in Phase 5.")

    def place_order(self, request: OrderRequest) -> Order:
        raise NotImplementedError("Live IBKR order placement is unlocked in Phase 5 after Gate G.")

    def cancel_order(self, order_id: str) -> Order:
        raise NotImplementedError("Live IBKR cancel is unlocked in Phase 5 after Gate G.")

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
        return {"market": "multi", "timezone": "UTC", "note": "Requires TWS/IB Gateway running locally."}
