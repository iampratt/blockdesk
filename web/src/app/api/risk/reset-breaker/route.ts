import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ reset: true, mode: "vercel_demo" });
}
