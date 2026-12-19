"use client";

import { Keyboard, X } from "lucide-react";

const SHORTCUTS: Array<{ keys: string; desc: string; group: string }> = [
  { group: "Global", keys: "⌘K / Ctrl+K", desc: "Focus global symbol & strategy search" },
  { group: "Global", keys: "?", desc: "Toggle this keyboard cheat-sheet" },
  { group: "Global", keys: "Escape", desc: "Close drawers, modals, or cancel Freeze" },
  { group: "Views", keys: "g t", desc: "Order Block Terminal" },
  { group: "Views", keys: "g p", desc: "Best Setups Right Now" },
  { group: "Views", keys: "g s", desc: "Strategy Vault (122 Strategies)" },
  { group: "Views", keys: "g c", desc: "Full Chart & Strategy Advisor" },
  { group: "Views", keys: "g o", desc: "F&O Option Chain & Greeks" },
  { group: "Views", keys: "g m", desc: "Mutual Funds & SIP Calculator" },
  { group: "Views", keys: "g b", desc: "IPOs, Bonds, SGBs & MCX/FX" },
  { group: "Views", keys: "g e", desc: "Edge Report & Lab" },
  { group: "Views", keys: "g r", desc: "Risk Meter & Portfolio" },
  { group: "Views", keys: "g j", desc: "Trade Journal" },
  { group: "Drawers", keys: "t", desc: "Open Dry-Run Paper Trade Ticket" },
  { group: "Drawers", keys: "w", desc: "Toggle Watchlist & Price Alerts" },
  { group: "Chart Replay", keys: "Space", desc: "Play / Pause causal Bar Replay" },
  { group: "Chart Replay", keys: "← / →", desc: "Step backward / forward one bar" },
  { group: "Chart Replay", keys: "Home / End", desc: "Jump to start / latest bar" },
  { group: "Chart Replay", keys: "R", desc: "Reset Bar Replay to 55% mark" },
  { group: "Chart Replay", keys: "F", desc: "Fit full chart content to viewport" },
];

export function ShortcutCheatSheet({ onClose }: { onClose: () => void }) {
  const groups = Array.from(new Set(SHORTCUTS.map((s) => s.group)));
  return (
    <div
      role="dialog"
      aria-label="Keyboard Shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/68 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="animate-inspector-in w-full max-w-md overflow-hidden rounded-2xl border border-border-input bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle bg-canvas/85 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-fg">
            <Keyboard className="h-4 w-4 text-profit" />
            <span>Keyboard Shortcuts</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="rounded-lg border border-border-subtle p-1 text-fg-muted transition-colors hover:bg-elevated hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5 text-xs">
          {groups.map((group) => (
            <div key={group}>
              <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-fg-muted">
                {group}
              </div>
              <div className="space-y-1.5">
                {SHORTCUTS.filter((s) => s.group === group).map((s) => (
                  <div
                    key={s.keys}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle/70 bg-canvas/75 px-3 py-2"
                  >
                    <span className="text-fg-secondary">{s.desc}</span>
                    <kbd className="shrink-0 rounded-md border border-border-input bg-elevated px-2 py-0.5 font-mono text-[10.5px] font-semibold text-profit shadow-sm">
                      {s.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
