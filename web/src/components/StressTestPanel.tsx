"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert, TrendingDown } from "lucide-react";

interface StressPayload {
  equity: number;
  gross_exposure: number;
  shocks: Record<string, { pnl_impact: number; equity_after: number; drawdown_pct: number }>;
  advice_only: boolean;
}

interface AuditPayload {
  valid: boolean;
  recent_count: number;
  checked_at: string;
}

export function StressTestPanel({ apiBase, capital }: { apiBase: string; capital: number }) {
  const [stress, setStress] = useState<StressPayload | null>(null);
  const [audit, setAudit] = useState<AuditPayload | null>(null);

  useEffect(() => {
    fetch(`${apiBase}/api/risk/stress`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: StressPayload | null) => d && setStress(d))
      .catch(() => {});
    fetch(`${apiBase}/api/risk/audit/verify`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AuditPayload | null) => d && setAudit(d))
      .catch(() => {});
  }, [apiBase]);

  // Fallback shock illustration based on capital when FastAPI has no open positions
  const tenPctLoss = Math.round(capital * -0.1);
  const twentyPctLoss = Math.round(capital * -0.2);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="ob-card p-5 text-xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-loss" />
            <h3 className="text-sm font-semibold text-fg">Portfolio Stress Test (−10% / −20% Shock)</h3>
          </div>
          <span className="rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-[10px] text-fg-muted">
            Zero Side Effects
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {stress && Object.keys(stress.shocks).length > 0 ? (
            Object.entries(stress.shocks).map(([shock, val]) => (
              <div key={shock} className="ob-kpi-tile">
                <div className="text-[10.5px] text-fg-muted">Shock {shock}%</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-loss">
                  {val.pnl_impact.toFixed(2)}
                </div>
                <div className="mt-0.5 font-mono text-[10.5px] text-fg-secondary">
                  Eq after: {val.equity_after.toFixed(0)} · DD {(val.drawdown_pct * 100).toFixed(1)}%
                </div>
              </div>
            ))
          ) : (
            <>
              <div className="ob-kpi-tile">
                <div className="text-[10.5px] text-fg-muted">If Fully Invested (−10%)</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-loss">
                  {tenPctLoss.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[10.5px] text-fg-secondary">
                  Capital left: {(capital + tenPctLoss).toLocaleString()}
                </div>
              </div>
              <div className="ob-kpi-tile">
                <div className="text-[10.5px] text-fg-muted">If Fully Invested (−20%)</div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-loss">
                  {twentyPctLoss.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[10.5px] text-fg-secondary">
                  Capital left: {(capital + twentyPctLoss).toLocaleString()}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="ob-card flex flex-col justify-between p-5 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {audit?.valid ? (
              <CheckCircle2 className="h-4 w-4 text-profit" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-warning" />
            )}
            <h3 className="text-sm font-semibold text-fg">Audit Hash-Chain Integrity</h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase ${
              audit?.valid
                ? "border-profit/45 bg-profit/12 text-profit"
                : audit
                ? "border-loss/45 bg-loss/12 text-loss"
                : "border-warning/40 bg-warning/10 text-warning"
            }`}
          >
            {audit ? (audit.valid ? "VERIFIED" : "TAMPERED") : "API OFFLINE"}
          </span>
        </div>
        <p className="mt-2 leading-relaxed text-fg-secondary">
          {audit
            ? `Append-only SQLite SHA-256 audit chain verified across ${audit.recent_count} recent risk/order event(s).`
            : "Start FastAPI backend on :8000 (or run `bd risk audit-verify --json`) to inspect live hash-chain integrity."}
        </p>
      </div>
    </div>
  );
}
