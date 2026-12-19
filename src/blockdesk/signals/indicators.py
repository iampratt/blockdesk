from __future__ import annotations

from collections.abc import Callable
from typing import Any

import numpy as np
import pandas as pd

IndicatorFn = Callable[..., pd.Series | pd.DataFrame]
_REGISTRY: dict[str, IndicatorFn] = {}


def register(name: str) -> Callable[[IndicatorFn], IndicatorFn]:
    def _wrap(fn: IndicatorFn) -> IndicatorFn:
        _REGISTRY[name.lower()] = fn
        return fn

    return _wrap


def list_indicators() -> list[str]:
    return sorted(_REGISTRY.keys())


def compute(name: str, df: pd.DataFrame, **kwargs: Any) -> pd.Series | pd.DataFrame:
    key = name.lower()
    if key not in _REGISTRY:
        raise KeyError(f"Unknown indicator '{name}'. Available: {list_indicators()}")
    return _REGISTRY[key](df, **kwargs)


@register("ema")
def ema(df: pd.DataFrame, length: int = 20, column: str = "close") -> pd.Series:
    return df[column].astype(float).ewm(span=length, adjust=False).mean()


@register("atr")
def atr(df: pd.DataFrame, length: int = 14) -> pd.Series:
    high = df["high"].astype(float)
    low = df["low"].astype(float)
    prev_close = df["close"].astype(float).shift(1)
    tr = pd.concat(
        [(high - low), (high - prev_close).abs(), (low - prev_close).abs()], axis=1
    ).max(axis=1)
    return tr.ewm(alpha=1.0 / length, adjust=False).mean()


@register("rsi")
def rsi(df: pd.DataFrame, length: int = 14, column: str = "close") -> pd.Series:
    delta = df[column].astype(float).diff()
    gain = delta.clip(lower=0.0).ewm(alpha=1.0 / length, adjust=False).mean()
    loss = (-delta.clip(upper=0.0)).ewm(alpha=1.0 / length, adjust=False).mean()
    rs = gain / loss.replace(0.0, np.nan)
    return 100.0 - (100.0 / (1.0 + rs))


@register("macd")
def macd(df: pd.DataFrame, fast: int = 12, slow: int = 26, signal: int = 9) -> pd.DataFrame:
    fast_ema = ema(df, length=fast)
    slow_ema = ema(df, length=slow)
    line = fast_ema - slow_ema
    sig = line.ewm(span=signal, adjust=False).mean()
    return pd.DataFrame({"macd": line, "signal": sig, "histogram": line - sig})


@register("vwap")
def vwap(df: pd.DataFrame) -> pd.Series:
    tp = (df["high"].astype(float) + df["low"].astype(float) + df["close"].astype(float)) / 3.0
    vol = df["volume"].astype(float)
    cum_vol = vol.cumsum().replace(0.0, np.nan)
    return (tp * vol).cumsum() / cum_vol


@register("anchored_vwap")
def anchored_vwap(df: pd.DataFrame, anchor_idx: int = 0) -> pd.Series:
    out = pd.Series(np.nan, index=df.index, dtype=float)
    if anchor_idx >= len(df):
        return out
    sub = df.iloc[anchor_idx:]
    out.iloc[anchor_idx:] = vwap(sub).to_numpy()
    return out


@register("supertrend")
def supertrend(df: pd.DataFrame, length: int = 10, multiplier: float = 3.0) -> pd.DataFrame:
    a = atr(df, length=length)
    hl2 = (df["high"].astype(float) + df["low"].astype(float)) / 2.0
    upper = hl2 + multiplier * a
    lower = hl2 - multiplier * a
    close = df["close"].astype(float).to_numpy()
    direction = np.ones(len(df), dtype=int)
    st = np.copy(lower.to_numpy())
    up_arr = upper.to_numpy()
    lo_arr = lower.to_numpy()
    for i in range(1, len(df)):
        if close[i] > up_arr[i - 1]:
            direction[i] = 1
        elif close[i] < lo_arr[i - 1]:
            direction[i] = -1
        else:
            direction[i] = direction[i - 1]
            if direction[i] == 1 and lo_arr[i] < lo_arr[i - 1]:
                lo_arr[i] = lo_arr[i - 1]
            if direction[i] == -1 and up_arr[i] > up_arr[i - 1]:
                up_arr[i] = up_arr[i - 1]
        st[i] = lo_arr[i] if direction[i] == 1 else up_arr[i]
    return pd.DataFrame({"supertrend": st, "direction": direction}, index=df.index)


@register("volume_profile")
def volume_profile(df: pd.DataFrame, bins: int = 24) -> pd.DataFrame:
    if df.empty:
        return pd.DataFrame(columns=["price_low", "price_high", "price_mid", "volume"])
    low_min = float(df["low"].min())
    high_max = float(df["high"].max())
    if high_max <= low_min:
        return pd.DataFrame(
            [{"price_low": low_min, "price_high": high_max, "price_mid": low_min, "volume": float(df["volume"].sum())}]
        )
    edges = np.linspace(low_min, high_max, bins + 1)
    tp = (df["high"].astype(float) + df["low"].astype(float) + df["close"].astype(float)) / 3.0
    hist, _ = np.histogram(tp.to_numpy(), bins=edges, weights=df["volume"].astype(float).to_numpy())
    return pd.DataFrame(
        {
            "price_low": edges[:-1],
            "price_high": edges[1:],
            "price_mid": (edges[:-1] + edges[1:]) / 2.0,
            "volume": hist,
        }
    )
