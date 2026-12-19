"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  CandlestickChart,
  OctagonAlert,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { ChartWorkspace } from "@/components/ChartWorkspace";
import { RiskMeterPanel } from "@/components/RiskMeterPanel";
import type { BacktestMetrics, ChartPayload, ScanMatch } from "@/lib/types";

const API = "http://127.0.0.1:8000";

type TabKey = "CH" | "SC" | "BT" | "JRN" | "RSK";

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "CH", label: "Chart", icon: CandlestickChart },
  { key: "SC", label: "Scanner", icon: Radar },
  { key: "BT", label: "Lab", icon: BarChart3 },
  { key: "JRN", label: "Journal", icon: BookOpen },
  { key: "RSK", label: "Risk", icon: ShieldCheck },
];

export default function BlockdeskTerminal() {
  const [tab, setTab] = useState<TabKey>("CH");
  const [symbols, setSymbols] = useState<Array<{ symbol: string; market: string }>>([]);
  const [activeSymbol, setActiveSymbol] = useState("NSE:NIFTY");
  const [chart, setChart] = useState<ChartPayload | null>(null);
  const [showEma, setShowEma] = useState(true);
  const [showVwap, setShowVwap] = useState(true);
  const [showSmc, setShowSmc] = useState(true);

  const [orderSide, setOrderSide] = useState<"buy" | "sell">("buy");
  const [orderQty, setOrderQty] = useState(1);
  const [riskPctInput, setRiskPctInput] = useState(0.75);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);

  const [scannerRows, setScannerRows] = useState<ScanMatch[]>([]);
  const [btResult, setBtResult] = useState<{ full: BacktestMetrics; out_of_sample: BacktestMetrics } | null>(null);
  const [btStrategy, setBtStrategy] = useState("smc_ob_retest");
  const [riskStatus, setRiskStatus] = useState<Record<string, unknown> | null>(null);
  const [journalData, setJournalData] = useState<{ entries: Array<Record<string, unknown>>; attribution: Array<Record<string, unknown>> } | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [clockUtc, setClockUtc] = useState("");
  const [killConfirm, setKillConfirm] = useState(false);

  const loadHealthAndSymbols = useCallback(async () => {
    try {
      const sRes = await fetch(`${API}/api/symbols`);
      if (!sRes.ok) throw new Error(`HTTP ${sRes.status}`);
      setSymbols(await sRes.json());
      setApiError(null);
    } catch {
      setApiError("Backend offline — start FastAPI on 127.0.0.1:8000");
    }
  }, []);

  useEffect(() => {
    loadHealthAndSymbols();
  }, [loadHealthAndSymbols]);

  useEffect(() => {
    const tick = () => setClockUtc(new Date().toISOString().slice(11, 19) + " UTC");
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    fetch(`${API}/api/chart/${encodeURIComponent(activeSymbol)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: ChartPayload) => {
        setChart(d);
        setApiError(null);
      })
      .catch(() => setApiError("Failed to load chart feed (fail-closed)"));
  }, [activeSymbol]);

  useEffect(() => {
    if (tab === "SC") {
      fetch(`${API}/api/scanner`).then((r) => r.json()).then(setScannerRows).catch(() => setScannerRows([]));
    } else if (tab === "RSK") {
      fetch(`${API}/api/risk/status`).then((r) => r.json()).then(setRiskStatus).catch(() => setRiskStatus(null));
    } else if (tab === "JRN") {
      fetch(`${API}/api/journal`).then((r) => r.json()).then(setJournalData).catch(() => setJournalData(null));
    }
  }, [tab]);

  const submitPaperOrder = async () => {
    setOrderFeedback("Submitting via RiskEngine…");
    try {
      const res = await fetch(`${API}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: activeSymbol,
          side: orderSide,
          order_type: "market",
          quantity: orderQty,
        }),
      });
      const d = await res.json();
      setOrderFeedback(
        d.allowed
          ? `PAPER ${orderSide.toUpperCase()} filled · ${d.order?.order_id}`
          : `BLOCKED BY RISK ENGINE: ${d.reason}`
      );
    } catch {
      setOrderFeedback("Order failed: backend unreachable");
    }
  };

  const runBacktest = async () => {
    const res = await fetch(`${API}/api/backtest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: activeSymbol, strategy: btStrategy }),
    });
    if (res.ok) setBtResult(await res.json());
  };

  const triggerKillSwitch = async () => {
    if (!killConfirm) {
      setKillConfirm(true);
      return;
    }
    const res = await fetch(`${API}/api/kill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "close", reason: "web_kill_button" }),
    });
    if (res.ok) {
      const d = await res.json();
      setOrderFeedback(`KILL SWITCH FIRED: cancelled=${d.cancelled_orders}, closed=${d.closed_positions}`);
      setKillConfirm(false);
      fetch(`${API}/api/risk/status`).then((r) => r.json()).then(setRiskStatus).catch(() => {});
    }
  };

  const lastCandle = chart?.candles[chart.candles.length - 1];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas text-fg">
      {/* Persistent Top Bar + Mode Banner */}
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-border-subtle bg-surface px-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tracking-tight">
            <Activity className="h-3.5 w-3.5 text-buy" />
            <span>blockdesk</span>
          </div>
          <span className="border border-warning/50 bg-warning/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-warning">
            Paper Mode
          </span>
          <nav className="ml-2 flex items-center gap-1">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex items-center gap-1.5 border px-2 py-1 text-[11px] font-mono transition-colors ${
                  tab === key
                    ? "border-border-input bg-elevated text-fg"
                    : "border-transparent text-fg-muted hover:text-fg-secondary"
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{key}</span>
                <span className="hidden sm:inline text-fg-secondary">{label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] tabular-nums text-fg-secondary">{clockUtc}</span>
          <button
            type="button"
            onClick={triggerKillSwitch}
            onBlur={() => setKillConfirm(false)}
            className={`flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors ${
              killConfirm
                ? "border-destructive bg-destructive text-white"
                : "border-destructive/50 bg-destructive/15 text-destructive hover:bg-destructive/25"
            }`}
          >
            <OctagonAlert className="h-3.5 w-3.5" />
            {killConfirm ? "Confirm Kill" : "Kill Switch"}
          </button>
        </div>
      </header>

      {apiError && (
        <div className="border-b border-destructive/40 bg-destructive/10 px-3 py-1 font-mono text-[11px] text-destructive">
          {apiError}
        </div>
      )}

      {/* Main 3-Pane Workstation */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Watchlist */}
        <aside className="flex w-44 shrink-0 flex-col border-r border-border-subtle bg-surface">
          <div className="border-b border-border-subtle px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
            Watchlist
          </div>
          <div className="flex-1 overflow-y-auto">
            {symbols.map((s) => (
              <button
                key={s.symbol}
                type="button"
                onClick={() => {
                  setActiveSymbol(s.symbol);
                  setTab("CH");
                }}
                className={`flex w-full items-center justify-between border-b border-border-subtle px-2.5 py-2 text-left transition-colors ${
                  activeSymbol === s.symbol ? "bg-elevated text-fg" : "text-fg-secondary hover:bg-elevated/50"
                }`}
              >
                <span className="font-mono text-[11px] font-medium">{s.symbol}</span>
                <span className="font-mono text-[9px] uppercase text-fg-muted">{s.market}</span>
              </button>
            ))}
          </div>
          <div className="border-t border-border-subtle p-2 text-[10px] font-mono text-fg-muted">
            Shortcuts: CH · SC · BT · JRN · RSK
          </div>
        </aside>

        {/* Center Main Pane */}
        <main className="flex min-w-0 flex-1 flex-col bg-canvas">
          {tab === "CH" && (
            <>
              <div className="flex h-8 shrink-0 items-center justify-between border-b border-border-subtle bg-surface/60 px-3 text-[11px] font-mono">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-fg">{activeSymbol}</span>
                  <span className="tabular-nums text-fg-secondary">
                    LTP: {lastCandle ? lastCandle.close.toFixed(2) : "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {[
                    { label: "EMA20", active: showEma, toggle: () => setShowEma((v) => !v) },
                    { label: "VWAP", active: showVwap, toggle: () => setShowVwap((v) => !v) },
                    { label: "SMC", active: showSmc, toggle: () => setShowSmc((v) => !v) },
                  ].map((o) => (
                    <button
                      key={o.label}
                      type="button"
                      onClick={o.toggle}
                      className={`border px-1.5 py-0.5 text-[10px] ${
                        o.active
                          ? "border-border-input bg-elevated text-fg"
                          : "border-border-subtle text-fg-muted"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="min-h-0 flex-1">
                <ChartWorkspace data={chart} showEma={showEma} showVwap={showVwap} showSmc={showSmc} />
              </div>
            </>
          )}

          {tab === "SC" && (
            <div className="flex-1 overflow-auto p-4">
              <div className="mb-3 flex items-center justify-between">
                <h1 className="font-mono text-xs font-semibold uppercase tracking-wider text-fg">
                  Scanner · Active Rule: ABOVE_VWAP ({scannerRows.length} matches)
                </h1>
              </div>
              <table className="w-full border-collapse border border-border-subtle font-mono text-xs">
                <thead>
                  <tr className="bg-surface text-left text-[10px] uppercase tracking-wider text-fg-muted">
                    <th className="border-b border-border-subtle px-3 py-2">Symbol</th>
                    <th className="border-b border-border-subtle px-3 py-2">Market</th>
                    <th className="border-b border-border-subtle px-3 py-2 text-right">Last</th>
                    <th className="border-b border-border-subtle px-3 py-2">Why It Qualified</th>
                  </tr>
                </thead>
                <tbody>
                  {scannerRows.map((row) => (
                    <tr
                      key={row.symbol}
                      onClick={() => {
                        setActiveSymbol(row.symbol);
                        setTab("CH");
                      }}
                      className="cursor-pointer border-b border-border-subtle hover:bg-elevated"
                    >
                      <td className="px-3 py-2 text-fg">{row.symbol}</td>
                      <td className="px-3 py-2 uppercase text-fg-muted">{row.market}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-fg">{row.last_close.toFixed(2)}</td>
                      <td className="px-3 py-2 text-fg-secondary">{row.reasons.join(" · ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "BT" && (
            <div className="flex-1 overflow-auto p-4">
              <div className="mb-4 flex items-center gap-2">
                <select
                  value={btStrategy}
                  onChange={(e) => setBtStrategy(e.target.value)}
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
                  onClick={runBacktest}
                  className="border border-border-input bg-elevated px-3 py-1 font-mono text-xs font-semibold uppercase text-fg hover:bg-muted"
                >
                  Run Backtest + OOS
                </button>
              </div>
              {btResult && (
                <div className="grid gap-3 md:grid-cols-2">
                  {[
                    { title: "Full Sample (Net of Cost)", m: btResult.full },
                    { title: "Out-of-Sample Walk-Forward", m: btResult.out_of_sample },
                  ].map(({ title, m }) => (
                    <div key={title} className="border border-border-subtle bg-surface p-3 font-mono text-xs">
                      <div className="mb-2 text-[11px] uppercase tracking-wider text-fg-secondary">{title}</div>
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
                        <span className="text-fg-muted">Fills / Rejects</span>
                        <span className="text-right text-fg">{m.num_fills} / {m.num_risk_rejections}</span>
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
            </div>
          )}

          {tab === "JRN" && (
            <div className="flex-1 overflow-auto p-4 font-mono text-xs">
              <div className="mb-3 text-[11px] uppercase tracking-wider text-fg-secondary">
                Trade Journal & Weekly Setup Attribution
              </div>
              {journalData && journalData.entries.length > 0 ? (
                <pre className="border border-border-subtle bg-surface p-3 text-[11px] text-fg-secondary">
                  {JSON.stringify(journalData, null, 2)}
                </pre>
              ) : (
                <div className="border border-border-subtle bg-surface p-4 text-fg-muted">
                  No closed journal entries yet. Record trades via CLI or POST /api/journal.
                </div>
              )}
            </div>
          )}

          {tab === "RSK" && (
            <div className="flex-1 overflow-auto p-4 font-mono text-xs">
              <div className="mb-3 text-[11px] uppercase tracking-wider text-fg-secondary">
                Risk Engine Status & Hash-Chained Audit Log
              </div>
              <pre className="border border-border-subtle bg-surface p-3 text-[11px] text-fg-secondary overflow-auto">
                {riskStatus ? JSON.stringify(riskStatus, null, 2) : "Loading risk status…"}
              </pre>
            </div>
          )}
        </main>

        {/* Right Order Ticket + Embedded Risk Meter */}
        <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-l border-border-subtle bg-surface p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
              Paper Order Ticket
            </span>
            <span className="font-mono text-[10px] text-fg-muted">{activeSymbol}</span>
          </div>

          <div className="mb-3 grid grid-cols-2 border border-border-subtle">
            <button
              type="button"
              onClick={() => setOrderSide("buy")}
              className={`py-1.5 font-mono text-xs font-semibold uppercase ${
                orderSide === "buy" ? "bg-buy text-canvas" : "bg-canvas text-fg-muted"
              }`}
            >
              Buy
            </button>
            <button
              type="button"
              onClick={() => setOrderSide("sell")}
              className={`py-1.5 font-mono text-xs font-semibold uppercase ${
                orderSide === "sell" ? "bg-sell text-canvas" : "bg-canvas text-fg-muted"
              }`}
            >
              Sell
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex flex-col gap-1 text-fg-secondary">
              Quantity
              <input
                type="number"
                min={1}
                value={orderQty}
                onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value)))}
                className="border border-border-input bg-canvas px-2 py-1 font-mono tabular-nums text-fg"
              />
            </label>
            <label className="flex flex-col gap-1 text-fg-secondary">
              Risk % Budget
              <input
                type="number"
                step={0.05}
                min={0.05}
                max={1.0}
                value={riskPctInput}
                onChange={(e) => setRiskPctInput(Math.min(1.0, Math.max(0.05, Number(e.target.value))))}
                className="border border-border-input bg-canvas px-2 py-1 font-mono tabular-nums text-fg"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={submitPaperOrder}
            className={`mb-2 w-full py-2 font-mono text-xs font-semibold uppercase tracking-wider text-canvas ${
              orderSide === "buy" ? "bg-buy hover:opacity-90" : "bg-sell hover:opacity-90"
            }`}
          >
            Place Paper {orderSide.toUpperCase()}
          </button>

          {orderFeedback && (
            <div className="mb-3 border border-border-subtle bg-canvas p-2 font-mono text-[10px] text-fg-secondary">
              {orderFeedback}
            </div>
          )}

          <RiskMeterPanel onApplyRiskPct={(pct) => setRiskPctInput(pct)} />
        </aside>
      </div>

      {/* Bottom Status Bar */}
      <footer className="flex h-6 shrink-0 items-center justify-between border-t border-border-subtle bg-surface px-3 font-mono text-[10px] text-fg-muted">
        <span>Trading has risk of loss. This software gives no financial advice. Past results do not show future results.</span>
        <span className="tabular-nums">LIVE GATE: LOCKED · MODE: PAPER</span>
      </footer>
    </div>
  );
}
