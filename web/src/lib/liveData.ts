import type { Candle, ChartPayload, ScanMatch } from "./types";
import { detectCausalSmc } from "./engine";
import { getUniversePayload, type MarketId, type ObStatus, type SortMode, type StockFlowRow, type UniversePayload } from "./universe";

// Public Yahoo symbol mapping for real live OHLCV candles (zero API key required, research feed)
export function toYahooSymbol(symbol: string): string {
  const [prefix, tickerRaw] = symbol.includes(":") ? symbol.split(":", 2) : ["NSE", symbol];
  const ticker = tickerRaw.toUpperCase();
  if (prefix === "CRYPTO") {
    const base = ticker.replace(/USDT$/, "").replace(/USD$/, "");
    return `${base}-USD`;
  }
  if (prefix === "US") {
    return ticker;
  }
  // NSE India suffix
  return `${ticker}.NS`;
}

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface CacheEntry<T> {
  ts: number;
  data: T;
}

const CHART_CACHE = new Map<string, CacheEntry<ChartPayload>>();
const UNIVERSE_CACHE: { entry: CacheEntry<UniversePayload> | null } = { entry: null };
const CHART_TTL_MS = 60_000;
const UNIVERSE_TTL_MS = 60_000;

export async function fetchLiveChart(symbol: string, interval = "5m", range = "5d"): Promise<ChartPayload> {
  const cacheKey = `${symbol}|${interval}|${range}`;
  const cached = CHART_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < CHART_TTL_MS) {
    return cached.data;
  }

  const yahooSym = toYahooSymbol(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (blockdesk/1.0)" },
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) {
    throw new Error(`Yahoo chart HTTP ${res.status} for ${yahooSym}`);
  }
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result || !Array.isArray(result.timestamp) || !result.indicators?.quote?.[0]) {
    throw new Error(`No live candle payload for ${yahooSym}`);
  }

  const timestamps: number[] = result.timestamp;
  const q = result.indicators.quote[0];
  const opens: Array<number | null> = q.open ?? [];
  const highs: Array<number | null> = q.high ?? [];
  const lows: Array<number | null> = q.low ?? [];
  const closes: Array<number | null> = q.close ?? [];
  const vols: Array<number | null> = q.volume ?? [];

  const k = 2 / 21;
  let emaVal = 0;
  let cumPV = 0;
  let cumV = 0;
  const candles: Candle[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const o = opens[i];
    const h = highs[i];
    const l = lows[i];
    const c = closes[i];
    if (o == null || h == null || l == null || c == null || !Number.isFinite(c)) continue;
    const v = vols[i] != null && Number.isFinite(vols[i]!) ? Number(vols[i]) : 0;
    emaVal = candles.length === 0 ? c : c * k + emaVal * (1 - k);
    const tp = (h + l + c) / 3;
    cumPV += tp * v;
    cumV += v;
    candles.push({
      time: timestamps[i],
      open: r2(o),
      high: r2(h),
      low: r2(l),
      close: r2(c),
      volume: Math.round(v),
      ema20: r2(emaVal),
      vwap: r2(cumV > 0 ? cumPV / cumV : c),
    });
  }

  if (candles.length < 3) {
    throw new Error(`Insufficient live candles for ${yahooSym}`);
  }

  const [prefix] = symbol.includes(":") ? symbol.split(":", 2) : ["NSE", symbol];
  const market: MarketId = prefix === "US" ? "us" : prefix === "CRYPTO" ? "crypto" : "india";
  const payload: ChartPayload = {
    symbol,
    market,
    timeframe: interval,
    data_source_tier: "live_yahoo_research",
    is_synthetic_orderflow: false,
    candles: candles.slice(-200),
    smc_zones: detectCausalSmc(candles.slice(-200), 4),
  };

  CHART_CACHE.set(cacheKey, { ts: Date.now(), data: payload });
  return payload;
}

function computePoc(candles: Candle[]): number {
  if (candles.length === 0) return 0;
  let bestPx = candles[candles.length - 1].close;
  let bestVol = -1;
  for (const c of candles) {
    if (c.volume > bestVol) {
      bestVol = c.volume;
      bestPx = (c.high + c.low + c.close) / 3;
    }
  }
  return r2(bestPx);
}

function deriveLiveMetricsFromCandles(row: StockFlowRow, candles: Candle[]): StockFlowRow {
  const last = candles[candles.length - 1];
  const first = candles[0];
  const ltp = last.close;
  const chgAbs = r2(ltp - first.open);
  const chgPct = r2(((ltp - first.open) / Math.max(1e-6, first.open)) * 100);
  const isBull = chgPct >= 0;

  const vwap = last.vwap;
  const poc = computePoc(candles);

  // Aggressor proxy from close location within candle range (honestly labeled as OHLC-derived proxy)
  let buyVol = 0;
  let totalVol = 0;
  for (const c of candles) {
    const rng = Math.max(1e-6, c.high - c.low);
    const frac = Math.min(1, Math.max(0, (c.close - c.low) / rng));
    buyVol += c.volume * frac;
    totalVol += c.volume;
  }
  const buyPct = totalVol > 0 ? Math.round((buyVol / totalVol) * 100) : 50;
  const signedDeltaVol = buyVol - (totalVol - buyVol);
  const cvdCr = r2((signedDeltaVol * ltp) / 1e7);
  const imbPct = Math.round(Math.max(-95, Math.min(95, (buyPct - 50) * 2.4)));

  const signals = {
    vwap: isBull ? ltp > vwap : ltp < vwap,
    poc: isBull ? ltp > poc : ltp < poc,
    buy: isBull ? buyPct > 50 : buyPct < 50,
    cvd: isBull ? cvdCr > 0 : cvdCr < 0,
    imb: isBull ? imbPct > 0 : imbPct < 0,
  };
  const agree = Object.values(signals).filter(Boolean).length;
  const side: "BULL" | "BEAR" = chgPct >= 0 ? "BULL" : "BEAR";

  const zones = detectCausalSmc(candles, 4);
  const alignedObs = zones.filter(
    (z) => !z.mitigated && z.zone_type === (isBull ? "bullish_ob" : "bearish_ob")
  );
  const ob = alignedObs[alignedObs.length - 1];
  const obBot = ob ? ob.bottom : r2(isBull ? ltp * 0.985 : ltp * 1.008);
  const obTop = ob ? ob.top : r2(isBull ? ltp * 0.992 : ltp * 1.015);
  const distToOb = isBull ? Math.max(0, (ltp - obTop) / ltp) : Math.max(0, (obBot - ltp) / ltp);
  const obStatus: ObStatus = distToOb < 0.004 ? "IN_ZONE" : distToOb < 0.015 ? "RETESTED_HELD" : "UNTESTED";

  const s1 = r2(isBull ? obBot * 0.994 : ltp * 0.984);
  const r1 = r2(isBull ? ltp * 1.014 : obTop * 1.006);
  const r2Lvl = r2(isBull ? ltp * 1.03 : ltp * 0.965);
  const riskDist = Math.max(ltp * 0.003, Math.abs(ltp - (isBull ? obBot : obTop)));
  const rewardDist = Math.abs((isBull ? r2Lvl : s1) - ltp);
  const rr = r2(Math.min(14, Math.max(1.1, rewardDist / riskDist)));

  const strengthScore = Math.min(99, Math.max(15, Math.round(agree * 11 + Math.abs(chgPct) * 6 + Math.abs(imbPct) * 0.25)));
  const proxBonus = obStatus === "IN_ZONE" ? 18 : obStatus === "RETESTED_HELD" ? 11 : 4;
  const setupScore = Math.min(99, Math.max(18, Math.round(strengthScore * 0.62 + Math.abs(chgPct) * 3.0 + proxBonus)));

  // Downsample to 28 spark points
  const spark: number[] = [];
  for (let i = 0; i < 28; i++) {
    const idx = Math.min(candles.length - 1, Math.floor((i / 27) * (candles.length - 1)));
    spark.push(candles[idx].close);
  }

  return {
    ...row,
    ltp,
    chgPct,
    chgAbs,
    vwap,
    poc,
    buyPct,
    cvdCr,
    imbPct,
    buildup: isBull ? (chgPct > 1.5 ? "LONG BUILD-UP" : "SHORT COVERING") : chgPct < -1.5 ? "SHORT BUILD-UP" : "LONG UNWINDING",
    signals,
    agree,
    side,
    strengthScore,
    setupScore,
    obBot,
    obTop,
    obStatus,
    s1,
    r1,
    r2: r2Lvl,
    rr,
    spark,
  };
}

async function fetchLiveQuotesMap(rows: StockFlowRow[]): Promise<{ updated: number; liveRows: StockFlowRow[] }> {
  // Fetch real live intraday 1d/15m data for a fast, broad slice of symbols (concurrent batches of 10)
  // Keeping top priority symbols across India NSE, US, and Crypto live while staying fast on Vercel serverless
  const targets = rows.slice(0, 48);
  const bySymbol = new Map<string, StockFlowRow>();
  for (const r of rows) bySymbol.set(r.symbol, r);

  let updated = 0;
  const batchSize = 12;
  for (let i = 0; i < targets.length; i += batchSize) {
    const batch = targets.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      batch.map(async (row) => {
        const chart = await fetchLiveChart(row.symbol, "15m", "1d");
        return { symbol: row.symbol, derived: deriveLiveMetricsFromCandles(row, chart.candles) };
      })
    );
    for (const s of settled) {
      if (s.status === "fulfilled") {
        bySymbol.set(s.value.symbol, s.value.derived);
        updated += 1;
      }
    }
  }
  return { updated, liveRows: Array.from(bySymbol.values()) };
}

export interface LiveUniverseResponse extends UniversePayload {
  liveCount: number;
  fetchedAt: string;
  sourceNote: string;
}

export async function getLiveUniversePayload(opts?: {
  market?: string;
  sector?: string;
  side?: string;
  sort?: SortMode;
  q?: string;
}): Promise<LiveUniverseResponse> {
  // Use cached base snapshot (60s TTL) to avoid hammering Yahoo on every filter/keystroke
  let basePayload: UniversePayload & { liveCount: number; fetchedAt: string; sourceNote: string };
  if (UNIVERSE_CACHE.entry && Date.now() - UNIVERSE_CACHE.entry.ts < UNIVERSE_TTL_MS) {
    basePayload = UNIVERSE_CACHE.entry.data as LiveUniverseResponse;
  } else {
    const skeleton = getUniversePayload({ sort: opts?.sort ?? "MAX_GAINS" });
    const { updated, liveRows } = await fetchLiveQuotesMap(skeleton.rows);
    const fetchedAt = new Date().toISOString();

    basePayload = {
      ...skeleton,
      rows: liveRows,
      source: updated > 0 ? ("LIVE" as unknown as "SAMPLE") : "SAMPLE",
      liveCount: updated,
      fetchedAt,
      sourceNote:
        updated > 0
          ? `Live Yahoo Finance research feed (${updated}/${skeleton.rows.length} symbols live OHLCV; OHLC-derived order-flow proxy). Connect Zerodha Kite/Upstox locally for tick-by-tick L2.`
          : "Upstream live feeds unreachable — showing deterministic sample fallback.",
    };
    UNIVERSE_CACHE.entry = { ts: Date.now(), data: basePayload };
  }

  // Apply instant in-memory filters on the cached live rows
  const marketFilter = opts?.market && opts.market !== "all" ? opts.market : null;
  const scoped = marketFilter ? basePayload.rows.filter((r) => r.market === marketFilter) : basePayload.rows;

  const secMap = new Map<string, { sum: number; count: number }>();
  for (const r of scoped) {
    const prev = secMap.get(r.sector) ?? { sum: 0, count: 0 };
    secMap.set(r.sector, { sum: prev.sum + r.chgPct, count: prev.count + 1 });
  }
  const sectors = Array.from(secMap.entries())
    .map(([sector, v]) => ({ sector, count: v.count, avgChgPct: r2(v.sum / v.count) }))
    .sort((a, b) => b.avgChgPct - a.avgChgPct);

  const sectorFilter = opts?.sector && opts.sector !== "all" ? opts.sector : null;
  const q = (opts?.q ?? "").trim().toLowerCase();
  const filtered = scoped.filter((r) => {
    if (sectorFilter && r.sector !== sectorFilter) return false;
    if (q && !r.ticker.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q) && !r.sector.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const sortMode: SortMode = opts?.sort ?? "MAX_GAINS";
  const cmp = (a: StockFlowRow, b: StockFlowRow) => {
    if (sortMode === "SETUP_SCORE") return b.setupScore - a.setupScore || b.agree - a.agree || b.strengthScore - a.strengthScore;
    if (sortMode === "FLOW_SCORE") return b.agree - a.agree || b.strengthScore - a.strengthScore || Math.abs(b.chgPct) - Math.abs(a.chgPct);
    return Math.abs(b.chgPct) - Math.abs(a.chgPct) || b.strengthScore - a.strengthScore;
  };

  const bulls = filtered.filter((r) => r.side === "BULL").sort(cmp);
  const bears = filtered.filter((r) => r.side === "BEAR").sort(cmp);
  bulls.forEach((r, idx) => {
    r.rankSide = idx + 1;
    r.rank = idx + 1;
    r.rankPct = r2(((bulls.length - idx) / Math.max(1, bulls.length)) * 100);
  });
  bears.forEach((r, idx) => {
    r.rankSide = idx + 1;
    r.rank = idx + 1;
    r.rankPct = r2(((bears.length - idx) / Math.max(1, bears.length)) * 100);
  });

  const pickHero = (arr: StockFlowRow[]) => {
    const out: StockFlowRow[] = [];
    const sc: Record<string, number> = {};
    for (const r of arr) {
      if (out.length >= 3) break;
      if ((sc[r.sector] ?? 0) >= 2) continue;
      out.push(r);
      sc[r.sector] = (sc[r.sector] ?? 0) + 1;
    }
    return out;
  };

  const heroBull = pickHero(bulls);
  const heroBear = pickHero(bears);
  const heroIds = new Set([...heroBull, ...heroBear].map((r) => r.symbol));

  return {
    ...basePayload,
    totalCount: scoped.length,
    bullCount: scoped.filter((r) => r.side === "BULL").length,
    bearCount: scoped.filter((r) => r.side === "BEAR").length,
    sectors,
    heroBull,
    heroBear,
    mosaicBull: bulls.filter((r) => !heroIds.has(r.symbol)).slice(0, 32),
    mosaicBear: bears.filter((r) => !heroIds.has(r.symbol)).slice(0, 32),
    rows: opts?.side === "bull" ? bulls : opts?.side === "bear" ? bears : [...filtered].sort(cmp),
  };
}

export async function runLiveScanner(): Promise<ScanMatch[]> {
  const u = await getLiveUniversePayload();
  return u.rows
    .filter((r) => r.agree >= 4)
    .slice(0, 20)
    .map((r) => ({
      symbol: r.symbol,
      market: r.market,
      last_close: r.ltp,
      score: r2(r.agree / 5),
      reasons: [
        `${r.agree}/5 confluence (${r.side})`,
        `OB ${r.obStatus} [${r.obBot}–${r.obTop}]`,
        `VWAP ${r.vwap} · R:R 1:${r.rr}`,
      ],
    }));
}
