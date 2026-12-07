/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface CompassNavLink {
  angle: number;
  label: string;
  href?: string;
  onSelect?: () => void;
}

export interface NavigationCompassProps {
  links: CompassNavLink[];
  activeZoneAngle?: number;
  activeZoneThreshold?: number;
  roseRotation?: number;
  tickCount?: number;
  size?: number;
  transparentFace?: boolean;
  scrollTracking?: boolean;
  wheelSpin?: boolean;
  showDegreeLabels?: boolean;
  showLinks?: boolean;
  label?: string;
  onActiveLinkChange?: (link: CompassNavLink | null) => void;
  onCenterSelect?: () => void;
  centerLabel?: string;
  className?: string;
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function shortestAngularDiff(a: number, b: number): number {
  const diff = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  return diff > 180 ? 360 - diff : diff;
}

export const NavigationCompass: React.FC<NavigationCompassProps> = ({
  links,
  activeZoneAngle = 0,
  activeZoneThreshold = 32,
  tickCount = 24,
  wheelSpin = true,
  label = 'Navigation compass',
  onActiveLinkChange,
  onCenterSelect,
  centerLabel = 'GO',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastAngleRef = useRef<number | null>(null);
  const [rotation, setRotation] = useState(0);

  const emitActiveForRotation = useCallback(
    (deg: number) => {
      if (!onActiveLinkChange || links.length === 0) return;
      let best: CompassNavLink | null = null;
      let bestDist = Infinity;
      for (const link of links) {
        const effectiveAngle = normalizeDeg(link.angle + deg);
        const dist = shortestAngularDiff(effectiveAngle, activeZoneAngle);
        if (dist < bestDist) {
          bestDist = dist;
          best = link;
        }
      }
      onActiveLinkChange(bestDist <= Math.max(activeZoneThreshold, 180 / Math.max(1, links.length)) ? best : null);
    },
    [activeZoneAngle, activeZoneThreshold, links, onActiveLinkChange]
  );

  useEffect(() => {
    emitActiveForRotation(rotation);
  }, [rotation, emitActiveForRotation]);

  const pointerAngle = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastAngleRef.current = pointerAngle(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || lastAngleRef.current === null) return;
    const next = pointerAngle(e.clientX, e.clientY);
    let delta = next - lastAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastAngleRef.current = next;
    setRotation((prev) => prev + delta);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
    lastAngleRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!wheelSpin) return;
    e.preventDefault();
    const step = (e.deltaY > 0 ? 1 : -1) * (360 / Math.max(6, links.length * 2));
    setRotation((prev) => prev + step);
  };

  const ticks = Array.from({ length: tickCount }, (_, i) => (i * 360) / tickCount);

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(normalizeDeg(rotation))}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          setRotation((prev) => prev + 360 / Math.max(1, links.length));
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          setRotation((prev) => prev - 360 / Math.max(1, links.length));
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onCenterSelect?.();
        }
      }}
      className={`relative select-none touch-none flex items-center justify-center ${className}`}
    >
      {/* Rotating Compass Tick Ring & Pointer */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="w-full h-full pointer-events-none"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: draggingRef.current ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {ticks.map((angle, i) => {
          const major = i % 6 === 0;
          return (
            <line
              key={angle}
              x1="50"
              y1={major ? '5' : '8'}
              x2="50"
              y2="14"
              stroke="currentColor"
              strokeOpacity={major ? 0.92 : 0.48}
              strokeWidth={major ? 2.2 : 1.2}
              strokeLinecap="round"
              transform={`rotate(${angle} 50 50)`}
            />
          );
        })}
        {/* North needle marker */}
        <polygon points="50,15 54,25 46,25" fill="var(--color-accent, #FFFFFF)" />
      </svg>

      {/* Center GO Trigger */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onCenterSelect?.();
        }}
        className="absolute w-[54%] h-[54%] rounded-full bg-black/35 hover:bg-black/50 border border-white/50 text-[11px] font-extrabold tracking-wider text-white flex items-center justify-center cursor-pointer transition-transform active:scale-90"
      >
        {centerLabel}
      </button>
    </div>
  );
};
