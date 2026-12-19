export interface PriceAlert {
  id: string;
  symbol: string;
  condition: "above" | "below";
  targetPrice: number;
  note: string;
  triggered: boolean;
  triggeredAt?: string;
  createdAt: string;
}

export interface ManualJournalEntry {
  id: string;
  date: string;
  symbol: string;
  side: "LONG" | "SHORT";
  setupTag: string;
  entry: number;
  exit: number;
  stop: number;
  qty: number;
  rMultiple: number;
  pnl: number;
  notes: string;
}

const WATCHLIST_KEY = "blockdesk_watchlist_v1";
const ALERTS_KEY = "blockdesk_alerts_v1";
const JOURNAL_KEY = "blockdesk_journal_v1";
const PREFS_KEY = "blockdesk_prefs_v1";

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private mode — degrade silently
  }
}

export const DEFAULT_WATCHLIST = [
  "NSE:RELIANCE",
  "NSE:HDFCBANK",
  "US:NVDA",
  "US:SPY",
  "CRYPTO:BTCUSDT",
];

export function loadWatchlist(): string[] {
  const list = safeRead<string[]>(WATCHLIST_KEY, DEFAULT_WATCHLIST);
  return Array.isArray(list) ? list : DEFAULT_WATCHLIST;
}

export function saveWatchlist(list: string[]): void {
  safeWrite(WATCHLIST_KEY, Array.from(new Set(list)));
}

export function loadAlerts(): PriceAlert[] {
  const list = safeRead<PriceAlert[]>(ALERTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveAlerts(alerts: PriceAlert[]): void {
  safeWrite(ALERTS_KEY, alerts);
}

export function loadManualJournal(): ManualJournalEntry[] {
  const list = safeRead<ManualJournalEntry[]>(JOURNAL_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveManualJournal(entries: ManualJournalEntry[]): void {
  safeWrite(JOURNAL_KEY, entries);
}

export interface UiPrefs {
  theme: "dark" | "light";
  market: "all" | "india" | "us" | "crypto";
  mode: "all" | "intraday" | "interday" | "longterm" | "etf" | "options" | "crypto";
  activeSymbol?: string;
  timeframe?: "5m" | "15m" | "1h" | "1d";
  showEma?: boolean;
  showVwap?: boolean;
  showSmc?: boolean;
  chartRailTab?: "strategies" | "news";
  sipMonthly?: number;
  sipYears?: number;
  sipRate?: number;
}

export function loadPrefs(): Partial<UiPrefs> {
  return safeRead<Partial<UiPrefs>>(PREFS_KEY, {});
}

export function savePrefs(prefs: UiPrefs): void {
  safeWrite(PREFS_KEY, prefs);
}

export function exportJournalJson(entries: ManualJournalEntry[]): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), entries }, null, 2);
}

const FAV_STRAT_KEY = "blockdesk_fav_strategies_v1";

export function loadFavoriteStrategies(): string[] {
  const list = safeRead<string[]>(FAV_STRAT_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveFavoriteStrategies(ids: string[]): void {
  safeWrite(FAV_STRAT_KEY, Array.from(new Set(ids)));
}

export function exportJournalCsv(entries: ManualJournalEntry[]): string {
  const header = "date,symbol,side,setup_tag,entry,exit,stop,qty,r_multiple,pnl,notes";
  const esc = (s: string) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const lines = entries.map((e) =>
    [
      e.date,
      e.symbol,
      e.side,
      esc(e.setupTag),
      e.entry,
      e.exit,
      e.stop,
      e.qty,
      e.rMultiple.toFixed(2),
      e.pnl.toFixed(2),
      esc(e.notes),
    ].join(",")
  );
  return [header, ...lines].join("\n");
}
