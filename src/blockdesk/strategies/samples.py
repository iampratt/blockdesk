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


def _rsi(series, period: int = 14) -> float:
    if len(series) <= period:
        return 50.0
    delta = series.diff().dropna()
    gain = delta.clip(lower=0).rolling(period).mean().iloc[-1]
    loss = (-delta.clip(upper=0)).rolling(period).mean().iloc[-1]
    if loss == 0:
        return 100.0
    rs = gain / max(loss, 1e-12)
    return float(100.0 - 100.0 / (1.0 + rs))


class _RuleBasedStrategy(Strategy):
    """Causal rule-based adapter covering the full 18-strategy Vault."""

    def __init__(self, strategy_id: str, hold_bars: int = 8) -> None:
        self.strategy_id = strategy_id
        self.hold_bars = hold_bars
        self._entry_idx: dict[str, int] = {}

    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        n = len(ctx.history)
        if n < 25:
            return []
        closes = ctx.history["close"]
        highs = ctx.history["high"]
        lows = ctx.history["low"]
        vols = ctx.history["volume"]
        pos = ctx.positions.get(bar.symbol)
        if pos and pos.quantity > 0:
            entered = self._entry_idx.get(bar.symbol, n)
            a = float(atr(ctx.history, length=14).iloc[-1])
            stop_hit = bar.close <= pos.avg_price - max(1.5 * a, pos.avg_price * 0.012)
            tp_hit = bar.close >= pos.avg_price + max(2.2 * a, pos.avg_price * 0.025)
            time_hit = (n - entered) >= self.hold_bars
            if stop_hit or tp_hit or time_hit:
                self._entry_idx.pop(bar.symbol, None)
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

        ema20 = float(ema(ctx.history, length=20).iloc[-1])
        ema50 = float(ema(ctx.history, length=min(50, max(20, int(n * 0.6)))).iloc[-1])
        sma5 = float(closes.rolling(5).mean().iloc[-1])
        sma20 = float(closes.rolling(20).mean().iloc[-1])
        sd20 = float(closes.rolling(20).std().iloc[-1] or 0.0)
        sma100 = float(closes.rolling(min(100, max(20, n))).mean().iloc[-1])
        rsi2 = _rsi(closes, 2)
        rsi14 = _rsi(closes, 14)
        a = float(atr(ctx.history, length=14).iloc[-1])
        vw = float(vwap(ctx.history).iloc[-1])
        prev20_hi = float(highs.iloc[max(0, n - 21) : -1].max())
        prev14_hi = float(highs.iloc[max(0, n - 15) : -1].max())
        high60 = float(highs.iloc[max(0, n - 60) :].max())
        avg_vol = float(vols.iloc[max(0, n - 20) :].mean())

        sid = self.strategy_id
        enter = False
        if sid == "orb_vwap_rsi":
            enter = bar.close > vw and bar.close > ema20 and 50 <= rsi14 <= 68
        elif sid == "vwap_mean_rev":
            z = (bar.close - vw) / max(sd20, 1e-9)
            enter = z <= -1.4 and rsi14 < 38
        elif sid in ("connors_rsi2", "etf_rsi2_dip"):
            enter = bar.close > sma100 and rsi2 < 18 and bar.close < sma5
        elif sid == "minervini_vcp":
            atr_prev = float(atr(ctx.history.iloc[:-5], length=14).iloc[-1]) if n > 30 else a
            enter = bar.close > ema20 and ema20 > ema50 and bar.close >= high60 * 0.92 and a <= atr_prev * 1.1 and bar.close >= prev20_hi * 0.985
        elif sid == "donchian_turtle":
            enter = bar.close >= prev20_hi
        elif sid in ("dual_momentum", "etf_sector_rotation"):
            base = float(closes.iloc[max(0, n - 20)])
            enter = (bar.close - base) / max(base, 1e-9) > 0.015 and bar.close > ema50
        elif sid in ("golden_cross_trend", "etf_tactical_risk_on_off"):
            enter = bar.close > ema50 and ema50 >= sma100 * 0.995
        elif sid == "quality_52w_high":
            enter = bar.close >= high60 * 0.93 and bar.close > ema50
        elif sid == "opt_wheel_csp":
            enter = bar.close > ema50 and 35 <= rsi14 <= 60
        elif sid == "opt_iron_condor":
            enter = 38 <= rsi14 <= 62 and abs(bar.close - sma20) <= max(sd20, 1e-6)
        elif sid == "crypto_breakout_vol":
            enter = bar.close >= prev14_hi and bar.close > ema20 and bar.volume >= avg_vol * 1.05
        elif sid == "crypto_mean_rev_bb":
            enter = bar.close <= sma20 - 1.6 * sd20 and rsi14 < 40

        if not enter:
            return []
        stop = bar.close - max(1.5 * a, bar.close * 0.01)
        qty = _qty_for_risk(ctx.equity, bar.close, stop)
        if qty <= 0:
            return []
        self._entry_idx[bar.symbol] = n
        return [
            OrderRequest(
                idempotency_key=f"{sid}-buy-{bar.time.isoformat()}",
                symbol=bar.symbol,
                market=bar.market,
                side=OrderSide.BUY,
                order_type=OrderType.MARKET,
                quantity=qty,
                stop_loss=stop,
                take_profit=bar.close + 2.0 * abs(bar.close - stop),
                strategy_id=sid,
            )
        ]


STRATEGY_REGISTRY: dict[str, tuple[str, str, callable]] = {
    # Intraday (4)
    "orb_vwap_rsi": ("ORB + VWAP Pullback (RSI Filter)", "intraday", lambda: _RuleBasedStrategy("orb_vwap_rsi", hold_bars=8)),
    "smc_ob_retest": ("SMC Order-Block Retest (Causal)", "intraday", SmcOrderBlockRetestStrategy),
    "vwap_mean_rev": ("VWAP ±2σ Band Mean Reversion", "intraday", lambda: _RuleBasedStrategy("vwap_mean_rev", hold_bars=6)),
    "fvg_fill": ("Causal FVG Continuation", "intraday", FvgFillStrategy),
    # Interday / Swing (4)
    "connors_rsi2": ("Connors RSI(2) Pullback", "interday", lambda: _RuleBasedStrategy("connors_rsi2", hold_bars=5)),
    "minervini_vcp": ("Minervini VCP Trend Breakout", "interday", lambda: _RuleBasedStrategy("minervini_vcp", hold_bars=12)),
    "ema_trend_swing": ("EMA 20/50 Pullback Swing", "interday", EmaTrendSwingStrategy),
    "donchian_turtle": ("Donchian 20-Day Channel Breakout", "interday", lambda: _RuleBasedStrategy("donchian_turtle", hold_bars=14)),
    # Long-Term (3)
    "dual_momentum": ("Antonacci Dual Momentum", "longterm", lambda: _RuleBasedStrategy("dual_momentum", hold_bars=16)),
    "golden_cross_trend": ("50/200 SMA Regime Trend Following", "longterm", lambda: _RuleBasedStrategy("golden_cross_trend", hold_bars=20)),
    "quality_52w_high": ("52-Week High Momentum Drift", "longterm", lambda: _RuleBasedStrategy("quality_52w_high", hold_bars=16)),
    # ETFs (3)
    "etf_sector_rotation": ("ETF Relative-Strength Sector Rotation", "etf", lambda: _RuleBasedStrategy("etf_sector_rotation", hold_bars=14)),
    "etf_tactical_risk_on_off": ("Tactical Risk-On / Risk-Off", "etf", lambda: _RuleBasedStrategy("etf_tactical_risk_on_off", hold_bars=16)),
    "etf_rsi2_dip": ("Index ETF RSI(2) Mean-Reversion Dip", "etf", lambda: _RuleBasedStrategy("etf_rsi2_dip", hold_bars=6)),
    # Options (2 — underlying selector, research-only)
    "opt_wheel_csp": ("The Wheel (Cash-Secured Put)", "options", lambda: _RuleBasedStrategy("opt_wheel_csp", hold_bars=12)),
    "opt_iron_condor": ("Iron Condor (Low-Trend Range)", "options", lambda: _RuleBasedStrategy("opt_iron_condor", hold_bars=10)),
    # Crypto (2)
    "crypto_breakout_vol": ("Crypto 24/7 Volatility Expansion Breakout", "crypto", lambda: _RuleBasedStrategy("crypto_breakout_vol", hold_bars=10)),
    "crypto_mean_rev_bb": ("Crypto Bollinger Band Oversold Reversion", "crypto", lambda: _RuleBasedStrategy("crypto_mean_rev_bb", hold_bars=6)),
}

# Backwards-compatible aliases
STRATEGY_ALIASES: dict[str, str] = {
    "orb": "orb_vwap_rsi",
    "vwap_reversion": "vwap_mean_rev",
    "ema_swing": "ema_trend_swing",
}


def build_strategy(strategy_id: str) -> Strategy:
    canonical = STRATEGY_ALIASES.get(strategy_id, strategy_id)
    entry = STRATEGY_REGISTRY.get(canonical)
    if entry is None:
        raise KeyError(f"Unknown strategy '{strategy_id}'.")
    return entry[2]()


def list_strategies() -> list[dict[str, str]]:
    return [
        {"id": sid, "name": meta[0], "mode": meta[1]}
        for sid, meta in STRATEGY_REGISTRY.items()
    ]
