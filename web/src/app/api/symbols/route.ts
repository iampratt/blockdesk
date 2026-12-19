import { NextResponse } from "next/server";
import { SYMBOLS } from "@/lib/engine";

export async function GET() {
  return NextResponse.json(SYMBOLS.map(({ symbol, market }) => ({ symbol, market })));
}
