"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  BookMarked,
  BookOpen,
  CandlestickChart,
  ExternalLink,
  Landmark,
  Layers,
  LayoutGrid,
  Moon,
  Newspaper,
  PiggyBank,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  X,
} from "lucide-react";
import { BestPicksView } from "@/components/BestPicksView";
import { ChartBestStrategyStrip, ChartStrategyRail } from "@/components/ChartStrategyAdvisor";
import { ChartWorkspace } from "@/components/ChartWorkspace";
import { EdgeReportView } from "@/components/EdgeReportView";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { JournalView } from "@/components/JournalView";
import { MarketsHubView } from "@/components/MarketsHubView";
import { MutualFundsView } from "@/components/MutualFundsView";
import { OptionsChainView } from "@/components/OptionsChainView";
import { PaperTradeTicket } from "@/components/PaperTradeTicket";
import { PortfolioAllocatorPanel } from "@/components/PortfolioAllocatorPanel";
import { RiskMeterPanel } from "@/components/RiskMeterPanel";
import { SettingsDoctorView } from "@/components/SettingsDoctorView";
import { ShortcutCheatSheet } from "@/components/ShortcutCheatSheet";
import { StrategyPlaybookModal } from "@/components/StrategyPlaybookModal";
import { StrategyVaultView } from "@/components/StrategyVaultView";
import { StressTestPanel } from "@/components/StressTestPanel";
import { TerminalView } from "@/components/TerminalView";
import { TopBar } from "@/components/TopBar";
import { WatchlistAlertsPanel } from "@/components/WatchlistAlertsPanel";
import { fmtPx } from "@/lib/format";
import { TOTAL_STRATEGY_COUNT, type ScoredStrategy } from "@/lib/strategyCatalog";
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
const EXPO_OUT = [0.22, 1, 0.36, 1] as const;

type ViewKey = "TERM" | "PICKS" | "STRAT" | "CH" | "OPT" | "MF" | "HUB" | "EDGE" | "RSK" | "JRN" | "SET";
type TimeframeKey = "5m" | "15m" | "1h" | "1d";

const NAV_ITEMS: Array<{
  key: ViewKey;
  label: string;
  shortLabel: string;
  group: "Desk" | "Broker hub" | "Risk & log";
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "TERM", label: "Order Block Terminal", shortLabel: "Terminal", group: "Desk", icon: LayoutGrid },
  { key: "PICKS", label: "Best Setups Right Now", shortLabel: "Best Setups", group: "Desk", icon: Sparkles },
  { key: "CH", label: "Full Chart & News", shortLabel: "Chart", group: "Desk", icon: CandlestickChart },
  { key: "STRAT", label: `Strategy Vault (${TOTAL_STRATEGY_COUNT})`, shortLabel: `Vault (${TOTAL_STRATEGY_COUNT})`, group: "Desk", icon: BookMarked },
  { key: "OPT", label: "Options Chain & Greeks", shortLabel: "Options Chain", group: "Broker hub", icon: Layers },
  { key: "MF", label: "Mutual Funds & SIP", shortLabel: "Mutual Funds", group: "Broker hub", icon: PiggyBank },
  { key: "HUB", label: "IPOs, Bonds & MCX/FX", shortLabel: "IPOs & Bonds", group: "Broker hub", icon: Landmark },
  { key: "EDGE", label: "Edge Report & Lab", shortLabel: "Edge Lab", group: "Risk & log", icon: BarChart3 },
  { key: "RSK", label: "Risk Meter & Sizing", shortLabel: "Risk & Size", group: "Risk & log", icon: ShieldCheck },
  { key: "JRN", label: "Journal", shortLabel: "Journal", group: "Risk & log", icon: BookOpen },
  { key: "SET", label: "Settings", shortLabel: "Settings", group: "Risk & log", icon: Settings },
];

const NAV_GROUPS: Array<"Desk" | "Broker hub" | "Risk & log"> = ["Desk", "Broker hub", "Risk & log"];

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
  const [killConfirm, setKillConfirm] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [clockUtc, setClockUtc] = useState("");
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCHLIST);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [watchDrawerOpen, setWatchDrawerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [chartRailTab, setChartRailTab] = useState<"strategies" | "news">("strategies");
  const [chartModalItem, setChartModalItem] = useState<ScoredStrategy | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const pendingGoRef = useRef(false);

  // Hydrate persisted preferences, watchlist & alerts on mount
  useEffect(() => {
    setWatchlist(loadWatchlist());
    setAlerts(loadAlerts());
    const p = loadPrefs();
    if (p.theme === "light" || p.theme === "dark") setTheme(p.theme);
    if (p.market === "all" || p.market === "india" || p.market === "us" || p.market === "crypto") setMarket(p.market);
    if (p.mode) setMode(p.mode);
    if (p.activeSymbol) setActiveSymbol(p.activeSymbol);
    if (p.timeframe === "5m" || p.timeframe === "15m" || p.timeframe === "1h" || p.timeframe === "1d") setTimeframe(p.timeframe);
    if (typeof p.showEma === "boolean") setShowEma(p.showEma);
    if (typeof p.showVwap === "boolean") setShowVwap(p.showVwap);
    if (typeof p.showSmc === "boolean") setShowSmc(p.showSmc);
    if (p.chartRailTab === "strategies" || p.chartRailTab === "news") setChartRailTab(p.chartRailTab);
    setHydrated(true);
    fetch(`${API}/api/state/sync`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { watchlist?: string[] | null; alerts?: PriceAlert[] | null; prefs?: { theme?: "dark" | "light"; market?: "all" | "india" | "us" | "crypto"; mode?: TradingMode } | null } | null) => {
        if (!d) return;
        if (Array.isArray(d.watchlist) && d.watchlist.length > 0) {
          setWatchlist(d.watchlist);
          saveWatchlist(d.watchlist);
        }
        if (Array.isArray(d.alerts) && d.alerts.length > 0) {
          setAlerts(d.alerts);
          saveAlerts(d.alerts);
        }
        if (d.prefs?.theme === "light" || d.prefs?.theme === "dark") setTheme(d.prefs.theme);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const prefsPayload = { theme, market, mode, activeSymbol, timeframe, showEma, showVwap, showSmc, chartRailTab };
    savePrefs(prefsPayload);
    fetch(`${API}/api/state/sync`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ watchlist, alerts, prefs: prefsPayload }),
    }).catch(() => {});
  }, [hydrated, theme, market, mode, activeSymbol, timeframe, showEma, showVwap, showSmc, chartRailTab, watchlist, alerts]);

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
        const msg = `Alert hit: ${a.symbol} ${a.condition === "above" ? "≥" : "≤"} ${a.targetPrice} (LTP ${row.ltp})`;
        firedMessages.push(msg);
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          new Notification("blockdesk Price Alert", { body: msg });
        }
        fetch(`${API}/api/alerts/notify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbol: a.symbol, message: msg, price: row.ltp, direction: a.condition }),
        }).catch(() => {});
        return { ...a, triggered: true, triggeredAt: new Date().toISOString() };
      }
      return a;
    });
    if (changed) {
      setAlerts(next);
      saveAlerts(next);
      setNotice(firedMessages.join(" | "));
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
    const goMap: Record<string, ViewKey> = {
      t: "TERM",
      p: "PICKS",
      s: "STRAT",
      c: "CH",
      o: "OPT",
      m: "MF",
      b: "HUB",
      e: "EDGE",
      r: "RSK",
      j: "JRN",
    };
    let goTimer: ReturnType<typeof setTimeout> | null = null;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (e.key === "Escape") {
        setKillConfirm(false);
        setWatchDrawerOpen(false);
        setMobileMenuOpen(false);
        setTicketOpen(false);
        setShortcutsOpen(false);
        setChartModalItem(null);
        pendingGoRef.current = false;
        return;
      }
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === "t" && !pendingGoRef.current) {
        setTicketOpen((v) => !v);
      } else if (e.key === "w" && !pendingGoRef.current) {
        setWatchDrawerOpen((v) => !v);
      } else if (e.key === "g") {
        pendingGoRef.current = true;
        if (goTimer) clearTimeout(goTimer);
        goTimer = setTimeout(() => {
          pendingGoRef.current = false;
        }, 1200);
      } else if (pendingGoRef.current) {
        const dest = goMap[e.key.toLowerCase()];
        pendingGoRef.current = false;
        if (dest) setView(dest);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (goTimer) clearTimeout(goTimer);
    };
  }, []);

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
      setNotice("Emergency freeze activated. Circuit breaker tripped.");
      setKillConfirm(false);
    }
  };

  const lastCandle = chart?.candles[chart.candles.length - 1];
  const maxRiskAmt = (capital * riskPct) / 100;
  const stopDist = lastCandle ? (lastCandle.close * stopPct) / 100 : 0;
  const suggestedQty = stopDist > 0 ? Math.floor(maxRiskAmt / stopDist) : 0;
  const triggeredAlertsCount = alerts.filter((a) => a.triggered).length;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh w-full overflow-hidden bg-canvas text-fg">
        {/* Desktop & Tablet Navigation Rail (Console hairline step, layoutId sliding indicator) */}
        <nav
          aria-label="Primary navigation"
          className="hidden w-14 shrink-0 flex-col justify-between border-r border-border-subtle bg-surface px-1.5 py-3 md:flex xl:w-[204px] xl:px-2.5"
        >
          <div className="flex flex-col gap-1 overflow-y-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setView("TERM")}
              title="blockdesk Home"
              aria-label="blockdesk Home"
              className="mb-3 flex h-9 items-center justify-center gap-2.5 rounded-md border border-border-input bg-sink px-2 transition-colors hover:border-accent/60 xl:justify-start"
            >
              <Activity className="h-4 w-4 shrink-0 text-accent" />
              <div className="hidden min-w-0 text-left xl:block">
                <div className="text-[13px] font-semibold leading-tight tracking-tight text-fg">blockdesk</div>
                <div className="text-[10.5px] leading-tight text-fg-muted">Paper mode</div>
              </div>
            </button>

            {NAV_GROUPS.map((groupName) => (
              <div key={groupName} className="flex flex-col gap-0.5 pt-2 first:pt-0">
                <div className="hidden px-2.5 pb-1 text-[11px] font-medium text-fg-muted xl:block">
                  {groupName}
                </div>
                {NAV_ITEMS.filter((n) => n.group === groupName).map(({ key, label, shortLabel, icon: Icon }) => {
                  const active = view === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setView(key)}
                      title={label}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex h-8 items-center justify-center gap-2.5 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors xl:justify-start ${
                        active ? "text-fg" : "text-fg-muted hover:bg-elevated/50 hover:text-fg-secondary"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-bg"
                          transition={{ duration: 0.18, ease: EXPO_OUT }}
                          className="absolute inset-0 rounded-md border border-border-input bg-elevated"
                        />
                      )}
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-bar"
                          transition={{ duration: 0.18, ease: EXPO_OUT }}
                          className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-full bg-accent"
                        />
                      )}
                      <Icon className={`relative z-10 h-4 w-4 shrink-0 ${active ? "text-accent" : "group-hover:text-fg"}`} />
                      <span className="relative z-10 hidden truncate xl:inline">{shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center gap-2 border-t border-border-subtle pt-3 xl:items-stretch">
            <div className="flex items-center justify-center gap-2 px-1 xl:justify-start">
              <span
                className={`animate-live-dot h-2 w-2 shrink-0 rounded-full ${
                  universe?.source === "LIVE" ? "bg-profit" : "bg-warning"
                }`}
                title={universe?.sourceNote ?? "Feed status"}
              />
              <span className="hidden text-[11px] font-medium text-fg-secondary xl:inline">
                {universe?.source === "LIVE" ? `${universe.liveCount} live feeds` : "Demo fallback"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1 rounded-md border border-border-subtle bg-sink p-0.5 xl:grid-cols-2">
              <button
                type="button"
                onClick={() => setTheme("light")}
                title="Light Theme"
                aria-label="Light theme"
                className={`flex h-7 items-center justify-center gap-1 rounded-[4px] text-[11px] font-medium transition-colors ${
                  theme === "light" ? "border border-border-input bg-elevated text-fg" : "text-fg-muted hover:text-fg"
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                title="Dark Theme"
                aria-label="Dark theme"
                className={`flex h-7 items-center justify-center gap-1 rounded-[4px] text-[11px] font-medium transition-colors ${
                  theme === "dark" ? "border border-border-input bg-elevated text-fg" : "text-fg-muted hover:text-fg"
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Dark</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Mobile Slide-Out Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: EXPO_OUT }}
                onClick={() => setMobileMenuOpen(false)}
                className="ob-scrim fixed inset-0"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.22, ease: EXPO_OUT }}
                className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col justify-between border-r border-border-input bg-surface p-3"
              >
                <div className="overflow-y-auto">
                  <div className="mb-3 flex items-center justify-between border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-accent" />
                      <div>
                        <div className="text-sm font-semibold text-fg">blockdesk</div>
                        <div className="text-[11px] text-fg-muted">Paper mode</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close navigation menu"
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-border-subtle text-fg-muted hover:text-fg"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Mobile market filter */}
                  <div className="mb-3 grid grid-cols-4 gap-1 rounded-md border border-border-subtle bg-sink p-1">
                    {(
                      [
                        ["all", "All"],
                        ["india", "IN"],
                        ["us", "US"],
                        ["crypto", "Cr"],
                      ] as const
                    ).map(([m, lbl]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMarket(m);
                          setSector("all");
                        }}
                        className={`rounded-[4px] py-1.5 text-[11px] font-medium transition-colors ${
                          market === m ? "border border-border-input bg-elevated text-fg" : "text-fg-muted"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {NAV_GROUPS.map((groupName) => (
                    <div key={groupName} className="mb-2 flex flex-col gap-0.5">
                      <div className="px-2 pb-1 pt-1 text-[11px] font-medium text-fg-muted">{groupName}</div>
                      {NAV_ITEMS.filter((n) => n.group === groupName).map(({ key, shortLabel, icon: Icon }) => {
                        const active = view === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setView(key);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex h-10 items-center gap-2.5 rounded-md border px-2.5 text-[13px] font-medium transition-colors ${
                              active
                                ? "border-border-input bg-elevated text-fg"
                                : "border-transparent text-fg-secondary hover:bg-elevated/50"
                            }`}
                          >
                            <Icon className={`h-4 w-4 shrink-0 ${active ? "text-accent" : "text-fg-muted"}`} />
                            <span>{shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setTicketOpen(true);
                    }}
                    className="h-9 rounded-md border border-accent bg-accent text-xs font-semibold text-accent-ink"
                  >
                    Open Paper Ticket
                  </button>
                  <div className="grid grid-cols-2 gap-1 rounded-md border border-border-subtle bg-sink p-0.5">
                    <button
                      type="button"
                      onClick={() => setTheme("light")}
                      className={`flex h-8 items-center justify-center gap-1 rounded-[4px] text-xs font-medium ${
                        theme === "light" ? "bg-elevated text-fg" : "text-fg-muted"
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" /> Light
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme("dark")}
                      className={`flex h-8 items-center justify-center gap-1 rounded-[4px] text-xs font-medium ${
                        theme === "dark" ? "bg-elevated text-fg" : "text-fg-muted"
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" /> Dark
                    </button>
                  </div>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar
            search={search}
            onSearchChange={setSearch}
            searchRef={searchRef}
            market={market}
            onMarketChange={(m) => {
              setMarket(m);
              setSector("all");
            }}
            sideFilter={sideFilter}
            onSideFilterChange={setSideFilter}
            sector={sector}
            onSectorChange={setSector}
            sortMode={sortMode}
            onSortModeChange={setSortMode}
            universe={universe}
            clockUtc={clockUtc}
            watchlistCount={watchlist.length}
            triggeredAlertsCount={triggeredAlertsCount}
            refreshing={refreshing}
            killConfirm={killConfirm}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenWatchlist={() => setWatchDrawerOpen(true)}
            onOpenTicket={() => setTicketOpen(true)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onForceRefresh={() => loadUniverse(true)}
            onTriggerKill={triggerKill}
          />

          {/* Fail-closed banner when upstream live feed falls back to demo/sample data */}
          {universe?.source === "SAMPLE" && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 border-b border-warning/40 bg-warning/10 px-3 py-1.5 text-[11.5px] font-medium text-warning sm:px-4"
            >
              <span>Demo and research-only feed active. Live quotes unreachable; do not treat prices as executable.</span>
              <button type="button" onClick={() => loadUniverse(true)} className="shrink-0 whitespace-nowrap underline">
                Retry live
              </button>
            </div>
          )}

          {/* Global Index Tape — crisp horizontal ledger */}
          {universe?.indices && universe.indices.length > 0 && (
            <div className="no-scrollbar flex h-7 shrink-0 items-center divide-x divide-border-subtle overflow-x-auto border-b border-border-subtle bg-sink px-2 sm:px-4">
              {universe.indices.map((idx) => (
                <div key={idx.symbol} className="flex shrink-0 items-center gap-2 px-3 first:pl-1">
                  <span className="text-[11px] font-medium text-fg-muted">{idx.label}</span>
                  <span className="font-mono text-[11px] tabular-nums text-fg">{fmtPx(idx.price, "")}</span>
                  <span
                    className={`font-mono text-[11px] font-medium tabular-nums ${
                      idx.chgPct >= 0 ? "text-profit" : "text-loss"
                    }`}
                  >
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
              className="flex items-center justify-between border-b border-destructive/40 bg-destructive/15 px-4 py-1.5 text-xs font-medium text-destructive"
            >
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Mode Switcher Bar with layoutId sliding indicator */}
          <div className="no-scrollbar flex h-10 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-subtle bg-surface px-2.5 sm:px-4">
            <div className="flex shrink-0 items-center gap-1">
              <span className="mr-1.5 shrink-0 whitespace-nowrap text-[11.5px] font-medium text-fg-muted">
                Mode
              </span>
              {MODE_TABS.map((t) => {
                const active = mode === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={active}
                    title={`Filter terminal & strategies to ${t.label}`}
                    onClick={() => {
                      setMode(t.key);
                      setSector("all");
                    }}
                    className={`relative shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                      active ? "text-accent" : "text-fg-muted hover:bg-elevated/50 hover:text-fg"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mode-strip-active"
                        transition={{ duration: 0.18, ease: EXPO_OUT }}
                        className="absolute inset-0 rounded-md border border-accent/45 bg-accent/12"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setView("PICKS")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  view === "PICKS"
                    ? "border-profit/60 bg-profit/15 text-profit"
                    : "border-border-subtle bg-sink text-fg-secondary hover:border-profit/50 hover:text-profit"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Best Setups Now
              </button>
              <button
                type="button"
                onClick={() => setView("STRAT")}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  view === "STRAT"
                    ? "border-buy/60 bg-buy/15 text-buy"
                    : "border-border-subtle bg-sink text-fg-secondary hover:border-buy/50 hover:text-buy"
                }`}
              >
                <BookMarked className="h-3.5 w-3.5" />
                Vault ({TOTAL_STRATEGY_COUNT})
              </button>
            </div>
          </div>

          {/* Active View Content — instant mount + GPU opacity/y glide */}
          <main className="flex min-h-0 flex-1 overflow-hidden">
            <motion.div
              key={view}
              initial={{ opacity: 0.72, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EXPO_OUT }}
              className="flex min-h-0 min-w-0 flex-1 overflow-hidden"
            >
              <ErrorBoundary>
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
                    onOpenTicket={() => setTicketOpen(true)}
                  />
                )}

                {view === "CH" && (
                  <div className="flex min-w-0 flex-1 overflow-hidden">
                    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                      <div className="no-scrollbar flex min-h-11 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-subtle bg-surface px-3 py-1.5">
                        <div className="flex shrink-0 items-center gap-2">
                          <select
                            aria-label="Switch chart symbol"
                            value={activeSymbol}
                            onChange={(e) => setActiveSymbol(e.target.value)}
                            className="h-8 rounded-md border border-border-input bg-sink px-2.5 font-mono text-xs font-medium text-fg"
                          >
                            {Array.from(new Set([activeSymbol, ...(universe?.rows ?? []).slice(0, 60).map((r) => r.symbol)])).map((sym) => (
                              <option key={sym} value={sym}>
                                {sym}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => toggleWatch(activeSymbol)}
                            aria-label={watchlist.includes(activeSymbol) ? "Remove from watchlist" : "Add to watchlist"}
                            title={watchlist.includes(activeSymbol) ? "Remove from watchlist" : "Star to watchlist"}
                            className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                              watchlist.includes(activeSymbol)
                                ? "border-accent/60 bg-accent/15 text-accent"
                                : "border-border-subtle bg-sink text-fg-muted hover:text-accent"
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${watchlist.includes(activeSymbol) ? "fill-accent" : ""}`} />
                          </button>

                          {/* Segmented Timeframe Switcher with layoutId */}
                          <div className="flex items-center gap-0.5 rounded-md border border-border-subtle bg-sink p-0.5">
                            {(["5m", "15m", "1h", "1d"] as TimeframeKey[]).map((tf) => {
                              const active = timeframe === tf;
                              return (
                                <button
                                  key={tf}
                                  type="button"
                                  onClick={() => setTimeframe(tf)}
                                  className={`relative rounded-[4px] px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                                    active ? "text-accent" : "text-fg-muted hover:text-fg"
                                  }`}
                                >
                                  {active && (
                                    <motion.span
                                      layoutId="chart-tf-pill"
                                      transition={{ duration: 0.16, ease: EXPO_OUT }}
                                      className="absolute inset-0 rounded-[4px] border border-border-input bg-elevated"
                                    />
                                  )}
                                  <span className="relative z-10">{tf}</span>
                                </button>
                              );
                            })}
                          </div>
                          <span className="hidden rounded-[4px] border border-border-subtle bg-sink px-2 py-0.5 text-[11px] font-medium text-fg-muted sm:inline">
                            {chart?.data_source_tier ?? "Loading"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowEma((v) => !v)}
                            className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                              showEma ? "border-buy/60 bg-buy/12 text-buy" : "border-border-subtle bg-sink text-fg-muted hover:text-fg"
                            }`}
                          >
                            EMA 20
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowVwap((v) => !v)}
                            className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                              showVwap ? "border-accent/60 bg-accent/12 text-accent" : "border-border-subtle bg-sink text-fg-muted hover:text-fg"
                            }`}
                          >
                            VWAP
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowSmc((v) => !v)}
                            className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                              showSmc ? "border-profit/60 bg-profit/12 text-profit" : "border-border-subtle bg-sink text-fg-muted hover:text-fg"
                            }`}
                          >
                            SMC Zones
                          </button>
                          <button
                            type="button"
                            onClick={() => setView("OPT")}
                            className="rounded-md border border-border-subtle bg-sink px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-fg-secondary transition-colors hover:border-buy/50 hover:text-buy"
                          >
                            Chain
                          </button>
                        </div>
                      </div>
                      <ChartBestStrategyStrip chart={chart} onSelect={(item) => setChartModalItem(item)} />
                      <div className="min-h-0 flex-1">
                        <ChartWorkspace data={chart} showEma={showEma} showVwap={showVwap} showSmc={showSmc} />
                      </div>
                    </div>

                    {/* Right Strategy Advisor & News Rail */}
                    <aside className="hidden w-80 shrink-0 flex-col border-l border-border-subtle bg-surface lg:flex">
                      <div className="grid shrink-0 grid-cols-2 border-b border-border-subtle text-[11.5px] font-medium">
                        <button
                          type="button"
                          onClick={() => setChartRailTab("strategies")}
                          className={`relative py-2.5 transition-colors ${
                            chartRailTab === "strategies" ? "text-fg" : "text-fg-muted hover:text-fg"
                          }`}
                        >
                          Strategies ({TOTAL_STRATEGY_COUNT})
                          {chartRailTab === "strategies" && (
                            <motion.span
                              layoutId="chart-rail-tab"
                              transition={{ duration: 0.16, ease: EXPO_OUT }}
                              className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartRailTab("news")}
                          className={`relative flex items-center justify-center gap-1.5 py-2.5 transition-colors ${
                            chartRailTab === "news" ? "text-fg" : "text-fg-muted hover:text-fg"
                          }`}
                        >
                          <Newspaper className="h-3.5 w-3.5" />
                          Headlines
                          {chartRailTab === "news" && (
                            <motion.span
                              layoutId="chart-rail-tab"
                              transition={{ duration: 0.16, ease: EXPO_OUT }}
                              className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                            />
                          )}
                        </button>
                      </div>

                      {chartRailTab === "strategies" ? (
                        <div className="min-h-0 flex-1 overflow-hidden">
                          <ChartStrategyRail
                            chart={chart}
                            onOpenTicket={() => setTicketOpen(true)}
                            onOpenEdgeLab={() => setView("EDGE")}
                          />
                        </div>
                      ) : (
                        <div className="flex-1 overflow-y-auto p-2.5">
                          {news.length === 0 ? (
                            <div className="p-2 text-xs text-fg-muted">
                              No recent RSS headlines returned for this ticker.
                            </div>
                          ) : (
                            <div className="flex flex-col divide-y divide-border-subtle">
                              {news.map((item, i) => (
                                <a
                                  key={i}
                                  href={item.link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="group flex flex-col gap-1 py-2.5 transition-colors first:pt-1"
                                >
                                  <div className="flex items-start justify-between gap-2 text-[12px] leading-snug text-fg group-hover:text-accent">
                                    <span>{item.title}</span>
                                    <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-60" />
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] text-fg-muted">
                                    <span>{item.source}</span>
                                    <span className="font-mono tabular-nums">{item.pubDate ? item.pubDate.slice(0, 16) : ""}</span>
                                  </div>
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </aside>
                  </div>
                )}

                {view === "OPT" && <OptionsChainView />}
                {view === "MF" && <MutualFundsView />}
                {view === "HUB" && <MarketsHubView />}
                {view === "EDGE" && <EdgeReportView activeSymbol={activeSymbol} apiBase={API} />}

                {view === "RSK" && (
                  <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
                      <div className="ob-card flex flex-col gap-4 p-5">
                        <div>
                          <h2 className="text-sm font-semibold text-fg">Position Sizing Helper</h2>
                          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
                            Manual review only. Execute directly in your broker app (Zerodha Kite, Upstox, or Alpaca).
                          </p>
                        </div>
                        <div className="space-y-3">
                          <label className="flex flex-col gap-1 text-xs font-medium text-fg-secondary">
                            <span>Account capital</span>
                            <input
                              type="number"
                              value={capital}
                              onChange={(e) => setCapital(Number(e.target.value) || 0)}
                              className="h-9 rounded-md border border-border-input bg-sink px-3 font-mono text-sm tabular-nums text-fg"
                            />
                          </label>
                          <div className="grid grid-cols-4 gap-1">
                            {[
                              [50000, "50K"],
                              [100000, "1L"],
                              [500000, "5L"],
                              [1000000, "10L"],
                            ].map(([amt, lbl]) => (
                              <button
                                key={lbl}
                                type="button"
                                onClick={() => setCapital(Number(amt))}
                                className={`rounded-md border py-1 font-mono text-[11px] font-medium transition-colors ${
                                  capital === amt
                                    ? "border-accent/60 bg-accent/15 text-accent"
                                    : "border-border-subtle bg-sink text-fg-muted hover:text-fg"
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="flex flex-col gap-1 text-xs font-medium text-fg-secondary">
                              <span>Risk per trade (%)</span>
                              <input
                                type="number"
                                step="0.1"
                                value={riskPct}
                                onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
                                className="h-9 rounded-md border border-border-input bg-sink px-3 font-mono text-sm tabular-nums text-fg"
                              />
                            </label>
                            <label className="flex flex-col gap-1 text-xs font-medium text-fg-secondary">
                              <span>Stop distance (%)</span>
                              <input
                                type="number"
                                step="0.1"
                                value={stopPct}
                                onChange={(e) => setStopPct(Number(e.target.value) || 0)}
                                className="h-9 rounded-md border border-border-input bg-sink px-3 font-mono text-sm tabular-nums text-fg"
                              />
                            </label>
                          </div>
                        </div>
                        <div className="ob-kpi-tile flex items-baseline justify-between">
                          <span className="text-xs text-fg-muted">Suggested quantity</span>
                          <span className="font-mono text-2xl font-medium tabular-nums text-profit">
                            {suggestedQty.toLocaleString()}
                          </span>
                        </div>
                        <dl className="space-y-1.5 text-xs tabular-nums">
                          <div className="flex justify-between">
                            <dt className="text-fg-muted">Active symbol</dt>
                            <dd className="font-mono font-medium text-fg">{activeSymbol}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-fg-muted">Max risk budget</dt>
                            <dd className="font-mono font-medium text-accent">{maxRiskAmt.toFixed(2)}</dd>
                          </div>
                          {riskStatus && (
                            <div className="flex justify-between border-t border-border-subtle pt-2">
                              <dt className="text-fg-muted">Circuit breaker</dt>
                              <dd
                                className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
                                  riskStatus.breaker_tripped
                                    ? "border-destructive/40 bg-destructive/15 text-destructive"
                                    : "border-profit/40 bg-profit/12 text-profit"
                                }`}
                              >
                                {riskStatus.breaker_tripped ? "Tripped" : "Ready"}
                              </dd>
                            </div>
                          )}
                        </dl>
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

                    <StressTestPanel apiBase={API} capital={capital} />
                  </div>
                )}

                {view === "JRN" && <JournalView apiBase={API} activeSymbol={activeSymbol} />}

                {view === "SET" && (
                  <SettingsDoctorView
                    apiBase={API}
                    source={universe?.source}
                    sourceNote={universe?.sourceNote}
                  />
                )}
              </ErrorBoundary>
            </motion.div>
          </main>

          {/* Bottom Honest Disclaimer Strip — zero middle-dot string soup */}
          <footer className="flex min-h-7 shrink-0 items-center justify-between gap-3 border-t border-border-subtle bg-surface px-3 py-1 text-[11px] text-fg-muted sm:px-4">
            <span className="truncate">
              Trading has risk of loss. Research and decision support only; no financial advice.
            </span>
            <div className="flex shrink-0 items-center divide-x divide-border-subtle whitespace-nowrap">
              <button
                type="button"
                onClick={() => setTicketOpen(true)}
                className="hidden pr-3 transition-colors hover:text-accent sm:inline"
              >
                Ticket (t)
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="hidden px-3 transition-colors hover:text-fg sm:inline"
              >
                Shortcuts (?)
              </button>
              <div className="flex items-center gap-3 pl-0 font-mono tabular-nums sm:pl-3">
                {triggeredAlertsCount > 0 && (
                  <span className="text-destructive">{triggeredAlertsCount} hit</span>
                )}
                <span>
                  {universe?.liveCount ?? 0}/{universe?.totalCount ?? 0} live
                </span>
                <span className="hidden md:inline">{TOTAL_STRATEGY_COUNT} strategies</span>
                <span className="hidden lg:inline">24 MFs</span>
              </div>
            </div>
          </footer>
        </div>

        <AnimatePresence>
          {watchDrawerOpen && (
            <WatchlistAlertsPanel
              watchlist={watchlist}
              alerts={alerts}
              rows={universe?.rows ?? []}
              onClose={() => setWatchDrawerOpen(false)}
              onToggleWatch={toggleWatch}
              onAddAlert={addAlert}
              onDeleteAlert={deleteAlert}
              onImportState={(wl, al) => {
                setWatchlist(wl);
                saveWatchlist(wl);
                setAlerts(al);
                saveAlerts(al);
              }}
              onOpenChart={(sym) => {
                setActiveSymbol(sym);
                setView("CH");
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {ticketOpen && (
            <PaperTradeTicket
              symbol={activeSymbol}
              lastPrice={lastCandle?.close ?? universe?.rows.find((r) => r.symbol === activeSymbol)?.ltp ?? null}
              capital={capital}
              defaultRiskPct={riskPct}
              apiBase={API}
              onClose={() => setTicketOpen(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {shortcutsOpen && <ShortcutCheatSheet onClose={() => setShortcutsOpen(false)} />}
        </AnimatePresence>

        <AnimatePresence>
          {chartModalItem && (
            <StrategyPlaybookModal
              strategy={chartModalItem.strategy}
              scored={chartModalItem}
              symbol={chart?.symbol ?? activeSymbol}
              onClose={() => setChartModalItem(null)}
              onOpenTicket={() => setTicketOpen(true)}
              onOpenEdgeLab={() => setView("EDGE")}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
