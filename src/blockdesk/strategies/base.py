from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass

import pandas as pd

from blockdesk.core.models import Bar, Mode, OrderRequest, Position
from blockdesk.signals.smc import SmcZone


@dataclass
class StrategyContext:
    """Read-only context delivered identically in backtest, paper, and live modes."""

    mode: Mode
    equity: float
    positions: dict[str, Position]
    history: pd.DataFrame  # closed bars up to and including current bar ONLY
    smc_zones: list[SmcZone]  # strictly filtered to confirmed_at_time <= current bar time


class Strategy(ABC):
    """Single strategy contract — runs unchanged across backtest, paper, and live."""

    strategy_id: str = "base"

    @abstractmethod
    def on_bar(self, bar: Bar, ctx: StrategyContext) -> list[OrderRequest]:
        """Return zero or more order requests for the current closed bar."""
