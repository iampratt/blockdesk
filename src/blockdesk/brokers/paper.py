from __future__ import annotations

import uuid
from collections.abc import Callable
from datetime import datetime, timezone
from typing import Any

from blockdesk.core.models import (
    Bar,
    CostModel,
    Fill,
    Instrument,
    Market,
    Order,
    OrderRequest,
    OrderSide,
    OrderStatus,
    OrderType,
    Position,
)


class PaperBroker:
    """Built-in simulated broker implementing BrokerAdapter with net-of-cost fills & idempotency."""

    def __init__(
        self,
        initial_cash: float = 100_000.0,
        default_market: Market = Market.US,
        cost_models: dict[Market, CostModel] | None = None,
    ) -> None:
        self.initial_cash = initial_cash
        self.cash = initial_cash
        self.default_market = default_market
        self.cost_models = cost_models or {m: CostModel.for_market(m) for m in Market}
        self._connected = False
        self._last_prices: dict[str, float] = {}
        self._last_times: dict[str, datetime] = {}
        self._orders: dict[str, Order] = {}
        self._by_idempotency: dict[str, str] = {}
        self._fills: list[Fill] = []
        self._positions: dict[str, Position] = {}
        self._bar_callbacks: list[Callable[[Bar], None]] = []

    def connect(self) -> None:
        self._connected = True

    def subscribe_bars(self, symbols: list[str], timeframe: str, callback: Callable[[Bar], None]) -> None:
        self._bar_callbacks.append(callback)

    def subscribe_ticks(self, symbols: list[str], callback: Callable[[dict[str, Any]], None]) -> None:
        return None

    def on_bar(self, bar: Bar) -> None:
        self._last_prices[bar.symbol] = bar.close
        self._last_times[bar.symbol] = bar.time
        # Fill resting limit orders that traded through
        for order in list(self._orders.values()):
            if order.symbol != bar.symbol or order.status != OrderStatus.OPEN:
                continue
            if order.order_type == OrderType.LIMIT and order.limit_price is not None:
                if order.side == OrderSide.BUY and bar.low <= order.limit_price:
                    self._execute_fill(order, order.limit_price, bar.time)
                elif order.side == OrderSide.SELL and bar.high >= order.limit_price:
                    self._execute_fill(order, order.limit_price, bar.time)
        for cb in self._bar_callbacks:
            cb(bar)

    def last_price(self, symbol: str) -> float | None:
        return self._last_prices.get(symbol)

    def equity(self) -> float:
        unrealized = 0.0
        for sym, pos in self._positions.items():
            px = self._last_prices.get(sym, pos.avg_price)
            unrealized += (px - pos.avg_price) * pos.quantity
        return self.cash + sum(
            pos.quantity * self._last_prices.get(sym, pos.avg_price)
            for sym, pos in self._positions.items()
        )

    def place_order(self, request: OrderRequest) -> Order:
        if request.idempotency_key in self._by_idempotency:
            return self._orders[self._by_idempotency[request.idempotency_key]]

        now = self._last_times.get(request.symbol, datetime.now(timezone.utc))
        order_id = f"paper-{uuid.uuid4().hex[:10]}"
        order = Order(
            order_id=order_id,
            idempotency_key=request.idempotency_key,
            symbol=request.symbol,
            market=request.market,
            side=request.side,
            order_type=request.order_type,
            quantity=request.quantity,
            limit_price=request.limit_price,
            stop_price=request.stop_price,
            stop_loss=request.stop_loss,
            take_profit=request.take_profit,
            status=OrderStatus.SUBMITTED,
            strategy_id=request.strategy_id,
            created_at=now,
            updated_at=now,
        )
        self._orders[order_id] = order
        self._by_idempotency[request.idempotency_key] = order_id

        px = self._last_prices.get(request.symbol)
        if request.order_type == OrderType.MARKET:
            if px is None:
                order.status = OrderStatus.REJECTED
                order.reject_reason = "no_market_price"
                return order
            self._execute_fill(order, px, now)
        elif request.order_type == OrderType.LIMIT and request.limit_price is not None:
            if px is not None and (
                (request.side == OrderSide.BUY and request.limit_price >= px)
                or (request.side == OrderSide.SELL and request.limit_price <= px)
            ):
                self._execute_fill(order, px, now)
            else:
                order.status = OrderStatus.OPEN
        else:
            order.status = OrderStatus.OPEN
        return order

    def _execute_fill(self, order: Order, ref_price: float, ts: datetime) -> None:
        model = self.cost_models.get(order.market, CostModel.for_market(order.market))
        notional = ref_price * order.quantity
        fee, tax, slip = model.estimate(notional)
        slip_per_unit = slip / order.quantity
        exec_price = ref_price + slip_per_unit if order.side == OrderSide.BUY else ref_price - slip_per_unit

        fill = Fill(
            fill_id=f"fill-{uuid.uuid4().hex[:10]}",
            order_id=order.order_id,
            symbol=order.symbol,
            market=order.market,
            side=order.side,
            quantity=order.quantity,
            price=round(exec_price, 6),
            fee=fee,
            tax=tax,
            slippage=slip,
            timestamp=ts,
        )
        self._fills.append(fill)

        order.filled_quantity = order.quantity
        order.avg_fill_price = fill.price
        order.status = OrderStatus.FILLED
        order.updated_at = ts

        signed_qty = order.quantity if order.side == OrderSide.BUY else -order.quantity
        self.cash -= (signed_qty * fill.price) + fee + tax

        pos = self._positions.get(order.symbol)
        if pos is None:
            self._positions[order.symbol] = Position(
                symbol=order.symbol,
                market=order.market,
                quantity=signed_qty,
                avg_price=fill.price,
            )
            return

        new_qty = pos.quantity + signed_qty
        if pos.quantity != 0 and (pos.quantity > 0) != (signed_qty > 0):
            closed_qty = min(abs(pos.quantity), abs(signed_qty))
            sign = 1.0 if pos.quantity > 0 else -1.0
            pos.realized_pnl += (fill.price - pos.avg_price) * closed_qty * sign - (fee + tax)
        if abs(new_qty) < 1e-12:
            pos.quantity = 0.0
            pos.avg_price = 0.0
        elif (pos.quantity == 0) or ((pos.quantity > 0) == (signed_qty > 0)):
            total_cost = pos.avg_price * abs(pos.quantity) + fill.price * abs(signed_qty)
            pos.avg_price = total_cost / abs(new_qty)
            pos.quantity = new_qty
        else:
            pos.quantity = new_qty
            pos.avg_price = fill.price

    def cancel_order(self, order_id: str) -> Order:
        order = self._orders[order_id]
        if order.status in (OrderStatus.OPEN, OrderStatus.SUBMITTED):
            order.status = OrderStatus.CANCELLED
        return order

    def positions(self) -> dict[str, Position]:
        return {k: v for k, v in self._positions.items() if abs(v.quantity) > 1e-12}

    def balances(self) -> dict[str, float]:
        return {"cash": round(self.cash, 4), "equity": round(self.equity(), 4)}

    def orders(self) -> list[Order]:
        return list(self._orders.values())

    def fills(self) -> list[Fill]:
        return list(self._fills)

    def instruments(self) -> list[Instrument]:
        return []

    def market_calendar(self) -> dict[str, Any]:
        return {"market": self.default_market.value, "mode": "paper"}
