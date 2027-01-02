/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { BIGGS_ART_BOOK, type ArtBookChapter, type ArtBookPiece } from '../room3d/museumCatalog';

interface ArtPhotoBookProps {
  onClose: () => void;
  onTurn?: () => void;
  /** Optional 0-based plate index in BIGGS_ART_BOOK to open directly on */
  initialPlateIndex?: number;
}

type BookPage =
  | { kind: 'cover' }
  | { kind: 'contents' }
  | { kind: 'plate'; piece: ArtBookPiece; plateNumber: number };

const SPREAD_MIN_WIDTH = 780;

const CHAPTERS: ArtBookChapter[] = [
  'Executive & High-Stakes',
  'Character & Figure Art',
  '3D Lookbook Renders',
  'Marks & Logos',
];

/**
 * Interactive collector-edition hardcover Biggs Art Photo Book.
 * Houses all cartoon, 3D character, and illustrated Biggs works separately
 * from the real-life (IRL) artist photography hanging on the 2F Museum walls.
 */
export function ArtPhotoBook({ onClose, onTurn, initialPlateIndex }: ArtPhotoBookProps) {
  const [viewportW, setViewportW] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );
  const spread = viewportW >= SPREAD_MIN_WIDTH;

  const pages = useMemo<BookPage[]>(() => {
    const list: BookPage[] = [{ kind: 'cover' }, { kind: 'contents' }];
    BIGGS_ART_BOOK.forEach((piece, idx) => {
      list.push({ kind: 'plate', piece, plateNumber: idx + 1 });
    });
    return list;
  }, []);

  const chapterIndex = useMemo(() => {
    return CHAPTERS.map((chapter) => {
      const idx = pages.findIndex((p) => p.kind === 'plate' && p.piece.chapter === chapter);
      const count = BIGGS_ART_BOOK.filter((p) => p.chapter === chapter).length;
      return { chapter, pageIndex: idx >= 0 ? idx : 2, count };
    });
  }, [pages]);

  /**
   * Current page index (0 = closed hardcover cover).
   * In spread mode, index 0 shows cover alone; odd indices (1, 3, 5...) are left pages paired with index + 1 on the right.
   */
  const [pageIdx, setPageIdx] = useState(() => {
    if (typeof initialPlateIndex !== 'number') return 0;
    const raw = Math.max(0, Math.min(BIGGS_ART_BOOK.length - 1, initialPlateIndex)) + 2;
    if (spread) return raw % 2 === 1 ? raw : raw - 1;
    return raw;
  });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const normalizeIndex = useCallback(
    (raw: number) => {
      const clamped = Math.max(0, Math.min(pages.length - 1, raw));
      if (!spread || clamped === 0) return clamped;
      return clamped % 2 === 1 ? clamped : clamped - 1;
    },
    [pages.length, spread]
  );

  useEffect(() => {
    setPageIdx((prev) => normalizeIndex(prev));
  }, [normalizeIndex]);

  const jumpTo = useCallback(
    (target: number) => {
      const next = normalizeIndex(target);
      setPageIdx((prev) => {
        if (prev !== next) onTurn?.();
        return next;
      });
    },
    [normalizeIndex, onTurn]
  );

  const step = useCallback(
    (dir: -1 | 1) => {
      setPageIdx((prev) => {
        let next: number;
        if (spread) {
          if (prev === 0) next = dir > 0 ? 1 : 0;
          else if (dir < 0 && prev <= 1) next = 0;
          else next = normalizeIndex(prev + dir * 2);
        } else {
          next = Math.max(0, Math.min(pages.length - 1, prev + dir));
        }
        if (next !== prev) onTurn?.();
        return next;
      });
    },
    [spread, pages.length, normalizeIndex, onTurn]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, step]);

  // Keep active plate thumbnail centered in bottom scrubber
  const activePlateOffset = pageIdx >= 2 ? pageIdx - 2 : -1;
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || activePlateOffset < 0) return;
    const thumb = strip.children[activePlateOffset] as HTMLElement | undefined;
    if (!thumb) return;
    const row = strip.getBoundingClientRect();
    const box = thumb.getBoundingClientRect();
    strip.scrollLeft += box.left + box.width / 2 - (row.left + row.width / 2);
  }, [activePlateOffset]);

  const leftPage = pages[pageIdx] ?? pages[0];
  const rightPage = spread && pageIdx > 0 ? pages[pageIdx + 1] ?? null : null;
  const canPrev = pageIdx > 0;
  const canNext = spread
    ? pageIdx === 0
      ? pages.length > 1
      : pageIdx + 2 < pages.length
    : pageIdx + 1 < pages.length;

  const coverTrio = useMemo(
    () => [BIGGS_ART_BOOK[0], BIGGS_ART_BOOK[1], BIGGS_ART_BOOK[8]].filter(Boolean),
    []
  );

  const renderPage = (page: BookPage | null, side: 'single' | 'left' | 'right') => {
    if (!page) {
      return (
        <div className="relative w-full h-full bg-[#0C181A] flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-0.5 bg-[#D8B15A]/60 mb-4" />
          <p className="text-[11px] font-bold tracking-[0.26em] uppercase text-[#D8B15A]">
            End of Edition
          </p>
          <p className="mt-2 text-lg font-extrabold tracking-tight text-white">
            The W Club Art Collection
          </p>
          <p className="mt-2 text-xs text-[#9BBEC1] max-w-[220px]">
            All {BIGGS_ART_BOOK.length} cartoon &amp; 3D Biggs character works.
          </p>
          <button
            type="button"
            onClick={() => jumpTo(0)}
            className="mt-6 min-h-[40px] px-4 rounded-xl bg-[#D8B15A] hover:bg-[#E6C574] text-[#07191C] text-xs font-extrabold cursor-pointer"
          >
            Back to Cover
          </button>
        </div>
      );
    }

    if (page.kind === 'cover') {
      return (
        <div className="relative w-full h-full bg-[#071315] text-white flex flex-col justify-between p-6 sm:p-8 border border-[#D8B15A]/55 overflow-hidden">
          {/* Gold inner folio border */}
          <div className="pointer-events-none absolute inset-3 border border-[#D8B15A]/35 rounded-lg" />
          {/* Spine accent */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-[#D8B15A]/85" />

          <div className="relative z-10 pl-3 flex items-center justify-between gap-2 text-[10px] font-bold tracking-[0.24em] uppercase text-[#D8B15A]">
            <span>The W Club Edition</span>
            <span>{BIGGS_ART_BOOK.length} Plates</span>
          </div>

          <div className="relative z-10 pl-3 my-auto py-4">
            <p className="text-[11px] font-bold tracking-[0.26em] uppercase text-[#9DC4C7]">
              Illustrated &amp; 3D Character Archive
            </p>
            <h1 className="mt-2 text-3xl sm:text-5xl font-black tracking-tight leading-[0.92] text-[#F6DFA2]">
              BIGGS
              <span className="block text-white mt-1">ART PHOTO BOOK</span>
            </h1>

            {/* Cover plate triptych */}
            <div className="mt-6 grid grid-cols-3 gap-2.5">
              {coverTrio.map((art) => (
                <div
                  key={art.item}
                  className="aspect-[3/4] rounded-md overflow-hidden border border-[#D8B15A]/45 bg-[#040B0C]"
                >
                  <img
                    src={art.url}
                    alt={art.title}
                    draggable={false}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 pl-3 flex items-center justify-between gap-3 pt-3 border-t border-white/12">
            <span className="text-[11px] text-[#B7D6D8]">
              Cartoon &amp; 3D Art · Separate from IRL Museum
            </span>
            <button
              type="button"
              onClick={() => step(1)}
              className="min-h-[40px] px-4 rounded-xl bg-[#D8B15A] hover:bg-[#E7C677] active:scale-95 text-[#07191C] text-xs font-extrabold whitespace-nowrap cursor-pointer transition-transform"
            >
              Open Book →
            </button>
          </div>
        </div>
      );
    }

    if (page.kind === 'contents') {
      return (
        <div className="relative w-full h-full bg-[#F5F1E6] text-[#111517] flex flex-col justify-between p-6 sm:p-8 overflow-y-auto">
          <div>
            <div className="flex items-center justify-between border-b-2 border-[#111517] pb-3">
              <div>
                <p className="text-[10px] font-bold tracking-[0.22em] uppercase text-[#6B5624]">
                  Table of Contents
                </p>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight uppercase mt-0.5">
                  Biggs Art Book
                </h2>
              </div>
              <span className="text-xs font-extrabold tabular-nums px-2.5 py-1 rounded bg-[#111517] text-[#F4D482]">
                {BIGGS_ART_BOOK.length} Works
              </span>
            </div>

            <p className="mt-3 text-xs text-[#444A4D] leading-relaxed">
              Every cartoon illustration, 3D figure render, and W Club artwork collected in one
              hardcover volume, kept separate from Biggs&apos;s real-life photography on the museum
              walls.
            </p>

            <ol className="mt-5 divide-y divide-[#111517]/15">
              {chapterIndex.map((entry, idx) => (
                <li key={entry.chapter}>
                  <button
                    type="button"
                    onClick={() => jumpTo(entry.pageIndex)}
                    className="w-full py-3.5 px-2 flex items-center justify-between gap-3 text-left hover:bg-[#111517] hover:text-white rounded-lg transition-colors cursor-pointer group"
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="text-xs font-black tabular-nums text-[#8B6B24] group-hover:text-[#F4D482]">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                          {entry.chapter}
                        </div>
                        <div className="text-[11px] opacity-65">{entry.count} plates</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold tabular-nums shrink-0 opacity-75">
                      p. {entry.pageIndex}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="pt-3 border-t border-[#111517]/15 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-[#555B5E]">
            <span>The W Club Archive</span>
            <span>Page 01</span>
          </div>
        </div>
      );
    }

    // Art plate page
    const { piece, plateNumber } = page;
    return (
      <div className="relative w-full h-full bg-[#0A1618] text-white flex flex-col p-4 sm:p-6 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#D8B15A] truncate">
            {piece.chapter}
          </span>
          <span className="text-[10px] font-bold tabular-nums text-[#9BBEC1] shrink-0">
            PLATE {String(plateNumber).padStart(2, '0')} / {BIGGS_ART_BOOK.length}
          </span>
        </div>

        <div className="relative flex-1 min-h-0 my-3 flex items-center justify-center rounded-xl bg-[#040B0D] border border-white/10 p-2 sm:p-3 overflow-hidden">
          {piece.videoUrl ? (
            <video
              key={piece.item}
              src={piece.videoUrl}
              poster={piece.url}
              controls
              loop
              playsInline
              preload="metadata"
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-md bg-black"
            />
          ) : (
            <img
              key={piece.item}
              src={piece.url}
              alt={piece.title}
              draggable={false}
              decoding="async"
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-md"
            />
          )}
        </div>

        <div className="shrink-0 flex items-end justify-between gap-2 pt-2 border-t border-white/10">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
              {piece.title}
            </h3>
            <p className="text-[11px] text-[#9BBEC1] truncate">{piece.note}</p>
          </div>
          <span className="text-[11px] font-bold tabular-nums text-white/55 shrink-0">
            {side === 'left' ? `p. ${plateNumber + 1}` : `p. ${plateNumber + 1}`}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      data-villa-panel="true"
      className="fixed inset-0 z-50 flex flex-col bg-[#040D0F]/92 text-white select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        swipeStartRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        if (!start) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          step(dx < 0 ? 1 : -1);
        }
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#07191C]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#113A3F] border border-[#D8B15A]/45 text-[#F4D482] flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold tracking-tight text-white truncate">
              Biggs Art Photo Book
            </h2>
            <p className="text-[11px] text-[#9BBEC1] truncate tabular-nums">
              {pageIdx === 0
                ? `Hardcover Edition · ${BIGGS_ART_BOOK.length} Cartoon & 3D Works`
                : spread && rightPage
                ? `Pages ${pageIdx}–${pageIdx + 1} of ${pages.length - 1}`
                : `Page ${pageIdx} of ${pages.length - 1}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {pageIdx > 0 && (
            <button
              type="button"
              onClick={() => jumpTo(1)}
              className="hidden sm:inline-flex items-center min-h-[36px] px-3 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-bold text-[#F4D482] cursor-pointer"
            >
              Contents
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Biggs Art Photo Book"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/18 active:scale-95 text-white flex items-center justify-center cursor-pointer transition-transform"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Open Hardcover Book Viewport */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-14 py-4 overflow-hidden">
        {/* Previous Page Button */}
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={!canPrev}
          aria-label="Previous page"
          className={`absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition-all ${
            canPrev
              ? 'bg-[#07191C] hover:bg-[#113A3F] border-[#D8B15A]/50 text-white cursor-pointer active:scale-95'
              : 'bg-black/30 border-white/10 text-white/25 cursor-not-allowed'
          }`}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Book Shell */}
        <div
          className={`relative h-full max-h-[680px] rounded-2xl overflow-hidden border border-[#D8B15A]/45 shadow-[0_24px_72px_rgba(0,0,0,0.75)] flex ${
            spread && pageIdx > 0 ? 'w-full max-w-[1040px]' : 'w-full max-w-[500px]'
          }`}
        >
          {spread && pageIdx > 0 ? (
            <>
              <div className="w-1/2 h-full relative">{renderPage(leftPage, 'left')}</div>
              {/* Center spine crease */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-6 z-10 bg-gradient-to-r from-black/35 via-black/55 to-black/35 opacity-60"
              />
              <div className="w-1/2 h-full relative border-l border-white/10">
                {renderPage(rightPage, 'right')}
              </div>
            </>
          ) : (
            <div className="w-full h-full relative">{renderPage(leftPage, 'single')}</div>
          )}
        </div>

        {/* Next Page Button */}
        <button
          type="button"
          onClick={() => step(1)}
          disabled={!canNext}
          aria-label="Next page"
          className={`absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center transition-all ${
            canNext
              ? 'bg-[#07191C] hover:bg-[#113A3F] border-[#D8B15A]/50 text-white cursor-pointer active:scale-95'
              : 'bg-black/30 border-white/10 text-white/25 cursor-not-allowed'
          }`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Plate Scrubber */}
      <footer className="shrink-0 px-4 py-2.5 border-t border-white/10 bg-[#07191C] pb-[max(0.625rem,env(safe-area-inset-bottom,0px))]">
        <div ref={stripRef} className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {BIGGS_ART_BOOK.map((art, i) => {
            const platePage = i + 2;
            const isActive =
              pageIdx === platePage || (spread && pageIdx > 0 && pageIdx + 1 === platePage);
            return (
              <button
                key={art.item}
                type="button"
                onClick={() => jumpTo(platePage)}
                aria-label={art.title}
                title={art.title}
                className={`relative shrink-0 w-10 h-12 rounded-md overflow-hidden border-2 transition-transform active:scale-95 cursor-pointer ${
                  isActive
                    ? 'border-[#D8B15A] opacity-100'
                    : 'border-white/15 opacity-60 hover:opacity-100'
                }`}
              >
                <img
                  src={art.url}
                  alt={art.title}
                  loading="lazy"
                  draggable={false}
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
