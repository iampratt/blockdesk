"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, Info, Search, Sparkles, Star } from "lucide-react";
import { loadFavoriteStrategies } from "@/lib/persistence";
import {
  TOTAL_STRATEGY_COUNT,
  scoreStrategiesForChart,
  type CoreMode,
  type RichStrategy,
  type ScoredStrategy,
} from "@/lib/strategyCatalog";
import type { ChartPayload } from "@/lib/types";
import { StrategyPlaybookModal } from "./StrategyPlaybookModal";

const MODES: Array<{ key: CoreMode; label: string }> = [
  { key: "intraday", label: "Intraday" },
  { key: "interday", label: "Interday" },
  { key: "longterm", label: "Long-Term" },
  { key: "etf", label: "ETFs" },
  { key: "options", label: "Options" },
  { key: "crypto", label: "Crypto" },
];

function statusColor(status: ScoredStrategy["status"]): string {
  if (status === "BEST MATCH") return "border-profit/45 bg-profit/12 text-profit";
  if (status === "TRIGGERED") return "border-buy/45 bg-buy/12 text-buy";
  if (status === "WATCH") return "border-warning/45 bg-warning/10 text-warning";
  if (status === "AVOID") return "border-loss/40 bg-loss/10 text-loss";
  return "border-border-subtle bg-elevated text-fg-muted";
}

function StrategyTooltip({ item }: { item: ScoredStrategy }) {
  const s = item.strategy;
  return (
    <div className="pointer-events-none absolute left-0 top-full z-50 mt-2 hidden w-80 rounded-xl border border-border-input bg-surface/98 p-3.5 text-left shadow-2xl backdrop-blur-md group-hover:block">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-bold text-fg">{s.name}</span>
        <span className="shrink-0 rounded-full bg-profit/15 px-2 py-0.5 font-mono text-[10.5px] font-bold tabular-nums text-profit">
          {item.fitScore}%
        </span>
      </div>
      <div className="mb-2 text-[10.5px] font-medium text-buy">
        {s.sourceTag} · {s.timeframe}
      </div>
      <p className="mb-2.5 text-xs leading-relaxed text-fg-secondary">{s.summary}</p>
      <div className="rounded-lg border border-border-subtle bg-canvas/80 p-2 text-[11px] leading-snug text-fg-secondary">
        <span className="font-semibold text-profit">Trigger: </span>
        {s.entryRule.slice(0, 120)}
        {s.entryRule.length > 120 ? "…" : ""}
      </div>
      <div className="mt-2 text-[11px] font-semibold text-warning">
        Click for full &quot;What To Do When…&quot; playbook →
      </div>
    </div>
  );
}

/** Compact best-strategy-per-mode strip displayed directly above the chart canvas. */
export function ChartBestStrategyStrip({
  chart,
  onSelect,
}: {
  chart: ChartPayload | null;
  onSelect: (scored: ScoredStrategy) => void;
}) {
  const report = useMemo(() => {
    if (!chart || chart.candles.length < 10) return null;
    const mkt = chart.market === "us" ? "us" : chart.market === "crypto" ? "crypto" : "india";
    return scoreStrategiesForChart(chart.candles, chart.symbol, mkt);
  }, [chart]);

  if (!report) return null;

  return (
    <div className="relative z-30 flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border-subtle bg-canvas/95 px-3 py-2">
      <div className="mr-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-profit">
        <Sparkles className="h-3.5 w-3.5" />
        <span>Best Match</span>
        <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-medium text-fg-secondary">
          {report.regime.label}
        </span>
      </div>

      {MODES.map(({ key, label }) => {
        const best = report.bestByMode[key];
        if (!best) return null;
        return (
          <div key={key} className="group relative">
            <button
              type="button"
              onClick={() => onSelect(best)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-all hover:-translate-y-[0.5px] hover:border-profit/60 hover:shadow-md ${statusColor(best.status)}`}
            >
              <span className="font-medium text-fg-muted">{label}:</span>
              <span className="font-semibold text-fg">{best.strategy.shortName}</span>
              <span className="font-mono font-bold tabular-nums">{best.fitScore}%</span>
              <Info className="h-3 w-3 opacity-60" />
            </button>
            <StrategyTooltip item={best} />
          </div>
        );
      })}
    </div>
  );
}

/** Right-side interactive Strategy Advisor listing all 122 scored strategies with hover previews & playbook popup. */
export function ChartStrategyRail({
  chart,
  onOpenTicket,
  onOpenEdgeLab,
}: {
  chart: ChartPayload | null;
  onOpenTicket: () => void;
  onOpenEdgeLab: (strategyId: string) => void;
}) {
  const [modeFilter, setModeFilter] = useState<CoreMode | "all">("all");
  const [query, setQuery] = useState("");
  const [iconicOnly, setIconicOnly] = useState(false);
  const [repaintSafe, setRepaintSafe] = useState(false);
  const [favIds, setFavIds] = useState<string[]>([]);
  const [modalItem, setModalItem] = useState<ScoredStrategy | null>(null);

  useEffect(() => {
    setFavIds(loadFavoriteStrategies());
  }, [modalItem]);

  const report = useMemo(() => {
    if (!chart || chart.candles.length < 10) return null;
    const mkt = chart.market === "us" ? "us" : chart.market === "crypto" ? "crypto" : "india";
    return scoreStrategiesForChart(chart.candles, chart.symbol, mkt);
  }, [chart]);

  const filtered = useMemo(() => {
    if (!report) return [];
    const q = query.trim().toLowerCase();
    return report.ranked.filter((item) => {
      const s = item.strategy;
      if (modeFilter !== "all" && s.mode !== modeFilter && s.modeFit[modeFilter] < 80) return false;
      if (iconicOnly && s.popularity !== "Iconic") return false;
      if (repaintSafe && s.repaintRisk) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.shortName.toLowerCase().includes(q) &&
        !s.sourceTag.toLowerCase().includes(q) &&
        !s.style.toLowerCase().includes(q) &&
        !s.indicators.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [report, modeFilter, query, iconicOnly, repaintSafe]);

  return (
    <div className="flex h-full flex-col">
      {/* Header + Search */}
      <div className="space-y-2 border-b border-border-subtle p-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-fg-secondary">
          <span className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-profit" />
            All {TOTAL_STRATEGY_COUNT} Strategies
          </span>
          <span className="rounded-full bg-elevated px-2 py-0.5 font-mono text-[10px] tabular-nums text-fg-muted">
            {filtered.length}
          </span>
        </div>

        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter SuperTrend, ICT, CPR…"
            className="h-8 w-full rounded-lg border border-border-input bg-canvas pl-8 pr-2.5 text-xs text-fg outline-none placeholder:text-fg-muted focus:border-buy"
          />
        </div>

        <div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setModeFilter("all")}
            className={`shrink-0 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors ${
              modeFilter === "all" ? "bg-profit/15 text-profit ring-1 ring-profit/35" : "bg-canvas text-fg-muted hover:text-fg"
            }`}
          >
            All
          </button>
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setModeFilter(m.key)}
              className={`shrink-0 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors ${
                modeFilter === m.key ? "bg-profit/15 text-profit ring-1 ring-profit/35" : "bg-canvas text-fg-muted hover:text-fg"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setIconicOnly((v) => !v)}
            className={`flex-1 rounded-md border py-1 text-[10px] font-semibold transition-colors ${
              iconicOnly ? "border-warning/50 bg-warning/15 text-warning" : "border-border-subtle bg-canvas text-fg-muted hover:text-fg"
            }`}
          >
            Iconic Only
          </button>
          <button
            type="button"
            onClick={() => setRepaintSafe((v) => !v)}
            className={`flex-1 rounded-md border py-1 text-[10px] font-semibold transition-colors ${
              repaintSafe ? "border-buy/50 bg-buy/15 text-buy" : "border-border-subtle bg-canvas text-fg-muted hover:text-fg"
            }`}
          >
            Repaint-Safe
          </button>
        </div>
      </div>

      {/* Scored List */}
      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {!report ? (
          <div className="space-y-2 p-1">
            <div className="ob-skeleton h-16" />
            <div className="ob-skeleton h-16" />
            <div className="ob-skeleton h-16" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-border-subtle bg-canvas p-4 text-center text-xs text-fg-muted">
            <div>No strategies match those filters.</div>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setModeFilter("all");
                setIconicOnly(false);
                setRepaintSafe(false);
              }}
              className="mt-2 font-semibold text-buy underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          filtered.slice(0, 60).map((item) => {
            const s: RichStrategy = item.strategy;
            const barTone =
              item.fitScore >= 85 ? "bg-profit" : item.fitScore >= 70 ? "bg-buy" : item.fitScore >= 55 ? "bg-warning" : "bg-loss/70";
            return (
              <div key={s.id} className="group">
                <button
                  type="button"
                  onClick={() => setModalItem(item)}
                  className="ob-card-hover flex w-full flex-col gap-1.5 rounded-lg border border-border-subtle bg-canvas/85 p-2.5 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-1 text-xs font-semibold leading-snug text-fg group-hover:text-profit">
                      {favIds.includes(s.id) && <Star className="h-3 w-3 shrink-0 fill-warning text-warning" />}
                      {s.shortName}
                    </span>
                    <span className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${statusColor(item.status)}`}>
                      {item.fitScore}%
                    </span>
                  </div>
                  {/* Fit progress micro-bar */}
                  <div className="h-1 w-full overflow-hidden rounded-full bg-elevated">
                    <div className={`h-full rounded-full ${barTone}`} style={{ width: `${item.fitScore}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10.5px] text-fg-muted">
                    <span className="truncate">{s.sourceTag}</span>
                    <span className="shrink-0 capitalize text-fg-secondary">{s.mode}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="font-medium text-buy">{s.style}</span>
                    <span className="text-fg-muted">·</span>
                    <span className="text-fg-muted">{s.timeframe}</span>
                    {s.repaintRisk && <AlertTriangle className="h-3 w-3 text-warning" />}
                  </div>
                  {/* Inline hover preview */}
                  <div className="hidden border-t border-border-subtle/70 pt-1.5 text-[11px] leading-snug text-fg-secondary group-hover:block">
                    <div>{s.summary}</div>
                    <div className="mt-1 font-semibold text-warning">Open full playbook →</div>
                  </div>
                </button>
              </div>
            );
          })
        )}
        {filtered.length > 60 && (
          <div className="py-1.5 text-center text-[11px] text-fg-muted">
            Showing top 60 of {filtered.length} — refine search to filter.
          </div>
        )}
      </div>

      {modalItem && (
        <StrategyPlaybookModal
          strategy={modalItem.strategy}
          scored={modalItem}
          symbol={chart?.symbol}
          onClose={() => setModalItem(null)}
          onOpenTicket={onOpenTicket}
          onOpenEdgeLab={onOpenEdgeLab}
        />
      )}
    </div>
  );
}
