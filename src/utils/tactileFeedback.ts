/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Tactile Feedback Engine — Precision Micro-Haptics
 *
 * Haptics:
 * - Android / Vibration API: crisp short thumb-tap patterns (5ms–28ms)
 * - iOS Safari 17.4+: native Taptic Engine micro-tap via a hidden `<input type="checkbox" switch>`
 *   label toggle fired synchronously inside user gestures — delivers a real small tap under your thumb!
 */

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

