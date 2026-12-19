# Behavior Spec: `TradingAgents` (Clean-Room)

- **Target:** `TauricResearch/TradingAgents` (**Apache-2.0 License**)
- **Scope:** Multi-lens research & risk-commentary workflow using local/optional LLMs. No copied code.

## Architecture Highlights
- **Explicit research-only boundary:** Researches and answers questions; **never places trades**.
- **Model flexibility:** Works with **self-hosted local models (Ollama, vLLM)** at $0 cost, or optional API keys (off by default in `blockdesk`).
- **Specialist perspectives:** Separates Equity/Market data gathering, Quant metrics (volatility, drawdown, correlation, beta), and a dedicated **Risk Analysis** lens (*"what could make this position lose, and what would show it early"*).
- **Grounded citations:** Every figure in the output links back to its computed source data.

## What `blockdesk` Adopts
- Optional local **Ollama** advisor (off by default; suite works 100% without it) that receives a structured Risk Meter + stress-test JSON digest and returns **plain-language advice & failure-mode warnings only**.
- Hard architectural gate: zero tool/API permission for the AI layer to submit, modify, or cancel orders.
