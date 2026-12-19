# Running Costs & Free Alternatives (`docs/COSTS.md`)

**Goal:** **$0/month software running cost** in the default local setup. You pay only broker trading brokerage/exchange taxes and any unavoidable broker API fee.

Last checked: **2026-12-19**. Always confirm current vendor pricing pages before signing up for a paid plan.

## India Broker Trading API Pricing (Free First)

| Broker | Trading API Price | Market Data API Price | Notes / Conditions |
| --- | --- | --- | --- |
| **Angel One (SmartAPI)** | **₹0 / month** | **₹0 / month** | Execution, historical & real-time feeds free. Static IP required for API orders (SEBI rule). |
| **Fyers (Standard Plan)** | **₹0 / month** | **₹0 / month** | Standard trading + WebSocket + historical data free. Paid *FYERS Prime* upgrade is optional. |
| **Upstox** | **₹0 / month** | **₹0 / month** | Free API subscription. Verify current per-executed-order API fee on your contract note (historically ~₹10 promotional on some tiers). |
| **Dhan (DhanHQ)** | **₹0 / month** | Optional: **₹499 + GST/mo** (Data API) / ₹999 + GST/mo (Pro) | Trading API, postbacks, positions are free. Data API needed only if pulling live feeds/20-level depth/option chain from Dhan. |
| **Zerodha (Kite Connect)** | **₹0 / month** (Personal) | **₹500 / month** (Connect tier) | Personal tier = orders/GTT/portfolio only (no WS/historical). Connect tier waived with 500 credits if monthly brokerage ≥ ₹2,000. Static IP required. |

> **Hidden India cost to check before Phase 5 live trading:** SEBI's framework requires a **whitelisted static IP** for API order placement. Ask your ISP for a static IP addon or evaluate a low-cost Indian VPS **only** when moving to live India trading. Backtest, paper, and US/crypto development require ₹0.

## System Components & Free Fallbacks

| Component | Default (Core) | Cost Today | Optional Paid Upgrade (Off by Default) | Free Fallback |
| --- | --- | --- | --- | --- |
| Core Runtime / Compute | Local Mac | **$0** | Cloud VPS ($5–$20/mo, optional for 24/7 or static IP) | Local Mac |
| Market Data Store | DuckDB + Parquet | **$0** | None needed | Local filesystem |
| State / OMS / Journal DB | SQLite (WAL) | **$0** | None needed | Local filesystem |
| Crypto Data & Trading | Exchange public APIs via `ccxt` | **$0** (exchange trading fees only) | Paid L2/tick history archives | Public REST/WS via `ccxt` |
| US Stocks / Options Data | Alpaca Basic (IEX feed) | **$0** (200 req/min, 30 WS symbols, 15m hist delay, indicative options) | Alpaca Algo Trader Plus (SIP + full OPRA) | Alpaca Basic IEX; `yfinance` for research only |
| India Data & Execution | OpenAlgo (self-hosted) + free broker API (Angel One / Fyers) | **$0** (brokerage + taxes only) | Dhan Data API (₹499+GST/mo) or Zerodha Connect (₹500/mo) | Angel One SmartAPI or Fyers Standard |
| Historical Research Data | `yfinance` / exchange CSVs | **$0** | Paid historical feeds (Polygon paid, etc. — **out of scope**) | `yfinance` (**research only**) |
| Charting Library | TradingView Lightweight Charts (Apache-2.0) | **$0** | Paid Advanced Charts (**out of scope**) | Lightweight Charts |
| Web UI Hosting | Localhost Next.js | **$0** | Managed hosting (**out of scope**) | `localhost` |
| CI / Testing | GitHub Actions (free tier for public / 2,000 min/mo private) | **$0** | Extra CI minutes | Local `pytest` |
| News & Sentiment | Public RSS feeds | **$0** | Marketaux paid (free tier = 100 req/day) | RSS + local parser |
| AI Helper (Advice Only) | **Off by default**, or local **Ollama** model | **$0** | External paid LLM API key (off by default) | Disabled or Ollama |
| Alerts | Telegram Bot API / Discord Webhook / local desktop | **$0** | Paid SMS/email relays | Telegram / Discord / desktop |

## Total Default Monthly Software Cost
**$0.00 / month** (excluding exchange commissions, slippage, statutory taxes, and optional ISP static IP if trading India live).
