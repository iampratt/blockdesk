"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { fmtCompact, fmtPx } from "@/lib/format";
import type { ChartPayload } from "@/lib/types";

interface Props {
  data: ChartPayload | null;
  showEma: boolean;
  showVwap: boolean;
  showSmc: boolean;
}

function readToken(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
}

export function ChartWorkspace({ data, showEma, showVwap, showSmc }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !data) return;

    const bg = readToken("--bg-canvas", "#04060a");
    const fg = readToken("--fg-secondary", "#9aa8bd");
    const border = "rgba(148,163,184,0.1)";
    const profit = readToken("--profit", "#19e58c");
    const loss = readToken("--loss", "#ff3b5c");
    const emaColor = readToken("--chart-ema", "#6fa3ff");
    const vwapColor = readToken("--warning", "#ffb020");

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: fg,
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: border },
        horzLines: { color: border },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: border },
      timeScale: { borderColor: border, timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;

    const series = chart.addCandlestickSeries({
      upColor: profit,
      downColor: loss,
      borderVisible: false,
      wickUpColor: profit,
      wickDownColor: loss,
    });
    series.setData(
      data.candles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

    // Real Volume Histogram overlaid on bottom 22%
    const volSeries = chart.addHistogramSeries({
      priceFormat: { type: "volume" },
      priceScaleId: "",
      lastValueVisible: false,
      priceLineVisible: false,
    });
    volSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.78, bottom: 0 },
    });
    volSeries.setData(
      data.candles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color: c.close >= c.open ? "rgba(25,229,140,0.3)" : "rgba(255,59,92,0.3)",
      }))
    );

    if (showEma) {
      const emaLine = chart.addLineSeries({
        color: emaColor,
        lineWidth: 1,
        priceLineVisible: false,
        title: "EMA20",
      });
      emaLine.setData(data.candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.ema20 })));
    }
    if (showVwap) {
      const vwapLine = chart.addLineSeries({
        color: vwapColor,
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
        title: "VWAP",
      });
      vwapLine.setData(data.candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.vwap })));
    }
    if (data.stats) {
      series.createPriceLine({
        price: data.stats.pdh,
        color: "rgba(25,229,140,0.45)",
        lineWidth: 1,
        lineStyle: 3,
        axisLabelVisible: true,
        title: "H",
      });
      series.createPriceLine({
        price: data.stats.pdl,
        color: "rgba(255,59,92,0.45)",
        lineWidth: 1,
        lineStyle: 3,
        axisLabelVisible: true,
        title: "L",
      });
    }
    if (showSmc) {
      const activeZones = data.smc_zones
        .filter((z) => !z.mitigated && (z.zone_type.includes("ob") || z.zone_type.includes("fvg")))
        .slice(-6);
      for (const z of activeZones) {
        const isBull = z.direction === 1;
        const zoneColor = isBull ? profit : loss;
        // Draw BOTH top and bottom boundaries of each OB / FVG zone
        series.createPriceLine({
          price: z.top,
          color: zoneColor,
          lineWidth: 1,
          lineStyle: z.zone_type.includes("fvg") ? 2 : 0,
          axisLabelVisible: true,
          title: `${z.zone_type.replace("_", " ").toUpperCase()} HI`,
        });
        series.createPriceLine({
          price: z.bottom,
          color: zoneColor,
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: false,
          title: `${z.zone_type.replace("_", " ").toUpperCase()} LO`,
        });
      }
      const markers = data.smc_zones
        .filter((z) => z.zone_type === "bos" || z.zone_type === "choch")
        .slice(-10)
        .map((z) => ({
          time: z.confirmed_at_time as UTCTimestamp,
          position: z.direction === 1 ? ("belowBar" as const) : ("aboveBar" as const),
          color: z.direction === 1 ? profit : loss,
          shape: z.direction === 1 ? ("arrowUp" as const) : ("arrowDown" as const),
          text: z.zone_type.toUpperCase(),
        }))
        .sort((a, b) => (a.time as number) - (b.time as number));
      series.setMarkers(markers);
    }

    chart.timeScale().fitContent();

    const ro = new ResizeObserver(() => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [data, showEma, showVwap, showSmc]);

  const s = data?.stats;
  const cur = s?.currency ?? "";

  return (
    <div className="relative h-full w-full min-h-[380px]">
      {s && (
        <div className="pointer-events-none absolute left-3 top-2 z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded border border-border-subtle bg-surface/85 px-2.5 py-1 font-mono text-[10px] tabular-nums backdrop-blur-sm">
          <span className="font-bold text-fg">{data?.symbol}</span>
          <span className="text-fg-muted">O <span className="text-fg">{fmtPx(s.open, cur)}</span></span>
          <span className="text-fg-muted">H <span className="text-profit">{fmtPx(s.high, cur)}</span></span>
          <span className="text-fg-muted">L <span className="text-loss">{fmtPx(s.low, cur)}</span></span>
          <span className="text-fg-muted">C <span className="text-fg font-semibold">{fmtPx(s.close, cur)}</span></span>
          <span className={s.chgPct >= 0 ? "text-profit font-semibold" : "text-loss font-semibold"}>
            {s.chgPct >= 0 ? "+" : ""}
            {s.chgPct.toFixed(2)}%
          </span>
          <span className="text-fg-muted">VOL <span className="text-fg">{fmtCompact(s.volume)}</span></span>
          <span className="text-fg-muted">RVOL <span className="text-fg">{s.relVol.toFixed(2)}×</span></span>
          <span className="text-fg-muted">RSI14 <span className="text-fg">{s.rsi14.toFixed(1)}</span></span>
          <span className="text-fg-muted">ATR <span className="text-fg">{fmtPx(s.atr14, "")}</span></span>
          <span className="text-fg-muted">POC <span className="text-warning">{fmtPx(s.poc, cur)}</span></span>
          {s.high52w && s.low52w ? (
            <span className="text-fg-muted">
              52W <span className="text-fg-secondary">{fmtPx(s.low52w, "")}–{fmtPx(s.high52w, "")}</span>
            </span>
          ) : null}
        </div>
      )}
      <div ref={containerRef} className="h-full w-full" />
      {!data && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-xs text-fg-muted">
          Loading live candles & causal SMC zones…
        </div>
      )}
    </div>
  );
}
