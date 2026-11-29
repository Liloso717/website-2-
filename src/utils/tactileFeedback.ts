/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Tactile Feedback Engine — Sound on the Moments That Matter + Precision Micro-Haptics
 *
 * Haptics:
 * - Android / Vibration API: crisp short thumb-tap patterns (5ms–28ms)
 * - iOS Safari 17.4+: native Taptic Engine micro-tap via a hidden `<input type="checkbox" switch>`
 *   label toggle fired synchronously inside user gestures — delivers a real small tap under your thumb!
 *
 * Audio:
 * - Lightweight Web Audio synthesizer (zero external files, zero network latency)
 * - Respects `loadIpodClickerEnabled()` user sound preference and gracefully no-ops if restricted.
 */

import { loadIpodClickerEnabled } from './ipodSounds';

export type TactileMoment =
  | 'tap'
  | 'detent'
  | 'navOpen'
  | 'modalClose'
  | 'confirm'
  | 'reward'
  | 'favorite'
  | 'unfavorite'
  | 'error';

const HAPTIC_PATTERNS_MS: Record<TactileMoment, number | number[]> = {
  tap: 8,
  detent: 5,
  navOpen: 9,
  modalClose: 6,
  confirm: [10, 26, 14],
  reward: [10, 24, 12, 24, 18],
  favorite: 10,
  unfavorite: 6,
  error: [8, 22, 8],
};

let sharedAudioCtx: AudioContext | null = null;
let lastHapticMs = 0;
let iosSwitchLabel: HTMLLabelElement | null = null;
let iosSwitchInput: HTMLInputElement | null = null;

function isReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function isIosSafariLike(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTouchMac =
    navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  return /iP(hone|ad|od)/i.test(ua) || isTouchMac;
}

/**
 * Lazily mounts an offscreen native `<input type="checkbox" switch>` paired with a `<label>`.
 * Clicking the label synchronously inside a pointer/click gesture triggers the native iOS
 * Taptic Engine micro-tap on iOS 17.4+ Safari.
 */
function ensureIosTapticSwitch(): HTMLLabelElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (iosSwitchLabel && document.body.contains(iosSwitchLabel)) {
    return iosSwitchLabel;
  }

  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.position = 'fixed';
  label.style.top = '-9999px';
  label.style.left = '-9999px';
  label.style.width = '1px';
  label.style.height = '1px';
  label.style.opacity = '0';
  label.style.pointerEvents = 'none';
  label.style.zIndex = '-1';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');

  label.appendChild(input);
  document.body.appendChild(label);

  iosSwitchLabel = label;
  iosSwitchInput = input;
  return label;
}

function fireSingleIosTapticPulse(): boolean {
  const label = ensureIosTapticSwitch();
  if (!label || !iosSwitchInput) return false;
  try {
    label.click();
    return true;
  } catch {
    return false;
  }
}

/**
 * Fires a crisp, small haptic tap under your thumb on both Android (Vibration API)
 * and iOS Safari 17.4+ (native Taptic Engine switch tap).
 */
export function fireThumbHaptic(
  pattern: number | number[] = 8,
  minIntervalMs = 36
): boolean {
  if (typeof window === 'undefined' || isReducedMotion()) return false;

  const now = performance.now();
  if (now - lastHapticMs < minIntervalMs) return false;
  lastHapticMs = now;

  // 1. Standard Vibration API (Android Chrome / Firefox / Edge)
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const ok = navigator.vibrate(pattern);
      if (ok) return true;
    } catch {
      // Fall through to iOS Taptic switch fallback
    }
  }

  // 2. Native iOS Safari 17.4+ Taptic Engine micro-tap
  if (isIosSafariLike()) {
    const fired = fireSingleIosTapticPulse();
    // For multi-pulse celebratory patterns (e.g., [10, 26, 14]), fire a subtle second tap if short
    if (fired && Array.isArray(pattern) && pattern.length >= 3) {
      const delay = Math.min(75, Math.max(24, (pattern[0] || 10) + (pattern[1] || 24)));
      window.setTimeout(() => {
        fireSingleIosTapticPulse();
      }, delay);
    }
    return fired;
  }

  return false;
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!loadIpodClickerEnabled()) return null;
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

/**
 * Subtle low-end tactile micro-thump (psychoacoustic "thumb tap") that pairs with
 * Web Audio chimes so important interactions feel grounded and physical.
 */
function scheduleMicroThump(ctx: AudioContext, start: number, gainPeak = 0.055, freq = 148) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(54, start + 0.022);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.026);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + 0.03);
}

/**
 * Plays a refined, low-fatigue Web Audio sound tailored for meaningful app moments.
 */
export function playMomentSound(moment: TactileMoment): void {
  const ctx = getCtx();
  if (!ctx) return;

  const t = ctx.currentTime;
  try {
    switch (moment) {
      case 'tap': {
        scheduleMicroThump(ctx, t, 0.04, 155);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(980, t);
        osc.frequency.exponentialRampToValueAtTime(480, t + 0.014);
        gain.gain.setValueAtTime(0.035, t);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.018);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.02);
        return;
      }

      case 'detent': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1420, t);
        osc.frequency.exponentialRampToValueAtTime(620, t + 0.008);
        gain.gain.setValueAtTime(0.028, t);
        gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.01);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.012);
        return;
      }

      case 'navOpen': {
        // Tactile glass bloom: subtle thumb thump + airy upward fifth
        scheduleMicroThump(ctx, t, 0.06, 145);
        const notes = [587.33, 880.0]; // D5 -> A5
        notes.forEach((f, idx) => {
          const s = t + idx * 0.024;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, s);
          gain.gain.setValueAtTime(0.0001, s);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.042 : 0.05, s + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0006, s + 0.085);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(s);
          osc.stop(s + 0.092);
        });
        return;
      }

      case 'modalClose': {
        // Soft descending release tick
        scheduleMicroThump(ctx, t, 0.04, 120);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640, t);
        osc.frequency.exponentialRampToValueAtTime(340, t + 0.048);
        gain.gain.setValueAtTime(0.042, t);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.056);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.062);
        return;
      }

      case 'confirm': {
        // Warm two-note studio confirmation chime + grounded thumb tap
        scheduleMicroThump(ctx, t, 0.065, 150);
        const notes = [659.25, 987.77]; // E5 -> B5
        notes.forEach((f, idx) => {
          const s = t + idx * 0.036;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, s);
          gain.gain.setValueAtTime(0.0001, s);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.058 : 0.068, s + 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0006, s + 0.14);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(s);
          osc.stop(s + 0.15);
        });
        return;
      }

      case 'reward': {
        // Golden ascending triad for Check-Ins, Quests, W's, and Achievements
        scheduleMicroThump(ctx, t, 0.075, 140);
        const notes = [587.33, 880.0, 1174.66, 1479.98]; // D5, A5, D6, F#6
        notes.forEach((f, idx) => {
          const s = t + idx * 0.042;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, s);
          gain.gain.setValueAtTime(0.0001, s);
          gain.gain.linearRampToValueAtTime(0.062, s + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0006, s + 0.26);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(s);
          osc.stop(s + 0.28);
        });
        return;
      }

      case 'favorite': {
        // Crisp warm heart-pop harmonic
        scheduleMicroThump(ctx, t, 0.055, 165);
        const notes = [523.25, 783.99]; // C5 -> G5
        notes.forEach((f, idx) => {
          const s = t + idx * 0.028;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, s);
          gain.gain.setValueAtTime(0.0001, s);
          gain.gain.linearRampToValueAtTime(0.055, s + 0.005);
          gain.gain.exponentialRampToValueAtTime(0.0006, s + 0.1);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(s);
          osc.stop(s + 0.11);
        });
        return;
      }

      case 'unfavorite': {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(480, t);
        osc.frequency.exponentialRampToValueAtTime(260, t + 0.06);
        gain.gain.setValueAtTime(0.045, t);
        gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.075);
        return;
      }

      case 'error': {
        // Muted low double knock
        [0, 0.065].forEach((offset) => {
          const s = t + offset;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(210, s);
          osc.frequency.exponentialRampToValueAtTime(125, s + 0.045);
          gain.gain.setValueAtTime(0.065, s);
          gain.gain.exponentialRampToValueAtTime(0.0006, s + 0.05);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(s);
          osc.stop(s + 0.055);
        });
        return;
      }
    }
  } catch {
    // Gracefully ignore Web Audio scheduling restrictions
  }
}

/**
 * Triggers BOTH the matched moment sound and precision thumb haptic together.
 */
export function triggerMomentFeedback(moment: TactileMoment): void {
  fireThumbHaptic(HAPTIC_PATTERNS_MS[moment], moment === 'detent' ? 42 : 30);
  playMomentSound(moment);
}
