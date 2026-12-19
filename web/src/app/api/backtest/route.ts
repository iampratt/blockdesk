import { NextResponse } from "next/server";
import { runDemoBacktest } from "@/lib/engine";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { symbol?: string; strategy?: string };
  return NextResponse.json(runDemoBacktest(body.symbol || "NSE:NIFTY", body.strategy || "smc_ob_retest"));
}
