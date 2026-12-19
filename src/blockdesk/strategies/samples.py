from __future__ import annotations

from blockdesk.core.models import Bar, OrderRequest, OrderSide, OrderType
from blockdesk.signals.indicators import atr, ema, vwap
from blockdesk.strategies.base import Strategy, StrategyContext


def _qty_for_risk(equity: float, entry: float, stop: float, risk_pct: float = 0.005) -> float:
    dist = abs(entry - stop)
    if dist <= 0 or equity <= 0:
        return 0.0
    max_risk = equity * risk_pct
    qty = max_risk / dist
    # Cap notional at 20% of equity for safety
    max_notional_qty = (equity * 0.20) / max(entry, 1e-9)
    return round(max(0.0, min(qty, max_notional_qty)), 4)


class SmcOrderBlockRetestStrategy(Strategy):
    strategy_id = "smc_ob_retest"

    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        pos = ctx.positions.get(bar.symbol)
        if pos and pos.quantity != 0:
            # Simple exit after reaching stop/target handled via opposite signal or bar stop
            if pos.quantity > 0 and bar.close < pos.avg_price * 0.985:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-exit-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.SELL,
                        order_type=OrderType.MARKET,
                        quantity=abs(pos.quantity),
                        strategy_id=self.strategy_id,
                    )
                ]
            return []

        obs = [z for z in ctx.smc_zones if z.zone_type == "bullish_ob" and not z.mitigated]
        if not obs:
            return []
        latest = obs[-1]
        if latest.bottom <= bar.low <= latest.top and bar.close > bar.open:
            stop = latest.bottom * 0.995
            qty = _qty_for_risk(ctx.equity, bar.close, stop)
            if qty > 0:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-buy-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.BUY,
                        order_type=OrderType.MARKET,
                        quantity=qty,
                        stop_loss=stop,
                        take_profit=bar.close + 2.0 * abs(bar.close - stop),
                        strategy_id=self.strategy_id,
                    )
                ]
        return []


class FvgFillStrategy(Strategy):
    strategy_id = "fvg_fill"

    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        pos = ctx.positions.get(bar.symbol)
        if pos and pos.quantity > 0:
            if bar.close >= pos.avg_price * 1.02 or bar.close <= pos.avg_price * 0.99:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-exit-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.SELL,
                        order_type=OrderType.MARKET,
                        quantity=abs(pos.quantity),
                        strategy_id=self.strategy_id,
                    )
                ]
            return []

        fvgs = [z for z in ctx.smc_zones if z.zone_type == "bullish_fvg" and not z.mitigated]
        if not fvgs:
            return []
        fvg = fvgs[-1]
        if fvg.bottom <= bar.low <= fvg.top and bar.close >= (fvg.bottom + fvg.top) / 2.0:
            stop = fvg.bottom * 0.995
            qty = _qty_for_risk(ctx.equity, bar.close, stop)
            if qty > 0:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-buy-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.BUY,
                        order_type=OrderType.MARKET,
                        quantity=qty,
                        stop_loss=stop,
                        take_profit=bar.close + 2.0 * abs(bar.close - stop),
                        strategy_id=self.strategy_id,
                    )
                ]
        return []


class OpeningRangeBreakoutStrategy(Strategy):
    strategy_id = "orb"

    def __init__(self, lookback_bars: int = 10) -> None:
        self.lookback_bars = lookback_bars

    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        if len(ctx.history) < self.lookback_bars + 2:
            return []
        pos = ctx.positions.get(bar.symbol)
        if pos and pos.quantity > 0:
            if bar.close < pos.avg_price * 0.99 or bar.close > pos.avg_price * 1.02:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-exit-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.SELL,
                        order_type=OrderType.MARKET,
                        quantity=abs(pos.quantity),
                        strategy_id=self.strategy_id,
                    )
                ]
            return []

        window = ctx.history.iloc[-(self.lookback_bars + 1) : -1]
        range_high = float(window["high"].max())
        range_low = float(window["low"].min())
        if bar.close > range_high:
            stop = range_low
            qty = _qty_for_risk(ctx.equity, bar.close, stop)
            if qty > 0:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-buy-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.BUY,
                        order_type=OrderType.MARKET,
                        quantity=qty,
                        stop_loss=stop,
                        strategy_id=self.strategy_id,
                    )
                ]
        return []


class VwapMeanReversionStrategy(Strategy):
    strategy_id = "vwap_reversion"

    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        if len(ctx.history) < 20:
            return []
        v = float(vwap(ctx.history).iloc[-1])
        a = float(atr(ctx.history, length=14).iloc[-1])
        pos = ctx.positions.get(bar.symbol)
        if pos and pos.quantity > 0:
            if bar.close >= v or bar.close <= pos.avg_price - 1.5 * max(a, 1e-9):
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-exit-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.SELL,
                        order_type=OrderType.MARKET,
                        quantity=abs(pos.quantity),
                        strategy_id=self.strategy_id,
                    )
                ]
            return []

        if a > 0 and bar.close < v - 1.5 * a:
            stop = bar.close - 1.5 * a
            qty = _qty_for_risk(ctx.equity, bar.close, stop)
            if qty > 0:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-buy-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.BUY,
                        order_type=OrderType.MARKET,
                        quantity=qty,
                        stop_loss=stop,
                        take_profit=v,
                        strategy_id=self.strategy_id,
                    )
                ]
        return []


class EmaTrendSwingStrategy(Strategy):
    strategy_id = "ema_swing"

    def __init__(self, fast: int = 9, slow: int = 21) -> None:
        self.fast = fast
        self.slow = slow

    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        if len(ctx.history) < self.slow + 2:
            return []
        ef = ema(ctx.history, length=self.fast)
        es = ema(ctx.history, length=self.slow)
        pos = ctx.positions.get(bar.symbol)
        cross_up = ef.iloc[-2] <= es.iloc[-2] and ef.iloc[-1] > es.iloc[-1]
        cross_dn = ef.iloc[-2] >= es.iloc[-2] and ef.iloc[-1] < es.iloc[-1]

        if pos and pos.quantity > 0 and cross_dn:
            return [
                OrderRequest(
                    idempotency_key=f"{self.strategy_id}-exit-{bar.time.isoformat()}",
                    symbol=bar.symbol,
                    market=bar.market,
                    side=OrderSide.SELL,
                    order_type=OrderType.MARKET,
                    quantity=abs(pos.quantity),
                    strategy_id=self.strategy_id,
                )
            ]
        if (pos is None or pos.quantity == 0) and cross_up:
            a = float(atr(ctx.history, length=14).iloc[-1])
            stop = bar.close - max(1.5 * a, bar.close * 0.01)
            qty = _qty_for_risk(ctx.equity, bar.close, stop)
            if qty > 0:
                return [
                    OrderRequest(
                        idempotency_key=f"{self.strategy_id}-buy-{bar.time.isoformat()}",
                        symbol=bar.symbol,
                        market=bar.market,
                        side=OrderSide.BUY,
                        order_type=OrderType.MARKET,
                        quantity=qty,
                        stop_loss=stop,
                        strategy_id=self.strategy_id,
                    )
                ]
        return []
