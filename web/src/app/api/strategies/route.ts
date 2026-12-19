import { NextResponse } from "next/server";
import { runStrategyIntelligence } from "@/lib/strategyScan";
import type { TradingMode } from "@/lib/universe";

export const dynamic = "force-dynamic";

const ALLOWED_MODES = new Set<TradingMode>([
  "all",
  "intraday",
  "interday",
  "longterm",
  "etf",
  "options",
  "crypto",
]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawMode = (searchParams.get("mode") ?? "intraday").toLowerCase() as TradingMode;
  const mode: TradingMode = ALLOWED_MODES.has(rawMode) ? rawMode : "intraday";
  const market = (searchParams.get("market") ?? "all").toLowerCase();
  const payload = await runStrategyIntelligence(mode, market);
  return NextResponse.json(payload);
}
