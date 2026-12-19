# `blockdesk`

Multi-market, event-driven trading suite for **India (NSE/BSE)**, **US stocks/options**, **ETFs**, **Crypto**, **Mutual Funds (Coin/Groww-style Direct-Growth + Step-Up SIP calc)**, **F&O Option Chain (Black-Scholes Greeks + Payoff Lab)**, and **IPOs / Bonds / SGBs / MCX Commodities / Currency FX** — uniting a scriptable CLI (`bd`) and a refined, chart-first web workstation with **217+ tracked instruments** and **122 Strategy Playbooks**.

> **Disclaimer:** Trading has risk of loss. This software gives no financial advice. Past results do not show future results. Live trading is **OFF by default** and hard-gated behind Gate G.

## 10-Minute Quick Start ($0/Month, Zero Paid Accounts)

### 1. Backend & CLI (`Python 3.12`)

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -e ".[api,dev]"

# Verify environment & live-gate safety
bd doctor --json

# Run a causal SMC backtest (net of fees/tax/slippage)
bd backtest run --strategy smc_ob_retest --symbol DEMO --market us --json

# Check the Risk Meter predictor (Bayesian Kelly + drawdown taper, advice only)
bd risk meter --preset balanced --wins 42 --losses 24 --payoff 1.7 --json

# List all 18 executable strategies & run lookahead / audit verification
bd strategies list --json
bd backtest lookahead --strategy donchian_turtle --json
bd risk audit-verify --json

# Confirm live mode fails closed without Gate G
bd live start --strategy ema_swing --json

# Run the full test suite (52+ backend tests)
pytest -v
```

### 2. Web Terminal (`Next.js` + `lightweight-charts`)

In **terminal 1** (FastAPI backend):
```bash
.venv/bin/uvicorn blockdesk.api.server:app --host 127.0.0.1 --port 8000 --reload
```

In **terminal 2** (Next.js frontend):
```bash
npm --prefix web install
npm --prefix web run dev
```

Open **http://localhost:3000**.

## Key Docs

- [TOOL_MATRIX.md](docs/TOOL_MATRIX.md) — licenses & decisions for every reference tool
- [LICENSES.md](docs/LICENSES.md) — permissive vs. copyleft isolation boundaries
- [COSTS.md](docs/COSTS.md) — $0 default setup + India broker API pricing (free-first)
- [COMPLIANCE.md](docs/COMPLIANCE.md) — SEBI April 2026 static IP/OPS rules, FINRA Rule 4210 PDT removal, crypto API limits
- [SMC_SPEC.md](docs/SMC_SPEC.md) — strictly causal, dual-timestamp SMC definitions
- [RE_LOG.md](docs/RE_LOG.md) & [OBLIGATION_LEDGER.md](re/OBLIGATION_LEDGER.md) — 12 clean-room specs & 24 tracked obligations
- [ADRs](docs/adr/) — engine, stack, and DuckDB+Parquet / SQLite storage decisions
