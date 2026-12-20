"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { fmtCompact, fmtPx } from "@/lib/format";
import type { ChartPayload } from "@/lib/types";

interface Props {
  data: ChartPayload | null;
  showEma: boolean;
  showVwap: boolean;
  showSmc: boolean;
}

function chartPalette() {
  const isLight =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "light";
  if (isLight) {
    return {
      bg: "#edeae3",
      fg: "#3a3833",
      border: "#d3cec3",
      profit: "#1c7c54",
      loss: "#b82d2d",
      ema: "#2563c2",
      vwap: "#9d6312",
      volUp: "rgba(28, 124, 84, 0.28)",
      volDown: "rgba(184, 45, 45, 0.28)",
    };
  }
  return {
    bg: "#0e1014",
    fg: "#b9c0ca",
    border: "#2a2e36",
    profit: "#3ec882",
    loss: "#e0665e",
    ema: "#6cb0f2",
    vwap: "#e3b34c",
    volUp: "rgba(62, 200, 130, 0.28)",
    volDown: "rgba(224, 102, 94, 0.28)",
  };
}

export function ChartWorkspace({ data, showEma, showVwap, showSmc }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const totalBars = data?.candles.length ?? 0;
  const [replayIdx, setReplayIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<number>(1);
  const [showZonesTable, setShowZonesTable] = useState(true);

  useEffect(() => {
    setReplayIdx(null);
    setPlaying(false);
  }, [data?.symbol, data?.timeframe]);

  useEffect(() => {
    if (!playing || replayIdx === null || totalBars === 0) return;
    const ms = Math.max(80, Math.round(350 / replaySpeed));
    const id = setInterval(() => {
      setReplayIdx((prev) => {
        if (prev === null || prev >= totalBars - 1) {
          setPlaying(false);
          return totalBars - 1;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(id);
  }, [playing, replayIdx, totalBars, replaySpeed]);

  useEffect(() => {
    if (replayIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight") {
        setReplayIdx((prev) => (prev === null ? null : Math.min(totalBars - 1, prev + 1)));
      } else if (e.key === "ArrowLeft") {
        setReplayIdx((prev) => (prev === null ? null : Math.max(10, prev - 1)));
      } else if (e.key === "Home") {
        setPlaying(false);
        setReplayIdx(10);
      } else if (e.key === "End") {
        setPlaying(false);
        setReplayIdx(totalBars - 1);
      } else if (e.key.toLowerCase() === "r") {
        setPlaying(false);
        setReplayIdx(Math.max(15, Math.floor(totalBars * 0.55)));
      } else if (e.key.toLowerCase() === "f") {
        chartRef.current?.timeScale().fitContent();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [replayIdx, totalBars]);

  const visibleCandles = useMemo(() => {
    if (!data) return [];
    if (replayIdx === null) return data.candles;
    return data.candles.slice(0, Math.max(5, Math.min(data.candles.length, replayIdx + 1)));
  }, [data, replayIdx]);

  const lastVisibleTime = visibleCandles[visibleCandles.length - 1]?.time ?? Infinity;

  const visibleZones = useMemo(() => {
    if (!data) return [];
    return data.smc_zones.filter((z) => z.confirmed_at_time <= lastVisibleTime);
  }, [data, lastVisibleTime]);

  const activeObsAndFvgs = useMemo(
    () =>
      visibleZones
        .filter((z) => !z.mitigated && (z.zone_type.includes("ob") || z.zone_type.includes("fvg")))
        .slice(-6),
    [visibleZones]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !data || visibleCandles.length === 0) return;

    const pal = chartPalette();
    const bg = pal.bg;
    const fg = pal.fg;
    const border = pal.border;
    const profit = pal.profit;
    const loss = pal.loss;
    const emaColor = pal.ema;
    const vwapColor = pal.vwap;
    const monoFont = "ui-monospace, SFMono-Regular, Menlo, monospace";

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: bg },
        textColor: fg,
        fontFamily: `${monoFont}, ui-monospace, monospace`,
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
      visibleCandles.map((c) => ({
        time: c.time as UTCTimestamp,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }))
    );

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
      visibleCandles.map((c) => ({
        time: c.time as UTCTimestamp,
        value: c.volume,
        color: c.close >= c.open ? pal.volUp : pal.volDown,
      }))
    );

    if (showEma) {
      const emaLine = chart.addLineSeries({
        color: emaColor,
        lineWidth: 1,
        priceLineVisible: false,
        title: "EMA20",
      });
      emaLine.setData(visibleCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.ema20 })));
    }
    if (showVwap) {
      const vwapLine = chart.addLineSeries({
        color: vwapColor,
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
        title: "VWAP",
      });
      vwapLine.setData(visibleCandles.map((c) => ({ time: c.time as UTCTimestamp, value: c.vwap })));
    }
    if (data.stats && replayIdx === null) {
      series.createPriceLine({
        price: data.stats.pdh,
        color: profit,
        lineWidth: 1,
        lineStyle: 3,
        axisLabelVisible: true,
        title: "PDH",
      });
      series.createPriceLine({
        price: data.stats.pdl,
        color: loss,
        lineWidth: 1,
        lineStyle: 3,
        axisLabelVisible: true,
        title: "PDL",
      });
    }
    if (showSmc) {
      for (const z of activeObsAndFvgs) {
        const zoneColor = z.direction === 1 ? profit : loss;
        series.createPriceLine({
          price: z.top,
          color: zoneColor,
          lineWidth: 1,
          lineStyle: z.zone_type.includes("fvg") ? 2 : 0,
          axisLabelVisible: true,
          title: z.zone_type.replace("_", " ").toUpperCase(),
        });
        series.createPriceLine({
          price: z.bottom,
          color: zoneColor,
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: false,
        });
      }
      const markers = visibleZones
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
  }, [data, visibleCandles, visibleZones, activeObsAndFvgs, showEma, showVwap, showSmc, replayIdx]);

  const s = data?.stats;
  const cur = s?.currency ?? "";

  const startReplay = () => {
    if (!data || totalBars < 20) return;
    setReplayIdx(Math.max(15, Math.floor(totalBars * 0.55)));
    setPlaying(false);
  };

  return (
    <div className="flex h-full min-h-[380px] flex-col bg-sink">
      <div className="relative min-h-0 flex-1">
        {s && (
          <div className="pointer-events-none absolute left-3 top-2.5 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border-input bg-surface px-3 py-1.5 text-[11px] tabular-nums">
            <span className="font-semibold text-fg">{data?.symbol}</span>
            {replayIdx !== null && (
              <span className="rounded-[4px] border border-accent/50 bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">
                Replay
              </span>
            )}
            <span className="text-fg-muted">
              O <span className="font-mono text-fg">{fmtPx(s.open, cur)}</span>
            </span>
            <span className="text-fg-muted">
              H <span className="font-mono text-profit">{fmtPx(s.high, cur)}</span>
            </span>
            <span className="text-fg-muted">
              L <span className="font-mono text-loss">{fmtPx(s.low, cur)}</span>
            </span>
            <span className="text-fg-muted">
              C <span className="font-mono font-medium text-fg">{fmtPx(s.close, cur)}</span>
            </span>
            <span className={`font-mono font-medium ${s.chgPct >= 0 ? "text-profit" : "text-loss"}`}>
              {s.chgPct >= 0 ? "+" : ""}
              {s.chgPct.toFixed(2)}%
            </span>
            <span className="text-fg-muted">
              Vol <span className="font-mono text-fg">{fmtCompact(s.volume)}</span>
            </span>
            <span className="text-fg-muted">
              Rvol{" "}
              <span className={`font-mono ${s.relVol >= 1.5 ? "text-accent" : "text-fg"}`}>
                {s.relVol.toFixed(2)}×
              </span>
            </span>
            <span className="text-fg-muted">
              RSI 14{" "}
              <span className={`font-mono ${s.rsi14 >= 70 ? "text-loss" : s.rsi14 <= 30 ? "text-profit" : "text-fg"}`}>
                {s.rsi14.toFixed(1)}
              </span>
            </span>
            <span className="text-fg-muted">
              ATR <span className="font-mono text-fg">{fmtPx(s.atr14, "")}</span>
            </span>
            <span className="text-fg-muted">
              POC <span className="font-mono text-accent">{fmtPx(s.poc, cur)}</span>
            </span>
            {s.high52w && s.low52w ? (
              <span className="text-fg-muted">
                52w{" "}
                <span className="font-mono text-fg-secondary">
                  {fmtPx(s.low52w, "")} to {fmtPx(s.high52w, "")}
                </span>
              </span>
            ) : null}
          </div>
        )}
        <div ref={containerRef} className="h-full w-full" />
        {!data && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 p-6">
            <div className="ob-skeleton h-48 w-full max-w-2xl opacity-70" />
            <span className="text-xs text-fg-muted">Loading live candles and causal SMC zones…</span>
          </div>
        )}
      </div>

      {/* Bar Replay Toolbar (Causal zero look-ahead) */}
      {data && totalBars >= 20 && (
        <div className="no-scrollbar flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-t border-border-subtle bg-surface px-3 py-2 text-[11.5px]">
          <div className="flex shrink-0 items-center gap-1.5">
            {replayIdx === null ? (
              <button
                type="button"
                onClick={startReplay}
                className="flex items-center gap-1.5 rounded-md border border-buy/50 bg-buy/12 px-2.5 py-1 font-medium text-buy transition-colors hover:bg-buy/20"
              >
                <Play className="h-3.5 w-3.5" />
                Start bar replay
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? "Pause replay" : "Play replay"}
                  className="flex items-center gap-1 rounded-md border border-profit/50 bg-profit/15 px-2.5 py-1 font-medium text-profit"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {playing ? "Pause" : "Play"}
                </button>
                <button
                  type="button"
                  onClick={() => setReplayIdx((p) => (p === null ? null : Math.max(10, p - 1)))}
                  aria-label="Step backward"
                  className="rounded-md border border-border-subtle bg-sink p-1 text-fg-secondary hover:text-fg"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setReplayIdx((p) => (p === null ? null : Math.min(totalBars - 1, p + 1)))}
                  aria-label="Step forward"
                  className="rounded-md border border-border-subtle bg-sink p-1 text-fg-secondary hover:text-fg"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <select
                  aria-label="Replay speed"
                  value={replaySpeed}
                  onChange={(e) => setReplaySpeed(Number(e.target.value))}
                  className="rounded-md border border-border-input bg-sink px-1.5 py-0.5 font-mono text-[11px] text-fg"
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={2}>2×</option>
                  <option value={4}>4×</option>
                </select>
                <input
                  type="range"
                  aria-label="Replay bar position"
                  min={10}
                  max={totalBars - 1}
                  value={replayIdx}
                  onChange={(e) => {
                    setPlaying(false);
                    setReplayIdx(Number(e.target.value));
                  }}
                  className="risk-slider w-28 sm:w-44"
                />
                <span className="font-mono tabular-nums text-fg-secondary">
                  {replayIdx + 1}/{totalBars}
                </span>
                <span className="hidden text-[11px] text-fg-muted md:inline">
                  Space play, arrows step, R reset
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setReplayIdx(null);
                  }}
                  className="flex items-center gap-1 rounded-md border border-border-subtle bg-sink px-2 py-0.5 text-fg-muted hover:text-fg"
                >
                  <RotateCcw className="h-3 w-3" />
                  Exit
                </button>
              </>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => chartRef.current?.timeScale().fitContent()}
              className="shrink-0 whitespace-nowrap rounded-md border border-border-subtle bg-sink px-2.5 py-1 text-[11px] text-fg-secondary transition-colors hover:text-fg"
            >
              Fit chart (F)
            </button>
            <button
              type="button"
              onClick={() => setShowZonesTable((v) => !v)}
              className="shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] text-fg-secondary transition-colors hover:bg-elevated hover:text-fg"
            >
              {showZonesTable ? "Hide" : "Show"} SMC zones ({activeObsAndFvgs.length})
            </button>
          </div>
        </div>
      )}

      {/* Active Unmitigated SMC Zones Readout Strip */}
      {showZonesTable && activeObsAndFvgs.length > 0 && (
        <div className="no-scrollbar flex shrink-0 items-center gap-2 overflow-x-auto border-t border-border-subtle bg-canvas px-3 py-2 text-[11px] tabular-nums">
          {activeObsAndFvgs.map((z, i) => (
            <div
              key={`${z.zone_type}-${z.anchor_time}-${i}`}
              className={`flex shrink-0 items-center gap-2 rounded-[4px] border px-2.5 py-0.5 ${
                z.direction === 1
                  ? "border-profit/40 bg-profit/10 text-profit"
                  : "border-loss/40 bg-loss/10 text-loss"
              }`}
            >
              <span className="font-medium">{z.zone_type.replace("_", " ")}</span>
              <span className="font-mono text-fg">
                {fmtPx(z.bottom, cur)} to {fmtPx(z.top, "")}
              </span>
              <span className="font-mono text-fg-muted">{Math.round(z.strength * 100)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
