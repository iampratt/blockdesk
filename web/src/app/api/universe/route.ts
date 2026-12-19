import { NextResponse } from "next/server";
import { getLiveUniversePayload } from "@/lib/liveData";
import type { SortMode } from "@/lib/universe";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const market = searchParams.get("market") ?? "all";
  const mode = searchParams.get("mode") ?? "all";
  const sector = searchParams.get("sector") ?? "all";
  const side = searchParams.get("side") ?? "all";
  const sort = (searchParams.get("sort") as SortMode) ?? "MAX_GAINS";
  const q = searchParams.get("q") ?? "";
  const forceRefresh = searchParams.get("refresh") === "1";
  const payload = await getLiveUniversePayload({ market, mode, sector, side, sort, q, forceRefresh });
  return NextResponse.json(payload);
}
