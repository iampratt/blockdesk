"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import {
  exportJournalCsv,
  loadManualJournal,
  saveManualJournal,
  type ManualJournalEntry,
} from "@/lib/persistence";

interface BackendJournal {
  entries: Array<Record<string, unknown>>;
  attribution: Array<Record<string, unknown>>;
}

export function JournalView({ apiBase, activeSymbol }: { apiBase: string; activeSymbol: string }) {
  const [backendData, setBackendData] = useState<BackendJournal | null>(null);
  const [entries, setEntries] = useState<ManualJournalEntry[]>([]);
  const [symbol, setSymbol] = useState(activeSymbol);
  const [side, setSide] = useState<"LONG" | "SHORT">("LONG");
  const [setupTag, setSetupTag] = useState("SMC OB Retest");
  const [entry, setEntry] = useState("");
  const [exit, setExit] = useState("");
  const [stop, setStop] = useState("");
  const [qty, setQty] = useState("1");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setEntries(loadManualJournal());
    fetch(`${apiBase}/api/journal`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: BackendJournal | null) => d && setBackendData(d))
      .catch(() => {});
  }, [apiBase]);

  useEffect(() => {
    setSymbol(activeSymbol);
  }, [activeSymbol]);

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const en = Number(entry);
    const ex = Number(exit);
    const st = Number(stop);
    const q = Math.max(0.0001, Number(qty) || 1);
    if (!Number.isFinite(en) || !Number.isFinite(ex) || !Number.isFinite(st) || en <= 0) return;
    const rawDiff = side === "LONG" ? ex - en : en - ex;
    const riskPerUnit = Math.max(Math.abs(en - st), en * 0.001);
    const rMultiple = Math.round((rawDiff / riskPerUnit) * 100) / 100;
    const pnl = Math.round(rawDiff * q * 100) / 100;
    const next: ManualJournalEntry[] = [
      {
        id: `jr-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        symbol: symbol.trim().toUpperCase(),
        side,
        setupTag,
        entry: en,
        exit: ex,
        stop: st,
        qty: q,
        rMultiple,
        pnl,
        notes: notes.trim(),
      },
      ...entries,
    ];
    setEntries(next);
    saveManualJournal(next);
    setEntry("");
    setExit("");
    setStop("");
    setNotes("");
  };

  const removeEntry = (id: string) => {
    const next = entries.filter((x) => x.id !== id);
    setEntries(next);
    saveManualJournal(next);
  };

  const handleExport = () => {
    const csv = exportJournalCsv(entries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blockdesk-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPnl = entries.reduce((a, b) => a + b.pnl, 0);
  const wins = entries.filter((e) => e.pnl > 0).length;
  const avgR = entries.length > 0 ? entries.reduce((a, b) => a + b.rMultiple, 0) / entries.length : 0;

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-border-subtle bg-surface p-3">
        <div>
          <h2 className="text-sm font-bold text-fg">Trade Journal & Profit Attribution</h2>
          <p className="mt-0.5 text-[10px] text-fg-muted">
            Log trades with setup tags, R-multiples, and notes. Saved locally in your browser & exportable to CSV for tax/review.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={entries.length === 0}
          className="flex items-center gap-1.5 border border-border-input bg-elevated px-3 py-1.5 text-[10px] font-bold uppercase text-fg hover:bg-muted disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV ({entries.length})
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="border border-border-subtle bg-surface p-2.5 tabular-nums">
          <div className="text-[9px] uppercase text-fg-muted">Logged Trades</div>
          <div className="text-lg font-bold text-fg">{entries.length}</div>
        </div>
        <div className="border border-border-subtle bg-surface p-2.5 tabular-nums">
          <div className="text-[9px] uppercase text-fg-muted">Win Rate</div>
          <div className="text-lg font-bold text-fg">
            {entries.length > 0 ? `${Math.round((wins / entries.length) * 100)}%` : "—"}
          </div>
        </div>
        <div className="border border-border-subtle bg-surface p-2.5 tabular-nums">
          <div className="text-[9px] uppercase text-fg-muted">Avg Expectancy</div>
          <div className={`text-lg font-bold ${avgR >= 0 ? "text-profit" : "text-loss"}`}>
            {entries.length > 0 ? `${avgR >= 0 ? "+" : ""}${avgR.toFixed(2)}R` : "—"}
          </div>
        </div>
        <div className="border border-border-subtle bg-surface p-2.5 tabular-nums">
          <div className="text-[9px] uppercase text-fg-muted">Realized PnL</div>
          <div className={`text-lg font-bold ${totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
            {totalPnl >= 0 ? "+" : ""}
            {totalPnl.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Log New Trade Form */}
      <form onSubmit={addEntry} className="grid grid-cols-2 gap-2 border border-border-subtle bg-surface p-3 md:grid-cols-4 xl:grid-cols-8">
        <input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          placeholder="Symbol"
          aria-label="Trade symbol"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] text-fg"
        />
        <select
          value={side}
          onChange={(e) => setSide(e.target.value as "LONG" | "SHORT")}
          aria-label="Trade side"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] text-fg"
        >
          <option value="LONG">LONG</option>
          <option value="SHORT">SHORT</option>
        </select>
        <input
          value={setupTag}
          onChange={(e) => setSetupTag(e.target.value)}
          placeholder="Setup tag"
          aria-label="Setup tag"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] text-fg"
        />
        <input
          type="number"
          step="any"
          required
          value={entry}
          onChange={(e) => setEntry(e.target.value)}
          placeholder="Entry"
          aria-label="Entry price"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] tabular-nums text-fg"
        />
        <input
          type="number"
          step="any"
          required
          value={stop}
          onChange={(e) => setStop(e.target.value)}
          placeholder="Stop"
          aria-label="Stop price"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] tabular-nums text-fg"
        />
        <input
          type="number"
          step="any"
          required
          value={exit}
          onChange={(e) => setExit(e.target.value)}
          placeholder="Exit"
          aria-label="Exit price"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] tabular-nums text-fg"
        />
        <input
          type="number"
          step="any"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="Qty"
          aria-label="Quantity"
          className="border border-border-input bg-canvas px-2 py-1 text-[10.5px] tabular-nums text-fg"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-1 border border-profit/50 bg-profit/15 px-2 py-1 text-[10px] font-bold uppercase text-profit hover:bg-profit/25"
        >
          <Plus className="h-3.5 w-3.5" />
          Log Trade
        </button>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Trade notes / lessons learned (optional)…"
          aria-label="Trade notes"
          className="col-span-2 border border-border-input bg-canvas px-2 py-1 text-[10.5px] text-fg md:col-span-4 xl:col-span-8"
        />
      </form>

      {/* Logged Trades Table */}
      <div className="overflow-x-auto border border-border-subtle bg-surface p-3">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
          Manual Trade Log ({entries.length})
        </div>
        {entries.length === 0 ? (
          <div className="py-5 text-center text-fg-muted">
            No manual trades logged yet. Use the form above after closing a paper or live trade.
          </div>
        ) : (
          <table className="w-full text-left text-[10.5px] tabular-nums">
            <thead className="border-b border-border-subtle text-[9.5px] uppercase text-fg-muted">
              <tr>
                <th className="py-1 pr-2">Date</th>
                <th className="py-1 pr-2">Symbol</th>
                <th className="py-1 pr-2">Side</th>
                <th className="py-1 pr-2">Setup</th>
                <th className="py-1 pr-2 text-right">Entry</th>
                <th className="py-1 pr-2 text-right">Exit</th>
                <th className="py-1 pr-2 text-right">R</th>
                <th className="py-1 pr-2 text-right">PnL</th>
                <th className="py-1 pr-2">Notes</th>
                <th className="py-1 text-right"> </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((t) => (
                <tr key={t.id} className="border-b border-border-subtle/50 hover:bg-elevated/40">
                  <td className="py-1.5 pr-2 text-fg-muted">{t.date}</td>
                  <td className="py-1.5 pr-2 font-semibold text-fg">{t.symbol}</td>
                  <td className={`py-1.5 pr-2 font-bold ${t.side === "LONG" ? "text-profit" : "text-loss"}`}>
                    {t.side}
                  </td>
                  <td className="py-1.5 pr-2 text-fg-secondary">{t.setupTag}</td>
                  <td className="py-1.5 pr-2 text-right text-fg">{t.entry}</td>
                  <td className="py-1.5 pr-2 text-right text-fg">{t.exit}</td>
                  <td className={`py-1.5 pr-2 text-right font-semibold ${t.rMultiple >= 0 ? "text-profit" : "text-loss"}`}>
                    {t.rMultiple >= 0 ? "+" : ""}
                    {t.rMultiple.toFixed(2)}R
                  </td>
                  <td className={`py-1.5 pr-2 text-right font-bold ${t.pnl >= 0 ? "text-profit" : "text-loss"}`}>
                    {t.pnl >= 0 ? "+" : ""}
                    {t.pnl.toFixed(2)}
                  </td>
                  <td className="max-w-[200px] truncate py-1.5 pr-2 text-fg-muted">{t.notes || "—"}</td>
                  <td className="py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeEntry(t.id)}
                      aria-label={`Delete journal trade ${t.symbol}`}
                      className="text-fg-muted hover:text-loss"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Backend Automated Attribution (from Python SQLite OMS when running) */}
      {(backendData?.attribution ?? []).length > 0 && (
        <div className="overflow-x-auto border border-border-subtle bg-surface p-3">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
            Automated Strategy Attribution (Backend SQLite)
          </div>
          <table className="w-full text-left text-[10.5px] tabular-nums">
            <thead className="border-b border-border-subtle text-fg-muted">
              <tr>
                <th className="py-1">Setup</th>
                <th className="py-1">Trades</th>
                <th className="py-1">Win Rate</th>
                <th className="py-1">Expectancy (R)</th>
                <th className="py-1 text-right">Net PnL</th>
              </tr>
            </thead>
            <tbody>
              {(backendData?.attribution ?? []).map((row, idx) => (
                <tr key={idx} className="border-b border-border-subtle/50">
                  <td className="py-1.5 text-fg">{String(row.setup_tag ?? "—")}</td>
                  <td className="py-1.5 text-fg-secondary">{String(row.trades ?? 0)}</td>
                  <td className="py-1.5 text-fg-secondary">{Number(row.win_rate_pct ?? 0).toFixed(1)}%</td>
                  <td className="py-1.5 text-fg-secondary">{Number(row.expectancy_r ?? 0).toFixed(2)}R</td>
                  <td className="py-1.5 text-right text-profit">{Number(row.net_pnl ?? 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
