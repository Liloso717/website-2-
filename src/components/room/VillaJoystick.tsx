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

/** How far the knob travels from the middle, in pixels */
const REACH = 36;

/**
 * Left thumb stick that walks Biggs. It moves its own knob and talks straight to the villa, so
 * nothing on the page re-renders while he walks.
 */
export const VillaJoystick = React.memo(function VillaJoystick({ isDarkSky, small = false, onMove, onGrab }: VillaJoystickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<number | null>(null);
  const centerRef = useRef({ x: 0, y: 0 });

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
    const dx = clientX - centerRef.current.x;
    const dy = clientY - centerRef.current.y;
    const far = Math.hypot(dx, dy);
    const fit = far > REACH ? REACH / far : 1;
    if (knobRef.current) knobRef.current.style.transform = `translate3d(${dx * fit}px, ${dy * fit}px, 0)`;
    onMove((dx * fit) / REACH, (-dy * fit) / REACH);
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
        centerRef.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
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
      className={`pointer-events-auto absolute bottom-full left-4 w-[116px] h-[116px] rounded-full border-2 flex items-center justify-center select-none cursor-grab active:cursor-grabbing origin-bottom-left transition-transform duration-200 ${
        small ? 'scale-[0.55] mb-1.5' : 'mb-3'
      } ${
        isDarkSky ? 'bg-black/30 border-white/35' : 'bg-white/35 border-white/80 shadow-[0_4px_18px_rgba(0,0,0,0.18)]'
      }`}
    >
      <div
        ref={knobRef}
        className="w-[52px] h-[52px] rounded-full bg-[#0C3A3D] border-2 border-[#D8B15A] shadow-[0_4px_12px_rgba(0,0,0,0.35)] pointer-events-none"
      />
    </div>
  );
});
