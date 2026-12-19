"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CandlestickChart, ShieldAlert, X } from "lucide-react";
import { fmtCompact, fmtFlowDelta, fmtPx } from "@/lib/format";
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
    <div className="flex items-center gap-[2.5px]" title={`${agree}/5 confluence signals`}>
      {[0, 1, 2, 3, 4].map((idx) => (
        <span
          key={idx}
          className={`h-[4.5px] w-[4.5px] rounded-full ${
            idx < agree ? (isBull ? "bg-profit" : "bg-loss") : "bg-fg-muted/25"
          }`}
        />
      ))}
    </div>
  );
}

function ScoreRing({ value, isBull, size = 34 }: { value: number; isBull: boolean; size?: number }) {
  const r = 13;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, value)) / 100);
  const stroke = isBull ? "var(--profit)" : "var(--loss)";
  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 32 32" className="-rotate-90" style={{ width: size, height: size }}>
        <circle cx="16" cy="16" r={r} fill="none" stroke="rgba(128,145,170,0.18)" strokeWidth="2.4" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="2.4"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute font-mono text-[9.5px] font-bold tabular-nums text-fg">{value}</span>
    </div>
  );
}

/** Real OHLC-derived Volume-at-Price histogram (never decorative/random) */
function RealVolumeProfile({
  row,
  compact = false,
}: {
  row: StockFlowRow;
  compact?: boolean;
}) {
  const bins = row.volumeProfile ?? [];
  const isBull = row.side === "BULL";
  if (bins.length === 0) {
    // Fallback simple sparkline when a symbol is in offline SAMPLE mode
    const vals = row.spark;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = Math.max(1e-6, max - min);
    const pts = vals.map((v, i) => `${((i / Math.max(1, vals.length - 1)) * 100).toFixed(1)},${(28 - ((v - min) / span) * 26).toFixed(1)}`).join(" ");
    return (
      <svg viewBox="0 0 100 30" className="h-full w-full" preserveAspectRatio="none">
        <polyline points={pts} fill="none" stroke={isBull ? "var(--profit)" : "var(--loss)"} strokeWidth="1.2" opacity="0.7" />
      </svg>
    );
  }
  const maxV = Math.max(1, ...bins.map((b) => b.vol));
  return (
    <div className="flex h-full w-full flex-col justify-between gap-[1px] py-[1px]">
      {bins.slice(0, compact ? 7 : 10).map((b, i) => {
        const totalPct = Math.max(6, Math.round((b.vol / maxV) * 100));
        const buyFrac = b.vol > 0 ? b.buyVol / b.vol : 0.5;
        const isPoc = Math.abs(b.price - row.poc) < 1e-6 || b.vol === maxV;
        return (
          <div key={i} className="relative flex h-full min-h-[2px] w-full items-center">
            <div
              className="flex h-full overflow-hidden rounded-[1px]"
              style={{ width: `${totalPct}%`, opacity: isPoc ? 1 : 0.72 }}
            >
              <div className="h-full bg-profit/75" style={{ width: `${Math.round(buyFrac * 100)}%` }} />
              <div className="h-full bg-loss/75" style={{ width: `${Math.round((1 - buyFrac) * 100)}%` }} />
            </div>
            {isPoc && !compact && (
              <span className="ml-1 shrink-0 font-mono text-[6.5px] leading-none text-fg-muted">POC</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Real embedded candlestick + shaded OB zone + R2/R1/Z/S1 pills */
function MiniObChart({
  row,
  height = 78,
  showPills = true,
  large = false,
}: {
  row: StockFlowRow;
  height?: number;
  showPills?: boolean;
  large?: boolean;
}) {
  const isBull = row.side === "BULL";
  const accent = isBull ? "var(--profit)" : "var(--loss)";
  const candles = row.miniCandles && row.miniCandles.length >= 4 ? row.miniCandles : null;
  const priceValues = candles
    ? [...candles.flatMap((c) => [c.h, c.l]), row.obBot, row.obTop, row.s1, row.r1, row.r2, row.vwap]
    : [...row.spark, row.obBot, row.obTop, row.s1, row.r1, row.r2, row.vwap];
  const min = Math.min(...priceValues);
  const max = Math.max(...priceValues);
  const span = Math.max(1e-6, max - min);
  const padY = 8;
  const w = large ? 260 : 210;
  const rightPad = showPills ? 46 : 4;
  const plotW = w - rightPad;

  const toY = (v: number) => height - padY - ((v - min) / span) * (height - padY * 2);
  const zMid = (row.obBot + row.obTop) / 2;
  const yObTop = Math.min(toY(row.obTop), toY(row.obBot));
  const yObBot = Math.max(toY(row.obTop), toY(row.obBot));
  const obH = Math.max(5, yObBot - yObTop);

  const gradId = `mc-${row.ticker.replace(/[^a-zA-Z0-9]/g, "")}-${large ? "L" : "S"}-${height}`;

  const pillItems = (() => {
    const raw = [
      { label: "R2", val: row.r2, color: "var(--profit)", bg: "var(--pill-bull-bg)" },
      { label: "R1", val: row.r1, color: "var(--profit)", bg: "var(--pill-bull-bg)" },
      { label: "Z", val: zMid, color: "var(--warning)", bg: "var(--pill-warn-bg)" },
      { label: "S1", val: row.s1, color: "var(--loss)", bg: "var(--pill-bear-bg)" },
    ].map((p) => ({ ...p, y: Math.max(6, Math.min(height - 6, toY(p.val))) }));
    raw.sort((a, b) => a.y - b.y);
    const minGap = 11.5;
    for (let i = 1; i < raw.length; i++) {
      if (raw[i].y - raw[i - 1].y < minGap) raw[i].y = raw[i - 1].y + minGap;
    }
    const overflow = raw[raw.length - 1].y - (height - 6);
    if (overflow > 0) {
      for (const p of raw) p.y -= overflow;
    }
    return raw.map((p) => ({ ...p, y: Math.max(6, Math.min(height - 6, p.y)) }));
  })();

  const pillTag = (p: { label: string; val: number; color: string; bg: string; y: number }) => (
    <g key={p.label}>
      <line x1={plotW - 2} y1={Math.max(4, Math.min(height - 4, toY(p.val)))} x2={plotW + 2} y2={p.y} stroke={p.color} strokeWidth="0.7" opacity="0.8" />
      <rect x={plotW + 2} y={p.y - 5.2} width={rightPad - 3} height={10.4} rx={1.5} fill={p.bg} stroke={p.color} strokeOpacity="0.65" strokeWidth="0.6" />
      <text x={plotW + 4.2} y={p.y + 2.4} fill={p.color} fontSize="5.6" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {p.label} {fmtPx(p.val, "").slice(0, 6)}
      </text>
    </g>
  );

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-full w-full overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Subtle horizontal grid */}
      {[0.25, 0.5, 0.75].map((p) => (
        <line key={p} x1={0} y1={height * p} x2={plotW} y2={height * p} stroke="var(--grid-hairline)" strokeWidth="0.6" />
      ))}

      {/* VWAP dashed line */}
      <line x1={0} y1={toY(row.vwap)} x2={plotW} y2={toY(row.vwap)} stroke="var(--buy)" strokeDasharray="3 2" strokeWidth="0.8" opacity="0.7" />

      {/* R1 / R2 / S1 subtle reference lines */}
      <line x1={0} y1={toY(row.r1)} x2={plotW} y2={toY(row.r1)} stroke="var(--profit)" strokeDasharray="2 3" strokeWidth="0.6" opacity="0.4" />
      <line x1={0} y1={toY(row.s1)} x2={plotW} y2={toY(row.s1)} stroke="var(--loss)" strokeDasharray="2 3" strokeWidth="0.6" opacity="0.4" />

      {/* Shaded Order Block Box */}
      <rect
        x={0}
        y={yObTop}
        width={plotW}
        height={obH}
        fill={isBull ? "rgba(25,229,140,0.16)" : "rgba(255,59,92,0.16)"}
        stroke={accent}
        strokeOpacity="0.72"
        strokeWidth="0.85"
      />
      <text x={3} y={Math.max(8, yObTop + obH / 2 + 2)} fill={accent} fontSize="5.8" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        OB
      </text>

      {/* Real candles or sparkline fallback */}
      {candles ? (
        candles.map((c, i) => {
          const x = ((i + 0.5) / candles.length) * plotW;
          const up = c.c >= c.o;
          const col = up ? "var(--profit)" : "var(--loss)";
          const yHi = toY(c.h);
          const yLo = toY(c.l);
          const yO = toY(c.o);
          const yC = toY(c.c);
          const bodyTop = Math.min(yO, yC);
          const bodyH = Math.max(1.2, Math.abs(yC - yO));
          const bw = Math.max(1.6, (plotW / candles.length) * 0.58);
          return (
            <g key={i}>
              <line x1={x} y1={yHi} x2={x} y2={yLo} stroke={col} strokeWidth="0.7" opacity="0.85" />
              <rect x={x - bw / 2} y={bodyTop} width={bw} height={bodyH} fill={col} opacity={up ? 0.92 : 0.88} />
            </g>
          );
        })
      ) : (
        <>
          <polygon
            points={`0,${height} ${row.spark
              .map((v, i) => `${((i / Math.max(1, row.spark.length - 1)) * plotW).toFixed(1)},${toY(v).toFixed(1)}`)
              .join(" ")} ${plotW},${height}`}
            fill={`url(#${gradId})`}
          />
          <polyline
            points={row.spark
              .map((v, i) => `${((i / Math.max(1, row.spark.length - 1)) * plotW).toFixed(1)},${toY(v).toFixed(1)}`)
              .join(" ")}
            fill="none"
            stroke={accent}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      )}

      {/* Current LTP dot */}
      <circle cx={plotW - 2} cy={toY(row.ltp)} r="2.6" fill="var(--fg-primary)" stroke={accent} strokeWidth="1.2" />

      {/* Right axis pills (de-overlapped) */}
      {showPills && pillItems.map(pillTag)}
    </svg>
  );
}

/** Stage 1: Full-height Intraday Breadth Spaghetti Fan with floating Sector tags */
function BreadthSpaghettiFan({
  data,
  activeSector,
  onSelectSector,
}: {
  data: UniversePayload;
  activeSector: string;
  onSelectSector: (sector: string) => void;
}) {
  const bullRows = [...data.heroBull, ...data.mosaicBull];
  const bearRows = [...data.heroBear, ...data.mosaicBear];
  const allCurves = [...bullRows, ...bearRows];
  const w = 360;
  const h = 580;
  const midY = h / 2;

  const maxDataAbs = Math.max(
    4.5,
    ...allCurves.map((r) => Math.max(...r.spark.map((v) => Math.abs(((v - r.spark[0]) / Math.max(1e-6, r.spark[0])) * 100))))
  );
  const maxAbs = Math.min(10, Math.ceil(maxDataAbs * 1.1));
  const toY = (pct: number) => midY - (Math.max(-maxAbs, Math.min(maxAbs, pct)) / maxAbs) * (midY - 26);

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
  const topSectors = data.sectors.filter((s) => s.avgChgPct >= 0).slice(0, 5);
  const botSectors = [...data.sectors].filter((s) => s.avgChgPct < 0).sort((a, b) => a.avgChgPct - b.avgChgPct).slice(0, 8);

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden border-r border-border-subtle">
      {/* Subtle vertical scanline sweep */}
      <div className="animate-scan-sweep pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-fg/[0.04] to-transparent" />

      <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" preserveAspectRatio="none">
        {/* Horizontal % reference lines */}
        {[-6, -4, -2, 0, 2, 4, 6]
          .filter((lvl) => Math.abs(lvl) <= maxAbs)
          .map((lvl) => (
            <g key={lvl}>
              <line
                x1={0}
                y1={toY(lvl)}
                x2={w}
                y2={toY(lvl)}
                stroke={lvl === 0 ? "rgba(148,163,184,0.32)" : "rgba(148,163,184,0.08)"}
                strokeWidth={lvl === 0 ? 1.1 : 0.7}
                strokeDasharray={lvl === 0 ? undefined : "3 3"}
              />
              <text
                x={6}
                y={toY(lvl) - 3}
                fill="var(--axis-label-ink)"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {lvl > 0 ? `+${lvl}%` : `${lvl}%`}
              </text>
            </g>
          ))}

        {/* Background spaghetti trajectories */}
        {bullRows.slice(1).map((r) => (
          <path
            key={r.symbol}
            d={toPath(r.spark)}
            fill="none"
            stroke="var(--profit)"
            strokeOpacity="0.18"
            strokeWidth="0.85"
          />
        ))}
        {bearRows.slice(1).map((r) => (
          <path
            key={r.symbol}
            d={toPath(r.spark)}
            fill="none"
            stroke="var(--loss)"
            strokeOpacity="0.18"
            strokeWidth="0.85"
          />
        ))}

        {/* Glowing #1 Bull Leader & #1 Bear Leader */}
        {leadBull && (
          <>
            <path d={toPath(leadBull.spark)} fill="none" stroke="var(--profit)" strokeOpacity="0.28" strokeWidth="5.5" />
            <path d={toPath(leadBull.spark)} fill="none" stroke="var(--profit)" strokeWidth="2.1" />
          </>
        )}
        {leadBear && (
          <>
            <path d={toPath(leadBear.spark)} fill="none" stroke="var(--loss)" strokeOpacity="0.28" strokeWidth="5.5" />
            <path d={toPath(leadBear.spark)} fill="none" stroke="var(--loss)" strokeWidth="2.1" />
          </>
        )}
      </svg>

      {/* Top-right & bottom-right Bullish / Bearish Breadth Counters */}
      <div className="pointer-events-none absolute right-2.5 top-2 z-20 flex flex-col items-end">
        <span className="font-mono text-[8.5px] font-semibold uppercase tracking-wider text-profit/90">▲ Bullish</span>
        <span className="font-mono text-2xl font-bold leading-none tabular-nums text-profit">{data.bullCount}</span>
      </div>
      <div className="pointer-events-none absolute bottom-2 right-2.5 z-20 flex flex-col items-end">
        <span className="font-mono text-2xl font-bold leading-none tabular-nums text-loss">{data.bearCount}</span>
        <span className="font-mono text-[8.5px] font-semibold uppercase tracking-wider text-loss/90">▼ Bearish</span>
      </div>

      {/* Floating Lead Gainer Sector Tag (top center) */}
      {topSectors[0] && (
        <button
          type="button"
          onClick={() => onSelectSector(activeSector === topSectors[0].sector ? "all" : topSectors[0].sector)}
          className="absolute left-1/2 top-2 z-20 -translate-x-1/2 border border-profit/35 bg-surface/85 px-2 py-0.5 font-mono text-[9px] font-semibold text-profit backdrop-blur-sm hover:border-profit"
        >
          ▲ {topSectors[0].sector.toUpperCase()} +{topSectors[0].avgChgPct.toFixed(2)}%
        </button>
      )}

      {/* Floating Sector Heat Chips (Top Left = Gainers) */}
      <div className="absolute left-2 top-8 z-20 flex max-w-[145px] flex-col gap-[3px]">
        {topSectors.map((s) => (
          <button
            key={s.sector}
            type="button"
            onClick={() => onSelectSector(activeSector === s.sector ? "all" : s.sector)}
            className={`flex items-center justify-between gap-2 border px-1.5 py-[2px] font-mono text-[8.5px] backdrop-blur-sm transition-colors ${
              activeSector === s.sector
                ? "border-profit bg-profit/20 text-fg"
                : "border-border-subtle bg-surface/75 text-fg-secondary hover:border-profit/50"
            }`}
          >
            <span className="truncate uppercase">{s.sector}</span>
            <span className="shrink-0 tabular-nums text-profit">+{s.avgChgPct.toFixed(2)}%</span>
          </button>
        ))}
      </div>

      {/* Floating Sector Heat Chips (Bottom Left = Losers) */}
      <div className="absolute bottom-2 left-2 z-20 flex max-w-[145px] flex-col gap-[3px]">
        {botSectors.map((s) => (
          <button
            key={s.sector}
            type="button"
            onClick={() => onSelectSector(activeSector === s.sector ? "all" : s.sector)}
            className={`flex items-center justify-between gap-2 border px-1.5 py-[2px] font-mono text-[8.5px] backdrop-blur-sm transition-colors ${
              activeSector === s.sector
                ? "border-loss bg-loss/20 text-fg"
                : "border-border-subtle bg-surface/75 text-fg-secondary hover:border-loss/50"
            }`}
          >
            <span className="truncate uppercase">{s.sector}</span>
            <span className="shrink-0 tabular-nums text-loss">{s.avgChgPct.toFixed(2)}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Stage 2: Vertical Funnel Spine + Bezier Ribbon Flow (Total -> Top 40) */
function FunnelNeck({ data }: { data: UniversePayload }) {
  const bullFrac = data.bullCount / Math.max(1, data.bullCount + data.bearCount);
  const bullCountBar = Math.max(15, Math.min(82, Math.round(bullFrac * 100)));
  const topN = Math.min(40, data.heroBull.length + data.heroBear.length + data.mosaicBull.length + data.mosaicBear.length);
  const neckPaths = [0.1, 0.22, 0.34, 0.44, 0.56, 0.66, 0.78, 0.9];

  return (
    <div className="relative hidden w-12 shrink-0 flex-col items-center justify-center border-r border-border-subtle/70 lg:flex">
      <span className="z-10 mb-1 border border-border-input bg-elevated px-1 py-[1px] font-mono text-[8.5px] font-bold tabular-nums text-fg">
        {data.totalCount}
      </span>
      <div className="relative flex w-full flex-1 items-center justify-center">
        {/* Vertical distribution bar */}
        <div className="flex h-[84%] w-2.5 flex-col overflow-hidden rounded-sm border border-border-subtle bg-canvas/80">
          <div className="bg-profit/60 transition-all" style={{ height: `${bullCountBar}%` }} />
          <div className="flex-1 bg-loss/60 transition-all" />
        </div>
        {/* Animated SVG bezier curves fanning right */}
        <svg viewBox="0 0 40 400" className="pointer-events-none absolute inset-y-0 left-1/2 h-full w-6" preserveAspectRatio="none">
          {neckPaths.map((p, i) => {
            const isBull = p < 0.5;
            const yStart = 200 + (p - 0.5) * 160;
            const yEnd = p * 400;
            return (
              <path
                key={i}
                d={`M0,${yStart} C22,${yStart} 18,${yEnd} 40,${yEnd}`}
                fill="none"
                stroke={isBull ? "var(--profit)" : "var(--loss)"}
                strokeOpacity="0.28"
                strokeWidth="1"
                strokeDasharray="4 3"
                className="animate-flow-dash"
              />
            );
          })}
        </svg>
      </div>
      <span className="z-10 mt-1 border border-border-input bg-elevated px-1 py-[1px] font-mono text-[8.5px] font-bold tabular-nums text-fg-secondary">
        {topN}
      </span>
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected(null);
        setHovered(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!data) {
    return (
      <div className="ob-stage-bg flex h-full items-center justify-center font-mono text-xs text-fg-muted">
        <span className="animate-pulse">LOADING LIVE MULTI-MARKET ORDER-FLOW FUNNEL…</span>
      </div>
    );
  }

  const showBull = sideFilter === "all" || sideFilter === "bull";
  const showBear = sideFilter === "all" || sideFilter === "bear";

  // Build progressive 4-column funnel slices filling 100% height with ZERO dead space
  const buildFunnelCols = (heroes: StockFlowRow[], mosaic: StockFlowRow[]) => {
    const combined = [...heroes, ...mosaic];
    return {
      col1: combined.slice(0, 3),   // Ranks #1–#3 (tall featured)
      col2: combined.slice(3, 7),   // Ranks #4–#7 (medium-tall)
      col3: combined.slice(7, 12),  // Ranks #8–#12 (medium)
      col4: combined.slice(12, 20), // Ranks #13–#20 (compact)
    };
  };

  const bullCols = buildFunnelCols(data.heroBull, data.mosaicBull);
  const bearCols = buildFunnelCols(data.heroBear, data.mosaicBear);

  const renderFunnelTile = (
    row: StockFlowRow,
    tier: "c1" | "c2" | "c3" | "c4"
  ) => {
    const isBull = row.side === "BULL";
    const isActive = activeInspector?.symbol === row.symbol;
    const accentBorder = isBull
      ? isActive
        ? "border-profit shadow-[0_0_0_1px_var(--profit)]"
        : "border-profit/28 hover:border-profit/80"
      : isActive
      ? "border-loss shadow-[0_0_0_1px_var(--loss)]"
      : "border-loss/28 hover:border-loss/80";

    const bgGrad = isBull
      ? "linear-gradient(135deg, rgba(25,229,140,0.09) 0%, var(--bg-surface) 70%)"
      : "linear-gradient(135deg, rgba(255,59,92,0.09) 0%, var(--bg-surface) 70%)";

    return (
      <button
        key={`${tier}-${row.symbol}`}
        type="button"
        onClick={() => setSelected(row)}
        onMouseEnter={() => !selected && setHovered(row)}
        onMouseLeave={() => setHovered(null)}
        style={{ background: bgGrad }}
        className={`group flex min-h-0 flex-1 flex-col justify-between overflow-hidden border px-1.5 py-1 text-left transition-colors ${accentBorder}`}
      >
        <div className="flex items-start justify-between gap-1">
          <div className="flex min-w-0 items-center gap-1">
            {tier === "c1" && (
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border font-mono text-[7px] font-bold ${
                  isBull ? "border-profit/50 bg-profit/15 text-profit" : "border-loss/50 bg-loss/15 text-loss"
                }`}
              >
                {row.ticker.slice(0, 2)}
              </span>
            )}
            <span className={`truncate font-mono font-bold tracking-tight text-fg ${tier === "c1" ? "text-[10.5px]" : tier === "c4" ? "text-[9px]" : "text-[9.5px]"}`}>
              {row.ticker}
            </span>
          </div>
          <span className="shrink-0 border border-border-subtle bg-canvas/80 px-1 font-mono text-[7.5px] tabular-nums text-fg-secondary">
            {String(row.rankSide).padStart(2, "0")}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1">
          <span className={`font-mono font-semibold tabular-nums leading-none ${isBull ? "text-profit" : "text-loss"} ${tier === "c1" ? "text-[10.5px]" : "text-[9px]"}`}>
            {isBull ? "+" : ""}
            {row.chgPct.toFixed(2)}%
          </span>
          {tier === "c1" && <ConfluencePips agree={row.agree} isBull={isBull} />}
        </div>

        {(tier === "c1" || tier === "c2") && (
          <div className="truncate font-mono text-[7px] uppercase text-fg-muted">
            {row.buildup}
          </div>
        )}

        {/* Real Volume-at-Price profile bar strip inside every tile */}
        <div className="my-0.5 min-h-[12px] flex-1 w-full overflow-hidden opacity-85">
          <RealVolumeProfile row={row} compact={tier === "c3" || tier === "c4"} />
        </div>

        <div className="flex items-center justify-between gap-1 border-t border-white/5 pt-[2px] font-mono text-[7.5px] tabular-nums text-fg-muted">
          <span className="truncate">{row.isLive ? fmtPx(row.poc, "") : "DEMO"}</span>
          <span className="shrink-0 text-fg-secondary">{fmtPx(row.ltp, row.currency)}</span>
        </div>
      </button>
    );
  };

  const renderFunnelHalf = (
    cols: ReturnType<typeof buildFunnelCols>,
    isBull: boolean
  ) => (
    <div
      className={`grid min-h-0 flex-1 grid-cols-[0.82fr_0.92fr_1.05fr_1.22fr] gap-1 ${
        isBull ? "border-b border-border-subtle/80 pb-1.5" : "pt-1.5"
      }`}
    >
      <div className="flex min-h-0 flex-col gap-1">{cols.col4.map((r) => renderFunnelTile(r, "c4"))}</div>
      <div className="flex min-h-0 flex-col gap-1">{cols.col3.map((r) => renderFunnelTile(r, "c3"))}</div>
      <div className="flex min-h-0 flex-col gap-1">{cols.col2.map((r) => renderFunnelTile(r, "c2"))}</div>
      <div className="flex min-h-0 flex-col gap-1">{cols.col1.map((r) => renderFunnelTile(r, "c1"))}</div>
    </div>
  );

  const renderHeroCard = (row: StockFlowRow, rankIdx: number, compact = false) => {
    const isBull = row.side === "BULL";
    const isPrimary = rankIdx === 0 && !compact;
    const ringVal = sortMode === "SETUP_SCORE" ? row.setupScore : row.strengthScore;
    const zMid = (row.obBot + row.obTop) / 2;

    return (
      <button
        key={`hero-${compact ? "m-" : ""}${row.symbol}`}
        type="button"
        onClick={() => setSelected(row)}
        onMouseEnter={() => !selected && setHovered(row)}
        onMouseLeave={() => setHovered(null)}
        className={`flex min-h-0 flex-col justify-between overflow-hidden rounded-[2px] p-2 text-left transition-colors ${
          isBull ? "ob-hero-card-bull hover:border-profit" : "ob-hero-card-bear hover:border-loss"
        } ${compact ? "h-[146px]" : isPrimary ? "flex-[1.28]" : "flex-1"}`}
      >
        <div className="grid min-h-0 flex-1 grid-cols-[124px_1fr] items-stretch gap-2 overflow-hidden">
          {/* Left info column — strict overflow protection */}
          <div className="flex min-h-0 min-w-0 flex-col justify-between gap-0.5 overflow-hidden">
            <div className="flex items-start gap-1.5">
              <div
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border font-mono text-[9px] font-bold ${
                  isBull ? "border-profit/50 bg-profit/15 text-profit" : "border-loss/50 bg-loss/15 text-loss"
                }`}
              >
                {row.ticker.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <div className="truncate font-mono text-[11px] font-bold leading-tight text-fg">{row.ticker}</div>
                <div className="truncate font-mono text-[7.5px] leading-tight text-fg-muted">{row.name}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-[2px] px-1.5 py-[1px] font-mono text-[7.5px] font-bold uppercase tracking-wider ${
                  isBull ? "ob-badge-bull" : "ob-badge-bear"
                }`}
              >
                {isBull ? "BULLISH" : "BEARISH"}
              </span>
              <ScoreRing value={ringVal} isBull={isBull} size={24} />
            </div>

            <div className="min-w-0 overflow-hidden">
              <div className={`truncate font-mono font-bold leading-none tabular-nums ${isBull ? "text-profit" : "text-loss"} ${isPrimary ? "text-[16px]" : "text-[14px]"}`}>
                {isBull ? "+" : ""}
                {row.chgPct.toFixed(2)}%
              </div>
              <div className="mt-0.5 truncate font-mono text-[8px] leading-tight tabular-nums text-fg-secondary">
                {fmtPx(row.ltp, row.currency)}{" "}
                <span className={isBull ? "text-profit" : "text-loss"}>
                  {row.chgAbs >= 0 ? "+" : ""}
                  {fmtPx(row.chgAbs, "")}
                </span>
              </div>
            </div>
          </div>

          {/* Right OB Chart + Buildup Tag */}
          <div className="relative flex min-h-0 min-w-0 flex-col overflow-hidden">
            <div className="mb-0.5 flex shrink-0 items-center justify-between gap-1 font-mono text-[7.5px]">
              <span className={`truncate border px-1 py-[0.5px] uppercase ${isBull ? "border-profit/30 bg-profit/10 text-profit" : "border-loss/30 bg-loss/10 text-loss"}`}>
                {row.buildup}
              </span>
              <span className="shrink-0 whitespace-nowrap text-fg-muted">
                {row.isLive ? "LIVE" : "DEMO"} · RSI {row.rsi14.toFixed(0)}
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-[2px] border border-border-subtle/80 bg-canvas/80 p-0.5">
              <MiniObChart row={row} height={isPrimary ? 78 : 58} large={isPrimary} />
            </div>
          </div>
        </div>

        {/* Bottom crisp key-level strip — strictly separated with shrink-0 */}
        <div className="mt-1 flex shrink-0 items-center justify-between gap-2 border-t border-border-subtle/80 pt-1 font-mono text-[7.5px] leading-none tabular-nums">
          <span className="truncate whitespace-nowrap">
            <span className="text-fg-muted">S1 </span>
            <span className="font-semibold text-loss">{fmtPx(row.s1, "")}</span>
          </span>
          <span className="truncate whitespace-nowrap">
            <span className="text-fg-muted">OB </span>
            <span className="font-semibold text-warning">
              {fmtPx(row.obBot, row.currency)}–{fmtPx(row.obTop, "")}
            </span>
          </span>
          <span className="hidden truncate whitespace-nowrap sm:inline">
            <span className="text-fg-muted">R1 </span>
            <span className="font-semibold text-profit">{fmtPx(row.r1, "")}</span>
          </span>
          <span className="shrink-0 whitespace-nowrap">
            <span className="text-fg-muted">R:R </span>
            <span className="font-bold text-fg">1:{row.rr.toFixed(1)}</span>
          </span>
        </div>

        {isPrimary && (
          <div className="mt-0.5 hidden shrink-0 items-center justify-between font-mono text-[7.5px] leading-none tabular-nums text-fg-muted 2xl:flex">
            <span>Z {fmtPx(zMid, row.currency)} · RISK {row.riskPct.toFixed(2)}%</span>
            <span>RVOL {row.relVol.toFixed(1)}× · VOL {fmtCompact(row.volume)}</span>
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="ob-stage-bg relative flex min-h-0 flex-1 overflow-hidden">
      {/* === MOBILE / SMALL TABLET PRIORITY VIEW (< md): ZERO clipped columns! === */}
      <div className="flex min-h-0 w-full flex-1 flex-col gap-2 overflow-y-auto p-2.5 md:hidden">
        <div className="flex items-center justify-between border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-[10px] tabular-nums">
          <span className="font-semibold text-profit">▲ {data.bullCount} Bullish</span>
          <span className="text-fg-muted">{data.totalCount} instruments</span>
          <span className="font-semibold text-loss">▼ {data.bearCount} Bearish</span>
        </div>

        {showBull && (
          <div className="flex flex-col gap-1.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-profit">
              Top Bullish Setups (#1–#3)
            </div>
            {data.heroBull.map((row, idx) => renderHeroCard(row, idx, true))}
            <div className="mt-1 grid grid-cols-2 gap-1.5">
              {data.mosaicBull.slice(0, 10).map((r) => renderFunnelTile(r, "c3"))}
            </div>
          </div>
        )}

        {showBear && (
          <div className="mt-2 flex flex-col gap-1.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-loss">
              Top Bearish Setups (#1–#3)
            </div>
            {data.heroBear.map((row, idx) => renderHeroCard(row, idx, true))}
            <div className="mt-1 grid grid-cols-2 gap-1.5">
              {data.mosaicBear.slice(0, 10).map((r) => renderFunnelTile(r, "c3"))}
            </div>
          </div>
        )}
      </div>

      {/* === DESKTOP / LARGE TABLET 5-STAGE ORDER-BLOCK FUNNEL (md+) === */}
      <div className="hidden min-h-0 flex-1 overflow-hidden md:flex">
        {/* Stage 1: Full-Height Intraday Spaghetti Breadth Fan */}
        <aside className="hidden w-[25%] min-w-[235px] max-w-[380px] shrink-0 flex-col xl:flex">
          <BreadthSpaghettiFan
            data={data}
            activeSector={activeSector}
            onSelectSector={onSelectSector}
          />
        </aside>

        {/* Stage 2: Funnel Neck (Total -> Top 40) */}
        <FunnelNeck data={data} />

        {/* Stage 3: Dense 4-Column Progressive Funnel (Zero Empty Dead Space) */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-r border-border-subtle p-1.5">
          {showBull && renderFunnelHalf(bullCols, true)}
          {showBear && renderFunnelHalf(bearCols, false)}
        </section>

        {/* Stage 4: Right Hero Order-Block Cards (3 Bullish + 3 Bearish filling 100% height) */}
        <aside className="flex w-[345px] shrink-0 flex-col gap-1.5 overflow-hidden p-1.5 lg:w-[375px] xl:w-[395px]">
          {showBull && (
            <div className="flex min-h-0 flex-1 flex-col gap-1.5">
              {data.heroBull.map((row, idx) => renderHeroCard(row, idx))}
            </div>
          )}
          {showBear && (
            <div className="flex min-h-0 flex-1 flex-col gap-1.5 border-t border-border-subtle/80 pt-1.5">
              {data.heroBear.map((row, idx) => renderHeroCard(row, idx))}
            </div>
          )}
        </aside>
      </div>

      {/* Rich Floating Hover / Pinned Inspector Popover */}
      {activeInspector && (
        <div
          className={`animate-inspector-in fixed bottom-8 right-4 z-40 w-[395px] max-w-[calc(100vw-2rem)] border border-border-input bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${
            selected ? "" : "pointer-events-none"
          }`}
        >
          <div className="mb-2 flex items-start justify-between border-b border-border-subtle pb-1.5">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-[2px] border font-mono text-[10px] font-bold ${
                  activeInspector.side === "BULL"
                    ? "border-profit/50 bg-profit/15 text-profit"
                    : "border-loss/50 bg-loss/15 text-loss"
                }`}
              >
                {activeInspector.ticker.slice(0, 2)}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-sm font-bold text-fg">{activeInspector.ticker}</span>
                  <span
                    className={`rounded-[2px] px-1 font-mono text-[8px] font-bold uppercase ${
                      activeInspector.side === "BULL" ? "ob-badge-bull" : "ob-badge-bear"
                    }`}
                  >
                    {activeInspector.side === "BULL" ? "BULLISH" : "BEARISH"}
                  </span>
                  <span className="border border-border-subtle px-1 font-mono text-[8px] text-fg-muted">
                    {activeInspector.isLive ? "LIVE" : "DEMO"}
                  </span>
                  {selected && (
                    <span className="border border-warning/40 bg-warning/10 px-1 font-mono text-[8px] text-warning">
                      PINNED
                    </span>
                  )}
                </div>
                <div className="font-mono text-[9.5px] text-fg-muted">
                  {activeInspector.name} · {activeInspector.sector} · p{activeInspector.rankPct} (#{activeInspector.rankSide})
                </div>
              </div>
            </div>
            {selected && (
              <button type="button" onClick={() => setSelected(null)} className="text-fg-muted hover:text-fg">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mb-2 grid grid-cols-3 gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums">
            <div>
              <span className="text-fg-muted">LTP </span>
              <span className="font-bold text-fg">{fmtPx(activeInspector.ltp, activeInspector.currency)}</span>
            </div>
            <div>
              <span className="text-fg-muted">CHG </span>
              <span className={activeInspector.side === "BULL" ? "text-profit font-semibold" : "text-loss font-semibold"}>
                {activeInspector.chgPct >= 0 ? "+" : ""}
                {activeInspector.chgPct.toFixed(2)}%
              </span>
            </div>
            <div>
              <span className="text-fg-muted">R:R </span>
              <span className="font-bold text-fg">1:{activeInspector.rr.toFixed(1)}</span>
            </div>
            <div>
              <span className="text-fg-muted">VWAP </span>
              <span className={activeInspector.signals.vwap ? "text-profit" : "text-loss"}>
                {fmtPx(activeInspector.vwap, "")}
              </span>
            </div>
            <div>
              <span className="text-fg-muted">POC </span>
              <span className={activeInspector.signals.poc ? "text-profit" : "text-loss"}>
                {fmtPx(activeInspector.poc, "")}
              </span>
            </div>
            <div>
              <span className="text-fg-muted">BUY% </span>
              <span className={activeInspector.signals.buy ? "text-profit" : "text-loss"}>
                {activeInspector.buyPct}%
              </span>
            </div>
            <div>
              <span className="text-fg-muted">FLOW </span>
              <span className={activeInspector.signals.cvd ? "text-profit" : "text-loss"}>
                {fmtFlowDelta(activeInspector.cvdCr, activeInspector.market)}
              </span>
            </div>
            <div>
              <span className="text-fg-muted">RSI14 </span>
              <span className="text-fg">{activeInspector.rsi14.toFixed(1)}</span>
            </div>
            <div>
              <span className="text-fg-muted">RVOL </span>
              <span className="text-fg">{activeInspector.relVol.toFixed(2)}×</span>
            </div>
          </div>

          {/* Embedded real candle + OB chart */}
          <div className="mb-2 h-[116px] rounded-[2px] border border-border-subtle bg-canvas p-1">
            <MiniObChart row={activeInspector} height={104} large />
          </div>

          {/* Key Zone strip */}
          <div className="mb-2 flex items-center justify-between border border-border-subtle bg-canvas px-2 py-1 font-mono text-[9.5px] tabular-nums">
            <span>
              <span className="text-fg-muted">OB </span>
              <span className="text-warning font-semibold">
                {fmtPx(activeInspector.obBot, activeInspector.currency)}–{fmtPx(activeInspector.obTop, "")}
              </span>
            </span>
            <span className="text-fg-muted">{activeInspector.obStatus.replace("_", " ")}</span>
            <ConfluencePips agree={activeInspector.agree} isBull={activeInspector.side === "BULL"} />
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onOpenChart(activeInspector.symbol);
                setSelected(null);
              }}
              className="flex items-center justify-center gap-1 border border-border-input bg-elevated py-1.5 font-mono text-[10.5px] font-semibold text-fg hover:bg-muted"
            >
              <CandlestickChart className="h-3.5 w-3.5" />
              Open Full Chart
              <ArrowUpRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenRisk();
                setSelected(null);
              }}
              className="flex items-center justify-center gap-1 border border-warning/40 bg-warning/10 py-1.5 font-mono text-[10.5px] font-semibold text-warning hover:bg-warning/20"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Size w/ Risk Meter
            </button>
          </div>
          <div className="mt-1 text-center font-mono text-[8.5px] text-fg-muted">
            Research & manual review only · No automatic orders placed.
          </div>
        </div>
      )}
    </div>
  );
}
