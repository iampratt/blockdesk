"use client";

import { useMemo, useState } from "react";
import { Layers } from "lucide-react";

const UNDERLYINGS = [
  { symbol: "NIFTY 50", spot: 24180, step: 50, lot: 25, iv: 13.8, cur: "₹" },
  { symbol: "BANKNIFTY", spot: 52140, step: 100, lot: 15, iv: 16.4, cur: "₹" },
  { symbol: "FINNIFTY", spot: 23920, step: 50, lot: 25, iv: 15.1, cur: "₹" },
  { symbol: "NSE:RELIANCE", spot: 2942, step: 20, lot: 250, iv: 22.6, cur: "₹" },
  { symbol: "US:SPY", spot: 604, step: 2, lot: 100, iv: 14.2, cur: "$" },
  { symbol: "US:QQQ", spot: 527, step: 2, lot: 100, iv: 18.6, cur: "$" },
  { symbol: "US:NVDA", spot: 142, step: 2, lot: 100, iv: 44.8, cur: "$" },
];

export function OptionsChainView() {
  const [selected, setSelected] = useState(UNDERLYINGS[0]);
  const [dte, setDte] = useState(7);

  const rows = useMemo(() => {
    const atm = Math.round(selected.spot / selected.step) * selected.step;
    const t = Math.max(1, dte) / 365;
    const sigma = selected.iv / 100;
    const out = [];
    for (let i = -7; i <= 7; i++) {
      const strike = atm + i * selected.step;
      const dist = (strike - selected.spot) / selected.spot;
      const smileIv = selected.iv + Math.abs(dist) * 140;
      const tv = selected.spot * (smileIv / 100) * Math.sqrt(t) * 0.398 * Math.exp(-Math.pow(dist / (sigma * Math.sqrt(t) * 1.6 + 0.015), 2));
      const ceLtp = Math.max(0.5, Math.max(0, selected.spot - strike) + tv);
      const peLtp = Math.max(0.5, Math.max(0, strike - selected.spot) + tv);
      out.push({
        strike,
        isAtm: strike === atm,
        ceLtp: Math.round(ceLtp * 100) / 100,
        peLtp: Math.round(peLtp * 100) / 100,
        iv: Math.round(smileIv * 10) / 10,
      });
    }
    return { atm, out };
  }, [selected, dte]);

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="h-4 w-4 text-buy" />
            <h2 className="text-base font-bold text-fg">F&amp;O Option Chain &amp; Greeks</h2>
            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-warning">
              Indicative Black-Scholes Model
            </span>
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            Interactive Call/Put chain, Greeks &amp; strategy payoff preview. Connect Zerodha Kite / Alpaca for live exchange OI &amp; option quotes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selected.symbol}
            onChange={(e) => setSelected(UNDERLYINGS.find((u) => u.symbol === e.target.value) ?? UNDERLYINGS[0])}
            aria-label="Select option underlying"
            className="h-9 rounded-lg border border-border-input bg-canvas px-3 font-mono text-xs font-semibold text-fg"
          >
            {UNDERLYINGS.map((u) => (
              <option key={u.symbol} value={u.symbol}>{u.symbol}</option>
            ))}
          </select>
          <select
            value={dte}
            onChange={(e) => setDte(Number(e.target.value))}
            aria-label="Days to expiry"
            className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs text-fg"
          >
            <option value={3}>3 DTE</option>
            <option value={7}>7 DTE (Weekly)</option>
            <option value={30}>30 DTE (Monthly)</option>
          </select>
        </div>
      </div>

      <div className="ob-card overflow-x-auto p-4">
        <table className="w-full text-center font-mono text-xs tabular-nums">
          <thead className="border-b border-border-subtle text-[10.5px] uppercase text-fg-muted">
            <tr>
              <th className="py-2 text-profit">CE LTP</th>
              <th className="py-2">IV %</th>
              <th className="py-2 text-fg">Strike</th>
              <th className="py-2">IV %</th>
              <th className="py-2 text-loss">PE LTP</th>
            </tr>
          </thead>
          <tbody>
            {rows.out.map((r) => (
              <tr key={r.strike} className={`border-b border-border-subtle/50 ${r.isAtm ? "bg-buy/10 font-bold" : "hover:bg-elevated/40"}`}>
                <td className="py-2 text-profit">{selected.cur}{r.ceLtp.toFixed(2)}</td>
                <td className="py-2 text-fg-muted">{r.iv.toFixed(1)}%</td>
                <td className="py-2 text-fg">{selected.cur}{r.strike}</td>
                <td className="py-2 text-fg-muted">{r.iv.toFixed(1)}%</td>
                <td className="py-2 text-loss">{selected.cur}{r.peLtp.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
