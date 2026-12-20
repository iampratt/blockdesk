"use client";

import type { RefObject } from "react";
import { motion } from "framer-motion";
import { Keyboard, Menu, OctagonAlert, RefreshCw, Search, Star, Ticket } from "lucide-react";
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
  onOpenMobileMenu: () => void;
  onOpenWatchlist: () => void;
  onOpenTicket: () => void;
  onOpenShortcuts: () => void;
  onForceRefresh: () => void;
  onTriggerKill: () => void;
}

const MARKETS: Array<["all" | "india" | "us" | "crypto", string]> = [
  ["all", "All"],
  ["india", "India"],
  ["us", "US"],
  ["crypto", "Crypto"],
];

const EXPO_OUT = [0.22, 1, 0.36, 1] as const;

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
  onOpenMobileMenu,
  onOpenWatchlist,
  onOpenTicket,
  onOpenShortcuts,
  onForceRefresh,
  onTriggerKill,
}: TopBarProps) {
  return (
    <header className="ob-glass-bar flex h-12 shrink-0 items-center justify-between gap-2 px-2.5 sm:gap-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* Mobile menu trigger (only below md) */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-sink text-fg-secondary transition-colors hover:border-border-input hover:text-fg md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Precision search input */}
        <div className="relative flex min-w-[130px] flex-1 items-center sm:min-w-[180px] sm:max-w-[240px]">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-muted" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search instruments, sectors, or 122 strategies"
            title="Search symbols, sectors, or any of the 122 strategies (Cmd/Ctrl+K)"
            placeholder="Search symbols, strategies…"
            className="h-8 w-full rounded-md border border-border-input bg-sink pl-8 pr-2.5 text-xs text-fg transition-colors placeholder:text-fg-muted hover:border-fg-muted focus-visible:outline-2 focus-visible:outline-offset-0 sm:pr-10"
          />
          <kbd className="pointer-events-none absolute right-2 hidden rounded-[4px] border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-fg-muted sm:inline">
            ⌘K
          </kbd>
        </div>

        {/* Segmented market selector with smooth layoutId sliding highlight */}
        <div className="hidden items-center gap-0.5 rounded-md border border-border-subtle bg-sink p-0.5 lg:flex">
          {MARKETS.map(([m, label]) => {
            const active = market === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => onMarketChange(m)}
                className={`relative h-7 rounded-[4px] px-2.5 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                  active ? "text-fg" : "text-fg-muted hover:text-fg-secondary"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="topbar-market-pill"
                    transition={{ duration: 0.18, ease: EXPO_OUT }}
                    className="absolute inset-0 rounded-[4px] border border-border-input bg-elevated"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Bull / Bear breadth filter pills */}
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            aria-pressed={sideFilter === "all"}
            onClick={() => onSideFilterChange("all")}
            className={`h-8 rounded-md border px-2.5 text-[11.5px] font-medium whitespace-nowrap tabular-nums transition-colors ${
              sideFilter === "all"
                ? "border-border-input bg-elevated text-fg"
                : "border-transparent bg-transparent text-fg-muted hover:bg-elevated/50 hover:text-fg"
            }`}
          >
            All <span className="ml-1 font-mono font-medium">{universe?.totalCount ?? 0}</span>
          </button>
          <button
            type="button"
            aria-pressed={sideFilter === "bull"}
            onClick={() => onSideFilterChange("bull")}
            className={`h-8 rounded-md border px-2.5 text-[11.5px] font-medium whitespace-nowrap tabular-nums transition-colors ${
              sideFilter === "bull"
                ? "border-profit/60 bg-profit/15 text-profit"
                : "border-transparent bg-transparent text-profit/90 hover:bg-profit/10"
            }`}
          >
            Bull <span className="ml-1 font-mono font-medium">{universe?.bullCount ?? 0}</span>
          </button>
          <button
            type="button"
            aria-pressed={sideFilter === "bear"}
            onClick={() => onSideFilterChange("bear")}
            className={`h-8 rounded-md border px-2.5 text-[11.5px] font-medium whitespace-nowrap tabular-nums transition-colors ${
              sideFilter === "bear"
                ? "border-loss/60 bg-loss/15 text-loss"
                : "border-transparent bg-transparent text-loss/90 hover:bg-loss/10"
            }`}
          >
            Bear <span className="ml-1 font-mono font-medium">{universe?.bearCount ?? 0}</span>
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <select
          value={sector}
          onChange={(e) => onSectorChange(e.target.value)}
          aria-label="Filter by sector"
          className="hidden h-8 max-w-[138px] rounded-md border border-border-input bg-sink px-2 text-[11.5px] text-fg transition-colors hover:border-fg-muted 2xl:block"
        >
          <option value="all">All sectors ({universe?.totalCount ?? 0})</option>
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
          className="hidden h-8 rounded-md border border-border-input bg-sink px-2 text-[11.5px] text-fg transition-colors hover:border-fg-muted xl:block"
        >
          <option value="MAX_GAINS">Sort: gains</option>
          <option value="SETUP_SCORE">Sort: score</option>
          <option value="FLOW_SCORE">Sort: flow</option>
        </select>

        {/* Telemetry feed & UTC clock */}
        <div
          title={universe?.sourceNote ?? "Feed status"}
          className="hidden h-8 shrink-0 items-center divide-x divide-border-subtle rounded-md border border-border-subtle bg-sink px-2.5 text-[11px] font-medium whitespace-nowrap xl:flex"
        >
          <span
            className={`flex items-center gap-1.5 pr-2.5 font-mono tabular-nums ${
              universe?.source === "LIVE" ? "text-profit" : "text-warning"
            }`}
          >
            <span
              className={`animate-live-dot h-1.5 w-1.5 rounded-full ${
                universe?.source === "LIVE" ? "bg-profit" : "bg-warning"
              }`}
            />
            {universe?.source === "LIVE" ? `Live ${universe.liveCount}` : "Sample"}
          </span>
          <span className="pl-2.5 font-mono tabular-nums text-fg-secondary">{clockUtc}</span>
        </div>

        {/* Operator primary action: Amber Paper Ticket */}
        <button
          type="button"
          onClick={onOpenTicket}
          title="Dry-Run Paper Trade Ticket (t)"
          aria-label="Open Paper Trade Ticket"
          className="hidden h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-accent bg-accent px-2.5 text-[11.5px] font-semibold text-accent-ink transition-opacity hover:opacity-90 sm:flex"
        >
          <Ticket className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">Ticket</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (?)"
          aria-label="Open Keyboard Shortcuts"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-sink text-fg-muted transition-colors hover:border-border-input hover:text-fg md:flex"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenWatchlist}
          title="Watchlist & Price Alerts (w)"
          aria-label="Open Watchlist and Price Alerts"
          className="relative flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border-input bg-sink px-2.5 text-[11.5px] font-medium text-fg transition-colors hover:border-accent/60 hover:text-accent"
        >
          <Star className="h-3.5 w-3.5 text-accent" />
          <span className="font-mono tabular-nums">{watchlistCount}</span>
          {triggeredAlertsCount > 0 && (
            <span className="ob-badge-bear absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9.5px] font-semibold">
              {triggeredAlertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onForceRefresh}
          title="Force Refresh Live Quotes"
          aria-label="Refresh live quotes"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-sink text-fg-secondary transition-colors hover:border-border-input hover:text-fg"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
        </button>

        <button
          type="button"
          onClick={onTriggerKill}
          title={killConfirm ? "Click again to confirm emergency freeze (Esc cancels)" : "Emergency freeze kill switch"}
          className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[11.5px] font-semibold transition-colors sm:px-3 ${
            killConfirm
              ? "ob-badge-bear border-destructive"
              : "border-destructive/50 bg-destructive/12 text-destructive hover:bg-destructive/20"
          }`}
        >
          <OctagonAlert className="h-3.5 w-3.5" />
          <span className="hidden xs:inline sm:inline">{killConfirm ? "Confirm?" : "Freeze"}</span>
        </button>
      </div>
    </header>
  );
}
