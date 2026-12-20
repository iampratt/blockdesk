"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, BookMarked, Download, Flame, ShieldAlert, Star } from "lucide-react";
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
    <div className="ob-stage-bg flex h-full flex-col gap-4 overflow-y-auto p-4 sm:p-5">
      {/* Header */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BookMarked className="h-4 w-4 text-buy" />
            <h2 className="text-base font-bold tracking-tight text-fg">Strategy Vault &amp; Live Regime Leaderboard</h2>
            <span className="rounded-full border border-profit/40 bg-profit/12 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-profit">
              {TOTAL_STRATEGY_COUNT} Strategies
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Hover any card for quick preview, or click to open the full Playbook popup with mode fit matrix &amp; &quot;What To Do When…&quot; rules.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPicks}
          className="rounded-lg border border-profit/45 bg-profit/15 px-3.5 py-2 text-xs font-semibold text-profit transition-colors hover:bg-profit/25"
        >
          See Best Picks Now →
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border-subtle bg-canvas/80 p-1">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => onChangeMode(m.key)}
              className={`rounded-[2px] px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                mode === m.key
                  ? "bg-elevated text-profit shadow-sm ring-1 ring-profit/30"
                  : "text-fg-muted hover:text-fg"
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
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              onlyStarred ? "border-warning/50 bg-warning/15 text-warning" : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            <Star className={`h-3 w-3 ${onlyStarred ? "fill-warning" : ""}`} />
            Starred ({favIds.length})
          </button>
          <button
            type="button"
            onClick={() => setOnlyExecutable((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              onlyExecutable ? "border-buy/50 bg-buy/15 text-buy" : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            Backtest (18)
          </button>
          <button
            type="button"
            onClick={() => setOnlyRepaintSafe((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              onlyRepaintSafe ? "border-profit/50 bg-profit/15 text-profit" : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            Repaint-Safe
          </button>
          <select
            value={popularityFilter}
            onChange={(e) => setPopularityFilter(e.target.value)}
            aria-label="Filter by popularity"
            className="h-8 rounded-lg border border-border-input bg-surface px-2 text-[11px] text-fg outline-none focus:border-buy"
          >
            <option value="all">All Popularity</option>
            <option value="Iconic">Iconic</option>
            <option value="Very Popular">Very Popular</option>
            <option value="Popular">Popular</option>
          </select>
          <select
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="h-8 rounded-lg border border-border-input bg-surface px-2.5 text-[11px] text-fg outline-none focus:border-buy"
          >
            <option value="all">All Styles ({filteredVault.length})</option>
            <option value="Momentum">Momentum</option>
            <option value="Mean Reversion">Mean Reversion</option>
            <option value="Smart Money">Smart Money</option>
            <option value="Breakout">Breakout</option>
            <option value="Rotation">Rotation</option>
            <option value="Income / Vol">Income / Vol</option>
          </select>
          <button
            type="button"
            onClick={exportVaultCsv}
            className="flex h-8 items-center gap-1 rounded-lg border border-border-input bg-canvas px-2.5 text-[11px] font-medium text-fg-secondary hover:text-fg"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Live Leaderboard Table */}
      <div className="ob-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-profit">
            <Flame className="h-3.5 w-3.5" />
            <span>
              Live Leaderboard · {(mode === "all" ? "intraday" : mode).toUpperCase()} ({data?.dominantRegime.label ?? "loading"})
            </span>
          </div>
          {loading && <span className="text-[10px] text-fg-muted">Refreshing live stats…</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[10.5px] tabular-nums">
            <thead className="border-b border-border-subtle text-[9.5px] uppercase text-fg-muted">
              <tr>
                <th className="py-1.5 pr-2">Rank</th>
                <th className="py-1.5 pr-2">Strategy</th>
                <th className="py-1.5 pr-2">Style</th>
                <th className="py-1.5 pr-2">Best Regime</th>
                <th className="py-1.5 pr-2 text-right">Avg WR</th>
                <th className="py-1.5 pr-2 text-right">Exp (R)</th>
                <th className="py-1.5 pr-2 text-right">PF</th>
                <th className="py-1.5 pr-2 text-right">Trades</th>
                <th className="py-1.5 pr-2 text-right">Active</th>
                <th className="py-1.5 text-right">Top Symbol</th>
              </tr>
            </thead>
            <tbody>
              {(data?.leaderboard ?? []).map((row, idx) => (
                <tr key={row.definition.id} className="border-b border-border-subtle/50 hover:bg-elevated/40">
                  <td className="py-1.5 pr-2 font-bold text-fg-muted">#{idx + 1}</td>
                  <td className="py-1.5 pr-2 font-semibold text-fg">{row.definition.name}</td>
                  <td className="py-1.5 pr-2 text-fg-secondary">{row.definition.style}</td>
                  <td className="py-1.5 pr-2 text-warning">{row.bestFitRegime.replace(/_/g, " ")}</td>
                  <td className="py-1.5 pr-2 text-right text-fg">{row.avgWinRatePct.toFixed(1)}%</td>
                  <td className={`py-1.5 pr-2 text-right font-bold ${row.avgExpectancyR >= 0 ? "text-profit" : "text-loss"}`}>
                    {row.avgExpectancyR >= 0 ? "+" : ""}
                    {row.avgExpectancyR.toFixed(2)}R
                  </td>
                  <td className="py-1.5 pr-2 text-right text-fg">{row.avgProfitFactor.toFixed(2)}</td>
                  <td className="py-1.5 pr-2 text-right text-fg-muted">{row.totalTrades}</td>
                  <td className="py-1.5 pr-2 text-right text-profit">{row.triggeredCount}</td>
                  <td className="py-1.5 text-right">
                    {row.topSymbol ? (
                      <button
                        type="button"
                        onClick={() => onOpenChart(row.topSymbol!)}
                        className="font-semibold text-buy underline-offset-2 hover:underline"
                      >
                        {row.topSymbol}
                      </button>
                    ) : (
                      <span className="text-fg-muted">—</span>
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
            className="rounded-lg border border-buy/45 bg-buy/12 px-3 py-1.5 font-semibold text-buy hover:bg-buy/20"
          >
            Reset All Filters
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
              title={`${s.summary}\n\nClick for full "What To Do When…" Playbook`}
              className="ob-card ob-card-hover group flex flex-col justify-between p-4 text-left"
            >
              <div className="w-full">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {favIds.includes(s.id) && (
                        <Star className="h-3 w-3 fill-warning text-warning" />
                      )}
                      <span className="rounded-full border border-buy/40 bg-buy/10 px-2 py-0.5 text-[10px] font-semibold capitalize text-buy">
                        {s.mode}
                      </span>
                      <span className="rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-[10px] text-fg-secondary">
                        {s.style}
                      </span>
                      {s.executableInEngine && (
                        <span className="rounded-full border border-profit/45 bg-profit/10 px-2 py-0.5 text-[10px] font-semibold text-profit">
                          Backtest
                        </span>
                      )}
                      {s.repaintRisk && (
                        <span className="flex items-center gap-0.5 rounded-full bg-loss/10 px-1.5 py-0.5 text-[10px] font-medium text-loss">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Repaint
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-fg transition-colors group-hover:text-profit">
                      {s.name}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-fg-muted">
                    {s.timeframe}
                  </span>
                </div>

                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-fg-secondary">{s.summary}</p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-fg-muted">
                  <span className="font-medium text-buy">Indicators:</span>
                  <span className="truncate text-fg-secondary">{s.indicators}</span>
                </div>

                <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-warning/25 bg-warning/6 px-2.5 py-1.5 text-[10.5px] leading-snug text-warning">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="line-clamp-2">{s.riskNote}</span>
                </div>
              </div>

              <div className="mt-3 w-full border-t border-border-subtle pt-2.5 text-[11px] tabular-nums">
                <div className="flex items-center justify-between font-mono text-fg-muted">
                  <span>WR {s.typicalProfile.winRateRange}</span>
                  <span>PF {s.typicalProfile.profitFactorRange}</span>
                  <span className="font-sans font-semibold text-profit group-hover:underline">Playbook →</span>
                </div>
                {live && (
                  <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-fg">
                    <span className="font-semibold text-profit">
                      LIVE: {live.avgWinRatePct.toFixed(0)}% WR · {live.avgExpectancyR >= 0 ? "+" : ""}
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
