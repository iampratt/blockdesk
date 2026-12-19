from __future__ import annotations

from datetime import datetime, timezone

import pytest

from blockdesk.brokers.paper import PaperBroker
from blockdesk.core.models import (
    Bar,
    DataSourceTier,
    GttOrder,
    GttType,
    Market,
    Mode,
    OrderRequest,
    OrderSide,
    OrderStatus,
    OrderType,
    validate_live_data_tier,
)
from blockdesk.oms.state_machine import validate_transition


def test_order_state_machine_enforces_valid_transitions() -> None:
    assert validate_transition(OrderStatus.NEW, OrderStatus.SUBMITTED)
    assert validate_transition(OrderStatus.SUBMITTED, OrderStatus.PARTIALLY_FILLED)
    assert validate_transition(OrderStatus.PARTIALLY_FILLED, OrderStatus.FILLED)
    assert not validate_transition(OrderStatus.FILLED, OrderStatus.OPEN)
    assert not validate_transition(OrderStatus.REJECTED, OrderStatus.FILLED)


def test_gtt_oco_rejects_inverted_triggers() -> None:
    with pytest.raises(ValueError):
        GttOrder(
            symbol="RELIANCE",
            market=Market.INDIA,
            side=OrderSide.BUY,
            gtt_type=GttType.OCO,
            quantity=10,
            stop_loss_trigger=2900.0,
            target_trigger=2800.0,  # invalid: SL >= target for long
        )


def test_research_only_feed_blocked_in_live_mode() -> None:
    validate_live_data_tier(Mode.BACKTEST, DataSourceTier.RESEARCH_ONLY)
    validate_live_data_tier(Mode.PAPER, DataSourceTier.RESEARCH_ONLY)
    with pytest.raises(PermissionError):
        validate_live_data_tier(Mode.LIVE, DataSourceTier.RESEARCH_ONLY)


def test_paper_broker_idempotency_and_net_of_cost_fill() -> None:
    broker = PaperBroker(initial_cash=100_000.0, default_market=Market.INDIA)
    broker.connect()
    ts = datetime(2026, 12, 19, 9, 15, tzinfo=timezone.utc)
    broker.on_bar(
        Bar(
            symbol="INFY",
            market=Market.INDIA,
            timeframe="1m",
            time=ts,
            open=1500.0,
            high=1510.0,
            low=1495.0,
            close=1505.0,
            volume=10_000.0,
        )
    )
    req = OrderRequest(
        idempotency_key="idem-100",
        symbol="INFY",
        market=Market.INDIA,
        side=OrderSide.BUY,
        order_type=OrderType.MARKET,
        quantity=10.0,
        strategy_id="test",
    )
    o1 = broker.place_order(req)
    o2 = broker.place_order(req)  # duplicate idempotency key!
    assert o1.order_id == o2.order_id
    assert len(broker.fills()) == 1
    assert broker.fills()[0].fee > 0.0
    assert broker.balances()["cash"] < 100_000.0 - (10.0 * 1505.0)
    assert broker.positions()["INFY"].quantity == 10.0
