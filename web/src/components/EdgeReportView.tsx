"use client";

import { useEffect, useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
import { STRATEGY_LIBRARY } from "@/lib/strategies";
import { TOTAL_STRATEGY_COUNT } from "@/lib/strategyCatalog";
import type { BacktestMetrics } from "@/lib/types";

interface RuleTrend {
  title: string;
  verdict: "HOLDING" | "WEAKENING" | "NO EDGE" | "UNCLEAR";
  met: number[];
  broken: number[];
  labels: string[];
  metTrades: number;
  brokenTrades: number;
  note: string;
}

interface EdgePayload {
  source: "LIVE" | "CACHED" | "SAMPLE";
  sampleSymbols: number;
  totalSetups: number;
  rules: RuleTrend[];
}

function RuleChart({ rule }: { rule: RuleTrend }) {
  const w = 260;
  const h = 96;
  const vals = [...rule.met, ...rule.broken].filter((v) => v > 0);
  const min = Math.max(0, Math.min(...(vals.length ? vals : [20])) - 10);
  const max = Math.min(100, Math.max(...(vals.length ? vals : [70])) + 10);
  const span = Math.max(10, max - min);
  const toY = (v: number) => h - 12 - ((v - min) / span) * (h - 24);
  const toX = (i: number) => 18 + (i / Math.max(1, rule.met.length - 1)) * (w - 36);
  const pts = (arr: number[]) => arr.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");

  const badgeClass =
    rule.verdict === "HOLDING"
      ? "border-profit/40 bg-profit/10 text-profit"
      : rule.verdict === "WEAKENING"
      ? "border-warning/40 bg-warning/10 text-warning"
      : rule.verdict === "NO EDGE"
      ? "border-loss/40 bg-loss/10 text-loss"
      : "border-border-input bg-elevated text-fg-secondary";

  return (
    <div className="ob-card flex flex-col p-4">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-fg">{rule.title}</span>
        <span className={`shrink-0 rounded-[4px] border px-2 py-0.5 text-[10.5px] font-medium ${badgeClass}`}>
          {rule.verdict === "NO EDGE" ? "No edge" : rule.verdict.charAt(0) + rule.verdict.slice(1).toLowerCase()}
        </span>
      </div>
      <div className="mb-2 text-[11px] text-fg-muted">{rule.note}</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full" aria-label={`${rule.title} rolling win rate chart`}>
        <rect x={w * 0.65} y={6} width={w * 0.3} height={h - 14} fill="rgba(148,163,184,0.05)" />
        <line x1={18} y1={toY(50)} x2={w - 18} y2={toY(50)} stroke="rgba(148,163,184,0.14)" strokeDasharray="3 3" />
        <polyline points={pts(rule.met)} fill="none" stroke="var(--buy)" strokeWidth="1.7" />
        <polyline points={pts(rule.broken)} fill="none" stroke="var(--sell)" strokeWidth="1.4" strokeDasharray="4 2" />
        {rule.met.map((v, i) => (
          <circle key={`m${i}`} cx={toX(i)} cy={toY(v)} r="2.2" fill="var(--buy)" />
        ))}
        {rule.broken.map((v, i) => (
          <circle key={`b${i}`} cx={toX(i)} cy={toY(v)} r="2.2" fill="var(--sell)" />
        ))}
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums">
        <span className="text-buy">● met {rule.met[rule.met.length - 1]}% (n={rule.metTrades})</span>
        <span className="text-sell">● broken {rule.broken[rule.broken.length - 1]}% (n={rule.brokenTrades})</span>
      </div>
    </div>
  );
}

export function EdgeReportView({ activeSymbol, apiBase }: { activeSymbol: string; apiBase: string }) {
  const [strategy, setStrategy] = useState("smc_ob_retest");
  const [timeframe, setTimeframe] = useState<"5m" | "15m" | "1h" | "1D">("5m");
  const [feePreset, setFeePreset] = useState<"default" | "zero" | "conservative" | "crypto_slip">("default");
  const [btResult, setBtResult] = useState<{ full: BacktestMetrics; in_sample?: BacktestMetrics; out_of_sample: BacktestMetrics } | null>(null);
  const [running, setRunning] = useState(false);
  const [checkingLa, setCheckingLa] = useState(false);
  const [lookahead, setLookahead] = useState<{ ok: boolean; detail: string; mismatches?: number } | null>(null);
  const [edge, setEdge] = useState<EdgePayload | null>(null);
  const [loadingEdge, setLoadingEdge] = useState(true);

  useEffect(() => {
    setLoadingEdge(true);
    fetch(`${apiBase}/api/edge`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: EdgePayload | null) => d && setEdge(d))
      .finally(() => setLoadingEdge(false));
  }, [apiBase]);

  const buildCostOverride = () => {
    if (feePreset === "zero") return { brokerage_bps: 0, exchange_fee_bps: 0, tax_bps: 0, slippage_bps: 0 };
    if (feePreset === "conservative") return { brokerage_bps: 5, exchange_fee_bps: 1, tax_bps: 4, slippage_bps: 5 };
    if (feePreset === "crypto_slip") return { brokerage_bps: 12, exchange_fee_bps: 0, tax_bps: 0, slippage_bps: 8 };
    return undefined;
  };

  const runBt = async () => {
    setRunning(true);
    try {
      const res = await fetch(`${apiBase}/api/backtest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: activeSymbol,
          strategy,
          timeframe,
          cost_override: buildCostOverride(),
        }),
      });
      if (res.ok) setBtResult(await res.json());
    } finally {
      setRunning(false);
    }
  };

  const runLookahead = async () => {
    setCheckingLa(true);
    setLookahead(null);
    try {
      const res = await fetch(`${apiBase}/api/backtest/lookahead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: activeSymbol, strategy, timeframe, source: "demo" }),
      });
      if (res.ok) {
        setLookahead(await res.json());
      } else {
        setLookahead({ ok: false, detail: `Lookahead endpoint returned HTTP ${res.status} (start FastAPI server for full Python check).` });
      }
    } catch {
      setLookahead({ ok: false, detail: "FastAPI backend offline: start FastAPI on :8000 to run truncation-invariance lookahead checks." });
    } finally {
      setCheckingLa(false);
    }
  };

  const exportEdgeJson = () => {
    const payload = { exportedAt: new Date().toISOString(), symbol: activeSymbol, strategy, backtest: btResult, lookahead, edge };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blockdesk-edge-${strategy}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-4">
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-fg">Edge Report &amp; Backtest Lab</h2>
            <span className="rounded-[4px] border border-buy/40 bg-buy/10 px-2 py-0.5 text-[11px] font-medium text-buy">
              <span className="font-mono">{TOTAL_STRATEGY_COUNT}</span> catalog, <span className="font-mono">18</span> backtestable
            </span>
            {edge && (
              <span
                className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
                  edge.source === "LIVE"
                    ? "border-profit/40 bg-profit/10 text-profit"
                    : "border-warning/40 bg-warning/10 text-warning"
                }`}
              >
                {edge.source === "LIVE" ? "Live" : "Sample"} (<span className="font-mono">{edge.totalSetups}</span> setups, <span className="font-mono">{edge.sampleSymbols}</span> syms)
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            Real forward win-rate computed from 1-month 15m OHLCV candles across live markets: trades that met each rule vs. broke it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value)}
            aria-label="Select strategy to backtest"
            className="h-8 rounded-lg border border-border-input bg-canvas px-2 font-mono text-[11px] text-fg"
          >
            {STRATEGY_LIBRARY.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} ({s.mode})
              </option>
            ))}
          </select>
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as "5m" | "15m" | "1h" | "1D")}
            aria-label="Backtest timeframe"
            className="h-8 rounded-lg border border-border-input bg-canvas px-2 font-mono text-[11px] text-fg"
          >
            <option value="5m">5m</option>
            <option value="15m">15m</option>
            <option value="1h">1h</option>
            <option value="1D">1D</option>
          </select>
          <select
            value={feePreset}
            onChange={(e) => setFeePreset(e.target.value as "default" | "zero" | "conservative" | "crypto_slip")}
            aria-label="Fee and slippage preset"
            className="h-8 rounded-lg border border-border-input bg-canvas px-2 text-[11px] text-fg"
          >
            <option value="default">Market Fees</option>
            <option value="zero">Zero-Fee</option>
            <option value="conservative">Conservative 2×</option>
            <option value="crypto_slip">High-Slip Crypto</option>
          </select>
          <button
            type="button"
            onClick={runBt}
            disabled={running}
            className="h-8 rounded-lg border border-border-input bg-elevated px-3 text-[11px] font-semibold text-fg hover:bg-muted disabled:opacity-50"
          >
            {running ? "Running…" : `Run (${activeSymbol})`}
          </button>
          <button
            type="button"
            onClick={runLookahead}
            disabled={checkingLa}
            className="flex h-8 items-center gap-1 rounded-lg border border-buy/45 bg-buy/12 px-2.5 text-[11px] font-semibold text-buy hover:bg-buy/20 disabled:opacity-50"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {checkingLa ? "Checking…" : "LOOKAHEAD CHECK"}
          </button>
          <button
            type="button"
            onClick={exportEdgeJson}
            className="flex h-8 items-center gap-1 rounded-lg border border-border-subtle bg-canvas px-2.5 text-[11px] text-fg-secondary hover:border-border-input hover:text-fg"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
          {(btResult || lookahead) && (
            <button
              type="button"
              onClick={() => {
                setBtResult(null);
                setLookahead(null);
              }}
              className="h-8 rounded-lg border border-border-subtle bg-canvas px-2.5 text-[11px] text-fg-muted hover:text-fg"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {lookahead && (
        <div
          className={`rounded-xl border p-3 font-mono text-xs ${
            lookahead.ok
              ? "border-profit/45 bg-profit/10 text-profit"
              : "border-warning/45 bg-warning/10 text-warning"
          }`}
        >
          {lookahead.detail}
        </div>
      )}

      {btResult && (
        <div className="space-y-2">
          {btResult.in_sample && (
            <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-canvas px-3 py-1.5 font-mono text-[11px]">
              <span className="text-fg-muted">IS → OOS Sharpe Drift</span>
              <span
                className={
                  btResult.out_of_sample.sharpe < btResult.in_sample.sharpe - 0.8
                    ? "font-bold text-warning"
                    : "font-bold text-profit"
                }
              >
                {btResult.in_sample.sharpe.toFixed(2)} → {btResult.out_of_sample.sharpe.toFixed(2)} (
                {(btResult.out_of_sample.sharpe - btResult.in_sample.sharpe >= 0 ? "+" : "") +
                  (btResult.out_of_sample.sharpe - btResult.in_sample.sharpe).toFixed(2)}
                )
              </span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[
              { label: "Full Sample (Net of Cost)", m: btResult.full },
              { label: "Out-of-Sample Walk-Forward (30%)", m: btResult.out_of_sample },
            ].map(({ label, m }) => (
              <div key={label} className="ob-card p-4 text-xs tabular-nums">
                <div className="mb-2 text-[11px] font-medium text-fg-muted">{label}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <span className="font-sans text-fg-secondary">Net Return</span>
                  <span className={`text-right ${m.net_return_pct >= 0 ? "text-profit" : "text-loss"}`}>
                    {m.net_return_pct.toFixed(2)}%
                  </span>
                  <span className="font-sans text-fg-secondary">Max DD</span>
                  <span className="text-right text-loss">{m.max_drawdown_pct.toFixed(2)}%</span>
                  <span className="font-sans text-fg-secondary">Sharpe</span>
                  <span className="text-right text-fg">{m.sharpe.toFixed(2)}</span>
                  <span className="font-sans text-fg-secondary">Fees + Tax</span>
                  <span className="text-right text-fg">{m.total_fees_and_tax.toFixed(2)}</span>
                  <span className="font-sans text-fg-secondary">Fills</span>
                  <span className="text-right text-fg">{m.num_fills ?? m.fill_count ?? 0}</span>
                </div>
                {(m.overfit_warning || m.sample_warning) && (
                  <div className="mt-2.5 rounded-lg border border-warning/40 bg-warning/10 p-2 font-sans text-[11px] text-warning">
                    {m.overfit_warning ?? m.sample_warning}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loadingEdge ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="ob-skeleton h-44" />
          <div className="ob-skeleton h-44" />
          <div className="ob-skeleton h-44" />
        </div>
      ) : edge && edge.rules.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {edge.rules.map((r) => (
            <RuleChart key={r.title} rule={r} />
          ))}
        </div>
      ) : (
        <div className="flex h-40 items-center justify-center border border-border-subtle bg-surface font-mono text-xs text-fg-muted">
          No live rule-trend data available right now. Check connectivity and refresh.
        </div>
      )}
    </div>
  );
}
