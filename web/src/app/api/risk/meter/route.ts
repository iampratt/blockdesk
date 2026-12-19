import { NextResponse } from "next/server";
import { computeRiskMeter } from "@/lib/engine";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return NextResponse.json(computeRiskMeter(body));
}
