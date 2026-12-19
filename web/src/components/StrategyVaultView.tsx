"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, BookMarked, Flame, ShieldAlert } from "lucide-react";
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
  const [selectedStrategy, setSelectedStrategy] = useState<RichStrategy | null>(null);
  const [onlyExecutable, setOnlyExecutable] = useState(false);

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
    if (onlyExecutable && !s.executableInEngine) return false;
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

  const liveById = new Map((data?.leaderboard ?? []).map((row) => [row.definition.id, row]));

  return (
    <div className="ob-stage-bg flex h-full flex-col gap-3 overflow-y-auto p-3.5 font-mono">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-border-subtle bg-surface/95 p-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BookMarked className="h-4 w-4 text-buy" />
            <h2 className="text-sm font-bold text-fg">Strategy Vault & Live Regime Leaderboard</h2>
            <span className="border border-profit/45 bg-profit/12 px-1.5 py-0.5 text-[9px] font-bold text-profit">
              {TOTAL_STRATEGY_COUNT} TRADINGVIEW & QUANT STRATEGIES
            </span>
          </div>
          <p className="mt-0.5 text-[10.5px] text-fg-muted">
            Hover any card for quick preview, or click to open the full Playbook popup with mode fit matrix &amp; &quot;What To Do When…&quot; rules.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPicks}
          className="border border-profit/50 bg-profit/15 px-3 py-1.5 text-[10.5px] font-bold uppercase text-profit hover:bg-profit/25"
        >
          See Best Picks Now →
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => onChangeMode(m.key)}
              className={`border px-2.5 py-1 text-[10px] font-semibold uppercase ${
                mode === m.key
                  ? "border-profit bg-profit/15 text-profit"
                  : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyExecutable((v) => !v)}
            className={`border px-2 py-1 text-[10px] font-semibold ${
              onlyExecutable
                ? "border-buy bg-buy/15 text-buy"
                : "border-border-subtle bg-surface text-fg-muted hover:text-fg"
            }`}
          >
            Engine Backtestable (18)
          </button>
          <select
            value={styleFilter}
            onChange={(e) => setStyleFilter(e.target.value)}
            className="border border-border-input bg-surface px-2 py-1 text-[10px] text-fg"
          >
            <option value="all">All Styles ({filteredVault.length})</option>
            <option value="Momentum">Momentum</option>
            <option value="Mean Reversion">Mean Reversion</option>
            <option value="Smart Money">Smart Money</option>
            <option value="Breakout">Breakout</option>
            <option value="Rotation">Rotation</option>
            <option value="Income / Vol">Income / Vol</option>
          </select>
        </div>
      </div>

      {/* Live Leaderboard Table */}
      <div className="border border-border-subtle bg-surface/95 p-3">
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
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {filteredVault.map((s) => {
          const live = liveById.get(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedStrategy(s)}
              title={`${s.summary}\n\nClick for full "What To Do When…" Playbook`}
              className="group flex flex-col justify-between border border-border-subtle bg-surface/95 p-3 text-left transition-colors hover:border-profit/60 hover:bg-elevated/35"
            >
              <div className="w-full">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="border border-buy/40 bg-buy/10 px-1.5 py-[1px] text-[8px] font-bold uppercase text-buy">
                        {s.mode}
                      </span>
                      <span className="border border-border-subtle px-1.5 py-[1px] text-[8px] uppercase text-fg-secondary">
                        {s.style}
                      </span>
                      <span className="border border-warning/35 bg-warning/8 px-1.5 py-[1px] text-[8px] text-warning">
                        {s.popularity}
                      </span>
                      {s.executableInEngine && (
                        <span className="border border-profit/45 bg-profit/10 px-1.5 py-[1px] text-[8px] font-bold uppercase text-profit">
                          Backtest
                        </span>
                      )}
                      {s.repaintRisk && (
                        <span className="flex items-center gap-0.5 text-[8px] text-loss">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Repaint
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-xs font-bold text-fg group-hover:text-profit">{s.name}</h3>
                  </div>
                  <span className="shrink-0 text-[9px] text-fg-muted">{s.timeframe}</span>
                </div>

                <p className="mt-1.5 text-[10px] leading-snug text-fg-secondary">{s.summary}</p>

                <div className="mt-2 space-y-1 border-t border-border-subtle pt-2 text-[9.5px]">
                  <div>
                    <span className="font-bold text-buy">TOOLS: </span>
                    <span className="text-fg-secondary">{s.indicators}</span>
                  </div>
                  <div>
                    <span className="font-bold text-profit">ENTRY: </span>
                    <span className="text-fg-secondary">{s.entryRule}</span>
                  </div>
                  <div>
                    <span className="font-bold text-loss">EXIT: </span>
                    <span className="text-fg-secondary">{s.exitRule}</span>
                  </div>
                </div>

                <div className="mt-2 flex items-start gap-1 border border-warning/30 bg-warning/5 p-1.5 text-[9px] text-warning">
                  <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>{s.riskNote}</span>
                </div>
              </div>

              <div className="mt-2 w-full border-t border-border-subtle pt-2 text-[9px] tabular-nums">
                <div className="flex items-center justify-between text-fg-muted">
                  <span>WR: {s.typicalProfile.winRateRange}</span>
                  <span>PF: {s.typicalProfile.profitFactorRange}</span>
                  <span className="font-bold text-profit group-hover:underline">Open Playbook →</span>
                </div>
                {live && (
                  <div className="mt-1 flex items-center justify-between text-fg">
                    <span className="font-semibold text-profit">
                      LIVE: {live.avgWinRatePct.toFixed(0)}% WR · {live.avgExpectancyR >= 0 ? "+" : ""}
                      {live.avgExpectancyR.toFixed(2)}R
                    </span>
                    <span className="text-fg-muted">{live.totalTrades} trades</span>
                  </div>
                )}
                <div className="mt-1 truncate text-[8.5px] text-fg-muted">{s.sourceTag}</div>
              </div>
            </button>
          );
        })}
      </div>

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
