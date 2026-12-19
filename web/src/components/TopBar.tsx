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
  refreshing,
  killConfirm,
  onOpenWatchlist,
  onOpenTicket,
  onOpenShortcuts,
  onForceRefresh,
  onTriggerKill,
}: TopBarProps) {
  return (
    <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border-subtle bg-surface px-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <div className="relative flex min-w-0 flex-1 items-center sm:w-48 sm:flex-none lg:w-56">
          <Search className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-fg-muted" />
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search instruments or strategies"
            placeholder={`Search ${universe?.totalCount ?? 0}…`}
            className="h-7 w-full rounded-[3px] border border-border-input bg-canvas pl-7 pr-2 font-mono text-[11px] text-fg outline-none placeholder:text-fg-muted focus:border-buy sm:pr-8"
          />
          <kbd className="pointer-events-none absolute right-1.5 hidden rounded border border-border-subtle bg-elevated px-1 font-mono text-[8.5px] text-fg-muted sm:inline">
            ⌘K
          </kbd>
        </div>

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
              onClick={() => onMarketChange(m)}
              className={`h-7 px-2 font-mono text-[10px] font-semibold transition-colors ${
                market === m ? "bg-elevated text-fg" : "text-fg-muted hover:text-fg-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => onSideFilterChange("all")}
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
            onClick={() => onSideFilterChange("bull")}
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
            onClick={() => onSideFilterChange("bear")}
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
        <select
          value={sector}
          onChange={(e) => onSectorChange(e.target.value)}
          className="hidden h-7 rounded-[3px] border border-border-input bg-canvas px-2 font-mono text-[10px] text-fg md:block"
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
          className="hidden h-7 rounded-[3px] border border-border-input bg-canvas px-2 font-mono text-[10px] text-fg sm:block"
        >
          <option value="MAX_GAINS">Sort: Max Gains</option>
          <option value="SETUP_SCORE">Sort: Setup Score</option>
          <option value="FLOW_SCORE">Sort: Strongest Flow</option>
        </select>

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
          onClick={onOpenTicket}
          title="Dry-Run Paper Trade Ticket (t)"
          aria-label="Open Paper Trade Ticket"
          className="hidden h-7 w-7 items-center justify-center rounded-[3px] border border-buy/40 bg-buy/10 text-buy hover:bg-buy/20 sm:flex"
        >
          <Ticket className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard Shortcuts (?)"
          aria-label="Open Keyboard Shortcuts"
          className="hidden h-7 w-7 items-center justify-center rounded-[3px] border border-border-subtle bg-canvas text-fg-muted hover:border-border-input hover:text-fg md:flex"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenWatchlist}
          title="Watchlist & Price Alerts (w)"
          aria-label="Open Watchlist and Price Alerts"
          className="flex h-7 shrink-0 items-center gap-1 rounded-[3px] border border-warning/40 bg-warning/10 px-2 font-mono text-[10px] font-bold text-warning hover:bg-warning/20"
        >
          <Star className="h-3 w-3 fill-warning" />
          <span className="tabular-nums">{watchlistCount}</span>
        </button>

        <button
          type="button"
          onClick={onForceRefresh}
          title="Force Refresh Live Quotes"
          className="flex h-7 w-7 items-center justify-center rounded-[3px] border border-border-subtle bg-canvas text-fg-secondary hover:border-border-input hover:text-fg"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
        </button>

        <button
          type="button"
          onClick={onTriggerKill}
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
  );
}
