from __future__ import annotations

import math
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd
from pydantic import BaseModel

from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import Bar, CostModel, DataSourceTier, Market, Mode
from blockdesk.risk.engine import RiskConfig, RiskEngine
from blockdesk.signals.smc import detect_smc
from blockdesk.strategies.base import Strategy, StrategyContext


class BacktestReport(BaseModel):
    strategy_id: str
    symbol: str
    market: str
    bars: int
    initial_cash: float
    final_equity: float
    net_return_pct: float
    total_fees_and_tax: float
    total_slippage: float
    max_drawdown_pct: float
    sharpe: float
    sortino: float
    num_fills: int
    num_risk_rejections: int
    overfit_warning: str | None = None


def _compute_metrics(equity_curve: list[float]) -> tuple[float, float, float]:
    if len(equity_curve) < 3:
        return 0.0, 0.0, 0.0
    arr = np.asarray(equity_curve, dtype=float)
    peaks = np.maximum.accumulate(arr)
    dd = np.where(peaks > 0, (peaks - arr) / peaks, 0.0)
    max_dd = float(dd.max())

    rets = np.diff(arr) / np.where(arr[:-1] > 0, arr[:-1], 1.0)
    std = float(rets.std())
    mean = float(rets.mean())
    sharpe = (mean / std * math.sqrt(252.0)) if std > 1e-12 else 0.0
    downside = rets[rets < 0]
    d_std = float(downside.std()) if len(downside) > 1 else 0.0
    sortino = (mean / d_std * math.sqrt(252.0)) if d_std > 1e-12 else 0.0
    return round(max_dd, 4), round(sharpe, 4), round(sortino, 4)


def run_backtest(
    df: pd.DataFrame,
    strategy: Strategy,
    symbol: str,
    market: Market = Market.US,
    timeframe: str = "5m",
    initial_cash: float = 100_000.0,
    risk_config: RiskConfig | None = None,
    swing_length: int = 4,
    db_path: str | Path | None = None,
    trials_tested: int = 1,
) -> BacktestReport:
    """Strictly causal event-driven backtester routing every order through RiskEngine -> PaperBroker."""
    if df.empty:
        raise ValueError("Cannot backtest on empty dataframe.")

    work = df.copy().reset_index(drop=True)
    work["time"] = pd.to_datetime(work["time"], utc=True)

    # Precompute SMC once with strict dual timestamps, then filter strictly by confirmed_at_time <= bar.time
    all_zones = detect_smc(work, swing_length=swing_length, timeframe=timeframe)

    broker = PaperBroker(
        initial_cash=initial_cash,
        default_market=market,
        cost_models={market: CostModel.for_market(market)},
    )
    broker.connect()

    tmp_dir = None
    if db_path is None:
        tmp_dir = tempfile.TemporaryDirectory()
        state_db = Path(tmp_dir.name) / "bt.sqlite"
    else:
        state_db = Path(db_path)

    risk = RiskEngine(risk_config or RiskConfig(), db_path=state_db)
    equity_curve: list[float] = []
    rejects = 0

    try:
        for i in range(len(work)):
            row = work.iloc[i]
            ts = row["time"].to_pydatetime()
            bar = Bar(
                symbol=symbol,
                market=market,
                timeframe=timeframe,
                time=ts,
                open=float(row["open"]),
                high=float(row["high"]),
                low=float(row["low"]),
                close=float(row["close"]),
                volume=float(row.get("volume", 0.0)),
                data_source_tier=DataSourceTier.EXCHANGE_PUBLIC,
            )
            broker.on_bar(bar)
            eq = broker.equity()
            risk.update_equity(eq, now=ts)
            equity_curve.append(eq)

            visible_zones = [z for z in all_zones if z.confirmed_at_time <= ts]
            ctx = StrategyContext(
                mode=Mode.BACKTEST,
                equity=eq,
                positions=broker.positions(),
                history=work.iloc[: i + 1],
                smc_zones=visible_zones,
            )
            for req in strategy.on_bar(bar, ctx):
                decision = risk.evaluate(
                    order=req,
                    equity=eq,
                    last_price=bar.close,
                    bar_age_seconds=0.0,
                    open_positions=broker.positions(),
                    now=ts,
                )
                if decision.allowed:
                    broker.place_order(req)
                else:
                    rejects += 1
    finally:
        if tmp_dir is not None:
            tmp_dir.cleanup()

    final_eq = broker.equity()
    net_ret = (final_eq - initial_cash) / initial_cash
    fills = broker.fills()
    total_fees = sum(f.fee + f.tax for f in fills)
    total_slip = sum(f.slippage for f in fills)
    max_dd, sharpe, sortino = _compute_metrics(equity_curve)

    overfit_warning = None
    if trials_tested >= 10 and sharpe < 1.5:
        overfit_warning = f"Over-fit caution: {trials_tested} trials tested with Sharpe={sharpe:.2f}; validate out-of-sample."
    elif len(fills) < 10:
        overfit_warning = f"Low sample size ({len(fills)} fills): insufficient statistical evidence."

    return BacktestReport(
        strategy_id=strategy.strategy_id,
        symbol=symbol,
        market=market.value,
        bars=len(work),
        initial_cash=initial_cash,
        final_equity=round(final_eq, 2),
        net_return_pct=round(net_ret, 4),
        total_fees_and_tax=round(total_fees, 4),
        total_slippage=round(total_slip, 4),
        max_drawdown_pct=max_dd,
        sharpe=sharpe,
        sortino=sortino,
        num_fills=len(fills),
        num_risk_rejections=rejects,
        overfit_warning=overfit_warning,
    )


def walk_forward_split(
    df: pd.DataFrame,
    strategy: Strategy,
    symbol: str,
    market: Market = Market.US,
    train_ratio: float = 0.7,
) -> dict[str, BacktestReport]:
    split = int(len(df) * train_ratio)
    train_df = df.iloc[:split].reset_index(drop=True)
    test_df = df.iloc[split:].reset_index(drop=True)
    return {
        "in_sample": run_backtest(train_df, strategy, symbol=symbol, market=market),
        "out_of_sample": run_backtest(test_df, strategy, symbol=symbol, market=market),
    }
