/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Moon, Sun, X } from 'lucide-react';
import { CITY_PLACES } from '../../room3d/city/places';
import { useRoomAbove } from './useRoomAbove';

interface CitySheetProps {
  /** Which of the city's places it's on */
  placeId: string;
  onPick: (id: string) => void;
  /** After dark, with the lights on */
  night: boolean;
  onNight: (night: boolean) => void;
  /** Dragged across the city, in pixels */
  onTurn: (dx: number, dy: number) => void;
  /** Pinched or scrolled: closer in above 1 */
  onZoom: (factor: number) => void;
  /** Pixels of the screen above this */
  onRoom: (room: number | null) => void;
  onClose: () => void;
}

const HEAD = { fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" };

/** Under the view from the telescope on the roof: what it's on, and everywhere else in Nashville it can go. The city itself is behind this. */
export const CitySheet: React.FC<CitySheetProps> = ({ placeId, onPick, night, onNight, onTurn, onZoom, onRoom, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  useRoomAbove(sheetRef, onRoom, true);

  // However it was picked, it comes into sight in the list
  useEffect(() => {
    const list = listRef.current;
    const chip = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list && chip) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
  }, [placeId]);

  const index = Math.max(0, CITY_PLACES.findIndex((p) => p.id === placeId));
  const place = CITY_PLACES[index];
  const step = (by: number) => onPick(CITY_PLACES[(index + by + CITY_PLACES.length) % CITY_PLACES.length].id);
  const floating =
    'pointer-events-auto h-12 min-w-12 rounded-full bg-[#0C3A3D]/90 hover:bg-[#0C3A3D] border border-white/25 text-white flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.35)] active:scale-95 transition-transform cursor-pointer';

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:justify-center sm:p-4">
      {/* Over the city: drag to look round, pinch to go closer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          if (fingers.current.size < 2) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          const moved = fingers.current.get(e.pointerId);
          if (!moved) return;
          const apart = () => {
            const [a, b] = [...fingers.current.values()];
            return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
          };
          const before = apart();
          const [dx, dy] = [e.clientX - moved.x, e.clientY - moved.y];
          moved.x = e.clientX;
          moved.y = e.clientY;
          if (before) onZoom(apart() / Math.max(1, before));
          onTurn(before ? dx / 2 : dx, before ? dy / 2 : dy);
        }}
        onPointerUp={(e) => fingers.current.delete(e.pointerId)}
        onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
        onWheel={(e) => onZoom(Math.exp(-e.deltaY * 0.0015))}
      />
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Nashville from the roof"
        className="relative w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl bg-[#0C3A3D] text-white border-t-4 sm:border-4 border-[#D9AB4E] shadow-[0_-14px_40px_rgba(0,0,0,0.4)]"
      >
        <div className="pointer-events-none absolute bottom-full inset-x-3 mb-4 flex items-center gap-2">
          <button type="button" onClick={() => step(-1)} aria-label="The place before" className={floating}>
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="The next place" className={floating}>
            <ChevronRight className="w-6 h-6" />
          </button>
          <button type="button" onClick={() => onNight(!night)} className={`${floating} ml-auto px-4 text-sm font-bold`}>
            {night ? <Sun className="w-5 h-5 text-[#F4D482]" /> : <Moon className="w-5 h-5 text-[#F4D482]" />}
            {night ? 'Daytime' : 'At night'}
          </button>
        </div>
        <header className="flex items-start gap-3 pl-5 pr-3 pt-3">
          <h2 className="min-w-0 flex-1 pt-2 text-[22px] leading-tight font-extrabold break-words" style={HEAD} aria-live="polite">
            {place.name}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Back to the house"
            className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>
        {/* Room for two lines, so the panel's the same height wherever it goes */}
        <p className="px-5 mt-0.5 min-h-[42px] text-[15px] leading-[21px] text-white/85">{place.note}</p>
        <div
          ref={listRef}
          role="group"
          aria-label="Places in Nashville"
          className="relative mt-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] flex gap-2 overflow-x-auto no-scrollbar"
        >
          {CITY_PLACES.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === place.id}
              onClick={() => onPick(id)}
              className={`min-h-[46px] px-4 rounded-full shrink-0 text-sm font-bold whitespace-nowrap cursor-pointer ${
                id === place.id ? 'bg-[#F4D482] text-[#0C3A3D]' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
