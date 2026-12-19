# ADR 0003: Local Data & State Storage

- **Status:** Proposed (awaiting Phase 0 approval)
- **Date:** 2026-12-19

## Context

`blockdesk` stores two very different workloads locally with zero server infrastructure:
1. **Analytical market data:** millions of OHLCV bars, ticks, resampled timeframes, and cached indicator/backtest artifacts.
2. **Transactional operational state:** orders, fills, positions, risk limits, Gate G approvals, trade journal, and an append-only audit log.

## Decision

Use two embedded, zero-cost engines matched to each workload:

1. **Market Data — DuckDB + Parquet**
   - Partition Parquet files cleanly by `market / symbol / timeframe / year` (UTC timestamps stored natively, displayed/calendared in IST, ET, or UTC).
   - Tag every dataset with `data_source_tier` (`broker_live`, `exchange_public`, or `research_only`) so `yfinance` data can never feed live order decisions.
   - Use DuckDB directly over Parquet for ultra-fast scans, resampling (1m → 1D), gap/bad-tick checks, and parameter sweeps.

2. **Transactional State — SQLite (WAL mode)**
   - Stores OMS order state machine, idempotency keys, fills, position/PnL ledger, risk config revisions, scanner schedules, trade journal entries, and an **append-only audit log** table (with triggers preventing `UPDATE`/`DELETE` on audit rows).
   - WAL mode enables safe concurrent reads from the FastAPI web UI while the CLI/engine writes.

## Consequences

- Zero database daemon, zero Postgres setup, zero cloud bill.
- Backups are simple file copies (`sqlite3 .backup` + Parquet directory snapshot).
- Both directories (`data/`, `state/`, `logs/`) are gitignored by default.
