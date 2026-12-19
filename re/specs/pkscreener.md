# Behavior Spec: `PKScreener` (Clean-Room)

- **Target:** `pkjmesra/PKScreener` (MIT License)
- **Scope:** Scanner taxonomy, modular ecosystem design, scheduling, and alert delivery. No copied code.
- **Method:** Direct documentation and package architecture review.

## Modular Separation Worth Noting
`PKScreener` cleanly splits responsibilities across three sibling layers:
1. **Scanner UI / CLI / Bot:** Menus, scan composition, piped scans, result tables, and quick backtests.
2. **Data Provider Layer:** Prefers real-time broker candles when connected, falling back to local or cached historical datasets.
3. **Broker Connector Layer:** Optional Zerodha Kite auth, instrument master, WebSocket ticks, and candle aggregation.

## High-Value Scan Categories
- **Breakout & Momentum:** 52-week H/L breakouts, intraday breakouts, volume spike breakouts, high RSI/MFI/CCI, ATR expansion.
- **Volatility & Contraction:** Mark Minervini VCP (Volatility Contraction Pattern), TTM Squeeze, Narrow Range (NR4 / NR7).
- **Price Action & Patterns:** Inside Bar, Volume Spread Analysis (VSA), Cup & Handle, Double Top/Bottom, Head & Shoulders, Trendline support.
- **Piped / Chained Scans:** Compose scan A → filter results with scan B (huge power with tiny complexity!).
- **Universe Presets:** Nifty 50, Next 50, 100, 200, 500, Midcap/Smallcap, F&O stocks, Watchlist.

## Operational UX Patterns
- **Scheduled scans** at market open (e.g., 9:45–10:15 IST) and post-close (~4:00 PM IST).
- **Intraday monitor** + scanner/watchlist pinning.
- **Telegram delivery** with interactive on-demand menu commands and alert throttling.

## What `blockdesk` Adopts / Improves
- **Adopt:** Composable **piped scan pipelines**, universe presets (NSE/BSE, US liquid, crypto pairs), open/close scheduled jobs, and Telegram alerts.
- **Add (SMC edge):** Native **SMC scan predicates** — e.g., *unmitigated OB touch*, *FVG fill*, *liquidity sweep + CHoCH*, *killzone alignment*, and *HTF/LTF confluence score*.
- **Reject:** Unofficial scraped data feeds in live/alerted execution paths; tag any research-only feed clearly.
