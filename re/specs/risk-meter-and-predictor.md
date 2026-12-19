# Feature Spec: `blockdesk` Risk Meter & Sizing Predictor

Synthesizes `bayesian-kelly`, `drawdown-kelly`, `riskguard`, and `TradingAgents` into one safe, zero-cost feature across CLI (`bd risk`), backend API, and Web UI.

## 1. User Risk Appetite Meter (Manual Control)
A single visual meter/slider (0% → hard safety ceiling) with 3 quick presets:
- **Conservative:** `0.25%`–`0.5%` risk/trade, tight drawdown taper, `1.5%` daily loss stop.
- **Balanced (default):** `0.75%`–`1.0%` risk/trade, `3.0%` daily loss stop.
- **Aggressive (capped):** up to `1.5%`–`2.0%` risk/trade (hard ceiling from config — **never** exceeds `half_kelly` or configured `max_risk_per_trade`).

Live readouts beside the meter (all computed locally in ms, **$0 cost**):
- Dollar/INR risk on next trade & estimated quantity.
- Estimated **probability of hitting drawdown cap** (`P(DD >= cap)`).
- `-10% / -20%` portfolio stress-test impact.
- Current **drawdown dampening multiplier** (e.g., `0.6x` when down 4% from peak).
- Strategy **quarantine / Gate G** status badge.

## 2. Deterministic Risk Predictor (Default, $0, No LLM Needed)
Computes a **recommended risk % range** (never a single fake-precise number) using:
1. **Bayesian-regularized Kelly:** shrinks edge estimate by `n_eff / (n_eff + kappa)`.
2. **Drawdown-constrained Kelly cap:** caps recommendation to satisfy `P(DD >= D) <= α`.
3. **Volatility / Regime adjustment:** scales down in high-volatility regimes (ATR percentile; optional `arch` GARCH / `hmmlearn` HMM in Phase 2/6).
4. **Live-vs-backtest decay check:** if live expectancy drops outside its expected range, recommends cutting size or pausing automatically.

Always displays:
- **Recommended range** (e.g., `0.40% – 0.65%`)
- **Plain-English explanation** of every factor that lowered or raised it (`n_eff=18 low sample`, `high volatility regime`, `-2.4% drawdown taper`).
- **One-click "Apply Suggested"** (user approves — **never** raises hard safety limits).

## 3. Optional Cheap / Local AI Advisor (Off by Default)
- Default backend: **local Ollama** ($0/month). Optional paid API key is off by default.
- Input: structured Risk Meter + stress-test + SMC setup JSON digest.
- Output: **advice only** — plain-language critique, hidden risks, invalidation signs (*"what would prove this trade wrong early"*).
- **Hard guarantee:** AI **cannot** place orders or mutate `RiskEngine` hard limits.
