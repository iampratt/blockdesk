# Behavior Spec: `OpenAlgo` (Clean-Room)

- **Target:** `marketcalls/openalgo` (**AGPL-3.0** server — **never copy server code into `blockdesk`**; communicate via REST/WS API as a separate service)
- **Scope:** API shape, security hygiene, broker plugin abstraction, and UI design standard (`DESIGN.md` & `DISCOVERY_MAP.md`).
- **Method:** Direct documentation & architecture inspection only. Zero code copied.

## API Surface & Broker Abstraction
- **Unified `/api/v1` contract (~57 REST endpoints):** Covers orders (`placeorder`, `placesmartorder`, `basketorder`, `splitorder`, `modifyorder`, `cancelorder`, `cancelallorder`, `closeposition`), GTT (`SINGLE` and `OCO` with stop-loss trigger < target trigger validation), books (`orderbook`, `tradebook`, `positionbook`, `holdings`, `funds`, `margin`), data (`quotes`, `multiquotes`, `depth`, `history`, `intervals`, `symbol`, `search`, `instruments`), market calendar (`market/holidays`, `market/timings`), options (`optionchain`, `optiongreeks`, `optionsymbol`, `optionsorder`, `optionsmultiorder`, `syntheticfuture`), and analyzer/sandbox toggle.
- **Broker Plugin Contract (36 brokers including Zerodha):** Each broker declares metadata (`supported_exchanges`, `broker_name`, `broker_type`, `leverage_config`) and maps to standard auth/order/data/funds/margin modules. Live GTT modules exist specifically for **Zerodha** and **Dhan**.
- **Session & Calendar Rules:** Daily session expiry defaults to **03:00 IST** for Indian brokers (disabled for 24/7 crypto). Master-contract downloads key off IST for India and UTC for crypto.

## Data Store & Security Lessons
- Separate operational SQLite stores (main, logs, latency, health, sandbox) + DuckDB for historical market data (`historify`).
- Use `NullPool` (or careful WAL pooling) to avoid leaking SQLite file descriptors.
- Encrypt broker auth/feed tokens at rest; hash API keys with Argon2 + pepper; validate strong secret lengths at startup; enforce strict CORS/CSP headers and rate limits.
- Explicit order mode flag: `auto` vs. `semi_auto`.

## Design Standard Highlights (`DESIGN.md`)
- **Semantic `oklch()` token palette** with strict separation between:
  - `profit` / `loss` (money made/lost, candles)
  - `buy` / `sell` (order side badges & buttons)
  - `success` / `warning` / `info` / `destructive` (system status & irreversible actions like Cancel All / Square Off All)
- **WCAG 2.2 AA contrast verified** (≥4.5:1 text, ≥3:1 non-text control edges & focus rings).
- **Numbers first:** `tabular-nums`, right-aligned columns, locale-appropriate grouping (Indian grouping for NSE/BSE, Western for US/crypto), signed P&L (`+`/`-`).
- **One primary action** per view/section; flat surfaces (no glowing shadows or decorative gradients).
- **Fail-closed states:** Loading, missing, or failed values render explicitly — **never** as `0` or an empty table.
- **Single chart-color bridge:** Canvas charts read resolved CSS tokens at runtime via `getComputedStyle`.

## What `blockdesk` Adopts / Separates
- **Separate service:** `OpenAlgo` runs independently over `localhost` REST/WS when the user wants access to any of the 36 India brokers without writing 36 native adapters.
- **Direct adapter option:** Because the user actively trades on **Zerodha Kite**, `blockdesk` will also support a direct MIT `kiteconnect` adapter behind the same `BrokerAdapter` interface.
- **Adopt design rules:** Semantic `oklch` trading tokens (`profit`/`loss` distinct from `buy`/`sell` distinct from `destructive`), fail-closed states, tabular signed numbers, single primary action, zero shadows/glows.
