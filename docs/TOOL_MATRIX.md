# Tool Matrix (`docs/TOOL_MATRIX.md`)

**Rule:** Do not add a library or external tool to `blockdesk` unless it has a row here with a verified license and decision. Every decision honors `cost_policy` (zero paid SaaS in core) and `legal_rules` (no AGPL/GPL copied into this repo).

Last verified: **2026-12-19**. Star/commit counts should be pinned to exact release tags when installing in Phase 1.

| Category | Tool / Library | License | Fit & Role in `blockdesk` | Cost (Core) | Decision | Notes / Boundary |
| --- | --- | --- | --- | --- | --- | --- |
| **Market Data** | `ccxt` | MIT | Crypto exchange REST + WebSocket OHLCV, tickers, orders | Free | **Use** | Adapter wraps `ccxt` behind `BrokerAdapter`. No withdrawal perms. |
| **Market Data** | `OpenAlgo` (API) | AGPL-3.0 (server) / MIT (PyPI SDK) | India market data & unified execution across ~35 brokers | Free (self-hosted) | **Separate service** | Never copy server code into repo. Call REST/WS API over localhost. |
| **Market Data** | `alpaca-py` | Apache-2.0 | US equities/options data (free IEX feed) & paper/live trading | Free (Basic IEX) | **Use** | Free tier: 200 req/min, 30 WS symbols, 15m historical REST delay, indicative options. |
| **Market Data** | `yfinance` | Apache-2.0 | Historical US/India research downloads | Free | **Use (research only)** | Unofficial feed. Hard-blocked from live trading decisions. |
| **Market Data** | `DuckDB` + Parquet | MIT | Local columnar analytical store for OHLCV, ticks, backtest cache | Free | **Use** | Embedded, zero server. See ADR 0003. |
| **Storage / State** | `SQLite` | Public Domain | OMS state, orders, fills, journal, config audit log | Free | **Use** | Embedded WAL mode, zero server. See ADR 0003. |
| **Broker Connectivity** | `kiteconnect` (Zerodha official SDK) | MIT | Direct India broker adapter (user actively uses Zerodha Kite) | Personal ₹0 / Connect ₹500/mo (waived at ≥₹2k brokerage) | **Use (Phase 4)** | Support direct Kite Connect alongside OpenAlgo so user can pick either path. Static IP + daily 2FA required. |
| **Broker Connectivity** | `OpenBull` | Open-source (confirm exact tag on clone) | Multi-user, multi-broker options platform shaped like OpenAlgo | Free | **Adapt idea** | Study options UX/contract shape in Phase 4. Do not copy unverified code. |
| **Broker Connectivity** | `tt-connect` | Unverified on PyPI snippet (check repo LICENSE before any use) | Unified Python API for India brokers | Free | **Skip (for now)** | Prefer OpenAlgo REST service for isolation and broader broker coverage. Re-evaluate only if license verified MIT/Apache. |
| **Broker Connectivity** | `ib_async` | BSD-2-Clause | Interactive Brokers async Python adapter | Free (broker acct req.) | **Use (Phase 4)** | Optional adapter; IBKR paid market-data subscriptions are out of scope. |
| **SMC / ICT Signals** | `smartmoneyconcepts` (`joshyattridge`) | MIT | Reference Python SMC indicators on pandas OHLC | Free | **Adapt idea / benchmark** | Use to cross-check our own no-look-ahead SMC engine on 10 fixed samples. |
| **SMC / ICT Signals** | `pyvsmc` (`Khaymat`) | MIT | Fast NumPy/Numba SMC engine | Free | **Benchmark / optional** | Compare output & edge cases against our own `docs/SMC_SPEC.md` implementation. |
| **SMC / ICT Signals** | TradingView Pine SMC scripts | Script-specific / TV ToS | Conceptual reference only | Free to read | **Skip code / no scrape** | Do not copy code or scrape via REA. Read math concepts only; implement from first principles. |
| **Indicators** | `pandas-ta` | MIT | Classic technical indicators base | Free | **Use** | Wrap behind unified `IndicatorRegistry` API. |
| **Indicators** | `TA-Lib` | BSD-3-Clause | Fast C-backed indicators (optional accelerator) | Free | **Optional / defer** | Requires native C library build; prefer pure-Python/NumPy/pandas-ta first for painless local Mac install. |
| **Strategy / Backtest** | Own event-driven Python engine | Own code | Single strategy API across backtest, paper, live | Free | **Use (Primary)** | Least code, exact SMC + risk-engine control. See ADR 0001. |
| **Strategy / Backtest** | `NautilusTrader` | LGPL-3.0+ | High-performance Rust/Python event-driven engine | Free | **Adapt idea (defer)** | Heavy native dependency & steeper API surface; keep ADR 0001 option open if tick-level HFT-lite speed is later needed. |
| **Strategy / Backtest** | `LEAN` (QuantConnect) | Apache-2.0 | Multi-asset engine & strategy architecture | Free (engine) | **Adapt idea** | C#/.NET core adds unwanted stack weight; borrow architecture concepts (universe, risk, portfolio construction). |
| **Strategy / Backtest** | `vectorbt` | Apache-2.0 + **Commons Clause** | Fast vectorized parameter sweeps | Free (non-commercial / internal) | **Adapt idea / skip core** | Commons Clause restricts selling products built on it. Use our own NumPy/Polars/DuckDB sweep engine in core. |
| **Strategy / Backtest** | `Freqtrade` | GPL-3.0 | Crypto bot patterns: dry-run, hyperopt, Telegram controls | Free | **Adapt idea only** | GPL-3.0: **do not copy code** into this repo. |
| **Risk / Sizing** | `Riskfolio-Lib` | BSD-3-Clause | Portfolio optimization, risk parity, CVaR, Kelly portfolio | Free | **Use (Phase 2/6)** | Optional import for portfolio allocator; simple risk-parity & capped Kelly implemented directly first. |
| **Risk / Sizing** | `bayesian-kelly` (`sergeisukhovmkt`) | MIT | Bayesian-regularized Kelly under estimation uncertainty | Free | **Adapt idea** | Scale down risk recommendation when trade count `n_eff` is small or edge is uncertain. |
| **Risk / Sizing** | `drawdown-kelly` (`rs-monographs`) | MIT | Ruin-barrier math, drawdown-aware sizing, vol targeting | Free | **Adapt idea** | Powers `blockdesk` Risk Meter drawdown dampening and ruin probability preview. |
| **Risk / Sizing** | `riskguard` (`SilentFleetKK`) | Verify LICENSE on clone | Zero-dep risk layer, drawdown circuit breakers, AI guardrails | Free | **Adapt idea** | Reference for hard pre-trade risk gate & circuit-breaker design. |
| **Regime / Volatility** | `arch` (`bashtage`) | NCSA (permissive) | Lightweight local GARCH/EGARCH volatility forecasting | Free | **Optional (Phase 2/6)** | Runs locally on CPU in ms; feeds volatility-target sizing predictor with $0 LLM cost. |
| **Regime / Volatility** | `hmmlearn` | BSD-3-Clause | Local Hidden Markov Model market-regime detection | Free | **Optional (Phase 2/6)** | Classifies trend/range/high-vol/low-vol regimes locally at $0 cost. |
| **Analytics** | `QuantStats` | Apache-2.0 | Tear sheets, Sharpe/Sortino/drawdown HTML reports | Free | **Use** | Active forks (`quantstats-reloaded`) also Apache-2.0. |
| **Analytics** | `jQuantStats` | MIT | Polars-based newer alternative to QuantStats | Free | **Adapt idea / evaluate** | Lightweight Polars option; compare in Phase 1 before adding both. |
| **Scanner / Screener** | `PKScreener` | MIT | NSE breakout/technical scanner design | Free | **Adapt idea** | Borrow scan categories & scoring ideas for our market-agnostic scanner. |
| **Scanner / Screener** | `tvscreener` | Apache-2.0 (discontinued) | TradingView screener scraper | N/A | **Skip** | Discontinued after TradingView cease-and-desist; removed from PyPI. |
| **Scanner / Screener** | `finviz` (Python) | Unofficial scraper | US stock screener | Free | **Skip (live)** | Unofficial scraping; violates data-quality & ToS rules. |
| **News / Sentiment / AI** | `TradingAgents` (`TauricResearch`) | Apache-2.0 | Multi-agent LLM research architecture | Free (framework) | **Adapt idea** | Advice-only architecture; never triggers orders. |
| **News / Sentiment / AI** | `FinGPT` | MIT (code/adapters) | Financial sentiment LoRA/LLM ideas | Free (base model terms apply) | **Adapt idea (Phase 6)** | Optional; default local LLM is Ollama (free, off by default). |
| **News / Sentiment / AI** | `Market-Sentiment` (`Eric-exe`) | Check repo | News sentiment via Marketaux | Free tier (100 req/day) | **Adapt idea** | Prefer free RSS feeds + optional local Ollama model. |
| **Charting / UI** | `TradingView Lightweight Charts` | Apache-2.0 | Fast canvas candlestick/overlay charting | Free | **Use** | Only free Lightweight Charts. Do **not** use paid Advanced Charts. |
| **Charting / UI** | `OpenBB Platform` | AGPL-3.0 | UI & data-platform design reference | Free | **Adapt idea only** | AGPL-3.0: do not copy code. |
| **Charting / UI** | `OpenTerminalUI` | MIT | Self-hosted terminal layout idea | Free | **Adapt idea** | Study dense layout patterns in Phase 3. |
| **Charting / UI** | `Gloomberb` | MIT (client) / Proprietary (cloud) | Keyboard-driven terminal UX | Free (client) | **Adapt idea** | Study keyboard navigation & command palette patterns. Never use Gloom Cloud. |
| **Charting / UI** | `11charts` (`11charts/11charts-app`) | No formal OSS license (free binary) | Orderflow feature benchmark (footprint, CVD, DOM, TPO, tick replay) | Free | **Skip code / concept only** | No OSS license granted; use feature concepts only (no binary RE, no code/asset reuse). |
| **Charting / UI** | `lightweight-orderflow-charts` (`awahab07`) | MIT | Footprint, market profile, VWAP, volume subcharts on `lightweight-charts` | Free | **Use / adapt** | Strong MIT plugin match for `blockdesk` Phase 3 chart workspace. |

## Core Stack Dependencies (Proposed for ADR 0002)

| Layer | Tool | License | Decision |
| --- | --- | --- | --- |
| Language (Core/CLI/API) | Python 3.12 | PSF | **Use** |
| CLI | `typer` + `rich` | MIT | **Use** |
| API | `fastapi` + `uvicorn` + `pydantic` v2 | MIT / BSD | **Use** |
| Web Frontend | Next.js + TypeScript + Tailwind CSS v4 | MIT | **Use** |
| Charts | `lightweight-charts` | Apache-2.0 | **Use** |
| Dataframes | `pandas` / `polars` + `numpy` | BSD / MIT | **Use** |
| Secrets | OS keychain (`keyring`) + env vars | MIT | **Use** |
| Scheduler | `APScheduler` | MIT | **Use** |
| Testing | `pytest` + `hypothesis` + `mypy` + `ruff` | MIT / MPL-2.0 | **Use** |
