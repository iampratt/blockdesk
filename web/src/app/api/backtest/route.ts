import { NextResponse } from "next/server";
import { proxyBackend } from "@/lib/backend";
import { runDemoBacktest } from "@/lib/engine";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { symbol?: string; strategy?: string };
  const payload = { symbol: body.symbol || "NSE:RELIANCE", strategy: body.strategy || "smc_ob_retest" };
  const fromBackend = await proxyBackend<unknown>("/api/backtest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (fromBackend) return NextResponse.json(fromBackend);
  return NextResponse.json(runDemoBacktest(payload.symbol, payload.strategy));
}
