/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { formatBookingDateLong, placeName, STICKY_PALETTES, stopLine, type StickyNotePin, type StickyNoteTone } from '../worldMapData';

interface GlobeSheetProps {
  /** Every place on the globe, soonest dates first */
  places: StickyNotePin[];
  placeId: string | null;
  onPick: (id: string) => void;
  /** Dragged across the globe, in pixels */
  onSpin: (dx: number, dy: number) => void;
  /** Tapped at that spot on the screen, which might be on a pin */
  onTap: (x: number, y: number) => void;
  /** Pixels of the screen above this on a phone, for the globe to fill */
  onRoom: (room: number | null) => void;
  /** Biggs gets his folder out, with this place filled in. Left out where nothing can be booked */
  onBook?: (place: StickyNotePin) => void;
  /** That day's note from the calendar */
  onShowDate?: (dateKey: string) => void;
  onClose: () => void;
}

const HEAD = { fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" };

/** Under the tour globe: where it's turned to, what's on there, and how to book it. The globe itself is behind this. */
export const GlobeSheet: React.FC<GlobeSheetProps> = ({ places, placeId, onPick, onSpin, onTap, onRoom, onBook, onShowDate, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; far: number } | null>(null);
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

  const place = places.find((p) => p.id === placeId) ?? places[0];
  const dates = [...(place?.bookings ?? [])].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const live = place?.tone === 'livestream';
  const songs = place?.requestedSongs ?? [];

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center sm:justify-end sm:p-4">
      {/* Over the globe: drag to turn it, or tap a pin */}
      <div
        aria-hidden="true"
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          if (drag.current) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from || from.id !== e.pointerId) return;
          const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
          from.x = e.clientX;
          from.y = e.clientY;
          from.far += Math.hypot(dx, dy);
          if (from.far > 6) onSpin(dx, dy);
        }}
        onPointerUp={(e) => {
          const from = drag.current;
          if (!from || from.id !== e.pointerId) return;
          drag.current = null;
          if (from.far <= 6) onTap(e.clientX, e.clientY);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Tour globe"
        className="relative w-full sm:max-w-md max-h-[54dvh] sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#0C3A3D] text-white border-t-4 sm:border-4 border-[#D9AB4E] shadow-[0_-14px_40px_rgba(0,0,0,0.4)]"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 pl-5 pr-3 pt-3">
          <div className="min-w-0 pt-1.5" aria-live="polite">
            <h2 className="text-[22px] leading-tight font-extrabold break-words" style={HEAD}>
              {place ? placeName(place) : 'Tour globe'}
            </h2>
            {place && <p className="mt-1 text-[15px] leading-snug font-semibold text-[#F4D482]">{stopLine(place)}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Leave the globe"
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

        <div
          ref={listRef}
          role="group"
          aria-label="Places on the globe"
          className="relative shrink-0 mt-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] flex gap-2 overflow-x-auto no-scrollbar"
        >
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
