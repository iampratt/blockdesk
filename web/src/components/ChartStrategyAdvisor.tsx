"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, Info, Search, Sparkles } from "lucide-react";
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
  if (status === "BEST MATCH") return "border-profit/50 bg-profit/12 text-profit";
  if (status === "TRIGGERED") return "border-buy/45 bg-buy/12 text-buy";
  if (status === "WATCH") return "border-warning/45 bg-warning/10 text-warning";
  if (status === "AVOID") return "border-loss/40 bg-loss/10 text-loss";
  return "border-border-subtle bg-elevated text-fg-muted";
}

function StrategyTooltip({ item }: { item: ScoredStrategy }) {
  const s = item.strategy;
  return (
    <div className="pointer-events-none absolute left-0 top-full z-50 mt-1.5 hidden w-72 border border-border-input bg-surface p-2.5 text-left font-mono shadow-2xl group-hover:block">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-[10px] font-bold text-fg">{s.shortName}</span>
        <span className="shrink-0 text-[9.5px] font-bold tabular-nums text-profit">{item.fitScore}% FIT</span>
      </div>
      <div className="mb-1 text-[8.5px] font-semibold uppercase text-buy">{s.sourceTag} · {s.timeframe}</div>
      <p className="mb-1.5 text-[9.5px] leading-snug text-fg-secondary">{s.summary}</p>
      <div className="border-t border-border-subtle pt-1 text-[9px] leading-snug text-fg-muted">
        <span className="font-bold text-profit">Trigger:</span> {s.entryRule.slice(0, 95)}{s.entryRule.length > 95 ? "…" : ""}
      </div>
      <div className="mt-1 text-[8.5px] font-bold text-warning">Click for full "What To Do When…" playbook →</div>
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
    <div className="relative z-30 flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border-subtle bg-canvas/95 px-2.5 py-1.5 font-mono">
      <div className="mr-1 flex items-center gap-1 text-[9.5px] font-bold uppercase text-profit">
        <Sparkles className="h-3 w-3" />
        <span>Best On Chart</span>
        <span className="rounded border border-border-subtle bg-surface px-1 py-0.5 text-[8.5px] text-fg-secondary">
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
              className={`flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-[9.5px] transition-colors hover:border-profit ${statusColor(best.status)}`}
            >
              <span className="font-semibold uppercase text-fg-muted">{label}:</span>
              <span className="font-bold text-fg">{best.strategy.shortName}</span>
              <span className="font-bold tabular-nums">{best.fitScore}%</span>
              <Info className="h-2.5 w-2.5 opacity-60" />
            </button>
            <StrategyTooltip item={best} />
          </div>
        );
      })}
    </div>
  );
}

/** Right-side interactive Strategy Advisor listing all 122 scored strategies with hover tooltips & popup playbook. */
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
  const [modalItem, setModalItem] = useState<ScoredStrategy | null>(null);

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
  }, [report, modeFilter, query]);

  return (
    <div className="flex h-full flex-col font-mono">
      {/* Header + Search */}
      <div className="space-y-1.5 border-b border-border-subtle p-2">
        <div className="flex items-center justify-between text-[9.5px] font-bold uppercase text-fg-secondary">
          <span className="flex items-center gap-1">
            <BookOpen className="h-3 w-3 text-profit" />
            All {TOTAL_STRATEGY_COUNT} Strategies
          </span>
          <span className="tabular-nums text-fg-muted">{filtered.length} shown</span>
        </div>

        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2 h-3 w-3 text-fg-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter SuperTrend, ICT, CPR…"
            className="h-6 w-full border border-border-input bg-canvas pl-6 pr-2 text-[10px] text-fg placeholder:text-fg-muted"
          />
        </div>

        <div className="no-scrollbar flex gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setModeFilter("all")}
            className={`shrink-0 border px-1.5 py-0.5 text-[8.5px] font-bold uppercase ${
              modeFilter === "all" ? "border-profit bg-profit/15 text-profit" : "border-border-subtle text-fg-muted"
            }`}
          >
            All
          </button>
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setModeFilter(m.key)}
              className={`shrink-0 border px-1.5 py-0.5 text-[8.5px] font-bold uppercase ${
                modeFilter === m.key ? "border-profit bg-profit/15 text-profit" : "border-border-subtle text-fg-muted"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scored List */}
      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {!report ? (
          <div className="p-2 text-[10px] text-fg-muted">
            Loading chart candles to score {TOTAL_STRATEGY_COUNT} strategies…
          </div>
        ) : (
          filtered.slice(0, 60).map((item) => {
            const s: RichStrategy = item.strategy;
            return (
              <div key={s.id} className="group relative">
                <button
                  type="button"
                  onClick={() => setModalItem(item)}
                  className="flex w-full flex-col gap-1 border border-border-subtle bg-canvas p-2 text-left transition-colors hover:border-profit/60 hover:bg-elevated/40"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-[10.5px] font-bold leading-tight text-fg group-hover:text-profit">
                      {s.shortName}
                    </span>
                    <span className={`shrink-0 border px-1 py-0.2 text-[8.5px] font-bold tabular-nums ${statusColor(item.status)}`}>
                      {item.fitScore}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[8.5px] text-fg-muted">
                    <span className="truncate">{s.sourceTag}</span>
                    <span className="shrink-0 uppercase text-fg-secondary">{s.mode}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[8.5px]">
                    <span className="text-buy">{s.style}</span>
                    <span>·</span>
                    <span className="text-fg-muted">{s.timeframe}</span>
                    {s.repaintRisk && <AlertTriangle className="h-2.5 w-2.5 text-warning" />}
                  </div>
                  {/* Hover preview expander right inside card so it works even near viewport edges */}
                  <div className="hidden border-t border-border-subtle/70 pt-1 text-[9px] leading-snug text-fg-secondary group-hover:block">
                    <div>{s.summary}</div>
                    <div className="mt-0.5 font-bold text-warning">Click for full Playbook & "What To Do When…" →</div>
                  </div>
                </button>
              </div>
            );
          })
        )}
        {filtered.length > 60 && (
          <div className="py-1 text-center text-[9px] text-fg-muted">
            Showing top 60 of {filtered.length}. Refine search to view more.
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
