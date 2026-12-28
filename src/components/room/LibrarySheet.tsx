/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import { ShopCheckoutButton } from '../../dressup/components/ShopCheckoutButton';
import { splitTitle } from '../../room3d/buildLibrary';
import type { ShopCourse } from '../../services/shopifyShop';

interface LibrarySheetProps {
  /** Newest first, as they stand on the shelf */
  courses: ShopCourse[];
  index: number;
  /** How many pages the one in his hands has, or null until he's got it open */
  pages: number | null;
  page: number;
  onTurn: (page: number) => void;
  /** Pixels of the screen above this on a phone, for the page to fill */
  onRoom: (room: number | null) => void;
  onPick: (index: number) => void;
  onClose: () => void;
}

const HEAD = { fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" };
const SWIPE = 36;

/**
 * Under the course Biggs is holding: its name, its pages and the way to buy it. The words themselves are on the book in
 * his hands, and the same words open out here as plain text for anyone who'd rather have them that way.
 */
export const LibrarySheet: React.FC<LibrarySheetProps> = ({ courses, index, pages, page, onTurn, onRoom, onPick, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const [asText, setAsText] = useState(false);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  const at = Math.min(index, courses.length - 1);
  useEffect(() => setAsText(false), [at]);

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

  const course = courses[at];
  const variant = course?.variants.find((v) => v.available) ?? course?.variants[0];
  const [big, small] = splitTitle(course?.title ?? '');
  const last = (pages ?? 1) - 1;
  const turn = (by: -1 | 1) => {
    if (pages === null) return;
    const to = Math.max(0, Math.min(last, page + by));
    if (to !== page) onTurn(to);
  };
  const arrow =
    'min-h-[48px] min-w-[48px] px-3 rounded-lg inline-flex items-center justify-center gap-1 text-[15px] font-bold bg-[#E6DAC0] text-[#0C3A3D] active:bg-[#D6C59E] disabled:opacity-40 disabled:cursor-default cursor-pointer';

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center sm:justify-end sm:p-4"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') turn(1);
        else if (e.key === 'ArrowLeft') turn(-1);
      }}
    >
      {/* Over the book: swipe it, or tap either side of it, to turn the page */}
      <div
        aria-hidden="true"
        className="absolute inset-0 touch-none"
        onPointerDown={(e) => {
          press.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const from = press.current;
          press.current = null;
          if (!from) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(e.clientY - from.y)) turn(dx < 0 ? 1 : -1);
          else if (Math.hypot(dx, e.clientY - from.y) < 10) turn(e.clientX < window.innerWidth * 0.35 ? -1 : 1);
        }}
      />
      <section
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Library"
        className="relative w-full sm:max-w-md max-h-[78dvh] sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#F6EEDB] text-[#1B1815] border-t-4 sm:border-4 border-[#7A4C2B] shadow-[0_-14px_40px_rgba(0,0,0,0.4)]"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 pl-5 pr-3 pt-3 pb-1">
          <div className="min-w-0 pt-1.5">
            <h2 className="text-[19px] leading-tight font-extrabold text-[#0C3A3D]" style={HEAD}>
              {course ? big : 'Library'}
            </h2>
            {small && <p className="mt-0.5 text-[13px] leading-snug font-semibold text-[#5B4B33]">{small}</p>}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close the library"
            className="w-11 h-11 rounded-full bg-[#0F4F4A] text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {courses.length > 1 && (
          <div className="shrink-0 px-5 pt-2 pb-1 flex gap-2 overflow-x-auto no-scrollbar">
            {courses.map((c, i) => (
              <button
                key={c.itemId}
                type="button"
                aria-pressed={i === at}
                onClick={() => onPick(i)}
                className={`min-h-[44px] max-w-[210px] px-3.5 rounded-lg text-left text-[13px] leading-tight font-bold shrink-0 cursor-pointer ${
                  i === at ? 'bg-[#0F4F4A] text-white' : 'bg-[#E6DAC0] text-[#3B3226] hover:bg-[#DCCDAE]'
                }`}
              >
                <span className="line-clamp-2">{splitTitle(c.title)[0]}</span>
              </button>
            ))}
          </div>
        )}

        {course && variant ? (
          <>
            <div className="shrink-0 px-5 pt-2 flex items-center justify-between gap-2">
              <button type="button" onClick={() => turn(-1)} disabled={pages === null || page === 0} aria-label="Page back" className={arrow}>
                <ChevronLeft className="w-5 h-5" />
              </button>
              <p aria-live="polite" className="text-[15px] font-semibold text-[#3B3226] tabular-nums text-center">
                {pages === null ? 'Biggs is getting it off the shelf' : `Page ${page + 1} of ${pages}`}
              </p>
              <button type="button" onClick={() => turn(1)} disabled={pages === null || page >= last} aria-label="Next page" className={arrow}>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {asText && (
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-5 pt-3 pb-1">
                {course.course.about && <p className="text-[15px] leading-relaxed text-[#2F2A22]">{course.course.about}</p>}
                {course.course.lessons.length > 0 && (
                  <>
                    <h3 className="mt-4 text-base font-extrabold text-[#7A3A14]">What's inside</h3>
                    <ul className="mt-1 divide-y divide-[#D9C9A4]">
                      {course.course.lessons.map((lesson, i) => (
                        <li key={i} className="py-3">
                          <p className="text-[15px] font-bold">{lesson.title}</p>
                          {lesson.note && <p className="mt-0.5 text-sm leading-relaxed text-[#574E3D]">{lesson.note}</p>}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            <div className="shrink-0 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <ShopCheckoutButton
                products={courses}
                lines={[{ itemId: course.itemId, size: course.variants.length > 1 ? variant.size : '', qty: 1 }]}
                className="bg-[#0F4F4A] hover:bg-[#0B3F3B] text-white"
                captionClassName="hidden"
                caption="Paid securely on Shopify"
              />
              <div className="mt-1 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-expanded={asText}
                  onClick={() => setAsText((open) => !open)}
                  className="min-h-[44px] inline-flex items-center gap-1 text-[13px] font-bold text-[#0F4F4A] cursor-pointer"
                >
                  {asText ? 'Hide the text' : 'Read as text'}
                  <ChevronDown className={`w-4 h-4 transition-transform ${asText ? 'rotate-180' : ''}`} />
                </button>
                {course.productUrl && (
                  <a href={course.productUrl} target="_blank" rel="noopener noreferrer" className="min-h-[44px] inline-flex items-center gap-1 text-[13px] font-bold text-[#0F4F4A]">
                    See it in the shop
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="px-5 pt-1 pb-8 text-[15px] leading-relaxed text-[#2F2A22]">Nothing on the shelf right now. New courses show up here as soon as they're in the shop.</p>
        )}
      </section>
    </div>
  );
};
