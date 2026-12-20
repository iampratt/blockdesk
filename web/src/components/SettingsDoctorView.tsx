"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, ShieldAlert, XCircle } from "lucide-react";

interface DoctorCheck {
  id: string;
  label: string;
  status: "OK" | "WARN" | "OFF";
  detail: string;
}

interface DoctorPayload {
  ok: boolean;
  checkedAt: string;
  checks: DoctorCheck[];
}

export function SettingsDoctorView({
  apiBase,
  source,
  sourceNote,
}: {
  apiBase: string;
  source?: string;
  sourceNote?: string;
}) {
  const [doctor, setDoctor] = useState<DoctorPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const runCheck = () => {
    setLoading(true);
    fetch(`${apiBase}/api/doctor`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: DoctorPayload | null) => d && setDoctor(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiBase]);

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-bold tracking-tight text-fg">Settings, Safety Gates &amp; System Doctor</h2>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Live diagnostics verifying market feeds, backend link, clock sanity, zero-cost policy, and hard Gate G safety checks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.confirm("Reset local watchlist, alerts, prefs & manual journal cache?")) {
                window.localStorage.clear();
                window.location.reload();
              }
            }}
            className="rounded-lg border border-loss/40 bg-loss/10 px-3 py-2 text-xs font-medium text-loss transition-colors hover:bg-loss/20"
          >
            Reset Local Cache
          </button>
          {doctor && (
            <button
              type="button"
              onClick={() => {
                const blob = new Blob([JSON.stringify(doctor, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `blockdesk-doctor-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="rounded-lg border border-border-input bg-canvas px-3 py-2 text-xs font-medium text-fg-secondary transition-colors hover:text-fg"
            >
              Export JSON
            </button>
          )}
          <button
            type="button"
            onClick={runCheck}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border border-border-input bg-elevated px-3.5 py-2 text-xs font-semibold text-fg transition-colors hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Run Doctor Check
          </button>
        </div>
      </div>

      {/* Live Diagnostics */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {(doctor?.checks ?? []).map((c) => (
          <div
            key={c.id}
            className="ob-card flex items-start gap-3 p-4"
          >
            {c.status === "OK" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-profit" />
            ) : c.status === "WARN" ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-loss" />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-fg">{c.label}</span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    c.status === "OK"
                      ? "border-profit/40 bg-profit/10 text-profit"
                      : c.status === "WARN"
                      ? "border-warning/40 bg-warning/10 text-warning"
                      : "border-loss/40 bg-loss/10 text-loss"
                  }`}
                >
                  {c.status}
                </span>
              </div>
              <div className="mt-1 text-xs leading-relaxed text-fg-secondary">{c.detail}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="ob-card p-4">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Current Feed Status
          </div>
          <div className="text-fg">
            Source:{" "}
            <span className={source === "LIVE" ? "font-bold text-profit" : "font-bold text-warning"}>
              {source ?? "LOADING"}
            </span>
          </div>
          <div className="mt-1 text-[10px] text-fg-muted">{sourceNote}</div>
        </div>
        <div className="border border-border-subtle bg-surface p-3">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Gate G Automation Readiness
          </div>
          <div className="font-bold text-warning">LOCKED · Manual Review Only</div>
          <div className="mt-1 text-[10px] text-fg-muted">
            Live automation requires: (1) net-of-cost backtest + walk-forward pass, (2) 20+ trading days paper trading, (3) LIVE_ENABLED=true + signed config, (4) interactive CLI confirmation (`bd live start`).
          </div>
        </div>
      </div>
    </div>
  );
}
