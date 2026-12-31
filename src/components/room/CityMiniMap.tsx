/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  drawFreeRoamMap,
  drawMiniMap,
  FREE_ROAM_HOME,
  freeRoamFit,
  freeRoamUnproject,
  type FreeRoamView,
} from '../../room3d/miniMapDraw';
import { formatNavDistance, NAV_DESTINATIONS } from '../../room3d/cityNav';
import { toCity } from '../../room3d/cityDrive';
import type { Spot } from '../../room3d/city/river';
import type { DriveHudState } from '../../room3d/types';
import { isMobileOrLowMemDevice, releaseCanvas } from '../../dressup/utils/mobilePerf';

/** Fields the scene is adding to the HUD for free-roam; read defensively until types.ts lands them */
type HudExtras = DriveHudState & {
  walking?: boolean;
  waypoint?: [number, number] | null;
};

interface CityMiniMapProps {
  /** Latest driving position, written by the scene a few times a second */
  hudRef: React.RefObject<DriveHudState | null>;
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  onPickDestination: (id: string | null) => void;
  /**
   * A pin dropped anywhere on the free-roam map, in city coordinates
   * ([right, out]), or null when Mike clears it. The scene routes to the
   * nearest drivable street (planRouteToPoint) and echoes the pin back on
   * the HUD as `waypoint`.
   */
  onDropWaypoint?: (at: [number, number] | null) => void;
  onTriggerHaptic?: (ms: number) => void;
  /** Non-null while Biggs is seated in a chauffeur car */
  drivingCarName?: string | null;
}

const MIN_SPAN = 90;
// Wide enough to fit the whole interstate system (legs run to the bounds)
const MAX_SPAN = 2600;

const clampView = (view: FreeRoamView): FreeRoamView => ({
  centre: [
    Math.min(1750, Math.max(-1250, view.centre[0])),
    Math.min(1950, Math.max(-950, view.centre[1])),
  ],
  span: Math.min(MAX_SPAN, Math.max(MIN_SPAN, view.span)),
});

const sameSpot = (a: Spot | null, b: Spot | null) =>
  a === b || (a !== null && b !== null && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1);

/**
 * The driving mini map: heading-up streets, river, bridges, landmarks, the
 * other cars and the GPS route. Tap to expand into the free-roam Nashville
 * map — north-up, whole city, drag to look around, pinch or +/- to zoom,
 * tap anywhere to drop a waypoint pin, or pick a named place below.
 * Draws on canvas from refs, so the page doesn't re-render while driving.
 */
export const CityMiniMap = React.memo(function CityMiniMap({
  hudRef,
  expanded,
  onExpandedChange,
  onPickDestination,
  onDropWaypoint,
  onTriggerHaptic,
  drivingCarName,
}: CityMiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapWrapRef = useRef<HTMLDivElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [instruction, setInstruction] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [waypoint, setWaypoint] = useState<Spot | null>(null);
  const [walking, setWalking] = useState(false);
  const [placesOpen, setPlacesOpen] = useState(true);

  useEffect(() => {
    if (expanded && drivingCarName) setPlacesOpen(true);
  }, [expanded, drivingCarName]);

  // Free-roam camera + pin, in refs so gestures and the draw loop never
  // wait on a React render
  const viewRef = useRef<FreeRoamView>({ centre: [...FREE_ROAM_HOME.centre] as Spot, span: FREE_ROAM_HOME.span });
  const waypointRef = useRef<Spot | null>(null);
  const paintBigRef = useRef<(() => void) | null>(null);
  const pendingFitRef = useRef(false);
  // A pin Mike just cleared locally may still be on the HUD for a beat;
  // ignore that exact echo so it doesn't pop straight back
  const ignoredWaypointRef = useRef<Spot | null>(null);
  const prevHudWaypointRef = useRef<Spot | null>(null);

  const setWaypointBoth = useCallback((at: Spot | null) => {
    waypointRef.current = at;
    setWaypoint((prev) => (sameSpot(prev, at) ? prev : at));
  }, []);

  const paintQueuedRef = useRef(false);
  const queuePaint = useCallback(() => {
    if (paintQueuedRef.current) return;
    paintQueuedRef.current = true;
    requestAnimationFrame(() => {
      paintQueuedRef.current = false;
      paintBigRef.current?.();
    });
  }, []);

  useEffect(() => {
    // When collapsed to the MAP chip, stop the canvas loop completely until reopened
    if (collapsed && !expanded) return;
    let raf = 0;
    let last = 0;
    let lastDrawKey = '';
    let lastRoutePoints: unknown = null;
    let lastRouteKey = '';
    const isMobile = isMobileOrLowMemDevice();
    const minInterval = expanded ? (isMobile ? 120 : 50) : isMobile ? 250 : 120;

    const paint = (now: number, force = false) => {
      if (document.hidden) return;
      if (!force && now - last < minInterval) return;
      last = now;
      const hud = hudRef.current as HudExtras | null;
      if (!hud) return;

      const wp = waypointRef.current;
      const view = viewRef.current;
      // Route fingerprint, not just its length: a reroute with the same
      // point count must still repaint the line
      const rp = hud.routePoints;
      // Route points are identity-cached scene-side: only rebuild the
      // fingerprint when the array itself changes.
      if (rp !== lastRoutePoints) {
        lastRoutePoints = rp;
        lastRouteKey = rp.length
          ? `${rp.length}:${rp
              .filter((_, i) => i % Math.max(1, Math.floor(rp.length / 6)) === 0 || i === rp.length - 1)
              .map((p) => `${Math.round(p[0])},${Math.round(p[1])}`)
              .join(';')}`
          : '';
      }
      const routeKey = lastRouteKey;
      const drawKey = expanded
        ? `E|${Math.round(hud.x * 2)}|${Math.round(hud.z * 2)}|${Math.round(hud.yaw * 20)}|${hud.destinationId ?? ''}|${routeKey}|${hud.isNight ? 1 : 0}|${wp ? `${Math.round(wp[0])},${Math.round(wp[1])}` : ''}|${Math.round(view.centre[0])},${Math.round(view.centre[1])},${Math.round(view.span)}`
        : `M|${Math.round(hud.x * 2)}|${Math.round(hud.z * 2)}|${Math.round(hud.yaw * 20)}|${hud.destinationId ?? ''}|${routeKey}|${hud.isNight ? 1 : 0}|${hud.inCity ? 1 : 0}`;

      if (force || drawKey !== lastDrawKey) {
        lastDrawKey = drawKey;
        const route =
          hud.destinationId && hud.routePoints.length > 1
            ? {
                destination: {
                  id: hud.destinationId,
                  name: hud.destinationName ?? '',
                  at: hud.routePoints[hud.routePoints.length - 1],
                  pin: hud.destinationPin ?? hud.routePoints[hud.routePoints.length - 1],
                },
                points: hud.routePoints,
                length: hud.remaining,
              }
            : null;
        if (expanded) {
          const canvas = bigCanvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (canvas && ctx) {
            drawFreeRoamMap(ctx, canvas.width, canvas.height, {
              centre: view.centre,
              span: view.span,
              player: { x: hud.x, z: hud.z, y: hud.y, yaw: hud.yaw },
              route,
              cars: hud.cars,
              waypoint: wp,
              night: hud.isNight,
              labels: true,
            });
          }
        } else {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (canvas && ctx) {
            drawMiniMap(ctx, canvas.width, canvas.height, {
              x: hud.x,
              z: hud.z,
              y: hud.y,
              yaw: hud.yaw,
              route,
              cars: hud.cars,
              night: hud.isNight,
              span: hud.inCity ? 430 : undefined,
              labels: false,
            });
          }
        }
      }

      const line = hud.instruction
        ? `${hud.instruction} · ${formatNavDistance(hud.instructionIn)}`
        : null;
      setInstruction((prev) => (prev === line ? prev : line));
      setDestinationId((prev) => (prev === hud.destinationId ? prev : hud.destinationId));
      if (hud.walking !== undefined) {
        setWalking((prev) => (prev === hud.walking ? prev : hud.walking!));
      }
      if (hud.waypoint !== undefined) {
        const hw: Spot | null = hud.waypoint ? [hud.waypoint[0], hud.waypoint[1]] : null;
        if (hw && sameSpot(hw, ignoredWaypointRef.current)) {
          // Stale echo of a pin Mike just cleared; wait for the HUD to move on
        } else {
          ignoredWaypointRef.current = null;
          if (hw && !sameSpot(hw, waypointRef.current)) setWaypointBoth(hw);
          if (!hw && prevHudWaypointRef.current && waypointRef.current) {
            // The scene cleared the pin (arrived, or a place was picked)
            setWaypointBoth(null);
          }
        }
        prevHudWaypointRef.current = hw;
      }
    };
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      paint(now);
    };
    const onVisibility = () => {
      if (!document.hidden) paint(performance.now(), true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    // Gestures repaint immediately instead of waiting for the next tick
    paintBigRef.current = () => paint(performance.now(), true);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      paintBigRef.current = null;
    };
  }, [hudRef, expanded, collapsed, setWaypointBoth]);

  // Release mini canvas backing store on unmount to free iOS WebKit memory
  useEffect(() => {
    return () => {
      releaseCanvas(canvasRef.current);
      releaseCanvas(bigCanvasRef.current);
    };
  }, []);

  // Opening the map: whole city fitted to the canvas, places list tucked away
  // so the map gets the height. Backing store follows the CSS size (capped on mobile).
  useEffect(() => {
    if (!expanded) return;
    pendingFitRef.current = true;
    setPlacesOpen(true);
    const wrap = mapWrapRef.current;
    const canvas = bigCanvasRef.current;
    if (!wrap || !canvas) return;
    const maxDpr = isMobileOrLowMemDevice() ? 1.5 : 2;
    const size = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      if (pendingFitRef.current) {
        viewRef.current = clampView(freeRoamFit(rect.width, rect.height));
        pendingFitRef.current = false;
      }
      queuePaint();
    };
    size();
    const observer = new ResizeObserver(size);
    observer.observe(wrap);
    return () => {
      observer.disconnect();
      releaseCanvas(canvas);
    };
  }, [expanded, queuePaint]);

  /* ---------------- free-roam gestures: drag, pinch, tap ---------------- */
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef({
    startX: 0,
    startY: 0,
    startTime: 0,
    moved: 0,
    pinched: false,
    pinchDist: 0,
  });

  const onMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureRef.current;
    if (pointersRef.current.size === 1) {
      g.startX = e.clientX;
      g.startY = e.clientY;
      g.startTime = performance.now();
      g.moved = 0;
      g.pinched = false;
      g.pinchDist = 0;
    } else {
      g.pinched = true;
      const pts = [...pointersRef.current.values()];
      g.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  const onMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const pointers = pointersRef.current;
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const view = viewRef.current;
    const scale = rect.height / 2 / view.span; // CSS px per metre
    if (pointers.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      gestureRef.current.moved += Math.hypot(dx, dy);
      // The map follows the finger
      viewRef.current = clampView({
        centre: [view.centre[0] - dx / scale, view.centre[1] + dy / scale],
        span: view.span,
      });
    } else if (pointers.size === 2) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const g = gestureRef.current;
      if (g.pinchDist > 0 && dist > 0) {
        // Keep the city spot under the fingers' midpoint under the midpoint
        const anchor = freeRoamUnproject(view, rect.width, rect.height, mid.x - rect.left, mid.y - rect.top);
        const span = Math.min(MAX_SPAN, Math.max(MIN_SPAN, (view.span * g.pinchDist) / dist));
        const newScale = rect.height / 2 / span;
        viewRef.current = clampView({
          centre: [
            anchor[0] - (mid.x - rect.left - rect.width / 2) / newScale,
            anchor[1] + (mid.y - rect.top - rect.height / 2) / newScale,
          ],
          span,
        });
      }
      g.pinchDist = dist;
      queuePaint();
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    queuePaint();
  };

  const onMapPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const wasSingle = pointersRef.current.size === 1 && pointersRef.current.has(e.pointerId);
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current.pinchDist = 0;
    const g = gestureRef.current;
    // A tap is a short press that barely moved and never pinched; a drag is not a pin
    if (!wasSingle || g.pinched) return;
    if (performance.now() - g.startTime > 400) return;
    if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 10 || g.moved > 14) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const at = freeRoamUnproject(
      viewRef.current,
      rect.width,
      rect.height,
      e.clientX - rect.left,
      e.clientY - rect.top
    );
    ignoredWaypointRef.current = null;
    setWaypointBoth(at);
    onTriggerHaptic?.(10);
    onDropWaypoint?.(at);
    queuePaint();
    if (drivingCarName) onExpandedChange(false);
  };

  const onMapPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current.pinchDist = 0;
  };

  const zoomBy = (factor: number) => {
    onTriggerHaptic?.(6);
    viewRef.current = clampView({ centre: viewRef.current.centre, span: viewRef.current.span * factor });
    queuePaint();
  };

  const recenter = () => {
    onTriggerHaptic?.(6);
    const hud = hudRef.current;
    const at: Spot = hud && hud.y < -10 ? toCity(hud.x, hud.z) : [9.28, 24];
    viewRef.current = clampView({ centre: at, span: Math.min(viewRef.current.span, 450) });
    queuePaint();
  };

  const fitWholeCity = () => {
    onTriggerHaptic?.(6);
    const rect = mapWrapRef.current?.getBoundingClientRect();
    viewRef.current = clampView(
      rect && rect.width > 10 ? freeRoamFit(rect.width, rect.height) : { ...FREE_ROAM_HOME }
    );
    queuePaint();
  };

  const clearWaypoint = () => {
    onTriggerHaptic?.(6);
    ignoredWaypointRef.current = waypointRef.current;
    setWaypointBoth(null);
    onDropWaypoint?.(null);
    queuePaint();
  };

  if (collapsed && !expanded) {
    return (
      <button
        type="button"
        aria-label="Show mini map"
        onClick={() => {
          onTriggerHaptic?.(6);
          setCollapsed(false);
        }}
        className="pointer-events-auto fixed left-2.5 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-20 min-h-[44px] min-w-[44px] rounded-full bg-[#0C3A3D]/92 border border-[#D8B15A]/50 text-[#F4D482] text-[11px] font-extrabold shadow-[0_8px_24px_rgba(0,0,0,0.35)] cursor-pointer active:scale-95"
      >
        MAP
      </button>
    );
  }

  const mapButton =
    'min-h-[44px] min-w-[44px] rounded-full bg-[#0C3A3D]/92 border border-[#D8B15A]/50 text-[#F4D482] text-lg font-extrabold shadow-[0_6px_18px_rgba(0,0,0,0.4)] cursor-pointer active:scale-95 flex items-center justify-center';

  return (
    <>
      {instruction && !expanded && walking && !drivingCarName && (
        <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[calc(env(safe-area-inset-top,0px)+116px)] z-20 max-w-[min(240px,80vw)] rounded-xl bg-[#0C3A3D]/94 border border-[#D8B15A]/45 px-3 py-1 text-center shadow-[0_8px_20px_rgba(0,0,0,0.35)]">
          <div className="text-[11px] font-extrabold text-white leading-tight truncate">{instruction}</div>
        </div>
      )}
      <div className="pointer-events-auto fixed left-2.5 sm:left-3.5 bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-20 flex flex-col items-start gap-1.5">
        {instruction && !expanded && drivingCarName && (
          <div className="w-max max-w-[180px] rounded-xl bg-[#0C3A3D]/94 border border-[#D8B15A]/45 px-2.5 py-1 text-left shadow-[0_8px_20px_rgba(0,0,0,0.35)]">
            <div className="text-[11px] font-extrabold text-white leading-tight">{instruction}</div>
          </div>
        )}
        <div className="relative">
          <button
            type="button"
            aria-label="Mini map. Tap to open the Nashville free-roam map."
            onClick={() => {
              onTriggerHaptic?.(6);
              onExpandedChange(true);
            }}
            className="block w-[82px] h-[82px] sm:w-[112px] sm:h-[112px] rounded-full overflow-hidden border-2 border-white/60 shadow-[0_10px_28px_rgba(0,0,0,0.4)] cursor-pointer active:scale-[0.98] transition-transform"
          >
            <canvas
              ref={canvasRef}
              width={isMobileOrLowMemDevice() ? 192 : 256}
              height={isMobileOrLowMemDevice() ? 192 : 256}
              className="w-full h-full"
            />
          </button>
          <button
            type="button"
            aria-label="Hide mini map"
            onClick={() => {
              onTriggerHaptic?.(6);
              setCollapsed(true);
            }}
            className="absolute -right-1.5 -top-1.5 h-7 w-7 rounded-full bg-[#0C3A3D]/95 border border-white/30 text-white text-xs font-bold shadow flex items-center justify-center cursor-pointer active:scale-95"
          >
            ×
          </button>
        </div>
      </div>

      {expanded && (
        <div
          className="pointer-events-auto fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+58px)] z-40 mx-auto max-w-md rounded-3xl bg-[#0C3A3D]/97 border border-[#D8B15A]/45 shadow-[0_18px_48px_rgba(0,0,0,0.5)] text-white overflow-hidden flex flex-col"
          style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px) - 70px)' }}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 px-4 py-1.5 border-b border-[#D8B15A]/25">
            <div className="min-w-0">
              <div className="text-sm font-extrabold leading-tight">
                {drivingCarName ? 'Where to?' : 'Nashville — free roam'}
                {drivingCarName ? (
                  <span className="ml-2 rounded-full bg-[#D8B15A]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#F4D482] align-middle">
                    {drivingCarName === 'Maybach Two-Tone' ? 'MAYBACH' : drivingCarName === 'Turquoise Supercar' ? 'SUPERCAR' : drivingCarName.toUpperCase()}
                  </span>
                ) : walking ? (
                  <span className="ml-2 rounded-full bg-[#2DD4BF]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#5EEAD4] align-middle">
                    WALKING
                  </span>
                ) : null}
              </div>
              <div className="text-[11px] font-bold text-[#F4D482] leading-tight">
                {drivingCarName ? 'Pick a place below or tap the map — chauffeur drives' : 'Tap map for a pin · drag to look'}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close free-roam map"
              onClick={() => onExpandedChange(false)}
              className="shrink-0 min-h-[44px] min-w-[44px] rounded-full bg-white/10 text-white text-base font-bold cursor-pointer active:scale-95"
            >
              ×
            </button>
          </div>

          <div
            ref={mapWrapRef}
            className="relative w-full shrink-0 touch-none select-none overflow-hidden bg-[#dfe8d8]"
            style={{
              height: placesOpen
                ? 'clamp(140px, 34dvh, calc(100dvh - 340px))'
                : 'min(52dvh, calc(100dvh - 240px))',
            }}
            onPointerDown={onMapPointerDown}
            onPointerMove={onMapPointerMove}
            onPointerUp={onMapPointerUp}
            onPointerCancel={onMapPointerCancel}
            onContextMenu={(e) => e.preventDefault()}
          >
            <canvas ref={bigCanvasRef} width={732} height={878} className="block w-full h-full" />
            <div
              className="absolute right-2 top-2 flex flex-col gap-2"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button type="button" aria-label="Zoom in" onClick={() => zoomBy(0.62)} className={mapButton}>
                +
              </button>
              <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 0.62)} className={mapButton}>
                −
              </button>
              <button
                type="button"
                aria-label="Centre map on me"
                onClick={recenter}
                className={`${mapButton} text-base`}
              >
                ◎
              </button>
              <button
                type="button"
                aria-label="Show whole city"
                onClick={fitWholeCity}
                className={`${mapButton} text-[10px] tracking-wide`}
              >
                ALL
              </button>
            </div>
            {waypoint && (
              <button
                type="button"
                aria-label="Clear waypoint pin"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={clearWaypoint}
                className="absolute left-2 bottom-2 min-h-[44px] rounded-full bg-red-600/95 border border-white/40 px-4 text-[12px] font-extrabold text-white shadow-[0_6px_18px_rgba(0,0,0,0.4)] cursor-pointer active:scale-95"
              >
                ✕ Clear pin
              </button>
            )}
          </div>

          <button
            type="button"
            aria-expanded={placesOpen}
            onClick={() => {
              onTriggerHaptic?.(6);
              setPlacesOpen((open) => !open);
            }}
            className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[12px] font-extrabold text-[#F4D482] cursor-pointer active:bg-white/5"
          >
            <span>Places — tap a name to route</span>
            <span aria-hidden>{placesOpen ? '▴' : '▾'}</span>
          </button>
          {placesOpen && (
            <div className="max-h-[36dvh] overflow-y-auto overscroll-contain px-2 pb-2 grid grid-cols-2 gap-1.5">
              {NAV_DESTINATIONS.filter((dest) => !(dest.id === 'home' && (!hudRef.current || hudRef.current.y >= -10))).map((dest) => (
                <div key={dest.id} className="flex gap-1">
                <button
                  key={dest.id}
                  type="button"
                  aria-pressed={destinationId === dest.id}
                  onClick={() => {
                    onTriggerHaptic?.(8);
                    // A named place replaces any dropped pin
                    ignoredWaypointRef.current = waypointRef.current;
                    setWaypointBoth(null);
                    onPickDestination(dest.id);
                    onExpandedChange(false);
                  }}
                  className={`min-h-[44px] flex-1 rounded-xl px-3 text-left text-[12px] font-bold cursor-pointer active:scale-[0.98] ${
                    destinationId === dest.id
                      ? 'bg-[#D8B15A] text-[#0C3A3D]'
                      : 'bg-white/10 text-white hover:bg-white/16'
                  }`}
                >
                  {dest.name}
                </button>
                </div>
              ))}
              {destinationId && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    if (waypointRef.current) {
                      ignoredWaypointRef.current = waypointRef.current;
                      setWaypointBoth(null);
                      onDropWaypoint?.(null);
                    }
                    onPickDestination(null);
                    onExpandedChange(false);
                  }}
                  className="min-h-[44px] rounded-xl px-3 text-left text-[12px] font-bold bg-red-500/25 text-red-100 cursor-pointer active:scale-[0.98]"
                >
                  Clear route
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
});
