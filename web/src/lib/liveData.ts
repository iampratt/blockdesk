import type { Candle, ChartPayload, NewsItem, ScanMatch } from "./types";
import { computeAtr14, computeChartStats, computeRsi14 } from "./backend";
import { detectCausalSmc } from "./engine";
import { roundForPrice } from "./format";
import {
  getUniversePayload,
  type DataTier,
  type IndexTapeItem,
  type MarketId,
  type MiniCandle,
  type ObStatus,
  type SortMode,
  type StockFlowRow,
  type UniversePayload,
  type VolumeProfileBin,
} from "./universe";

export function toYahooSymbol(symbol: string): string {
  const [prefix, tickerRaw] = symbol.includes(":") ? symbol.split(":", 2) : ["NSE", symbol];
  const ticker = tickerRaw.toUpperCase();
  if (prefix === "CRYPTO") {
    const base = ticker.replace(/USDT$/, "").replace(/USD$/, "");
    return `${base}-USD`;
  }
  if (prefix === "US") return ticker;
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
const UNIVERSE_CACHE: { entry: CacheEntry<LiveUniverseResponse> | null } = { entry: null };
const INDEX_CACHE: { entry: CacheEntry<IndexTapeItem[]> | null } = { entry: null };
const NEWS_CACHE = new Map<string, CacheEntry<NewsItem[]>>();

const CHART_TTL_MS = 60_000;
const UNIVERSE_TTL_MS = 60_000;
const INDEX_TTL_MS = 45_000;
const NEWS_TTL_MS = 180_000;

const INDEX_SYMBOLS: Array<{ yahoo: string; label: string }> = [
  { yahoo: "^NSEI", label: "NIFTY 50" },
  { yahoo: "^NSEBANK", label: "BANKNIFTY" },
  { yahoo: "^GSPC", label: "S&P 500" },
  { yahoo: "^IXIC", label: "NASDAQ" },
  { yahoo: "BTC-USD", label: "BTC/USD" },
  { yahoo: "ETH-USD", label: "ETH/USD" },
  { yahoo: "^VIX", label: "VIX" },
];

export async function fetchLiveIndices(): Promise<IndexTapeItem[]> {
  if (INDEX_CACHE.entry && Date.now() - INDEX_CACHE.entry.ts < INDEX_TTL_MS) {
    return INDEX_CACHE.entry.data;
  }
  const settled = await Promise.allSettled(
    INDEX_SYMBOLS.map(async (item): Promise<IndexTapeItem> => {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(item.yahoo)}?interval=15m&range=1d`;
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (blockdesk/2.0)" },
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const meta = json?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice ?? 0);
      const prev = Number(meta?.chartPreviousClose ?? meta?.previousClose ?? price);
      if (!Number.isFinite(price) || price <= 0) throw new Error("bad price");
      const chgPct = prev > 0 ? r2(((price - prev) / prev) * 100) : 0;
      return { symbol: item.yahoo, label: item.label, price: roundForPrice(price), chgPct, isLive: true };
    })
  );
  const out = settled
    .filter((s): s is PromiseFulfilledResult<IndexTapeItem> => s.status === "fulfilled")
    .map((s) => s.value);
  if (out.length > 0) {
    INDEX_CACHE.entry = { ts: Date.now(), data: out };
  }
  return out.length > 0 ? out : INDEX_CACHE.entry?.data ?? [];
}

export async function fetchLiveChart(symbol: string, interval = "5m", range = "5d"): Promise<ChartPayload> {
  const cacheKey = `${symbol}|${interval}|${range}`;
  const cached = CHART_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < CHART_TTL_MS) {
    return cached.data;
  }

  const yahooSym = toYahooSymbol(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(range)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (blockdesk/2.0)" },
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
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
      open: roundForPrice(o),
      high: roundForPrice(h),
      low: roundForPrice(l),
      close: roundForPrice(c),
      volume: Math.round(v),
      ema20: roundForPrice(emaVal),
      vwap: roundForPrice(cumV > 0 ? cumPV / cumV : c),
    });
  }

  if (candles.length < 3) {
    throw new Error(`Insufficient live candles for ${yahooSym}`);
  }

  const sliced = candles.slice(-220);
  const [prefix] = symbol.includes(":") ? symbol.split(":", 2) : ["NSE", symbol];
  const market: MarketId = prefix === "US" ? "us" : prefix === "CRYPTO" ? "crypto" : "india";
  const currency = market === "india" ? "₹" : "$";
  const meta = result.meta ?? {};
  const stats = computeChartStats(sliced, currency);
  if (stats) {
    if (Number.isFinite(Number(meta.fiftyTwoWeekHigh))) stats.high52w = roundForPrice(Number(meta.fiftyTwoWeekHigh));
    if (Number.isFinite(Number(meta.fiftyTwoWeekLow))) stats.low52w = roundForPrice(Number(meta.fiftyTwoWeekLow));
    if (Number.isFinite(Number(meta.chartPreviousClose))) {
      stats.prevClose = roundForPrice(Number(meta.chartPreviousClose));
    }
  }

  const payload: ChartPayload = {
    symbol,
    market,
    timeframe: interval,
    data_source_tier: "live_yahoo_research",
    is_synthetic_orderflow: false,
    candles: sliced,
    smc_zones: detectCausalSmc(sliced, 4),
    stats,
  };

  CHART_CACHE.set(cacheKey, { ts: Date.now(), data: payload });
  return payload;
}

function buildVolumeProfile(candles: Candle[], bins = 12): { profile: VolumeProfileBin[]; poc: number } {
  if (candles.length === 0) return { profile: [], poc: 0 };
  const lo = Math.min(...candles.map((c) => c.low));
  const hi = Math.max(...candles.map((c) => c.high));
  const span = Math.max(hi - lo, lo * 0.001, 1e-6);
  const step = span / bins;

  const buckets: VolumeProfileBin[] = Array.from({ length: bins }, (_, i) => ({
    price: roundForPrice(lo + (i + 0.5) * step),
    vol: 0,
    buyVol: 0,
    sellVol: 0,
  }));

  for (const c of candles) {
    const rng = Math.max(1e-6, c.high - c.low);
    const buyFrac = Math.min(1, Math.max(0, (c.close - c.low) / rng));
    const mid = (c.high + c.low + c.close) / 3;
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((mid - lo) / step)));
    const v = Math.max(1, c.volume);
    buckets[idx].vol += v;
    buckets[idx].buyVol += v * buyFrac;
    buckets[idx].sellVol += v * (1 - buyFrac);
  }

  let bestIdx = 0;
  for (let i = 1; i < buckets.length; i++) {
    if (buckets[i].vol > buckets[bestIdx].vol) bestIdx = i;
  }

  return {
    profile: buckets.reverse().map((b) => ({
      price: b.price,
      vol: Math.round(b.vol),
      buyVol: Math.round(b.buyVol),
      sellVol: Math.round(b.sellVol),
    })),
    poc: buckets[0]?.price ? (buckets.find((b) => b.vol === Math.max(...buckets.map((x) => x.vol)))?.price ?? candles[candles.length - 1].close) : candles[candles.length - 1].close,
  };
}

function downsampleMiniCandles(candles: Candle[], target = 30): MiniCandle[] {
  if (candles.length <= target) {
    return candles.map((c) => ({ t: c.time, o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume }));
  }
  const chunk = candles.length / target;
  const out: MiniCandle[] = [];
  for (let i = 0; i < target; i++) {
    const start = Math.floor(i * chunk);
    const end = Math.min(candles.length, Math.max(start + 1, Math.floor((i + 1) * chunk)));
    const slice = candles.slice(start, end);
    out.push({
      t: slice[slice.length - 1].time,
      o: slice[0].open,
      h: Math.max(...slice.map((x) => x.high)),
      l: Math.min(...slice.map((x) => x.low)),
      c: slice[slice.length - 1].close,
      v: slice.reduce((a, x) => a + x.volume, 0),
    });
  }
  return out;
}

function deriveLiveMetricsFromCandles(row: StockFlowRow, candles: Candle[]): StockFlowRow {
  const last = candles[candles.length - 1];
  const first = candles[0];
  const ltp = roundForPrice(last.close);
  const chgAbs = roundForPrice(ltp - first.open);
  const chgPct = r2(((ltp - first.open) / Math.max(1e-6, first.open)) * 100);
  const isBull = chgPct >= 0;

  const vwap = roundForPrice(last.vwap);
  const { profile: volumeProfile, poc } = buildVolumeProfile(candles, 12);
  const rsi14 = computeRsi14(candles);
  const atr14 = roundForPrice(computeAtr14(candles));
  const dayHigh = roundForPrice(Math.max(...candles.map((c) => c.high)));
  const dayLow = roundForPrice(Math.min(...candles.map((c) => c.low)));
  const totalVol = candles.reduce((a, c) => a + c.volume, 0);
  const avgBarVol = totalVol / Math.max(1, candles.length);
  const recentVol = candles.slice(-3).reduce((a, c) => a + c.volume, 0) / Math.max(1, Math.min(3, candles.length));
  const relVol = avgBarVol > 0 ? r2(recentVol / avgBarVol) : 1;

  // Real OHLC-derived aggressor flow proxy (never random)
  let buyVol = 0;
  let sumVol = 0;
  for (const c of candles) {
    const rng = Math.max(1e-6, c.high - c.low);
    const frac = Math.min(1, Math.max(0, (c.close - c.low) / rng));
    buyVol += c.volume * frac;
    sumVol += c.volume;
  }
  const buyPct = sumVol > 0 ? Math.round((buyVol / sumVol) * 100) : 50;
  const signedDeltaVol = buyVol - (sumVol - buyVol);
  const cvdCr = r2((signedDeltaVol * ltp) / (row.market === "india" ? 1e7 : 1e6));
  const imbPct = Math.round(Math.max(-95, Math.min(95, (buyPct - 50) * 2.2)));

  const signals = {
    vwap: isBull ? ltp >= vwap : ltp <= vwap,
    poc: isBull ? ltp >= poc : ltp <= poc,
    buy: isBull ? buyPct >= 50 : buyPct <= 50,
    cvd: isBull ? cvdCr >= 0 : cvdCr <= 0,
    imb: isBull ? imbPct >= 0 : imbPct <= 0,
  };
  const agree = Object.values(signals).filter(Boolean).length;
  const side: "BULL" | "BEAR" = isBull ? "BULL" : "BEAR";

  const zones = detectCausalSmc(candles, 4);
  const alignedObs = zones.filter(
    (z) => !z.mitigated && z.zone_type === (isBull ? "bullish_ob" : "bearish_ob")
  );
  const ob = alignedObs[alignedObs.length - 1];
  const fallbackAtr = atr14 > 0 ? atr14 : ltp * 0.008;
  const obBot = roundForPrice(ob ? ob.bottom : isBull ? ltp - fallbackAtr * 1.1 : ltp + fallbackAtr * 0.6);
  const obTop = roundForPrice(ob ? ob.top : isBull ? ltp - fallbackAtr * 0.5 : ltp + fallbackAtr * 1.2);
  const distToOb = isBull ? Math.max(0, (ltp - obTop) / ltp) : Math.max(0, (obBot - ltp) / ltp);
  const obStatus: ObStatus = distToOb < 0.0045 ? "IN_ZONE" : distToOb < 0.015 ? "RETESTED_HELD" : "UNTESTED";

  const s1 = roundForPrice(isBull ? Math.min(obBot, ltp - fallbackAtr * 0.9) : ltp - fallbackAtr * 1.4);
  const s2 = roundForPrice(isBull ? s1 - fallbackAtr * 0.8 : s1 - fallbackAtr * 1.1);
  const r1 = roundForPrice(isBull ? ltp + fallbackAtr * 1.2 : Math.max(obTop, ltp + fallbackAtr * 0.7));
  const r2Lvl = roundForPrice(isBull ? r1 + fallbackAtr * 1.1 : r1 + fallbackAtr * 0.8);
  const riskDist = Math.max(ltp * 0.0025, Math.abs(ltp - (isBull ? obBot : obTop)));
  const rewardDist = Math.abs((isBull ? r2Lvl : s2) - ltp);
  const riskPct = r2((riskDist / Math.max(1e-6, ltp)) * 100);
  const rr = r2(Math.min(15, Math.max(1.1, rewardDist / riskDist)));

  const strengthScore = Math.min(99, Math.max(15, Math.round(agree * 11 + Math.abs(chgPct) * 6 + Math.abs(imbPct) * 0.25)));
  const proxBonus = obStatus === "IN_ZONE" ? 18 : obStatus === "RETESTED_HELD" ? 11 : 4;
  const setupScore = Math.min(99, Math.max(18, Math.round(strengthScore * 0.6 + Math.abs(chgPct) * 3.0 + proxBonus)));

  const spark: number[] = [];
  for (let i = 0; i < 28; i++) {
    const idx = Math.min(candles.length - 1, Math.floor((i / 27) * (candles.length - 1)));
    spark.push(candles[idx].close);
  }

  return {
    ...row,
    isLive: true,
    dataTier: "LIVE",
    ltp,
    chgPct,
    chgAbs,
    dayOpen: roundForPrice(first.open),
    dayHigh,
    dayLow,
    volume: Math.round(totalVol),
    relVol,
    rsi14,
    atr14,
    vwap,
    poc: roundForPrice(poc),
    buyPct,
    cvdCr,
    imbPct,
    buildup: isBull
      ? chgPct > 1.2
        ? "LONG BUILD-UP"
        : "SHORT COVERING"
      : chgPct < -1.2
      ? "SHORT BUILD-UP"
      : "LONG UNWINDING",
    signals,
    agree,
    side,
    strengthScore,
    setupScore,
    obBot,
    obTop,
    obStatus,
    s1,
    s2,
    r1,
    r2: r2Lvl,
    riskPct,
    rr,
    spark,
    miniCandles: downsampleMiniCandles(candles, 32),
    volumeProfile,
  };
}

async function fetchLiveQuotesMap(rows: StockFlowRow[]): Promise<{ updated: number; liveRows: StockFlowRow[] }> {
  // Prioritize balanced coverage across India NSE, US, ETFs, and Crypto (up to 84 live fetches)
  const etfs = rows.filter((r) => r.assetClass === "etf");
  const india = rows.filter((r) => r.market === "india" && r.assetClass !== "etf").slice(0, 42);
  const us = rows.filter((r) => r.market === "us" && r.assetClass !== "etf").slice(0, 16);
  const crypto = rows.filter((r) => r.market === "crypto").slice(0, 12);
  const targets = [...etfs, ...india, ...us, ...crypto];

  const bySymbol = new Map<string, StockFlowRow>();
  for (const r of rows) bySymbol.set(r.symbol, r);

  let updated = 0;
  const batchSize = 16;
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
  source: DataTier;
  liveCount: number;
  fetchedAt: string;
  sourceNote: string;
  indices: IndexTapeItem[];
}

export async function getLiveUniversePayload(opts?: {
  market?: string;
  mode?: string;
  sector?: string;
  side?: string;
  sort?: SortMode;
  q?: string;
  forceRefresh?: boolean;
}): Promise<LiveUniverseResponse> {
  let basePayload: LiveUniverseResponse;
  if (!opts?.forceRefresh && UNIVERSE_CACHE.entry && Date.now() - UNIVERSE_CACHE.entry.ts < UNIVERSE_TTL_MS) {
    basePayload = UNIVERSE_CACHE.entry.data;
  } else {
    const skeleton = getUniversePayload({ sort: opts?.sort ?? "MAX_GAINS" });
    const [{ updated, liveRows }, indices] = await Promise.all([
      fetchLiveQuotesMap(skeleton.rows),
      fetchLiveIndices(),
    ]);
    const fetchedAt = new Date().toISOString();
    const tier: DataTier = updated > 0 ? "LIVE" : "SAMPLE";

    basePayload = {
      ...skeleton,
      rows: liveRows,
      source: tier,
      liveCount: updated,
      fetchedAt,
      indices,
      sourceNote:
        updated > 0
          ? `Live Yahoo Finance research feed: ${updated} symbols real OHLCV & volume profiles. Unfetched symbols are strictly excluded from live hero rankings.`
          : "Upstream live feeds unreachable — showing labeled demo fallback.",
    };
    UNIVERSE_CACHE.entry = { ts: Date.now(), data: basePayload };
  }

  const marketFilter = opts?.market && opts.market !== "all" ? opts.market : null;
  let scoped = marketFilter ? basePayload.rows.filter((r) => r.market === marketFilter) : basePayload.rows;
  const modeFilter = opts?.mode && opts.mode !== "all" ? opts.mode : null;
  if (modeFilter === "etf") {
    scoped = scoped.filter((r) => r.assetClass === "etf");
  } else if (modeFilter === "crypto") {
    scoped = scoped.filter((r) => r.market === "crypto");
  } else if (modeFilter === "options") {
    const optTickers = new Set(["SPY", "QQQ", "IWM", "XLK", "XLF", "XLE", "TLT", "GLD", "SMH", "NVDA", "AAPL", "MSFT", "META", "AMZN", "GOOGL", "TSLA", "AMD", "PLTR", "JPM", "RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "SBIN", "AXISBANK", "TATAMOTORS", "BAJFINANCE", "MARUTI", "LT"]);
    scoped = scoped.filter((r) => r.optionsLiquid || optTickers.has(r.ticker));
  }

  // Prefer live rows when live data is available so fake demo rows NEVER pollute top hero cards
  const hasLiveInScope = scoped.some((r) => r.isLive);
  const rankPool = hasLiveInScope ? scoped.filter((r) => r.isLive) : scoped;

  const secMap = new Map<string, { sum: number; count: number }>();
  for (const r of rankPool) {
    const prev = secMap.get(r.sector) ?? { sum: 0, count: 0 };
    secMap.set(r.sector, { sum: prev.sum + r.chgPct, count: prev.count + 1 });
  }
  const sectors = Array.from(secMap.entries())
    .map(([sector, v]) => ({ sector, count: v.count, avgChgPct: r2(v.sum / v.count) }))
    .sort((a, b) => b.avgChgPct - a.avgChgPct);

  const sectorFilter = opts?.sector && opts.sector !== "all" ? opts.sector : null;
  const q = (opts?.q ?? "").trim().toLowerCase();
  const filtered = rankPool.filter((r) => {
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
    // Fill remaining hero slots if sector cap left fewer than 3
    if (out.length < 3) {
      const used = new Set(out.map((x) => x.symbol));
      for (const r of arr) {
        if (out.length >= 3) break;
        if (!used.has(r.symbol)) out.push(r);
      }
    }
    return out;
  };

  const heroBull = pickHero(bulls);
  const heroBear = pickHero(bears);
  const heroIds = new Set([...heroBull, ...heroBear].map((r) => r.symbol));

  return {
    ...basePayload,
    totalCount: rankPool.length,
    liveCount: rankPool.filter((r) => r.isLive).length,
    bullCount: rankPool.filter((r) => r.side === "BULL").length,
    bearCount: rankPool.filter((r) => r.side === "BEAR").length,
    sectors,
    heroBull,
    heroBear,
    mosaicBull: bulls.filter((r) => !heroIds.has(r.symbol)).slice(0, 20),
    mosaicBear: bears.filter((r) => !heroIds.has(r.symbol)).slice(0, 20),
    rows: opts?.side === "bull" ? bulls : opts?.side === "bear" ? bears : [...filtered].sort(cmp),
  };
}

export async function runLiveScanner(): Promise<ScanMatch[]> {
  const u = await getLiveUniversePayload();
  return u.rows
    .filter((r) => r.agree >= 4)
    .slice(0, 25)
    .map((r) => ({
      symbol: r.symbol,
      market: r.market,
      last_close: r.ltp,
      score: r2(r.agree / 5),
      reasons: [
        `${r.agree}/5 confluence (${r.side})`,
        `OB ${r.obStatus} [${r.obBot}–${r.obTop}]`,
        `VWAP ${r.vwap} · RSI ${r.rsi14} · R:R 1:${r.rr}`,
      ],
    }));
}

export async function fetchMarketNews(symbol = "NSE:RELIANCE"): Promise<NewsItem[]> {
  const yahooSym = toYahooSymbol(symbol);
  const cached = NEWS_CACHE.get(yahooSym);
  if (cached && Date.now() - cached.ts < NEWS_TTL_MS) {
    return cached.data;
  }
  try {
    const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(yahooSym)}&region=US&lang=en-US`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (blockdesk/2.0)" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: NewsItem[] = [];
    const re = /<item>([\s\S]*?)<\/item>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml)) !== null && items.length < 10) {
      const block = m[1];
      const title = (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ?? block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
      const link = (block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? "").trim();
      const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "").trim();
      if (title && link) {
        items.push({ title, link, source: "Yahoo Finance RSS", pubDate, symbol });
      }
    }
    NEWS_CACHE.set(yahooSym, { ts: Date.now(), data: items });
    return items;
  } catch {
    return [];
  }
}

export interface ComputedRuleTrend {
  title: string;
  verdict: "HOLDING" | "WEAKENING" | "NO EDGE" | "UNCLEAR";
  met: number[];
  broken: number[];
  labels: string[];
  metTrades: number;
  brokenTrades: number;
  note: string;
}

export async function computeLiveEdgeRules(symbols?: string[]): Promise<{
  source: DataTier;
  sampleSymbols: number;
  totalSetups: number;
  rules: ComputedRuleTrend[];
}> {
  const pool = symbols && symbols.length > 0
    ? symbols.slice(0, 6)
    : ["NSE:RELIANCE", "NSE:TCS", "NSE:HDFCBANK", "US:AAPL", "US:NVDA", "CRYPTO:BTCUSDT"];

  const rulesAcc: Record<string, { title: string; buckets: Array<{ metW: number; metT: number; brkW: number; brkT: number }> }> = {
    vwap: { title: "Trade aligned with VWAP", buckets: Array.from({ length: 6 }, () => ({ metW: 0, metT: 0, brkW: 0, brkT: 0 })) },
    fvg: { title: "Causal FVG present near setup", buckets: Array.from({ length: 6 }, () => ({ metW: 0, metT: 0, brkW: 0, brkT: 0 })) },
    ob_width: { title: "OB Zone 0.5–1.8 ATR wide", buckets: Array.from({ length: 6 }, () => ({ metW: 0, metT: 0, brkW: 0, brkT: 0 })) },
    rsi: { title: "RSI momentum confirms side", buckets: Array.from({ length: 6 }, () => ({ metW: 0, metT: 0, brkW: 0, brkT: 0 })) },
    vol: { title: "Volume above session average", buckets: Array.from({ length: 6 }, () => ({ metW: 0, metT: 0, brkW: 0, brkT: 0 })) },
    range: { title: "Impulse bar under 3× avg range", buckets: Array.from({ length: 6 }, () => ({ metW: 0, metT: 0, brkW: 0, brkT: 0 })) },
  };

  let fetchedCount = 0;
  let totalSetups = 0;
  const settled = await Promise.allSettled(pool.map((s) => fetchLiveChart(s, "15m", "1mo")));

  for (const res of settled) {
    if (res.status !== "fulfilled") continue;
    fetchedCount += 1;
    const { candles, smc_zones } = res.value;
    if (candles.length < 30) continue;
    const avgVol = candles.reduce((a, c) => a + c.volume, 0) / candles.length;
    const avgRng = candles.reduce((a, c) => a + (c.high - c.low), 0) / candles.length;
    const fvgTimes = new Set(smc_zones.filter((z) => z.zone_type.includes("fvg")).map((z) => z.confirmed_at_time));

    const start = 14;
    const end = candles.length - 8;
    for (let i = start; i < end; i++) {
      const c = candles[i];
      const next = candles[Math.min(candles.length - 1, i + 6)];
      const bullSetup = c.close > c.open && c.close > candles[i - 1].high;
      const bearSetup = c.close < c.open && c.close < candles[i - 1].low;
      if (!bullSetup && !bearSetup) continue;

      const isBull = bullSetup;
      const win = isBull ? next.close > c.close : next.close < c.close;
      const bucketIdx = Math.min(5, Math.floor(((i - start) / Math.max(1, end - start)) * 6));
      totalSetups += 1;

      const record = (key: string, met: boolean) => {
        const b = rulesAcc[key].buckets[bucketIdx];
        if (met) {
          b.metT += 1;
          if (win) b.metW += 1;
        } else {
          b.brkT += 1;
          if (win) b.brkW += 1;
        }
      };

      record("vwap", isBull ? c.close >= c.vwap : c.close <= c.vwap);
      record("fvg", fvgTimes.has(c.time) || fvgTimes.has(candles[i - 1].time));
      const atrLocal = Math.max(1e-6, avgRng);
      const barRatio = (c.high - c.low) / atrLocal;
      record("ob_width", barRatio >= 0.5 && barRatio <= 1.8);
      const prevClose = candles[i - 5].close;
      record("rsi", isBull ? c.close > prevClose : c.close < prevClose);
      record("vol", c.volume >= avgVol);
      record("range", barRatio <= 3.0);
    }
  }

  const rules: ComputedRuleTrend[] = Object.values(rulesAcc).map((acc) => {
    const met = acc.buckets.map((b) => (b.metT > 0 ? Math.round((b.metW / b.metT) * 100) : 0));
    const broken = acc.buckets.map((b) => (b.brkT > 0 ? Math.round((b.brkW / b.brkT) * 100) : 0));
    const metTrades = acc.buckets.reduce((a, b) => a + b.metT, 0);
    const brokenTrades = acc.buckets.reduce((a, b) => a + b.brkT, 0);
    const lastGap = (met[5] ?? 0) - (broken[5] ?? 0);
    const prevGap = (met[3] ?? 0) - (broken[3] ?? 0);
    let verdict: ComputedRuleTrend["verdict"] = "UNCLEAR";
    if (metTrades < 10 || brokenTrades < 10) verdict = "UNCLEAR";
    else if (lastGap >= 4) verdict = "HOLDING";
    else if (lastGap < -4) verdict = "NO EDGE";
    else if (prevGap > 3 && lastGap < prevGap) verdict = "WEAKENING";
    return {
      title: acc.title,
      verdict,
      met,
      broken,
      labels: ["W-5", "W-4", "W-3", "W-2", "W-1", "Now"],
      metTrades,
      brokenTrades,
      note:
        fetchedCount > 0
          ? `Computed from ${metTrades + brokenTrades} real 15m setups across ${fetchedCount} live symbols (6-bar forward outcome).`
          : "Live historical feed unavailable — no synthetic rule curves shown.",
    };
  });

  return {
    source: fetchedCount > 0 ? "LIVE" : "SAMPLE",
    sampleSymbols: fetchedCount,
    totalSetups,
    rules,
  };
}
