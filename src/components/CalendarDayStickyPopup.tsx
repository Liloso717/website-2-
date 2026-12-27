/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Send,
  Ticket,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import type { BookingAvailabilitySlot, BookingAvailabilityStatus } from '../types';
import { playIpodSound } from '../utils/ipodSounds';
import type { CalendarEventCategory, LiveScheduleEvent } from './LiveCalendarModal';

export interface CalendarDayStickyPopupProps {
  dateKey: string | null;
  todayKey: string;
  formattedHeading: string;
  availabilitySlot?: BookingAvailabilitySlot;
  dayEvents: LiveScheduleEvent[];
  personalNote: string;
  onSavePersonalNote: (dateKey: string, note: string) => void;
  onClose: () => void;
  onShiftDay: (deltaDays: number) => void;
  onOpenBookingForm: (dateKey: string) => void;
  onOpenBookMeWithDate?: (dateKey: string, city?: string) => void;
  onAddEventToCalendar: (event: LiveScheduleEvent) => void;
  isOwnerAdmin?: boolean;
  ownerSaving?: boolean;
  onOwnerSetStatus?: (status: BookingAvailabilityStatus) => void;
}

interface StickyPaperTheme {
  bg: string;
  border: string;
  fold: string;
  ink: string;
  muted: string;
  label: string;
  accentPillBg: string;
}

function getPaperTheme(
  isPast: boolean,
  status: BookingAvailabilityStatus,
  activeCategory?: CalendarEventCategory
): StickyPaperTheme {
  if (activeCategory === 'livestream') {
    return {
      bg: '#DFC4FE',
      border: '#A855F7',
      fold: '#C59CF9',
      ink: '#240C4B',
      muted: '#4C2480',
      label: 'Past Livestream',
      accentPillBg: 'rgba(36, 12, 75, 0.1)',
    };
  }
  if (activeCategory === 'experience') {
    return {
      bg: '#CBE3BE',
      border: '#7EAD67',
      fold: '#B0D19E',
      ink: '#152511',
      muted: '#35502D',
      label: 'Experience',
      accentPillBg: 'rgba(21, 37, 17, 0.1)',
    };
  }
  if (activeCategory === 'tour') {
    return {
      bg: '#F394A7',
      border: '#C94B67',
      fold: '#DF748C',
      ink: '#300E16',
      muted: '#5D202F',
      label: 'Tour Date',
      accentPillBg: 'rgba(48, 14, 22, 0.1)',
    };
  }
  if (activeCategory === 'event') {
    return {
      bg: '#8BC0E8',
      border: '#4A8BC0',
      fold: '#6FA9D8',
      ink: '#0F2233',
      muted: '#23425E',
      label: 'Live Event',
      accentPillBg: 'rgba(15, 34, 51, 0.1)',
    };
  }
  if (!isPast && status === 'booked') {
    return {
      bg: '#F394A7',
      border: '#C94B67',
      fold: '#DF748C',
      ink: '#300E16',
      muted: '#5D202F',
      label: 'Booked Live',
      accentPillBg: 'rgba(48, 14, 22, 0.1)',
    };
  }
  if (!isPast && status === 'pending') {
    return {
      bg: '#F9B478',
      border: '#D67F38',
      fold: '#E89B58',
      ink: '#301806',
      muted: '#5D3414',
      label: 'Pending Inquiry',
      accentPillBg: 'rgba(48, 24, 6, 0.1)',
    };
  }
  if (!isPast && status === 'blocked') {
    return {
      bg: '#D9DDE4',
      border: '#9EA5B2',
      fold: '#BFC5D0',
      ink: '#252A33',
      muted: '#4E5664',
      label: 'Hold / Unavailable',
      accentPillBg: 'rgba(37, 42, 51, 0.1)',
    };
  }
  if (isPast) {
    return {
      bg: '#E8E4D8',
      border: '#BEB7A4',
      fold: '#D3CCB9',
      ink: '#2A2720',
      muted: '#5C5649',
      label: 'Past Date',
      accentPillBg: 'rgba(42, 39, 32, 0.1)',
    };
  }
  return {
    bg: '#F3E99A',
    border: '#CBB94E',
    fold: '#E2D474',
    ink: '#262007',
    muted: '#564B1C',
    label: 'Open to Book',
    accentPillBg: 'rgba(38, 32, 7, 0.1)',
  };
}

export function CalendarDayStickyPopup({
  dateKey,
  todayKey,
  formattedHeading,
  availabilitySlot,
  dayEvents,
  personalNote,
  onSavePersonalNote,
  onClose,
  onShiftDay,
  onOpenBookingForm,
  onOpenBookMeWithDate,
  onAddEventToCalendar,
  isOwnerAdmin = false,
  ownerSaving = false,
  onOwnerSetStatus,
}: CalendarDayStickyPopupProps) {
  const [activeTabIdx, setActiveTabIdx] = useState<number>(0);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(personalNote);
  const [savedToast, setSavedToast] = useState(false);

  // Sync draft & reset active event index whenever the selected day changes
  useEffect(() => {
    setActiveTabIdx(0);
    setEditingNote(false);
    setNoteDraft(personalNote);
    setSavedToast(false);
  }, [dateKey, personalNote]);

  // Close cleanly on Escape, navigate days with Left/Right arrows
  useEffect(() => {
    if (!dateKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (
        !editingNote &&
        (e.target as HTMLElement | null)?.tagName !== 'TEXTAREA' &&
        (e.target as HTMLElement | null)?.tagName !== 'INPUT'
      ) {
        if (e.key === 'ArrowLeft') onShiftDay(-1);
        if (e.key === 'ArrowRight') onShiftDay(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dateKey, editingNote, onClose, onShiftDay]);

  if (typeof document === 'undefined') return null;

  const isPast = dateKey ? dateKey < todayKey : false;
  const status: BookingAvailabilityStatus = availabilitySlot?.status || 'open';
  const canBook = !isPast && (status === 'open' || status === 'pending');
  const activeEvent = dayEvents[activeTabIdx] || dayEvents[0] || null;

  const paper = getPaperTheme(
    isPast,
    status,
    dayEvents.length > 0 ? activeEvent?.category : undefined
  );

  const dayNumber = dateKey ? Number(dateKey.split('-')[2]) || 1 : 1;
  const subtleTilt = ((dayNumber * 3) % 5) - 2;

  const handleSaveNote = () => {
    if (!dateKey) return;
    playIpodSound('confirm');
    onSavePersonalNote(dateKey, noteDraft.trim());
    setEditingNote(false);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  };

  return createPortal(
    <AnimatePresence>
      {dateKey && (
        <motion.div
          key="cal-sticky-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          data-villa-submodal="true"
          className="fixed inset-0 z-[1250] bg-black/65 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Sticky note for ${formattedHeading}`}
        >
          {/* Interactive Stacked Paper Backing + Main Tactile Sticky Note */}
          <motion.div
            key={dateKey}
            initial={{ opacity: 0, scale: 0.86, y: 24, rotate: subtleTilt - 3 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: subtleTilt * 0.45 }}
            exit={{ opacity: 0, scale: 0.9, y: 18 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[390px] my-auto"
          >
            {/* Subtle stacked underlying sticky note sheet for tactile depth */}
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[4px] translate-x-1.5 translate-y-2 rotate-[2.2deg] opacity-65 pointer-events-none"
              style={{
                backgroundColor: paper.fold,
                border: `1px solid ${paper.border}`,
                boxShadow: '0 18px 36px rgba(0, 0, 0, 0.45)',
              }}
            />

            {/* Primary Sticky Note Paper */}
            <div
              className="relative rounded-[4px] p-5 sm:p-6 shadow-[0_26px_54px_rgba(0,0,0,0.55)] overflow-hidden"
              style={{
                backgroundColor: paper.bg,
                border: `1.5px solid ${paper.border}`,
                color: paper.ink,
                backgroundImage:
                  'linear-gradient(180deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0) 42px)',
              }}
            >
              {/* Glossy Red Pushpin at Top Center */}
              <div
                aria-hidden="true"
                className="absolute top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full shadow-[0_3px_6px_rgba(0,0,0,0.38)]"
                style={{
                  background:
                    'radial-gradient(circle at 35% 30%, #FF6B7A 0%, #C82333 58%, #7F111D 100%)',
                }}
              />

              {/* Curled Corner Fold on Bottom Right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 bottom-0 w-7 h-7"
                style={{
                  background: `linear-gradient(135deg, ${paper.fold} 48%, rgba(0,0,0,0.16) 50%, rgba(0,0,0,0.28) 100%)`,
                  boxShadow: '-2px -2px 5px rgba(0,0,0,0.12)',
                }}
              />

              {/* Header Row: Day Stepper + Close */}
              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      onShiftDay(-1);
                    }}
                    aria-label="Previous day"
                    className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer transition-colors hover:bg-black/12"
                    style={{ backgroundColor: paper.accentPillBg, color: paper.ink }}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('click');
                      onShiftDay(1);
                    }}
                    aria-label="Next day"
                    className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer transition-colors hover:bg-black/12"
                    style={{ backgroundColor: paper.accentPillBg, color: paper.ink }}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <span
                  className="px-2.5 py-1 rounded-md text-[10px] font-mono font-extrabold uppercase tracking-[0.14em]"
                  style={{ backgroundColor: paper.accentPillBg, color: paper.ink }}
                >
                  {paper.label}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('click');
                    onClose();
                  }}
                  aria-label="Close sticky note"
                  className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer transition-colors hover:bg-black/12"
                  style={{ backgroundColor: paper.accentPillBg, color: paper.ink }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Date Title */}
              <div className="mt-3 pb-3 border-b border-black/14">
                <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] opacity-65">
                  {dateKey === todayKey ? 'Today · Live Calendar Note' : 'Calendar Sticky Note'}
                </div>
                <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-tight mt-0.5">
                  {formattedHeading}
                </h3>
                {availabilitySlot?.cityLabel && (
                  <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold opacity-85">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{availabilitySlot.cityLabel}</span>
                  </div>
                )}
              </div>

              {/* Multi-Event Sticky Tab Switcher if multiple items exist on this day */}
              {dayEvents.length > 1 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {dayEvents.map((evt, idx) => {
                    const active = idx === activeTabIdx;
                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setActiveTabIdx(idx);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap border-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#141311] text-white'
                            : 'bg-black/10 hover:bg-black/16 text-current'
                        }`}
                      >
                        Note {idx + 1}: {evt.categoryLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Main Content Area: Scheduled Event OR Booking Availability Note */}
              <div className="mt-3.5 space-y-3">
                {activeEvent ? (
                  <div className="rounded-lg bg-white/45 border border-black/10 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono font-extrabold uppercase tracking-wider opacity-75">
                      <span>{activeEvent.categoryLabel}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {activeEvent.timeLabel}
                      </span>
                    </div>
                    <div className="text-sm font-black leading-snug">{activeEvent.title}</div>
                    <div className="text-xs font-semibold opacity-80 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{activeEvent.locationLabel}</span>
                    </div>
                    {activeEvent.description && (
                      <p className="text-xs leading-relaxed opacity-85">
                        {activeEvent.description}
                      </p>
                    )}

                    <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                      {activeEvent.externalUrl && (
                        <a
                          href={activeEvent.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141311] text-white text-xs font-extrabold no-underline hover:bg-black transition-colors"
                        >
                          {activeEvent.category === 'livestream' ? (
                            <Tv className="w-3.5 h-3.5 text-[#DFC4FE]" />
                          ) : (
                            <Ticket className="w-3.5 h-3.5 text-[#F3E99A]" />
                          )}
                          <span>
                            {activeEvent.externalLabel ||
                              (activeEvent.category === 'livestream'
                                ? 'Watch Replay'
                                : 'Book Tickets')}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {activeEvent.category !== 'livestream' && (
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            onAddEventToCalendar(activeEvent);
                            onClose();
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border-0 cursor-pointer transition-colors ${
                            activeEvent.externalUrl
                              ? 'bg-black/12 hover:bg-black/20 text-current'
                              : 'bg-[#141311] text-white hover:bg-black'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Add to Google Calendar</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs sm:text-[13px] leading-relaxed font-medium opacity-90">
                    {isPast ? (
                      <span>This date has passed. Step forward to pick an open booking date.</span>
                    ) : status === 'booked' ? (
                      <span>
                        {availabilitySlot?.publicNote?.trim() ||
                          'Confirmed live date locked in on the schedule.'}
                      </span>
                    ) : status === 'blocked' ? (
                      <span>
                        {availabilitySlot?.publicNote?.trim() ||
                          'Date currently on hold for travel or studio production.'}
                      </span>
                    ) : status === 'pending' ? (
                      <span>
                        {availabilitySlot?.requestCount || 1}{' '}
                        {(availabilitySlot?.requestCount || 1) === 1 ? 'inquiry' : 'inquiries'}{' '}
                        logged — still open to submit a booking request for this date.
                      </span>
                    ) : (
                      <span>
                        Open on the live calendar for shows, pop-ups, studio sessions, brand
                        appearances, or private bookings.
                      </span>
                    )}
                  </div>
                )}

                {/* Interactive Personal Sticky Note Pad (Save/Edit a Quick Note on Any Day) */}
                <div className="pt-2.5 border-t border-black/14">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10px] font-mono font-extrabold uppercase tracking-[0.14em] opacity-70">
                      Your Pinned Note
                    </span>
                    {!editingNote && (
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setEditingNote(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold bg-transparent border-0 p-0 cursor-pointer hover:underline"
                        style={{ color: paper.ink }}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{personalNote ? 'Edit' : 'Jot Note'}</span>
                      </button>
                    )}
                  </div>

                  {editingNote ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        maxLength={180}
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Write a quick reminder, venue idea, or city note…"
                        className="w-full rounded-lg bg-white/70 border border-black/20 px-2.5 py-2 text-xs font-medium text-[#141311] placeholder:text-black/40 focus:outline-none focus:border-black/50 resize-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        {personalNote ? (
                          <button
                            type="button"
                            onClick={() => {
                              setNoteDraft('');
                              onSavePersonalNote(dateKey, '');
                              setEditingNote(false);
                              playIpodSound('click');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/10 hover:bg-black/18 text-[11px] font-bold border-0 cursor-pointer"
                            style={{ color: paper.ink }}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Clear</span>
                          </button>
                        ) : (
                          <span />
                        )}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setNoteDraft(personalNote);
                              setEditingNote(false);
                            }}
                            className="px-2.5 py-1 rounded-md bg-black/10 hover:bg-black/18 text-[11px] font-bold border-0 cursor-pointer"
                            style={{ color: paper.ink }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveNote}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#141311] text-white text-[11px] font-extrabold border-0 cursor-pointer hover:bg-black"
                          >
                            <Send className="w-3 h-3" />
                            <span>Pin Note</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : personalNote ? (
                    <div className="rounded-lg bg-white/45 border border-black/10 px-3 py-2 text-xs font-semibold leading-relaxed">
                      “{personalNote}”
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setEditingNote(true);
                      }}
                      className="w-full text-left rounded-lg border border-dashed border-black/22 hover:border-black/40 px-3 py-2 text-xs font-medium opacity-70 hover:opacity-95 bg-transparent cursor-pointer transition-opacity"
                      style={{ color: paper.ink }}
                    >
                      + Tap to jot a reminder on this date…
                    </button>
                  )}

                  {savedToast && (
                    <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-extrabold">
                      <Check className="w-3.5 h-3.5" />
                      <span>Sticky note pinned to {dateKey}</span>
                    </div>
                  )}
                </div>

                {/* Primary Interactive Booking CTAs */}
                {canBook && (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        onOpenBookingForm(dateKey);
                        onClose();
                      }}
                      className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl bg-[#141311] hover:bg-black text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer transition-colors"
                    >
                      <CalendarCheck2 className="w-3.5 h-3.5 text-[#F3E99A]" />
                      <span>Request This Date</span>
                    </button>

                    {onOpenBookMeWithDate && (
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('select');
                          onOpenBookMeWithDate(dateKey, availabilitySlot?.cityLabel);
                          onClose();
                        }}
                        className="min-h-[42px] px-3.5 py-2.5 rounded-xl bg-black/12 hover:bg-black/20 text-current text-xs font-extrabold inline-flex items-center justify-center gap-1 border-0 cursor-pointer transition-colors"
                      >
                        <span>Book Me</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Quick Owner Status Toggle right inside the Sticky Note */}
                {isOwnerAdmin && onOwnerSetStatus && !isPast && (
                  <div className="pt-2.5 border-t border-black/14 space-y-1.5">
                    <div className="text-[10px] font-mono font-extrabold uppercase tracking-[0.14em] opacity-65">
                      Owner Live Status
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['open', 'pending', 'booked', 'blocked'] as BookingAvailabilityStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={ownerSaving}
                            onClick={() => onOwnerSetStatus(st)}
                            className={`py-1.5 rounded-md text-[10px] font-mono font-extrabold uppercase border-0 cursor-pointer transition-colors ${
                              status === st
                                ? 'bg-[#141311] text-white'
                                : 'bg-black/10 hover:bg-black/18 text-current'
                            }`}
                          >
                            {st === 'blocked' ? 'Hold' : st}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
