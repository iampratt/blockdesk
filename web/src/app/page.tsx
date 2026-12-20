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
  fkey: string;
  code: string;
  label: string;
  shortLabel: string;
  group: "Desk" | "Markets" | "Risk & Log";
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "TERM", fkey: "F1", code: "OBT", label: "Order Block Terminal", shortLabel: "OB Terminal", group: "Desk", icon: LayoutGrid },
  { key: "PICKS", fkey: "F2", code: "PICK", label: "Best Setups Right Now", shortLabel: "Best Setups", group: "Desk", icon: Sparkles },
  { key: "CH", fkey: "F3", code: "CH", label: "Full Chart & News", shortLabel: "Chart & News", group: "Desk", icon: CandlestickChart },
  { key: "STRAT", fkey: "F4", code: "VLT", label: `Strategy Vault (${TOTAL_STRATEGY_COUNT})`, shortLabel: `Vault ${TOTAL_STRATEGY_COUNT}`, group: "Desk", icon: BookMarked },
  { key: "OPT", fkey: "F5", code: "OPT", label: "Options Chain & Greeks", shortLabel: "Options Chain", group: "Markets", icon: Layers },
  { key: "MF", fkey: "F6", code: "MF", label: "Mutual Funds & SIP", shortLabel: "Mutual Funds", group: "Markets", icon: PiggyBank },
  { key: "HUB", fkey: "F7", code: "HUB", label: "IPOs, Bonds & MCX/FX", shortLabel: "IPOs / Bonds", group: "Markets", icon: Landmark },
  { key: "EDGE", fkey: "F8", code: "EDGE", label: "Edge Report & Lab", shortLabel: "Edge Lab", group: "Risk & Log", icon: BarChart3 },
  { key: "RSK", fkey: "F9", code: "RISK", label: "Risk Meter & Sizing", shortLabel: "Risk & Size", group: "Risk & Log", icon: ShieldCheck },
  { key: "JRN", fkey: "F10", code: "JRN", label: "Journal", shortLabel: "Journal", group: "Risk & Log", icon: BookOpen },
  { key: "SET", fkey: "F11", code: "SET", label: "Settings", shortLabel: "Settings", group: "Risk & Log", icon: Settings },
];

const NAV_GROUPS: Array<"Desk" | "Markets" | "Risk & Log"> = ["Desk", "Markets", "Risk & Log"];

const MODE_TABS: Array<{ key: TradingMode; label: string }> = [
  { key: "all", label: "ALL" },
  { key: "intraday", label: "INTRADAY" },
  { key: "interday", label: "SWING" },
  { key: "longterm", label: "LONG" },
  { key: "etf", label: "ETF" },
  { key: "options", label: "OPT" },
  { key: "crypto", label: "CRYPTO" },
];

const CMD_MAP: Record<string, ViewKey> = {
  OBT: "TERM",
  TERM: "TERM",
  TERMINAL: "TERM",
  HOME: "TERM",
  PICK: "PICKS",
  PICKS: "PICKS",
  SETUPS: "PICKS",
  CH: "CH",
  CHART: "CH",
  GP: "CH",
  VLT: "STRAT",
  VAULT: "STRAT",
  STRAT: "STRAT",
  STRATS: "STRAT",
  OPT: "OPT",
  OPTION: "OPT",
  OPTIONS: "OPT",
  OMON: "OPT",
  MF: "MF",
  FUND: "MF",
  FUNDS: "MF",
  SIP: "MF",
  HUB: "HUB",
  IPO: "HUB",
  BOND: "HUB",
  BONDS: "HUB",
  MCX: "HUB",
  FX: "HUB",
  EDGE: "EDGE",
  BT: "EDGE",
  BACKTEST: "EDGE",
  RISK: "RSK",
  RSK: "RSK",
  SIZE: "RSK",
  PORT: "RSK",
  JRN: "JRN",
  JOURNAL: "JRN",
  LOG: "JRN",
  SET: "SET",
  DOCTOR: "SET",
  SETTINGS: "SET",
};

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
  const allRowsRef = useRef<UniversePayload["rows"]>([]);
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

  const handleCommandSubmit = useCallback(
    (raw: string) => {
      const cleaned = raw.trim().toUpperCase().replace(/\s*<GO>$/, "").replace(/\s+GO$/, "");
      if (!cleaned) return;
      if (cleaned === "TICKET" || cleaned === "ORD") {
        setTicketOpen(true);
        setSearch("");
        return;
      }
      if (cleaned === "WATCH" || cleaned === "WL" || cleaned === "ALERTS") {
        setWatchDrawerOpen(true);
        setSearch("");
        return;
      }
      if (cleaned === "HELP" || cleaned === "KEYS") {
        setShortcutsOpen(true);
        setSearch("");
        return;
      }
      if (cleaned === "LIGHT") {
        setTheme("light");
        setSearch("");
        return;
      }
      if (cleaned === "DARK") {
        setTheme("dark");
        setSearch("");
        return;
      }
      if (CMD_MAP[cleaned]) {
        setView(CMD_MAP[cleaned]);
        setSearch("");
        return;
      }
      // Try exact or partial match across cached full universe + current rows
      const pool = [...allRowsRef.current, ...(universe?.rows ?? [])];
      const exact = pool.find((r) => r.symbol.toUpperCase() === cleaned || r.ticker.toUpperCase() === cleaned);
      const partial = exact ?? pool.find((r) => r.ticker.toUpperCase().includes(cleaned) || r.symbol.toUpperCase().includes(cleaned));
      if (partial) {
        setActiveSymbol(partial.symbol);
        setView("CH");
        setSearch("");
        setNotice(`Loaded ${partial.symbol} <GO> chart`);
        setTimeout(() => setNotice((prev) => (prev === `Loaded ${partial.symbol} <GO> chart` ? null : prev)), 2200);
        return;
      }
      // Direct ticker jump (e.g. NSE:RELIANCE, US:NVDA, BTCUSDT, or plain symbol)
      if (/^[A-Z0-9:._-]{2,20}$/.test(cleaned)) {
        const directSym = cleaned.includes(":")
          ? cleaned
          : cleaned.endsWith("USDT")
          ? `CRYPTO:${cleaned}`
          : `NSE:${cleaned}`;
        setActiveSymbol(directSym);
        setView("CH");
        setSearch("");
        setNotice(`Loaded ${directSym} <GO> chart`);
        setTimeout(() => setNotice((prev) => (prev === `Loaded ${directSym} <GO> chart` ? null : prev)), 2200);
        return;
      }
      setNotice(`No mnemonic or ticker matched "${cleaned}". Try OBT, PICK, CH, OPT, MF, RISK, or RELIANCE.`);
    },
    [universe]
  );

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
        if (res.ok) {
          const payload: UniversePayload = await res.json();
          setUniverse(payload);
          if (!search.trim() && sector === "all" && sideFilter === "all" && market === "all") {
            allRowsRef.current = payload.rows;
          }
        }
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
      setNotice("EMERGENCY FREEZE ACTIVATED. Circuit breaker tripped.");
      setKillConfirm(false);
    }
  };

  const lastCandle = chart?.candles[chart.candles.length - 1];
  const maxRiskAmt = (capital * riskPct) / 100;
  const stopDist = lastCandle ? (lastCandle.close * stopPct) / 100 : 0;
  const suggestedQty = stopDist > 0 ? Math.floor(maxRiskAmt / stopDist) : 0;
  const triggeredAlertsCount = alerts.filter((a) => a.triggered).length;
  const activeNav = NAV_ITEMS.find((n) => n.key === view);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-dvh w-full overflow-hidden bg-canvas text-fg">
        {/* Authentic Bloomberg Left Function Rail */}
        <nav
          aria-label="Primary navigation"
          className="hidden w-14 shrink-0 flex-col justify-between border-r border-border-input bg-surface px-1 py-2 md:flex xl:w-[196px] xl:px-1.5"
        >
          <div className="no-scrollbar flex flex-col gap-0.5 overflow-y-auto">
            {/* Bloomberg Brand Banner */}
            <button
              type="button"
              onClick={() => setView("TERM")}
              title="blockdesk Home"
              aria-label="blockdesk Home"
              className="mb-2 flex h-9 items-center justify-center gap-2 rounded-[2px] border border-accent bg-accent px-2 text-accent-ink transition-opacity hover:opacity-90 xl:justify-start"
            >
              <Activity className="h-4 w-4 shrink-0" />
              <div className="hidden min-w-0 text-left xl:block">
                <div className="font-mono text-[12px] font-bold leading-none tracking-tight">BLOCKDESK</div>
                <div className="font-mono text-[9px] font-semibold leading-tight opacity-85">TERMINAL &lt;GO&gt;</div>
              </div>
            </button>

            {NAV_GROUPS.map((groupName) => (
              <div key={groupName} className="flex flex-col gap-0.5 border-t border-border-subtle pt-1.5 first:border-t-0 first:pt-0">
                <div className="hidden px-2 pb-0.5 font-mono text-[9.5px] font-semibold text-accent/80 xl:block">
                  {groupName}
                </div>
                {NAV_ITEMS.filter((n) => n.group === groupName).map(({ key, fkey, code, label, shortLabel, icon: Icon }) => {
                  const active = view === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setView(key)}
                      title={label}
                      aria-label={label}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex h-7 items-center justify-center gap-2 rounded-[2px] px-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors xl:justify-between ${
                        active ? "text-accent-ink" : "text-fg-secondary hover:bg-elevated hover:text-fg"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="sidebar-active-bg"
                          transition={{ duration: 0.14, ease: EXPO_OUT }}
                          className="absolute inset-0 rounded-[2px] bg-accent"
                        />
                      )}
                      <span className="relative z-10 flex min-w-0 items-center gap-2">
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-accent-ink" : "text-buy group-hover:text-accent"}`} />
                        <span className="hidden truncate xl:inline">{shortLabel}</span>
                      </span>
                      <span
                        className={`relative z-10 hidden shrink-0 font-mono text-[9px] xl:inline ${
                          active ? "font-bold text-accent-ink" : "text-fg-muted"
                        }`}
                      >
                        {fkey} {code}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center gap-1.5 border-t border-border-subtle pt-2 xl:items-stretch">
            <div className="flex items-center justify-center gap-1.5 px-1 font-mono text-[10px] xl:justify-start">
              <span
                className={`animate-live-dot h-2 w-2 shrink-0 rounded-[1px] ${
                  universe?.source === "LIVE" ? "bg-profit" : "bg-accent"
                }`}
                title={universe?.sourceNote ?? "Feed status"}
              />
              <span className="hidden truncate text-fg-secondary xl:inline">
                {universe?.source === "LIVE" ? `${universe.liveCount} LIVE FEEDS` : "DEMO FALLBACK"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-0.5 rounded-[2px] border border-border-input bg-sink p-0.5 xl:grid-cols-2">
              <button
                type="button"
                onClick={() => setTheme("light")}
                title="Light Theme"
                aria-label="Light theme"
                className={`flex h-6 items-center justify-center gap-1 rounded-[1px] font-mono text-[10px] font-semibold transition-colors ${
                  theme === "light" ? "bg-accent text-accent-ink" : "text-fg-muted hover:text-fg"
                }`}
              >
                <Sun className="h-3 w-3" />
                <span className="hidden xl:inline">DAY</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                title="Dark Theme"
                aria-label="Dark theme"
                className={`flex h-6 items-center justify-center gap-1 rounded-[1px] font-mono text-[10px] font-semibold transition-colors ${
                  theme === "dark" ? "bg-accent text-accent-ink" : "text-fg-muted hover:text-fg"
                }`}
              >
                <Moon className="h-3 w-3" />
                <span className="hidden xl:inline">CRT</span>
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
                transition={{ duration: 0.14, ease: EXPO_OUT }}
                onClick={() => setMobileMenuOpen(false)}
                className="ob-scrim fixed inset-0"
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ duration: 0.18, ease: EXPO_OUT }}
                className="relative z-10 flex h-full w-64 max-w-[82vw] flex-col justify-between border-r border-accent/60 bg-surface p-2.5"
              >
                <div className="overflow-y-auto">
                  <div className="mb-2.5 flex items-center justify-between border-b border-border-subtle pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="ob-badge-accent rounded-[2px] px-1.5 py-0.5 font-mono text-[11px] font-bold">
                        BLD
                      </span>
                      <div>
                        <div className="font-mono text-xs font-bold text-fg">BLOCKDESK &lt;GO&gt;</div>
                        <div className="font-mono text-[9.5px] text-accent">PAPER MODE</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close navigation menu"
                      className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-border-input text-fg-muted hover:text-fg"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mb-2.5 grid grid-cols-4 gap-0.5 rounded-[2px] border border-border-input bg-sink p-0.5">
                    {(
                      [
                        ["all", "ALL"],
                        ["india", "IN"],
                        ["us", "US"],
                        ["crypto", "CR"],
                      ] as const
                    ).map(([m, lbl]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMarket(m);
                          setSector("all");
                        }}
                        className={`rounded-[1px] py-1 font-mono text-[10.5px] font-semibold transition-colors ${
                          market === m ? "bg-accent text-accent-ink" : "text-fg-muted"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {NAV_GROUPS.map((groupName) => (
                    <div key={groupName} className="mb-2 flex flex-col gap-0.5">
                      <div className="px-1.5 pb-0.5 font-mono text-[10px] font-semibold text-accent/85">{groupName}</div>
                      {NAV_ITEMS.filter((n) => n.group === groupName).map(({ key, fkey, code, shortLabel, icon: Icon }) => {
                        const active = view === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setView(key);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex h-9 items-center justify-between rounded-[2px] border px-2 text-xs font-medium transition-colors ${
                              active
                                ? "border-accent bg-accent text-accent-ink"
                                : "border-transparent text-fg-secondary hover:bg-elevated"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-accent-ink" : "text-buy"}`} />
                              <span>{shortLabel}</span>
                            </span>
                            <span className={`font-mono text-[9.5px] ${active ? "font-bold text-accent-ink" : "text-fg-muted"}`}>
                              {fkey} {code}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-1.5 border-t border-border-subtle pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setTicketOpen(true);
                    }}
                    className="ob-badge-accent h-8 rounded-[2px] font-mono text-[11px] font-bold"
                  >
                    TICKET &lt;GO&gt;
                  </button>
                  <div className="grid grid-cols-2 gap-0.5 rounded-[2px] border border-border-input bg-sink p-0.5">
                    <button
                      type="button"
                      onClick={() => setTheme("light")}
                      className={`flex h-7 items-center justify-center gap-1 rounded-[1px] font-mono text-[10.5px] font-semibold ${
                        theme === "light" ? "bg-accent text-accent-ink" : "text-fg-muted"
                      }`}
                    >
                      <Sun className="h-3 w-3" /> DAY
                    </button>
                    <button
                      type="button"
                      onClick={() => setTheme("dark")}
                      className={`flex h-7 items-center justify-center gap-1 rounded-[1px] font-mono text-[10.5px] font-semibold ${
                        theme === "dark" ? "bg-accent text-accent-ink" : "text-fg-muted"
                      }`}
                    >
                      <Moon className="h-3 w-3" /> CRT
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
            onCommandSubmit={handleCommandSubmit}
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

          {/* Signature Bloomberg Function Key Bar (F1-F11) */}
          <div className="no-scrollbar flex h-7 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-input bg-elevated px-2">
            <div className="flex shrink-0 items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = view === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setView(item.key)}
                    className={`flex h-5 shrink-0 items-center gap-1 rounded-[1px] px-1.5 font-mono text-[10px] font-semibold whitespace-nowrap ${
                      active ? "bbg-fkey-active" : "bbg-fkey"
                    }`}
                  >
                    <span className={active ? "opacity-80" : "text-accent"}>{item.fkey}</span>
                    <span>{item.code}</span>
                  </button>
                );
              })}
            </div>
            <div className="hidden shrink-0 items-center gap-2 font-mono text-[10px] whitespace-nowrap 2xl:flex">
              <span className="text-fg-muted">ACTIVE:</span>
              <span className="font-semibold text-buy">{activeSymbol}</span>
              <span className="text-border-input">|</span>
              <span className="font-semibold text-accent">{activeNav?.code} &lt;GO&gt;</span>
            </div>
          </div>

          {/* Fail-closed banner when upstream live feed falls back to sample data */}
          {universe?.source === "SAMPLE" && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 border-b border-accent/60 bg-accent/12 px-3 py-1 font-mono text-[10.5px] font-semibold text-accent"
            >
              <span>DEMO / RESEARCH-ONLY FEED ACTIVE. Live quotes unreachable; do not treat prices as executable.</span>
              <button type="button" onClick={() => loadUniverse(true)} className="shrink-0 whitespace-nowrap underline">
                RETRY LIVE
              </button>
            </div>
          )}

          {/* Global Security Ticker Tape */}
          {universe?.indices && universe.indices.length > 0 && (
            <div className="no-scrollbar flex h-6 shrink-0 items-center divide-x divide-border-subtle overflow-x-auto border-b border-border-subtle bg-sink px-1 sm:px-2">
              {universe.indices.map((idx) => (
                <div key={idx.symbol} className="flex shrink-0 items-center gap-2 px-2.5 font-mono text-[10.5px] tabular-nums">
                  <span className="font-semibold text-accent">{idx.label}</span>
                  <span className="text-fg">{fmtPx(idx.price, "")}</span>
                  <span className={`font-semibold ${idx.chgPct >= 0 ? "text-profit" : "text-loss"}`}>
                    {idx.chgPct >= 0 ? "▲" : "▼"} {idx.chgPct >= 0 ? "+" : ""}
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
              className="flex items-center justify-between border-b border-accent/60 bg-accent/15 px-3 py-1 font-mono text-[11px] font-semibold text-accent"
            >
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} className="underline">
                DISMISS
              </button>
            </div>
          )}

          {/* Mode Selector Bar */}
          <div className="no-scrollbar flex h-8 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-input bg-surface px-2 sm:px-3">
            <div className="flex shrink-0 items-center gap-1">
              <span className="mr-1 shrink-0 whitespace-nowrap font-mono text-[10px] font-semibold text-fg-muted">
                MODE:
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
                    className={`relative shrink-0 whitespace-nowrap rounded-[1px] px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                      active ? "text-accent-ink" : "text-fg-muted hover:bg-elevated hover:text-fg"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="mode-strip-active"
                        transition={{ duration: 0.14, ease: EXPO_OUT }}
                        className="absolute inset-0 rounded-[1px] bg-accent"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setView("PICKS")}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[1px] border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  view === "PICKS"
                    ? "border-profit bg-profit/15 text-profit"
                    : "border-border-input bg-sink text-fg-secondary hover:border-profit hover:text-profit"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                PICK &lt;GO&gt;
              </button>
              <button
                type="button"
                onClick={() => setView("STRAT")}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[1px] border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  view === "STRAT"
                    ? "border-buy bg-buy/15 text-buy"
                    : "border-border-input bg-sink text-fg-secondary hover:border-buy hover:text-buy"
                }`}
              >
                <BookMarked className="h-3 w-3" />
                VAULT {TOTAL_STRATEGY_COUNT}
              </button>
            </div>
          </div>

          {/* Active View Content */}
          <main className="flex min-h-0 flex-1 overflow-hidden">
            <motion.div
              key={view}
              initial={{ opacity: 0.8, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.12, ease: EXPO_OUT }}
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
                      <div className="no-scrollbar flex min-h-9 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-input bg-surface px-2.5 py-1">
                        <div className="flex shrink-0 items-center gap-1.5">
                          <select
                            aria-label="Switch chart symbol"
                            value={activeSymbol}
                            onChange={(e) => setActiveSymbol(e.target.value)}
                            className="h-7 rounded-[2px] border border-accent/60 bg-sink px-2 font-mono text-[11px] font-semibold text-accent"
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
                            className={`flex h-7 w-7 items-center justify-center rounded-[2px] border transition-colors ${
                              watchlist.includes(activeSymbol)
                                ? "border-accent bg-accent/15 text-accent"
                                : "border-border-input bg-sink text-fg-muted hover:text-accent"
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${watchlist.includes(activeSymbol) ? "fill-accent" : ""}`} />
                          </button>

                          <div className="flex items-center gap-0.5 rounded-[2px] border border-border-input bg-sink p-0.5">
                            {(["5m", "15m", "1h", "1d"] as TimeframeKey[]).map((tf) => {
                              const active = timeframe === tf;
                              return (
                                <button
                                  key={tf}
                                  type="button"
                                  onClick={() => setTimeframe(tf)}
                                  className={`relative rounded-[1px] px-2 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                                    active ? "text-accent-ink" : "text-fg-muted hover:text-fg"
                                  }`}
                                >
                                  {active && (
                                    <motion.span
                                      layoutId="chart-tf-pill"
                                      transition={{ duration: 0.14, ease: EXPO_OUT }}
                                      className="absolute inset-0 rounded-[1px] bg-accent"
                                    />
                                  )}
                                  <span className="relative z-10">{tf}</span>
                                </button>
                              );
                            })}
                          </div>
                          <span className="hidden rounded-[2px] border border-border-subtle bg-sink px-2 py-0.5 font-mono text-[10px] text-fg-muted sm:inline">
                            {chart?.data_source_tier ?? "LOADING"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setShowEma((v) => !v)}
                            className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                              showEma ? "border-buy bg-buy/15 text-buy" : "border-border-input bg-sink text-fg-muted hover:text-fg"
                            }`}
                          >
                            EMA20
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowVwap((v) => !v)}
                            className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                              showVwap ? "border-accent bg-accent/15 text-accent" : "border-border-input bg-sink text-fg-muted hover:text-fg"
                            }`}
                          >
                            VWAP
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowSmc((v) => !v)}
                            className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                              showSmc ? "border-profit bg-profit/15 text-profit" : "border-border-input bg-sink text-fg-muted hover:text-fg"
                            }`}
                          >
                            SMC
                          </button>
                          <button
                            type="button"
                            onClick={() => setView("OPT")}
                            className="rounded-[2px] border border-border-input bg-sink px-2 py-0.5 font-mono text-[10.5px] font-semibold whitespace-nowrap text-buy transition-colors hover:border-buy"
                          >
                            OPT
                          </button>
                        </div>
                      </div>
                      <ChartBestStrategyStrip chart={chart} onSelect={(item) => setChartModalItem(item)} />
                      <div className="min-h-0 flex-1">
                        <ChartWorkspace data={chart} showEma={showEma} showVwap={showVwap} showSmc={showSmc} />
                      </div>
                    </div>

                    {/* Right Strategy Advisor & News Rail */}
                    <aside className="hidden w-80 shrink-0 flex-col border-l border-border-input bg-surface lg:flex">
                      <div className="grid shrink-0 grid-cols-2 border-b border-border-input bg-elevated font-mono text-[10.5px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setChartRailTab("strategies")}
                          className={`relative py-2 transition-colors ${
                            chartRailTab === "strategies" ? "text-accent" : "text-fg-muted hover:text-fg"
                          }`}
                        >
                          STRATEGIES ({TOTAL_STRATEGY_COUNT})
                          {chartRailTab === "strategies" && (
                            <motion.span
                              layoutId="chart-rail-tab"
                              transition={{ duration: 0.14, ease: EXPO_OUT }}
                              className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent"
                            />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartRailTab("news")}
                          className={`relative flex items-center justify-center gap-1.5 py-2 transition-colors ${
                            chartRailTab === "news" ? "text-accent" : "text-fg-muted hover:text-fg"
                          }`}
                        >
                          <Newspaper className="h-3 w-3" />
                          NEWS
                          {chartRailTab === "news" && (
                            <motion.span
                              layoutId="chart-rail-tab"
                              transition={{ duration: 0.14, ease: EXPO_OUT }}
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
                        <div className="flex-1 overflow-y-auto p-2">
                          {news.length === 0 ? (
                            <div className="p-2 font-mono text-[11px] text-fg-muted">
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
                                  className="group flex flex-col gap-1 py-2 transition-colors first:pt-1"
                                >
                                  <div className="flex items-start justify-between gap-2 text-[12px] leading-snug text-fg group-hover:text-accent">
                                    <span>{item.title}</span>
                                    <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 opacity-60" />
                                  </div>
                                  <div className="flex items-center justify-between font-mono text-[10px] text-fg-muted">
                                    <span className="text-buy">{item.source}</span>
                                    <span className="tabular-nums">{item.pubDate ? item.pubDate.slice(0, 16) : ""}</span>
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
                  <div className="ob-stage-bg flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-4">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
                      <div className="ob-card flex flex-col gap-3.5 p-4">
                        <div className="border-b border-border-subtle pb-2">
                          <h2 className="font-mono text-xs font-bold text-accent">RISK &lt;GO&gt; POSITION SIZING HELPER</h2>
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
                              className="h-8 rounded-[2px] border border-border-input bg-sink px-2.5 font-mono text-sm tabular-nums text-fg"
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
                                className={`rounded-[2px] border py-1 font-mono text-[10.5px] font-semibold transition-colors ${
                                  capital === amt
                                    ? "border-accent bg-accent text-accent-ink"
                                    : "border-border-input bg-sink text-fg-muted hover:text-fg"
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex flex-col gap-1 text-xs font-medium text-fg-secondary">
                              <span>Risk per trade (%)</span>
                              <input
                                type="number"
                                step="0.1"
                                value={riskPct}
                                onChange={(e) => setRiskPct(Number(e.target.value) || 0)}
                                className="h-8 rounded-[2px] border border-border-input bg-sink px-2.5 font-mono text-sm tabular-nums text-fg"
                              />
                            </label>
                            <label className="flex flex-col gap-1 text-xs font-medium text-fg-secondary">
                              <span>Stop distance (%)</span>
                              <input
                                type="number"
                                step="0.1"
                                value={stopPct}
                                onChange={(e) => setStopPct(Number(e.target.value) || 0)}
                                className="h-8 rounded-[2px] border border-border-input bg-sink px-2.5 font-mono text-sm tabular-nums text-fg"
                              />
                            </label>
                          </div>
                        </div>
                        <div className="ob-kpi-tile flex items-baseline justify-between">
                          <span className="font-mono text-[11px] text-fg-muted">SUGGESTED QTY</span>
                          <span className="font-mono text-2xl font-semibold tabular-nums text-profit">
                            {suggestedQty.toLocaleString()}
                          </span>
                        </div>
                        <dl className="space-y-1.5 text-xs tabular-nums">
                          <div className="flex justify-between">
                            <dt className="text-fg-muted">Active symbol</dt>
                            <dd className="font-mono font-semibold text-buy">{activeSymbol}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-fg-muted">Max risk budget</dt>
                            <dd className="font-mono font-semibold text-accent">{maxRiskAmt.toFixed(2)}</dd>
                          </div>
                          {riskStatus && (
                            <div className="flex justify-between border-t border-border-subtle pt-2">
                              <dt className="text-fg-muted">Circuit breaker</dt>
                              <dd
                                className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                                  riskStatus.breaker_tripped
                                    ? "border-destructive bg-destructive/15 text-destructive"
                                    : "border-profit bg-profit/12 text-profit"
                                }`}
                              >
                                {riskStatus.breaker_tripped ? "TRIPPED" : "READY"}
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

          {/* Bloomberg Bottom Status Bar */}
          <footer className="flex min-h-6 shrink-0 items-center justify-between gap-3 border-t border-border-input bg-surface px-2.5 py-0.5 font-mono text-[10px] text-fg-muted sm:px-3">
            <span className="truncate">
              RISK DISCLOSURE: Research and decision support only. No financial advice. No automatic order execution.
            </span>
            <div className="flex shrink-0 items-center divide-x divide-border-subtle whitespace-nowrap">
              <button
                type="button"
                onClick={() => setTicketOpen(true)}
                className="hidden pr-2.5 text-accent transition-opacity hover:opacity-80 sm:inline"
              >
                TICKET (t)
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                className="hidden px-2.5 text-buy transition-opacity hover:opacity-80 sm:inline"
              >
                KEYS (?)
              </button>
              <div className="flex items-center gap-2.5 pl-0 tabular-nums sm:pl-2.5">
                {triggeredAlertsCount > 0 && (
                  <span className="font-semibold text-destructive">{triggeredAlertsCount} HIT</span>
                )}
                <span className="text-profit">
                  {universe?.liveCount ?? 0}/{universe?.totalCount ?? 0} LIVE
                </span>
                <span className="hidden md:inline">{TOTAL_STRATEGY_COUNT} STRATS</span>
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
