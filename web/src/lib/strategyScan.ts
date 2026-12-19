import { fetchLiveChart } from "./liveData";
import {
  STRATEGY_LIBRARY,
  detectMarketRegime,
  evaluateStrategyOnCandles,
  getActiveSessionContext,
  type MarketRegime,
  type RegimeInfo,
  type SessionContext,
  type StrategyDefinition,
  type StrategyEvalResult,
} from "./strategies";
import type { TradingMode } from "./universe";

export interface BestPickItem {
  symbol: string;
  ticker: string;
  market: "india" | "us" | "crypto";
  currency: "₹" | "$";
  price: number;
  regime: RegimeInfo;
  bestStrategy: StrategyEvalResult;
  alternateStrategies: StrategyEvalResult[];
  timeframe: string;
  mode: Exclude<TradingMode, "all">;
}

export interface StrategyLeaderboardRow {
  definition: StrategyDefinition;
  symbolsTested: number;
  triggeredCount: number;
  watchCount: number;
  avgWinRatePct: number;
  avgExpectancyR: number;
  avgProfitFactor: number;
  avgNetReturnPct: number;
  totalTrades: number;
  topSymbol: string | null;
  topScore: number;
  bestFitRegime: MarketRegime;
}

export interface StrategyIntelligencePayload {
  mode: TradingMode;
  market: string;
  timeframe: string;
  source: "LIVE" | "SAMPLE";
  fetchedAt: string;
  session: SessionContext;
  dominantRegime: RegimeInfo;
  symbolsScanned: number;
  bestStrategyNow: StrategyLeaderboardRow | null;
  leaderboard: StrategyLeaderboardRow[];
  picks: BestPickItem[];
  allStrategies: StrategyDefinition[];
}

const MODE_POOLS: Record<Exclude<TradingMode, "all">, Array<{ symbol: string; market: "india" | "us" | "crypto" }>> = {
  intraday: [
    { symbol: "NSE:RELIANCE", market: "india" },
    { symbol: "NSE:HDFCBANK", market: "india" },
    { symbol: "NSE:ICICIBANK", market: "india" },
    { symbol: "NSE:SBIN", market: "india" },
    { symbol: "NSE:TCS", market: "india" },
    { symbol: "NSE:INFY", market: "india" },
    { symbol: "US:NVDA", market: "us" },
    { symbol: "US:TSLA", market: "us" },
    { symbol: "US:AAPL", market: "us" },
    { symbol: "US:AMD", market: "us" },
    { symbol: "US:SPY", market: "us" },
    { symbol: "CRYPTO:BTCUSDT", market: "crypto" },
    { symbol: "CRYPTO:ETHUSDT", market: "crypto" },
    { symbol: "CRYPTO:SOLUSDT", market: "crypto" },
  ],
  interday: [
    { symbol: "NSE:RELIANCE", market: "india" },
    { symbol: "NSE:SUNPHARMA", market: "india" },
    { symbol: "NSE:TATAMOTORS", market: "india" },
    { symbol: "NSE:HAL", market: "india" },
    { symbol: "NSE:BAJFINANCE", market: "india" },
    { symbol: "NSE:TITAN", market: "india" },
    { symbol: "US:NVDA", market: "us" },
    { symbol: "US:META", market: "us" },
    { symbol: "US:MSFT", market: "us" },
    { symbol: "US:AAPL", market: "us" },
    { symbol: "US:PLTR", market: "us" },
    { symbol: "US:AMZN", market: "us" },
    { symbol: "CRYPTO:BTCUSDT", market: "crypto" },
    { symbol: "CRYPTO:SOLUSDT", market: "crypto" },
  ],
  longterm: [
    { symbol: "NSE:RELIANCE", market: "india" },
    { symbol: "NSE:TCS", market: "india" },
    { symbol: "NSE:HDFCBANK", market: "india" },
    { symbol: "NSE:BHARTIARTL", market: "india" },
    { symbol: "NSE:LT", market: "india" },
    { symbol: "US:MSFT", market: "us" },
    { symbol: "US:AAPL", market: "us" },
    { symbol: "US:GOOGL", market: "us" },
    { symbol: "US:AMZN", market: "us" },
    { symbol: "US:SPY", market: "us" },
    { symbol: "US:QQQ", market: "us" },
    { symbol: "CRYPTO:BTCUSDT", market: "crypto" },
    { symbol: "CRYPTO:ETHUSDT", market: "crypto" },
  ],
  etf: [
    { symbol: "US:SPY", market: "us" },
    { symbol: "US:QQQ", market: "us" },
    { symbol: "US:IWM", market: "us" },
    { symbol: "US:XLK", market: "us" },
    { symbol: "US:XLF", market: "us" },
    { symbol: "US:XLE", market: "us" },
    { symbol: "US:TLT", market: "us" },
    { symbol: "US:GLD", market: "us" },
    { symbol: "US:SMH", market: "us" },
    { symbol: "NSE:NIFTYBEES", market: "india" },
    { symbol: "NSE:BANKBEES", market: "india" },
    { symbol: "NSE:GOLDBEES", market: "india" },
    { symbol: "NSE:JUNIORBEES", market: "india" },
    { symbol: "NSE:ITBEES", market: "india" },
  ],
  options: [
    { symbol: "US:SPY", market: "us" },
    { symbol: "US:QQQ", market: "us" },
    { symbol: "US:IWM", market: "us" },
    { symbol: "US:NVDA", market: "us" },
    { symbol: "US:AAPL", market: "us" },
    { symbol: "US:TSLA", market: "us" },
    { symbol: "US:AMD", market: "us" },
    { symbol: "NSE:RELIANCE", market: "india" },
    { symbol: "NSE:HDFCBANK", market: "india" },
    { symbol: "NSE:ICICIBANK", market: "india" },
    { symbol: "NSE:SBIN", market: "india" },
    { symbol: "NSE:INFY", market: "india" },
  ],
  crypto: [
    { symbol: "CRYPTO:BTCUSDT", market: "crypto" },
    { symbol: "CRYPTO:ETHUSDT", market: "crypto" },
    { symbol: "CRYPTO:SOLUSDT", market: "crypto" },
    { symbol: "CRYPTO:BNBUSDT", market: "crypto" },
    { symbol: "CRYPTO:XRPUSDT", market: "crypto" },
    { symbol: "CRYPTO:AVAXUSDT", market: "crypto" },
    { symbol: "CRYPTO:LINKUSDT", market: "crypto" },
    { symbol: "CRYPTO:SUIUSDT", market: "crypto" },
    { symbol: "CRYPTO:DOGEUSDT", market: "crypto" },
    { symbol: "CRYPTO:ARBUSDT", market: "crypto" },
  ],
};

const SCAN_CACHE = new Map<string, { ts: number; data: StrategyIntelligencePayload }>();
const SCAN_TTL_MS = 90_000;

export async function runStrategyIntelligence(
  mode: TradingMode = "intraday",
  market = "all"
): Promise<StrategyIntelligencePayload> {
  const effectiveMode: Exclude<TradingMode, "all"> = mode === "all" ? "intraday" : mode;
  const cacheKey = `${effectiveMode}|${market}`;
  const cached = SCAN_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < SCAN_TTL_MS) {
    return cached.data;
  }

  const interval = effectiveMode === "intraday" ? "15m" : "1d";
  const range = effectiveMode === "intraday" ? "1mo" : effectiveMode === "longterm" ? "1y" : "6mo";

  const poolBase = MODE_POOLS[effectiveMode];
  const pool = market !== "all" ? poolBase.filter((p) => p.market === market) : poolBase;
  const strategiesForMode =
    mode === "all"
      ? STRATEGY_LIBRARY
      : STRATEGY_LIBRARY.filter((s) => s.mode === effectiveMode);

  const settled = await Promise.allSettled(
    pool.map(async (item) => {
      const chart = await fetchLiveChart(item.symbol, interval, range);
      return { ...item, candles: chart.candles };
    })
  );

  const liveSymbols = settled
    .filter((s): s is PromiseFulfilledResult<{ symbol: string; market: "india" | "us" | "crypto"; candles: Awaited<ReturnType<typeof fetchLiveChart>>["candles"] }> => s.status === "fulfilled")
    .map((s) => s.value);

  const regimeCounts: Record<MarketRegime, number> = {
    TREND_UP: 0,
    TREND_DOWN: 0,
    RANGE_LOW_VOL: 0,
    HIGH_VOL_CHOP: 0,
  };
  let sampleRegime: RegimeInfo = {
    regime: "RANGE_LOW_VOL",
    label: "Range / Low Volatility",
    trendPct: 0,
    volatilityPct: 0,
    efficiency: 0.3,
    recommendedStyles: ["Mean Reversion", "Income / Vol"],
  };

  const stratBuckets = new Map<string, {
    def: StrategyDefinition;
    evals: Array<{ symbol: string; ev: StrategyEvalResult }>;
  }>();
  for (const def of strategiesForMode) {
    stratBuckets.set(def.id, { def, evals: [] });
  }

  const picks: BestPickItem[] = [];

  for (const sym of liveSymbols) {
    const regime = detectMarketRegime(sym.candles);
    regimeCounts[regime.regime] += 1;
    sampleRegime = regime;

    const evals: StrategyEvalResult[] = [];
    for (const def of strategiesForMode) {
      if (!def.markets.includes(sym.market)) continue;
      const ev = evaluateStrategyOnCandles(def, sym.candles, sym.market, regime);
      evals.push(ev);
      stratBuckets.get(def.id)?.evals.push({ symbol: sym.symbol, ev });
    }

    if (evals.length === 0) continue;
    evals.sort((a, b) => b.score - a.score || b.expectancyR - a.expectancyR);
    const top = evals[0];
    picks.push({
      symbol: sym.symbol,
      ticker: sym.symbol.split(":")[1] ?? sym.symbol,
      market: sym.market,
      currency: sym.market === "india" ? "₹" : "$",
      price: sym.candles[sym.candles.length - 1].close,
      regime,
      bestStrategy: top,
      alternateStrategies: evals.slice(1, 3),
      timeframe: interval,
      mode: effectiveMode,
    });
  }

  picks.sort((a, b) => {
    const ta = a.bestStrategy.triggered ? 2 : a.bestStrategy.status === "WATCH" ? 1 : 0;
    const tb = b.bestStrategy.triggered ? 2 : b.bestStrategy.status === "WATCH" ? 1 : 0;
    return tb - ta || b.bestStrategy.score - a.bestStrategy.score;
  });

  const leaderboard: StrategyLeaderboardRow[] = Array.from(stratBuckets.values())
    .filter((b) => b.evals.length > 0)
    .map(({ def, evals }) => {
      const count = evals.length;
      const totalTrades = evals.reduce((a, x) => a + x.ev.trades, 0);
      const avgWinRatePct = Math.round((evals.reduce((a, x) => a + x.ev.winRatePct, 0) / count) * 10) / 10;
      const avgExpectancyR = Math.round((evals.reduce((a, x) => a + x.ev.expectancyR, 0) / count) * 100) / 100;
      const avgProfitFactor = Math.round((evals.reduce((a, x) => a + x.ev.profitFactor, 0) / count) * 100) / 100;
      const avgNetReturnPct = Math.round((evals.reduce((a, x) => a + x.ev.netReturnPct, 0) / count) * 100) / 100;
      const triggeredCount = evals.filter((x) => x.ev.triggered).length;
      const watchCount = evals.filter((x) => x.ev.status === "WATCH").length;
      const sorted = [...evals].sort((a, b) => b.ev.score - a.ev.score);
      return {
        definition: def,
        symbolsTested: count,
        triggeredCount,
        watchCount,
        avgWinRatePct,
        avgExpectancyR,
        avgProfitFactor,
        avgNetReturnPct,
        totalTrades,
        topSymbol: sorted[0]?.symbol ?? null,
        topScore: sorted[0]?.ev.score ?? 0,
        bestFitRegime: def.idealRegimes[0] ?? "TREND_UP",
      };
    })
    .sort((a, b) => b.avgExpectancyR - a.avgExpectancyR || b.avgWinRatePct - a.avgWinRatePct || b.triggeredCount - a.triggeredCount);

  const dominantKey = (Object.entries(regimeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "RANGE_LOW_VOL") as MarketRegime;
  const dominantLabels: Record<MarketRegime, { label: string; styles: string[] }> = {
    TREND_UP: { label: "Uptrend / Momentum", styles: ["Momentum", "Breakout", "Smart Money", "Rotation"] },
    TREND_DOWN: { label: "Downtrend / Bearish", styles: ["Smart Money", "Breakout", "Defensive Rotation"] },
    RANGE_LOW_VOL: { label: "Range / Low Volatility", styles: ["Mean Reversion", "Income / Vol"] },
    HIGH_VOL_CHOP: { label: "High Volatility Chop", styles: ["Smart Money", "Defensive Rotation"] },
  };

  const payload: StrategyIntelligencePayload = {
    mode,
    market,
    timeframe: interval,
    source: liveSymbols.length > 0 ? "LIVE" : "SAMPLE",
    fetchedAt: new Date().toISOString(),
    session: getActiveSessionContext(),
    dominantRegime: {
      ...sampleRegime,
      regime: dominantKey,
      label: dominantLabels[dominantKey].label,
      recommendedStyles: dominantLabels[dominantKey].styles,
    },
    symbolsScanned: liveSymbols.length,
    bestStrategyNow: leaderboard[0] ?? null,
    leaderboard,
    picks,
    allStrategies: STRATEGY_LIBRARY,
  };

  SCAN_CACHE.set(cacheKey, { ts: Date.now(), data: payload });
  return payload;
}
