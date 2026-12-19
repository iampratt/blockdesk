"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ShieldCheck, Ticket, X } from "lucide-react";
import { fmtPx } from "@/lib/format";

interface Props {
  symbol: string;
  lastPrice: number | null;
  capital: number;
  defaultRiskPct: number;
  apiBase: string;
  onClose: () => void;
}

interface PreviewResult {
  allowed: boolean;
  reason: string;
  bar_age_seconds?: number | null;
  data_source_tier?: string | null;
  estimated_risk_pct?: number | null;
  estimated_notional?: number | null;
}

export function PaperTradeTicket({
  symbol,
  lastPrice,
  capital,
  defaultRiskPct,
  apiBase,
  onClose,
}: Props) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [entryPx, setEntryPx] = useState(lastPrice && lastPrice > 0 ? String(lastPrice) : "");
  const [stopPct, setStopPct] = useState(1.2);
  const [targetPct, setTargetPct] = useState(2.8);
  const [riskPct, setRiskPct] = useState(defaultRiskPct);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [serverResult, setServerResult] = useState<PreviewResult | null>(null);

  useEffect(() => {
    if (lastPrice && lastPrice > 0) setEntryPx(String(lastPrice));
    setServerResult(null);
  }, [symbol, lastPrice]);

  const market = symbol.startsWith("US:") ? "us" : symbol.startsWith("CRYPTO:") ? "crypto" : "india";
  const feeBps = market === "crypto" ? 13 : market === "india" ? 7.85 : 1.9;
  const entry = Number(entryPx) || (lastPrice ?? 0);
  const stopPrice = side === "buy" ? entry * (1 - stopPct / 100) : entry * (1 + stopPct / 100);
  const targetPrice = side === "buy" ? entry * (1 + targetPct / 100) : entry * (1 - targetPct / 100);
  const riskAmt = (capital * riskPct) / 100;
  const dist = Math.abs(entry - stopPrice);
  const qty = dist > 0 ? riskAmt / dist : 0;
  const roundedQty = market === "crypto" ? Math.round(qty * 10000) / 10000 : Math.floor(qty);
  const notional = roundedQty * entry;
  const exposurePct = capital > 0 ? (notional / capital) * 100 : 0;
  const estFees = (notional * feeBps * 2) / 10_000;
  const breakeven =
    roundedQty > 0
      ? side === "buy"
        ? entry + estFees / roundedQty
        : entry - estFees / roundedQty
      : entry;
  const rr = stopPct > 0 ? targetPct / stopPct : 0;
  const netReward = Math.abs(targetPrice - entry) * roundedQty - estFees;

  const copySummary = async () => {
    const text = `[blockdesk dry-run] ${side.toUpperCase()} ${symbol} | Qty: ${roundedQty} | Entry: ${fmtPx(entry, "")} | SL: ${fmtPx(stopPrice, "")} | TP: ${fmtPx(targetPrice, "")} | Risk: ${riskPct}% (${riskAmt.toFixed(2)}) | R:R 1:${rr.toFixed(2)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in headless/restricted context
    }
  };

  const runDryCheck = async () => {
    if (!entry || roundedQty <= 0) return;
    setChecking(true);
    setServerResult(null);
    try {
      const res = await fetch(`${apiBase}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol,
          side,
          order_type: "limit",
          quantity: roundedQty,
          limit_price: entry,
          stop_loss: stopPrice,
          take_profit: targetPrice,
          dry_run: true,
        }),
      });
      if (res.ok) {
        setServerResult(await res.json());
      } else {
        setServerResult({ allowed: false, reason: `HTTP ${res.status} — FastAPI backend not reachable` });
      }
    } catch {
      setServerResult({ allowed: false, reason: "FastAPI backend offline — showing local dry-run math only." });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Dry-Run Paper Trade Ticket"
        onClick={(e) => e.stopPropagation()}
        className="animate-inspector-in flex h-full w-full max-w-[400px] flex-col border-l border-border-input bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle bg-canvas/85 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Ticket className="h-4 w-4 text-buy" />
            <span>Paper Ticket · Dry Run</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Paper Trade Ticket"
            className="rounded-lg border border-border-subtle p-1 text-fg-muted transition-colors hover:bg-elevated hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-[11px] font-semibold text-warning">
          SIMULATION ONLY — No live or paper order is placed from this ticket.
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-4 text-xs tabular-nums">
          <div className="ob-kpi-tile flex items-center justify-between">
            <span className="text-fg-muted">Symbol</span>
            <span className="font-mono text-sm font-bold text-fg">{symbol}</span>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border-subtle bg-canvas p-1">
            <button
              type="button"
              onClick={() => setSide("buy")}
              className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                side === "buy" ? "bg-profit/20 text-profit ring-1 ring-profit/40" : "text-fg-muted hover:text-fg"
              }`}
            >
              Long / Buy
            </button>
            <button
              type="button"
              onClick={() => setSide("sell")}
              className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                side === "sell" ? "bg-loss/20 text-loss ring-1 ring-loss/40" : "text-fg-muted hover:text-fg"
              }`}
            >
              Short / Sell
            </button>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-fg-muted">Entry Price</span>
            <input
              type="number"
              step="any"
              value={entryPx}
              onChange={(e) => setEntryPx(e.target.value)}
              placeholder={lastPrice ? String(lastPrice) : "Enter price"}
              className="h-9 w-full rounded-lg border border-border-input bg-canvas px-3 font-mono text-sm text-fg outline-none focus:border-buy"
            />
          </label>

          {/* Quick Risk Presets */}
          <div className="space-y-1">
            <span className="text-[10.5px] font-medium text-fg-muted">Quick Risk %</span>
            <div className="grid grid-cols-4 gap-1">
              {[0.25, 0.5, 1.0, 1.5].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setRiskPct(pct)}
                  className={`rounded-md border py-1 font-mono text-[10.5px] font-semibold transition-colors ${
                    riskPct === pct ? "border-warning/60 bg-warning/15 text-warning" : "border-border-subtle bg-canvas text-fg-muted hover:text-fg"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[10.5px] text-fg-muted">Risk %</span>
              <input
                type="number"
                step="0.1"
                value={riskPct}
                onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
                className="h-8 w-full rounded-lg border border-border-input bg-canvas px-2 font-mono text-xs text-fg outline-none focus:border-buy"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10.5px] text-fg-muted">Stop %</span>
              <input
                type="number"
                step="0.1"
                value={stopPct}
                onChange={(e) => setStopPct(Number(e.target.value) || 0)}
                className="h-8 w-full rounded-lg border border-border-input bg-canvas px-2 font-mono text-xs text-fg outline-none focus:border-buy"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[10.5px] text-fg-muted">Target %</span>
              <input
                type="number"
                step="0.1"
                value={targetPct}
                onChange={(e) => setTargetPct(Number(e.target.value) || 0)}
                className="h-8 w-full rounded-lg border border-border-input bg-canvas px-2 font-mono text-xs text-fg outline-none focus:border-buy"
              />
            </label>
          </div>

          {/* Quick R:R Presets */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] text-fg-muted">Set R:R</span>
            {[2, 3, 4].map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setTargetPct(Math.round(stopPct * mult * 100) / 100)}
                className="rounded-md border border-border-subtle bg-canvas px-2 py-0.5 font-mono text-[10.5px] font-medium text-fg-secondary hover:border-profit/50 hover:text-profit"
              >
                1:{mult}
              </button>
            ))}
          </div>

          {exposurePct > 25 && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] text-warning">
              Exposure warning: Notional is {exposurePct.toFixed(1)}% of capital (exceeds 25% cap).
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-border-subtle bg-canvas/85 p-3 font-mono text-[11.5px]">
            <div className="flex justify-between">
              <span className="font-sans text-fg-muted">Stop / Target</span>
              <span>
                <span className="text-loss">{fmtPx(stopPrice, "")}</span> / <span className="text-profit">{fmtPx(targetPrice, "")}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-fg-muted">Suggested Qty</span>
              <span className="font-bold text-profit">{roundedQty}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-fg-muted">Notional (% Cap)</span>
              <span className="text-fg">
                {notional.toFixed(2)} ({exposurePct.toFixed(1)}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-fg-muted">Breakeven (Net Fees)</span>
              <span className="text-buy">{fmtPx(breakeven, "")}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-fg-muted">Est. Round-Trip Cost</span>
              <span className="text-fg-secondary">
                {estFees.toFixed(2)} ({(feeBps * 2).toFixed(1)} bps)
              </span>
            </div>
            <div className="flex justify-between border-t border-border-subtle pt-2">
              <span className="font-sans text-fg-muted">R:R (Net Target)</span>
              <span className={rr >= 2 ? "font-bold text-profit" : "text-warning"}>
                1:{rr.toFixed(2)} ({netReward >= 0 ? "+" : ""}
                {netReward.toFixed(2)})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={runDryCheck}
              disabled={checking || entry <= 0 || roundedQty <= 0}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-buy/50 bg-buy/15 py-2 text-[11px] font-semibold text-buy hover:bg-buy/25 disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {checking ? "Checking…" : "Risk Check"}
            </button>
            <button
              type="button"
              onClick={copySummary}
              disabled={entry <= 0 || roundedQty <= 0}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-border-input bg-canvas py-2 text-[11px] font-semibold text-fg-secondary hover:text-fg disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-profit" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy Ticket"}
            </button>
          </div>

          {serverResult && (
            <div
              className={`rounded-xl border p-3 text-[11px] ${
                serverResult.allowed
                  ? "border-profit/45 bg-profit/10 text-profit"
                  : "border-warning/45 bg-warning/10 text-warning"
              }`}
            >
              <div className="font-bold uppercase">
                {serverResult.allowed ? "RISK CHECK: ALLOWED" : "RISK CHECK: BLOCKED / OFFLINE"}
              </div>
              <div className="mt-0.5 text-fg-secondary">{serverResult.reason}</div>
              {serverResult.bar_age_seconds != null && (
                <div className="mt-1 text-[10px] text-fg-muted">
                  Bar age: {serverResult.bar_age_seconds}s · Tier: {serverResult.data_source_tier ?? "unknown"}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
