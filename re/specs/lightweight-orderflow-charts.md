# Behavior Spec: `lightweight-orderflow-charts` (Clean-Room)

- **Target:** `awahab07/lightweight-orderflow-charts` (MIT License)
- **Scope:** Architecture, public data contracts, and charting behavior only. No copied code.
- **Method:** Direct repository architecture & documentation analysis (REA MCP `analyze_javascript_application` hit JSON-RPC frame size limit on full inline graph; documented in `docs/RE_LOG.md`).

## Core Purpose
Broker-neutral order-flow rendering layer built on top of TradingView `lightweight-charts` (Apache-2.0). Host owns chart creation, market-data ingestion, and layout; this layer renders footprint charts, volume profiles, delta summaries, VWAP, and candle heatmaps.

## Layer Separation
1. **Models (contracts & options):** Broker-neutral data structures, option defaults, and merge helpers.
2. **Presets (style vs. theme separation):** *Concept/style presets* control which studies appear and how they behave; *theme presets* control surface and study colors so the same study composition can be re-skinned without changing logic.
3. **Adapters (normalization & patches):** Batch sorting/normalization, incremental upsert/append/replace/remove patches, and session boundary resolution.
4. **Calculations (pure & testable):** Footprint metrics, point-of-control (POC), imbalance detection, volume-profile aggregation, VWAP, and zero-anchored volume-delta pivot derivation — all independent of the chart canvas.
5. **Renderers:** Custom series (`footprint`, `delta-summary`) and primitives (volume profiles, annotations, VWAP overlays). Always honor `visibleRange` so off-screen bars are culled.
6. **React bindings:** Thin lifecycle wrapper that attaches renderers, forwards patches, and cleans up on unmount.

## Canonical Data Flow (Plain Words)
- Store canonical bars at **`1m` resolution**; derive higher timeframes (`5m`, `15m`, `1h`, `1D`) by aggregation rather than duplicating files.
- Each order-flow bar carries OHLC, optional `sessionId`, `totalVolume`, `delta`, and an array of price-level buckets (`price`, `bidVolume`, `askVolume`).
- Incremental live/replay updates flow through a patch controller (`append` / `upsert` / `replace` / `remove`).
- **Graceful degradation:** When real tick/aggressor ladder data is absent (e.g., OHLCV-only feeds like Alpaca IEX or historical yfinance), keep the chart usable by marking bars as `ohlc-synthetic` or falling back to standard candles / candle heatmap rather than crashing or faking precision.
- Explicit `mintick` / `priceStep` clustering keeps price rows aligned across zoom levels.

## Key Studies Supported
- Bid/ask footprint & volume footprint with POC highlight and stacked-imbalance styling.
- Visible-range and session-anchored volume profiles (left or right aligned).
- Aligned delta-summary subchart (tabular rows per bar with selectable row keys and color scales).
- Zero-anchored Volume Delta Pivot candles built from lower-timeframe intrabars.
- Candle heatmap helper (encode normalized `0..1` score/probability into candle color).
- Auto-fit price scale helper.

## What `blockdesk` Adopts / Adapts
- **Adopt:** `1m` canonical storage + derived higher TFs, `OrderFlowBar` / `OrderFlowPatch` shape, `visibleRange` culling, graceful OHLC-only fallback clearly labeled in UI, and strict style-vs-theme preset separation.
- **Adapt:** Add SMC zone primitives (order blocks, FVG, BOS/CHoCH, liquidity lines, killzone bands) on the exact same `lightweight-charts` primitive architecture.
- **Reject:** Any synthetic order-flow ladder data presented as "real" bid/ask — always badge synthetic vs. exchange-reported volume.
