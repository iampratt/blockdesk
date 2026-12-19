# Regulatory & API Compliance (`docs/COMPLIANCE.md`)

**Disclaimer:** This document summarizes publicly available regulatory rules as of **2026-12-19** for engineering guardrails. It is **not legal or tax advice**. Confirm exact broker agreements and local tax obligations before placing any live order.

## 1. India (NSE / BSE — SEBI Retail Algo-Trading Framework)

**Key circular:** SEBI Circular dated **February 4, 2025** (*"Safer participation of retail investors in Algorithmic trading"*), fully operational across brokers from **April 1, 2026**.

| Requirement | Rule | How `blockdesk` Enforces It |
| --- | --- | --- |
| **Static IP Whitelisting** | All API order requests must originate from a registered **static IP** (primary + optional secondary). Dynamic/unregistered IPs are rejected at the broker gateway. | Documented in Phase 5 live checklist; `bd doctor` warns if static IP flag is unconfirmed for India live mode. |
| **Order Rate Limit & Algo ID** | Self-coded retail algos operating under **10 orders per second (OPS)** per exchange segment use a generic system Algo ID (e.g., `99999`) without individual exchange algo registration. Above 10 OPS requires formal exchange registration through the broker. | Risk engine enforces hard `max_orders_per_minute` and token-bucket throttling well below 10 OPS by default. |
| **Daily 2FA / Session Expiry** | Persistent infinite refresh tokens are prohibited; **daily 2FA** login is required every trading day. | Adapter fails closed if session token is expired/invalid; never stores passwords to auto-bypass 2FA. |
| **Broker as Principal** | Broker vets/approves third-party algo platforms. White-box (user's own visible code) follows standard retail API compliance. Black-box vendor strategies require SEBI Research Analyst (RA) registration. | `blockdesk` runs strictly as user-owned **white-box** local software on the user's own broker API keys. |
| **Auditability** | Every API order is tagged as an algo order with client/strategy traceability. | Append-only audit log records every signal, decision, order, fill, and risk rejection. |

## 2. United States (Equities & Options — FINRA / SEC)

**Major 2026 update:** The legacy **$25,000 Pattern Day Trader (PDT) rule** (4+ day trades in 5 business days) was **overhauled by SEC approval on April 14, 2026** and became **effective June 4, 2026** (with an 18-month broker-dealer phase-in window through **October 20, 2027**).

| Rule | Current Standard | How `blockdesk` Enforces It |
| --- | --- | --- |
| **PDT Removal & Rule 4210** | $25,000 PDT minimum and 4-in-5 day-trade counter are eliminated, replaced by **real-time intraday margin standards (FINRA Rule 4210)**. During the phase-in until Oct 20, 2027, individual brokers may transition at different speeds. | Risk engine checks **broker-reported buying power & intraday margin excess** in real time before every order, and exposes an optional legacy PDT counter toggle for brokers still transitioning. |
| **Reg T Minimum** | Standard **$2,000** minimum equity still applies for margin accounts. | Pre-trade check blocks margin orders if account equity < broker minimum. |
| **Market Data Tier** | Alpaca Basic (free) provides **IEX-only** equities data, 200 req/min, 30 WS symbols, 15m delayed historical REST, and indicative options data. | Rate-limit guard + staleness check (`max_bar_age_seconds`). Never assume IEX fills equal consolidated SIP prices. |

## 3. Crypto Exchanges (API Terms & Rate Limits)

| Exchange | Auth & Security | Rate-Limit Model | Behavioral / Enforcement Notes |
| --- | --- | --- | --- |
| **Binance** | Prefer **Ed25519** keys + mandatory IP whitelisting. No withdrawal permission. | Request-weight model (~6,000 weight/min Spot IP; ~2,400/min Futures; order caps e.g. 100/10s, 200k/24h). | ML monitoring flags excessive cancel-to-fill ratios or quote stuffing → `HTTP 429` then `HTTP 418` IP ban (2 min to 3 days). |
| **Bybit** | HMAC SHA256 signed requests with strict timestamps. | Per-second tiered by VIP level. | `HTTP 429` throttling; API terms put full bot-bug liability on the user. |
| **Coinbase (Advanced Trade)** | CDP API keys; supports server-side safety caps. | Lazy-fill token bucket (~10 req/s public IP, ~15–30 req/s private). | Dynamic tightening during high volatility; implement exponential backoff + jitter. |

`blockdesk` guards for all crypto adapters:
- Lowest-privilege API keys only (**read + trade**, **never withdraw**).
- Client-side token-bucket rate limiter + exponential backoff with jitter on `HTTP 429`.
- Order-to-trade ratio warning in `bd doctor` / OMS metrics.

## 4. Data Sourcing & Tax Export
- **Research-only feeds (`yfinance`):** Flagged `data_source_tier = research_only` in metadata. Blocked from live order generation.
- **No scraped feeds:** `tvscreener` and TradingView scraping are excluded.
- **Tax/Trade Export:** Per-market CSV/JSON trade-ledger exports available via `GET /api/export/journal?format=csv|json` and `GET /api/export/risk` (INR for NSE/BSE with fee/STT/stamp duty columns; USD for US stocks/options; UTC timestamps for crypto).

## 5. Pre-Live Compliance Verification Checklist (Gate G)
Run every item before ever enabling a live broker adapter (`live_enabled` remains `False` by default):

- [ ] **Static IP & OPS (India / SEBI April 2026):** Confirm primary/secondary static IP registered with Zerodha/Upstox/OpenAlgo; verify `max_orders_per_minute` keeps throughput strictly `< 10 OPS`.
- [ ] **Daily 2FA Session Expiry:** Confirm `ZerodhaKiteAdapter` fails closed when `KITE_ACCESS_TOKEN` is missing or expired (`test_broker_adapters.py`). Never store passwords or bypass 2FA.
- [ ] **Secrets & Auth Guard:** Store broker keys in OS `keyring` / secrets manager (never `.env` committed to git). Set `BLOCKDESK_API_TOKEN` and explicit `BLOCKDESK_CORS_ORIGINS` before hosting the API outside `127.0.0.1`.
- [ ] **Freeze-Limit Auto-Slice (NFO/BFO):** Verify `summarize_autoslice_response` handles partial child rejections and reconciles exact net quantity.
- [ ] **Data Tier Gate:** Confirm no `research_only` feed (`demo` / Yahoo Finance) can trigger live orders (`validate_live_data_tier`).
- [ ] **Stale-Price & Kill-Switch Fail-Closed:** Confirm `POST /api/orders` rejects stale bars (`stale_data`), rejects missing prices (`missing_market_price_load_chart_first`), deduplicates client `idempotency_key`, and trips breaker cleanly via `/api/kill`.
- [ ] **Audit Log Integrity:** Run `bd doctor --json` and confirm `audit_chain_valid: true` with zero leaked secrets (verified locally by `test_resample_1m_parity_and_no_secret_leaks`).
