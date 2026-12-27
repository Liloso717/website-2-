/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface BiggsMenuChoice {
  id: string;
  label: string;
  icon: LucideIcon;
  onPick: () => void;
}

interface BiggsMenuProps {
  /** Where Biggs is on screen; the choices open in a ring around him */
  x: number;
  y: number;
  choices: BiggsMenuChoice[];
  onPicked: () => void;
  /** Closed without choosing anything */
  onClose: () => void;
}

const BASE_RADIUS_X = 112;
const BASE_RADIUS_Y = 118;

/** Evenly round the ring, or with 7 and up: one on top, then pairs down the sides so no two overlap. */
function ringSpot(i: number, count: number): { x: number; y: number } {
  if (count < 7) {
    const angle = -Math.PI / 2 + (i / count) * Math.PI * 2;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }
  if (i === 0) return { x: 0, y: -1 };
  const rows = Math.ceil((count - 1) / 2);
  const right = i <= rows;
  const row = right ? i - 1 : count - 1 - i;
  // Five a side need more height than the ring has, so they run on below it
  const y = -0.52 + row * Math.max(0.42, 1.3 / Math.max(1, rows - 1));
  return { x: (right ? 1 : -1) * (Math.abs(y) > 0.4 ? 0.86 : 1), y };
}

/** Tap Biggs and his choices pop up in a ring around him. */
export const BiggsMenu: React.FC<BiggsMenuProps> = ({ x, y, choices, onPicked, onClose }) => {
  const firstRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    firstRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // Keep the whole ring on screen, scaling radii down for narrow phones so pills never clip
  const w = window.innerWidth;
  const h = window.innerHeight;
  const padX = w < 420 ? 74 : 78;
  const radiusX = Math.min(BASE_RADIUS_X, Math.max(64, (w - padX * 2) / 2));
  const radiusY = Math.min(BASE_RADIUS_Y, Math.max(76, (h - 190) / 2));
  const minCx = radiusX + padX;
  const maxCx = w - radiusX - padX;
  const cx = minCx > maxCx ? w / 2 : Math.min(Math.max(x, minCx), maxCx);
  const minCy = radiusY + 86;
  const maxCy = h - radiusY - 64;
  const cy = minCy > maxCy ? h / 2 : Math.min(Math.max(y, minCy), maxCy);
  const ringDiameter = w < 420 ? 76 : 92;

  return (
    <div className="fixed inset-0 z-30" onPointerDown={onClose}>
      <div role="menu" aria-label="What should Biggs do?" className="absolute" style={{ left: cx, top: cy }}>
        <span
          aria-hidden="true"
          className="biggs-menu-ring absolute rounded-full border-2 border-[#F4D482]/70 pointer-events-none"
          style={{
            width: ringDiameter,
            height: ringDiameter,
            left: -ringDiameter / 2,
            top: -ringDiameter / 2,
          }}
        />
        {choices.map((choice, i) => {
          const spot = ringSpot(i, choices.length);
          const Icon = choice.icon;
          return (
            <button
              key={choice.id}
              ref={i === 0 ? firstRef : undefined}
              role="menuitem"
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                onPicked();
                choice.onPick();
              }}
              style={
                {
                  left: spot.x * radiusX,
                  top: spot.y * radiusY,
                  animationDelay: `${i * 28}ms`,
                } as React.CSSProperties
              }
              className="biggs-menu-choice absolute min-h-[44px] pl-3 pr-3.5 rounded-full bg-[#0C3A3D]/95 hover:bg-[#17757A] border border-[#F4D482]/60 text-white text-[13px] font-bold whitespace-nowrap flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.35)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F4D482]"
            >
              <Icon className="w-4 h-4 text-[#F4D482]" />
              {choice.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
