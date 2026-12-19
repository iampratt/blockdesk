"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  BookMarked,
  BookOpen,
  CandlestickChart,
  ExternalLink,
  LayoutGrid,
  Moon,
  Newspaper,
  OctagonAlert,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
} from "lucide-react";
import { BestPicksView } from "@/components/BestPicksView";
import { ChartWorkspace } from "@/components/ChartWorkspace";
import { EdgeReportView } from "@/components/EdgeReportView";
import { PortfolioAllocatorPanel } from "@/components/PortfolioAllocatorPanel";
import { RiskMeterPanel } from "@/components/RiskMeterPanel";
import { StrategyVaultView } from "@/components/StrategyVaultView";
import { TerminalView } from "@/components/TerminalView";
import { WatchlistAlertsPanel } from "@/components/WatchlistAlertsPanel";
import { fmtPx } from "@/lib/format";
import {
  DEFAULT_WATCHLIST,
  loadAlerts,
  loadPrefs,
  loadWatchlist,
  saveAlerts,
  savePrefs,
  saveWatchlist,
  type PriceAlert,
} from "@/lib/persistence";
import type { ChartPayload, NewsItem } from "@/lib/types";
import type { SortMode, TradingMode, UniversePayload } from "@/lib/universe";

const API = process.env.NEXT_PUBLIC_API_URL ?? "";

type ViewKey = "TERM" | "PICKS" | "STRAT" | "CH" | "EDGE" | "RSK" | "JRN" | "SET";
type TimeframeKey = "5m" | "15m" | "1h" | "1d";

const NAV_ITEMS: Array<{
  key: ViewKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "TERM", label: "Order Block Terminal", icon: LayoutGrid },
  { key: "PICKS", label: "Best Setups Right Now", icon: Sparkles },
  { key: "STRAT", label: "Strategy Vault (18)", icon: BookMarked },
  { key: "CH", label: "Full Chart & News", icon: CandlestickChart },
  { key: "EDGE", label: "Edge Report & Lab", icon: BarChart3 },
  { key: "RSK", label: "Risk Meter & Sizing", icon: ShieldCheck },
  { key: "JRN", label: "Journal", icon: BookOpen },
  { key: "SET", label: "Settings", icon: Settings },
];

const MODE_TABS: Array<{ key: TradingMode; label: string }> = [
  { key: "all", label: "All Modes" },
  { key: "intraday", label: "Intraday" },
  { key: "interday", label: "Interday" },
  { key: "longterm", label: "Long-Term" },
  { key: "etf", label: "ETFs" },
  { key: "options", label: "Options" },
  { key: "crypto", label: "Crypto" },
];

export default function BlockdeskApp() {
  const [view, setView] = useState<ViewKey>("TERM");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [market, setMarket] = useState<"all" | "india" | "us" | "crypto">("all");
  const [mode, setMode] = useState<TradingMode>("all");
  const [sector, setSector] = useState("all");
  const [sideFilter, setSideFilter] = useState<"all" | "bull" | "bear">("all");
  const [sortMode, setSortMode] = useState<SortMode>("MAX_GAINS");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [universe, setUniverse] = useState<UniversePayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeSymbol, setActiveSymbol] = useState("NSE:RELIANCE");
  const [timeframe, setTimeframe] = useState<TimeframeKey>("5m");
  const [chart, setChart] = useState<ChartPayload | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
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
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCHLIST);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [watchDrawerOpen, setWatchDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate persisted preferences, watchlist & alerts on mount
  useEffect(() => {
    setWatchlist(loadWatchlist());
    setAlerts(loadAlerts());
    const p = loadPrefs();
    if (p.theme === "light" || p.theme === "dark") setTheme(p.theme);
    if (p.market === "all" || p.market === "india" || p.market === "us" || p.market === "crypto") setMarket(p.market);
    if (p.mode) setMode(p.mode);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    savePrefs({ theme, market, mode });
  }, [hydrated, theme, market, mode]);

  const toggleWatch = useCallback((sym: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(sym) ? prev.filter((x) => x !== sym) : [...prev, sym];
      saveWatchlist(next);
      return next;
    });
  }, []);

  const addAlert = useCallback((a: Omit<PriceAlert, "id" | "triggered" | "createdAt">) => {
    setAlerts((prev) => {
      const next: PriceAlert[] = [
        { ...a, id: `al-${Date.now()}`, triggered: false, createdAt: new Date().toISOString() },
        ...prev,
      ];
      saveAlerts(next);
      return next;
    });
  }, []);

  const deleteAlert = useCallback((id: string) => {
    setAlerts((prev) => {
      const next = prev.filter((x) => x.id !== id);
      saveAlerts(next);
      return next;
    });
  }, []);

  // Evaluate live price alerts whenever universe refreshes
  useEffect(() => {
    if (!universe?.rows || alerts.length === 0) return;
    const bySym = new Map(universe.rows.map((r) => [r.symbol, r]));
    let changed = false;
    const firedMessages: string[] = [];
    const next = alerts.map((a) => {
      if (a.triggered) return a;
      const row = bySym.get(a.symbol);
      if (!row || !row.isLive) return a;
      const hit = a.condition === "above" ? row.ltp >= a.targetPrice : row.ltp <= a.targetPrice;
      if (hit) {
        changed = true;
        const msg = `ALERT HIT: ${a.symbol} ${a.condition === "above" ? "≥" : "≤"} ${a.targetPrice} (LTP ${row.ltp})`;
        firedMessages.push(msg);
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          new Notification("blockdesk Price Alert", { body: msg });
        }
        return { ...a, triggered: true, triggeredAt: new Date().toISOString() };
      }
      return a;
    });
    if (changed) {
      setAlerts(next);
      saveAlerts(next);
      setNotice(firedMessages.join(" · "));
    }
  }, [universe, alerts]);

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
      } else if (e.key === "Escape") {
        setKillConfirm(false);
        setWatchDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Auto-disarm kill confirmation after 5s so accidental clicks never linger
  useEffect(() => {
    if (!killConfirm) return;
    const t = setTimeout(() => setKillConfirm(false), 5000);
    return () => clearTimeout(t);
  }, [killConfirm]);

  const loadUniverse = useCallback(
    async (force = false) => {
      if (force) setRefreshing(true);
      try {
        const params = new URLSearchParams({
          market,
          mode,
          sector,
          side: sideFilter,
          sort: sortMode,
          q: search,
        });
        if (force) params.set("refresh", "1");
        const res = await fetch(`${API}/api/universe?${params.toString()}`);
        if (res.ok) setUniverse(await res.json());
      } finally {
        if (force) setRefreshing(false);
      }
    },
    [market, mode, sector, sideFilter, sortMode, search]
  );

  useEffect(() => {
    loadUniverse(false);
  }, [loadUniverse]);

  // Auto-refresh live feed every 60s when on terminal
  useEffect(() => {
    const id = setInterval(() => {
      if (view === "TERM") loadUniverse(false);
    }, 60_000);
    return () => clearInterval(id);
  }, [view, loadUniverse]);

  useEffect(() => {
    if (view !== "CH" && view !== "RSK") return;
    setChart(null);
    fetch(`${API}/api/chart/${encodeURIComponent(activeSymbol)}?interval=${timeframe}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ChartPayload | null) => d && setChart(d))
      .catch(() => {});
  }, [activeSymbol, view, timeframe]);

  useEffect(() => {
    if (view !== "CH") return;
    fetch(`${API}/api/news?symbol=${encodeURIComponent(activeSymbol)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { items?: NewsItem[] } | null) => setNews(d?.items ?? []))
      .catch(() => setNews([]));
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
      setNotice("EMERGENCY FREEZE ACTIVATED · Breaker tripped");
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
      <nav aria-label="Primary navigation" className="flex w-11 shrink-0 flex-col items-center justify-between border-r border-border-subtle bg-surface py-2.5 sm:w-[52px]">
        <div className="flex flex-col items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setView("TERM")}
            title="blockdesk Home"
            aria-label="blockdesk Home"
            className="mb-1.5 flex h-8 w-8 items-center justify-center rounded border border-profit/45 bg-profit/12 text-profit"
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
              aria-current={view === key ? "page" : undefined}
              className={`flex h-8 w-8 items-center justify-center rounded border transition-colors ${
                view === key
                  ? "border-border-input bg-elevated text-profit"
                  : "border-transparent text-fg-muted hover:bg-elevated/60 hover:text-fg-secondary"
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>

        <div className="flex flex-col items-center gap-2">
          <span
            className={`animate-live-dot h-2 w-2 rounded-full ${
              universe?.source === "LIVE" ? "bg-profit" : "bg-warning"
            }`}
            title={universe?.sourceNote ?? "Feed status"}
          />
          <button
            type="button"
            onClick={() => setTheme("light")}
            title="Light Theme"
            aria-label="Light theme"
            className={`flex h-7 w-7 items-center justify-center rounded border ${
              theme === "light" ? "border-border-input bg-elevated text-fg" : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTheme("dark")}
            title="Dark Theme"
            aria-label="Dark theme"
            className={`flex h-7 w-7 items-center justify-center rounded border ${
              theme === "dark" ? "border-border-input bg-elevated text-fg" : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
          </button>
        </div>
      </nav>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Dense Order-Block Top Bar */}
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface px-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {/* Search Input — full flexible width on mobile, fixed on sm+ */}
            <div className="relative flex min-w-0 flex-1 items-center sm:w-48 sm:flex-none lg:w-56">
              <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-fg-muted" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search instruments or strategies"
                placeholder={`Search ${universe?.totalCount ?? 0}…`}
                className="h-7 w-full rounded-[3px] border border-border-input bg-canvas pl-7 pr-2 font-mono text-[11px] text-fg outline-none placeholder:text-fg-muted focus:border-buy sm:pr-8"
              />
              <kbd className="pointer-events-none absolute right-1.5 hidden rounded border border-border-subtle bg-elevated px-1 font-mono text-[8.5px] text-fg-muted sm:inline">
                ⌘K
              </kbd>
            </div>

            {/* Market Pills */}
            <div className="hidden items-center overflow-hidden rounded-[3px] border border-border-subtle bg-canvas lg:flex">
              {(
                [
                  ["all", "ALL"],
                  ["india", "IN"],
                  ["us", "US"],
                  ["crypto", "CRYPTO"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMarket(m);
                    setSector("all");
                  }}
                  className={`h-7 px-2 font-mono text-[10px] font-semibold transition-colors ${
                    market === m ? "bg-elevated text-fg" : "text-fg-muted hover:text-fg-secondary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* All / Bullish / Bearish Filter Pills */}
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => setSideFilter("all")}
                className={`h-7 rounded-[3px] border px-2 font-mono text-[10px] tabular-nums ${
                  sideFilter === "all"
                    ? "border-border-input bg-elevated text-fg"
                    : "border-border-subtle bg-canvas text-fg-muted"
                }`}
              >
                All <span className="font-bold">{universe?.totalCount ?? 0}</span>
              </button>
              <button
                type="button"
                onClick={() => setSideFilter("bull")}
                className={`h-7 rounded-[3px] border px-2 font-mono text-[10px] tabular-nums ${
                  sideFilter === "bull"
                    ? "border-profit/60 bg-profit/15 text-profit"
                    : "border-border-subtle bg-canvas text-profit/85"
                }`}
              >
                • Bullish <span className="font-bold">{universe?.bullCount ?? 0}</span>
              </button>
              <button
                type="button"
                onClick={() => setSideFilter("bear")}
                className={`h-7 rounded-[3px] border px-2 font-mono text-[10px] tabular-nums ${
                  sideFilter === "bear"
                    ? "border-loss/60 bg-loss/15 text-loss"
                    : "border-border-subtle bg-canvas text-loss/85"
                }`}
              >
                • Bearish <span className="font-bold">{universe?.bearCount ?? 0}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Sector Dropdown */}
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="hidden h-7 rounded-[3px] border border-border-input bg-canvas px-2 font-mono text-[10px] text-fg md:block"
            >
              <option value="all">All Sectors ({universe?.totalCount ?? 0})</option>
              {(universe?.sectors ?? []).map((s) => (
                <option key={s.sector} value={s.sector}>
                  {s.sector} ({s.count})
                </option>
              ))}
            </select>

            {/* Sort Dropdown — shown sm+ so mobile search has full room */}
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort order"
              className="hidden h-7 rounded-[3px] border border-border-input bg-canvas px-2 font-mono text-[10px] text-fg sm:block"
            >
              <option value="MAX_GAINS">Sort: Max Gains</option>
              <option value="SETUP_SCORE">Sort: Setup Score</option>
              <option value="FLOW_SCORE">Sort: Strongest Flow</option>
            </select>

            {/* Honest Feed Badge + Clock */}
            <div
              title={universe?.sourceNote ?? "Feed status"}
              className={`hidden h-7 items-center gap-1.5 rounded-[3px] border px-2 font-mono text-[10px] font-semibold tabular-nums xl:flex ${
                universe?.source === "LIVE"
                  ? "border-profit/45 bg-profit/12 text-profit"
                  : "border-warning/45 bg-warning/10 text-warning"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${universe?.source === "LIVE" ? "bg-profit" : "bg-warning"}`} />
              <span>
                {universe?.source === "LIVE" ? `LIVE ${universe.liveCount}` : "SAMPLE"} · {clockUtc}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setWatchDrawerOpen(true)}
              title="Watchlist & Price Alerts"
              aria-label="Open Watchlist and Price Alerts"
              className="flex h-7 shrink-0 items-center gap-1 rounded-[3px] border border-warning/40 bg-warning/10 px-2 font-mono text-[10px] font-bold text-warning hover:bg-warning/20"
            >
              <Star className="h-3 w-3 fill-warning" />
              <span className="tabular-nums">{watchlist.length}</span>
            </button>

            <button
              type="button"
              onClick={() => loadUniverse(true)}
              title="Force Refresh Live Quotes"
              className="flex h-7 w-7 items-center justify-center rounded-[3px] border border-border-subtle bg-canvas text-fg-secondary hover:border-border-input hover:text-fg"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={triggerKill}
              title={killConfirm ? "Click again to confirm emergency freeze (Esc cancels)" : "Emergency freeze kill switch"}
              className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[3px] border px-2 font-mono text-[10px] font-bold uppercase ${
                killConfirm
                  ? "border-destructive bg-destructive text-white"
                  : "border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20"
              }`}
            >
              <OctagonAlert className="h-3 w-3" />
              {killConfirm ? "CONFIRM?" : "FREEZE"}
            </button>
          </div>
        </header>

        {/* Live Global Index Tape */}
        {universe?.indices && universe.indices.length > 0 && (
          <div className="no-scrollbar flex h-6 shrink-0 items-center gap-4 overflow-x-auto border-b border-border-subtle bg-canvas px-3 font-mono text-[9.5px] tabular-nums">
            {universe.indices.map((idx) => (
              <div key={idx.symbol} className="flex shrink-0 items-center gap-1.5">
                <span className="font-semibold text-fg-muted">{idx.label}</span>
                <span className="text-fg">{fmtPx(idx.price, "")}</span>
                <span className={idx.chgPct >= 0 ? "text-profit font-semibold" : "text-loss font-semibold"}>
                  {idx.chgPct >= 0 ? "+" : ""}
                  {idx.chgPct.toFixed(2)}%
                </span>
              </div>
            ))}
          </div>
        )}

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between border-b border-destructive/40 bg-destructive/15 px-3 py-1 font-mono text-[11px] text-destructive"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="underline">
              dismiss
            </button>
          </div>
        )}

        {/* Mode Switcher Bar (Intraday / Interday / Long-Term / ETFs / Options / Crypto) */}
        <div className="no-scrollbar flex h-8 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-subtle bg-surface/85 px-2.5 font-mono text-[10px]">
          <div className="flex shrink-0 items-center gap-1">
            <span className="mr-1 shrink-0 whitespace-nowrap text-[9px] font-bold uppercase tracking-wider text-fg-muted">
              MODE:
            </span>
            {MODE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setMode(t.key);
                  setSector("all");
                }}
                className={`shrink-0 whitespace-nowrap rounded-[2px] border px-2 py-[3px] text-[9.5px] font-semibold uppercase transition-colors ${
                  mode === t.key
                    ? "border-profit/60 bg-profit/15 text-profit"
                    : "border-transparent text-fg-muted hover:border-border-subtle hover:text-fg"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setView("PICKS")}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] border px-2 py-[3px] text-[9.5px] font-bold uppercase ${
                view === "PICKS"
                  ? "border-profit bg-profit/20 text-profit"
                  : "border-profit/35 bg-profit/10 text-profit hover:bg-profit/20"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              Best Setups Now
            </button>
            <button
              type="button"
              onClick={() => setView("STRAT")}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] border px-2 py-[3px] text-[9.5px] font-semibold uppercase ${
                view === "STRAT"
                  ? "border-buy bg-buy/20 text-buy"
                  : "border-border-subtle bg-canvas text-fg-secondary hover:text-fg"
              }`}
            >
              <BookMarked className="h-3 w-3" />
              Strategy Vault (18)
            </button>
          </div>
        </div>

        {/* Active View Content */}
        <main className="flex min-h-0 flex-1 overflow-hidden">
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

          {view === "PICKS" && (
            <BestPicksView
              search={search}
              mode={mode}
              market={market}
              apiBase={API}
              onChangeMode={setMode}
              onOpenChart={(sym) => {
                setActiveSymbol(sym);
                setView("CH");
              }}
              onOpenRisk={() => setView("RSK")}
              onOpenVault={() => setView("STRAT")}
            />
          )}

          {view === "STRAT" && (
            <StrategyVaultView
              search={search}
              mode={mode}
              market={market}
              apiBase={API}
              onChangeMode={setMode}
              onOpenPicks={() => setView("PICKS")}
              onOpenChart={(sym) => {
                setActiveSymbol(sym);
                setView("CH");
              }}
            />
          )}

          {view === "CH" && (
            <div className="flex min-w-0 flex-1 overflow-hidden">
              <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                <div className="no-scrollbar flex min-h-9 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-subtle bg-surface px-3 py-1 font-mono text-[11px]">
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      aria-label="Switch chart symbol"
                      value={activeSymbol}
                      onChange={(e) => setActiveSymbol(e.target.value)}
                      className="h-6 rounded-[2px] border border-border-input bg-canvas px-1.5 font-mono text-[11px] font-bold text-fg"
                    >
                      {(universe?.rows ?? [{ symbol: activeSymbol, ticker: activeSymbol }]).slice(0, 40).map((r) => (
                        <option key={r.symbol} value={r.symbol}>
                          {r.symbol}
                        </option>
                      ))}
                      {!(universe?.rows ?? []).some((r) => r.symbol === activeSymbol) && (
                        <option value={activeSymbol}>{activeSymbol}</option>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => toggleWatch(activeSymbol)}
                      aria-label={watchlist.includes(activeSymbol) ? "Remove from watchlist" : "Add to watchlist"}
                      title={watchlist.includes(activeSymbol) ? "Remove from watchlist" : "Star to watchlist"}
                      className={`flex h-6 w-6 items-center justify-center rounded-[2px] border ${
                        watchlist.includes(activeSymbol)
                          ? "border-warning/60 bg-warning/15 text-warning"
                          : "border-border-subtle text-fg-muted hover:text-warning"
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${watchlist.includes(activeSymbol) ? "fill-warning" : ""}`} />
                    </button>
                    {/* Timeframe Switcher */}
                    <div className="flex items-center overflow-hidden rounded-[2px] border border-border-subtle bg-canvas">
                      {(["5m", "15m", "1h", "1d"] as TimeframeKey[]).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setTimeframe(tf)}
                          className={`px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            timeframe === tf ? "bg-elevated text-profit" : "text-fg-muted hover:text-fg"
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                    <span className="hidden rounded border border-border-subtle px-1.5 py-0.5 text-[9px] text-fg-muted sm:inline">
                      {chart?.data_source_tier ?? "loading"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowEma((v) => !v)}
                      className={`border px-2 py-0.5 text-[10px] ${
                        showEma ? "border-buy text-buy" : "border-border-subtle text-fg-muted"
                      }`}
                    >
                      EMA20
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVwap((v) => !v)}
                      className={`border px-2 py-0.5 text-[10px] ${
                        showVwap ? "border-warning text-warning" : "border-border-subtle text-fg-muted"
                      }`}
                    >
                      VWAP
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSmc((v) => !v)}
                      className={`border px-2 py-0.5 text-[10px] ${
                        showSmc ? "border-profit text-profit" : "border-border-subtle text-fg-muted"
                      }`}
                    >
                      SMC ZONES
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1">
                  <ChartWorkspace data={chart} showEma={showEma} showVwap={showVwap} showSmc={showSmc} />
                </div>
              </div>

              {/* Right News & Levels Rail */}
              <aside className="hidden w-72 shrink-0 flex-col border-l border-border-subtle bg-surface lg:flex">
                <div className="flex items-center gap-1.5 border-b border-border-subtle px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-fg-secondary">
                  <Newspaper className="h-3.5 w-3.5 text-profit" />
                  <span>Live Headlines ({activeSymbol.split(":")[1] ?? activeSymbol})</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2">
                  {news.length === 0 ? (
                    <div className="p-2 font-mono text-[10px] text-fg-muted">
                      No recent RSS headlines returned for this ticker.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {news.map((item, i) => (
                        <a
                          key={i}
                          href={item.link}
                          target="_blank"
                          rel="noreferrer"
                          className="group flex flex-col gap-1 border border-border-subtle bg-canvas p-2 transition-colors hover:border-border-input"
                        >
                          <div className="flex items-start justify-between gap-1 text-[11px] leading-snug text-fg group-hover:text-profit">
                            <span>{item.title}</span>
                            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-50" />
                          </div>
                          <div className="font-mono text-[9px] text-fg-muted">
                            {item.source} · {item.pubDate ? item.pubDate.slice(0, 16) : ""}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </aside>
            </div>
          )}

          {view === "EDGE" && <EdgeReportView activeSymbol={activeSymbol} apiBase={API} />}

          {view === "RSK" && (
            <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
                <div className="flex flex-col gap-3 border border-border-subtle bg-surface p-4 font-mono text-xs tabular-nums">
                  <h2 className="text-sm font-bold text-fg">Position Sizing Helper</h2>
                  <p className="text-[10px] text-fg-muted">
                    Manual review only — execute directly in your broker app (e.g. Zerodha Kite / Upstox / Alpaca).
                  </p>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-fg-muted">Account Capital</span>
                    <input
                      type="number"
                      value={capital}
                      onChange={(e) => setCapital(Number(e.target.value) || 0)}
                      className="border border-border-input bg-canvas px-2 py-1 text-fg"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-fg-muted">Risk per Trade (%)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={riskPct}
                      onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
                      className="border border-border-input bg-canvas px-2 py-1 text-fg"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-fg-muted">Stop Distance (%)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={stopPct}
                      onChange={(e) => setStopPct(Number(e.target.value) || 0)}
                      className="border border-border-input bg-canvas px-2 py-1 text-fg"
                    />
                  </label>
                  <div className="mt-1 space-y-1 border-t border-border-subtle pt-2">
                    <div className="flex justify-between">
                      <span className="text-fg-muted">Active Symbol</span>
                      <span className="text-fg">{activeSymbol}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-fg-muted">Max Risk Amount</span>
                      <span className="text-warning">{maxRiskAmt.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-fg-muted">Suggested Qty</span>
                      <span className="font-bold text-profit">{suggestedQty}</span>
                    </div>
                    {riskStatus && (
                      <div className="flex justify-between pt-1 text-[10px]">
                        <span className="text-fg-muted">Breaker</span>
                        <span className={riskStatus.breaker_tripped ? "text-destructive" : "text-profit"}>
                          {riskStatus.breaker_tripped ? "TRIPPED" : "READY"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <RiskMeterPanel onApplyRiskPct={(p) => setRiskPct(p)} />
              </div>

              <PortfolioAllocatorPanel
                apiBase={API}
                capital={capital}
                onOpenChart={(sym) => {
                  setActiveSymbol(sym);
                  setView("CH");
                }}
              />
            </div>
          )}

          {view === "JRN" && (
            <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 font-mono text-xs">
              <h2 className="text-sm font-bold text-fg">Trade Journal & Profit Attribution</h2>
              <div className="border border-border-subtle bg-surface p-3">
                <div className="mb-2 text-[10px] uppercase tracking-wider text-fg-muted">Setup Attribution</div>
                <table className="w-full text-left text-[11px] tabular-nums">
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
                    {(journalData?.attribution ?? []).map((row, idx) => (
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
                {(journalData?.attribution ?? []).length === 0 && (
                  <div className="py-4 text-center text-fg-muted">No recorded trades yet. Run a paper session via CLI (`bd paper start`).</div>
                )}
              </div>
            </div>
          )}

          {view === "SET" && (
            <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4 font-mono text-xs">
              <h2 className="text-sm font-bold text-fg">Settings & Safety Status</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="border border-border-subtle bg-surface p-3">
                  <div className="mb-1 text-[10px] uppercase tracking-wider text-fg-muted">Data & Backend Mode</div>
                  <div className="text-fg">
                    Source: <span className={universe?.source === "LIVE" ? "text-profit" : "text-warning"}>{universe?.source ?? "LOADING"}</span>
                  </div>
                  <div className="mt-1 text-[10px] text-fg-muted">{universe?.sourceNote}</div>
                </div>
                <div className="border border-border-subtle bg-surface p-3">
                  <div className="mb-1 text-[10px] uppercase tracking-wider text-fg-muted">Live Safety Gate</div>
                  <div className="text-warning">LOCKED · Research & manual review only</div>
                  <div className="mt-1 text-[10px] text-fg-muted">
                    Orders execute only after Gate G approval + LIVE_ENABLED=true + signed config + interactive CLI confirmation.
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Honest Disclaimer Strip — zero mobile overflow */}
        <footer className="flex min-h-6 shrink-0 items-center justify-between gap-3 border-t border-border-subtle bg-surface px-3 py-1 font-mono text-[9.5px] text-fg-muted">
          <span className="truncate">
            Trading has risk of loss. Research & decision support only — no financial advice.
          </span>
          <span className="shrink-0 whitespace-nowrap tabular-nums">
            blockdesk · {universe?.liveCount ?? 0}/{universe?.totalCount ?? 0} LIVE
          </span>
        </footer>
      </div>

      {watchDrawerOpen && (
        <WatchlistAlertsPanel
          watchlist={watchlist}
          alerts={alerts}
          rows={universe?.rows ?? []}
          onClose={() => setWatchDrawerOpen(false)}
          onToggleWatch={toggleWatch}
          onAddAlert={addAlert}
          onDeleteAlert={deleteAlert}
          onOpenChart={(sym) => {
            setActiveSymbol(sym);
            setView("CH");
          }}
        />
      )}
    </div>
  );
}
