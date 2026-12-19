"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  CandlestickChart,
  LayoutGrid,
  Moon,
  OctagonAlert,
  Search,
  Settings,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { ChartWorkspace } from "@/components/ChartWorkspace";
import { EdgeReportView } from "@/components/EdgeReportView";
import { RiskMeterPanel } from "@/components/RiskMeterPanel";
import { TerminalView } from "@/components/TerminalView";
import type { ChartPayload } from "@/lib/types";
import type { SortMode, UniversePayload } from "@/lib/universe";

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

type ViewKey = "TERM" | "CH" | "EDGE" | "RSK" | "JRN" | "SET";

const NAV_ITEMS: Array<{
  key: ViewKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "TERM", label: "Order Block Terminal", icon: LayoutGrid },
  { key: "CH", label: "Full Chart", icon: CandlestickChart },
  { key: "EDGE", label: "Edge Report & Lab", icon: BarChart3 },
  { key: "RSK", label: "Risk Meter & Sizing", icon: ShieldCheck },
  { key: "JRN", label: "Journal", icon: BookOpen },
  { key: "SET", label: "Settings", icon: Settings },
];

export default function BlockdeskApp() {
  const [view, setView] = useState<ViewKey>("TERM");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [market, setMarket] = useState<"all" | "india" | "us" | "crypto">("all");
  const [sector, setSector] = useState("all");
  const [sideFilter, setSideFilter] = useState<"all" | "bull" | "bear">("all");
  const [sortMode, setSortMode] = useState<SortMode>("MAX_GAINS");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [universe, setUniverse] = useState<UniversePayload | null>(null);
  const [activeSymbol, setActiveSymbol] = useState("NSE:RELIANCE");
  const [chart, setChart] = useState<ChartPayload | null>(null);
  const [showEma, setShowEma] = useState(true);
  const [showVwap, setShowVwap] = useState(true);
  const [showSmc, setShowSmc] = useState(true);

  const [capital, setCapital] = useState(100000);
  const [riskPct, setRiskPct] = useState(0.75);
  const [stopPct, setStopPct] = useState(1.0);
  const [riskStatus, setRiskStatus] = useState<Record<string, unknown> | null>(null);
  const [journalData, setJournalData] = useState<{
    entries: Array<Record<string, unknown>>;
    attribution: Array<Record<string, unknown>>;
  } | null>(null);
  const [killConfirm, setKillConfirm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [clockUtc, setClockUtc] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const tick = () => setClockUtc(new Date().toISOString().slice(11, 19) + " UTC");
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadUniverse = useCallback(async () => {
    const params = new URLSearchParams({
      market,
      sector,
      side: sideFilter,
      sort: sortMode,
      q: search,
    });
    const res = await fetch(`${API}/api/universe?${params.toString()}`);
    if (res.ok) setUniverse(await res.json());
  }, [market, sector, sideFilter, sortMode, search]);

  useEffect(() => {
    loadUniverse();
  }, [loadUniverse]);

  useEffect(() => {
    if (view !== "CH" && view !== "RSK") return;
    fetch(`${API}/api/chart/${encodeURIComponent(activeSymbol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ChartPayload | null) => d && setChart(d))
      .catch(() => {});
  }, [activeSymbol, view]);

  useEffect(() => {
    if (view === "RSK") {
      fetch(`${API}/api/risk/status`).then((r) => r.json()).then(setRiskStatus).catch(() => {});
    } else if (view === "JRN") {
      fetch(`${API}/api/journal`).then((r) => r.json()).then(setJournalData).catch(() => {});
    }
  }, [view]);

  const triggerKill = async () => {
    if (!killConfirm) {
      setKillConfirm(true);
      return;
    }
    const res = await fetch(`${API}/api/kill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "freeze", reason: "web_kill_button" }),
    });
    if (res.ok) {
      setNotice("EMERGENCY FREEZE ACTIVATED · Breaker tripped (demo/helper mode)");
      setKillConfirm(false);
    }
  };

  const lastCandle = chart?.candles[chart.candles.length - 1];
  const maxRiskAmt = (capital * riskPct) / 100;
  const stopDist = lastCandle ? (lastCandle.close * stopPct) / 100 : 0;
  const suggestedQty = stopDist > 0 ? Math.floor(maxRiskAmt / stopDist) : 0;

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-fg">
      {/* Slim Left Icon Nav Rail */}
      <nav className="flex w-12 shrink-0 flex-col items-center justify-between border-r border-border-subtle bg-surface py-2.5">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setView("TERM")}
            title="blockdesk"
            className="mb-2 flex h-8 w-8 items-center justify-center rounded border border-profit/40 bg-profit/10 text-profit"
          >
            <Activity className="h-4 w-4" />
          </button>
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              title={label}
              aria-label={label}
              className={`flex h-8 w-8 items-center justify-center rounded border transition-colors ${
                view === key
                  ? "border-border-input bg-elevated text-fg"
                  : "border-transparent text-fg-muted hover:bg-elevated/60 hover:text-fg-secondary"
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>

        <div className="flex flex-col items-center gap-2">
          <span className="animate-live-dot h-2 w-2 rounded-full bg-profit" title="Live market data feed active" />
          <button
            type="button"
            onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
            title="Toggle Dark / Light Theme"
            aria-label="Toggle theme"
            className="flex h-8 w-8 items-center justify-center rounded border border-transparent text-fg-muted hover:bg-elevated hover:text-fg"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Dense Order-Block Top Bar */}
        <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface px-3">
          <div className="flex min-w-0 items-center gap-2">
            {/* Search Input */}
            <div className="relative flex w-56 items-center">
              <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-fg-muted" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (view !== "TERM") setView("TERM");
                }}
                placeholder={`Search ${universe?.totalCount ?? 118} instruments…`}
                className="w-full border border-border-subtle bg-canvas py-1 pl-7 pr-8 font-mono text-[11px] text-fg placeholder:text-fg-muted focus:border-border-input focus:outline-none"
              />
              <span className="pointer-events-none absolute right-1.5 border border-border-subtle px-1 font-mono text-[9px] text-fg-muted">
                ⌘K
              </span>
            </div>

            {/* Market Tabs */}
            <div className="hidden items-center border border-border-subtle sm:flex">
              {(["all", "india", "us", "crypto"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMarket(m);
                    setSector("all");
                  }}
                  className={`px-2 py-1 font-mono text-[10px] uppercase transition-colors ${
                    market === m ? "bg-elevated font-semibold text-fg" : "text-fg-muted hover:text-fg-secondary"
                  }`}
                >
                  {m === "india" ? "IN" : m}
                </button>
              ))}
            </div>

            {/* Side Filter Pills */}
            <div className="hidden items-center gap-1 md:flex">
              <button
                type="button"
                onClick={() => setSideFilter("all")}
                className={`border px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                  sideFilter === "all" ? "border-border-input bg-elevated text-fg" : "border-border-subtle text-fg-muted"
                }`}
              >
                All {universe?.totalCount ?? "—"}
              </button>
              <button
                type="button"
                onClick={() => setSideFilter("bull")}
                className={`border px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                  sideFilter === "bull" ? "border-profit/60 bg-profit/15 text-profit" : "border-border-subtle text-profit/80"
                }`}
              >
                ● Bull {universe?.bullCount ?? "—"}
              </button>
              <button
                type="button"
                onClick={() => setSideFilter("bear")}
                className={`border px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                  sideFilter === "bear" ? "border-loss/60 bg-loss/15 text-loss" : "border-border-subtle text-loss/80"
                }`}
              >
                ● Bear {universe?.bearCount ?? "—"}
              </button>
            </div>

            {/* Sort Mode */}
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort mode"
              className="hidden border border-border-subtle bg-canvas px-2 py-1 font-mono text-[10px] text-fg xl:block"
            >
              <option value="MAX_GAINS">Sort: Max Gains</option>
              <option value="SETUP_SCORE">Sort: Setup Score</option>
              <option value="FLOW_SCORE">Sort: Strongest Flow</option>
            </select>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                (universe as (UniversePayload & { liveCount?: number }) | null)?.liveCount
                  ? "border-profit/40 bg-profit/10 text-profit"
                  : "border-warning/40 bg-warning/10 text-warning"
              }`}
              title={
                (universe as (UniversePayload & { sourceNote?: string }) | null)?.sourceNote ??
                "Fetching live Yahoo Finance research feed"
              }
            >
              {(universe as (UniversePayload & { liveCount?: number }) | null)?.liveCount
                ? `LIVE ${(universe as UniversePayload & { liveCount: number }).liveCount}/${universe?.totalCount ?? 127}`
                : "LOADING"}{" "}
              · {clockUtc}
            </span>
            <button
              type="button"
              onClick={triggerKill}
              onBlur={() => setKillConfirm(false)}
              className={`flex items-center gap-1 border px-2 py-1 font-mono text-[10px] font-semibold uppercase ${
                killConfirm
                  ? "border-destructive bg-destructive text-white"
                  : "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20"
              }`}
            >
              <OctagonAlert className="h-3 w-3" />
              {killConfirm ? "Confirm" : "Freeze"}
            </button>
          </div>
        </header>

        {notice && (
          <div className="flex items-center justify-between border-b border-warning/40 bg-warning/10 px-3 py-1 font-mono text-[11px] text-warning">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="underline">
              dismiss
            </button>
          </div>
        )}

        {/* Active View */}
        {view === "TERM" && (
          <TerminalView
            data={universe}
            activeSector={sector}
            onSelectSector={setSector}
            sortMode={sortMode}
            sideFilter={sideFilter}
            onOpenChart={(sym) => {
              setActiveSymbol(sym);
              setView("CH");
            }}
            onOpenRisk={() => setView("RSK")}
          />
        )}

        {view === "CH" && (
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex h-8 shrink-0 items-center justify-between border-b border-border-subtle bg-surface/70 px-3 font-mono text-[11px]">
                <div className="flex items-center gap-3">
                  <select
                    value={activeSymbol}
                    onChange={(e) => setActiveSymbol(e.target.value)}
                    className="border border-border-subtle bg-canvas px-1.5 py-0.5 text-[11px] text-fg"
                  >
                    {(universe?.rows ?? []).slice(0, 60).map((r) => (
                      <option key={r.symbol} value={r.symbol}>
                        {r.symbol}
                      </option>
                    ))}
                  </select>
                  <span className="tabular-nums text-fg-secondary">
                    LTP {lastCandle ? lastCandle.close.toFixed(2) : "—"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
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
                        o.active ? "border-border-input bg-elevated text-fg" : "border-border-subtle text-fg-muted"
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
            </div>

            <aside className="hidden w-72 shrink-0 overflow-y-auto border-l border-border-subtle bg-surface p-3 lg:block">
              <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
                Sizing Helper · {activeSymbol}
              </div>
              <div className="mb-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                <label className="flex flex-col gap-0.5 text-fg-muted">
                  Capital
                  <input
                    type="number"
                    value={capital}
                    onChange={(e) => setCapital(Math.max(0, Number(e.target.value)))}
                    className="border border-border-input bg-canvas px-1.5 py-1 text-fg tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-fg-muted">
                  Stop %
                  <input
                    type="number"
                    step={0.1}
                    value={stopPct}
                    onChange={(e) => setStopPct(Math.max(0.1, Number(e.target.value)))}
                    className="border border-border-input bg-canvas px-1.5 py-1 text-fg tabular-nums"
                  />
                </label>
              </div>
              <div className="mb-3 flex justify-between border border-border-subtle bg-canvas px-2 py-1.5 font-mono text-[11px] tabular-nums">
                <span className="text-fg-muted">Suggested Qty</span>
                <span className="font-semibold text-profit">{suggestedQty} units</span>
              </div>
              <RiskMeterPanel onApplyRiskPct={(pct) => setRiskPct(pct)} />
            </aside>
          </div>
        )}

        {view === "EDGE" && <EdgeReportView activeSymbol={activeSymbol} apiBase={API} />}

        {view === "RSK" && (
          <div className="grid flex-1 gap-4 overflow-y-auto bg-canvas p-4 lg:grid-cols-[360px_1fr]">
            <div className="border border-border-subtle bg-surface p-3">
              <div className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-fg">
                Position Sizing Helper (No Execution)
              </div>
              <div className="mb-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                <label className="flex flex-col gap-0.5 text-fg-muted">
                  Capital
                  <input
                    type="number"
                    value={capital}
                    onChange={(e) => setCapital(Math.max(0, Number(e.target.value)))}
                    className="border border-border-input bg-canvas px-1.5 py-1 text-fg tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-fg-muted">
                  Risk %
                  <input
                    type="number"
                    step={0.05}
                    value={riskPct}
                    onChange={(e) => setRiskPct(Math.min(1.0, Math.max(0.05, Number(e.target.value))))}
                    className="border border-border-input bg-canvas px-1.5 py-1 text-fg tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-fg-muted">
                  Stop %
                  <input
                    type="number"
                    step={0.1}
                    value={stopPct}
                    onChange={(e) => setStopPct(Math.max(0.1, Number(e.target.value)))}
                    className="border border-border-input bg-canvas px-1.5 py-1 text-fg tabular-nums"
                  />
                </label>
              </div>
              <div className="mb-3 flex justify-between border border-border-subtle bg-canvas px-2.5 py-2 font-mono text-xs tabular-nums">
                <span className="text-fg-muted">Max Risk / Suggested Qty</span>
                <span className="font-semibold text-profit">
                  {maxRiskAmt.toFixed(0)} · {suggestedQty} units
                </span>
              </div>
              <RiskMeterPanel onApplyRiskPct={(pct) => setRiskPct(pct)} />
            </div>

            <div className="border border-border-subtle bg-surface p-3 font-mono text-xs">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-secondary">
                Risk Engine Status & Hash-Chained Audit Log
              </div>
              <pre className="overflow-auto border border-border-subtle bg-canvas p-3 text-[11px] text-fg-secondary">
                {riskStatus ? JSON.stringify(riskStatus, null, 2) : "Loading risk status…"}
              </pre>
            </div>
          </div>
        )}

        {view === "JRN" && (
          <div className="flex-1 overflow-y-auto bg-canvas p-4 font-mono text-xs">
            <h1 className="mb-3 text-sm font-bold text-fg">Trade Journal & Weekly Setup Attribution</h1>
            <pre className="overflow-auto border border-border-subtle bg-surface p-3 text-[11px] text-fg-secondary">
              {journalData ? JSON.stringify(journalData, null, 2) : "Loading journal…"}
            </pre>
          </div>
        )}

        {view === "SET" && (
          <div className="flex-1 overflow-y-auto bg-canvas p-4 font-mono text-xs">
            <h1 className="mb-3 text-sm font-bold text-fg">Settings & Broker Connections</h1>
            <div className="grid max-w-3xl gap-3 md:grid-cols-2">
              {[
                { name: "Zerodha Kite Connect", desc: "Direct MIT adapter · set KITE_API_KEY + daily 2FA KITE_ACCESS_TOKEN in local env/keychain. Never stored in browser." },
                { name: "OpenAlgo REST Bridge", desc: "Separate AGPL service for ~35 India brokers · set OPENALGO_BASE_URL + OPENALGO_API_KEY locally." },
                { name: "Alpaca (US Free IEX)", desc: "Set ALPACA_API_KEY + ALPACA_SECRET_KEY in local Python backend for paper/IEX feeds." },
                { name: "Local Ollama AI (Advice Only)", desc: "Default OFF ($0/mo). Set BLOCKDESK_AI_ENABLED=true locally. Zero order-placement access." },
              ].map((item) => (
                <div key={item.name} className="border border-border-subtle bg-surface p-3">
                  <div className="mb-1 font-semibold text-fg">{item.name}</div>
                  <p className="text-[11px] leading-relaxed text-fg-secondary">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Persistent Status Footer */}
        <footer className="flex h-6 shrink-0 items-center justify-between border-t border-border-subtle bg-surface px-3 font-mono text-[10px] text-fg-muted">
          <span className="truncate">
            Trading has risk of loss. Helper & research only — no financial advice, no order placement buttons.
          </span>
          <span className="shrink-0 tabular-nums">
            {universe?.totalCount ?? 118} INSTRUMENTS · LIVE GATE: LOCKED
          </span>
        </footer>
      </div>
    </div>
  );
}
