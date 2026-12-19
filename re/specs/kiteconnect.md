# Behavior Spec: Zerodha `pykiteconnect` (Clean-Room)

- **Target:** `zerodha/pykiteconnect` (MIT License) — user's active India broker (**Zerodha Kite**).
- **Scope:** API contract shapes, authentication lifecycle, WebSocket modes, and v5.2 order features. No copied code.
- **Method:** Official README and SDK capability review.

## Authentication & Session Lifecycle (Daily 2FA Compliant)
1. Redirect user to Kite's login URL (`login_url()`), where the user completes credentials + **daily 2FA** (TOTP/app).
2. Receive one-time `request_token` on the registered redirect URL.
3. Exchange `request_token` + `api_secret` for a short-lived daily `access_token` (`generate_session`).
4. `blockdesk` stores `api_key`, `api_secret`, and daily `access_token` in the **OS keychain / env vars** — never in git, logs, or web UI.
5. On expiry (daily morning reset), fail closed and prompt user to re-authenticate. Never automate/bypass 2FA.

## Core Execution & Portfolio Capabilities
- **Orders:** Regular, AMO, Iceberg/Cover/Bracket variants; order types (`MARKET`, `LIMIT`, `SL`, `SL-M`); products (`CNC`, `MIS`, `NRML`); validity (`DAY`, `IOC`, `TTL`).
- **Auto-Slice Orders (v5.2):** Automatically splits orders exceeding exchange freeze limits into smaller child orders, returning a `parent order_id` plus `children[]` (each child either `order_id` or `error` payload). **Important for `blockdesk` OMS:** Track partial child rejections cleanly and reconcile net filled quantity!
- **GTT (Good Till Triggered):** Native `SINGLE` and `OCO` trigger orders (aligned with OpenAlgo's Zerodha GTT module).
- **Books & Account:** `orders()`, `trades()`, `positions()`, `holdings()`, `margins()`, `instruments()`.
- **Mutual Funds:** Separate endpoints (out of scope for intraday/swing core).

## Streaming Market Data (`KiteTicker` WebSocket)
- Subscribes by numeric `instrument_token` (requires maintaining a daily instrument master map between `EXCHANGE:TRADINGSYMBOL` and `instrument_token`).
- Supports 3 streaming modes:
  - `MODE_LTP` (minimal last price)
  - `MODE_QUOTE` (OHLC, volume, average price, last qty)
  - `MODE_FULL` (adds **5-level market depth**, OI, timestamps) — ideal for live DOM / order-flow feed!

## Cost & Compliance Reminders
- **Personal Tier:** ₹0/month (orders, GTT, portfolio; **no** WebSocket ticks or historical candles).
- **Connect Tier:** ₹500/month (includes WebSocket + historical candles; **waived** with 500 developer credits when monthly brokerage ≥ ₹2,000).
- **SEBI Rule:** Whitelisted **static IP** required for API order placement; stay under 10 OPS (`max_orders_per_minute` guard in `RiskEngine`).

## What `blockdesk` Builds in Phase 4
- Direct `ZerodhaKiteAdapter` implementing our unified `BrokerAdapter` protocol alongside the `OpenAlgoAdapter` REST bridge so the user can choose either direct Kite Connect or OpenAlgo.
- Pre-trade freeze-quantity splitter integrated with `RiskEngine` so every child order passes idempotency and rate limits.
