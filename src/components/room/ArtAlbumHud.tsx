/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { ArrowDown, BookOpen, ChevronLeft, ChevronRight, Crown, Eye, Maximize2 } from 'lucide-react';
import { BIGGS_ART_BOOK, type ArtBookChapter } from '../../room3d/museumCatalog';

interface ArtAlbumHudProps {
  /** Current 0-based plate index open in Biggs's hands */
  page: number;
  /** True when camera is locked square-on to the open 3D jumbo pages */
  closeView: boolean;
  /** Flips the 3D Jumbo Art Album to a specific plate */
  onTurn: (page: number) => void;
  /** Switches between Close Reading View (looking at pages) and Throne View (seeing Biggs on the King Throne) */
  onToggleView: () => void;
  /** Opens the full-screen collector book on the current plate (e.g. for 360° video or zoomed inspection) */
  onOpenFullBook: (plateIndex: number) => void;
  /** Reports free screen pixels above the bottom HUD on mobile portrait so the 3D page frames cleanly */
  onRoom?: (room: number | null) => void;
  /** Puts the Jumbo Art Album back on the royal lectern */
  onPutDown: () => void;
}

const CHAPTERS: { chapter: ArtBookChapter; short: string }[] = [
  { chapter: 'Executive & High-Stakes', short: 'Executive' },
  { chapter: 'Character & Figure Art', short: 'Characters' },
  { chapter: '3D Lookbook Renders', short: 'Lookbook' },
  { chapter: 'Marks & Logos', short: 'Marks' },
];

const SWIPE_PX = 36;

/**
 * Interactive bottom dock while Biggs sits on the King Jumbo Throne holding his
 * oversized Jumbo Art Album. Supports swiping/tapping pages in Close View AND
 * orbiting around Biggs on the throne while flipping live 3D spreads.
 */
export const ArtAlbumHud: React.FC<ArtAlbumHudProps> = ({
  page,
  closeView,
  onTurn,
  onToggleView,
  onOpenFullBook,
  onRoom,
  onPutDown,
}) => {
  const hudRef = useRef<HTMLElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const total = BIGGS_ART_BOOK.length;
  const clamped = Math.max(0, Math.min(total - 1, page));
  const piece = BIGGS_ART_BOOK[clamped];

  const isWide = typeof window !== 'undefined' ? window.innerWidth >= 780 : true;
  const spreadStep = closeView && isWide ? 2 : 1;

  const chapterStarts = useMemo(
    () =>
      CHAPTERS.map((entry) => ({
        ...entry,
        start: Math.max(0, BIGGS_ART_BOOK.findIndex((p) => p.chapter === entry.chapter)),
      })),
    []
  );

  const stepPage = (dir: -1 | 1) => {
    const next = Math.max(0, Math.min(total - 1, clamped + dir * spreadStep));
    if (next !== clamped) onTurn(next);
  };

  useEffect(() => {
    if (!onRoom) return;
    const el = hudRef.current;
    if (!el) return;
    const measure = () => {
      onRoom(closeView && window.innerWidth < 640 ? el.getBoundingClientRect().top : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      onRoom(null);
    };
  }, [closeView, onRoom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPage(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPage(-1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onPutDown();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const leftIdx = clamped - (clamped % 2);
  const rightIdx = leftIdx + 1 < total ? leftIdx + 1 : null;
  const spreadLabel =
    closeView && isWide && rightIdx !== null
      ? `Plates ${leftIdx + 1}–${rightIdx + 1} / ${total}`
      : `Plate ${clamped + 1} / ${total}`;

  return (
    <>
      {/* In Close Reading View, allow swiping or tapping left/right directly on the open 3D jumbo pages */}
      {closeView && (
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-14 bottom-40 z-20 touch-none pointer-events-auto"
          onPointerDown={(e) => {
            swipeStart.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const from = swipeStart.current;
            swipeStart.current = null;
            if (!from) return;
            const dx = e.clientX - from.x;
            const dy = e.clientY - from.y;
            if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
              stepPage(dx < 0 ? 1 : -1);
            } else if (Math.hypot(dx, dy) < 12) {
              stepPage(e.clientX < window.innerWidth * 0.36 ? -1 : 1);
            }
          }}
        />
      )}

      <section
        ref={hudRef}
        aria-label="Biggs Jumbo Art Album controls"
        className="pointer-events-auto relative z-30 w-full max-w-[490px] rounded-[18px] bg-[#081d1f] border-2 border-[#d8b15a]/80 text-[#f8f1e1] shadow-[0_12px_34px_rgba(0,0,0,0.48)] overflow-hidden"
      >
        {/* Top chapter strip */}
        <div className="px-2.5 pt-2 pb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[#d8b15a]/25">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#f3d27d] shrink-0 pr-1">
            <Crown className="w-3.5 h-3.5" />
            Jumbo Album
          </span>
          {chapterStarts.map((ch) => {
            const active = piece?.chapter === ch.chapter;
            return (
              <button
                key={ch.chapter}
                type="button"
                onClick={() => onTurn(ch.start)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#d8b15a] text-[#071b1d]'
                    : 'bg-[#0f3437] text-[#cfe5e3] hover:bg-[#16464a]'
                }`}
              >
                {ch.short}
              </button>
            );
          })}
        </div>

        {/* Center page flipper & live artwork caption */}
        <div className="px-2.5 py-2 flex items-center gap-2">
          <button
            type="button"
            disabled={clamped <= 0}
            onClick={() => stepPage(-1)}
            aria-label="Previous plate"
            className="w-10 h-10 rounded-xl bg-[#0f3538] hover:bg-[#16494d] active:scale-95 disabled:opacity-35 border border-[#d8b15a]/45 text-[#f4d482] flex items-center justify-center shrink-0 transition-transform cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#e5be62] tabular-nums">
              {spreadLabel}
            </p>
            <p className="text-[14px] font-extrabold leading-tight text-white truncate">
              {piece?.title ?? 'Biggs Jumbo Art Album'}
            </p>
          </div>

          <button
            type="button"
            disabled={clamped >= total - 1}
            onClick={() => stepPage(1)}
            aria-label="Next plate"
            className="w-10 h-10 rounded-xl bg-[#0f3538] hover:bg-[#16494d] active:scale-95 disabled:opacity-35 border border-[#d8b15a]/45 text-[#f4d482] flex items-center justify-center shrink-0 transition-transform cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Action row: Toggle Throne/Close View, Fullscreen Inspect, Put Down */}
        <div className="px-2.5 pb-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleView}
            className="flex-1 h-9 px-3 rounded-xl bg-[#d8b15a] hover:bg-[#e5c372] active:scale-[0.98] text-[#071b1d] text-[12px] font-black flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform cursor-pointer"
          >
            {closeView ? (
              <>
                <Crown className="w-3.5 h-3.5" />
                Throne View
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                Read Close
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenFullBook(clamped)}
            className="h-9 px-3 rounded-xl bg-[#113d40] hover:bg-[#185256] active:scale-[0.98] border border-[#d8b15a]/40 text-white text-[12px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-transform cursor-pointer"
          >
            {piece?.videoUrl ? <BookOpen className="w-3.5 h-3.5 text-[#f4d482]" /> : <Maximize2 className="w-3.5 h-3.5 text-[#f4d482]" />}
            {piece?.videoUrl ? 'Play 360°' : 'Full View'}
          </button>

          <button
            type="button"
            onClick={onPutDown}
            className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 active:scale-[0.98] text-white/95 text-[12px] font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-transform cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            Put Down
          </button>
        </div>
      </section>
    </>
  );
};
