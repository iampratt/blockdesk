"use client";

import { useMemo, useState } from "react";
import { Calculator, Download, Landmark, Search } from "lucide-react";
import {
  BONDS_AND_SGB,
  COMMODITIES_AND_FX,
  IPO_CALENDAR,
  type BondItem,
  type IpoItem,
} from "@/lib/brokerData";

function parseUpperBand(priceBand: string): number {
  const nums = priceBand.match(/[\d.]+/g);
  if (!nums || nums.length === 0) return 0;
  return Number(nums[nums.length - 1]) || 0;
}

export function MarketsHubView() {
  const [tab, setTab] = useState<"ipo" | "bonds" | "commodities">("ipo");
  const [query, setQuery] = useState("");
  const [ipoStatus, setIpoStatus] = useState<"ALL" | IpoItem["status"]>("ALL");
  const [ipoBoard, setIpoBoard] = useState<"ALL" | IpoItem["board"]>("ALL");
  const [ipoLots, setIpoLots] = useState(1);

  const [bondType, setBondType] = useState<"ALL" | BondItem["type"]>("ALL");
  const [bondAmt, setBondAmt] = useState(100000);
  const [bondYrs, setBondYrs] = useState(5);
  const [taxSlab, setTaxSlab] = useState(20);

  const [commSeg, setCommSeg] = useState<"ALL" | "MCX Commodity" | "Currency CDS">("ALL");

  const ql = query.trim().toLowerCase();

  const filteredIpos = useMemo(
    () =>
      IPO_CALENDAR.filter(
        (i) =>
          (ipoStatus === "ALL" || i.status === ipoStatus) &&
          (ipoBoard === "ALL" || i.board === ipoBoard) &&
          (!ql || i.name.toLowerCase().includes(ql) || i.board.toLowerCase().includes(ql))
      ),
    [ipoStatus, ipoBoard, ql]
  );

  const filteredBonds = useMemo(
    () =>
      BONDS_AND_SGB.filter(
        (b) =>
          (bondType === "ALL" || b.type === bondType) &&
          (!ql || b.name.toLowerCase().includes(ql) || b.type.toLowerCase().includes(ql) || b.rating.toLowerCase().includes(ql))
      ),
    [bondType, ql]
  );

  const filteredComms = useMemo(
    () =>
      COMMODITIES_AND_FX.filter(
        (c) =>
          (commSeg === "ALL" || c.segment === commSeg) &&
          (!ql || c.symbol.toLowerCase().includes(ql) || c.name.toLowerCase().includes(ql))
      ),
    [commSeg, ql]
  );

  const bestAaa = Math.max(...BONDS_AND_SGB.filter((b) => b.type === "Corporate AAA").map((b) => b.ytmPct));
  const openIpoCount = IPO_CALENDAR.filter((i) => i.status === "OPEN").length;
  const gsecRef = BONDS_AND_SGB.find((b) => b.type === "G-Sec")?.ytmPct ?? 6.84;

  // Simple post-tax yield estimator vs SGB tax-free maturity
  const postTaxRate = bestAaa * (1 - taxSlab / 100);
  const bondFuture = bondAmt * Math.pow(1 + postTaxRate / 100, bondYrs);

  const exportCsv = (rows: string[][], filename: string) => {
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      {/* Header */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Landmark className="h-4 w-4 text-warning" />
            <h2 className="text-base font-bold tracking-tight text-fg">IPOs, Bonds, SGBs, Commodities &amp; FX</h2>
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
              aria-pressed={tab === k}
              onClick={() => setTab(k)}
              className={`rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === k ? "bg-elevated text-profit shadow-sm" : "text-fg-muted hover:text-fg"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">Open IPOs</div><div className="mt-0.5 font-mono text-lg font-bold text-profit">{openIpoCount}</div></div>
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">Top AAA Bond YTM</div><div className="mt-0.5 font-mono text-lg font-bold text-buy">{bestAaa.toFixed(2)}%</div></div>
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">10Y G-Sec Ref</div><div className="mt-0.5 font-mono text-lg font-bold text-fg">{gsecRef.toFixed(2)}%</div></div>
        <div className="ob-kpi-tile"><div className="text-[10.5px] text-fg-muted">MCX &amp; CDS Contracts</div><div className="mt-0.5 font-mono text-lg font-bold text-warning">{COMMODITIES_AND_FX.length}</div></div>
      </div>

      {/* Shared Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex w-full max-w-xs items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${tab === "ipo" ? "IPOs" : tab === "bonds" ? "bonds, rating" : "gold, crude, USDINR"}…`}
            className="h-8 w-full rounded-lg border border-border-input bg-surface pl-8 pr-2.5 text-xs text-fg outline-none focus:border-buy"
          />
        </div>

        {tab === "ipo" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-lg border border-border-subtle bg-canvas p-0.5">
              {(["ALL", "OPEN", "UPCOMING", "LISTED"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setIpoStatus(s)} className={`rounded-md px-2 py-1 text-[10.5px] font-medium ${ipoStatus === s ? "bg-elevated text-profit" : "text-fg-muted hover:text-fg"}`}>{s}</button>
              ))}
            </div>
            <select value={ipoBoard} onChange={(e) => setIpoBoard(e.target.value as "ALL" | IpoItem["board"])} aria-label="Filter IPO board" className="h-8 rounded-lg border border-border-input bg-surface px-2 text-[11px] text-fg">
              <option value="ALL">All Boards</option>
              <option value="Mainboard">Mainboard</option>
              <option value="SME">SME</option>
            </select>
            <label className="flex items-center gap-1.5 text-[11px] text-fg-secondary">
              Lots:
              <input type="number" min={1} max={15} value={ipoLots} onChange={(e) => setIpoLots(Math.max(1, Math.min(15, Number(e.target.value) || 1)))} className="h-8 w-14 rounded-lg border border-border-input bg-surface px-2 font-mono text-xs text-fg" />
            </label>
          </div>
        )}

        {tab === "bonds" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-lg border border-border-subtle bg-canvas p-0.5">
              {(["ALL", "T-Bill", "G-Sec", "SGB", "Corporate AAA"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setBondType(t)} className={`rounded-md px-2 py-1 text-[10.5px] font-medium ${bondType === t ? "bg-elevated text-buy" : "text-fg-muted hover:text-fg"}`}>{t}</button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  [["Name", "Type", "Coupon%", "YTM%", "Maturity", "Rating", "MinInvest"], ...filteredBonds.map((b) => [b.name, b.type, String(b.couponPct), String(b.ytmPct), b.maturity, b.rating, b.minInvest])],
                  "blockdesk-bonds.csv"
                )
              }
              className="flex h-8 items-center gap-1 rounded-lg border border-border-input bg-canvas px-2.5 text-[11px] text-fg-secondary hover:text-fg"
            >
              <Download className="h-3.5 w-3.5" />CSV
            </button>
          </div>
        )}

        {tab === "commodities" && (
          <div className="flex items-center gap-2">
            <div className="flex gap-1 rounded-lg border border-border-subtle bg-canvas p-0.5">
              {(["ALL", "MCX Commodity", "Currency CDS"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setCommSeg(s)} className={`rounded-md px-2 py-1 text-[10.5px] font-medium ${commSeg === s ? "bg-elevated text-warning" : "text-fg-muted hover:text-fg"}`}>{s}</button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                exportCsv(
                  [["Symbol", "Name", "Segment", "Price", "Chg%", "LotSize", "Expiry", "MarginProxy"], ...filteredComms.map((c) => [c.symbol, c.name, c.segment, c.price, String(c.chgPct), c.lotSize, c.expiry, c.marginProxy])],
                  "blockdesk-commodities-fx.csv"
                )
              }
              className="flex h-8 items-center gap-1 rounded-lg border border-border-input bg-canvas px-2.5 text-[11px] text-fg-secondary hover:text-fg"
            >
              <Download className="h-3.5 w-3.5" />CSV
            </button>
          </div>
        )}
      </div>

      {/* IPO Grid */}
      {tab === "ipo" && (
        filteredIpos.length === 0 ? (
          <div className="ob-card p-6 text-center text-fg-muted">No IPOs match your filter. <button type="button" onClick={() => { setQuery(""); setIpoStatus("ALL"); setIpoBoard("ALL"); }} className="text-buy underline">Reset</button></div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredIpos.map((ipo) => {
              const upper = parseUpperBand(ipo.priceBand);
              const reqCap = upper * ipo.lotSize * ipoLots;
              return (
                <div key={ipo.name} className="ob-card ob-card-hover p-4">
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
                    <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">Subscription</div><div className="font-semibold text-buy">{ipo.subTimes}</div></div>
                    <div className="ob-kpi-tile p-2"><div className="text-[9.5px] text-fg-muted">Issue Size</div><div className="font-semibold text-fg">₹{ipo.issueSizeCr} Cr</div></div>
                  </div>
                  <div className="mt-3 flex justify-between border-t border-border-subtle pt-2 text-[11px] text-fg-muted">
                    <span>Lot: <strong className="font-mono text-fg">{ipo.lotSize} sh</strong></span>
                    <span>{ipoLots} lot req: <strong className="font-mono text-fg">₹{reqCap.toLocaleString("en-IN")}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Bonds Tab with Post-Tax Estimator */}
      {tab === "bonds" && (
        <div className="space-y-4">
          <div className="ob-card grid grid-cols-1 gap-4 p-4 md:grid-cols-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-fg"><Calculator className="h-4 w-4 text-buy" />Post-Tax AAA Yield Estimator</div>
            <label className="flex flex-col gap-1 text-[10.5px] text-fg-muted">Amount (₹)<input type="number" min={10000} step={10000} value={bondAmt} onChange={(e) => setBondAmt(Math.max(10000, Number(e.target.value) || 10000))} className="h-8 rounded-lg border border-border-input bg-canvas px-2 font-mono text-xs text-fg" /></label>
            <label className="flex flex-col gap-1 text-[10.5px] text-fg-muted">Years / Tax Slab
              <div className="flex gap-1.5">
                <input type="number" min={1} max={20} value={bondYrs} onChange={(e) => setBondYrs(Math.max(1, Number(e.target.value) || 1))} className="h-8 w-16 rounded-lg border border-border-input bg-canvas px-2 font-mono text-xs text-fg" />
                <select value={taxSlab} onChange={(e) => setTaxSlab(Number(e.target.value))} aria-label="Income tax slab" className="h-8 flex-1 rounded-lg border border-border-input bg-canvas px-2 font-mono text-xs text-fg">
                  <option value={0}>0% slab</option>
                  <option value={20}>20% slab</option>
                  <option value={30}>30% slab</option>
                </select>
              </div>
            </label>
            <div className="ob-kpi-tile flex flex-col justify-center">
              <div className="text-[10px] text-fg-muted">Net {postTaxRate.toFixed(2)}% p.a. Maturity</div>
              <div className="font-mono text-base font-bold text-profit">₹{Math.round(bondFuture).toLocaleString("en-IN")}</div>
            </div>
          </div>

          <div className="ob-card overflow-x-auto p-4">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead className="border-b border-border-subtle text-[10.5px] uppercase text-fg-muted">
                <tr>
                  <th className="py-2 pr-3 font-sans">Instrument</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3 text-right">Coupon</th>
                  <th className="py-2 pr-3 text-right">YTM</th>
                  <th className="py-2 pr-3">Maturity</th>
                  <th className="py-2 pr-3">Rating</th>
                  <th className="py-2 pr-3">Payout</th>
                  <th className="py-2 text-right">Min Invest</th>
                </tr>
              </thead>
              <tbody>
                {filteredBonds.map((b) => (
                  <tr key={b.name} className="border-b border-border-subtle/50 hover:bg-elevated/40">
                    <td className="py-2.5 pr-3 font-sans font-semibold text-fg">{b.name}</td>
                    <td className="py-2.5 pr-3 text-buy">{b.type}</td>
                    <td className="py-2.5 pr-3 text-right text-fg-secondary">{b.couponPct > 0 ? `${b.couponPct.toFixed(2)}%` : "—"}</td>
                    <td className="py-2.5 pr-3 text-right font-bold text-profit">{b.ytmPct.toFixed(2)}%</td>
                    <td className="py-2.5 pr-3 text-fg-secondary">{b.maturity}</td>
                    <td className="py-2.5 pr-3 text-fg-secondary">{b.rating}</td>
                    <td className="py-2.5 pr-3 font-sans text-fg-muted">{b.payout}</td>
                    <td className="py-2.5 text-right text-fg">{b.minInvest}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Commodities & FX Grid */}
      {tab === "commodities" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredComms.map((c) => (
            <div key={c.symbol} className="ob-card ob-card-hover p-4">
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
              <div className="mt-3 flex justify-between border-t border-border-subtle pt-2 font-mono text-[10.5px] text-fg-muted">
                <span>Lot: <strong className="text-fg">{c.lotSize}</strong></span>
                <span>Margin: <strong className="text-warning">{c.marginProxy}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-center text-[10.5px] text-fg-muted">
        Indicative catalog for research only — apply/bid for IPOs, G-Secs, SGBs &amp; MCX futures directly through your SEBI-registered broker (Zerodha, Groww, Upstox, etc.).
      </p>
    </div>
  );
}
