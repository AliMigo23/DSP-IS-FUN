/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  GraduationCap,
  Sun,
  Moon,
  LayoutGrid,
  Columns,
  ChevronDown,
  Volume2,
  VolumeX,
  Repeat,
  Square,
  ArrowLeftRight,
  Sparkles,
} from 'lucide-react';
import {
  PrimarySignalParams,
  SecondarySignalParams,
  FourierSeriesParams,
  FIRFilterParams,
  DEFAULT_ECG_PARAMS,
  generateWaveform,
  computeNyquistAnalysis,
  mixSignals,
  synthesizeFourierSeries,
  applyDigitalFilterStudio,
  quantizeSignal,
  computeCrossCorrelation,
} from './lib/signalProcessing';
import {
  audioController,
  AudioEngineSnapshot,
  AudioScalingMode,
} from './lib/audioEngine';
import { LabTheme } from './lib/exportUtils';
import { ControlSidebar, LabModuleTab } from './components/ControlSidebar';
import { ChartCard, SignalTrace } from './components/ChartCard';
import { FourierChartCard } from './components/FourierChartCard';
import { FilterDesignStudioCard } from './components/FilterDesignStudioCard';
import {
  FullscreenChartModal,
  FullscreenChartKey,
} from './components/FullscreenChartModal';
import { PrintableDesignSheet } from './components/PrintableDesignSheet';

const INITIAL_PRIMARY: PrimarySignalParams = {
  waveform: 'ecg',
  frequency: 2.0,
  amplitude: 1.0,
  phaseDeg: 0,
  dutyCycle: 50,
  samplingRate: 500,
  duration: 3.0,
  showDiscreteSamples: false,
  ecg: { ...DEFAULT_ECG_PARAMS },
};

const INITIAL_SECONDARY: SecondarySignalParams = {
  enabled: true,
  sectionMode: 'mixing',
  waveform: 'sine',
  frequency: 5.0,
  amplitude: 0.35,
  phaseDeg: 45,
  dutyCycle: 50,
  operation: 'add',
  telecomType: 'am_dsb_lc',
  carrierFreq: 25.0,
  carrierAmp: 1.0,
  modIndexM: 0.75,
  fmBeta: 3.0,
  binaryBits: [1, 0, 1, 1, 0, 0, 1, 0],
};

const INITIAL_FOURIER: FourierSeriesParams = {
  targetWave: 'square',
  dutyCycle: 50,
  harmonicsN: 15,
  frequency: 1.5,
  amplitude: 1.0,
  showIndividualHarmonics: true,
};

const INITIAL_FIR: FIRFilterParams = {
  activeTab: 'fir',
  designMethod: 'window',
  type: 'lowpass',
  cutoffLow: 18,
  cutoffHigh: 45,
  notchFreq: 50,
  order: 41,
  window: 'hamming',
  kaiserBeta: 4.5,
  iirApprox: 'butterworth',
  iirMethod: 'blt',
  iirFp: 18,
  iirFsStop: 45,
  iirAlphaP: 1.0,
  iirAlphaS: 24.0,
  iirManualOrder: 0,
};

const LECTURE_TABS: { id: LabModuleTab; label: string; shortLabel: string }[] = [
  { id: 'signals', label: '01. Signals & Nyquist', shortLabel: '01. Signals' },
  { id: 'mixing', label: '02. Mixing & Telecom', shortLabel: '02. Mixing' },
  { id: 'fourier', label: '03. Fourier Series', shortLabel: '03. Fourier' },
  { id: 'filter', label: '04. Nagoor Kani Filter Studio', shortLabel: '04. Filter Studio' },
  { id: 'adc', label: '05. ADC & Correlation', shortLabel: '05. ADC & Corr' },
];

interface LectureDemoPreset {
  id: string;
  title: string;
  subtitle: string;
  targetTab: LabModuleTab;
}

const LECTURE_DEMOS: LectureDemoPreset[] = [
  {
    id: 'ecg_50hz',
    title: '1. ECG 50Hz Powerline Removal',
    subtitle: '75 BPM ECG + 50Hz hum recovered cleanly via FIR Notch Filter',
    targetTab: 'filter',
  },
  {
    id: 'nyquist_aliasing',
    title: '2. Nyquist Aliasing Violation',
    subtitle: 'f₀ = 40 Hz sampled at Fs = 50 Hz → Aliased phantom wave (10 Hz)',
    targetTab: 'signals',
  },
  {
    id: 'gibbs_square',
    title: '3. Gibbs Phenomenon (Square Wave)',
    subtitle: '50% Square Wave harmonic convergence animated from N = 1 → 35',
    targetTab: 'fourier',
  },
  {
    id: 'am_overmod',
    title: '4. AM Over-Modulation Distortion',
    subtitle: 'Telecom AM DSB-LC with m = 1.50 showing envelope phase reversal',
    targetTab: 'mixing',
  },
  {
    id: 'adc_quant',
    title: '5. ADC Quantization Noise (3-Bit vs 8-Bit)',
    subtitle: '3-Bit staircase quantization & sawtooth error e[n] on clean Sine',
    targetTab: 'adc',
  },
  {
    id: 'iir_cheb_butter',
    title: '6. Butterworth vs Chebyshev Cut-off',
    subtitle: 'Nagoor Kani IIR Studio comparing Pole-Zero stability & Bode roll-off',
    targetTab: 'filter',
  },
];

export default function App() {
  // Professor / Classroom Display & Workspace Modes (Defaults: Lab Dark + Focused Lecture Tabs)
  const [theme, setTheme] = useState<LabTheme>('dark');
  const [viewMode, setViewMode] = useState<'tabs' | 'full'>('tabs');
  const [activeTab, setActiveTab] = useState<LabModuleTab>('signals');
  const [fullscreenChart, setFullscreenChart] = useState<FullscreenChartKey | null>(null);
  const [demosOpen, setDemosOpen] = useState<boolean>(false);
  const [activeDemoLabel, setActiveDemoLabel] = useState<string | null>(null);
  const demosMenuRef = useRef<HTMLDivElement | null>(null);

  // DSP Laboratory Parameter States
  const [primary, setPrimary] = useState<PrimarySignalParams>(INITIAL_PRIMARY);
  const [secondary, setSecondary] = useState<SecondarySignalParams>(INITIAL_SECONDARY);
  const [fourier, setFourier] = useState<FourierSeriesParams>(INITIAL_FOURIER);

  // Harmonic animation build-up state (1 -> fourier.harmonicsN)
  const [activeHarmonicN, setActiveHarmonicN] = useState<number>(INITIAL_FOURIER.harmonicsN);
  const [isAnimatingHarmonics, setIsAnimatingHarmonics] = useState<boolean>(false);

  const [fir, setFir] = useState<FIRFilterParams>(INITIAL_FIR);
  const [showOriginalFilterOverlay, setShowOriginalFilterOverlay] = useState<boolean>(true);
  const [quantBits, setQuantBits] = useState<number>(3);
  const [corrTarget, setCorrTarget] = useState<'mixed' | 'x2' | 'filtered'>('mixed');
  const [resetKey, setResetKey] = useState<number>(0);

  // Global Studio Audio State
  const [audioSnap, setAudioSnap] = useState<AudioEngineSnapshot>(() =>
    audioController.getSnapshot()
  );

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Subscribe to Global Web Audio Controller
  useEffect(() => {
    return audioController.subscribe(setAudioSnap);
  }, []);

  // Close Lecture Demos dropdown on outside click
  useEffect(() => {
    if (!demosOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (demosMenuRef.current && !demosMenuRef.current.contains(e.target as Node)) {
        setDemosOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [demosOpen]);

  // Keep activeHarmonicN synced when not animating
  useEffect(() => {
    if (!isAnimatingHarmonics) {
      setActiveHarmonicN(fourier.harmonicsN);
    }
  }, [fourier.harmonicsN, isAnimatingHarmonics]);

  // Step harmonic N smoothly from 1 up to fourier.harmonicsN when animating
  useEffect(() => {
    if (!isAnimatingHarmonics) return;
    const stepDelay = fourier.harmonicsN > 25 ? 260 : 380;
    const timer = window.setInterval(() => {
      setActiveHarmonicN((prev) => {
        if (prev >= fourier.harmonicsN) {
          return 1;
        }
        return prev + 1;
      });
    }, stepDelay);

    return () => window.clearInterval(timer);
  }, [isAnimatingHarmonics, fourier.harmonicsN]);

  const handleToggleAnimateHarmonics = useCallback(() => {
    setIsAnimatingHarmonics((prev) => {
      const next = !prev;
      if (next) {
        setActiveHarmonicN(1);
      } else {
        setActiveHarmonicN(fourier.harmonicsN);
      }
      return next;
    });
  }, [fourier.harmonicsN]);

  const handleManualHarmonicChange = useCallback((newN: number) => {
    setIsAnimatingHarmonics(false);
    setFourier((prev) => ({ ...prev, harmonicsN: newN }));
    setActiveHarmonicN(newN);
  }, []);

  const handleResetAll = useCallback(() => {
    audioController.stop();
    setIsAnimatingHarmonics(false);
    setPrimary(INITIAL_PRIMARY);
    setSecondary(INITIAL_SECONDARY);
    setFourier(INITIAL_FOURIER);
    setActiveHarmonicN(INITIAL_FOURIER.harmonicsN);
    setFir(INITIAL_FIR);
    setShowOriginalFilterOverlay(true);
    setQuantBits(3);
    setCorrTarget('mixed');
    setActiveDemoLabel(null);
    setResetKey((prev) => prev + 1);
  }, []);

  // Apply One-Click Curated Classroom Lecture Demos
  const handleSelectDemo = useCallback((demoId: string) => {
    audioController.stop();
    setDemosOpen(false);
    setIsAnimatingHarmonics(false);

    switch (demoId) {
      case 'ecg_50hz': {
        setPrimary({
          ...INITIAL_PRIMARY,
          waveform: 'ecg',
          amplitude: 1.0,
          phaseDeg: 0,
          samplingRate: 500,
          duration: 3.0,
          showDiscreteSamples: false,
          ecg: { ...DEFAULT_ECG_PARAMS, heartRate: 75 },
        });
        setSecondary({
          ...INITIAL_SECONDARY,
          enabled: true,
          sectionMode: 'mixing',
          waveform: 'powerline_50hz',
          frequency: 50,
          amplitude: 0.4,
          phaseDeg: 0,
          operation: 'add',
        });
        setFir({
          ...INITIAL_FIR,
          activeTab: 'fir',
          designMethod: 'window',
          type: 'notch',
          cutoffLow: 46,
          cutoffHigh: 54,
          notchFreq: 50,
          order: 61,
          window: 'hamming',
        });
        setShowOriginalFilterOverlay(true);
        setActiveTab('filter');
        setActiveDemoLabel('ECG 50Hz Powerline Removal');
        break;
      }
      case 'nyquist_aliasing': {
        setPrimary({
          ...INITIAL_PRIMARY,
          waveform: 'sine',
          frequency: 40,
          amplitude: 1.2,
          phaseDeg: 0,
          samplingRate: 50,
          duration: 1.0,
          showDiscreteSamples: true,
        });
        setSecondary((prev) => ({ ...prev, enabled: false }));
        setActiveTab('signals');
        setActiveDemoLabel('Nyquist Aliasing Violation');
        break;
      }
      case 'gibbs_square': {
        setFourier({
          targetWave: 'square',
          dutyCycle: 50,
          harmonicsN: 35,
          frequency: 1.5,
          amplitude: 1.0,
          showIndividualHarmonics: true,
        });
        setActiveHarmonicN(1);
        setIsAnimatingHarmonics(true);
        setActiveTab('fourier');
        setActiveDemoLabel('Gibbs Phenomenon (Square Wave)');
        break;
      }
      case 'am_overmod': {
        setPrimary({
          ...INITIAL_PRIMARY,
          waveform: 'sine',
          frequency: 2.0,
          amplitude: 1.0,
          phaseDeg: 0,
          samplingRate: 500,
          duration: 2.0,
          showDiscreteSamples: false,
        });
        setSecondary({
          ...INITIAL_SECONDARY,
          enabled: true,
          sectionMode: 'telecom',
          telecomType: 'am_dsb_lc',
          carrierFreq: 24,
          carrierAmp: 1.0,
          modIndexM: 1.5,
        });
        setActiveTab('mixing');
        setActiveDemoLabel('AM Over-Modulation Distortion');
        break;
      }
      case 'adc_quant': {
        setPrimary({
          ...INITIAL_PRIMARY,
          waveform: 'sine',
          frequency: 2.0,
          amplitude: 1.2,
          phaseDeg: 0,
          samplingRate: 400,
          duration: 1.5,
          showDiscreteSamples: false,
        });
        setSecondary((prev) => ({ ...prev, enabled: false }));
        setFir({
          ...INITIAL_FIR,
          activeTab: 'fir',
          designMethod: 'window',
          type: 'lowpass',
          cutoffLow: 80,
          order: 31,
          window: 'hamming',
        });
        setQuantBits(3);
        setCorrTarget('filtered');
        setActiveTab('adc');
        setActiveDemoLabel('ADC Quantization Noise (3-Bit vs 8-Bit)');
        break;
      }
      case 'iir_cheb_butter': {
        setPrimary({
          ...INITIAL_PRIMARY,
          waveform: 'ecg',
          amplitude: 1.0,
          phaseDeg: 0,
          samplingRate: 500,
          duration: 3.0,
          showDiscreteSamples: false,
          ecg: { ...DEFAULT_ECG_PARAMS, heartRate: 72 },
        });
        setSecondary({
          ...INITIAL_SECONDARY,
          enabled: true,
          sectionMode: 'mixing',
          waveform: 'powerline_50hz',
          frequency: 50,
          amplitude: 0.35,
          phaseDeg: 0,
          operation: 'add',
        });
        setFir({
          ...INITIAL_FIR,
          activeTab: 'iir',
          type: 'lowpass',
          iirApprox: 'chebyshev1',
          iirMethod: 'blt',
          iirFp: 18,
          iirFsStop: 38,
          iirAlphaP: 1.5,
          iirAlphaS: 30,
          iirManualOrder: 0,
        });
        setShowOriginalFilterOverlay(true);
        setActiveTab('filter');
        setActiveDemoLabel('Butterworth vs Chebyshev Cut-off');
        break;
      }
      default:
        break;
    }

    setResetKey((prev) => prev + 1);
  }, []);

  /* ==========================================================================
   * GRANULAR MEMOIZED DSP COMPUTATION PIPELINE
   * Each stage recalculates strictly when its own upstream dependencies change
   * ========================================================================== */

  // Keep FIR/IIR filter cutoffs safely inside [1, Fs/2 - 20] and auto-scale into speech range on 16kHz mic capture
  useEffect(() => {
    const maxFc = Math.max(10, Math.floor(primary.samplingRate / 2 - 20));
    setFir((prev) => {
      if (primary.waveform === 'live_mic' && primary.samplingRate >= 4000 && prev.cutoffLow < 100) {
        return {
          ...prev,
          cutoffLow: Math.min(maxFc - 50, 1200),
          cutoffHigh: Math.min(maxFc, 3500),
          iirFp: Math.min(maxFc - 50, 1200),
          iirFsStop: Math.min(maxFc, 2400),
        };
      }
      const nextLow = Math.min(maxFc - 2, Math.max(1, prev.cutoffLow));
      const nextHigh = Math.min(maxFc, Math.max(nextLow + 2, prev.cutoffHigh));
      const nextFp = Math.min(maxFc - 10, Math.max(2, prev.iirFp));
      const nextFsStop = Math.min(maxFc, Math.max(nextFp + 5, prev.iirFsStop));
      if (
        nextLow === prev.cutoffLow &&
        nextHigh === prev.cutoffHigh &&
        nextFp === prev.iirFp &&
        nextFsStop === prev.iirFsStop
      ) {
        return prev;
      }
      return {
        ...prev,
        cutoffLow: nextLow,
        cutoffHigh: nextHigh,
        iirFp: nextFp,
        iirFsStop: nextFsStop,
      };
    });
  }, [primary.samplingRate, primary.waveform]);

  // 1. Primary Signal x1[n]
  const x1Result = useMemo(() => {
    return generateWaveform(primary.waveform, {
      frequency: primary.frequency,
      amplitude: primary.amplitude,
      phaseDeg: primary.phaseDeg,
      dutyCycle: primary.dutyCycle,
      samplingRate: primary.samplingRate,
      duration: primary.duration,
      ecg: primary.ecg,
      noiseSeedOffset: 101,
      micSamples: primary.micSamples,
      micNativeSampleRate: primary.micNativeSampleRate,
    });
  }, [primary]);

  // 1b. Nyquist & Aliasing Analysis
  const nyquistResult = useMemo(() => {
    return computeNyquistAnalysis(primary, x1Result.time);
  }, [primary, x1Result.time]);

  // 2. Secondary Signal x2[n]
  const x2Result = useMemo(() => {
    return generateWaveform(secondary.waveform, {
      frequency: secondary.frequency,
      amplitude: secondary.amplitude,
      phaseDeg: secondary.phaseDeg,
      dutyCycle: secondary.dutyCycle,
      samplingRate: primary.samplingRate,
      duration: primary.duration,
      ecg: primary.ecg,
      noiseSeedOffset: 709,
    });
  }, [secondary, primary.samplingRate, primary.duration, primary.ecg]);

  // 3. Mixed / Superposed / Telecom Modulated Signal
  const mixResult = useMemo(() => {
    return mixSignals(
      x1Result.values,
      x2Result.values,
      secondary.enabled,
      secondary.operation,
      x1Result.time,
      secondary
    );
  }, [x1Result.values, x2Result.values, x1Result.time, secondary]);

  // 4. Fourier Series Harmonic Synthesis (Isolated from Filter/ADC/Mixing sliders & capped <= 1000 Hz)
  const fourierResult = useMemo(() => {
    return synthesizeFourierSeries(
      {
        ...fourier,
        harmonicsN: activeHarmonicN,
      },
      Math.min(1000, Math.max(400, primary.samplingRate)),
      Math.min(3.0, primary.duration)
    );
  }, [fourier, activeHarmonicN, primary.samplingRate, primary.duration]);

  // 5. A. Nagoor Kani Digital Filter Studio (FIR & IIR)
  const filterStudioResult = useMemo(() => {
    return applyDigitalFilterStudio(mixResult.mixed, primary.samplingRate, fir);
  }, [mixResult.mixed, primary.samplingRate, fir]);

  // 6. ADC Quantization
  const quantResult = useMemo(() => {
    return quantizeSignal(filterStudioResult.filtered, quantBits);
  }, [filterStudioResult.filtered, quantBits]);

  // 7. Cross-Correlation R_xy[k]
  const corrResult = useMemo(() => {
    const targetSignal =
      corrTarget === 'x2'
        ? x2Result.values
        : corrTarget === 'filtered'
        ? filterStudioResult.filtered
        : mixResult.mixed;
    return computeCrossCorrelation(
      x1Result.values,
      targetSignal,
      primary.samplingRate,
      140
    );
  }, [
    corrTarget,
    x1Result.values,
    x2Result.values,
    filterStudioResult.filtered,
    mixResult.mixed,
    primary.samplingRate,
  ]);

  const abAudioScaling: AudioScalingMode =
    primary.waveform === 'live_mic' || primary.samplingRate >= 2000
      ? 'realtime'
      : 'audible_x50';

  // Live audio hot-swap for Global A/B Filter Audition channel
  useEffect(() => {
    if (audioSnap.activeId === 'global-ab-original') {
      audioController.updateLiveSignal(
        'global-ab-original',
        mixResult.mixed,
        primary.samplingRate,
        abAudioScaling,
        'A: Original Input (x_mix)'
      );
    } else if (audioSnap.activeId === 'global-ab-filtered') {
      audioController.updateLiveSignal(
        'global-ab-filtered',
        filterStudioResult.filtered,
        primary.samplingRate,
        abAudioScaling,
        'B: Filtered Output (y[n])'
      );
    }
  }, [
    audioSnap.activeId,
    mixResult.mixed,
    filterStudioResult.filtered,
    primary.samplingRate,
    abAudioScaling,
  ]);

  // Global A/B Switch handler: toggles between Original Input (A) and Filtered Output (B)
  const handleAbAudition = useCallback(
    (mode: 'original' | 'filtered') => {
      audioController.setAbMode(mode);
      if (mode === 'original') {
        audioController.playSignal(
          'global-ab-original',
          mixResult.mixed,
          primary.samplingRate,
          abAudioScaling,
          'A: Original Input (x_mix)'
        );
      } else {
        audioController.playSignal(
          'global-ab-filtered',
          filterStudioResult.filtered,
          primary.samplingRate,
          abAudioScaling,
          'B: Filtered Output (y[n])'
        );
      }
    },
    [mixResult.mixed, filterStudioResult.filtered, primary.samplingRate, abAudioScaling]
  );

  // Build traces for Chart 1 (Primary Signal + Nyquist Discrete Samples & Aliasing Phantom Wave)
  const primaryTraces: SignalTrace[] = useMemo(() => {
    const traces: SignalTrace[] = [
      {
        label: `x1[n] (${primary.waveform.toUpperCase()})`,
        data: x1Result.values,
        color: '#10b981',
        lineWidth: 2.2,
        showDiscreteStems: primary.showDiscreteSamples,
      },
    ];

    if (nyquistResult.isAliased) {
      traces.push({
        label: `Aliased Phantom Wave (${nyquistResult.aliasFreqHz.toFixed(2)} Hz)`,
        data: nyquistResult.aliasedWave,
        color: '#f43f5e',
        lineWidth: 2.0,
        dashed: true,
      });
    }

    return traces;
  }, [
    primary.waveform,
    primary.showDiscreteSamples,
    x1Result.values,
    nyquistResult.isAliased,
    nyquistResult.aliasFreqHz,
    nyquistResult.aliasedWave,
  ]);

  // Build traces for Chart 2 (Mixing / Superposition / Overlay / Telecom Modulation)
  const mixingTraces: SignalTrace[] = useMemo(() => {
    if (!secondary.enabled) {
      return [
        {
          label: 'x1[n] (Bypassed Stage)',
          data: x1Result.values,
          color: '#10b981',
          lineWidth: 2,
        },
      ];
    }

    if (secondary.sectionMode === 'telecom') {
      const tTraces: SignalTrace[] = [];

      if (mixResult.upperEnvelope && mixResult.lowerEnvelope) {
        tTraces.push({
          label: 'Upper Envelope +E(t)',
          data: mixResult.upperEnvelope,
          color: 'rgba(245, 158, 11, 0.78)',
          lineWidth: 1.5,
          dashed: true,
        });
        tTraces.push({
          label: 'Lower Envelope -E(t)',
          data: mixResult.lowerEnvelope,
          color: 'rgba(245, 158, 11, 0.58)',
          lineWidth: 1.3,
          dashed: true,
        });
      }

      if (mixResult.basebandBitWave) {
        tTraces.push({
          label: `NRZ Bits (${secondary.binaryBits.join('')})`,
          data: mixResult.basebandBitWave,
          color: 'rgba(56, 189, 248, 0.60)',
          lineWidth: 1.5,
          stepped: true,
          dashed: true,
        });
      }

      tTraces.push({
        label: `Modulated Carrier (${secondary.telecomType.toUpperCase()})`,
        data: mixResult.mixed,
        color: '#10b981',
        lineWidth: 2.0,
      });

      return tTraces;
    }

    if (secondary.operation === 'overlay') {
      return [
        {
          label: 'Primary Signal x1[n]',
          data: x1Result.values,
          color: '#10b981',
          lineWidth: 2.2,
        },
        {
          label: 'Secondary Signal x2[n]',
          data: x2Result.values,
          color: '#06b6d4',
          lineWidth: 2.0,
        },
      ];
    }

    const opSymbol =
      secondary.operation === 'add'
        ? 'x1[n] + x2[n]'
        : secondary.operation === 'subtract'
        ? 'x1[n] - x2[n]'
        : 'x1[n] · x2[n]';

    return [
      {
        label: 'Primary Reference x1[n]',
        data: x1Result.values,
        color: 'rgba(148, 163, 184, 0.45)',
        lineWidth: 1.4,
        dashed: true,
      },
      {
        label: 'Secondary x2[n]',
        data: x2Result.values,
        color: 'rgba(6, 182, 212, 0.45)',
        lineWidth: 1.2,
      },
      {
        label: `Composite (${opSymbol})`,
        data: mixResult.mixed,
        color: '#10b981',
        lineWidth: 2.2,
      },
    ];
  }, [secondary, x1Result.values, x2Result.values, mixResult]);

  // Build traces for Chart 4b (Filtered Time-Domain Output with toggleable Original Overlay)
  const filteredTraces: SignalTrace[] = useMemo(() => {
    const list: SignalTrace[] = [];
    if (showOriginalFilterOverlay) {
      list.push({
        label: 'Original Mixed Input x_mix[n]',
        data: mixResult.mixed,
        color: 'rgba(148, 163, 184, 0.48)',
        lineWidth: 1.5,
        dashed: true,
      });
    }
    list.push({
      label: `${fir.activeTab.toUpperCase()} Filtered Output (${fir.type.toUpperCase()})`,
      data: filterStudioResult.filtered,
      color: '#10b981',
      lineWidth: 2.2,
    });
    return list;
  }, [
    showOriginalFilterOverlay,
    mixResult.mixed,
    filterStudioResult.filtered,
    fir.activeTab,
    fir.type,
  ]);

  // Helper renderer for each chart card (reused seamlessly in both main grid and Fullscreen Modal)
  const renderPrimaryCard = (isFs = false) => (
    <ChartCard
      chartId={isFs ? 'fs-primary' : 'chart-primary'}
      title="Primary Signal Generator Output — x1[n]"
      subtitle="Discrete-time synthesis with Nyquist sampling rate verification and aliasing phantom curve"
      timeData={x1Result.time}
      defaultScrolling={false}
      resetKey={resetKey}
      height={isFs ? 390 : 260}
      theme={theme}
      audioSignal={x1Result.values}
      audioSamplingRate={primary.samplingRate}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('primary')}
      isFullscreenView={isFs}
      warningBanner={
        nyquistResult.isAliased
          ? `ALIASING DETECTED (Fs < 2·f₀): Sampling at ${primary.samplingRate} Hz violates Nyquist rate (${nyquistResult.nyquistRate.toFixed(
              1
            )} Hz). Apparent folded frequency f_alias = ${nyquistResult.aliasFreqHz.toFixed(
              2
            )} Hz.`
          : null
      }
      traces={primaryTraces}
      metrics={[
        { label: 'Waveform', value: primary.waveform.toUpperCase() },
        {
          label: 'Fundamental f₀',
          value:
            primary.waveform === 'ecg'
              ? `${primary.ecg.heartRate} BPM (${nyquistResult.f0.toFixed(2)} Hz)`
              : `${nyquistResult.f0.toFixed(1)} Hz`,
        },
        { label: 'Nyquist 2·f₀', value: `${nyquistResult.nyquistRate.toFixed(1)} Hz` },
        { label: 'Ratio Fs/f₀', value: `${nyquistResult.ratioFsToF0.toFixed(2)}x` },
        { label: 'Amplitude', value: `${primary.amplitude.toFixed(2)} V` },
        { label: 'Phase Shift', value: `${primary.phaseDeg}°` },
      ]}
    />
  );

  const renderMixingCard = (isFs = false) => (
    <ChartCard
      chartId={isFs ? 'fs-mixing' : 'chart-mixing'}
      title={
        secondary.sectionMode === 'telecom'
          ? `Telecommunications & Passband Modulation — ${secondary.telecomType.toUpperCase()}`
          : 'Signal Mixing, Superposition & Comparison — x1[n] & x2[n]'
      }
      subtitle={
        secondary.sectionMode === 'telecom'
          ? 'Analog & digital carrier modulation (AM DSB-LC, DSB-SC, FM, ASK, BFSK, BPSK) with envelope tracking'
          : secondary.operation === 'overlay'
          ? 'Dual-channel overlay comparing phase shift and amplitude scaling between x1[n] and x2[n]'
          : 'Resulting composite waveform feeding into downstream FIR/IIR filtering, quantization, and correlation'
      }
      timeData={x1Result.time}
      defaultScrolling={false}
      resetKey={resetKey}
      height={isFs ? 390 : 260}
      theme={theme}
      audioSignal={mixResult.mixed}
      audioSamplingRate={primary.samplingRate}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('mixing')}
      isFullscreenView={isFs}
      warningBanner={
        mixResult.overModulatedAlert
          ? `OVER-MODULATION ENVELOPE DISTORTION (m = ${secondary.modIndexM.toFixed(
              2
            )} > 1.0): Carrier envelope crosses zero causing phase reversal distortion.`
          : null
      }
      traces={mixingTraces}
      metrics={
        secondary.sectionMode === 'telecom'
          ? [
              { label: 'Modulation Scheme', value: secondary.telecomType.toUpperCase() },
              { label: 'Carrier f_c', value: `${secondary.carrierFreq.toFixed(1)} Hz` },
              { label: 'Carrier A_c', value: `${secondary.carrierAmp.toFixed(2)} V` },
              ...(secondary.telecomType === 'am_dsb_lc'
                ? [
                    {
                      label: 'Mod Index m',
                      value: `${secondary.modIndexM.toFixed(2)} (${(
                        secondary.modIndexM * 100
                      ).toFixed(0)}%)`,
                    },
                  ]
                : []),
              ...(secondary.telecomType === 'fm'
                ? [{ label: 'FM Index β', value: secondary.fmBeta.toFixed(1) }]
                : []),
            ]
          : [
              {
                label: 'Operation',
                value:
                  secondary.operation === 'add'
                    ? 'Addition (x1 + x2)'
                    : secondary.operation === 'subtract'
                    ? 'Subtraction (x1 - x2)'
                    : secondary.operation === 'multiply'
                    ? 'Modulation (x1 · x2)'
                    : 'Overlay Comparison (x1 vs x2)',
              },
              {
                label: 'Secondary Wave',
                value: secondary.enabled
                  ? secondary.waveform.toUpperCase()
                  : 'Disabled',
              },
              { label: 'x2 Frequency', value: `${secondary.frequency.toFixed(1)} Hz` },
              { label: 'x2 Amplitude', value: `${secondary.amplitude.toFixed(2)} V` },
              { label: 'x2 Phase', value: `${secondary.phaseDeg}°` },
            ]
      }
    />
  );

  const renderFourierCard = (isFs = false) => (
    <FourierChartCard
      synthesis={fourierResult}
      targetWave={fourier.targetWave}
      dutyCycle={fourier.dutyCycle}
      activeHarmonicN={activeHarmonicN}
      targetHarmonicsN={fourier.harmonicsN}
      isAnimatingHarmonics={isAnimatingHarmonics}
      showIndividualHarmonics={fourier.showIndividualHarmonics}
      samplingRate={Math.max(400, primary.samplingRate)}
      resetKey={resetKey}
      theme={theme}
      onToggleAnimateHarmonics={handleToggleAnimateHarmonics}
      onResetHarmonics={() => {
        setIsAnimatingHarmonics(false);
        setActiveHarmonicN(1);
      }}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('fourier')}
      isFullscreenView={isFs}
    />
  );

  const renderFilterStudioCard = (isFs = false) => (
    <FilterDesignStudioCard
      firParams={fir}
      onChangeFir={setFir}
      designResult={filterStudioResult}
      samplingRate={primary.samplingRate}
      theme={theme}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('filterStudio')}
      isFullscreenView={isFs}
    />
  );

  const renderFilteredOutputCard = (isFs = false) => (
    <ChartCard
      chartId={isFs ? 'fs-filtered' : 'chart-filtered'}
      title={`Digital Filter Time-Domain Output — y[n] (${
        fir.activeTab === 'fir'
          ? `FIR ${fir.window.toUpperCase()} N=${fir.order}`
          : `IIR ${fir.iirApprox.toUpperCase()} Order N=${filterStudioResult.iirCalculatedOrder}`
      })`}
      subtitle="Real-time comparison of unfiltered composite input x_mix[n] and filtered output y[n]"
      timeData={x1Result.time}
      defaultScrolling={false}
      resetKey={resetKey}
      height={isFs ? 390 : 250}
      theme={theme}
      audioSignal={filterStudioResult.filtered}
      audioSamplingRate={primary.samplingRate}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('filtered')}
      isFullscreenView={isFs}
      extraHeaderControls={
        <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 cursor-pointer select-none whitespace-nowrap">
          <input
            type="checkbox"
            checked={showOriginalFilterOverlay}
            onChange={(e) => setShowOriginalFilterOverlay(e.target.checked)}
            className="accent-emerald-500 w-3.5 h-3.5"
          />
          <span>Show Original Overlay</span>
        </label>
      }
      traces={filteredTraces}
      metrics={[
        {
          label: 'Architecture',
          value:
            fir.activeTab === 'fir'
              ? `Linear-Phase FIR (${fir.designMethod.toUpperCase()})`
              : `Recursive IIR (${fir.iirApprox.toUpperCase()} / ${fir.iirMethod.toUpperCase()})`,
        },
        { label: 'Response', value: fir.type.toUpperCase() },
        {
          label: 'Order / Taps',
          value:
            fir.activeTab === 'fir'
              ? `N = ${fir.order}`
              : `N = ${filterStudioResult.iirCalculatedOrder}`,
        },
        {
          label: 'Stability',
          value: filterStudioResult.isStable ? 'BIBO Stable' : 'Unstable',
        },
      ]}
    />
  );

  const renderQuantizationCard = (isFs = false) => (
    <ChartCard
      chartId={isFs ? 'fs-quant' : 'chart-quantization'}
      title="ADC Signal Quantization & Error Analysis — x_q[n]"
      subtitle="Uniform mid-tread analog-to-digital conversion demonstrating staircase resolution and quantization noise"
      timeData={x1Result.time}
      defaultScrolling={false}
      resetKey={resetKey}
      height={isFs ? 390 : 250}
      theme={theme}
      audioSignal={quantResult.quantized}
      audioSamplingRate={primary.samplingRate}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('quantization')}
      isFullscreenView={isFs}
      traces={[
        {
          label: 'Continuous-Amplitude Input',
          data: filterStudioResult.filtered,
          color: 'rgba(148, 163, 184, 0.45)',
          lineWidth: 1.5,
          dashed: true,
        },
        {
          label: `${quantBits}-Bit Quantized Staircase x_q[n]`,
          data: quantResult.quantized,
          color: '#f59e0b',
          lineWidth: 2.0,
          stepped: true,
        },
        {
          label: 'Quantization Error e[n]',
          data: quantResult.error,
          color: 'rgba(244, 63, 94, 0.70)',
          lineWidth: 1.25,
        },
      ]}
      metrics={[
        {
          label: 'Resolution',
          value: `${quantBits} Bits (${quantResult.levels} Levels)`,
        },
        { label: 'Step Size (Δ)', value: `${quantResult.stepSizeDelta.toFixed(4)} V` },
        { label: 'Empirical SQNR', value: `${quantResult.sqnrDb.toFixed(2)} dB` },
        { label: 'RMSE', value: `${quantResult.rmse.toFixed(4)} V` },
      ]}
    />
  );

  const renderCorrelationCard = (isFs = false) => (
    <ChartCard
      chartId={isFs ? 'fs-corr' : 'chart-correlation'}
      title="Normalized Cross-Correlation Sequence — R_xy[τ]"
      subtitle="Measures time-shift similarity, phase lag, and periodicity between x1[n] and the selected target wave"
      timeData={corrResult.lagTimes}
      xAxisUnit="ms"
      yAxisUnit="r"
      isCorrelationLag={true}
      resetKey={resetKey}
      height={isFs ? 390 : 240}
      theme={theme}
      onOpenFullscreen={isFs ? undefined : () => setFullscreenChart('correlation')}
      isFullscreenView={isFs}
      traces={[
        {
          label: `R_xy[τ] (x1 vs ${corrTarget.toUpperCase()})`,
          data: corrResult.values,
          color: '#a855f7',
          lineWidth: 2.2,
        },
      ]}
      metrics={[
        { label: 'Peak Similarity |R_max|', value: corrResult.peakCorrelation.toFixed(4) },
        { label: 'Optimal Lag Index (k)', value: `${corrResult.peakLagIndex} samples` },
        { label: 'Time Lag (τ_peak)', value: `${corrResult.peakLagTimeMs.toFixed(1)} ms` },
      ]}
    />
  );

  const fullscreenTitleMap: Record<FullscreenChartKey, string> = {
    primary: 'Primary Signal Generator & Nyquist',
    mixing: 'Wave Mixing & Telecom Modulation',
    fourier: 'Fourier Series Harmonic Synthesis',
    filterStudio: 'A. Nagoor Kani Filter Design Studio',
    filtered: 'Digital Filter Time-Domain Output y[n]',
    quantization: 'ADC Quantization & Error Analysis',
    correlation: 'Normalized Cross-Correlation R_xy[τ]',
  };

  const showAllModules = viewMode === 'full';

  return (
    <>
      <div className="no-print min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors">
        {/* Top Classroom Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Brand + University Identity */}
            <div className="flex items-center gap-3 min-w-0">
              <a
                href="#top"
                className="text-base md:text-lg font-bold tracking-tight text-emerald-700 dark:text-emerald-400 whitespace-nowrap"
              >
                DSP is Fun
              </a>
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-emerald-300/90 border-l border-slate-300 dark:border-slate-800 pl-3 whitespace-nowrap">
                <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Middle Technical University</span>
              </span>
            </div>

            {/* Right Classroom Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* One-Click Curated Lecture Demos Dropdown */}
              <div className="relative" ref={demosMenuRef}>
                <button
                  type="button"
                  onClick={() => setDemosOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Lecture Demos</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {demosOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-2 z-50">
                    <div className="px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800 mb-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Curated Classroom Demonstrations
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        One-click parameter setup & module jump
                      </p>
                    </div>
                    <div className="space-y-1">
                      {LECTURE_DEMOS.map((demo) => (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={() => handleSelectDemo(demo.id)}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {demo.title}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                            {demo.subtitle}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Theme Switcher: Lab Dark vs Projector High-Contrast Light */}
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-500 transition-colors whitespace-nowrap"
                title="Switch between Lab Dark and Projector High-Contrast Light Mode"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Projector Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Lab Dark</span>
                  </>
                )}
              </button>

              {/* View Mode Switcher: Focused Lecture Tabs vs Full Pipeline View */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewMode('tabs')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    viewMode === 'tabs'
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Columns className="w-3.5 h-3.5" />
                  <span>Focused Tabs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('full')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    viewMode === 'full'
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Full View</span>
                </button>
              </div>

              {/* Global Reset */}
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 hover:bg-emerald-500 dark:hover:bg-emerald-400 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </header>

        {/* Global Studio Audio Toolbar (Compact Strip Directly Below Top Header) */}
        <div className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Master Volume + Loop Toggle */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                {audioSnap.masterVolume > 0 ? (
                  <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Master Vol
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioSnap.masterVolume}
                  onChange={(e) =>
                    audioController.setMasterVolume(Number(e.target.value))
                  }
                  aria-label="Master Audio Volume"
                  className="w-24 sm:w-28"
                />
                <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-700 dark:text-slate-300 w-9">
                  {Math.round(audioSnap.masterVolume * 100)}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => audioController.setLooping(!audioSnap.isLooping)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                  audioSnap.isLooping
                    ? 'bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-400 dark:border-emerald-500/40'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                }`}
                title="Continuous seamless zero-crossing loop with real-time parameter updates"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>
                  {audioSnap.isLooping ? 'Continuous Loop: ON' : 'One-Shot Mode'}
                </span>
              </button>
            </div>

            {/* Instant A/B Audio Comparison Switch (Original Input <-> Filtered Output) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>A/B Filter Audition:</span>
              </span>

              <div className="inline-flex items-center rounded-lg p-0.5 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleAbAudition('original')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    audioSnap.activeId === 'global-ab-original'
                      ? 'bg-amber-600 dark:bg-amber-500 text-white dark:text-slate-950'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  A: Original Input
                </button>
                <button
                  type="button"
                  onClick={() => handleAbAudition('filtered')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    audioSnap.activeId === 'global-ab-filtered'
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  B: Filtered Output
                </button>
              </div>

              {audioSnap.activeId && (
                <button
                  type="button"
                  onClick={() => audioController.stop()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop ({audioSnap.activeLabel})</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Focused Lecture Module Navigation Bar (Shown in Focused Tabs Mode) */}
        {viewMode === 'tabs' && (
          <div className="bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-2.5">
            <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {LECTURE_TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400 dark:hover:border-slate-700'
                      }`}
                    >
                      <span className="hidden sm:inline">{tab.label}</span>
                      <span className="sm:hidden">{tab.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {activeDemoLabel && (
                <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/30 rounded-md px-2.5 py-1">
                  Active Demo: {activeDemoLabel}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Main Two-Column Laboratory Workspace */}
        <main
          id="top"
          className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Left Control Column */}
          <div className="lg:col-span-4 xl:col-span-4">
            <ControlSidebar
              visibleModule={showAllModules ? 'all' : activeTab}
              primary={primary}
              onChangePrimary={setPrimary}
              nyquist={nyquistResult}
              secondary={secondary}
              onChangeSecondary={setSecondary}
              fourier={fourier}
              onChangeFourier={setFourier}
              activeHarmonicN={activeHarmonicN}
              isAnimatingHarmonics={isAnimatingHarmonics}
              onToggleAnimateHarmonics={handleToggleAnimateHarmonics}
              onManualHarmonicChange={handleManualHarmonicChange}
              fir={fir}
              onChangeFir={setFir}
              quantBits={quantBits}
              onChangeQuantBits={setQuantBits}
              corrTarget={corrTarget}
              onChangeCorrTarget={setCorrTarget}
            />
          </div>

          {/* Right Live Oscilloscope Chart Grid */}
          <div className="lg:col-span-8 xl:col-span-8 flex flex-col gap-5">
            {(showAllModules || activeTab === 'signals') && renderPrimaryCard(false)}

            {(showAllModules || activeTab === 'mixing') && renderMixingCard(false)}

            {(showAllModules || activeTab === 'fourier') && (
              <div id="fourier-chart">{renderFourierCard(false)}</div>
            )}

            {(showAllModules || activeTab === 'filter') && (
              <div id="filter-studio" className="flex flex-col gap-5">
                {renderFilterStudioCard(false)}
                {renderFilteredOutputCard(false)}
              </div>
            )}

            {(showAllModules || activeTab === 'adc') && (
              <div className="flex flex-col gap-5">
                {renderQuantizationCard(false)}
                {renderCorrelationCard(false)}
              </div>
            )}
          </div>
        </main>

        {/* Preserved Academic Footer Attribution */}
        <footer className="border-t border-slate-200 dark:border-slate-800/90 bg-white dark:bg-slate-950 py-5 px-6 mt-6">
          <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Undergraduate Signals & Systems and DSP Laboratory · Middle Technical University</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Designed & Developed by Ali Mushtaq Abbas / Supervised by Dr. Aws Basil
            </span>
          </div>
        </footer>
      </div>

      {/* Fullscreen Focus Modal (with Key Live Parameter Sliders) */}
      <FullscreenChartModal
        activeChart={fullscreenChart}
        title={fullscreenChart ? fullscreenTitleMap[fullscreenChart] : ''}
        onClose={() => setFullscreenChart(null)}
        primary={primary}
        onChangePrimary={setPrimary}
        secondary={secondary}
        onChangeSecondary={setSecondary}
        fourier={fourier}
        onChangeFourier={setFourier}
        activeHarmonicN={activeHarmonicN}
        onManualHarmonicChange={handleManualHarmonicChange}
        fir={fir}
        onChangeFir={setFir}
        quantBits={quantBits}
        onChangeQuantBits={setQuantBits}
        corrTarget={corrTarget}
        onChangeCorrTarget={setCorrTarget}
      >
        {fullscreenChart === 'primary' && renderPrimaryCard(true)}
        {fullscreenChart === 'mixing' && renderMixingCard(true)}
        {fullscreenChart === 'fourier' && renderFourierCard(true)}
        {fullscreenChart === 'filterStudio' && renderFilterStudioCard(true)}
        {fullscreenChart === 'filtered' && renderFilteredOutputCard(true)}
        {fullscreenChart === 'quantization' && renderQuantizationCard(true)}
        {fullscreenChart === 'correlation' && renderCorrelationCard(true)}
      </FullscreenChartModal>

      {/* Clean @media print Academic Design Sheet for A. Nagoor Kani Filter Studio */}
      <PrintableDesignSheet
        firParams={fir}
        designResult={filterStudioResult}
        samplingRate={primary.samplingRate}
      />
    </>
  );
}
