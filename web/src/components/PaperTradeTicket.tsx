"use client";

import { useState } from "react";
import { ShieldCheck, Ticket, X } from "lucide-react";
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
  const [serverResult, setServerResult] = useState<PreviewResult | null>(null);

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
  const estFees = (notional * feeBps * 2) / 10_000;
  const rr = stopPct > 0 ? targetPct / stopPct : 0;
  const netReward = Math.abs(targetPrice - entry) * roundedQty - estFees;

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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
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

      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs tabular-nums">
        <div className="flex items-center justify-between border border-border-subtle bg-canvas px-2.5 py-2">
          <span className="text-fg-muted">Symbol</span>
          <span className="font-bold text-fg">{symbol}</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setSide("buy")}
            className={`border py-1.5 text-[11px] font-bold uppercase ${
              side === "buy" ? "border-profit bg-profit/15 text-profit" : "border-border-subtle bg-canvas text-fg-muted"
            }`}
          >
            LONG / BUY
          </button>
          <button
            type="button"
            onClick={() => setSide("sell")}
            className={`border py-1.5 text-[11px] font-bold uppercase ${
              side === "sell" ? "border-loss bg-loss/15 text-loss" : "border-border-subtle bg-canvas text-fg-muted"
            }`}
          >
            SHORT / SELL
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-[10px] text-fg-muted">Entry Price</span>
          <input
            type="number"
            step="any"
            value={entryPx}
            onChange={(e) => setEntryPx(e.target.value)}
            placeholder={lastPrice ? String(lastPrice) : "Enter price"}
            className="w-full border border-border-input bg-canvas px-2 py-1 text-fg"
          />
        </label>

        <div className="grid grid-cols-3 gap-2">
          <label className="block space-y-1">
            <span className="text-[9.5px] text-fg-muted">Risk %</span>
            <input
              type="number"
              step="0.1"
              value={riskPct}
              onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
              className="w-full border border-border-input bg-canvas px-2 py-1 text-fg"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[9.5px] text-fg-muted">Stop %</span>
            <input
              type="number"
              step="0.1"
              value={stopPct}
              onChange={(e) => setStopPct(Number(e.target.value) || 0)}
              className="w-full border border-border-input bg-canvas px-2 py-1 text-fg"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[9.5px] text-fg-muted">Target %</span>
            <input
              type="number"
              step="0.1"
              value={targetPct}
              onChange={(e) => setTargetPct(Number(e.target.value) || 0)}
              className="w-full border border-border-input bg-canvas px-2 py-1 text-fg"
            />
          </label>
        </div>

        <div className="space-y-1.5 border border-border-subtle bg-canvas p-2.5 text-[11px]">
          <div className="flex justify-between">
            <span className="text-fg-muted">Stop / Target</span>
            <span className="text-fg">
              <span className="text-loss">{fmtPx(stopPrice, "")}</span> / <span className="text-profit">{fmtPx(targetPrice, "")}</span>
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Suggested Qty</span>
            <span className="font-bold text-profit">{roundedQty}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Notional Value</span>
            <span className="text-fg">{notional.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Max Risk Budget</span>
            <span className="text-warning">{riskAmt.toFixed(2)} ({riskPct.toFixed(2)}%)</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fg-muted">Est. Round-Trip Cost</span>
            <span className="text-fg-secondary">{estFees.toFixed(2)} ({(feeBps * 2).toFixed(1)} bps)</span>
          </div>
          <div className="flex justify-between border-t border-border-subtle pt-1.5">
            <span className="text-fg-muted">R:R (Net Target)</span>
            <span className={rr >= 2 ? "font-bold text-profit" : "text-warning"}>
              1:{rr.toFixed(2)} ({netReward >= 0 ? "+" : ""}{netReward.toFixed(2)})
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={runDryCheck}
          disabled={checking || entry <= 0 || roundedQty <= 0}
          className="flex w-full items-center justify-center gap-1.5 border border-buy/60 bg-buy/15 py-2 text-[10.5px] font-bold uppercase text-buy hover:bg-buy/25 disabled:opacity-50"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {checking ? "Checking RiskEngine…" : "Preview RiskEngine Gate (Dry Run)"}
        </button>

        {serverResult && (
          <div
            className={`border p-2.5 text-[10.5px] ${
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
