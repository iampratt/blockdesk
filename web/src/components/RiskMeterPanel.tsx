"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import type { RiskMeterResponse } from "@/lib/types";

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

interface Props {
  onApplyRiskPct?: (pct: number) => void;
}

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

  const presets: Array<"conservative" | "balanced" | "aggressive"> = [
    "conservative",
    "balanced",
    "aggressive",
  ];

  return (
    <div className="border-t border-border-subtle pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
          Risk Meter
        </span>
        <span className="border border-border-subtle px-1.5 py-0.5 text-[10px] font-mono uppercase text-fg-muted">
          Advice Only
        </span>
      </div>

      {/* Preset selector */}
      <div className="mb-3 grid grid-cols-3 border border-border-subtle">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPreset(p)}
            className={`px-1 py-1 text-[10px] font-mono uppercase transition-colors ${
              preset === p
                ? "bg-elevated text-fg font-semibold"
                : "bg-surface text-fg-muted hover:text-fg-secondary"
            }`}
          >
            {p.slice(0, 4)}
          </button>
        ))}
      </div>

      {/* Sliders */}
      <div className="space-y-2 text-[11px]">
        <div className="flex items-center justify-between">
          <label className="text-fg-secondary">Current DD</label>
          <span className="font-mono tabular-nums text-fg">{drawdownPct.toFixed(1)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={15}
          step={0.5}
          value={drawdownPct}
          onChange={(e) => setDrawdownPct(Number(e.target.value))}
          className="risk-slider w-full"
        />

        <div className="flex items-center justify-between">
          <label className="text-fg-secondary">Volatility Pct</label>
          <span className="font-mono tabular-nums text-fg">{Math.round(volPct * 100)}%</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={0.99}
          step={0.05}
          value={volPct}
          onChange={(e) => setVolPct(Number(e.target.value))}
          className="risk-slider w-full"
        />

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <label className="flex flex-col gap-0.5 text-[10px] text-fg-muted">
            Wins
            <input
              type="number"
              min={0}
              value={wins}
              onChange={(e) => setWins(Math.max(0, Number(e.target.value)))}
              className="border border-border-input bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-fg"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-fg-muted">
            Losses
            <input
              type="number"
              min={0}
              value={losses}
              onChange={(e) => setLosses(Math.max(0, Number(e.target.value)))}
              className="border border-border-input bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-fg"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-fg-muted">
            R:R
            <input
              type="number"
              min={0.2}
              step={0.1}
              value={payoff}
              onChange={(e) => setPayoff(Math.max(0.2, Number(e.target.value)))}
              className="border border-border-input bg-canvas px-1.5 py-0.5 font-mono tabular-nums text-fg"
            />
          </label>
        </div>
      </div>

      {/* Fail-closed readout */}
      {error && (
        <div className="mt-3 border border-destructive/40 bg-destructive/10 p-2 text-[11px] font-mono text-destructive">
          Predictor unavailable: {error}
        </div>
      )}

      {res && (
        <div className="mt-3 space-y-2 border border-border-subtle bg-canvas p-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] uppercase tracking-wider text-fg-muted">
              Suggested Range
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums text-fg">
              {(res.recommended_low_pct * 100).toFixed(2)}%–{(res.recommended_high_pct * 100).toFixed(2)}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 border-t border-border-subtle pt-1.5 text-[10px] font-mono tabular-nums">
            <div>
              <div className="text-fg-muted">n_eff</div>
              <div className="text-fg">{res.n_eff}</div>
            </div>
            <div>
              <div className="text-fg-muted">Taper</div>
              <div className="text-fg">{res.drawdown_taper_multiplier.toFixed(2)}x</div>
            </div>
            <div>
              <div className="text-fg-muted">P(DD≥15%)</div>
              <div className={res.ruin_probability > 0.1 ? "text-warning" : "text-profit"}>
                {(res.ruin_probability * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <ul className="space-y-1 border-t border-border-subtle pt-1.5 text-[10px] leading-snug text-fg-secondary">
            {res.reasons.map((r, i) => (
              <li key={i} className="flex gap-1">
                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-fg-muted" />
                <span>{r}</span>
              </li>
            ))}
          </ul>

          {onApplyRiskPct && (
            <button
              type="button"
              onClick={() => onApplyRiskPct(Number((res.recommended_high_pct * 100).toFixed(2)))}
              className="w-full border border-border-input bg-elevated py-1 text-[10px] font-mono uppercase tracking-wider text-fg hover:bg-muted"
            >
              Apply {(res.recommended_high_pct * 100).toFixed(2)}% (User Approved)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
