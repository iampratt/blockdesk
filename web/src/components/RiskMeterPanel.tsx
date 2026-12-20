"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { RiskMeterResponse } from "@/lib/types";

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

interface Props {
  onApplyRiskPct?: (pct: number) => void;
}

const PRESET_OPTIONS: Array<{ key: "conservative" | "balanced" | "aggressive"; label: string }> = [
  { key: "conservative", label: "Conservative" },
  { key: "balanced", label: "Balanced" },
  { key: "aggressive", label: "Aggressive" },
];

export function RiskMeterPanel({ onApplyRiskPct }: Props) {
  const [preset, setPreset] = useState<"conservative" | "balanced" | "aggressive">("balanced");
  const [wins, setWins] = useState(42);
  const [losses, setLosses] = useState(24);
  const [payoff, setPayoff] = useState(1.7);
  const [drawdownPct, setDrawdownPct] = useState(0);
  const [volPct, setVolPct] = useState(0.5);
  const [res, setRes] = useState<RiskMeterResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API}/api/risk/meter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preset,
        max_risk_per_trade_pct: 0.01,
        max_drawdown_cap_pct: 0.15,
        current_drawdown_pct: drawdownPct / 100,
        wins,
        losses,
        payoff_ratio: payoff,
        volatility_percentile: volPct,
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: RiskMeterResponse) => {
        if (active) {
          setRes(d);
          setError(null);
        }
      })
      .catch((e) => {
        if (active) {
          setRes(null);
          setError(String(e.message || e));
        }
      });
    return () => {
      active = false;
    };
  }, [preset, wins, losses, payoff, drawdownPct, volPct]);

  return (
    <div className="ob-card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-profit" />
          <h3 className="text-sm font-semibold text-fg">Bayesian-Kelly Risk Meter</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPreset("balanced");
              setWins(42);
              setLosses(24);
              setPayoff(1.7);
              setDrawdownPct(0);
              setVolPct(0.5);
            }}
            className="rounded-md border border-border-subtle bg-canvas px-2 py-0.5 text-[10.5px] font-medium text-fg-muted hover:text-fg"
          >
            Reset
          </button>
          <span className="rounded-full border border-border-input bg-elevated px-2.5 py-0.5 text-[10.5px] font-medium text-fg-secondary">
            Advice Only
          </span>
        </div>
      </div>

      {/* Full-label Preset selector */}
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-border-subtle bg-canvas/80 p-1">
        {PRESET_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setPreset(opt.key)}
            className={`rounded-[2px] py-1.5 text-xs font-medium transition-colors ${
              preset === opt.key
                ? "bg-elevated text-profit shadow-sm ring-1 ring-profit/30"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Sliders & Sample Inputs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label className="text-fg-secondary">Current Drawdown</label>
              <span className="font-mono font-semibold tabular-nums text-fg">{drawdownPct.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              aria-label="Current drawdown percentage"
              min={0}
              max={15}
              step={0.5}
              value={drawdownPct}
              onChange={(e) => setDrawdownPct(Number(e.target.value))}
              className="risk-slider w-full"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label className="text-fg-secondary">Volatility Percentile</label>
              <span className="font-mono font-semibold tabular-nums text-fg">{Math.round(volPct * 100)}%</span>
            </div>
            <input
              type="range"
              aria-label="Volatility percentile"
              min={0.1}
              max={0.99}
              step={0.05}
              value={volPct}
              onChange={(e) => setVolPct(Number(e.target.value))}
              className="risk-slider w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            Wins
            <input
              type="number"
              min={0}
              value={wins}
              onChange={(e) => setWins(Math.max(0, Number(e.target.value)))}
              className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-sm tabular-nums text-fg outline-none focus:border-buy"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            Losses
            <input
              type="number"
              min={0}
              value={losses}
              onChange={(e) => setLosses(Math.max(0, Number(e.target.value)))}
              className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-sm tabular-nums text-fg outline-none focus:border-buy"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            Avg R:R
            <input
              type="number"
              min={0.2}
              step={0.1}
              value={payoff}
              onChange={(e) => setPayoff(Math.max(0.2, Number(e.target.value)))}
              className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-sm tabular-nums text-fg outline-none focus:border-buy"
            />
          </label>
        </div>
      </div>

      {/* Fail-closed readout */}
      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          Risk predictor unavailable ({error}). Start FastAPI backend on :8000 for live Bayesian-Kelly output.
        </div>
      )}

      {res && (
        <div className="space-y-3 rounded-lg border border-border-subtle bg-canvas/80 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-fg-muted">
              Recommended Risk Range
            </span>
            <span className="font-mono text-xl font-bold tabular-nums text-profit">
              {(res.recommended_low_pct * 100).toFixed(2)}% – {(res.recommended_high_pct * 100).toFixed(2)}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="ob-kpi-tile">
              <div className="text-[10.5px] text-fg-muted">Effective n</div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-fg">{res.n_eff}</div>
            </div>
            <div className="ob-kpi-tile">
              <div className="text-[10.5px] text-fg-muted">DD Taper</div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-fg">
                {res.drawdown_taper_multiplier.toFixed(2)}×
              </div>
            </div>
            <div className="ob-kpi-tile">
              <div className="text-[10.5px] text-fg-muted">P(DD ≥ 15%)</div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  res.ruin_probability > 0.1 ? "text-warning" : "text-profit"
                }`}
              >
                {(res.ruin_probability * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <ul className="space-y-1.5 border-t border-border-subtle pt-2.5 text-xs leading-relaxed text-fg-secondary">
            {res.reasons.map((r, i) => (
              <li key={i} className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                <span>{r}</span>
              </li>
            ))}
          </ul>

          {onApplyRiskPct && (
            <button
              type="button"
              onClick={() => onApplyRiskPct(Number((res.recommended_high_pct * 100).toFixed(2)))}
              className="w-full rounded-lg border border-profit/45 bg-profit/15 py-2 text-xs font-semibold text-profit transition-colors hover:bg-profit/25"
            >
              Apply {(res.recommended_high_pct * 100).toFixed(2)}% to Position Sizer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
