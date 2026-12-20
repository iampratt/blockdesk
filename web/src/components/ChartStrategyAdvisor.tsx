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
  if (status === "WATCH") return "border-accent/45 bg-accent/12 text-accent";
  if (status === "AVOID") return "border-loss/40 bg-loss/12 text-loss";
  return "border-border-subtle bg-elevated text-fg-muted";
}

function StrategyTooltip({ item }: { item: ScoredStrategy }) {
  const s = item.strategy;
  return (
    <div className="pointer-events-none absolute left-0 top-full z-50 mt-2 hidden w-80 rounded-lg border border-border-input bg-surface p-3.5 text-left group-hover:block">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-fg">{s.name}</span>
        <span className="shrink-0 rounded-[4px] bg-profit/15 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-profit">
          {item.fitScore}%
        </span>
      </div>
      <div className="mb-2 flex items-center justify-between text-[11px] text-buy">
        <span>{s.sourceTag}</span>
        <span className="font-mono text-fg-muted">{s.timeframe}</span>
      </div>
      <p className="mb-2.5 text-xs leading-relaxed text-fg-secondary">{s.summary}</p>
      <div className="rounded-md border border-border-subtle bg-sink p-2 text-[11px] leading-snug text-fg-secondary">
        <span className="font-medium text-profit">Trigger: </span>
        {s.entryRule.slice(0, 120)}
        {s.entryRule.length > 120 ? "…" : ""}
      </div>
      <div className="mt-2 text-[11px] font-medium text-accent">
        Click for full playbook and decision rules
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
    <div className="relative z-30 flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border-subtle bg-canvas px-3 py-2">
      <div className="mr-1.5 flex items-center gap-1.5 text-[11.5px] font-medium text-profit">
        <Sparkles className="h-3.5 w-3.5" />
        <span>Best match</span>
        <span className="rounded-[4px] border border-border-subtle bg-surface px-2 py-0.5 text-[11px] text-fg-secondary">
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
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] transition-colors hover:border-accent/60 ${statusColor(best.status)}`}
            >
              <span className="text-fg-muted">{label}:</span>
              <span className="font-medium text-fg">{best.strategy.shortName}</span>
              <span className="font-mono tabular-nums">{best.fitScore}%</span>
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
      <div className="space-y-2 border-b border-border-subtle p-3">
        <div className="flex items-center justify-between text-[11.5px] font-medium text-fg-secondary">
          <span className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-accent" />
            All {TOTAL_STRATEGY_COUNT} strategies
          </span>
          <span className="rounded-[4px] bg-sink px-2 py-0.5 font-mono text-[11px] tabular-nums text-fg-muted">
            {filtered.length}
          </span>
        </div>

        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter SuperTrend, ICT, CPR…"
            className="h-8 w-full rounded-md border border-border-input bg-sink pl-8 pr-2.5 text-xs text-fg placeholder:text-fg-muted"
          />
        </div>

        <div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setModeFilter("all")}
            className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              modeFilter === "all"
                ? "border-accent/50 bg-accent/12 text-accent"
                : "border-transparent bg-sink text-fg-muted hover:text-fg"
            }`}
          >
            All
          </button>
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setModeFilter(m.key)}
              className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                modeFilter === m.key
                  ? "border-accent/50 bg-accent/12 text-accent"
                  : "border-transparent bg-sink text-fg-muted hover:text-fg"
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
            className={`flex-1 rounded-md border py-1 text-[11px] font-medium transition-colors ${
              iconicOnly
                ? "border-accent/50 bg-accent/15 text-accent"
                : "border-border-subtle bg-sink text-fg-muted hover:text-fg"
            }`}
          >
            Iconic only
          </button>
          <button
            type="button"
            onClick={() => setRepaintSafe((v) => !v)}
            className={`flex-1 rounded-md border py-1 text-[11px] font-medium transition-colors ${
              repaintSafe
                ? "border-buy/50 bg-buy/15 text-buy"
                : "border-border-subtle bg-sink text-fg-muted hover:text-fg"
            }`}
          >
            Repaint-safe
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {!report ? (
          <div className="space-y-2 p-1">
            <div className="ob-skeleton h-16" />
            <div className="ob-skeleton h-16" />
            <div className="ob-skeleton h-16" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md border border-border-subtle bg-sink p-4 text-center text-xs text-fg-muted">
            <div>No strategies match those filters.</div>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setModeFilter("all");
                setIconicOnly(false);
                setRepaintSafe(false);
              }}
              className="mt-2 font-medium text-buy underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          filtered.slice(0, 60).map((item) => {
            const s: RichStrategy = item.strategy;
            const barTone =
              item.fitScore >= 85
                ? "bg-profit"
                : item.fitScore >= 70
                ? "bg-buy"
                : item.fitScore >= 55
                ? "bg-accent"
                : "bg-loss/70";
            return (
              <div key={s.id} className="cv-auto group">
                <button
                  type="button"
                  onClick={() => setModalItem(item)}
                  className="ob-card-hover flex w-full flex-col gap-1.5 rounded-md border border-border-subtle bg-sink p-2.5 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-1 text-xs font-medium leading-snug text-fg group-hover:text-accent">
                      {favIds.includes(s.id) && <Star className="h-3 w-3 shrink-0 fill-accent text-accent" />}
                      {s.shortName}
                    </span>
                    <span
                      className={`shrink-0 rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${statusColor(item.status)}`}
                    >
                      {item.fitScore}%
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-elevated">
                    <div className={`h-full rounded-full ${barTone}`} style={{ width: `${item.fitScore}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px] text-fg-muted">
                    <span className="truncate">{s.sourceTag}</span>
                    <span className="shrink-0 capitalize text-fg-secondary">{s.mode}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 text-[11px]">
                    <span className="font-medium text-buy">{s.style}</span>
                    <span className="flex items-center gap-1 font-mono text-fg-muted">
                      {s.timeframe}
                      {s.repaintRisk && <AlertTriangle className="h-3 w-3 text-accent" />}
                    </span>
                  </div>
                  <div className="hidden border-t border-border-subtle pt-1.5 text-[11px] leading-snug text-fg-secondary group-hover:block">
                    <div>{s.summary}</div>
                    <div className="mt-1 font-medium text-accent">Open full playbook</div>
                  </div>
                </button>
              </div>
            );
          })
        )}
        {filtered.length > 60 && (
          <div className="py-1.5 text-center text-[11px] text-fg-muted">
            Showing top 60 of {filtered.length}. Refine search to narrow.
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
