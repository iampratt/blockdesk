import { NextResponse } from "next/server";
import { runDemoScanner } from "@/lib/engine";

export async function GET() {
  return NextResponse.json(runDemoScanner());
}
