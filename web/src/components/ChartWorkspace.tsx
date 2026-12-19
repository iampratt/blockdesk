"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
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

    const bg = readToken("--bg-canvas", "#0b0e13");
    const fg = readToken("--fg-secondary", "#9aa7b8");
    const border = "rgba(255,255,255,0.06)";
    const profit = readToken("--profit", "#2fd08a");
    const loss = readToken("--loss", "#f06464");
    const emaColor = readToken("--chart-ema", "#7aa2f7");
    const vwapColor = readToken("--chart-vwap", "#e0af68");
    const buyColor = readToken("--buy", "#4aa3ff");
    const sellColor = readToken("--sell", "#f59e42");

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

    if (showEma) {
      const emaLine = chart.addLineSeries({ color: emaColor, lineWidth: 1, priceLineVisible: false });
      emaLine.setData(data.candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.ema20 })));
    }
    if (showVwap) {
      const vwapLine = chart.addLineSeries({ color: vwapColor, lineWidth: 1, lineStyle: 2, priceLineVisible: false });
      vwapLine.setData(data.candles.map((c) => ({ time: c.time as UTCTimestamp, value: c.vwap })));
    }
    if (showSmc) {
      const activeZones = data.smc_zones
        .filter((z) => !z.mitigated && (z.zone_type.includes("ob") || z.zone_type.includes("fvg")))
        .slice(-6);
      for (const z of activeZones) {
        series.createPriceLine({
          price: (z.top + z.bottom) / 2,
          color: z.direction === 1 ? buyColor : sellColor,
          lineWidth: 1,
          lineStyle: z.zone_type.includes("fvg") ? 2 : 0,
          axisLabelVisible: true,
          title: `${z.zone_type.replace("_", " ").toUpperCase()}`,
        });
      }
      const markers = data.smc_zones
        .filter((z) => z.zone_type === "bos" || z.zone_type === "choch")
        .slice(-8)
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

  if (!data) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-canvas text-xs font-mono text-fg-muted">
        LOADING MARKET DATA… (FAIL-CLOSED: NO PLACEHOLDER PRICES)
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-canvas">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute left-3 top-2 flex items-center gap-2 text-[11px] font-mono">
        <span className="border border-border-subtle bg-surface/90 px-1.5 py-0.5 text-fg">
          {data.symbol} · {data.timeframe}
        </span>
        {data.is_synthetic_orderflow ? (
          <span className="border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-warning">
            SAMPLE FALLBACK (OFFLINE)
          </span>
        ) : (
          <span className="border border-profit/40 bg-profit/10 px-1.5 py-0.5 text-profit">
            LIVE OHLC · RESEARCH FEED
          </span>
        )}
      </div>
    </div>
  );
}
