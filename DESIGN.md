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
- **`TERM` (5-Stage Order-Block Funnel):** Breadth Spaghetti Fan → Distribution Spine → 4-Column Progressive Funnel → 6 Hero OB Cards → Hover/Pinned Inspector.
- **`PICKS` (Best Setups Now):** Multi-mode (`Intraday`, `Interday`, `Long-Term`, `ETFs`, `Options`, `Crypto`), live session clock (`IST/ET/UTC`), detected regime, CSV export, ranked setups with Entry/Stop/Target/`R:R`.
- **`STRAT` (Strategy Vault — 122 Strategies):** TradingView/ICT/Quant library with popularity/repaint-safe/starred filters, CSV export, hover previews, and `rounded-2xl` Playbook modal (`IBM Plex Sans` prose + "What To Do When…" decision matrix).
- **`CH` (Full Chart & Strategy Advisor):** `lightweight-charts` with OHLC HUD, Best-Match-per-Mode strip, tabbed **`Strategies (122)`** / **`Headlines`** rail (`w-80`), **Bar Replay** (`0.5×–4×`, `Space/←/→/R/F`), and active SMC zones strip.
- **`OPT` (Options Chain & Greeks):** Interactive CE/PE option chain, ATM highlight, IV/OI/Greeks, PCR, Max Pain & payoff preview (Black-Scholes indicative).
- **`MF` (Mutual Funds & SIP):** Direct-Growth fund screener across 9 categories (Zerodha Coin / Groww style) with CAGR, expense ratio, holdings, comparison & interactive SIP/Lumpsum calculator.
- **`HUB` (IPOs, Bonds, SGBs & MCX/FX):** Mainboard/SME IPO tracker, RBI T-Bills, G-Secs, Sovereign Gold Bonds, AAA NCDs, MCX Commodities & Currency futures.
- **`EDGE` (Edge Report & Lab):** Real rolling forward win-rate rule trends + 18-strategy backtest runner with timeframe & fee presets, IS→OOS Sharpe drift, and truncation-invariance lookahead check.
- **`RSK` (Risk & Portfolio):** Position Sizing Helper (with quick capital presets) + Bayesian-Kelly Risk Meter (`Conservative/Balanced/Aggressive`) + Risk-Parity Allocator (CSV/JSON) + Stress Test (`-10%/-20%`) & Audit Hash-Chain card.
- **`JRN` (Journal):** KPI summary strip, strategy `datalist`, side/text filters, auto R-multiple/PnL, CSV/JSON export & import, and SQLite sync.
- **`SET` (Settings & Doctor):** Live System Doctor diagnostics, JSON export, local cache reset, and hard Gate G status.

## Interaction & Safety Standards
- Labeled desktop sidebar (`xl:w-[196px]`), compact icon rail on tablet/mobile.
- Global keyboard: `⌘K` search, `?` shortcut cheat-sheet, `t` dry-run Paper Ticket, `w` Watchlist/Alerts drawer, `g t/p/s/c/e/r/j` view navigation, `Escape` closes all modals/drawers/FREEZE confirm.
- Kill switch auto-disarms after 5s if unconfirmed.
- Zero automatic order placement in the web UI; every screen carries the honest risk disclaimer.
