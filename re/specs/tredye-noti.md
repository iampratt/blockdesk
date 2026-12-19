# Behavior & UI/UX Spec: `tredye-noti` (Clean-Room)

- **Target:** `rohitprasad-code/tredye-noti` (README states **MIT**; note: `LICENSE` file on commit checked is 0 bytes — **zero code copied**, fresh clean-room TypeScript implementation only)
- **Scope:** UI/UX layout, 5-signal confluence ranking, Order Block card hierarchy, Edge rule-trend report, and breadth/sector flow view.

## Iconic Order-Block Terminal Architecture
1. **Slim Left Icon Rail:** Quick navigation (`Terminal`, `Edge Report`, `Chart`, `Risk Meter`, `Journal`, `Settings`), bottom status dot, and theme toggle.
2. **Dense Top Bar:** Instant search (`⌘K`), `All / Bullish / Bearish` side filter pills with live counts, Sector dropdown, 3 Sort modes (`Max Gains`, `Setup Score`, `Strongest Flow`), honest feed/mode badge (`SAMPLE` / `PAPER` / `LIVE`).
3. **3-Column Flow Workspace (`/`):**
   - **Left:** Bullish vs. Bearish breadth/momentum fan + live count (`▲ BULLISH` / `▼ BEARISH`) + clickable **Sector Heat List**.
   - **Center:** Dense **Bullish (top) & Bearish (bottom) Mosaic Grid** (ranks #4+) with ticker, `% chg`, rank badge, 5-pip confluence dots, OI buildup tag, mini sparkline.
   - **Right:** **Top 3 Bullish & Top 3 Bearish Hero Cards** (max 2 per sector) with confluence score, ring/pip indicators, shaded **Order Block zone sparkline** (`Z`, `S1`, `R1`, `R2`), and `R:R` ratio.
4. **Rich Hover / Click Inspector:** Detailed card popover showing rank percentile, `5/5` signal breakdown (`VWAP`, `POC`, `Buy%`, `CVD`, `Imb`), OB zone range, `Z/S1/R1/R2`, `R:R`, and **Position Sizing + Risk Meter** trigger.
5. **Edge Report (`/edge`):** Rule-over-time charts comparing `met` vs `broken` win rates week-by-week with honest status verdicts (`HOLDING`, `WEAKENING`, `UNCLEAR`).
6. **Manual Review Only:** Zero Buy/Sell execution buttons in the helper UI.

## What `blockdesk` Builds (Clean-Room Redesign)
- Combine **all of the above** across a **multi-market universe** (120+ India NSE F&O stocks by sector + top US equities + major Crypto pairs), with our own **causal dual-timestamp SMC**, **Bayesian-Kelly Risk Meter**, **Position Sizing Helper**, **TradingView `lightweight-charts` full Chart view**, **Backtest Lab**, **Journal**, and **Settings**.
