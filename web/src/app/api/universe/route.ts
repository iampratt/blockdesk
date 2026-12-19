import { NextResponse } from "next/server";
import { getUniversePayload, type SortMode } from "@/lib/universe";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const market = searchParams.get("market") ?? "all";
  const sector = searchParams.get("sector") ?? "all";
  const side = searchParams.get("side") ?? "all";
  const sort = (searchParams.get("sort") as SortMode) ?? "MAX_GAINS";
  const q = searchParams.get("q") ?? "";
  return NextResponse.json(getUniversePayload({ market, sector, side, sort, q }));
}
