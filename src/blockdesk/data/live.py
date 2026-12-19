from __future__ import annotations

import math
import time
from datetime import datetime, timezone
from typing import Any

import httpx
import numpy as np
import pandas as pd

from blockdesk.core.models import DataSourceTier, Market
from blockdesk.data.store import MarketDataStore, TIMEFRAME_RULES

DEFAULT_SYMBOLS: dict[str, tuple[Market, float, int]] = {
    "NSE:NIFTY": (Market.INDIA, 24150.0, 11),
    "NSE:RELIANCE": (Market.INDIA, 2940.0, 17),
    "NSE:INFY": (Market.INDIA, 1890.0, 23),
    "NSE:TCS": (Market.INDIA, 4120.0, 19),
    "NSE:HDFCBANK": (Market.INDIA, 1740.0, 13),
    "NSE:ICICIBANK": (Market.INDIA, 1296.0, 61),
    "NSE:SBIN": (Market.INDIA, 834.0, 67),
    "NSE:AXISBANK": (Market.INDIA, 1164.0, 71),
    "US:AAPL": (Market.US, 238.0, 29),
    "US:NVDA": (Market.US, 142.0, 31),
    "US:MSFT": (Market.US, 446.8, 73),
    "US:META": (Market.US, 618.2, 79),
    "US:AMZN": (Market.US, 229.4, 83),
    "US:TSLA": (Market.US, 432.9, 89),
    "US:SPY": (Market.US, 595.0, 43),
    "US:QQQ": (Market.US, 515.0, 47),
    "US:GLD": (Market.US, 244.0, 97),
    "CRYPTO:BTCUSDT": (Market.CRYPTO, 96400.0, 37),
    "CRYPTO:ETHUSDT": (Market.CRYPTO, 3420.0, 53),
    "CRYPTO:SOLUSDT": (Market.CRYPTO, 214.6, 101),
    "CRYPTO:XRPUSDT": (Market.CRYPTO, 2.38, 103),
    "CRYPTO:DOGEUSDT": (Market.CRYPTO, 0.3125, 59),
}

_YAHOO_INTERVAL_RANGE: dict[str, tuple[str, str]] = {
    "1m": ("1m", "5d"),
    "5m": ("5m", "5d"),
    "15m": ("15m", "1mo"),
    "1h": ("60m", "3mo"),
    "4h": ("60m", "6mo"),
    "1d": ("1d", "1y"),
    "1D": ("1d", "1y"),
}

_CACHE: dict[tuple[str, str], tuple[float, Market, pd.DataFrame, DataSourceTier]] = {}
_CACHE_TTL_SECONDS = 60.0


def round_for_price(val: float) -> float:
    """Dynamic decimal precision matching web/src/lib/format.ts."""
    if not math.isfinite(val):
        return 0.0
    av = abs(val)
    if av >= 10:
        return round(val, 2)
    if av >= 1:
        return round(val, 3)
    if av >= 0.01:
        return round(val, 4)
    return round(val, 6)


def infer_market(symbol: str) -> Market:
    if symbol in DEFAULT_SYMBOLS:
        return DEFAULT_SYMBOLS[symbol][0]
    prefix = symbol.split(":", 1)[0].upper() if ":" in symbol else "NSE"
    if prefix == "US":
        return Market.US
    if prefix == "CRYPTO":
        return Market.CRYPTO
    return Market.INDIA


def to_yahoo_symbol(symbol: str) -> str:
    prefix, raw = symbol.split(":", 1) if ":" in symbol else ("NSE", symbol)
    prefix = prefix.upper()
    ticker = raw.upper()
    if prefix == "CRYPTO":
        base = ticker.removesuffix("USDT").removesuffix("USD")
        return f"{base}-USD"
    if prefix == "US":
        return ticker
    if ticker == "NIFTY":
        return "^NSEI"
    if ticker == "BANKNIFTY":
        return "^NSEBANK"
    return f"{ticker}.NS"


def normalize_timeframe(timeframe: str) -> str:
    tf = timeframe.strip()
    if tf.lower() == "1d":
        return "1D"
    if tf in TIMEFRAME_RULES:
        return tf
    raise ValueError(f"Unsupported timeframe '{timeframe}'. Choose from {sorted(TIMEFRAME_RULES)}")


def generate_demo_bars(symbol: str, timeframe: str = "5m", n: int = 160) -> tuple[Market, pd.DataFrame]:
    market = infer_market(symbol)
    _, start_px, seed = DEFAULT_SYMBOLS.get(symbol, (market, 1000.0, 41))
    freq_map = {"1m": "1min", "5m": "5min", "15m": "15min", "1h": "1h", "4h": "4h", "1D": "1D"}
    freq = freq_map.get(normalize_timeframe(timeframe), "5min")
    rng = np.random.default_rng(seed + sum(ord(c) for c in timeframe))
    end_ts = datetime.now(timezone.utc).replace(second=0, microsecond=0)
    times = pd.date_range(end=end_ts, periods=n, freq=freq, tz="UTC")
    step = start_px * (0.006 if timeframe in ("1D", "4h") else 0.0022)
    base = start_px + np.cumsum(rng.normal(step * 0.04, step, size=n))
    if n >= 45:
        base[35:45] += np.linspace(0, step * 7.5, 10)
    if n >= 85:
        base[75:85] -= np.linspace(0, step * 6.5, 10)
    if n >= 128:
        base[115:128] += np.linspace(0, step * 9.0, 13)
    base = np.maximum(base, max(start_px * 0.1, 1e-6))
    opens = base
    closes = np.maximum(base + rng.normal(0.0, step * 0.45, size=n), 1e-6)
    highs = np.maximum(opens, closes) + np.abs(rng.normal(step * 0.25, step * 0.2, size=n))
    lows = np.maximum(np.minimum(opens, closes) - np.abs(rng.normal(step * 0.25, step * 0.2, size=n)), 1e-6)
    vol = rng.integers(800, 12000, size=n).astype(float)
    df = pd.DataFrame(
        {
            "time": times,
            "open": opens,
            "high": highs,
            "low": lows,
            "close": closes,
            "volume": vol,
            "data_source_tier": DataSourceTier.RESEARCH_ONLY.value,
        }
    )
    return market, df


def _fetch_yahoo_ohlcv(symbol: str, timeframe: str, n: int = 180) -> pd.DataFrame:
    tf = normalize_timeframe(timeframe)
    interval, rng = _YAHOO_INTERVAL_RANGE.get(tf, ("5m", "5d"))
    yahoo_sym = to_yahoo_symbol(symbol)
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{yahoo_sym}"
    resp = httpx.get(
        url,
        params={"interval": interval, "range": rng},
        headers={"User-Agent": "Mozilla/5.0 (blockdesk/2.0)"},
        timeout=5.0,
    )
    resp.raise_for_status()
    payload: dict[str, Any] = resp.json()
    result = (payload.get("chart") or {}).get("result") or []
    if not result:
        raise ValueError(f"Empty Yahoo response for {yahoo_sym}")
    node = result[0]
    timestamps = node.get("timestamp") or []
    quotes = ((node.get("indicators") or {}).get("quote") or [{}])[0]
    opens = quotes.get("open") or []
    highs = quotes.get("high") or []
    lows = quotes.get("low") or []
    closes = quotes.get("close") or []
    vols = quotes.get("volume") or []

    rows: list[dict[str, Any]] = []
    for i, ts in enumerate(timestamps):
        if i >= len(opens) or i >= len(highs) or i >= len(lows) or i >= len(closes):
            continue
        o, h, l, c = opens[i], highs[i], lows[i], closes[i]
        if None in (o, h, l, c):
            continue
        v = vols[i] if i < len(vols) and vols[i] is not None else 0.0
        rows.append(
            {
                "time": pd.to_datetime(int(ts), unit="s", utc=True),
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(c),
                "volume": float(v),
                "data_source_tier": DataSourceTier.EXCHANGE_PUBLIC.value,
            }
        )
    if len(rows) < 10:
        raise ValueError(f"Insufficient live bars ({len(rows)}) for {yahoo_sym}")
    df = pd.DataFrame(rows).sort_values("time").drop_duplicates(subset=["time"], keep="last")
    if tf == "4h":
        from blockdesk.data.store import resample_ohlcv
        df = resample_ohlcv(df, "4h")
    return df.tail(n).reset_index(drop=True)


def load_bars(
    symbol: str,
    timeframe: str = "5m",
    n: int = 160,
    source: str = "auto",
    store: MarketDataStore | None = None,
) -> tuple[Market, pd.DataFrame, DataSourceTier, bool]:
    """Load OHLCV bars from cache, DuckDB/Parquet store, live Yahoo feed, or clearly labeled demo fallback.

    Returns (market, df, data_source_tier, is_synthetic_orderflow).
    """
    tf = normalize_timeframe(timeframe)
    market = infer_market(symbol)
    src = source.lower()
    cache_key = (symbol.upper(), tf)

    if src == "demo":
        mkt, df = generate_demo_bars(symbol, timeframe=tf, n=n)
        return mkt, df, DataSourceTier.RESEARCH_ONLY, True

    if src in ("auto", "store") and store is not None:
        try:
            df = store.read_bars(market, symbol, timeframe=tf)
            if len(df) >= 10:
                raw_tier = str(df["data_source_tier"].iloc[-1]) if "data_source_tier" in df.columns else DataSourceTier.EXCHANGE_PUBLIC.value
                tier = DataSourceTier(raw_tier) if raw_tier in {t.value for t in DataSourceTier} else DataSourceTier.EXCHANGE_PUBLIC
                return market, df.tail(n).reset_index(drop=True), tier, tier == DataSourceTier.RESEARCH_ONLY
        except FileNotFoundError:
            if src == "store":
                raise

    if src in ("auto", "live"):
        cached = _CACHE.get(cache_key)
        if cached and (time.monotonic() - cached[0]) < _CACHE_TTL_SECONDS:
            return cached[1], cached[2].tail(n).reset_index(drop=True), cached[3], False
        try:
            df = _fetch_yahoo_ohlcv(symbol, tf, n=max(n, 220))
            _CACHE[cache_key] = (time.monotonic(), market, df, DataSourceTier.EXCHANGE_PUBLIC)
            if store is not None:
                try:
                    store.write_bars(market, symbol, tf, df, tier=DataSourceTier.EXCHANGE_PUBLIC)
                except Exception:
                    pass
            return market, df.tail(n).reset_index(drop=True), DataSourceTier.EXCHANGE_PUBLIC, False
        except Exception:
            if src == "live":
                raise

    # Explicit fail-safe fallback strictly tagged research_only (blocked from LIVE mode)
    mkt, df = generate_demo_bars(symbol, timeframe=tf, n=n)
    return mkt, df, DataSourceTier.RESEARCH_ONLY, True
