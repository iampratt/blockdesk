import type { Candle, ChartPayload } from "./types";

const BACKEND_URL = process.env.BLOCKDESK_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";

export function hasBackend(): boolean {
  return Boolean(BACKEND_URL && BACKEND_URL.startsWith("http"));
}

export async function proxyBackend<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 3500
): Promise<T | null> {
  if (!hasBackend()) return null;
  try {
    const url = `${BACKEND_URL.replace(/\/$/, "")}${path}`;
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function computeRsi14(candles: Candle[]): number {
  if (candles.length < 15) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = candles.length - 14; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff > 0) gains += diff;
    else losses += Math.abs(diff);
  }
  if (losses === 0) return 100;
  const rs = gains / losses;
  return Math.round((100 - 100 / (1 + rs)) * 10) / 10;
}

export function computeAtr14(candles: Candle[]): number {
  if (candles.length < 2) return 0;
  const start = Math.max(1, candles.length - 14);
  let sum = 0;
  let count = 0;
  for (let i = start; i < candles.length; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    const pc = candles[i - 1].close;
    sum += Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    count += 1;
  }
  return count > 0 ? sum / count : 0;
}

export function computeChartStats(candles: Candle[], currency?: string): ChartPayload["stats"] {
  if (candles.length === 0) return undefined;
  const first = candles[0];
  const last = candles[candles.length - 1];
  const dayHigh = Math.max(...candles.map((c) => c.high));
  const dayLow = Math.min(...candles.map((c) => c.low));
  const totalVol = candles.reduce((a, c) => a + c.volume, 0);
  const avgVol = candles.length > 0 ? totalVol / candles.length : 0;
  const recentVol = candles.slice(-3).reduce((a, c) => a + c.volume, 0) / Math.max(1, Math.min(3, candles.length));
  let poc = last.close;
  let bestV = -1;
  for (const c of candles) {
    if (c.volume > bestV) {
      bestV = c.volume;
      poc = (c.high + c.low + c.close) / 3;
    }
  }
  const chgPct = first.open > 0 ? ((last.close - first.open) / first.open) * 100 : 0;
  return {
    open: first.open,
    high: dayHigh,
    low: dayLow,
    close: last.close,
    prevClose: first.open,
    chgPct: Math.round(chgPct * 100) / 100,
    volume: Math.round(totalVol),
    avgVolume: Math.round(avgVol),
    relVol: avgVol > 0 ? Math.round((recentVol / avgVol) * 100) / 100 : 1,
    rsi14: computeRsi14(candles),
    atr14: computeAtr14(candles),
    vwap: last.vwap,
    poc,
    pdh: dayHigh,
    pdl: dayLow,
    currency,
  };
}
