# License Inventory & Isolation Rules (`docs/LICENSES.md`)

`blockdesk` keeps strict license hygiene so the repository stays clean, auditable, and free of copyleft contamination.

## License Tiers

### Tier 1 — Permissive (Allowed to use as dependencies or adapt)
- **MIT**: `ccxt`, `DuckDB`, `smartmoneyconcepts`, `pyvsmc`, `pandas-ta`, `jQuantStats`, `PKScreener`, `OpenTerminalUI`, `Gloomberb` (client only), `FinGPT` (code/adapters), `openalgo` PyPI client SDK, `typer`, `rich`, `fastapi`, `Next.js`, `Tailwind CSS`, `polars`, `keyring`, `APScheduler`, `pytest`, `ruff`, `mypy`.
- **Apache-2.0**: `alpaca-py`, `yfinance` (research only), `QuantStats`, `TradingView Lightweight Charts`, `LEAN` (reference), `TradingAgents` (reference).
- **BSD-2-Clause / BSD-3-Clause**: `ib_async`, `TA-Lib`, `Riskfolio-Lib`, `numpy`, `pandas`, `pydantic`, `uvicorn`.
- **Public Domain**: `SQLite`.
- **PSF**: Python 3.12.
- **MPL-2.0**: `hypothesis` (test dependency only; file-level copyleft, unmodified dependency).

### Tier 2 — Weak Copyleft (Allowed only as unmodified dependency if chosen)
- **LGPL-3.0+**: `NautilusTrader` (currently deferred in ADR 0001; if adopted later, use as an unmodified external package only).

### Tier 3 — Strong Copyleft (NO code copying into this repo)
- **AGPL-3.0**: `OpenAlgo` server, `OpenBB Platform`.
  - **Rule:** Run `OpenAlgo` as a separate standalone process/service and communicate over its public REST/WebSocket API. Do not copy AGPL source files into `blockdesk`.
- **GPL-3.0**: `Freqtrade`.
  - **Rule:** Design reference only. Do not copy GPL code into `blockdesk`.

### Tier 4 — Source-Available / Restricted / Discontinued (Do not embed in core)
- **Apache-2.0 + Commons Clause**: `vectorbt` — restricts selling products/services built on it. Do not make it a core dependency.
- **Discontinued / Cease-and-Desist**: `tvscreener` — do not use.
- **Proprietary**: TradingView Advanced Charts, Gloom Cloud, commercial Order Block products — out of scope.

## Attribution & Notice Practice
- When we borrow mathematical definitions (e.g., SMC rules), we implement them from first principles in our own code with citations in `docs/SMC_SPEC.md`.
- Every dependency added to `pyproject.toml` or `package.json` must match an approved entry in `docs/TOOL_MATRIX.md`.
