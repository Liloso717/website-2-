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

interface LiquidTabStyle {
  label: string;
  gradient: string;
  glow: string;
  causticColor: string;
  borderColor: string;
  bubbles: Array<{ cx: number; cy: number; r: number; o: number }>;
}

const LIQUID_TAB_STYLES: Record<BookMeGroupId, LiquidTabStyle> = {
  sponsorships: {
    label: 'Sponsors',
    gradient:
      'linear-gradient(112deg, rgba(226, 152, 24, 0.94) 0%, rgba(244, 184, 52, 0.92) 38%, rgba(202, 126, 12, 0.95) 74%, rgba(242, 178, 48, 0.94) 100%)',
    glow: '0 8px 24px rgba(217, 146, 16, 0.35)',
    causticColor: '#FFF2B2',
    borderColor: 'rgba(255, 242, 196, 0.72)',
    bubbles: [
      { cx: 560, cy: 36, r: 9.5, o: 0.55 },
      { cx: 582, cy: 19, r: 4.5, o: 0.62 },
      { cx: 536, cy: 20, r: 2.8, o: 0.48 },
      { cx: 572, cy: 50, r: 3.4, o: 0.45 },
      { cx: 615, cy: 42, r: 2.4, o: 0.5 },
    ],
  },
  collabs: {
    label: 'Collabs',
    gradient:
      'linear-gradient(112deg, rgba(24, 108, 224, 0.94) 0%, rgba(44, 142, 248, 0.92) 36%, rgba(14, 84, 196, 0.95) 72%, rgba(54, 154, 255, 0.92) 100%)',
    glow: '0 8px 24px rgba(24, 118, 242, 0.38)',
    causticColor: '#BAE6FD',
    borderColor: 'rgba(196, 232, 255, 0.72)',
    bubbles: [
      { cx: 430, cy: 22, r: 4.2, o: 0.52 },
      { cx: 510, cy: 17, r: 2.5, o: 0.58 },
      { cx: 612, cy: 40, r: 3.6, o: 0.45 },
      { cx: 642, cy: 24, r: 6.2, o: 0.42 },
      { cx: 472, cy: 44, r: 2.1, o: 0.44 },
    ],
  },
  ads: {
    label: 'Ad Slots',
    gradient:
      'linear-gradient(112deg, rgba(214, 62, 20, 0.94) 0%, rgba(242, 92, 38, 0.92) 38%, rgba(186, 40, 12, 0.95) 74%, rgba(235, 86, 36, 0.93) 100%)',
    glow: '0 8px 24px rgba(218, 56, 18, 0.36)',
    causticColor: '#FED7AA',
    borderColor: 'rgba(255, 212, 188, 0.72)',
    bubbles: [
      { cx: 650, cy: 28, r: 7.4, o: 0.48 },
      { cx: 545, cy: 18, r: 2.8, o: 0.52 },
      { cx: 365, cy: 36, r: 2.2, o: 0.4 },
      { cx: 620, cy: 46, r: 3.1, o: 0.42 },
    ],
  },
  partnerships: {
    label: 'Partners',
    gradient:
      'linear-gradient(112deg, rgba(124, 42, 206, 0.94) 0%, rgba(154, 64, 238, 0.92) 38%, rgba(92, 22, 174, 0.95) 72%, rgba(146, 56, 232, 0.93) 100%)',
    glow: '0 8px 24px rgba(124, 40, 212, 0.38)',
    causticColor: '#F3E8FF',
    borderColor: 'rgba(232, 208, 255, 0.72)',
    bubbles: [
      { cx: 546, cy: 24, r: 5.2, o: 0.56 },
      { cx: 598, cy: 40, r: 3.0, o: 0.45 },
      { cx: 484, cy: 19, r: 2.4, o: 0.48 },
      { cx: 645, cy: 20, r: 3.8, o: 0.44 },
    ],
  },
  'book-me': {
    label: 'Book Me',
    gradient:
      'linear-gradient(112deg, rgba(24, 152, 70, 0.94) 0%, rgba(46, 188, 96, 0.92) 40%, rgba(16, 122, 56, 0.95) 74%, rgba(56, 202, 108, 0.93) 100%)',
    glow: '0 8px 24px rgba(24, 158, 72, 0.36)',
    causticColor: '#DCFCE7',
    borderColor: 'rgba(196, 252, 216, 0.72)',
    bubbles: [
      { cx: 518, cy: 36, r: 6.4, o: 0.42 },
      { cx: 562, cy: 20, r: 3.2, o: 0.52 },
      { cx: 432, cy: 24, r: 2.6, o: 0.44 },
      { cx: 626, cy: 38, r: 3.4, o: 0.4 },
    ],
  },
};

// Fixed visual order matching the liquid glass index stack (01 Sponsors -> 05 Book Me)
const ORDERED_GROUP_IDS: BookMeGroupId[] = [
  'sponsorships',
  'collabs',
  'ads',
  'partnerships',
  'book-me',
];

const SORTED_FOLDER_SECTIONS = ORDERED_GROUP_IDS.map((id, idx) => {
  const group = BOOK_ME_GROUPS.find((g) => g.id === id) || BOOK_ME_GROUPS[0];
  return {
    group,
    count: BOOK_ME_PRESETS.filter((p) => p.group === id).length,
    idx,
  };
});

/** Translucent liquid caustics + glass refraction bubbles rendered cleanly inside each index tab */
function LiquidGlassTabOverlay({
  causticColor,
  bubbles,
}: {
  causticColor: string;
  bubbles: Array<{ cx: number; cy: number; r: number; o: number }>;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 680 78"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 w-full h-full"
    >
      {/* Top glossy glass tube reflection bar */}
      <rect
        x="10"
        y="3"
        width="660"
        height="13"
        rx="6.5"
        fill="url(#tab-top-gloss)"
        opacity="0.72"
      />
      <defs>
        <linearGradient id="tab-top-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Silky internal liquid caustic wave */}
      <path
        d="M 180 76 C 275 42, 370 64, 465 34 C 540 12, 608 26, 678 14 L 678 78 Z"
        fill={causticColor}
        opacity="0.16"
      />
      <path
        d="M 240 78 C 330 56, 430 70, 520 44 C 580 28, 635 38, 680 30 L 680 78 Z"
        fill="#FFFFFF"
        opacity="0.1"
      />

      {/* Glossy trapped refraction micro-bubbles */}
      {bubbles.map((b, i) => (
        <g key={i} opacity={b.o}>
          <circle
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill="rgba(255,255,255,0.12)"
            stroke="rgba(255,255,255,0.68)"
            strokeWidth={b.r > 5 ? 1.15 : 0.85}
          />
          <circle
            cx={b.cx - b.r * 0.34}
            cy={b.cy - b.r * 0.34}
            r={Math.max(0.9, b.r * 0.28)}
            fill="#FFFFFF"
            opacity="0.92"
          />
        </g>
      ))}
    </svg>
  );
}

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
      {/* LIQUID GLASS BOOK ME FOLDER HUB (Frosted Index · 5 Jelly Tabs)     */}
      {/* ================================================================== */}
      <div
        className="relative rounded-[28px] overflow-hidden px-3.5 py-5 sm:p-7 pb-20 sm:pb-8 animate-fadeIn border border-white/12"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, #10162B 0%, #070A16 58%, #04050B 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.12), 0 26px 60px rgba(0,0,0,0.62)',
        }}
      >
        {/* Sculptural Volumetric Ambient Orbs behind the Frosted Glass Folder */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* Top-right warm golden-amber organic orb */}
          <div
            className="absolute -top-10 -right-12 w-56 h-56 sm:w-72 sm:h-72 rounded-full opacity-80 blur-[26px]"
            style={{
              background:
                'radial-gradient(circle at 38% 38%, #F4A936 0%, #9E5914 48%, rgba(20, 14, 30, 0) 76%)',
            }}
          />
          {/* Top-center-left deep cobalt liquid lobe */}
          <div
            className="absolute top-12 -left-14 w-52 h-64 sm:w-64 sm:h-72 rounded-full opacity-75 blur-[28px]"
            style={{
              background:
                'radial-gradient(circle at 55% 45%, #2D62C8 0%, #15285A 52%, rgba(7, 10, 22, 0) 78%)',
            }}
          />
          {/* Mid-right sapphire & lavender glass swell */}
          <div
            className="absolute top-[36%] -right-16 w-56 h-56 sm:w-68 sm:h-68 rounded-full opacity-75 blur-[28px]"
            style={{
              background:
                'radial-gradient(circle at 42% 45%, #5B50B8 0%, #1E2B68 55%, rgba(7, 10, 22, 0) 78%)',
            }}
          />
          {/* Bottom-left luminous amber & violet bloom */}
          <div
            className="absolute bottom-6 -left-12 w-56 h-56 sm:w-68 sm:h-68 rounded-full opacity-75 blur-[30px]"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, #D98628 0%, #4C2B7C 54%, rgba(7, 10, 22, 0) 78%)',
            }}
          />
          {/* Bottom-right soft gold refraction */}
          <div
            className="absolute -bottom-10 right-8 w-52 h-44 rounded-full opacity-60 blur-[28px]"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, #D99C3B 0%, rgba(30, 22, 16, 0) 74%)',
            }}
          />
        </div>

        {/* Main Frosted Acrylic Index Folder Assembly */}
        <div className="relative z-10 mt-4 max-w-[540px] mx-auto">
          {/* Top-Left Cutout Colored Liquid-Glass "TheWclubbiggs" Tab */}
          <div
            aria-hidden="true"
            className="relative z-0 overflow-hidden inline-flex items-center h-9 px-6 ml-3.5 rounded-t-[18px] -mb-[2px]"
            style={{
              background:
                'linear-gradient(115deg, rgba(226, 38, 128, 0.94) 0%, rgba(252, 86, 160, 0.92) 44%, rgba(188, 22, 104, 0.95) 78%, rgba(244, 72, 152, 0.94) 100%)',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
              borderTop: '1.5px solid rgba(255, 214, 236, 0.85)',
              borderLeft: '1.5px solid rgba(255, 196, 226, 0.52)',
              borderRight: '1.5px solid rgba(255, 196, 226, 0.52)',
              boxShadow:
                'inset 0 2px 4px rgba(255, 255, 255, 0.62), inset 0 -3px 8px rgba(116, 10, 60, 0.32), 0 -4px 18px rgba(236, 46, 134, 0.42)',
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 220 36"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <defs>
                <linearGradient id="brand-tab-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect
                x="6"
                y="2"
                width="208"
                height="9"
                rx="4.5"
                fill="url(#brand-tab-gloss)"
                opacity="0.72"
              />
              <path
                d="M 75 36 C 118 20, 162 28, 220 12 L 220 36 Z"
                fill="#FCE7F3"
                opacity="0.2"
              />
              <g opacity="0.56">
                <circle
                  cx="188"
                  cy="18"
                  r="4"
                  fill="rgba(255,255,255,0.14)"
                  stroke="rgba(255,255,255,0.72)"
                  strokeWidth="0.9"
                />
                <circle cx="186.7" cy="16.7" r="1.15" fill="#FFFFFF" opacity="0.92" />
              </g>
              <g opacity="0.52">
                <circle
                  cx="176"
                  cy="11"
                  r="2.1"
                  fill="rgba(255,255,255,0.14)"
                  stroke="rgba(255,255,255,0.7)"
                  strokeWidth="0.8"
                />
                <circle cx="175.3" cy="10.3" r="0.75" fill="#FFFFFF" opacity="0.9" />
              </g>
            </svg>
            <span className="relative z-10 text-[13px] font-extrabold tracking-[0.06em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.32)]">
              TheWclubbiggs
            </span>
          </div>

          {/* Outer Frosted Glass Folder Sleeve enclosing the 5 Liquid-Gel Tabs + Champagne Pocket */}
          <div
            className="relative rounded-[28px] overflow-visible"
            style={{
              background:
                'linear-gradient(180deg, rgba(202, 210, 224, 0.34) 0%, rgba(140, 150, 172, 0.22) 45%, rgba(188, 172, 142, 0.28) 100%)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: '1.5px solid rgba(255, 255, 255, 0.38)',
              boxShadow:
                'inset 0 1.5px 2px rgba(255,255,255,0.48), 0 32px 64px rgba(0, 0, 0, 0.65)',
            }}
          >
            {/* 5 Stacked Translucent Liquid-Glass Index Tabs */}
            <nav
              aria-label="Book Me liquid glass index"
              className="relative z-10 px-2.5 sm:px-3 pt-2.5 flex flex-col"
            >
              {SORTED_FOLDER_SECTIONS.map(({ group, count, idx }) => {
                const style = LIQUID_TAB_STYLES[group.id];
                return (
                  <motion.button
                    key={group.id}
                    type="button"
                    onClick={() => handleOpenFolder(group.id)}
                    whileHover={{ y: -7, scale: 1.008 }}
                    whileTap={{ scale: 0.99 }}
                    transition={{ type: 'spring', stiffness: 430, damping: 26 }}
                    aria-label={`${idx + 1}. ${style.label}: ${count} services`}
                    style={{
                      background: style.gradient,
                      zIndex: 10 + idx,
                      borderTop: `1.5px solid ${style.borderColor}`,
                      borderLeft: '1px solid rgba(255, 255, 255, 0.42)',
                      borderRight: '1px solid rgba(255, 255, 255, 0.42)',
                      boxShadow: `inset 0 2px 4px rgba(255,255,255,0.58), inset 0 -5px 12px rgba(0,0,0,0.28), 0 -4px 14px rgba(0,0,0,0.34), ${style.glow}`,
                    }}
                    className={`relative overflow-hidden w-full min-h-[64px] sm:min-h-[70px] rounded-t-[20px] rounded-b-[6px] px-4 sm:px-5 pt-3 pb-5 flex items-start justify-between gap-3 text-white text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                      idx > 0 ? '-mt-[18px]' : ''
                    }`}
                  >
                    <LiquidGlassTabOverlay
                      causticColor={style.causticColor}
                      bubbles={style.bubbles}
                    />

                    <span className="relative z-10 flex items-baseline gap-3 min-w-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]">
                      <span className="text-base sm:text-lg font-mono font-bold text-white/82 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[20px] sm:text-[23px] font-extrabold tracking-tight leading-tight truncate">
                        {style.label}
                      </span>
                    </span>
                    <span className="relative z-10 shrink-0 text-[13px] sm:text-[15px] font-semibold tabular-nums text-white/95 pt-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]">
                      {count} {count === 1 ? 'service' : 'services'}
                    </span>
                  </motion.button>
                );
              })}
            </nav>

            {/* Front Frosted Champagne-Gold Glass Pocket Cover */}
            <div className="relative z-[120] -mt-[18px]">
              {/* Polished Metallic Silver Paperclip clipped onto top-right pocket rim */}
              <SilverPaperclipSvg className="absolute -top-[26px] right-7 sm:right-10 w-8 sm:w-9 h-[68px] sm:h-[76px] z-30 -rotate-[4deg]" />

              <div
                className="relative rounded-[26px] p-5 sm:p-7 text-[#1B1610] overflow-hidden"
                style={{
                  background:
                    'linear-gradient(142deg, rgba(242, 240, 232, 0.94) 0%, rgba(232, 223, 200, 0.90) 36%, rgba(212, 191, 146, 0.92) 72%, rgba(195, 166, 110, 0.96) 100%)',
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                  borderTop: '1.5px solid rgba(255, 255, 255, 0.85)',
                  borderLeft: '1.5px solid rgba(255, 255, 255, 0.52)',
                  borderRight: '1.5px solid rgba(255, 244, 214, 0.45)',
                  borderBottom: '1.5px solid rgba(138, 106, 52, 0.35)',
                  boxShadow:
                    'inset 0 2px 6px rgba(255, 255, 255, 0.78), inset -12px -16px 32px rgba(154, 118, 56, 0.28), 0 -10px 26px rgba(0, 0, 0, 0.28), 0 24px 48px rgba(0, 0, 0, 0.48)',
                }}
              >
                {/* Sculpted Pearlescent Liquid-Glass Sweeping Reflection on Pocket Surface */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 540 360"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  <defs>
                    <linearGradient id="pocket-specular" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
                      <stop offset="45%" stopColor="#FFFBF0" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#FFE4A3" stopOpacity="0.44" />
                    </linearGradient>
                    <linearGradient id="pocket-ridge" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
                      <stop offset="65%" stopColor="#F5DFA8" stopOpacity="0.12" />
                      <stop offset="100%" stopColor="#FFF5D6" stopOpacity="0.58" />
                    </linearGradient>
                  </defs>
                  {/* Soft sweeping glass wave on right half */}
                  <path
                    d="M 290 0 C 375 85, 488 180, 446 300 C 428 345, 360 360, 305 360 L 540 360 L 540 0 Z"
                    fill="url(#pocket-specular)"
                    opacity="0.45"
                  />
                  {/* Sculpted inner curved glass refraction ridge (signature detail from reference) */}
                  <path
                    d="M 332 108 C 420 154, 468 242, 412 320 C 372 356, 295 352, 260 310"
                    fill="none"
                    stroke="url(#pocket-ridge)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    opacity="0.58"
                  />
                  {/* Crisp top glass rim reflection */}
                  <rect
                    x="14"
                    y="3"
                    width="512"
                    height="4"
                    rx="2"
                    fill="#FFFFFF"
                    opacity="0.72"
                  />
                </svg>

                <div className="relative z-10 space-y-5">
                  <div className="space-y-1.5 pr-10">
                    <div className="text-[14px] font-medium text-[#2B251D]/85 tabular-nums">
                      {FULL_BOOKING_SERVICES.length} Services
                    </div>
                    <h2
                      className="text-[32px] sm:text-[38px] font-black tracking-[-0.03em] text-[#17130E] leading-[0.98]"
                      style={{
                        fontFamily: 'var(--font-heading)',
                        fontStretch: 'expanded',
                      }}
                    >
                      Book Me
                    </h2>
                    <p className="text-[13px] sm:text-[14px] text-[#2F271E]/88 leading-relaxed pt-1 max-w-[330px]">
                      Pick a tab above, start a Quick Booking, or open the Full List.
                    </p>
                  </div>

                  {/* Frosted Glass Quick Booking Tile + User's Saved Bookings */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <motion.button
                      type="button"
                      whileHover={{ y: -3, scale: 1.015 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        playIpodSound('select');
                        onOpenQuickBooking();
                      }}
                      aria-label="Start Quick Booking"
                      className="relative overflow-hidden rounded-[24px] p-4 min-h-[148px] sm:min-h-[164px] flex flex-col items-center justify-center gap-2 text-[#17130E] cursor-pointer transition-shadow"
                      style={{
                        background:
                          'linear-gradient(155deg, rgba(255, 253, 248, 0.72) 0%, rgba(235, 224, 202, 0.56) 60%, rgba(214, 196, 162, 0.62) 100%)',
                        border: '2px dashed rgba(255, 255, 255, 0.82)',
                        boxShadow:
                          'inset 0 2px 6px rgba(255, 255, 255, 0.78), 0 12px 24px rgba(48, 34, 12, 0.16)',
                      }}
                    >
                      <span className="w-12 h-12 rounded-full bg-[#191611] text-white flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.28)]">
                        <Plus className="w-5 h-5" strokeWidth={2.4} />
                      </span>
                      <span className="text-[14px] font-extrabold text-[#17130E] tracking-tight pt-0.5">
                        Quick Booking
                      </span>
                      <span className="text-[12px] font-medium text-[#524638] tabular-nums">
                        All {FULL_BOOKING_SERVICES.length} services
                      </span>
                    </motion.button>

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
                          whileHover={{ y: -3 }}
                          transition={{ duration: 0.22 }}
                          onClick={() => {
                            playIpodSound('click');
                            setSelectedSavedCard(item);
                          }}
                          className={`relative overflow-hidden rounded-[24px] ${cardTheme.bgClass} text-white p-4 min-h-[148px] sm:min-h-[164px] flex flex-col justify-between text-left border border-white/35 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.45),0_12px_24px_rgba(20,19,17,0.26)] active:scale-[0.98] transition-transform cursor-pointer group`}
                        >
                          <CardPatternArtwork themeId={item.theme} />

                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <span className="text-[12px] font-semibold tracking-wide text-white/90 tabular-nums">
                              {formatCountdownLabel(item.date)}
                            </span>
                            <span className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
                            </span>
                          </div>

                          <div className="relative z-10 mt-auto pt-3">
                            <div className="text-sm sm:text-[15px] font-bold leading-snug line-clamp-2">
                              {item.service}
                            </div>
                            <div className="text-[12px] text-white/85 mt-0.5 truncate tabular-nums">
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
        </div>

        {/* Frosted Liquid-Glass Full List Pill Button Below Folder */}
        {onOpenFullList && (
          <div className="relative z-10 mt-5 max-w-[540px] mx-auto flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                playIpodSound('click');
                onOpenFullList();
              }}
              className="rounded-full min-h-[46px] px-6 py-2.5 text-sm font-bold tracking-tight inline-flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer text-[#17130E] transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
              style={{
                background:
                  'linear-gradient(145deg, rgba(246, 241, 228, 0.92) 0%, rgba(218, 192, 138, 0.92) 100%)',
                border: '1.5px solid rgba(255, 255, 255, 0.72)',
                boxShadow:
                  'inset 0 2px 4px rgba(255, 255, 255, 0.8), 0 12px 26px rgba(0, 0, 0, 0.42)',
              }}
            >
              <List className="w-4 h-4 text-[#17130E]" strokeWidth={2.4} />
              <span>Full List ({BOOK_ME_PRESETS.length})</span>
              <ArrowRight className="w-4 h-4 text-[#17130E]/80" strokeWidth={2.4} />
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
                        {formatFriendlyDate(selectedSavedCard.date)} ·{' '}
                        {formatTime12h(selectedSavedCard.time)}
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
