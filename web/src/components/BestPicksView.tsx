"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, CandlestickChart, Clock, Download, Flame, ShieldAlert, Sparkles } from "lucide-react";
import { fmtPx } from "@/lib/format";
import { TOTAL_STRATEGY_COUNT } from "@/lib/strategyCatalog";
import type { StrategyIntelligencePayload } from "@/lib/strategyScan";
import type { TradingMode } from "@/lib/universe";

interface Props {
  search: string;
  mode: TradingMode;
  market: "all" | "india" | "us" | "crypto";
  apiBase: string;
  onChangeMode: (m: TradingMode) => void;
  onOpenChart: (symbol: string) => void;
  onOpenRisk: () => void;
  onOpenVault: () => void;
}

const MODE_OPTIONS: Array<{ key: TradingMode; label: string }> = [
  { key: "intraday", label: "Intraday" },
  { key: "interday", label: "Interday (Swing)" },
  { key: "longterm", label: "Long-Term" },
  { key: "etf", label: "ETFs" },
  { key: "options", label: "Options" },
  { key: "crypto", label: "Crypto" },
];

export function BestPicksView({
  search,
  mode,
  market,
  apiBase,
  onChangeMode,
  onOpenChart,
  onOpenRisk,
  onOpenVault,
}: Props) {
  const effectiveMode: TradingMode = mode === "all" ? "intraday" : mode;
  const [data, setData] = useState<StrategyIntelligencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [onlyTriggered, setOnlyTriggered] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${apiBase}/api/strategies?mode=${encodeURIComponent(effectiveMode)}&market=${encodeURIComponent(market)}`)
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
  }, [apiBase, effectiveMode, market]);

  const q = search.trim().toLowerCase();
  const picks = (data?.picks ?? []).filter((p) => {
    if (onlyTriggered && !(p.bestStrategy.triggered || p.bestStrategy.status === "WATCH")) return false;
    if (
      q &&
      !p.ticker.toLowerCase().includes(q) &&
      !p.bestStrategy.strategyName.toLowerCase().includes(q) &&
      !p.regime.label.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const activeLabel = MODE_OPTIONS.find((m) => m.key === effectiveMode)?.label ?? effectiveMode;

  return (
    <div className="ob-stage-bg flex h-full w-full flex-col gap-4 overflow-y-auto p-4 sm:p-5">
      {/* Header + Mode Strip */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-profit" />
            <h2 className="text-base font-semibold tracking-tight text-fg">
              Best setups right now ({activeLabel})
            </h2>
            {data && (
              <span
                className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
                  data.source === "LIVE"
                    ? "border-profit/45 bg-profit/12 text-profit"
                    : "border-accent/45 bg-accent/12 text-accent"
                }`}
              >
                {data.source === "LIVE" ? "Live" : "Sample"}{" "}
                <span className="font-mono tabular-nums">
                  {data.symbolsScanned} syms, {data.timeframe}
                </span>
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Ranks live instruments by regime-matched strategy expectancy (net of market fees). Research and decision support only. Past results do not predict future outcomes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md border border-border-subtle bg-sink p-1">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onChangeMode(opt.key)}
              className={`rounded-[4px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                effectiveMode === opt.key
                  ? "border-accent/55 bg-accent/15 text-accent"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Context Strip */}
      {loading && !data && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="ob-skeleton h-24" />
          <div className="ob-skeleton h-24" />
          <div className="ob-skeleton h-24" />
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="ob-card p-4 text-xs">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-fg-muted">
              <Clock className="h-3.5 w-3.5 text-buy" />
              <span>Active market window</span>
            </div>
            <div className="mb-1.5 text-sm font-semibold text-fg">{data.session.headline}</div>
            <div className="flex flex-wrap gap-3 font-mono text-[11px] tabular-nums text-fg-secondary">
              <span>
                NSE{" "}
                <strong className={data.session.indiaStatus === "OPEN" ? "text-profit" : "text-fg-muted"}>
                  {data.session.indiaStatus === "OPEN" ? "Open" : "Closed"}
                </strong>{" "}
                ({data.session.istTime})
              </span>
              <span>
                US{" "}
                <strong className={data.session.usStatus === "OPEN" ? "text-profit" : "text-fg-muted"}>
                  {data.session.usStatus === "OPEN" ? "Open" : "Closed"}
                </strong>{" "}
                ({data.session.etTime})
              </span>
              <span>
                Crypto <strong className="text-profit">24/7</strong>
              </span>
            </div>
          </div>

          <div className="ob-card p-4 text-xs">
            <div className="mb-1.5 text-[11px] font-medium text-fg-muted">Detected dominant regime</div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-accent">{data.dominantRegime.label}</span>
              <span className="rounded-[4px] border border-accent/40 bg-accent/12 px-2 py-0.5 text-[10.5px] font-medium text-accent">
                {data.dominantRegime.regime.replace(/_/g, " ").toLowerCase()}
              </span>
            </div>
            <div className="mt-1.5 text-xs text-fg-secondary">
              Favored styles: <span className="font-medium text-fg">{data.dominantRegime.recommendedStyles.join(", ")}</span>
            </div>
          </div>

          <div className="ob-hero-card-bull p-4 text-xs">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-profit">
              <span className="flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5" />
                Top strategy working now
              </span>
              <button
                type="button"
                onClick={onOpenVault}
                className="flex items-center gap-0.5 text-fg-secondary underline hover:text-fg"
              >
                View all {TOTAL_STRATEGY_COUNT}
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
            {data.bestStrategyNow ? (
              <>
                <div className="truncate text-sm font-semibold text-fg">{data.bestStrategyNow.definition.name}</div>
                <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[11px] tabular-nums">
                  <span className="font-medium text-profit">
                    Exp {data.bestStrategyNow.avgExpectancyR >= 0 ? "+" : ""}
                    {data.bestStrategyNow.avgExpectancyR.toFixed(2)}R
                  </span>
                  <span className="text-fg-secondary">WR {data.bestStrategyNow.avgWinRatePct.toFixed(1)}%</span>
                  <span className="text-fg-secondary">PF {data.bestStrategyNow.avgProfitFactor.toFixed(2)}</span>
                  <span className="text-fg-muted">{data.bestStrategyNow.triggeredCount} active</span>
                </div>
              </>
            ) : (
              <div className="text-fg-muted">Evaluating strategies…</div>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-fg-muted">
          Showing <strong className="font-mono text-fg">{picks.length}</strong> ranked candidates for{" "}
          <strong className="text-fg">{activeLabel}</strong> ({market === "all" ? "All markets" : market.toUpperCase()})
        </span>
        <div className="flex items-center gap-3">
          {picks.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const header = "symbol,ticker,mode,strategy,status,score,entry,stop,target,rr,regime";
                const lines = picks.map((p) =>
                  [
                    p.symbol,
                    p.ticker,
                    effectiveMode,
                    `"${p.bestStrategy.strategyName}"`,
                    p.bestStrategy.status,
                    p.bestStrategy.score,
                    p.bestStrategy.entry,
                    p.bestStrategy.stop,
                    p.bestStrategy.target,
                    p.bestStrategy.rr,
                    p.regime.regime,
                  ].join(",")
                );
                const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `blockdesk-picks-${effectiveMode}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-1.5 rounded-md border border-border-input bg-surface px-2.5 py-1 text-[11.5px] font-medium text-fg-secondary transition-colors hover:text-fg"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          )}
          <label className="flex cursor-pointer items-center gap-1.5 text-fg-secondary">
            <input
              type="checkbox"
              checked={onlyTriggered}
              onChange={(e) => setOnlyTriggered(e.target.checked)}
              className="accent-[var(--color-accent)]"
            />
            <span>Only Triggered / Watch</span>
          </label>
        </div>
      </div>

      {/* Candidate Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="ob-skeleton h-48" />
          <div className="ob-skeleton h-48" />
          <div className="ob-skeleton h-48" />
        </div>
      ) : picks.length === 0 ? (
        <div className="ob-card flex h-44 items-center justify-center p-4 text-center text-xs text-fg-muted">
          No setups match this filter right now. Try switching market to All or unchecking “Only Triggered / Watch”.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {picks.map((p, idx) => {
            const st = p.bestStrategy;
            const isBull = st.direction === "BULLISH";
            const isIncome = st.direction === "NEUTRAL_INCOME";
            const cardTone = isIncome
              ? "rounded-lg border border-buy/45 bg-surface"
              : isBull
              ? "ob-hero-card-bull"
              : "ob-hero-card-bear";
            return (
              <div key={p.symbol} className={`cv-auto flex flex-col justify-between gap-2.5 p-3.5 ${cardTone}`}>
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-[4px] border border-border-subtle bg-sink px-1.5 py-[1px] font-mono text-[10px] text-fg-muted">
                          #{idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-fg">{p.ticker}</span>
                        <span
                          className={`rounded-[4px] px-1.5 py-[1px] text-[10px] font-semibold ${
                            isIncome ? "ob-badge-buy" : isBull ? "ob-badge-bull" : "ob-badge-bear"
                          }`}
                        >
                          {isIncome ? "Income" : isBull ? "Bullish" : "Bearish"}
                        </span>
                        <span
                          className={`rounded-[4px] border px-1.5 py-[1px] text-[10px] font-medium ${
                            st.status === "TRIGGERED"
                              ? "border-profit/55 bg-profit/15 text-profit"
                              : st.status === "WATCH"
                              ? "border-accent/55 bg-accent/15 text-accent"
                              : "border-border-subtle text-fg-muted"
                          }`}
                        >
                          {st.status === "TRIGGERED" ? "Triggered" : st.status === "WATCH" ? "Watch" : st.status.toLowerCase()}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
                        <span>{p.market.toUpperCase()}</span>
                        <span className="font-mono tabular-nums text-fg-secondary">{fmtPx(p.price, p.currency)}</span>
                        <span>{p.regime.label}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-medium leading-none tabular-nums text-fg">{st.score}</div>
                      <div className="mt-0.5 text-[10px] text-fg-muted">Edge</div>
                    </div>
                  </div>

                  <div className="mt-2.5 rounded-md border border-border-subtle bg-sink p-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="truncate font-semibold text-fg">{st.strategyName}</span>
                      <span
                        className={`shrink-0 rounded-[4px] px-1.5 py-[1px] text-[10px] font-medium ${
                          st.regimeFit === "BEST FIT"
                            ? "bg-profit/18 text-profit"
                            : st.regimeFit === "AVOID"
                            ? "bg-loss/18 text-loss"
                            : "bg-elevated text-fg-secondary"
                        }`}
                      >
                        {st.regimeFit === "BEST FIT" ? "Best fit" : st.regimeFit === "AVOID" ? "Avoid" : "Neutral"}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-fg-secondary">{st.reason}</div>
                  </div>

                  <dl className="mt-2.5 grid grid-cols-4 gap-1.5 rounded-md border border-border-subtle bg-sink px-2.5 py-1.5 text-[11px] tabular-nums">
                    <div>
                      <dt className="text-[10px] text-fg-muted">Entry</dt>
                      <dd className="font-mono font-medium text-fg">{fmtPx(st.entry, p.currency)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-fg-muted">Stop</dt>
                      <dd className="font-mono font-medium text-loss">{fmtPx(st.stop, p.currency)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-fg-muted">Target</dt>
                      <dd className="font-mono font-medium text-profit">{fmtPx(st.target, p.currency)}</dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-[10px] text-fg-muted">R:R</dt>
                      <dd className="font-mono font-medium text-fg">1:{st.rr.toFixed(1)}</dd>
                    </div>
                  </dl>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                    <span className={st.expectancyR >= 0 ? "font-medium text-profit" : "font-medium text-loss"}>
                      Exp {st.expectancyR >= 0 ? "+" : ""}
                      {st.expectancyR.toFixed(2)}R
                    </span>
                    <span className="text-fg-secondary">WR {st.winRatePct.toFixed(0)}%</span>
                    <span className="text-fg-secondary">PF {st.profitFactor.toFixed(2)}</span>
                    <span className="text-fg-muted">n={st.trades}</span>
                  </div>
                  {st.lowSample && (
                    <div className="mt-1.5 rounded-[4px] border border-accent/40 bg-accent/12 px-2 py-1 text-[10.5px] text-accent">
                      Low sample size (n={st.trades}): treat as watchlist idea only.
                    </div>
                  )}

                  {p.alternateStrategies.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1 text-[10.5px] text-fg-muted">
                      <span>Also:</span>
                      {p.alternateStrategies.map((alt) => (
                        <span key={alt.strategyId} className="rounded-[4px] border border-border-subtle px-1.5 py-[1px] text-fg-secondary">
                          {alt.shortName} <span className="font-mono">({alt.score})</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-1 grid grid-cols-2 gap-1.5 border-t border-border-subtle pt-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenChart(p.symbol)}
                    className="flex items-center justify-center gap-1 rounded-md border border-border-input bg-elevated py-1.5 text-[11.5px] font-medium text-fg transition-colors hover:border-accent/60 hover:text-accent"
                  >
                    <CandlestickChart className="h-3.5 w-3.5" />
                    Chart
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenRisk}
                    className="flex items-center justify-center gap-1 rounded-md border border-accent/50 bg-accent/12 py-1.5 text-[11.5px] font-medium text-accent transition-colors hover:bg-accent/20"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Size risk
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
