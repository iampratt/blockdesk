import { NextResponse } from "next/server";
import { fetchLiveChart } from "@/lib/liveData";

export const dynamic = "force-dynamic";

const DEFAULT_BASKET = [
  "NSE:RELIANCE",
  "NSE:HDFCBANK",
  "US:SPY",
  "US:NVDA",
  "US:GLD",
  "US:TLT",
  "CRYPTO:BTCUSDT",
  "CRYPTO:ETHUSDT",
];

function dailyReturns(closes: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    out.push(closes[i - 1] > 0 ? (closes[i] - closes[i - 1]) / closes[i - 1] : 0);
  }
  return out;
}

function pearson(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 5) return 0;
  const xs = a.slice(-n);
  const ys = b.slice(-n);
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a1 = xs[i] - mx;
    const b1 = ys[i] - my;
    num += a1 * b1;
    dx += a1 * a1;
    dy += b1 * b1;
  }
  const den = Math.sqrt(dx * dy);
  return den > 1e-12 ? Math.round((num / den) * 100) / 100 : 0;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symsParam = searchParams.get("symbols");
  const basket = symsParam
    ? symsParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10)
    : DEFAULT_BASKET;

  const settled = await Promise.allSettled(
    basket.map(async (symbol) => {
      const chart = await fetchLiveChart(symbol, "1d", "6mo");
      const rets = dailyReturns(chart.candles.map((c) => c.close));
      const mean = rets.reduce((a, b) => a + b, 0) / Math.max(1, rets.length);
      const variance = rets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rets.length);
      const annVolPct = Math.sqrt(variance) * Math.sqrt(252) * 100;
      const periodRetPct =
        chart.candles.length >= 2
          ? ((chart.candles[chart.candles.length - 1].close - chart.candles[0].close) /
              Math.max(1e-6, chart.candles[0].close)) *
            100
          : 0;
      return { symbol, ticker: symbol.split(":")[1] ?? symbol, rets, annVolPct, periodRetPct };
    })
  );

  const assets = settled
    .filter((s): s is PromiseFulfilledResult<{ symbol: string; ticker: string; rets: number[]; annVolPct: number; periodRetPct: number }> => s.status === "fulfilled")
    .map((s) => s.value)
    .filter((a) => a.rets.length >= 5);

  // Inverse-volatility risk parity weights
  const invVols = assets.map((a) => 1 / Math.max(1, a.annVolPct));
  const sumInv = invVols.reduce((s, v) => s + v, 0) || 1;

  const allocations = assets.map((a, idx) => ({
    symbol: a.symbol,
    ticker: a.ticker,
    annVolPct: Math.round(a.annVolPct * 10) / 10,
    periodRetPct: Math.round(a.periodRetPct * 10) / 10,
    riskParityWeightPct: Math.round((invVols[idx] / sumInv) * 1000) / 10,
    maxCapPct: Math.min(25, Math.round((invVols[idx] / sumInv) * 1000) / 10),
  }));

  const matrix = assets.map((a) =>
    assets.map((b) => (a.symbol === b.symbol ? 1 : pearson(a.rets, b.rets)))
  );

  return NextResponse.json({
    source: assets.length > 0 ? "LIVE" : "EMPTY",
    lookback: "6mo daily",
    allocations,
    labels: assets.map((a) => a.ticker),
    matrix,
    note: "Inverse-volatility risk-parity weights calculated from real 6-month daily returns. Diversify across low-correlation (<0.4) assets to reduce portfolio drawdown.",
  });
}
