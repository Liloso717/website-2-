/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { ShopCheckoutButton } from '../../dressup/components/ShopCheckoutButton';
import { splitTitle } from '../../room3d/buildLibrary';
import type { ShopCourse } from '../../services/shopifyShop';

interface LibrarySheetProps {
  /** Newest first, as they stand on the shelf */
  courses: ShopCourse[];
  index: number;
  onPick: (index: number) => void;
  onClose: () => void;
}

const HEAD = { fontFamily: "Syne, 'Plus Jakarta Sans', system-ui, sans-serif" };

/** What's in the library: his courses from the shop, and what's inside the one Biggs is reading. The room stays in view above it. */
export const LibrarySheet: React.FC<LibrarySheetProps> = ({ courses, index, onPick, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => closeRef.current?.focus({ preventScroll: true }), []);
  const at = Math.min(index, courses.length - 1);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [at]);
  const course = courses[at];
  const variant = course?.variants.find((v) => v.available) ?? course?.variants[0];
  const [big, small] = splitTitle(course?.title ?? '');

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center sm:justify-end sm:p-4">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Library"
        className="relative w-full sm:max-w-md h-[58dvh] sm:h-auto sm:max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#F6EEDB] text-[#1B1815] border-t-4 sm:border-4 border-[#7A4C2B] shadow-[0_-14px_40px_rgba(0,0,0,0.4)]"
      >
        <header className="shrink-0 flex items-center justify-between gap-3 pl-5 pr-3 pt-3 pb-2">
          <h2 className="text-lg font-extrabold text-[#7A3A14]" style={HEAD}>
            Library
          </h2>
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
          <div className="shrink-0 px-5 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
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
            <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-5 pb-4">
              <h3 className="text-[26px] leading-[1.12] font-extrabold text-[#0C3A3D] text-balance" style={HEAD}>
                {big.split(' ').map((word, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && ' '}
                    <span className="whitespace-nowrap">{word}</span>
                  </React.Fragment>
                ))}
              </h3>
              {small && <p className="mt-1.5 text-[15px] font-semibold text-[#5B4B33]">{small}</p>}
              {course.course.about && <p className="mt-3 text-[15px] leading-relaxed text-[#2F2A22]">{course.course.about}</p>}
              {course.course.lessons.length > 0 && (
                <>
                  <h4 className="mt-5 text-base font-extrabold text-[#7A3A14]">What's inside</h4>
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
              {course.productUrl && (
                <a
                  href={course.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 min-h-[44px] inline-flex items-center gap-1.5 text-sm font-bold text-[#0F4F4A] underline underline-offset-4"
                >
                  See it in the shop
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
            <div className="shrink-0 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-[#D9C9A4] bg-[#F6EEDB] rounded-b-2xl">
              <ShopCheckoutButton
                products={courses}
                lines={[{ itemId: course.itemId, size: course.variants.length > 1 ? variant.size : '', qty: 1 }]}
                className="bg-[#0F4F4A] hover:bg-[#0B3F3B] text-white"
                captionClassName="text-[#5B4B33]"
                caption="Paid securely on Shopify"
              />
            </div>
          </>
        ) : (
          <p className="px-5 pb-8 text-[15px] leading-relaxed text-[#2F2A22]">Nothing on the shelf right now. New courses show up here as soon as they're in the shop.</p>
        )}
      </section>
    </div>
  );
};
