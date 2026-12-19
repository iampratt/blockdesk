# `blockdesk` Causal SMC Specification (`docs/SMC_SPEC.md`)

Every Smart Money Concepts (SMC/ICT) zone in `blockdesk` is **deterministic** and **strictly causal (zero look-ahead)**.

## Dual-Timestamp Invariant (Mandatory)

Every detected zone/event carries two timestamps:
- `anchor_time`: the candle timestamp where the zone visually anchors on a chart.
- `confirmed_at_time`: the **earliest closed candle timestamp** at which a live or backtest strategy is permitted to observe the zone.

A strategy evaluating bar `t` may **only** read zones where `confirmed_at_time <= t`.

## Concept Definitions

1. **Swing High / Swing Low (`swing_high`, `swing_low`)**
   - Given parameter `swing_length = k` (default `5`):
   - Bar `i` is a swing high if `high[i]` is the strict maximum of `high[i-k : i+k+1]`.
   - Bar `i` is a swing low if `low[i]` is the strict minimum of `low[i-k : i+k+1]`.
   - **`anchor_time`:** `time[i]`
   - **`confirmed_at_time`:** `time[i + k]` (never `time[i]`!).

2. **Fair Value Gap (`bullish_fvg`, `bearish_fvg`)**
   - Evaluated across 3 consecutive **closed** candles `(i-2, i-1, i)`:
   - **Bullish FVG:** `high[i-2] < low[i]` and `close[i-1] > open[i-1]`. Range: `[high[i-2], low[i]]`.
   - **Bearish FVG:** `low[i-2] > high[i]` and `close[i-1] < open[i-1]`. Range: `[high[i], low[i-2]]`.
   - **`anchor_time`:** `time[i-1]` (middle displacement candle).
   - **`confirmed_at_time`:** `time[i]` (candle 3 close — fixes `smartmoneyconcepts`' `shift(-1)` look-ahead bug!).
   - **Mitigation:** marked `mitigated = True` sequentially on the first closed bar `j > i` where `low[j] <= zone.top` (bullish) or `high[j] >= zone.bottom` (bearish).

3. **Break of Structure (`bos`) & Change of Character (`choch`)**
   - Evaluated against the **most recently confirmed** swing high / swing low (`confirmed_at_time <= time[i]`).
   - With `close_break=True` (default): bullish break occurs when `close[i] > last_swing_high`; bearish break when `close[i] < last_swing_low`.
   - If the break continues the prior trend direction → **`BOS`**.
   - If the break reverses the prior trend direction → **`CHoCH`**.
   - **`anchor_time` = `confirmed_at_time` = `time[i]`**.

4. **Order Block (`bullish_ob`, `bearish_ob`)**
   - Triggered when a confirmed bullish/bearish `BOS` or `CHoCH` occurs at bar `i`.
   - **Bullish OB:** last bearish candle (`close < open`) in the preceding impulse window before bar `i`. Range: `[low, high]`.
   - **Bearish OB:** last bullish candle (`close > open`) in the preceding impulse window before bar `i`. Range: `[low, high]`.
   - **Strength score (`0.0`–`1.0`):** normalized ratio of OB candle volume to recent average volume (capped at 1.0).
   - **`anchor_time`:** OB candle timestamp.
   - **`confirmed_at_time`:** `time[i]` (the confirming structure-break candle!).
   - **Mitigation:** tracked sequentially bar-by-bar after `i`.

5. **Liquidity Pools & Sweeps (`buy_side_liquidity`, `sell_side_liquidity`)**
   - Two or more confirmed swing highs (or swing lows) within `range_pct` (default `0.002` = 0.2%) form a liquidity pool at their mean level.
   - **Sweep:** occurs on closed bar `j` when a wick crosses the pool (`high[j] > level` for BSL, `low[j] < level` for SSL) and closes back inside (`close[j] < level` / `close[j] > level`).

6. **Sessions & Killzones**
   - `INDIA_NSE`: `09:15–15:30 IST` (`Asia/Kolkata`)
   - `ASIAN`: `00:00–08:00 UTC`
   - `LONDON_KZ`: `07:00–10:00 UTC`
   - `NY_KZ`: `12:00–15:00 UTC`
   - `US_RTH`: `09:30–16:00 ET` (`America/New_York`)

7. **Premium / Discount Zones**
   - Given the most recently confirmed swing high `H` and swing low `L` (`H > L`), equilibrium is `EQ = (H + L) / 2`.
   - Price `> EQ` is **Premium**; price `< EQ` is **Discount**.

## Intentional Differences vs. `smartmoneyconcepts` (MIT)
1. **No `shift(-1)` in FVG:** Our FVG is confirmed on candle 3 (`i`), matching real-time availability.
2. **Causal swings:** Our swings emit on `i + swing_length`, preventing retroactive repainting during backtests.
3. **Sequential mitigation:** A zone's `mitigated_at_time` is strictly tracked as future bars close, never leaked backward.
4. **Dual timestamps + HTF link:** Every zone carries `timeframe`, `higher_timeframe`, `strength`, and `mitigated`.
