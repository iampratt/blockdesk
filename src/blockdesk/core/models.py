from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, model_validator


class Market(str, Enum):
    INDIA = "india"
    US = "us"
    CRYPTO = "crypto"


class Mode(str, Enum):
    BACKTEST = "backtest"
    PAPER = "paper"
    LIVE = "live"


class DataSourceTier(str, Enum):
    BROKER_LIVE = "broker_live"
    EXCHANGE_PUBLIC = "exchange_public"
    RESEARCH_ONLY = "research_only"


class OrderSide(str, Enum):
    BUY = "buy"
    SELL = "sell"


class OrderType(str, Enum):
    MARKET = "market"
    LIMIT = "limit"
    STOP = "stop"
    STOP_LIMIT = "stop_limit"


class OrderStatus(str, Enum):
    NEW = "new"
    SUBMITTED = "submitted"
    OPEN = "open"
    PARTIALLY_FILLED = "partially_filled"
    FILLED = "filled"
    CANCELLED = "cancelled"
    REJECTED = "rejected"


class GttType(str, Enum):
    SINGLE = "single"
    OCO = "oco"


def validate_live_data_tier(mode: Mode, tier: DataSourceTier) -> None:
    """Hard gate: unofficial/research-only feeds can never drive live decisions."""
    if mode == Mode.LIVE and tier == DataSourceTier.RESEARCH_ONLY:
        raise PermissionError(
            "Data source tier 'research_only' is blocked in LIVE mode."
        )


class PriceLevel(BaseModel):
    price: float
    bid_volume: float = 0.0
    ask_volume: float = 0.0


class Bar(BaseModel):
    symbol: str
    market: Market
    timeframe: str = "1m"
    time: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float = 0.0
    data_source_tier: DataSourceTier = DataSourceTier.EXCHANGE_PUBLIC
    session_id: str | None = None
    delta: float | None = None
    levels: list[PriceLevel] | None = None
    is_synthetic_orderflow: bool = False


class Instrument(BaseModel):
    symbol: str
    market: Market
    exchange: str
    lot_size: float = 1.0
    tick_size: float = 0.01
    currency: str = "USD"
    freeze_qty: float | None = None


class OrderRequest(BaseModel):
    idempotency_key: str = Field(min_length=1)
    symbol: str
    market: Market
    side: OrderSide
    order_type: OrderType = OrderType.MARKET
    quantity: float = Field(gt=0)
    limit_price: float | None = None
    stop_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None
    strategy_id: str = "manual"
    metadata: dict[str, Any] = Field(default_factory=dict)


class Order(BaseModel):
    order_id: str
    idempotency_key: str
    symbol: str
    market: Market
    side: OrderSide
    order_type: OrderType
    quantity: float
    filled_quantity: float = 0.0
    avg_fill_price: float = 0.0
    limit_price: float | None = None
    stop_price: float | None = None
    stop_loss: float | None = None
    take_profit: float | None = None
    status: OrderStatus = OrderStatus.NEW
    strategy_id: str = "manual"
    created_at: datetime
    updated_at: datetime
    reject_reason: str | None = None


class Fill(BaseModel):
    fill_id: str
    order_id: str
    symbol: str
    market: Market
    side: OrderSide
    quantity: float
    price: float
    fee: float
    tax: float = 0.0
    slippage: float = 0.0
    timestamp: datetime


class Position(BaseModel):
    symbol: str
    market: Market
    quantity: float = 0.0  # >0 long, <0 short
    avg_price: float = 0.0
    realized_pnl: float = 0.0


class GttOrder(BaseModel):
    symbol: str
    market: Market
    side: OrderSide
    gtt_type: GttType
    quantity: float = Field(gt=0)
    trigger_price: float | None = None
    stop_loss_trigger: float | None = None
    target_trigger: float | None = None

    @model_validator(mode="after")
    def _validate_triggers(self) -> GttOrder:
        if self.gtt_type == GttType.SINGLE:
            if self.trigger_price is None or self.trigger_price <= 0:
                raise ValueError("SINGLE GTT requires a positive trigger_price.")
        else:
            if self.stop_loss_trigger is None or self.target_trigger is None:
                raise ValueError("OCO GTT requires stop_loss_trigger and target_trigger.")
            if self.side == OrderSide.BUY and self.stop_loss_trigger >= self.target_trigger:
                raise ValueError(
                    "For long/buy OCO GTT, stop_loss_trigger must be below target_trigger."
                )
            if self.side == OrderSide.SELL and self.stop_loss_trigger <= self.target_trigger:
                raise ValueError(
                    "For short/sell OCO GTT, stop_loss_trigger must be above target_trigger."
                )
        return self


class CostModel(BaseModel):
    """Per-market transaction cost model (configurable defaults, approximate retail rates)."""

    brokerage_bps: float = 0.0
    brokerage_flat: float = 0.0
    exchange_fee_bps: float = 0.0
    tax_bps: float = 0.0  # STT/stamp/GST rough sell/turn proxy
    slippage_bps: float = 2.0

    @classmethod
    def for_market(cls, market: Market) -> CostModel:
        if market == Market.INDIA:
            # Conservative intraday NSE proxy (brokerage capped proxy + STT/stamp/GST)
            return cls(brokerage_bps=3.0, brokerage_flat=0.0, exchange_fee_bps=0.35, tax_bps=2.5, slippage_bps=2.0)
        if market == Market.US:
            # Zero-commission retail equity proxy + regulatory/exchange fees + spread
            return cls(brokerage_bps=0.0, brokerage_flat=0.0, exchange_fee_bps=0.3, tax_bps=0.1, slippage_bps=1.5)
        # Crypto taker default proxy
        return cls(brokerage_bps=10.0, brokerage_flat=0.0, exchange_fee_bps=0.0, tax_bps=0.0, slippage_bps=3.0)

    def estimate(self, notional: float) -> tuple[float, float, float]:
        """Return (fee, tax, slippage_cost) for a given fill notional."""
        fee = self.brokerage_flat + abs(notional) * (self.brokerage_bps + self.exchange_fee_bps) / 10_000.0
        tax = abs(notional) * self.tax_bps / 10_000.0
        slip = abs(notional) * self.slippage_bps / 10_000.0
        return round(fee, 6), round(tax, 6), round(slip, 6)
