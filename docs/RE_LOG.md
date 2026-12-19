# Reverse Engineering Log (`docs/RE_LOG.md`)

**Rule:** Before running any `mcp__rea__*` tool on a target, record its license or Terms of Service check here. Evidence bundles stay local only in `re/evidence/<tool>/` (gitignored). Clean-room implementation agents read **only** `re/specs/<tool>.md` and public docs — never raw REA output or decompiled code.

## REA Environment Status (Phase 0 check — 2026-12-19)

| Capability | Status | Notes |
| --- | --- | --- |
| REA MCP server (`rea`) | Connected | `binary_session` responded cleanly |
| JS / Web bundle / Electron tools (`analyze_javascript_application`, `analyze_web_bundle`, etc.) | Available | Ready for local built bundles or permitted public pages |
| Reconstruction obligation & coverage tools (`build_reconstruction_obligation_ledger`, `evaluate_reconstruction_coverage`, `verify_reconstruction`) | Available | Ready for Phase 1–3 spec verification |
| Native decompiler provider (`ghidra`) | Unavailable | `GHIDRA_INSTALL_DIR` is not set (required for Ghidra 12.1.4 headless analysis); Java 23.0.1 is also flagged as unsupported by the provider check |
| Native decompiler provider (`hopper`) | Unavailable | Launcher not found |

No native binary targets are currently supplied or required in Phase 0.

## Target Clearance Table

| Target | Kind | License / ToS Check | REA Allowed? | Action / Status | Spec File |
| --- | --- | --- | --- | --- | --- |
| **OpenAlgo** (`marketcalls/openalgo`) | Open-source India broker gateway | **AGPL-3.0** (server); **MIT** (`openalgo` PyPI client) | Yes (design/API study; separate service only) | **Spec complete** (source doc analysis from `/tmp/blockdesk-re-targets/openalgo`, zero code copied) | [openalgo.md](../re/specs/openalgo.md) |
| **OpenBull** (`marketcalls/openbull`) | Open-source multi-broker options platform | Open-source (confirm exact LICENSE on clone) | Yes (own built app/bundle) | Deferred to Phase 4 options expansion. | Planned: `re/specs/openbull.md` |
| **Freqtrade** (`freqtrade/freqtrade`) | Open-source crypto bot | **GPL-3.0** | Yes (behavior/CLI flow only; no code copying) | **Spec complete** (source doc analysis from `/tmp/blockdesk-re-targets/freqtrade`, zero code copied) | [freqtrade.md](../re/specs/freqtrade.md) |
| **NautilusTrader** (`nautechsystems/nautilus_trader`) | Open-source event-driven engine | **LGPL-3.0+** | Yes (behavior/architecture study) | Architecture compared in ADR 0001 (deferred). | None |
| **OpenBB Platform** (`OpenBB-finance/OpenBB`) | Open-source financial platform | **AGPL-3.0** | Yes (behavior/UI layout reference only) | Deferred (huge monorepo; `OpenTerminalUI` + `Gloomberb` + `OpenAlgo` covered UI patterns cleanly). | None |
| **OpenTerminalUI** (`Hitheshkaranth/OpenTerminalUI`) | Open-source self-hosted terminal | **MIT** | Yes (layout/keyboard-UX study) | **Spec complete** (`PRODUCT.md` + `frontend/` architecture from `/tmp/blockdesk-re-targets/OpenTerminalUI`) | [openterminalui.md](../re/specs/openterminalui.md) |
| **Gloomberb** (`gloom-sh/gloomberb`) | Open-source TUI/desktop terminal (open core) | **MIT** (client app); hosted Gloom Cloud is proprietary | Yes (MIT client only; do **not** analyze Gloom Cloud) | **Spec complete** (`PLUGINS.md` + client layout from `/tmp/blockdesk-re-targets/gloomberb`) | [gloomberb.md](../re/specs/gloomberb.md) |
| **PKScreener** (`pkjmesra/PKScreener`) | Open-source NSE breakout scanner | **MIT** | Yes (CLI/scanner behavior study) | **Spec complete** (architecture + scan taxonomy from `/tmp/blockdesk-re-targets/PKScreener`) | [pkscreener.md](../re/specs/pkscreener.md) |
| **smartmoneyconcepts** (`joshyattridge/smart-money-concepts`) | Open-source Python SMC indicators | **MIT** | Yes (math/behavior baseline) | **Spec complete** (look-ahead audit caught `shift(-1)` in FVG & future window in swings) | [smartmoneyconcepts.md](../re/specs/smartmoneyconcepts.md) |
| **Zerodha Kite Connect** (`zerodha/pykiteconnect`) | Official Python SDK for user's broker (Zerodha Kite) | **MIT** | Yes (API contract/auth/order shapes) | **Spec complete** (v5.2 auto-slice, `KiteTicker` modes, daily 2FA auth) | [kiteconnect.md](../re/specs/kiteconnect.md) |
| **11charts** (`11charts/11charts-app`) | Free desktop orderflow terminal (releases repo) | **No formal OSS license** (default copyright; installer-only repo) | **NO** (until user installs/owns & license permits) | **Feature inspiration only.** Do not decompile or copy code/assets. | None |
| **lightweight-orderflow-charts** (`awahab07/lightweight-orderflow-charts`) | MIT orderflow plugin for `lightweight-charts` | **MIT** | Yes (TypeScript/JS architecture) | **Spec complete** (`ARCHITECTURE.md` + `DATA_REQUIREMENTS.md` from `/tmp/blockdesk-re-targets/lightweight-orderflow-charts`). **Note:** `mcp__rea__analyze_javascript_application` hit MCP JSON-RPC frame line-length limit on inline graph; analyzed via cleared local repo docs outside `blockdesk`. | [lightweight-orderflow-charts.md](../re/specs/lightweight-orderflow-charts.md) |
| **bayesian-kelly** (`sergeisukhovmkt/Bayesian-Kelly-Criterion-with-Parameter-Uncertainty`) | Open-source Bayesian Kelly sizing | **MIT** | Yes (formula/behavior) | **Spec complete** (source README analysis from `/tmp/blockdesk-re-targets/bayesian-kelly`) | [bayesian-kelly.md](../re/specs/bayesian-kelly.md) |
| **drawdown-kelly** (`rs-monographs/prop-firm-drawdown-kelly-python`) | Open-source ruin/drawdown Kelly lab | **MIT** (code/scripts) / editorial reserved | Yes (code/math only) | **Spec complete** (math/behavior from `/tmp/blockdesk-re-targets/drawdown-kelly`; zero text copied) | [drawdown-kelly.md](../re/specs/drawdown-kelly.md) |
| **riskguard** (`SilentFleetKK/riskguard`) | Open-source zero-dep trading risk layer | **MIT** | Yes (risk/circuit-breaker/audit architecture) | **Spec complete** (architecture review from `/tmp/blockdesk-re-targets/riskguard`) | [riskguard.md](../re/specs/riskguard.md) |
| **TradingAgents** (`TauricResearch/TradingAgents`) | Multi-agent research framework | **Apache-2.0** | Yes (local Ollama / risk-lens architecture) | **Spec complete** (architecture review from `/tmp/blockdesk-re-targets/TradingAgents`; research-only) | [tradingagents.md](../re/specs/tradingagents.md) |
| **tredye-noti** (`rohitprasad-code/tredye-noti`) | Open-source Order-Block & order-flow terminal alternative | README states **MIT** (`LICENSE` file is 0 bytes — treat as **clean-room only, zero code copied**) | Yes (UI/UX & ranking behavior study) | **Spec complete** (layout, 5-signal confluence, mosaic + hero OB cards, Edge report) | [tredye-noti.md](../re/specs/tredye-noti.md) |
| **TradingView** (public web pages / Pine scripts) | Commercial web platform | **ToS explicitly prohibits** scraping, automated data collection, and reverse engineering of derived data, web pages, and internal WebSocket/API protocols. | **NO** | **BLOCKED by ToS.** Do not run REA on TradingView. Use only the Apache-2.0 `lightweight-charts` library and public docs. | None |
| **tvscreener** | Discontinued Python scraper | Officially discontinued after **TradingView cease-and-desist**; removed from PyPI. | **NO** | **SKIP.** Do not install or analyze. | None |
| **The Order Block product** | Commercial web/charting app | Proprietary; ToS/license clearance not yet verified in this session. | **STOP / ASK** | **DEFERRED.** No REA call made. Ask user if they want a ToS review before touching any public page. Zero name/logo/text/art reuse. | None |
| **Paid / login-gated / DRM features** (any vendor) | Commercial gated features | Prohibited by prompt safety rules. | **NO** | **NEVER analyze or bypass.** | None |

## Next Steps for REA (After Phase 0 Approval)

1. If the user wants REA bundle-level specs on OpenTerminalUI, OpenAlgo, Freqtrade, or OpenBB, clone/build them locally (outside this repo, e.g., `/tmp/re-targets/`) and run `analyze_javascript_application` / `analyze_web_bundle` on the local build only.
2. Export each evidence bundle to `re/evidence/<tool>/` (gitignored).
3. Write clean-room specs to `re/specs/<tool>.md` with zero pasted source/minified/decompiled code.
4. Use `build_reconstruction_obligation_ledger`, `evaluate_reconstruction_coverage`, and `verify_reconstruction` during Phase 3 UI and Phase 1–2 core verification.
5. Apply `impeccable` and design-taste refinement passes to the `blockdesk` UI after the specs are reviewed.
