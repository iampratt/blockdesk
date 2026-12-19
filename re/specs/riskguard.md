# Behavior Spec: `riskguard` (Clean-Room)

- **Target:** `SilentFleetKK/riskguard` (**MIT License**, zero core deps)
- **Scope:** Hard pre-trade risk architecture, circuit breakers, persistence, and audit chaining. No copied code.

## Key Architectural Principles
1. **Strict two-layer separation:**
   - **Sizer** recommends *how large* a trade should be (Fixed Fractional / Volatility Target / Kelly).
   - **Rule** decides *whether it is allowed, auto-shrunk, or rejected* — AI and sizers never bypass rules.
2. **Risk-reducing orders ALWAYS pass:** During a drawdown halt or circuit breaker, opening/adding orders are blocked, while **closing/reducing orders are always allowed**.
3. **Fail-closed pricing:** Missing or stale market price rejects the order outright — never falls back silently to an old price.
4. **Persisted circuit-breaker state:** High-water mark and tripped breaker state survive process restarts (SQLite) so restarting cannot reset risk discipline.
5. **Strategy Quarantine:** New strategies start in a small-size probation period before earning full allocation (aligns directly with `blockdesk`'s Gate G).
6. **Hash-chained tamper-evident audit log:** Each audit record hashes the previous entry so edits/deletions are detectable.
7. **Daily digest + zero-side-effect stress test:** Compute structured snapshots (e.g., "-20% shock impact on open book") that an optional local AI can narrate safely.

## What `blockdesk` Adopts
- All 7 invariants directly inside `blockdesk`'s `RiskEngine` and SQLite append-only audit log.
