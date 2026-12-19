import type { BacktestMetrics, Candle, ChartPayload, RiskMeterResponse, ScanMatch, SmcZone } from "./types";

export const SYMBOLS: Array<{ symbol: string; market: string; start: number; seed: number }> = [
  { symbol: "NSE:NIFTY", market: "india", start: 24150, seed: 11 },
  { symbol: "NSE:RELIANCE", market: "india", start: 2940, seed: 17 },
  { symbol: "NSE:INFY", market: "india", start: 1890, seed: 23 },
  { symbol: "US:AAPL", market: "us", start: 238, seed: 29 },
  { symbol: "US:NVDA", market: "us", start: 142, seed: 31 },
  { symbol: "CRYPTO:BTCUSDT", market: "crypto", start: 96400, seed: 37 },
];

// Deterministic PRNG (Mulberry32) so server & client render identical candles
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function generateCandles(symbol: string, n = 160): { market: string; candles: Candle[] } {
  const meta = SYMBOLS.find((s) => s.symbol === symbol) ?? { symbol, market: "india", start: 1000, seed: 41 };
  const rand = mulberry32(meta.seed);
  const startTs = Math.floor(Date.UTC(2026, 11, 18, 9, 15) / 1000);
  const step = meta.start * 0.0024;
  const bases: number[] = [];
  let cur = meta.start;
  for (let i = 0; i < n; i++) {
    cur += (rand() - 0.48) * step * 1.4;
    if (i >= 35 && i < 45) cur += step * 0.75;
    if (i >= 75 && i < 85) cur -= step * 0.65;
    if (i >= 115 && i < 128) cur += step * 0.85;
    bases.push(cur);
  }

  const k = 2 / (20 + 1);
  let emaVal = bases[0];
  let cumPV = 0;
  let cumV = 0;

  const candles: Candle[] = bases.map((base, i) => {
    const open = base;
    const close = base + (rand() - 0.5) * step * 1.1;
    const high = Math.max(open, close) + rand() * step * 0.6;
    const low = Math.min(open, close) - rand() * step * 0.6;
    const volume = Math.round(800 + rand() * 11200);
    emaVal = i === 0 ? close : close * k + emaVal * (1 - k);
    const tp = (high + low + close) / 3;
    cumPV += tp * volume;
    cumV += volume;
    return {
      time: startTs + i * 300,
      open: round2(open),
      high: round2(high),
      low: round2(low),
      close: round2(close),
      volume,
      ema20: round2(emaVal),
      vwap: round2(cumPV / Math.max(cumV, 1)),
    };
  });
  return { market: meta.market, candles };
}

export function detectCausalSmc(candles: Candle[], swingLen = 4): SmcZone[] {
  const zones: SmcZone[] = [];
  const openFvgIdx: number[] = [];
  const openObIdx: number[] = [];
  let lastSh: number | null = null;
  let lastSl: number | null = null;
  let shBroken = false;
  let slBroken = false;
  let trend = 0;

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];

    // Sequential mitigation
    for (let j = openFvgIdx.length - 1; j >= 0; j--) {
      const z = zones[openFvgIdx[j]];
      if ((z.direction === 1 && c.low <= z.top) || (z.direction === -1 && c.high >= z.bottom)) {
        z.mitigated = true;
        openFvgIdx.splice(j, 1);
      }
    }
    for (let j = openObIdx.length - 1; j >= 0; j--) {
      const z = zones[openObIdx[j]];
      if ((z.direction === 1 && c.low <= z.top) || (z.direction === -1 && c.high >= z.bottom)) {
        z.mitigated = true;
        openObIdx.splice(j, 1);
      }
    }

    // Causal FVG confirmed on candle 3 close
    if (i >= 2) {
      const c1 = candles[i - 2];
      const c2 = candles[i - 1];
      if (c1.high < c.low && c2.close > c2.open) {
        zones.push({
          zone_type: "bullish_fvg",
          direction: 1,
          bottom: round2(c1.high),
          top: round2(c.low),
          anchor_time: c2.time,
          confirmed_at_time: c.time,
          strength: 0.72,
          mitigated: false,
        });
        openFvgIdx.push(zones.length - 1);
      } else if (c1.low > c.high && c2.close < c2.open) {
        zones.push({
          zone_type: "bearish_fvg",
          direction: -1,
          bottom: round2(c.high),
          top: round2(c1.low),
          anchor_time: c2.time,
          confirmed_at_time: c.time,
          strength: 0.72,
          mitigated: false,
        });
        openFvgIdx.push(zones.length - 1);
      }
    }

    // Causal swings confirmed at i = pivot + swingLen
    if (i >= swingLen * 2) {
      const p = i - swingLen;
      const pivot = candles[p];
      let isHigh = true;
      let isLow = true;
      for (let m = p - swingLen; m <= i; m++) {
        if (m === p) continue;
        if (candles[m].high >= pivot.high) isHigh = false;
        if (candles[m].low <= pivot.low) isLow = false;
      }
      if (isHigh) {
        lastSh = pivot.high;
        shBroken = false;
      }
      if (isLow) {
        lastSl = pivot.low;
        slBroken = false;
      }
    }

    // BOS / CHoCH + Order Blocks
    if (lastSh !== null && !shBroken && c.close > lastSh) {
      const zt = trend >= 0 ? "bos" : "choch";
      trend = 1;
      shBroken = true;
      zones.push({
        zone_type: zt,
        direction: 1,
        bottom: round2(lastSh),
        top: round2(lastSh),
        anchor_time: c.time,
        confirmed_at_time: c.time,
        strength: zt === "choch" ? 0.85 : 0.7,
        mitigated: false,
      });
      for (let k = i - 1; k >= Math.max(0, i - 12); k--) {
        if (candles[k].close < candles[k].open) {
          zones.push({
            zone_type: "bullish_ob",
            direction: 1,
            bottom: round2(candles[k].low),
            top: round2(candles[k].high),
            anchor_time: candles[k].time,
            confirmed_at_time: c.time,
            strength: 0.78,
            mitigated: false,
          });
          openObIdx.push(zones.length - 1);
          break;
        }
      }
    }

    if (lastSl !== null && !slBroken && c.close < lastSl) {
      const zt = trend <= 0 ? "bos" : "choch";
      trend = -1;
      slBroken = true;
      zones.push({
        zone_type: zt,
        direction: -1,
        bottom: round2(lastSl),
        top: round2(lastSl),
        anchor_time: c.time,
        confirmed_at_time: c.time,
        strength: zt === "choch" ? 0.85 : 0.7,
        mitigated: false,
      });
      for (let k = i - 1; k >= Math.max(0, i - 12); k--) {
        if (candles[k].close > candles[k].open) {
          zones.push({
            zone_type: "bearish_ob",
            direction: -1,
            bottom: round2(candles[k].low),
            top: round2(candles[k].high),
            anchor_time: candles[k].time,
            confirmed_at_time: c.time,
            strength: 0.78,
            mitigated: false,
          });
          openObIdx.push(zones.length - 1);
          break;
        }
      }
    }
  }
  return zones.slice(-40);
}

export function buildChartPayload(symbol: string, swingLen = 4): ChartPayload {
  const { market, candles } = generateCandles(symbol, 160);
  return {
    symbol,
    market,
    timeframe: "5m",
    data_source_tier: "demo_builtin",
    is_synthetic_orderflow: true,
    candles,
    smc_zones: detectCausalSmc(candles, swingLen),
  };
}

export function computeRiskMeter(body: Record<string, unknown>): RiskMeterResponse {
  const preset = (body.preset as "conservative" | "balanced" | "aggressive") || "balanced";
  const maxRisk = Math.min(0.05, Math.max(0.001, Number(body.max_risk_per_trade_pct ?? 0.01)));
  const maxDd = Math.min(0.5, Math.max(0.01, Number(body.max_drawdown_cap_pct ?? 0.15)));
  const curDd = Math.max(0, Number(body.current_drawdown_pct ?? 0));
  const wins = Math.max(0, Math.floor(Number(body.wins ?? 0)));
  const losses = Math.max(0, Math.floor(Number(body.losses ?? 0)));
  const payoff = Math.max(0.2, Number(body.payoff_ratio ?? 1.5));
  const volPct = Math.min(1, Math.max(0, Number(body.volatility_percentile ?? 0.5)));
  const kappa = 30;
  const alpha = 0.05;

  const nEff = wins + losses;
  const confidence = nEff > 0 ? nEff / (nEff + kappa) : 0;
  const pBar = (1 + wins) / (2 + nEff);
  const rawKelly = Math.max(0, pBar - (1 - pBar) / payoff);
  const bayesKelly = rawKelly * confidence;

  const denom = 1 + Math.log(alpha) / Math.log(1 - maxDd);
  const cMax = denom > 0 ? Math.min(0.5, Math.max(0.05, 2 / denom)) : 0.25;
  const constrainedKelly = bayesKelly * cMax;

  const ratio = Math.min(1, curDd / maxDd);
  const ddTaper = ratio >= 1 ? 0 : Math.max(0, 1 - Math.pow(ratio, 1.5));
  const volMult = volPct <= 0.6 ? 1 : Math.max(0.5, 1 - (volPct - 0.6));
  const presetMult = preset === "conservative" ? 0.4 : preset === "aggressive" ? 1.0 : 0.7;

  const base = Math.min(maxRisk, Math.max(0, constrainedKelly * presetMult));
  const high = Math.min(maxRisk, Math.max(0, base * ddTaper * volMult));
  const low = high * 0.75;

  const effC = bayesKelly > 0 ? Math.min(2, high / Math.max(bayesKelly, 1e-6)) : 0;
  const ruinProb = bayesKelly > 0 && high > 0 ? Math.min(1, Math.pow(1 - maxDd, Math.max(0.1, 2 / Math.max(effC, 0.05) - 1))) : 0;

  const reasons: string[] = [];
  if (nEff === 0) reasons.push("No closed trade history (n_eff=0): keep risk at 0% / paper until proven.");
  else reasons.push(`n_eff=${nEff} (confidence=${confidence.toFixed(2)}), posterior win rate ${(pBar * 100).toFixed(1)}%.`);
  if (curDd > 0) reasons.push(`Drawdown taper ${ddTaper.toFixed(2)}x applied (${(curDd * 100).toFixed(1)}% vs ${(maxDd * 100).toFixed(0)}% cap).`);
  if (volMult < 1) reasons.push(`Elevated volatility (${Math.round(volPct * 100)}% pct): scaled by ${volMult.toFixed(2)}x.`);
  reasons.push(`Preset '${preset}' hard-capped strictly at ${(maxRisk * 100).toFixed(2)}%.`);

  return {
    preset,
    recommended_low_pct: Number(low.toFixed(6)),
    recommended_high_pct: Number(high.toFixed(6)),
    hard_cap_pct: maxRisk,
    n_eff: nEff,
    confidence_weight: Number(confidence.toFixed(4)),
    drawdown_taper_multiplier: Number(ddTaper.toFixed(4)),
    volatility_multiplier: Number(volMult.toFixed(4)),
    ruin_probability: Number(ruinProb.toFixed(4)),
    reasons,
    advice_only: true,
  };
}

export function runDemoScanner(): ScanMatch[] {
  return SYMBOLS.flatMap((s) => {
    const { market, candles } = generateCandles(s.symbol, 120);
    const last = candles[candles.length - 1];
    const prevHigh = Math.max(...candles.slice(-21, -1).map((c) => c.high));
    const reasons: string[] = [];
    if (last.close > last.vwap) reasons.push(`Close ${last.close.toFixed(2)} > VWAP ${last.vwap.toFixed(2)}`);
    if (last.close > prevHigh) reasons.push(`Breakout above prior high ${prevHigh.toFixed(2)}`);
    if (last.close > last.ema20) reasons.push(`Close above EMA20 (${last.ema20.toFixed(2)})`);
    if (reasons.length === 0) return [];
    return [{ symbol: s.symbol, market, last_close: last.close, score: round2(reasons.length / 3), reasons }];
  }).sort((a, b) => b.score - a.score);
}

export function runDemoBacktest(symbol: string, strategy: string): { full: BacktestMetrics; in_sample: BacktestMetrics; out_of_sample: BacktestMetrics } {
  const { market, candles } = generateCandles(symbol, 180);
  const feeBps = market === "crypto" ? 13 : market === "india" ? 7.8 : 1.9;
  const runSlice = (slice: Candle[]): BacktestMetrics => {
    let cash = 100000;
    let qty = 0;
    let entry = 0;
    let fees = 0;
    let fills = 0;
    let peak = cash;
    let maxDd = 0;
    const eq: number[] = [];
    const zones = detectCausalSmc(slice, 4);

    for (let i = 10; i < slice.length; i++) {
      const c = slice[i];
      const curEq = cash + qty * c.close;
      peak = Math.max(peak, curEq);
      maxDd = Math.max(maxDd, peak > 0 ? (peak - curEq) / peak : 0);
      eq.push(curEq);

      const visible = zones.filter((z) => z.confirmed_at_time <= c.time && !z.mitigated);
      const wantLong =
        strategy === "ema_swing"
          ? slice[i - 1].close <= slice[i - 1].ema20 && c.close > c.ema20
          : strategy === "vwap_reversion"
          ? c.close < c.vwap * 0.994
          : strategy === "orb"
          ? c.close > Math.max(...slice.slice(i - 10, i).map((b) => b.high))
          : strategy === "fvg_fill"
          ? visible.some((z) => z.zone_type === "bullish_fvg" && c.low <= z.top && c.close >= z.bottom)
          : visible.some((z) => z.zone_type === "bullish_ob" && c.low <= z.top && c.close >= z.bottom);

      if (qty === 0 && wantLong) {
        qty = (cash * 0.15) / c.close;
        entry = c.close;
        const cost = qty * c.close * (feeBps / 10000);
        cash -= qty * c.close + cost;
        fees += cost;
        fills += 1;
      } else if (qty > 0 && (c.close >= entry * 1.015 || c.close <= entry * 0.99)) {
        const cost = qty * c.close * (feeBps / 10000);
        cash += qty * c.close - cost;
        fees += cost;
        qty = 0;
        fills += 1;
      }
    }
    const finalEq = cash + qty * slice[slice.length - 1].close;
    const netRet = (finalEq - 100000) / 100000;
    const rets = eq.slice(1).map((v, i) => (eq[i] > 0 ? (v - eq[i]) / eq[i] : 0));
    const mean = rets.reduce((a, b) => a + b, 0) / Math.max(1, rets.length);
    const std = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rets.length));
    const sharpe = std > 1e-9 ? (mean / std) * Math.sqrt(252) : 0;

    return {
      strategy_id: strategy,
      symbol,
      market,
      bars: slice.length,
      initial_cash: 100000,
      final_equity: round2(finalEq),
      net_return_pct: Number(netRet.toFixed(4)),
      total_fees_and_tax: round2(fees),
      total_slippage: round2(fees * 0.25),
      max_drawdown_pct: Number(maxDd.toFixed(4)),
      sharpe: round2(sharpe),
      sortino: round2(sharpe * 1.15),
      num_fills: fills,
      num_risk_rejections: 0,
      overfit_warning: fills < 10 ? `Low sample size (${fills} fills): insufficient statistical evidence.` : null,
    };
  };

  const split = Math.floor(candles.length * 0.7);
  return {
    full: runSlice(candles),
    in_sample: runSlice(candles.slice(0, split)),
    out_of_sample: runSlice(candles.slice(split)),
  };
}
