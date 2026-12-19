from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd

from blockdesk.backtest.engine import run_backtest, walk_forward_split
from blockdesk.core.models import DataSourceTier, Market
from blockdesk.data.store import MarketDataStore, check_data_quality, resample_ohlcv
from blockdesk.signals.indicators import compute, list_indicators
from blockdesk.strategies.samples import (
    EmaTrendSwingStrategy,
    FvgFillStrategy,
    OpeningRangeBreakoutStrategy,
    SmcOrderBlockRetestStrategy,
    VwapMeanReversionStrategy,
)


def _sample_1m_data(n: int = 180) -> pd.DataFrame:
    rng = np.random.default_rng(7)
    times = pd.date_range("2026-01-05 09:15", periods=n, freq="1min", tz="UTC")
    base = 500.0 + np.cumsum(rng.normal(0.05, 0.9, size=n))
    if n >= 50:
        base[40:50] += np.linspace(0, 15.0, 10)
    if n >= 90:
        base[80:90] -= np.linspace(0, 12.0, 10)
    if n >= 135:
        base[120:135] += np.linspace(0, 18.0, 15)
    opens = base
    closes = base + rng.normal(0.0, 0.5, size=n)
    highs = np.maximum(opens, closes) + np.abs(rng.normal(0.3, 0.2, size=n))
    lows = np.minimum(opens, closes) - np.abs(rng.normal(0.3, 0.2, size=n))
    vol = rng.integers(500, 5000, size=n).astype(float)
    return pd.DataFrame(
        {"time": times, "open": opens, "high": highs, "low": lows, "close": closes, "volume": vol}
    )


def test_data_store_duckdb_parquet_and_resampler(tmp_path: Path) -> None:
    df = _sample_1m_data(120)
    q = check_data_quality(df, expected_freq_minutes=1)
    assert q["ok"] is True

    store = MarketDataStore(tmp_path / "data")
    store.write_bars(Market.INDIA, "RELIANCE", "1m", df, tier=DataSourceTier.EXCHANGE_PUBLIC)
    loaded_1m = store.read_bars(Market.INDIA, "RELIANCE", "1m")
    assert len(loaded_1m) == 120
    assert (loaded_1m["data_source_tier"] == "exchange_public").all()

    loaded_5m = store.read_bars(Market.INDIA, "RELIANCE", "5m")
    assert len(loaded_5m) == len(resample_ohlcv(df, "5m"))
    assert len(store.list_datasets()) == 1


def test_indicator_registry_covers_core_indicators() -> None:
    df = _sample_1m_data(80)
    avail = set(list_indicators())
    for name in ("ema", "atr", "rsi", "macd", "vwap", "anchored_vwap", "supertrend", "volume_profile"):
        assert name in avail
    assert len(compute("ema", df, length=10)) == 80
    assert len(compute("vwap", df)) == 80
    assert len(compute("volume_profile", df, bins=16)) == 16


def test_all_five_sample_strategies_run_in_backtester() -> None:
    df = _sample_1m_data(180)
    for strat in (
        SmcOrderBlockRetestStrategy(),
        FvgFillStrategy(),
        OpeningRangeBreakoutStrategy(),
        VwapMeanReversionStrategy(),
        EmaTrendSwingStrategy(),
    ):
        report = run_backtest(df, strat, symbol="BTC/USDT", market=Market.CRYPTO)
        assert report.bars == 180
        assert report.final_equity > 0

    wf = walk_forward_split(df, EmaTrendSwingStrategy(), symbol="BTC/USDT", market=Market.CRYPTO)
    assert "in_sample" in wf and "out_of_sample" in wf
