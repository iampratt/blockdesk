from __future__ import annotations

import numpy as np
import pandas as pd

from blockdesk.signals.smc import detect_smc


def _synthetic_ohlcv(n: int = 120) -> pd.DataFrame:
    rng = np.random.default_rng(42)
    times = pd.date_range("2026-01-01 09:15", periods=n, freq="5min", tz="UTC")
    base = 100.0 + np.cumsum(rng.normal(0.0, 0.8, size=n))
    # Inject a sharp upward impulse to guarantee FVGs & BOS
    base[40:46] += np.linspace(0, 12.0, 6)
    base[70:76] -= np.linspace(0, 14.0, 6)
    opens = base
    closes = base + rng.normal(0.0, 0.4, size=n)
    highs = np.maximum(opens, closes) + np.abs(rng.normal(0.2, 0.25, size=n))
    lows = np.minimum(opens, closes) - np.abs(rng.normal(0.2, 0.25, size=n))
    vol = rng.integers(1000, 10000, size=n).astype(float)
    return pd.DataFrame(
        {"time": times, "open": opens, "high": highs, "low": lows, "close": closes, "volume": vol}
    )


def test_smc_has_zero_lookahead_truncation_invariance() -> None:
    full = _synthetic_ohlcv(120)
    cutoff = 75
    cutoff_time = full["time"].iloc[cutoff - 1]
    truncated = full.iloc[:cutoff].copy().reset_index(drop=True)

    full_zones = detect_smc(full, swing_length=4, timeframe="5m")
    trunc_zones = detect_smc(truncated, swing_length=4, timeframe="5m")

    # Every zone confirmed on or before cutoff MUST match identically
    def _sig(zones):
        return sorted(
            (z.zone_type, z.anchor_time, z.confirmed_at_time, round(z.bottom, 6), round(z.top, 6))
            for z in zones
            if z.confirmed_at_time <= cutoff_time
        )

    assert len(_sig(trunc_zones)) > 0
    assert _sig(full_zones) == _sig(trunc_zones)


def test_smc_fvg_confirmed_on_third_candle_not_second() -> None:
    times = pd.date_range("2026-01-01 09:15", periods=5, freq="5min", tz="UTC")
    df = pd.DataFrame(
        {
            "time": times,
            "open": [100.0, 101.0, 106.0, 107.0, 107.0],
            "high": [101.0, 106.0, 108.0, 108.0, 108.0],
            "low": [99.0, 100.5, 104.0, 105.0, 105.0],
            "close": [100.5, 105.5, 107.0, 107.5, 107.0],
            "volume": [1000.0] * 5,
        }
    )
    fvgs = [z for z in detect_smc(df, swing_length=2) if z.zone_type == "bullish_fvg"]
    assert len(fvgs) == 1
    assert fvgs[0].anchor_time == times[1]
    assert fvgs[0].confirmed_at_time == times[2]
    assert fvgs[0].bottom == 101.0
    assert fvgs[0].top == 104.0
