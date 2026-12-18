import React, { useEffect } from 'react';
import { X, SlidersHorizontal } from 'lucide-react';
import {
  PrimarySignalParams,
  SecondarySignalParams,
  FourierSeriesParams,
  FIRFilterParams,
} from '../lib/signalProcessing';

export type FullscreenChartKey =
  | 'primary'
  | 'mixing'
  | 'fourier'
  | 'filterStudio'
  | 'filtered'
  | 'quantization'
  | 'correlation';

interface FullscreenChartModalProps {
  activeChart: FullscreenChartKey | null;
  title: string;
  onClose: () => void;
  primary: PrimarySignalParams;
  onChangePrimary: React.Dispatch<React.SetStateAction<PrimarySignalParams>>;
  secondary: SecondarySignalParams;
  onChangeSecondary: React.Dispatch<React.SetStateAction<SecondarySignalParams>>;
  fourier: FourierSeriesParams;
  onChangeFourier: React.Dispatch<React.SetStateAction<FourierSeriesParams>>;
  activeHarmonicN: number;
  onManualHarmonicChange: (n: number) => void;
  fir: FIRFilterParams;
  onChangeFir: React.Dispatch<React.SetStateAction<FIRFilterParams>>;
  quantBits: number;
  onChangeQuantBits: (bits: number) => void;
  corrTarget: 'mixed' | 'x2' | 'filtered';
  onChangeCorrTarget: (target: 'mixed' | 'x2' | 'filtered') => void;
  children: React.ReactNode;
}

export const FullscreenChartModal: React.FC<FullscreenChartModalProps> = ({
  activeChart,
  title,
  onClose,
  primary,
  onChangePrimary,
  secondary,
  onChangeSecondary,
  fourier,
  onChangeFourier,
  activeHarmonicN,
  onManualHarmonicChange,
  fir,
  onChangeFir,
  quantBits,
  onChangeQuantBits,
  corrTarget,
  onChangeCorrTarget,
  children,
}) => {
  useEffect(() => {
    if (!activeChart) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeChart, onClose]);

  if (!activeChart) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/85 dark:bg-slate-950/92 backdrop-blur-sm flex flex-col p-3 sm:p-5 overflow-y-auto no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Fullscreen Focus Mode: ${title}`}
    >
      <div className="max-w-[1600px] w-full mx-auto bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              Fullscreen Focus Mode — {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 hover:bg-slate-700 dark:hover:bg-slate-200 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Exit Fullscreen (ESC)</span>
          </button>
        </div>

        {/* Live Classroom Key Parameter Sliders Strip */}
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          {activeChart === 'primary' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {primary.waveform === 'ecg' ? 'Heart Rate (BPM)' : 'Frequency f₀'}
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {primary.waveform === 'ecg'
                      ? `${primary.ecg.heartRate} BPM`
                      : `${primary.frequency.toFixed(1)} Hz`}
                  </span>
                </div>
                {primary.waveform === 'ecg' ? (
                  <input
                    type="range"
                    min={40}
                    max={180}
                    step={1}
                    value={primary.ecg.heartRate}
                    onChange={(e) =>
                      onChangePrimary((p) => ({
                        ...p,
                        ecg: { ...p.ecg, heartRate: Number(e.target.value) },
                      }))
                    }
                    className="w-full"
                  />
                ) : (
                  <input
                    type="range"
                    min={0.5}
                    max={60}
                    step={0.5}
                    value={primary.frequency}
                    onChange={(e) =>
                      onChangePrimary((p) => ({
                        ...p,
                        frequency: Number(e.target.value),
                      }))
                    }
                    className="w-full"
                  />
                )}
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Sampling Rate (Fs)
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {primary.samplingRate} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={primary.waveform === 'live_mic' ? 500 : 20}
                  max={primary.waveform === 'live_mic' ? 16000 : 1000}
                  step={primary.waveform === 'live_mic' ? 500 : 10}
                  value={primary.samplingRate}
                  onChange={(e) =>
                    onChangePrimary((p) => ({
                      ...p,
                      samplingRate: Number(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Phase Shift (φ₁)
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {primary.phaseDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={primary.phaseDeg}
                  onChange={(e) =>
                    onChangePrimary((p) => ({
                      ...p,
                      phaseDeg: Number(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </div>

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() =>
                    onChangePrimary((p) => ({
                      ...p,
                      showDiscreteSamples: !p.showDiscreteSamples,
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    primary.showDiscreteSamples
                      ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {primary.showDiscreteSamples
                    ? 'Discrete x[n] Stems: ON'
                    : 'Show Discrete x[n] Stems'}
                </button>
              </div>
            </div>
          )}

          {activeChart === 'mixing' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center text-xs">
              {secondary.sectionMode === 'telecom' ? (
                <>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Carrier Frequency (f_c)
                      </span>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        {secondary.carrierFreq.toFixed(1)} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={80}
                      step={1}
                      value={secondary.carrierFreq}
                      onChange={(e) =>
                        onChangeSecondary((s) => ({
                          ...s,
                          carrierFreq: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        {secondary.telecomType === 'fm'
                          ? 'FM Index (β)'
                          : 'AM Modulation Index (m)'}
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {secondary.telecomType === 'fm'
                          ? secondary.fmBeta.toFixed(1)
                          : secondary.modIndexM.toFixed(2)}
                      </span>
                    </div>
                    {secondary.telecomType === 'fm' ? (
                      <input
                        type="range"
                        min={0.5}
                        max={10}
                        step={0.5}
                        value={secondary.fmBeta}
                        onChange={(e) =>
                          onChangeSecondary((s) => ({
                            ...s,
                            fmBeta: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    ) : (
                      <input
                        type="range"
                        min={0.1}
                        max={2.0}
                        step={0.05}
                        value={secondary.modIndexM}
                        onChange={(e) =>
                          onChangeSecondary((s) => ({
                            ...s,
                            modIndexM: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    )}
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Carrier Amplitude (A_c)
                      </span>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        {secondary.carrierAmp.toFixed(2)} V
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={3.0}
                      step={0.1}
                      value={secondary.carrierAmp}
                      onChange={(e) =>
                        onChangeSecondary((s) => ({
                          ...s,
                          carrierAmp: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Secondary Frequency (f₂)
                      </span>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        {secondary.frequency.toFixed(1)} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={100}
                      step={0.5}
                      value={secondary.frequency}
                      onChange={(e) =>
                        onChangeSecondary((s) => ({
                          ...s,
                          frequency: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Secondary Amplitude (A₂)
                      </span>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        {secondary.amplitude.toFixed(2)} V
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={3.0}
                      step={0.05}
                      value={secondary.amplitude}
                      onChange={(e) =>
                        onChangeSecondary((s) => ({
                          ...s,
                          amplitude: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Secondary Phase (φ₂)
                      </span>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        {secondary.phaseDeg}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={5}
                      value={secondary.phaseDeg}
                      onChange={(e) =>
                        onChangeSecondary((s) => ({
                          ...s,
                          phaseDeg: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {activeChart === 'fourier' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Harmonics (N)
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    N = {activeHarmonicN}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50}
                  step={1}
                  value={fourier.harmonicsN}
                  onChange={(e) => onManualHarmonicChange(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Fundamental Freq (f₀)
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {fourier.frequency.toFixed(1)} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={fourier.frequency}
                  onChange={(e) =>
                    onChangeFourier((f) => ({
                      ...f,
                      frequency: Number(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    Amplitude Scale
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {fourier.amplitude.toFixed(1)} V
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={3.0}
                  step={0.1}
                  value={fourier.amplitude}
                  onChange={(e) =>
                    onChangeFourier((f) => ({
                      ...f,
                      amplitude: Number(e.target.value),
                    }))
                  }
                  className="w-full"
                />
              </div>
            </div>
          )}

          {(activeChart === 'filterStudio' || activeChart === 'filtered') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center text-xs">
              {fir.activeTab === 'fir' ? (
                <>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        FIR Cutoff f_c1
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {fir.cutoffLow} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={Math.max(10, Math.floor(primary.samplingRate / 2 - 20))}
                      step={primary.samplingRate > 2000 ? 50 : 1}
                      value={Math.min(
                        Math.max(10, Math.floor(primary.samplingRate / 2 - 20)),
                        fir.cutoffLow
                      )}
                      onChange={(e) =>
                        onChangeFir((f) => ({
                          ...f,
                          cutoffLow: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        FIR Length N
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        N = {fir.order}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={7}
                      max={81}
                      step={1}
                      value={fir.order}
                      onChange={(e) =>
                        onChangeFir((f) => ({
                          ...f,
                          order: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Upper Cutoff f_c2
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {fir.cutoffHigh} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(
                        Math.max(10, Math.floor(primary.samplingRate / 2 - 25)),
                        fir.cutoffLow + (primary.samplingRate > 2000 ? 50 : 2)
                      )}
                      max={Math.max(15, Math.floor(primary.samplingRate / 2 - 20))}
                      step={primary.samplingRate > 2000 ? 50 : 1}
                      value={Math.min(
                        Math.max(15, Math.floor(primary.samplingRate / 2 - 20)),
                        fir.cutoffHigh
                      )}
                      onChange={(e) =>
                        onChangeFir((f) => ({
                          ...f,
                          cutoffHigh: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        IIR Passband f_p
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {fir.iirFp} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={Math.max(20, Math.floor(primary.samplingRate / 2 - 40))}
                      step={primary.samplingRate > 2000 ? 50 : 1}
                      value={Math.min(
                        Math.max(20, Math.floor(primary.samplingRate / 2 - 40)),
                        fir.iirFp
                      )}
                      onChange={(e) =>
                        onChangeFir((f) => ({
                          ...f,
                          iirFp: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        IIR Stopband f_s
                      </span>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        {fir.iirFsStop} Hz
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={Math.max(30, Math.floor(primary.samplingRate / 2 - 20))}
                      step={primary.samplingRate > 2000 ? 50 : 1}
                      value={Math.min(
                        Math.max(30, Math.floor(primary.samplingRate / 2 - 20)),
                        fir.iirFsStop
                      )}
                      onChange={(e) =>
                        onChangeFir((f) => ({
                          ...f,
                          iirFsStop: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Order N Override
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {fir.iirManualOrder === 0
                          ? 'Auto'
                          : `N = ${fir.iirManualOrder}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={1}
                      value={fir.iirManualOrder}
                      onChange={(e) =>
                        onChangeFir((f) => ({
                          ...f,
                          iirManualOrder: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {activeChart === 'quantization' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    ADC Resolution (Bit Depth)
                  </span>
                  <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                    {quantBits}-Bit ({Math.pow(2, quantBits)} Levels)
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={quantBits}
                  onChange={(e) => onChangeQuantBits(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div className="flex items-center gap-2 justify-end">
                {[2, 3, 5, 8].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => onChangeQuantBits(b)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold ${
                      quantBits === b
                        ? 'bg-amber-600 dark:bg-amber-500 text-white dark:text-slate-950'
                        : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {b}-Bit
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeChart === 'correlation' && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Cross-Correlation Reference Target:
              </span>
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: 'mixed', label: 'x1 vs Mixed' },
                    { id: 'x2', label: 'x1 vs x2' },
                    { id: 'filtered', label: 'x1 vs Filtered y[n]' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeCorrTarget(item.id)}
                    className={`px-3 py-1.5 rounded-lg font-medium ${
                      corrTarget === item.id
                        ? 'bg-purple-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Expanded Chart Content */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-950">{children}</div>
      </div>
    </div>
  );
};
