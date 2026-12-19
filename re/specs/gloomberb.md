# Behavior Spec: `Gloomberb` (Clean-Room)

- **Target:** `gloom-sh/gloomberb` (MIT client only; Gloom Cloud is proprietary and **excluded**)
- **Scope:** Keyboard-driven terminal UX, pane architecture, plugin/capability model, and secret-handling patterns. No copied code.
- **Method:** Direct documentation review (`PLUGINS.md` and top-level layout).

## Key Architectural Patterns
1. **Command-bar shortcut prefixes:** Short uppercase mnemonic commands (e.g., `DES`, `POLL`, `AGENT`, `TV`) open or focus panes immediately via keyboard.
2. **Renderer-neutral component boundary:** Panes/widgets avoid coupling directly to low-level rendering APIs; they read theme colors via context and persist view state (`tab`, `sort`, `query`) separately from host config.
3. **Inline pane quick-settings (`,` key):** Pressing `,` or clicking the pane gear opens compact inline toggles/selects/fields without leaving the workspace.
4. **Declared network allowlist (`hosts`):** Every module/plugin explicitly declares which external hostnames it contacts so the user can audit outbound traffic before enabling it.
5. **Masked secret prompt (`promptSecret`):** Secrets/API keys are entered into a masked prompt that hands the value directly to credential storage — never persisted to plain settings/config, never logged, never exposed in UI trees.
6. **Status-bar widgets:** Compact live indicators anchored to the bottom status bar (feed health, clock, active mode, latency).
7. **Doctor command (`gloom doctor`):** Self-diagnostic CLI command reporting broken/unseeded modules and environment health.

## What `blockdesk` Adopts / Adapts
- **Adopt:** Command-palette mnemonic prefixes (`CH`, `OB`, `SC`, `BT`, `RSK`, `JRN`, `AI`), `,` inline pane settings, masked secret entry straight into OS keychain, bottom status bar (feed staleness, clock drift, mode, open risk), and `bd doctor`.
- **Exclude:** Proprietary Gloom Cloud, third-party social plugins, and unnecessary runtime plugin loading from arbitrary git repos in v1.
