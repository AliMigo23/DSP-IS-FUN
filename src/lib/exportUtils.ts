/**
 * High-Contrast Projector Palette Helpers & Slide-Ready 2x DPI White-BG PNG Export Utilities
 */

export type LabTheme = 'dark' | 'light';

/**
 * Remaps dark-mode neon/translucent trace colors to crisp, high-contrast academic colors
 * for Projector Light Mode and White-Background PNG exports.
 */
export function resolveTraceColor(color: string, isLight: boolean): string {
  if (!isLight) return color;
  const normalized = color.trim().toLowerCase();

  if (normalized === '#10b981' || normalized === '#34d399') return '#047857'; // Deep Emerald
  if (normalized === '#06b6d4' || normalized === '#38bdf8') return '#0369a1'; // Deep Cobalt Blue
  if (normalized === '#f59e0b' || normalized === '#fbbf24') return '#b45309'; // Deep Amber/Ochre
  if (normalized === '#a855f7') return '#6d28d9'; // Deep Academic Violet
  if (normalized === '#f43f5e') return '#be123c'; // Deep Crimson
  if (normalized.includes('148, 163, 184')) return 'rgba(51, 65, 85, 0.72)'; // Crisp Slate Reference
  if (normalized.includes('6, 182, 212')) return 'rgba(3, 105, 161, 0.65)';
  if (normalized.includes('244, 63, 94')) return 'rgba(190, 18, 60, 0.78)';
  if (normalized.includes('245, 158, 11')) return 'rgba(180, 83, 9, 0.82)';
  if (normalized.includes('56, 189, 248')) return 'rgba(2, 132, 199, 0.72)';
  if (normalized.includes('168, 85, 247')) return 'rgba(109, 40, 217, 0.72)';

  return color;
}

/**
 * Triggers a clean browser file download of a data URL PNG.
 */
export function triggerPngDownload(dataUrl: string, filenameBase: string) {
  const safeName = filenameBase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${safeName || 'dsp_chart'}_white_bg.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Exports one or more rendered HTML5 canvases onto a clean 2x DPI offscreen white-background
 * academic slide canvas with crisp dark title, subtitle, legend, and university attribution.
 */
export function exportCanvasesToWhitePng(options: {
  title: string;
  subtitle?: string;
  filename: string;
  legendItems?: { label: string; color: string; dashed?: boolean }[];
  panels: {
    canvas: HTMLCanvasElement;
    panelTitle?: string;
    drawForWhiteBg?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
    width?: number;
    height?: number;
  }[];
  columns?: number;
}) {
  const scale = 2; // 2x DPI for sharp PowerPoint & exam printouts
  const cols = options.columns ?? 1;
  const paddingX = 36;
  const headerH = options.subtitle ? 76 : 54;
  const legendH = options.legendItems && options.legendItems.length > 0 ? 28 : 0;
  const footerH = 30;
  const panelGap = 22;

  const baseWidth = cols > 1 ? 1160 : 960;
  const colW = (baseWidth - paddingX * 2 - panelGap * (cols - 1)) / cols;

  // Calculate rows and height
  const panelDims = options.panels.map((p) => {
    const w = p.width ?? colW;
    const h =
      p.height ??
      (Math.round((p.canvas.height / Math.max(1, p.canvas.width)) * w) || 260);
    return { w, h: Math.max(180, Math.min(360, h)) };
  });

  const numRows = Math.ceil(options.panels.length / cols);
  let totalPanelsH = 0;
  const rowHeights: number[] = [];
  for (let r = 0; r < numRows; r++) {
    let maxH = 0;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx < panelDims.length) {
        const extraTitle = options.panels[idx].panelTitle ? 22 : 0;
        maxH = Math.max(maxH, panelDims[idx].h + extraTitle);
      }
    }
    rowHeights.push(maxH);
    totalPanelsH += maxH + (r > 0 ? panelGap : 0);
  }

  const totalHeight = headerH + legendH + totalPanelsH + footerH + 24;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = baseWidth * scale;
  outCanvas.height = totalHeight * scale;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);

  // Crisp White Slide Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, baseWidth, totalHeight);

  // Outer hairline frame
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, baseWidth - 20, totalHeight - 20);

  // Title
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(options.title, paddingX, 24);

  if (options.subtitle) {
    ctx.fillStyle = '#475569';
    ctx.font = '12px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(options.subtitle, paddingX, 49);
  }

  // Legend row
  if (options.legendItems && options.legendItems.length > 0) {
    let lx = paddingX;
    const ly = headerH + 6;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';

    for (const item of options.legendItems) {
      const col = resolveTraceColor(item.color, true);
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      if (item.dashed) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 18, ly);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#1e293b';
      ctx.fillText(item.label, lx + 24, ly);
      lx += 24 + ctx.measureText(item.label).width + 20;
      if (lx > baseWidth - 120) break;
    }
  }

  // Render each panel
  let curY = headerH + legendH + 8;
  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx >= options.panels.length) continue;

      const panel = options.panels[idx];
      const dim = panelDims[idx];
      const px = paddingX + c * (colW + panelGap);
      let py = curY;

      if (panel.panelTitle) {
        ctx.fillStyle = '#334155';
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(panel.panelTitle, px, py);
        py += 20;
      }

      ctx.save();
      ctx.translate(px, py);
      if (panel.drawForWhiteBg) {
        panel.drawForWhiteBg(ctx, colW, dim.h);
      } else {
        ctx.drawImage(panel.canvas, 0, 0, colW, dim.h);
      }
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, colW, dim.h);
      ctx.restore();
    }
    curY += rowHeights[r] + panelGap;
  }

  // Academic Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    'DSP is Fun · Middle Technical University · Undergraduate Signals & Systems Laboratory',
    paddingX,
    totalHeight - 16
  );
  ctx.textAlign = 'right';
  ctx.fillText(
    'Designed & Developed by Ali Mushtaq Abbas / Supervised by Dr. Aws Basil',
    baseWidth - paddingX,
    totalHeight - 16
  );

  ctx.restore();
  triggerPngDownload(outCanvas.toDataURL('image/png'), options.filename);
}
