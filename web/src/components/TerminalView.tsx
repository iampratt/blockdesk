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
          className={`h-[5px] w-[5px] rounded-full transition-colors ${
            idx < agree ? (isBull ? "bg-profit" : "bg-loss") : "bg-fg-muted/25"
          }`}
        />
      ))}
    </div>
  );
}

function ScoreRing({ value, isBull }: { value: number; isBull: boolean }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const offset = c * (1 - pct);
  const stroke = isBull ? "var(--profit)" : "var(--loss)";
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
      <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="2.5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-bold tabular-nums text-fg">{value}</span>
    </div>
  );
}

function VolumeProfileMini({ row }: { row: StockFlowRow }) {
  const isBull = row.side !== "BEAR";
  const color = isBull ? "var(--profit)" : "var(--loss)";
  const bars = [0.35, 0.55, 0.9, 0.72, 0.44, 0.62, 0.3];
  return (
    <div className="flex h-6 flex-col justify-between gap-[1px] opacity-65">
      {bars.map((w, i) => {
        const seed = ((row.ticker.charCodeAt(i % row.ticker.length) + i * 17) % 100) / 100;
        const widthPct = Math.round((0.25 + (w * 0.55 + seed * 0.2)) * 100);
        return (
          <div key={i} className="h-[2px] w-full overflow-hidden rounded-full bg-fg-muted/10">
            <div
              className="h-full rounded-full"
              style={{ width: `${widthPct}%`, backgroundColor: color, opacity: i === 2 ? 0.9 : 0.4 }}
            />
          </div>
        );
      })}
    </div>
  );
}

function ObSparkline({ row, height = 58, showLabels = false }: { row: StockFlowRow; height?: number; showLabels?: boolean }) {
  const isBull = row.side !== "BEAR";
  const stroke = isBull ? "var(--profit)" : "var(--loss)";
  const vals = [...row.spark, row.obBot, row.obTop, row.s1, row.r1];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1e-6, max - min);
  const w = 180;
  const toY = (v: number) => height - 5 - ((v - min) / span) * (height - 10);
  const toX = (i: number) => (i / Math.max(1, row.spark.length - 1)) * w;
  const pts = row.spark.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");
  const areaPts = `0,${height} ${pts} ${w},${height}`;
  const yTop = Math.min(toY(row.obTop), toY(row.obBot));
  const yBot = Math.max(toY(row.obTop), toY(row.obBot));
  const obH = Math.max(5, yBot - yTop);
  const gradId = `sp-${row.ticker.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-full w-full overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.24" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {/* Shaded Order Block Zone */}
      <rect
        x={0}
        y={yTop}
        width={w}
        height={obH}
        fill={isBull ? "rgba(40,224,155,0.16)" : "rgba(242,85,102,0.16)"}
        stroke={isBull ? "rgba(40,224,155,0.55)" : "rgba(242,85,102,0.55)"}
        strokeWidth="0.9"
      />
      {showLabels && (
        <text x={3} y={Math.max(8, yTop + obH / 2 + 2.5)} fill={stroke} fontSize="6.5" fontFamily="JetBrains Mono, monospace">
          OB
        </text>
      )}
      <line x1={0} y1={toY(row.vwap)} x2={w} y2={toY(row.vwap)} stroke="rgba(234,179,8,0.5)" strokeDasharray="3 2" strokeWidth="0.8" />
      <polygon points={areaPts} fill={`url(#${gradId})`} />
      <polyline
        points={pts}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        className="animate-draw-curve"
      />
      <circle cx={toX(row.spark.length - 1)} cy={toY(row.ltp)} r="2.8" fill={stroke} />
    </svg>
  );
}

function BreadthFan({ data }: { data: UniversePayload }) {
  const bullRows = [...data.heroBull, ...data.mosaicBull].slice(0, 18);
  const bearRows = [...data.heroBear, ...data.mosaicBear].slice(0, 18);
  const w = 260;
  const h = 340;
  const midY = h / 2;
  const maxAbs = 7.5;
  const toY = (pct: number) => midY - (Math.max(-maxAbs, Math.min(maxAbs, pct)) / maxAbs) * (midY - 16);
  const toPath = (spark: number[]) =>
    spark
      .map((v, i) => {
        const pct = ((v - spark[0]) / Math.max(1e-6, spark[0])) * 100;
        const x = (i / Math.max(1, spark.length - 1)) * w;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${toY(pct).toFixed(1)}`;
      })
      .join(" ");

  const leadBull = bullRows[0];
  const leadBear = bearRows[0];

  return (
    <div className="relative h-[300px] w-full overflow-hidden border-b border-border-subtle bg-canvas/80 px-2 pt-2">
      {/* Subtle animated scanner beam */}
      <div className="animate-scan-beam pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-fg/10 to-transparent" />

      <svg viewBox={`0 0 ${w} ${h}`} className="relative z-10 h-full w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="fanBullFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--profit)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--profit)" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="fanBearFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--loss)" stopOpacity="0.01" />
            <stop offset="100%" stopColor="var(--loss)" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <line x1={0} y1={midY} x2={w} y2={midY} stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        <line x1={0} y1={toY(4)} x2={w} y2={toY(4)} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
        <line x1={0} y1={toY(-4)} x2={w} y2={toY(-4)} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
        <text x={2} y={toY(4) - 3} fill="rgba(255,255,255,0.28)" fontSize="8" fontFamily="JetBrains Mono, monospace">+4%</text>
        <text x={2} y={midY - 3} fill="rgba(255,255,255,0.32)" fontSize="8" fontFamily="JetBrains Mono, monospace">0%</text>
        <text x={2} y={toY(-4) - 3} fill="rgba(255,255,255,0.28)" fontSize="8" fontFamily="JetBrains Mono, monospace">-4%</text>

        {bullRows.map((r, i) => (
          <path
            key={r.symbol}
            d={toPath(r.spark)}
            fill="none"
            stroke="var(--profit)"
            strokeOpacity={i === 0 ? 1 : 0.17}
            strokeWidth={i === 0 ? 2.1 : 0.9}
            className={i < 3 ? "animate-draw-curve" : undefined}
          />
        ))}
        {bearRows.map((r, i) => (
          <path
            key={r.symbol}
            d={toPath(r.spark)}
            fill="none"
            stroke="var(--loss)"
            strokeOpacity={i === 0 ? 1 : 0.17}
            strokeWidth={i === 0 ? 2.1 : 0.9}
            className={i < 3 ? "animate-draw-curve" : undefined}
          />
        ))}

        {/* Dashed connector lines projecting momentum */}
        {leadBull && (
          <line
            x1={w - 28}
            y1={toY(leadBull.chgPct)}
            x2={w}
            y2={toY(leadBull.chgPct)}
            stroke="var(--profit)"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            className="animate-flow-dash"
          />
        )}
        {leadBear && (
          <line
            x1={w - 28}
            y1={toY(leadBear.chgPct)}
            x2={w}
            y2={toY(leadBear.chgPct)}
            stroke="var(--loss)"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            className="animate-flow-dash"
          />
        )}
      </svg>

      {/* Top/Bottom Breadth Counters */}
      <div className="pointer-events-none absolute right-2 top-2 z-20 flex flex-col items-end">
        <span className="font-mono text-[9px] uppercase tracking-wider text-profit/80">▲ Bullish</span>
        <span className="font-mono text-2xl font-bold leading-none tabular-nums text-profit">{data.bullCount}</span>
      </div>
      <div className="pointer-events-none absolute bottom-2 right-2 z-20 flex flex-col items-end">
        <span className="font-mono text-2xl font-bold leading-none tabular-nums text-loss">{data.bearCount}</span>
        <span className="font-mono text-[9px] uppercase tracking-wider text-loss/80">▼ Bearish</span>
      </div>

      {/* Leader Badges */}
      {leadBull && (
        <div className="pointer-events-none absolute left-2 top-2 z-20 border border-profit/30 bg-profit/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-profit backdrop-blur-sm">
          {leadBull.ticker} +{leadBull.chgPct.toFixed(1)}%
        </div>
      )}
      {leadBear && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-20 border border-loss/30 bg-loss/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-loss backdrop-blur-sm">
          {leadBear.ticker} {leadBear.chgPct.toFixed(1)}%
        </div>
      )}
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
  const [hovered, setHovered] = useState<StockFlowRow | null>(null);
  const activeInspector = selected ?? hovered;

  if (!data) {
    return (
      <div className="ob-ambient-bg flex h-full items-center justify-center bg-canvas font-mono text-xs text-fg-muted">
        <span className="animate-pulse">FETCHING LIVE MULTI-MARKET ORDER-FLOW UNIVERSE…</span>
      </div>
    );
  }

  const showBull = sideFilter === "all" || sideFilter === "bull";
  const showBear = sideFilter === "all" || sideFilter === "bear";

  const renderTile = (row: StockFlowRow, idx: number) => {
    const isBull = row.side === "BULL";
    const intensity = Math.min(0.19, 0.03 + (Math.abs(row.chgPct) / 6.5) * 0.16);
    const ringVal = sortMode === "SETUP_SCORE" ? row.setupScore : row.strengthScore;
    const isActive = activeInspector?.symbol === row.symbol;
    return (
      <button
        key={row.symbol}
        type="button"
        onClick={() => setSelected(row)}
        onMouseEnter={() => !selected && setHovered(row)}
        onMouseLeave={() => setHovered(null)}
        style={{
          animationDelay: `${Math.min(idx * 8, 120)}ms`,
          backgroundColor: isBull
            ? `rgba(40, 224, 155, ${intensity.toFixed(3)})`
            : `rgba(242, 85, 102, ${intensity.toFixed(3)})`,
        }}
        className={`animate-tile-in group flex flex-col justify-between border p-2 text-left transition-all duration-150 ${
          isActive
            ? isBull
              ? "border-profit shadow-[0_0_0_1px_var(--profit)]"
              : "border-loss shadow-[0_0_0_1px_var(--loss)]"
            : isBull
            ? "border-profit/20 hover:border-profit/65"
            : "border-loss/20 hover:border-loss/65"
        }`}
      >
        <div className="flex items-start justify-between gap-1">
          <span className="truncate font-mono text-[11px] font-bold tracking-tight text-fg">
            {row.ticker}
          </span>
          <span className="shrink-0 border border-border-subtle bg-canvas/80 px-1 font-mono text-[9px] tabular-nums text-fg-secondary">
            {String(row.rankSide).padStart(2, "0")}
          </span>
        </div>

        <div className="my-1 grid grid-cols-[1fr_28px] items-center gap-1.5">
          <div>
            <div className={`font-mono text-[11px] font-semibold tabular-nums ${isBull ? "text-profit" : "text-loss"}`}>
              {isBull ? "+" : ""}
              {row.chgPct.toFixed(2)}%
            </div>
            <div className="truncate font-mono text-[8px] uppercase text-fg-muted">
              {row.buildup.split(" ")[0]} · {ringVal}
            </div>
          </div>
          <VolumeProfileMini row={row} />
        </div>

        <div className="flex items-center justify-between gap-1 border-t border-white/5 pt-1">
          <ConfluencePips agree={row.agree} isBull={isBull} />
          <span className="truncate font-mono text-[8px] uppercase text-fg-secondary">
            {row.obStatus === "IN_ZONE" ? "IN OB" : row.sector}
          </span>
        </div>
      </button>
    );
  };

  const renderHeroCard = (row: StockFlowRow, idx: number) => {
    const isBull = row.side === "BULL";
    const ringVal = sortMode === "SETUP_SCORE" ? row.setupScore : row.strengthScore;
    const mono = row.ticker.slice(0, 2);
    return (
      <button
        key={row.symbol}
        type="button"
        onClick={() => setSelected(row)}
        onMouseEnter={() => !selected && setHovered(row)}
        onMouseLeave={() => setHovered(null)}
        style={{ animationDelay: `${idx * 60}ms` }}
        className={`animate-tile-in flex flex-col gap-2 border p-2.5 text-left transition-all duration-150 ${
          isBull
            ? "border-profit/35 bg-gradient-to-br from-profit/[0.11] via-surface to-surface hover:border-profit/80"
            : "border-loss/35 bg-gradient-to-br from-loss/[0.11] via-surface to-surface hover:border-loss/80"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center border font-mono text-[11px] font-bold ${
                isBull ? "border-profit/45 bg-profit/15 text-profit" : "border-loss/45 bg-loss/15 text-loss"
              }`}
            >
              {mono}
            </div>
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
                {row.sector} · {row.market.toUpperCase()} · {row.currency}{row.ltp.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className={`font-mono text-sm font-bold tabular-nums ${isBull ? "text-profit" : "text-loss"}`}>
                {isBull ? "+" : ""}
                {row.chgPct.toFixed(2)}%
              </div>
              <div className="font-mono text-[9px] tabular-nums text-fg-muted">1:{row.rr.toFixed(1)}</div>
            </div>
            <ScoreRing value={ringVal} isBull={isBull} />
          </div>
        </div>

        <div className="grid grid-cols-[1fr_78px] items-center gap-2">
          <div className="h-[58px] rounded-sm border border-border-subtle bg-canvas/90 p-1">
            <ObSparkline row={row} height={50} showLabels />
          </div>
          <div className="flex flex-col justify-between gap-0.5 font-mono text-[9px] tabular-nums">
            <div className="flex justify-between rounded-sm bg-profit/10 px-1 py-[1px]">
              <span className="text-fg-muted">R1</span>
              <span className="text-profit font-semibold">{row.r1.toFixed(1)}</span>
            </div>
            <div className="flex justify-between rounded-sm bg-warning/10 px-1 py-[1px]">
              <span className="text-fg-muted">Z</span>
              <span className="text-warning font-semibold">{((row.obBot + row.obTop) / 2).toFixed(1)}</span>
            </div>
            <div className="flex justify-between rounded-sm bg-loss/10 px-1 py-[1px]">
              <span className="text-fg-muted">S1</span>
              <span className="text-loss font-semibold">{row.s1.toFixed(1)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/5 pt-1.5 font-mono text-[9px] text-fg-muted">
          <div className="flex items-center gap-2">
            <ConfluencePips agree={row.agree} isBull={isBull} />
            <span>{row.agree}/5 CONF</span>
          </div>
          <span>
            OB {row.currency}
            {row.obBot.toFixed(0)}–{row.obTop.toFixed(0)}
          </span>
        </div>
      </button>
    );
  };

  const maxSectorAbs = Math.max(1, ...data.sectors.map((s) => Math.abs(s.avgChgPct)));

  return (
    <div className="ob-ambient-bg relative flex min-h-0 flex-1 overflow-hidden bg-canvas">
      {/* LEFT: Breadth Fan & Sector Heat Bars */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border-subtle bg-surface/90 lg:flex">
        <div className="flex items-center justify-between border-b border-border-subtle px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-fg-muted">
          <span>Breadth Flow Fan</span>
          <span className="tabular-nums text-fg-secondary">{data.totalCount} syms</span>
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
          {data.sectors.map((s) => {
            const barW = Math.round((Math.abs(s.avgChgPct) / maxSectorAbs) * 100);
            const up = s.avgChgPct >= 0;
            return (
              <button
                key={s.sector}
                type="button"
                onClick={() => onSelectSector(s.sector)}
                className={`relative flex w-full items-center justify-between overflow-hidden border-b border-border-subtle px-3 py-1.5 font-mono text-[11px] ${
                  activeSector === s.sector ? "bg-elevated text-fg" : "text-fg-secondary hover:bg-elevated/50"
                }`}
              >
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 opacity-15"
                  style={{ width: `${barW}%`, backgroundColor: up ? "var(--profit)" : "var(--loss)" }}
                />
                <span className="relative truncate">{s.sector}</span>
                <span className={`relative tabular-nums ${up ? "text-profit" : "text-loss"}`}>
                  {up ? "+" : ""}
                  {s.avgChgPct.toFixed(2)}%
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* CENTER: Dense Heat-Shaded Bullish & Bearish Mosaic */}
      <section className="flex min-w-0 flex-1 flex-col overflow-y-auto border-r border-border-subtle bg-transparent p-2.5">
        {showBull && (
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className="font-semibold text-profit">▲ Bullish Order-Flow Mosaic ({data.mosaicBull.length})</span>
              <span className="text-fg-muted">Hover to preview · Click to pin Inspector</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {data.mosaicBull.map(renderTile)}
            </div>
          </div>
        )}

        {showBear && (
          <div>
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
              <span className="font-semibold text-loss">▼ Bearish Order-Flow Mosaic ({data.mosaicBear.length})</span>
              <span className="text-fg-muted">Sorted by {sortMode.replace("_", " ")}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {data.mosaicBear.map(renderTile)}
            </div>
          </div>
        )}
      </section>

      {/* RIGHT: Top 3 Bullish & Top 3 Bearish Hero OB Cards */}
      <aside className="hidden w-[345px] shrink-0 flex-col gap-2 overflow-y-auto bg-surface/90 p-2.5 md:flex">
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

      {/* Glassmorphic Hover / Pinned Inspector Drawer (NO Buy/Sell buttons) */}
      {activeInspector && (
        <div
          className={`animate-inspector-in fixed bottom-8 right-4 z-40 w-[370px] max-w-[calc(100vw-2rem)] border border-border-input bg-surface/95 p-3.5 shadow-2xl backdrop-blur-md ${
            selected ? "" : "pointer-events-none"
          }`}
        >
          <div className="mb-2 flex items-start justify-between border-b border-border-subtle pb-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold text-fg">{activeInspector.ticker}</span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    activeInspector.side === "BULL" ? "text-profit" : "text-loss"
                  }`}
                >
                  {activeInspector.side === "BULL" ? "+" : ""}
                  {activeInspector.chgPct.toFixed(2)}%
                </span>
                {selected && (
                  <span className="border border-border-subtle px-1 font-mono text-[8px] uppercase text-fg-muted">
                    Pinned
                  </span>
                )}
              </div>
              <div className="font-mono text-[10px] text-fg-muted">
                {activeInspector.name} · {activeInspector.sector} · p{activeInspector.rankPct} (#{activeInspector.rankSide})
              </div>
            </div>
            {selected && (
              <button type="button" onClick={() => setSelected(null)} className="text-fg-muted hover:text-fg">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mb-2.5 h-24 rounded-sm border border-border-subtle bg-canvas p-1.5">
            <ObSparkline row={activeInspector} height={82} showLabels />
          </div>

          <div className="mb-2.5 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-fg-muted">LTP</span>
              <span className="text-fg">
                {activeInspector.currency}
                {activeInspector.ltp.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">VWAP</span>
              <span className={activeInspector.signals.vwap ? "text-profit" : "text-loss"}>
                {activeInspector.vwap.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">POC</span>
              <span className={activeInspector.signals.poc ? "text-profit" : "text-loss"}>
                {activeInspector.poc.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">Buy%</span>
              <span className={activeInspector.signals.buy ? "text-profit" : "text-loss"}>
                {activeInspector.buyPct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">CVD</span>
              <span className={activeInspector.signals.cvd ? "text-profit" : "text-loss"}>
                {activeInspector.cvdCr > 0 ? "+" : ""}
                {activeInspector.cvdCr} Cr
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">Book Imb</span>
              <span className={activeInspector.signals.imb ? "text-profit" : "text-loss"}>
                {activeInspector.imbPct > 0 ? "+" : ""}
                {activeInspector.imbPct}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">OB Zone</span>
              <span className="text-warning">
                {activeInspector.obBot.toFixed(1)}–{activeInspector.obTop.toFixed(1)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-fg-muted">R:R</span>
              <span className="font-semibold text-fg">1:{activeInspector.rr.toFixed(1)}</span>
            </div>
          </div>

          <div className="mb-2 flex items-center justify-between border border-border-subtle bg-canvas px-2 py-1 font-mono text-[10px]">
            <span className="text-fg-muted">
              CONFLUENCE {activeInspector.agree}/5 · {activeInspector.buildup}
            </span>
            <ConfluencePips agree={activeInspector.agree} isBull={activeInspector.side === "BULL"} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenChart(activeInspector.symbol);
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
