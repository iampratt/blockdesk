import { NextResponse } from "next/server";
import { buildChartPayload } from "@/lib/engine";
import { fetchLiveChart } from "@/lib/liveData";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await context.params;
  const decoded = decodeURIComponent(symbol);
  const { searchParams } = new URL(req.url);
  const interval = searchParams.get("interval") ?? "5m";
  const range = searchParams.get("range") ?? "5d";

  try {
    const live = await fetchLiveChart(decoded, interval, range);
    return NextResponse.json(live);
  } catch {
    // Explicit honest fallback labeled demo_builtin + is_synthetic_orderflow: true
    return NextResponse.json(buildChartPayload(decoded));
  }
}
