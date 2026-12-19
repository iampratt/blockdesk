import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({
    action: "freeze",
    reason: "web_kill_button",
    cancelled_orders: 0,
    closed_positions: 0,
    breaker_tripped: true,
    mode: "vercel_demo",
  });
}
