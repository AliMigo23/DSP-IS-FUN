import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sliders,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Camera,
  Printer,
  Expand,
} from 'lucide-react';
import { FIRFilterParams, FilterDesignResult } from '../lib/signalProcessing';
import { exportCanvasesToWhitePng, LabTheme } from '../lib/exportUtils';

interface FilterDesignStudioCardProps {
  firParams: FIRFilterParams;
  onChangeFir: React.Dispatch<React.SetStateAction<FIRFilterParams>>;
  designResult: FilterDesignResult;
  samplingRate: number;
  theme?: LabTheme;
  onOpenFullscreen?: () => void;
  isFullscreenView?: boolean;
}

export const FilterDesignStudioCard: React.FC<FilterDesignStudioCardProps> = ({
  firParams,
  onChangeFir,
  designResult,
  samplingRate,
  theme = 'dark',
  onOpenFullscreen,
  isFullscreenView = false,
}) => {
  const impulseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bodeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const zPlaneCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [showStepResponse, setShowStepResponse] = useState<boolean>(false);
  const [showPhaseOverlay, setShowPhaseOverlay] = useState<boolean>(true);
  const [showFftOverlay, setShowFftOverlay] = useState<boolean>(true);

  const isLight = theme === 'light';

  // Panel A Renderer: Impulse Response h[n], Ideal hd[n], Window w[n], Step s[n]
  const drawImpulsePanel = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, renderLight: boolean) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, height);

      const padLeft = renderLight ? 48 : 42;
      const padRight = 14;
      const padTop = 16;
      const padBottom = renderLight ? 28 : 26;
      const plotW = Math.max(10, width - padLeft - padRight);
      const plotH = Math.max(10, height - padTop - padBottom);

      const { impulseResponse, desiredImpulseResponse, windowSequence, stepResponse } =
        designResult;
      const N = impulseResponse.length;
      if (N < 2) return;

      let maxAbs = 0.2;
      for (let n = 0; n < N; n++) {
        maxAbs = Math.max(
          maxAbs,
          Math.abs(impulseResponse[n]),
          Math.abs(desiredImpulseResponse[n]),
          firParams.activeTab === 'fir' ? Math.abs(windowSequence[n]) : 0,
          showStepResponse ? Math.abs(stepResponse[n]) : 0
        );
      }
      const yBound = maxAbs * 1.18;
      const minY = -yBound;
      const maxY = yBound;

      const mapX = (n: number) => padLeft + (n / Math.max(1, N - 1)) * plotW;
      const mapY = (val: number) =>
        padTop + plotH - ((val - minY) / (maxY - minY || 1)) * plotH;

      const axisFont = renderLight
        ? '600 11px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      const axisText = renderLight ? '#1e293b' : '#64748b';

      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.14)'
        : 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;
      for (let r = 0; r <= 4; r++) {
        const y = padTop + (r / 4) * plotH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        const labelVal = maxY - (r / 4) * (maxY - minY);
        ctx.fillStyle = axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelVal.toFixed(2), padLeft - 5, y);
      }

      const zeroY = mapY(0);
      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.35)'
        : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = renderLight ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, zeroY);
      ctx.lineTo(padLeft + plotW, zeroY);
      ctx.stroke();

      if (firParams.activeTab === 'fir') {
        ctx.save();
        ctx.strokeStyle = renderLight
          ? 'rgba(180, 83, 9, 0.78)'
          : 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = renderLight ? 2.0 : 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let n = 0; n < N; n++) {
          const x = mapX(n);
          const y = mapY(windowSequence[n] * maxAbs * 0.85);
          if (n === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = renderLight
          ? 'rgba(2, 132, 199, 0.72)'
          : 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = renderLight ? 1.8 : 1.2;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        for (let n = 0; n < N; n++) {
          const x = mapX(n);
          const y = mapY(desiredImpulseResponse[n]);
          if (n === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (showStepResponse) {
        ctx.save();
        ctx.strokeStyle = renderLight ? '#6d28d9' : '#a855f7';
        ctx.lineWidth = renderLight ? 2.4 : 1.6;
        ctx.beginPath();
        for (let n = 0; n < N; n++) {
          const x = mapX(n);
          const y = mapY(stepResponse[n]);
          if (n === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      const stemColor = renderLight ? '#047857' : '#10b981';
      for (let n = 0; n < N; n++) {
        const x = mapX(n);
        const y = mapY(impulseResponse[n]);

        ctx.strokeStyle = stemColor;
        ctx.lineWidth = N > 50 ? (renderLight ? 1.6 : 1.1) : renderLight ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(x, zeroY);
        ctx.lineTo(x, y);
        ctx.stroke();

        if (N <= 65) {
          ctx.fillStyle = stemColor;
          ctx.beginPath();
          ctx.arc(x, y, renderLight ? 3.1 : 2.4, 0, 2 * Math.PI);
          ctx.fill();
        }

        const stepLabel = N > 40 ? 10 : N > 20 ? 5 : 2;
        if (n === 0 || n % stepLabel === 0 || n === N - 1) {
          ctx.fillStyle = axisText;
          ctx.font = axisFont;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(`${n}`, x, padTop + plotH + 6);
        }
      }
    },
    [designResult, firParams.activeTab, showStepResponse]
  );

  // Panel B Renderer: Frequency Response Bode Plot & Signal FFT Spectrum
  const drawBodePanel = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, renderLight: boolean) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, height);

      const padLeft = renderLight ? 50 : 44;
      const padRight = 38;
      const padTop = 16;
      const padBottom = renderLight ? 28 : 26;
      const plotW = Math.max(10, width - padLeft - padRight);
      const plotH = Math.max(10, height - padTop - padBottom);

      const {
        freqHz,
        magResponseDb,
        phaseResponseDeg,
        inputSpectrumMag,
        outputSpectrumMag,
      } = designResult;
      const bins = freqHz.length;
      if (bins < 2) return;

      const maxDb = 5;
      const minDb = -80;
      const mapX = (b: number) => padLeft + (b / (bins - 1)) * plotW;
      const mapYDb = (db: number) =>
        padTop +
        plotH -
        ((Math.max(minDb, Math.min(maxDb, db)) - minDb) / (maxDb - minDb)) * plotH;
      const mapYPhase = (deg: number) => padTop + plotH - ((deg + 180) / 360) * plotH;

      const axisFont = renderLight
        ? '600 11px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      const axisText = renderLight ? '#1e293b' : '#64748b';

      const dbTicks = [0, -20, -40, -60, -80];
      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.14)'
        : 'rgba(16, 185, 129, 0.08)';
      ctx.lineWidth = 1;
      for (const db of dbTicks) {
        const y = mapYDb(db);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${db}dB`, padLeft - 4, y);
      }

      if (showPhaseOverlay) {
        for (const deg of [180, 0, -180]) {
          const y = mapYPhase(deg);
          ctx.fillStyle = renderLight ? '#6d28d9' : 'rgba(168, 85, 247, 0.78)';
          ctx.font = renderLight
            ? '600 10px "JetBrains Mono", monospace'
            : '9px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${deg}°`, padLeft + plotW + 4, y);
        }
      }

      for (let c = 0; c <= 4; c++) {
        const x = padLeft + (c / 4) * plotW;
        ctx.strokeStyle = renderLight
          ? 'rgba(15, 23, 42, 0.14)'
          : 'rgba(16, 185, 129, 0.08)';
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();

        const fVal = (c / 4) * (samplingRate / 2);
        ctx.fillStyle = axisText;
        ctx.font = axisFont;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`${fVal.toFixed(0)}Hz`, x, padTop + plotH + 6);
      }

      if (showFftOverlay) {
        ctx.save();
        ctx.strokeStyle = renderLight
          ? 'rgba(3, 105, 161, 0.65)'
          : 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = renderLight ? 1.8 : 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        for (let b = 0; b < bins; b++) {
          const x = mapX(b);
          const y = padTop + plotH - inputSpectrumMag[b] * plotH * 0.88;
          if (b === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = renderLight
          ? 'rgba(4, 120, 87, 0.14)'
          : 'rgba(16, 185, 129, 0.14)';
        ctx.strokeStyle = renderLight
          ? 'rgba(4, 120, 87, 0.72)'
          : 'rgba(52, 211, 153, 0.65)';
        ctx.lineWidth = renderLight ? 1.8 : 1.3;
        ctx.beginPath();
        ctx.moveTo(mapX(0), padTop + plotH);
        for (let b = 0; b < bins; b++) {
          const x = mapX(b);
          const y = padTop + plotH - outputSpectrumMag[b] * plotH * 0.88;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(mapX(bins - 1), padTop + plotH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (showPhaseOverlay) {
        ctx.save();
        ctx.strokeStyle = renderLight
          ? 'rgba(109, 40, 217, 0.72)'
          : 'rgba(168, 85, 247, 0.65)';
        ctx.lineWidth = renderLight ? 1.9 : 1.3;
        ctx.beginPath();
        for (let b = 0; b < bins; b++) {
          const x = mapX(b);
          const y = mapYPhase(phaseResponseDeg[b]);
          if (b === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Bold Magnitude Response |H(e^jw)|
      ctx.save();
      ctx.strokeStyle = renderLight ? '#047857' : '#10b981';
      ctx.lineWidth = renderLight ? 2.8 : 2.2;
      ctx.beginPath();
      for (let b = 0; b < bins; b++) {
        const x = mapX(b);
        const y = mapYDb(magResponseDb[b]);
        if (b === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    },
    [designResult, samplingRate, showPhaseOverlay, showFftOverlay]
  );

  // Panel C Renderer: Complex Z-Plane Pole-Zero Map & Unit Circle
  const drawZPlanePanel = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, renderLight: boolean) => {
      ctx.fillStyle = renderLight ? '#ffffff' : '#040812';
      ctx.fillRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.37;

      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.25)'
        : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, cy);
      ctx.lineTo(width - 12, cy);
      ctx.moveTo(cx, 12);
      ctx.lineTo(cx, height - 12);
      ctx.stroke();

      ctx.strokeStyle = renderLight
        ? 'rgba(15, 23, 42, 0.12)'
        : 'rgba(16, 185, 129, 0.08)';
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.5, 0, 2 * Math.PI);
      ctx.stroke();

      // Unit Circle |z| = 1
      ctx.strokeStyle = renderLight
        ? 'rgba(4, 120, 87, 0.72)'
        : 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = renderLight ? 2.0 : 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = renderLight ? '#1e293b' : '#64748b';
      ctx.font = renderLight
        ? '600 11px "JetBrains Mono", monospace'
        : '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Re(z)', width - 42, cy - 6);
      ctx.fillText('Im(z)', cx + 5, 18);
      ctx.fillText('+1', cx + radius + 3, cy + 12);
      ctx.fillText('-1', cx - radius - 17, cy + 12);

      // Zeros ('o')
      for (const z of designResult.zeros) {
        const x = cx + z.re * radius;
        const y = cy - z.im * radius;
        if (x < 4 || x > width - 4 || y < 4 || y > height - 4) continue;

        ctx.strokeStyle = renderLight ? '#0369a1' : '#38bdf8';
        ctx.lineWidth = renderLight ? 2.2 : 1.8;
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, 2 * Math.PI);
        ctx.stroke();
      }

      // Poles ('x')
      for (const p of designResult.poles) {
        const x = cx + p.re * radius;
        const y = cy - p.im * radius;
        const d = 4.6;
        const mag = Math.sqrt(p.re * p.re + p.im * p.im);

        ctx.strokeStyle =
          mag >= 1.0
            ? renderLight
              ? '#be123c'
              : '#f43f5e'
            : renderLight
            ? '#b45309'
            : '#f59e0b';
        ctx.lineWidth = renderLight ? 2.5 : 2.0;
        ctx.beginPath();
        ctx.moveTo(x - d, y - d);
        ctx.lineTo(x + d, y + d);
        ctx.moveTo(x - d, y + d);
        ctx.lineTo(x + d, y - d);
        ctx.stroke();
      }
    },
    [designResult.zeros, designResult.poles]
  );

  // Live Canvas Effects
  useEffect(() => {
    const canvas = impulseCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 400;
    const height = isFullscreenView ? 260 : 210;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawImpulsePanel(ctx, width, height, isLight);
    ctx.restore();
  }, [drawImpulsePanel, isLight, isFullscreenView]);

  useEffect(() => {
    const canvas = bodeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 400;
    const height = isFullscreenView ? 260 : 210;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawBodePanel(ctx, width, height, isLight);
    ctx.restore();
  }, [drawBodePanel, isLight, isFullscreenView]);

  useEffect(() => {
    const canvas = zPlaneCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 300;
    const height = isFullscreenView ? 260 : 210;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawZPlanePanel(ctx, width, height, isLight);
    ctx.restore();
  }, [drawZPlanePanel, isLight, isFullscreenView]);

  const handleExportPng = () => {
    if (!impulseCanvasRef.current || !bodeCanvasRef.current || !zPlaneCanvasRef.current) return;
    const modeTitle =
      firParams.activeTab === 'fir'
        ? `FIR ${firParams.type.toUpperCase()} (${firParams.window.toUpperCase()}, N=${firParams.order})`
        : `IIR ${firParams.iirApprox.toUpperCase()} ${firParams.type.toUpperCase()} (${firParams.iirMethod.toUpperCase()}, N=${designResult.iirCalculatedOrder})`;

    exportCanvasesToWhitePng({
      title: `A. Nagoor Kani Digital Filter Design — ${modeTitle}`,
      subtitle: `Fs = ${samplingRate} Hz · ${designResult.isStable ? 'BIBO Stable' : 'Unstable'} · ${designResult.transferFunctionHz.slice(0, 95)}`,
      filename: `nagoor_kani_${firParams.activeTab}_${firParams.type}`,
      legendItems: [
        { label: 'h[n] / |H(e^jω)| (dB)', color: '#10b981' },
        { label: 'Phase ∠H(ω)', color: '#a855f7' },
        { label: 'Input |X(f)| / Zeros (o)', color: '#38bdf8', dashed: true },
        { label: 'Window w[n] / Poles (×)', color: '#f59e0b', dashed: true },
      ],
      columns: 3,
      panels: [
        {
          canvas: impulseCanvasRef.current,
          panelTitle: 'Panel A: Impulse h[n] & Window w[n]',
          height: 240,
          drawForWhiteBg: (ctx, w, h) => drawImpulsePanel(ctx, w, h, true),
        },
        {
          canvas: bodeCanvasRef.current,
          panelTitle: 'Panel B: Bode Magnitude (dB) & Signal FFT',
          height: 240,
          drawForWhiteBg: (ctx, w, h) => drawBodePanel(ctx, w, h, true),
        },
        {
          canvas: zPlaneCanvasRef.current,
          panelTitle: `Panel C: Z-Plane (${designResult.isStable ? 'BIBO Stable' : 'Unstable'})`,
          height: 240,
          drawForWhiteBg: (ctx, w, h) => drawZPlanePanel(ctx, w, h, true),
        },
      ],
    });
  };

  const handlePrintDesignSheet = () => {
    window.print();
  };

  return (
    <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-emerald-500/30 rounded-xl p-5 flex flex-col gap-4 shadow-xs dark:shadow-none transition-colors">
      {/* Studio Header & Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
              A. Nagoor Kani Digital Filter Design & Realization Studio
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Step-by-step analytical FIR (Window & Frequency Sampling) and IIR (Butterworth & Chebyshev) synthesis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Two Designer Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeFir((prev) => ({ ...prev, activeTab: 'fir' }))}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                firParams.activeTab === 'fir'
                  ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              FIR Design (Window / Freq)
            </button>
            <button
              type="button"
              onClick={() => onChangeFir((prev) => ({ ...prev, activeTab: 'iir' }))}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                firParams.activeTab === 'iir'
                  ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              IIR Design (Butterworth / Cheby)
            </button>
          </div>

          {/* Save PNG (White BG) */}
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            title="Save 3-Panel Filter Diagnostic Figure as 2x White-BG PNG"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>

          {/* Print Academic Design Sheet */}
          <button
            type="button"
            onClick={handlePrintDesignSheet}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
            title="Print or Save PDF of Formatted Nagoor Kani Filter Design Sheet"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>🖨️ Print Design Sheet</span>
          </button>

          {/* Fullscreen Button */}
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

      {/* 3-Panel Filter Diagnostic & Realization Visualizer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Panel A: Time-Domain Impulse & Step Response */}
        <div className="xl:col-span-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-300">
              Panel A: Impulse h[n] & Window w[n]
            </span>
            <button
              type="button"
              onClick={() => setShowStepResponse((prev) => !prev)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                showStepResponse
                  ? 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-500/40 font-semibold'
                  : 'bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {showStepResponse ? 'Step s[n]: ON' : '+ Step s[n]'}
            </button>
          </div>
          <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 flex-1 flex flex-col justify-between">
            <canvas
              ref={impulseCanvasRef}
              className={`w-full block ${isFullscreenView ? 'h-[260px]' : 'h-[210px]'}`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">● h[n] Stems</span>
              {firParams.activeTab === 'fir' && (
                <>
                  <span className="text-amber-700 dark:text-amber-400">-- w[n] Window</span>
                  <span className="text-sky-700 dark:text-sky-400">·· h_d[n] Ideal</span>
                </>
              )}
              {showStepResponse && (
                <span className="text-purple-700 dark:text-purple-300">— s[n] Step</span>
              )}
            </div>
          </div>
        </div>

        {/* Panel B: Frequency Response Bode Plot & FFT Spectrum */}
        <div className="xl:col-span-5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-300">
              Panel B: Bode |H(e^jω)| (dB) & Signal FFT
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowFftOverlay((p) => !p)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                  showFftOverlay
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 font-semibold'
                    : 'bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                FFT |X(f)|/|Y(f)|
              </button>
              <button
                type="button"
                onClick={() => setShowPhaseOverlay((p) => !p)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                  showPhaseOverlay
                    ? 'bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-500/40 font-semibold'
                    : 'bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                ∠H(e^jω)
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 flex-1 flex flex-col justify-between">
            <canvas
              ref={bodeCanvasRef}
              className={`w-full block ${isFullscreenView ? 'h-[260px]' : 'h-[210px]'}`}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">— |H(e^jω)| dB</span>
              {showPhaseOverlay && (
                <span className="text-purple-700 dark:text-purple-300">— Phase ∠H(ω)</span>
              )}
              {showFftOverlay && (
                <>
                  <span className="text-sky-700 dark:text-sky-400">-- Input |X(f)|</span>
                  <span className="text-emerald-700 dark:text-emerald-300">■ Output |Y(f)|</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Panel C: Z-Plane Pole-Zero Map & Stability */}
        <div className="xl:col-span-3 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-300">
              Panel C: Complex Z-Plane
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">|z| = 1</span>
          </div>
          <div className="rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 flex-1 flex flex-col justify-between">
            <canvas
              ref={zPlaneCanvasRef}
              className={`w-full block ${isFullscreenView ? 'h-[260px]' : 'h-[210px]'}`}
            />
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono">
              {designResult.isStable ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>BIBO Stable (|p| ≤ {designResult.maxPoleRadius.toFixed(2)})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Unstable (|p| = {designResult.maxPoleRadius.toFixed(2)})</span>
                </span>
              )}
              <span className="text-slate-600 dark:text-slate-400">
                o:{designResult.zeros.length} ×:{designResult.poles.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Step-by-Step Mathematical Design Panel (A. Nagoor Kani Textbook Methodology) */}
      <div className="bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h4 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tracking-wide">
              {firParams.activeTab === 'fir'
                ? `Step-by-Step FIR Filter Synthesis (${
                    firParams.designMethod === 'window'
                      ? `${firParams.window.toUpperCase()} Window Method`
                      : 'Frequency Sampling Method'
                  })`
                : `Step-by-Step IIR Filter Synthesis (${firParams.iirApprox.toUpperCase()} via ${
                    firParams.iirMethod === 'blt'
                      ? 'Bilinear Transformation (BLT)'
                      : 'Impulse Invariance'
                  })`}
            </h4>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Fs = {samplingRate} Hz ·{' '}
            {firParams.activeTab === 'fir'
              ? `Length N = ${firParams.order} (α = ${designResult.alphaCenter})`
              : `Calculated Order N = ${designResult.iirCalculatedOrder}`}
          </span>
        </div>

        {/* Steps 1, 2, 3 Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded p-3 space-y-1">
            <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Step 1: Digital & Pre-Warped Frequencies
            </div>
            {firParams.activeTab === 'fir' ? (
              <>
                <div className="text-slate-700 dark:text-slate-300">
                  ω_c1 = 2π·f_c1 / Fs ={' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {designResult.omegaC1Rad.toFixed(4)} rad/sample
                  </strong>
                </div>
                {(firParams.type === 'bandpass' || firParams.type === 'notch') && (
                  <div className="text-slate-700 dark:text-slate-300">
                    ω_c2 = 2π·f_c2 / Fs ={' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {designResult.omegaC2Rad.toFixed(4)} rad/sample
                    </strong>
                  </div>
                )}
                <div className="text-slate-500 dark:text-slate-400">
                  Symmetry Delay α = (N - 1)/2 = {designResult.alphaCenter}
                </div>
              </>
            ) : (
              <>
                <div className="text-slate-700 dark:text-slate-300">
                  ω_p = {designResult.omegaC1Rad.toFixed(3)} rad, ω_s ={' '}
                  {designResult.omegaC2Rad.toFixed(3)} rad
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  Ω_p ={' '}
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    {designResult.iirOmegaP.toFixed(4)}
                  </strong>
                  , Ω_s ={' '}
                  <strong className="text-sky-700 dark:text-cyan-300">
                    {designResult.iirOmegaS.toFixed(4)}
                  </strong>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Ripple ε = {designResult.iirEpsilon.toFixed(4)} (α_p={firParams.iirAlphaP}dB, α_s=
                  {firParams.iirAlphaS}dB)
                </div>
              </>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded p-3 space-y-1">
            <div className="text-sky-700 dark:text-sky-400 font-semibold">
              {firParams.activeTab === 'fir'
                ? 'Step 2: Desired Impulse Response h_d[n]'
                : 'Step 2: Analog Prototype & Order N'}
            </div>
            <div className="text-slate-800 dark:text-slate-200 break-words leading-relaxed">
              {designResult.hdFormula}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded p-3 space-y-1">
            <div className="text-amber-700 dark:text-amber-400 font-semibold">
              {firParams.activeTab === 'fir'
                ? 'Step 3: Window Sequence Equation w[n]'
                : 'Step 3: Analog-to-Digital Mapping s → z'}
            </div>
            <div className="text-slate-800 dark:text-slate-200 break-words leading-relaxed">
              {designResult.windowFormula}
            </div>
          </div>
        </div>

        {/* Transfer Function H(z) Box */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800/90 rounded px-3 py-2 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200 overflow-x-auto">
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold mr-2">
            Step 4 — Digital Transfer Function H(z):
          </span>
          <span>{designResult.transferFunctionHz}</span>
        </div>

        {/* Scrollable Coefficient Table */}
        <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-800/90 rounded bg-white dark:bg-slate-950">
          {firParams.activeTab === 'fir' ? (
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-400">
                <tr>
                  <th className="py-1.5 px-3 font-semibold">Index n</th>
                  <th className="py-1.5 px-3 font-semibold">Symmetric Pair</th>
                  <th className="py-1.5 px-3 font-semibold">Desired h_d[n]</th>
                  <th className="py-1.5 px-3 font-semibold">Window w[n]</th>
                  <th className="py-1.5 px-3 font-semibold text-emerald-700 dark:text-emerald-400">
                    Final Coefficient h[n] = h_d[n]·w[n]
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 text-slate-800 dark:text-slate-300">
                {designResult.coeffTable.map((row) => {
                  const N = designResult.coeffTable.length;
                  return (
                    <tr key={row.n} className="hover:bg-slate-50 dark:hover:bg-slate-900/60">
                      <td className="py-1 px-3">n = {row.n}</td>
                      <td className="py-1 px-3 text-slate-500 dark:text-slate-400">
                        h[{row.n}] = h[{N - 1 - row.n}]
                      </td>
                      <td className="py-1 px-3 text-sky-700 dark:text-sky-300">
                        {row.hd.toFixed(5)}
                      </td>
                      <td className="py-1 px-3 text-amber-700 dark:text-amber-300">
                        {row.w.toFixed(5)}
                      </td>
                      <td className="py-1 px-3 text-emerald-700 dark:text-emerald-400 font-semibold">
                        {row.h.toFixed(6)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-400">
                <tr>
                  <th className="py-1.5 px-3 font-semibold">Index k</th>
                  <th className="py-1.5 px-3 font-semibold text-emerald-700 dark:text-emerald-400">
                    Numerator B(z) Coeff b_k
                  </th>
                  <th className="py-1.5 px-3 font-semibold text-amber-700 dark:text-amber-300">
                    Denominator A(z) Coeff a_k
                  </th>
                  <th className="py-1.5 px-3 font-semibold text-sky-700 dark:text-sky-300">
                    S-Plane Pole s_k
                  </th>
                  <th className="py-1.5 px-3 font-semibold text-purple-700 dark:text-purple-300">
                    Z-Plane Pole p_k (|p_k|)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 text-slate-800 dark:text-slate-300">
                {designResult.bCoeffs.map((bVal, k) => {
                  const aVal = designResult.aCoeffs[k] ?? 0;
                  const sp = designResult.sPoles[k];
                  const zp = designResult.poles[k];
                  const zMag = zp ? Math.sqrt(zp.re * zp.re + zp.im * zp.im) : 0;
                  return (
                    <tr key={k} className="hover:bg-slate-50 dark:hover:bg-slate-900/60">
                      <td className="py-1 px-3">k = {k}</td>
                      <td className="py-1 px-3 text-emerald-700 dark:text-emerald-400 font-semibold">
                        b_{k} = {bVal.toFixed(6)}
                      </td>
                      <td className="py-1 px-3 text-amber-700 dark:text-amber-300">
                        a_{k} = {aVal.toFixed(6)}
                      </td>
                      <td className="py-1 px-3 text-sky-700 dark:text-sky-300">
                        {sp
                          ? `${sp.re.toFixed(3)} ${sp.im >= 0 ? '+' : '-'} j${Math.abs(
                              sp.im
                            ).toFixed(3)}`
                          : '—'}
                      </td>
                      <td className="py-1 px-3 text-purple-700 dark:text-purple-300">
                        {zp
                          ? `${zp.re.toFixed(3)} ${zp.im >= 0 ? '+' : '-'} j${Math.abs(
                              zp.im
                            ).toFixed(3)} (|p|=${zMag.toFixed(3)})`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
};
