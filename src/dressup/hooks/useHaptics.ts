import { useCallback, useMemo } from 'react';
import { fireThumbHaptic } from '../../utils/tactileFeedback';

export type HapticPatternName =
  | 'tap'
  | 'equip'
  | 'bling'
  | 'buy'
  | 'remove'
  | 'pose'
  | 'colorway'
  | 'tierUp';

/**
 * Distinct micro-haptic patterns (durations in milliseconds).
 * On Android: uses navigator.vibrate(pattern).
 * On iOS Safari 17.4+: triggers native Taptic Engine thumb taps via fireThumbHaptic.
 * - tap: crisp subtle thumb tap for standard Dress Up UI buttons
 * - colorway: feather-light silk detent for colorway / finish switches
 * - remove: brief soft pulse when unequipping or resetting
 * - equip: weighted double-beat snap when equipping clothing/shoes/accessories
 * - pose: runway camera-shutter cadence when striking a pose
 * - bling: sparkling triple micro-tap for jewelry & iced-out pieces
 * - buy: celebratory double pulse for Shop / Buy / Purchase / Present actions
 * - tierUp: rising celebratory cadence when hitting a new Drip / Aura tier
 */
export const HAPTIC_PATTERNS: Record<HapticPatternName, number | number[]> = {
  tap: 8,
  colorway: 7,
  remove: 9,
  equip: [10, 24, 14],
  pose: [8, 22, 12],
  bling: [7, 18, 7, 18, 12],
  buy: [14, 34, 22],
  tierUp: [10, 22, 12, 22, 18],
};

export interface UseHapticsReturn {
  isSupported: boolean;
  trigger: (pattern: HapticPatternName | number | number[]) => boolean;
  triggerTap: () => boolean;
  triggerEquip: () => boolean;
  triggerBling: () => boolean;
  triggerBuy: () => boolean;
  triggerRemove: () => boolean;
  triggerPose: () => boolean;
  triggerColorway: () => boolean;
  triggerTierUp: () => boolean;
  cancel: () => void;
}

/**
 * React hook for triggering cross-platform thumb haptics (iOS Taptic Engine + Android Vibrate)
 * on Dress Up Studio controls, matched to each game moment.
 */
export function useHaptics(): UseHapticsReturn {
  const isSupported = useMemo(
    () =>
      typeof window !== 'undefined' &&
      (typeof navigator !== 'undefined' &&
        (typeof navigator.vibrate === 'function' ||
          /iP(hone|ad|od)/.test(navigator.userAgent))),
    []
  );

  const trigger = useCallback(
    (pattern: HapticPatternName | number | number[]): boolean => {
      const resolved =
        typeof pattern === 'string' ? HAPTIC_PATTERNS[pattern] : pattern;
      return fireThumbHaptic(resolved, 28);
    },
    []
  );

  const triggerTap = useCallback(() => trigger('tap'), [trigger]);
  const triggerEquip = useCallback(() => trigger('equip'), [trigger]);
  const triggerBling = useCallback(() => trigger('bling'), [trigger]);
  const triggerBuy = useCallback(() => trigger('buy'), [trigger]);
  const triggerRemove = useCallback(() => trigger('remove'), [trigger]);
  const triggerPose = useCallback(() => trigger('pose'), [trigger]);
  const triggerColorway = useCallback(() => trigger('colorway'), [trigger]);
  const triggerTierUp = useCallback(() => trigger('tierUp'), [trigger]);

  const cancel = useCallback(() => {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      try {
        navigator.vibrate(0);
      } catch {
        // Ignore cancellation errors
      }
    }
  }, []);

  return useMemo(
    () => ({
      isSupported,
      trigger,
      triggerTap,
      triggerEquip,
      triggerBling,
      triggerBuy,
      triggerRemove,
      triggerPose,
      triggerColorway,
      triggerTierUp,
      cancel,
    }),
    [
      isSupported,
      trigger,
      triggerTap,
      triggerEquip,
      triggerBling,
      triggerBuy,
      triggerRemove,
      triggerPose,
      triggerColorway,
      triggerTierUp,
      cancel,
    ]
  );
}
