"use client";

import { useMemo, useState } from "react";
import { Activity, Download, Layers, SlidersHorizontal } from "lucide-react";

interface UnderlyingSpec {
  symbol: string;
  spot: number;
  step: number;
  lot: number;
  iv: number;
  cur: string;
  rf: number;
}

const UNDERLYINGS: UnderlyingSpec[] = [
  { symbol: "NIFTY 50", spot: 24180, step: 50, lot: 25, iv: 13.8, cur: "₹", rf: 0.068 },
  { symbol: "BANKNIFTY", spot: 52140, step: 100, lot: 15, iv: 16.4, cur: "₹", rf: 0.068 },
  { symbol: "FINNIFTY", spot: 23920, step: 50, lot: 25, iv: 15.1, cur: "₹", rf: 0.068 },
  { symbol: "MIDCPNIFTY", spot: 12840, step: 25, lot: 50, iv: 17.5, cur: "₹", rf: 0.068 },
  { symbol: "SENSEX", spot: 79850, step: 100, lot: 10, iv: 13.6, cur: "₹", rf: 0.068 },
  { symbol: "NSE:RELIANCE", spot: 2942, step: 20, lot: 250, iv: 22.6, cur: "₹", rf: 0.068 },
  { symbol: "NSE:HDFCBANK", spot: 1742, step: 10, lot: 550, iv: 19.4, cur: "₹", rf: 0.068 },
  { symbol: "NSE:INFY", spot: 1892, step: 20, lot: 400, iv: 23.2, cur: "₹", rf: 0.068 },
  { symbol: "NSE:TCS", spot: 4128, step: 50, lot: 175, iv: 20.5, cur: "₹", rf: 0.068 },
  { symbol: "NSE:TATAMOTORS", spot: 794, step: 10, lot: 550, iv: 29.8, cur: "₹", rf: 0.068 },
  { symbol: "US:SPY", spot: 604, step: 2, lot: 100, iv: 14.2, cur: "$", rf: 0.044 },
  { symbol: "US:QQQ", spot: 527, step: 2, lot: 100, iv: 18.6, cur: "$", rf: 0.044 },
  { symbol: "US:NVDA", spot: 142, step: 2, lot: 100, iv: 44.8, cur: "$", rf: 0.044 },
  { symbol: "US:AAPL", spot: 238, step: 2.5, lot: 100, iv: 24.4, cur: "$", rf: 0.044 },
  { symbol: "US:TSLA", spot: 433, step: 5, lot: 100, iv: 58.2, cur: "$", rf: 0.044 },
  { symbol: "CRYPTO:BTCUSDT", spot: 96400, step: 1000, lot: 1, iv: 54.0, cur: "$", rf: 0.045 },
];

type PayoffPreset =
  | "long_call"
  | "long_put"
  | "bull_call"
  | "bull_put"
  | "short_straddle"
  | "short_strangle"
  | "iron_condor"
  | "iron_fly";

const PAYOFF_LABELS: Array<{ key: PayoffPreset; label: string }> = [
  { key: "long_call", label: "Long Call" },
  { key: "long_put", label: "Long Put" },
  { key: "bull_call", label: "Bull Call" },
  { key: "bull_put", label: "Bull Put" },
  { key: "short_straddle", label: "Short Straddle" },
  { key: "short_strangle", label: "Short Strangle" },
  { key: "iron_condor", label: "Iron Condor" },
  { key: "iron_fly", label: "Iron Fly" },
];

function normCdf(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x) / Math.sqrt(2);
  const t = 1 / (1 + p * ax);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
  return 0.5 * (1 + sign * y);
}

function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function bsGreeks(S: number, K: number, T: number, r: number, sigma: number) {
  const sqT = Math.sqrt(Math.max(T, 1e-6));
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqT);
  const d2 = d1 - sigma * sqT;
  const nd1 = normCdf(d1);
  const nd2 = normCdf(d2);
  const pdf = normPdf(d1);
  const call = Math.max(0.05, S * nd1 - K * Math.exp(-r * T) * nd2);
  const put = Math.max(0.05, K * Math.exp(-r * T) * (1 - nd2) - S * (1 - nd1));
  const gamma = pdf / (S * sigma * sqT);
  const vega = (S * pdf * sqT) / 100;
  const thetaCall = (-(S * pdf * sigma) / (2 * sqT) - r * K * Math.exp(-r * T) * nd2) / 365;
  const thetaPut = (-(S * pdf * sigma) / (2 * sqT) + r * K * Math.exp(-r * T) * (1 - nd2)) / 365;
  return {
    call: Math.round(call * 100) / 100,
    put: Math.round(put * 100) / 100,
    cDelta: Math.round(nd1 * 100) / 100,
    pDelta: Math.round((nd1 - 1) * 100) / 100,
    gamma: Number(gamma.toFixed(5)),
    thetaCall: Math.round(thetaCall * 100) / 100,
    thetaPut: Math.round(thetaPut * 100) / 100,
    vega: Math.round(vega * 100) / 100,
  };
}

interface Leg {
  type: "C" | "P";
  side: 1 | -1; // +1 long, -1 short
  strike: number;
  prem: number;
}

export function OptionsChainView() {
  const [selected, setSelected] = useState<UnderlyingSpec>(UNDERLYINGS[0]);
  const [dte, setDte] = useState(7);
  const [ivShift, setIvShift] = useState(0);
  const [spotShiftPct, setSpotShiftPct] = useState(0);
  const [showGreeks, setShowGreeks] = useState(true);
  const [preset, setPreset] = useState<PayoffPreset>("iron_condor");

  const spot = selected.spot * (1 + spotShiftPct / 100);
  const baseIv = Math.max(5, selected.iv + ivShift);

  const chain = useMemo(() => {
    const atm = Math.round(spot / selected.step) * selected.step;
    const T = Math.max(0.5, dte) / 365;
    const out = [];
    let totalCeOi = 0;
    let totalPeOi = 0;

    for (let i = -8; i <= 8; i++) {
      const strike = atm + i * selected.step;
      const moneyness = (strike - spot) / spot;
      const smileIv = Math.max(5, baseIv + Math.abs(moneyness) * 120 + (moneyness < 0 ? 1.4 : 0));
      const g = bsGreeks(spot, strike, T, selected.rf, smileIv / 100);
      // Deterministic indicative OI distribution peaking at OTM round strikes
      const ceOi = Math.round((i >= 0 ? 140 : 45) * Math.exp(-Math.pow((i - 2) / 4.2, 2)) * 1000) + 8500;
      const peOi = Math.round((i <= 0 ? 155 : 42) * Math.exp(-Math.pow((i + 2) / 4.2, 2)) * 1000) + 9200;
      totalCeOi += ceOi;
      totalPeOi += peOi;
      out.push({
        strike,
        isAtm: strike === atm,
        iv: Math.round(smileIv * 10) / 10,
        ceOi,
        peOi,
        ...g,
      });
    }

    // Max Pain calculation (strike minimizing aggregate intrinsic option payout)
    let maxPain = atm;
    let bestPain = Infinity;
    for (const cand of out) {
      let pain = 0;
      for (const row of out) {
        if (cand.strike > row.strike) pain += (cand.strike - row.strike) * row.ceOi;
        if (cand.strike < row.strike) pain += (row.strike - cand.strike) * row.peOi;
      }
      if (pain < bestPain) {
        bestPain = pain;
        maxPain = cand.strike;
      }
    }

    const atmRow = out.find((r) => r.isAtm) ?? out[8];
    const straddle = atmRow.call + atmRow.put;
    const maxOi = Math.max(1, ...out.map((r) => Math.max(r.ceOi, r.peOi)));
    const pcr = totalCeOi > 0 ? totalPeOi / totalCeOi : 1;

    return { atm, rows: out, maxPain, straddle, expectedMovePct: (straddle / spot) * 100, pcr, totalCeOi, totalPeOi, maxOi };
  }, [spot, selected, dte, baseIv]);

  // Strategy Payoff Calculator
  const payoff = useMemo(() => {
    const byOffset = (off: number) => chain.rows[Math.min(chain.rows.length - 1, Math.max(0, 8 + off))];
    const legs: Leg[] = [];
    if (preset === "long_call") legs.push({ type: "C", side: 1, strike: byOffset(0).strike, prem: byOffset(0).call });
    else if (preset === "long_put") legs.push({ type: "P", side: 1, strike: byOffset(0).strike, prem: byOffset(0).put });
    else if (preset === "bull_call") {
      legs.push({ type: "C", side: 1, strike: byOffset(0).strike, prem: byOffset(0).call });
      legs.push({ type: "C", side: -1, strike: byOffset(3).strike, prem: byOffset(3).call });
    } else if (preset === "bull_put") {
      legs.push({ type: "P", side: -1, strike: byOffset(-1).strike, prem: byOffset(-1).put });
      legs.push({ type: "P", side: 1, strike: byOffset(-4).strike, prem: byOffset(-4).put });
    } else if (preset === "short_straddle") {
      legs.push({ type: "C", side: -1, strike: byOffset(0).strike, prem: byOffset(0).call });
      legs.push({ type: "P", side: -1, strike: byOffset(0).strike, prem: byOffset(0).put });
    } else if (preset === "short_strangle") {
      legs.push({ type: "C", side: -1, strike: byOffset(3).strike, prem: byOffset(3).call });
      legs.push({ type: "P", side: -1, strike: byOffset(-3).strike, prem: byOffset(-3).put });
    } else if (preset === "iron_fly") {
      legs.push({ type: "C", side: -1, strike: byOffset(0).strike, prem: byOffset(0).call });
      legs.push({ type: "P", side: -1, strike: byOffset(0).strike, prem: byOffset(0).put });
      legs.push({ type: "C", side: 1, strike: byOffset(4).strike, prem: byOffset(4).call });
      legs.push({ type: "P", side: 1, strike: byOffset(-4).strike, prem: byOffset(-4).put });
    } else {
      // Iron Condor
      legs.push({ type: "P", side: 1, strike: byOffset(-5).strike, prem: byOffset(-5).put });
      legs.push({ type: "P", side: -1, strike: byOffset(-2).strike, prem: byOffset(-2).put });
      legs.push({ type: "C", side: -1, strike: byOffset(2).strike, prem: byOffset(2).call });
      legs.push({ type: "C", side: 1, strike: byOffset(5).strike, prem: byOffset(5).call });
    }

    const netCash = legs.reduce((a, l) => a + (l.side === -1 ? l.prem : -l.prem), 0) * selected.lot;
    const points: Array<{ price: number; pnl: number }> = [];
    const lo = chain.rows[0].strike - selected.step * 2;
    const hi = chain.rows[chain.rows.length - 1].strike + selected.step * 2;
    for (let i = 0; i <= 40; i++) {
      const p = lo + ((hi - lo) * i) / 40;
      const pnl =
        legs.reduce((acc, l) => {
          const intrinsic = l.type === "C" ? Math.max(0, p - l.strike) : Math.max(0, l.strike - p);
          return acc + l.side * (intrinsic - l.prem);
        }, 0) * selected.lot;
      points.push({ price: p, pnl });
    }
    const maxProfit = Math.max(...points.map((x) => x.pnl));
    const maxLoss = Math.min(...points.map((x) => x.pnl));
    return { legs, points, netCash, maxProfit, maxLoss, lo, hi };
  }, [chain.rows, preset, selected.lot, selected.step]);

  const exportCsv = () => {
    const header = "strike,ce_oi,ce_delta,ce_theta,ce_ltp,iv_pct,pe_ltp,pe_delta,pe_theta,pe_oi,gamma,vega";
    const lines = chain.rows.map((r) =>
      [r.strike, r.ceOi, r.cDelta, r.thetaCall, r.call, r.iv, r.put, r.pDelta, r.thetaPut, r.peOi, r.gamma, r.vega].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blockdesk-chain-${selected.symbol.replace(":", "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ceRatio = Math.round((chain.totalCeOi / Math.max(1, chain.totalCeOi + chain.totalPeOi)) * 100);
  const pMin = Math.min(0, payoff.maxLoss);
  const pMax = Math.max(1, payoff.maxProfit);
  const pSpan = Math.max(1, pMax - pMin);
  const toY = (v: number) => 96 - ((v - pMin) / pSpan) * 84;
  const zeroY = toY(0);

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      {/* Header */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-buy" />
            <h2 className="text-base font-bold tracking-tight text-fg">F&amp;O Option Chain, Greeks &amp; Payoff Lab</h2>
            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-warning">
              Black-Scholes Indicative
            </span>
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            Interactive CE/PE chain with live Greeks, Max Pain, PCR, OI bars, and strategy payoff curves. Connect Zerodha Kite / Alpaca for live exchange OI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={selected.symbol} onChange={(e) => { setSelected(UNDERLYINGS.find((u) => u.symbol === e.target.value) ?? UNDERLYINGS[0]); setSpotShiftPct(0); setIvShift(0); }} aria-label="Select option underlying" className="h-9 rounded-lg border border-border-input bg-canvas px-3 font-mono text-xs font-semibold text-fg">
            {UNDERLYINGS.map((u) => (<option key={u.symbol} value={u.symbol}>{u.symbol}</option>))}
          </select>
          <select value={dte} onChange={(e) => setDte(Number(e.target.value))} aria-label="Days to expiry" className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs text-fg">
            {[1, 3, 7, 14, 30, 45].map((d) => (<option key={d} value={d}>{d} DTE</option>))}
          </select>
          <button type="button" onClick={() => setShowGreeks((v) => !v)} className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold ${showGreeks ? "border-buy/50 bg-buy/15 text-buy" : "border-border-subtle bg-canvas text-fg-muted"}`}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Greeks
          </button>
          <button type="button" onClick={exportCsv} className="flex h-9 items-center gap-1.5 rounded-lg border border-border-input bg-canvas px-3 text-[11px] font-medium text-fg-secondary hover:text-fg">
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">Spot Price</div><div className="mt-0.5 font-mono text-sm font-bold text-fg">{selected.cur}{spot.toFixed(1)}</div></div>
        <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">ATM Straddle</div><div className="mt-0.5 font-mono text-sm font-bold text-buy">{selected.cur}{chain.straddle.toFixed(1)}</div></div>
        <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">Expected Move</div><div className="mt-0.5 font-mono text-sm font-bold text-warning">±{chain.expectedMovePct.toFixed(2)}%</div></div>
        <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">PCR (OI)</div><div className={`mt-0.5 font-mono text-sm font-bold ${chain.pcr >= 1 ? "text-profit" : "text-loss"}`}>{chain.pcr.toFixed(2)}</div></div>
        <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">Max Pain</div><div className="mt-0.5 font-mono text-sm font-bold text-fg">{selected.cur}{chain.maxPain}</div></div>
        <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">Lot / Base IV</div><div className="mt-0.5 font-mono text-sm font-bold text-fg">{selected.lot} · {baseIv.toFixed(1)}%</div></div>
      </div>

      {/* Stress Sliders + OI Balance */}
      <div className="ob-card grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="text-fg-secondary">Spot Shock</span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-fg">{spotShiftPct >= 0 ? "+" : ""}{spotShiftPct.toFixed(1)}%</span>
              {(spotShiftPct !== 0 || ivShift !== 0) && (
                <button type="button" onClick={() => { setSpotShiftPct(0); setIvShift(0); }} className="text-[10px] font-semibold text-buy hover:underline">
                  Reset Shocks
                </button>
              )}
            </div>
          </div>
          <input type="range" aria-label="Spot shock percentage" min={-5} max={5} step={0.5} value={spotShiftPct} onChange={(e) => setSpotShiftPct(Number(e.target.value))} className="risk-slider w-full" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[11px]"><span className="text-fg-secondary">IV Shift</span><span className="font-mono font-bold text-warning">{ivShift >= 0 ? "+" : ""}{ivShift.toFixed(1)} pts</span></div>
          <input type="range" aria-label="Implied volatility shift" min={-10} max={20} step={1} value={ivShift} onChange={(e) => setIvShift(Number(e.target.value))} className="risk-slider w-full" />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[11px]"><span className="text-loss">Call OI {ceRatio}%</span><span className="text-profit">Put OI {100 - ceRatio}%</span></div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-elevated">
            <div className="h-full bg-loss/75" style={{ width: `${ceRatio}%` }} />
            <div className="h-full bg-profit/75" style={{ width: `${100 - ceRatio}%` }} />
          </div>
        </div>
      </div>

      {/* Strategy Payoff Diagram */}
      <div className="ob-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg"><Activity className="h-4 w-4 text-profit" />Expiry Payoff Preview (Lot × {selected.lot})</div>
          <div className="flex flex-wrap gap-1">
            {PAYOFF_LABELS.map((p) => (
              <button key={p.key} type="button" onClick={() => setPreset(p.key)} className={`rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors ${preset === p.key ? "border-profit/50 bg-profit/15 text-profit" : "border-border-subtle bg-canvas text-fg-muted hover:text-fg"}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
          <svg viewBox="0 0 320 110" className="h-36 w-full rounded-lg border border-border-subtle bg-sink p-1" aria-label="Options strategy expiry payoff diagram">
            <line x1={8} y1={zeroY} x2={312} y2={zeroY} stroke="rgba(148,163,184,0.3)" strokeDasharray="3 3" strokeWidth="0.8" />
            <line
              x1={8 + ((spot - payoff.lo) / Math.max(1e-6, payoff.hi - payoff.lo)) * 304}
              y1={8}
              x2={8 + ((spot - payoff.lo) / Math.max(1e-6, payoff.hi - payoff.lo)) * 304}
              y2={102}
              stroke="var(--buy)"
              strokeDasharray="2 2"
              strokeWidth="0.9"
            />
            <polyline
              points={payoff.points.map((pt, i) => `${(8 + (i / (payoff.points.length - 1)) * 304).toFixed(1)},${toY(pt.pnl).toFixed(1)}`).join(" ")}
              fill="none"
              stroke="var(--profit)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
              <div className="ob-kpi-tile p-2"><div className="text-[10px] text-fg-muted">Max Profit</div><div className="font-bold text-profit">{selected.cur}{Math.round(payoff.maxProfit).toLocaleString()}</div></div>
              <div className="ob-kpi-tile p-2"><div className="text-[10px] text-fg-muted">Max Loss</div><div className="font-bold text-loss">{selected.cur}{Math.round(payoff.maxLoss).toLocaleString()}</div></div>
              <div className="ob-kpi-tile col-span-2 p-2"><div className="text-[10px] text-fg-muted">Net {payoff.netCash >= 0 ? "Credit" : "Debit"} (1 Lot)</div><div className={`font-bold ${payoff.netCash >= 0 ? "text-profit" : "text-warning"}`}>{selected.cur}{Math.abs(Math.round(payoff.netCash)).toLocaleString()}</div></div>
            </div>
            <div className="flex flex-wrap gap-1">
              {payoff.legs.map((l, i) => (
                <span key={i} className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${l.side === 1 ? "border-profit/40 bg-profit/10 text-profit" : "border-loss/40 bg-loss/10 text-loss"}`}>
                  {l.side === 1 ? "BUY" : "SELL"} {l.strike}{l.type} @ {l.prem.toFixed(1)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Full Option Chain Table */}
      <div className="ob-card overflow-x-auto p-4">
        <table className="w-full text-center font-mono text-[11px] tabular-nums">
          <thead className="border-b border-border-subtle text-[11px] font-medium text-fg-muted">
            <tr>
              <th className="py-2 text-loss">CE OI</th>
              {showGreeks && <th className="py-2">Δ</th>}
              {showGreeks && <th className="py-2">Θ</th>}
              <th className="py-2 text-profit">CE LTP</th>
              <th className="py-2">IV</th>
              <th className="py-2 text-fg">Strike</th>
              <th className="py-2">IV</th>
              <th className="py-2 text-loss">PE LTP</th>
              {showGreeks && <th className="py-2">Δ</th>}
              {showGreeks && <th className="py-2">Θ</th>}
              <th className="py-2 text-profit">PE OI</th>
            </tr>
          </thead>
          <tbody>
            {chain.rows.map((r) => {
              const ceItm = r.strike < spot;
              const peItm = r.strike > spot;
              return (
                <tr key={r.strike} className={`border-b border-border-subtle/40 transition-colors hover:bg-elevated/45 ${r.isAtm ? "bg-buy/12 font-bold" : ""}`}>
                  <td className={`relative py-2 pr-2 ${ceItm ? "bg-profit/5" : ""}`}>
                    <div className="flex items-center justify-end gap-1.5">
                      <div className="hidden h-2 rounded-sm bg-loss/45 sm:block" style={{ width: `${Math.round((r.ceOi / chain.maxOi) * 52)}px` }} />
                      <span className="text-fg-secondary">{(r.ceOi / 1000).toFixed(0)}K</span>
                    </div>
                  </td>
                  {showGreeks && <td className={`py-2 text-fg-muted ${ceItm ? "bg-profit/5" : ""}`}>{r.cDelta.toFixed(2)}</td>}
                  {showGreeks && <td className={`py-2 text-loss/80 ${ceItm ? "bg-profit/5" : ""}`}>{r.thetaCall.toFixed(1)}</td>}
                  <td className={`py-2 font-semibold text-profit ${ceItm ? "bg-profit/5" : ""}`}>{selected.cur}{r.call.toFixed(1)}</td>
                  <td className="py-2 text-fg-muted">{r.iv.toFixed(1)}%</td>
                  <td className="bg-canvas/70 py-2 font-bold text-fg">
                    {r.strike}
                    {r.isAtm && <span className="ml-1 rounded bg-buy/25 px-1 text-[8px] text-buy">ATM</span>}
                  </td>
                  <td className="py-2 text-fg-muted">{r.iv.toFixed(1)}%</td>
                  <td className={`py-2 font-semibold text-loss ${peItm ? "bg-loss/5" : ""}`}>{selected.cur}{r.put.toFixed(1)}</td>
                  {showGreeks && <td className={`py-2 text-fg-muted ${peItm ? "bg-loss/5" : ""}`}>{r.pDelta.toFixed(2)}</td>}
                  {showGreeks && <td className={`py-2 text-loss/80 ${peItm ? "bg-loss/5" : ""}`}>{r.thetaPut.toFixed(1)}</td>}
                  <td className={`py-2 pl-2 ${peItm ? "bg-loss/5" : ""}`}>
                    <div className="flex items-center justify-start gap-1.5">
                      <span className="text-fg-secondary">{(r.peOi / 1000).toFixed(0)}K</span>
                      <div className="hidden h-2 rounded-sm bg-profit/45 sm:block" style={{ width: `${Math.round((r.peOi / chain.maxOi) * 52)}px` }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
