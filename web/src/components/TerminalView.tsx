"use client";

import { useState } from "react";
import { ArrowUpRight, LineChart, ShieldAlert, X } from "lucide-react";
import type { SortMode, StockFlowRow, UniversePayload } from "@/lib/universe";

interface Props {
  data: UniversePayload | null;
  activeSector: string;
  onSelectSector: (sector: string) => void;
  sortMode: SortMode;
  sideFilter: "all" | "bull" | "bear";
  onOpenChart: (symbol: string) => void;
  onOpenRisk: () => void;
}

function ConfluencePips({ agree, isBull }: { agree: number; isBull: boolean }) {
  return (
    <div className="flex items-center gap-[3px]" title={`${agree}/5 confluence signals`}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className={`h-[5px] w-[5px] rounded-full ${
            idx < agree ? (isBull ? "bg-profit" : "bg-loss") : "bg-fg-muted/25"
          }`}
        />
      ))}
    </div>
  );
}

function ObSparkline({ row, height = 58 }: { row: StockFlowRow; height?: number }) {
  const isBull = row.side !== "BEAR";
  const stroke = isBull ? "var(--profit)" : "var(--loss)";
  const vals = [...row.spark, row.obBot, row.obTop, row.s1, row.r1];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1e-6, max - min);
  const w = 160;
  const toY = (v: number) => height - 4 - ((v - min) / span) * (height - 8);
  const toX = (i: number) => (i / Math.max(1, row.spark.length - 1)) * w;
  const pts = row.spark.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");
  const yTop = Math.min(toY(row.obTop), toY(row.obBot));
  const yBot = Math.max(toY(row.obTop), toY(row.obBot));
  const obH = Math.max(4, yBot - yTop);

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-full w-full overflow-visible">
      <rect
        x={0}
        y={yTop}
        width={w}
        height={obH}
        fill={isBull ? "rgba(40,217,154,0.16)" : "rgba(239,91,103,0.16)"}
        stroke={isBull ? "rgba(40,217,154,0.5)" : "rgba(239,91,103,0.5)"}
        strokeWidth="0.8"
      />
      <line x1={0} y1={toY(row.vwap)} x2={w} y2={toY(row.vwap)} stroke="rgba(234,179,8,0.45)" strokeDasharray="3 2" strokeWidth="0.8" />
      <polyline points={pts} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={toX(row.spark.length - 1)} cy={toY(row.ltp)} r="2.5" fill={stroke} />
    </svg>
  );
}

function BreadthFan({ data }: { data: UniversePayload }) {
  const bullRows = [...data.heroBull, ...data.mosaicBull].slice(0, 14);
  const bearRows = [...data.heroBear, ...data.mosaicBear].slice(0, 14);
  const w = 240;
  const h = 230;
  const midY = h / 2;
  const maxAbs = 7;
  const toY = (pct: number) => midY - (Math.max(-maxAbs, Math.min(maxAbs, pct)) / maxAbs) * (midY - 12);
  const toPath = (spark: number[]) =>
    spark
      .map((v, i) => {
        const pct = ((v - spark[0]) / Math.max(1e-6, spark[0])) * 100;
        const x = (i / Math.max(1, spark.length - 1)) * w;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${toY(pct).toFixed(1)}`;
      })
      .join(" ");

  return (
    <div className="relative h-56 w-full overflow-hidden border-b border-border-subtle bg-canvas px-2 pt-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" preserveAspectRatio="none">
        <line x1={0} y1={midY} x2={w} y2={midY} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1={0} y1={midY * 0.5} x2={w} y2={midY * 0.5} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
        <line x1={0} y1={midY * 1.5} x2={w} y2={midY * 1.5} stroke="rgba(255,255,255,0.04)" strokeDasharray="3 3" />
        {bullRows.map((r, i) => (
          <path key={r.symbol} d={toPath(r.spark)} fill="none" stroke="var(--profit)" strokeOpacity={i === 0 ? 0.95 : 0.18} strokeWidth={i === 0 ? 1.8 : 0.9} />
        ))}
        {bearRows.map((r, i) => (
          <path key={r.symbol} d={toPath(r.spark)} fill="none" stroke="var(--loss)" strokeOpacity={i === 0 ? 0.95 : 0.18} strokeWidth={i === 0 ? 1.8 : 0.9} />
        ))}
      </svg>
      <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-end gap-0.5 font-mono text-[10px]">
        <span className="text-profit font-semibold tabular-nums">▲ BULL {data.bullCount}</span>
        <span className="text-loss font-semibold tabular-nums">▼ BEAR {data.bearCount}</span>
      </div>
    </div>
  );
}

export function TerminalView({
  data,
  activeSector,
  onSelectSector,
  sortMode,
  sideFilter,
  onOpenChart,
  onOpenRisk,
}: Props) {
  const [selected, setSelected] = useState<StockFlowRow | null>(null);

  if (!data) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas font-mono text-xs text-fg-muted">
        LOADING MULTI-MARKET ORDER-FLOW UNIVERSE…
      </div>
    );
  }

  const showBull = sideFilter === "all" || sideFilter === "bull";
  const showBear = sideFilter === "all" || sideFilter === "bear";

  const renderTile = (row: StockFlowRow) => {
    const isBull = row.side === "BULL";
    const ringVal = sortMode === "SETUP_SCORE" ? row.setupScore : row.strengthScore;
    return (
      <button
        key={row.symbol}
        type="button"
        onClick={() => setSelected(row)}
        className={`group flex flex-col justify-between border p-2 text-left transition-colors ${
          selected?.symbol === row.symbol
            ? isBull
              ? "border-profit/70 bg-profit/10"
              : "border-loss/70 bg-loss/10"
            : "border-border-subtle bg-surface hover:border-border-input hover:bg-elevated"
        }`}
      >
        <div className="flex items-start justify-between gap-1">
          <span className="truncate font-mono text-[11px] font-semibold tracking-tight text-fg">
            {row.ticker}
          </span>
          <span className="shrink-0 border border-border-subtle bg-canvas px-1 font-mono text-[9px] tabular-nums text-fg-muted">
            {String(row.rankSide).padStart(2, "0")}
          </span>
        </div>

        <div className="my-1 flex items-baseline justify-between gap-1">
          <span className={`font-mono text-[11px] font-medium tabular-nums ${isBull ? "text-profit" : "text-loss"}`}>
            {isBull ? "+" : ""}
            {row.chgPct.toFixed(2)}%
          </span>
          <span className="font-mono text-[9px] tabular-nums text-fg-muted">{ringVal}</span>
        </div>

        <div className="flex items-center justify-between gap-1">
          <ConfluencePips agree={row.agree} isBull={isBull} />
          <span className="truncate font-mono text-[8px] uppercase text-fg-muted">
            {row.obStatus === "IN_ZONE" ? "IN OB" : row.sector}
          </span>
        </div>
      </button>
    );
  };

  const renderHeroCard = (row: StockFlowRow) => {
    const isBull = row.side === "BULL";
    const ringVal = sortMode === "SETUP_SCORE" ? row.setupScore : row.strengthScore;
    return (
      <button
        key={row.symbol}
        type="button"
        onClick={() => setSelected(row)}
        className={`flex flex-col gap-2 border p-2.5 text-left transition-colors ${
          isBull
            ? "border-profit/30 bg-profit/[0.04] hover:border-profit/65 hover:bg-profit/[0.08]"
            : "border-loss/30 bg-loss/[0.04] hover:border-loss/65 hover:bg-loss/[0.08]"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate font-mono text-sm font-bold tracking-tight text-fg">{row.ticker}</span>
              <span className={`border px-1 py-0.5 font-mono text-[8px] font-semibold uppercase ${
                isBull ? "border-profit/40 bg-profit/10 text-profit" : "border-loss/40 bg-loss/10 text-loss"
              }`}>
                {row.buildup.split(" ")[0]}
              </span>
            </div>
            <div className="truncate font-mono text-[10px] text-fg-muted">
              {row.sector} · {row.market.toUpperCase()} · {row.agree}/5
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className={`font-mono text-sm font-bold tabular-nums ${isBull ? "text-profit" : "text-loss"}`}>
              {isBull ? "+" : ""}
              {row.chgPct.toFixed(2)}%
            </span>
            <span className="font-mono text-[10px] tabular-nums text-fg-secondary">
              {row.currency}
              {row.ltp.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_76px] items-center gap-2">
          <div className="h-[54px] rounded-sm border border-border-subtle bg-canvas/80 p-1">
            <ObSparkline row={row} height={46} />
          </div>
          <div className="flex flex-col justify-between gap-0.5 font-mono text-[9px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-fg-muted">R1</span>
              <span className="text-profit">{row.r1.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">Z</span>
              <span className="text-warning">{((row.obBot + row.obTop) / 2).toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">S1</span>
              <span className="text-loss">{row.s1.toFixed(1)}</span>
            </div>
            <div className="flex justify-between border-t border-border-subtle pt-0.5">
              <span className="text-fg-muted">R:R</span>
              <span className="font-semibold text-fg">1:{row.rr.toFixed(1)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[9px] text-fg-muted">
          <div className="flex items-center gap-2">
            <ConfluencePips agree={row.agree} isBull={isBull} />
            <span>Score {ringVal}</span>
          </div>
          <span>
            OB {row.currency}
            {row.obBot.toFixed(0)}–{row.obTop.toFixed(0)}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-canvas">
      {/* LEFT: Breadth Fan & Sector Heat List */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border-subtle bg-surface lg:flex">
        <div className="flex items-center justify-between border-b border-border-subtle px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
          <span>Breadth Momentum</span>
          <span className="tabular-nums text-fg-secondary">{data.totalCount}</span>
        </div>
        <BreadthFan data={data} />
        <div className="border-b border-border-subtle px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
          Sectors (Click to Filter)
        </div>
        <div className="flex-1 overflow-y-auto">
          <button
            type="button"
            onClick={() => onSelectSector("all")}
            className={`flex w-full items-center justify-between border-b border-border-subtle px-3 py-1.5 font-mono text-[11px] ${
              activeSector === "all" ? "bg-elevated text-fg" : "text-fg-secondary hover:bg-elevated/50"
            }`}
          >
            <span>All Sectors</span>
            <span className="tabular-nums text-fg-muted">{data.totalCount}</span>
          </button>
          {data.sectors.map((s) => (
            <button
              key={s.sector}
              type="button"
              onClick={() => onSelectSector(s.sector)}
              className={`flex w-full items-center justify-between border-b border-border-subtle px-3 py-1.5 font-mono text-[11px] ${
                activeSector === s.sector ? "bg-elevated text-fg" : "text-fg-secondary hover:bg-elevated/50"
              }`}
            >
              <span className="truncate">{s.sector}</span>
              <span className={`tabular-nums ${s.avgChgPct >= 0 ? "text-profit" : "text-loss"}`}>
                {s.avgChgPct >= 0 ? "+" : ""}
                {s.avgChgPct.toFixed(2)}%
              </span>
            </button>
          ))}
        </div>
      </aside>

      {/* CENTER: Dense Bullish & Bearish Mosaic */}
      <section className="flex min-w-0 flex-1 flex-col overflow-y-auto border-r border-border-subtle bg-canvas p-2.5">
        {showBull && (
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className="text-profit font-semibold">▲ Bullish Order-Flow Mosaic ({data.mosaicBull.length})</span>
              <span className="text-fg-muted">Click any tile for Inspector</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {data.mosaicBull.map(renderTile)}
            </div>
          </div>
        )}

        {showBear && (
          <div>
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className="text-loss font-semibold">▼ Bearish Order-Flow Mosaic ({data.mosaicBear.length})</span>
              <span className="text-fg-muted">Sorted by {sortMode.replace("_", " ")}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {data.mosaicBear.map(renderTile)}
            </div>
          </div>
        )}
      </section>

      {/* RIGHT: Top 3 Bullish & Top 3 Bearish Hero OB Cards */}
      <aside className="hidden w-[330px] shrink-0 flex-col gap-2 overflow-y-auto bg-surface p-2.5 md:flex">
        {showBull && (
          <>
            <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-profit">
              <span>Top 3 Bullish Setups</span>
              <span className="text-fg-muted">max 2/sector</span>
            </div>
            <div className="flex flex-col gap-2">{data.heroBull.map(renderHeroCard)}</div>
          </>
        )}
        {showBear && (
          <>
            <div className="mt-1 flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-wider text-loss">
              <span>Top 3 Bearish Setups</span>
              <span className="text-fg-muted">max 2/sector</span>
            </div>
            <div className="flex flex-col gap-2">{data.heroBear.map(renderHeroCard)}</div>
          </>
        )}
      </aside>

      {/* Rich Click Inspector Drawer (NO Buy/Sell execution buttons) */}
      {selected && (
        <div className="fixed bottom-8 right-4 z-40 w-[360px] max-w-[calc(100vw-2rem)] border border-border-input bg-surface p-3.5 shadow-2xl">
          <div className="mb-2 flex items-start justify-between border-b border-border-subtle pb-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold text-fg">{selected.ticker}</span>
                <span className={`font-mono text-xs font-semibold tabular-nums ${selected.side === "BULL" ? "text-profit" : "text-loss"}`}>
                  {selected.side === "BULL" ? "+" : ""}
                  {selected.chgPct.toFixed(2)}%
                </span>
              </div>
              <div className="font-mono text-[10px] text-fg-muted">
                {selected.name} · {selected.sector} · p{selected.rankPct} (#{selected.rankSide})
              </div>
            </div>
            <button type="button" onClick={() => setSelected(null)} className="text-fg-muted hover:text-fg">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-2.5 h-24 rounded-sm border border-border-subtle bg-canvas p-1.5">
            <ObSparkline row={selected} height={82} />
          </div>

          <div className="mb-2.5 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-fg-muted">LTP</span>
              <span className="text-fg">{selected.currency}{selected.ltp.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">VWAP</span>
              <span className={selected.signals.vwap ? "text-profit" : "text-loss"}>{selected.vwap.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">POC</span>
              <span className={selected.signals.poc ? "text-profit" : "text-loss"}>{selected.poc.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">Buy%</span>
              <span className={selected.signals.buy ? "text-profit" : "text-loss"}>{selected.buyPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">CVD</span>
              <span className={selected.signals.cvd ? "text-profit" : "text-loss"}>{selected.cvdCr > 0 ? "+" : ""}{selected.cvdCr} Cr</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">Book Imb</span>
              <span className={selected.signals.imb ? "text-profit" : "text-loss"}>{selected.imbPct > 0 ? "+" : ""}{selected.imbPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">OB Zone</span>
              <span className="text-warning">{selected.obBot.toFixed(1)}–{selected.obTop.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">R:R</span>
              <span className="font-semibold text-fg">1:{selected.rr.toFixed(1)}</span>
            </div>
          </div>

          <div className="mb-2 flex items-center justify-between border border-border-subtle bg-canvas px-2 py-1 font-mono text-[10px]">
            <span className="text-fg-muted">CONFLUENCE {selected.agree}/5 · {selected.buildup}</span>
            <ConfluencePips agree={selected.agree} isBull={selected.side === "BULL"} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenChart(selected.symbol);
                setSelected(null);
              }}
              className="flex items-center justify-center gap-1.5 border border-border-input bg-elevated py-1.5 font-mono text-[11px] font-semibold text-fg hover:bg-muted"
            >
              <LineChart className="h-3.5 w-3.5" />
              Open Full Chart
              <ArrowUpRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenRisk();
                setSelected(null);
              }}
              className="flex items-center justify-center gap-1.5 border border-warning/40 bg-warning/10 py-1.5 font-mono text-[11px] font-semibold text-warning hover:bg-warning/20"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Size w/ Risk Meter
            </button>
          </div>
          <div className="mt-1.5 text-center font-mono text-[9px] text-fg-muted">
            Helper only — no order execution buttons. Execute in your broker (e.g. Zerodha Kite).
          </div>
        </div>
      )}
    </div>
  );
}
