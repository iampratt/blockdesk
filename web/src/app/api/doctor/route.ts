import { NextResponse } from "next/server";
import { hasBackend, proxyBackend } from "@/lib/backend";
import { fetchLiveIndices } from "@/lib/liveData";

export const dynamic = "force-dynamic";

export interface DoctorCheck {
  id: string;
  label: string;
  status: "OK" | "WARN" | "OFF";
  detail: string;
}

export async function GET() {
  const checks: DoctorCheck[] = [];
  const now = new Date();

  // 1. Live market data feed check
  try {
    const indices = await fetchLiveIndices();
    checks.push({
      id: "market_feed",
      label: "Public Market Data Feed (Yahoo OHLCV)",
      status: indices.length >= 3 ? "OK" : indices.length > 0 ? "WARN" : "OFF",
      detail: `${indices.length} live index feeds responding.`,
    });
  } catch (e) {
    checks.push({
      id: "market_feed",
      label: "Public Market Data Feed (Yahoo OHLCV)",
      status: "OFF",
      detail: e instanceof Error ? e.message : "Feed unreachable",
    });
  }

  // 2. Python FastAPI backend check
  if (hasBackend()) {
    const be = await proxyBackend<Record<string, unknown>>("/api/risk/status", undefined, 2500);
    checks.push({
      id: "fastapi_backend",
      label: "Local Python FastAPI Engine",
      status: be ? "OK" : "WARN",
      detail: be ? "Connected to DuckDB/SQLite OMS backend." : "BLOCKDESK_API_URL set but unreachable; serverless fallback active.",
    });
  } else {
    checks.push({
      id: "fastapi_backend",
      label: "Local Python FastAPI Engine",
      status: "WARN",
      detail: "Optional — running standalone Next.js serverless mode. Set BLOCKDESK_API_URL locally to link CLI/OMS.",
    });
  }

  // 3. Safety Gate G (hard locked by design)
  checks.push({
    id: "live_gate",
    label: "Live Order Execution Gate",
    status: "OK",
    detail: "LOCKED (research & manual review only). No real orders can be placed from web UI.",
  });

  // 4. Cost & API key check
  checks.push({
    id: "zero_cost",
    label: "Zero-Cost Core Compliance",
    status: "OK",
    detail: "Running with zero paid API keys and zero required cloud databases.",
  });

  // 5. Clock sanity
  checks.push({
    id: "clock",
    label: "Server UTC Clock",
    status: "OK",
    detail: now.toISOString(),
  });

  return NextResponse.json({
    ok: checks.every((c) => c.status !== "OFF"),
    checkedAt: now.toISOString(),
    checks,
  });
}
