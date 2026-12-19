# Behavior Spec: `OpenTerminalUI` (Clean-Room)

- **Target:** `Hitheshkaranth/OpenTerminalUI` (MIT License)
- **Scope:** Product design philosophy, workspace layout, and UX principles. No copied code or assets.
- **Method:** Direct documentation and architecture structure review (`PRODUCT.md` and `frontend/` layout).

## Core Philosophy
A self-hosted financial terminal combining market data, charting, screeners, portfolio analytics, derivatives workflows, and research in one browser workspace.

## Design Principles Worth Adopting
1. **Progressive depth:** Show the key decisions first; reveal advanced controls/parameters on demand (avoids overwhelming order tickets and filter bars).
2. **Scan before configure:** Show the active scan name, match count, and ranking logic before forcing users into filter editing.
3. **Explain the result:** Every scanner row or signal surfaces *why* it qualified (e.g., "Bullish 15m OB retest + volume 2.3x + above VWAP").
4. **Respect data density:** Efficient, scannable tables with clear hierarchy, grouping, and alignment — never a raw debug console or cramped mosaic of equal-weight cards.
5. **Fast next action:** From any scan row, one click/shortcut opens the chart, order preview, comparison, or backtest.
6. **Accessibility baseline:** WCAG 2.2 AA contrast, keyboard-usable filters and tables, visible focus rings, reduced-motion fallbacks, and color-independent state labels (text + sign + icon alongside color).

## Frontend Domain Boundaries Observed
Clean modular separation across: `workspace/`, `equity/`, `fno/`, `agent/`, `realtime/`, `services/`, `store/`, `theme/`, `shared/`.

## What `blockdesk` Adopts / Improves
- **Adopt:** All 6 design principles, modular domain folders, and WCAG AA accessibility targets.
- **Improve (for `blockdesk`):** Add a **persistent mode banner** (`BACKTEST` / `PAPER` / `LIVE`) on every page, an always-accessible **Kill Switch** control, and tighter chart-first dark density suited to intraday order-flow / SMC trading.
