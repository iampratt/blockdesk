"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckSquare,
  Copy,
  FlaskConical,
  ShieldAlert,
  Square,
  Star,
  Target,
  Ticket,
  TrendingUp,
  X,
} from "lucide-react";
import { loadFavoriteStrategies, saveFavoriteStrategies } from "@/lib/persistence";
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
  const [favs, setFavs] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setFavs(loadFavoriteStrategies());
    setChecked({});
  }, [strategy.id]);

  const isFav = favs.includes(strategy.id);
  const toggleFav = () => {
    const next = isFav ? favs.filter((id) => id !== strategy.id) : [...favs, strategy.id];
    setFavs(next);
    saveFavoriteStrategies(next);
  };

  const copyPlaybook = async () => {
    const md = [
      `# ${strategy.name} (${strategy.sourceTag})`,
      `Mode: ${strategy.mode} | Style: ${strategy.style} | TF: ${strategy.timeframe}`,
      `Indicators: ${strategy.indicators}`,
      `Entry: ${strategy.entryRule}`,
      `Exit: ${strategy.exitRule}`,
      `Risk: ${strategy.riskNote}`,
      `\nChecklist:`,
      ...strategy.checklist.map((c) => `- [ ] ${c}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const toggleCheck = (idx: number) => setChecked((prev) => ({ ...prev, [idx]: !prev[idx] }));
  const doneCount = strategy.checklist.filter((_, i) => checked[i]).length;

  return (
    <div
      role="dialog"
      aria-label={`${strategy.name} Playbook`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="animate-inspector-in flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border-input bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle bg-canvas/90 px-5 py-4 sm:px-6">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-buy/40 bg-buy/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-buy">
                {strategy.sourceTag}
              </span>
              <span className="rounded-full border border-border-input bg-elevated px-2.5 py-0.5 text-[10.5px] font-medium text-fg-secondary">
                {strategy.style}
              </span>
              <span className="rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-warning">
                {strategy.popularity}
              </span>
              {strategy.executableInEngine && (
                <span className="rounded-full border border-profit/45 bg-profit/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-profit">
                  Backtest Ready
                </span>
              )}
              {strategy.repaintRisk && (
                <span className="flex items-center gap-1 rounded-full border border-loss/45 bg-loss/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-loss">
                  <AlertTriangle className="h-3 w-3" />
                  Repaint Guard
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold tracking-tight text-fg sm:text-xl">{strategy.name}</h2>
            <p className="max-w-2xl text-[13px] leading-relaxed text-fg-secondary">
              {strategy.summary}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleFav}
                title={isFav ? "Remove from favorite strategies" : "Star strategy"}
                aria-label={isFav ? "Unstar strategy" : "Star strategy"}
                className={`rounded-lg border p-1.5 transition-colors ${
                  isFav
                    ? "border-warning/50 bg-warning/15 text-warning"
                    : "border-border-subtle text-fg-muted hover:text-warning"
                }`}
              >
                <Star className={`h-4 w-4 ${isFav ? "fill-warning" : ""}`} />
              </button>
              <button
                type="button"
                onClick={copyPlaybook}
                title="Copy playbook rules & checklist"
                aria-label="Copy playbook rules"
                className="rounded-lg border border-border-subtle p-1.5 text-fg-muted transition-colors hover:bg-elevated hover:text-fg"
              >
                {copied ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close strategy playbook"
                className="rounded-lg border border-border-subtle p-1.5 text-fg-muted transition-colors hover:border-border-input hover:bg-elevated hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {scored && (
              <div className="rounded-xl border border-profit/40 bg-profit/10 px-3 py-1.5 text-right">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-profit/85">
                  {symbol ? `${symbol} Fit` : "Chart Fit"}
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-profit">
                  {scored.fitScore}% · {scored.status}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs sm:px-6">
          {scored && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-buy/35 bg-buy/8 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-buy">Live Chart Read:</span>
              <span className="text-fg-secondary">{scored.liveReason}</span>
            </div>
          )}

          {/* Top Metadata Tiles */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="ob-kpi-tile">
              <div className="text-[10.5px] font-medium text-fg-muted">Timeframe</div>
              <div className="mt-1 font-mono text-sm font-bold text-fg">{strategy.timeframe}</div>
              <div className="mt-0.5 text-[11px] text-fg-secondary">{strategy.horizon}</div>
            </div>
            <div className="ob-kpi-tile">
              <div className="text-[10.5px] font-medium text-fg-muted">Typical Profile</div>
              <div className="mt-1 font-mono text-sm font-bold tabular-nums text-profit">
                {strategy.typicalProfile.winRateRange}
              </div>
              <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-fg-secondary">
                PF {strategy.typicalProfile.profitFactorRange} · SR {strategy.typicalProfile.typicalSharpe}
              </div>
            </div>
            <div className="ob-kpi-tile col-span-2">
              <div className="text-[10.5px] font-medium text-fg-muted">Required Indicators / Setup</div>
              <div className="mt-1 text-sm font-semibold text-buy">{strategy.indicators}</div>
              <div className="mt-0.5 text-[11px] text-fg-secondary">Best session: {strategy.bestSession}</div>
            </div>
          </div>

          {/* 6-Mode Suitability Matrix */}
          <div className="rounded-xl border border-border-subtle bg-canvas/70 p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-fg">
              <TrendingUp className="h-4 w-4 text-profit" />
              <span>Performance Fit Across Trading Modes</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
              {MODE_LABELS.map(({ key, label }) => {
                const score = strategy.modeFit[key];
                const isPrimary = strategy.mode === key;
                const barColor = score >= 85 ? "bg-profit" : score >= 68 ? "bg-buy" : score >= 52 ? "bg-warning" : "bg-loss/70";
                return (
                  <div
                    key={key}
                    className={`rounded-lg border p-2.5 ${
                      isPrimary ? "border-profit/50 bg-profit/10" : "border-border-subtle bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={isPrimary ? "font-semibold text-profit" : "text-fg-secondary"}>{label}</span>
                      <span className="font-mono font-bold tabular-nums text-fg">{score}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${score}%` }} />
                    </div>
                    {isPrimary && (
                      <div className="mt-1.5 text-[9.5px] font-bold uppercase tracking-wide text-profit">Primary</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Entry & Exit Rules */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-profit/30 bg-profit/6 p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-profit">
                <BookOpen className="h-4 w-4" />
                <span>Entry Rule (How It Triggers)</span>
              </div>
              <p className="text-[13px] leading-relaxed text-fg">{strategy.entryRule}</p>
            </div>
            <div className="rounded-xl border border-warning/30 bg-warning/6 p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-warning">
                <Target className="h-4 w-4" />
                <span>Exit &amp; Stop-Loss Rule</span>
              </div>
              <p className="text-[13px] leading-relaxed text-fg">{strategy.exitRule}</p>
            </div>
          </div>

          {/* "What To Do When…" Decision Playbook */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-fg">
              <ShieldAlert className="h-4 w-4 text-warning" />
              <span>What To Do When… (Live Action Playbook)</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {[
                { label: "When It Triggers", text: strategy.whatToDo.onTrigger, tone: "border-profit/35 bg-profit/6 text-profit" },
                { label: "On First Pullback", text: strategy.whatToDo.onPullback, tone: "border-buy/35 bg-buy/6 text-buy" },
                { label: "If Price Chops", text: strategy.whatToDo.onChop, tone: "border-warning/35 bg-warning/6 text-warning" },
                { label: "Stop Threatened", text: strategy.whatToDo.onStopNear, tone: "border-loss/35 bg-loss/6 text-loss" },
                { label: "When Target Hits", text: strategy.whatToDo.onTarget, tone: "border-border-input bg-canvas text-profit" },
                { label: "Skip / Avoid When", text: strategy.whatToDo.onAvoid, tone: "border-destructive/35 bg-destructive/6 text-destructive" },
              ].map((item) => (
                <div key={item.label} className={`flex flex-col gap-1.5 rounded-xl border p-3.5 ${item.tone}`}>
                  <span className="text-[10.5px] font-bold uppercase tracking-wide">{item.label}</span>
                  <p className="text-xs leading-relaxed text-fg">{item.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Pre-Trade Confirmation Checklist */}
          <div className="rounded-xl border border-border-subtle bg-canvas/70 p-4">
            <div className="mb-2.5 flex items-center justify-between text-xs font-semibold">
              <span className="text-fg">Pre-Trade Confirmation Checklist</span>
              <div className="flex items-center gap-3">
                {doneCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setChecked({})}
                    className="text-[11px] font-medium text-fg-muted hover:text-fg"
                  >
                    Clear All
                  </button>
                )}
                <span className={`font-mono ${doneCount === strategy.checklist.length ? "text-profit" : "text-fg-muted"}`}>
                  {doneCount}/{strategy.checklist.length} Ready
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              {strategy.checklist.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleCheck(idx)}
                  className="flex w-full items-start gap-2.5 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-left text-xs transition-colors hover:border-border-input"
                >
                  {checked[idx] ? (
                    <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-profit" />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" />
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-canvas/90 px-5 py-3 sm:px-6">
          <span className="text-[11px] text-fg-muted">
            Research &amp; education only — never automatic execution. Verify spreads &amp; slippage before trading.
          </span>
          <div className="flex items-center gap-2">
            {strategy.executableInEngine && onOpenEdgeLab && (
              <button
                type="button"
                onClick={() => {
                  onOpenEdgeLab(strategy.id);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-lg border border-buy/45 bg-buy/12 px-3.5 py-2 text-xs font-semibold text-buy transition-colors hover:bg-buy/20"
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
                className="flex items-center gap-1.5 rounded-lg border border-profit/45 bg-profit/15 px-3.5 py-2 text-xs font-semibold text-profit transition-colors hover:bg-profit/25"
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
