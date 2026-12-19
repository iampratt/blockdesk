import { NextResponse } from "next/server";
import { proxyBackend } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  const fromBackend = await proxyBackend<unknown>("/api/risk/status");
  if (fromBackend) return NextResponse.json(fromBackend);
  return NextResponse.json({
    mode: "serverless_research",
    config: {
      max_risk_per_trade_pct: 0.01,
      max_daily_loss_pct: 0.03,
      max_drawdown_pct: 0.15,
      max_open_positions: 5,
      max_orders_per_minute: 10,
    },
    breaker_tripped: false,
    breaker_reason: null,
    audit_chain_valid: true,
    note: "Set BLOCKDESK_API_URL to your local FastAPI backend (http://127.0.0.1:8000) for live SQLite audit & DuckDB data.",
  });
}
