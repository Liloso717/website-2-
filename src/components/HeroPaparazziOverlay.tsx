/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';

export interface HeroPaparazziOverlayHandle {
  triggerFlash: (options?: { intensity?: number }) => void;
  triggerBurst: (shots?: number) => void;
}

interface HeroPaparazziOverlayProps {
  /** Whether ambient paparazzi flashes are turned on */
  enabled: boolean;
  onToggleEnabled?: () => void;
  /** True when hero is on screen and no modal/menu is covering it */
  active: boolean;
  /** Smooth fade opacity synced with hero scroll */
  uiOpacity?: number;
  /** Respect user prefers-reduced-motion */
  reducedMotion?: boolean;
  hasTopRightOffset?: boolean;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
}

interface FlashSpot {
  xPct: number;
  yPct: number;
  sizePx: number;
  warm: boolean;
}

// Curated red-carpet press-pit coordinates around the perimeter so flashes illuminate
// the subject dramatically without blocking his face at center-top (50%, 28%).
const PRESS_PIT_SPOTS: readonly FlashSpot[] = [
  { xPct: 12, yPct: 24, sizePx: 300, warm: false },
  { xPct: 87, yPct: 22, sizePx: 320, warm: true },
  { xPct: 18, yPct: 62, sizePx: 270, warm: true },
  { xPct: 84, yPct: 58, sizePx: 290, warm: false },
  { xPct: 8, yPct: 44, sizePx: 250, warm: false },
  { xPct: 92, yPct: 40, sizePx: 260, warm: true },
  { xPct: 26, yPct: 16, sizePx: 240, warm: true },
  { xPct: 74, yPct: 15, sizePx: 260, warm: false },
  { xPct: 22, yPct: 78, sizePx: 240, warm: false },
  { xPct: 78, yPct: 76, sizePx: 250, warm: true },
];

const BULB_POOL_SIZE = 6;

export const HeroPaparazziOverlay = React.memo(
  forwardRef<HeroPaparazziOverlayHandle, HeroPaparazziOverlayProps>(function HeroPaparazziOverlay(
    { enabled, active, reducedMotion = false },
    ref
  ) {
    const bulbRefs = useRef<(HTMLDivElement | null)[]>([]);
    const washRef = useRef<HTMLDivElement | null>(null);
    const poolCursorRef = useRef(0);
    const lastSpotIndexRef = useRef(-1);
    const pendingTimersRef = useRef<number[]>([]);
    const isScrollingRef = useRef(false);
    const scrollIdleTimerRef = useRef<number | null>(null);
    const isMobileGpu =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(pointer: coarse)').matches));

    const clearPendingTimers = useCallback(() => {
      for (const id of pendingTimersRef.current) {
        window.clearTimeout(id);
      }
      pendingTimersRef.current = [];
    }, []);

    const triggerFlash = useCallback((options?: { intensity?: number }) => {
      if (typeof document !== 'undefined' && document.hidden) return;

      const intensity = Math.max(0.45, Math.min(1.15, options?.intensity ?? 0.9));

      // Pick a fresh press-pit spot (never repeat same spot back-to-back)
      let spotIdx = Math.floor(Math.random() * PRESS_PIT_SPOTS.length);
      if (spotIdx === lastSpotIndexRef.current) {
        spotIdx = (spotIdx + 1 + Math.floor(Math.random() * 3)) % PRESS_PIT_SPOTS.length;
      }
      lastSpotIndexRef.current = spotIdx;
      const spot = PRESS_PIT_SPOTS[spotIdx];

      // Subtle organic jitter so every flash feels like a different photographer
      const jitterX = (Math.random() - 0.5) * 6;
      const jitterY = (Math.random() - 0.5) * 7;
      const xPct = Math.max(4, Math.min(96, spot.xPct + jitterX));
      const yPct = Math.max(8, Math.min(86, spot.yPct + jitterY));

      const bulbIdx = poolCursorRef.current % BULB_POOL_SIZE;
      poolCursorRef.current += 1;
      const bulbEl = bulbRefs.current[bulbIdx];

      if (bulbEl && typeof bulbEl.animate === 'function') {
        bulbEl.style.left = `${xPct.toFixed(1)}%`;
        bulbEl.style.top = `${yPct.toFixed(1)}%`;
        bulbEl.style.width = `${spot.sizePx}px`;
        bulbEl.style.height = `${spot.sizePx}px`;
        bulbEl.style.background = spot.warm
          ? 'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(255,244,218,0.82) 14%, rgba(255,226,168,0.34) 36%, rgba(229,193,88,0.08) 58%, transparent 74%)'
          : 'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(242,248,255,0.85) 14%, rgba(215,232,255,0.3) 36%, rgba(190,218,255,0.08) 58%, transparent 74%)';

        bulbEl.animate(
          [
            { opacity: 0, transform: 'translate3d(-50%,-50%,0) scale(0.32)' },
            {
              opacity: Math.min(1, 0.96 * intensity),
              transform: 'translate3d(-50%,-50%,0) scale(1.06)',
              offset: 0.14,
            },
            {
              opacity: 0.36 * intensity,
              transform: 'translate3d(-50%,-50%,0) scale(1.24)',
              offset: 0.44,
            },
            { opacity: 0, transform: 'translate3d(-50%,-50%,0) scale(1.42)' },
          ],
          {
            duration: 185 + Math.floor(Math.random() * 65),
            easing: 'cubic-bezier(0.12, 0.85, 0.25, 1)',
            fill: 'none',
          }
        );
      }

      // Full-frame directional flash bounce wash across the hero subject (desktop only — avoids mobile full-viewport video readbacks)
      const washEl = washRef.current;
      if (!isMobileGpu && washEl && typeof washEl.animate === 'function') {
        washEl.style.background = `radial-gradient(85% 75% at ${xPct.toFixed(0)}% ${yPct.toFixed(0)}%, rgba(255,253,246,0.92) 0%, rgba(255,248,234,0.42) 45%, rgba(225,236,255,0.12) 100%)`;
        washEl.animate(
          [
            { opacity: 0 },
            { opacity: Math.min(0.34, 0.22 * intensity), offset: 0.16 },
            { opacity: 0.05 * intensity, offset: 0.5 },
            { opacity: 0 },
          ],
          {
            duration: 165,
            easing: 'ease-out',
            fill: 'none',
          }
        );
      }
    }, [isMobileGpu]);

    const triggerBurst = useCallback(
      (shots = 3) => {
        const count = Math.max(1, Math.min(6, shots));
        let delay = 0;
        for (let i = 0; i < count; i++) {
          const shotIdx = i;
          const tId = window.setTimeout(() => {
            triggerFlash({
              intensity: shotIdx === 0 ? 1.05 : 0.85 + Math.random() * 0.2,
            });
          }, delay);
          pendingTimersRef.current.push(tId);
          delay += 135 + Math.floor(Math.random() * 95);
        }
      },
      [triggerFlash]
    );

    useImperativeHandle(
      ref,
      () => ({
        triggerFlash,
        triggerBurst,
      }),
      [triggerFlash, triggerBurst]
    );

    // Ambient red-carpet paparazzi flash scheduler (sleeps after 12s idle so GPU enters low-power state)
    useEffect(() => {
      if (!enabled || !active || reducedMotion) {
        clearPendingTimers();
        return;
      }

      let cancelled = false;
      let cycleTimer: number | null = null;
      let lastActivityAt = Date.now();
      const IDLE_SLEEP_MS = 12000;

      const scheduleNextPaparazziWave = (initialDelayMs?: number) => {
        if (cancelled) return;
        if (cycleTimer !== null) {
          window.clearTimeout(cycleTimer);
          cycleTimer = null;
        }
        const baseWait = isMobileGpu
          ? 3800 + Math.floor(Math.random() * 3000)
          : 2400 + Math.floor(Math.random() * 2600);
        const waitMs = initialDelayMs ?? baseWait;
        cycleTimer = window.setTimeout(() => {
          cycleTimer = null;
          if (cancelled || document.hidden) return;
          if (Date.now() - lastActivityAt > IDLE_SLEEP_MS) {
            // Enter zero-wakeup sleep until user interacts again
            return;
          }
          if (isScrollingRef.current) {
            scheduleNextPaparazziWave(1600);
            return;
          }

          const roll = Math.random();
          const shots = isMobileGpu ? 1 : roll < 0.55 ? 1 : 2;
          let offset = 0;
          for (let i = 0; i < shots; i++) {
            const shotTimer = window.setTimeout(() => {
              if (cancelled || document.hidden || isScrollingRef.current) return;
              triggerFlash({
                intensity: 0.72 + Math.random() * 0.28,
              });
            }, offset);
            pendingTimersRef.current.push(shotTimer);
            offset += 135 + Math.floor(Math.random() * 145);
          }

          scheduleNextPaparazziWave();
        }, waitMs);
      };

      const wakeFromIdle = () => {
        const wasSleeping = cycleTimer === null;
        lastActivityAt = Date.now();
        if (wasSleeping && !cancelled && !document.hidden) {
          scheduleNextPaparazziWave(isMobileGpu ? 2600 : 1800);
        }
      };

      const handleScrollActivity = () => {
        isScrollingRef.current = true;
        wakeFromIdle();
        if (scrollIdleTimerRef.current !== null) {
          window.clearTimeout(scrollIdleTimerRef.current);
        }
        scrollIdleTimerRef.current = window.setTimeout(() => {
          isScrollingRef.current = false;
        }, 420);
      };

      const handleVisibilityChange = () => {
        if (document.hidden) {
          if (cycleTimer !== null) {
            window.clearTimeout(cycleTimer);
            cycleTimer = null;
          }
          clearPendingTimers();
        } else {
          wakeFromIdle();
        }
      };

      window.addEventListener('scroll', handleScrollActivity, { passive: true });
      window.addEventListener('pointerdown', wakeFromIdle, { passive: true });
      document.addEventListener('visibilitychange', handleVisibilityChange);

      scheduleNextPaparazziWave(isMobileGpu ? 2800 : 1600);

      return () => {
        cancelled = true;
        window.removeEventListener('scroll', handleScrollActivity);
        window.removeEventListener('pointerdown', wakeFromIdle);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        if (scrollIdleTimerRef.current !== null) {
          window.clearTimeout(scrollIdleTimerRef.current);
          scrollIdleTimerRef.current = null;
        }
        if (cycleTimer !== null) window.clearTimeout(cycleTimer);
        clearPendingTimers();
      };
    }, [enabled, active, reducedMotion, isMobileGpu, triggerFlash, clearPendingTimers]);

    useEffect(() => {
      return () => {
        clearPendingTimers();
      };
    }, [clearPendingTimers]);

    return (
      <div
        className="fixed inset-0 pointer-events-none overflow-hidden"
        style={{ zIndex: 2 }}
        aria-hidden="true"
      >
        {/* Full-frame directional flash bounce wash (desktop only) */}
        {!isMobileGpu && (
          <div
            ref={washRef}
            className="absolute inset-0"
            style={{
              opacity: 0,
              mixBlendMode: 'screen',
            }}
          />
        )}

        {/* Pre-allocated Press-Pit Speedlight Flash Bulb Pool */}
        {Array.from({ length: BULB_POOL_SIZE }).map((_, idx) => (
          <div
            key={idx}
            ref={(el) => {
              bulbRefs.current[idx] = el;
            }}
            className="absolute rounded-full"
            style={{
              left: '15%',
              top: '25%',
              width: '280px',
              height: '280px',
              opacity: 0,
              mixBlendMode: isMobileGpu ? 'normal' : 'screen',
              transform: 'translate3d(-50%,-50%,0) scale(0.35)',
            }}
          >
            {/* Razor-thin horizontal anamorphic camera lens flare streak */}
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[155%] h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 25%, rgba(255,255,255,0.92) 50%, rgba(255,255,255,0.22) 75%, transparent 100%)',
              }}
            />
          </div>
        ))}
      </div>
    );
  })
);
