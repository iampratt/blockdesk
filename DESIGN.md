# blockdesk — Design System (`DESIGN.md`)

**Surface Mode:** Operate (dense, precision chart-first trading workstation).

## Color Tokens & Verified WCAG AA Contrast

### Dark Theme (Default — Obsidian `#04060A`)
- `--bg-canvas`: `#04060a`
- `--bg-surface`: `#0a0f17`
- `--bg-elevated`: `#0f1622`
- `--border-subtle`: `#1c2738`, `--border-input`: `#2b3a50`
- `--fg-primary`: `#eef3fa` (18.2:1 on canvas)
- `--fg-secondary`: `#a8b7cc` (8.4:1+ on canvas)
- `--fg-muted`: `#8090a8` (5.2:1+ on elevated, 5.5:1 on surface, 5.8:1 on canvas)
- `--profit`: `#19e58c` (bull / positive / active)
- `--loss`: `#ff4766` (bear / negative / stop)
- `--buy`: `#73a8ff` (EMA / neutral links / info)
- `--warning`: `#ffb020` (OB zones / watch / cautions)
- Axis pills: `--pill-bull-bg`, `--pill-warn-bg`, `--pill-bear-bg`

### Light Theme (`data-theme="light"` — Crisp `#F4F6F9`)
- `--bg-canvas`: `#f4f6f9`, `--bg-surface`: `#ffffff`, `--bg-elevated`: `#f1f5f9`
- `--fg-primary`: `#0b1220`, `--fg-secondary`: `#374357`, `--fg-muted`: `#515f73` (≥5.9:1)
- `--profit`: `#077a4b` (≥5.0:1), `--loss`: `#c4123c` (≥5.4:1), `--buy`: `#1d4ed8` (≥6.1:1), `--warning`: `#9a5a00` (≥5.0:1)
- Badges: `.ob-badge-bull`, `.ob-badge-bear`, `.ob-badge-buy` (dark ink `#04060a` on neon dark-mode pills; `#ffffff` ink on deep light-mode pills).

## Typography
- **UI:** `IBM Plex Sans`
- **Data / Prices / Symbols:** `JetBrains Mono` with `tabular-nums` everywhere.
- **Price formatting:** Dynamic precision via `fmtPx()` (`$0.0502`, `$60.01`, `₹2,162.84`, `$47,160`).

## Architecture & Views
- **`TERM` (5-Stage Order-Block Funnel):** Breadth Spaghetti Fan → Distribution Spine → 4-Column Progressive Funnel (real buy/sell Volume-at-Price) → 6 Hero OB Cards → Hover/Pinned Inspector. On mobile (`< md`), switches cleanly to Top #1–#3 Hero stack + 2-col `#4–#13` grid.
- **`PICKS` (Best Setups Now):** Multi-mode (`Intraday`, `Interday`, `Long-Term`, `ETFs`, `Options`, `Crypto`), live session clock (`IST/ET/UTC`), detected regime, top winning strategy, ranked setups with Entry/Stop/Target/`R:R`.
- **`STRAT` (Strategy Vault — 18 Strategies):** Full rule library + live net-of-fee Leaderboard.
- **`CH` (Full Chart & News):** `lightweight-charts` with volume histogram, timeframe switcher, causal SMC zones, **Bar Replay** (`Play/Pause/Step/Scrub`), active zones strip, inline symbol switcher, ★ watchlist toggle, and free Yahoo RSS headlines.
- **`EDGE` (Edge Report):** Real rolling forward win-rate rule trends + Strategy Lab backtest runner.
- **`RSK` (Risk & Portfolio):** Position Sizing Helper + Bayesian-Kelly Risk Meter + **Risk-Parity Allocator & Correlation Matrix**.
- **`JRN` (Journal):** Interactive manual trade log (auto R-multiple & PnL, CSV export) + automated SQLite attribution.
- **`SET` (Settings & Doctor):** Live System Doctor diagnostics + hard Gate G safety status.

## Interaction & Safety Standards
- Global keyboard: `⌘K` search across Terminal, Best Setups & Strategy Vault; `Escape` closes Inspector, Watchlist drawer, and `FREEZE` confirm.
- Kill switch auto-disarms after 5s if unconfirmed.
- Zero automatic order placement in the web UI; every screen carries the honest risk disclaimer.
