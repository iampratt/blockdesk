"use client";

import { useEffect, useState } from "react";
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
    <div className="flex flex-col border border-border-subtle bg-surface p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs font-semibold text-fg">{rule.title}</span>
        <span className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${badgeClass}`}>
          {rule.verdict}
        </span>
      </div>
      <div className="mb-1.5 font-mono text-[10px] text-fg-muted">{rule.note}</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full">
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
  const [btResult, setBtResult] = useState<{ full: BacktestMetrics; out_of_sample: BacktestMetrics } | null>(null);
  const [running, setRunning] = useState(false);
  const [edge, setEdge] = useState<EdgePayload | null>(null);
  const [loadingEdge, setLoadingEdge] = useState(true);

  useEffect(() => {
    setLoadingEdge(true);
    fetch(`${apiBase}/api/edge`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: EdgePayload | null) => d && setEdge(d))
      .finally(() => setLoadingEdge(false));
  }, [apiBase]);

  const runBt = async () => {
    setRunning(true);
    try {
      const res = await fetch(`${apiBase}/api/backtest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: activeSymbol, strategy }),
      });
      if (res.ok) setBtResult(await res.json());
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-sm font-bold text-fg">Edge Report · Order-Block Rules Over Time</h2>
            {edge && (
              <span
                className={`border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                  edge.source === "LIVE"
                    ? "border-profit/40 bg-profit/10 text-profit"
                    : "border-warning/40 bg-warning/10 text-warning"
                }`}
              >
                {edge.source} · {edge.totalSetups} setups / {edge.sampleSymbols} syms
              </span>
            )}
          </div>
          <p className="font-mono text-[11px] text-fg-muted">
            Real forward win-rate computed from 1-month 15m OHLCV candles across live markets — trades that met each rule vs. broke it.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value)}
            className="border border-border-input bg-surface px-2 py-1 font-mono text-xs text-fg"
          >
            <option value="smc_ob_retest">smc_ob_retest</option>
            <option value="fvg_fill">fvg_fill</option>
            <option value="orb">orb</option>
            <option value="vwap_mr">vwap_mr</option>
            <option value="ema_swing">ema_swing</option>
          </select>
          <button
            type="button"
            onClick={runBt}
            disabled={running}
            className="border border-border-input bg-elevated px-3 py-1 font-mono text-xs font-semibold text-fg hover:bg-muted disabled:opacity-50"
          >
            {running ? "RUNNING…" : `RUN BACKTEST (${activeSymbol})`}
          </button>
        </div>
      </div>

      {btResult && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[
            { label: "Full Sample (Net of Cost)", m: btResult.full },
            { label: "Out-of-Sample Walk-Forward (30%)", m: btResult.out_of_sample },
          ].map(({ label, m }) => (
            <div key={label} className="border border-border-subtle bg-surface p-3 font-mono text-xs tabular-nums">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">{label}</div>
              <div className="grid grid-cols-2 gap-1.5">
                <span className="text-fg-secondary">Net Return</span>
                <span className={`text-right ${m.net_return_pct >= 0 ? "text-profit" : "text-loss"}`}>
                  {m.net_return_pct.toFixed(2)}%
                </span>
                <span className="text-fg-secondary">Max DD</span>
                <span className="text-right text-loss">{m.max_drawdown_pct.toFixed(2)}%</span>
                <span className="text-fg-secondary">Sharpe</span>
                <span className="text-right text-fg">{m.sharpe.toFixed(2)}</span>
                <span className="text-fg-secondary">Fees + Tax</span>
                <span className="text-right text-fg">{m.total_fees_and_tax.toFixed(2)}</span>
                <span className="text-fg-secondary">Fills</span>
                <span className="text-right text-fg">{m.num_fills ?? m.fill_count ?? 0}</span>
              </div>
              {(m.overfit_warning || m.sample_warning) && (
                <div className="mt-2 border border-warning/40 bg-warning/10 p-1.5 text-[10px] text-warning">
                  {m.overfit_warning ?? m.sample_warning}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {loadingEdge ? (
        <div className="flex h-48 items-center justify-center border border-border-subtle bg-surface font-mono text-xs text-fg-muted">
          Evaluating causal SMC rules across live 1-month market data…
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
