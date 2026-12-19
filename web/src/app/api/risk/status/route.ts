import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    mode: "vercel_demo",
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
    note: "Running serverless demo mode on Vercel. Set NEXT_PUBLIC_API_URL to your local FastAPI backend for live SQLite audit & DuckDB data.",
  });
}
