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

const RADIUS_X = 112;
const RADIUS_Y = 118;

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

  // Keep the whole ring on screen
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = Math.min(Math.max(x, RADIUS_X + 66), w - RADIUS_X - 66);
  const cy = Math.min(Math.max(y, RADIUS_Y + 84), h - RADIUS_Y - 40);

  return (
    <div className="fixed inset-0 z-30" onPointerDown={onClose}>
      <div role="menu" aria-label="What should Biggs do?" className="absolute" style={{ left: cx, top: cy }}>
        <span
          aria-hidden="true"
          className="biggs-menu-ring absolute rounded-full border-2 border-[#F4D482]/70 pointer-events-none"
          style={{ width: 92, height: 92, left: -46, top: -46 }}
        />
        {choices.map((choice, i) => {
          const angle = -Math.PI / 2 + (i / choices.length) * Math.PI * 2;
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
                  left: Math.cos(angle) * RADIUS_X,
                  top: Math.sin(angle) * RADIUS_Y,
                  animationDelay: `${i * 28}ms`,
                } as React.CSSProperties
              }
              className="biggs-menu-choice absolute min-h-[42px] pl-3 pr-3.5 rounded-full bg-[#0C3A3D]/95 hover:bg-[#17757A] border border-[#F4D482]/60 text-white text-[13px] font-bold whitespace-nowrap flex items-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.35)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F4D482]"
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
