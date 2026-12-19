# Behavior Spec: `drawdown-kelly` (Clean-Room)

- **Target:** `rs-monographs/prop-firm-drawdown-kelly-python` (**MIT License** for code/scripts; editorial content reserved)
- **Scope:** Drawdown-barrier ruin math and volatility-targeting behavior. No copied code or text.

## Core Insights
1. **Why Full Kelly fails under drawdown limits:** Even a high-Sharpe strategy faces a very high chance of hitting a tight drawdown cap (e.g., 10%) at Full Kelly.
2. **Continuous trailing drawdown is harsher than EOD drawdown:** An intraday trailing floor ratchets up with unrealized peaks and sharply increases breach probability.
3. **Hard drawdown-constrained Kelly cap:** Given a user's max acceptable drawdown depth `D` and breach tolerance `α`, derive the maximum safe Kelly fraction `c_max(D, α)` and never recommend above it.
4. **Shrinkage under backtest uncertainty:** When strategy edge is estimated from a finite `T`-year backtest, shrink Kelly by `SR² / (SR² + 1/T)` (equals Half-Kelly when `t-stat = 1`).
5. **Dynamic de-risking schedule:** Scale risk down monotonically as current drawdown approaches the user's cap, rather than waiting to hit a cliff edge.

## What `blockdesk` Adopts
- Show **estimated breach probability** (`P(DD >= cap)`) in real time as the user drags the Risk Meter slider.
- Smoothly taper suggested risk % during drawdowns instead of sudden cliff cuts.
