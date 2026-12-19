"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckSquare,
  FlaskConical,
  ShieldAlert,
  Square,
  Target,
  Ticket,
  TrendingUp,
  X,
} from "lucide-react";
import type { CoreMode, RichStrategy, ScoredStrategy } from "@/lib/strategyCatalog";

interface Props {
  strategy: RichStrategy;
  scored?: ScoredStrategy | null;
  symbol?: string;
  onClose: () => void;
  onOpenTicket?: () => void;
  onOpenEdgeLab?: (strategyId: string) => void;
}

const MODE_LABELS: Array<{ key: CoreMode; label: string }> = [
  { key: "intraday", label: "Intraday" },
  { key: "interday", label: "Interday" },
  { key: "longterm", label: "Long-Term" },
  { key: "etf", label: "ETFs" },
  { key: "options", label: "Options" },
  { key: "crypto", label: "Crypto" },
];

export function StrategyPlaybookModal({
  strategy,
  scored,
  symbol,
  onClose,
  onOpenTicket,
  onOpenEdgeLab,
}: Props) {
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const toggleCheck = (idx: number) =>
    setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));

  const doneCount = strategy.checklist.filter((_, i) => checked[i]).length;

  return (
    <div
      role="dialog"
      aria-label={`${strategy.name} Playbook`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden border border-border-input bg-surface font-mono shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle bg-canvas px-4 py-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="border border-buy/45 bg-buy/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-buy">
                {strategy.sourceTag}
              </span>
              <span className="border border-border-input bg-elevated px-1.5 py-0.5 text-[9px] font-bold uppercase text-fg-secondary">
                {strategy.style}
              </span>
              <span className="border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-warning">
                {strategy.popularity}
              </span>
              {strategy.executableInEngine && (
                <span className="border border-profit/45 bg-profit/12 px-1.5 py-0.5 text-[9px] font-bold uppercase text-profit">
                  Backtest Engine Ready
                </span>
              )}
              {strategy.repaintRisk && (
                <span className="flex items-center gap-1 border border-loss/50 bg-loss/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-loss">
                  <AlertTriangle className="h-3 w-3" />
                  Repaint Guard
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-fg sm:text-lg">{strategy.name}</h2>
            <p className="text-[11px] leading-snug text-fg-secondary">
              {strategy.summary}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close strategy playbook"
              className="rounded border border-border-subtle p-1 text-fg-muted hover:border-border-input hover:text-fg"
            >
              <X className="h-4 w-4" />
            </button>
            {scored && (
              <div className="border border-profit/45 bg-profit/12 px-2 py-1 text-right">
                <div className="text-[8.5px] font-bold uppercase text-profit/80">
                  {symbol ? `${symbol} FIT` : "CHART FIT"}
                </div>
                <div className="text-sm font-bold tabular-nums text-profit">
                  {scored.fitScore}% · {scored.status}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-[11px]">
          {/* Live Context Banner */}
          {scored && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-buy/35 bg-buy/8 px-3 py-2 text-[10.5px]">
              <span className="font-semibold text-buy">Live Chart Read:</span>
              <span className="flex-1 text-fg-secondary">{scored.liveReason}</span>
            </div>
          )}

          {/* Top Stats & Indicators Grid */}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="border border-border-subtle bg-canvas p-2.5">
              <div className="text-[9px] uppercase text-fg-muted">Timeframe / Horizon</div>
              <div className="mt-0.5 font-bold text-fg">{strategy.timeframe}</div>
              <div className="text-[9.5px] text-fg-secondary">{strategy.horizon}</div>
            </div>
            <div className="border border-border-subtle bg-canvas p-2.5">
              <div className="text-[9px] uppercase text-fg-muted">Win Rate / Profit Factor</div>
              <div className="mt-0.5 font-bold tabular-nums text-profit">{strategy.typicalProfile.winRateRange}</div>
              <div className="text-[9.5px] tabular-nums text-fg-secondary">PF {strategy.typicalProfile.profitFactorRange} · SR {strategy.typicalProfile.typicalSharpe}</div>
            </div>
            <div className="col-span-2 border border-border-subtle bg-canvas p-2.5">
              <div className="text-[9px] uppercase text-fg-muted">Required Indicators / Setup</div>
              <div className="mt-0.5 font-bold text-buy">{strategy.indicators}</div>
              <div className="text-[9.5px] text-fg-secondary">Best window: {strategy.bestSession}</div>
            </div>
          </div>

          {/* Mode Suitability Matrix */}
          <div className="border border-border-subtle bg-canvas p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
              <TrendingUp className="h-3.5 w-3.5 text-profit" />
              <span>How Well It Works Across Every Trading Mode</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
              {MODE_LABELS.map(({ key, label }) => {
                const score = strategy.modeFit[key];
                const isPrimary = strategy.mode === key;
                const barColor = score >= 85 ? "bg-profit" : score >= 68 ? "bg-buy" : score >= 52 ? "bg-warning" : "bg-loss/70";
                return (
                  <div
                    key={key}
                    className={`border p-2 ${
                      isPrimary ? "border-profit/60 bg-profit/10" : "border-border-subtle bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9.5px]">
                      <span className={isPrimary ? "font-bold text-profit" : "text-fg-secondary"}>{label}</span>
                      <span className="font-bold tabular-nums text-fg">{score}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-elevated">
                      <div className={`h-full ${barColor}`} style={{ width: `${score}%` }} />
                    </div>
                    {isPrimary && (
                      <div className="mt-1 text-[8px] font-bold uppercase text-profit">Primary</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* How It Works: Entry & Exit */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="border border-profit/35 bg-profit/6 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase text-profit">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Entry Rule (How It Triggers)</span>
              </div>
              <p className="leading-relaxed text-fg">{strategy.entryRule}</p>
            </div>
            <div className="border border-warning/35 bg-warning/6 p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase text-warning">
                <Target className="h-3.5 w-3.5" />
                <span>Exit & Stop-Loss Rule</span>
              </div>
              <p className="leading-relaxed text-fg">{strategy.exitRule}</p>
            </div>
          </div>

          {/* Big "What To Do When…" Decision Playbook */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-fg">
              <ShieldAlert className="h-3.5 w-3.5 text-warning" />
              <span>What To Do When… (Live Execution Playbook)</span>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
              {[
                { label: "When It Triggers", text: strategy.whatToDo.onTrigger, tone: "border-profit/40 bg-profit/6 text-profit" },
                { label: "On First Pullback", text: strategy.whatToDo.onPullback, tone: "border-buy/40 bg-buy/6 text-buy" },
                { label: "If Price Chops Sideways", text: strategy.whatToDo.onChop, tone: "border-warning/40 bg-warning/6 text-warning" },
                { label: "When Stop Is Threatened", text: strategy.whatToDo.onStopNear, tone: "border-loss/40 bg-loss/6 text-loss" },
                { label: "When Target Hits", text: strategy.whatToDo.onTarget, tone: "border-profit/30 bg-canvas text-profit" },
                { label: "When To Skip / Avoid", text: strategy.whatToDo.onAvoid, tone: "border-destructive/40 bg-destructive/6 text-destructive" },
              ].map((item) => (
                <div key={item.label} className={`flex flex-col gap-1 border p-2.5 ${item.tone}`}>
                  <span className="text-[9.5px] font-bold uppercase">{item.label}</span>
                  <p className="text-[10.5px] leading-snug text-fg">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Pre-Trade Checklist */}
          <div className="border border-border-subtle bg-canvas p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-fg-muted">
              <span>Pre-Trade Confirmation Checklist</span>
              <span className={doneCount === strategy.checklist.length ? "text-profit" : "text-fg-secondary"}>
                {doneCount}/{strategy.checklist.length} READY
              </span>
            </div>
            <div className="space-y-1.5">
              {strategy.checklist.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleCheck(idx)}
                  className="flex w-full items-start gap-2 border border-border-subtle/60 bg-surface px-2.5 py-1.5 text-left transition-colors hover:border-border-input"
                >
                  {checked[idx] ? (
                    <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-profit" />
                  ) : (
                    <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-muted" />
                  )}
                  <span className={checked[idx] ? "text-profit line-through opacity-80" : "text-fg-secondary"}>
                    {item}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-canvas px-4 py-2.5 text-[10.5px]">
          <span className="text-[9.5px] text-fg-muted">
            Research & education only — never automatic execution. Verify spreads & slippage before trading.
          </span>
          <div className="flex items-center gap-2">
            {strategy.executableInEngine && onOpenEdgeLab && (
              <button
                type="button"
                onClick={() => {
                  onOpenEdgeLab(strategy.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 border border-buy/50 bg-buy/15 px-3 py-1.5 font-bold uppercase text-buy hover:bg-buy/25"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Backtest in Edge Lab
              </button>
            )}
            {onOpenTicket && (
              <button
                type="button"
                onClick={() => {
                  onOpenTicket();
                  onClose();
                }}
                className="flex items-center gap-1.5 border border-profit/50 bg-profit/15 px-3 py-1.5 font-bold uppercase text-profit hover:bg-profit/25"
              >
                <Ticket className="h-3.5 w-3.5" />
                Open Paper Ticket
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
