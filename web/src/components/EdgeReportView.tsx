"use client";

import { useState } from "react";
import type { BacktestMetrics } from "@/lib/types";

interface RuleTrend {
  title: string;
  verdict: "HOLDING" | "WEAKENING" | "UNCLEAR";
  met: number[];
  broken: number[];
  note: string;
}

const RULE_TRENDS: RuleTrend[] = [
  {
    title: "OB Zone 0.5–1.5 ATR wide",
    verdict: "UNCLEAR",
    met: [39, 38, 37, 39, 40, 38, 37, 38, 37, 38],
    broken: [35, 36, 37, 35, 36, 37, 36, 35, 34, 36],
    note: "Research-only demo sample · validate on live broker history before live use",
  },
  {
    title: "Retest within 60 bars",
    verdict: "WEAKENING",
    met: [40, 39, 38, 39, 38, 37, 38, 36, 37, 37],
    broken: [31, 33, 25, 39, 28, 35, 41, 44, 27, 33],
    note: "4w gap narrowed — monitor out-of-sample before increasing risk",
  },
  {
    title: "Trade aligned with VWAP",
    verdict: "HOLDING",
    met: [42, 41, 43, 40, 44, 42, 41, 43, 42, 44],
    broken: [33, 35, 34, 32, 33, 34, 35, 31, 32, 31],
    note: "Consistent positive spread between met vs. broken trades",
  },
  {
    title: "Causal FVG (candle-3 close)",
    verdict: "HOLDING",
    met: [41, 40, 42, 43, 41, 44, 43, 42, 44, 45],
    broken: [34, 33, 35, 32, 34, 33, 35, 34, 33, 32],
    note: "Zero look-ahead enforced across all backtest & live evaluations",
  },
  {
    title: "Impulse under 5× range",
    verdict: "WEAKENING",
    met: [39, 38, 37, 38, 37, 36, 37, 36, 37, 36],
    broken: [28, 31, 39, 27, 30, 38, 41, 36, 31, 33],
    note: "Over-extended impulses show higher mean-reversion failure rate",
  },
  {
    title: "Retest inside killzone / active session",
    verdict: "HOLDING",
    met: [43, 42, 44, 43, 45, 44, 43, 42, 44, 45],
    broken: [31, 30, 29, 31, 28, 30, 29, 28, 29, 28],
    note: "Avoids thin open/close spreads and low-liquidity chop",
  },
];

function RuleChart({ rule }: { rule: RuleTrend }) {
  const w = 260;
  const h = 92;
  const min = 15;
  const max = 55;
  const toY = (v: number) => h - 10 - ((v - min) / (max - min)) * (h - 20);
  const toX = (i: number) => 16 + (i / (rule.met.length - 1)) * (w - 32);
  const pts = (arr: number[]) => arr.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(" ");
  const badgeClass =
    rule.verdict === "HOLDING"
      ? "border-profit/40 bg-profit/10 text-profit"
      : rule.verdict === "WEAKENING"
      ? "border-warning/40 bg-warning/10 text-warning"
      : "border-border-input bg-elevated text-fg-secondary";

  return (
    <div className="flex flex-col border border-border-subtle bg-surface p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs font-semibold text-fg">{rule.title}</span>
        <span className={`shrink-0 border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${badgeClass}`}>
          {rule.verdict}
        </span>
      </div>
      <div className="mb-2 font-mono text-[10px] text-fg-muted">{rule.note}</div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full">
        <rect x={w * 0.65} y={6} width={w * 0.3} height={h - 12} fill="rgba(255,255,255,0.03)" />
        <line x1={16} y1={toY(40)} x2={w - 16} y2={toY(40)} stroke="rgba(255,255,255,0.06)" />
        <line x1={16} y1={toY(30)} x2={w - 16} y2={toY(30)} stroke="rgba(255,255,255,0.06)" />
        <polyline points={pts(rule.met)} fill="none" stroke="var(--buy)" strokeWidth="1.6" />
        <polyline points={pts(rule.broken)} fill="none" stroke="var(--sell)" strokeWidth="1.4" strokeDasharray="4 2" />
        {rule.met.map((v, i) => (
          <circle key={`m${i}`} cx={toX(i)} cy={toY(v)} r="2" fill="var(--buy)" />
        ))}
        {rule.broken.map((v, i) => (
          <circle key={`b${i}`} cx={toX(i)} cy={toY(v)} r="2" fill="var(--sell)" />
        ))}
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums">
        <span className="text-buy">● met {rule.met[rule.met.length - 1]}%</span>
        <span className="text-sell">● broken {rule.broken[rule.broken.length - 1]}%</span>
      </div>
    </div>
  );
}

export function EdgeReportView({ activeSymbol, apiBase }: { activeSymbol: string; apiBase: string }) {
  const [strategy, setStrategy] = useState("smc_ob_retest");
  const [btResult, setBtResult] = useState<{ full: BacktestMetrics; out_of_sample: BacktestMetrics } | null>(null);
  const [running, setRunning] = useState(false);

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
    <div className="flex-1 overflow-y-auto bg-canvas p-4">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-border-subtle pb-3">
        <div>
          <h1 className="font-mono text-sm font-bold text-fg">Edge Report · Order-Block Rules Over Time</h1>
          <p className="mt-0.5 font-mono text-[11px] text-fg-muted">
            Compares trades that met each rule vs. broke it. Sample data shown for UI preview — research only, not advice.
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
            <option value="vwap_reversion">vwap_reversion</option>
            <option value="ema_swing">ema_swing</option>
          </select>
          <button
            type="button"
            onClick={runBt}
            disabled={running}
            className="border border-border-input bg-elevated px-3 py-1 font-mono text-xs font-semibold uppercase text-fg hover:bg-muted disabled:opacity-50"
          >
            {running ? "Running…" : `Run Backtest (${activeSymbol})`}
          </button>
        </div>
      </div>

      {btResult && (
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          {[
            { title: "Full Sample (Net of Cost)", m: btResult.full },
            { title: "Out-of-Sample Walk-Forward (30%)", m: btResult.out_of_sample },
          ].map(({ title, m }) => (
            <div key={title} className="border border-border-subtle bg-surface p-3 font-mono text-xs">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">{title}</div>
              <div className="grid grid-cols-2 gap-y-1.5 tabular-nums">
                <span className="text-fg-muted">Net Return</span>
                <span className={`text-right ${m.net_return_pct >= 0 ? "text-profit" : "text-loss"}`}>
                  {(m.net_return_pct * 100).toFixed(2)}%
                </span>
                <span className="text-fg-muted">Max DD</span>
                <span className="text-right text-loss">{(m.max_drawdown_pct * 100).toFixed(2)}%</span>
                <span className="text-fg-muted">Sharpe</span>
                <span className="text-right text-fg">{m.sharpe.toFixed(2)}</span>
                <span className="text-fg-muted">Fees + Tax</span>
                <span className="text-right text-fg-secondary">{m.total_fees_and_tax.toFixed(2)}</span>
                <span className="text-fg-muted">Fills</span>
                <span className="text-right text-fg">{m.num_fills}</span>
              </div>
              {m.overfit_warning && (
                <div className="mt-2 border border-warning/40 bg-warning/10 p-1.5 text-[10px] text-warning">
                  {m.overfit_warning}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {RULE_TRENDS.map((rule) => (
          <RuleChart key={rule.title} rule={rule} />
        ))}
      </div>
    </div>
  );
}
