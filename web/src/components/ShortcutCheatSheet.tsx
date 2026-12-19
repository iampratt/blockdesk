"use client";

import { Keyboard, X } from "lucide-react";

const SHORTCUTS: Array<{ keys: string; desc: string; group: string }> = [
  { group: "Global", keys: "⌘K / Ctrl+K", desc: "Focus global symbol & strategy search" },
  { group: "Global", keys: "?", desc: "Toggle this keyboard cheat-sheet" },
  { group: "Global", keys: "Escape", desc: "Close drawers, modals, or cancel FREEZE" },
  { group: "Views", keys: "g t", desc: "Order Block Terminal (TERM)" },
  { group: "Views", keys: "g p", desc: "Best Setups Right Now (PICKS)" },
  { group: "Views", keys: "g s", desc: "Strategy Vault — 18 Strategies (STRAT)" },
  { group: "Views", keys: "g c", desc: "Full Chart & News (CH)" },
  { group: "Views", keys: "g e", desc: "Edge Report & Lab (EDGE)" },
  { group: "Views", keys: "g r", desc: "Risk Meter & Portfolio (RSK)" },
  { group: "Views", keys: "g j", desc: "Trade Journal (JRN)" },
  { group: "Views", keys: "t", desc: "Open Dry-Run Paper Trade Ticket" },
  { group: "Views", keys: "w", desc: "Toggle Watchlist & Price Alerts drawer" },
  { group: "Chart Replay", keys: "Space", desc: "Play / Pause causal Bar Replay" },
  { group: "Chart Replay", keys: "← / →", desc: "Step backward / forward one bar in Replay" },
];

export function ShortcutCheatSheet({ onClose }: { onClose: () => void }) {
  const groups = Array.from(new Set(SHORTCUTS.map((s) => s.group)));
  return (
    <div
      role="dialog"
      aria-label="Keyboard Shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md border border-border-input bg-surface font-mono shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-fg">
            <Keyboard className="h-4 w-4 text-profit" />
            <span>Keyboard Shortcuts & Mnemonics</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-3 overflow-y-auto p-4 text-[11px]">
          {groups.map((group) => (
            <div key={group}>
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-wider text-fg-muted">
                {group}
              </div>
              <div className="space-y-1">
                {SHORTCUTS.filter((s) => s.group === group).map((s) => (
                  <div
                    key={s.keys}
                    className="flex items-center justify-between gap-2 border border-border-subtle/60 bg-canvas px-2.5 py-1.5"
                  >
                    <span className="text-fg-secondary">{s.desc}</span>
                    <kbd className="shrink-0 rounded-[2px] border border-border-input bg-elevated px-1.5 py-0.5 text-[9.5px] font-bold text-profit">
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
