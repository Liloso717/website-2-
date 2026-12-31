/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDissolve } from './DissolveProvider';

export interface SegmentedControlItem<T extends string = string> {
  value: T;
  label: string;
  icon?: (props: { color: string; size: number }) => React.ReactNode;
}

export type SegmentOption<T extends string = string> = T | SegmentedControlItem<T>;

export interface SegmentedControlProps<T extends string = string> {
  segments: ReadonlyArray<SegmentOption<T>>;
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  size?: 'sm' | 'md';
  tone?: 'dark' | 'light';
  className?: string;
  trackClassName?: string;
  pillClassName?: string;
  segmentClassName?: string;
  labelClassName?: string;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  ariaLabel?: string;
}

interface GrainDescriptor {
  id: number;
  col: number;
  row: number;
  normX: number; // 0..1 inside pill
  normY: number; // 0..1 inside pill
  arcBias: number; // subtle per-grain vertical arc variation
  sizeBias: number;
}

// Plain class join (tailwind-merge removed to keep the bundle light; the only
// call site passes no conflicting overrides, so merging was a no-op join).
function joinClasses(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

const GRAIN_COLS = 6;
const GRAIN_ROWS = 3;
const FLIGHT_DURATION_MS = 400;

const GRAINS: GrainDescriptor[] = (() => {
  const list: GrainDescriptor[] = [];
  let id = 0;
  for (let r = 0; r < GRAIN_ROWS; r++) {
    for (let c = 0; c < GRAIN_COLS; c++) {
      // Deterministic pseudo-organic variation (no runtime Math.random flicker)
      const seed = Math.sin((id + 1) * 12.9898) * 43758.5453;
      const frac = seed - Math.floor(seed);
      list.push({
        id,
        col: c,
        row: r,
        normX: (c + 0.5) / GRAIN_COLS,
        normY: (r + 0.5) / GRAIN_ROWS,
        arcBias: 0.75 + frac * 0.65,
        sizeBias: 0.85 + ((id % 3) * 0.12),
      });
      id++;
    }
  }
  return list;
})();

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function normalizeSegment<T extends string>(item: SegmentOption<T>): SegmentedControlItem<T> {
  if (typeof item === 'string') {
    return { value: item, label: item };
  }
  return item;
}

interface GrainState {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  currentX: number;
  currentY: number;
  delay: number; // 0..0.28 fraction of flight
  arcHeight: number;
  direction: number; // +1 right, -1 left
}

export function SegmentedControl<T extends string = string>({
  segments,
  value,
  defaultValue,
  onChange,
  size = 'md',
  tone = 'dark',
  className,
  trackClassName,
  pillClassName,
  segmentClassName,
  labelClassName,
  onTriggerHaptic,
  ariaLabel = 'Segmented view selector',
}: SegmentedControlProps<T>) {
  const { reducedMotion } = useDissolve();

  const normalized = useMemo(
    () => segments.map((seg) => normalizeSegment(seg)),
    [segments]
  );

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<T>(
    () => (value ?? defaultValue ?? normalized[0]?.value) as T
  );
  const activeValue = (isControlled ? value : internalValue) as T;
  const activeIndex = Math.max(
    0,
    normalized.findIndex((item) => item.value === activeValue)
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);
  const grainRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [trackMetrics, setTrackMetrics] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [isDissolving, setIsDissolving] = useState(false);

  const prevIndexRef = useRef<number>(activeIndex);
  const rafRef = useRef<number | null>(null);
  const grainStatesRef = useRef<GrainState[] | null>(null);
  const flightStartMsRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const dragPointerIdRef = useRef<number | null>(null);
  const activeIndexRef = useRef<number>(activeIndex);
  activeIndexRef.current = activeIndex;

  const pad = 3;
  const count = Math.max(1, normalized.length);
  const innerWidth = Math.max(0, trackMetrics.width - pad * 2);
  const segWidth = innerWidth / count;
  const pillHeight = Math.max(0, trackMetrics.height - pad * 2);

  // Observe track width/height cleanly via ResizeObserver
  useLayoutEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setTrackMetrics((prev) =>
          Math.abs(prev.width - rect.width) < 0.5 && Math.abs(prev.height - rect.height) < 0.5
            ? prev
            : { width: rect.width, height: rect.height }
        );
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, [count]);

  const stopGrainAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopGrainAnimation();
    };
  }, [stopGrainAnimation]);

  // Launch or re-aim grains whenever activeIndex changes
  useEffect(() => {
    const fromIdx = prevIndexRef.current;
    const toIdx = activeIndex;
    if (fromIdx === toIdx) return;
    prevIndexRef.current = toIdx;

    if (reducedMotion || segWidth <= 0 || pillHeight <= 0) {
      stopGrainAnimation();
      grainStatesRef.current = null;
      setIsDissolving(false);
      return;
    }

    const direction = toIdx > fromIdx ? 1 : -1;
    const fromLeft = pad + fromIdx * segWidth;
    const toLeft = pad + toIdx * segWidth;
    const distanceRatio = Math.min(1.6, Math.abs(toIdx - fromIdx));

    // If grains are already mid-flight (e.g., dragging finger across segments), re-aim from live positions!
    const existing = grainStatesRef.current;

    const nextStates: GrainState[] = GRAINS.map((g, i) => {
      const defaultStartX = fromLeft + g.normX * segWidth;
      const defaultStartY = pad + g.normY * pillHeight;
      const targetX = toLeft + g.normX * segWidth;
      const targetY = pad + g.normY * pillHeight;

      const startX = existing ? existing[i].currentX : defaultStartX;
      const startY = existing ? existing[i].currentY : defaultStartY;

      // Leading edge departs first: rightmost columns first when moving right, leftmost first when moving left
      const edgeProgress =
        direction > 0
          ? 1 - g.col / Math.max(1, GRAIN_COLS - 1)
          : g.col / Math.max(1, GRAIN_COLS - 1);
      const rowOffset = Math.abs(g.row - 1) * 0.035;
      const delay = edgeProgress * 0.24 + rowOffset;

      const baseArc = (10 + 5 * distanceRatio) * g.arcBias;
      // Top & middle rows arc slightly upward; bottom row gently arches less for organic flow
      const arcHeight = g.row === 2 ? baseArc * 0.65 : baseArc;

      return {
        startX,
        startY,
        targetX,
        targetY,
        currentX: startX,
        currentY: startY,
        delay,
        arcHeight,
        direction,
      };
    });

    grainStatesRef.current = nextStates;
    flightStartMsRef.current = performance.now();
    setIsDissolving(true);
    stopGrainAnimation();

    const grainBaseSize = Math.max(5.5, Math.min(9.5, pillHeight * 0.34));

    const step = (now: number) => {
      const states = grainStatesRef.current;
      if (!states) return;

      const elapsed = now - flightStartMsRef.current;
      const globalProgress = Math.min(1, elapsed / FLIGHT_DURATION_MS);

      for (let i = 0; i < GRAINS.length; i++) {
        const st = states[i];
        const node = grainRefs.current[i];
        const localWindow = Math.max(0.15, 1 - st.delay);
        const rawT = Math.max(0, Math.min(1, (globalProgress - st.delay) / localWindow));
        const eased = easeInOutCubic(rawT);

        const x = st.startX + (st.targetX - st.startX) * eased;
        const arcY = -Math.sin(Math.PI * eased) * st.arcHeight;
        const y = st.startY + (st.targetY - st.startY) * eased + arcY;

        st.currentX = x;
        st.currentY = y;

        // Shrink mid-flight, reassemble at landing
        const midFlightPinch = Math.sin(Math.PI * eased);
        const scale = (1 - 0.56 * midFlightPinch) * GRAINS[i].sizeBias;
        const opacity = globalProgress < 0.06
          ? Math.min(1, globalProgress / 0.06)
          : globalProgress > 0.88
          ? Math.max(0, (1 - globalProgress) / 0.12)
          : 0.94;

        if (node) {
          const half = grainBaseSize / 2;
          node.style.transform = `translate3d(${(x - half).toFixed(2)}px, ${(y - half).toFixed(2)}px, 0) scale(${scale.toFixed(3)})`;
          node.style.opacity = opacity.toFixed(3);
        }
      }

      if (globalProgress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        grainStatesRef.current = null;
        setIsDissolving(false);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [activeIndex, pillHeight, reducedMotion, segWidth, stopGrainAnimation]);

  const selectIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(normalized.length - 1, nextIdx));
      if (clamped === activeIndexRef.current) return;
      const nextVal = normalized[clamped]?.value;
      if (nextVal === undefined) return;

      if (!isControlled) {
        setInternalValue(nextVal);
      }
      if (onTriggerHaptic) {
        onTriggerHaptic(6);
      } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(6);
        } catch {}
      }
      onChange?.(nextVal);
    },
    [isControlled, normalized, onChange, onTriggerHaptic]
  );

  const indexFromClientX = useCallback(
    (clientX: number): number => {
      const el = trackRef.current;
      if (!el) return activeIndexRef.current;
      const rect = el.getBoundingClientRect();
      const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
      return Math.min(normalized.length - 1, Math.floor((relX / rect.width) * normalized.length));
    },
    [normalized.length]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDraggingRef.current = true;
    dragPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    selectIndex(indexFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    selectIndex(indexFromClientX(e.clientX));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (dragPointerIdRef.current !== null) {
      try {
        e.currentTarget.releasePointerCapture(dragPointerIdRef.current);
      } catch {}
      dragPointerIdRef.current = null;
    }
  };

  const isSmall = size === 'sm';
  const grainDiameter = Math.max(5.5, Math.min(9.5, (pillHeight || (isSmall ? 26 : 32)) * 0.34));

  const isLight = tone === 'light';
  const defaultTrackStyle: React.CSSProperties = isLight
    ? {
        backgroundColor: 'rgba(20, 20, 19, 0.08)',
        borderColor: 'rgba(20, 20, 19, 0.12)',
      }
    : {
        backgroundColor: 'var(--dissolve-segment-track, rgba(255, 255, 255, 0.09))',
        borderColor: 'var(--dissolve-segment-track-border, rgba(255, 255, 255, 0.14))',
      };

  const defaultPillStyle: React.CSSProperties = isLight
    ? {
        backgroundColor: '#FFFFFF',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.14), 0 1px 2px rgba(0, 0, 0, 0.08)',
      }
    : {
        backgroundColor: 'var(--dissolve-segment-pill, #EE6B20)',
        boxShadow:
          'var(--dissolve-segment-pill-shadow, 0 3px 10px rgba(0, 0, 0, 0.34), 0 1px 2px rgba(0, 0, 0, 0.24))',
      };

  const grainColor = isLight ? '#EE6B20' : 'var(--dissolve-segment-pill, #EE6B20)';
  const pillTranslateX = pad + activeIndex * segWidth;

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={defaultTrackStyle}
      className={joinClasses(
        'relative inline-grid select-none touch-none rounded-full border p-[3px] backdrop-blur-md',
        isSmall ? 'min-h-[34px]' : 'min-h-[40px]',
        trackClassName,
        className
      )}
    >
      {/* Solid Resting / Sliding iOS Capsule Pill (transform + opacity only) */}
      {segWidth > 0 && (
        <div
          ref={pillRef}
          aria-hidden="true"
          style={{
            ...defaultPillStyle,
            width: segWidth,
            height: pillHeight,
            transform: `translate3d(${pillTranslateX}px, 0, 0)`,
            opacity: !reducedMotion && isDissolving ? 0 : 1,
            transition: reducedMotion
              ? 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)'
              : isDissolving
              ? 'opacity 90ms ease-out'
              : 'opacity 140ms ease-out',
          }}
          className={joinClasses(
            'pointer-events-none absolute top-[3px] left-0 rounded-full will-change-transform',
            pillClassName
          )}
        />
      )}

      {/* Grain Dissolution Layer (transform + opacity only, flows on a slight arc) */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {GRAINS.map((grain, index) => (
            <div
              key={grain.id}
              ref={(el) => {
                grainRefs.current[index] = el;
              }}
              style={{
                width: grainDiameter,
                height: grainDiameter,
                backgroundColor: grainColor,
                opacity: 0,
                boxShadow: isLight
                  ? '0 1px 3px rgba(238, 107, 32, 0.35)'
                  : '0 0 6px rgba(255, 156, 89, 0.45)',
              }}
              className="absolute top-0 left-0 rounded-full will-change-transform"
            />
          ))}
        </div>
      )}

      {/* Segments Grid */}
      <div
        className="relative z-10 grid w-full items-center"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {normalized.map((item, idx) => {
          const isSelected = idx === activeIndex;
          const activeColor = isLight
            ? '#141413'
            : 'var(--dissolve-segment-fg-active, #FFFFFF)';
          const inactiveColor = isLight
            ? 'rgba(20, 20, 19, 0.62)'
            : 'var(--dissolve-segment-fg, rgba(250, 247, 240, 0.72))';
          const iconColor = isSelected ? activeColor : inactiveColor;
          const iconSize = isSmall ? 13 : 15;

          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={(e) => {
                // PointerDown already selects during normal tap/drag; handle keyboard Enter/Space here
                if (e.detail === 0) {
                  selectIndex(idx);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  selectIndex((activeIndex + 1) % count);
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  selectIndex((activeIndex - 1 + count) % count);
                }
              }}
              className={joinClasses(
                'relative flex items-center justify-center gap-1.5 rounded-full font-semibold whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F7DF94]',
                isSmall ? 'px-2.5 py-1 text-[13px] min-h-[28px]' : 'px-3.5 py-1.5 text-xs min-h-[34px]',
                segmentClassName
              )}
              style={{
                color: iconColor,
                transition: 'color 260ms ease',
              }}
            >
              {item.icon && (
                <span className="inline-flex items-center justify-center shrink-0">
                  {item.icon({ color: iconColor, size: iconSize })}
                </span>
              )}
              <span className={joinClasses('truncate leading-none', labelClassName)}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
