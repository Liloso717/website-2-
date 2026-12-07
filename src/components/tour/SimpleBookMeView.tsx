import { useState, type Dispatch, type SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import type { User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Calendar,
  Check,
  List,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { BIZ_CONTACT } from '../../services/community';
import { buildSafeISODateTime, type PendingBooking } from '../../types';
import { playIpodSound } from '../../utils/ipodSounds';
import { formatShortDateKey } from './bookingDates';
import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import { SilverPaperclipSvg } from './PaperDecor';
import {
  CARD_THEMES,
  CardPatternArtwork,
  formatCountdownLabel,
  formatFriendlyDate,
  formatTime12h,
  FULL_BOOKING_SERVICES,
  type SavedBookingCard,
  THEME_MAP,
} from './QuickBookingSheet';
import type { BookMeGroupId } from './types';

export interface SimpleBookMeViewProps {
  currentUser: FirebaseUser | null;
  savedBookings: SavedBookingCard[];
  onDeleteSavedBooking: (id: string) => void;
  onOpenQuickBooking: () => void;
  setPendingBooking: Dispatch<SetStateAction<PendingBooking | null>>;
  onOpenFolder?: (folderId: BookMeGroupId) => void;
  onOpenFullList?: () => void;
}

const FOLDER_STRIP_COLORS: Record<
  BookMeGroupId,
  {
    tab: string;
    label: string;
  }
> = {
  ads: {
    tab: '#D95324',
    label: 'Ad Slots',
  },
  sponsorships: {
    tab: '#CA8A04',
    label: 'Sponsors',
  },
  partnerships: {
    tab: '#7C3AED',
    label: 'Partners',
  },
  collabs: {
    tab: '#2563EB',
    label: 'Collabs',
  },
  'book-me': {
    tab: '#16A34A',
    label: 'Book Me',
  },
};

// Folder index: the 5 Book Me groups, sorted by how many services each holds.
const SORTED_FOLDER_SECTIONS = BOOK_ME_GROUPS.map((group) => ({
  group,
  count: BOOK_ME_PRESETS.filter((p) => p.group === group.id).length,
}))
  .sort((a, b) => a.count - b.count)
  .map((entry, idx) => ({ ...entry, idx }));

export function SimpleBookMeView({
  currentUser,
  savedBookings,
  onDeleteSavedBooking,
  onOpenQuickBooking,
  setPendingBooking,
  onOpenFolder,
  onOpenFullList,
}: SimpleBookMeViewProps) {
  const [selectedSavedCard, setSelectedSavedCard] = useState<SavedBookingCard | null>(null);

  const triggerCalendarHoldForCard = (card: SavedBookingCard) => {
    playIpodSound('select');
    const { startISO, endISO } = buildSafeISODateTime(card.date, card.time || '20:00', 180);
    setPendingBooking({
      type: 'tour',
      summary: `Book Me: ${card.service} (${card.city})`,
      description: `Booking Reference: ${card.refId}\nService: ${card.service}\nBudget: ${card.budget}\nLocation: ${card.venue}, ${card.city}\nNotes: ${card.notes || 'Direct request'}\nContact: ${BIZ_CONTACT.email}`,
      location: card.venue !== 'Direct Booking' ? `${card.venue}, ${card.city}` : card.city,
      startDateTime: startISO,
      endDateTime: endISO,
      displayDate: card.date,
      displayTime: `${formatTime12h(card.time)} (3 hrs)`,
      attendeeEmail: card.email || currentUser?.email || undefined,
    });
    setSelectedSavedCard(null);
  };

  const handleOpenFolder = (folderId: BookMeGroupId) => {
    playIpodSound('select');
    onOpenFolder?.(folderId);
  };

  return (
    <>
      {/* ================================================================== */}
      {/* SINGLE BOOK ME HUB: BIG FOLDER (QUICK BOOKING · 5 FOLDERS · LIST)  */}
      {/* ================================================================== */}
      <div
        className="relative rounded-[26px] overflow-hidden p-4 sm:p-6 pb-20 sm:pb-7 animate-fadeIn border border-white/10"
        style={{
          background:
            'radial-gradient(circle at 50% 10%, #24211D 0%, #141311 62%, #0B0A09 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 22px 52px rgba(0,0,0,0.48)',
        }}
      >
        {/* Big Manila Folder with 5 Simple, Numbered Index Tabs */}
        <div className="relative mt-2 max-w-[680px] mx-auto">
          {/* Rear Folder Back Wall */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 sm:inset-x-1.5 top-[12px] -bottom-2 rounded-[26px] z-0"
            style={{
              background: 'linear-gradient(180deg, #BA915E 0%, #9A7141 42%, #7A562F 100%)',
              borderTop: '1.5px solid rgba(255, 240, 210, 0.42)',
              boxShadow: '0 28px 54px rgba(0, 0, 0, 0.62)',
            }}
          >
            <div
              className="absolute -top-4 left-4 h-5 px-4 rounded-t-xl flex items-center"
              style={{ background: '#C79F6B', borderTop: '1.5px solid rgba(255, 244, 220, 0.5)' }}
            >
              <span className="text-[13px] font-extrabold tracking-[0.16em] uppercase text-[#3A220D]">
                Index
              </span>
            </div>
          </div>

          {/* Index Tabs: one big solid tab per category — number, name, service count */}
          <nav aria-label="Book Me index" className="relative z-10 px-3 sm:px-4 pt-6 flex flex-col">
            {SORTED_FOLDER_SECTIONS.map(({ group, count, idx }) => {
              const tabStyle = FOLDER_STRIP_COLORS[group.id];
              return (
                <motion.button
                  key={group.id}
                  type="button"
                  onClick={() => handleOpenFolder(group.id)}
                  whileHover={{ y: -6 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ type: 'spring', stiffness: 430, damping: 26 }}
                  aria-label={`${idx + 1}. ${tabStyle.label}: ${count} services`}
                  style={{
                    backgroundColor: tabStyle.tab,
                    zIndex: 10 + idx,
                    boxShadow: '0 -4px 12px rgba(0,0,0,0.35)',
                  }}
                  className={`relative w-full min-h-[60px] sm:min-h-[64px] rounded-t-[16px] px-4 sm:px-5 pt-2.5 pb-5 flex items-start justify-between gap-3 text-white text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                    idx > 0 ? '-mt-4' : ''
                  }`}
                >
                  <span className="flex items-baseline gap-3 min-w-0">
                    <span className="text-base sm:text-lg font-mono font-extrabold text-white/70 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight truncate">
                      {tabStyle.label}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm sm:text-base font-bold tabular-nums text-white/95 pt-1">
                    {count} {count === 1 ? 'service' : 'services'}
                  </span>
                </motion.button>
              );
            })}
          </nav>

          {/* Front Pocket Cover */}
          <div className="relative z-[120] -mt-4">
            <SilverPaperclipSvg className="absolute -top-5 right-7 sm:right-12 w-7 sm:w-8 h-14 sm:h-16 z-10 -rotate-[7deg]" />
            <div
              className="relative rounded-[24px] p-5 sm:p-7 text-[#1E140B] overflow-hidden"
              style={{
                background: 'linear-gradient(155deg, #E2C59B 0%, #D0A974 48%, #B98E57 100%)',
                borderTop: '1.5px solid rgba(255, 248, 232, 0.68)',
                borderBottom: '2px solid rgba(72, 43, 18, 0.35)',
                boxShadow: '0 -10px 24px rgba(0, 0, 0, 0.34), 0 24px 48px rgba(0, 0, 0, 0.52)',
              }}
            >
              <div className="relative z-10 space-y-4">
                <div className="space-y-1 pr-8">
                  <div className="text-[13px] font-semibold text-[#4A311A]/85 tabular-nums">
                    {FULL_BOOKING_SERVICES.length} Services
                  </div>
                  <h2
                    className="text-2xl sm:text-[32px] font-extrabold tracking-tight text-[#1A120A] leading-none"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Book Me
                  </h2>
                  <p className="text-xs text-[#3B2614]/90 leading-relaxed pt-0.5">
                    Pick a tab above, start a Quick Booking, or open the Full List.
                  </p>
                </div>

                {/* Quick Booking + the user's own saved bookings */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      onOpenQuickBooking();
                    }}
                    aria-label="Start Quick Booking"
                    className="rounded-[20px] p-3.5 min-h-[120px] sm:min-h-[146px] flex flex-col items-center justify-center gap-1.5 bg-[#FAF7EE] hover:bg-white border-2 border-dashed border-[#3A2512]/35 hover:border-[#141311] text-[#141311] shadow-[0_8px_18px_rgba(38,22,8,0.16)] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span className="w-10 h-10 rounded-full bg-[#141311] text-white flex items-center justify-center shadow-xs">
                      <Plus className="w-5 h-5" strokeWidth={2.4} />
                    </span>
                    <span className="text-xs sm:text-[13px] font-bold text-[#141311]">
                      Quick Booking
                    </span>
                    <span className="text-[12px] text-[#78716C] tabular-nums">
                      All {FULL_BOOKING_SERVICES.length} services
                    </span>
                  </button>

                  {/* User's Saved Bookings */}
                  {savedBookings.map((item) => {
                    const cardTheme = THEME_MAP[item.theme] || CARD_THEMES[0];
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        layout
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.22 }}
                        onClick={() => {
                          playIpodSound('click');
                          setSelectedSavedCard(item);
                        }}
                        className={`relative overflow-hidden rounded-[20px] ${cardTheme.bgClass} text-white p-3.5 sm:p-4 min-h-[120px] sm:min-h-[146px] flex flex-col justify-between text-left shadow-[0_10px_22px_rgba(20,19,17,0.22)] active:scale-[0.98] transition-transform cursor-pointer group`}
                      >
                        <CardPatternArtwork themeId={item.theme} />

                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold tracking-wide text-white/90 tabular-nums">
                            {formatCountdownLabel(item.date)}
                          </span>
                          <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
                          </span>
                        </div>

                        <div className="relative z-10 mt-auto pt-3">
                          <div className="text-sm sm:text-[16px] font-bold leading-snug line-clamp-2">
                            {item.service}
                          </div>
                          <div className="text-[13px] text-white/85 mt-0.5 truncate tabular-nums">
                            {formatShortDateKey(item.date)} · {item.budget}
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Option 3: Glossy Full List Button Below the Big Folder */}
        {onOpenFullList && (
          <div className="mt-5 max-w-[680px] mx-auto flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                playIpodSound('click');
                onOpenFullList();
              }}
              className="glossy-gold rounded-full min-h-[46px] px-6 py-2.5 text-sm font-bold tracking-tight inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
            >
              <List className="w-4 h-4 text-[#161006]" strokeWidth={2.4} />
              <span>Full List ({BOOK_ME_PRESETS.length})</span>
              <ArrowRight className="w-4 h-4 text-[#161006]/80" strokeWidth={2.4} />
            </button>
          </div>
        )}
      </div>

      {/* ================================================================== */}
      {/* SAVED BOOKING DETAIL SHEET (When tapping a created card on board)  */}
      {/* ================================================================== */}
      {(() => {
        const savedSheet = (
          <AnimatePresence>
            {selectedSavedCard && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[160] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
                onClick={() => setSelectedSavedCard(null)}
              >
            <motion.div
              initial={{ y: 40, opacity: 0.94 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[420px] bg-white text-[#141311] rounded-t-[28px] sm:rounded-[28px] shadow-[0_24px_64px_rgba(0,0,0,0.34)] p-5 space-y-4"
            >
              <div
                className={`relative overflow-hidden rounded-[20px] ${(THEME_MAP[selectedSavedCard.theme] || CARD_THEMES[0]).bgClass} text-white p-5`}
              >
                <CardPatternArtwork themeId={selectedSavedCard.theme} />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/90 tabular-nums">
                    REF {selectedSavedCard.refId}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSavedCard(null)}
                    aria-label="Close booking details"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative z-10 mt-5">
                  <div className="text-xl font-bold">{selectedSavedCard.service}</div>
                  <div className="text-sm text-white/90 mt-1 tabular-nums">
                    {formatFriendlyDate(selectedSavedCard.date)} · {formatTime12h(selectedSavedCard.time)}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm px-1">
                <div className="flex items-center justify-between py-1.5 border-b border-black/8">
                  <span className="text-[#78716C]">Budget</span>
                  <span className="font-semibold text-[#141311] tabular-nums">
                    {selectedSavedCard.budget}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-black/8">
                  <span className="text-[#78716C]">Location</span>
                  <span className="font-semibold text-[#141311] truncate max-w-[220px]">
                    {selectedSavedCard.city}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-black/8">
                  <span className="text-[#78716C]">Booked By</span>
                  <span className="font-semibold text-[#141311] truncate max-w-[220px]">
                    {selectedSavedCard.name}
                  </span>
                </div>
                {selectedSavedCard.notes && (
                  <div className="pt-1 text-xs text-[#57534E]">
                    {selectedSavedCard.notes}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => triggerCalendarHoldForCard(selectedSavedCard)}
                  className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#141311] hover:bg-[#292524] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Add to Calendar</span>
                </button>
                <button
                  type="button"
                  aria-label="Remove card from board"
                  onClick={() => {
                    playIpodSound('click');
                    onDeleteSavedBooking(selectedSavedCard.id);
                    setSelectedSavedCard(null);
                  }}
                  className="min-w-[48px] min-h-[48px] rounded-2xl bg-[#F5F4F0] hover:bg-[#FEE2E2] text-[#57534E] hover:text-[#991B1B] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        );
        return typeof document !== 'undefined'
          ? createPortal(savedSheet, document.body)
          : savedSheet;
      })()}
    </>
  );
}
