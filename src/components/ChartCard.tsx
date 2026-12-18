import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Maximize2,
  Crosshair,
  RotateCcw,
  Volume2,
  VolumeX,
  AlertTriangle,
  Ruler,
  Camera,
  Expand,
} from 'lucide-react';
import { audioController, AudioScalingMode } from '../lib/audioEngine';
import {
  exportCanvasesToWhitePng,
  LabTheme,
  resolveTraceColor,
} from '../lib/exportUtils';

export interface SignalTrace {
  label: string;
  data: number[];
  color: string;
  lineWidth?: number;
  dashed?: boolean;
  stepped?: boolean;
  opacity?: number;
  showDiscreteStems?: boolean;
}

export interface ChartMetricItem {
  label: string;
  value: string;
}

interface ChartCardProps {
  chartId?: string;
  title: string;
  subtitle?: string;
  timeData: number[];
  traces: SignalTrace[];
  xAxisUnit?: string;
  yAxisUnit?: string;
  isCorrelationLag?: boolean;
  metrics?: ChartMetricItem[];
  defaultScrolling?: boolean;
  resetKey?: number;
  height?: number;
  theme?: LabTheme;
  audioSignal?: number[];
  audioSamplingRate?: number;
  warningBanner?: string | null;
  extraHeaderControls?: React.ReactNode;
  onOpenFullscreen?: () => void;
  isFullscreenView?: boolean;
  children?: React.ReactNode;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  chartId,
  title,
  subtitle,
  timeData,
  traces,
  xAxisUnit = 's',
  yAxisUnit = 'V',
  isCorrelationLag = false,
  metrics = [],
  defaultScrolling = false,
  resetKey = 0,
  height = 250,
  theme = 'dark',
  audioSignal,
  audioSamplingRate = 500,
  warningBanner = null,
  extraHeaderControls,
  onOpenFullscreen,
  isFullscreenView = false,
  children,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offsetRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState<boolean>(defaultScrolling);
  const [fullWindow, setFullWindow] = useState<boolean>(true);
  const [scrollOffset, setScrollOffset] = useState<number>(0);
  const [audioScaling, setAudioScaling] = useState<AudioScalingMode>(
    audioSamplingRate >= 2000 ? 'realtime' : 'audible_x50'
  );
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);

  // Automatically switch to Real-Time 1x for wideband speech (Fs >= 2000 Hz) and Carrier x50 for sub-audible waves
  useEffect(() => {
    setAudioScaling(audioSamplingRate >= 2000 ? 'realtime' : 'audible_x50');
  }, [audioSamplingRate >= 2000]);

  // Dual Measurement Cursors (Cursor A & Cursor B in normalized [0, 1] plot X coordinates)
  const [cursorsEnabled, setCursorsEnabled] = useState<boolean>(false);
  const [cursorAFrac, setCursorAFrac] = useState<number>(0.22);
  const [cursorBFrac, setCursorBFrac] = useState<number>(0.58);
  const draggingCursorRef = useRef<'A' | 'B' | null>(null);

  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    timeVal: number;
    traceVals: { label: string; val: number; color: string }[];
  } | null>(null);

  const isLight = theme === 'light';

  // Subscribe to Web Audio API playback status
  useEffect(() => {
    if (!chartId) return;
    return audioController.subscribe((snap) => {
      setIsAudioPlaying(snap.activeId === chartId);
    });
  }, [chartId]);

  // Smooth live audio buffer update when Continuous Loop is enabled and signal changes
  useEffect(() => {
    if (!chartId || !isAudioPlaying || !audioSignal || audioSignal.length < 4) return;
    audioController.updateLiveSignal(
      chartId,
      audioSignal,
      audioSamplingRate,
      audioScaling,
      title
    );
  }, [chartId, isAudioPlaying, audioSignal, audioSamplingRate, audioScaling, title]);

  // Reset sweep offset strictly to 0.00s whenever global resetKey increments
  useEffect(() => {
    offsetRef.current = 0;
    setScrollOffset(0);
    setIsPlaying(false);
    setFullWindow(true);
  }, [resetKey]);

  // Smooth 60fps time-scrolling animation loop; reset to 0.00s when paused/stopped
  useEffect(() => {
    if (!isPlaying || isCorrelationLag) {
      offsetRef.current = 0;
      setScrollOffset(0);
      return;
    }

    let animId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      offsetRef.current = (offsetRef.current + dt * 0.35) % 1;
      setScrollOffset(offsetRef.current);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, isCorrelationLag]);

  // Reusable core renderer so both live screen canvas and White-BG 2x PNG export share exact math
  const renderOscilloscope = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      canvasHeight: number,
      renderLight: boolean,
      includeInteractiveOverlays: boolean
    ) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, canvasHeight);

      const padLeft = renderLight ? 56 : 48;
      const padRight = 18;
      const padTop = 18;
      const padBottom = renderLight ? 32 : 28;
      const plotW = Math.max(10, width - padLeft - padRight);
      const plotH = Math.max(10, canvasHeight - padTop - padBottom);

      const totalSamples = timeData.length;
      if (totalSamples < 2 || traces.length === 0) return;

      // Always start strictly at index 0 (t = 0.00s) unless actively sweeping
      const windowFraction = fullWindow || isCorrelationLag ? 1.0 : 0.45;
      const visibleCount = Math.max(2, Math.floor(totalSamples * windowFraction));
      const startIdx =
        !isPlaying || fullWindow || isCorrelationLag
          ? 0
          : Math.floor(scrollOffset * Math.max(0, totalSamples - visibleCount));

      // Compute Y-axis bounds across all traces
      let yMin = Infinity;
      let yMax = -Infinity;
      for (const trace of traces) {
        for (let i = 0; i < trace.data.length; i++) {
          const v = trace.data[i];
          if (Number.isFinite(v)) {
            if (v < yMin) yMin = v;
            if (v > yMax) yMax = v;
          }
        }
      }

      if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
        yMin = -1;
        yMax = 1;
      }

      const absBound = Math.max(Math.abs(yMin), Math.abs(yMax), 0.1);
      const yBound = absBound * 1.18;
      const minY = isCorrelationLag ? -1.05 : -yBound;
      const maxY = isCorrelationLag ? 1.05 : yBound;

      const mapX = (sampleIndexOffset: number) =>
        padLeft + (sampleIndexOffset / Math.max(1, visibleCount - 1)) * plotW;
      const mapY = (val: number) =>
        padTop + plotH - ((val - minY) / (maxY - minY || 1)) * plotH;

      // Graticule Grid (crisp dark gridlines in Projector Light mode)
      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.14)'
        : 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;

      const axisFont = renderLight
        ? '600 12px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      const axisTextColor = renderLight ? '#1e293b' : '#64748b';

      const hDivs = 4;
      for (let r = 0; r <= hDivs; r++) {
        const y = padTop + (r / hDivs) * plotH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        const labelVal = maxY - (r / hDivs) * (maxY - minY);
        ctx.fillStyle = axisTextColor;
        ctx.font = axisFont;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelVal.toFixed(2), padLeft - 7, y);
      }

      const vDivs = 8;
      for (let c = 0; c <= vDivs; c++) {
        const x = padLeft + (c / vDivs) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();

        const sampleIdx =
          c === 0 && startIdx === 0
            ? 0
            : Math.min(
                totalSamples - 1,
                (startIdx + Math.round((c / vDivs) * (visibleCount - 1))) % totalSamples
              );
        const tVal =
          c === 0 && startIdx === 0 && !isCorrelationLag ? 0 : timeData[sampleIdx] ?? 0;
        ctx.fillStyle = axisTextColor;
        ctx.font = axisFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `${isCorrelationLag ? tVal.toFixed(0) : tVal.toFixed(2)}${xAxisUnit}`,
          x,
          padTop + plotH + 7
        );
      }

      // Zero baseline highlight
      const zeroY = mapY(0);
      if (minY < 0 && maxY > 0) {
        ctx.strokeStyle = renderLight
          ? 'rgba(15, 23, 42, 0.35)'
          : 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = renderLight ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, zeroY);
        ctx.lineTo(padLeft + plotW, zeroY);
        ctx.stroke();
      }

      // Center lag k = 0 vertical line for cross-correlation
      if (isCorrelationLag) {
        const midX = padLeft + plotW / 2;
        ctx.strokeStyle = renderLight
          ? 'rgba(4, 120, 87, 0.45)'
          : 'rgba(16, 185, 129, 0.28)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(midX, padTop);
        ctx.lineTo(midX, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Clip and draw signal traces
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();

      for (const trace of traces) {
        if (!trace.data || trace.data.length === 0) continue;

        ctx.save();
        ctx.strokeStyle = resolveTraceColor(trace.color, renderLight);
        // Projector Light Mode boosts bold waveform stroke width to ~2.75px for back-of-hall visibility
        const baseWidth = trace.lineWidth ?? 2;
        ctx.lineWidth = renderLight
          ? trace.dashed
            ? Math.max(1.8, baseWidth + 0.4)
            : Math.max(2.75, baseWidth + 0.75)
          : baseWidth;
        ctx.globalAlpha = trace.opacity ?? 1;

        if (trace.dashed) {
          ctx.setLineDash([6, 4]);
        } else {
          ctx.setLineDash([]);
        }

        ctx.beginPath();
        const dataLen = trace.data.length;

        // Performance Guard (60fps DAW-style Min/Max Envelope Bucket Decimation):
        // When rendering high-rate audio (> 4,000 samples, e.g., 32,000 samples at 16 kHz),
        // bucket samples per pixel column and stroke vertical min-to-max peaks for crisp zero-lag display.
        if (visibleCount > 4000 && !trace.stepped) {
          const numBuckets = Math.max(100, Math.floor(plotW));
          const samplesPerBucket = visibleCount / numBuckets;
          for (let px = 0; px < numBuckets; px++) {
            const bStart = Math.floor(px * samplesPerBucket);
            const bEnd = Math.min(
              visibleCount,
              Math.max(bStart + 1, Math.floor((px + 1) * samplesPerBucket))
            );
            let bMin = Infinity;
            let bMax = -Infinity;
            for (let s = bStart; s < bEnd; s++) {
              const v = trace.data[(startIdx + s) % dataLen];
              if (v < bMin) bMin = v;
              if (v > bMax) bMax = v;
            }
            const x = padLeft + (px / Math.max(1, numBuckets - 1)) * plotW;
            const yTop = mapY(bMax);
            const yBot = mapY(bMin);
            if (px === 0) {
              ctx.moveTo(x, yTop);
            } else {
              ctx.lineTo(x, yTop);
            }
            ctx.lineTo(x, yBot);
          }
        } else {
          for (let i = 0; i < visibleCount; i++) {
            const idx = (startIdx + i) % dataLen;
            const val = trace.data[idx];
            const x = mapX(i);
            const y = mapY(val);

            if (i === 0) {
              ctx.moveTo(x, y);
            } else if (trace.stepped) {
              const prevY = mapY(trace.data[(startIdx + i - 1) % dataLen]);
              ctx.lineTo(x, prevY);
              ctx.lineTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
        }
        ctx.stroke();

        // Discrete Sample Stems & Dots (Nyquist check)
        if (trace.showDiscreteStems) {
          ctx.setLineDash([]);
          const maxStemsToDraw = 90;
          const stride = Math.max(1, Math.floor(visibleCount / maxStemsToDraw));
          for (let i = 0; i < visibleCount; i += stride) {
            const idx = (startIdx + i) % trace.data.length;
            const val = trace.data[idx];
            const x = mapX(i);
            const y = mapY(val);

            ctx.strokeStyle = renderLight
              ? 'rgba(3, 105, 161, 0.75)'
              : 'rgba(56, 189, 248, 0.55)';
            ctx.lineWidth = renderLight ? 1.6 : 1.2;
            ctx.beginPath();
            ctx.moveTo(x, zeroY);
            ctx.lineTo(x, y);
            ctx.stroke();

            ctx.fillStyle = renderLight ? '#0369a1' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(x, y, renderLight ? 3.5 : 2.8, 0, 2 * Math.PI);
            ctx.fill();
          }
        }

        ctx.restore();
      }

      // Draw Interactive Dual Cursors (A & B)
      if (includeInteractiveOverlays && cursorsEnabled) {
        const primaryTrace = traces[traces.length - 1]?.data ?? traces[0].data;
        const drawCursor = (frac: number, tag: 'A' | 'B', color: string) => {
          const cx = padLeft + frac * plotW;
          const offsetIdx = Math.min(
            visibleCount - 1,
            Math.max(0, Math.round(frac * (visibleCount - 1)))
          );
          const actualIdx = (startIdx + offsetIdx) % totalSamples;
          const val = primaryTrace[actualIdx] ?? 0;
          const cy = mapY(val);

          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(cx, padTop);
          ctx.lineTo(cx, padTop + plotH);
          ctx.stroke();
          ctx.setLineDash([]);

          // Intersection dot on primary trace
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(cx, cy, 4.5, 0, 2 * Math.PI);
          ctx.fill();

          // Top draggable handle badge
          ctx.fillStyle = color;
          ctx.fillRect(cx - 10, padTop + 2, 20, 16);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tag, cx, padTop + 10);
          ctx.restore();
        };

        drawCursor(cursorAFrac, 'A', renderLight ? '#0284c7' : '#38bdf8');
        drawCursor(cursorBFrac, 'B', renderLight ? '#d97706' : '#f59e0b');
      }

      // Crosshair hover probe
      if (includeInteractiveOverlays && hoverInfo && !draggingCursorRef.current) {
        ctx.strokeStyle = renderLight
          ? 'rgba(4, 120, 87, 0.55)'
          : 'rgba(16, 185, 129, 0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hoverInfo.x, padTop);
        ctx.lineTo(hoverInfo.x, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    },
    [
      timeData,
      traces,
      fullWindow,
      isCorrelationLag,
      isPlaying,
      scrollOffset,
      xAxisUnit,
      cursorsEnabled,
      cursorAFrac,
      cursorBFrac,
      hoverInfo,
    ]
  );

  // Draw live HTML5 Canvas with crisp devicePixelRatio scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 640;
    const canvasHeight = height;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(canvasHeight * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(canvasHeight * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    renderOscilloscope(ctx, width, canvasHeight, isLight, true);
    ctx.restore();
  }, [renderOscilloscope, height, isLight]);

  // Compute live Cursor A & B metrics for the HUD
  const cursorMetrics = (() => {
    if (!cursorsEnabled || timeData.length < 2 || traces.length === 0) return null;
    const totalSamples = timeData.length;
    const windowFraction = fullWindow || isCorrelationLag ? 1.0 : 0.45;
    const visibleCount = Math.max(2, Math.floor(totalSamples * windowFraction));
    const startIdx =
      !isPlaying || fullWindow || isCorrelationLag
        ? 0
        : Math.floor(scrollOffset * Math.max(0, totalSamples - visibleCount));

    const idxA =
      (startIdx + Math.min(visibleCount - 1, Math.max(0, Math.round(cursorAFrac * (visibleCount - 1))))) %
      totalSamples;
    const idxB =
      (startIdx + Math.min(visibleCount - 1, Math.max(0, Math.round(cursorBFrac * (visibleCount - 1))))) %
      totalSamples;

    const primaryData = traces[traces.length - 1]?.data ?? traces[0].data;
    const tA = timeData[idxA] ?? 0;
    const tB = timeData[idxB] ?? 0;
    const vA = primaryData[idxA] ?? 0;
    const vB = primaryData[idxB] ?? 0;

    const deltaT = Math.abs(tB - tA);
    const deltaTMs = isCorrelationLag ? deltaT : deltaT * 1000;
    const deltaTSec = isCorrelationLag ? deltaT / 1000 : deltaT;
    const equivFreqHz = deltaTSec > 1e-6 ? 1 / deltaTSec : 0;
    const deltaV = vB - vA;

    return { tA, tB, deltaTMs, equivFreqHz, vA, vB, deltaV };
  })();

  const getPlotFracFromEvent = (e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const padLeft = isLight ? 56 : 48;
    const padRight = 18;
    const plotW = Math.max(10, rect.width - padLeft - padRight);
    const frac = Math.min(1, Math.max(0, (mouseX - padLeft) / plotW));
    return { frac, mouseX, mouseY: e.clientY - rect.top, padLeft, plotW };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!cursorsEnabled) return;
    const info = getPlotFracFromEvent(e);
    if (!info) return;
    const distA = Math.abs(info.frac - cursorAFrac);
    const distB = Math.abs(info.frac - cursorBFrac);
    if (distA <= distB && distA < 0.08) {
      draggingCursorRef.current = 'A';
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (distB < 0.08) {
      draggingCursorRef.current = 'B';
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      // Snap closest cursor to click location for fast lecture measurement
      if (distA <= distB) {
        setCursorAFrac(info.frac);
        draggingCursorRef.current = 'A';
      } else {
        setCursorBFrac(info.frac);
        draggingCursorRef.current = 'B';
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const info = getPlotFracFromEvent(e);
    if (!info || timeData.length < 2) return;

    if (draggingCursorRef.current === 'A') {
      setCursorAFrac(info.frac);
      return;
    }
    if (draggingCursorRef.current === 'B') {
      setCursorBFrac(info.frac);
      return;
    }

    if (info.mouseX < info.padLeft || info.mouseX > info.padLeft + info.plotW) {
      setHoverInfo(null);
      return;
    }

    const totalSamples = timeData.length;
    const windowFraction = fullWindow || isCorrelationLag ? 1.0 : 0.45;
    const visibleCount = Math.max(2, Math.floor(totalSamples * windowFraction));
    const startIdx =
      !isPlaying || fullWindow || isCorrelationLag
        ? 0
        : Math.floor(scrollOffset * Math.max(0, totalSamples - visibleCount));

    const offsetIdx = Math.min(
      visibleCount - 1,
      Math.max(0, Math.round(info.frac * (visibleCount - 1)))
    );
    const actualIdx = (startIdx + offsetIdx) % totalSamples;

    const traceVals = traces.map((t) => ({
      label: t.label,
      val: t.data[actualIdx] ?? 0,
      color: resolveTraceColor(t.color, isLight),
    }));

    setHoverInfo({
      x: info.mouseX,
      y: info.mouseY,
      timeVal: timeData[actualIdx] ?? 0,
      traceVals,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingCursorRef.current) {
      draggingCursorRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleResetView = () => {
    offsetRef.current = 0;
    setScrollOffset(0);
    setIsPlaying(false);
    setFullWindow(true);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    exportCanvasesToWhitePng({
      title,
      subtitle,
      filename: chartId || title,
      legendItems: traces.map((t) => ({
        label: t.label,
        color: t.color,
        dashed: t.dashed,
      })),
      panels: [
        {
          canvas,
          height: 300,
          drawForWhiteBg: (ctx, w, h) => {
            renderOscilloscope(ctx, w, h, true, false);
          },
        },
      ],
    });
  };

  return (
    <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-3 shadow-xs dark:shadow-none transition-colors">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Oscilloscope Toolbar, Audio Synthesizer, Cursors, PNG & Fullscreen */}
        <div className="flex flex-wrap items-center gap-2">
          {extraHeaderControls}

          {/* Trace Legend */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
            {traces.map((trace) => (
              <span
                key={trace.label}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span
                  className="inline-block w-3 h-0.5 rounded-full"
                  style={{
                    backgroundColor: resolveTraceColor(trace.color, isLight),
                    borderBottom: trace.dashed
                      ? `1.5px dashed ${resolveTraceColor(trace.color, isLight)}`
                      : undefined,
                  }}
                />
                <span>{trace.label}</span>
              </span>
            ))}
          </div>

          {/* Web Audio API Signal Synthesizer ("🔊 Listen (Audio)") */}
          {chartId && audioSignal && audioSignal.length > 0 && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-1">
              <button
                type="button"
                onClick={() =>
                  audioController.togglePlaySignal(
                    chartId,
                    audioSignal,
                    audioSamplingRate,
                    audioScaling,
                    title
                  )
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isAudioPlaying
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-amber-700 dark:text-amber-300 hover:bg-amber-500/15'
                }`}
                title="Synthesize and listen to this signal via Studio Web Audio Engine"
              >
                {isAudioPlaying ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{isAudioPlaying ? 'Stop Audio' : '🔊 Listen'}</span>
              </button>

              <select
                value={audioScaling}
                onChange={(e) => setAudioScaling(e.target.value as AudioScalingMode)}
                aria-label="Audio Pitch/Time Scaling"
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-700 dark:text-slate-300 focus:outline-none"
                title="Pitch/Time Scaling: Shift low frequencies into human hearing range (x50) or play at 1x Real-Time"
              >
                <option value="audible_x50">Carrier x50</option>
                <option value="realtime">Real-Time 1x</option>
              </select>
            </div>
          )}

          {/* Dual Measurement Cursors Toggle */}
          <button
            type="button"
            onClick={() => setCursorsEnabled((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              cursorsEnabled
                ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 border-sky-600 dark:border-sky-400 font-semibold'
                : 'bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-sky-500/50'
            }`}
            title="Toggle Dual Draggable Measurement Cursors (Cursor A & Cursor B)"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>📏 Cursors</span>
          </button>

          {/* Play/Pause, Full Window & Reset (t=0.00s) Controls */}
          {!isCorrelationLag && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-1">
              <button
                type="button"
                onClick={() => {
                  const nextPlay = !isPlaying;
                  setIsPlaying(nextPlay);
                  if (nextPlay && fullWindow) {
                    setFullWindow(false);
                  }
                  if (!nextPlay) {
                    offsetRef.current = 0;
                    setScrollOffset(0);
                  }
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isPlaying
                    ? 'bg-emerald-600/20 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Toggle Real-Time Oscilloscope Sweep"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Sweep'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextFull = !fullWindow;
                  setFullWindow(nextFull);
                  setIsPlaying(false);
                  offsetRef.current = 0;
                  setScrollOffset(0);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  fullWindow && !isPlaying
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs dark:shadow-none'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Static Full-Window View Starting at t = 0.00s"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full</span>
              </button>

              <button
                type="button"
                onClick={handleResetView}
                className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
                title="Reset Time Axis to t = 0.00s"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Slide-Ready White-BG 2x PNG Export */}
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            title="Save high-resolution 2x DPI PNG with crisp White Background for PowerPoint slides or exam papers"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>

          {/* Fullscreen Focus Modal Button */}
          {onOpenFullscreen && !isFullscreenView && (
            <button
              type="button"
              onClick={onOpenFullscreen}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
              title="Open Fullscreen Classroom Focus Mode"
            >
              <Expand className="w-3.5 h-3.5" />
              <span>Fullscreen</span>
            </button>
          )}
        </div>
      </div>

      {/* Warning Banner for Aliasing (Fs < 2*f0) or Over-Modulation (m > 1.0) */}
      {warningBanner && (
        <div className="bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 rounded-lg px-3.5 py-2 flex items-center gap-2 text-xs font-mono text-rose-800 dark:text-rose-300 font-medium">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{warningBanner}</span>
        </div>
      )}

      {/* Dual Cursor Live Measurement HUD */}
      {cursorsEnabled && cursorMetrics && (
        <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 rounded-lg px-3.5 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-sky-700 dark:text-sky-300">
              A: t={cursorMetrics.tA.toFixed(3)}{xAxisUnit}, V={cursorMetrics.vA.toFixed(3)}{yAxisUnit}
            </span>
            <span className="font-semibold text-amber-700 dark:text-amber-300">
              B: t={cursorMetrics.tB.toFixed(3)}{xAxisUnit}, V={cursorMetrics.vB.toFixed(3)}{yAxisUnit}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-slate-800 dark:text-slate-200">
            <span>
              Δt = <strong className="text-emerald-700 dark:text-emerald-400">{cursorMetrics.deltaTMs.toFixed(2)} ms</strong>
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>
              1/Δt = <strong className="text-sky-700 dark:text-sky-300">{cursorMetrics.equivFreqHz.toFixed(2)} Hz</strong>
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>
              ΔV = <strong className="text-purple-700 dark:text-purple-300">{cursorMetrics.deltaV >= 0 ? '+' : ''}{cursorMetrics.deltaV.toFixed(3)} {yAxisUnit}</strong>
            </span>
          </div>
        </div>
      )}

      {/* Inline unboxed telemetry metrics bar */}
      {metrics.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums border-y border-slate-200 dark:border-slate-800/80 py-1.5">
          {metrics.map((m, idx) => (
            <React.Fragment key={m.label}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
              )}
              <span>
                <span className="text-slate-500 dark:text-slate-500">{m.label}: </span>
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                  {m.value}
                </span>
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Oscilloscope Canvas Container */}
      <div className="relative rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800/90 bg-white dark:bg-slate-950">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            if (!draggingCursorRef.current) setHoverInfo(null);
          }}
          style={{ height: `${height}px` }}
          className={`w-full block touch-none ${
            cursorsEnabled ? 'cursor-ew-resize' : 'cursor-crosshair'
          }`}
        />

        {/* Hover Coordinate Readout HUD */}
        {hoverInfo && !draggingCursorRef.current && (
          <div className="pointer-events-none absolute top-2.5 right-3 bg-white/95 dark:bg-slate-950/90 border border-slate-300 dark:border-slate-800 rounded px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-800 dark:text-slate-200 shadow-xs flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <Crosshair className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              {isCorrelationLag ? 'τ' : 't'} = {hoverInfo.timeVal.toFixed(3)} {xAxisUnit}
            </span>
            {hoverInfo.traceVals.slice(0, 3).map((tv) => (
              <span key={tv.label} style={{ color: tv.color }} className="font-semibold">
                {tv.label}: {tv.val.toFixed(3)} {yAxisUnit}
              </span>
            ))}
          </div>
        )}
      </div>

      {children}
    </section>
  );
};
