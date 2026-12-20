"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Search, Trash2, Upload } from "lucide-react";
import {
  exportJournalCsv,
  exportJournalJson,
  loadManualJournal,
  saveManualJournal,
  type ManualJournalEntry,
} from "@/lib/persistence";
import { ALL_STRATEGIES } from "@/lib/strategyCatalog";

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
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [filterText, setFilterText] = useState("");
  const [sideFilter, setSideFilter] = useState<"ALL" | "LONG" | "SHORT">("ALL");
  const importRef = useRef<HTMLInputElement | null>(null);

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

  const resetForm = () => {
    setEntry("");
    setExit("");
    setStop("");
    setQty("1");
    setNotes("");
    setFormMsg(null);
  };

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const en = Number(entry);
    const ex = Number(exit);
    const st = Number(stop);
    const q = Math.max(0.0001, Number(qty) || 1);
    if (!Number.isFinite(en) || !Number.isFinite(ex) || !Number.isFinite(st) || en <= 0) {
      setFormMsg("Enter valid positive prices for Entry, Stop, and Exit.");
      return;
    }
    if (Math.abs(en - st) < 1e-8) {
      setFormMsg("Stop price cannot equal Entry price (zero risk distance).");
      return;
    }
    const rawDiff = side === "LONG" ? ex - en : en - ex;
    const riskPerUnit = Math.abs(en - st);
    const rMultiple = Math.round((rawDiff / riskPerUnit) * 100) / 100;
    const pnl = Math.round(rawDiff * q * 100) / 100;
    const symClean = symbol.trim().toUpperCase();
    const newRow: ManualJournalEntry = {
      id: `jr-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      symbol: symClean,
      side,
      setupTag: setupTag.trim() || "Discretionary",
      entry: en,
      exit: ex,
      stop: st,
      qty: q,
      rMultiple,
      pnl,
      notes: notes.trim(),
    };
    const next = [newRow, ...entries];
    setEntries(next);
    saveManualJournal(next);
    setFormMsg(`Logged ${symClean} (${rMultiple >= 0 ? "+" : ""}${rMultiple.toFixed(2)}R).`);

    // Best-effort sync to FastAPI SQLite journal
    const mkt = symClean.startsWith("US:") ? "us" : symClean.startsWith("CRYPTO:") ? "crypto" : "india";
    fetch(`${apiBase}/api/journal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symbol: symClean,
        market: mkt,
        setup_tag: newRow.setupTag,
        r_multiple: rMultiple,
        net_pnl: pnl,
        notes: newRow.notes,
      }),
    }).catch(() => {});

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

  const handleExportCsv = () => {
    const csv = exportJournalCsv(entries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blockdesk-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([exportJournalJson(entries)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `blockdesk-journal-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { entries?: ManualJournalEntry[] } | ManualJournalEntry[];
      const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed.entries) ? parsed.entries : null;
      if (!incoming) throw new Error("Invalid format");
      const merged = [...incoming, ...entries];
      const seen = new Set<string>();
      const deduped = merged.filter((row) => {
        if (!row?.id || seen.has(row.id)) return false;
        seen.add(row.id);
        return true;
      });
      setEntries(deduped);
      saveManualJournal(deduped);
      setFormMsg(`Imported JSON backup (${deduped.length} total trades).`);
    } catch {
      setFormMsg("Could not import JSON file — expected blockdesk journal backup.");
    } finally {
      e.target.value = "";
    }
  };

  const stats = useMemo(() => {
    const totalPnl = entries.reduce((a, b) => a + b.pnl, 0);
    const winsArr = entries.filter((e) => e.pnl > 0);
    const lossArr = entries.filter((e) => e.pnl < 0);
    const grossWin = winsArr.reduce((a, b) => a + b.pnl, 0);
    const grossLoss = Math.abs(lossArr.reduce((a, b) => a + b.pnl, 0));
    const pf = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0;
    const avgR = entries.length > 0 ? entries.reduce((a, b) => a + b.rMultiple, 0) / entries.length : 0;
    const maxWin = entries.length > 0 ? Math.max(...entries.map((e) => e.pnl)) : 0;
    return { totalPnl, wins: winsArr.length, winRate: entries.length ? (winsArr.length / entries.length) * 100 : 0, avgR, pf, maxWin };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return entries.filter((t) => {
      if (sideFilter !== "ALL" && t.side !== sideFilter) return false;
      if (q && !t.symbol.toLowerCase().includes(q) && !t.setupTag.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [entries, filterText, sideFilter]);

  const equitySeries = useMemo(() => {
    const chrono = [...entries].reverse();
    let acc = 0;
    return chrono.map((t) => {
      acc += t.pnl;
      return acc;
    });
  }, [entries]);

  const manualAttribution = useMemo(() => {
    const map = new Map<string, { trades: number; wins: number; sumR: number; pnl: number }>();
    for (const t of entries) {
      const prev = map.get(t.setupTag) ?? { trades: 0, wins: 0, sumR: 0, pnl: 0 };
      map.set(t.setupTag, {
        trades: prev.trades + 1,
        wins: prev.wins + (t.pnl > 0 ? 1 : 0),
        sumR: prev.sumR + t.rMultiple,
        pnl: prev.pnl + t.pnl,
      });
    }
    return Array.from(map.entries())
      .map(([setup, v]) => ({ setup, trades: v.trades, winRate: (v.wins / v.trades) * 100, avgR: v.sumR / v.trades, pnl: v.pnl }))
      .sort((a, b) => b.pnl - a.pnl);
  }, [entries]);

  return (
    <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs sm:p-5">
      <div className="ob-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-bold tracking-tight text-fg">Trade Journal &amp; Attribution</h2>
          <p className="mt-1 text-xs text-fg-muted">
            Log executions with auto R-multiple calculation, sync to local SQLite, and export CSV/JSON backups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-border-input bg-canvas px-3 py-1.5 text-[11px] font-semibold text-fg-secondary transition-colors hover:text-fg disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={entries.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-border-input bg-canvas px-3 py-1.5 text-[11px] font-semibold text-fg-secondary transition-colors hover:text-fg disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-border-input bg-canvas px-3 py-1.5 text-[11px] font-semibold text-fg-secondary transition-colors hover:text-fg"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <input ref={importRef} type="file" accept="application/json" className="hidden" onChange={handleImportJson} />
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <div className="ob-kpi-tile">
          <div className="text-[10.5px] text-fg-muted">Trades</div>
          <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-fg">{entries.length}</div>
        </div>
        <div className="ob-kpi-tile">
          <div className="text-[10.5px] text-fg-muted">Win Rate</div>
          <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-fg">{stats.winRate.toFixed(1)}%</div>
        </div>
        <div className="ob-kpi-tile">
          <div className="text-[10.5px] text-fg-muted">Expectancy</div>
          <div className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${stats.avgR >= 0 ? "text-profit" : "text-loss"}`}>
            {stats.avgR >= 0 ? "+" : ""}
            {stats.avgR.toFixed(2)}R
          </div>
        </div>
        <div className="ob-kpi-tile">
          <div className="text-[10.5px] text-fg-muted">Profit Factor</div>
          <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-buy">
            {stats.pf === Infinity ? "∞" : stats.pf.toFixed(2)}
          </div>
        </div>
        <div className="ob-kpi-tile">
          <div className="text-[10.5px] text-fg-muted">Net PnL</div>
          <div className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${stats.totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
            {stats.totalPnl >= 0 ? "+" : ""}
            {stats.totalPnl.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Log New Trade Form */}
      <form onSubmit={addEntry} className="ob-card grid grid-cols-2 gap-2.5 p-4 md:grid-cols-4 xl:grid-cols-8">
        <input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          placeholder="Symbol"
          aria-label="Trade symbol"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs text-fg outline-none focus:border-buy"
        />
        <select
          value={side}
          onChange={(e) => setSide(e.target.value as "LONG" | "SHORT")}
          aria-label="Trade side"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 text-xs text-fg outline-none focus:border-buy"
        >
          <option value="LONG">LONG</option>
          <option value="SHORT">SHORT</option>
        </select>
        <input
          list="blockdesk-strategy-tags"
          value={setupTag}
          onChange={(e) => setSetupTag(e.target.value)}
          placeholder="Setup tag"
          aria-label="Setup tag"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 text-xs text-fg outline-none focus:border-buy"
        />
        <datalist id="blockdesk-strategy-tags">
          {ALL_STRATEGIES.map((s) => (
            <option key={s.id} value={s.shortName} />
          ))}
        </datalist>
        <input
          type="number"
          step="any"
          required
          value={entry}
          onChange={(e) => setEntry(e.target.value)}
          placeholder="Entry"
          aria-label="Entry price"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs tabular-nums text-fg outline-none focus:border-buy"
        />
        <input
          type="number"
          step="any"
          required
          value={stop}
          onChange={(e) => setStop(e.target.value)}
          placeholder="Stop"
          aria-label="Stop price"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs tabular-nums text-fg outline-none focus:border-buy"
        />
        <input
          type="number"
          step="any"
          required
          value={exit}
          onChange={(e) => setExit(e.target.value)}
          placeholder="Exit"
          aria-label="Exit price"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs tabular-nums text-fg outline-none focus:border-buy"
        />
        <input
          type="number"
          step="any"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder="Qty"
          aria-label="Quantity"
          className="h-9 rounded-lg border border-border-input bg-canvas px-2.5 font-mono text-xs tabular-nums text-fg outline-none focus:border-buy"
        />
        <div className="flex gap-1.5">
          <button
            type="submit"
            className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-profit/45 bg-profit/15 px-2 text-[11px] font-semibold text-profit transition-colors hover:bg-profit/25"
          >
            <Plus className="h-3.5 w-3.5" />
            Log
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="h-9 rounded-lg border border-border-subtle bg-canvas px-2.5 text-[11px] text-fg-muted hover:text-fg"
          >
            Clear
          </button>
        </div>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Trade notes / lessons learned (optional)…"
          aria-label="Trade notes"
          className="col-span-2 h-9 rounded-lg border border-border-input bg-canvas px-2.5 text-xs text-fg outline-none focus:border-buy md:col-span-4 xl:col-span-8"
        />
        {formMsg && (
          <div className="col-span-2 text-[11px] font-medium text-profit md:col-span-4 xl:col-span-8">
            {formMsg}
          </div>
        )}
      </form>

      {/* Logged Trades Table */}
      <div className="ob-card overflow-x-auto p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-fg">
            Manual Trade Log <span className="font-mono text-fg-muted">({filteredEntries.length})</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-fg-muted" />
              <input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter symbol/setup…"
                className="h-7 rounded-lg border border-border-input bg-canvas pl-7 pr-2 text-[11px] text-fg outline-none focus:border-buy"
              />
            </div>
            <div className="flex gap-0.5 rounded-lg border border-border-subtle bg-canvas p-0.5">
              {(["ALL", "LONG", "SHORT"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSideFilter(s)}
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
                    sideFilter === s ? "bg-elevated text-fg" : "text-fg-muted hover:text-fg"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="py-6 text-center text-xs text-fg-muted">
            No trades match your filter yet. Log a completed paper or live trade above.
          </div>
        ) : (
          <table className="w-full text-left text-[11.5px] tabular-nums">
            <thead className="border-b border-border-subtle text-[11px] font-medium text-fg-muted">
              <tr>
                <th className="py-2 pr-2">Date</th>
                <th className="py-2 pr-2">Symbol</th>
                <th className="py-2 pr-2">Side</th>
                <th className="py-2 pr-2">Setup</th>
                <th className="py-2 pr-2 text-right">Entry</th>
                <th className="py-2 pr-2 text-right">Exit</th>
                <th className="py-2 pr-2 text-right">R</th>
                <th className="py-2 pr-2 text-right">PnL</th>
                <th className="py-2 pr-2">Notes</th>
                <th className="py-2 text-right"> </th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {filteredEntries.map((t) => (
                <tr key={t.id} className="border-b border-border-subtle/50 transition-colors hover:bg-elevated/40">
                  <td className="py-2 pr-2 text-fg-muted">{t.date}</td>
                  <td className="py-2 pr-2 font-semibold text-fg">{t.symbol}</td>
                  <td className={`py-2 pr-2 font-bold ${t.side === "LONG" ? "text-profit" : "text-loss"}`}>
                    {t.side}
                  </td>
                  <td className="py-2 pr-2 font-sans text-fg-secondary">{t.setupTag}</td>
                  <td className="py-2 pr-2 text-right text-fg">{t.entry}</td>
                  <td className="py-2 pr-2 text-right text-fg">{t.exit}</td>
                  <td className={`py-2 pr-2 text-right font-semibold ${t.rMultiple >= 0 ? "text-profit" : "text-loss"}`}>
                    {t.rMultiple >= 0 ? "+" : ""}
                    {t.rMultiple.toFixed(2)}R
                  </td>
                  <td className={`py-2 pr-2 text-right font-bold ${t.pnl >= 0 ? "text-profit" : "text-loss"}`}>
                    {t.pnl >= 0 ? "+" : ""}
                    {t.pnl.toFixed(2)}
                  </td>
                  <td className="max-w-[200px] truncate py-2 pr-2 font-sans text-fg-muted">{t.notes || "—"}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeEntry(t.id)}
                      aria-label={`Delete journal trade ${t.symbol}`}
                      className="rounded p-1 text-fg-muted hover:bg-loss/10 hover:text-loss"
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
      {equitySeries.length >= 2 && (
        <div className="ob-card p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-fg">
            <span>Cumulative Equity Curve (Manual Log)</span>
            <span className={`font-mono ${stats.totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
              {stats.totalPnl >= 0 ? "+" : ""}
              {stats.totalPnl.toFixed(2)}
            </span>
          </div>
          {(() => {
            const min = Math.min(0, ...equitySeries);
            const max = Math.max(0, ...equitySeries);
            const span = Math.max(1e-6, max - min);
            const pts = equitySeries
              .map((v, i) => `${((i / Math.max(1, equitySeries.length - 1)) * 100).toFixed(1)},${(36 - ((v - min) / span) * 32).toFixed(1)}`)
              .join(" ");
            return (
              <svg viewBox="0 0 100 40" className="h-20 w-full" preserveAspectRatio="none" aria-label="Cumulative journal equity curve">
                <line x1={0} y1={36 - ((0 - min) / span) * 32} x2={100} y2={36 - ((0 - min) / span) * 32} stroke="rgba(148,163,184,0.25)" strokeDasharray="2 2" strokeWidth="0.4" />
                <polyline points={pts} fill="none" stroke={stats.totalPnl >= 0 ? "var(--profit)" : "var(--loss)"} strokeWidth="1.2" />
              </svg>
            );
          })()}
        </div>
      )}

      {manualAttribution.length > 0 && (
        <div className="ob-card overflow-x-auto p-4">
          <div className="mb-2 text-xs font-semibold text-fg">Per-Setup Attribution (Manual Log)</div>
          <table className="w-full text-left font-mono text-[11px] tabular-nums">
            <thead className="border-b border-border-subtle text-fg-muted">
              <tr>
                <th className="py-1.5">Setup</th>
                <th className="py-1.5">Trades</th>
                <th className="py-1.5">Win Rate</th>
                <th className="py-1.5">Avg R</th>
                <th className="py-1.5 text-right">Net PnL</th>
              </tr>
            </thead>
            <tbody>
              {manualAttribution.map((row) => (
                <tr key={row.setup} className="border-b border-border-subtle/50">
                  <td className="py-1.5 font-sans text-fg">{row.setup}</td>
                  <td className="py-1.5 text-fg-secondary">{row.trades}</td>
                  <td className="py-1.5 text-fg-secondary">{row.winRate.toFixed(1)}%</td>
                  <td className={`py-1.5 ${row.avgR >= 0 ? "text-profit" : "text-loss"}`}>{row.avgR.toFixed(2)}R</td>
                  <td className={`py-1.5 text-right font-semibold ${row.pnl >= 0 ? "text-profit" : "text-loss"}`}>
                    {row.pnl >= 0 ? "+" : ""}{row.pnl.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(backendData?.attribution ?? []).length > 0 && (
        <div className="ob-card overflow-x-auto p-4">
          <div className="mb-2 text-xs font-semibold text-fg">
            Automated Strategy Attribution (Backend SQLite)
          </div>
          <table className="w-full text-left font-mono text-[11px] tabular-nums">
            <thead className="border-b border-border-subtle text-fg-muted">
              <tr>
                <th className="py-1.5">Setup</th>
                <th className="py-1.5">Trades</th>
                <th className="py-1.5">Avg R</th>
                <th className="py-1.5 text-right">Total PnL</th>
              </tr>
            </thead>
            <tbody>
              {(backendData?.attribution ?? []).map((row, idx) => (
                <tr key={idx} className="border-b border-border-subtle/50">
                  <td className="py-1.5 font-sans text-fg">{String(row.setup_tag ?? "—")}</td>
                  <td className="py-1.5 text-fg-secondary">{String(row.trades ?? 0)}</td>
                  <td className="py-1.5 text-fg-secondary">{Number(row.avg_r ?? 0).toFixed(2)}R</td>
                  <td className="py-1.5 text-right text-profit">{Number(row.total_pnl ?? 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
