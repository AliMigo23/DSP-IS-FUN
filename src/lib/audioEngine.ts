/**
 * Studio-Grade Web Audio API Signal Synthesizer & High-Fidelity Live Microphone Capture
 * Signal Chain: AudioBufferSourceNode -> Per-Source De-Click GainNode (25ms in / 40ms out)
 *               -> DynamicsCompressorNode (gentle anti-clipping limiter)
 *               -> Master Volume GainNode -> AudioContext.destination
 */

export type AudioScalingMode = 'audible_x50' | 'realtime';

/** Wideband 16 kHz speech sample rate (captures up to 8 kHz Nyquist for crystal-clear consonants) */
export const MIC_NATIVE_SAMPLE_RATE = 16000;

export interface AudioEngineSnapshot {
  activeId: string | null;
  activeLabel: string | null;
  isLooping: boolean;
  masterVolume: number; // 0.0 to 1.0
  abMode: 'original' | 'filtered';
}

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

class SignalAudioController {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private activeVoice: ActiveVoice | null = null;

  private activeId: string | null = null;
  private activeLabel: string | null = null;
  private isLooping = true;
  private masterVolume = 0.75;
  private abMode: 'original' | 'filtered' = 'original';
  private lastLiveUpdateMs = 0;

  private listeners: Set<(state: AudioEngineSnapshot) => void> = new Set();

  private ensureGraph(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Gentle anti-clipping limiter to prevent harsh distortion on square waves, noise, & vocal peaks
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-3, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(10, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.masterVolume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public getSnapshot(): AudioEngineSnapshot {
    return {
      activeId: this.activeId,
      activeLabel: this.activeLabel,
      isLooping: this.isLooping,
      masterVolume: this.masterVolume,
      abMode: this.abMode,
    };
  }

  public subscribe(cb: (state: AudioEngineSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private notify() {
    const snap = this.getSnapshot();
    for (const cb of this.listeners) {
      cb(snap);
    }
  }

  public setMasterVolume(vol: number) {
    const clamped = Math.max(0, Math.min(1, vol));
    this.masterVolume = clamped;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(clamped, now, 0.015);
    }
    this.notify();
  }

  public setLooping(loop: boolean) {
    this.isLooping = loop;
    if (this.activeVoice) {
      this.activeVoice.source.loop = loop;
    }
    this.notify();
  }

  public setAbMode(mode: 'original' | 'filtered') {
    this.abMode = mode;
    this.notify();
  }

  /**
   * Smoothly fades out the current voice over 40ms to completely eliminate speaker pops/clicks
   */
  private fadeOutVoice(voice: ActiveVoice | null) {
    if (!voice || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      voice.source.onended = null;
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
      voice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.04); // 40ms de-click fade-out
      voice.source.stop(now + 0.045);
      window.setTimeout(() => {
        try {
          voice.source.disconnect();
          voice.gain.disconnect();
        } catch {
          // Already disconnected
        }
      }, 65);
    } catch {
      // Ignore if already stopped
    }
  }

  public stop() {
    if (this.activeVoice) {
      this.fadeOutVoice(this.activeVoice);
      this.activeVoice = null;
    }
    if (this.activeId !== null) {
      this.activeId = null;
      this.activeLabel = null;
      this.notify();
    }
  }

  public getActiveId(): string | null {
    return this.activeId;
  }

  /**
   * Builds a clean peak-normalized AudioBuffer.
   * - In 'realtime' mode: strictly preserves exact 1:1 true sampling rate Fs (via high-precision
   *   linear interpolation to AudioContext.sampleRate) with 0.85 peak normalization and no carrier
   *   pitch-shifting or truncation, keeping wideband speech & consonants crystal clear.
   * - In 'audible_x50' mode: shifts sub-audible lab waves (1-50 Hz) by 50x into human hearing range
   *   with upward zero-crossing loop bounds for glitch-free continuous tones.
   */
  private buildNormalizedBuffer(
    ctx: AudioContext,
    signal: number[],
    signalSamplingRate: number,
    scalingMode: AudioScalingMode,
    forLoop: boolean
  ): AudioBuffer {
    const hwRate = ctx.sampleRate;
    const len = signal.length;

    // Remove DC offset to prevent speaker pops
    let mean = 0;
    for (let i = 0; i < len; i++) {
      mean += Number.isFinite(signal[i]) ? signal[i] : 0;
    }
    mean /= Math.max(1, len);

    let maxAbs = 0;
    const centered = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const val = (Number.isFinite(signal[i]) ? signal[i] : 0) - mean;
      centered[i] = val;
      const a = Math.abs(val);
      if (a > maxAbs) maxAbs = a;
    }

    // Peak normalize cleanly (0.85 for true real-time speech/audio, 0.75 for shifted synth tones)
    const targetPeak = scalingMode === 'realtime' ? 0.85 : 0.75;
    const scale = maxAbs > 1e-6 ? targetPeak / maxAbs : 0;
    for (let i = 0; i < len; i++) {
      centered[i] *= scale;
    }

    // REAL-TIME 1X MODE: Exact true sampling rate Fs -> AudioContext.sampleRate resampling
    if (scalingMode === 'realtime') {
      const safeFs = Math.max(20, signalSamplingRate);
      const exactDurationSec = Math.max(0.1, len / safeFs);
      const totalOutSamples = Math.max(256, Math.round(hwRate * exactDurationSec));
      const audioBuffer = ctx.createBuffer(1, totalOutSamples, hwRate);
      const channelData = audioBuffer.getChannelData(0);

      const rateRatio = safeFs / hwRate;
      const lastSrcIdx = len - 1;

      for (let i = 0; i < totalOutSamples; i++) {
        const srcPos = i * rateRatio;
        const idx0 = Math.floor(srcPos);
        if (idx0 >= lastSrcIdx) {
          channelData[i] = centered[lastSrcIdx];
        } else {
          const frac = srcPos - idx0;
          channelData[i] = centered[idx0] + frac * (centered[idx0 + 1] - centered[idx0]);
        }
      }

      // Gentle 4ms edge taper so start/end & loop boundaries are completely click-free
      const edgeSamples = Math.min(Math.floor(hwRate * 0.004), Math.floor(totalOutSamples * 0.04));
      for (let i = 0; i < edgeSamples; i++) {
        const env = i / edgeSamples;
        channelData[i] *= env;
        channelData[totalOutSamples - 1 - i] *= env;
      }

      return audioBuffer;
    }

    // CARRIER x50 AUDIBLE MODE: Upward zero-crossing loop bounds for synthetic periodic lab waves
    let startIdx = 0;
    let endIdx = len - 1;
    if (forLoop && len > 20) {
      for (let i = 1; i < Math.floor(len * 0.25); i++) {
        if (centered[i - 1] <= 0 && centered[i] > 0) {
          startIdx = i;
          break;
        }
      }
      for (let i = len - 2; i > Math.floor(len * 0.6); i--) {
        if (centered[i - 1] <= 0 && centered[i] > 0) {
          endIdx = i;
          break;
        }
      }
      if (endIdx - startIdx < Math.floor(len * 0.2)) {
        startIdx = 0;
        endIdx = len - 1;
      }
    }

    const sliceLen = Math.max(8, endIdx - startIdx);
    const effectiveRate = Math.max(50, signalSamplingRate) * 50;

    const rawDurationSec = sliceLen / effectiveRate;
    const targetDurationSec = forLoop
      ? Math.max(
          0.25,
          Math.min(
            2.5,
            rawDurationSec < 0.25
              ? Math.ceil(0.25 / rawDurationSec) * rawDurationSec
              : rawDurationSec
          )
        )
      : 2.4;

    const totalOutSamples = Math.max(256, Math.floor(hwRate * targetDurationSec));
    const audioBuffer = ctx.createBuffer(1, totalOutSamples, hwRate);
    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < totalOutSamples; i++) {
      const tOut = i / hwRate;
      const srcPos = (tOut * effectiveRate) % sliceLen;
      const idx0 = startIdx + Math.floor(srcPos);
      const idx1 = startIdx + ((Math.floor(srcPos) + 1) % sliceLen);
      const frac = srcPos - Math.floor(srcPos);

      const s0 = centered[Math.min(len - 1, idx0)];
      const s1 = centered[Math.min(len - 1, idx1)];
      channelData[i] = s0 + frac * (s1 - s0);
    }

    const seamSamples = Math.min(Math.floor(hwRate * 0.002), Math.floor(totalOutSamples * 0.05));
    if (forLoop && seamSamples > 4) {
      for (let i = 0; i < seamSamples; i++) {
        const alpha = i / seamSamples;
        channelData[totalOutSamples - seamSamples + i] =
          channelData[totalOutSamples - seamSamples + i] * (1 - alpha) +
          channelData[i] * alpha;
      }
    }

    return audioBuffer;
  }

  /**
   * Starts playback of a signal on the single active audio channel with 25ms linear fade-in.
   */
  public playSignal(
    chartId: string,
    signal: number[],
    signalSamplingRate: number,
    scalingMode: AudioScalingMode = 'audible_x50',
    label?: string
  ) {
    if (!signal || signal.length < 4) return;

    const ctx = this.ensureGraph();
    if (!this.compressor) return;

    // Single Active Channel Manager: smoothly fade out previous voice
    if (this.activeVoice) {
      this.fadeOutVoice(this.activeVoice);
      this.activeVoice = null;
    }

    const buffer = this.buildNormalizedBuffer(
      ctx,
      signal,
      signalSamplingRate,
      scalingMode,
      this.isLooping
    );

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = this.isLooping;

    const voiceGain = ctx.createGain();
    const now = ctx.currentTime;
    // 25ms linear fade-in envelope to eliminate start pops
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(1.0, now + 0.025);

    source.connect(voiceGain);
    voiceGain.connect(this.compressor);

    const voice: ActiveVoice = { source, gain: voiceGain };
    this.activeVoice = voice;
    this.activeId = chartId;
    this.activeLabel = label ?? chartId;
    this.notify();

    source.onended = () => {
      if (this.activeVoice === voice) {
        this.activeVoice = null;
        this.activeId = null;
        this.activeLabel = null;
        this.notify();
      }
    };

    source.start(now);
  }

  public togglePlaySignal(
    chartId: string,
    signal: number[],
    signalSamplingRate: number,
    scalingMode: AudioScalingMode = 'audible_x50',
    label?: string
  ) {
    if (this.activeId === chartId) {
      this.stop();
      return;
    }
    this.playSignal(chartId, signal, signalSamplingRate, scalingMode, label);
  }

  /**
   * Throttled live buffer hot-swap so dragging Filter Cutoff (fc), Fs, Harmonics (N), or Noise
   * updates the actively looping audio smoothly in real time without clicks.
   */
  public updateLiveSignal(
    chartId: string,
    signal: number[],
    signalSamplingRate: number,
    scalingMode: AudioScalingMode = 'audible_x50',
    label?: string
  ) {
    if (!this.isLooping || this.activeId !== chartId) return;
    const nowMs = performance.now();
    if (nowMs - this.lastLiveUpdateMs < 150) return;
    this.lastLiveUpdateMs = nowMs;

    this.playSignal(chartId, signal, signalSamplingRate, scalingMode, label);
  }
}

export const audioController = new SignalAudioController();

/**
 * High-Fidelity Wideband Microphone Capture (16 kHz / 2.0s = 32,000 contiguous PCM samples):
 * - Stops any active playback first and routes through a 0.0-gain silent monitor so there is
 *   zero speaker feedback.
 * - Captures continuous, gapless raw PCM frames directly from MediaStreamAudioSourceNode at the
 *   hardware AudioContext rate, then cleanly anti-alias downsamples to 16,000 Hz so speech vowels
 *   and crisp consonants (up to 8 kHz Nyquist) are crystal clear.
 * - Peak-normalizes cleanly to 0.85 without clipping.
 */
export async function captureLiveMicrophone(
  targetSamplingRate: number = MIC_NATIVE_SAMPLE_RATE,
  targetDurationSec: number = 2.0,
  onProgressSec?: (remainingSec: number) => void
): Promise<number[]> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Microphone capture is not supported in this browser.');
  }

  // Stop any playing laboratory audio so speakers stay strictly silent during capture
  audioController.stop();

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: true,
      channelCount: 1,
    },
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => {});
  }

  const hwRate = ctx.sampleRate;
  const desiredHwSamples = Math.floor(hwRate * targetDurationSec);

  const source = ctx.createMediaStreamSource(stream);
  // Continuous gapless PCM capture via ScriptProcessorNode (2048-sample buffer)
  const processor = ctx.createScriptProcessor(2048, 1, 1);

  // Route through a strict zero-gain node so audio graph runs with zero audible monitoring/feedback
  const silentMonitor = ctx.createGain();
  silentMonitor.gain.setValueAtTime(0, ctx.currentTime);

  source.connect(processor);
  processor.connect(silentMonitor);
  silentMonitor.connect(ctx.destination);

  const pcmChunks: Float32Array[] = [];
  let collectedHwSamples = 0;
  let finished = false;
  const startTime = performance.now();
  const durationMs = targetDurationSec * 1000;

  return new Promise<number[]>((resolve) => {
    const progressTimer = window.setInterval(() => {
      if (onProgressSec) {
        const elapsed = performance.now() - startTime;
        onProgressSec(Math.max(0, (durationMs - elapsed) / 1000));
      }
    }, 50);

    const finalize = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(progressTimer);

      try {
        processor.onaudioprocess = null;
        source.disconnect();
        processor.disconnect();
        silentMonitor.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});

      // Flatten contiguous PCM chunks
      const totalHw = Math.min(desiredHwSamples, collectedHwSamples);
      const rawHw = new Float32Array(Math.max(1, totalHw));
      let writeOffset = 0;
      for (const chunk of pcmChunks) {
        if (writeOffset >= totalHw) break;
        const copyLen = Math.min(chunk.length, totalHw - writeOffset);
        rawHw.set(chunk.subarray(0, copyLen), writeOffset);
        writeOffset += copyLen;
      }

      // Remove DC offset at hardware rate
      let dcSum = 0;
      for (let i = 0; i < totalHw; i++) {
        dcSum += rawHw[i];
      }
      const dcMean = totalHw > 0 ? dcSum / totalHw : 0;
      for (let i = 0; i < totalHw; i++) {
        rawHw[i] -= dcMean;
      }

      // Clean anti-aliased resampling from hwRate (e.g. 48000 Hz) to targetSamplingRate (16000 Hz)
      const desiredOutLen = Math.max(64, Math.floor(targetSamplingRate * targetDurationSec));
      const out = new Array<number>(desiredOutLen).fill(0);

      if (totalHw > 4) {
        const ratio = hwRate / targetSamplingRate;
        if (ratio >= 1.0) {
          // Box-averaged / triangular-weighted decimation filter to prevent aliasing above targetFs/2
          for (let i = 0; i < desiredOutLen; i++) {
            const center = i * ratio;
            const start = Math.max(0, Math.floor(center - ratio * 0.5));
            const end = Math.min(totalHw - 1, Math.ceil(center + ratio * 0.5));
            let acc = 0;
            let weightSum = 0;
            for (let k = start; k <= end; k++) {
              const dist = Math.abs(k - center) / Math.max(0.5, ratio);
              const w = Math.max(0.1, 1 - dist * 0.5);
              acc += rawHw[k] * w;
              weightSum += w;
            }
            out[i] = weightSum > 0 ? acc / weightSum : 0;
          }
        } else {
          // Linear interpolation if hardware rate < target rate
          for (let i = 0; i < desiredOutLen; i++) {
            const srcPos = i * ratio;
            const idx0 = Math.min(totalHw - 1, Math.floor(srcPos));
            const idx1 = Math.min(totalHw - 1, idx0 + 1);
            const frac = srcPos - idx0;
            out[i] = rawHw[idx0] + frac * (rawHw[idx1] - rawHw[idx0]);
          }
        }

        // Peak-normalize cleanly to 0.85 without clipping
        let maxAbs = 0;
        for (let i = 0; i < desiredOutLen; i++) {
          const a = Math.abs(out[i]);
          if (a > maxAbs) maxAbs = a;
        }
        if (maxAbs > 1e-5) {
          const gain = 0.85 / maxAbs;
          for (let i = 0; i < desiredOutLen; i++) {
            out[i] = Math.max(-0.95, Math.min(0.95, out[i] * gain));
          }
        }
      }

      if (onProgressSec) onProgressSec(0);
      resolve(out);
    };

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (finished) return;
      const inputData = event.inputBuffer.getChannelData(0);
      // Copy buffer since Web Audio reuses inputData across callbacks
      pcmChunks.push(new Float32Array(inputData));
      collectedHwSamples += inputData.length;
      if (collectedHwSamples >= desiredHwSamples) {
        finalize();
      }
    };

    // Hard safety timeout slightly past target duration in case audio callbacks pause
    window.setTimeout(finalize, durationMs + 350);
  });
}
