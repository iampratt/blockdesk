# blockdesk — Design System (`DESIGN.md`)

**Theme:** Hallmark **Console** (`graphite` dark default, `paper` light mode).
**Surface Mode:** Operate (dense, precision multi-market trading workstation — zero neon glows, zero backdrop-blur spam, hairline 1px divisions).

## Color Tokens (OKLCH)

### Dark Mode — Graphite (Default)
- `--color-paper-3`: `oklch(12.2% 0.007 250)` (deepest sink: charts, inputs, tape)
- `--color-paper`: `oklch(15.5% 0.008 250)` (main canvas)
- `--color-paper-2`: `oklch(19.5% 0.009 250)` (panels, rail, top bar)
- `--color-paper-4`: `oklch(23.5% 0.01 250)` (elevated / hover state)
- `--color-ink`: `oklch(95% 0.005 250)`, `--color-ink-2`: `oklch(83% 0.008 250)`, `--color-muted`: `oklch(69% 0.011 250)`
- `--color-rule`: `oklch(28.5% 0.01 250)`, `--color-rule-2`: `oklch(39% 0.012 250)`

### Light Mode — Paper (`data-theme="light"`)
- `--color-paper`: `oklch(97.2% 0.005 85)`, `--color-paper-2`: `oklch(99.2% 0.003 85)`, `--color-paper-3`: `oklch(94.2% 0.007 85)`
- `--color-ink`: `oklch(19% 0.01 60)`, `--color-muted`: `oklch(45% 0.012 60)`

### Semantic Signals (Verified WCAG AA ≥ 4.5:1)
- **Operator Amber** (`--color-accent`): Human actions, primary Ticket CTA, active focus rings, Order-Block zone markers.
- **Instrument Cool Blue** (`--color-cool`): Indicators (EMA 20), neutral telemetry, system links.
- **Bull / Ok** (`--color-ok`): Positive returns, bullish flow, live feeds, verified audit chain.
- **Bear / Bad** (`--color-bad`): Negative returns, bearish flow, stops, emergency freeze.
- High-contrast badge pairs: `.ob-badge-bull`, `.ob-badge-bear`, `.ob-badge-buy`, `.ob-badge-accent`.

## Typography
- **UI & Headings:** `Host Grotesk` (400–700) — sentence case, untracked labels and table headers.
- **Measured Data:** `Atkinson Hyperlegible Mono` (400–600) with `tabular-nums slashed-zero` strictly for prices, deltas, Greeks, timestamps, R:R, and audit values.

## Motion & Performance
- `framer-motion` wrapped in `<MotionConfig reducedMotion="user">`.
- Exponential ease-out `[0.22, 1, 0.36, 1]` (zero bounce/overshoot).
- Shared-element `layoutId` indicators on sidebar nav, market selector, mode switcher, chart timeframe, and right-rail tabs.
- GPU-only transforms and opacity; zero `transition: all`; `content-visibility: auto` (`.cv-auto` / `.cv-row`) on long strategy/table grids.
- Instant focus rings (`:focus-visible`) and tactile `:active` micro-press feedback.

## Responsive Layout
- `overflow-x: clip` on `html` and `body`.
- **Desktop (`xl+`)**: Labeled 204px navigation sidebar + full 5-stage Order-Block funnel.
- **Tablet (`md–xl`)**: Compact 56px icon rail + adaptive chart/inspector.
- **Mobile (`< md`)**: Full-width 100% viewport + slide-out navigation drawer triggered from TopBar.

## Verification Status
- Hallmark `sloplint`: **0 FAIL** (down from 136 FAIL), **215/215 handlers kept**, **1/1 links kept**.
- `tsc --noEmit` & `next build`: clean zero-error production build (`297 kB` First Load JS on `/`).
