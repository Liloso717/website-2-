/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Check, Copy, ExternalLink, X } from 'lucide-react';
import { PendingBooking } from '../types';
import { GoogleCalendarEvent } from '../services/calendar';
import { ToyIconPlate } from './ToyIconPlate';
import { GlassStarLoader } from './GlassStarLoader';
import { TheWclubbiggsPaperRollReceipt } from './CrumpleReceipt';

export interface ConfirmedCalendarSummary {
  event: GoogleCalendarEvent;
  booking: PendingBooking;
}

interface CalendarConfirmDialogProps {
  pendingBooking: PendingBooking | null;
  confirmedSummary?: ConfirmedCalendarSummary | null;
  calendarLoading: boolean;
  calendarError: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function CalendarConfirmDialog({
  pendingBooking,
  confirmedSummary = null,
  calendarLoading,
  calendarError,
  onClose,
  onConfirm,
}: CalendarConfirmDialogProps) {
  const [copiedDetails, setCopiedDetails] = useState(false);

  const isVisible = Boolean(pendingBooking || confirmedSummary);
  if (!isVisible) return null;

  const isSuccess = Boolean(confirmedSummary);
  const activeBooking = confirmedSummary?.booking || pendingBooking!;

  const refCode = confirmedSummary?.event.id
    ? `CAL-${confirmedSummary.event.id.slice(-6).toUpperCase()}`
    : `CAL-${Date.now().toString().slice(-6)}`;

  const handleCopySummary = () => {
    const lines = [
      `TheWclubbiggs LLC — Booking Confirmed`,
      `Ref: #${refCode}`,
      `Event: ${confirmedSummary?.event.summary || activeBooking.summary}`,
      `Date: ${activeBooking.displayDate} (${activeBooking.displayTime})`,
      activeBooking.location ? `Location: ${activeBooking.location}` : '',
      confirmedSummary?.event.htmlLink ? `Calendar Link: ${confirmedSummary.event.htmlLink}` : '',
    ].filter(Boolean);
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedDetails(true);
    window.setTimeout(() => setCopiedDetails(false), 2200);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 overflow-y-auto"
      onClick={() => {
        if (!calendarLoading) {
          onClose();
        }
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 390, damping: 30 }}
        className={`w-full max-w-md border ${
          isSuccess
            ? 'border-[#343830] shadow-[0_28px_72px_rgba(0,0,0,0.78)]'
            : 'bg-neutral-950 border-emerald-500/50 shadow-2xl'
        } rounded-t-3xl sm:rounded-2xl border-b-0 sm:border-b p-5 sm:p-6 text-white relative pb-safe overflow-y-auto max-h-[92dvh]`}
        style={
          isSuccess
            ? {
                background:
                  'radial-gradient(ellipse at 50% 24%, #20231C 0%, #141612 58%, #0C0D0B 100%)',
              }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-white/30 rounded-full mx-auto mb-3 sm:hidden" />

        <AnimatePresence mode="wait">
          {isSuccess && confirmedSummary ? (
            <motion.div
              key="booking-confirmed-state"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              {/* Top Close Bar */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400/70 inline-flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-300" strokeWidth={2.8} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#F3F2EC] leading-tight">
                      Booking Confirmed · TheWclubbiggs LLC
                    </div>
                    <div className="text-[10.5px] text-[#A4A99E] truncate">
                      Synced to Google Calendar · Management Notified
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close confirmation receipt"
                  className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/14 text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Brushed-Steel Paper-Roll Receipt Dispenser (TheWclubbiggs LLC) */}
              <div className="py-1">
                <TheWclubbiggsPaperRollReceipt
                  compact
                  receipt={{
                    receiptNumber: refCode,
                    title: 'CALENDAR BOOKING RECEIPT',
                    category: activeBooking.type === 'tour' ? 'Tour / Appearance Hold' : 'Scheduled Meeting',
                    customerName: activeBooking.attendeeEmail || 'Calendar Guest',
                    customerEmail: `Notified: biggs717o@gmail.com`,
                    dateLabel: `${activeBooking.displayDate} · ${activeBooking.displayTime}`,
                    items: [
                      {
                        label: confirmedSummary.event.summary || activeBooking.summary,
                        detail: activeBooking.location || 'Nashville, TN / Remote',
                        amount: 'SYNCED',
                      },
                    ],
                    totalLabel: 'HOLD STATUS',
                    totalAmount: 'CONFIRMED',
                    statusLabel: 'Locked on Google Calendar',
                    notes:
                      'Thank you for scheduling with TheWclubbiggs LLC — your date is officially on the calendar!',
                  }}
                />
              </div>

              {/* Post-Booking Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
                {confirmedSummary.event.htmlLink && (
                  <a
                    href={confirmedSummary.event.htmlLink}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#ECEBE5] hover:bg-white text-[#141612] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Calendar</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-4 py-2.5 min-h-[44px] rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-[#F3F2EC] text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  {copiedDetails ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Receipt</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#1D356B] hover:bg-[#254385] text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center whitespace-nowrap transition-colors"
                >
                  Done
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="booking-review-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16 }}
            >
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <ToyIconPlate tone="navy" size="lg">
                    <Calendar className="w-4 h-4 text-white" strokeWidth={2.4} />
                  </ToyIconPlate>
                  <div>
                    <div className="text-xs uppercase font-mono tracking-wider text-emerald-400 font-semibold">
                      TheWclubbiggs LLC · Calendar Hold
                    </div>
                    <h3 className="text-base sm:text-lg font-medium text-white leading-tight">
                      {activeBooking.type === 'tour'
                        ? 'Add Tour Date to Google Calendar'
                        : 'Schedule Meeting on Google Calendar'}
                    </h3>
                  </div>
                </div>

                {!calendarLoading && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-3.5 rounded-full bg-[#FAF7F0] hover:bg-white text-[#111318] border-2 border-[#E5C158] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-md active:scale-95 transition-transform"
                    aria-label="Close confirmation dialog"
                  >
                    <X className="w-4 h-4 text-[#111318]" strokeWidth={3} />
                    <span>Close</span>
                  </button>
                )}
              </div>

              <p className="text-xs text-white/80 leading-relaxed mb-4">
                With your permission, this will create an official scheduled event on your primary Google
                Calendar and notify <strong>biggs717o@gmail.com</strong>.
              </p>

              <div className="p-4 rounded-xl bg-white/5 border border-white/10 mb-4 space-y-2.5 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-2 border-b border-white/5">
                  <span className="text-white/50 text-[11px] uppercase tracking-wider font-mono">
                    Event Name:
                  </span>
                  <span className="font-semibold text-white text-right">{activeBooking.summary}</span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-2 border-b border-white/5">
                  <span className="text-white/50 text-[11px] uppercase tracking-wider font-mono">
                    Scheduled Date:
                  </span>
                  <span className="font-medium text-emerald-300 text-right tabular-nums">
                    {activeBooking.displayDate} ({activeBooking.displayTime})
                  </span>
                </div>

                {activeBooking.location && (
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-2 border-b border-white/5">
                    <span className="text-white/50 text-[11px] uppercase tracking-wider font-mono">
                      Location:
                    </span>
                    <span className="text-white/90 text-right">{activeBooking.location}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                  <span className="text-white/50 text-[11px] uppercase tracking-wider font-mono">
                    Calendar Attendees:
                  </span>
                  <span className="text-white/80 text-right">
                    biggs717o@gmail.com{' '}
                    {activeBooking.attendeeEmail ? `& ${activeBooking.attendeeEmail}` : ''}
                  </span>
                </div>
              </div>

              {calendarError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-200 mb-4 leading-relaxed">
                  {calendarError}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  disabled={calendarLoading}
                  onClick={onClose}
                  className="toy-btn toy-brown flex-1 py-3 min-h-[48px] rounded-full text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={calendarLoading}
                  onClick={onConfirm}
                  className="toy-btn toy-tan flex-1 py-3 min-h-[48px] rounded-full text-xs font-bold cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {calendarLoading ? (
                    <>
                      <GlassStarLoader size="xs" tone="light" />
                      <span>Creating Event...</span>
                    </>
                  ) : (
                    <>
                      <ToyIconPlate tone="navy" size="xs">
                        <Calendar className="w-3 h-3 text-white" strokeWidth={2.4} />
                      </ToyIconPlate>
                      <span>Confirm &amp; Add</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
