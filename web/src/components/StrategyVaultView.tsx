"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, BookMarked, Download, Flame, ShieldAlert, Star } from "lucide-react";
import { loadFavoriteStrategies } from "@/lib/persistence";
import { ALL_STRATEGIES, TOTAL_STRATEGY_COUNT, type RichStrategy } from "@/lib/strategyCatalog";
import type { StrategyIntelligencePayload } from "@/lib/strategyScan";
import type { TradingMode } from "@/lib/universe";
import { StrategyPlaybookModal } from "./StrategyPlaybookModal";

interface Props {
  search: string;
  mode: TradingMode;
  market: "all" | "india" | "us" | "crypto";
  apiBase: string;
  onChangeMode: (m: TradingMode) => void;
  onOpenPicks: () => void;
  onOpenChart: (symbol: string) => void;
  onOpenTicket?: () => void;
}

const MODES: Array<{ key: TradingMode; label: string }> = [
  { key: "all", label: `All (${TOTAL_STRATEGY_COUNT})` },
  { key: "intraday", label: "Intraday" },
  { key: "interday", label: "Interday" },
  { key: "longterm", label: "Long-Term" },
  { key: "etf", label: "ETFs" },
  { key: "options", label: "Options" },
  { key: "crypto", label: "Crypto" },
];

export function StrategyVaultView({
  search,
  mode,
  market,
  apiBase,
  onChangeMode,
  onOpenPicks,
  onOpenChart,
  onOpenTicket,
}: Props) {
  const [data, setData] = useState<StrategyIntelligencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [styleFilter, setStyleFilter] = useState<string>("all");
  const [popularityFilter, setPopularityFilter] = useState<string>("all");
  const [selectedStrategy, setSelectedStrategy] = useState<RichStrategy | null>(null);
  const [onlyExecutable, setOnlyExecutable] = useState(false);
  const [onlyRepaintSafe, setOnlyRepaintSafe] = useState(false);
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [favIds, setFavIds] = useState<string[]>([]);

  useEffect(() => {
    setFavIds(loadFavoriteStrategies());
  }, [selectedStrategy]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const fetchMode = mode === "all" ? "intraday" : mode;
    fetch(`${apiBase}/api/strategies?mode=${encodeURIComponent(fetchMode)}&market=${encodeURIComponent(market)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: StrategyIntelligencePayload | null) => {
        if (active && d) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiBase, mode, market]);

  const q = search.trim().toLowerCase();
  const filteredVault: RichStrategy[] = ALL_STRATEGIES.filter((s) => {
    if (mode !== "all" && s.mode !== mode && s.modeFit[mode] < 80) return false;
    if (styleFilter !== "all" && s.style !== styleFilter) return false;
    if (popularityFilter !== "all" && s.popularity !== popularityFilter) return false;
    if (onlyExecutable && !s.executableInEngine) return false;
    if (onlyRepaintSafe && s.repaintRisk) return false;
    if (onlyStarred && !favIds.includes(s.id)) return false;
    if (
      q &&
      !s.name.toLowerCase().includes(q) &&
      !s.shortName.toLowerCase().includes(q) &&
      !s.style.toLowerCase().includes(q) &&
      !s.sourceTag.toLowerCase().includes(q) &&
      !s.indicators.toLowerCase().includes(q) &&
      !s.summary.toLowerCase().includes(q) &&
      !s.mode.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const exportVaultCsv = () => {
    const header = "id,name,mode,style,source,popularity,timeframe,win_rate,profit_factor,repaint_risk,executable";
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = filteredVault.map((s) =>
      [
        s.id,
        esc(s.name),
        s.mode,
        esc(s.style),
        esc(s.sourceTag),
        esc(s.popularity),
        esc(s.timeframe),
        esc(s.typicalProfile.winRateRange),
        esc(s.typicalProfile.profitFactorRange),
        s.repaintRisk ? "yes" : "no",
        s.executableInEngine ? "yes" : "no",
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blockdesk-strategies.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const liveById = new Map((data?.leaderboard ?? []).map((row) => [row.definition.id, row]));

  return (
    <div className="ob-stage-bg flex h-full w-full flex-col gap-4 overflow-y-auto p-4 sm:p-5">
      {/* Header */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BookMarked className="h-4 w-4 text-buy" />
            <h2 className="text-base font-semibold tracking-tight text-fg">
              Strategy vault and live regime leaderboard
            </h2>
            <span className="rounded-[4px] border border-accent/45 bg-accent/12 px-2 py-0.5 text-[11px] font-medium text-accent">
              <span className="font-mono tabular-nums">{TOTAL_STRATEGY_COUNT}</span> strategies
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Click any card to open the full playbook with mode fit matrix and decision rules.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPicks}
          className="flex items-center gap-1.5 rounded-md border border-accent bg-accent px-3.5 py-2 text-xs font-semibold text-accent-ink transition-opacity hover:opacity-90"
        >
          See best picks now
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1 rounded-md border border-border-subtle bg-sink p-1">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => onChangeMode(m.key)}
              className={`rounded-[4px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                mode === m.key
                  ? "border-accent/55 bg-accent/15 text-accent"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyStarred((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
              onlyStarred
                ? "border-accent/55 bg-accent/15 text-accent"
                : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${onlyStarred ? "fill-accent" : ""}`} />
            Starred (<span className="font-mono">{favIds.length}</span>)
          </button>
          <button
            type="button"
            onClick={() => setOnlyExecutable((v) => !v)}
            className={`rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
              onlyExecutable
                ? "border-buy/55 bg-buy/15 text-buy"
                : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            Backtest (18)
          </button>
          <button
            type="button"
            onClick={() => setOnlyRepaintSafe((v) => !v)}
            className={`rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
              onlyRepaintSafe
                ? "border-profit/55 bg-profit/15 text-profit"
                : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            Repaint-Safe
          </button>
          <select
            value={popularityFilter}
            onChange={(e) => setPopularityFilter(e.target.value)}
            aria-label="Filter by popularity"
            className="h-8 rounded-md border border-border-input bg-surface px-2 text-[11.5px] text-fg"
          >
            <option value="all">All popularity</option>
            <option value="Iconic">Iconic</option>
            <option value="Very Popular">Very popular</option>
            <option value="Popular">Popular</option>
          </select>
          <select
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            aria-label="Filter by style"
            className="h-8 rounded-md border border-border-input bg-surface px-2.5 text-[11.5px] text-fg"
          >
            <option value="all">All styles ({filteredVault.length})</option>
            <option value="Momentum">Momentum</option>
            <option value="Mean Reversion">Mean reversion</option>
            <option value="Smart Money">Smart money</option>
            <option value="Breakout">Breakout</option>
            <option value="Rotation">Rotation</option>
            <option value="Income / Vol">Income / Vol</option>
          </select>
          <button
            type="button"
            onClick={exportVaultCsv}
            className="flex h-8 items-center gap-1.5 rounded-md border border-border-input bg-surface px-2.5 text-[11.5px] font-medium text-fg-secondary transition-colors hover:text-fg"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Live Leaderboard Table */}
      <div className="ob-card p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-profit">
            <Flame className="h-3.5 w-3.5" />
            <span>
              Live leaderboard ({mode === "all" ? "Intraday" : mode}, {data?.dominantRegime.label ?? "loading"})
            </span>
          </div>
          {loading && <span className="text-[11px] text-fg-muted">Refreshing live stats…</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11.5px] tabular-nums">
            <thead className="border-b border-border-subtle text-[11px] font-medium text-fg-muted">
              <tr>
                <th className="py-2 pr-2 whitespace-nowrap">Rank</th>
                <th className="py-2 pr-2 whitespace-nowrap">Strategy</th>
                <th className="py-2 pr-2 whitespace-nowrap">Style</th>
                <th className="py-2 pr-2 whitespace-nowrap">Best regime</th>
                <th className="py-2 pr-2 text-right whitespace-nowrap">Avg WR</th>
                <th className="py-2 pr-2 text-right whitespace-nowrap">Exp (R)</th>
                <th className="py-2 pr-2 text-right whitespace-nowrap">PF</th>
                <th className="py-2 pr-2 text-right whitespace-nowrap">Trades</th>
                <th className="py-2 pr-2 text-right whitespace-nowrap">Active</th>
                <th className="py-2 text-right whitespace-nowrap">Top symbol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/60">
              {(data?.leaderboard ?? []).map((row, idx) => (
                <tr key={row.definition.id} className="cv-row transition-colors hover:bg-elevated/45">
                  <td className="py-2 pr-2 font-mono text-fg-muted">#{idx + 1}</td>
                  <td className="py-2 pr-2 font-medium text-fg">{row.definition.name}</td>
                  <td className="py-2 pr-2 text-fg-secondary">{row.definition.style}</td>
                  <td className="py-2 pr-2 text-accent">{row.bestFitRegime.replace(/_/g, " ").toLowerCase()}</td>
                  <td className="py-2 pr-2 text-right font-mono text-fg">{row.avgWinRatePct.toFixed(1)}%</td>
                  <td
                    className={`py-2 pr-2 text-right font-mono font-medium ${
                      row.avgExpectancyR >= 0 ? "text-profit" : "text-loss"
                    }`}
                  >
                    {row.avgExpectancyR >= 0 ? "+" : ""}
                    {row.avgExpectancyR.toFixed(2)}R
                  </td>
                  <td className="py-2 pr-2 text-right font-mono text-fg">{row.avgProfitFactor.toFixed(2)}</td>
                  <td className="py-2 pr-2 text-right font-mono text-fg-muted">{row.totalTrades}</td>
                  <td className="py-2 pr-2 text-right font-mono text-profit">{row.triggeredCount}</td>
                  <td className="py-2 text-right">
                    {row.topSymbol ? (
                      <button
                        type="button"
                        onClick={() => onOpenChart(row.topSymbol!)}
                        className="font-mono font-medium text-buy hover:underline"
                      >
                        {row.topSymbol}
                      </button>
                    ) : (
                      <span className="text-fg-muted">n/a</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complete Strategy Vault Cards (All 122) */}
      {filteredVault.length === 0 ? (
        <div className="ob-card flex flex-col items-center justify-center gap-2 p-8 text-center text-xs text-fg-muted">
          <div className="text-sm font-semibold text-fg">No strategies match your active filters.</div>
          <button
            type="button"
            onClick={() => {
              onChangeMode("all");
              setStyleFilter("all");
              setPopularityFilter("all");
              setOnlyExecutable(false);
              setOnlyRepaintSafe(false);
              setOnlyStarred(false);
            }}
            className="rounded-md border border-buy/50 bg-buy/12 px-3 py-1.5 font-medium text-buy hover:bg-buy/20"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredVault.map((s) => {
            const live = liveById.get(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedStrategy(s)}
                title={`${s.summary}\n\nClick for full playbook`}
                className="cv-auto ob-card ob-card-hover group flex flex-col justify-between p-4 text-left"
              >
                <div className="w-full">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {favIds.includes(s.id) && <Star className="h-3.5 w-3.5 fill-accent text-accent" />}
                        <span className="rounded-[4px] border border-buy/40 bg-buy/10 px-2 py-0.5 text-[10.5px] font-medium capitalize text-buy">
                          {s.mode}
                        </span>
                        <span className="rounded-[4px] border border-border-subtle bg-sink px-2 py-0.5 text-[10.5px] text-fg-secondary">
                          {s.style}
                        </span>
                        {s.executableInEngine && (
                          <span className="rounded-[4px] border border-profit/45 bg-profit/10 px-2 py-0.5 text-[10.5px] font-medium text-profit">
                            Backtest
                          </span>
                        )}
                        {s.repaintRisk && (
                          <span className="flex items-center gap-1 rounded-[4px] border border-loss/40 bg-loss/10 px-1.5 py-0.5 text-[10.5px] font-medium text-loss">
                            <AlertTriangle className="h-3 w-3" />
                            Repaint
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-fg transition-colors group-hover:text-accent">
                        {s.name}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-[4px] border border-border-subtle bg-sink px-1.5 py-0.5 font-mono text-[10.5px] text-fg-muted">
                      {s.timeframe}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-secondary">{s.summary}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-fg-muted">
                    <span className="font-medium text-buy">Indicators:</span>
                    <span className="truncate text-fg-secondary">{s.indicators}</span>
                  </div>

                  <div className="mt-2.5 flex items-start gap-1.5 rounded-md border border-accent/30 bg-accent/10 px-2.5 py-1.5 text-[11px] leading-snug text-accent">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="line-clamp-2">{s.riskNote}</span>
                  </div>
                </div>

                <div className="mt-3 w-full border-t border-border-subtle pt-2.5 text-[11px] tabular-nums">
                  <div className="flex items-center justify-between text-fg-muted">
                    <span className="font-mono">WR {s.typicalProfile.winRateRange}</span>
                    <span className="font-mono">PF {s.typicalProfile.profitFactorRange}</span>
                    <span className="font-medium text-accent group-hover:underline">Playbook</span>
                  </div>
                  {live && (
                    <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-fg">
                      <span className="font-medium text-profit">
                        Live {live.avgWinRatePct.toFixed(0)}% WR, {live.avgExpectancyR >= 0 ? "+" : ""}
                        {live.avgExpectancyR.toFixed(2)}R
                      </span>
                      <span className="text-fg-muted">{live.totalTrades} trades</span>
                    </div>
                  )}
                  <div className="mt-1 truncate text-[10.5px] text-fg-muted">{s.sourceTag}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedStrategy && (
        <StrategyPlaybookModal
          strategy={selectedStrategy}
          onClose={() => setSelectedStrategy(null)}
          onOpenTicket={onOpenTicket}
        />
      )}
    </div>
  );
}
