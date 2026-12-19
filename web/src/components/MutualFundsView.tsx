"use client";

import { useState } from "react";
import { PiggyBank } from "lucide-react";
import { MUTUAL_FUNDS, type MfCategory } from "@/lib/brokerData";

const CATEGORIES: MfCategory[] = ["All", "Flexi Cap", "Index", "Large Cap", "Mid Cap", "Small Cap", "ELSS", "Hybrid", "Debt / Liquid", "Gold / Intl"];

export function MutualFundsView() {
  const [cat, setCat] = useState<MfCategory>("All");
  const filtered = MUTUAL_FUNDS.filter((f) => cat === "All" || f.category === cat);

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      <div className="ob-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <PiggyBank className="h-4 w-4 text-profit" />
          <h2 className="text-base font-bold text-fg">Mutual Funds &amp; SIP (Coin / Groww Style)</h2>
          <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-warning">
            Direct · Growth · Indicative Data
          </span>
        </div>
        <p className="mt-1 text-xs text-fg-muted">
          Compare top Direct-Growth mutual funds across categories with CAGR, expense ratios, riskometer, and holdings.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
              cat === c ? "border-profit/50 bg-profit/15 text-profit" : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((f) => (
          <div key={f.id} className="ob-card ob-card-hover p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10.5px] font-medium text-buy">{f.category} · {f.amc}</div>
                <h3 className="mt-0.5 text-sm font-semibold text-fg">{f.name}</h3>
              </div>
              <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[10.5px] text-warning">★ {f.rating}</span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
              <div className="ob-kpi-tile p-2">
                <div className="text-[10px] text-fg-muted">1Y</div>
                <div className="font-bold text-profit">{f.cagr1y.toFixed(1)}%</div>
              </div>
              <div className="ob-kpi-tile p-2">
                <div className="text-[10px] text-fg-muted">3Y</div>
                <div className="font-bold text-profit">{f.cagr3y.toFixed(1)}%</div>
              </div>
              <div className="ob-kpi-tile p-2">
                <div className="text-[10px] text-fg-muted">5Y</div>
                <div className="font-bold text-profit">{f.cagr5y.toFixed(1)}%</div>
              </div>
            </div>
            <div className="mt-3 flex justify-between text-[11px] text-fg-muted">
              <span>Expense: <strong className="font-mono text-fg">{f.expenseRatio}%</strong></span>
              <span>Min SIP: <strong className="font-mono text-fg">₹{f.minSip}</strong></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
