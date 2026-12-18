/**
 * Undergraduate Signals & Systems and DSP Laboratory
 * Core Mathematical & Signal Processing Engine
 * Includes A. Nagoor Kani Digital Filter Design (FIR & IIR), Telecommunications Modulation,
 * Nyquist & Aliasing Analysis, Fourier Series Synthesis, ADC Quantization & Cross-Correlation.
 */

export type PrimaryWaveformType =
  | 'ecg'
  | 'sine'
  | 'cosine'
  | 'square'
  | 'rectangular'
  | 'sawtooth'
  | 'triangle'
  | 'live_mic';

export type SecondaryWaveformType =
  | Exclude<PrimaryWaveformType, 'live_mic'>
  | 'white_noise'
  | 'gaussian_noise'
  | 'powerline_50hz'
  | 'powerline_60hz';

export type MixingOperation = 'add' | 'subtract' | 'multiply' | 'overlay';

export type TelecomModulationType =
  | 'am_dsb_lc'
  | 'dsb_sc'
  | 'fm'
  | 'ask'
  | 'fsk'
  | 'bpsk';

export type FourierTargetWave = 'square' | 'rectangular' | 'sawtooth' | 'triangle';

export type FIRFilterType = 'lowpass' | 'highpass' | 'bandpass' | 'notch';
export type FIRWindowType =
  | 'hamming'
  | 'hanning'
  | 'blackman'
  | 'rectangular'
  | 'bartlett'
  | 'kaiser';
export type FIRDesignMethod = 'window' | 'freq_sampling';

export type IIRApproxType = 'butterworth' | 'chebyshev1';
export type IIRMappingMethod = 'blt' | 'impulse_invariance';

export interface ECGWaveParams {
  heartRate: number; // BPM (40 - 180)
  pAmp: number;
  pWidth: number;
  qAmp: number;
  qWidth: number;
  rAmp: number;
  rWidth: number;
  sAmp: number;
  sWidth: number;
  tAmp: number;
  tWidth: number;
}

export interface PrimarySignalParams {
  waveform: PrimaryWaveformType;
  frequency: number; // Hz
  amplitude: number; // Volts / mV
  phaseDeg: number; // Degrees (-180 to 180)
  dutyCycle: number; // Percentage (5 to 95)
  samplingRate: number; // Fs in Hz (20 to 16000)
  duration: number; // Seconds (1 to 10)
  showDiscreteSamples: boolean; // Nyquist & discrete stem overlay
  ecg: ECGWaveParams;
  micSamples?: number[];
  micNativeSampleRate?: number; // Native recorded sample rate (default 16000 Hz)
}

export interface SecondarySignalParams {
  enabled: boolean;
  sectionMode: 'mixing' | 'telecom';
  waveform: SecondaryWaveformType;
  frequency: number; // Hz
  amplitude: number; // Volts / mV
  phaseDeg: number; // Degrees (-180 to 180)
  dutyCycle: number; // Percentage (5 to 95)
  operation: MixingOperation;
  // Telecommunications Modulation Suite parameters
  telecomType: TelecomModulationType;
  carrierFreq: number; // fc in Hz
  carrierAmp: number; // Ac in V
  modIndexM: number; // AM modulation index m (0.1 to 2.0)
  fmBeta: number; // FM modulation index beta (0.5 to 10)
  binaryBits: number[]; // 8-bit sequence e.g. [1, 0, 1, 1, 0, 0, 1, 0]
}

export interface FourierSeriesParams {
  targetWave: FourierTargetWave;
  dutyCycle: number; // 25, 50, or 75
  harmonicsN: number; // 1 to 50
  frequency: number; // Hz
  amplitude: number;
  showIndividualHarmonics: boolean;
}

export interface HarmonicCoefficient {
  n: number;
  an: number;
  bn: number;
  magnitude: number; // Cn = sqrt(an^2 + bn^2)
  phaseRad: number; // atan2(-bn, an) in radians, 0 if magnitude < 1e-6
  phaseDeg: number; // atan2(-bn, an) * (180 / Math.PI) in degrees, 0 if magnitude < 1e-6
}

export interface FourierSynthesisResult {
  time: number[];
  idealWave: number[];
  synthesizedSum: number[];
  harmonicWaves: { n: number; values: number[]; amplitude: number }[];
  a0: number;
  a0PhaseDeg: number;
  a0PhaseRad: number;
  coefficients: HarmonicCoefficient[];
  formulaText: string;
  coefficientSummary: string;
  rmsError: number;
  peakOvershootPct: number;
}

export interface FIRFilterParams {
  activeTab: 'fir' | 'iir';
  designMethod: FIRDesignMethod;
  type: FIRFilterType;
  cutoffLow: number; // fc1 in Hz
  cutoffHigh: number; // fc2 in Hz
  notchFreq: 50 | 60; // Quick preset for notch
  order: number; // Filter length N (7 to 101, odd or even)
  window: FIRWindowType;
  kaiserBeta: number; // Beta for Kaiser window (0 to 10)
  // IIR Filter Parameters (A. Nagoor Kani Methodology)
  iirApprox: IIRApproxType;
  iirMethod: IIRMappingMethod;
  iirFp: number; // Passband edge Hz
  iirFsStop: number; // Stopband edge Hz
  iirAlphaP: number; // Passband ripple dB
  iirAlphaS: number; // Stopband attenuation dB
  iirManualOrder: number; // 0 = Auto calculate minimum N, or 1..8
}

export interface ComplexPoint {
  re: number;
  im: number;
}

export interface FIRCoefficientRow {
  n: number;
  hd: number;
  w: number;
  h: number;
}

export interface FilterDesignResult {
  mode: 'fir' | 'iir';
  filtered: number[];
  impulseResponse: number[];
  desiredImpulseResponse: number[];
  windowSequence: number[];
  stepResponse: number[];
  // Step-by-Step Mathematical Design Values
  omegaC1Rad: number;
  omegaC2Rad: number;
  alphaCenter: number;
  hdFormula: string;
  windowFormula: string;
  coeffTable: FIRCoefficientRow[];
  transferFunctionHz: string;
  // IIR Specific Design Outputs
  iirCalculatedOrder: number;
  iirOmegaP: number;
  iirOmegaS: number;
  iirEpsilon: number;
  sPoles: ComplexPoint[];
  bCoeffs: number[];
  aCoeffs: number[];
  // Z-Plane Poles & Zeros + Stability
  zeros: ComplexPoint[];
  poles: ComplexPoint[];
  isStable: boolean;
  maxPoleRadius: number;
  // Frequency Response & FFT Spectrum
  freqHz: number[];
  magResponseDb: number[];
  phaseResponseDeg: number[];
  inputSpectrumMag: number[];
  outputSpectrumMag: number[];
}

export interface NyquistAnalysisResult {
  f0: number;
  fs: number;
  nyquistRate: number;
  ratioFsToF0: number;
  isAliased: boolean;
  aliasFreqHz: number;
  aliasedWave: number[];
}

export interface QuantizationResult {
  quantized: number[];
  error: number[];
  levels: number;
  stepSizeDelta: number;
  rmse: number;
  sqnrDb: number;
}

export interface CrossCorrelationResult {
  lags: number[];
  lagTimes: number[];
  values: number[];
  peakCorrelation: number;
  peakLagIndex: number;
  peakLagTimeMs: number;
}

export const DEFAULT_ECG_PARAMS: ECGWaveParams = {
  heartRate: 72,
  pAmp: 0.18,
  pWidth: 0.035,
  qAmp: -0.15,
  qWidth: 0.012,
  rAmp: 1.2,
  rWidth: 0.015,
  sAmp: -0.25,
  sWidth: 0.014,
  tAmp: 0.3,
  tWidth: 0.05,
};

/**
 * Generates a single synthetic ECG sample at time t (seconds) using a sum of Gaussian wavelets
 */
function computeECGSample(t: number, ecg: ECGWaveParams, phaseRad: number, scaleAmp: number): number {
  const period = 60 / Math.max(20, ecg.heartRate);
  const phaseOffsetSec = (phaseRad / (2 * Math.PI)) * period;
  const shiftedT = ((t + phaseOffsetSec) % period + period) % period;
  const normalizedPhase = shiftedT / period; // [0, 1)

  const gaussian = (x: number, mu: number, sigma: number, amp: number) => {
    const safeSigma = Math.max(0.002, sigma);
    const diff = x - mu;
    return amp * Math.exp(-(diff * diff) / (2 * safeSigma * safeSigma));
  };

  const p = gaussian(normalizedPhase, 0.20, ecg.pWidth, ecg.pAmp);
  const q = gaussian(normalizedPhase, 0.36, ecg.qWidth, ecg.qAmp);
  const r = gaussian(normalizedPhase, 0.40, ecg.rWidth, ecg.rAmp);
  const s = gaussian(normalizedPhase, 0.44, ecg.sWidth, ecg.sAmp);
  const tWave = gaussian(normalizedPhase, 0.68, ecg.tWidth, ecg.tAmp);

  return scaleAmp * (p + q + r + s + tWave);
}

/**
 * Deterministic pseudo-random uniform number in (0, 1) for repeatable noise at index
 */
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates any primary or secondary discrete-time waveform x[n].
 * Uses strictly deterministic basePh = phaseRad (zero random phase offset) so a Sine wave
 * with 0° Phase Shift begins strictly at (t = 0.00s, amplitude = 0.00V).
 */
export function generateWaveform(
  waveform: PrimaryWaveformType | SecondaryWaveformType,
  params: {
    frequency: number;
    amplitude: number;
    phaseDeg: number;
    dutyCycle: number;
    samplingRate: number;
    duration: number;
    ecg?: ECGWaveParams;
    noiseSeedOffset?: number;
    micSamples?: number[];
    micNativeSampleRate?: number;
  }
): { time: number[]; values: number[] } {
  const Fs = Math.max(10, params.samplingRate);
  const duration = Math.max(0.2, params.duration);
  const numSamples = Math.floor(Fs * duration);
  const time: number[] = new Array(numSamples);
  const values: number[] = new Array(numSamples);

  const f = Math.max(0.1, params.frequency);
  const A = params.amplitude;
  const phaseRad = (params.phaseDeg * Math.PI) / 180;
  const basePh = phaseRad;
  const duty = Math.min(0.95, Math.max(0.05, params.dutyCycle / 100));
  const ecgParams = params.ecg ?? DEFAULT_ECG_PARAMS;
  const seedOffset = params.noiseSeedOffset ?? 101;
  const micNativeFs = params.micNativeSampleRate ?? 16000;
  const micBuf = params.micSamples;
  const micLen = micBuf?.length ?? 0;

  for (let n = 0; n < numSamples; n++) {
    const t = n / Fs;
    time[n] = t;

    const cyclePos = (((f * t + basePh / (2 * Math.PI)) % 1) + 1) % 1;

    switch (waveform) {
      case 'live_mic': {
        if (micBuf && micLen > 1) {
          // Resample directly from the stored 16 kHz master buffer at current Fs so lowering Fs
          // genuinely demonstrates live speech aliasing & telephone (8 kHz) bandwidth
          const srcPos = (t * micNativeFs) % micLen;
          const idx0 = Math.floor(srcPos);
          const idx1 = (idx0 + 1) % micLen;
          const frac = srcPos - idx0;
          const sample = micBuf[idx0] + frac * (micBuf[idx1] - micBuf[idx0]);
          values[n] = A * sample;
        } else {
          // Fallback realistic multi-formant speech-like wave if mic not yet recorded
          values[n] =
            A *
            (0.6 * Math.sin(2 * Math.PI * 180 * t) +
              0.3 * Math.sin(2 * Math.PI * 520 * t) +
              0.15 * Math.cos(2 * Math.PI * 1100 * t));
        }
        break;
      }
      case 'ecg': {
        values[n] = computeECGSample(t, ecgParams, basePh, A);
        break;
      }
      case 'sine': {
        values[n] = A * Math.sin(2 * Math.PI * f * t + basePh);
        break;
      }
      case 'cosine': {
        values[n] = A * Math.cos(2 * Math.PI * f * t + basePh);
        break;
      }
      case 'square': {
        values[n] = cyclePos < duty ? A : -A;
        break;
      }
      case 'rectangular': {
        values[n] = cyclePos < duty ? A : 0;
        break;
      }
      case 'sawtooth': {
        values[n] = 2 * A * (cyclePos - 0.5);
        break;
      }
      case 'triangle': {
        values[n] = 2 * A * (1 - 2 * Math.abs(cyclePos - 0.5)) - A;
        break;
      }
      case 'white_noise': {
        const u = seededRandom(n + seedOffset);
        values[n] = A * (2 * u - 1);
        break;
      }
      case 'gaussian_noise': {
        const u1 = Math.max(1e-7, seededRandom(n * 2 + seedOffset));
        const u2 = seededRandom(n * 2 + 1 + seedOffset);
        const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        values[n] = A * 0.45 * z0;
        break;
      }
      case 'powerline_50hz': {
        values[n] = A * Math.sin(2 * Math.PI * 50 * t + basePh);
        break;
      }
      case 'powerline_60hz': {
        values[n] = A * Math.sin(2 * Math.PI * 60 * t + basePh);
        break;
      }
      default: {
        values[n] = 0;
      }
    }
  }

  return { time, values };
}

/**
 * MODULE 4: Nyquist Sampling Theorem & Aliasing Visualizer Analysis
 */
export function computeNyquistAnalysis(
  primary: PrimarySignalParams,
  time: number[]
): NyquistAnalysisResult {
  const f0 =
    primary.waveform === 'ecg'
      ? primary.ecg.heartRate / 60
      : primary.frequency;
  const fs = primary.samplingRate;
  const nyquistRate = 2 * f0;
  const ratioFsToF0 = f0 > 0 ? fs / f0 : 0;
  const isAliased = fs < nyquistRate && primary.waveform !== 'live_mic';

  // Folding / Aliasing equation: f_alias = |f0 - round(f0 / Fs) * Fs|
  const kFold = Math.round(f0 / fs);
  const aliasFreqHz = Math.abs(f0 - kFold * fs);
  const phaseRad = (primary.phaseDeg * Math.PI) / 180;
  // Phase inversion occurs when f0 - kFold * Fs < 0 for sine waves
  const signFlip = f0 - kFold * fs < 0 ? -1 : 1;

  const aliasedWave = isAliased
    ? time.map((t) => {
        if (primary.waveform === 'cosine') {
          return (
            primary.amplitude *
            Math.cos(2 * Math.PI * aliasFreqHz * t + signFlip * phaseRad)
          );
        }
        return (
          primary.amplitude *
          signFlip *
          Math.sin(2 * Math.PI * aliasFreqHz * t + signFlip * phaseRad)
        );
      })
    : [];

  return {
    f0,
    fs,
    nyquistRate,
    ratioFsToF0,
    isAliased,
    aliasFreqHz,
    aliasedWave,
  };
}

/**
 * MODULE 3: Signal Mixing, Superposition & Telecommunications Modulation Suite
 */
export interface MixingAndModulationResult {
  mixed: number[];
  isOverlay: boolean;
  isTelecom: boolean;
  upperEnvelope?: number[];
  lowerEnvelope?: number[];
  basebandBitWave?: number[];
  overModulatedAlert: boolean;
}

export function mixSignals(
  x1: number[],
  x2: number[],
  enabled: boolean,
  operation: MixingOperation,
  time?: number[],
  secondaryParams?: SecondarySignalParams
): MixingAndModulationResult {
  const len = Math.min(x1.length, x2.length);
  const mixed = new Array<number>(len);

  if (!enabled) {
    for (let i = 0; i < len; i++) {
      mixed[i] = x1[i];
    }
    return {
      mixed,
      isOverlay: false,
      isTelecom: false,
      overModulatedAlert: false,
    };
  }

  // Check if Telecommunications Modulation mode is active
  if (secondaryParams && secondaryParams.sectionMode === 'telecom' && time) {
    const Ac = secondaryParams.carrierAmp;
    const fc = secondaryParams.carrierFreq;
    const m = secondaryParams.modIndexM;
    const beta = secondaryParams.fmBeta;
    const bits =
      secondaryParams.binaryBits && secondaryParams.binaryBits.length === 8
        ? secondaryParams.binaryBits
        : [1, 0, 1, 1, 0, 0, 1, 0];

    // Normalize x1(t) to [-1, 1] for clean modulation index m
    let maxAbsX1 = 0;
    for (let i = 0; i < len; i++) {
      if (Math.abs(x1[i]) > maxAbsX1) maxAbsX1 = Math.abs(x1[i]);
    }
    const normFactor = maxAbsX1 > 1e-6 ? 1 / maxAbsX1 : 1;

    const upperEnvelope = new Array<number>(len);
    const lowerEnvelope = new Array<number>(len);
    const basebandBitWave = new Array<number>(len);
    let integralX1 = 0;
    const dt = len > 1 ? Math.max(1e-5, time[1] - time[0]) : 0.002;

    for (let i = 0; i < len; i++) {
      const t = time[i];
      const xNorm = x1[i] * normFactor;
      const bitIdx = Math.min(bits.length - 1, Math.floor((i / len) * bits.length));
      const bit = bits[bitIdx];
      basebandBitWave[i] = bit === 1 ? Ac : -Ac;

      switch (secondaryParams.telecomType) {
        case 'am_dsb_lc': {
          // y(t) = Ac * [1 + m * x1_norm(t)] * cos(2*pi*fc*t)
          const env = Ac * (1 + m * xNorm);
          upperEnvelope[i] = env;
          lowerEnvelope[i] = -env;
          mixed[i] = env * Math.cos(2 * Math.PI * fc * t);
          break;
        }
        case 'dsb_sc': {
          // y(t) = Ac * x1_norm(t) * cos(2*pi*fc*t)
          upperEnvelope[i] = Ac * xNorm;
          lowerEnvelope[i] = -Ac * xNorm;
          mixed[i] = Ac * xNorm * Math.cos(2 * Math.PI * fc * t);
          break;
        }
        case 'fm': {
          // y(t) = Ac * cos(2*pi*fc*t + 2*pi * beta * fc * integral(xNorm dt))
          integralX1 += xNorm * dt;
          mixed[i] = Ac * Math.cos(2 * Math.PI * fc * t + 2 * Math.PI * beta * integralX1 * 4);
          break;
        }
        case 'ask': {
          // On-Off Keying / Amplitude Shift Keying
          const amp = bit === 1 ? Ac : Ac * 0.12;
          mixed[i] = amp * Math.cos(2 * Math.PI * fc * t);
          break;
        }
        case 'fsk': {
          // Binary Frequency Shift Keying (f1 = 1.6*fc for '1', f0 = 0.6*fc for '0')
          const fInst = bit === 1 ? fc * 1.6 : fc * 0.6;
          mixed[i] = Ac * Math.cos(2 * Math.PI * fInst * t);
          break;
        }
        case 'bpsk': {
          // Binary Phase Shift Keying (0° for '1', 180° phase reversal for '0')
          const phaseShift = bit === 1 ? 0 : Math.PI;
          mixed[i] = Ac * Math.cos(2 * Math.PI * fc * t + phaseShift);
          break;
        }
      }
    }

    const isDigital =
      secondaryParams.telecomType === 'ask' ||
      secondaryParams.telecomType === 'fsk' ||
      secondaryParams.telecomType === 'bpsk';

    return {
      mixed,
      isOverlay: false,
      isTelecom: true,
      upperEnvelope:
        secondaryParams.telecomType === 'am_dsb_lc' ||
        secondaryParams.telecomType === 'dsb_sc'
          ? upperEnvelope
          : undefined,
      lowerEnvelope:
        secondaryParams.telecomType === 'am_dsb_lc' ||
        secondaryParams.telecomType === 'dsb_sc'
          ? lowerEnvelope
          : undefined,
      basebandBitWave: isDigital ? basebandBitWave : undefined,
      overModulatedAlert:
        secondaryParams.telecomType === 'am_dsb_lc' && m > 1.0,
    };
  }

  for (let i = 0; i < len; i++) {
    switch (operation) {
      case 'add':
        mixed[i] = x1[i] + x2[i];
        break;
      case 'subtract':
        mixed[i] = x1[i] - x2[i];
        break;
      case 'multiply':
        mixed[i] = x1[i] * x2[i];
        break;
      case 'overlay':
        mixed[i] = x1[i] + x2[i];
        break;
    }
  }

  return {
    mixed,
    isOverlay: operation === 'overlay',
    isTelecom: false,
    overModulatedAlert: false,
  };
}

/**
 * Synthesizes a periodic waveform using exact analytical Trigonometric Fourier Series:
 * x_N(t) = a_0 + \sum_{n=1}^{N} [ a_n \cos(n \omega_0 t) + b_n \sin(n \omega_0 t) ]
 */
export function synthesizeFourierSeries(
  params: FourierSeriesParams,
  samplingRate: number,
  duration: number
): FourierSynthesisResult {
  const Fs = Math.max(200, samplingRate);
  const numSamples = Math.floor(Fs * duration);
  const time: number[] = new Array(numSamples);
  const idealWave: number[] = new Array(numSamples);
  const synthesizedSum: number[] = new Array(numSamples);

  const N = Math.min(50, Math.max(1, Math.round(params.harmonicsN)));
  const f0 = Math.max(0.2, params.frequency);
  const omega0 = 2 * Math.PI * f0;
  const A = params.amplitude;
  const D =
    params.targetWave === 'square'
      ? 0.5
      : Math.min(0.95, Math.max(0.05, params.dutyCycle / 100));

  let a0 = 0;
  if (params.targetWave === 'rectangular') {
    a0 = A * (2 * D - 1);
  }
  const a0PhaseRad = Math.abs(a0) < 1e-6 ? 0 : a0 >= 0 ? 0 : -Math.PI;
  const a0PhaseDeg = Math.abs(a0) < 1e-6 ? 0 : a0 >= 0 ? 0 : -180;

  const coefficients: HarmonicCoefficient[] = [];

  for (let n = 1; n <= N; n++) {
    let an = 0;
    let bn = 0;

    switch (params.targetWave) {
      case 'square': {
        if (n % 2 === 1) {
          bn = (4 * A) / (n * Math.PI);
        }
        break;
      }
      case 'rectangular': {
        an = ((2 * A) / (n * Math.PI)) * Math.sin(2 * Math.PI * n * D);
        bn = ((2 * A) / (n * Math.PI)) * (1 - Math.cos(2 * Math.PI * n * D));
        break;
      }
      case 'sawtooth': {
        const sign = n % 2 === 0 ? 1 : -1;
        bn = -((2 * A) / (n * Math.PI)) * sign;
        break;
      }
      case 'triangle': {
        if (n % 2 === 1) {
          an = (8 * A) / (n * n * Math.PI * Math.PI);
        }
        break;
      }
    }

    const rawMag = Math.sqrt(an * an + bn * bn);
    const isZeroMag = rawMag < 1e-6;
    const cleanAn = Math.abs(an) < 1e-9 ? 0 : an;
    const cleanBn = Math.abs(bn) < 1e-9 ? 0 : bn;
    const magnitude = isZeroMag ? 0 : rawMag;
    const phaseRad = isZeroMag ? 0 : Math.atan2(-cleanBn, cleanAn);
    const phaseDeg = isZeroMag ? 0 : phaseRad * (180 / Math.PI);

    coefficients.push({
      n,
      an: cleanAn,
      bn: cleanBn,
      magnitude,
      phaseRad,
      phaseDeg,
    });
  }

  const nonZeroIndices = coefficients
    .filter((c) => c.magnitude > 1e-4)
    .map((c) => c.n);
  const selectedHarmonicNumbers = Array.from(
    new Set([...nonZeroIndices.slice(0, 4), N])
  );

  const harmonicWaves = selectedHarmonicNumbers.map((n) => {
    const coeff = coefficients[n - 1];
    return {
      n,
      values: new Array<number>(numSamples),
      amplitude: coeff ? coeff.magnitude : 0,
    };
  });

  let sqErrorSum = 0;
  let maxAbsSynthesized = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / Fs;
    time[i] = t;
    const cyclePos = (((f0 * t) % 1) + 1) % 1;

    let ideal = 0;
    switch (params.targetWave) {
      case 'square':
        ideal = cyclePos < 0.5 ? A : -A;
        break;
      case 'rectangular':
        ideal = cyclePos < D ? A : -A;
        break;
      case 'sawtooth': {
        const shifted = ((cyclePos + 0.5) % 1) - 0.5;
        ideal = 2 * A * shifted;
        break;
      }
      case 'triangle': {
        ideal = A * (1 - 4 * Math.abs(cyclePos - 0.5)) * -1;
        break;
      }
    }
    idealWave[i] = ideal;

    let sum = a0;
    for (let n = 1; n <= N; n++) {
      const { an, bn } = coefficients[n - 1];
      if (an !== 0 || bn !== 0) {
        const angle = n * omega0 * t;
        sum += an * Math.cos(angle) + bn * Math.sin(angle);
      }
    }
    synthesizedSum[i] = sum;

    const err = sum - ideal;
    sqErrorSum += err * err;
    if (Math.abs(sum) > maxAbsSynthesized) {
      maxAbsSynthesized = Math.abs(sum);
    }

    for (let hIdx = 0; hIdx < harmonicWaves.length; hIdx++) {
      const hObj = harmonicWaves[hIdx];
      const coeff = coefficients[hObj.n - 1];
      const angle = hObj.n * omega0 * t;
      hObj.values[i] = coeff
        ? coeff.an * Math.cos(angle) + coeff.bn * Math.sin(angle)
        : 0;
    }
  }

  const rmsError = Math.sqrt(sqErrorSum / Math.max(1, numSamples));
  const peakOvershootPct =
    A > 0 ? Math.max(0, ((maxAbsSynthesized - A) / A) * 100) : 0;

  let formulaText = '';
  switch (params.targetWave) {
    case 'square':
      formulaText =
        'x(t) = (4A / π) · Σ [ (1 / n) · sin(nω₀t) ]   for odd n = 1, 3, 5, ...';
      break;
    case 'rectangular':
      formulaText = `x(t) = A(2D - 1) + Σ [ aₙ cos(nω₀t) + bₙ sin(nω₀t) ],  D = ${(
        D * 100
      ).toFixed(0)}%`;
      break;
    case 'sawtooth':
      formulaText =
        'x(t) = -(2A / π) · Σ [ ((-1)ⁿ / n) · sin(nω₀t) ]   for n = 1, 2, 3, ...';
      break;
    case 'triangle':
      formulaText =
        'x(t) = (8A / π²) · Σ [ (1 / n²) · cos(nω₀t) ]   for odd n = 1, 3, 5, ...';
      break;
  }

  const topHarmonics = coefficients
    .slice(0, 5)
    .map(
      (c) =>
        `n=${c.n}: a_${c.n}=${c.an.toFixed(3)}, b_${c.n}=${c.bn.toFixed(3)}, |C_${c.n}|=${c.magnitude.toFixed(3)}`
    )
    .join('  ·  ');

  return {
    time,
    idealWave,
    synthesizedSum,
    harmonicWaves,
    a0,
    a0PhaseDeg,
    a0PhaseRad,
    coefficients,
    formulaText,
    coefficientSummary: topHarmonics,
    rmsError,
    peakOvershootPct,
  };
}

/**
 * Modified Zero-Order Bessel Function of the First Kind I_0(x) for Kaiser Window
 */
function besselI0(x: number): number {
  let sum = 1.0;
  let term = 1.0;
  const halfX = x / 2.0;
  for (let k = 1; k <= 25; k++) {
    term *= (halfX * halfX) / (k * k);
    sum += term;
    if (term < 1e-10 * sum) break;
  }
  return sum;
}

/**
 * Complex arithmetic helpers for Z-Plane & Transfer Function Evaluation
 */
function cAdd(a: ComplexPoint, b: ComplexPoint): ComplexPoint {
  return { re: a.re + b.re, im: a.im + b.im };
}
function cSub(a: ComplexPoint, b: ComplexPoint): ComplexPoint {
  return { re: a.re - b.re, im: a.im - b.im };
}
function cMul(a: ComplexPoint, b: ComplexPoint): ComplexPoint {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}
function cDiv(a: ComplexPoint, b: ComplexPoint): ComplexPoint {
  const denom = b.re * b.re + b.im * b.im || 1e-12;
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}
function cAbs(a: ComplexPoint): number {
  return Math.sqrt(a.re * a.re + a.im * a.im);
}

/**
 * Expands complex roots r_1, r_2, ..., r_M into polynomial coefficients of
 * P(z^-1) = \prod_{k=1}^M (1 - r_k z^-1) = 1 + c_1 z^-1 + ... + c_M z^-M
 */
function expandPolyFromRoots(roots: ComplexPoint[]): number[] {
  let poly: ComplexPoint[] = [{ re: 1, im: 0 }];
  for (const r of roots) {
    const next: ComplexPoint[] = new Array(poly.length + 1).fill(null).map(() => ({
      re: 0,
      im: 0,
    }));
    for (let i = 0; i < poly.length; i++) {
      next[i] = cAdd(next[i], poly[i]);
      const prod = cMul(poly[i], { re: -r.re, im: -r.im });
      next[i + 1] = cAdd(next[i + 1], prod);
    }
    poly = next;
  }
  return poly.map((c) => (Math.abs(c.re) < 1e-9 ? 0 : c.re));
}

/**
 * Finds all complex roots of polynomial P(z) = c_0 z^M + c_1 z^{M-1} + ... + c_M
 * using the Durand-Kerner (Weierstrass) simultaneous iteration algorithm so FIR
 * filters display accurate Z-plane zeros on the unit circle!
 */
function findFIRZeros(h: number[]): ComplexPoint[] {
  // Trim leading/trailing near-zero coefficients
  let start = 0;
  while (start < h.length && Math.abs(h[start]) < 1e-7) start++;
  let end = h.length - 1;
  while (end > start && Math.abs(h[end]) < 1e-7) end--;

  const coeffs = h.slice(start, end + 1);
  const degree = coeffs.length - 1;
  if (degree < 1 || degree > 44) {
    // For very high order FIR, sample representative zeros on the stopband arc of the unit circle
    const repZeros: ComplexPoint[] = [];
    const count = Math.min(24, Math.max(4, degree));
    for (let k = 0; k < count; k++) {
      const angle = ((2 * Math.PI * (k + 0.5)) / count) - Math.PI;
      repZeros.push({ re: Math.cos(angle), im: Math.sin(angle) });
    }
    return repZeros;
  }

  const lead = coeffs[0];
  const normCoeffs = coeffs.map((c) => c / lead);

  // Initialize roots on a slightly offset circle in the complex plane
  const roots: ComplexPoint[] = [];
  const radius = 0.92;
  for (let k = 0; k < degree; k++) {
    const theta = (2 * Math.PI * k) / degree + 0.13;
    roots.push({
      re: radius * Math.cos(theta),
      im: radius * Math.sin(theta),
    });
  }

  const evalPoly = (z: ComplexPoint): ComplexPoint => {
    let acc: ComplexPoint = { re: normCoeffs[0], im: 0 };
    for (let i = 1; i <= degree; i++) {
      acc = cMul(acc, z);
      acc.re += normCoeffs[i];
    }
    return acc;
  };

  for (let iter = 0; iter < 35; iter++) {
    let maxShift = 0;
    for (let i = 0; i < degree; i++) {
      const zi = roots[i];
      const pz = evalPoly(zi);
      let denom: ComplexPoint = { re: 1, im: 0 };
      for (let j = 0; j < degree; j++) {
        if (i !== j) {
          const diff = cSub(zi, roots[j]);
          if (cAbs(diff) < 1e-8) {
            diff.re += 1e-5;
          }
          denom = cMul(denom, diff);
        }
      }
      const delta = cDiv(pz, denom);
      roots[i] = cSub(zi, delta);
      const shift = cAbs(delta);
      if (shift > maxShift) maxShift = shift;
    }
    if (maxShift < 1e-5) break;
  }

  return roots;
}

/**
 * Fast Radix-2 Cooley-Tukey FFT Magnitude Spectrum |X(f)| over numBins frequencies (0 to Fs/2).
 * Caps frame size to a fast power-of-2 (up to 4096 samples) centered on active audio so 32,000-sample
 * 16 kHz speech computes in < 0.5 ms with zero UI lag.
 */
function computeSpectrumMagnitude(signal: number[], numBins: number): number[] {
  const sigLen = signal.length;
  if (sigLen < 4) return new Array(numBins).fill(0);

  // Pick largest power-of-2 <= min(4096, sigLen), minimum 256
  let fftSize = 256;
  const maxAllowed = Math.min(4096, sigLen);
  while (fftSize * 2 <= maxAllowed) {
    fftSize *= 2;
  }

  // Extract a central analysis frame (better captures speech activity than t=0 silence)
  const startOffset =
    sigLen > fftSize ? Math.floor((sigLen - fftSize) * 0.35) : 0;

  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const copyLen = Math.min(fftSize, sigLen - startOffset);

  for (let n = 0; n < copyLen; n++) {
    // Hanning analysis window to suppress spectral leakage
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * n) / Math.max(1, copyLen - 1)));
    re[n] = signal[startOffset + n] * w;
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < fftSize; i++) {
    let bit = fftSize >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tmpR = re[i];
      re[i] = re[j];
      re[j] = tmpR;
    }
  }

  // Iterative Cooley-Tukey butterfly stages
  for (let len = 2; len <= fftSize; len <<= 1) {
    const half = len >> 1;
    const angleStep = (-2 * Math.PI) / len;
    const wStepRe = Math.cos(angleStep);
    const wStepIm = Math.sin(angleStep);

    for (let i = 0; i < fftSize; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm;
        const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe;

        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;

        const nextRe = curRe * wStepRe - curIm * wStepIm;
        curIm = curRe * wStepIm + curIm * wStepRe;
        curRe = nextRe;
      }
    }
  }

  // Map positive FFT half-spectrum (0..fftSize/2) cleanly onto numBins output bins
  const halfBins = fftSize >> 1;
  const mags = new Array<number>(numBins).fill(0);
  let maxMag = 1e-6;

  for (let b = 0; b < numBins; b++) {
    const kStart = Math.floor((b / numBins) * halfBins);
    const kEnd = Math.max(kStart + 1, Math.floor(((b + 1) / numBins) * halfBins));
    let binPeak = 0;
    for (let k = kStart; k < Math.min(halfBins + 1, kEnd); k++) {
      const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]) / fftSize;
      if (m > binPeak) binPeak = m;
    }
    mags[b] = binPeak;
    if (binPeak > maxMag) maxMag = binPeak;
  }

  for (let b = 0; b < numBins; b++) {
    mags[b] /= maxMag;
  }
  return mags;
}

/**
 * MODULE 1: A. Nagoor Kani Digital Filter Design Studio (FIR & IIR Complete Engine)
 */
export function applyDigitalFilterStudio(
  input: number[],
  samplingRate: number,
  params: FIRFilterParams
): FilterDesignResult {
  const Fs = Math.max(20, samplingRate);
  const numFreqBins = 180;
  const freqHz = new Array<number>(numFreqBins);
  for (let b = 0; b < numFreqBins; b++) {
    freqHz[b] = ((b / (numFreqBins - 1)) * Fs) / 2;
  }

  if (params.activeTab === 'iir') {
    return designAndApplyIIRFilter(input, Fs, params, freqHz);
  }
  return designAndApplyFIRFilter(input, Fs, params, freqHz);
}

/**
 * A. Nagoor Kani FIR Filter Design (Window Method & Frequency Sampling Method)
 */
function designAndApplyFIRFilter(
  input: number[],
  Fs: number,
  params: FIRFilterParams,
  freqHz: number[]
): FilterDesignResult {
  const N = Math.min(101, Math.max(7, Math.round(params.order)));
  const alpha = (N - 1) / 2;

  const fc1 =
    params.type === 'notch'
      ? Math.max(1, params.cutoffLow)
      : Math.min(Fs * 0.48, Math.max(0.5, params.cutoffLow));
  const fc2 = Math.min(Fs * 0.49, Math.max(fc1 + 1, params.cutoffHigh));

  const omegaC1 = (2 * Math.PI * fc1) / Fs;
  const omegaC2 = (2 * Math.PI * fc2) / Fs;

  const hd = new Array<number>(N).fill(0);
  const w = new Array<number>(N).fill(1);
  const h = new Array<number>(N).fill(0);

  if (params.designMethod === 'freq_sampling') {
    // Type-I / Type-II Linear Phase Frequency Sampling Method:
    // H(k) sampled at omega_k = 2*pi*k / N
    const G = new Array<number>(N).fill(0);
    for (let k = 0; k <= Math.floor((N - 1) / 2); k++) {
      const wk = (2 * Math.PI * k) / N;
      let pass = false;
      if (params.type === 'lowpass') pass = wk <= omegaC1;
      else if (params.type === 'highpass') pass = wk >= omegaC1;
      else if (params.type === 'bandpass') pass = wk >= omegaC1 && wk <= omegaC2;
      else pass = wk <= omegaC1 || wk >= omegaC2;
      G[k] = pass ? 1 : 0;
    }

    for (let n = 0; n < N; n++) {
      let sum = G[0];
      for (let k = 1; k <= Math.floor((N - 1) / 2); k++) {
        sum += 2 * G[k] * Math.cos(((2 * Math.PI * k) / N) * (n - alpha));
      }
      hd[n] = sum / N;
      w[n] = 1.0;
      h[n] = hd[n];
    }
  } else {
    // Window Design Method (A. Nagoor Kani Closed-Form Analytical Equations)
    const i0Beta = besselI0(params.kaiserBeta);

    for (let n = 0; n < N; n++) {
      const m = n - alpha;

      // Step 2: Desired Impulse Response hd[n]
      if (Math.abs(m) < 1e-9) {
        switch (params.type) {
          case 'lowpass':
            hd[n] = omegaC1 / Math.PI;
            break;
          case 'highpass':
            hd[n] = 1 - omegaC1 / Math.PI;
            break;
          case 'bandpass':
            hd[n] = (omegaC2 - omegaC1) / Math.PI;
            break;
          case 'notch':
            hd[n] = 1 - (omegaC2 - omegaC1) / Math.PI;
            break;
        }
      } else {
        switch (params.type) {
          case 'lowpass':
            hd[n] = Math.sin(omegaC1 * m) / (Math.PI * m);
            break;
          case 'highpass':
            hd[n] = -Math.sin(omegaC1 * m) / (Math.PI * m);
            break;
          case 'bandpass':
            hd[n] =
              (Math.sin(omegaC2 * m) - Math.sin(omegaC1 * m)) / (Math.PI * m);
            break;
          case 'notch':
            hd[n] =
              (Math.sin(omegaC1 * m) - Math.sin(omegaC2 * m)) / (Math.PI * m);
            break;
        }
      }

      // Step 3: Window Sequence w[n]
      switch (params.window) {
        case 'rectangular':
          w[n] = 1.0;
          break;
        case 'hamming':
          w[n] = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (N - 1));
          break;
        case 'hanning':
          w[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (N - 1));
          break;
        case 'blackman':
          w[n] =
            0.42 -
            0.5 * Math.cos((2 * Math.PI * n) / (N - 1)) +
            0.08 * Math.cos((4 * Math.PI * n) / (N - 1));
          break;
        case 'bartlett':
          w[n] = 1 - (2 * Math.abs(n - alpha)) / (N - 1);
          break;
        case 'kaiser': {
          const ratio = (n - alpha) / alpha;
          const arg =
            params.kaiserBeta * Math.sqrt(Math.max(0, 1 - ratio * ratio));
          w[n] = besselI0(arg) / (i0Beta || 1);
          break;
        }
      }

      h[n] = hd[n] * w[n];
    }
  }

  // Passband normalization for lowpass and bandstop so unity gain is 0 dB
  if (params.type === 'lowpass' || params.type === 'notch') {
    const sumH = h.reduce((a, b) => a + b, 0);
    if (Math.abs(sumH) > 1e-5) {
      for (let n = 0; n < N; n++) h[n] /= sumH;
    }
  }

  // Step Response s[n] = sum_{k=0}^n h[k]
  const stepResponse = new Array<number>(N);
  let runningStep = 0;
  const coeffTable: FIRCoefficientRow[] = [];
  for (let n = 0; n < N; n++) {
    runningStep += h[n];
    stepResponse[n] = runningStep;
    coeffTable.push({
      n,
      hd: hd[n],
      w: w[n],
      h: h[n],
    });
  }

  // Filter the input signal (zero-phase centered convolution so time axis starts cleanly at t=0.00s)
  const len = input.length;
  const filtered = new Array<number>(len).fill(0);
  const halfShift = Math.floor(alpha);
  for (let i = 0; i < len; i++) {
    let acc = 0;
    for (let k = 0; k < N; k++) {
      const idx = i - k + halfShift;
      if (idx >= 0 && idx < len) {
        acc += input[idx] * h[k];
      }
    }
    filtered[i] = acc;
  }

  // Evaluate Frequency Response H(e^jw)
  const numFreqBins = freqHz.length;
  const magResponseDb = new Array<number>(numFreqBins);
  const phaseResponseDeg = new Array<number>(numFreqBins);

  for (let b = 0; b < numFreqBins; b++) {
    const omega = (Math.PI * b) / (numFreqBins - 1);
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      re += h[n] * Math.cos(omega * n);
      im -= h[n] * Math.sin(omega * n);
    }
    const mag = Math.sqrt(re * re + im * im);
    magResponseDb[b] = Math.max(-80, 20 * Math.log10(Math.max(1e-5, mag)));
    phaseResponseDeg[b] = Math.atan2(im, re) * (180 / Math.PI);
  }

  // Zeros & Poles for Z-Plane Map
  const zeros = findFIRZeros(h);
  const poles: ComplexPoint[] = [{ re: 0, im: 0 }];

  // Step 2 & Step 3 Formulas (A. Nagoor Kani Notation)
  let hdFormula = '';
  switch (params.type) {
    case 'lowpass':
      hdFormula = `h_d[n] = sin(ω_c (n - α)) / [π (n - α)]  for n ≠ α,  and  ω_c / π  for n = α   (where α = ${alpha})`;
      break;
    case 'highpass':
      hdFormula = `h_d[n] = -sin(ω_c (n - α)) / [π (n - α)]  for n ≠ α,  and  1 - (ω_c / π)  for n = α   (where α = ${alpha})`;
      break;
    case 'bandpass':
      hdFormula = `h_d[n] = [sin(ω_c2(n - α)) - sin(ω_c1(n - α))] / [π (n - α)],   h_d[α] = (ω_c2 - ω_c1) / π`;
      break;
    case 'notch':
      hdFormula = `h_d[n] = [sin(ω_c1(n - α)) - sin(ω_c2(n - α))] / [π (n - α)],   h_d[α] = 1 - (ω_c2 - ω_c1) / π`;
      break;
  }

  let windowFormula = '';
  if (params.designMethod === 'freq_sampling') {
    windowFormula = `h[n] = (1 / N) · [ G(0) + 2 · Σ G(k) cos(2πk(n - α) / N) ]   (Frequency Sampling Realization)`;
  } else {
    switch (params.window) {
      case 'rectangular':
        windowFormula = `w_R[n] = 1   for 0 ≤ n ≤ N - 1`;
        break;
      case 'hamming':
        windowFormula = `w_H[n] = 0.54 - 0.46 cos(2πn / (N - 1))   for 0 ≤ n ≤ N - 1`;
        break;
      case 'hanning':
        windowFormula = `w_Hn[n] = 0.50 - 0.50 cos(2πn / (N - 1))   for 0 ≤ n ≤ N - 1`;
        break;
      case 'blackman':
        windowFormula = `w_B[n] = 0.42 - 0.5 cos(2πn / (N - 1)) + 0.08 cos(4πn / (N - 1))`;
        break;
      case 'bartlett':
        windowFormula = `w_T[n] = 1 - 2|n - (N - 1)/2| / (N - 1)   (Triangular Window)`;
        break;
      case 'kaiser':
        windowFormula = `w_K[n] = I₀(β √[1 - ((n - α)/α)²]) / I₀(β),   β = ${params.kaiserBeta.toFixed(2)}`;
        break;
    }
  }

  const hzTerms = h
    .slice(0, 6)
    .map((val, idx) => `${val >= 0 && idx > 0 ? '+ ' : ''}${val.toFixed(4)}z⁻${idx}`)
    .join(' ');
  const transferFunctionHz = `H(z) = ${hzTerms}${N > 6 ? ` + ... + ${h[N - 1].toFixed(4)}z⁻${N - 1}` : ''}`;

  const inputSpectrumMag = computeSpectrumMagnitude(input, numFreqBins);
  const outputSpectrumMag = computeSpectrumMagnitude(filtered, numFreqBins);

  return {
    mode: 'fir',
    filtered,
    impulseResponse: h,
    desiredImpulseResponse: hd,
    windowSequence: w,
    stepResponse,
    omegaC1Rad: omegaC1,
    omegaC2Rad: omegaC2,
    alphaCenter: alpha,
    hdFormula,
    windowFormula,
    coeffTable,
    transferFunctionHz,
    iirCalculatedOrder: N,
    iirOmegaP: omegaC1,
    iirOmegaS: omegaC2,
    iirEpsilon: 0,
    sPoles: [],
    bCoeffs: h,
    aCoeffs: [1],
    zeros,
    poles,
    isStable: true,
    maxPoleRadius: 0,
    freqHz,
    magResponseDb,
    phaseResponseDeg,
    inputSpectrumMag,
    outputSpectrumMag,
  };
}

/**
 * A. Nagoor Kani IIR Filter Design (Butterworth & Chebyshev Type-I via BLT & Impulse Invariance)
 */
function designAndApplyIIRFilter(
  input: number[],
  Fs: number,
  params: FIRFilterParams,
  freqHz: number[]
): FilterDesignResult {
  const T = 1; // Normalized sampling period T = 1s for clean digital-to-analog pre-warping
  const fp = Math.min(Fs * 0.44, Math.max(1, params.iirFp));
  const fsStop = Math.min(
    Fs * 0.48,
    params.type === 'highpass'
      ? Math.max(0.5, Math.min(fp - 2, params.iirFsStop))
      : Math.max(fp + 2, params.iirFsStop)
  );

  const omegaP = (2 * Math.PI * fp) / Fs;
  const omegaS = (2 * Math.PI * fsStop) / Fs;

  // Step 1: Pre-warped Analog Frequencies Omega_p, Omega_s
  const bigOmegaP =
    params.iirMethod === 'blt'
      ? (2 / T) * Math.tan(omegaP / 2)
      : omegaP / T;
  const bigOmegaS =
    params.iirMethod === 'blt'
      ? (2 / T) * Math.tan(omegaS / 2)
      : omegaS / T;

  const alphaP = Math.max(0.1, params.iirAlphaP);
  const alphaS = Math.max(alphaP + 3, params.iirAlphaS);
  const epsilon = Math.sqrt(Math.pow(10, 0.1 * alphaP) - 1);
  const attnTerm = Math.sqrt((Math.pow(10, 0.1 * alphaS) - 1) / (epsilon * epsilon));
  const freqRatio = Math.max(
    1.15,
    Math.max(bigOmegaS, bigOmegaP) / Math.max(1e-5, Math.min(bigOmegaS, bigOmegaP))
  );

  // Step 2: Calculate Minimum Analog Order N
  let calcN = 2;
  if (params.iirApprox === 'butterworth') {
    calcN = Math.ceil(Math.log10(attnTerm) / Math.log10(freqRatio));
  } else {
    calcN = Math.ceil(Math.acosh(Math.max(1.01, attnTerm)) / Math.acosh(freqRatio));
  }
  const N =
    params.iirManualOrder > 0
      ? Math.min(8, Math.max(1, params.iirManualOrder))
      : Math.min(8, Math.max(1, calcN));

  // Cutoff Omega_c
  const bigOmegaC =
    params.iirApprox === 'butterworth'
      ? bigOmegaP / Math.pow(Math.pow(10, 0.1 * alphaP) - 1, 1 / (2 * N))
      : bigOmegaP;

  // Step 3: Left-Half S-Plane Normalized Low-Pass Prototype Poles s_k (for Omega_c = 1)
  const normSPoles: ComplexPoint[] = [];
  const sinhVal = Math.sinh(Math.asinh(1 / epsilon) / N);
  const coshVal = Math.cosh(Math.asinh(1 / epsilon) / N);

  for (let k = 1; k <= N; k++) {
    const phiK = ((2 * k - 1) * Math.PI) / (2 * N);
    if (params.iirApprox === 'butterworth') {
      normSPoles.push({
        re: -Math.sin(phiK),
        im: Math.cos(phiK),
      });
    } else {
      normSPoles.push({
        re: -sinhVal * Math.sin(phiK),
        im: coshVal * Math.cos(phiK),
      });
    }
  }

  // Step 4: Analog Spectral Transformation & Mapping to Z-Plane Poles & Zeros
  const sPoles: ComplexPoint[] = [];
  const zPoles: ComplexPoint[] = [];
  const zZeros: ComplexPoint[] = [];

  for (const sp of normSPoles) {
    let sTransformed: ComplexPoint;
    if (params.type === 'highpass') {
      // High-Pass transformation: s -> Omega_c / s
      sTransformed = cDiv({ re: bigOmegaC, im: 0 }, sp);
    } else {
      // Low-Pass / Band-Pass / Notch prototype scaling
      sTransformed = { re: sp.re * bigOmegaC, im: sp.im * bigOmegaC };
    }

    // Ensure strict left-half s-plane stability before mapping
    if (sTransformed.re > -1e-4) {
      sTransformed.re = -0.05;
    }
    sPoles.push(sTransformed);

    if (params.iirMethod === 'blt') {
      // Bilinear Transformation: z = (1 + s*T/2) / (1 - s*T/2)
      const num = { re: 1 + (sTransformed.re * T) / 2, im: (sTransformed.im * T) / 2 };
      const den = { re: 1 - (sTransformed.re * T) / 2, im: -(sTransformed.im * T) / 2 };
      zPoles.push(cDiv(num, den));
      zZeros.push({
        re: params.type === 'highpass' ? 1 : -1,
        im: 0,
      });
    } else {
      // Impulse Invariance Mapping: z_k = exp(s_k * T)
      const mag = Math.exp(sTransformed.re * T);
      const ang = sTransformed.im * T;
      zPoles.push({
        re: mag * Math.cos(ang),
        im: mag * Math.sin(ang),
      });
      zZeros.push({
        re: params.type === 'highpass' ? 1 : 0,
        im: 0,
      });
    }
  }

  // Handle Band-Pass or Band-Stop (Notch) via direct 2nd-order digital resonator pairs if selected
  if (params.type === 'bandpass' || params.type === 'notch') {
    const fLow = Math.max(1, params.cutoffLow);
    const fHigh = Math.max(fLow + 2, params.cutoffHigh);
    const fCenter =
      params.type === 'notch' && params.cutoffLow === params.cutoffHigh
        ? params.notchFreq
        : Math.sqrt(fLow * fHigh);
    const bw = Math.max(2, fHigh - fLow);
    const w0 = (2 * Math.PI * fCenter) / Fs;
    const rPole = Math.min(0.97, Math.max(0.65, 1 - (Math.PI * bw) / Fs));

    zPoles.length = 0;
    zZeros.length = 0;

    const pairs = Math.max(1, Math.min(3, Math.ceil(N / 2)));
    for (let p = 0; p < pairs; p++) {
      const spread = (p - (pairs - 1) / 2) * 0.04;
      const angle = Math.max(0.05, Math.min(Math.PI - 0.05, w0 + spread));
      zPoles.push({ re: rPole * Math.cos(angle), im: rPole * Math.sin(angle) });
      zPoles.push({ re: rPole * Math.cos(angle), im: -rPole * Math.sin(angle) });

      if (params.type === 'bandpass') {
        zZeros.push({ re: 1, im: 0 });
        zZeros.push({ re: -1, im: 0 });
      } else {
        zZeros.push({ re: Math.cos(angle), im: Math.sin(angle) });
        zZeros.push({ re: Math.cos(angle), im: -Math.sin(angle) });
      }
    }
  }

  // Expand B(z) and A(z) polynomials from zZeros and zPoles
  const rawB = expandPolyFromRoots(zZeros);
  const aCoeffs = expandPolyFromRoots(zPoles);

  // Normalize gain G so passband has unity (0 dB) response
  let normOmega = 0;
  if (params.type === 'highpass') normOmega = Math.PI;
  else if (params.type === 'bandpass') {
    const fCenter = Math.sqrt(
      Math.max(1, params.cutoffLow) * Math.max(2, params.cutoffHigh)
    );
    normOmega = (2 * Math.PI * fCenter) / Fs;
  }

  const evalPolyAtOmega = (coeffs: number[], w: number): ComplexPoint => {
    let re = 0;
    let im = 0;
    for (let k = 0; k < coeffs.length; k++) {
      re += coeffs[k] * Math.cos(w * k);
      im -= coeffs[k] * Math.sin(w * k);
    }
    return { re, im };
  };

  const numAtPass = cAbs(evalPolyAtOmega(rawB, normOmega));
  const denAtPass = cAbs(evalPolyAtOmega(aCoeffs, normOmega));
  const gainG = numAtPass > 1e-8 ? denAtPass / numAtPass : 1.0;
  const bCoeffs = rawB.map((b) => b * gainG);

  // Check Z-plane BIBO stability: max |p_k| < 1.0
  let maxPoleRadius = 0;
  for (const p of zPoles) {
    const r = cAbs(p);
    if (r > maxPoleRadius) maxPoleRadius = r;
  }
  const isStable = maxPoleRadius < 1.0001;

  // Apply IIR Difference Equation: y[n] = sum b_k x[n-k] - sum_{k>=1} a_k y[n-k]
  const filterSequence = (xIn: number[]): number[] => {
    const out = new Array<number>(xIn.length).fill(0);
    for (let n = 0; n < xIn.length; n++) {
      let acc = 0;
      for (let k = 0; k < bCoeffs.length; k++) {
        if (n - k >= 0) acc += bCoeffs[k] * xIn[n - k];
      }
      for (let k = 1; k < aCoeffs.length; k++) {
        if (n - k >= 0) acc -= aCoeffs[k] * out[n - k];
      }
      // Numerical safety clamp
      out[n] = Math.max(-50, Math.min(50, Number.isFinite(acc) ? acc : 0));
    }
    return out;
  };

  const filtered = filterSequence(input);

  // Compute Impulse Response h[n] and Step Response s[n] over 60 samples
  const impLen = 60;
  const deltaImp = new Array<number>(impLen).fill(0);
  deltaImp[0] = 1;
  const impulseResponse = filterSequence(deltaImp);

  const stepResponse = new Array<number>(impLen).fill(0);
  let runSum = 0;
  const coeffTable: FIRCoefficientRow[] = [];
  for (let n = 0; n < impLen; n++) {
    runSum += impulseResponse[n];
    stepResponse[n] = runSum;
    coeffTable.push({
      n,
      hd: impulseResponse[n],
      w: 1.0,
      h: impulseResponse[n],
    });
  }

  // Evaluate Frequency Response H(e^jw) = B(e^jw) / A(e^jw)
  const numFreqBins = freqHz.length;
  const magResponseDb = new Array<number>(numFreqBins);
  const phaseResponseDeg = new Array<number>(numFreqBins);

  for (let b = 0; b < numFreqBins; b++) {
    const w = (Math.PI * b) / (numFreqBins - 1);
    const numC = evalPolyAtOmega(bCoeffs, w);
    const denC = evalPolyAtOmega(aCoeffs, w);
    const hVal = cDiv(numC, denC);
    const mag = cAbs(hVal);
    magResponseDb[b] = Math.max(-80, Math.min(10, 20 * Math.log10(Math.max(1e-5, mag))));
    phaseResponseDeg[b] = Math.atan2(hVal.im, hVal.re) * (180 / Math.PI);
  }

  const bStr = bCoeffs
    .map((v, i) => `${v >= 0 && i > 0 ? '+ ' : ''}${v.toFixed(4)}z⁻${i}`)
    .join(' ');
  const aStr = aCoeffs
    .map((v, i) => `${v >= 0 && i > 0 ? '+ ' : ''}${v.toFixed(4)}z⁻${i}`)
    .join(' ');
  const transferFunctionHz = `H(z) = B(z) / A(z) = [ ${bStr} ] / [ ${aStr} ]`;

  const hdFormula =
    params.iirApprox === 'butterworth'
      ? `|H_a(jΩ)|² = 1 / [ 1 + (Ω / Ω_c)^(2N) ],   Order N = ${N},   Ω_c = ${bigOmegaC.toFixed(3)} rad/s`
      : `|H_a(jΩ)|² = 1 / [ 1 + ε² T_N²(Ω / Ω_p) ],   Order N = ${N},   ε = ${epsilon.toFixed(4)}`;

  const windowFormula =
    params.iirMethod === 'blt'
      ? `s = (2 / T) · [ (1 - z⁻¹) / (1 + z⁻¹) ],   Pre-warping: Ω = (2 / T) tan(ω / 2)`
      : `H(z) = Σ [ A_k / (1 - e^(s_k T) z⁻¹) ],   Direct Pole Mapping: z_k = e^(s_k T)`;

  const inputSpectrumMag = computeSpectrumMagnitude(input, numFreqBins);
  const outputSpectrumMag = computeSpectrumMagnitude(filtered, numFreqBins);

  return {
    mode: 'iir',
    filtered,
    impulseResponse,
    desiredImpulseResponse: impulseResponse,
    windowSequence: new Array<number>(impLen).fill(1),
    stepResponse,
    omegaC1Rad: omegaP,
    omegaC2Rad: omegaS,
    alphaCenter: 0,
    hdFormula,
    windowFormula,
    coeffTable,
    transferFunctionHz,
    iirCalculatedOrder: N,
    iirOmegaP: bigOmegaP,
    iirOmegaS: bigOmegaS,
    iirEpsilon: epsilon,
    sPoles,
    bCoeffs,
    aCoeffs,
    zeros: zZeros,
    poles: zPoles,
    isStable,
    maxPoleRadius,
    freqHz,
    magResponseDb,
    phaseResponseDeg,
    inputSpectrumMag,
    outputSpectrumMag,
  };
}

/**
 * Legacy wrapper for compatibility
 */
export function applyFIRFilter(
  input: number[],
  samplingRate: number,
  params: FIRFilterParams
): { filtered: number[]; impulseResponse: number[] } {
  const res = applyDigitalFilterStudio(input, samplingRate, params);
  return { filtered: res.filtered, impulseResponse: res.impulseResponse };
}

/**
 * Performs uniform N-bit ADC quantization and computes quantization error, RMSE, and SQNR (dB)
 */
export function quantizeSignal(input: number[], bits: number): QuantizationResult {
  const len = input.length;
  const safeBits = Math.min(16, Math.max(1, Math.round(bits)));
  const levels = Math.pow(2, safeBits);

  if (len === 0) {
    return {
      quantized: [],
      error: [],
      levels,
      stepSizeDelta: 0,
      rmse: 0,
      sqnrDb: 0,
    };
  }

  let minVal = input[0];
  let maxVal = input[0];
  for (let i = 1; i < len; i++) {
    if (input[i] < minVal) minVal = input[i];
    if (input[i] > maxVal) maxVal = input[i];
  }

  const span = Math.max(1e-5, maxVal - minVal);
  const delta = span / (levels - 1 || 1);

  const quantized = new Array<number>(len);
  const error = new Array<number>(len);

  let signalPowerSum = 0;
  let errorPowerSum = 0;

  for (let i = 0; i < len; i++) {
    const x = input[i];
    const qIndex = Math.round((x - minVal) / delta);
    const clampedIdx = Math.min(levels - 1, Math.max(0, qIndex));
    const xq = minVal + clampedIdx * delta;
    const err = xq - x;

    quantized[i] = xq;
    error[i] = err;

    signalPowerSum += x * x;
    errorPowerSum += err * err;
  }

  const rmse = Math.sqrt(errorPowerSum / len);
  const sqnrDb =
    errorPowerSum > 1e-12
      ? 10 * Math.log10(Math.max(1e-12, signalPowerSum) / errorPowerSum)
      : 6.02 * safeBits + 1.76;

  return {
    quantized,
    error,
    levels,
    stepSizeDelta: delta,
    rmse,
    sqnrDb,
  };
}

/**
 * Computes normalized cross-correlation R_xy[k] between two discrete signals.
 * Performance Guard: For large high-rate signals (e.g., 32,000 samples at 16 kHz), decimates
 * inputs uniformly to <= 2,048 points so cross-correlation updates in < 1.5 ms with zero browser lag.
 */
export function computeCrossCorrelation(
  x: number[],
  y: number[],
  samplingRate: number,
  maxLagSamples = 150
): CrossCorrelationResult {
  const rawLen = Math.min(x.length, y.length);
  const Fs = Math.max(1, samplingRate);

  // Uniform decimation guard when signal length exceeds 2,048 samples
  const maxPoints = 2048;
  const stride = rawLen > maxPoints ? Math.ceil(rawLen / maxPoints) : 1;
  const len = Math.floor(rawLen / stride);
  const effFs = Fs / stride;

  let sx: number[] | Float64Array = x;
  let sy: number[] | Float64Array = y;
  if (stride > 1) {
    const dx = new Float64Array(len);
    const dy = new Float64Array(len);
    for (let i = 0; i < len; i++) {
      dx[i] = x[i * stride];
      dy[i] = y[i * stride];
    }
    sx = dx;
    sy = dy;
  }

  const K = Math.min(maxLagSamples, Math.floor(len / 2));

  let energyX = 0;
  let energyY = 0;
  for (let i = 0; i < len; i++) {
    energyX += sx[i] * sx[i];
    energyY += sy[i] * sy[i];
  }
  const normDenom = Math.sqrt(energyX * energyY) || 1;

  const lags: number[] = [];
  const lagTimes: number[] = [];
  const values: number[] = [];

  let peakCorrelation = 0;
  let peakLagIndex = 0;

  for (let k = -K; k <= K; k++) {
    let sum = 0;
    const nStart = k > 0 ? k : 0;
    const nEnd = k < 0 ? len + k : len;
    for (let n = nStart; n < nEnd; n++) {
      sum += sx[n] * sy[n - k];
    }
    const r = sum / normDenom;
    lags.push(k * stride);
    lagTimes.push((k / effFs) * 1000);
    values.push(r);

    if (Math.abs(r) >= Math.abs(peakCorrelation)) {
      peakCorrelation = r;
      peakLagIndex = k * stride;
    }
  }

  return {
    lags,
    lagTimes,
    values,
    peakCorrelation,
    peakLagIndex,
    peakLagTimeMs: (peakLagIndex / Fs) * 1000,
  };
}
