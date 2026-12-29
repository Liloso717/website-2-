/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { drawMiniMap } from '../../room3d/miniMapDraw';
import { formatNavDistance, NAV_DESTINATIONS } from '../../room3d/cityNav';
import type { DriveHudState } from '../../room3d/types';

interface CityMiniMapProps {
  /** Latest driving position, written by the scene a few times a second */
  hudRef: React.RefObject<DriveHudState | null>;
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  onPickDestination: (id: string | null) => void;
  onTriggerHaptic?: (ms: number) => void;
}

/**
 * The driving mini map: heading-up streets, river, bridges, landmarks, the
 * other cars and the GPS route. Tap to expand and pick a destination.
 * Draws on canvas from a ref, so the page doesn't re-render while driving.
 */
export const CityMiniMap = React.memo(function CityMiniMap({
  hudRef,
  expanded,
  onExpandedChange,
  onPickDestination,
  onTriggerHaptic,
}: CityMiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [instruction, setInstruction] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState<string | null>(null);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 120) return;
      last = now;
      const hud = hudRef.current;
      if (!hud) return;
      const paint = (canvas: HTMLCanvasElement | null, span: number | undefined, labels: boolean) => {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        drawMiniMap(ctx, canvas.width, canvas.height, {
          x: hud.x,
          z: hud.z,
          y: hud.y,
          yaw: hud.yaw,
          route:
            hud.destinationId && hud.routePoints.length > 1
              ? {
                  destination: {
                    id: hud.destinationId,
                    name: hud.destinationName ?? '',
                    at: hud.routePoints[hud.routePoints.length - 1],
                  },
                  points: hud.routePoints,
                  length: hud.remaining,
                }
              : null,
          cars: hud.cars,
          night: hud.isNight,
          span,
          labels,
        });
      };
      if (expanded) paint(bigCanvasRef.current, hud.inCity ? 900 : undefined, true);
      else paint(canvasRef.current, hud.inCity ? 430 : undefined, false);
      const line = hud.instruction
        ? `${hud.instruction} · ${formatNavDistance(hud.instructionIn)}`
        : null;
      setInstruction((prev) => (prev === line ? prev : line));
      setDestinationId((prev) => (prev === hud.destinationId ? prev : hud.destinationId));
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [hudRef, expanded]);

  if (collapsed && !expanded) {
    return (
      <button
        type="button"
        aria-label="Show mini map"
        onClick={() => {
          onTriggerHaptic?.(6);
          setCollapsed(false);
        }}
        className="pointer-events-auto fixed right-3 top-[calc(env(safe-area-inset-top,0px)+76px)] z-20 min-h-[44px] min-w-[44px] rounded-full bg-[#0C3A3D]/92 border border-[#D8B15A]/50 text-[#F4D482] text-[11px] font-extrabold shadow-[0_8px_24px_rgba(0,0,0,0.35)] cursor-pointer active:scale-95"
      >
        MAP
      </button>
    );
  }

  return (
    <>
      <div className="pointer-events-auto fixed right-3 top-[calc(env(safe-area-inset-top,0px)+76px)] z-20 flex flex-col items-end gap-1.5">
        <div className="relative">
          <button
            type="button"
            aria-label="Mini map. Tap to expand and pick a GPS destination."
            onClick={() => {
              onTriggerHaptic?.(6);
              onExpandedChange(true);
            }}
            className="block w-[132px] h-[132px] rounded-[22px] overflow-hidden border-2 border-[#D8B15A]/60 shadow-[0_10px_28px_rgba(0,0,0,0.4)] cursor-pointer active:scale-[0.98] transition-transform"
          >
            <canvas ref={canvasRef} width={264} height={264} className="w-full h-full" />
          </button>
          <button
            type="button"
            aria-label="Hide mini map"
            onClick={() => {
              onTriggerHaptic?.(6);
              setCollapsed(true);
            }}
            className="absolute -left-[48px] top-0 min-h-[44px] min-w-[44px] rounded-full bg-[#0C3A3D]/92 border border-white/25 text-white text-sm font-bold shadow cursor-pointer active:scale-95"
          >
            ×
          </button>
        </div>
        {instruction && (
          <div className="max-w-[168px] rounded-xl bg-[#0C3A3D]/94 border border-[#D8B15A]/45 px-2.5 py-1.5 text-right shadow-[0_8px_20px_rgba(0,0,0,0.35)]">
            <div className="text-[11px] font-extrabold text-white leading-tight">{instruction}</div>
          </div>
        )}
      </div>

      {expanded && (
        <div className="pointer-events-auto fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+64px)] z-30 mx-auto max-w-md rounded-3xl bg-[#0C3A3D]/97 border border-[#D8B15A]/45 shadow-[0_18px_48px_rgba(0,0,0,0.5)] text-white overflow-hidden backdrop-blur-md">
          <div className="flex items-center justify-between px-4 py-2 border-b border-[#D8B15A]/25">
            <div className="text-sm font-extrabold">
              Nashville GPS
              <span className="ml-2 text-[11px] font-bold text-[#F4D482]">where to?</span>
            </div>
            <button
              type="button"
              aria-label="Close GPS map"
              onClick={() => onExpandedChange(false)}
              className="min-h-[44px] min-w-[44px] rounded-full bg-white/10 text-white text-base font-bold cursor-pointer active:scale-95"
            >
              ×
            </button>
          </div>
          <canvas ref={bigCanvasRef} width={640} height={440} className="w-full h-[220px] block" />
          <div className="max-h-[38dvh] overflow-y-auto px-2 py-2 grid grid-cols-2 gap-1.5">
            {NAV_DESTINATIONS.map((dest) => (
              <button
                key={dest.id}
                type="button"
                aria-pressed={destinationId === dest.id}
                onClick={() => {
                  onTriggerHaptic?.(8);
                  onPickDestination(dest.id);
                  onExpandedChange(false);
                }}
                className={`min-h-[44px] rounded-xl px-3 text-left text-[12px] font-bold cursor-pointer active:scale-[0.98] ${
                  destinationId === dest.id
                    ? 'bg-[#D8B15A] text-[#0C3A3D]'
                    : 'bg-white/10 text-white hover:bg-white/16'
                }`}
              >
                {dest.name}
              </button>
            ))}
            {destinationId && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  onPickDestination(null);
                  onExpandedChange(false);
                }}
                className="min-h-[44px] rounded-xl px-3 text-left text-[12px] font-bold bg-red-500/25 text-red-100 cursor-pointer active:scale-[0.98]"
              >
                Clear route
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
});
