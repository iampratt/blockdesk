"use client";

import type { FormEvent, RefObject } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Keyboard, Menu, OctagonAlert, RefreshCw, Star, Ticket } from "lucide-react";
import type { SortMode, UniversePayload } from "@/lib/universe";

interface TopBarProps {
  search: string;
  onSearchChange: (v: string) => void;
  onCommandSubmit: (raw: string) => void;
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
  ["all", "ALL"],
  ["india", "IN"],
  ["us", "US"],
  ["crypto", "CR"],
];

const EXPO_OUT = [0.22, 1, 0.36, 1] as const;

export function TopBar({
  search,
  onSearchChange,
  onCommandSubmit,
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
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onCommandSubmit(search);
  };

  return (
    <header className="ob-glass-bar flex h-11 shrink-0 items-center justify-between gap-2 px-2 sm:gap-2.5 sm:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-border-input bg-sink text-fg-secondary transition-colors hover:border-accent hover:text-accent md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        {/* Authentic Bloomberg <GO> Command Line */}
        <form
          onSubmit={handleSubmit}
          className="flex h-7 min-w-[140px] flex-1 items-center overflow-hidden rounded-[2px] border border-accent/65 bg-sink sm:max-w-[300px]"
        >
          <span className="hidden h-full shrink-0 items-center border-r border-accent/40 bg-accent/15 px-1.5 font-mono text-[10px] font-semibold text-accent sm:flex">
            <ChevronRight className="h-3 w-3" />
            BBG
          </span>
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search instruments, sectors, or 122 strategies"
            title="Type symbol (RELIANCE, NVDA, BTC) or command (OBT, PICK, CH, VAULT, OPT, MF, HUB, EDGE, RISK, JRN, SET) then press Enter or <GO> (⌘K)"
            placeholder="Command / Ticker + <GO>"
            className="h-full w-full min-w-0 bg-transparent px-2 font-mono text-[11.5px] uppercase text-accent placeholder:normal-case placeholder:text-fg-muted focus:outline-none"
          />
          <button
            type="submit"
            title="Execute command or jump to ticker"
            aria-label="Execute GO command"
            className="ob-badge-accent flex h-full shrink-0 items-center px-2 font-mono text-[10px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
          >
            &lt;GO&gt;
          </button>
        </form>

        {/* Compact Market Toggle */}
        <div className="hidden items-center gap-0.5 rounded-[2px] border border-border-input bg-sink p-0.5 lg:flex">
          {MARKETS.map(([m, label]) => {
            const active = market === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={active}
                onClick={() => onMarketChange(m)}
                className={`relative h-[22px] rounded-[1px] px-2 font-mono text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                  active ? "text-accent-ink" : "text-fg-muted hover:text-fg"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="topbar-market-pill"
                    transition={{ duration: 0.14, ease: EXPO_OUT }}
                    className="absolute inset-0 rounded-[1px] bg-accent"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Breadth filter strip */}
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            aria-pressed={sideFilter === "all"}
            onClick={() => onSideFilterChange("all")}
            className={`h-7 rounded-[2px] border px-2 font-mono text-[10.5px] font-medium whitespace-nowrap tabular-nums transition-colors ${
              sideFilter === "all"
                ? "border-border-input bg-elevated text-fg"
                : "border-transparent text-fg-muted hover:border-border-subtle hover:text-fg"
            }`}
          >
            ALL {universe?.totalCount ?? 0}
          </button>
          <button
            type="button"
            aria-pressed={sideFilter === "bull"}
            onClick={() => onSideFilterChange("bull")}
            className={`h-7 rounded-[2px] border px-2 font-mono text-[10.5px] font-medium whitespace-nowrap tabular-nums transition-colors ${
              sideFilter === "bull"
                ? "border-profit bg-profit/15 text-profit"
                : "border-transparent text-profit/90 hover:border-profit/40"
            }`}
          >
            UP {universe?.bullCount ?? 0}
          </button>
          <button
            type="button"
            aria-pressed={sideFilter === "bear"}
            onClick={() => onSideFilterChange("bear")}
            className={`h-7 rounded-[2px] border px-2 font-mono text-[10.5px] font-medium whitespace-nowrap tabular-nums transition-colors ${
              sideFilter === "bear"
                ? "border-loss bg-loss/15 text-loss"
                : "border-transparent text-loss/90 hover:border-loss/40"
            }`}
          >
            DN {universe?.bearCount ?? 0}
          </button>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <select
          value={sector}
          onChange={(e) => onSectorChange(e.target.value)}
          aria-label="Filter by sector"
          className="hidden h-7 max-w-[132px] rounded-[2px] border border-border-input bg-sink px-1.5 font-mono text-[10.5px] text-fg transition-colors hover:border-accent 2xl:block"
        >
          <option value="all">SECT: ALL ({universe?.totalCount ?? 0})</option>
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
          className="hidden h-7 rounded-[2px] border border-border-input bg-sink px-1.5 font-mono text-[10.5px] text-fg transition-colors hover:border-accent xl:block"
        >
          <option value="MAX_GAINS">SORT: GAINS</option>
          <option value="SETUP_SCORE">SORT: SCORE</option>
          <option value="FLOW_SCORE">SORT: FLOW</option>
        </select>

        {/* Live Telemetry & Dual Clock */}
        <div
          title={universe?.sourceNote ?? "Feed status"}
          className="hidden h-7 shrink-0 items-center divide-x divide-border-subtle rounded-[2px] border border-border-input bg-sink px-2 font-mono text-[10.5px] whitespace-nowrap xl:flex"
        >
          <span
            className={`flex items-center gap-1.5 pr-2 font-semibold tabular-nums ${
              universe?.source === "LIVE" ? "text-profit" : "text-accent"
            }`}
          >
            <span
              className={`animate-live-dot h-1.5 w-1.5 rounded-[1px] ${
                universe?.source === "LIVE" ? "bg-profit" : "bg-accent"
              }`}
            />
            {universe?.source === "LIVE" ? `LIVE ${universe.liveCount}` : "SAMPLE"}
          </span>
          <span className="pl-2 tabular-nums text-buy">{clockUtc}</span>
        </div>

        {/* Paper Ticket — Solid Bloomberg Amber CTA */}
        <button
          type="button"
          onClick={onOpenTicket}
          title="Dry-Run Paper Trade Ticket (t)"
          aria-label="Open Paper Trade Ticket"
          className="ob-badge-accent hidden h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] px-2 font-mono text-[10.5px] font-semibold transition-opacity hover:opacity-90 sm:flex"
        >
          <Ticket className="h-3.5 w-3.5" />
          <span className="hidden 2xl:inline">TICKET</span>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (?)"
          aria-label="Open Keyboard Shortcuts"
          className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-border-input bg-sink text-fg-muted transition-colors hover:border-accent hover:text-accent md:flex"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenWatchlist}
          title="Watchlist & Price Alerts (w)"
          aria-label="Open Watchlist and Price Alerts"
          className="relative flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] border border-border-input bg-sink px-2 font-mono text-[10.5px] font-semibold text-accent transition-colors hover:border-accent"
        >
          <Star className="h-3 w-3 fill-accent text-accent" />
          <span className="tabular-nums">{watchlistCount}</span>
          {triggeredAlertsCount > 0 && (
            <span className="ob-badge-bear absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-[1px] px-0.5 font-mono text-[9px] font-bold">
              {triggeredAlertsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onForceRefresh}
          title="Force Refresh Live Quotes"
          aria-label="Refresh live quotes"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-border-input bg-sink text-fg-secondary transition-colors hover:border-accent hover:text-accent"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
        </button>

        <button
          type="button"
          onClick={onTriggerKill}
          title={killConfirm ? "Click again to confirm emergency freeze (Esc cancels)" : "Emergency freeze kill switch"}
          className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[2px] border px-2 font-mono text-[10.5px] font-semibold transition-colors ${
            killConfirm
              ? "ob-badge-bear border-destructive"
              : "border-destructive/65 bg-destructive/15 text-destructive hover:bg-destructive hover:text-bad-ink"
          }`}
        >
          <OctagonAlert className="h-3 w-3" />
          <span className="hidden sm:inline">{killConfirm ? "CONFIRM?" : "FREEZE"}</span>
        </button>
      </div>
    </header>
  );
}
