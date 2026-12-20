# blockdesk — Design System (`DESIGN.md`)

**Aesthetic:** Authentic **Bloomberg Terminal (`BLP` / `<GO>`)** — high-density CRT black planes (`#050608` / `#0d0f13` / `#161920`), razor-sharp `0px–2px` geometry, amber `<GO>` command bar, `F1–F11` function key strip, cyan clickable tickers, electric green/crimson deltas, and a daylight broadsheet ledger light mode (`DAY`).

## Core Color Tokens (WCAG AA Verified)

### Dark Mode — CRT (Default)
- Canvas: `#050608` · Sink (charts/inputs/tape): `#08090c` · Panel surface: `#0d0f13` · Elevated/hover: `#161920`
- Structural hairlines: `#252932` (`--color-rule`), `#3b414f` (`--color-rule-2`)
- **Bloomberg Amber** (`#ff9e1b`, ink `#050608`): `<GO>` command line, active function key, active nav, panel headers, VWAP, OB levels.
- **Data Cyan** (`#38b6ff`, ink `#050608`): Clickable tickers, `EMA20`, external sources, secondary function tags.
- **Bull Green** (`#00d084`, ink `#04120c`) · **Bear Crimson** (`#ff4552`, ink `#050608`).

### Light Mode — DAY (`data-theme="light"`)
- Canvas: `#f1efe9` · Panel: `#ffffff` · Sink: `#e7e4dc` · Deep Amber: `#b45309` · Deep Cyan: `#0369a1` · Bull: `#047857` · Bear: `#be123c`.

## Typography & Command UX
- **Commands & Data:** `Atkinson Hyperlegible Mono` (`tabular-nums slashed-zero`).
- **Prose & Playbooks:** `Host Grotesk` (400–700).
- **Working `<GO>` Command Bar:** Type any mnemonic (`OBT`, `PICK`, `CH`, `VAULT`, `OPT`, `MF`, `HUB`, `EDGE`, `RISK`, `JRN`, `SET`, `TICKET`, `WATCH`, `KEYS`, `DAY`/`CRT`→`LIGHT`/`DARK`) **or any ticker symbol** (`RELIANCE`, `AAPL`, `NVDA`, `BTC`) and press `Enter` or `<GO>`.
- **`F1–F11` Function Key Strip:** One-click switching across every desk module; active key lights in solid Bloomberg amber.

## Performance & Safety
- `framer-motion` (`MotionConfig reducedMotion="user"`) with crisp `120ms–140ms` exponential ease-out (`layoutId` shared indicators).
- Zero `transition: all`, zero blur haze, `content-visibility: auto` on long strategy grids/tables, `overflow-x: clip`.
- Full mobile drawer below `md` with zero horizontal overflow at `390px`.
- Zero automatic order execution; Gate G and honest risk disclosures remain enforced on every view.
