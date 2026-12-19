import { NextResponse } from "next/server";
import { proxyBackend } from "@/lib/backend";
import { runLiveScanner } from "@/lib/liveData";

export const dynamic = "force-dynamic";

export async function GET() {
  const fromBackend = await proxyBackend<unknown>("/api/scanner");
  if (fromBackend) return NextResponse.json(fromBackend);
  return NextResponse.json(await runLiveScanner());
}
