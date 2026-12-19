/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CalendarPlus,
  Clock,
  MapPin,
  Minus,
  Music2,
  Plus,
  RotateCcw,
  Search,
  Ticket,
  Tv,
  X,
} from 'lucide-react';
import { TourCityRequest } from '../types';
import { playIpodSound } from '../utils/ipodSounds';
import { loadSavedBookings, type SavedBookingCard } from './tour/QuickBookingSheet';
import {
  CONTINENT_POLYGONS,
  COUNTRY_BORDER_STENCILS,
  STATE_BORDER_STENCILS,
  STICKY_PALETTES,
  type GlobeScheduledStop,
  type MapFilterMode,
  type StickyNotePin,
  buildStickyNotePins,
  formatBookingDateLong,
  lonLatToWallXY,
} from './worldMapData';

export { type GlobeScheduledStop } from './worldMapData';

export interface WorldBookingMapProps {
  scheduledStops: GlobeScheduledStop[];
  cityRequests: TourCityRequest[];
  pastLivestreams?: GlobeScheduledStop[];
  savedBookings?: SavedBookingCard[];
  onSelectDateKey?: (dateKey: string) => void;
  onAddBookingToCalendar?: (stop: GlobeScheduledStop) => void;
  onRequestCityStop?: (city: string, country: string) => void;
  onBookCity?: (city: string, country: string) => void;
  /** When true, removes outer rounded border/shadow to blend seamlessly into Live Calendar */
  blended?: boolean;
}

const SVG_W = 1040;
const SVG_H = 650;
const NOTE_W = 158;
const NOTE_H = 68;

/** Convert gallery-wall coordinates (X: -11.4..11.4, Y: -5.1..5.3) to tight flat 2D SVG coords */
function wallToSvg(wx: number, wy: number): { x: number; y: number } {
  return {
    x: SVG_W / 2 + wx * 44.5,
    y: SVG_H * 0.515 - wy * 56,
  };
}

function lonLatToSvg(lon: number, lat: number): { x: number; y: number } {
  const { x, y } = lonLatToWallXY(lon, lat);
  return wallToSvg(x, y);
}

function ringToPath(ring: [number, number][]): string {
  if (ring.length === 0) return '';
  return (
    ring
      .map(([lon, lat], idx) => {
        const { x, y } = lonLatToSvg(lon, lat);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

function polylineToPath(line: [number, number][]): string {
  if (line.length < 2) return '';
  return line
    .map(([lon, lat], idx) => {
      const { x, y } = lonLatToSvg(lon, lat);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Deterministic light relaxation so enlarged sticky notes stay crisp and never obscure each other */
function computeNoteLayout(notes: StickyNotePin[]): Map<string, { x: number; y: number }> {
  const boxes = notes.map((note) => {
    const pt = wallToSvg(note.wallX, note.wallY);
    return {
      id: note.id,
      x: Math.max(8, Math.min(SVG_W - NOTE_W - 8, pt.x - NOTE_W / 2)),
      y: Math.max(8, Math.min(SVG_H - NOTE_H - 8, pt.y - NOTE_H / 2)),
    };
  });

  const padX = 6;
  const padY = 6;
  for (let iter = 0; iter < 14; iter++) {
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = NOTE_W + padX - Math.abs(a.x - b.x);
        const overlapY = NOTE_H + padY - Math.abs(a.y - b.y);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY) {
            const shift = overlapX * 0.52;
            if (a.x <= b.x) {
              a.x -= shift;
              b.x += shift;
            } else {
              a.x += shift;
              b.x -= shift;
            }
          } else {
            const shift = overlapY * 0.52;
            if (a.y <= b.y) {
              a.y -= shift;
              b.y += shift;
            } else {
              a.y += shift;
              b.y -= shift;
            }
          }
          a.x = Math.max(8, Math.min(SVG_W - NOTE_W - 8, a.x));
          a.y = Math.max(8, Math.min(SVG_H - NOTE_H - 8, a.y));
          b.x = Math.max(8, Math.min(SVG_W - NOTE_W - 8, b.x));
          b.y = Math.max(8, Math.min(SVG_H - NOTE_H - 8, b.y));
        }
      }
    }
  }

  const map = new Map<string, { x: number; y: number }>();
  boxes.forEach((b) => map.set(b.id, { x: b.x, y: b.y }));
  return map;
}

type RegionPresetId = 'world' | 'americas' | 'europe' | 'africa-me' | 'apac';

const REGION_PRESETS: Array<{
  id: RegionPresetId;
  label: string;
  zoom: number;
  cx: number;
  cy: number;
}> = [
  { id: 'world', label: 'World', zoom: 1, cx: SVG_W / 2, cy: SVG_H / 2 },
  { id: 'americas', label: 'US & Americas', zoom: 1.95, cx: 285, cy: 270 },
  { id: 'europe', label: 'Europe', zoom: 2.35, cx: 545, cy: 175 },
  { id: 'africa-me', label: 'Africa & ME', zoom: 2.0, cx: 600, cy: 365 },
  { id: 'apac', label: 'Asia-Pacific', zoom: 1.9, cx: 830, cy: 350 },
];

export function WorldBookingMap({
  scheduledStops,
  cityRequests,
  pastLivestreams = [],
  savedBookings: savedBookingsProp,
  onSelectDateKey,
  onAddBookingToCalendar,
  onRequestCityStop,
  onBookCity,
  blended = false,
}: WorldBookingMapProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeRegion, setActiveRegion] = useState<RegionPresetId | 'custom'>('world');
  const [filterMode, setFilterMode] = useState<MapFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAllTourDates, setShowAllTourDates] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    moved: false,
  });

  const [localSavedBookings, setLocalSavedBookings] = useState<SavedBookingCard[]>(() =>
    loadSavedBookings()
  );

  useEffect(() => {
    if (savedBookingsProp) return;
    const sync = () => setLocalSavedBookings(loadSavedBookings());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [savedBookingsProp]);

  const savedBookings = savedBookingsProp ?? localSavedBookings;

  // Precompute crisp vector SVG paths once
  const continentPaths = useMemo(
    () => CONTINENT_POLYGONS.map((poly) => ({ name: poly.name, d: ringToPath(poly.ring) })),
    []
  );
  const countryBorderPaths = useMemo(
    () => COUNTRY_BORDER_STENCILS.map((line) => polylineToPath(line)),
    []
  );
  const stateBorderPaths = useMemo(
    () => STATE_BORDER_STENCILS.map((line) => polylineToPath(line)),
    []
  );

  const stickyNotes = useMemo(
    () => buildStickyNotePins(scheduledStops, savedBookings, cityRequests, pastLivestreams),
    [scheduledStops, savedBookings, cityRequests, pastLivestreams]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stickyNotes.filter((note) => {
      if (filterMode === 'livestream' && note.tone !== 'livestream') {
        return false;
      }
      if (filterMode === 'confirmed' && note.tone !== 'confirmed' && note.tone !== 'pending') {
        return false;
      }
      if (filterMode === 'requests' && note.tone !== 'request' && !note.requestCount) {
        return false;
      }
      if (
        filterMode === 'open' &&
        note.tone !== 'book-me-warm' &&
        note.tone !== 'book-me-yellow'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        note.city.toLowerCase().includes(q) ||
        note.country.toLowerCase().includes(q) ||
        note.headline.toLowerCase().includes(q) ||
        note.serviceTag.toLowerCase().includes(q) ||
        note.noteDetails.toLowerCase().includes(q)
      );
    });
  }, [stickyNotes, filterMode, searchQuery]);

  const notePositions = useMemo(() => computeNoteLayout(filteredNotes), [filteredNotes]);

  const selectedNote = useMemo(
    () => stickyNotes.find((n) => n.id === selectedPinId) || null,
    [stickyNotes, selectedPinId]
  );

  const hoveredNote = useMemo(
    () => stickyNotes.find((n) => n.id === hoveredPinId) || null,
    [stickyNotes, hoveredPinId]
  );

  const livestreamCount = useMemo(
    () => stickyNotes.filter((n) => n.tone === 'livestream').length,
    [stickyNotes]
  );

  const bookedCount = useMemo(
    () => stickyNotes.filter((n) => n.tone === 'confirmed' || n.tone === 'pending').length,
    [stickyNotes]
  );

  const openCount = useMemo(
    () => stickyNotes.filter((n) => n.tone === 'book-me-warm' || n.tone === 'book-me-yellow').length,
    [stickyNotes]
  );

  const clampPan = useCallback((nextX: number, nextY: number, z: number) => {
    const el = viewportRef.current;
    if (!el || z <= 1) return { x: 0, y: 0 };
    const maxOffsetX = ((z - 1) * el.clientWidth) / 2;
    const maxOffsetY = ((z - 1) * el.clientHeight) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  }, []);

  const focusSvgPoint = useCallback(
    (svgX: number, svgY: number, targetZoom: number) => {
      const el = viewportRef.current;
      setZoom(targetZoom);
      if (!el || targetZoom <= 1) {
        setPan({ x: 0, y: 0 });
        return;
      }
      const nx = (svgX / SVG_W - 0.5) * el.clientWidth;
      const ny = (svgY / SVG_H - 0.5) * el.clientHeight;
      setPan(clampPan(-nx * targetZoom, -ny * targetZoom, targetZoom));
    },
    [clampPan]
  );

  const handleRegionClick = (preset: (typeof REGION_PRESETS)[number]) => {
    playIpodSound('click');
    setActiveRegion(preset.id);
    focusSvgPoint(preset.cx, preset.cy, preset.zoom);
  };

  const handleZoomDelta = (delta: number) => {
    playIpodSound('click');
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Number((prev + delta).toFixed(2))));
      setPan((cur) => clampPan(cur.x * (next / prev), cur.y * (next / prev), next));
      if (next === 1) setActiveRegion('world');
      return next;
    });
  };

  const handleReset = () => {
    playIpodSound('click');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setActiveRegion('world');
    setSelectedPinId(null);
  };

  const handleSelectNote = (note: StickyNotePin, shouldZoomToNote = false) => {
    playIpodSound('select');
    setSelectedPinId(note.id);
    if (shouldZoomToNote) {
      const pinPt = lonLatToSvg(note.lon, note.lat);
      const pos = notePositions.get(note.id);
      const noteCx = pos ? pos.x + NOTE_W / 2 : wallToSvg(note.wallX, note.wallY).x;
      const noteCy = pos ? pos.y + NOTE_H / 2 : wallToSvg(note.wallX, note.wallY).y;
      const midX = (pinPt.x + noteCx) * 0.5;
      const midY = (pinPt.y + noteCy) * 0.5;
      setActiveRegion('custom');
      focusSvgPoint(midX, midY, Math.max(zoom, 1.95));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    if (zoom <= 1) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragRef.current;
    if (!ds.active || ds.pointerId !== e.pointerId) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (Math.hypot(dx, dy) > 4) ds.moved = true;
    setPan(clampPan(ds.origPanX + dx, ds.origPanY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragRef.current;
    if (ds.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      setIsDragging(false);
    }
  };

  const filterTabs: Array<{ id: MapFilterMode; label: string; count: number; dotColor: string }> = [
    { id: 'all', label: 'All', count: stickyNotes.length, dotColor: '#E2C59B' },
    { id: 'livestream', label: 'Livestreams', count: livestreamCount, dotColor: '#A855F7' },
    { id: 'confirmed', label: 'Booked', count: bookedCount, dotColor: '#4ADE80' },
    { id: 'open', label: 'Open', count: openCount, dotColor: '#F59E0B' },
    { id: 'requests', label: 'Votes', count: cityRequests.length, dotColor: '#FB7185' },
  ];

  // Draw selected / hovered sticky note last so it always sits crisply on top
  const sortedNotes = useMemo(() => {
    return [...filteredNotes].sort((a, b) => {
      const score = (n: StickyNotePin) =>
        n.id === selectedPinId ? 2 : n.id === hoveredPinId ? 1 : 0;
      return score(a) - score(b);
    });
  }, [filteredNotes, selectedPinId, hoveredPinId]);

  return (
    <section
      aria-label="Interactive World Booking Map with Country & State Stencils and Book Me Sticky Notes"
      className={
        blended
          ? 'relative overflow-hidden p-3.5 sm:p-4 pt-5 space-y-2.5 text-white'
          : 'relative rounded-[24px] overflow-hidden border border-white/12 p-3 sm:p-4 space-y-2.5 text-white'
      }
      style={{
        background: blended
          ? 'linear-gradient(180deg, #211E1A 0%, #141311 72%, #111318 100%)'
          : 'radial-gradient(circle at 50% 6%, #24211D 0%, #141311 60%, #0B0A09 100%)',
        boxShadow: blended
          ? 'inset 0 1px 0 rgba(255,255,255,0.08)'
          : 'inset 0 1px 0 rgba(255,255,255,0.08), 0 18px 44px rgba(0,0,0,0.46)',
      }}
    >
      {/* Clean Editorial Book Me Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-white leading-tight">
            Tour Map · Book Me
          </h3>
          <p className="text-xs text-white/65 mt-0.5">
            Tap a sticky note or region to zoom in and book your city.
          </p>
        </div>

        <div className="text-right font-mono text-[11px] text-[#E2C59B] tabular-nums leading-snug shrink-0">
          <div>{stickyNotes.length} Pinned Cities</div>
          <div className="text-white/55">{bookedCount} Booked Live</div>
        </div>
      </div>

      {/* Filter Tabs + Search Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playIpodSound('click');
                  setFilterMode(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#E2C59B] border-[#F3DCBA] text-[#1A140C]'
                    : 'bg-[#1B1A17] border-white/10 text-white/80 hover:bg-[#25231F] hover:text-white'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#1A140C' : tab.dotColor }}
                />
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    active ? 'text-[#1A140C]/75' : 'text-white/45'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-[190px]">
          <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search city or service…"
            aria-label="Search world map sticky notes"
            className="w-full h-[34px] pl-8 pr-7 rounded-xl bg-[#161512] border border-white/10 focus:border-[#E2C59B] text-xs text-white placeholder:text-white/40 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white bg-transparent border-0 p-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tight-Fit 16:10 Flat 2D Stencil World Map Frame (Zero Letterbox Whitespace) */}
      <div className="relative rounded-[18px] overflow-hidden border border-white/15 bg-[#E7E4DC] shadow-[0_12px_30px_rgba(0,0,0,0.42)]">
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative w-full aspect-[16/10] overflow-hidden select-none bg-[#E7E4DC] ${
            zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
          }`}
        >
          {/* Ephemeral Hover City Tag */}
          {hoveredNote && (
            <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#141311] border border-white/15 text-white text-xs font-semibold shadow-lg">
              <MapPin className="w-3.5 h-3.5 text-[#E2C59B] shrink-0" />
              <span>{hoveredNote.shortCity}</span>
              <span className="text-white/45">·</span>
              <span className="text-white/80 truncate max-w-[150px]">{hoveredNote.dateLabel}</span>
            </div>
          )}

          {/* Discreet Top-Right Zoom & Reset Controls */}
          <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 bg-[#141311]/95 border border-white/15 rounded-xl p-1 shadow-lg">
            <button
              type="button"
              onClick={() => handleZoomDelta(0.55)}
              aria-label="Zoom in map"
              className="w-7 h-7 rounded-lg bg-[#22201C] hover:bg-[#2F2C26] text-white flex items-center justify-center border-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomDelta(-0.55)}
              aria-label="Zoom out map"
              className="w-7 h-7 rounded-lg bg-[#22201C] hover:bg-[#2F2C26] text-white flex items-center justify-center border-0 cursor-pointer transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset map view"
              title="Reset Map View"
              className="w-7 h-7 rounded-lg bg-[#22201C] hover:bg-[#2F2C26] text-[#E2C59B] flex items-center justify-center border-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Transformable 2D Map Layer */}
          <div
            className="absolute inset-0 origin-center transition-transform duration-300 ease-out"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transitionProperty: isDragging ? 'none' : 'transform',
            }}
          >
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              preserveAspectRatio="xMidYMid slice"
              className="w-full h-full block"
              role="img"
              aria-label="Flat world stencil map with country borders, state borders, red pushpins, crimson strings, and Book Me sticky notes"
            >
              <defs>
                {/* Warm stone-linen ocean vignette so the map feels grounded, never stark white */}
                <radialGradient id="map-linen-bg" cx="50%" cy="48%" r="68%">
                  <stop offset="0%" stopColor="#EFECE4" />
                  <stop offset="100%" stopColor="#DCD7CB" />
                </radialGradient>

                {/* Fine speckled gallery pinboard pattern for continents */}
                <pattern
                  id="pinboard-speckle"
                  width="10"
                  height="10"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="10" height="10" fill="#C2C6CC" />
                  <circle cx="2" cy="2" r="0.8" fill="#7E848D" opacity="0.55" />
                  <circle cx="7" cy="3" r="0.7" fill="#9A9FA8" opacity="0.6" />
                  <circle cx="4" cy="7" r="0.9" fill="#6F757E" opacity="0.45" />
                  <circle cx="8.5" cy="8" r="0.7" fill="#E5E8EC" opacity="0.75" />
                  <circle cx="1.5" cy="8.5" r="0.6" fill="#F8F9FA" opacity="0.65" />
                </pattern>

                {/* Subtle soft drop shadow for raised gallery continents */}
                <filter id="continent-shadow" x="-5%" y="-5%" width="112%" height="114%">
                  <feDropShadow
                    dx="3"
                    dy="5"
                    stdDeviation="3"
                    floodColor="#1C1E22"
                    floodOpacity="0.22"
                  />
                </filter>

                {/* Crisp paper shadow for sticky notes */}
                <filter id="sticky-shadow" x="-14%" y="-12%" width="130%" height="136%">
                  <feDropShadow
                    dx="1.5"
                    dy="3.5"
                    stdDeviation="2.5"
                    floodColor="#141311"
                    floodOpacity="0.3"
                  />
                </filter>
              </defs>

              {/* Grounded warm linen map canvas */}
              <rect x={0} y={0} width={SVG_W} height={SVG_H} fill="url(#map-linen-bg)" />

              {/* Subtle architectural wall grid lines */}
              <g stroke="rgba(28, 30, 34, 0.06)" strokeWidth="1">
                {[173, 346, 520, 693, 866].map((gx) => (
                  <line key={`gx-${gx}`} x1={gx} y1={0} x2={gx} y2={SVG_H} />
                ))}
                {[162, 325, 488].map((gy) => (
                  <line key={`gy-${gy}`} x1={0} y1={gy} x2={SVG_W} y2={gy} />
                ))}
              </g>

              {/* 1. Continents (Raised Gallery Cutout Look + Crisp Dark Stencil Coastline) */}
              <g filter="url(#continent-shadow)">
                {continentPaths.map((poly) => (
                  <path
                    key={poly.name}
                    d={poly.d}
                    fill="url(#pinboard-speckle)"
                    stroke="#242830"
                    strokeWidth="1.45"
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              {/* 2. Crisp State & Province Border Stencils (US 48 States, Canada, Australia) */}
              <g
                fill="none"
                stroke="#343A44"
                strokeWidth="0.78"
                strokeOpacity="0.55"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {stateBorderPaths.map((d, idx) => (
                  <path key={`st-${idx}`} d={d} />
                ))}
              </g>

              {/* 3. Crisp International Country Border Stencils */}
              <g
                fill="none"
                stroke="#1B1F25"
                strokeWidth="1.15"
                strokeOpacity="0.76"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {countryBorderPaths.map((d, idx) => (
                  <path key={`ct-${idx}`} d={d} />
                ))}
              </g>

              {/* 4. Taut Crimson Threads (drawn behind sticky notes & pin caps) */}
              <g>
                {sortedNotes.map((note) => {
                  const pinPt = lonLatToSvg(note.lon, note.lat);
                  const pos = notePositions.get(note.id);
                  const attachX = pos ? pos.x + NOTE_W / 2 : wallToSvg(note.wallX, note.wallY).x;
                  const attachY = pos ? pos.y + 7 : wallToSvg(note.wallX, note.wallY).y - 20;
                  const isSelected = selectedPinId === note.id;
                  const isHovered = hoveredPinId === note.id;
                  const midX = (pinPt.x + attachX) / 2;
                  const midY = (pinPt.y + attachY) / 2 + 12;

                  return (
                    <path
                      key={`str-${note.id}`}
                      d={`M ${pinPt.x.toFixed(1)} ${pinPt.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${attachX.toFixed(1)} ${attachY.toFixed(1)}`}
                      fill="none"
                      stroke={isSelected ? '#E11D48' : isHovered ? '#DC2626' : '#B91C2C'}
                      strokeWidth={isSelected ? 2.4 : isHovered ? 2.0 : 1.35}
                      strokeOpacity={isSelected || isHovered ? 0.98 : 0.78}
                    />
                  );
                })}
              </g>

              {/* 5. Red Pushpins on Continent Locations */}
              <g>
                {sortedNotes.map((note) => {
                  const pinPt = lonLatToSvg(note.lon, note.lat);
                  const isSelected = selectedPinId === note.id;
                  const isHovered = hoveredPinId === note.id;
                  const r = isSelected ? 6.2 : isHovered ? 5.5 : 4.6;

                  return (
                    <g
                      key={`pin-${note.id}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPinId(note.id)}
                      onMouseLeave={() =>
                        setHoveredPinId((cur) => (cur === note.id ? null : cur))
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        if (dragRef.current.moved) return;
                        handleSelectNote(note, false);
                      }}
                    >
                      {/* Generous invisible tap hit target */}
                      <circle cx={pinPt.x} cy={pinPt.y} r={16} fill="transparent" />
                      {/* Pin shadow */}
                      <circle
                        cx={pinPt.x + 1.5}
                        cy={pinPt.y + 2.2}
                        r={r}
                        fill="rgba(20, 19, 17, 0.3)"
                      />
                      {/* Glossy Red Pushpin Head */}
                      <circle
                        cx={pinPt.x}
                        cy={pinPt.y}
                        r={r}
                        fill={isSelected ? '#EF233C' : '#C81E2E'}
                        stroke="#FFFFFF"
                        strokeWidth={isSelected ? 1.8 : 1.2}
                      />
                      <circle
                        cx={pinPt.x - r * 0.28}
                        cy={pinPt.y - r * 0.28}
                        r={r * 0.28}
                        fill="rgba(255,255,255,0.7)"
                      />
                    </g>
                  );
                })}
              </g>

              {/* 6. Large, Crisp, De-Overlapped Pastel Book Me Sticky Notes */}
              <g>
                {sortedNotes.map((note) => {
                  const palette = STICKY_PALETTES[note.tone];
                  const pos = notePositions.get(note.id);
                  const x = pos
                    ? pos.x
                    : Math.max(8, Math.min(SVG_W - NOTE_W - 8, wallToSvg(note.wallX, note.wallY).x - NOTE_W / 2));
                  const y = pos
                    ? pos.y
                    : Math.max(8, Math.min(SVG_H - NOTE_H - 8, wallToSvg(note.wallX, note.wallY).y - NOTE_H / 2));
                  const isSelected = selectedPinId === note.id;
                  const isHovered = hoveredPinId === note.id;

                  const cx = x + NOTE_W / 2;
                  const cy = y + NOTE_H / 2;
                  const rot = isSelected || isHovered ? 0 : note.tiltDeg * 0.7;
                  const scale = isSelected ? 1.12 : isHovered ? 1.06 : 1;

                  const titleSource =
                    note.tone === 'livestream' ? note.headline : note.shortCity;
                  const cityDisplay =
                    titleSource.length > 12 ? `${titleSource.slice(0, 11)}…` : titleSource;

                  const subDisplay =
                    note.dateLabel.length > 14
                      ? `${note.dateLabel.slice(0, 13)}…`
                      : note.dateLabel;

                  return (
                    <g
                      key={`note-${note.id}`}
                      transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale}) translate(${(-NOTE_W / 2).toFixed(1)}, ${(-NOTE_H / 2).toFixed(1)})`}
                      className="cursor-pointer"
                      filter="url(#sticky-shadow)"
                      onMouseEnter={() => setHoveredPinId(note.id)}
                      onMouseLeave={() =>
                        setHoveredPinId((cur) => (cur === note.id ? null : cur))
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        if (dragRef.current.moved) return;
                        handleSelectNote(note, false);
                      }}
                    >
                      {/* Sticky note paper rectangle */}
                      <rect
                        x={0}
                        y={0}
                        width={NOTE_W}
                        height={NOTE_H}
                        rx={5}
                        fill={palette.paperHex}
                        stroke={isSelected ? '#141311' : palette.borderHex}
                        strokeWidth={isSelected ? 3 : 1.8}
                      />

                      {/* Subtle top adhesive highlight band */}
                      <rect
                        x={1}
                        y={1}
                        width={NOTE_W - 2}
                        height={13}
                        rx={4}
                        fill="rgba(255,255,255,0.36)"
                      />

                      {/* Glossy Pushpin Dot at Top Center (purple for livestreams, crimson for tour stops) */}
                      <circle
                        cx={NOTE_W / 2}
                        cy={7}
                        r={3.6}
                        fill={palette.pinHex}
                        stroke="#FFFFFF"
                        strokeWidth="1.1"
                      />

                      {/* Bottom-right folded corner triangle */}
                      <polygon
                        points={`${NOTE_W - 12},${NOTE_H} ${NOTE_W},${NOTE_H - 12} ${NOTE_W - 12},${NOTE_H - 12}`}
                        fill="rgba(0,0,0,0.17)"
                      />
                      <polygon
                        points={`${NOTE_W - 12},${NOTE_H} ${NOTE_W},${NOTE_H - 12} ${NOTE_W},${NOTE_H}`}
                        fill="#E5E1D8"
                      />

                      {/* Large High-Contrast Bold City / Livestream Name */}
                      <text
                        x={9}
                        y={36}
                        fill={palette.inkHex}
                        fontSize="19.5"
                        fontWeight="900"
                        fontFamily="Inter, system-ui, -apple-system, sans-serif"
                        letterSpacing="-0.3"
                      >
                        {cityDisplay}
                      </text>

                      {/* Crisp Readable Date / Booking Status Line */}
                      <text
                        x={9}
                        y={56}
                        fill={palette.mutedInkHex}
                        fontSize="13.5"
                        fontWeight="800"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {subDisplay}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        </div>

        {/* Sleek Region Quick-Jump Bar tucked cleanly beneath the map */}
        <div className="px-2.5 py-2 bg-[#161512] border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {REGION_PRESETS.map((preset) => {
              const active = activeRegion === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleRegionClick(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap border-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#E2C59B] text-[#1A140C]'
                      : 'bg-transparent text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-white/45 hidden sm:inline">
            {zoom > 1 ? 'Drag to pan · Tap any note' : 'Tap any region or note'}
          </span>
        </div>
      </div>

      {/* Selected Sticky Note Book Me Sheet Card */}
      {selectedNote && (() => {
        const palette = STICKY_PALETTES[selectedNote.tone];
        return (
          <div
            className="rounded-[20px] p-4 sm:p-5 border shadow-[0_16px_36px_rgba(0,0,0,0.4)] animate-fadeIn"
            style={{
              backgroundColor: palette.paperHex,
              borderColor: palette.borderHex,
              color: palette.inkHex,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-extrabold uppercase tracking-[0.14em] opacity-80">
                  <span>{palette.label}</span>
                  <span>·</span>
                  <span>{selectedNote.serviceTag}</span>
                </div>
                <h4 className="text-lg sm:text-xl font-extrabold tracking-tight mt-1 leading-tight">
                  {selectedNote.city}
                </h4>
                <p className="text-xs sm:text-[13px] font-medium opacity-90 mt-1 leading-relaxed">
                  {selectedNote.noteDetails}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPinId(null)}
                aria-label="Close city sticky note"
                className="w-8 h-8 rounded-xl bg-black/10 hover:bg-black/18 flex items-center justify-center border-0 cursor-pointer shrink-0 transition-colors"
                style={{ color: palette.inkHex }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 pt-3 border-t border-black/12 flex flex-col gap-1.5 text-xs font-bold">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <span className="font-mono text-[11px] uppercase tracking-wider opacity-70 w-16 shrink-0">
                  Date
                </span>
                <span className="font-extrabold tabular-nums">{selectedNote.dateLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <span className="font-mono text-[11px] uppercase tracking-wider opacity-70 w-16 shrink-0">
                  Location
                </span>
                <span className="font-extrabold">{selectedNote.city}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 opacity-75 shrink-0" />
                <span className="font-mono text-[11px] uppercase tracking-wider opacity-70 w-16 shrink-0">
                  Time
                </span>
                <span className="font-extrabold tabular-nums">
                  {selectedNote.timeLabel || selectedNote.budgetOrStatus}
                </span>
              </div>
              {selectedNote.requestCount ? (
                <div className="flex items-center gap-2">
                  <Music2 className="w-3.5 h-3.5 opacity-75 shrink-0" />
                  <span className="font-mono text-[11px] uppercase tracking-wider opacity-70 w-16 shrink-0">
                    Votes
                  </span>
                  <span className="font-extrabold tabular-nums">
                    {selectedNote.requestCount} Fan{' '}
                    {selectedNote.requestCount === 1 ? 'Vote' : 'Votes'}
                  </span>
                </div>
              ) : null}
            </div>

            {selectedNote.bookings && selectedNote.bookings.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-black/12 pt-3">
                {selectedNote.bookings.map((stop) => (
                  <div
                    key={stop.id}
                    className="rounded-xl bg-white/70 border border-black/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{stop.title}</div>
                      <div className="text-[11px] opacity-80">
                        {formatBookingDateLong(stop.dateKey)}
                        {stop.timeLabel ? ` · ${stop.timeLabel}` : ''}
                      </div>
                      {stop.locationLabel && stop.locationLabel !== stop.cityLabel && (
                        <div className="text-[11px] font-semibold opacity-75 truncate">
                          {stop.locationLabel}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {stop.externalUrl && stop.status !== 'livestream' && (
                        <a
                          href={stop.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#141311] text-[#F3E99A] text-[11px] font-extrabold no-underline hover:bg-black inline-flex items-center gap-1"
                        >
                          <Ticket className="w-3 h-3" />
                          <span>{stop.externalLabel || 'Book Tickets'}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      )}
                      {onSelectDateKey && (
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            onSelectDateKey(stop.dateKey);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#141311] text-white text-[11px] font-bold border-0 cursor-pointer hover:opacity-90"
                        >
                          View Date
                        </button>
                      )}
                      {onAddBookingToCalendar && (
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            onAddBookingToCalendar(stop);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-black/12 text-current text-[11px] font-bold border-0 cursor-pointer hover:bg-black/20 inline-flex items-center gap-1"
                        >
                          <CalendarPlus className="w-3 h-3" />
                          Calendar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedNote.savedCards && selectedNote.savedCards.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-black/12 pt-3">
                {selectedNote.savedCards.map((card) => (
                  <div
                    key={card.id}
                    className="rounded-xl bg-white/70 border border-black/10 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-extrabold">{card.service}</span>
                      <span className="opacity-80">
                        {' '}
                        · {formatBookingDateLong(card.date)} ({card.refId})
                      </span>
                    </div>
                    {card.budget && <span className="font-mono font-bold">${card.budget}</span>}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {selectedNote.externalUrl && (
                <a
                  href={selectedNote.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex-1 sm:flex-none min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 no-underline transition-colors ${
                    selectedNote.tone === 'livestream'
                      ? 'bg-[#4C1D95] hover:bg-[#3B0764] text-white'
                      : 'bg-[#141311] hover:bg-black text-[#F3E99A]'
                  }`}
                >
                  {selectedNote.tone === 'livestream' ? (
                    <Tv className="w-3.5 h-3.5" />
                  ) : (
                    <Ticket className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {selectedNote.externalLabel ||
                      (selectedNote.tone === 'livestream' ? 'Watch Replay' : 'Book Tickets')}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              )}

              {selectedNote.dateKey && onSelectDateKey && (
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    onSelectDateKey(selectedNote.dateKey!);
                  }}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-xl bg-black/12 hover:bg-black/20 text-current text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer transition-colors"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>Jump to Calendar Date</span>
                </button>
              )}

              {selectedNote.tone !== 'livestream' && onBookCity && (
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('select');
                    onBookCity(selectedNote.shortCity, selectedNote.country);
                  }}
                  className="flex-1 sm:flex-none min-h-[44px] px-5 py-2.5 rounded-xl bg-[#141311] hover:bg-black text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 border-0 cursor-pointer transition-colors"
                >
                  <span>Book Me in {selectedNote.shortCity}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#E2C59B]" />
                </button>
              )}

              {selectedNote.tone !== 'livestream' && onRequestCityStop && (
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    onRequestCityStop(selectedNote.shortCity, selectedNote.country);
                  }}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-xl bg-black/10 hover:bg-black/18 text-current text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Request Stop</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Compact Concert Tour Merch Back-Print Roster (Vertical Date — Location · Time) */}
      <div className="pt-2 border-t border-white/10">
        <div className="flex items-center justify-between gap-2 pb-1.5">
          <span className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-[#E2C59B]">
            TheWclubbiggs · Tour Dates
          </span>
          <span className="text-[10.5px] font-mono uppercase tracking-[0.14em] text-white/45 tabular-nums">
            {filteredNotes.length} {filteredNotes.length === 1 ? 'stop' : 'stops'}
          </span>
        </div>

        {filteredNotes.length === 0 ? (
          <div className="py-3 text-center text-xs font-mono text-white/50">
            No dates match your filter.
          </div>
        ) : (
          <>
            <div className="flex flex-col divide-y divide-white/[0.08]">
              {(showAllTourDates ? filteredNotes : filteredNotes.slice(0, 6)).map((note) => {
                const isSelected = selectedPinId === note.id;
                const isLivestream = note.tone === 'livestream';

                const rawSavedTime = note.savedCards?.[0]?.time;
                const formattedSavedTime = (() => {
                  if (!rawSavedTime) return '';
                  const [hh, mm] = rawSavedTime.split(':').map(Number);
                  if (!Number.isFinite(hh)) return rawSavedTime;
                  const suffix = hh >= 12 ? 'PM' : 'AM';
                  const hr12 = hh % 12 || 12;
                  return `${hr12}:${String(mm || 0).padStart(2, '0')} ${suffix}`;
                })();

                const timeDisplay =
                  note.timeLabel ||
                  note.bookings?.[0]?.timeLabel ||
                  formattedSavedTime ||
                  (note.tone === 'request' ? 'TBA' : 'OPEN');

                const dateAccent = isLivestream
                  ? 'text-[#C084FC]'
                  : note.tone === 'confirmed'
                  ? 'text-[#4ADE80]'
                  : note.tone === 'request'
                  ? 'text-[#FB7185]'
                  : 'text-[#E2C59B]';

                return (
                  <button
                    key={`merch-${note.id}`}
                    type="button"
                    onClick={() => handleSelectNote(note, true)}
                    className={`w-full py-2 px-2 text-left flex items-baseline justify-between gap-2.5 border-0 cursor-pointer transition-colors rounded-md ${
                      isSelected
                        ? 'bg-white/[0.12] text-white'
                        : 'bg-transparent hover:bg-white/[0.06] text-white/90'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-mono font-bold uppercase tracking-wider shrink-0 w-[94px] sm:w-[108px] truncate tabular-nums ${dateAccent}`}
                    >
                      {note.dateLabel}
                    </span>

                    <span className="flex-1 min-w-0 text-xs sm:text-[13px] font-black uppercase tracking-[0.06em] truncate text-white">
                      {isLivestream
                        ? `LIVE · ${note.headline}`
                        : note.bookings?.[0]?.locationLabel &&
                          note.bookings[0].locationLabel !== note.city
                        ? note.bookings[0].locationLabel
                        : note.city}
                    </span>

                    <span className="flex items-center gap-1.5 shrink-0">
                      {!isLivestream && note.externalUrl && (
                        <span className="px-1.5 py-0.5 rounded bg-[#E2C59B]/20 border border-[#E2C59B]/40 text-[10px] font-mono font-bold uppercase tracking-wider text-[#F3E99A]">
                          Tickets
                        </span>
                      )}
                      <span className="text-[11px] font-mono font-semibold uppercase tracking-wide text-white/55 tabular-nums text-right">
                        {timeDisplay}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {filteredNotes.length > 6 && (
              <button
                type="button"
                onClick={() => {
                  playIpodSound('click');
                  setShowAllTourDates((prev) => !prev);
                }}
                className="mt-2 w-full py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#E2C59B] cursor-pointer transition-colors"
              >
                {showAllTourDates
                  ? 'Show Fewer Dates'
                  : `View All ${filteredNotes.length} Tour Dates`}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default WorldBookingMap;
