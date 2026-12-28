/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { formatBookingDateLong, placeName, STICKY_PALETTES, stopLine, type StickyNotePin, type StickyNoteTone } from '../worldMapData';

interface GlobeSheetProps {
  /** Which one Biggs is at: the globe, or the tour map on his wall */
  on: 'globe' | 'map';
  /** Every place on it, soonest dates first */
  places: StickyNotePin[];
  /** Empty for the whole map, with no city picked */
  placeId: string | null;
  onPick: (id: string) => void;
  /** Dragged across it, in pixels */
  onSpin: (dx: number, dy: number) => void;
  /** Pinched or scrolled: closer in above 1 */
  onZoom?: (factor: number) => void;
  /** Tapped at that spot on the screen, which might be on a pin */
  onTap: (x: number, y: number) => void;
  /** Pixels of the screen above this on a phone, for the globe or the map to fill */
  onRoom: (room: number | null) => void;
  /** Biggs gets his folder out, with this place filled in, or none yet. Left out where nothing can be booked */
  onBook?: (place: StickyNotePin | null) => void;
  /** That day's note from the calendar */
  onShowDate?: (dateKey: string) => void;
  onClose: () => void;
}

const HEAD = { fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" };

/** Under the tour globe or the tour map: the city it's on, what's on there, and how to book it. The globe or the map itself is behind this. */
export const GlobeSheet: React.FC<GlobeSheetProps> = ({ on, places, placeId, onPick, onSpin, onZoom, onTap, onRoom, onBook, onShowDate, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; far: number } | null>(null);
  /** A second finger, for pinching */
  const pinch = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const measure = () => onRoom(window.innerWidth < 640 ? sheet.getBoundingClientRect().top : null);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(sheet);
    window.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [onRoom]);

  // Picked on the globe, it comes into sight in the list too
  useEffect(() => {
    const list = listRef.current;
    const chip = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list && chip) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2 });
  }, [placeId, places]);

  const place = places.find((p) => p.id === placeId) ?? (on === 'globe' ? places[0] : undefined);
  const withDates = places.filter((p) => p.dateKey && p.tone !== 'livestream').length;
  const dates = [...(place?.bookings ?? [])].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const live = place?.tone === 'livestream';
  const songs = place?.requestedSongs ?? [];

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center sm:justify-end sm:p-4">
      {/* Over the globe or the map: drag to turn it or move it, pinch to go closer, or tap a pin */}
      <div
        aria-hidden="true"
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if (drag.current && (pinch.current || !onZoom)) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          const at = { id: e.pointerId, x: e.clientX, y: e.clientY };
          if (!drag.current) drag.current = { ...at, far: 0 };
          else {
            pinch.current = at;
            drag.current.far = 99; // it isn't a tap any more
          }
        }}
        onPointerMove={(e) => {
          const one = drag.current;
          const two = pinch.current;
          const moved = one?.id === e.pointerId ? one : two?.id === e.pointerId ? two : null;
          if (!one || !moved) return;
          const wasApart = two && Math.hypot(one.x - two.x, one.y - two.y);
          const [dx, dy] = [e.clientX - moved.x, e.clientY - moved.y];
          moved.x = e.clientX;
          moved.y = e.clientY;
          if (two && wasApart) {
            onZoom?.(Math.hypot(one.x - two.x, one.y - two.y) / Math.max(1, wasApart));
            onSpin(dx / 2, dy / 2);
            return;
          }
          one.far += Math.hypot(dx, dy);
          if (one.far > 6) onSpin(dx, dy);
        }}
        onPointerUp={(e) => {
          const from = drag.current;
          if (!from) return;
          if (pinch.current) {
            // The finger that's left carries on dragging
            if (from.id === e.pointerId) drag.current = { ...pinch.current, far: 99 };
            pinch.current = null;
            return;
          }
          if (from.id !== e.pointerId) return;
          drag.current = null;
          if (from.far <= 6) onTap(e.clientX, e.clientY);
        }}
        onPointerCancel={() => {
          drag.current = pinch.current = null;
        }}
        onWheel={(e) => onZoom?.(Math.exp(-e.deltaY * 0.0015))}
      />
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={on === 'map' ? 'Tour map' : 'Tour globe'}
        className="relative w-full sm:max-w-md max-h-[54dvh] sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#0C3A3D] text-white border-t-4 sm:border-4 border-[#D9AB4E] shadow-[0_-14px_40px_rgba(0,0,0,0.4)]"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 pl-5 pr-3 pt-3">
          <div className="min-w-0 pt-1.5" aria-live="polite">
            <h2 className="text-[22px] leading-tight font-extrabold break-words" style={HEAD}>
              {place ? placeName(place) : on === 'map' ? 'Tour map' : 'Tour globe'}
            </h2>
            {place && <p className="mt-1 text-[15px] leading-snug font-semibold text-[#F4D482]">{stopLine(place)}</p>}
            {!place && places.length > 0 && (
              <p className="mt-1 text-[15px] leading-snug font-semibold text-[#F4D482]">
                {places.length} {places.length === 1 ? 'city' : 'cities'}
                {withDates ? `, ${withDates} with a date` : ''}. Tap one to go in on it.
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={on === 'map' ? 'Leave the map' : 'Leave the globe'}
            className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {place && (
          <div className="min-h-0 overflow-y-auto overscroll-y-contain px-5 pt-2">
            {dates.length > 0 ? (
              <ul className="divide-y divide-white/15">
                {dates.slice(0, 6).map((stop) => (
                  <li key={stop.id} className="py-2 first:pt-0">
                    <p className="text-[15px] font-bold leading-snug">{stop.title}</p>
                    <p className="text-sm leading-snug text-white/80">
                      {formatBookingDateLong(stop.dateKey)}
                      {stop.timeLabel ? `, ${stop.timeLabel}` : ''}
                    </p>
                    {stop.description && stop.description !== stop.title && dates.length === 1 && <p className="mt-1 text-sm leading-snug text-white/80">{stop.description}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <p className="text-[15px] font-bold leading-snug">{place.headline}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-white/80">{place.noteDetails}</p>
              </>
            )}
            {songs.length > 0 && dates.length > 0 && <p className="pb-1 text-sm leading-snug text-white/80">Fans asked for {songs.slice(0, 3).join(', ')}</p>}
          </div>
        )}

        {place && (
          <div className="shrink-0 px-5 pt-3 flex flex-wrap gap-2">
            {onBook && !live && (
              <button
                type="button"
                onClick={() => onBook(place)}
                className="flex-1 min-w-[150px] min-h-[48px] px-4 rounded-xl bg-[#F4D482] hover:bg-[#FFE3A0] text-[#0C3A3D] text-[15px] font-extrabold cursor-pointer active:scale-[0.99] transition-transform"
              >
                Book {place.shortCity}
              </button>
            )}
            {onShowDate && place.dateKey && !live && (
              <button
                type="button"
                onClick={() => onShowDate(place.dateKey!)}
                className="flex-1 min-w-[120px] min-h-[48px] px-4 rounded-xl border-2 border-white/40 hover:bg-white/10 text-[15px] font-bold cursor-pointer"
              >
                See the date
              </button>
            )}
            {place.externalUrl && (
              <a
                href={place.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[120px] min-h-[48px] px-4 rounded-xl border-2 border-white/40 hover:bg-white/10 text-[15px] font-bold inline-flex items-center justify-center gap-2"
              >
                {live ? 'Watch the replay' : place.externalLabel || 'Get tickets'}
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        {!place && onBook && (
          <div className="shrink-0 px-5 pt-3 flex">
            <button
              type="button"
              onClick={() => onBook(null)}
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#F4D482] hover:bg-[#FFE3A0] text-[#0C3A3D] text-[15px] font-extrabold cursor-pointer active:scale-[0.99] transition-transform"
            >
              Book your city
            </button>
          </div>
        )}

        <div
          ref={listRef}
          role="group"
          aria-label={on === 'map' ? 'Cities on the map' : 'Places on the globe'}
          className="relative shrink-0 mt-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] flex gap-2 overflow-x-auto no-scrollbar"
        >
          {on === 'map' && place && (
            <button
              type="button"
              onClick={() => onPick('')}
              className="min-h-[52px] px-3.5 rounded-lg shrink-0 text-sm font-bold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              Whole map
            </button>
          )}
          {places.map((p) => {
            const on = p.id === place?.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => onPick(p.id)}
                className={`min-h-[52px] max-w-[220px] px-3.5 rounded-lg shrink-0 text-left cursor-pointer ${on ? 'bg-white text-[#0C3A3D]' : 'bg-white/10 hover:bg-white/20 text-white'}`}
              >
                <span className="flex items-center gap-2 text-sm font-bold leading-tight">
                  <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: STICKY_PALETTES[p.tone as StickyNoteTone].borderHex }} />
                  <span className="truncate">{placeName(p)}</span>
                </span>
                <span className={`block mt-0.5 truncate text-[13px] leading-tight ${on ? 'text-[#0C3A3D]/80' : 'text-white/75'}`}>{stopLine(p)}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
