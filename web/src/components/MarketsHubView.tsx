"use client";

import { useState } from "react";
import { Landmark } from "lucide-react";
import { BONDS_AND_SGB, COMMODITIES_AND_FX, IPO_CALENDAR } from "@/lib/brokerData";

export function MarketsHubView() {
  const [tab, setTab] = useState<"ipo" | "bonds" | "commodities">("ipo");

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Landmark className="h-4 w-4 text-warning" />
            <h2 className="text-base font-bold text-fg">IPOs, Bonds, SGBs, Commodities &amp; FX</h2>
            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-warning">
              Indicative Reference Catalog
            </span>
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            Everything beyond equities — Mainboard/SME IPOs, RBI T-Bills, G-Secs, Sovereign Gold Bonds, Corporate NCDs, MCX Commodities &amp; Currency futures.
          </p>
        </div>
        <div className="flex gap-1 rounded-lg border border-border-subtle bg-canvas p-1">
          {([["ipo", "IPOs"], ["bonds", "Bonds & SGBs"], ["commodities", "Commodities & FX"]] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                tab === k ? "bg-elevated text-profit shadow-sm" : "text-fg-muted hover:text-fg"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {tab === "ipo" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {IPO_CALENDAR.map((ipo) => (
            <div key={ipo.name} className="ob-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] text-fg-muted">{ipo.board} · {ipo.dates}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ipo.status === "OPEN" ? "bg-profit/15 text-profit" : ipo.status === "UPCOMING" ? "bg-buy/15 text-buy" : "bg-elevated text-fg-secondary"}`}>
                  {ipo.status}
                </span>
              </div>
              <h3 className="mt-1.5 text-sm font-semibold text-fg">{ipo.name}</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">Price Band</div><div className="font-semibold text-fg">{ipo.priceBand}</div></div>
                <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">GMP Ind.</div><div className="font-semibold text-profit">{ipo.gmpIndicative}</div></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "bonds" && (
        <div className="ob-card overflow-x-auto p-4">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead className="border-b border-border-subtle text-[10.5px] uppercase text-fg-muted">
              <tr>
                <th className="py-2 pr-3 font-sans">Instrument</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3 text-right">YTM</th>
                <th className="py-2 pr-3">Maturity</th>
                <th className="py-2 pr-3">Rating</th>
                <th className="py-2 text-right">Min Invest</th>
              </tr>
            </thead>
            <tbody>
              {BONDS_AND_SGB.map((b) => (
                <tr key={b.name} className="border-b border-border-subtle/50 hover:bg-elevated/40">
                  <td className="py-2.5 pr-3 font-sans font-semibold text-fg">{b.name}</td>
                  <td className="py-2.5 pr-3 text-buy">{b.type}</td>
                  <td className="py-2.5 pr-3 text-right font-bold text-profit">{b.ytmPct.toFixed(2)}%</td>
                  <td className="py-2.5 pr-3 text-fg-secondary">{b.maturity}</td>
                  <td className="py-2.5 pr-3 text-fg-secondary">{b.rating}</td>
                  <td className="py-2.5 text-right text-fg">{b.minInvest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "commodities" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {COMMODITIES_AND_FX.map((c) => (
            <div key={c.symbol} className="ob-card p-4">
              <div className="flex items-center justify-between text-[10.5px] text-fg-muted">
                <span>{c.segment}</span>
                <span>Exp {c.expiry}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <h3 className="text-sm font-bold text-fg">{c.symbol}</h3>
                <span className="font-mono text-sm font-bold text-fg">{c.price}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-xs">
                <span className="text-fg-secondary">{c.name}</span>
                <span className={`font-mono font-semibold ${c.chgPct >= 0 ? "text-profit" : "text-loss"}`}>
                  {c.chgPct >= 0 ? "+" : ""}{c.chgPct.toFixed(2)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
