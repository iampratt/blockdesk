from __future__ import annotations

import numpy as np
import pandas as pd

from blockdesk.ai.advisor import advise_on_risk_digest
from blockdesk.signals.smc import detect_smc


def _sample(seed: int, n: int = 90) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    times = pd.date_range("2026-01-01 09:15", periods=n, freq="5min", tz="UTC")
    base = 100.0 + np.cumsum(rng.normal(0.0, 0.7, size=n))
    base[25:33] += np.linspace(0, 10.0, 8)
    base[55:63] -= np.linspace(0, 9.0, 8)
    opens = base
    closes = base + rng.normal(0.0, 0.35, size=n)
    highs = np.maximum(opens, closes) + np.abs(rng.normal(0.2, 0.2, size=n))
    lows = np.minimum(opens, closes) - np.abs(rng.normal(0.2, 0.2, size=n))
    vol = rng.integers(500, 5000, size=n).astype(float)
    return pd.DataFrame({"time": times, "open": opens, "high": highs, "low": lows, "close": closes, "volume": vol})


def test_smc_ten_samples_strict_causality_and_determinism() -> None:
    """Verify dual-timestamp causality & exact determinism across 10 independent chart samples."""
    for seed in range(1, 11):
        df = _sample(seed)
        zones_a = detect_smc(df, swing_length=3, timeframe="5m")
        zones_b = detect_smc(df, swing_length=3, timeframe="5m")
        assert zones_a == zones_b
        for z in zones_a:
            assert z.confirmed_at_time >= z.anchor_time
            assert z.top >= z.bottom
            assert 0.0 <= z.strength <= 1.0


def test_ai_advisor_disabled_by_default_and_never_places_orders() -> None:
    res = advise_on_risk_digest({"equity": 100_000, "drawdown_pct": 0.02})
    assert res.advice_only is True
    assert res.can_place_orders is False
    assert res.available is False
