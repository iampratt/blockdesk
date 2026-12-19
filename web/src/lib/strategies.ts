import type { Candle } from "./types";
import { roundForPrice } from "./format";
import type { TradingMode } from "./universe";

export type MarketRegime = "TREND_UP" | "TREND_DOWN" | "RANGE_LOW_VOL" | "HIGH_VOL_CHOP";

export interface StrategyDefinition {
  id: string;
  name: string;
  shortName: string;
  mode: Exclude<TradingMode, "all">;
  markets: Array<"india" | "us" | "crypto">;
  timeframe: string;
  horizon: string;
  style: "Momentum" | "Mean Reversion" | "Smart Money" | "Breakout" | "Rotation" | "Income / Vol";
  idealRegimes: MarketRegime[];
  bestSession: string;
  entryRule: string;
  exitRule: string;
  riskNote: string;
  summary: string;
  researchRef: string;
  typicalProfile: {
    winRateRange: string;
    profitFactorRange: string;
    typicalSharpe: string;
  };
}

export const STRATEGY_LIBRARY: StrategyDefinition[] = [
  // === INTRADAY (4) ===
  {
    id: "orb_vwap_rsi",
    name: "ORB + VWAP Pullback (RSI Filter)",
    shortName: "ORB+VWAP",
    mode: "intraday",
    markets: ["india", "us", "crypto"],
    timeframe: "5m / 15m",
    horizon: "Intraday (square-off EOD)",
    style: "Momentum",
    idealRegimes: ["TREND_UP", "TREND_DOWN"],
    bestSession: "First 2h after open (09:30–11:30 IST / 09:45–11:30 ET)",
    entryRule: "Break of first 15m opening range + price aligned with session VWAP + pullback with RSI(14) holding >50 (long) or <50 (short).",
    exitRule: "Target 2R or trail with EMA9/VWAP cross; hard EOD square-off.",
    riskNote: "Skip abnormally narrow opening ranges (<0.3%) and flat-VWAP chop days.",
    summary: "Waits for institutional VWAP alignment after an opening range break and buys the first controlled pullback instead of chasing.",
    researchRef: "QuantInsti / Toby Crabel ORB adaptations",
    typicalProfile: { winRateRange: "52%–62%", profitFactorRange: "1.45–1.85", typicalSharpe: "1.2–1.8" },
  },
  {
    id: "smc_ob_retest",
    name: "SMC Order-Block Retest (Causal)",
    shortName: "OB Retest",
    mode: "intraday",
    markets: ["india", "us", "crypto"],
    timeframe: "5m / 15m",
    horizon: "Intraday / Short Swing",
    style: "Smart Money",
    idealRegimes: ["TREND_UP", "TREND_DOWN", "HIGH_VOL_CHOP"],
    bestSession: "Active volume sessions (London/NY overlap, NSE 09:30–14:30 IST)",
    entryRule: "Causal unmitigated opposite candle prior to impulse/BOS; price retests into OB zone with VWAP/flow confirmation.",
    exitRule: "Stop 0.5× ATR beyond OB edge; target 2R–3R or opposing swing liquidity.",
    riskNote: "Never trade mitigated or over-wide (>2.5 ATR) zones. Zero look-ahead enforced.",
    summary: "Enters on the first return to the last institutional displacement origin after a confirmed break of structure.",
    researchRef: "ICT / Causal SMC dual-timestamp specification",
    typicalProfile: { winRateRange: "42%–54%", profitFactorRange: "1.35–1.90", typicalSharpe: "1.1–1.7" },
  },
  {
    id: "vwap_mean_rev",
    name: "VWAP ±2σ Band Mean Reversion",
    shortName: "VWAP MR",
    mode: "intraday",
    markets: ["india", "us", "crypto"],
    timeframe: "5m / 15m",
    horizon: "Intraday (30m–3h)",
    style: "Mean Reversion",
    idealRegimes: ["RANGE_LOW_VOL"],
    bestSession: "Mid-day balanced range (11:15–14:15 IST / 11:30–14:30 ET)",
    entryRule: "Price stretches ≥1.8σ away from session VWAP with RSI exhaustion (<30 long / >70 short) and reversal close back inside band.",
    exitRule: "Scale out at session VWAP; stop 1× ATR beyond exhaustion wick.",
    riskNote: "AVOID on macro news or trend days — fading runaway breaks causes outsized losses.",
    summary: "Fades over-extended intraday stretches back to institutional fair value (VWAP) during balanced, low-trend sessions.",
    researchRef: "Intraday statistical reversion / VWAP z-score studies",
    typicalProfile: { winRateRange: "58%–68%", profitFactorRange: "1.30–1.75", typicalSharpe: "1.0–1.6" },
  },
  {
    id: "fvg_fill",
    name: "Causal Fair Value Gap (FVG) Continuation",
    shortName: "FVG Fill",
    mode: "intraday",
    markets: ["india", "us", "crypto"],
    timeframe: "5m / 15m",
    horizon: "Intraday",
    style: "Smart Money",
    idealRegimes: ["TREND_UP", "TREND_DOWN"],
    bestSession: "Post-open impulse & power hour",
    entryRule: "Confirmed 3-candle imbalance (C1 high < C3 low for bull) aligned with EMA20 trend; price pulls back to fill midpoint.",
    exitRule: "Stop below C1/C2 origin; target prior swing extreme (1.8R–2.5R).",
    riskNote: "Wait for candle-3 close before marking gap to prevent look-ahead bias.",
    summary: "Captures continuation moves when price rebalances a three-candle liquidity vacuum in the direction of trend.",
    researchRef: "Price-action imbalance & displacement studies",
    typicalProfile: { winRateRange: "46%–56%", profitFactorRange: "1.30–1.75", typicalSharpe: "1.0–1.5" },
  },

  // === INTERDAY / SWING (4) ===
  {
    id: "connors_rsi2",
    name: "Connors RSI(2) Pullback",
    shortName: "RSI(2) Dip",
    mode: "interday",
    markets: ["india", "us", "crypto"],
    timeframe: "1D",
    horizon: "Swing (1–6 days)",
    style: "Mean Reversion",
    idealRegimes: ["TREND_UP", "RANGE_LOW_VOL"],
    bestSession: "Close-of-day scan / Next-day open",
    entryRule: "Close > SMA(100/200) secular uptrend AND 2-period RSI drops below 15 (aggressive <10).",
    exitRule: "Exit on first close above SMA(5) or 5-day time stop; protective catastrophe stop.",
    riskNote: "Works best on liquid indices and large-caps; avoid earnings gaps & falling knives.",
    summary: "Buys sharp 1–3 day panic selloffs strictly inside healthy long-term uptrends and exits on the snap-back above the 5-day average.",
    researchRef: "Larry Connors & Cesar Alvarez — Short Term Trading Strategies",
    typicalProfile: { winRateRange: "65%–76%", profitFactorRange: "1.55–2.10", typicalSharpe: "1.1–1.8" },
  },
  {
    id: "minervini_vcp",
    name: "Minervini VCP Trend Breakout",
    shortName: "VCP Break",
    mode: "interday",
    markets: ["india", "us", "crypto"],
    timeframe: "1D",
    horizon: "Swing to Position (2–10 weeks)",
    style: "Breakout",
    idealRegimes: ["TREND_UP"],
    bestSession: "EOD scan & breakout pivot cross",
    entryRule: "Price above rising EMA20/SMA50, near 52W/6M highs, recent ATR contracting <0.85× prior volatility, breaks 20-day pivot on volume.",
    exitRule: "Initial stop 1.5× ATR (5%–8%); trail winners under EMA20 / SMA50.",
    riskNote: "Lower win rate compensated by big right-tail runners (3R–6R). Cut laggards quickly.",
    summary: "Targets tight institutional accumulation bases where volatility and volume dry up before a high-volume breakout.",
    researchRef: "Mark Minervini — Trade Like a Stock Market Wizard",
    typicalProfile: { winRateRange: "38%–48%", profitFactorRange: "1.65–2.40", typicalSharpe: "1.1–1.7" },
  },
  {
    id: "ema_trend_swing",
    name: "EMA 20/50 Pullback Swing",
    shortName: "EMA Swing",
    mode: "interday",
    markets: ["india", "us", "crypto"],
    timeframe: "1D",
    horizon: "Swing (1–4 weeks)",
    style: "Momentum",
    idealRegimes: ["TREND_UP", "TREND_DOWN"],
    bestSession: "End-of-day confirmation",
    entryRule: "EMA20 > EMA50 (long trend aligned), price pulls back to touch EMA20 zone and prints bullish close with RSI > 48.",
    exitRule: "Stop below swing low / EMA50; trail under EMA20 or exit at 2.5R.",
    riskNote: "Whipsaws in flat sideways markets; filter with regime score.",
    summary: "Classic systematic trend-continuation pullback catching disciplined re-entries into healthy EMA20/50 trends.",
    researchRef: "Systematic trend-following literature",
    typicalProfile: { winRateRange: "44%–54%", profitFactorRange: "1.40–1.95", typicalSharpe: "0.9–1.5" },
  },
  {
    id: "donchian_turtle",
    name: "Donchian 20-Day Channel Breakout (Turtle)",
    shortName: "Turtle 20D",
    mode: "interday",
    markets: ["india", "us", "crypto"],
    timeframe: "1D",
    horizon: "Swing / Positional (2–8 weeks)",
    style: "Breakout",
    idealRegimes: ["TREND_UP", "TREND_DOWN"],
    bestSession: "Daily close",
    entryRule: "Close breaks above prior 20-day high (long) or below 20-day low (short) with expanding ATR.",
    exitRule: "Exit on 10-day trailing channel opposite break or 2× ATR stop.",
    riskNote: "Expect strings of small stops during choppy ranges; size small (0.5%–1% risk).",
    summary: "Time-tested breakout engine capturing full multi-week directional expansions across equities and crypto.",
    researchRef: "Richard Dennis & William Eckhardt — Turtle Rules",
    typicalProfile: { winRateRange: "35%–45%", profitFactorRange: "1.50–2.10", typicalSharpe: "0.8–1.4" },
  },

  // === LONG-TERM / POSITIONAL (3) ===
  {
    id: "dual_momentum",
    name: "Antonacci Dual Momentum",
    shortName: "Dual Mom",
    mode: "longterm",
    markets: ["india", "us", "crypto"],
    timeframe: "1D / 1W",
    horizon: "Positional (1–6 months rebalance)",
    style: "Rotation",
    idealRegimes: ["TREND_UP"],
    bestSession: "Monthly / Bi-weekly rebalance",
    entryRule: "Positive 3–6 month absolute return (>0%, beating cash proxy) AND top relative strength rank in peer universe.",
    exitRule: "Rotate to top leader or defensive gold/bond/cash when absolute momentum turns negative.",
    riskNote: "Designed to avoid deep bear-market drawdowns; slower to react to V-shaped crashes.",
    summary: "Combines absolute trend filtering with relative peer ranking to stay invested only in macro leaders.",
    researchRef: "Gary Antonacci — Dual Momentum Investing",
    typicalProfile: { winRateRange: "55%–66%", profitFactorRange: "1.70–2.40", typicalSharpe: "0.9–1.4" },
  },
  {
    id: "golden_cross_trend",
    name: "50/200 SMA Regime Trend Following",
    shortName: "50/200 SMA",
    mode: "longterm",
    markets: ["india", "us", "crypto"],
    timeframe: "1D",
    horizon: "Long-Term (Months–Year)",
    style: "Momentum",
    idealRegimes: ["TREND_UP"],
    bestSession: "Weekly review",
    entryRule: "Price > SMA(50) > SMA(200) (or rising EMA50 > EMA150 on shorter histories) with healthy slope.",
    exitRule: "Reduce/exit on confirmed death-cross or weekly close below SMA(200).",
    riskNote: "Lagging indicator by design — trades early entry precision for major drawdown protection.",
    summary: "Core long-term compounding trend filter keeping capital deployed during secular bull regimes.",
    researchRef: "Meb Faber — Quantitative Approach to Tactical Asset Allocation",
    typicalProfile: { winRateRange: "52%–64%", profitFactorRange: "1.60–2.30", typicalSharpe: "0.8–1.2" },
  },
  {
    id: "quality_52w_high",
    name: "52-Week High Momentum Drift",
    shortName: "52W High",
    mode: "longterm",
    markets: ["india", "us", "crypto"],
    timeframe: "1D",
    horizon: "Positional (1–6 months)",
    style: "Momentum",
    idealRegimes: ["TREND_UP", "RANGE_LOW_VOL"],
    bestSession: "Weekly scan",
    entryRule: "Trading within 8% of 52-week/period high with price > EMA50 and controlled pullback (<10% DD).",
    exitRule: "Trail below 50-day low or -12% structural stop.",
    riskNote: "Anchoring bias causes under-reaction near highs; diversify across sectors.",
    summary: "Exploits documented post-high momentum drift where market leaders consistently outperform beaten-down laggards.",
    researchRef: "George & Hwang (2004) — 52-Week High & Momentum",
    typicalProfile: { winRateRange: "50%–60%", profitFactorRange: "1.50–2.10", typicalSharpe: "0.9–1.4" },
  },

  // === ETFs (3) ===
  {
    id: "etf_sector_rotation",
    name: "ETF Relative-Strength Sector Rotation",
    shortName: "ETF Rotate",
    mode: "etf",
    markets: ["india", "us"],
    timeframe: "1D / 1W",
    horizon: "Monthly rotation (1–3 months)",
    style: "Rotation",
    idealRegimes: ["TREND_UP", "HIGH_VOL_CHOP"],
    bestSession: "Weekly / Month-end rebalance",
    entryRule: "Hold top-ranked sector/index ETFs by 20D/60D risk-adjusted return while above SMA(50).",
    exitRule: "Rotate out when relative rank drops below median or trend breaks SMA(50).",
    riskNote: "Avoids single-stock earnings blowups with low expense ratios and high liquidity.",
    summary: "Continuously shifts capital toward the strongest macro sectors (Tech, Banks, Energy, Gold, Bonds) with built-in trend stops.",
    researchRef: "Faber / Sector Momentum Rotation literature",
    typicalProfile: { winRateRange: "54%–65%", profitFactorRange: "1.60–2.20", typicalSharpe: "0.9–1.4" },
  },
  {
    id: "etf_tactical_risk_on_off",
    name: "Tactical Risk-On / Risk-Off (SPY·TLT·GLD)",
    shortName: "Risk-On/Off",
    mode: "etf",
    markets: ["india", "us"],
    timeframe: "1D",
    horizon: "Positional (Weeks–Months)",
    style: "Rotation",
    idealRegimes: ["TREND_UP", "TREND_DOWN", "HIGH_VOL_CHOP"],
    bestSession: "Weekly check",
    entryRule: "Risk-on equity ETFs when trend > EMA50 & positive 60D return; rotate to Gold/Treasury ETFs during equity downtrends.",
    exitRule: "Switch regime when broad index closes decisively across EMA50/100.",
    riskNote: "Reduces tail drawdowns during inflation/rate shocks where both stocks and bonds can correlate.",
    summary: "Macro defensive switch keeping your core portfolio aligned with the dominant cross-asset regime.",
    researchRef: "Cross-asset tactical allocation frameworks",
    typicalProfile: { winRateRange: "58%–68%", profitFactorRange: "1.55–2.10", typicalSharpe: "0.85–1.35" },
  },
  {
    id: "etf_rsi2_dip",
    name: "Index ETF RSI(2) Mean-Reversion Dip",
    shortName: "ETF RSI(2)",
    mode: "etf",
    markets: ["india", "us"],
    timeframe: "1D",
    horizon: "Swing (1–7 days)",
    style: "Mean Reversion",
    idealRegimes: ["TREND_UP", "RANGE_LOW_VOL"],
    bestSession: "Daily close",
    entryRule: "Major index ETF (SPY/QQQ/NIFTYBEES) > SMA(100/200) and RSI(2) < 15 (oversold panic).",
    exitRule: "Sell on close above SMA(5) or 7-day max hold.",
    riskNote: "Diversified index underlyings reduce single-company bankruptcy/earnings gap risk.",
    summary: "High-hit-rate index dip harvester buying short-term fear inside broad secular bull markets.",
    researchRef: "Connors Research ETF Mean Reversion",
    typicalProfile: { winRateRange: "68%–79%", profitFactorRange: "1.65–2.25", typicalSharpe: "1.1–1.7" },
  },

  // === OPTIONS (2 — Underlying Regime & Income Selector, research-only) ===
  {
    id: "opt_wheel_csp",
    name: "The Wheel (Cash-Secured Put / Covered Call)",
    shortName: "Wheel CSP",
    mode: "options",
    markets: ["india", "us"],
    timeframe: "1D",
    horizon: "30–45 DTE income cycle",
    style: "Income / Vol",
    idealRegimes: ["TREND_UP", "RANGE_LOW_VOL"],
    bestSession: "Elevated HV pullback days",
    entryRule: "Liquid F&O/option underlying trading > SMA(50) with healthy volatility (not crashing) & near support/OB demand zone.",
    exitRule: "Manage short put at 50% max profit or roll/take assignment into covered calls.",
    riskNote: "Research-only underlying selector: live option chain/IV/Greeks require broker feed (Zerodha/Alpaca/IBKR). Tail risk on crashes.",
    summary: "Identifies quality bullish/neutral underlyings best positioned for systematic 0.25–0.30 delta Cash-Secured Put cycles.",
    researchRef: "Systematic Options Income / Wheel Playbook",
    typicalProfile: { winRateRange: "68%–80%", profitFactorRange: "1.30–1.80", typicalSharpe: "0.7–1.2" },
  },
  {
    id: "opt_iron_condor",
    name: "Iron Condor (Low-Trend Range & Skew)",
    shortName: "Iron Condor",
    mode: "options",
    markets: ["india", "us"],
    timeframe: "1D",
    horizon: "20–45 DTE defined risk",
    style: "Income / Vol",
    idealRegimes: ["RANGE_LOW_VOL"],
    bestSession: "Sideways / post-event IV contraction",
    entryRule: "Underlying pinned inside range (low directional efficiency, RSI 38–62, ATR compressed below median).",
    exitRule: "Close at 50% credit captured or 2× credit stop-loss; respect defined wing risk.",
    riskNote: "Requires defined-risk wings and broker Greeks check before entering. Avoid major earnings weeks.",
    summary: "Screens range-bound liquid ETFs and mega-caps where theta decay favors defined-risk neutral spreads.",
    researchRef: "Defined-risk volatility harvesting & skew studies",
    typicalProfile: { winRateRange: "65%–76%", profitFactorRange: "1.25–1.70", typicalSharpe: "0.7–1.1" },
  },

  // === CRYPTO (2) ===
  {
    id: "crypto_breakout_vol",
    name: "Crypto 24/7 Volatility Expansion Breakout",
    shortName: "Crypto BO",
    mode: "crypto",
    markets: ["crypto"],
    timeframe: "1D / 4h",
    horizon: "Swing (3–21 days)",
    style: "Breakout",
    idealRegimes: ["TREND_UP", "TREND_DOWN"],
    bestSession: "24/7 (highest liquidity UTC 13:00–21:00)",
    entryRule: "Break above 14-day high with relative volume >1.2× and price above EMA20 (spot-first long bias).",
    exitRule: "Stop 2× ATR below entry; trail under 10-day low or scale out at 2.5R / 4R.",
    riskNote: "High beta (2–4× equity vol). Cap position size tightly; monitor perpetual funding rate heat separately.",
    summary: "Captures explosive crypto trend legs as soon as range compression resolves on rising volume.",
    researchRef: "Digital-asset momentum & Donchian studies",
    typicalProfile: { winRateRange: "40%–52%", profitFactorRange: "1.60–2.50", typicalSharpe: "1.0–1.8" },
  },
  {
    id: "crypto_mean_rev_bb",
    name: "Crypto Bollinger Band Oversold Reversion",
    shortName: "Crypto BB MR",
    mode: "crypto",
    markets: ["crypto"],
    timeframe: "1D",
    horizon: "Swing (1–5 days)",
    style: "Mean Reversion",
    idealRegimes: ["RANGE_LOW_VOL", "HIGH_VOL_CHOP"],
    bestSession: "24/7 flush recovery",
    entryRule: "Price pierces lower Bollinger Band (20, 2σ) with RSI(14) < 35 and prints green stabilization candle.",
    exitRule: "Target middle band (SMA20); strict stop below liquidation wick low.",
    riskNote: "Never average down on protocol exploits or macro de-leveraging cascades.",
    summary: "Catches short-term liquidation wicks on major L1/blue-chip pairs reverting back toward the 20-period mean.",
    researchRef: "Crypto liquidation flush & mean-reversion research",
    typicalProfile: { winRateRange: "54%–66%", profitFactorRange: "1.35–1.95", typicalSharpe: "0.9–1.5" },
  },
];

// === MATH HELPERS ===
function ema(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const out = [values[0]];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function sma(values: number[], period: number): number[] {
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    out.push(sum / Math.min(i + 1, period));
  }
  return out;
}

function rsiSeries(closes: number[], period = 14): number[] {
  const out: number[] = new Array(closes.length).fill(50);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) gain += d;
    else loss += -d;
  }
  let avgG = gain / period;
  let avgL = loss / period;
  out[period] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    avgG = (avgG * (period - 1) + (d > 0 ? d : 0)) / period;
    avgL = (avgL * (period - 1) + (d < 0 ? -d : 0)) / period;
    out[i] = avgL === 0 ? 100 : 100 - 100 / (1 + avgG / avgL);
  }
  return out;
}

function atrSeries(candles: Candle[], period = 14): number[] {
  const tr: number[] = candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const pc = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
  });
  return sma(tr, period);
}

export interface RegimeInfo {
  regime: MarketRegime;
  label: string;
  trendPct: number;
  volatilityPct: number;
  efficiency: number;
  recommendedStyles: string[];
}

export function detectMarketRegime(candles: Candle[]): RegimeInfo {
  if (candles.length < 25) {
    return {
      regime: "RANGE_LOW_VOL",
      label: "Range / Low Vol",
      trendPct: 0,
      volatilityPct: 0,
      efficiency: 0.3,
      recommendedStyles: ["Mean Reversion", "Income / Vol"],
    };
  }
  const closes = candles.map((c) => c.close);
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, Math.min(50, Math.floor(closes.length * 0.7)));
  const last = closes[closes.length - 1];
  const lookback = Math.min(20, closes.length - 1);
  const netMove = Math.abs(last - closes[closes.length - 1 - lookback]);
  let pathLen = 0;
  for (let i = closes.length - lookback; i < closes.length; i++) {
    pathLen += Math.abs(closes[i] - closes[i - 1]);
  }
  const efficiency = pathLen > 0 ? netMove / pathLen : 0;
  const trendPct = ((ema20[ema20.length - 1] - ema50[ema50.length - 1]) / Math.max(1e-6, ema50[ema50.length - 1])) * 100;

  const atrs = atrSeries(candles, 14);
  const atrPctSeries = atrs.map((a, i) => (a / Math.max(1e-6, closes[i])) * 100);
  const curAtrPct = atrPctSeries[atrPctSeries.length - 1];
  const avgAtrPct = atrPctSeries.reduce((a, b) => a + b, 0) / Math.max(1, atrPctSeries.length);

  if (efficiency >= 0.32 && trendPct >= 0.35) {
    return {
      regime: "TREND_UP",
      label: "Uptrend / Momentum",
      trendPct: Math.round(trendPct * 100) / 100,
      volatilityPct: Math.round(curAtrPct * 100) / 100,
      efficiency: Math.round(efficiency * 100) / 100,
      recommendedStyles: ["Momentum", "Breakout", "Smart Money", "Rotation"],
    };
  }
  if (efficiency >= 0.32 && trendPct <= -0.35) {
    return {
      regime: "TREND_DOWN",
      label: "Downtrend / Bearish",
      trendPct: Math.round(trendPct * 100) / 100,
      volatilityPct: Math.round(curAtrPct * 100) / 100,
      efficiency: Math.round(efficiency * 100) / 100,
      recommendedStyles: ["Smart Money", "Breakout", "Defensive Rotation"],
    };
  }
  if (curAtrPct > avgAtrPct * 1.25) {
    return {
      regime: "HIGH_VOL_CHOP",
      label: "High Volatility Chop",
      trendPct: Math.round(trendPct * 100) / 100,
      volatilityPct: Math.round(curAtrPct * 100) / 100,
      efficiency: Math.round(efficiency * 100) / 100,
      recommendedStyles: ["Smart Money", "Defensive Rotation"],
    };
  }
  return {
    regime: "RANGE_LOW_VOL",
    label: "Range / Low Volatility",
    trendPct: Math.round(trendPct * 100) / 100,
    volatilityPct: Math.round(curAtrPct * 100) / 100,
    efficiency: Math.round(efficiency * 100) / 100,
    recommendedStyles: ["Mean Reversion", "Income / Vol"],
  };
}

export interface SessionContext {
  nowUtc: string;
  istTime: string;
  etTime: string;
  indiaStatus: "OPEN" | "PRE_OPEN" | "CLOSED";
  usStatus: "OPEN" | "PRE_MARKET" | "AFTER_HOURS" | "CLOSED";
  cryptoStatus: "OPEN_24_7";
  headline: string;
  bestModesNow: string[];
}

export function getActiveSessionContext(now = new Date()): SessionContext {
  const ist = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const et = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));

  const istDay = ist.getDay();
  const istMin = ist.getHours() * 60 + ist.getMinutes();
  const indiaStatus: SessionContext["indiaStatus"] =
    istDay >= 1 && istDay <= 5
      ? istMin >= 555 && istMin <= 930
        ? "OPEN"
        : istMin >= 540 && istMin < 555
        ? "PRE_OPEN"
        : "CLOSED"
      : "CLOSED";

  const etDay = et.getDay();
  const etMin = et.getHours() * 60 + et.getMinutes();
  const usStatus: SessionContext["usStatus"] =
    etDay >= 1 && etDay <= 5
      ? etMin >= 570 && etMin <= 960
        ? "OPEN"
        : etMin >= 240 && etMin < 570
        ? "PRE_MARKET"
        : etMin > 960 && etMin <= 1200
        ? "AFTER_HOURS"
        : "CLOSED"
      : "CLOSED";

  const bestModesNow: string[] = [];
  if (indiaStatus === "OPEN" || usStatus === "OPEN") {
    bestModesNow.push("Intraday", "Options");
  }
  bestModesNow.push("Crypto", "Interday (Swing)", "ETFs", "Long-Term");

  const headline =
    indiaStatus === "OPEN" && usStatus === "OPEN"
      ? "Global overlap active — NSE & US + Crypto live"
      : indiaStatus === "OPEN"
      ? "India NSE session OPEN — Intraday NSE + Crypto 24/7 active"
      : usStatus === "OPEN"
      ? "US market session OPEN — Intraday US/ETFs + Crypto 24/7 active"
      : "Equity markets closed — Prime window for Swing, ETF Rotation, Long-Term scans & 24/7 Crypto";

  return {
    nowUtc: now.toISOString().slice(11, 19) + " UTC",
    istTime: ist.toTimeString().slice(0, 5) + " IST",
    etTime: et.toTimeString().slice(0, 5) + " ET",
    indiaStatus,
    usStatus,
    cryptoStatus: "OPEN_24_7",
    headline,
    bestModesNow,
  };
}

export interface StrategyEvalResult {
  strategyId: string;
  strategyName: string;
  shortName: string;
  mode: Exclude<TradingMode, "all">;
  style: StrategyDefinition["style"];
  triggered: boolean;
  status: "TRIGGERED" | "WATCH" | "INACTIVE";
  direction: "BULLISH" | "BEARISH" | "NEUTRAL_INCOME";
  regimeFit: "BEST FIT" | "OK" | "AVOID";
  score: number;
  winRatePct: number;
  profitFactor: number;
  expectancyR: number;
  netReturnPct: number;
  trades: number;
  lowSample: boolean;
  entry: number;
  stop: number;
  target: number;
  rr: number;
  reason: string;
}

function feeBpsForMarket(market: "india" | "us" | "crypto"): number {
  if (market === "crypto") return 14;
  if (market === "india") return 8;
  return 2;
}

interface BacktestSummary {
  trades: number;
  winRatePct: number;
  profitFactor: number;
  expectancyR: number;
  netReturnPct: number;
}

function runSignalBacktest(
  candles: Candle[],
  signals: Array<1 | -1 | 0>,
  holdBars: number,
  market: "india" | "us" | "crypto"
): BacktestSummary {
  const feeFrac = feeBpsForMarket(market) / 10000;
  let wins = 0;
  let trades = 0;
  let grossWin = 0;
  let grossLoss = 0;
  let totalR = 0;
  let equity = 1;
  const atrs = atrSeries(candles, 14);

  let i = 15;
  while (i < candles.length - holdBars - 1) {
    const sig = signals[i];
    if (sig === 0) {
      i += 1;
      continue;
    }
    const entry = candles[i].close;
    const atr = Math.max(entry * 0.004, atrs[i]);
    const stopDist = atr * 1.4;
    const exit = candles[i + holdBars].close;
    const rawRet = sig === 1 ? (exit - entry) / entry : (entry - exit) / entry;
    const netRet = rawRet - feeFrac * 2;
    const rMult = Math.max(-2.5, Math.min(4.0, (netRet * entry) / stopDist));

    trades += 1;
    totalR += rMult;
    equity *= 1 + netRet * 0.5; // modest unlevered fraction
    if (netRet > 0) {
      wins += 1;
      grossWin += netRet;
    } else {
      grossLoss += Math.abs(netRet);
    }
    i += Math.max(2, Math.floor(holdBars * 0.8));
  }

  return {
    trades,
    winRatePct: trades > 0 ? Math.round((wins / trades) * 1000) / 10 : 0,
    profitFactor: grossLoss > 0 ? Math.round((grossWin / grossLoss) * 100) / 100 : grossWin > 0 ? 3.0 : 0,
    expectancyR: trades > 0 ? Math.round((totalR / trades) * 100) / 100 : 0,
    netReturnPct: Math.round((equity - 1) * 10000) / 100,
  };
}

export function evaluateStrategyOnCandles(
  def: StrategyDefinition,
  candles: Candle[],
  market: "india" | "us" | "crypto",
  regime: RegimeInfo
): StrategyEvalResult {
  const n = candles.length;
  const last = candles[n - 1];
  const closes = candles.map((c) => c.close);
  const vols = candles.map((c) => c.volume);
  const ema20 = ema(closes, 20);
  const ema50 = ema(closes, Math.min(50, Math.max(20, Math.floor(n * 0.55))));
  const sma5 = sma(closes, 5);
  const sma20 = sma(closes, 20);
  const sma100 = sma(closes, Math.min(100, Math.max(30, Math.floor(n * 0.85))));
  const rsi2 = rsiSeries(closes, 2);
  const rsi14 = rsiSeries(closes, 14);
  const atrs = atrSeries(candles, 14);
  const avgVol = vols.reduce((a, b) => a + b, 0) / Math.max(1, n);

  const signals: Array<1 | -1 | 0> = new Array(n).fill(0);
  let lastReason = "Conditions not met on current bar.";
  let direction: StrategyEvalResult["direction"] = "BULLISH";
  let holdBars = def.mode === "intraday" ? 6 : def.mode === "interday" ? 5 : def.mode === "longterm" ? 15 : def.mode === "etf" ? 10 : def.mode === "options" ? 8 : 6;

  for (let i = 20; i < n; i++) {
    const c = candles[i];
    const prev = candles[i - 1];
    const atr = Math.max(c.close * 0.004, atrs[i]);
    const prev20Hi = Math.max(...closes.slice(Math.max(0, i - 20), i));
    const prev20Lo = Math.min(...closes.slice(Math.max(0, i - 20), i));
    const prev14Hi = Math.max(...closes.slice(Math.max(0, i - 14), i));
    const high60 = Math.max(...closes.slice(Math.max(0, i - 60), i + 1));

    // Std dev for Bollinger / VWAP band
    const win20 = closes.slice(Math.max(0, i - 19), i + 1);
    const mean20 = win20.reduce((a, b) => a + b, 0) / win20.length;
    const sd20 = Math.sqrt(win20.reduce((a, b) => a + (b - mean20) ** 2, 0) / win20.length);

    if (def.id === "orb_vwap_rsi") {
      if (c.close > c.vwap && c.close > ema20[i] && rsi14[i] >= 50 && rsi14[i] <= 68 && prev.low <= ema20[i - 1] * 1.003) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Above VWAP & EMA20 pullback with RSI14 ${rsi14[i].toFixed(0)} holding >50.`;
      } else if (c.close < c.vwap && c.close < ema20[i] && rsi14[i] <= 50 && rsi14[i] >= 32 && prev.high >= ema20[i - 1] * 0.997) {
        signals[i] = -1;
        if (i >= n - 2) lastReason = `Below VWAP & EMA20 rejection with RSI14 ${rsi14[i].toFixed(0)} <50.`;
      }
    } else if (def.id === "smc_ob_retest") {
      const bullImpulse = c.close > c.open && prev.close < prev.open && (c.close - c.open) > atr * 0.55;
      const bearImpulse = c.close < c.open && prev.close > prev.open && (c.open - c.close) > atr * 0.55;
      if (bullImpulse && c.close >= c.vwap * 0.996) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Bullish displacement off demand OB near ${roundForPrice(prev.low)}.`;
      } else if (bearImpulse && c.close <= c.vwap * 1.004) {
        signals[i] = -1;
        if (i >= n - 2) lastReason = `Bearish displacement off supply OB near ${roundForPrice(prev.high)}.`;
      }
    } else if (def.id === "vwap_mean_rev") {
      const z = sd20 > 0 ? (c.close - c.vwap) / sd20 : 0;
      if (z <= -1.4 && rsi14[i] < 38) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Stretched ${z.toFixed(1)}σ below VWAP with RSI14 ${rsi14[i].toFixed(0)} reversion.`;
      } else if (z >= 1.4 && rsi14[i] > 62) {
        signals[i] = -1;
        if (i >= n - 2) lastReason = `Stretched +${z.toFixed(1)}σ above VWAP with RSI14 ${rsi14[i].toFixed(0)} fade.`;
      }
    } else if (def.id === "fvg_fill") {
      if (i >= 2) {
        const c1 = candles[i - 2];
        if (c1.high < c.low && c.close > ema20[i]) {
          signals[i] = 1;
          if (i >= n - 2) lastReason = `Bullish causal FVG [${roundForPrice(c1.high)}–${roundForPrice(c.low)}] with trend.`;
        } else if (c1.low > c.high && c.close < ema20[i]) {
          signals[i] = -1;
          if (i >= n - 2) lastReason = `Bearish causal FVG [${roundForPrice(c.high)}–${roundForPrice(c1.low)}] with trend.`;
        }
      }
    } else if (def.id === "connors_rsi2" || def.id === "etf_rsi2_dip") {
      if (c.close > sma100[i] && rsi2[i] < 18) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Uptrend (>SMA100) + extreme RSI(2) ${rsi2[i].toFixed(1)} oversold dip.`;
      } else if (c.close > sma100[i] && rsi2[i] < 32 && c.close < sma5[i]) {
        if (i >= n - 2) lastReason = `Pullback forming below SMA5 (RSI2 ${rsi2[i].toFixed(1)}). Watching for <15 flush.`;
      }
    } else if (def.id === "minervini_vcp") {
      const atrPrev = atrs[Math.max(0, i - 10)];
      const contracting = atr <= atrPrev * 1.05;
      if (c.close > ema20[i] && ema20[i] > ema50[i] && c.close >= high60 * 0.92 && contracting && c.close >= prev20Hi * 0.985) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Trend template aligned, volatility contracting near ${roundForPrice(high60)} pivot.`;
      }
    } else if (def.id === "ema_trend_swing") {
      if (ema20[i] > ema50[i] && prev.low <= ema20[i - 1] * 1.01 && c.close > ema20[i] && rsi14[i] >= 48) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Bullish EMA20/50 trend pullback reclaimed on RSI14 ${rsi14[i].toFixed(0)}.`;
      } else if (ema20[i] < ema50[i] && prev.high >= ema20[i - 1] * 0.99 && c.close < ema20[i] && rsi14[i] <= 52) {
        signals[i] = -1;
        if (i >= n - 2) lastReason = `Bearish EMA20/50 rejection on RSI14 ${rsi14[i].toFixed(0)}.`;
      }
    } else if (def.id === "donchian_turtle") {
      if (c.close >= prev20Hi) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `20-bar Donchian high breakout above ${roundForPrice(prev20Hi)}.`;
      } else if (c.close <= prev20Lo) {
        signals[i] = -1;
        if (i >= n - 2) lastReason = `20-bar Donchian low breakdown below ${roundForPrice(prev20Lo)}.`;
      }
    } else if (def.id === "dual_momentum" || def.id === "etf_sector_rotation") {
      const ret30 = (c.close - closes[Math.max(0, i - 20)]) / Math.max(1e-6, closes[Math.max(0, i - 20)]);
      if (ret30 > 0.02 && c.close > ema50[i]) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Positive 20-bar momentum (+${(ret30 * 100).toFixed(1)}%) & >EMA50 trend.`;
      }
    } else if (def.id === "golden_cross_trend" || def.id === "etf_tactical_risk_on_off") {
      if (c.close > ema50[i] && ema50[i] > sma100[i]) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Bullish macro alignment (Price > EMA50 > SMA100). Risk-ON.`;
      } else if (c.close < ema50[i] && ema50[i] < sma100[i]) {
        signals[i] = -1;
        if (i >= n - 2) lastReason = `Bearish macro alignment (Price < EMA50 < SMA100). Rotate defensive.`;
      }
    } else if (def.id === "quality_52w_high") {
      if (c.close >= high60 * 0.93 && c.close > ema50[i]) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Within 7% of period high (${roundForPrice(high60)}) with rising trend.`;
      }
    } else if (def.id === "opt_wheel_csp") {
      direction = "NEUTRAL_INCOME";
      if (c.close > ema50[i] && rsi14[i] >= 35 && rsi14[i] <= 60) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Quality uptrend pullback (RSI14 ${rsi14[i].toFixed(0)}): candidate for Cash-Secured Put.`;
      }
    } else if (def.id === "opt_iron_condor") {
      direction = "NEUTRAL_INCOME";
      if (regime.efficiency < 0.32 && rsi14[i] >= 38 && rsi14[i] <= 62) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Low-trend pinned range (eff ${regime.efficiency}, RSI ${rsi14[i].toFixed(0)}): defined-risk Iron Condor regime.`;
      }
    } else if (def.id === "crypto_breakout_vol") {
      if (c.close >= prev14Hi && c.close > ema20[i] && c.volume >= avgVol * 1.1) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `14-bar breakout above ${roundForPrice(prev14Hi)} with expanding volume.`;
      }
    } else if (def.id === "crypto_mean_rev_bb") {
      if (c.close <= mean20 - 1.7 * sd20 && rsi14[i] < 40) {
        signals[i] = 1;
        if (i >= n - 2) lastReason = `Pierced lower Bollinger Band (RSI14 ${rsi14[i].toFixed(0)}): flush reversion setup.`;
      }
    }
  }

  const bt = runSignalBacktest(candles, signals, holdBars, market);
  const lastSig = signals[n - 1];
  const prevSig = signals[n - 2];
  const status: StrategyEvalResult["status"] =
    lastSig !== 0 ? "TRIGGERED" : prevSig !== 0 ? "WATCH" : "INACTIVE";

  if (def.style !== "Income / Vol") {
    direction = lastSig === -1 ? "BEARISH" : prevSig === -1 ? "BEARISH" : "BULLISH";
  }

  const regimeFit: StrategyEvalResult["regimeFit"] = def.idealRegimes.includes(regime.regime)
    ? "BEST FIT"
    : regime.regime === "HIGH_VOL_CHOP" && (def.style === "Mean Reversion" || def.style === "Income / Vol")
    ? "AVOID"
    : "OK";

  const atr = Math.max(last.close * 0.005, atrs[n - 1]);
  const entry = roundForPrice(last.close);
  const isShort = direction === "BEARISH";
  const stop = roundForPrice(isShort ? entry + atr * 1.4 : entry - atr * 1.4);
  const target = roundForPrice(isShort ? entry - atr * 2.8 : entry + atr * 2.8);
  const rr = Math.round((Math.abs(target - entry) / Math.max(1e-6, Math.abs(entry - stop))) * 10) / 10;

  // Composite honest score (rewards real expectancy + regime fit + active trigger + sample depth)
  const triggerBonus = status === "TRIGGERED" ? 28 : status === "WATCH" ? 16 : 0;
  const regimeBonus = regimeFit === "BEST FIT" ? 18 : regimeFit === "OK" ? 8 : -10;
  const perfScore = Math.max(-15, Math.min(35, bt.expectancyR * 25 + (bt.winRatePct - 45) * 0.4));
  const samplePenalty = bt.trades < 4 ? -10 : 0;
  const score = Math.max(10, Math.min(98, Math.round(32 + triggerBonus + regimeBonus + perfScore + samplePenalty)));

  return {
    strategyId: def.id,
    strategyName: def.name,
    shortName: def.shortName,
    mode: def.mode,
    style: def.style,
    triggered: status === "TRIGGERED",
    status,
    direction,
    regimeFit,
    score,
    winRatePct: bt.winRatePct,
    profitFactor: bt.profitFactor,
    expectancyR: bt.expectancyR,
    netReturnPct: bt.netReturnPct,
    trades: bt.trades,
    lowSample: bt.trades < 5,
    entry,
    stop,
    target,
    rr,
    reason: lastReason,
  };
}
