# Behavior Spec: `bayesian-kelly` (Clean-Room)

- **Target:** `sergeisukhovmkt/Bayesian-Kelly-Criterion-with-Parameter-Uncertainty` (**MIT License**)
- **Scope:** Formula contract and cold-start safety behavior. No copied code.

## Problem Solved
Classic Kelly assumes true win probability `p` is known exactly. On real trading strategies with finite trade history, estimation error causes systematic overbetting and deep drawdowns.

## Core Mechanism (Plain Words)
- Model win probability with a Beta conjugate prior updated from closed live/paper trades (`alpha`, `beta`).
- Compute posterior mean win rate `p_bar` and effective sample size `n_eff = alpha + beta`.
- Multiply raw Kelly `(p_bar - (1 - p_bar) / b)` by a **confidence shrinkage weight**: `n_eff / (n_eff + kappa)` (where `kappa` controls conservatism, e.g., `kappa = 30` for swing trading).
- Natural behavior:
  - `n_eff = 0` → `0` risk (no proven trades → smallest floor / paper only).
  - `n_eff = kappa` → equivalent to Half-Kelly.
  - `n_eff -> ∞` → converges toward Kelly, still hard-capped by `blockdesk`'s `half_kelly` and `max_risk_per_trade`.

## What `blockdesk` Adopts
- Display **effective sample size (`n_eff`)** and **confidence weight** right next to the Risk Meter recommendation so the user understands *why* a new strategy gets a smaller suggested size.
