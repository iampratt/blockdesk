import { NextResponse } from "next/server";
import { computeLiveEdgeRules } from "@/lib/liveData";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbolsParam = searchParams.get("symbols");
  const symbols = symbolsParam ? symbolsParam.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
  const result = await computeLiveEdgeRules(symbols);
  return NextResponse.json(result);
}
