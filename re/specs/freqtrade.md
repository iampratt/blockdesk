# Behavior Spec: `Freqtrade` (Clean-Room)

- **Target:** `freqtrade/freqtrade` (**GPL-3.0** — **design reference only; do NOT copy any code into `blockdesk`**)
- **Scope:** CLI ergonomics, dry-run parity, lookahead/recursive analysis tools, and operational safety patterns.
- **Method:** Direct README and top-level CLI command surface inspection.

## Standout Engineering Patterns
1. **Built-in Look-Ahead & Recursive Analysis Commands:** `lookahead-analysis` and `recursive-analysis` automatically test whether a strategy changes past signals when fed future bars or shorter histories! (Directly inspires `blockdesk`'s automated **no-look-ahead test**.)
2. **Comprehensive CLI Verb Family:** Clean single-binary workflow covering `create-userdir`, `new-config`, `show-config`, `new-strategy`, `download-data`, `convert-data`, `list-data`, `backtesting`, `backtesting-show`, `backtesting-analysis`, `hyperopt`, `lookahead-analysis`, `test-pairlist`, `trade`, `webserver`.
3. **Dry-Run Mode First:** Explicit operational separation where live capital requires intentional config opt-in and warnings.
4. **Dynamic Pairlists & Blacklists:** Separate whitelist/blacklist rules (e.g., exclude low-liquidity or stablecoin pairs automatically).
5. **SQLite Persistence:** Single-file trade/order state DB for clean local restarts without external databases.
6. **Telegram Control Plane:** Pause/status/force-exit notifications from phone.
7. **Adaptive / ML Research Separation:** Experimental ML (`FreqAI`) is isolated from core execution so simple rule-based strategies remain deterministic and auditable.

## What `blockdesk` Adopts / Improves
- **Adopt (concepts only):** `lookahead-analysis` automated CI gate, whitelist/blacklist pair filtering, SQLite local persistence, Telegram notifications + pause/kill controls, clean `bd` subcommand ergonomics.
- **Improve:** Stronger **Gate G** live-mode safety (`LIVE_ENABLED=true` + signed config + 20-day paper + walk-forward + interactive confirmation), mandatory **RiskEngine** between strategy and broker, and multi-market support (India NSE/BSE + US stocks/options + crypto).
- **Reject:** Copying any GPL-3.0 code or allowing unverified ML outputs to bypass rule-based risk limits.
