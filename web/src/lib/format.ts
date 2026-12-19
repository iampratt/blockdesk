export function fmtPx(val: number, currency = ""): string {
  if (!Number.isFinite(val)) return `${currency}—`;
  const abs = Math.abs(val);
  let formatted: string;
  if (abs >= 10000) {
    formatted = val.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  } else if (abs >= 1000) {
    formatted = val.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  } else if (abs >= 10) {
    formatted = val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  } else if (abs >= 1) {
    formatted = val.toFixed(3);
  } else {
    formatted = val.toFixed(4);
  }
  return `${currency}${formatted}`;
}

export function fmtCompact(val: number): string {
  if (!Number.isFinite(val)) return "—";
  const abs = Math.abs(val);
  if (abs >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
  return String(Math.round(val));
}

export function fmtFlowDelta(val: number, market: string): string {
  const sign = val > 0 ? "+" : "";
  if (market === "india") return `${sign}${val.toFixed(1)} Cr`;
  return `${sign}$${Math.abs(val).toFixed(1)}M`.replace("$", val < 0 ? "-$" : "$");
}

export function roundForPrice(val: number): number {
  const abs = Math.abs(val);
  if (abs >= 1000) return Math.round(val * 100) / 100;
  if (abs >= 10) return Math.round(val * 100) / 100;
  if (abs >= 1) return Math.round(val * 1000) / 1000;
  return Math.round(val * 10000) / 10000;
}
