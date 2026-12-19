import { NextResponse } from "next/server";
import { runLiveScanner } from "@/lib/liveData";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await runLiveScanner());
}
