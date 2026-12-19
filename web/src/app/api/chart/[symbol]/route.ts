import { NextResponse } from "next/server";
import { proxyBackend } from "@/lib/backend";
import { buildChartPayload } from "@/lib/engine";
import { fetchLiveChart } from "@/lib/liveData";
import type { ChartPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_INTERVALS: Record<string, string> = {
  "1m": "1d",
  "5m": "5d",
  "15m": "5d",
  "1h": "1mo",
  "1d": "6mo",
};

export async function GET(
  req: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await context.params;
  const decoded = decodeURIComponent(symbol);
  const { searchParams } = new URL(req.url);
  const rawInterval = (searchParams.get("interval") ?? "5m").toLowerCase();
  const interval = rawInterval in ALLOWED_INTERVALS ? rawInterval : "5m";
  const range = searchParams.get("range") ?? ALLOWED_INTERVALS[interval];

  // Try Python FastAPI backend first when running locally
  const fromBackend = await proxyBackend<ChartPayload>(
    `/api/chart/${encodeURIComponent(decoded)}?interval=${encodeURIComponent(interval)}`
  );
  if (fromBackend && Array.isArray(fromBackend.candles) && fromBackend.candles.length > 0) {
    return NextResponse.json(fromBackend);
  }

  try {
    const live = await fetchLiveChart(decoded, interval, range);
    return NextResponse.json(live);
  } catch {
    const fallback = buildChartPayload(decoded);
    return NextResponse.json({
      ...fallback,
      timeframe: interval,
      data_source_tier: "sample_fallback",
      is_synthetic_orderflow: true,
    });
  }
}
