"use client";

import type { RefObject } from "react";
import { Keyboard, OctagonAlert, RefreshCw, Search, Star, Ticket } from "lucide-react";
import type { SortMode, UniversePayload } from "@/lib/universe";

interface TopBarProps {
  search: string;
  onSearchChange: (v: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  market: "all" | "india" | "us" | "crypto";
  onMarketChange: (m: "all" | "india" | "us" | "crypto") => void;
  sideFilter: "all" | "bull" | "bear";
  onSideFilterChange: (s: "all" | "bull" | "bear") => void;
  sector: string;
  onSectorChange: (s: string) => void;
  sortMode: SortMode;
  onSortModeChange: (s: SortMode) => void;
  universe: UniversePayload | null;
  clockUtc: string;
  watchlistCount: number;
  triggeredAlertsCount?: number;
  refreshing: boolean;
  killConfirm: boolean;
  onOpenWatchlist: () => void;
  onOpenTicket: () => void;
  onOpenShortcuts: () => void;
  onForceRefresh: () => void;
  onTriggerKill: () => void;
}

export function TopBar({
  search,
  onSearchChange,
  searchRef,
  market,
  onMarketChange,
  sideFilter,
  onSideFilterChange,
  sector,
  onSectorChange,
  sortMode,
  onSortModeChange,
  universe,
  clockUtc,
  watchlistCount,
  triggeredAlertsCount = 0,
  refreshing,
  killConfirm,
  onOpenWatchlist,
  onOpenTicket,
  onOpenShortcuts,
  onForceRefresh,
  onTriggerKill,
}: TopBarProps) {
  return (
    <header className="ob-glass-bar flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border-subtle px-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* Refined search bar */}
        <div className="relative flex min-w-0 flex-1 items-center sm:max-w-[260px]">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-muted" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search instruments, sectors, or 122 strategies"
            title="Search symbols, sectors, or any of the 122 strategies (⌘K)"
            placeholder={`Search ${universe?.totalCount ?? 0} symbols or 122 strategies…`}
            className="h-8 w-full rounded-lg border border-border-input bg-canvas/90 pl-8 pr-3 text-xs text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-buy sm:pr-11"
          />
          <kbd className="pointer-events-none absolute right-2 hidden rounded-md border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-fg-muted sm:inline">
            ⌘K
          </kbd>
        </div>

        {/* Segmented market selector */}
        <div className="hidden items-center gap-0.5 rounded-lg border border-border-subtle bg-canvas/80 p-0.5 lg:flex">
          {(
            [
              ["all", "All"],
              ["india", "India"],
              ["us", "US"],
              ["crypto", "Crypto"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              aria-pressed={market === m}
              onClick={() => onMarketChange(m)}
              className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-all ${
                market === m
                  ? "bg-elevated text-fg shadow-sm"
                  : "text-fg-muted hover:text-fg-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Side filter pills */}
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => onSideFilterChange("all")}
            className={`h-8 rounded-lg border px-2.5 text-[11px] font-medium tabular-nums transition-colors ${
              sideFilter === "all"
                ? "border-border-input bg-elevated text-fg"
                : "border-transparent bg-canvas/60 text-fg-muted hover:text-fg"
            }`}
          >
            All <span className="ml-0.5 font-mono font-semibold">{universe?.totalCount ?? 0}</span>
          </button>
          <button
            type="button"
            onClick={() => onSideFilterChange("bull")}
            className={`h-8 rounded-lg border px-2.5 text-[11px] font-medium tabular-nums transition-colors ${
              sideFilter === "bull"
                ? "border-profit/50 bg-profit/15 text-profit"
                : "border-transparent bg-canvas/60 text-profit/85 hover:bg-profit/10"
            }`}
          >
            Bull <span className="ml-0.5 font-mono font-semibold">{universe?.bullCount ?? 0}</span>
          </button>
          <button
            type="button"
            onClick={() => onSideFilterChange("bear")}
            className={`h-8 rounded-lg border px-2.5 text-[11px] font-medium tabular-nums transition-colors ${
              sideFilter === "bear"
                ? "border-loss/50 bg-loss/15 text-loss"
                : "border-transparent bg-canvas/60 text-loss/85 hover:bg-loss/10"
            }`}
          >
            Bear <span className="ml-0.5 font-mono font-semibold">{universe?.bearCount ?? 0}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <select
          value={sector}
          onChange={(e) => onSectorChange(e.target.value)}
          aria-label="Filter by sector"
          className="hidden h-8 rounded-lg border border-border-input bg-canvas/90 px-2.5 text-[11px] text-fg outline-none focus:border-buy md:block"
        >
          <option value="all">All Sectors ({universe?.totalCount ?? 0})</option>
          {(universe?.sectors ?? []).map((s) => (
            <option key={s.sector} value={s.sector}>
              {s.sector} ({s.count})
            </option>
          ))}
        </select>

        <select
          value={sortMode}
          onChange={(e) => onSortModeChange(e.target.value as SortMode)}
          aria-label="Sort order"
          className="hidden h-8 rounded-lg border border-border-input bg-canvas/90 px-2.5 text-[11px] text-fg outline-none focus:border-buy sm:block"
        >
          <option value="MAX_GAINS">Sort: Max Gains</option>
          <option value="SETUP_SCORE">Sort: Setup Score</option>
          <option value="FLOW_SCORE">Sort: Strongest Flow</option>
        </select>

        <div
          title={universe?.sourceNote ?? "Feed status"}
          className={`hidden h-8 items-center gap-2 rounded-lg border px-2.5 font-mono text-[11px] font-medium tabular-nums xl:flex ${
            universe?.source === "LIVE"
              ? "border-profit/35 bg-profit/10 text-profit"
              : "border-warning/35 bg-warning/10 text-warning"
          }`}
        >
          <span className={`animate-live-dot h-1.5 w-1.5 rounded-full ${universe?.source === "LIVE" ? "bg-profit" : "bg-warning"}`} />
          <span>{universe?.source === "LIVE" ? `LIVE ${universe.liveCount}` : "SAMPLE"}</span>
          <span className="text-fg-muted">·</span>
          <span className="text-fg-secondary">{clockUtc}</span>
        </div>

        <button
          type="button"
          onClick={onOpenTicket}
          title="Dry-Run Paper Trade Ticket (t)"
          aria-label="Open Paper Trade Ticket"
          className="hidden h-8 items-center gap-1.5 rounded-lg border border-buy/40 bg-buy/12 px-2.5 text-[11px] font-semibold text-buy transition-colors hover:bg-buy/20 sm:flex"
        >
          <Ticket className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">Ticket</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (?)"
          aria-label="Open Keyboard Shortcuts"
          className="hidden h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas/80 text-fg-muted transition-colors hover:border-border-input hover:text-fg md:flex"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenWatchlist}
          title="Watchlist & Price Alerts (w)"
          aria-label="Open Watchlist and Price Alerts"
          className="relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-warning/40 bg-warning/10 px-2.5 text-[11px] font-semibold text-warning transition-colors hover:bg-warning/20"
        >
          <Star className="h-3.5 w-3.5 fill-warning" />
          <span className="font-mono tabular-nums">{watchlistCount}</span>
          {triggeredAlertsCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 font-mono text-[9px] font-bold text-white">
              {triggeredAlertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onForceRefresh}
          title="Force Refresh Live Quotes"
          aria-label="Refresh live quotes"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-canvas/80 text-fg-secondary transition-colors hover:border-border-input hover:text-fg"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
        </button>

        <button
          type="button"
          onClick={onTriggerKill}
          title={killConfirm ? "Click again to confirm emergency freeze (Esc cancels)" : "Emergency freeze kill switch"}
          className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[11px] font-bold uppercase tracking-wide transition-all ${
            killConfirm
              ? "border-destructive bg-destructive text-white shadow-lg shadow-destructive/30"
              : "border-destructive/45 bg-destructive/12 text-destructive hover:bg-destructive/22"
          }`}
        >
          <OctagonAlert className="h-3.5 w-3.5" />
          {killConfirm ? "Confirm?" : "Freeze"}
        </button>
      </div>
    </header>
  );
}
