import { NextResponse } from "next/server";
import { buildChartPayload } from "@/lib/engine";

export async function GET(
  _req: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  const { symbol } = await context.params;
  return NextResponse.json(buildChartPayload(decodeURIComponent(symbol)));
}
