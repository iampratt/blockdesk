from __future__ import annotations

from pydantic import BaseModel


class StrategyExpectation(BaseModel):
    expected_expectancy_r: float
    expectancy_floor_r: float
    max_expected_drawdown_pct: float


class DecayDecision(BaseModel):
    action: str  # "continue" | "size_down" | "pause"
    size_multiplier: float
    reason: str
    auto_reenable: bool = False


def check_strategy_decay(
    expectation: StrategyExpectation,
    live_expectancy_r: float,
    live_drawdown_pct: float,
) -> DecayDecision:
    """Compare live results to expected backtest range; never auto-re-enables a paused strategy."""
    if live_drawdown_pct >= expectation.max_expected_drawdown_pct:
        return DecayDecision(
            action="pause",
            size_multiplier=0.0,
            reason=f"Live drawdown {live_drawdown_pct:.2%} exceeded expected max {expectation.max_expected_drawdown_pct:.2%}.",
            auto_reenable=False,
        )
    if live_expectancy_r < expectation.expectancy_floor_r:
        return DecayDecision(
            action="size_down",
            size_multiplier=0.5,
            reason=f"Live expectancy {live_expectancy_r:.2f}R fell below floor {expectation.expectancy_floor_r:.2f}R.",
            auto_reenable=False,
        )
    return DecayDecision(
        action="continue",
        size_multiplier=1.0,
        reason="Live metrics remain within expected range.",
        auto_reenable=False,
    )
