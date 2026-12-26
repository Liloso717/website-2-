/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Classic iPod Interactive Sound Synthesizer (Web Audio API)
 * Zero external audio files, zero network latency:
 * - Crisp piezo Click Wheel & dome-switch feedback
 * - Authentic analog FM radio static bursts on track skips
 * - Continuous velocity-reactive FM static scrub bed & stereo lock chime for the FM ruler dial
 */

export type IpodSoundType =
  | 'click'
  | 'select'
  | 'menu'
  | 'transport'
  | 'confirm'
  | 'volume'
  | 'wake'
  | 'radioStatic'
  | 'radioTick'
  | 'radioLock'
  | 'radioSmack'
  | 'radioPowerUp'
  | 'phoneSlideTick'
  | 'phoneSlideOpen'
  | 'phoneSlideClose';

interface IpodSoundOptions {
  dir?: 1 | -1;
  level?: number; // 0..100 for volume ticks
  enabled?: boolean;
  isMajor?: boolean;
  isPreset?: boolean;
}

const IPOD_CLICKER_STORAGE_KEY = 'biggs_ipod_clicker_v1';

let sharedAudioCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;
let staticNoiseBufferCache: AudioBuffer | null = null;
let lastClickMs = 0;
let lastRadioTickMs = 0;

// Persistent continuous FM tuning static bed for live dial scrubbing/coasting
let fmStaticNodes: {
  source: AudioBufferSourceNode;
  bandpass: BiquadFilterNode;
  highshelf: BiquadFilterNode;
  gain: GainNode;
  whistleOsc: OscillatorNode;
  whistleGain: GainNode;
  active: boolean;
} | null = null;

export function loadIpodClickerEnabled(): boolean {
  try {
    const raw = localStorage.getItem(IPOD_CLICKER_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function saveIpodClickerEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(IPOD_CLICKER_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }

  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }

  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.max(128, Math.floor(ctx.sampleRate * 0.025));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Sharply decaying impulse noise for authentic mechanical click transient
    const env = Math.exp(-i / (length * 0.14));
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBufferCache = buffer;
  return buffer;
}

function getStaticNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (staticNoiseBufferCache && staticNoiseBufferCache.sampleRate === ctx.sampleRate) {
    return staticNoiseBufferCache;
  }
  // 2 seconds of warm pink-tinted FM white noise with micro-crackle grain
  const length = Math.max(4096, Math.floor(ctx.sampleRate * 2));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    const pink = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    // Blend pink warmth + crisp FM hiss + occasional tiny impulse crackle
    const crackle = Math.random() > 0.997 ? (Math.random() * 2 - 1) * 0.55 : 0;
    data[i] = Math.max(-1, Math.min(1, white * 0.42 + pink * 0.58 + crackle));
  }
  staticNoiseBufferCache = buffer;
  return buffer;
}

/**
 * Dynamically drive live analog FM radio static while dragging/flinging the ruler dial.
 * Call with intensity = 0 (or stopFmStaticBed()) to squelch cleanly when locked on channel.
 */
export function setFmStaticScrubLevel(
  intensity: number,
  freqNorm = 0.5,
  enabled = true
): void {
  const clamped = enabled ? Math.max(0, Math.min(1, intensity)) : 0;
  const ctx = getAudioContext();
  if (!ctx) return;

  const t = ctx.currentTime;

  if (clamped <= 0.005) {
    if (fmStaticNodes && fmStaticNodes.active) {
      try {
        fmStaticNodes.gain.gain.cancelScheduledValues(t);
        fmStaticNodes.gain.gain.setTargetAtTime(0.0001, t, 0.025);
        fmStaticNodes.whistleGain.gain.cancelScheduledValues(t);
        fmStaticNodes.whistleGain.gain.setTargetAtTime(0.0001, t, 0.02);
        fmStaticNodes.active = false;
      } catch {
        // Ignore scheduling errors
      }
    }
    return;
  }

  try {
    if (!fmStaticNodes) {
      const source = ctx.createBufferSource();
      source.buffer = getStaticNoiseBuffer(ctx);
      source.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(2200, t);
      bandpass.Q.setValueAtTime(0.85, t);

      const highshelf = ctx.createBiquadFilter();
      highshelf.type = 'highshelf';
      highshelf.frequency.setValueAtTime(4200, t);
      highshelf.gain.setValueAtTime(-3.5, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);

      source.connect(bandpass);
      bandpass.connect(highshelf);
      highshelf.connect(gain);
      gain.connect(ctx.destination);
      source.start(t);

      const whistleOsc = ctx.createOscillator();
      whistleOsc.type = 'sine';
      whistleOsc.frequency.setValueAtTime(1180, t);

      const whistleGain = ctx.createGain();
      whistleGain.gain.setValueAtTime(0.0001, t);

      whistleOsc.connect(whistleGain);
      whistleGain.connect(ctx.destination);
      whistleOsc.start(t);

      fmStaticNodes = {
        source,
        bandpass,
        highshelf,
        gain,
        whistleOsc,
        whistleGain,
        active: false,
      };
    }

    const norm = Math.max(0, Math.min(1, freqNorm));
    const targetFreq = 1350 + norm * 2300 + clamped * 450;
    const targetGain = 0.015 + clamped * 0.105;
    const targetWhistleFreq = 820 + norm * 940 + Math.sin(norm * 28) * 140;
    const targetWhistleGain = clamped > 0.25 ? (clamped - 0.2) * 0.014 : 0.0001;

    fmStaticNodes.bandpass.frequency.setTargetAtTime(targetFreq, t, 0.02);
    fmStaticNodes.gain.gain.setTargetAtTime(targetGain, t, 0.02);
    fmStaticNodes.whistleOsc.frequency.setTargetAtTime(targetWhistleFreq, t, 0.025);
    fmStaticNodes.whistleGain.gain.setTargetAtTime(targetWhistleGain, t, 0.025);
    fmStaticNodes.active = true;
  } catch {
    // Gracefully ignore Web Audio restrictions
  }
}

export function stopFmStaticBed(): void {
  if (!fmStaticNodes || !sharedAudioCtx) return;
  try {
    const t = sharedAudioCtx.currentTime;
    fmStaticNodes.gain.gain.cancelScheduledValues(t);
    fmStaticNodes.gain.gain.setTargetAtTime(0.0001, t, 0.018);
    fmStaticNodes.whistleGain.gain.cancelScheduledValues(t);
    fmStaticNodes.whistleGain.gain.setTargetAtTime(0.0001, t, 0.015);
    fmStaticNodes.active = false;
  } catch {
    // Ignore
  }
}

export function playIpodSound(type: IpodSoundType, options: IpodSoundOptions = {}): void {
  // Only radio/iPod controls explicitly opt in via { enabled: true }; global UI button press sounds are disabled.
  if (options.enabled !== true) return;

  const nowMs = performance.now();
  // Prevent overlapping click audio bursts during ultra-fast wheel drags
  if ((type === 'click' || type === 'volume') && nowMs - lastClickMs < 24) {
    return;
  }
  if (type === 'click' || type === 'volume') {
    lastClickMs = nowMs;
  }
  if (type === 'radioTick') {
    if (nowMs - lastRadioTickMs < 22) return;
    lastRadioTickMs = nowMs;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  const t = ctx.currentTime;

  try {
    if (type === 'radioStatic') {
      // Crisp analog FM inter-station static burst when skipping tracks (~195ms)
      const dir = options.dir ?? 1;
      const duration = 0.195;

      const noise = ctx.createBufferSource();
      noise.buffer = getStaticNoiseBuffer(ctx);
      const randomStart = Math.random() * 1.2;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const fStart = dir === 1 ? 1550 : 3300;
      const fEnd = dir === 1 ? 3350 : 1500;
      bp.frequency.setValueAtTime(fStart, t);
      bp.frequency.exponentialRampToValueAtTime(fEnd, t + duration * 0.85);
      bp.Q.setValueAtTime(1.05, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0008, t);
      nGain.gain.linearRampToValueAtTime(0.16, t + 0.022);
      nGain.gain.setValueAtTime(0.135, t + 0.095);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t, randomStart, duration + 0.02);

      // Subtle analog FM heterodyne carrier sweep underneath the hiss
      const sweep = ctx.createOscillator();
      sweep.type = 'sine';
      sweep.frequency.setValueAtTime(dir === 1 ? 860 : 1680, t);
      sweep.frequency.exponentialRampToValueAtTime(dir === 1 ? 1680 : 840, t + 0.13);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.0005, t);
      sGain.gain.linearRampToValueAtTime(0.017, t + 0.025);
      sGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.145);

      sweep.connect(sGain);
      sGain.connect(ctx.destination);
      sweep.start(t);
      sweep.stop(t + 0.155);

      // Clean squelch lock snap at the end of the burst
      const lock = ctx.createOscillator();
      lock.type = 'triangle';
      lock.frequency.setValueAtTime(1420, t + 0.145);
      lock.frequency.exponentialRampToValueAtTime(520, t + 0.185);

      const lGain = ctx.createGain();
      lGain.gain.setValueAtTime(0.0005, t + 0.142);
      lGain.gain.linearRampToValueAtTime(0.045, t + 0.15);
      lGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.19);

      lock.connect(lGain);
      lGain.connect(ctx.destination);
      lock.start(t + 0.142);
      lock.stop(t + 0.195);
      return;
    }

    if (type === 'radioTick') {
      // Tactile vernier dial tick as FM frequency graduations pass the vermilion needle
      const isPreset = Boolean(options.isPreset);
      const isMajor = Boolean(options.isMajor);

      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isPreset ? 2800 : isMajor ? 2450 : 3400, t);
      bp.Q.setValueAtTime(isPreset ? 3.8 : 2.6, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(isPreset ? 0.2 : isMajor ? 0.13 : 0.075, t);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.006);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.008);

      if (isMajor || isPreset) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isPreset ? 1560 : 1120, t);
        osc.frequency.exponentialRampToValueAtTime(isPreset ? 780 : 540, t + 0.011);

        const oGain = ctx.createGain();
        oGain.gain.setValueAtTime(isPreset ? 0.075 : 0.04, t);
        oGain.gain.exponentialRampToValueAtTime(0.0006, t + 0.013);

        osc.connect(oGain);
        oGain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.015);
      }
      return;
    }

    if (type === 'radioLock') {
      // Crisp FM Stereo Lock-In detent + warm pilot chime on preset stations
      const isPreset = Boolean(options.isPreset);
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2150, t);
      bp.Q.setValueAtTime(2.0, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.16, t);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.01);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.012);

      const freqs = isPreset ? [880, 1318.51] : [987.77];
      freqs.forEach((f, idx) => {
        const start = t + idx * 0.032;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0004, start);
        gain.gain.linearRampToValueAtTime(isPreset ? 0.062 : 0.045, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0005, start + (isPreset ? 0.095 : 0.06));

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.11);
      });
      return;
    }

    if (type === 'radioSmack' || type === 'radioPowerUp') {
      // Tactile "smack the radio" cabinet thump + palm slap transient + spring-rattle static crackle
      const isPowerUp = type === 'radioPowerUp';

      // 1. Hollow aluminum/plastic radio body thump
      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(isPowerUp ? 175 : 155, t);
      bodyOsc.frequency.exponentialRampToValueAtTime(isPowerUp ? 54 : 46, t + 0.085);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.001, t);
      bodyGain.gain.linearRampToValueAtTime(isPowerUp ? 0.34 : 0.28, t + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      bodyOsc.start(t);
      bodyOsc.stop(t + 0.11);

      // 2. Crisp palm-slap impact transient
      const slapNoise = ctx.createBufferSource();
      slapNoise.buffer = getNoiseBuffer(ctx);

      const slapFilter = ctx.createBiquadFilter();
      slapFilter.type = 'bandpass';
      slapFilter.frequency.setValueAtTime(isPowerUp ? 1650 : 1380, t);
      slapFilter.Q.setValueAtTime(1.4, t);

      const slapGain = ctx.createGain();
      slapGain.gain.setValueAtTime(isPowerUp ? 0.36 : 0.3, t);
      slapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);

      slapNoise.connect(slapFilter);
      slapFilter.connect(slapGain);
      slapGain.connect(ctx.destination);
      slapNoise.start(t);
      slapNoise.stop(t + 0.026);

      // 3. Vintage loose-tube static sputter right after the smack
      const sputterDur = isPowerUp ? 0.14 : 0.22;
      const sputter = ctx.createBufferSource();
      sputter.buffer = getStaticNoiseBuffer(ctx);
      const sputterBp = ctx.createBiquadFilter();
      sputterBp.type = 'bandpass';
      sputterBp.frequency.setValueAtTime(2100, t + 0.015);
      sputterBp.frequency.exponentialRampToValueAtTime(isPowerUp ? 3600 : 1450, t + 0.015 + sputterDur);
      sputterBp.Q.setValueAtTime(1.15, t + 0.015);

      const sputterGain = ctx.createGain();
      sputterGain.gain.setValueAtTime(0.0005, t + 0.012);
      sputterGain.gain.linearRampToValueAtTime(isPowerUp ? 0.15 : 0.18, t + 0.032);
      sputterGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.015 + sputterDur);

      sputter.connect(sputterBp);
      sputterBp.connect(sputterGain);
      sputterGain.connect(ctx.destination);
      sputter.start(t + 0.012, Math.random() * 1.1, sputterDur + 0.02);

      // 4. On power-up smack: warm stereo lock-in chord kicking the radio ON AIR
      if (isPowerUp) {
        const chord = [587.33, 880, 1174.66]; // D5 -> A5 -> D6 stereo kick-in
        chord.forEach((f, idx) => {
          const start = t + 0.085 + idx * 0.026;
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, start);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.0004, start);
          gain.gain.linearRampToValueAtTime(0.068, start + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.14);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.16);
        });
      }
      return;
    }

    if (type === 'click') {
      // Iconic Classic iPod Piezo Click Wheel Tick (~4ms impulse + micro resonant pop)
      const dirShift = options.dir === 1 ? 1.04 : options.dir === -1 ? 0.96 : 1;
      const jitter = 0.97 + Math.random() * 0.06;
      const pitchMult = dirShift * jitter;

      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3250 * pitchMult, t);
      bp.Q.setValueAtTime(3.2, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.0045);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.006);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1950 * pitchMult, t);
      osc.frequency.exponentialRampToValueAtTime(640 * pitchMult, t + 0.005);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.085, t);
      oGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.006);

      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.007);
      return;
    }

    if (type === 'volume') {
      // Pitch-scaled micro-tick as user rotates volume on Now Playing
      const ratio = Math.max(0, Math.min(1, (options.level ?? 50) / 100));
      const freq = 1150 + ratio * 1350;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.014);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.016);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.018);
      return;
    }

    if (type === 'select' || type === 'menu' || type === 'transport') {
      // Physical tactile dome-switch click (bright snap + weighted body)
      const isMenu = type === 'menu';
      const isTransport = type === 'transport';

      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);

      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(isMenu ? 2200 : isTransport ? 2750 : 3050, t);
      hp.Q.setValueAtTime(2.4, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.007);

      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.009);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const startFreq = isMenu ? 920 : isTransport ? 1380 : 1240;
      const endFreq = isMenu ? 310 : isTransport ? 460 : 410;
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.015);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.11, t);
      oGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.018);

      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.02);
      return;
    }

    if (type === 'confirm') {
      // Subtle crystal confirmation double-tap chime (track selected / saved / rated)
      const notes = [1174.66, 1567.98]; // D6 -> G6
      notes.forEach((freq, idx) => {
        const start = t + idx * 0.028;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(idx === 0 ? 0.06 : 0.072, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.055);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.06);
      });
      return;
    }

    if (type === 'wake') {
      // Soft pocket-slide rise when expanding the iPod hardware deck
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1040, t + 0.055);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
      return;
    }

    if (type === 'phoneSlideTick') {
      // Micro metallic rail detent tick while dragging the slide phone open
      const ratio = Math.max(0, Math.min(1, (options.level ?? 50) / 100));
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400 + ratio * 1200, t);
      bp.Q.setValueAtTime(3.6, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.11, t);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.005);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);
      noise.stop(t + 0.007);
      return;
    }

    if (type === 'phoneSlideOpen') {
      // Authentic spring-loaded slide-phone glide + metallic detent snap + unlock chime
      const glide = ctx.createBufferSource();
      glide.buffer = getStaticNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, t);
      bp.frequency.exponentialRampToValueAtTime(3600, t + 0.065);
      bp.Q.setValueAtTime(2.4, t);

      const gGain = ctx.createGain();
      gGain.gain.setValueAtTime(0.001, t);
      gGain.gain.linearRampToValueAtTime(0.095, t + 0.015);
      gGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.075);

      glide.connect(bp);
      bp.connect(gGain);
      gGain.connect(ctx.destination);
      glide.start(t, 0.1, 0.085);

      // Solid spring-stop CLACK at full extension
      const snap = ctx.createBufferSource();
      snap.buffer = getNoiseBuffer(ctx);
      const sBp = ctx.createBiquadFilter();
      sBp.type = 'bandpass';
      sBp.frequency.setValueAtTime(2600, t + 0.055);
      sBp.Q.setValueAtTime(2.2, t + 0.055);

      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.26, t + 0.055);
      sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.072);

      snap.connect(sBp);
      sBp.connect(sGain);
      sGain.connect(ctx.destination);
      snap.start(t + 0.055);
      snap.stop(t + 0.078);

      const thump = ctx.createOscillator();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(340, t + 0.055);
      thump.frequency.exponentialRampToValueAtTime(120, t + 0.09);
      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.14, t + 0.055);
      tGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.095);
      thump.connect(tGain);
      tGain.connect(ctx.destination);
      thump.start(t + 0.055);
      thump.stop(t + 0.1);

      // Subtle W Club screen wake shimmer
      const notes = [880, 1318.51];
      notes.forEach((f, idx) => {
        const start = t + 0.08 + idx * 0.032;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, start);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0004, start);
        gain.gain.linearRampToValueAtTime(0.055, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.095);
      });
      return;
    }

    if (type === 'phoneSlideClose') {
      // Crisp downward rail slide-shut mechanical clack
      const snap = ctx.createBufferSource();
      snap.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, t);
      bp.Q.setValueAtTime(2.0, t);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.2, t);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.015);

      snap.connect(bp);
      bp.connect(nGain);
      nGain.connect(ctx.destination);
      snap.start(t);
      snap.stop(t + 0.02);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.038);
      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.11, t);
      oGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.042);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.048);
    }
  } catch {
    // Gracefully ignore any Web Audio scheduling restrictions
  }
}
