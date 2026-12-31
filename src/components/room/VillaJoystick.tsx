/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef } from 'react';

interface VillaJoystickProps {
  isDarkSky: boolean;
  /** Shrinks into the corner, clear of what's being read, but still works */
  small?: boolean;
  /** x is right and y is up, each -1 to 1. (0, 0) when it's let go. */
  onMove: (x: number, y: number) => void;
  onGrab?: () => void;
}

/** How far the knob travels as a fraction of pad width */
const REACH_RATIO = 0.31;

/**
 * Left thumb stick that walks Biggs. Anchored in the bottom-left corner (never pushed up
 * onto Biggs by contextual action bars), talking straight to the villa without re-renders.
 */
export const VillaJoystick = React.memo(function VillaJoystick({ isDarkSky, small = false, onMove, onGrab }: VillaJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<number | null>(null);
  const centerRef = useRef({ x: 0, y: 0, reach: 26 });

  const letGo = useCallback(() => {
    pointerRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transition = 'transform 140ms ease-out';
      knobRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
    onMove(0, 0);
  }, [onMove]);

  // Never leave him walking: the stick can vanish or the app can lose focus with a thumb still on it
  useEffect(() => {
    window.addEventListener('blur', letGo);
    return () => {
      window.removeEventListener('blur', letGo);
      onMove(0, 0);
    };
  }, [letGo, onMove]);

  // Stops Safari treating a pull from the left edge as "go back"
  useEffect(() => {
    const pad = padRef.current;
    if (!pad) return;
    const hold = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    pad.addEventListener('touchstart', hold, { passive: false });
    pad.addEventListener('touchmove', hold, { passive: false });
    return () => {
      pad.removeEventListener('touchstart', hold);
      pad.removeEventListener('touchmove', hold);
    };
  }, []);

  const push = (clientX: number, clientY: number) => {
    const { x, y, reach } = centerRef.current;
    const dx = clientX - x;
    const dy = clientY - y;
    const far = Math.hypot(dx, dy);
    const fit = far > reach ? reach / far : 1;
    if (knobRef.current) knobRef.current.style.transform = `translate3d(${dx * fit}px, ${dy * fit}px, 0)`;
    onMove((dx * fit) / reach, (-dy * fit) / reach);
  };

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Joystick. Hold and push to walk Biggs."
      onPointerDown={(e) => {
        if (pointerRef.current !== null) return;
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        centerRef.current = {
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
          reach: Math.max(22, box.width * REACH_RATIO),
        };
        pointerRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        if (knobRef.current) knobRef.current.style.transition = 'none';
        onGrab?.();
        push(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerId === pointerRef.current) push(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerId === pointerRef.current) letGo();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId === pointerRef.current) letGo();
      }}
      onLostPointerCapture={(e) => {
        if (e.pointerId === pointerRef.current) letGo();
      }}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
      className={`pointer-events-auto fixed left-2.5 sm:left-4 bottom-[calc(env(safe-area-inset-bottom,0px)+102px)] sm:bottom-[calc(env(safe-area-inset-bottom,0px)+134px)] z-20 w-[80px] h-[80px] sm:w-[96px] sm:h-[96px] rounded-full border flex items-center justify-center select-none cursor-grab active:cursor-grabbing origin-bottom-left transition-all duration-200 opacity-80 active:opacity-100 ${
        small ? 'scale-[0.45]' : ''
      } ${
        isDarkSky ? 'bg-black/25 border-white/30' : 'bg-white/30 border-white/75 shadow-[0_4px_14px_rgba(0,0,0,0.16)]'
      }`}
    >
      <div
        ref={knobRef}
        className="w-[38px] h-[38px] sm:w-[44px] sm:h-[44px] rounded-full bg-[#0C3A3D]/90 border-2 border-[#D8B15A] shadow-[0_3px_10px_rgba(0,0,0,0.3)] pointer-events-none"
      />
    </div>
  );
});
