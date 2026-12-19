import { NextResponse } from "next/server";

const DEMO_JOURNAL = [
  {
    id: 1,
    ts: "2026-12-18T10:15:00Z",
    symbol: "NSE:NIFTY",
    market: "india",
    setup_tag: "smc_ob_retest",
    r_multiple: 1.8,
    net_pnl: 1800,
    session: "INDIA_NSE",
    notes: "Sample demo entry — connect local Python API for persistent SQLite journal",
  },
];

export async function GET() {
  return NextResponse.json({
    entries: DEMO_JOURNAL,
    attribution: [{ setup_tag: "smc_ob_retest", trades: 1, avg_r: 1.8, total_pnl: 1800 }],
  });
}

export async function POST() {
  return NextResponse.json({ id: Date.now(), mode: "demo_readonly" });
}
