# ADR 0002: Application Tech Stack

- **Status:** Proposed (awaiting Phase 0 approval)
- **Date:** 2026-12-19

## Context

We need one cohesive suite with:
- A scriptable CLI (`bd`) supporting `--json` output and stable exit codes for automated/unattended operation.
- A shared local backend exposing the exact same risk engine, OMS, scanner, and data layer to both CLI and web UI.
- A dark, dense, keyboard-driven, chart-first web UI with zero paid libraries or hosting.

## Decision

Accept the recommended zero-cost local stack:

- **Core / Engine / Data / Risk:** Python 3.12 (`numpy`, `pandas`/`polars`, `pydantic` v2, `pandas-ta`, `QuantStats`).
- **CLI:** `typer` + `rich`, entry point `bd`.
- **Backend API:** `fastapi` + `uvicorn` (REST + WebSocket on `localhost`), single source of truth shared with the CLI.
- **Web UI:** Next.js + TypeScript + Tailwind CSS v4 (dark, dense, keyboard-driven layout; refined with `impeccable` and design-taste passes after Phase 3 UI build / REA specs).
- **Charts:** TradingView **Lightweight Charts** (`lightweight-charts`, Apache-2.0) **only**. Paid Advanced Charts are excluded.
- **Secrets:** OS keychain via `keyring` or environment variables — never committed, never logged, never returned to the web UI.
- **Scheduler:** `APScheduler` (local, no Redis/Celery required).
- **Quality:** `pytest`, `hypothesis`, `mypy`, `ruff`.

## Consequences

- Fresh install runs on a local Mac with **$0/month** cost and **no Docker or Postgres required**.
- Optional Docker Compose can be documented later for VPS deployment without changing core code.
- Frontend and backend share explicit JSON/OpenAPI schemas generated from Pydantic v2 models.
