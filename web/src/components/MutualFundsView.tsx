"use client";

import { useEffect, useMemo, useState } from "react";
import { Calculator, Check, Download, PiggyBank, Scale, Search, Sparkles, X } from "lucide-react";
import { MUTUAL_FUNDS, type MfCategory, type MutualFundItem } from "@/lib/brokerData";
import { loadPrefs, savePrefs } from "@/lib/persistence";

const CATEGORIES: MfCategory[] = [
  "All",
  "Flexi Cap",
  "Index",
  "Large Cap",
  "Mid Cap",
  "Small Cap",
  "ELSS",
  "Hybrid",
  "Debt / Liquid",
  "Gold / Intl",
];

function formatInr(n: number): string {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

function riskBadge(risk: MutualFundItem["risk"]): string {
  if (risk === "Low") return "border-profit/40 bg-profit/10 text-profit";
  if (risk === "Moderate") return "border-buy/40 bg-buy/10 text-buy";
  if (risk === "High") return "border-warning/40 bg-warning/10 text-warning";
  return "border-loss/40 bg-loss/10 text-loss";
}

function computeWealth(opts: {
  calcMode: "sip" | "lumpsum";
  monthly: number;
  years: number;
  ratePct: number;
  stepUpPct: number;
  inflationAdjust: boolean;
}) {
  const effectiveRate = opts.inflationAdjust ? Math.max(0.5, opts.ratePct - 6) : opts.ratePct;
  const rMonth = effectiveRate / 100 / 12;
  let invested = 0;
  let corpus = 0;

  if (opts.calcMode === "lumpsum") {
    invested = opts.monthly * 12; // reuse slider cleanly as 1-year base or lump input
    corpus = invested * Math.pow(1 + effectiveRate / 100, opts.years);
  } else {
    let curSip = opts.monthly;
    for (let y = 0; y < opts.years; y++) {
      for (let m = 0; m < 12; m++) {
        invested += curSip;
        corpus = (corpus + curSip) * (1 + rMonth);
      }
      curSip *= 1 + opts.stepUpPct / 100;
    }
  }
  const gain = Math.max(0, corpus - invested);
  return { invested, gain, corpus };
}

export function MutualFundsView() {
  const [cat, setCat] = useState<MfCategory>("All");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"cagr5y" | "cagr3y" | "cagr1y" | "expense" | "aum">("cagr5y");
  const [riskFilter, setRiskFilter] = useState<"ALL" | "LOWMOD" | "HIGH" | "VHIGH">("ALL");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [detail, setDetail] = useState<MutualFundItem | null>(null);

  // Interactive SIP / Lumpsum Calculator state
  const [calcMode, setCalcMode] = useState<"sip" | "lumpsum">("sip");
  const [monthly, setMonthly] = useState(10000);
  const [years, setYears] = useState(10);
  const [ratePct, setRatePct] = useState(14);
  const [stepUpPct, setStepUpPct] = useState(5);
  const [inflationAdj, setInflationAdj] = useState(false);

  useEffect(() => {
    const p = loadPrefs();
    if (typeof p.sipMonthly === "number" && p.sipMonthly >= 500) setMonthly(p.sipMonthly);
    if (typeof p.sipYears === "number" && p.sipYears >= 1) setYears(p.sipYears);
    if (typeof p.sipRate === "number" && p.sipRate >= 6) setRatePct(p.sipRate);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetail(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const p = loadPrefs();
    savePrefs({
      theme: p.theme ?? "dark",
      market: p.market ?? "all",
      mode: p.mode ?? "all",
      ...p,
      sipMonthly: monthly,
      sipYears: years,
      sipRate: ratePct,
    });
  }, [monthly, years, ratePct]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MUTUAL_FUNDS.filter((f) => {
      if (cat !== "All" && f.category !== cat) return false;
      if (riskFilter === "LOWMOD" && !(f.risk === "Low" || f.risk === "Moderate")) return false;
      if (riskFilter === "HIGH" && f.risk !== "High") return false;
      if (riskFilter === "VHIGH" && f.risk !== "Very High") return false;
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !f.amc.toLowerCase().includes(q) &&
        !f.fundManager.toLowerCase().includes(q) &&
        !f.topHoldings.some((h) => h.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === "expense") return a.expenseRatio - b.expenseRatio;
      if (sortBy === "aum") return b.aumCr - a.aumCr;
      return b[sortBy] - a[sortBy];
    });
  }, [cat, query, sortBy, riskFilter]);

  const wealth = useMemo(
    () => computeWealth({ calcMode, monthly, years, ratePct, stepUpPct, inflationAdjust: inflationAdj }),
    [calcMode, monthly, years, ratePct, stepUpPct, inflationAdj]
  );

  // Extra wealth saved by Direct plan (~0.75% lower expense vs Regular plan)
  const regularCorpus = useMemo(
    () => computeWealth({ calcMode, monthly, years, ratePct: Math.max(1, ratePct - 0.75), stepUpPct, inflationAdjust: inflationAdj }).corpus,
    [calcMode, monthly, years, ratePct, stepUpPct, inflationAdj]
  );
  const directSavings = Math.max(0, wealth.corpus - regularCorpus);

  const investPct = wealth.corpus > 0 ? (wealth.invested / wealth.corpus) * 100 : 50;
  const donutC = 2 * Math.PI * 34;

  const avg5y = (MUTUAL_FUNDS.reduce((a, f) => a + f.cagr5y, 0) / MUTUAL_FUNDS.length).toFixed(1);
  const minExp = Math.min(...MUTUAL_FUNDS.map((f) => f.expenseRatio)).toFixed(2);
  const topFund = [...MUTUAL_FUNDS].sort((a, b) => b.cagr5y - a.cagr5y)[0];

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id]
    );
  };

  const comparedFunds = compareIds.map((id) => MUTUAL_FUNDS.find((f) => f.id === id)).filter(Boolean) as MutualFundItem[];

  const exportCsv = () => {
    const header = "name,amc,category,risk,cagr_1y,cagr_3y,cagr_5y,expense_ratio,aum_cr,min_sip,nav,benchmark";
    const lines = filtered.map((f) =>
      [`"${f.name}"`, f.amc, f.category, f.risk, f.cagr1y, f.cagr3y, f.cagr5y, f.expenseRatio, f.aumCr, f.minSip, f.nav, `"${f.benchmark}"`].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blockdesk-mutual-funds.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      {/* Header */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <PiggyBank className="h-4 w-4 text-profit" />
            <h2 className="text-base font-bold tracking-tight text-fg">Mutual Funds &amp; SIP Planner</h2>
            <span className="rounded-full border border-profit/40 bg-profit/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-profit">
              {MUTUAL_FUNDS.length} Direct · Growth
            </span>
            <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-warning">
              Indicative Snapshot
            </span>
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            Zero-commission Direct-Growth screener inspired by Zerodha Coin &amp; Groww — compare CAGR, expense ratios, top holdings, and plan SIP compounding.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="flex items-center gap-1.5 rounded-lg border border-border-input bg-canvas px-3 py-1.5 text-[11px] font-semibold text-fg-secondary hover:text-fg"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">Direct Funds</div><div className="mt-0.5 font-mono text-lg font-bold text-fg">{MUTUAL_FUNDS.length}</div></div>
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">Avg 5Y CAGR</div><div className="mt-0.5 font-mono text-lg font-bold text-profit">{avg5y}%</div></div>
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">Lowest Expense</div><div className="mt-0.5 font-mono text-lg font-bold text-buy">{minExp}%</div></div>
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">Top 5Y Fund</div><div className="mt-0.5 truncate text-xs font-bold text-fg">{topFund.name}</div><div className="font-mono text-[10.5px] text-profit">{topFund.cagr5y}% p.a.</div></div>
      </div>

      {/* Interactive SIP / Lumpsum Calculator */}
      <div className="ob-card grid grid-cols-1 gap-5 p-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-fg">
              <Calculator className="h-4 w-4 text-buy" />
              <span>Interactive {calcMode === "sip" ? "Step-Up SIP" : "Lumpsum"} Calculator</span>
            </div>
            <div className="flex gap-1 rounded-lg border border-border-subtle bg-canvas p-0.5">
              {(["sip", "lumpsum"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCalcMode(m)}
                  className={`rounded-md px-3 py-1 text-[11px] font-medium ${calcMode === m ? "bg-elevated text-profit" : "text-fg-muted hover:text-fg"}`}
                >
                  {m === "sip" ? "SIP" : "Lumpsum"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs"><span className="text-fg-secondary">{calcMode === "sip" ? "Monthly SIP" : "Base Amount (×12)"}</span><span className="font-mono font-bold text-fg">{formatInr(calcMode === "sip" ? monthly : monthly * 12)}</span></div>
              <input type="range" aria-label="Monthly SIP amount" min={500} max={200000} step={500} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="risk-slider w-full" />
              <div className="mt-1.5 flex gap-1">
                {[2000, 5000, 10000, 25000].map((v) => (
                  <button key={v} type="button" onClick={() => setMonthly(v)} className={`rounded border px-2 py-0.5 font-mono text-[10px] ${monthly === v ? "border-buy bg-buy/15 text-buy" : "border-border-subtle bg-canvas text-fg-muted"}`}>
                    ₹{v / 1000}K
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs"><span className="text-fg-secondary">Expected Return (p.a.)</span><span className="font-mono font-bold text-profit">{ratePct}%</span></div>
              <input type="range" aria-label="Expected return rate" min={6} max={24} step={0.5} value={ratePct} onChange={(e) => setRatePct(Number(e.target.value))} className="risk-slider w-full" />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs"><span className="text-fg-secondary">Time Horizon</span><span className="font-mono font-bold text-fg">{years} Years</span></div>
              <input type="range" aria-label="Investment tenure years" min={1} max={30} step={1} value={years} onChange={(e) => setYears(Number(e.target.value))} className="risk-slider w-full" />
            </div>

            {calcMode === "sip" && (
              <div>
                <div className="mb-1 flex justify-between text-xs"><span className="text-fg-secondary">Annual Step-Up</span><span className="font-mono font-bold text-buy">{stepUpPct}% / yr</span></div>
                <input type="range" aria-label="Annual step-up percentage" min={0} max={25} step={1} value={stepUpPct} onChange={(e) => setStepUpPct(Number(e.target.value))} className="risk-slider w-full" />
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-fg-secondary">
            <input type="checkbox" checked={inflationAdj} onChange={(e) => setInflationAdj(e.target.checked)} className="accent-profit" />
            <span>Show inflation-adjusted value (assumes 6% annual inflation)</span>
          </label>
        </div>

        {/* Wealth Donut Readout */}
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border-subtle bg-canvas/80 p-4 sm:flex-row">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg viewBox="0 0 88 88" className="h-28 w-28 -rotate-90" aria-label="Invested versus estimated gain breakdown">
              <circle cx="44" cy="44" r="34" fill="none" stroke="var(--profit)" strokeWidth="10" />
              <circle cx="44" cy="44" r="34" fill="none" stroke="var(--buy)" strokeWidth="10" strokeDasharray={donutC} strokeDashoffset={donutC * (1 - investPct / 100)} />
            </svg>
            <div className="absolute text-center">
              <div className="text-[10px] text-fg-muted">Total</div>
              <div className="font-mono text-xs font-bold text-fg">{formatInr(wealth.corpus)}</div>
            </div>
          </div>
          <div className="flex-1 space-y-2 text-xs">
            <div className="flex justify-between gap-4"><span className="flex items-center gap-1.5 text-fg-muted"><span className="h-2 w-2 rounded-full bg-buy" />Invested</span><span className="font-mono font-semibold text-fg">{formatInr(wealth.invested)}</span></div>
            <div className="flex justify-between gap-4"><span className="flex items-center gap-1.5 text-fg-muted"><span className="h-2 w-2 rounded-full bg-profit" />Est. Gain</span><span className="font-mono font-semibold text-profit">{formatInr(wealth.gain)}</span></div>
            <div className="flex justify-between gap-4 border-t border-border-subtle pt-1.5"><span className="text-fg-muted">Future Value</span><span className="font-mono text-sm font-bold text-fg">{formatInr(wealth.corpus)}</span></div>
            <div className="rounded-lg bg-profit/10 px-2.5 py-1.5 text-[10.5px] text-profit">
              <Sparkles className="mr-1 inline h-3 w-3" />
              Direct plan saves ~<strong>{formatInr(directSavings)}</strong> vs Regular (~0.75% fee gap)
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${cat === c ? "border-profit/50 bg-profit/15 text-profit" : "border-border-subtle bg-surface text-fg-muted hover:text-fg"}`}>
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-muted" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search fund, AMC, holding…" className="h-8 rounded-lg border border-border-input bg-surface pl-8 pr-2.5 text-xs text-fg outline-none focus:border-buy" />
          </div>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value as "ALL" | "LOWMOD" | "HIGH" | "VHIGH")} aria-label="Filter by risk" className="h-8 rounded-lg border border-border-input bg-surface px-2 text-[11px] text-fg">
            <option value="ALL">All Risk</option>
            <option value="LOWMOD">Low / Moderate</option>
            <option value="HIGH">High</option>
            <option value="VHIGH">Very High</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as "cagr5y" | "cagr3y" | "cagr1y" | "expense" | "aum")} aria-label="Sort mutual funds" className="h-8 rounded-lg border border-border-input bg-surface px-2 text-[11px] text-fg">
            <option value="cagr5y">Sort: 5Y CAGR</option>
            <option value="cagr3y">Sort: 3Y CAGR</option>
            <option value="cagr1y">Sort: 1Y CAGR</option>
            <option value="expense">Sort: Lowest Expense</option>
            <option value="aum">Sort: Highest AUM</option>
          </select>
        </div>
      </div>

      {/* Side-by-Side Comparison Bar */}
      {comparedFunds.length > 0 && (
        <div className="ob-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-buy"><Scale className="h-4 w-4" />Comparing {comparedFunds.length}/3 Funds</div>
            <button type="button" onClick={() => setCompareIds([])} className="text-[11px] text-fg-muted hover:text-fg">Clear</button>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {comparedFunds.map((f) => (
              <div key={f.id} className="ob-kpi-tile text-[11px]">
                <div className="truncate font-semibold text-fg">{f.name}</div>
                <div className="mt-1 flex justify-between font-mono text-fg-secondary"><span>3Y: <strong className="text-profit">{f.cagr3y}%</strong></span><span>5Y: <strong className="text-profit">{f.cagr5y}%</strong></span><span>ER: <strong>{f.expenseRatio}%</strong></span></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fund Cards Grid */}
      {filtered.length === 0 ? (
        <div className="ob-card p-8 text-center text-xs text-fg-muted">
          No mutual funds match your filters.{" "}
          <button type="button" onClick={() => { setCat("All"); setQuery(""); setRiskFilter("ALL"); }} className="font-semibold text-buy underline">
            Reset Filters
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((f) => {
          const isCmp = compareIds.includes(f.id);
          return (
            <div key={f.id} className="ob-card ob-card-hover flex flex-col justify-between p-4">
              <button type="button" onClick={() => setDetail(f)} className="w-full text-left">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10.5px] font-medium text-buy">{f.category}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${riskBadge(f.risk)}`}>{f.risk}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-fg">{f.name}</h3>
                    <div className="text-[10.5px] text-fg-muted">{f.amc} · NAV ₹{f.nav}</div>
                  </div>
                  <span className="rounded-md bg-canvas px-2 py-0.5 font-mono text-[10.5px] text-warning">★ {f.rating}</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                  <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">1Y</div><div className="font-bold text-profit">{f.cagr1y.toFixed(1)}%</div></div>
                  <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">3Y</div><div className="font-bold text-profit">{f.cagr3y.toFixed(1)}%</div></div>
                  <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">5Y</div><div className="font-bold text-profit">{f.cagr5y.toFixed(1)}%</div></div>
                </div>
              </button>
              <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2.5 text-[11px] text-fg-muted">
                <span>ER <strong className="font-mono text-fg">{f.expenseRatio}%</strong> · Min <strong className="font-mono text-fg">₹{f.minSip}</strong></span>
                <button type="button" aria-label={isCmp ? `Remove ${f.name} from comparison` : `Add ${f.name} to comparison`} onClick={() => toggleCompare(f.id)} className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-medium ${isCmp ? "border-buy/50 bg-buy/15 text-buy" : "border-border-subtle bg-canvas text-fg-secondary hover:text-fg"}`}>
                  {isCmp ? <Check className="h-3 w-3" /> : <Scale className="h-3 w-3" />}
                  {isCmp ? "Added" : "Compare"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}

      <p className="text-center text-[10.5px] text-fg-muted">
        Mutual fund investments are subject to market risks. Snapshot data is indicative for research only; verify live NAV, exit load, and scheme documents via AMFI or your broker before investing.
      </p>

      {/* Fund Detail Modal */}
      {detail && (
        <div role="dialog" aria-label={detail.name} className="ob-scrim fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div className="animate-inspector-in w-full max-w-lg overflow-hidden rounded-xl border border-border-input bg-surface" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-border-subtle bg-canvas/85 px-5 py-4">
              <div>
                <div className="text-[11px] font-semibold text-buy">{detail.amc} · {detail.category} · {detail.plan}</div>
                <h3 className="mt-0.5 text-base font-bold text-fg">{detail.name}</h3>
              </div>
              <button type="button" onClick={() => setDetail(null)} aria-label="Close fund details" className="rounded-lg border border-border-subtle p-1 text-fg-muted hover:text-fg"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">AUM</div><div className="font-bold text-fg">₹{detail.aumCr.toLocaleString("en-IN")} Cr</div></div>
                <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">Expense Ratio</div><div className="font-bold text-buy">{detail.expenseRatio}%</div></div>
                <div className="ob-kpi-tile"><div className="text-[10px] text-fg-muted">Exit Load</div><div className="font-semibold text-fg">{detail.exitLoad}</div></div>
              </div>
              <div className="space-y-1.5 text-fg-secondary">
                <div><span className="text-fg-muted">Fund Manager:</span> <strong className="text-fg">{detail.fundManager}</strong></div>
                <div><span className="text-fg-muted">Benchmark:</span> <strong className="text-fg">{detail.benchmark}</strong></div>
              </div>
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-fg-muted">Top holdings</div>
                <div className="flex flex-wrap gap-1.5">
                  {detail.topHoldings.map((h) => (
                    <span key={h} className="rounded-full border border-border-subtle bg-canvas px-2.5 py-1 text-[11px] text-fg">{h}</span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCalcMode("sip");
                  setRatePct(Math.min(24, Math.max(6, Math.round(detail.cagr5y * 2) / 2)));
                  setDetail(null);
                }}
                className="w-full whitespace-nowrap rounded-md border border-profit/50 bg-profit/15 py-2 text-xs font-semibold text-profit transition-colors hover:bg-profit/25"
              >
                Simulate SIP Using {detail.cagr5y}% Historical 5Y CAGR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
