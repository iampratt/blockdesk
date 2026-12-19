import { NextResponse } from "next/server";
import { fetchMarketNews } from "@/lib/liveData";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") ?? "NSE:RELIANCE";
  const items = await fetchMarketNews(symbol);
  return NextResponse.json({ symbol, items });
}
