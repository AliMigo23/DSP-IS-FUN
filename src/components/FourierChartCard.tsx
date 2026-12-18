import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Maximize2,
  Sparkles,
  RotateCcw,
  Volume2,
  VolumeX,
  Camera,
  Expand,
} from 'lucide-react';
import { FourierSynthesisResult, FourierTargetWave } from '../lib/signalProcessing';
import { audioController, AudioScalingMode } from '../lib/audioEngine';
import { exportCanvasesToWhitePng, LabTheme } from '../lib/exportUtils';

interface FourierChartCardProps {
  synthesis: FourierSynthesisResult;
  targetWave: FourierTargetWave;
  dutyCycle: number;
  activeHarmonicN: number;
  targetHarmonicsN: number;
  isAnimatingHarmonics: boolean;
  showIndividualHarmonics: boolean;
  samplingRate?: number;
  resetKey?: number;
  theme?: LabTheme;
  onToggleAnimateHarmonics: () => void;
  onResetHarmonics: () => void;
  onOpenFullscreen?: () => void;
  isFullscreenView?: boolean;
}

const HARMONIC_PALETTE_DARK = [
  'rgba(56, 189, 248, 0.42)',
  'rgba(168, 85, 247, 0.40)',
  'rgba(251, 191, 36, 0.40)',
  'rgba(244, 114, 182, 0.40)',
  'rgba(52, 211, 153, 0.55)',
];

const HARMONIC_PALETTE_LIGHT = [
  'rgba(2, 132, 199, 0.50)',
  'rgba(124, 58, 237, 0.48)',
  'rgba(217, 119, 6, 0.50)',
  'rgba(219, 39, 119, 0.48)',
  'rgba(5, 150, 105, 0.60)',
];

export const FourierChartCard: React.FC<FourierChartCardProps> = ({
  synthesis,
  targetWave,
  dutyCycle,
  activeHarmonicN,
  targetHarmonicsN,
  isAnimatingHarmonics,
  showIndividualHarmonics,
  samplingRate = 500,
  resetKey = 0,
  theme = 'dark',
  onToggleAnimateHarmonics,
  onResetHarmonics,
  onOpenFullscreen,
  isFullscreenView = false,
}) => {
  const timeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stemCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offsetRef = useRef<number>(0);

  const [isTimeScrolling, setIsTimeScrolling] = useState<boolean>(false);
  const [fullWindow, setFullWindow] = useState<boolean>(true);
  const [scrollOffset, setScrollOffset] = useState<number>(0);
  const [audioScaling, setAudioScaling] = useState<AudioScalingMode>('audible_x50');
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);

  const isLight = theme === 'light';

  useEffect(() => {
    return audioController.subscribe((snap) => {
      setIsAudioPlaying(snap.activeId === 'fourier-chart');
    });
  }, []);

  // Live audio update when harmonics N or target wave changes during continuous looping
  useEffect(() => {
    if (!isAudioPlaying) return;
    audioController.updateLiveSignal(
      'fourier-chart',
      synthesis.synthesizedSum,
      samplingRate,
      audioScaling,
      `Fourier Series (N=${activeHarmonicN})`
    );
  }, [
    isAudioPlaying,
    synthesis.synthesizedSum,
    samplingRate,
    audioScaling,
    activeHarmonicN,
  ]);

  // Reset time offset strictly to 0.00s when global resetKey changes
  useEffect(() => {
    offsetRef.current = 0;
    setScrollOffset(0);
    setIsTimeScrolling(false);
    setFullWindow(true);
  }, [resetKey]);

  // Smooth time-scrolling animation loop; reset to 0.00s whenever paused/stopped
  useEffect(() => {
    if (!isTimeScrolling) {
      offsetRef.current = 0;
      setScrollOffset(0);
      return;
    }
    let animId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      offsetRef.current = (offsetRef.current + dt * 0.3) % 1;
      setScrollOffset(offsetRef.current);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isTimeScrolling]);

  const drawTimeDomain = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, renderLight: boolean) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, height);

      const padLeft = renderLight ? 54 : 48;
      const padRight = 18;
      const padTop = 18;
      const padBottom = renderLight ? 32 : 28;
      const plotW = Math.max(10, width - padLeft - padRight);
      const plotH = Math.max(10, height - padTop - padBottom);

      const { time, idealWave, synthesizedSum, harmonicWaves } = synthesis;
      const totalSamples = time.length;
      if (totalSamples < 2) return;

      const windowFraction = fullWindow ? 1.0 : 0.5;
      const visibleCount = Math.max(10, Math.floor(totalSamples * windowFraction));
      const startIdx =
        !isTimeScrolling || fullWindow
          ? 0
          : Math.floor(scrollOffset * Math.max(0, totalSamples - visibleCount));

      let maxAbs = 1.0;
      for (let i = 0; i < totalSamples; i++) {
        const v1 = Math.abs(idealWave[i] ?? 0);
        const v2 = Math.abs(synthesizedSum[i] ?? 0);
        if (v1 > maxAbs) maxAbs = v1;
        if (v2 > maxAbs) maxAbs = v2;
      }
      const yBound = maxAbs * 1.22;
      const minY = -yBound;
      const maxY = yBound;

      const mapX = (i: number) =>
        padLeft + (i / Math.max(1, visibleCount - 1)) * plotW;
      const mapY = (val: number) =>
        padTop + plotH - ((val - minY) / (maxY - minY || 1)) * plotH;

      const axisFont = renderLight
        ? '600 12px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      const axisText = renderLight ? '#1e293b' : '#64748b';

      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.14)'
        : 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;
      const hDivs = 4;
      for (let r = 0; r <= hDivs; r++) {
        const y = padTop + (r / hDivs) * plotH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        const labelVal = maxY - (r / hDivs) * (maxY - minY);
        ctx.fillStyle = axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelVal.toFixed(2), padLeft - 6, y);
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
            : (startIdx + Math.round((c / vDivs) * (visibleCount - 1))) % totalSamples;
        const tVal = c === 0 && startIdx === 0 ? 0 : time[sampleIdx] ?? 0;
        ctx.fillStyle = axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`${tVal.toFixed(2)}s`, x, padTop + plotH + 6);
      }

      const zeroY = mapY(0);
      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.35)'
        : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = renderLight ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, zeroY);
      ctx.lineTo(padLeft + plotW, zeroY);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();

      const palette = renderLight ? HARMONIC_PALETTE_LIGHT : HARMONIC_PALETTE_DARK;
      if (showIndividualHarmonics) {
        harmonicWaves.forEach((hWave, idx) => {
          ctx.save();
          const isNth = hWave.n === activeHarmonicN;
          ctx.strokeStyle = isNth
            ? renderLight
              ? 'rgba(2, 132, 199, 0.85)'
              : 'rgba(56, 189, 248, 0.65)'
            : palette[idx % palette.length];
          ctx.lineWidth = isNth ? (renderLight ? 2.1 : 1.6) : renderLight ? 1.5 : 1.15;
          ctx.beginPath();
          for (let i = 0; i < visibleCount; i++) {
            const sampleIdx = (startIdx + i) % totalSamples;
            const x = mapX(i);
            const y = mapY(hWave.values[sampleIdx]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        });
      }

      // Layer 1: Ideal target wave (dashed)
      ctx.save();
      ctx.strokeStyle = renderLight
        ? 'rgba(51, 65, 85, 0.72)'
        : 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = renderLight ? 2.1 : 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (let i = 0; i < visibleCount; i++) {
        const sampleIdx = (startIdx + i) % totalSamples;
        const x = mapX(i);
        const y = mapY(idealWave[sampleIdx]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Layer 3: Bold Fourier partial sum x_N(t)
      ctx.save();
      ctx.strokeStyle = renderLight ? '#047857' : '#10b981';
      ctx.lineWidth = renderLight ? 2.85 : 2.4;
      if (!renderLight) {
        ctx.shadowColor = 'rgba(16, 185, 129, 0.35)';
        ctx.shadowBlur = 6;
      }
      ctx.beginPath();
      for (let i = 0; i < visibleCount; i++) {
        const sampleIdx = (startIdx + i) % totalSamples;
        const x = mapX(i);
        const y = mapY(synthesizedSum[sampleIdx]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    },
    [synthesis, fullWindow, isTimeScrolling, scrollOffset, showIndividualHarmonics, activeHarmonicN]
  );

  const drawMagnitudeStem = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, renderLight: boolean) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, height);

      const padLeft = renderLight ? 52 : 48;
      const padRight = 18;
      const padTop = 18;
      const padBottom = renderLight ? 30 : 28;
      const plotW = Math.max(10, width - padLeft - padRight);
      const plotH = Math.max(10, height - padTop - padBottom);

      const { a0, coefficients } = synthesis;
      const maxHarmonicShown = Math.max(10, coefficients.length);

      let maxMag = Math.abs(a0);
      for (const c of coefficients) {
        if (c.magnitude > maxMag) maxMag = c.magnitude;
      }
      maxMag = Math.max(0.1, maxMag * 1.15);

      const axisFont = renderLight
        ? '600 11px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      const axisText = renderLight ? '#1e293b' : '#64748b';

      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.14)'
        : 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;
      for (let r = 0; r <= 2; r++) {
        const y = padTop + (r / 2) * plotH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        const val = maxMag * (1 - r / 2);
        ctx.fillStyle = axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(val.toFixed(2), padLeft - 6, y);
      }

      const baseY = padTop + plotH;
      const totalStems = maxHarmonicShown + 1;
      for (let idx = 0; idx < totalStems; idx++) {
        const n = idx;
        const mag = n === 0 ? Math.abs(a0) : coefficients[n - 1]?.magnitude ?? 0;
        const x = padLeft + (idx / Math.max(1, totalStems - 1)) * plotW;
        const y = baseY - (mag / maxMag) * plotH;

        const isCurrentN = n === activeHarmonicN;
        const stemColor =
          n === 0
            ? renderLight
              ? '#b45309'
              : '#f59e0b'
            : isCurrentN
            ? renderLight
              ? '#0284c7'
              : '#38bdf8'
            : renderLight
            ? '#047857'
            : '#10b981';

        ctx.strokeStyle = stemColor;
        ctx.lineWidth = isCurrentN ? 2.8 : renderLight ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = stemColor;
        ctx.beginPath();
        ctx.arc(x, y, isCurrentN ? 4.5 : renderLight ? 3.6 : 3, 0, 2 * Math.PI);
        ctx.fill();

        const step = totalStems > 25 ? 5 : totalStems > 14 ? 2 : 1;
        if (n === 0 || n % step === 0 || n === activeHarmonicN) {
          ctx.fillStyle = isCurrentN ? (renderLight ? '#0284c7' : '#38bdf8') : axisText;
          ctx.font = axisFont;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(n === 0 ? 'DC' : `${n}`, x, baseY + 6);
        }
      }
    },
    [synthesis, activeHarmonicN]
  );

  const drawPhaseStem = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, renderLight: boolean) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, height);

      const padLeft = renderLight ? 52 : 48;
      const padRight = 18;
      const padTop = 18;
      const padBottom = renderLight ? 30 : 28;
      const plotW = Math.max(10, width - padLeft - padRight);
      const plotH = Math.max(10, height - padTop - padBottom);

      const { a0PhaseDeg, coefficients } = synthesis;
      const maxHarmonicShown = Math.max(10, coefficients.length);

      const axisFont = renderLight
        ? '600 11px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      const axisText = renderLight ? '#1e293b' : '#64748b';

      const phaseLevels = [180, 90, 0, -90, -180];
      phaseLevels.forEach((deg) => {
        const ratio = (180 - deg) / 360;
        const y = padTop + ratio * plotH;

        ctx.strokeStyle =
          deg === 0
            ? renderLight
              ? 'rgba(15, 23, 42, 0.42)'
              : 'rgba(148, 163, 184, 0.32)'
            : renderLight
            ? 'rgba(15, 23, 42, 0.12)'
            : 'rgba(16, 185, 129, 0.08)';
        ctx.lineWidth = deg === 0 ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = deg === 0 ? (renderLight ? '#0f172a' : '#94a3b8') : axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${deg > 0 ? `+${deg}` : deg}°`, padLeft - 6, y);
      });

      const midY = padTop + plotH / 2;
      const totalStems = maxHarmonicShown + 1;
      for (let idx = 0; idx < totalStems; idx++) {
        const n = idx;
        const coeff = n > 0 ? coefficients[n - 1] : undefined;
        const phaseDeg =
          n === 0
            ? a0PhaseDeg
            : coeff && coeff.magnitude >= 1e-6
            ? coeff.phaseDeg
            : 0;

        const x = padLeft + (idx / Math.max(1, totalStems - 1)) * plotW;
        const clampedDeg = Math.max(-180, Math.min(180, phaseDeg));
        const y = midY - (clampedDeg / 180) * (plotH / 2);

        const isCurrentN = n === activeHarmonicN;
        const stemColor =
          n === 0
            ? renderLight
              ? '#b45309'
              : '#f59e0b'
            : isCurrentN
            ? renderLight
              ? '#0284c7'
              : '#38bdf8'
            : renderLight
            ? '#6d28d9'
            : '#a855f7';

        ctx.strokeStyle = stemColor;
        ctx.lineWidth = isCurrentN ? 2.8 : renderLight ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, midY);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.fillStyle = stemColor;
        ctx.beginPath();
        ctx.arc(x, y, isCurrentN ? 4.5 : renderLight ? 3.6 : 3, 0, 2 * Math.PI);
        ctx.fill();

        const step = totalStems > 25 ? 5 : totalStems > 14 ? 2 : 1;
        if (n === 0 || n % step === 0 || n === activeHarmonicN) {
          ctx.fillStyle = isCurrentN ? (renderLight ? '#0284c7' : '#38bdf8') : axisText;
          ctx.font = axisFont;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(n === 0 ? 'DC' : `${n}`, x, padTop + plotH + 6);
        }
      }
    },
    [synthesis, activeHarmonicN]
  );

  // 1. Render Time-Domain Canvas
  useEffect(() => {
    const canvas = timeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 640;
    const height = isFullscreenView ? 310 : 270;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawTimeDomain(ctx, width, height, isLight);
    ctx.restore();
  }, [drawTimeDomain, isLight, isFullscreenView]);

  // 2. Render Magnitude Stem Canvas
  useEffect(() => {
    const canvas = stemCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 400;
    const height = 180;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawMagnitudeStem(ctx, width, height, isLight);
    ctx.restore();
  }, [drawMagnitudeStem, isLight]);

  // 3. Render Phase Stem Canvas
  useEffect(() => {
    const canvas = phaseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 400;
    const height = 180;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawPhaseStem(ctx, width, height, isLight);
    ctx.restore();
  }, [drawPhaseStem, isLight]);

  const waveLabel =
    targetWave === 'square'
      ? 'Square Wave (50% Duty)'
      : targetWave === 'rectangular'
      ? `Rectangular Pulse (${dutyCycle}% Duty)`
      : targetWave === 'sawtooth'
      ? 'Sawtooth Wave'
      : 'Triangular Wave';

  const activeCoeff = synthesis.coefficients[activeHarmonicN - 1];

  const handleExportPng = () => {
    if (!timeCanvasRef.current || !stemCanvasRef.current || !phaseCanvasRef.current) return;
    exportCanvasesToWhitePng({
      title: `Fourier Series Harmonic Synthesis — ${waveLabel} (N = ${activeHarmonicN})`,
      subtitle: `${synthesis.formulaText} · DC a₀ = ${synthesis.a0.toFixed(3)} · Gibbs Overshoot = ${synthesis.peakOvershootPct.toFixed(1)}%`,
      filename: `fourier_${targetWave}_N${activeHarmonicN}`,
      legendItems: [
        { label: 'Ideal Target Wave', color: 'rgba(148, 163, 184, 0.7)', dashed: true },
        { label: `Partial Sum x_N(t) (N=${activeHarmonicN})`, color: '#10b981' },
        { label: 'Magnitude |C_n|', color: '#047857' },
        { label: 'Phase ∠C_n (deg)', color: '#a855f7' },
      ],
      columns: 1,
      panels: [
        {
          canvas: timeCanvasRef.current,
          panelTitle: 'Time-Domain Superposition & Gibbs Phenomenon Convergence (t = 0.00s)',
          height: 260,
          drawForWhiteBg: (ctx, w, h) => drawTimeDomain(ctx, w, h, true),
        },
        {
          canvas: stemCanvasRef.current,
          panelTitle: 'Harmonic Magnitude Spectrum |C_n|',
          height: 185,
          drawForWhiteBg: (ctx, w, h) => drawMagnitudeStem(ctx, w, h, true),
        },
        {
          canvas: phaseCanvasRef.current,
          panelTitle: 'Harmonic Phase Spectrum ∠C_n (Degrees)',
          height: 185,
          drawForWhiteBg: (ctx, w, h) => drawPhaseStem(ctx, w, h, true),
        },
      ],
    });
  };

  return (
    <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-emerald-500/25 rounded-xl p-5 flex flex-col gap-4 shadow-xs dark:shadow-none transition-colors">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            Fourier Series Harmonic Synthesis & Animation
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Target: {waveLabel} · Active Harmonics: N = {activeHarmonicN} of {targetHarmonicsN}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAnimateHarmonics}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isAnimatingHarmonics
                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold shadow-sm'
                : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isAnimatingHarmonics
                ? `Animating (N=${activeHarmonicN}/${targetHarmonicsN})`
                : 'Animate Build-up'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              offsetRef.current = 0;
              setScrollOffset(0);
              setIsTimeScrolling(false);
              setFullWindow(true);
              onResetHarmonics();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            title="Reset Harmonic Build-up to N=1 and Time Axis to t=0.00s"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Step N=1</span>
          </button>

          {/* Web Audio API Signal Synthesizer */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() =>
                audioController.togglePlaySignal(
                  'fourier-chart',
                  synthesis.synthesizedSum,
                  samplingRate,
                  audioScaling,
                  `Fourier Series (N=${activeHarmonicN})`
                )
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isAudioPlaying
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-amber-700 dark:text-amber-300 hover:bg-amber-500/15'
              }`}
              title="Listen to the synthesized Fourier Series partial sum x_N(t)"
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
              aria-label="Fourier Audio Pitch Scaling"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-[11px] font-mono text-slate-700 dark:text-slate-300 focus:outline-none"
            >
              <option value="audible_x50">Carrier x50</option>
              <option value="realtime">Real-Time 1x</option>
            </select>
          </div>

          {/* Time-scrolling Play/Pause & Full Window controls */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => {
                const next = !isTimeScrolling;
                setIsTimeScrolling(next);
                if (next && fullWindow) setFullWindow(false);
                if (!next) {
                  offsetRef.current = 0;
                  setScrollOffset(0);
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isTimeScrolling
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isTimeScrolling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isTimeScrolling ? 'Pause' : 'Sweep'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextFull = !fullWindow;
                setFullWindow(nextFull);
                setIsTimeScrolling(false);
                offsetRef.current = 0;
                setScrollOffset(0);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                fullWindow && !isTimeScrolling
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full</span>
            </button>
          </div>

          {/* Save PNG (White BG) */}
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            title="Save 2x DPI White-Background PNG for Lecture Slides"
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

      {/* Layer Legend & Quantitative Convergence Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-y border-slate-200 dark:border-slate-800/80 py-2">
        <div className="flex flex-wrap items-center gap-4 text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="inline-block w-3.5 h-0.5 border-b border-dashed border-slate-500 dark:border-slate-400" />
            <span>Ideal Target Wave</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="inline-block w-3.5 h-0.5 bg-sky-600 dark:bg-sky-400/70 rounded-full" />
            <span>Constituent Harmonics (n=1..{activeHarmonicN})</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="inline-block w-3.5 h-0.5 bg-emerald-700 dark:bg-emerald-400 rounded-full" />
            <span>Fourier Partial Sum x_N(t)</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-600 dark:text-slate-400">
          <span>
            DC a₀: <strong className="text-amber-700 dark:text-amber-300">{synthesis.a0.toFixed(3)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            RMS Error: <strong className="text-emerald-700 dark:text-emerald-300">{synthesis.rmsError.toFixed(4)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Gibbs Overshoot:{' '}
            <strong className="text-sky-700 dark:text-cyan-300">{synthesis.peakOvershootPct.toFixed(1)}%</strong>
          </span>
        </div>
      </div>

      {/* Preserved 3-Window Stacked Structure */}
      <div className="flex flex-col gap-4">
        {/* TOP ROW: Full-Width Time-Domain Superposition Canvas */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-300">
              Time-Domain Superposition & Gibbs Phenomenon Convergence
            </span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
              Active Harmonics N = {activeHarmonicN} · Left Edge t = 0.00s
            </span>
          </div>
          <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950">
            <canvas
              ref={timeCanvasRef}
              className={`w-full block ${isFullscreenView ? 'h-[310px]' : 'h-[270px]'}`}
            />
          </div>
        </div>

        {/* BOTTOM ROW: 2-Column Grid (Magnitude Spectrum |C_n| & Phase Spectrum ∠C_n) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left Column: Harmonic Magnitude Spectrum |C_n| */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-300">
                Harmonic Magnitude Spectrum |Cₙ|
              </span>
              <span className="font-mono tabular-nums text-sky-700 dark:text-sky-400 font-semibold">
                |C_{activeHarmonicN}| = {(activeCoeff?.magnitude ?? 0).toFixed(4)}
              </span>
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 flex-1 flex flex-col justify-between p-2.5">
              <canvas ref={stemCanvasRef} className="w-full block h-[180px]" />
              <div className="px-2 pt-2.5 mt-1 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums space-y-1">
                <div className="text-slate-800 dark:text-slate-300 font-semibold">
                  Active Harmonic n = {activeHarmonicN} Rectangular Coefficients:
                </div>
                <div className="flex items-center justify-between">
                  <span>a_{activeHarmonicN} (cos):</span>
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    {(activeCoeff?.an ?? 0).toFixed(4)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>b_{activeHarmonicN} (sin):</span>
                  <span className="text-sky-700 dark:text-cyan-300 font-semibold">
                    {(activeCoeff?.bn ?? 0).toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Harmonic Phase Spectrum ∠C_n (Degrees) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span className="font-medium text-slate-800 dark:text-slate-300">
                Harmonic Phase Spectrum ∠Cₙ (Degrees)
              </span>
              <span className="font-mono tabular-nums text-purple-700 dark:text-purple-300 font-semibold">
                ∠C_{activeHarmonicN} = {(activeCoeff?.phaseDeg ?? 0).toFixed(1)}°
              </span>
            </div>
            <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 flex-1 flex flex-col justify-between p-2.5">
              <canvas ref={phaseCanvasRef} className="w-full block h-[180px]" />
              <div className="px-2 pt-2.5 mt-1 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums space-y-1">
                <div className="text-slate-800 dark:text-slate-300 font-semibold">
                  Active Harmonic n = {activeHarmonicN} Polar Phase Readout:
                </div>
                <div className="flex items-center justify-between">
                  <span>∠C_{activeHarmonicN} (deg):</span>
                  <span className="text-purple-700 dark:text-purple-300 font-semibold">
                    {(activeCoeff?.phaseDeg ?? 0).toFixed(2)}°
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>∠C_{activeHarmonicN} (rad):</span>
                  <span className="text-sky-700 dark:text-sky-300 font-semibold">
                    {(activeCoeff?.phaseRad ?? 0).toFixed(4)} rad
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Undergraduate Educational Formula & Real-Time Coefficients Info Box */}
      <div className="bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tracking-wide">
            Trigonometric Fourier Series Expansion & Real-Time Coefficients
          </h4>
          <span className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            x_N(t) = a₀ + Σ [ aₙ cos(nω₀t) + bₙ sin(nω₀t) ] = a₀ + Σ |Cₙ| cos(nω₀t + ∠Cₙ)
          </span>
        </div>

        <div className="font-mono text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded px-3 py-2 overflow-x-auto">
          {synthesis.formulaText}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <th className="py-1.5 pr-4 font-semibold">Harmonic</th>
                <th className="py-1.5 px-3 font-semibold">Cosine Coeff (aₙ)</th>
                <th className="py-1.5 px-3 font-semibold">Sine Coeff (bₙ)</th>
                <th className="py-1.5 px-3 font-semibold">Magnitude |Cₙ|</th>
                <th className="py-1.5 px-3 font-semibold">Phase ∠Cₙ (°)</th>
                <th className="py-1.5 pl-3 font-semibold">Frequency (n·f₀)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 text-slate-800 dark:text-slate-300">
              <tr className="text-amber-700 dark:text-amber-300/90">
                <td className="py-1.5 pr-4">n = 0 (DC Offset a₀)</td>
                <td className="py-1.5 px-3">{synthesis.a0.toFixed(4)}</td>
                <td className="py-1.5 px-3">0.0000</td>
                <td className="py-1.5 px-3">{Math.abs(synthesis.a0).toFixed(4)}</td>
                <td className="py-1.5 px-3">{synthesis.a0PhaseDeg.toFixed(2)}°</td>
                <td className="py-1.5 pl-3">0.0 Hz</td>
              </tr>
              {synthesis.coefficients.slice(0, 6).map((c) => {
                const isCurrent = c.n === activeHarmonicN;
                return (
                  <tr
                    key={c.n}
                    className={
                      isCurrent
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 font-semibold'
                        : ''
                    }
                  >
                    <td className="py-1.5 pr-4">
                      n = {c.n} {isCurrent ? '(Active N)' : ''}
                    </td>
                    <td className="py-1.5 px-3">{c.an.toFixed(4)}</td>
                    <td className="py-1.5 px-3">{c.bn.toFixed(4)}</td>
                    <td className="py-1.5 px-3 text-emerald-700 dark:text-emerald-400">
                      {c.magnitude.toFixed(4)}
                    </td>
                    <td className="py-1.5 px-3 text-purple-700 dark:text-purple-300">
                      {c.phaseDeg.toFixed(2)}°
                    </td>
                    <td className="py-1.5 pl-3">Harmonic #{c.n}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
