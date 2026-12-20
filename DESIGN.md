# blockdesk — Design System (`DESIGN.md`)

**Surface Mode:** Operate — **Bloomberg Terminal (`CRT` dark default, `DAY` daylight ledger light)**.
**Design Authority:** Impeccable + Design Taste principles (zero blur haze, zero one-sided border stripes inside rounded boxes, uniform 1px hairline grid panels, earned familiarity, tabular monospace reserved strictly for data/commands).

## Color Tokens (WCAG AA Verified)

### Dark Mode — CRT (Default)
- `--bg-canvas`: `#06070a` · `--bg-canvas-2` (sink): `#0a0c10` · `--bg-surface`: `#0f1218` · `--bg-elevated`: `#171b24`
- `--fg-primary`: `#f2f4f8` · `--fg-secondary`: `#c2c8d4` · `--fg-muted`: `#8b93a3` (≥ 5.0:1)
- `--border-subtle`: `#252b37` · `--border-input`: `#363f50`
- **Bloomberg Amber** (`--accent`: `#ff9b1a`, ink `#07080a`): `<GO>` bar, active function key, active nav, `VWAP`, OB zone pricing, primary Ticket CTA.
- **Data Cyan** (`--buy`: `#3caeff`, ink `#07080a`): Clickable tickers, `EMA20`, external sources.
- **Market Green** (`--profit`: `#00c875`, ink `#04140c`) · **Market Red** (`--loss`: `#ff434e`, ink `#07080a`).

### Light Mode — DAY (`data-theme="light"`)
- `--bg-canvas`: `#f1efe9` · `--bg-surface`: `#ffffff` · `--bg-canvas-2`: `#e7e4dc`
- `--accent`: `#b45309` · `--buy`: `#0369a1` · `--profit`: `#047857` · `--loss`: `#be123c`

## Typography
- **UI & Prose:** `IBM Plex Sans` (400–700) — crisp, high-legibility institutional sans.
- **Data & Commands:** `JetBrains Mono` (400–700, `tabular-nums`) — prices, percentages, Greeks, `<GO>` commands, `F1–F11` keys, UTC clock.

## Key Terminal UX
- **Working `<GO>` Command Bar:** Type any mnemonic (`OBT`, `PICK`, `CH`, `VLT`/`VAULT`, `OPT`, `MF`, `HUB`/`IPO`/`BOND`, `EDGE`, `RISK`, `JRN`, `SET`, `TICKET`, `WATCH`, `KEYS`, `DAY`, `CRT`) or any ticker (`RELIANCE`, `NVDA`, `AAPL`, `BTCUSDT`) + `Enter` or `<GO>`.
- **`F1–F11` Function Key Strip:** Single-row quick switcher; active key highlights in solid Bloomberg amber.
- **Performance:** Pure GPU-only CSS transitions (`100ms–150ms` exponential ease-out, zero `transition: all`, zero `framer-motion` bundle overhead), `content-visibility: auto` on large lists/rows, `overflow-x: clip`.
- **Responsive:** Desktop labeled rail (`xl+`), tablet icon rail (`md–xl`), mobile full-width viewport with slide-out drawer (`< md`).
- **Safety:** Zero automatic order execution; Gate G and honest risk disclosures remain enforced on every view.
