"use client";

import { useRef, useState } from "react";
import { Bell, BellRing, Download, Plus, Star, Trash2, Upload, X } from "lucide-react";
import { fmtPx } from "@/lib/format";
import type { PriceAlert } from "@/lib/persistence";
import type { StockFlowRow } from "@/lib/universe";

interface Props {
  watchlist: string[];
  alerts: PriceAlert[];
  rows: StockFlowRow[];
  onClose: () => void;
  onToggleWatch: (symbol: string) => void;
  onAddAlert: (alert: Omit<PriceAlert, "id" | "triggered" | "createdAt">) => void;
  onDeleteAlert: (id: string) => void;
  onImportState?: (watchlist: string[], alerts: PriceAlert[]) => void;
  onOpenChart: (symbol: string) => void;
}

export function WatchlistAlertsPanel({
  watchlist,
  alerts,
  rows,
  onClose,
  onToggleWatch,
  onAddAlert,
  onDeleteAlert,
  onImportState,
  onOpenChart,
}: Props) {
  const [symbol, setSymbol] = useState(watchlist[0] ?? "NSE:RELIANCE");
  const [condition, setCondition] = useState<"above" | "below">("above");
  const [targetPrice, setTargetPrice] = useState("");
  const [note, setNote] = useState("");
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const rowMap = new Map(rows.map((r) => [r.symbol, r]));
  const selectedRow = rowMap.get(symbol);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const px = Number(targetPrice);
    if (!Number.isFinite(px) || px <= 0) return;
    onAddAlert({ symbol, condition, targetPrice: px, note: note.trim() });
    setTargetPrice("");
    setNote("");
  };

  const requestNotif = () => {
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  };

  const exportBackup = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), watchlist, alerts }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "blockdesk-watchlist-alerts.json";
    a.click();
    URL.revokeObjectURL(url);
    setSyncMsg("Exported JSON backup.");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportState) return;
    try {
      const parsed = JSON.parse(await file.text()) as { watchlist?: string[]; alerts?: PriceAlert[] };
      const wl = Array.isArray(parsed.watchlist) ? parsed.watchlist.filter((s) => typeof s === "string") : watchlist;
      const al = Array.isArray(parsed.alerts) ? parsed.alerts : alerts;
      onImportState(wl, al);
      setSyncMsg(`Imported ${wl.length} symbols & ${al.length} alerts.`);
    } catch {
      setSyncMsg("Invalid JSON backup file.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Watchlist and Price Alerts"
        onClick={(e) => e.stopPropagation()}
        className="animate-inspector-in flex h-full w-full max-w-[400px] flex-col border-l border-border-input bg-surface shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle bg-canvas/85 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Star className="h-4 w-4 fill-warning text-warning" />
            <span>Watchlist &amp; Alerts</span>
          </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={exportBackup}
            title="Export JSON backup"
            aria-label="Export Watchlist JSON backup"
            className="flex items-center gap-1 border border-border-subtle px-1.5 py-0.5 text-[9px] text-fg-secondary hover:text-fg"
          >
            <Download className="h-3 w-3" />
          </button>
          {onImportState && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Import JSON backup"
                aria-label="Import Watchlist JSON backup"
                className="flex items-center gap-1 border border-border-subtle px-1.5 py-0.5 text-[9px] text-fg-secondary hover:text-fg"
              >
                <Upload className="h-3 w-3" />
              </button>
              <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
            </>
          )}
          <button
            type="button"
            onClick={requestNotif}
            title="Enable browser push notifications"
            className="flex items-center gap-1 border border-border-subtle px-1.5 py-0.5 text-[9px] text-fg-secondary hover:text-fg"
          >
            <Bell className="h-3 w-3" />
            Notify
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Watchlist and Alerts"
            className="text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {syncMsg && (
        <div className="border-b border-border-subtle bg-elevated/60 px-3 py-1 text-[9.5px] text-profit">
          {syncMsg}
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-xs">
        {/* Saved Watchlist */}
        <section>
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            <span>Starred Watchlist ({watchlist.length})</span>
          </div>
          {watchlist.length === 0 ? (
            <div className="border border-border-subtle bg-canvas p-3 text-center text-[10px] text-fg-muted">
              No symbols starred yet. Click ★ on any card or chart to track it here.
            </div>
          ) : (
            <div className="space-y-1">
              {watchlist.map((sym) => {
                const r = rowMap.get(sym);
                const up = (r?.chgPct ?? 0) >= 0;
                return (
                  <div
                    key={sym}
                    className="flex items-center justify-between gap-2 border border-border-subtle bg-canvas px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOpenChart(sym);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left hover:text-profit"
                    >
                      <span className="truncate font-semibold text-fg">{sym}</span>
                      {r ? (
                        <span className="flex shrink-0 items-center gap-2 text-[10px] tabular-nums">
                          <span className="text-fg-secondary">{fmtPx(r.ltp, r.currency)}</span>
                          <span className={up ? "text-profit font-semibold" : "text-loss font-semibold"}>
                            {up ? "+" : ""}
                            {r.chgPct.toFixed(2)}%
                          </span>
                        </span>
                      ) : (
                        <span className="text-[9px] text-fg-muted">not loaded</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWatch(sym)}
                      aria-label={`Remove ${sym} from watchlist`}
                      className="text-warning hover:text-fg-muted"
                    >
                      <Star className="h-3.5 w-3.5 fill-warning" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Create Alert Form */}
        <section className="border-t border-border-subtle pt-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            <BellRing className="h-3.5 w-3.5 text-buy" />
            <span>Create Price Alert</span>
          </div>
          <form onSubmit={handleAdd} className="space-y-2 border border-border-subtle bg-canvas p-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                aria-label="Alert symbol"
                className="border border-border-input bg-surface px-1.5 py-1 text-[10px] text-fg"
              >
                {Array.from(new Set([symbol, ...watchlist, ...rows.slice(0, 60).map((r) => r.symbol)])).map((sym) => (
                  <option key={sym} value={sym}>
                    {sym}
                  </option>
                ))}
              </select>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as "above" | "below")}
                aria-label="Alert condition"
                className="border border-border-input bg-surface px-1.5 py-1 text-[10px] text-fg"
              >
                <option value="above">Crosses Above ≥</option>
                <option value="below">Crosses Below ≤</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                step="any"
                required
                value={targetPrice}
                onChange={(e) => setTargetPrice(e.target.value)}
                placeholder={selectedRow ? `e.g. ${selectedRow.ltp}` : "Target price"}
                className="border border-border-input bg-surface px-2 py-1 text-[10.5px] tabular-nums text-fg placeholder:text-fg-muted"
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note (optional)"
                className="border border-border-input bg-surface px-2 py-1 text-[10.5px] text-fg placeholder:text-fg-muted"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1 border border-profit/50 bg-profit/15 py-1 text-[10px] font-bold uppercase text-profit hover:bg-profit/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Alert
            </button>
          </form>
        </section>

        {/* Active Alerts List */}
        <section>
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Saved Alerts ({alerts.length})
          </div>
          {alerts.length === 0 ? (
            <div className="border border-border-subtle bg-canvas p-3 text-center text-[10px] text-fg-muted">
              No price alerts yet. Alerts are checked locally on every live feed refresh.
            </div>
          ) : (
            <div className="space-y-1">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className={`flex items-start justify-between gap-2 border p-2 text-[10px] ${
                    a.triggered
                      ? "border-warning/50 bg-warning/10"
                      : "border-border-subtle bg-canvas"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-fg">{a.symbol}</span>
                      <span className="text-fg-secondary">
                        {a.condition === "above" ? "≥" : "≤"} {a.targetPrice}
                      </span>
                      {a.triggered && (
                        <span className="border border-warning/50 px-1 text-[8px] font-bold uppercase text-warning">
                          HIT
                        </span>
                      )}
                    </div>
                    {a.note && <div className="mt-0.5 text-[9.5px] text-fg-muted">{a.note}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAlert(a.id)}
                    aria-label={`Delete alert for ${a.symbol}`}
                    className="text-fg-muted hover:text-loss"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      </div>
    </div>
  );
}
