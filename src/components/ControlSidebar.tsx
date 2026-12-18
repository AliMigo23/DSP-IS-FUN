import React, { useState } from 'react';
import {
  Activity,
  Waves,
  Sparkles,
  Sliders,
  Binary,
  GitCompare,
  ChevronDown,
  ChevronUp,
  Mic,
  Radio,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  PrimarySignalParams,
  PrimaryWaveformType,
  SecondarySignalParams,
  SecondaryWaveformType,
  MixingOperation,
  TelecomModulationType,
  FourierSeriesParams,
  FourierTargetWave,
  FIRFilterParams,
  FIRFilterType,
  FIRWindowType,
  FIRDesignMethod,
  IIRApproxType,
  IIRMappingMethod,
  NyquistAnalysisResult,
  DEFAULT_ECG_PARAMS,
} from '../lib/signalProcessing';
import { captureLiveMicrophone, MIC_NATIVE_SAMPLE_RATE } from '../lib/audioEngine';

export type LabModuleTab = 'signals' | 'mixing' | 'fourier' | 'filter' | 'adc';

interface ControlSidebarProps {
  visibleModule?: 'all' | LabModuleTab;
  primary: PrimarySignalParams;
  onChangePrimary: React.Dispatch<React.SetStateAction<PrimarySignalParams>>;
  nyquist: NyquistAnalysisResult;
  secondary: SecondarySignalParams;
  onChangeSecondary: React.Dispatch<React.SetStateAction<SecondarySignalParams>>;
  fourier: FourierSeriesParams;
  onChangeFourier: React.Dispatch<React.SetStateAction<FourierSeriesParams>>;
  activeHarmonicN: number;
  isAnimatingHarmonics: boolean;
  onToggleAnimateHarmonics: () => void;
  onManualHarmonicChange: (newN: number) => void;
  fir: FIRFilterParams;
  onChangeFir: React.Dispatch<React.SetStateAction<FIRFilterParams>>;
  quantBits: number;
  onChangeQuantBits: (bits: number) => void;
  corrTarget: 'mixed' | 'x2' | 'filtered';
  onChangeCorrTarget: (target: 'mixed' | 'x2' | 'filtered') => void;
}

const SECTION_CLASS =
  'bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-sm dark:shadow-none';
const SELECT_CLASS =
  'w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors';
const SUBPANEL_CLASS =
  'bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800/90 rounded-lg p-3';

/* ============================================================================
 * 01. PRIMARY SIGNAL GENERATOR + NYQUIST & LIVE MIC PANEL (Memoized)
 * ============================================================================ */
interface PrimarySignalPanelProps {
  primary: PrimarySignalParams;
  onChangePrimary: React.Dispatch<React.SetStateAction<PrimarySignalParams>>;
  nyquist: NyquistAnalysisResult;
}

const PrimarySignalPanel = React.memo<PrimarySignalPanelProps>(
  ({ primary, onChangePrimary, nyquist }) => {
    const [showEcgAdvanced, setShowEcgAdvanced] = useState<boolean>(false);
    const [isRecordingMic, setIsRecordingMic] = useState<boolean>(false);
    const [micRemainingSec, setMicRemainingSec] = useState<number>(2.0);
    const [micError, setMicError] = useState<string | null>(null);

    const updatePrimary = <K extends keyof PrimarySignalParams>(
      key: K,
      value: PrimarySignalParams[K]
    ) => {
      onChangePrimary((prev) => ({ ...prev, [key]: value }));
    };

    const updateEcg = <K extends keyof typeof DEFAULT_ECG_PARAMS>(
      key: K,
      value: number
    ) => {
      onChangePrimary((prev) => ({
        ...prev,
        ecg: { ...prev.ecg, [key]: value },
      }));
    };

    const handleCaptureMic = async () => {
      setMicError(null);
      setIsRecordingMic(true);
      setMicRemainingSec(2.0);
      try {
        // Always capture continuous 16 kHz wideband speech PCM so every consonant is crystal clear
        const samples = await captureLiveMicrophone(
          MIC_NATIVE_SAMPLE_RATE,
          2.0,
          (remaining) => setMicRemainingSec(remaining)
        );
        onChangePrimary((prev) => ({
          ...prev,
          waveform: 'live_mic',
          samplingRate: MIC_NATIVE_SAMPLE_RATE,
          duration: 2.0,
          micSamples: samples,
          micNativeSampleRate: MIC_NATIVE_SAMPLE_RATE,
        }));
      } catch (err) {
        setMicError(
          err instanceof Error ? err.message : 'Microphone permission declined.'
        );
      } finally {
        setIsRecordingMic(false);
      }
    };

    const handleWaveformChange = (nextWave: PrimaryWaveformType) => {
      onChangePrimary((prev) => {
        if (nextWave === 'live_mic') {
          return {
            ...prev,
            waveform: 'live_mic',
            samplingRate: prev.samplingRate < 1000 ? MIC_NATIVE_SAMPLE_RATE : prev.samplingRate,
            duration: 2.0,
            micNativeSampleRate: prev.micNativeSampleRate ?? MIC_NATIVE_SAMPLE_RATE,
          };
        }
        // Restore normal synthetic sampling rate when switching back from 16 kHz live mic
        return {
          ...prev,
          waveform: nextWave,
          samplingRate: prev.samplingRate > 1000 ? 500 : prev.samplingRate,
        };
      });
    };

    const primarySupportsDutyCycle =
      primary.waveform === 'square' || primary.waveform === 'rectangular';

    return (
      <section id="generator-section" className={SECTION_CLASS}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              01. Primary Signal Generator (x1[n])
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
            Fs = {primary.samplingRate} Hz
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="primary-waveform-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Base Waveform Type
            </label>
            <button
              type="button"
              onClick={handleCaptureMic}
              disabled={isRecordingMic}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isRecordingMic
                  ? 'bg-rose-600 text-white font-semibold'
                  : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
              }`}
              title="Record 2 seconds of live voice or whistle audio into x1[n] (speakers stay muted)"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>
                {isRecordingMic
                  ? `Recording (${micRemainingSec.toFixed(1)}s)...`
                  : 'Capture Live Mic (2s)'}
              </span>
            </button>
          </div>

          <select
            id="primary-waveform-select"
            value={primary.waveform}
            onChange={(e) =>
              handleWaveformChange(e.target.value as PrimaryWaveformType)
            }
            className={SELECT_CLASS}
          >
            <option value="ecg">Synthetic ECG Signal (P-Q-R-S-T)</option>
            <option value="sine">Continuous Sine Wave (sin)</option>
            <option value="cosine">Continuous Cosine Wave (cos)</option>
            <option value="square">Square Wave (Configurable Duty Cycle)</option>
            <option value="rectangular">
              Rectangular Pulse Train (Configurable Pulse Width)
            </option>
            <option value="sawtooth">Sawtooth Wave</option>
            <option value="triangle">Triangular Wave</option>
            <option value="live_mic">Live Microphone Audio Capture (2s)</option>
          </select>

          {micError && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-mono">
              {micError}
            </p>
          )}
        </div>

        {primarySupportsDutyCycle && (
          <div className={`${SUBPANEL_CLASS} space-y-2.5`}>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                {primary.waveform === 'square'
                  ? 'Square Wave Duty Cycle'
                  : 'Rectangular Pulse Width / Duty Cycle'}
              </span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                {primary.dutyCycle}%
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {[25, 50, 75].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updatePrimary('dutyCycle', preset)}
                  className={`py-1 px-2 rounded text-xs font-mono tabular-nums transition-colors ${
                    primary.dutyCycle === preset
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {preset}% Duty
                </button>
              ))}
            </div>

            <input
              type="range"
              min={5}
              max={95}
              step={1}
              value={primary.dutyCycle}
              onChange={(e) => updatePrimary('dutyCycle', Number(e.target.value))}
              aria-label="Primary Duty Cycle Percentage"
              className="w-full"
            />
          </div>
        )}

        {primary.waveform === 'ecg' && (
          <div className={`${SUBPANEL_CLASS} space-y-3`}>
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  Heart Rate (BPM)
                </span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {primary.ecg.heartRate} BPM ({(primary.ecg.heartRate / 60).toFixed(2)} Hz)
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={180}
                step={1}
                value={primary.ecg.heartRate}
                onChange={(e) => updateEcg('heartRate', Number(e.target.value))}
                className="w-full"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowEcgAdvanced((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300 pt-1.5 border-t border-slate-200 dark:border-slate-800/80"
            >
              <span>P-Q-R-S-T Wave Morphology Parameters</span>
              {showEcgAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showEcgAdvanced && (
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                    <span>P Amp</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                      {primary.ecg.pAmp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.5}
                    max={0.8}
                    step={0.02}
                    value={primary.ecg.pAmp}
                    onChange={(e) => updateEcg('pAmp', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                    <span>Q Amp</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                      {primary.ecg.qAmp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.8}
                    max={0.2}
                    step={0.02}
                    value={primary.ecg.qAmp}
                    onChange={(e) => updateEcg('qAmp', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                    <span>R Peak</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                      {primary.ecg.rAmp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.5}
                    step={0.05}
                    value={primary.ecg.rAmp}
                    onChange={(e) => updateEcg('rAmp', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                    <span>S Amp</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                      {primary.ecg.sAmp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-1.0}
                    max={0.2}
                    step={0.02}
                    value={primary.ecg.sAmp}
                    onChange={(e) => updateEcg('sAmp', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="col-span-2">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 mb-0.5">
                    <span>T Wave Amplitude</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                      {primary.ecg.tAmp.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.6}
                    max={1.0}
                    step={0.02}
                    value={primary.ecg.tAmp}
                    onChange={(e) => updateEcg('tAmp', Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3 pt-1">
          {primary.waveform !== 'ecg' && primary.waveform !== 'live_mic' && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  Fundamental Frequency (f₀)
                </span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {primary.frequency.toFixed(1)} Hz
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={60}
                step={0.5}
                value={primary.frequency}
                onChange={(e) => updatePrimary('frequency', Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-700 dark:text-slate-300">
                Amplitude Scale (A₁)
              </span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {primary.amplitude.toFixed(2)} V
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={5.0}
              step={0.1}
              value={primary.amplitude}
              onChange={(e) => updatePrimary('amplitude', Number(e.target.value))}
              className="w-full"
            />
          </div>

          {primary.waveform !== 'live_mic' && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  Phase Shift (φ₁)
                </span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {primary.phaseDeg}°
                </span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={primary.phaseDeg}
                onChange={(e) => updatePrimary('phaseDeg', Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">
                  Sampling (Fs)
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {primary.samplingRate >= 1000
                    ? `${(primary.samplingRate / 1000).toFixed(1)} kHz`
                    : `${primary.samplingRate} Hz`}
                </span>
              </div>
              <input
                type="range"
                min={primary.waveform === 'live_mic' ? 500 : 20}
                max={primary.waveform === 'live_mic' ? MIC_NATIVE_SAMPLE_RATE : 1000}
                step={primary.waveform === 'live_mic' ? 500 : 10}
                value={primary.samplingRate}
                onChange={(e) =>
                  updatePrimary('samplingRate', Number(e.target.value))
                }
                className="w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">
                  Duration (T)
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {primary.duration.toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={primary.waveform === 'live_mic' ? 3 : 6}
                step={0.5}
                value={Math.min(primary.waveform === 'live_mic' ? 3 : 6, primary.duration)}
                onChange={(e) => updatePrimary('duration', Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>

          {primary.waveform === 'live_mic' && (
            <div className={`${SUBPANEL_CLASS} space-y-2`}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Speech Bandwidth & Aliasing Presets
                </span>
                <span className="font-mono text-emerald-700 dark:text-emerald-400">
                  Nyquist: {(primary.samplingRate / 2).toFixed(0)} Hz
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { fs: 1000, label: '1 kHz' },
                  { fs: 4000, label: '4 kHz' },
                  { fs: 8000, label: '8 kHz' },
                  { fs: 16000, label: '16 kHz' },
                ].map((preset) => (
                  <button
                    key={preset.fs}
                    type="button"
                    onClick={() => updatePrimary('samplingRate', preset.fs)}
                    className={`py-1 px-1.5 rounded text-[11px] font-mono tabular-nums transition-colors ${
                      primary.samplingRate === preset.fs
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                        : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Nyquist Sampling Theorem & Aliasing Check */}
          <div className={`${SUBPANEL_CLASS} space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Nyquist Sampling & Aliasing
              </span>
              <button
                type="button"
                onClick={() =>
                  updatePrimary('showDiscreteSamples', !primary.showDiscreteSamples)
                }
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  primary.showDiscreteSamples
                    ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold'
                    : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                }`}
              >
                {primary.showDiscreteSamples
                  ? 'Discrete x[n] Stems: ON'
                  : 'Show Discrete x[n]'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <span>
                f_Nyquist = 2·f₀ ={' '}
                <strong className="text-slate-900 dark:text-slate-200">
                  {nyquist.nyquistRate.toFixed(1)} Hz
                </strong>
              </span>
              <span>
                Fs / f₀ ={' '}
                <strong
                  className={
                    nyquist.isAliased
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {nyquist.ratioFsToF0.toFixed(2)}x
                </strong>
              </span>
            </div>

            {nyquist.isAliased ? (
              <div className="bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 rounded px-2.5 py-1.5 flex items-center gap-2 text-[11px] font-mono text-rose-800 dark:text-rose-300">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>
                  ALIASING (Fs &lt; 2·f₀) · f_alias = {nyquist.aliasFreqHz.toFixed(2)} Hz
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Nyquist Criterion Satisfied (Fs ≥ 2·f₀)</span>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }
);

/* ============================================================================
 * 02. WAVE MIXING & TELECOM MODULATION PANEL (Memoized)
 * ============================================================================ */
interface MixingTelecomPanelProps {
  secondary: SecondarySignalParams;
  onChangeSecondary: React.Dispatch<React.SetStateAction<SecondarySignalParams>>;
}

const MixingTelecomPanel = React.memo<MixingTelecomPanelProps>(
  ({ secondary, onChangeSecondary }) => {
    const updateSecondary = <K extends keyof SecondarySignalParams>(
      key: K,
      value: SecondarySignalParams[K]
    ) => {
      onChangeSecondary((prev) => ({ ...prev, [key]: value }));
    };

    const toggleBinaryBit = (bitIndex: number) => {
      onChangeSecondary((prev) => {
        const nextBits = [...prev.binaryBits];
        nextBits[bitIndex] = nextBits[bitIndex] === 1 ? 0 : 1;
        return { ...prev, binaryBits: nextBits };
      });
    };

    const secondarySupportsDutyCycle =
      secondary.waveform === 'square' || secondary.waveform === 'rectangular';

    const secondarySupportsFrequency =
      secondary.waveform !== 'white_noise' &&
      secondary.waveform !== 'gaussian_noise' &&
      secondary.waveform !== 'powerline_50hz' &&
      secondary.waveform !== 'powerline_60hz';

    const isDigitalTelecom =
      secondary.telecomType === 'ask' ||
      secondary.telecomType === 'fsk' ||
      secondary.telecomType === 'bpsk';

    return (
      <section id="mixing-section" className={SECTION_CLASS}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Waves className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              02. Wave Mixing & Telecom Modulation
            </h2>
          </div>

          <button
            type="button"
            onClick={() => updateSecondary('enabled', !secondary.enabled)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              secondary.enabled
                ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {secondary.enabled ? 'Stage Active' : 'Bypassed'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => updateSecondary('sectionMode', 'mixing')}
            className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              secondary.sectionMode === 'mixing'
                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Wave Addition & Mixing
          </button>
          <button
            type="button"
            onClick={() => updateSecondary('sectionMode', 'telecom')}
            className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              secondary.sectionMode === 'telecom'
                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Telecom Modulation
          </button>
        </div>

        {secondary.sectionMode === 'mixing' ? (
          <>
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Superposition / Mixing Operation
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'add', label: 'Add (x1 + x2)' },
                    { id: 'subtract', label: 'Subtract (x1 - x2)' },
                    { id: 'multiply', label: 'Modulate (x1 · x2)' },
                    { id: 'overlay', label: 'Overlay Compare' },
                  ] as { id: MixingOperation; label: string }[]
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => updateSecondary('operation', op.id)}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      secondary.operation === op.id
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                    }`}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="secondary-waveform-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Secondary Signal / Interference Source (x2[n])
              </label>
              <select
                id="secondary-waveform-select"
                value={secondary.waveform}
                onChange={(e) =>
                  updateSecondary(
                    'waveform',
                    e.target.value as SecondaryWaveformType
                  )
                }
                className={SELECT_CLASS}
              >
                <option value="sine">Continuous Sine Wave (sin)</option>
                <option value="cosine">Continuous Cosine Wave (cos)</option>
                <option value="square">Square Wave (Configurable Duty Cycle)</option>
                <option value="rectangular">Rectangular Pulse Train</option>
                <option value="sawtooth">Sawtooth Wave</option>
                <option value="triangle">Triangular Wave</option>
                <option value="ecg">Synthetic ECG Signal</option>
                <option value="white_noise">Uniform White Noise</option>
                <option value="gaussian_noise">Additive Gaussian Noise (AWGN)</option>
                <option value="powerline_50hz">50 Hz Powerline Hum Interference</option>
                <option value="powerline_60hz">60 Hz Powerline Hum Interference</option>
              </select>
            </div>

            {secondarySupportsDutyCycle && (
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    x2[n] Duty Cycle
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
                    {secondary.dutyCycle}%
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={5}
                  value={secondary.dutyCycle}
                  onChange={(e) =>
                    updateSecondary('dutyCycle', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>
            )}

            <div className="space-y-3">
              {secondarySupportsFrequency && (
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700 dark:text-slate-300">
                      Secondary Frequency (f₂)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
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
                      updateSecondary('frequency', Number(e.target.value))
                    }
                    className="w-full"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    Secondary Amplitude (A₂)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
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
                    updateSecondary('amplitude', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>

              {secondary.waveform !== 'white_noise' &&
                secondary.waveform !== 'gaussian_noise' && (
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-slate-700 dark:text-slate-300">
                        Secondary Phase Shift (φ₂)
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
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
                        updateSecondary('phaseDeg', Number(e.target.value))
                      }
                      className="w-full"
                    />
                  </div>
                )}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Radio className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Analog & Digital Passband Modulation Scheme
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'am_dsb_lc', label: 'AM (DSB-LC)' },
                    { id: 'dsb_sc', label: 'DSB-SC' },
                    { id: 'fm', label: 'FM' },
                    { id: 'ask', label: 'ASK (OOK)' },
                    { id: 'fsk', label: 'BFSK' },
                    { id: 'bpsk', label: 'BPSK' },
                  ] as { id: TelecomModulationType; label: string }[]
                ).map((scheme) => (
                  <button
                    key={scheme.id}
                    type="button"
                    onClick={() => updateSecondary('telecomType', scheme.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                      secondary.telecomType === scheme.id
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                        : 'bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                    }`}
                  >
                    {scheme.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  Carrier Frequency (f_c)
                </span>
                <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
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
                  updateSecondary('carrierFreq', Number(e.target.value))
                }
                className="w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  Carrier Amplitude (A_c)
                </span>
                <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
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
                  updateSecondary('carrierAmp', Number(e.target.value))
                }
                className="w-full"
              />
            </div>

            {secondary.telecomType === 'am_dsb_lc' && (
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700 dark:text-slate-300">
                      AM Modulation Index (m)
                    </span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        secondary.modIndexM > 1.0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      m = {secondary.modIndexM.toFixed(2)} (
                      {(secondary.modIndexM * 100).toFixed(0)}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={2.0}
                    step={0.05}
                    value={secondary.modIndexM}
                    onChange={(e) =>
                      updateSecondary('modIndexM', Number(e.target.value))
                    }
                    className="w-full"
                  />
                </div>

                {secondary.modIndexM > 1.0 && (
                  <div className="bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 rounded px-2.5 py-1.5 flex items-center gap-2 text-[11px] font-mono text-rose-800 dark:text-rose-300">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>Over-Modulation Envelope Distortion (m &gt; 1.0)</span>
                  </div>
                )}
              </div>
            )}

            {secondary.telecomType === 'fm' && (
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    FM Modulation Index (β / Δf)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    β = {secondary.fmBeta.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={10}
                  step={0.5}
                  value={secondary.fmBeta}
                  onChange={(e) =>
                    updateSecondary('fmBeta', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>
            )}

            {isDigitalTelecom && (
              <div className={`${SUBPANEL_CLASS} space-y-2`}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    8-Bit Binary Message Sequence
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {secondary.binaryBits.join('')}
                  </span>
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {secondary.binaryBits.map((bit, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleBinaryBit(idx)}
                      className={`py-1.5 rounded font-mono text-xs font-bold transition-colors ${
                        bit === 1
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {bit}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }
);

/* ============================================================================
 * 03. FOURIER SERIES HARMONIC SYNTHESIS PANEL (Memoized)
 * ============================================================================ */
interface FourierControlPanelProps {
  fourier: FourierSeriesParams;
  onChangeFourier: React.Dispatch<React.SetStateAction<FourierSeriesParams>>;
  activeHarmonicN: number;
  isAnimatingHarmonics: boolean;
  onToggleAnimateHarmonics: () => void;
  onManualHarmonicChange: (newN: number) => void;
}

const FourierControlPanel = React.memo<FourierControlPanelProps>(
  ({
    fourier,
    onChangeFourier,
    activeHarmonicN,
    isAnimatingHarmonics,
    onToggleAnimateHarmonics,
    onManualHarmonicChange,
  }) => {
    const updateFourier = <K extends keyof FourierSeriesParams>(
      key: K,
      value: FourierSeriesParams[K]
    ) => {
      onChangeFourier((prev) => ({ ...prev, [key]: value }));
    };

    return (
      <section
        id="fourier-section"
        className="bg-white dark:bg-slate-900/90 border border-emerald-400/50 dark:border-emerald-500/30 rounded-xl p-5 space-y-4 shadow-sm dark:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              03. Fourier Series Harmonic Synthesis
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
            N = {activeHarmonicN}
          </span>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="fourier-target-select"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Target Periodic Waveform
          </label>
          <select
            id="fourier-target-select"
            value={fourier.targetWave}
            onChange={(e) =>
              updateFourier('targetWave', e.target.value as FourierTargetWave)
            }
            className={SELECT_CLASS}
          >
            <option value="square">Square Wave (50% Duty Cycle)</option>
            <option value="rectangular">
              Rectangular Wave (25%, 50%, 75% Duty Cycle)
            </option>
            <option value="sawtooth">Sawtooth Wave</option>
            <option value="triangle">Triangular Wave</option>
          </select>
        </div>

        {fourier.targetWave === 'rectangular' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300">
                Rectangular Duty Cycle (a₀, aₙ, bₙ)
              </span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {fourier.dutyCycle}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[25, 50, 75].map((dc) => (
                <button
                  key={dc}
                  type="button"
                  onClick={() => updateFourier('dutyCycle', dc)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                    fourier.dutyCycle === dc
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                      : 'bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                  }`}
                >
                  {dc}% Duty
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              Number of Harmonics (N)
            </span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
              N = {fourier.harmonicsN}{' '}
              {isAnimatingHarmonics ? `(Step: ${activeHarmonicN})` : ''}
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={50}
            step={1}
            value={fourier.harmonicsN}
            onChange={(e) => onManualHarmonicChange(Number(e.target.value))}
            aria-label="Number of Harmonics N"
            className="w-full"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-500 mt-1">
            <span>N = 1 (Fundamental)</span>
            <span>N = 25</span>
            <span>N = 50 (Gibbs Limit)</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleAnimateHarmonics}
          className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors ${
            isAnimatingHarmonics
              ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm'
              : 'bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {isAnimatingHarmonics
              ? `Stop Build-up Animation (N = ${activeHarmonicN} / ${fourier.harmonicsN})`
              : 'Animate Harmonics Build-up (1 → N)'}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Wave Freq</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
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
                updateFourier('frequency', Number(e.target.value))
              }
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Amplitude</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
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
                updateFourier('amplitude', Number(e.target.value))
              }
              className="w-full"
            />
          </div>
        </div>
      </section>
    );
  }
);

/* ============================================================================
 * 04. A. NAGOOR KANI FILTER DESIGN STUDIO PANEL (Memoized)
 * ============================================================================ */
interface FilterStudioPanelProps {
  fir: FIRFilterParams;
  onChangeFir: React.Dispatch<React.SetStateAction<FIRFilterParams>>;
  samplingRate: number;
}

const FilterStudioPanel = React.memo<FilterStudioPanelProps>(
  ({ fir, onChangeFir, samplingRate }) => {
    const updateFir = <K extends keyof FIRFilterParams>(
      key: K,
      value: FIRFilterParams[K]
    ) => {
      onChangeFir((prev) => ({ ...prev, [key]: value }));
    };

    return (
      <section id="dsp-section" className={SECTION_CLASS}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              04. A. Nagoor Kani Filter Studio
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => updateFir('activeTab', 'fir')}
            className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              fir.activeTab === 'fir'
                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            FIR Filter Design
          </button>
          <button
            type="button"
            onClick={() => updateFir('activeTab', 'iir')}
            className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              fir.activeTab === 'iir'
                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            IIR Filter Design
          </button>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Filter Frequency Response Type
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'lowpass', label: 'Low-Pass (LPF)' },
                { id: 'highpass', label: 'High-Pass (HPF)' },
                { id: 'bandpass', label: 'Band-Pass (BPF)' },
                { id: 'notch', label: 'Band-Stop / Notch' },
              ] as { id: FIRFilterType; label: string }[]
            ).map((ft) => (
              <button
                key={ft.id}
                type="button"
                onClick={() => updateFir('type', ft.id)}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  fir.type === ft.id
                    ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 font-semibold'
                    : 'bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                }`}
              >
                {ft.label}
              </button>
            ))}
          </div>
        </div>

        {fir.activeTab === 'fir' ? (
          <div className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="fir-method-select"
                className="block text-xs text-slate-700 dark:text-slate-300"
              >
                FIR Synthesis Technique
              </label>
              <select
                id="fir-method-select"
                value={fir.designMethod}
                onChange={(e) =>
                  updateFir('designMethod', e.target.value as FIRDesignMethod)
                }
                className={SELECT_CLASS}
              >
                <option value="window">Fourier Series Window Method (w[n])</option>
                <option value="freq_sampling">
                  Frequency Sampling Method (H(k))
                </option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  {fir.type === 'bandpass' || fir.type === 'notch'
                    ? 'Lower Cutoff (f_c1)'
                    : 'Cutoff Frequency (f_c)'}
                </span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {fir.cutoffLow} Hz
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={Math.max(10, Math.floor(samplingRate / 2 - 20))}
                step={samplingRate > 2000 ? 50 : 1}
                value={Math.min(Math.max(10, Math.floor(samplingRate / 2 - 20)), fir.cutoffLow)}
                onChange={(e) => updateFir('cutoffLow', Number(e.target.value))}
                className="w-full"
              />
            </div>

            {(fir.type === 'bandpass' || fir.type === 'notch') && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    Upper Cutoff (f_c2)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {fir.cutoffHigh} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={Math.min(
                    Math.max(10, Math.floor(samplingRate / 2 - 25)),
                    fir.cutoffLow + (samplingRate > 2000 ? 50 : 2)
                  )}
                  max={Math.max(15, Math.floor(samplingRate / 2 - 20))}
                  step={samplingRate > 2000 ? 50 : 1}
                  value={Math.min(Math.max(15, Math.floor(samplingRate / 2 - 20)), fir.cutoffHigh)}
                  onChange={(e) =>
                    updateFir('cutoffHigh', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-400">
                    Length N (Odd/Even)
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
                    N = {fir.order}
                  </span>
                </div>
                <input
                  type="range"
                  min={7}
                  max={81}
                  step={1}
                  value={fir.order}
                  onChange={(e) => updateFir('order', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              {fir.designMethod === 'window' && (
                <div>
                  <label
                    htmlFor="fir-window-select"
                    className="block text-xs text-slate-600 dark:text-slate-400 mb-1"
                  >
                    Window w[n]
                  </label>
                  <select
                    id="fir-window-select"
                    value={fir.window}
                    onChange={(e) =>
                      updateFir('window', e.target.value as FIRWindowType)
                    }
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="hamming">Hamming Window</option>
                    <option value="hanning">Hanning Window</option>
                    <option value="blackman">Blackman Window</option>
                    <option value="bartlett">Bartlett (Triangular)</option>
                    <option value="rectangular">Rectangular Window</option>
                    <option value="kaiser">Kaiser Window (β)</option>
                  </select>
                </div>
              )}
            </div>

            {fir.designMethod === 'window' && fir.window === 'kaiser' && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    Kaiser Ripple Parameter (β)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-300">
                    β = {fir.kaiserBeta.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={0.25}
                  value={fir.kaiserBeta}
                  onChange={(e) =>
                    updateFir('kaiserBeta', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="iir-approx-select"
                  className="block text-xs text-slate-600 dark:text-slate-400 mb-1"
                >
                  Approximation
                </label>
                <select
                  id="iir-approx-select"
                  value={fir.iirApprox}
                  onChange={(e) =>
                    updateFir('iirApprox', e.target.value as IIRApproxType)
                  }
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="butterworth">Butterworth</option>
                  <option value="chebyshev1">Chebyshev Type-I</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="iir-method-select"
                  className="block text-xs text-slate-600 dark:text-slate-400 mb-1"
                >
                  Mapping s → z
                </label>
                <select
                  id="iir-method-select"
                  value={fir.iirMethod}
                  onChange={(e) =>
                    updateFir('iirMethod', e.target.value as IIRMappingMethod)
                  }
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="blt">Bilinear (BLT)</option>
                  <option value="impulse_invariance">Impulse Invariance</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    Passband f_p
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {fir.iirFp} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={Math.max(20, Math.floor(samplingRate / 2 - 40))}
                  step={samplingRate > 2000 ? 50 : 1}
                  value={Math.min(Math.max(20, Math.floor(samplingRate / 2 - 40)), fir.iirFp)}
                  onChange={(e) => updateFir('iirFp', Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-700 dark:text-slate-300">
                    Stopband f_s
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-cyan-400">
                    {fir.iirFsStop} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={Math.max(30, Math.floor(samplingRate / 2 - 20))}
                  step={samplingRate > 2000 ? 50 : 1}
                  value={Math.min(Math.max(30, Math.floor(samplingRate / 2 - 20)), fir.iirFsStop)}
                  onChange={(e) =>
                    updateFir('iirFsStop', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-400">
                    Pass Ripple α_p
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
                    {fir.iirAlphaP.toFixed(1)} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={6.0}
                  step={0.5}
                  value={fir.iirAlphaP}
                  onChange={(e) =>
                    updateFir('iirAlphaP', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-400">
                    Stop Attn α_s
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
                    {fir.iirAlphaS.toFixed(0)} dB
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={60}
                  step={2}
                  value={fir.iirAlphaS}
                  onChange={(e) =>
                    updateFir('iirAlphaS', Number(e.target.value))
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300">
                  Order N Override
                </span>
                <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {fir.iirManualOrder === 0
                    ? 'Auto (From α_p, α_s)'
                    : `Manual N = ${fir.iirManualOrder}`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={1}
                value={fir.iirManualOrder}
                onChange={(e) =>
                  updateFir('iirManualOrder', Number(e.target.value))
                }
                className="w-full"
              />
            </div>
          </div>
        )}
      </section>
    );
  }
);

/* ============================================================================
 * 05. ADC QUANTIZATION & CROSS-CORRELATION PANEL (Memoized)
 * ============================================================================ */
interface AdcCorrelationPanelProps {
  quantBits: number;
  onChangeQuantBits: (bits: number) => void;
  corrTarget: 'mixed' | 'x2' | 'filtered';
  onChangeCorrTarget: (target: 'mixed' | 'x2' | 'filtered') => void;
}

const AdcCorrelationPanel = React.memo<AdcCorrelationPanelProps>(
  ({ quantBits, onChangeQuantBits, corrTarget, onChangeCorrTarget }) => {
    return (
      <section id="adc-section" className={SECTION_CLASS}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Binary className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              05. ADC Quantization & Cross-Correlation
            </h2>
          </div>
        </div>

        {/* ADC Quantization Controls */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              ADC Quantization Resolution
            </span>
            <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-300">
              {quantBits}-bit ({Math.pow(2, quantBits)} levels)
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[2, 3, 5, 8].map((bits) => (
              <button
                key={bits}
                type="button"
                onClick={() => onChangeQuantBits(bits)}
                className={`py-1 px-2 rounded text-xs font-mono tabular-nums transition-colors ${
                  quantBits === bits
                    ? 'bg-amber-600 dark:bg-amber-500 text-white dark:text-slate-950 font-semibold'
                    : 'bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700'
                }`}
              >
                {bits}-Bit
              </button>
            ))}
          </div>

          <input
            type="range"
            min={1}
            max={12}
            step={1}
            value={quantBits}
            onChange={(e) => onChangeQuantBits(Number(e.target.value))}
            aria-label="ADC Quantization Bit Depth"
            className="w-full"
          />
          <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
            Theoretical SQNR ≈ 6.02·B + 1.76 = {(6.02 * quantBits + 1.76).toFixed(1)} dB
          </p>
        </div>

        {/* Cross-Correlation Reference Selector */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <GitCompare className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              Cross-Correlation Pair R_xy[k]
            </span>
          </div>
          <select
            value={corrTarget}
            onChange={(e) =>
              onChangeCorrTarget(e.target.value as 'mixed' | 'x2' | 'filtered')
            }
            aria-label="Cross-Correlation Signal Pair"
            className={SELECT_CLASS}
          >
            <option value="mixed">Primary x1[n] vs. Mixed/Modulated Signal</option>
            <option value="x2">Primary x1[n] vs. Secondary Signal x2[n]</option>
            <option value="filtered">
              Primary x1[n] vs. Digital Filter Output y[n]
            </option>
          </select>
        </div>
      </section>
    );
  }
);

export const ControlSidebar: React.FC<ControlSidebarProps> = ({
  visibleModule = 'all',
  primary,
  onChangePrimary,
  nyquist,
  secondary,
  onChangeSecondary,
  fourier,
  onChangeFourier,
  activeHarmonicN,
  isAnimatingHarmonics,
  onToggleAnimateHarmonics,
  onManualHarmonicChange,
  fir,
  onChangeFir,
  quantBits,
  onChangeQuantBits,
  corrTarget,
  onChangeCorrTarget,
}) => {
  const showAll = visibleModule === 'all';

  return (
    <aside className="flex flex-col gap-5">
      {(showAll || visibleModule === 'signals') && (
        <PrimarySignalPanel
          primary={primary}
          onChangePrimary={onChangePrimary}
          nyquist={nyquist}
        />
      )}

      {(showAll || visibleModule === 'mixing') && (
        <MixingTelecomPanel
          secondary={secondary}
          onChangeSecondary={onChangeSecondary}
        />
      )}

      {(showAll || visibleModule === 'fourier') && (
        <FourierControlPanel
          fourier={fourier}
          onChangeFourier={onChangeFourier}
          activeHarmonicN={activeHarmonicN}
          isAnimatingHarmonics={isAnimatingHarmonics}
          onToggleAnimateHarmonics={onToggleAnimateHarmonics}
          onManualHarmonicChange={onManualHarmonicChange}
        />
      )}

      {(showAll || visibleModule === 'filter') && (
        <FilterStudioPanel
          fir={fir}
          onChangeFir={onChangeFir}
          samplingRate={primary.samplingRate}
        />
      )}

      {(showAll || visibleModule === 'adc') && (
        <AdcCorrelationPanel
          quantBits={quantBits}
          onChangeQuantBits={onChangeQuantBits}
          corrTarget={corrTarget}
          onChangeCorrTarget={onChangeCorrTarget}
        />
      )}
    </aside>
  );
};
