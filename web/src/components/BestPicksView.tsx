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
    if (q && !p.ticker.toLowerCase().includes(q) && !p.bestStrategy.strategyName.toLowerCase().includes(q) && !p.regime.label.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="ob-stage-bg flex h-full flex-col gap-4 overflow-y-auto p-4 sm:p-5">
      {/* Header + Mode Strip */}
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-profit" />
            <h2 className="text-base font-bold tracking-tight text-fg">
              Best Setups Right Now · {MODE_OPTIONS.find((m) => m.key === effectiveMode)?.label}
            </h2>
            {data && (
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase ${
                  data.source === "LIVE"
                    ? "border-profit/40 bg-profit/12 text-profit"
                    : "border-warning/40 bg-warning/10 text-warning"
                }`}
              >
                {data.source} · {data.symbolsScanned} syms · {data.timeframe}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Ranks live instruments by regime-matched strategy expectancy (net of market fees). Research &amp; decision support only · Past results do not predict future outcomes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border-subtle bg-canvas/80 p-1">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => onChangeMode(opt.key)}
              className={`rounded-[2px] px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                effectiveMode === opt.key
                  ? "border-profit bg-profit/15 text-profit"
                  : "border-border-subtle bg-canvas text-fg-muted hover:text-fg"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Context Strip: Session Window | Dominant Regime | Winning Strategy Now */}
      {loading && !data && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="ob-skeleton h-24" />
          <div className="ob-skeleton h-24" />
          <div className="ob-skeleton h-24" />
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {/* Session */}
          <div className="ob-card p-4 text-xs">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
              <Clock className="h-3.5 w-3.5 text-buy" />
              <span>Active Market Window</span>
            </div>
            <div className="mb-1.5 text-sm font-semibold text-fg">{data.session.headline}</div>
            <div className="flex flex-wrap gap-3 font-mono text-[10.5px] tabular-nums text-fg-secondary">
              <span>
                NSE:{" "}
                <strong className={data.session.indiaStatus === "OPEN" ? "text-profit" : "text-fg-muted"}>
                  {data.session.indiaStatus}
                </strong>{" "}
                ({data.session.istTime})
              </span>
              <span>
                US:{" "}
                <strong className={data.session.usStatus === "OPEN" ? "text-profit" : "text-fg-muted"}>
                  {data.session.usStatus}
                </strong>{" "}
                ({data.session.etTime})
              </span>
              <span>
                CRYPTO: <strong className="text-profit">24/7</strong>
              </span>
            </div>
          </div>

          {/* Dominant Regime */}
          <div className="ob-card p-4 text-xs">
            <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
              Detected Dominant Regime
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-warning">{data.dominantRegime.label}</span>
              <span className="rounded-full border border-warning/35 bg-warning/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-warning">
                {data.dominantRegime.regime.replace(/_/g, " ")}
              </span>
            </div>
            <div className="mt-1.5 text-xs text-fg-secondary">
              Favored styles: <span className="font-medium text-fg">{data.dominantRegime.recommendedStyles.join(" · ")}</span>
            </div>
          </div>

          {/* Best Strategy Now */}
          <div className="ob-hero-card-bull p-4 text-xs">
            <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-profit">
              <span className="flex items-center gap-1">
                <Flame className="h-3.5 w-3.5" />
                Top Strategy Working Now
              </span>
              <button type="button" onClick={onOpenVault} className="font-sans normal-case text-fg-secondary underline hover:text-fg">
                View All {TOTAL_STRATEGY_COUNT} →
              </button>
            </div>
            {data.bestStrategyNow ? (
              <>
                <div className="truncate text-sm font-bold text-fg">{data.bestStrategyNow.definition.name}</div>
                <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[11px] tabular-nums">
                  <span className="font-semibold text-profit">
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
          <strong className="uppercase text-fg">{effectiveMode}</strong> ({market.toUpperCase()})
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
              className="flex items-center gap-1 rounded-md border border-border-input bg-surface px-2.5 py-1 text-[11px] font-medium text-fg-secondary hover:text-fg"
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
            className="accent-profit"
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
        <div className="flex h-44 items-center justify-center border border-border-subtle bg-surface font-mono text-xs text-fg-muted">
          No setups match this filter right now. Try switching market to ALL or unchecking "Only Triggered / Watch".
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {picks.map((p, idx) => {
            const st = p.bestStrategy;
            const isBull = st.direction === "BULLISH";
            const isIncome = st.direction === "NEUTRAL_INCOME";
            const cardTone = isIncome
              ? "border-buy/40 bg-gradient-to-br from-buy/10 via-surface to-surface"
              : isBull
              ? "ob-hero-card-bull"
              : "ob-hero-card-bear";
            return (
              <div key={p.symbol} className={`flex flex-col justify-between gap-2 rounded-[2px] p-3 font-mono ${cardTone}`}>
                <div>
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="border border-border-subtle bg-canvas px-1 text-[9px] font-bold text-fg-muted">
                          #{idx + 1}
                        </span>
                        <span className="text-sm font-bold text-fg">{p.ticker}</span>
                        <span
                          className={`rounded-[2px] px-1.5 py-[1px] text-[8px] font-bold uppercase ${
                            isIncome ? "ob-badge-buy" : isBull ? "ob-badge-bull" : "ob-badge-bear"
                          }`}
                        >
                          {isIncome ? "INCOME" : isBull ? "BULLISH" : "BEARISH"}
                        </span>
                        <span
                          className={`border px-1 py-[1px] text-[8px] font-bold uppercase ${
                            st.status === "TRIGGERED"
                              ? "border-profit/60 bg-profit/15 text-profit"
                              : st.status === "WATCH"
                              ? "border-warning/60 bg-warning/15 text-warning"
                              : "border-border-subtle text-fg-muted"
                          }`}
                        >
                          {st.status}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[9.5px] text-fg-muted">
                        {p.market.toUpperCase()} · {fmtPx(p.price, p.currency)} · {p.regime.label}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold leading-none tabular-nums text-fg">{st.score}</div>
                      <div className="text-[8px] uppercase text-fg-muted">EDGE</div>
                    </div>
                  </div>

                  {/* Matched Strategy */}
                  <div className="mt-2 border border-border-subtle bg-canvas/85 p-2">
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="truncate font-bold text-fg">{st.strategyName}</span>
                      <span
                        className={`shrink-0 px-1 py-[0.5px] text-[8px] font-bold uppercase ${
                          st.regimeFit === "BEST FIT"
                            ? "bg-profit/20 text-profit"
                            : st.regimeFit === "AVOID"
                            ? "bg-loss/20 text-loss"
                            : "bg-elevated text-fg-secondary"
                        }`}
                      >
                        {st.regimeFit}
                      </span>
                    </div>
                    <div className="mt-1 text-[9.5px] leading-snug text-fg-secondary">{st.reason}</div>
                  </div>

                  {/* Entry / Stop / Target / R:R */}
                  <div className="mt-2 grid grid-cols-4 gap-1 border border-border-subtle bg-canvas/70 px-2 py-1.5 text-[9.5px] tabular-nums">
                    <div>
                      <div className="text-[8px] text-fg-muted">ENTRY</div>
                      <div className="font-semibold text-fg">{fmtPx(st.entry, p.currency)}</div>
                    </div>
                    <div>
                      <div className="text-[8px] text-fg-muted">STOP</div>
                      <div className="font-semibold text-loss">{fmtPx(st.stop, p.currency)}</div>
                    </div>
                    <div>
                      <div className="text-[8px] text-fg-muted">TARGET</div>
                      <div className="font-semibold text-profit">{fmtPx(st.target, p.currency)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[8px] text-fg-muted">R:R</div>
                      <div className="font-bold text-fg">1:{st.rr.toFixed(1)}</div>
                    </div>
                  </div>

                  {/* Real Backtest Stats */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[9.5px] tabular-nums">
                    <span className={st.expectancyR >= 0 ? "text-profit font-semibold" : "text-loss font-semibold"}>
                      Exp {st.expectancyR >= 0 ? "+" : ""}
                      {st.expectancyR.toFixed(2)}R
                    </span>
                    <span className="text-fg-secondary">WR {st.winRatePct.toFixed(0)}%</span>
                    <span className="text-fg-secondary">PF {st.profitFactor.toFixed(2)}</span>
                    <span className="text-fg-muted">n={st.trades}</span>
                  </div>
                  {st.lowSample && (
                    <div className="mt-1 border border-warning/35 bg-warning/10 px-1.5 py-0.5 text-[8.5px] text-warning">
                      Low sample size (n={st.trades}) — treat as watchlist idea only.
                    </div>
                  )}

                  {p.alternateStrategies.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1 text-[8.5px] text-fg-muted">
                      <span>Also:</span>
                      {p.alternateStrategies.map((alt) => (
                        <span key={alt.strategyId} className="border border-border-subtle px-1 text-fg-secondary">
                          {alt.shortName} ({alt.score})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-1 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenChart(p.symbol)}
                    className="flex items-center justify-center gap-1 border border-border-input bg-elevated py-1 text-[10px] font-semibold text-fg hover:bg-muted"
                  >
                    <CandlestickChart className="h-3.5 w-3.5" />
                    Chart
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenRisk}
                    className="flex items-center justify-center gap-1 border border-warning/40 bg-warning/10 py-1 text-[10px] font-semibold text-warning hover:bg-warning/20"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Size Risk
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
