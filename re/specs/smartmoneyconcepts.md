# Behavior Spec: `smartmoneyconcepts` (Clean-Room)

- **Target:** `joshyattridge/smart-money-concepts` (MIT License)
- **Scope:** Feature surface, input/output contracts, and **look-ahead audit**. No copied code.
- **Method:** Direct README and source behavior inspection (`smartmoneyconcepts/smc.py`).

## Feature Surface Observed
All functions expect lowercase OHLC (`open`, `high`, `low`, `close`, plus `volume` for OB):
1. **Fair Value Gap (`fvg`):** 3-candle imbalance where candle 1 high < candle 3 low (bullish) or candle 1 low > candle 3 high (bearish). Optional `join_consecutive` merges adjacent same-direction FVGs. Tracks `Top`, `Bottom`, and `MitigatedIndex`.
2. **Swing Highs & Lows (`swing_highs_lows`):** Local extreme across `swing_length` candles before **and after** the candidate bar.
3. **BOS / CHoCH (`bos_choch`):** Market structure breaks relative to swing highs/lows, with `close_break` toggling candle-close vs. wick break confirmation.
4. **Order Blocks (`ob`):** Last opposing zone linked to structure displacement, storing `Top`, `Bottom`, `OBVolume` (3-bar cumulative volume), and strength `Percentage` (`min/max` high/low volume ratio). Tracks mitigation via close or high/low.
5. **Liquidity (`liquidity`):** Clusters of multiple swing highs or lows within `range_percent` (default `0.01`). Records `Level`, `End` index, and `Swept` candle index.
6. **Previous High / Low (`previous_high_low`):** Prior period H/L (`15m`, `1H`, `4H`, `1D`, `1W`, `1M`) plus `BrokenHigh` / `BrokenLow` flags.
7. **Sessions & Killzones (`sessions`):** Marks candles inside named sessions/killzones (Sydney, Tokyo, London, NY, Asian/London Open/NY/London Close killzones, or custom `HH:MM`) with session `High` / `Low`.
8. **Retracements (`retracements`):** Tracks `Direction`, `CurrentRetracement%`, and `DeepestRetracement%` from the active swing leg.

## Critical Look-Ahead Bugs Caught (Must Fix in `blockdesk`)
1. **`fvg` uses `shift(-1)`** — it writes the FVG on the **middle candle (candle 2)** using candle 3's low/high before candle 3 has closed!
2. **`swing_highs_lows` looks forward `swing_length` candles** — it emits the swing on the pivot bar itself, which is not knowable until `swing_length` future bars close!
3. **`MitigatedIndex` / `Swept` / `BrokenIndex`** scan forward over the full array — safe only for post-hoc chart annotation, **unsafe** if exposed as a live signal column at the zone's creation bar.

## What `blockdesk` Builds (Causal / No Look-Ahead Contract)
- **Every SMC zone carries two timestamps:** `anchor_time` (where it draws on the chart) and **`confirmed_at_time` (the earliest closed candle when a live strategy may see it)**.
  - FVG confirmed on close of **candle 3** (`i`), never candle 2.
  - Swing high/low confirmed on close of **`i + swing_length`**, never `i`.
  - Mitigation/sweep flags update **bar-by-bar sequentially** only as future closed bars arrive.
- Add **higher-timeframe link** metadata, explicit **strength score**, and **mitigated yes/no** state per zone.
- Benchmark `blockdesk`'s output against `smartmoneyconcepts` (and `pyvsmc`) on **10 fixed chart samples** in Phase 1, documenting every intentional causal difference.
