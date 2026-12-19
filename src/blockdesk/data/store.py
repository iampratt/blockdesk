from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import duckdb
import pandas as pd

from blockdesk.core.models import DataSourceTier, Market

MARKET_TZ: dict[Market, ZoneInfo] = {
    Market.INDIA: ZoneInfo("Asia/Kolkata"),
    Market.US: ZoneInfo("America/New_York"),
    Market.CRYPTO: ZoneInfo("UTC"),
}

TIMEFRAME_RULES: dict[str, str] = {
    "1m": "1min",
    "5m": "5min",
    "15m": "15min",
    "1h": "1h",
    "4h": "4h",
    "1D": "1D",
}


def resample_ohlcv(df: pd.DataFrame, timeframe: str) -> pd.DataFrame:
    """Derive higher-timeframe OHLCV from canonical lower-timeframe (e.g. 1m) bars."""
    if timeframe not in TIMEFRAME_RULES:
        raise ValueError(f"Unsupported timeframe '{timeframe}'. Choose from {sorted(TIMEFRAME_RULES)}")
    if df.empty:
        return df.copy()
    work = df.copy()
    work["time"] = pd.to_datetime(work["time"], utc=True)
    work = work.set_index("time").sort_index()
    agg = {
        "open": "first",
        "high": "max",
        "low": "min",
        "close": "last",
        "volume": "sum",
    }
    if "data_source_tier" in work.columns:
        agg["data_source_tier"] = "first"
    out = work.resample(TIMEFRAME_RULES[timeframe], label="right", closed="left").agg(agg)
    out = out.dropna(subset=["open", "high", "low", "close"]).reset_index()
    return out


def check_data_quality(df: pd.DataFrame, expected_freq_minutes: int | None = None) -> dict[str, object]:
    """Run gap and bad-tick checks on an OHLCV dataframe."""
    if df.empty:
        return {"rows": 0, "bad_ticks": 0, "duplicates": 0, "gaps": 0, "ok": False}
    times = pd.to_datetime(df["time"], utc=True)
    duplicates = int(times.duplicated().sum())
    bad_ohlc = int(
        (
            (df["high"] < df["low"])
            | (df["high"] < df["open"])
            | (df["high"] < df["close"])
            | (df["low"] > df["open"])
            | (df["low"] > df["close"])
            | (df["volume"] < 0)
            | (df[["open", "high", "low", "close"]].isna().any(axis=1))
        ).sum()
    )
    gaps = 0
    if expected_freq_minutes is not None and len(times) > 1:
        diffs = times.sort_values().diff().dropna().dt.total_seconds() / 60.0
        gaps = int((diffs > expected_freq_minutes * 1.5).sum())
    return {
        "rows": len(df),
        "bad_ticks": bad_ohlc,
        "duplicates": duplicates,
        "gaps": gaps,
        "ok": (bad_ohlc == 0 and duplicates == 0),
    }


def to_market_time(ts: datetime, market: Market) -> datetime:
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(MARKET_TZ[market])


class MarketDataStore:
    """Embedded DuckDB + Parquet store partitioned by market/symbol/timeframe."""

    def __init__(self, root_dir: str | Path = "data") -> None:
        self.root_dir = Path(root_dir)
        self.root_dir.mkdir(parents=True, exist_ok=True)
        self._conn = duckdb.connect(":memory:")

    def _parquet_path(self, market: Market, symbol: str, timeframe: str) -> Path:
        safe_symbol = symbol.replace("/", "_").replace(":", "_").upper()
        p = self.root_dir / market.value / safe_symbol / timeframe
        p.mkdir(parents=True, exist_ok=True)
        return p / "bars.parquet"

    def write_bars(
        self,
        market: Market,
        symbol: str,
        timeframe: str,
        df: pd.DataFrame,
        tier: DataSourceTier = DataSourceTier.EXCHANGE_PUBLIC,
    ) -> Path:
        work = df.copy()
        work["time"] = pd.to_datetime(work["time"], utc=True)
        work["data_source_tier"] = tier.value
        work = work.sort_values("time").drop_duplicates(subset=["time"], keep="last")
        out_path = self._parquet_path(market, symbol, timeframe)
        work.to_parquet(out_path, index=False)
        return out_path

    def read_bars(
        self,
        market: Market,
        symbol: str,
        timeframe: str = "1m",
        start: datetime | None = None,
        end: datetime | None = None,
    ) -> pd.DataFrame:
        canonical = self._parquet_path(market, symbol, timeframe)
        if canonical.exists():
            path = canonical
            need_resample = False
        else:
            base = self._parquet_path(market, symbol, "1m")
            if not base.exists():
                raise FileNotFoundError(f"No data for {market.value}/{symbol} ({timeframe} or 1m).")
            path = base
            need_resample = timeframe != "1m"

        query = "SELECT * FROM read_parquet(?) WHERE 1=1"
        params: list[object] = [str(path)]
        if start is not None:
            query += " AND time >= ?"
            params.append(start)
        if end is not None:
            query += " AND time <= ?"
            params.append(end)
        query += " ORDER BY time ASC"
        df = self._conn.execute(query, params).fetchdf()
        if need_resample:
            df = resample_ohlcv(df, timeframe)
        return df

    def list_datasets(self) -> list[dict[str, str]]:
        datasets: list[dict[str, str]] = []
        for parquet_file in sorted(self.root_dir.glob("*/*/*/bars.parquet")):
            parts = parquet_file.relative_to(self.root_dir).parts
            datasets.append(
                {"market": parts[0], "symbol": parts[1], "timeframe": parts[2], "path": str(parquet_file)}
            )
        return datasets
