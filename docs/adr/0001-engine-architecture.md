# ADR 0001: Event-Driven Strategy & Backtest Engine

- **Status:** Proposed (awaiting Phase 0 approval)
- **Date:** 2026-12-19

## Context

`blockdesk` must run the **exact same strategy code** across `backtest`, `paper`, and `live` modes for intraday, swing, and positional trading across India (NSE/BSE), US stocks/options, and crypto. It must also enforce strict pre-trade risk checks, idempotency, SMC no-look-ahead guarantees, and zero paid dependencies.

## Options Compared

| Option | License | Backtest→Live Parity | Strengths | Trade-offs |
| --- | --- | --- | --- | --- |
| **Own lightweight event-driven Python engine** | Own code | **100% by design** | Minimal code, exact RiskEngine gate between strategy and broker, native SMC + market-cost modeling (STT/stamp/slippage), zero heavy native build deps, easy to test & audit. | Not built for HFT/nanosecond tick matching (which is explicitly a non-goal). |
| **NautilusTrader** | LGPL-3.0+ | High | Fast Rust core, battle-tested event model, native adapters. | Heavy native/build complexity, steeper learning curve, extra glue to enforce our custom Gate G / SEBI / risk audit contracts and OpenAlgo India bridge. |
| **LEAN (QuantConnect)** | Apache-2.0 | High | Rich multi-asset engine. | Requires C#/.NET runtime alongside Python; large codebase. |
| **vectorbt** | Apache-2.0 + Commons Clause | Low (vectorized research only) | Very fast parameter sweeps. | Commons Clause restricts commercial/product reuse; still needs a separate live engine. |
| **Freqtrade** | GPL-3.0 | High (crypto only) | Mature crypto dry-run/hyperopt. | GPL-3.0 forbids copying code; crypto-focused, poor fit for India/US equities/options. |

## Decision

Build a **small, clean, own event-driven Python 3.12 engine** with a single `Strategy` interface driven by typed `BarEvent` / `TickEvent` / `FillEvent` messages, sitting behind a mandatory `RiskEngine` and talking to a single `BrokerAdapter` protocol (`connect`, `subscribe_bars`, `subscribe_ticks`, `place_order`, `cancel_order`, `positions`, `balances`, `orders`, `fills`, `instruments`, `market_calendar`).

- **Backtest mode** replays closed bars chronologically (strictly enforcing no look-ahead) through a simulated `PaperBroker` with per-market fee, tax, spread, lot-size, and slippage models.
- **Paper mode** subscribes to live public/free broker feeds and routes orders to `PaperBroker`.
- **Live mode** routes orders through the selected live `BrokerAdapter`, gated by `LIVE_ENABLED=true`, signed config, Gate G approval, interactive confirmation, and reconciliation.

## Re-evaluation Trigger

Revisit **NautilusTrader** (as an optional unmodified LGPL dependency) only if future strategies require sub-second L2 tick-level backtest performance that Python + NumPy/Polars cannot achieve.
