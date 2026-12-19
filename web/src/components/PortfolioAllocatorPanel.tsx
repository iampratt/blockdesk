"use client";

import { useEffect, useState } from "react";
import { Download, Layers } from "lucide-react";

interface AllocationRow {
  symbol: string;
  ticker: string;
  annVolPct: number;
  periodRetPct: number;
  riskParityWeightPct: number;
  maxCapPct: number;
}

interface PortfolioPayload {
  source: string;
  lookback: string;
  allocations: AllocationRow[];
  labels: string[];
  matrix: number[][];
  note: string;
}

export function PortfolioAllocatorPanel({
  apiBase,
  capital,
  onOpenChart,
}: {
  apiBase: string;
  capital: number;
  onOpenChart: (symbol: string) => void;
}) {
  const [data, setData] = useState<PortfolioPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${apiBase}/api/portfolio`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PortfolioPayload | null) => {
        if (active && d) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiBase]);

  const corrColor = (v: number) => {
    if (v >= 0.99) return "rgba(148,163,184,0.18)";
    if (v >= 0.65) return "rgba(255,71,102,0.38)";
    if (v >= 0.35) return "rgba(255,176,32,0.28)";
    if (v <= -0.15) return "rgba(25,229,140,0.32)";
    return "rgba(115,168,255,0.18)";
  };

  const exportCsv = () => {
    if (!data || data.allocations.length === 0) return;
    const header = "symbol,ticker,period_ret_pct,ann_vol_pct,risk_parity_weight_pct,suggested_capital";
    const lines = data.allocations.map((r) =>
      [
        r.symbol,
        r.ticker,
        r.periodRetPct.toFixed(2),
        r.annVolPct.toFixed(2),
        r.riskParityWeightPct.toFixed(2),
        Math.round((capital * r.riskParityWeightPct) / 100),
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blockdesk-risk-parity.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify({ capital, exportedAt: new Date().toISOString(), ...data }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blockdesk-risk-parity.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const avgCorr =
    data && data.matrix.length > 1
      ? (() => {
          let sum = 0;
          let count = 0;
          for (let i = 0; i < data.matrix.length; i++) {
            for (let j = i + 1; j < data.matrix[i].length; j++) {
              sum += data.matrix[i][j];
              count += 1;
            }
          }
          return count > 0 ? sum / count : 0;
        })()
      : null;

  return (
    <div className="ob-card p-5 text-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Layers className="h-4 w-4 text-buy" />
          <h3 className="text-sm font-semibold text-fg">
            Portfolio Risk-Parity Allocator &amp; Correlation Matrix
          </h3>
          {avgCorr !== null && (
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                avgCorr < 0.35
                  ? "border-profit/40 bg-profit/10 text-profit"
                  : avgCorr < 0.6
                  ? "border-warning/40 bg-warning/10 text-warning"
                  : "border-loss/40 bg-loss/10 text-loss"
              }`}
            >
              Avg Corr {avgCorr.toFixed(2)} ({avgCorr < 0.35 ? "LOW" : avgCorr < 0.6 ? "MOD" : "HIGH"})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {data && data.allocations.length > 0 && (
            <>
              <button
                type="button"
                onClick={exportCsv}
                className="flex items-center gap-1 rounded-md border border-border-input bg-canvas px-2.5 py-1 text-[11px] font-medium text-fg-secondary transition-colors hover:text-fg"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={exportJson}
                className="flex items-center gap-1 rounded-md border border-border-input bg-canvas px-2.5 py-1 text-[11px] font-medium text-fg-secondary transition-colors hover:text-fg"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
            </>
          )}
          {data && (
            <span className="rounded-full border border-profit/35 bg-profit/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase text-profit">
              {data.source} · {data.lookback}
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="ob-skeleton h-40" />
          <div className="ob-skeleton h-40" />
        </div>
      ) : !data || data.allocations.length === 0 ? (
        <div className="py-8 text-center text-fg-muted">
          Live correlation feed unavailable right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {/* Allocation Table */}
          <div className="overflow-x-auto">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
              Inverse-Volatility Weights (Capital {capital.toLocaleString()})
            </div>
            <table className="w-full text-left text-[10.5px] tabular-nums">
              <thead className="border-b border-border-subtle text-[9px] uppercase text-fg-muted">
                <tr>
                  <th className="py-1 pr-2">Asset</th>
                  <th className="py-1 pr-2 text-right">6M Ret</th>
                  <th className="py-1 pr-2 text-right">Ann Vol</th>
                  <th className="py-1 pr-2 text-right">RP Wt%</th>
                  <th className="py-1 text-right">Suggested</th>
                </tr>
              </thead>
              <tbody>
                {data.allocations.map((row) => (
                  <tr key={row.symbol} className="border-b border-border-subtle/40 hover:bg-elevated/40">
                    <td className="py-1.5 pr-2">
                      <button
                        type="button"
                        onClick={() => onOpenChart(row.symbol)}
                        className="font-semibold text-buy hover:underline"
                      >
                        {row.ticker}
                      </button>
                    </td>
                    <td className={`py-1.5 pr-2 text-right ${row.periodRetPct >= 0 ? "text-profit" : "text-loss"}`}>
                      {row.periodRetPct >= 0 ? "+" : ""}
                      {row.periodRetPct.toFixed(1)}%
                    </td>
                    <td className="py-1.5 pr-2 text-right text-fg-secondary">{row.annVolPct.toFixed(1)}%</td>
                    <td className="py-1.5 pr-2 text-right font-bold text-fg">{row.riskParityWeightPct.toFixed(1)}%</td>
                    <td className="py-1.5 text-right text-fg-secondary">
                      {Math.round((capital * row.riskParityWeightPct) / 100).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Correlation Matrix Heatmap */}
          <div className="overflow-x-auto">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
              Return Correlation Matrix (-1 to +1)
            </div>
            <table className="w-full border-collapse text-center text-[9.5px] tabular-nums">
              <thead>
                <tr>
                  <th className="p-1 text-left text-fg-muted"> </th>
                  {data.labels.map((lbl) => (
                    <th key={lbl} className="p-1 font-semibold text-fg-secondary">
                      {lbl.slice(0, 5)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.matrix.map((rowVals, i) => (
                  <tr key={data.labels[i]}>
                    <td className="p-1 text-left font-semibold text-fg-secondary">
                      {data.labels[i].slice(0, 6)}
                    </td>
                    {rowVals.map((val, j) => (
                      <td
                        key={j}
                        style={{ backgroundColor: corrColor(val) }}
                        className="border border-border-subtle/40 p-1 text-fg"
                      >
                        {val.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[9px] leading-snug text-fg-muted">{data.note}</p>
          </div>
        </div>
      )}
    </div>
  );
}
