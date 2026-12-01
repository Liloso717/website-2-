/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Calendar,
  CalendarDays,
  Check,
  Globe2,
  ImagePlus,
  Minus,
  Music2,
  Plus,
  Radio,
  Search,
  Send,
  Shirt,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { GoogleCalendarEvent } from '../services/calendar';
import {
  BIZ_CONTACT,
  RADIO_AD_PLANS,
  submitEventTicketBooking,
  submitRadioAdSlotBooking,
  submitSiteSponsorBooking,
  submitTourCityRequest,
  subscribeBookingAvailability,
  subscribeRadioAdSlots,
  subscribeSiteSponsors,
  subscribeTourCityRequests,
} from '../services/community';
import {
  BookingAvailabilitySlot,
  buildSafeISODateTime,
  PendingBooking,
  RadioAdSlot,
  RadioAdSlotAccent,
  RadioAdSlotPlan,
  SiteSponsor,
  SiteSponsorAccent,
  SiteSponsorTier,
  TourCityRequest,
} from '../types';
import { StudioTab } from './CollabsModal';
import { ModalStaggerGroup, ModalStaggerItem } from './ModalStagger';
import { playIpodSound } from '../utils/ipodSounds';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';
import { SPONSOR_ACCENT_PALETTES, SponsorFrameCard } from './SiteSponsorFrameSlot';
import { EventsProfileTicketsCard } from './EventsProfileTicketsCard';

const Live3DTourGlobe = lazy(() =>
  import('./Live3DTourGlobe').then((m) => ({ default: m.Live3DTourGlobe }))
);

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export type BookingSubView =
  | 'menu'
  | 'tour-map'
  | 'book-me'
  | 'tickets'
  | 'billboard'
  | 'commercial'
  | 'collab'
  | 'sponsor'
  | 'radio-ads'
  | 'virtual-ambassador'
  | 'irl-ambassador';

type BookMeGroupId = 'ads' | 'sponsorships' | 'partnerships' | 'collabs' | 'book-me';

interface BookMePresetItem {
  label: string;
  value: string;
  detail: string;
  group: BookMeGroupId;
  routeTo?: BookingSubView;
}

const BOOK_ME_GROUPS: { id: BookMeGroupId; label: string; subtitle: string; code: string }[] = [
  {
    id: 'ads',
    label: 'Ad Slots & Advertisements',
    subtitle: 'Choose your ad placement (Radio, Main Page, Music, Visuals, Social or Custom), schedule & budget',
    code: '01',
  },
  {
    id: 'sponsorships',
    label: 'Sponsorships',
    subtitle: 'Choose where your brand is sponsored across the site, digital closet, events or custom spots',
    code: '02',
  },
  {
    id: 'partnerships',
    label: 'Partnerships',
    subtitle: 'Virtual Brand Ambassador (digital closet), IRL Brand Ambassador, co-branded drops & equity deals',
    code: '03',
  },
  {
    id: 'collabs',
    label: 'Collabs',
    subtitle: 'Brand collabs, music features, music videos & creator reels',
    code: '04',
  },
  {
    id: 'book-me',
    label: 'Book Me · Appearances & Sessions',
    subtitle: 'Tour stops, meet & greets, meetups, club walk-throughs, studio sessions, acting & speaking',
    code: '05',
  },
];

const BOOK_ME_PRESETS: BookMePresetItem[] = [
  // 01. AD SLOTS & ADVERTISEMENTS
  {
    label: 'Flexible Ad Slots (Choose Your Placement)',
    value: 'Radio Ad Slots',
    detail: 'Pick where your ad runs (Radio On-Air, Main Page, Music, Visuals, Social or Custom), choose Hourly/Daily/Weekly & set your budget',
    group: 'ads',
    routeTo: 'radio-ads',
  },
  {
    label: 'Digital Billboards',
    value: 'Billboards',
    detail: 'Pick the exact city, highway, or LED billboard location',
    group: 'ads',
    routeTo: 'billboard',
  },
  {
    label: 'Commercial Spot',
    value: 'Commercial',
    detail: '15s Vertical Reels, 30s Broadcast Spots & 60s Brand Films',
    group: 'ads',
    routeTo: 'commercial',
  },
  {
    label: 'Pay Me to Post',
    value: 'Pay Me to Post',
    detail: 'Sponsored IG posts, stories, TikTok & X shoutouts',
    group: 'ads',
  },
  {
    label: 'Promo & Endorsements',
    value: 'Promo / Advertising & Endorsements',
    detail: 'Paid music push, product & lifestyle endorsements',
    group: 'ads',
  },
  // 02. SPONSORSHIPS
  {
    label: 'Flexible Site & Brand Sponsorship',
    value: 'Site Sponsor · Main Page Top Frame',
    detail: 'Choose where your brand is featured (Top Frame, Music/Radio, Visuals, Calendar, Club, Digital Closet or Custom) & set your schedule',
    group: 'sponsorships',
    routeTo: 'sponsor',
  },
  {
    label: 'IRL Event Sponsorship',
    value: 'IRL Sponsors',
    detail: 'Sponsor live events, pop-ups, tour stops & venue branding',
    group: 'sponsorships',
  },
  // 03. PARTNERSHIPS
  {
    label: 'Virtual Brand Ambassador',
    value: 'Virtual Brand Ambassador',
    detail: 'Placement or sponsorship fee to feature your products in the avatar’s interactive digital closet',
    group: 'partnerships',
    routeTo: 'virtual-ambassador',
  },
  {
    label: 'IRL Brand Ambassador',
    value: 'IRL Brand Ambassador',
    detail: 'Sponsorship fee for real-world styling, live shows, pop-ups, shoots & social fitchecks',
    group: 'partnerships',
    routeTo: 'irl-ambassador',
  },
  {
    label: 'Co-Branded Merch / Capsule Partner',
    value: 'Co-Branded Merch / Capsule Partner',
    detail: 'Joint streetwear, accessories & limited-edition product drops',
    group: 'partnerships',
  },
  {
    label: 'Media, Radio & Label Partnership',
    value: 'Media / Radio / Label Partnership',
    detail: 'Distribution, playlist curation, studio & cross-media alliances',
    group: 'partnerships',
  },
  {
    label: 'Equity & Joint Venture Partnership',
    value: 'Equity / Joint Venture Partnership',
    detail: 'Long-term business ventures, hospitality & creative equity deals',
    group: 'partnerships',
  },
  // 04. COLLABS
  {
    label: 'Brand Collabs',
    value: 'Brand Collabs',
    detail: 'Capsule drops, sync licensing & creative brand collabs',
    group: 'collabs',
    routeTo: 'collab',
  },
  {
    label: 'Music Feature / Collab',
    value: 'Music Feature',
    detail: 'Direct studio verse, hook, single or album feature',
    group: 'collabs',
  },
  {
    label: 'Video / Music Video',
    value: 'Video / Music Video',
    detail: 'Music video cameo or full visual shoot',
    group: 'collabs',
  },
  {
    label: 'Reels / Shorts Collab',
    value: 'Reels / Shorts',
    detail: 'IG Reels, TikTok or YouTube Shorts collab',
    group: 'collabs',
  },
  // 04. BOOK ME — IRL & LIVE APPEARANCES
  {
    label: 'Live Booking & Tour Calendar',
    value: '__OPEN_LIVE_CALENDAR__',
    detail: 'View real-time open dates, events & request your date on the live calendar',
    group: 'book-me',
  },
  {
    label: 'Interactive 3D Booking & Tour Globe',
    value: 'Interactive 3D Booking & Tour Globe',
    detail: 'Spin Earth, explore active tour stops & request your city',
    group: 'book-me',
    routeTo: 'tour-map',
  },
  {
    label: 'City Stop for Tour',
    value: 'City Stop for Tour',
    detail: 'Request your city & favorite song for the next tour stop',
    group: 'book-me',
    routeTo: 'tickets',
  },
  {
    label: 'Meet & Greet',
    value: 'Meet & Greet',
    detail: 'VIP fan meet & greet, photos, autographs & backstage hangout',
    group: 'book-me',
  },
  {
    label: 'Pop-Up Shops',
    value: 'Pop-Up Shops',
    detail: 'Book a branded pop-up shop appearance, merch activation & live shopping event',
    group: 'book-me',
  },
  {
    label: 'Host IRL Meetup',
    value: 'Host IRL Meetup',
    detail: 'In-person fan meetup, Q&A & photos',
    group: 'book-me',
  },
  {
    label: 'Private Studio Listening',
    value: 'Private Studio Listening Experience',
    detail: 'Nashville studio playback & unreleased catalog preview',
    group: 'book-me',
  },
  {
    label: 'Walk Through',
    value: 'Walk Through',
    detail: 'Club, venue or VIP host appearance',
    group: 'book-me',
  },
  {
    label: 'Work Out With Me',
    value: 'Work Out With Me',
    detail: '1-on-1 or group gym training & studio hangout',
    group: 'book-me',
  },
  {
    label: 'Model / Actor Roles',
    value: 'Model / Actor Roles',
    detail: 'Editorial shoots, film, TV & campaign roles',
    group: 'book-me',
  },
  {
    label: 'Guest Speaker',
    value: 'Guest Speaker (Talk Shows / Podcasts)',
    detail: 'Talk shows, podcasts, interviews & panels',
    group: 'book-me',
  },
  {
    label: 'Consultations',
    value: 'Consultations',
    detail: '1-on-1 artist strategy, branding & rollout session',
    group: 'book-me',
  },
  {
    label: 'Stream Cameo',
    value: 'Stream Cameo',
    detail: 'Twitch, Kick, YouTube or IG Live appearance',
    group: 'book-me',
  },
];

/* -------------------------------------------------------------------------- */
/* Tactile Folder Hardware & Hand-Torn Paper Primitives                       */
/* -------------------------------------------------------------------------- */

function SilverPaperclipSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 56 124"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ filter: 'drop-shadow(2px 4px 4px rgba(0, 0, 0, 0.32))' }}
    >
      <defs>
        <linearGradient id="paperclip-metal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5F7FA" />
          <stop offset="30%" stopColor="#A6ADB7" />
          <stop offset="58%" stopColor="#58606B" />
          <stop offset="82%" stopColor="#E4E7EC" />
          <stop offset="100%" stopColor="#7C838E" />
        </linearGradient>
      </defs>
      <path
        d="M17 18 L17 92 C17 104 37 104 37 92 L37 22 C37 9 11 9 11 22 L11 86 C11 95 29 95 29 86 L29 30"
        stroke="url(#paperclip-metal)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.2 19 L16.2 91 C16.2 102 35.8 102 35.8 91 L35.8 22 C35.8 10.5 11.8 10.5 11.8 22 L11.8 85"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChromeBinderClipSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 112 96"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      style={{ filter: 'drop-shadow(-2px 6px 8px rgba(0, 0, 0, 0.4))' }}
    >
      <defs>
        <linearGradient id="binder-body" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F1F3F6" />
          <stop offset="22%" stopColor="#B8BEC7" />
          <stop offset="48%" stopColor="#525862" />
          <stop offset="72%" stopColor="#D8DDE5" />
          <stop offset="100%" stopColor="#7B828E" />
        </linearGradient>
        <linearGradient id="binder-wire" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#8E96A3" />
          <stop offset="100%" stopColor="#3F454F" />
        </linearGradient>
      </defs>
      {/* Wire handle loops extending right */}
      <path
        d="M52 38 L88 28 C102 24 106 36 105 48 C104 60 100 72 86 68 L52 58"
        stroke="url(#binder-wire)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M54 41 L86 33 C97 30 100 39 99 48 C98 57 95 66 84 63 L54 55"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Rolled metal clamp jaws */}
      <rect x="6" y="14" width="48" height="68" rx="4" fill="url(#binder-body)" />
      <rect x="6" y="14" width="7" height="68" rx="3" fill="#8C939F" />
      <line x1="15" y1="16" x2="15" y2="80" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" />
      <line x1="51" y1="16" x2="51" y2="80" stroke="rgba(15,23,42,0.35)" strokeWidth="1.4" />
      {/* Clamp shoulder ridges */}
      <rect x="46" y="30" width="12" height="12" rx="3" fill="url(#binder-body)" />
      <rect x="46" y="54" width="12" height="12" rx="3" fill="url(#binder-body)" />
    </svg>
  );
}

// 5 realistic hand-torn school notebook silhouettes kept safely within the outer 0.4%–2.1% edge so wording is never clipped
const TORN_NOTEBOOK_CLIP_0 =
  'polygon(1.6% 2.1%, 5.4% 0.8%, 10.2% 1.8%, 15.8% 0.6%, 22.1% 1.6%, 28.9% 0.5%, 35.6% 1.7%, 42.4% 0.6%, 49.5% 1.5%, 56.2% 0.5%, 63.4% 1.6%, 70.1% 0.6%, 77.2% 1.7%, 84.1% 0.5%, 90.8% 1.6%, 96.4% 0.8%, 98.8% 2.2%, 99.6% 14%, 98.5% 27%, 99.6% 41%, 98.4% 56%, 99.5% 70%, 98.5% 84%, 99.2% 96.8%, 95.6% 98.9%, 89.2% 97.9%, 82.4% 99.3%, 75.1% 98.1%, 67.8% 99.4%, 60.4% 98.2%, 52.8% 99.3%, 45.2% 98.1%, 37.6% 99.4%, 29.8% 98.2%, 22.4% 99.2%, 14.9% 98.1%, 7.8% 99.1%, 1.4% 97.8%, 0.6% 86%, 1.7% 72%, 0.5% 58%, 1.6% 43%, 0.6% 29%, 1.7% 15%)';

const TORN_NOTEBOOK_CLIP_1 =
  'polygon(1.2% 1.7%, 6.8% 0.5%, 13.4% 1.8%, 20.1% 0.6%, 27.6% 1.7%, 34.8% 0.5%, 42.1% 1.6%, 49.8% 0.5%, 57.4% 1.8%, 64.9% 0.6%, 72.5% 1.6%, 79.8% 0.5%, 87.2% 1.8%, 94.1% 0.7%, 98.9% 2.1%, 99.5% 18%, 98.3% 34%, 99.6% 50%, 98.4% 66%, 99.5% 82%, 98.7% 97.6%, 92.8% 99.2%, 85.4% 98.1%, 77.9% 99.3%, 70.2% 98.1%, 62.6% 99.4%, 54.8% 98.2%, 47.1% 99.3%, 39.4% 98.1%, 31.8% 99.2%, 24.1% 98.2%, 16.5% 99.3%, 9.1% 98.1%, 1.6% 98.8%, 0.6% 83%, 1.6% 67%, 0.5% 50%, 1.6% 33%, 0.6% 17%)';

const TORN_NOTEBOOK_CLIP_2 =
  'polygon(1.5% 1.9%, 7.9% 0.6%, 14.8% 1.7%, 22.4% 0.5%, 30.1% 1.8%, 37.9% 0.6%, 45.6% 1.6%, 53.4% 0.5%, 61.2% 1.7%, 69.1% 0.6%, 76.8% 1.8%, 84.5% 0.5%, 92.1% 1.7%, 98.5% 1.2%, 99.5% 16%, 98.4% 31%, 99.5% 47%, 98.3% 63%, 99.4% 79%, 98.4% 96.9%, 91.6% 99.2%, 83.8% 98.1%, 75.9% 99.3%, 68.1% 98.2%, 60.2% 99.4%, 52.3% 98.1%, 44.5% 99.3%, 36.6% 98.2%, 28.8% 99.3%, 20.9% 98.1%, 13.1% 99.2%, 5.4% 98.1%, 1.2% 97.4%, 0.6% 81%, 1.7% 65%, 0.5% 49%, 1.6% 32%, 0.7% 16%)';

const TORN_NOTEBOOK_CLIP_3 =
  'polygon(1.4% 1.8%, 8.4% 0.6%, 16.1% 1.7%, 24.2% 0.5%, 32.1% 1.8%, 40.3% 0.6%, 48.2% 1.6%, 56.4% 0.5%, 64.2% 1.8%, 72.1% 0.6%, 80.2% 1.7%, 88.1% 0.5%, 95.8% 1.6%, 98.9% 2.1%, 99.6% 20%, 98.4% 38%, 99.5% 56%, 98.3% 74%, 99.2% 91%, 98.2% 98.1%, 90.4% 99.3%, 82.1% 98.1%, 73.8% 99.3%, 65.4% 98.2%, 57.1% 99.4%, 48.8% 98.1%, 40.4% 99.3%, 32.1% 98.2%, 23.8% 99.3%, 15.4% 98.1%, 7.2% 99.1%, 1.4% 97.6%, 0.5% 80%, 1.6% 62%, 0.6% 44%, 1.7% 26%, 0.7% 12%)';

const TORN_NOTEBOOK_CLIP_4 =
  'polygon(1.5% 1.6%, 7.2% 0.5%, 14.1% 1.8%, 21.5% 0.6%, 29.2% 1.7%, 36.8% 0.5%, 44.5% 1.7%, 52.1% 0.6%, 59.8% 1.8%, 67.4% 0.5%, 75.1% 1.6%, 82.8% 0.6%, 90.4% 1.7%, 97.2% 0.9%, 99.2% 15%, 98.3% 32%, 99.6% 49%, 98.4% 66%, 99.4% 83%, 98.5% 97.4%, 92.1% 99.2%, 84.5% 98.1%, 76.8% 99.3%, 69.1% 98.2%, 61.4% 99.4%, 53.8% 98.1%, 46.1% 99.3%, 38.4% 98.2%, 30.8% 99.3%, 23.1% 98.1%, 15.4% 99.2%, 7.8% 98.1%, 1.5% 97.9%, 0.6% 82%, 1.6% 65%, 0.5% 48%, 1.7% 31%, 0.6% 14%)';

const TORN_NOTEBOOK_CLIPS = [
  TORN_NOTEBOOK_CLIP_0,
  TORN_NOTEBOOK_CLIP_1,
  TORN_NOTEBOOK_CLIP_2,
  TORN_NOTEBOOK_CLIP_3,
  TORN_NOTEBOOK_CLIP_4,
] as const;

const THUMBTACK_PALETTES = [
  { top: '#FF7B7B', mid: '#DC2626', rim: '#7F1D1D', spec: '#FFE4E6' }, // Classic crimson red
  { top: '#FDE68A', mid: '#D97706', rim: '#78350F', spec: '#FFFBEB' }, // Warm brass gold
  { top: '#93C5FD', mid: '#2563EB', rim: '#1E3A8A', spec: '#EFF6FF' }, // Cobalt pushpin
  { top: '#6EE7B7', mid: '#059669', rim: '#064E3B', spec: '#ECFDF5' }, // Emerald pushpin
  { top: '#F9A8D4', mid: '#DB2777', rim: '#831843', spec: '#FDF2F8' }, // Rose pushpin
] as const;

function ThumbtackPinSvg({
  variant = 0,
  className = '',
}: {
  variant?: number;
  className?: string;
}) {
  const palette = THUMBTACK_PALETTES[variant % THUMBTACK_PALETTES.length];
  const gradId = `thumbtack-dome-${variant % THUMBTACK_PALETTES.length}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id={gradId} cx="34%" cy="28%" r="68%">
          <stop offset="0%" stopColor={palette.spec} />
          <stop offset="28%" stopColor={palette.top} />
          <stop offset="72%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.rim} />
        </radialGradient>
        <linearGradient id={`tack-needle-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {/* Soft angled cast shadow on the notebook paper */}
      <ellipse cx="36" cy="40" rx="15" ry="11" fill="rgba(15, 10, 6, 0.34)" />
      {/* Tiny punctured paper pinhole shadow */}
      <circle cx="31" cy="39" r="2.2" fill="rgba(20, 14, 10, 0.65)" />

      {/* Short angled steel pin entering the sheet */}
      <path
        d="M31 38 L28.5 29.5"
        stroke={`url(#tack-needle-${variant})`}
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Lower bevel collar ring */}
      <circle
        cx="28"
        cy="26"
        r="14.5"
        fill={palette.rim}
        opacity="0.95"
      />

      {/* Glossy 3D domed thumbtack head */}
      <circle cx="27.5" cy="24.5" r="14" fill={`url(#${gradId})`} />

      {/* Inner beveled cap lip */}
      <circle
        cx="27.5"
        cy="24.5"
        r="10.2"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.2"
      />

      {/* Crisp curved specular highlight */}
      <ellipse
        cx="22.8"
        cy="19.2"
        rx="4.8"
        ry="2.6"
        transform="rotate(-28 22.8 19.2)"
        fill="rgba(255,255,255,0.68)"
      />
    </svg>
  );
}

function CrinkledNotebookScrap({
  children,
  variant = 0,
  tiltDeg = 0,
  className = '',
  showPaperclip = false,
}: {
  children: React.ReactNode;
  variant?: 0 | 1 | 2 | 3 | 4;
  tiltDeg?: number;
  className?: string;
  showPaperclip?: boolean;
}) {
  const clipPath = TORN_NOTEBOOK_CLIPS[variant % TORN_NOTEBOOK_CLIPS.length];
  const underClipPath = TORN_NOTEBOOK_CLIPS[(variant + 2) % TORN_NOTEBOOK_CLIPS.length];
  const pinPositionClass = showPaperclip
    ? 'left-1/2 -translate-x-1/2 -top-4'
    : variant % 2 === 0
    ? 'left-1/2 -translate-x-1/2 -top-3.5'
    : 'right-8 sm:right-12 -top-3.5';

  return (
    <div
      className="relative"
      style={{
        filter:
          'drop-shadow(0 12px 22px rgba(0, 0, 0, 0.52)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.34))',
        transform: `rotate(${(tiltDeg * 0.22).toFixed(2)}deg)`,
      }}
    >
      {/* 3D Glossy Thumbtack pinning each torn notebook paper sheet to the desk */}
      <ThumbtackPinSvg
        variant={variant}
        className={`absolute ${pinPositionClass} w-8 sm:w-9 h-8 sm:h-9 z-30`}
      />

      {/* Raw frayed paper-pulp backing edge peeking 2px past the torn perimeter */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[2px] opacity-90"
        style={{
          backgroundColor: '#FFFDF7',
          clipPath: underClipPath,
          transform: `translate(${variant % 2 === 0 ? '1.5px' : '-1.5px'}, 1px)`,
        }}
      />

      <div
        className={`relative text-[#12100E] antialiased overflow-hidden ${className}`}
        style={{
          backgroundColor: '#FAF8F2',
          backgroundImage: [
            // Softened cobalt-blue school notebook horizontal rules so ink wording stays razor clear
            'repeating-linear-gradient(180deg, transparent 0px, transparent 27px, rgba(66, 128, 190, 0.16) 27px, rgba(66, 128, 190, 0.16) 28px)',
            // Clean bright ivory loose-leaf paper sheet tone for maximum legibility
            'linear-gradient(180deg, #FCFBF6 0%, #F8F5EC 55%, #F3EFE3 100%)',
          ].join(', '),
          backgroundPosition: '0 14px, 0 0',
          clipPath,
        }}
      >
        {/* Classic crimson-red vertical school notebook margin rule kept clear of text */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-5 sm:left-8 w-[1.25px] bg-[#CC5252]/34"
        />

        {/* Ultra-subtle paper grain */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(74, 60, 42, 0.2) 0.6px, transparent 0.6px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

function WoodWritingDesk({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative rounded-2xl p-3.5 sm:p-5 space-y-4 animate-fadeIn overflow-hidden"
      style={{
        backgroundColor: '#2B1C11',
        backgroundImage: [
          'radial-gradient(ellipse at 50% 20%, rgba(126, 86, 52, 0.34) 0%, rgba(43, 28, 17, 0.48) 55%, rgba(18, 11, 6, 0.88) 100%)',
          'repeating-linear-gradient(180deg, rgba(255,220,180,0.035) 0px, rgba(255,220,180,0.035) 2px, transparent 2px, transparent 9px, rgba(0,0,0,0.16) 9px, rgba(0,0,0,0.16) 11px, transparent 11px, transparent 26px)',
          'linear-gradient(90deg, #25170D 0%, #3E2919 30%, #322013 58%, #412B1A 82%, #24160C 100%)',
        ].join(', '),
        boxShadow: 'inset 0 1px 0 rgba(255, 224, 190, 0.12), 0 18px 40px rgba(0, 0, 0, 0.48)',
      }}
    >
      {/* Scattered irregular torn notebook fiber shreds resting on the dark walnut desk */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span
          className="absolute top-3 left-5 w-3.5 h-2 bg-[#EFECE3]/85 rotate-[24deg]"
          style={{ clipPath: 'polygon(10% 0%, 95% 20%, 80% 100%, 0% 75%)' }}
        />
        <span
          className="absolute top-6 right-12 w-2 h-4 bg-[#EFECE3]/80 -rotate-[16deg]"
          style={{ clipPath: 'polygon(25% 0%, 100% 15%, 70% 100%, 0% 80%)' }}
        />
        <span
          className="absolute top-1/3 left-2.5 w-2.5 h-3.5 bg-[#E6E1D4]/75 rotate-[46deg]"
          style={{ clipPath: 'polygon(0% 15%, 85% 0%, 100% 85%, 20% 100%)' }}
        />
        <span
          className="absolute top-[58%] right-3 w-3 h-1.5 bg-[#EFECE3]/80 -rotate-[28deg]"
          style={{ clipPath: 'polygon(0% 20%, 90% 0%, 100% 90%, 15% 100%)' }}
        />
        <span
          className="absolute bottom-14 right-6 w-3.5 h-1.5 bg-[#EFECE3]/75 -rotate-[34deg]"
          style={{ clipPath: 'polygon(15% 0%, 100% 25%, 85% 100%, 0% 70%)' }}
        />
        <span
          className="absolute bottom-6 left-11 w-2.5 h-2 bg-[#E6E1D4]/70 rotate-[18deg]"
          style={{ clipPath: 'polygon(0% 30%, 80% 0%, 100% 75%, 25% 100%)' }}
        />
      </div>

      <div className="relative z-10 space-y-6">{children}</div>
    </div>
  );
}

interface TourModalProps {
  currentUser: FirebaseUser | null;
  calendarSuccessEvent: GoogleCalendarEvent | null;
  setCalendarSuccessEvent: React.Dispatch<React.SetStateAction<GoogleCalendarEvent | null>>;
  tourDatesLoading: boolean;
  tourBookingForm: {
    city: string;
    venue: string;
    date: string;
    time: string;
    type: string;
    notes: string;
  };
  setTourBookingForm: React.Dispatch<
    React.SetStateAction<{
      city: string;
      venue: string;
      date: string;
      time: string;
      type: string;
      notes: string;
    }>
  >;
  setPendingBooking: React.Dispatch<React.SetStateAction<PendingBooking | null>>;
  onSignInCalendar: () => void;
  onCopyEmail: (e?: React.MouseEvent) => void;
  onCopyPhone?: (e?: React.MouseEvent) => void;
  onOpenCalendar?: (dateKey?: string) => void;
  onOpenMusicPlayer?: () => void;
  onCloseModal?: () => void;
  onSponsorPublished?: (sponsor: SiteSponsor) => void;
  onRadioAdPublished?: (slot: RadioAdSlot) => void;
  initialSubView?: BookingSubView;
  renderCollabsStudio?: (tab: StudioTab) => React.ReactNode;
  isOwnerAdmin?: boolean;
  hasProfile?: boolean;
  isVipMember?: boolean;
  onOpenProfile?: () => void;
  onOpenVipUpgrade?: () => void;
}

const FLEX_AD_QUICK_DAYS = [1, 3, 5, 7, 14, 30] as const;

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
    ? new Date(`${dateKey}T12:00:00`)
    : new Date();
  base.setDate(base.getDate() + deltaDays);
  return toLocalDateKey(base);
}

function countRangeDays(startKey: string, endKey: string): number {
  const s = Date.parse(`${startKey}T00:00:00`);
  const e = Date.parse(`${endKey}T00:00:00`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.max(1, Math.min(365, Math.round((e - s) / 86_400_000) + 1));
}

function formatFlexibleDateSpan(startKey: string, endKey: string): string {
  const days = countRangeDays(startKey, endKey);
  if (!startKey) return `${days} ${days === 1 ? 'Day' : 'Days'}`;
  if (days <= 1 || !endKey || startKey === endKey) return `${startKey} (1 Day)`;
  return `${startKey} → ${endKey} (${days} Days)`;
}

function mapDaysToSponsorTier(days: number): SiteSponsorTier {
  if (days <= 3) return '1-Day Frame';
  if (days <= 14) return '7-Day Frame';
  if (days <= 60) return '30-Day Frame';
  return 'Season Partner';
}

const SPONSOR_BADGE_OPTIONS = ['SPONSOR', 'PARTNER', 'FEATURED', 'OFFICIAL'] as const;

const RADIO_AD_ACCENTS: Record<
  RadioAdSlotAccent,
  { label: string; swatch: string; gradient: string; badgeBg: string }
> = {
  orange: {
    label: 'Signal Orange',
    swatch: 'linear-gradient(135deg, #F14C1A, #FF8E24)',
    gradient: 'from-[#3B170A] via-[#24110B] to-[#130C0A] border-[#FF8E24]/55',
    badgeBg: 'bg-[#F14C1A] text-white',
  },
  cobalt: {
    label: 'Radio Cobalt',
    swatch: 'linear-gradient(135deg, #1D4ED8, #38BDF8)',
    gradient: 'from-[#0E1F3E] via-[#101829] to-[#0B0F1A] border-[#38BDF8]/55',
    badgeBg: 'bg-[#2563EB] text-white',
  },
  gold: {
    label: 'Studio Gold',
    swatch: 'linear-gradient(135deg, #CA8A04, #FDE047)',
    gradient: 'from-[#332409] via-[#1E170A] to-[#120F0A] border-[#F3D98B]/55',
    badgeBg: 'bg-[#D97706] text-white',
  },
  emerald: {
    label: 'On-Air Green',
    swatch: 'linear-gradient(135deg, #059669, #34D399)',
    gradient: 'from-[#0A2C22] via-[#0B1E19] to-[#0A1311] border-[#34D399]/55',
    badgeBg: 'bg-[#059669] text-white',
  },
  rose: {
    label: 'Hot Rose',
    swatch: 'linear-gradient(135deg, #BE123C, #FB7185)',
    gradient: 'from-[#380E1B] via-[#210D14] to-[#130A0D] border-[#FB7185]/55',
    badgeBg: 'bg-[#E11D48] text-white',
  },
};

const RADIO_PAYMENT_METHODS = ['Card', 'Apple Pay', 'Cash App', 'Invoice'] as const;

// Toggles a placement zone on/off, always keeping at least one selected
function toggleZone<T extends string>(prev: T[], zone: T): T[] {
  if (!prev.includes(zone)) return [...prev, zone];
  return prev.length > 1 ? prev.filter((item) => item !== zone) : prev;
}

function ZoneToggleButton({
  zone,
  selected,
  onToggle,
}: {
  zone: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        playIpodSound('click');
        onToggle();
      }}
      className={`px-3 py-2 min-h-[44px] rounded-lg border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
        selected
          ? 'bg-[#C84B1C] border-[#C84B1C] text-white'
          : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
      }`}
    >
      <span>{zone}</span>
      {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
    </button>
  );
}

export function TourModal({
  currentUser,
  calendarSuccessEvent,
  setCalendarSuccessEvent,
  tourBookingForm,
  setTourBookingForm,
  setPendingBooking,
  onSignInCalendar,
  onCopyEmail,
  onOpenCalendar,
  onOpenMusicPlayer,
  onCloseModal,
  onSponsorPublished,
  onRadioAdPublished,
  initialSubView = 'menu',
  renderCollabsStudio,
  isOwnerAdmin = false,
  hasProfile = false,
  isVipMember = false,
  onOpenProfile,
  onOpenVipUpgrade,
}: TourModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [subView, setSubView] = useState<BookingSubView>(initialSubView);
  const [ticketSectionTab, setTicketSectionTab] = useState<'events' | 'city-request'>('events');
  const [availabilityByDate, setAvailabilityByDate] = useState<
    Record<string, BookingAvailabilitySlot>
  >({});
  const [folderOpened, setFolderOpened] = useState<boolean>(true);
  const [activeGroupFilter, setActiveGroupFilter] = useState<'all' | BookMeGroupId>('all');
  const [serviceQuery, setServiceQuery] = useState('');
  const [serviceSort, setServiceSort] = useState<'featured' | 'az'>('featured');
  const [customShowName, setCustomShowName] = useState('');
  const [customShowEmail, setCustomShowEmail] = useState('');
  const [customShowPhone, setCustomShowPhone] = useState('');
  const [customShowBudget, setCustomShowBudget] = useState('');
  const [submittingCustomShow, setSubmittingCustomShow] = useState(false);
  const [customShowRef, setCustomShowRef] = useState<string | null>(null);
  const [bookMeReceipt, setBookMeReceipt] = useState<CrumpleReceiptData | null>(null);
  const [cityRequests, setCityRequests] = useState<TourCityRequest[]>([]);
  const [reqCity, setReqCity] = useState('');
  const [reqState, setReqState] = useState('');
  const [reqSong, setReqSong] = useState('');
  const [reqFanName, setReqFanName] = useState('');
  const [reqBudget, setReqBudget] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);
  const [tourStopReceipt, setTourStopReceipt] = useState<CrumpleReceiptData | null>(null);

  // Flexible Site & Brand Sponsorship state
  const [activeSponsors, setActiveSponsors] = useState<SiteSponsor[]>([]);
  const [sponsorPlacementZones, setSponsorPlacementZones] = useState<string[]>([
    'Main Page Top Frame',
  ]);
  const [sponsorCustomPlacement, setSponsorCustomPlacement] = useState('');
  const [sponsorStartDate, setSponsorStartDate] = useState(() => toLocalDateKey(new Date()));
  const [sponsorEndDate, setSponsorEndDate] = useState(() =>
    shiftDateKey(toLocalDateKey(new Date()), 2)
  );
  const [sponsorBrandName, setSponsorBrandName] = useState('');
  const [sponsorTagline, setSponsorTagline] = useState('');
  const [sponsorWebsiteUrl, setSponsorWebsiteUrl] = useState('');
  const [sponsorBadgeText, setSponsorBadgeText] = useState<string>('SPONSOR');
  const [sponsorAccentTone, setSponsorAccentTone] = useState<SiteSponsorAccent>('gold');
  const [sponsorLogoDataUrl, setSponsorLogoDataUrl] = useState<string>('');
  const [sponsorContactName, setSponsorContactName] = useState('');
  const [sponsorContactEmail, setSponsorContactEmail] = useState('');
  const [sponsorBudget, setSponsorBudget] = useState('');
  const [sponsorSubmitting, setSponsorSubmitting] = useState(false);
  const [sponsorReceipt, setSponsorReceipt] = useState<CrumpleReceiptData | null>(null);
  const sponsorLogoInputRef = useRef<HTMLInputElement | null>(null);

  const sponsorRangeDays = countRangeDays(sponsorStartDate, sponsorEndDate);
  const sponsorDateSpanLabel = formatFlexibleDateSpan(sponsorStartDate, sponsorEndDate);
  const sponsorSlotTier: SiteSponsorTier = mapDaysToSponsorTier(sponsorRangeDays);

  const sponsorPlacementSummary = [
    ...sponsorPlacementZones.filter((z) => z !== 'Custom Placement'),
    ...(sponsorPlacementZones.includes('Custom Placement') && sponsorCustomPlacement.trim()
      ? [sponsorCustomPlacement.trim()]
      : sponsorPlacementZones.includes('Custom Placement')
      ? ['Custom Placement']
      : []),
  ].join(' · ');

  // Flexible Ad Slots (Choose Placement · Day-to-Day · Hourly · Weekly) state
  const [activeRadioAds, setActiveRadioAds] = useState<RadioAdSlot[]>([]);
  const [radioPlacementZones, setRadioPlacementZones] = useState<string[]>(['Live Radio On-Air']);
  const [radioCustomPlacement, setRadioCustomPlacement] = useState('');
  const [radioStartDate, setRadioStartDate] = useState(() => toLocalDateKey(new Date()));
  const [radioEndDate, setRadioEndDate] = useState(() =>
    shiftDateKey(toLocalDateKey(new Date()), 2)
  );
  const [radioBrand, setRadioBrand] = useState('');
  const [radioCopy, setRadioCopy] = useState('');
  const [radioUrl, setRadioUrl] = useState('');
  const [radioPlan, setRadioPlan] = useState<RadioAdSlotPlan>('Daily');
  const [radioUnits, setRadioUnits] = useState<number>(3);
  const [radioBudgetInput, setRadioBudgetInput] = useState<string>('');
  const [radioAccent, setRadioAccent] = useState<RadioAdSlotAccent>('orange');
  const [radioPayment, setRadioPayment] =
    useState<(typeof RADIO_PAYMENT_METHODS)[number]>('Card');
  const [radioContactName, setRadioContactName] = useState('');
  const [radioContactEmail, setRadioContactEmail] = useState('');
  const [radioSubmitting, setRadioSubmitting] = useState(false);
  const [radioReceipt, setRadioReceipt] = useState<CrumpleReceiptData | null>(null);

  const radioPlacementSummary = [
    ...radioPlacementZones.filter((z) => z !== 'Custom Ad Spot'),
    ...(radioPlacementZones.includes('Custom Ad Spot') && radioCustomPlacement.trim()
      ? [radioCustomPlacement.trim()]
      : radioPlacementZones.includes('Custom Ad Spot')
      ? ['Custom Ad Spot']
      : []),
  ].join(' · ');

  const selectedRadioPlanMeta =
    RADIO_AD_PLANS.find((p) => p.id === radioPlan) || RADIO_AD_PLANS[0];
  const radioRangeDays = countRangeDays(radioStartDate, radioEndDate);
  const radioDateSpanLabel =
    radioPlan === 'Daily'
      ? formatFlexibleDateSpan(radioStartDate, radioEndDate)
      : `${radioStartDate || 'Today'} · ${Math.max(1, Math.min(selectedRadioPlanMeta.maxUnits, radioUnits))} ${
          Math.max(1, Math.min(selectedRadioPlanMeta.maxUnits, radioUnits)) === 1
            ? selectedRadioPlanMeta.unitLabel
            : selectedRadioPlanMeta.unitPlural
        }`;
  const clampedRadioUnits =
    radioPlan === 'Daily'
      ? Math.max(1, Math.min(24, radioRangeDays))
      : Math.max(1, Math.min(selectedRadioPlanMeta.maxUnits, radioUnits));
  const parsedRadioBudget = (() => {
    const cleaned = radioBudgetInput.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) return 0;
    return Math.min(50000, Math.round(num * 100) / 100);
  })();

  // 1. Virtual Brand Ambassador (Avatar Interactive Digital Closet Placement) state — Flexible Day-to-Day Schedule
  type VirtualPlacementCadence = 'Custom Dates' | 'Daily' | 'Weekly' | 'Monthly';
  const VIRTUAL_CADENCE_META: Record<
    VirtualPlacementCadence,
    { unitLabel: string; unitPlural: string; maxUnits: number; hint: string }
  > = {
    'Custom Dates': { unitLabel: 'Day', unitPlural: 'Days', maxUnits: 365, hint: 'Exact day-to-day dates' },
    Daily: { unitLabel: 'Day', unitPlural: 'Days', maxUnits: 60, hint: 'Drop days & pop-ups' },
    Weekly: { unitLabel: 'Week', unitPlural: 'Weeks', maxUnits: 16, hint: 'Short campaign bursts' },
    Monthly: { unitLabel: 'Month', unitPlural: 'Months', maxUnits: 12, hint: 'Ongoing closet run' },
  };
  const [virtualClosetSlots, setVirtualClosetSlots] = useState<string[]>(['Outerwear / Jacket']);
  const [virtualCadence, setVirtualCadence] = useState<VirtualPlacementCadence>('Custom Dates');
  const [virtualDurationUnits, setVirtualDurationUnits] = useState<number>(3);
  const [virtualBrandName, setVirtualBrandName] = useState('');
  const [virtualProductName, setVirtualProductName] = useState('');
  const [virtualProductUrl, setVirtualProductUrl] = useState('');
  const [virtualFeeInput, setVirtualFeeInput] = useState('1500');
  const [virtualLaunchDate, setVirtualLaunchDate] = useState(() => toLocalDateKey(new Date()));
  const [virtualEndDate, setVirtualEndDate] = useState(() =>
    shiftDateKey(toLocalDateKey(new Date()), 2)
  );
  const [virtualContactName, setVirtualContactName] = useState('');
  const [virtualContactEmail, setVirtualContactEmail] = useState('');
  const [virtualNotes, setVirtualNotes] = useState('');
  const [virtualSubmitting, setVirtualSubmitting] = useState(false);
  const [virtualReceipt, setVirtualReceipt] = useState<CrumpleReceiptData | null>(null);

  const selectedVirtualCadenceMeta = VIRTUAL_CADENCE_META[virtualCadence];
  const clampedVirtualUnits = Math.max(
    1,
    Math.min(selectedVirtualCadenceMeta.maxUnits, virtualDurationUnits)
  );
  const customVirtualRangeDays = countRangeDays(virtualLaunchDate, virtualEndDate);
  const virtualDuration =
    virtualCadence === 'Custom Dates'
      ? formatFlexibleDateSpan(virtualLaunchDate, virtualEndDate)
      : `${clampedVirtualUnits}-${
          clampedVirtualUnits === 1
            ? selectedVirtualCadenceMeta.unitLabel
            : selectedVirtualCadenceMeta.unitPlural
        } Flexible Run`;

  const parsedVirtualFee = (() => {
    const cleaned = virtualFeeInput.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) return 0;
    return Math.min(250000, Math.round(num * 100) / 100);
  })();

  // 2. IRL Brand Ambassador (Real-World Styling, Shows & Appearances) state — Flexible Day-to-Day Dates
  const [irlChannels, setIrlChannels] = useState<string[]>(['Live Shows & Tour']);
  const [irlBrandName, setIrlBrandName] = useState('');
  const [irlProductName, setIrlProductName] = useState('');
  const [irlProductUrl, setIrlProductUrl] = useState('');
  const [irlFeeInput, setIrlFeeInput] = useState('2500');
  const [irlStartDate, setIrlStartDate] = useState(() => shiftDateKey(toLocalDateKey(new Date()), 3));
  const [irlEndDate, setIrlEndDate] = useState(() => shiftDateKey(toLocalDateKey(new Date()), 5));
  const [irlContactName, setIrlContactName] = useState('');
  const [irlContactEmail, setIrlContactEmail] = useState('');
  const [irlNotes, setIrlNotes] = useState('');
  const [irlSubmitting, setIrlSubmitting] = useState(false);
  const [irlReceipt, setIrlReceipt] = useState<CrumpleReceiptData | null>(null);

  const irlRangeDays = countRangeDays(irlStartDate, irlEndDate);
  const irlDuration = formatFlexibleDateSpan(irlStartDate, irlEndDate);

  const parsedIrlFee = (() => {
    const cleaned = irlFeeInput.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (!cleaned || !Number.isFinite(num) || num <= 0) return 0;
    return Math.min(250000, Math.round(num * 100) / 100);
  })();

  useEffect(() => {
    setSubView(initialSubView);
    if (initialSubView !== 'menu') {
      setFolderOpened(true);
    }
  }, [initialSubView]);

  useEffect(() => {
    const unsub = subscribeTourCityRequests(
      (list) => setCityRequests(list),
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeSiteSponsors(
      (list) => setActiveSponsors(list),
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeRadioAdSlots(
      (list) => setActiveRadioAds(list),
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeBookingAvailability(
      (map) => setAvailabilityByDate(map),
      () => {}
    );
    return () => unsub();
  }, []);

  const upcomingOpenDates = useMemo(() => {
    const dates: string[] = [];
    const cursor = new Date();
    for (let offset = 1; offset <= 45 && dates.length < 5; offset++) {
      const candidate = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + offset);
      const key = toLocalDateKey(candidate);
      const status = availabilityByDate[key]?.status || 'open';
      if (status === 'open') {
        dates.push(key);
      }
    }
    return dates;
  }, [availabilityByDate]);

  const globeScheduledStops = useMemo(() => {
    return Object.values(availabilityByDate)
      .filter(
        (slot) =>
          slot.status === 'booked' ||
          (slot.status === 'pending' && Boolean(slot.cityLabel?.trim()))
      )
      .map((slot) => ({
        id: `avail-${slot.dateKey}`,
        title:
          slot.publicNote ||
          (slot.status === 'booked' ? 'Confirmed Live Booking' : 'Pending Booking Request'),
        locationLabel: slot.cityLabel || 'Nashville, TN',
        cityLabel: slot.cityLabel || 'Nashville, TN',
        dateKey: slot.dateKey,
        status: (slot.status === 'booked' ? 'booked' : 'pending') as 'booked' | 'pending',
        categoryLabel: slot.status === 'booked' ? 'Confirmed Booking' : 'Pending Hold',
        description:
          slot.publicNote ||
          (slot.status === 'booked'
            ? 'Confirmed live appearance locked on the Live Calendar.'
            : `${slot.requestCount || 1} live booking request(s) logged for this date.`),
        requestCount: slot.requestCount,
      }));
  }, [availabilityByDate]);

  const handleSponsorLogoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawData = typeof reader.result === 'string' ? reader.result : '';
      if (!rawData) return;
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        if (compressed.length <= 85000) {
          setSponsorLogoDataUrl(compressed);
        }
      };
      img.src = rawData;
    };
    reader.readAsDataURL(file);
  };

  const navigateSubView = (next: BookingSubView) => {
    setSubView(next);
    if (next !== 'menu') {
      setFolderOpened(true);
    }
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isTornPaperView =
    subView === 'book-me' ||
    subView === 'tickets' ||
    subView === 'sponsor' ||
    subView === 'radio-ads' ||
    subView === 'virtual-ambassador' ||
    subView === 'irl-ambassador';

  return (
    <div ref={containerRef} className="space-y-4 animate-fadeIn">
      {/* Top Bar: Unified Book Me Navigation & Calendar Utilities */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {subView === 'menu' ? (
          <div className="flex items-center gap-2 text-xs text-white/75">
            <Calendar className="w-3.5 h-3.5 text-[#E9DFC9] shrink-0" />
            <span className="font-medium tracking-wide">
              Ad Slots · Sponsorships · Partnerships · Collabs · Book Me
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              playIpodSound('menu');
              navigateSubView('menu');
              setFolderOpened(true);
            }}
            className="px-3.5 py-2 min-h-[40px] rounded-lg bg-[#F4F1EA] hover:bg-white text-[#1A1715] text-xs font-semibold shadow-sm border border-[#D8D1C4] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.3} />
            <span>All Book Me Options</span>
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {onOpenCalendar && (
            <button
              type="button"
              onClick={() => {
                playIpodSound('select');
                onOpenCalendar();
              }}
              className="px-3 py-1.5 min-h-[38px] rounded-lg bg-[#F0C24B] hover:bg-[#F7D06A] border border-[#F0C24B] text-[#14110A] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>Live Calendar</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playIpodSound('select');
              navigateSubView(subView === 'tour-map' ? 'menu' : 'tour-map');
            }}
            className={`px-3 py-1.5 min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              subView === 'tour-map'
                ? 'bg-white border-white text-[#14110A]'
                : 'bg-white/10 hover:bg-white/16 border-white/15 text-white/95'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>3D Tour Map</span>
          </button>
          {currentUser ? (
            <span className="text-xs text-emerald-300 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>Calendar Synced</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onSignInCalendar}
              className="px-3 py-1.5 min-h-[38px] rounded-lg bg-white/10 hover:bg-white/16 border border-white/15 text-white/90 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Calendar className="w-3.5 h-3.5 text-[#E9DFC9]" strokeWidth={2.2} />
              <span>Connect Calendar</span>
            </button>
          )}
        </div>
      </div>

      {/* Calendar Hold Receipt (3D Crumple & Toss) */}
      {calendarSuccessEvent && (
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={{
              receiptNumber: `CAL-${Date.now().toString().slice(-6)}`,
              title: 'CALENDAR BOOKING HOLD',
              category: 'Google Calendar Hold',
              customerName: customShowName.trim() || currentUser?.displayName || 'Booking Client',
              customerEmail: customShowEmail.trim() || currentUser?.email || BIZ_CONTACT.email,
              dateLabel: new Date().toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
              items: [
                {
                  label: calendarSuccessEvent.summary || 'Scheduled Event Hold',
                  detail: 'Synced to Google Calendar',
                  amount: 'CONFIRMED',
                },
              ],
              totalLabel: 'HOLD STATUS',
              totalAmount: 'SYNCED',
              statusLabel: 'Event Added to Google Calendar',
            }}
            secondaryHref={calendarSuccessEvent.htmlLink}
            secondaryLabel="Open Calendar"
            actionLabel="Dismiss"
            onAction={() => setCalendarSuccessEvent(null)}
          />
        </div>
      )}

      {/* ==================================================================== */}
      {/* STEP 1: BOOK ME — TACTILE COTTON DOSSIER FOLDER ON MATTE DARK TABLE  */}
      {/* ==================================================================== */}
      {subView === 'menu' && (
        <div
          className="relative rounded-2xl overflow-hidden px-3 py-4 sm:px-6 sm:py-5 animate-fadeIn"
          style={{
            background:
              'radial-gradient(circle at 50% 35%, #1E1E21 0%, #111113 68%, #09090B 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
          }}
        >
          {/* Subtle vertical studio table grain */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 28px)',
            }}
          />

          {/* Centered Physical Folder Stack */}
          <div className="relative mx-auto max-w-[680px]">
            {/* Splayed Loose Printed Sheet 1 peeking behind left/top */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-y-2 left-1 right-3 sm:left-2 sm:right-5 rounded-[4px] bg-[#ECEAE4] border border-black/10 shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
              style={{ transform: 'rotate(-2deg) translate(-5px, -3px)' }}
            />

            {/* Splayed Loose Printed Sheet 2 peeking behind right/bottom */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-y-1.5 left-3 right-0 sm:left-6 sm:right-1 rounded-[4px] bg-[#F1EFE9] border border-black/10 shadow-[0_16px_34px_rgba(0,0,0,0.5)]"
              style={{ transform: 'rotate(1.8deg) translate(6px, 3px)' }}
            />

            {/* MAIN HEAVY COTTON-STOCK FOLDER COVER / OPEN INDEX */}
            <div
              className="relative rounded-l-[4px] rounded-r-[16px] text-[#1A1816] transition-all duration-300"
              style={{
                background:
                  'linear-gradient(155deg, #F7F5F0 0%, #F1EFE9 55%, #EBE8E0 100%)',
                boxShadow:
                  '0 22px 46px rgba(0, 0, 0, 0.58), 0 4px 12px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.9), inset -2px 0 6px rgba(0, 0, 0, 0.04)',
              }}
            >
              {/* Subtle cotton paper fiber speckles */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-l-[4px] rounded-r-[16px] opacity-[0.28]"
                style={{
                  backgroundImage:
                    'radial-gradient(rgba(90,82,70,0.12) 0.75px, transparent 0.75px), radial-gradient(rgba(90,82,70,0.08) 0.6px, transparent 0.6px)',
                  backgroundSize: '18px 18px, 27px 27px',
                  backgroundPosition: '0 0, 9px 11px',
                }}
              />

              {/* Left spine crease shadow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 inset-y-0 w-3 rounded-l-[4px]"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(255,255,255,0.4) 38%, rgba(0,0,0,0.02) 100%)',
                }}
              />

              {/* Top-Left Brushed Silver Paperclip */}
              <SilverPaperclipSvg className="absolute -top-3.5 left-6 sm:left-9 w-7 sm:w-8 h-auto z-20 -rotate-[14deg]" />

              {/* Right-Edge Brushed Chrome Binder Clip (click toggles cover vs index) */}
              <button
                type="button"
                onClick={() => {
                  playIpodSound('click');
                  setFolderOpened((prev) => !prev);
                }}
                aria-label={folderOpened ? 'Close booking folder cover' : 'Open booking folder'}
                title={folderOpened ? 'Click clip to close folder cover' : 'Click clip to open folder'}
                className="absolute top-[46%] -right-6 sm:-right-8 -translate-y-1/2 z-30 w-14 sm:w-18 h-12 sm:h-14 flex items-center justify-center cursor-pointer bg-transparent border-0 p-0 hover:scale-105 active:scale-95 transition-transform"
              >
                <ChromeBinderClipSvg className="w-full h-full" />
              </button>

              {!folderOpened ? (
                /* ---- CLOSED TACTILE FOLDER COVER ---- */
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('select');
                    setFolderOpened(true);
                  }}
                  className="relative z-10 w-full min-h-[290px] sm:min-h-[330px] px-7 py-8 sm:px-10 sm:py-10 flex flex-col justify-between text-left cursor-pointer bg-transparent border-0 group focus-visible:outline-2 focus-visible:outline-[#1A1816] rounded-r-[16px]"
                >
                  <div className="pt-4 pl-1 space-y-1.5">
                    <div className="text-[10.5px] font-mono uppercase tracking-[0.22em] text-[#3C3730]">
                      Official Booking Dossier
                    </div>
                    <h2
                      className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1A17] leading-[1.1]"
                      style={{ fontFamily: 'var(--font-heading)', textWrap: 'balance' }}
                    >
                      Book Me
                    </h2>
                    <p className="text-xs sm:text-sm text-[#575148] max-w-[40ch] leading-relaxed">
                      Ad slots (hourly, daily &amp; weekly radio + billboards), sponsorships, partnerships, brand collabs, and personal bookings — all in one sheet.
                    </p>
                  </div>

                  <div className="my-4 inline-flex items-center gap-2 self-start px-4 py-2 rounded-lg bg-[#1A1816] text-[#F7F5F0] text-xs font-semibold tracking-wide shadow-md group-hover:bg-[#C84B1C] transition-colors">
                    <span>Open Folder</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>

                  <div className="pt-3 border-t border-[#DCD6CB]/70 flex items-end justify-between gap-4">
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#847C71]">
                      Direct Inquiries
                    </span>
                    <span
                      className="text-lg sm:text-xl font-bold tracking-[0.14em] uppercase select-none"
                      style={{
                        color: '#E6E2D9',
                        textShadow:
                          '0 1px 0 rgba(255,255,255,0.9), 0 -1px 1px rgba(120,112,100,0.34)',
                      }}
                    >
                      THEWCLUBBIGGS.
                    </span>
                  </div>
                </button>
              ) : (
                /* ---- UNIFIED ALL-AT-ONCE FOLDER INDEX (5 Clearly Separated Groups on One Page) ---- */
                <div className="relative z-10 px-4 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 pr-7 sm:pr-10 space-y-4">
                  {/* Compact Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D3C7] pb-2.5">
                    <div>
                      <div className="flex items-baseline gap-2.5">
                        <h2
                          className="text-xl sm:text-2xl font-semibold tracking-tight text-[#1A1816]"
                          style={{ fontFamily: 'var(--font-heading)' }}
                        >
                          Book Me
                        </h2>
                        <span className="text-[11px] text-[#3C3730] tabular-nums">
                          {BOOK_ME_GROUPS.length} Categories · {BOOK_ME_PRESETS.length} Options
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[#2C2823] mt-0.5">
                        View Ad Slots, Sponsorships, Partnerships, Collabs, and Book Me all at once — choose what you want below.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('menu');
                        setFolderOpened(false);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#FAF8F4] hover:bg-white border border-[#D4CEC2] text-[10.5px] font-semibold text-[#3C3730] hover:text-[#1A1816] cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <span>Cover</span>
                    </button>
                  </div>

                  {/* Live Open Dates Quick-Pick Strip (Opens Unified Live Calendar) */}
                  <div className="rounded-lg bg-[#EAE6DC] border border-[#D4CEC2] p-2.5 sm:p-3 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1A1816]">
                        <CalendarDays className="w-3.5 h-3.5 text-[#C84B1C] shrink-0" />
                        <span>Live Open Booking Dates</span>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#3C3730]">
                          · Live Calendar
                        </span>
                      </div>
                      {onOpenCalendar && (
                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('select');
                            onOpenCalendar();
                          }}
                          className="text-[11px] font-semibold text-[#C84B1C] hover:text-[#1A1816] inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer transition-colors"
                        >
                          <span>Open Live Calendar</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {upcomingOpenDates.map((dateKey) => (
                        <button
                          key={dateKey}
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            if (onOpenCalendar) {
                              onOpenCalendar(dateKey);
                            } else {
                              setTourBookingForm((prev) => ({ ...prev, date: dateKey }));
                              navigateSubView('book-me');
                            }
                          }}
                          className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#FAF9F5] hover:bg-white border border-[#CFC8B9] hover:border-[#1A1816] text-[11px] font-semibold text-[#1A1816] tabular-nums cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>{formatShortDateKey(dateKey)}</span>
                          <span className="text-[9.5px] font-mono uppercase text-emerald-700">
                            Open
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category Filter Bar (Defaults to All so all 4 separated groups show at once) + Search */}
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all' as const, label: 'All (View All 5)' },
                          { id: 'ads' as const, label: 'Ad Slots' },
                          { id: 'sponsorships' as const, label: 'Sponsorships' },
                          { id: 'partnerships' as const, label: 'Partnerships' },
                          { id: 'collabs' as const, label: 'Collabs' },
                          { id: 'book-me' as const, label: 'Book Me' },
                        ]
                      ).map((tab) => {
                        const isSelected = activeGroupFilter === tab.id && !serviceQuery.trim();
                        const count =
                          tab.id === 'all'
                            ? BOOK_ME_PRESETS.length
                            : BOOK_ME_PRESETS.filter((p) => p.group === tab.id).length;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              playIpodSound('click');
                              setServiceQuery('');
                              setActiveGroupFilter(tab.id);
                            }}
                            className={`px-2.5 py-1 min-h-[32px] rounded-md text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap border inline-flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-[#1A1816] border-[#1A1816] text-[#F7F5F0]'
                                : 'bg-[#FAF8F4] border-[#D7D1C5] text-[#4C463E] hover:border-[#1A1816] hover:text-[#1A1816]'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                isSelected ? 'text-[#F3D98B]' : 'text-[#7E766B]'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Inline Search + Sort Control */}
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-[#7A7267] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={serviceQuery}
                          onChange={(e) => setServiceQuery(e.target.value)}
                          placeholder="Search radio ads, sponsors, partnerships, collabs, tour..."
                          aria-label="Filter Book Me services"
                          className="w-full h-[34px] pl-8 pr-7 rounded-md bg-[#FAF9F5] border border-[#D4CEC2] focus:border-[#1A1816] text-xs text-[#1A1816] placeholder:text-[#7E766B] focus:outline-none transition-colors"
                        />
                        {serviceQuery && (
                          <button
                            type="button"
                            onClick={() => setServiceQuery('')}
                            aria-label="Clear filter"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#3C3730] hover:text-[#1A1816] bg-transparent border-0 p-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setServiceSort((prev) => (prev === 'featured' ? 'az' : 'featured'));
                        }}
                        title="Toggle sort order: Featured or A-Z"
                        className="h-[34px] px-2.5 rounded-md bg-[#FAF9F5] hover:bg-white border border-[#D4CEC2] hover:border-[#1A1816] text-[11px] font-semibold text-[#3C3730] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors shrink-0"
                      >
                        <ArrowUpDown className="w-3 h-3 text-[#C84B1C]" />
                        <span>{serviceSort === 'featured' ? 'Featured' : 'A–Z'}</span>
                      </button>
                    </div>
                  </div>

                  {/* All 4 Clearly Separated Groups Displayed Together on One Page */}
                  {(() => {
                    const q = serviceQuery.trim().toLowerCase();
                    const visibleGroups =
                      q || activeGroupFilter === 'all'
                        ? BOOK_ME_GROUPS
                        : BOOK_ME_GROUPS.filter((g) => g.id === activeGroupFilter);

                    const renderedGroups = visibleGroups
                      .map((group) => {
                        const groupItems = BOOK_ME_PRESETS.filter((p) => {
                          if (p.group !== group.id) return false;
                          if (!q) return true;
                          return (
                            p.label.toLowerCase().includes(q) ||
                            p.detail.toLowerCase().includes(q) ||
                            group.label.toLowerCase().includes(q)
                          );
                        });
                        const sortedItems =
                          serviceSort === 'az'
                            ? [...groupItems].sort((a, b) => a.label.localeCompare(b.label))
                            : groupItems;
                        return { group, items: sortedItems };
                      })
                      .filter((entry) => entry.items.length > 0);

                    if (renderedGroups.length === 0) {
                      return (
                        <div className="py-6 text-center text-xs text-[#3C3730]">
                          No booking options matching &ldquo;{serviceQuery}&rdquo;.
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-4">
                        {renderedGroups.map(({ group, items }, gIdx) => (
                          <section
                            key={group.id}
                            aria-label={group.label}
                            className={gIdx > 0 ? 'pt-3.5 border-t border-[#D9D3C7]' : ''}
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                              <h3 className="text-xs sm:text-[13px] font-bold text-[#1A1816] tracking-tight">
                                {group.code}. {group.label}
                              </h3>
                              <span className="text-[10.5px] text-[#3C3730]">
                                {group.subtitle}
                              </span>
                            </div>

                            <ModalStaggerGroup
                              key={`${group.id}-${serviceSort}-${q}`}
                              delayChildren={0.01}
                              staggerChildren={0.01}
                              className="grid grid-cols-1 sm:grid-cols-2 gap-1.5"
                            >
                              {items.map((preset) => (
                                <ModalStaggerItem key={preset.value}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playIpodSound('select');
                                      if (preset.value === '__OPEN_LIVE_CALENDAR__') {
                                        onOpenCalendar?.();
                                        return;
                                      }
                                      if (preset.routeTo) {
                                        navigateSubView(preset.routeTo);
                                        return;
                                      }
                                      setTourBookingForm((prev) => ({
                                        ...prev,
                                        type: preset.value,
                                      }));
                                      setCustomShowRef(null);
                                      navigateSubView('book-me');
                                    }}
                                    className={`group w-full px-3 py-2.5 rounded-md text-left transition-all cursor-pointer flex items-center justify-between gap-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:shadow-[0_3px_10px_rgba(0,0,0,0.07)] border ${
                                      preset.routeTo === 'radio-ads'
                                        ? 'bg-[#FFF7F2] hover:bg-white border-[#E5A382] hover:border-[#C84B1C]'
                                        : 'bg-[#FAF9F5] hover:bg-white border-[#DED8CD] hover:border-[#1A1816]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="text-[12.5px] font-bold text-[#141210] leading-snug">
                                        {preset.label}
                                      </div>
                                      <div className="text-[11.5px] text-[#35302A] leading-snug mt-0.5">
                                        {preset.detail}
                                      </div>
                                    </div>
                                    <ArrowRight className="w-3.5 h-3.5 text-[#C84B1C] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                                  </button>
                                </ModalStaggerItem>
                              ))}
                            </ModalStaggerGroup>
                          </section>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* STEP 2: CRINKLED BLUE-RULED TORN NOTEBOOK PAPER ON WOOD DESK         */}
      {/* ==================================================================== */}
      {subView === 'book-me' && (
        <WoodWritingDesk>
          {/* PIECE 0: Torn Blue-Ruled Notebook Header Strip */}
          <CrinkledNotebookScrap
            variant={0}
            tiltDeg={-1.15}
            showPaperclip
            className="pt-7 pb-8 pl-11 pr-6 sm:pl-16 sm:pr-9 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#2C2823]">
                Booking Sheet · Torn Notebook Paper
              </div>
              <h3
                className="text-xl sm:text-2xl font-semibold text-[#181613] mt-0.5 leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {tourBookingForm.type}
              </h3>
            </div>

            <div className="w-full sm:w-auto">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-[#2C2823] mb-1">
                Change Service
              </label>
              <select
                value={tourBookingForm.type}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__OPEN_LIVE_CALENDAR__') {
                    onOpenCalendar?.();
                    return;
                  }
                  const match = BOOK_ME_PRESETS.find((p) => p.value === val);
                  if (match?.routeTo) {
                    navigateSubView(match.routeTo);
                    return;
                  }
                  setTourBookingForm((prev) => ({ ...prev, type: val }));
                }}
                className="w-full sm:w-auto bg-[#F8F6F0]/85 border border-[#B5AD9E] rounded-md px-3 py-1.5 text-xs font-semibold text-[#181613] focus:outline-none focus:border-[#2F669E]"
              >
                {BOOK_ME_GROUPS.map((group) => (
                  <optgroup key={group.id} label={group.label}>
                    {BOOK_ME_PRESETS.filter((p) => p.group === group.id).map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </CrinkledNotebookScrap>

          {customShowRef && bookMeReceipt && (
            <div className="animate-fadeIn">
              <CrumpleReceipt
                receipt={bookMeReceipt}
                actionLabel="Write Another Sheet"
                onAction={() => {
                  setCustomShowRef(null);
                  setBookMeReceipt(null);
                }}
              />
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                !tourBookingForm.city.trim() ||
                !tourBookingForm.venue.trim() ||
                !tourBookingForm.date ||
                submittingCustomShow
              ) {
                return;
              }
              setSubmittingCustomShow(true);
              try {
                const organizerName =
                  customShowName.trim() || currentUser?.displayName || 'Booking Client';
                const organizerEmail =
                  customShowEmail.trim() || currentUser?.email || BIZ_CONTACT.email;
                const formattedBudget = customShowBudget.trim()
                  ? /^\d/.test(customShowBudget.trim())
                    ? `$${customShowBudget.trim()}`
                    : customShowBudget.trim()
                  : 'Open / Quote';
                const refId = await submitEventTicketBooking({
                  tourId: `book-me-${tourBookingForm.date}`,
                  eventTitle: `Book Me: ${tourBookingForm.type} @ ${tourBookingForm.venue} (${tourBookingForm.date})`,
                  city: tourBookingForm.city.trim(),
                  fullName: organizerName,
                  email: organizerEmail,
                  phone: customShowPhone.trim() || undefined,
                  ticketTier: `${tourBookingForm.type} · Budget: ${formattedBudget}`,
                  quantity: 1,
                  notes: `Start: ${tourBookingForm.time || '20:00'} | ${
                    tourBookingForm.notes.trim() || 'Direct Book Me request'
                  }`,
                });
                playIpodSound('confirm');
                setCustomShowRef(refId);
                setBookMeReceipt({
                  receiptNumber: refId,
                  title: 'BOOK ME SERVICE INVOICE',
                  category: tourBookingForm.type,
                  customerName: organizerName,
                  customerEmail: organizerEmail,
                  dateLabel: tourBookingForm.date,
                  items: [
                    {
                      label: tourBookingForm.type,
                      detail: `${tourBookingForm.venue.trim()} · ${tourBookingForm.city.trim()}`,
                      amount: formattedBudget,
                    },
                    {
                      label: 'Call / Start Time',
                      detail: tourBookingForm.time || '20:00',
                      amount: 'LOGGED',
                    },
                  ],
                  totalLabel: 'INVOICE / BUDGET',
                  totalAmount: formattedBudget,
                  statusLabel: 'Book Me Invoice Logged · Management Notified',
                  notes: tourBookingForm.notes.trim() || undefined,
                });
              } finally {
                setSubmittingCustomShow(false);
              }
            }}
            className="space-y-5"
          >
            {/* PIECE 1: Crinkled Blue-Ruled Torn Notebook Piece — Contact Info */}
            <CrinkledNotebookScrap
              variant={1}
              tiltDeg={0.95}
              className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9"
            >
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823] mb-3">
                01. Who Is Writing
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Your Name / Brand / Agency *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={100}
                    value={customShowName}
                    onChange={(e) => setCustomShowName(e.target.value)}
                    placeholder="Write your name or brand..."
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Contact Email *
                  </label>
                  <input
                    required
                    type="email"
                    maxLength={150}
                    value={customShowEmail}
                    onChange={(e) => setCustomShowEmail(e.target.value)}
                    placeholder="bookings@company.com"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={customShowPhone}
                    onChange={(e) => setCustomShowPhone(e.target.value)}
                    placeholder="+1 (615) ..."
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
              </div>
            </CrinkledNotebookScrap>

            {/* PIECE 2: Crinkled Blue-Ruled Torn Notebook Piece — Where & When */}
            <CrinkledNotebookScrap
              variant={2}
              tiltDeg={-0.88}
              className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9"
            >
              <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823] mb-3">
                02. Where &amp; When
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    City / Remote *
                  </label>
                  <input
                    required
                    type="text"
                    value={tourBookingForm.city}
                    onChange={(e) =>
                      setTourBookingForm({ ...tourBookingForm, city: e.target.value })
                    }
                    placeholder="e.g. Nashville, TN or Remote"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Venue / Studio / Platform *
                  </label>
                  <input
                    required
                    type="text"
                    value={tourBookingForm.venue}
                    onChange={(e) =>
                      setTourBookingForm({ ...tourBookingForm, venue: e.target.value })
                    }
                    placeholder="Studio Set, Podcast, Twitch, IG..."
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-[11px] font-semibold text-[#1E1B18]">
                      Target Date *
                    </label>
                    {onOpenCalendar && (
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('select');
                          onOpenCalendar(tourBookingForm.date || undefined);
                        }}
                        className="text-[10.5px] font-semibold text-[#B84317] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Open Live Calendar
                      </button>
                    )}
                  </div>
                  <input
                    required
                    type="date"
                    value={tourBookingForm.date}
                    onChange={(e) =>
                      setTourBookingForm({ ...tourBookingForm, date: e.target.value })
                    }
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                  />
                  {tourBookingForm.date && (() => {
                    const slot = availabilityByDate[tourBookingForm.date];
                    const status = slot?.status || 'open';
                    return (
                      <div className="mt-1 text-[10.5px] font-mono">
                        {status === 'open' && (
                          <span className="text-emerald-800">
                            Status: Open — available for booking requests
                          </span>
                        )}
                        {status === 'pending' && (
                          <span className="text-amber-800">
                            Status: Pending ({slot?.requestCount || 1} inquiry) — still open for offers
                          </span>
                        )}
                        {status === 'booked' && (
                          <span className="text-rose-800">
                            Status: Booked{slot?.cityLabel ? ` (${slot.cityLabel})` : ''} — pick another open date
                          </span>
                        )}
                        {status === 'blocked' && (
                          <span className="text-[#2C2823]">
                            Status: Hold / Unavailable — check calendar for next open date
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Call / Start Time
                  </label>
                  <input
                    type="time"
                    value={tourBookingForm.time}
                    onChange={(e) =>
                      setTourBookingForm({ ...tourBookingForm, time: e.target.value })
                    }
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                  />
                </div>
              </div>
            </CrinkledNotebookScrap>

            {/* PIECE 3: Crinkled Blue-Ruled Torn Notebook Piece — Pay & Budget */}
            <CrinkledNotebookScrap
              variant={3}
              tiltDeg={1.08}
              className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-2.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="book-me-budget-line"
                  className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823]"
                >
                  03. Pay &amp; Budget
                </label>
                <span className="text-[11px] text-[#3C3730]">
                  Write your budget on the dotted line
                </span>
              </div>

              <div className="flex items-end gap-2 pt-1">
                <span
                  aria-hidden="true"
                  className="text-base font-bold text-[#181613] pb-1.5 select-none"
                >
                  $
                </span>
                <input
                  id="book-me-budget-line"
                  type="text"
                  maxLength={80}
                  value={customShowBudget}
                  onChange={(e) => setCustomShowBudget(e.target.value)}
                  aria-label="Type your booking budget"
                  className="w-full bg-transparent border-0 border-b-2 border-dotted border-[#2B251F]/80 focus:border-[#C84B1C] py-1.5 text-base font-semibold text-[#181613] focus:outline-none transition-colors"
                />
              </div>
            </CrinkledNotebookScrap>

            {/* PIECE 4: Crinkled Blue-Ruled Torn Notebook Piece — Notes & Concept */}
            <CrinkledNotebookScrap
              variant={4}
              tiltDeg={-0.75}
              className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9"
            >
              <label
                htmlFor="book-me-notes-sheet"
                className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#2C2823] mb-2"
              >
                04. Write Your Details, Concept &amp; Production Notes
              </label>
              <textarea
                id="book-me-notes-sheet"
                rows={4}
                value={tourBookingForm.notes}
                onChange={(e) =>
                  setTourBookingForm({ ...tourBookingForm, notes: e.target.value })
                }
                placeholder="Write beat/BPM for features, podcast topic, acting role details, stream channel, or shoot schedule directly on these lines..."
                className="w-full bg-transparent text-sm leading-[26px] font-medium text-[#181613] placeholder:text-[#5C554C] focus:outline-none resize-y min-h-[104px]"
              />
            </CrinkledNotebookScrap>

            {/* Ink Stamp Action Strip */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                disabled={submittingCustomShow}
                className="flex-1 py-3 px-5 min-h-[46px] rounded-lg bg-[#EFECE3] hover:bg-white text-[#181613] font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-[0_10px_22px_rgba(0,0,0,0.48)] transition-colors whitespace-nowrap"
              >
                <Ticket className="w-4 h-4 text-[#C84B1C] shrink-0" strokeWidth={2.3} />
                <span>
                  {submittingCustomShow
                    ? 'Sending Sheet...'
                    : `Submit · ${tourBookingForm.type}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!tourBookingForm.city || !tourBookingForm.venue || !tourBookingForm.date)
                    return;
                  const { startISO, endISO } = buildSafeISODateTime(
                    tourBookingForm.date,
                    tourBookingForm.time || '20:00',
                    210
                  );
                  setPendingBooking({
                    type: 'tour',
                    summary: `Book Me (${tourBookingForm.type}): ${tourBookingForm.city} — ${tourBookingForm.venue}`,
                    description: `Direct Book Me hold.\nCategory: ${tourBookingForm.type}\nBudget: ${
                      customShowBudget.trim()
                        ? /^\d/.test(customShowBudget.trim())
                          ? `$${customShowBudget.trim()}`
                          : customShowBudget.trim()
                        : 'Open / Negotiable'
                    }\nLocation / Platform: ${tourBookingForm.city} - ${tourBookingForm.venue}\nNotes: ${tourBookingForm.notes || 'None provided'}\nEntity: ${BIZ_CONTACT.legalName}\nContact: ${BIZ_CONTACT.email}`,
                    location: `${tourBookingForm.venue}, ${tourBookingForm.city}`,
                    startDateTime: startISO,
                    endDateTime: endISO,
                    displayDate: tourBookingForm.date,
                    displayTime: `${tourBookingForm.time || '20:00'} (3.5 hrs)`,
                    attendeeEmail: customShowEmail || currentUser?.email || undefined,
                  });
                }}
                className="sm:w-auto py-3 px-5 min-h-[46px] rounded-lg bg-[#1A1510]/85 hover:bg-[#1A1510] text-[#F4F1E8] border border-[#F4F1E8]/20 font-semibold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shadow-[0_8px_18px_rgba(0,0,0,0.4)] transition-colors"
              >
                <Calendar className="w-4 h-4 text-[#F3D38C]" strokeWidth={2.2} />
                <span>Add Calendar Hold</span>
              </button>
            </div>
          </form>
        </WoodWritingDesk>
      )}

      {/* ==================================================================== */}
      {/* STEP 2B: CITY STOP FOR TOUR — SAME CRINKLED BLUE-RULED TORN PAPER    */}
      {/* ==================================================================== */}
      {subView === 'tickets' && (
        <div className="space-y-4">
          {/* Compact 2-Tab Switcher for Mobile Focus: Show Tickets vs. City Stop Requests */}
          <div
            role="tablist"
            aria-label="Tour tickets and city requests"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-white/10 border border-white/15"
          >
            <button
              type="button"
              role="tab"
              aria-selected={ticketSectionTab === 'events'}
              onClick={() => setTicketSectionTab('events')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                ticketSectionTab === 'events'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Live Show Tickets
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={ticketSectionTab === 'city-request'}
              onClick={() => setTicketSectionTab('city-request')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                ticketSectionTab === 'city-request'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Request a City Stop
            </button>
          </div>

          {ticketSectionTab === 'events' && (
            <EventsProfileTicketsCard
              hasProfile={hasProfile}
              isVipMember={isVipMember}
              defaultName={currentUser?.displayName || ''}
              defaultEmail={currentUser?.email || ''}
              onOpenProfile={onOpenProfile}
              onOpenVipUpgrade={onOpenVipUpgrade}
            />
          )}

          {ticketSectionTab === 'city-request' && (
          <WoodWritingDesk>
          <CrinkledNotebookScrap
            variant={1}
            tiltDeg={-0.95}
            showPaperclip
            className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-4"
          >
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#2C2823]">
                Tour Routing Sheet
              </div>
              <h2
                className="text-2xl sm:text-3xl font-semibold text-[#181613] mt-0.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                City Stop for Tour
              </h2>
              <p className="text-[#4F4941] text-xs sm:text-sm mt-1">
                Write your city, country, and the song you want performed live.
              </p>
            </div>

            {reqSuccess && tourStopReceipt && (
              <div className="animate-fadeIn">
                <CrumpleReceipt
                  receipt={tourStopReceipt}
                  actionLabel="Request Another City"
                  onAction={() => {
                    setReqSuccess(null);
                    setTourStopReceipt(null);
                  }}
                />
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reqCity.trim() || !reqSong.trim() || reqSubmitting) return;
                setReqSubmitting(true);
                setReqSuccess(null);
                try {
                  const cleanCity = reqCity.trim();
                  const cleanState = reqState.trim();
                  const cleanSong = reqSong.trim();
                  const cleanFan = reqFanName.trim() || currentUser?.displayName || 'Tour Fan';
                  const cleanBudget = reqBudget.trim();
                  const formattedBudget = cleanBudget
                    ? /^\d/.test(cleanBudget)
                      ? `$${cleanBudget}`
                      : cleanBudget
                    : 'Fan Vote';
                  await submitTourCityRequest({
                    city: cleanCity,
                    stateOrCountry: cleanState || undefined,
                    songTitle: cleanBudget
                      ? `${cleanSong} · Budget: ${formattedBudget}`
                      : cleanSong,
                    fanName: reqFanName.trim() || currentUser?.displayName || undefined,
                  });
                  playIpodSound('confirm');
                  setReqSuccess(`Logged! ${cleanCity} requesting "${cleanSong}".`);
                  setTourStopReceipt({
                    receiptNumber: `TOUR-${Date.now().toString().slice(-6)}`,
                    title: 'TOUR STOP REQUEST RECEIPT',
                    category: 'City Stop for Tour',
                    customerName: cleanFan,
                    dateLabel: new Date().toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    }),
                    items: [
                      {
                        label: cleanState ? `${cleanCity}, ${cleanState}` : cleanCity,
                        detail: `Requested Live Song: ${cleanSong}`,
                        amount: formattedBudget,
                      },
                    ],
                    totalLabel: 'ROUTING BUDGET',
                    totalAmount: formattedBudget,
                    statusLabel: 'Tour City Request Logged',
                  });
                  setReqCity('');
                  setReqState('');
                  setReqSong('');
                  setReqBudget('');
                } finally {
                  setReqSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Your City *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={80}
                    value={reqCity}
                    onChange={(e) => setReqCity(e.target.value)}
                    placeholder="Nashville, Atlanta, Houston, London..."
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    State / Country
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={reqState}
                    onChange={(e) => setReqState(e.target.value)}
                    placeholder="TN, GA, UK..."
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Song You Wanna Hear Live *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={140}
                    value={reqSong}
                    onChange={(e) => setReqSong(e.target.value)}
                    placeholder="Just Heat, Takin Trips, Fat Mac..."
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Your Name / @Handle (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={reqFanName}
                    onChange={(e) => setReqFanName(e.target.value)}
                    placeholder="@yourhandle"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-1">
                <label
                  htmlFor="tour-stop-budget-line"
                  className="block text-[11px] font-semibold text-[#1E1B18] mb-1"
                >
                  Budget
                </label>
                <div className="flex items-end gap-2">
                  <span
                    aria-hidden="true"
                    className="text-base font-bold text-[#181613] pb-1.5 select-none"
                  >
                    $
                  </span>
                  <input
                    id="tour-stop-budget-line"
                    type="text"
                    maxLength={80}
                    value={reqBudget}
                    onChange={(e) => setReqBudget(e.target.value)}
                    aria-label="Enter your budget"
                    className="w-full bg-transparent border-0 border-b-2 border-dotted border-[#2B251F]/80 focus:border-[#C84B1C] py-1.5 text-base font-semibold text-[#181613] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={reqSubmitting}
                className="w-full py-3 px-5 min-h-[44px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-[#F4F1E8] text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{reqSubmitting ? 'Sending Sheet...' : 'Pin My City & Song'}</span>
              </button>
            </form>
          </CrinkledNotebookScrap>

          {/* Same Crinkled Blue-Ruled Torn Sheet: Live Fan City & Song Board */}
          <CrinkledNotebookScrap
            variant={3}
            tiltDeg={0.85}
            className="pt-7 pb-9 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-3"
          >
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#2C2823]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Music2 className="w-3.5 h-3.5 text-[#C84B1C]" />
                <span>Fan City &amp; Song Requests ({cityRequests.length})</span>
              </span>
            </div>
            {cityRequests.length === 0 ? (
              <p className="text-xs text-[#2C2823]">
                Be the first to write your city and favorite song above.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
                {cityRequests.slice(0, 14).map((req) => (
                  <div
                    key={req.requestId}
                    className="px-3 py-2 border-b border-[#8AA7C4]/55 bg-white/35 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#181613] truncate">
                        {req.city}
                        {req.stateOrCountry ? `, ${req.stateOrCountry}` : ''}
                      </div>
                      <div className="text-[11px] text-[#B84317] truncate">
                        Song: {req.songTitle}
                      </div>
                    </div>
                    {req.fanName && (
                      <span className="text-[10px] font-mono text-[#2C2823] shrink-0 truncate max-w-[90px]">
                        {req.fanName}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CrinkledNotebookScrap>
        </WoodWritingDesk>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: SITE SPONSOR — MAIN PAGE TOP FRAME SLOT                    */}
      {/* ==================================================================== */}
      {subView === 'sponsor' && (
        <WoodWritingDesk>
          {/* Live Flexible Sponsor Placement Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
                Live Preview · {sponsorPlacementSummary || 'Choose Placement'}
              </span>
              <span className="text-[11px] font-mono text-white/80">
                {sponsorPlacementZones.includes('Main Page Top Frame')
                  ? 'Publishes live in Top Frame + logs chosen placements'
                  : 'Custom sponsor placement logged directly to management'}
              </span>
            </div>
            <div className="max-w-[540px] mx-auto">
              <SponsorFrameCard
                isPreview
                sponsor={{
                  brandName: sponsorBrandName.trim() || 'Your Brand Name',
                  tagline:
                    sponsorTagline.trim() ||
                    'Your promo message or drop tagline displays live here',
                  websiteUrl: sponsorWebsiteUrl.trim() || undefined,
                  badgeText: sponsorBadgeText || 'SPONSOR',
                  accentTone: sponsorAccentTone,
                  logoDataUrl: sponsorLogoDataUrl || undefined,
                  slotTier: sponsorSlotTier,
                }}
              />
            </div>
          </div>

          {sponsorReceipt && (
            <div className="space-y-3 animate-fadeIn">
              <CrumpleReceipt
                receipt={sponsorReceipt}
                actionLabel="Book Another Sponsor Placement"
                onAction={() => setSponsorReceipt(null)}
              />
              {onCloseModal && sponsorPlacementZones.includes('Main Page Top Frame') && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('confirm');
                      onCloseModal();
                    }}
                    className="px-5 py-2.5 rounded-lg bg-[#F3D98B] hover:bg-[#FAF0CA] text-[#14110B] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer border-0 shadow-lg transition-colors"
                  >
                    <span>View Live in Main Page Top Frame</span>
                    <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Crinkled Blue-Ruled Torn Notebook Form */}
          <CrinkledNotebookScrap
            variant={1}
            tiltDeg={-0.4}
            showPaperclip
            className="pt-8 pb-10 pl-9 pr-5 sm:pl-14 sm:pr-9 space-y-5"
          >
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#2C2823]">
                Flexible Sponsorship · Choose Your Placement(s)
              </div>
              <h3
                className="text-xl sm:text-2xl font-bold text-[#11100E] mt-0.5 leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Sponsor Placement Booking
              </h3>
              <p className="text-xs sm:text-[13px] font-medium text-[#2C2823] mt-1 leading-relaxed">
                Pick exactly where your brand is featured across the site or type a custom placement. Top Frame selections publish live immediately.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !sponsorBrandName.trim() ||
                  !sponsorTagline.trim() ||
                  !sponsorContactEmail.trim() ||
                  sponsorSubmitting
                ) {
                  return;
                }
                setSponsorSubmitting(true);
                try {
                  const chosenLabel = sponsorPlacementSummary || 'Main Page Top Frame';
                  const includesTopFrame = sponsorPlacementZones.includes('Main Page Top Frame');
                  const { sponsor, bookingRef } = await submitSiteSponsorBooking({
                    brandName: sponsorBrandName.trim(),
                    tagline: sponsorTagline.trim(),
                    websiteUrl: sponsorWebsiteUrl.trim() || undefined,
                    badgeText: sponsorBadgeText,
                    accentTone: sponsorAccentTone,
                    logoDataUrl: sponsorLogoDataUrl || undefined,
                    slotTier: sponsorSlotTier,
                    placementZones: sponsorPlacementZones,
                    customPlacement: sponsorPlacementZones.includes('Custom Placement')
                      ? sponsorCustomPlacement.trim() || undefined
                      : undefined,
                    startDate: sponsorStartDate || undefined,
                    endDate: sponsorEndDate || undefined,
                    dateRangeLabel: sponsorDateSpanLabel,
                    contactName:
                      sponsorContactName.trim() ||
                      currentUser?.displayName ||
                      sponsorBrandName.trim(),
                    contactEmail:
                      sponsorContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email,
                    budget: sponsorBudget.trim() || undefined,
                  });
                  playIpodSound('confirm');
                  if (includesTopFrame) {
                    onSponsorPublished?.(sponsor);
                    setActiveSponsors((prev) => [
                      sponsor,
                      ...prev.filter((item) => item.sponsorId !== sponsor.sponsorId),
                    ]);
                  }
                  const formattedBudget = sponsorBudget.trim()
                    ? /^\d/.test(sponsorBudget.trim())
                      ? `$${sponsorBudget.trim()}`
                      : sponsorBudget.trim()
                    : `${sponsorRangeDays} ${sponsorRangeDays === 1 ? 'Day' : 'Days'}`;
                  setSponsorReceipt({
                    receiptNumber: bookingRef,
                    title: 'SPONSOR PLACEMENT RECEIPT',
                    category: `${chosenLabel} · ${sponsorDateSpanLabel}`,
                    customerName: sponsorContactName.trim() || sponsor.brandName,
                    customerEmail: sponsorContactEmail.trim(),
                    dateLabel: sponsorDateSpanLabel,
                    items: [
                      {
                        label: sponsor.brandName,
                        detail: sponsor.tagline,
                        amount: includesTopFrame ? 'LIVE' : 'BOOKED',
                      },
                      {
                        label: 'Chosen Placement(s)',
                        detail: `${chosenLabel} · ${sponsorDateSpanLabel}`,
                        amount: formattedBudget,
                      },
                    ],
                    totalLabel: 'SLOT STATUS',
                    totalAmount: includesTopFrame ? 'LIVE ON SITE' : 'CONFIRMED',
                    statusLabel: includesTopFrame
                      ? 'Published Live + Chosen Placements Logged'
                      : 'Custom Sponsor Placement Logged · Management Notified',
                    notes: sponsor.websiteUrl ? `Link: ${sponsor.websiteUrl}` : undefined,
                  });
                  setSponsorBrandName('');
                  setSponsorTagline('');
                  setSponsorWebsiteUrl('');
                  setSponsorLogoDataUrl('');
                  setSponsorBudget('');
                  setSponsorCustomPlacement('');
                } finally {
                  setSponsorSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              {/* Flexible Sponsor Placement Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    01. Choose Sponsor Placement(s) *
                  </label>
                  <span className="text-xs font-medium text-[#35302A]">Pick one or more</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    'Main Page Top Frame',
                    'Music Player & Radio',
                    'Photo & Visuals Gallery',
                    'Live Calendar & Tour Map',
                    'WClub Community Hub',
                    'Avatar Digital Closet',
                    'Custom Placement',
                  ].map((zone) => {
                    const selected = sponsorPlacementZones.includes(zone);
                    return (
                      <ZoneToggleButton
                        key={zone}
                        zone={zone}
                        selected={selected}
                        onToggle={() => setSponsorPlacementZones((prev) => toggleZone(prev, zone))}
                      />
                    );
                  })}
                </div>
                {sponsorPlacementZones.includes('Custom Placement') && (
                  <div className="pt-1">
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Describe Your Custom Sponsor Placement
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={sponsorCustomPlacement}
                      onChange={(e) => setSponsorCustomPlacement(e.target.value)}
                      placeholder="e.g. Livestream overlay, YouTube intro, merch drop page, newsletter..."
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/35 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                )}
              </div>

              {/* Brand Name & Tagline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Brand / Sponsor Name *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={60}
                    value={sponsorBrandName}
                    onChange={(e) => setSponsorBrandName(e.target.value)}
                    placeholder="e.g. Apex Streetwear"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Website or Social Link
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={sponsorWebsiteUrl}
                    onChange={(e) => setSponsorWebsiteUrl(e.target.value)}
                    placeholder="https://yourbrand.com"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                  Short Tagline / Offer Shown in Top Frame *
                </label>
                <input
                  required
                  type="text"
                  maxLength={110}
                  value={sponsorTagline}
                  onChange={(e) => setSponsorTagline(e.target.value)}
                  placeholder="New capsule drop out now — tap to shop 20% off"
                  className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                />
              </div>

              {/* Badge, Accent Color & Optional Logo Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                    Frame Label
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {SPONSOR_BADGE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setSponsorBadgeText(opt);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-mono font-bold cursor-pointer border transition-colors ${
                          sponsorBadgeText === opt
                            ? 'bg-[#191714] text-[#F4F1E8] border-[#191714]'
                            : 'bg-white/60 text-[#3F3A33] border-[#B8B0A0] hover:bg-white'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                    Frame Accent
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(Object.keys(SPONSOR_ACCENT_PALETTES) as SiteSponsorAccent[]).map((tone) => {
                      const pal = SPONSOR_ACCENT_PALETTES[tone];
                      const selected = sponsorAccentTone === tone;
                      return (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setSponsorAccentTone(tone);
                          }}
                          title={pal.label}
                          aria-label={`${pal.label} frame accent`}
                          className={`w-6 h-6 rounded-full cursor-pointer transition-transform border ${
                            selected
                              ? 'scale-110 ring-2 ring-[#181613] ring-offset-1 ring-offset-[#F3F0E6] border-white'
                              : 'border-black/25 opacity-80 hover:opacity-100'
                          }`}
                          style={{ background: pal.swatch }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                    Brand Logo (Optional)
                  </label>
                  <input
                    ref={sponsorLogoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      handleSponsorLogoUpload(file);
                      e.currentTarget.value = '';
                    }}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => sponsorLogoInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-md bg-white/75 hover:bg-white border border-[#B5AD9E] text-[11px] font-semibold text-[#181613] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#C84B1C]" />
                      <span>{sponsorLogoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
                    </button>
                    {sponsorLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setSponsorLogoDataUrl('')}
                        aria-label="Remove logo"
                        className="p-1.5 rounded-md bg-white/75 hover:bg-red-50 border border-[#B5AD9E] text-[#7F1D1D] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Flexible Day-to-Day Ad Dates */}
              <div className="space-y-2.5 p-3 rounded-lg bg-white/75 border border-[#2B251F]/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#1E1B18]">
                    Flexible Day-to-Day Ad Dates *
                  </label>
                  <span className="text-[11px] font-mono font-bold text-[#C84B1C] tabular-nums">
                    {sponsorDateSpanLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#2C2823] mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      required
                      value={sponsorStartDate}
                      onChange={(e) => {
                        const next = e.target.value;
                        setSponsorStartDate(next);
                        if (sponsorEndDate && next > sponsorEndDate) {
                          setSponsorEndDate(next);
                        }
                      }}
                      className="w-full bg-white rounded-md px-2.5 py-1.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-xs font-semibold text-[#11100E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#2C2823] mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      required
                      min={sponsorStartDate || undefined}
                      value={sponsorEndDate}
                      onChange={(e) => setSponsorEndDate(e.target.value)}
                      className="w-full bg-white rounded-md px-2.5 py-1.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-xs font-semibold text-[#11100E] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {FLEX_AD_QUICK_DAYS.map((days) => {
                    const active = sponsorRangeDays === days;
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setSponsorEndDate(shiftDateKey(sponsorStartDate, days - 1));
                        }}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#191714] border-[#191714] text-[#F4F1E8]'
                            : 'bg-white/75 border-[#C4BCB0] text-[#181613] hover:bg-white'
                        }`}
                      >
                        {days === 1 ? '1 Day' : `${days} Days`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Private Contact Details (Never displayed publicly) */}
              <div className="pt-2 border-t border-[#8AA7C4]/45">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#2C2823] mb-2">
                  Private Booking Contact (For Management Only · Not Shown Publicly)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={sponsorContactName}
                      onChange={(e) => setSponsorContactName(e.target.value)}
                      placeholder="Your name"
                      className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                      Contact Email *
                    </label>
                    <input
                      required
                      type="email"
                      maxLength={150}
                      value={sponsorContactEmail}
                      onChange={(e) => setSponsorContactEmail(e.target.value)}
                      placeholder="brand@company.com"
                      className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                      Preferred Start Date
                    </label>
                    <input
                      type="date"
                      value={sponsorStartDate}
                      onChange={(e) => setSponsorStartDate(e.target.value)}
                      className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                      Budget / Offer (USD)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={sponsorBudget}
                      onChange={(e) => setSponsorBudget(e.target.value)}
                      placeholder="e.g. $500 or custom offer"
                      className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={sponsorSubmitting}
                className="w-full py-3 px-5 min-h-[46px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {sponsorSubmitting
                    ? 'Booking Sponsor Placement...'
                    : sponsorPlacementZones.includes('Main Page Top Frame')
                    ? `Publish & Book Sponsor (${sponsorPlacementZones.length} ${
                        sponsorPlacementZones.length === 1 ? 'Placement' : 'Placements'
                      })`
                    : `Book Sponsor (${sponsorPlacementZones.length} ${
                        sponsorPlacementZones.length === 1 ? 'Placement' : 'Placements'
                      })`}
                </span>
              </button>
            </form>
          </CrinkledNotebookScrap>

          {/* Active Featured Sponsors Board */}
          {activeSponsors.length > 0 && (
            <CrinkledNotebookScrap
              variant={2}
              tiltDeg={0.65}
              className="pt-7 pb-8 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-3"
            >
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#2C2823]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[#C84B1C]" />
                  <span>Currently Live in Top Frame ({activeSponsors.length})</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[220px] overflow-y-auto pr-1">
                {activeSponsors.slice(0, 10).map((sp) => (
                  <div
                    key={sp.sponsorId}
                    className="px-3 py-2 border-b border-[#8AA7C4]/55 bg-white/40 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#181613] truncate">
                        {sp.brandName}
                      </div>
                      <div className="text-[11px] text-[#2C2823] truncate">{sp.tagline}</div>
                    </div>
                    <span className="text-[9.5px] font-mono font-bold uppercase text-[#B84317] shrink-0">
                      {sp.slotTier}
                    </span>
                  </div>
                ))}
              </div>
            </CrinkledNotebookScrap>
          )}
        </WoodWritingDesk>
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: PAID RADIO AD SLOTS (HOURLY · DAILY · WEEKLY)              */}
      {/* ==================================================================== */}
      {subView === 'radio-ads' && (
        <WoodWritingDesk>
          {/* Live Flexible Ad Slot Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#FF9C59]">
                Live Preview · {radioPlacementSummary || 'Choose Ad Placement'}
              </span>
              <span className="text-[11px] font-mono text-white/80 tabular-nums">
                {selectedRadioPlanMeta.label} · {clampedRadioUnits}{' '}
                {clampedRadioUnits === 1
                  ? selectedRadioPlanMeta.unitLabel
                  : selectedRadioPlanMeta.unitPlural}
                {parsedRadioBudget >= 1 ? ` · $${parsedRadioBudget.toLocaleString()}` : ' · Your Budget'}
              </span>
            </div>

            <div
              className={`rounded-2xl border bg-gradient-to-br ${RADIO_AD_ACCENTS[radioAccent].gradient} p-4 shadow-xl`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 shadow-md ${RADIO_AD_ACCENTS[radioAccent].badgeBg}`}
                  >
                    <Radio className="w-5 h-5" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-[0.14em] text-white/80">
                      <span>{radioPlacementSummary || 'AD PLACEMENT'}</span>
                      <span>·</span>
                      <span className="text-[#F3D98B]">
                        {radioPlan === 'Daily'
                          ? `${radioRangeDays} ${radioRangeDays === 1 ? 'Day' : 'Days'}`
                          : `${radioPlan} × ${clampedRadioUnits}`}
                      </span>
                    </div>
                    <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                      {radioBrand.trim() || 'Your Station / Brand Name'}
                    </div>
                    <div className="text-xs text-white/90 mt-0.5 leading-snug">
                      {radioCopy.trim() ||
                        'Your ad copy or promo announcement runs in the placements you select below.'}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base sm:text-lg font-bold text-[#F3D98B] tabular-nums">
                    {parsedRadioBudget >= 1 ? `$${parsedRadioBudget.toLocaleString()}` : 'Your Budget'}
                  </div>
                  <div className="text-[10.5px] font-mono text-white/75 uppercase">
                    {radioPlan === 'Daily'
                      ? `${radioRangeDays} ${radioRangeDays === 1 ? 'day' : 'days'}`
                      : `${clampedRadioUnits} ${
                          clampedRadioUnits === 1
                            ? selectedRadioPlanMeta.unitLabel
                            : selectedRadioPlanMeta.unitPlural
                        }`}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {radioReceipt && (
            <div className="space-y-3 animate-fadeIn">
              <CrumpleReceipt
                receipt={radioReceipt}
                actionLabel="Book Another Ad Placement"
                onAction={() => setRadioReceipt(null)}
              />
              {onOpenMusicPlayer && radioPlacementZones.includes('Live Radio On-Air') && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('confirm');
                      onOpenMusicPlayer();
                    }}
                    className="px-5 py-2.5 rounded-lg bg-[#F14C1A] hover:bg-[#FF6B35] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer border-0 shadow-lg transition-colors"
                  >
                    <Radio className="w-4 h-4" strokeWidth={2.3} />
                    <span>View Live On-Air in Music Player</span>
                    <ArrowUpRight className="w-4 h-4" strokeWidth={2.4} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Crinkled Blue-Ruled Torn Notebook Form */}
          <CrinkledNotebookScrap
            variant={0}
            tiltDeg={-0.4}
            showPaperclip
            className="pt-8 pb-10 pl-9 pr-5 sm:pl-14 sm:pr-9 space-y-5"
          >
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#2C2823]">
                Flexible Ad Slots · Choose Placement · Hourly · Daily · Weekly
              </div>
              <h3
                className="text-xl sm:text-2xl font-bold text-[#11100E] mt-0.5 leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Book Flexible Ad Placement
              </h3>
              <p className="text-xs sm:text-[13px] font-medium text-[#2C2823] mt-1 leading-relaxed">
                Choose where your ad runs, pick Hourly, Daily, or Weekly rotation, and set your own budget. Radio On-Air selections publish straight into the Music Player.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !radioBrand.trim() ||
                  !radioCopy.trim() ||
                  !radioContactEmail.trim() ||
                  parsedRadioBudget < 1 ||
                  radioSubmitting
                ) {
                  return;
                }
                setRadioSubmitting(true);
                try {
                  const chosenLabel = radioPlacementSummary || 'Live Radio On-Air';
                  const includesRadio = radioPlacementZones.includes('Live Radio On-Air');
                  const { slot, bookingRef } = await submitRadioAdSlotBooking({
                    stationOrBrand: radioBrand.trim(),
                    adCopy: radioCopy.trim(),
                    websiteUrl: radioUrl.trim() || undefined,
                    slotPlan: radioPlan,
                    durationUnits: clampedRadioUnits,
                    budgetUsd: parsedRadioBudget,
                    accentTone: radioAccent,
                    placementZones: radioPlacementZones,
                    customPlacement: radioPlacementZones.includes('Custom Ad Spot')
                      ? radioCustomPlacement.trim() || undefined
                      : undefined,
                    startDate: radioStartDate || undefined,
                    endDate: radioPlan === 'Daily' ? radioEndDate || undefined : undefined,
                    dateRangeLabel: radioDateSpanLabel,
                    contactName:
                      radioContactName.trim() || currentUser?.displayName || radioBrand.trim(),
                    contactEmail:
                      radioContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email,
                    paymentMethod: radioPayment,
                  });
                  playIpodSound('confirm');
                  if (includesRadio) {
                    onRadioAdPublished?.(slot);
                    setActiveRadioAds((prev) => [
                      slot,
                      ...prev.filter((item) => item.slotId !== slot.slotId),
                    ]);
                  }
                  setRadioReceipt({
                    receiptNumber: bookingRef,
                    title: 'AD PLACEMENT RECEIPT',
                    category: `${chosenLabel} · ${radioDateSpanLabel}`,
                    customerName: radioContactName.trim() || slot.stationOrBrand,
                    customerEmail: radioContactEmail.trim(),
                    dateLabel: radioDateSpanLabel,
                    items: [
                      {
                        label: slot.stationOrBrand,
                        detail: slot.adCopy,
                        amount: includesRadio ? 'ON-AIR' : 'BOOKED',
                      },
                      {
                        label: 'Chosen Placement(s)',
                        detail: `${chosenLabel} · ${radioDateSpanLabel} · ${radioPayment}`,
                        amount: `$${slot.rateUsd.toLocaleString()}`,
                      },
                    ],
                    totalLabel: 'YOUR BUDGET',
                    totalAmount: `$${slot.rateUsd.toLocaleString()}`,
                    statusLabel: includesRadio
                      ? 'Live in Radio Rotation + Chosen Placements Logged'
                      : 'Custom Ad Placement Logged · Management Notified',
                    notes: slot.websiteUrl ? `Link: ${slot.websiteUrl}` : undefined,
                  });
                  setRadioBrand('');
                  setRadioCopy('');
                  setRadioUrl('');
                  setRadioBudgetInput('');
                  setRadioCustomPlacement('');
                } finally {
                  setRadioSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              {/* Flexible Ad Placement Picker */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <label className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    01. Choose Ad Placement(s) *
                  </label>
                  <span className="text-xs font-medium text-[#35302A]">Pick one or more</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    'Live Radio On-Air',
                    'Main Page Top Banner',
                    'Music & Mixtape Crate',
                    'Photo & Visuals Feed',
                    'Social Shoutout / Story',
                    'Custom Ad Spot',
                  ].map((zone) => {
                    const selected = radioPlacementZones.includes(zone);
                    return (
                      <ZoneToggleButton
                        key={zone}
                        zone={zone}
                        selected={selected}
                        onToggle={() => setRadioPlacementZones((prev) => toggleZone(prev, zone))}
                      />
                    );
                  })}
                </div>
                {radioPlacementZones.includes('Custom Ad Spot') && (
                  <div className="pt-1">
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Describe Your Custom Ad Placement
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={radioCustomPlacement}
                      onChange={(e) => setRadioCustomPlacement(e.target.value)}
                      placeholder="e.g. Livestream ticker, 3D billboard, podcast mid-roll, YouTube pre-roll..."
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/35 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                )}
              </div>

              {/* Plan Selection: Day-to-Day / Hourly / Weekly */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-[#1E1B18]">
                    02. Select Ad Schedule (Day-to-Day · Hourly · Weekly)
                  </label>
                  <span className="text-[11px] font-mono font-bold text-[#C84B1C] tabular-nums">
                    {radioDateSpanLabel}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {RADIO_AD_PLANS.map((plan) => {
                    const active = radioPlan === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setRadioPlan(plan.id);
                          setRadioUnits((prev) => Math.max(1, Math.min(plan.maxUnits, prev)));
                        }}
                        className={`p-3 rounded-md border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#191714] border-[#191714] text-[#F4F1E8]'
                            : 'bg-white/60 border-[#C4BCB0] text-[#181613] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold">
                            {plan.id === 'Daily' ? 'Day-to-Day' : plan.id}
                          </span>
                          <span
                            className={`text-[10.5px] font-mono font-semibold ${
                              active ? 'text-[#FF9C59]' : 'text-[#C84B1C]'
                            }`}
                          >
                            {plan.id === 'Daily' ? 'Any Dates' : plan.cadenceHint}
                          </span>
                        </div>
                        <div
                          className={`text-[10.5px] mt-1 leading-snug ${
                            active ? 'text-white/75' : 'text-[#2C2823]'
                          }`}
                        >
                          {plan.id === 'Daily'
                            ? 'Pick any exact start & end dates (1 day, 3 days, 11 days, etc.)'
                            : plan.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flexible Date Range (Day-to-Day) OR Hourly/Weekly Stepper + User-Typed Budget + Payment Method */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {radioPlan === 'Daily' ? (
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-[#1E1B18]">
                      Start → End Dates ({radioRangeDays} {radioRangeDays === 1 ? 'Day' : 'Days'})
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        required
                        aria-label="Ad start date"
                        value={radioStartDate}
                        onChange={(e) => {
                          const next = e.target.value;
                          setRadioStartDate(next);
                          if (radioEndDate && next > radioEndDate) {
                            setRadioEndDate(next);
                          }
                        }}
                        className="w-full h-[46px] bg-white/80 border border-[#C4BCB0] focus:border-[#C84B1C] rounded-md px-2 text-xs font-semibold text-[#11100E] focus:outline-none"
                      />
                      <input
                        type="date"
                        required
                        aria-label="Ad end date"
                        min={radioStartDate || undefined}
                        value={radioEndDate}
                        onChange={(e) => setRadioEndDate(e.target.value)}
                        className="w-full h-[46px] bg-white/80 border border-[#C4BCB0] focus:border-[#C84B1C] rounded-md px-2 text-xs font-semibold text-[#11100E] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {[1, 3, 5, 7, 14].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setRadioEndDate(shiftDateKey(radioStartDate, d - 1));
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                            radioRangeDays === d
                              ? 'bg-[#191714] border-[#191714] text-white'
                              : 'bg-white/75 border-[#C4BCB0] text-[#181613]'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <label className="block text-[11px] font-semibold text-[#1E1B18]">
                        Duration ({selectedRadioPlanMeta.unitPlural})
                      </label>
                      <input
                        type="date"
                        aria-label="Ad start date"
                        value={radioStartDate}
                        onChange={(e) => setRadioStartDate(e.target.value)}
                        className="bg-white/75 border border-[#2B251F]/30 rounded px-1.5 py-0.5 text-[10.5px] font-semibold text-[#11100E]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-white/70 border border-[#C4BCB0]">
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setRadioUnits((prev) => Math.max(1, prev - 1));
                        }}
                        aria-label="Decrease duration"
                        className="w-8 h-8 rounded bg-[#191714] text-white inline-flex items-center justify-center cursor-pointer border-0"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <div className="text-center tabular-nums">
                        <div className="text-sm font-bold text-[#181613]">
                          {clampedRadioUnits}{' '}
                          {clampedRadioUnits === 1
                            ? selectedRadioPlanMeta.unitLabel
                            : selectedRadioPlanMeta.unitPlural}
                        </div>
                        <div className="text-[10px] font-mono text-[#2C2823]">
                          {radioPlan} Run
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setRadioUnits((prev) => Math.min(selectedRadioPlanMeta.maxUnits, prev + 1));
                        }}
                        aria-label="Increase duration"
                        className="w-8 h-8 rounded bg-[#191714] text-white inline-flex items-center justify-center cursor-pointer border-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="radio-ad-budget-input"
                    className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5"
                  >
                    Your Budget (USD) *
                  </label>
                  <div className="flex items-center gap-1.5 px-2.5 h-[46px] rounded-md bg-white/75 border border-[#C4BCB0] focus-within:border-[#C84B1C]">
                    <span aria-hidden="true" className="text-sm font-bold text-[#181613] select-none">
                      $
                    </span>
                    <input
                      id="radio-ad-budget-input"
                      required
                      type="number"
                      min={1}
                      max={50000}
                      step="any"
                      inputMode="decimal"
                      value={radioBudgetInput}
                      onChange={(e) => setRadioBudgetInput(e.target.value)}
                      placeholder="Type your budget..."
                      className="w-full bg-transparent border-0 text-sm font-bold text-[#181613] placeholder:text-[#5C554C] placeholder:font-normal focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {RADIO_PAYMENT_METHODS.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setRadioPayment(method);
                        }}
                        className={`px-2 py-2 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                          radioPayment === method
                            ? 'bg-[#191714] text-[#F4F1E8] border-[#191714]'
                            : 'bg-white/60 text-[#3F3A33] border-[#C4BCB0] hover:bg-white'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Brand / Station Name & Website */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Radio Station / Brand Name *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={60}
                    value={radioBrand}
                    onChange={(e) => setRadioBrand(e.target.value)}
                    placeholder="e.g. Hot 97 Promo or Apex Audio"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    Click-Through Website URL (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={radioUrl}
                    onChange={(e) => setRadioUrl(e.target.value)}
                    placeholder="https://yourbrand.com"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* On-Air Ad Copy & Accent Swatch */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                    On-Air Radio Ad Copy * ({radioCopy.length}/140)
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={140}
                    value={radioCopy}
                    onChange={(e) => setRadioCopy(e.target.value)}
                    placeholder="New single out tonight — stream now or tap link for VIP tickets"
                    className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1.5">
                    On-Air Color Accent
                  </label>
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {(Object.keys(RADIO_AD_ACCENTS) as RadioAdSlotAccent[]).map((tone) => {
                      const pal = RADIO_AD_ACCENTS[tone];
                      const selected = radioAccent === tone;
                      return (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setRadioAccent(tone);
                          }}
                          title={pal.label}
                          aria-label={pal.label}
                          className={`w-6 h-6 rounded-full cursor-pointer transition-transform border ${
                            selected
                              ? 'scale-110 ring-2 ring-[#181613] ring-offset-1 ring-offset-[#F3F0E6] border-white'
                              : 'border-black/25 opacity-80 hover:opacity-100'
                          }`}
                          style={{ background: pal.swatch }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Private Contact Details */}
              <div className="pt-2 border-t border-[#8AA7C4]/45">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#2C2823] mb-2">
                  Private Billing Contact (Management Only · Not Shown Publicly)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={radioContactName}
                      onChange={(e) => setRadioContactName(e.target.value)}
                      placeholder="Your name or agency"
                      className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#1E1B18] mb-1">
                      Billing Email *
                    </label>
                    <input
                      required
                      type="email"
                      maxLength={150}
                      value={radioContactEmail}
                      onChange={(e) => setRadioContactEmail(e.target.value)}
                      placeholder="ads@station.com"
                      className="w-full bg-white/60 border-b border-[#2B251F]/35 focus:border-[#C84B1C] px-2 py-1.5 rounded-t-sm text-sm font-semibold text-[#11100E] placeholder:text-[#5C554C] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={radioSubmitting || parsedRadioBudget < 1}
                className="w-full py-3 px-5 min-h-[46px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                <Radio className="w-4 h-4 shrink-0" />
                <span className="tabular-nums">
                  {radioSubmitting
                    ? 'Booking Ad Placement...'
                    : parsedRadioBudget >= 1
                    ? `Book ${radioPlan} Ad (${radioPlacementZones.length} ${
                        radioPlacementZones.length === 1 ? 'Placement' : 'Placements'
                      }) · $${parsedRadioBudget.toLocaleString()}`
                    : `Enter Your Budget to Book ${radioPlan} Ad Placement`}
                </span>
              </button>
            </form>
          </CrinkledNotebookScrap>

          {/* Active Live Radio Ad Slots */}
          {activeRadioAds.length > 0 && (
            <CrinkledNotebookScrap
              variant={2}
              tiltDeg={0.6}
              className="pt-7 pb-8 pl-11 pr-6 sm:pl-16 sm:pr-9 space-y-3"
            >
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#2C2823]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Radio className="w-3.5 h-3.5 text-[#C84B1C]" />
                  <span>Currently On-Air ({activeRadioAds.length})</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[220px] overflow-y-auto pr-1">
                {activeRadioAds.slice(0, 10).map((slot) => (
                  <div
                    key={slot.slotId}
                    className="px-3 py-2 border-b border-[#8AA7C4]/55 bg-white/40 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#181613] truncate">
                        {slot.stationOrBrand}
                      </div>
                      <div className="text-[11px] text-[#2C2823] truncate">{slot.adCopy}</div>
                    </div>
                    <span className="text-[9.5px] font-mono font-bold uppercase text-[#B84317] shrink-0">
                      {slot.slotPlan} · ${slot.rateUsd}
                    </span>
                  </div>
                ))}
              </div>
            </CrinkledNotebookScrap>
          )}
        </WoodWritingDesk>
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: VIRTUAL BRAND AMBASSADOR (INTERACTIVE DIGITAL CLOSET)      */}
      {/* ==================================================================== */}
      {subView === 'virtual-ambassador' && (
        <WoodWritingDesk>
          {/* Live Interactive Digital Closet Placement Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F5EBD4]">
                Virtual Brand Ambassador · Interactive Digital Closet
              </span>
              <span className="text-[11px] font-mono text-white/85 tabular-nums">
                {virtualDuration}
                {parsedVirtualFee >= 1
                  ? ` · $${parsedVirtualFee.toLocaleString()} Fee`
                  : ' · Custom Fee'}
              </span>
            </div>

            <div className="rounded-2xl border border-[#E5D3A8]/35 bg-gradient-to-br from-[#1B1916] via-[#26211B] to-[#141210] p-4 sm:p-5 shadow-xl">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="w-10 h-10 rounded-xl bg-[#E9DFC9] text-[#171411] inline-flex items-center justify-center shrink-0 shadow-md">
                    <Shirt className="w-5 h-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
                      Avatar Digital Closet Placement
                    </div>
                    <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                      {virtualBrandName.trim() || 'Your Brand Name'}
                      {virtualProductName.trim() ? ` — ${virtualProductName.trim()}` : ''}
                    </div>
                    <div className="text-xs text-white/90 mt-1 leading-relaxed">
                      Featured inside your avatar&apos;s interactive digital closet:{' '}
                      <span className="font-semibold text-[#F5EBD4]">
                        {virtualClosetSlots.join(' · ')}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base sm:text-lg font-bold text-[#F3D98B] tabular-nums">
                    {parsedVirtualFee >= 1
                      ? `$${parsedVirtualFee.toLocaleString()}`
                      : 'Custom Fee'}
                  </div>
                  <div className="text-[10.5px] font-mono text-white/75 uppercase">
                    {virtualDuration}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {virtualReceipt && (
            <div className="animate-fadeIn">
              <CrumpleReceipt
                receipt={virtualReceipt}
                actionLabel="Book Another Digital Closet Placement"
                onAction={() => setVirtualReceipt(null)}
              />
            </div>
          )}

          {/* Torn Notebook Form — Virtual Brand Ambassador */}
          <CrinkledNotebookScrap
            variant={0}
            tiltDeg={-0.4}
            showPaperclip
            className="pt-8 pb-10 pl-9 pr-5 sm:pl-14 sm:pr-9 space-y-5"
          >
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#35302A]">
                Virtual Service · Interactive Digital Closet
              </div>
              <h3
                className="text-xl sm:text-2xl font-bold text-[#11100E] mt-1 leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Virtual Brand Ambassador
              </h3>
              <p className="text-xs sm:text-[13px] font-medium text-[#2F2B26] mt-1.5 leading-relaxed">
                Charge a placement or sponsorship fee to feature a brand&apos;s products directly
                inside the avatar&apos;s interactive digital closet.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !virtualBrandName.trim() ||
                  !virtualProductName.trim() ||
                  !virtualContactEmail.trim() ||
                  parsedVirtualFee < 1 ||
                  virtualSubmitting
                ) {
                  return;
                }
                setVirtualSubmitting(true);
                try {
                  const brand = virtualBrandName.trim();
                  const product = virtualProductName.trim();
                  const contactName =
                    virtualContactName.trim() || currentUser?.displayName || brand;
                  const contactEmail =
                    virtualContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email;
                  const slotSummary = virtualClosetSlots.join(', ');
                  const formattedFee = `$${parsedVirtualFee.toLocaleString()}`;

                  const refId = await submitEventTicketBooking({
                    tourId: `virtual-ambassador-${virtualLaunchDate || toLocalDateKey(new Date())}`,
                    eventTitle: `Virtual Brand Ambassador: ${brand} — ${product}`,
                    city: 'Interactive Digital Closet',
                    fullName: contactName,
                    email: contactEmail,
                    ticketTier: `Virtual Brand Ambassador · ${virtualDuration} · Fee: ${formattedFee}`,
                    quantity: 1,
                    notes: [
                      `Product: ${product}`,
                      `Digital Closet Slots: ${slotSummary}`,
                      `Flexible Schedule: ${virtualDuration}`,
                      virtualProductUrl.trim() ? `URL: ${virtualProductUrl.trim()}` : '',
                      virtualLaunchDate ? `Start Date: ${virtualLaunchDate}` : '',
                      virtualCadence === 'Custom Dates' && virtualEndDate
                        ? `End Date: ${virtualEndDate}`
                        : '',
                      virtualNotes.trim(),
                    ]
                      .filter(Boolean)
                      .join(' | '),
                  });

                  playIpodSound('confirm');
                  setVirtualReceipt({
                    receiptNumber: refId,
                    title: 'VIRTUAL BRAND AMBASSADOR INVOICE',
                    category: 'Interactive Digital Closet Placement',
                    customerName: `${contactName} (${brand})`,
                    customerEmail: contactEmail,
                    dateLabel: virtualLaunchDate || new Date().toLocaleDateString('en-US'),
                    items: [
                      {
                        label: `${brand} · ${product}`,
                        detail: 'Avatar Interactive Digital Closet',
                        amount: formattedFee,
                      },
                      {
                        label: 'Digital Closet Slot(s)',
                        detail: slotSummary,
                        amount: virtualDuration,
                      },
                    ],
                    totalLabel: 'PLACEMENT FEE',
                    totalAmount: formattedFee,
                    statusLabel: 'Digital Closet Placement Logged · Management Notified',
                    notes: virtualNotes.trim() || undefined,
                  });
                } finally {
                  setVirtualSubmitting(false);
                }
              }}
              className="space-y-5"
            >
              {/* 01. Interactive Digital Closet Slots */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    01. Avatar Digital Closet Slots
                  </span>
                  <span className="text-xs font-medium text-[#3D3832]">Select one or more</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    'Headwear / Fedora',
                    'Outerwear / Jacket',
                    'Full Fit / Suit',
                    'Footwear / Sneakers',
                    'Jewelry / Eyewear',
                    'Prop / Accessory',
                  ].map((slot) => {
                    const selected = virtualClosetSlots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setVirtualClosetSlots((prev) =>
                            prev.includes(slot)
                              ? prev.length > 1
                                ? prev.filter((item) => item !== slot)
                                : prev
                              : [...prev, slot]
                          );
                        }}
                        className={`px-3 py-2.5 min-h-[44px] rounded-lg border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#C84B1C] border-[#C84B1C] text-white'
                            : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                        }`}
                      >
                        <span>{slot}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flexible Placement Schedule */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    Flexible Placement Schedule
                  </span>
                  <span className="text-xs font-medium text-[#3D3832]">
                    Book by day, week, month, or custom dates
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Custom Dates', 'Daily', 'Weekly', 'Monthly'] as const).map((cadence) => {
                    const active = virtualCadence === cadence;
                    const meta = VIRTUAL_CADENCE_META[cadence];
                    return (
                      <button
                        key={cadence}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setVirtualCadence(cadence);
                          if (cadence !== 'Custom Dates') {
                            setVirtualDurationUnits((prev) =>
                              Math.max(1, Math.min(meta.maxUnits, prev))
                            );
                          }
                        }}
                        className={`px-2.5 py-2.5 min-h-[54px] rounded-lg border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#191714] border-[#191714] text-white'
                            : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">
                          {cadence === 'Custom Dates' ? 'Day-to-Day' : cadence}
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 leading-snug ${
                            active ? 'text-white/75' : 'text-[#4A433A]'
                          }`}
                        >
                          {meta.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {virtualCadence !== 'Custom Dates' ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-white/80 border border-[#2B251F]/25">
                    <div>
                      <div className="text-xs font-bold text-[#141210]">
                        Flexible Run Length ({selectedVirtualCadenceMeta.unitPlural})
                      </div>
                      <div className="text-[11px] text-[#4A433A] mt-0.5">
                        Adjust anytime — no fixed 30/90/seasonal lock-in
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setVirtualDurationUnits((prev) => Math.max(1, prev - 1));
                        }}
                        aria-label="Decrease placement duration"
                        className="w-9 h-9 rounded-md bg-[#191714] hover:bg-[#C84B1C] text-white inline-flex items-center justify-center cursor-pointer border-0 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-[104px] text-center tabular-nums">
                        <div className="text-sm font-bold text-[#141210]">
                          {clampedVirtualUnits}{' '}
                          {clampedVirtualUnits === 1
                            ? selectedVirtualCadenceMeta.unitLabel
                            : selectedVirtualCadenceMeta.unitPlural}
                        </div>
                        <div className="text-[10px] font-mono text-[#524A40] uppercase">
                          {virtualCadence} Plan
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setVirtualDurationUnits((prev) =>
                            Math.min(selectedVirtualCadenceMeta.maxUnits, prev + 1)
                          );
                        }}
                        aria-label="Increase placement duration"
                        className="w-9 h-9 rounded-md bg-[#191714] hover:bg-[#C84B1C] text-white inline-flex items-center justify-center cursor-pointer border-0 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 p-3 rounded-lg bg-white/80 border border-[#2B251F]/25">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#1E1B18] mb-1">
                          Start Date *
                        </label>
                        <input
                          required
                          type="date"
                          value={virtualLaunchDate}
                          onChange={(e) => {
                            const nextStart = e.target.value;
                            setVirtualLaunchDate(nextStart);
                            if (virtualEndDate && nextStart > virtualEndDate) {
                              setVirtualEndDate(nextStart);
                            }
                          }}
                          className="w-full bg-white rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#1E1B18] mb-1">
                          End Date *
                        </label>
                        <input
                          required
                          type="date"
                          min={virtualLaunchDate || undefined}
                          value={virtualEndDate}
                          onChange={(e) => setVirtualEndDate(e.target.value)}
                          className="w-full bg-white rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {FLEX_AD_QUICK_DAYS.map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            setVirtualEndDate(shiftDateKey(virtualLaunchDate, days - 1));
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                            customVirtualRangeDays === days
                              ? 'bg-[#191714] border-[#191714] text-white'
                              : 'bg-white border-[#C4BCB0] text-[#141210] hover:bg-[#FAF6EE]'
                          }`}
                        >
                          {days === 1 ? '1 Day' : `${days} Days`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 02. Brand & Digital Product Details */}
              <div className="space-y-3 pt-1">
                <div className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                  02. Brand &amp; Featured Digital Product
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Brand / Label Name *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={100}
                      value={virtualBrandName}
                      onChange={(e) => setVirtualBrandName(e.target.value)}
                      placeholder="e.g. Chrome Atelier"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Product / Piece for Digital Closet *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={140}
                      value={virtualProductName}
                      onChange={(e) => setVirtualProductName(e.target.value)}
                      placeholder="e.g. FW26 Leather Moto Jacket"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Product or 3D Asset URL (optional)
                    </label>
                    <input
                      type="url"
                      maxLength={220}
                      value={virtualProductUrl}
                      onChange={(e) => setVirtualProductUrl(e.target.value)}
                      placeholder="https://yourbrand.com/item"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Target Closet Drop Date *
                    </label>
                    <input
                      required
                      type="date"
                      value={virtualLaunchDate}
                      onChange={(e) => setVirtualLaunchDate(e.target.value)}
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* 03. Placement / Sponsorship Fee & Contact */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    03. Placement / Sponsorship Fee (USD) *
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['500', '1500', '3500', '7500'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setVirtualFeeInput(preset);
                        }}
                        className={`px-2.5 py-1 rounded border text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                          virtualFeeInput === preset
                            ? 'bg-[#191714] border-[#191714] text-white'
                            : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                        }`}
                      >
                        ${Number(preset).toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-white/75 rounded-md px-3 py-1.5 border border-[#2B251F]/35 focus-within:border-[#C84B1C]">
                  <span
                    aria-hidden="true"
                    className="text-base font-bold text-[#11100E] select-none"
                  >
                    $
                  </span>
                  <input
                    required
                    type="text"
                    inputMode="decimal"
                    maxLength={20}
                    value={virtualFeeInput}
                    onChange={(e) => setVirtualFeeInput(e.target.value)}
                    placeholder="1500"
                    className="w-full bg-transparent py-1 text-base font-bold text-[#11100E] tabular-nums focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Contact Name / Agency *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={100}
                      value={virtualContactName}
                      onChange={(e) => setVirtualContactName(e.target.value)}
                      placeholder="Your name or agency"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Billing Email *
                    </label>
                    <input
                      required
                      type="email"
                      maxLength={150}
                      value={virtualContactEmail}
                      onChange={(e) => setVirtualContactEmail(e.target.value)}
                      placeholder="partnerships@brand.com"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                    3D Model, Colorway, Logo &amp; Digital Closet Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={virtualNotes}
                    onChange={(e) => setVirtualNotes(e.target.value)}
                    placeholder="Share GLB/USDZ texture link, colorway reference, interactive click-through URL, or brand tag copy..."
                    className="w-full bg-white/75 rounded-md p-2.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm leading-relaxed font-medium text-[#11100E] placeholder:text-[#5E5850] focus:outline-none resize-y min-h-[82px]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={virtualSubmitting || parsedVirtualFee < 1}
                  className="flex-1 py-3 px-5 min-h-[46px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                >
                  <Shirt className="w-4 h-4 shrink-0" />
                  <span className="tabular-nums">
                    {virtualSubmitting
                      ? 'Logging Digital Closet Placement...'
                      : parsedVirtualFee >= 1
                      ? `Book Digital Closet Placement · $${parsedVirtualFee.toLocaleString()}`
                      : 'Enter Placement Fee to Submit'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const launchDate = virtualLaunchDate || toLocalDateKey(new Date());
                    const { startISO, endISO } = buildSafeISODateTime(launchDate, '14:00', 60);
                    setPendingBooking({
                      type: 'tour',
                      summary: `Virtual Brand Ambassador Kickoff: ${
                        virtualBrandName.trim() || 'Brand Partner'
                      }`,
                      description: `Service: Virtual Brand Ambassador (Interactive Digital Closet)\nTerm: ${virtualDuration}\nProduct: ${
                        virtualProductName.trim() || 'Featured Digital Piece'
                      }\nDigital Closet Slots: ${virtualClosetSlots.join(', ')}\nPlacement Fee: ${
                        parsedVirtualFee >= 1
                          ? `$${parsedVirtualFee.toLocaleString()}`
                          : 'Custom Quote'
                      }\nEntity: ${BIZ_CONTACT.legalName}\nContact: ${BIZ_CONTACT.email}`,
                      location: 'Digital Closet Asset & Placement Kickoff',
                      startDateTime: startISO,
                      endDateTime: endISO,
                      displayDate: launchDate,
                      displayTime: '14:00 (1 hr)',
                      attendeeEmail:
                        virtualContactEmail.trim() || currentUser?.email || undefined,
                    });
                  }}
                  className="sm:w-auto py-3 px-5 min-h-[46px] rounded-lg bg-white hover:bg-[#F5F1E7] text-[#141210] border border-[#2B251F]/35 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Calendar className="w-4 h-4 text-[#C84B1C]" strokeWidth={2.2} />
                  <span>Hold Kickoff Call</span>
                </button>
              </div>
            </form>
          </CrinkledNotebookScrap>
        </WoodWritingDesk>
      )}

      {/* ==================================================================== */}
      {/* SUB-MENU: IRL BRAND AMBASSADOR (REAL-WORLD STYLING & APPEARANCES)    */}
      {/* ==================================================================== */}
      {subView === 'irl-ambassador' && (
        <WoodWritingDesk>
          {/* Live IRL Brand Ambassador Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F5EBD4]">
                IRL Brand Ambassador · Real-World Styling &amp; Appearances
              </span>
              <span className="text-[11px] font-mono text-white/85 tabular-nums">
                {irlDuration}
                {parsedIrlFee >= 1 ? ` · $${parsedIrlFee.toLocaleString()} Fee` : ' · Custom Fee'}
              </span>
            </div>

            <div className="rounded-2xl border border-[#E5D3A8]/35 bg-gradient-to-br from-[#1B1916] via-[#26211B] to-[#141210] p-4 sm:p-5 shadow-xl">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="w-10 h-10 rounded-xl bg-[#F0C24B] text-[#171411] inline-flex items-center justify-center shrink-0 shadow-md">
                    <Sparkles className="w-5 h-5" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.16em] text-[#F3D98B]">
                      IRL Brand Sponsorship &amp; Wardrobe
                    </div>
                    <div className="text-sm sm:text-base font-bold text-white mt-0.5">
                      {irlBrandName.trim() || 'Your Brand / Fashion Label'}
                      {irlProductName.trim() ? ` — ${irlProductName.trim()}` : ''}
                    </div>
                    <div className="text-xs text-white/90 mt-1 leading-relaxed">
                      Worn &amp; represented live across:{' '}
                      <span className="font-semibold text-[#F5EBD4]">
                        {irlChannels.join(' · ')}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-base sm:text-lg font-bold text-[#F3D98B] tabular-nums">
                    {parsedIrlFee >= 1 ? `$${parsedIrlFee.toLocaleString()}` : 'Custom Fee'}
                  </div>
                  <div className="text-[10.5px] font-mono text-white/75 uppercase">
                    {irlDuration}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {irlReceipt && (
            <div className="animate-fadeIn">
              <CrumpleReceipt
                receipt={irlReceipt}
                actionLabel="Book Another IRL Ambassador Deal"
                onAction={() => setIrlReceipt(null)}
              />
            </div>
          )}

          {/* Torn Notebook Form — IRL Brand Ambassador */}
          <CrinkledNotebookScrap
            variant={1}
            tiltDeg={0.4}
            showPaperclip
            className="pt-8 pb-10 pl-9 pr-5 sm:pl-14 sm:pr-9 space-y-5"
          >
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-[#35302A]">
                IRL Service · Real-World Representation
              </div>
              <h3
                className="text-xl sm:text-2xl font-bold text-[#11100E] mt-1 leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                IRL Brand Ambassador
              </h3>
              <p className="text-xs sm:text-[13px] font-medium text-[#2F2B26] mt-1.5 leading-relaxed">
                Charge a sponsorship or ambassador fee to wear and represent a brand&apos;s pieces
                in real life across shows, pop-ups, shoots, and social content.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  !irlBrandName.trim() ||
                  !irlProductName.trim() ||
                  !irlContactEmail.trim() ||
                  parsedIrlFee < 1 ||
                  irlSubmitting
                ) {
                  return;
                }
                setIrlSubmitting(true);
                try {
                  const brand = irlBrandName.trim();
                  const product = irlProductName.trim();
                  const contactName = irlContactName.trim() || currentUser?.displayName || brand;
                  const contactEmail =
                    irlContactEmail.trim() || currentUser?.email || BIZ_CONTACT.email;
                  const channelSummary = irlChannels.join(', ');
                  const formattedFee = `$${parsedIrlFee.toLocaleString()}`;

                  const refId = await submitEventTicketBooking({
                    tourId: `irl-ambassador-${irlStartDate || toLocalDateKey(new Date())}`,
                    eventTitle: `IRL Brand Ambassador: ${brand} — ${product}`,
                    city: 'IRL Appearances & Wardrobe',
                    fullName: contactName,
                    email: contactEmail,
                    ticketTier: `IRL Brand Ambassador · ${irlDuration} · Fee: ${formattedFee}`,
                    quantity: 1,
                    notes: [
                      `Product / Line: ${product}`,
                      `IRL Channels: ${channelSummary}`,
                      irlProductUrl.trim() ? `URL: ${irlProductUrl.trim()}` : '',
                      irlStartDate ? `Start Date: ${irlStartDate}` : '',
                      irlNotes.trim(),
                    ]
                      .filter(Boolean)
                      .join(' | '),
                  });

                  playIpodSound('confirm');
                  setIrlReceipt({
                    receiptNumber: refId,
                    title: 'IRL BRAND AMBASSADOR INVOICE',
                    category: 'IRL Brand Ambassador',
                    customerName: `${contactName} (${brand})`,
                    customerEmail: contactEmail,
                    dateLabel: irlStartDate || new Date().toLocaleDateString('en-US'),
                    items: [
                      {
                        label: `${brand} · ${product}`,
                        detail: 'Real-World Wardrobe & Representation',
                        amount: formattedFee,
                      },
                      {
                        label: 'IRL Channels',
                        detail: channelSummary,
                        amount: irlDuration,
                      },
                    ],
                    totalLabel: 'SPONSORSHIP FEE',
                    totalAmount: formattedFee,
                    statusLabel: 'IRL Ambassador Deal Logged · Management Notified',
                    notes: irlNotes.trim() || undefined,
                  });
                } finally {
                  setIrlSubmitting(false);
                }
              }}
              className="space-y-5"
            >
              {/* 01. IRL Appearance & Styling Channels */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    01. IRL Appearance &amp; Styling Channels
                  </span>
                  <span className="text-xs font-medium text-[#3D3832]">Select one or more</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    'Live Shows & Tour',
                    'Music Videos & Shoots',
                    'Pop-Ups & Red Carpet',
                    'Social Fitchecks & Reels',
                    'Studio & Livestream Wear',
                    'Full Wardrobe Retainer',
                  ].map((channel) => {
                    const selected = irlChannels.includes(channel);
                    return (
                      <button
                        key={channel}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setIrlChannels((prev) =>
                            prev.includes(channel)
                              ? prev.length > 1
                                ? prev.filter((item) => item !== channel)
                                : prev
                              : [...prev, channel]
                          );
                        }}
                        className={`px-3 py-2.5 min-h-[44px] rounded-lg border text-xs font-bold text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#C84B1C] border-[#C84B1C] text-white'
                            : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                        }`}
                      >
                        <span>{channel}</span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flexible Day-to-Day Campaign Dates */}
              <div className="space-y-2.5 p-3 rounded-lg bg-white/80 border border-[#2B251F]/25">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    Flexible Day-to-Day Dates *
                  </span>
                  <span className="text-xs font-mono font-bold text-[#C84B1C] tabular-nums">
                    {irlDuration}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#1E1B18] mb-1">
                      Start Date
                    </label>
                    <input
                      required
                      type="date"
                      value={irlStartDate}
                      onChange={(e) => {
                        const next = e.target.value;
                        setIrlStartDate(next);
                        if (irlEndDate && next > irlEndDate) setIrlEndDate(next);
                      }}
                      className="w-full bg-white rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#1E1B18] mb-1">
                      End Date
                    </label>
                    <input
                      required
                      type="date"
                      min={irlStartDate || undefined}
                      value={irlEndDate}
                      onChange={(e) => setIrlEndDate(e.target.value)}
                      className="w-full bg-white rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([1, 3, 7, 14, 30, 90] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        playIpodSound('click');
                        setIrlEndDate(shiftDateKey(irlStartDate, days - 1));
                      }}
                      className={`px-2.5 py-1 rounded-md border text-xs font-bold cursor-pointer transition-colors ${
                        irlRangeDays === days
                          ? 'bg-[#191714] border-[#191714] text-white'
                          : 'bg-white border-[#8AA7C4]/80 text-[#141210] hover:bg-[#FAF6EE]'
                      }`}
                    >
                      {days === 1 ? '1 Day' : `${days} Days`}
                    </button>
                  ))}
                </div>
              </div>

              {/* 02. Brand & Physical Piece Details */}
              <div className="space-y-3 pt-1">
                <div className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                  02. Brand &amp; IRL Product Line
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Brand / Label Name *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={100}
                      value={irlBrandName}
                      onChange={(e) => setIrlBrandName(e.target.value)}
                      placeholder="e.g. Streetwear / Luxury House"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Featured Pieces / Collection *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={140}
                      value={irlProductName}
                      onChange={(e) => setIrlProductName(e.target.value)}
                      placeholder="e.g. FW26 Outerwear Capsule & Footwear"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                    Brand / Lookbook URL (optional)
                  </label>
                  <input
                    type="url"
                    maxLength={220}
                    value={irlProductUrl}
                    onChange={(e) => setIrlProductUrl(e.target.value)}
                    placeholder="https://yourbrand.com/lookbook"
                    className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* 03. Sponsorship / Ambassador Fee & Contact */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-[0.14em] text-[#1E1B18]">
                    03. Sponsorship / Ambassador Fee (USD) *
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {['1000', '2500', '5000', '10000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          playIpodSound('click');
                          setIrlFeeInput(preset);
                        }}
                        className={`px-2.5 py-1 rounded border text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                          irlFeeInput === preset
                            ? 'bg-[#191714] border-[#191714] text-white'
                            : 'bg-white/85 border-[#8AA7C4]/80 text-[#141210] hover:bg-white'
                        }`}
                      >
                        ${Number(preset).toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-white/75 rounded-md px-3 py-1.5 border border-[#2B251F]/35 focus-within:border-[#C84B1C]">
                  <span
                    aria-hidden="true"
                    className="text-base font-bold text-[#11100E] select-none"
                  >
                    $
                  </span>
                  <input
                    required
                    type="text"
                    inputMode="decimal"
                    maxLength={20}
                    value={irlFeeInput}
                    onChange={(e) => setIrlFeeInput(e.target.value)}
                    placeholder="2500"
                    className="w-full bg-transparent py-1 text-base font-bold text-[#11100E] tabular-nums focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Contact Name / Agency *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={100}
                      value={irlContactName}
                      onChange={(e) => setIrlContactName(e.target.value)}
                      placeholder="Your name or agency"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                      Billing Email *
                    </label>
                    <input
                      required
                      type="email"
                      maxLength={150}
                      value={irlContactEmail}
                      onChange={(e) => setIrlContactEmail(e.target.value)}
                      placeholder="partnerships@brand.com"
                      className="w-full bg-white/75 rounded-md px-2.5 py-2 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm font-semibold text-[#11100E] placeholder:text-[#5E5850] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1E1B18] mb-1">
                    Sizing, Wardrobe Seeding, Event Dates &amp; Deliverables
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={irlNotes}
                    onChange={(e) => setIrlNotes(e.target.value)}
                    placeholder="Share clothing/shoe seeding details, target city or event dates, photo/video usage rights, and deliverables..."
                    className="w-full bg-white/75 rounded-md p-2.5 border border-[#2B251F]/30 focus:border-[#C84B1C] text-sm leading-relaxed font-medium text-[#11100E] placeholder:text-[#5E5850] focus:outline-none resize-y min-h-[82px]"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={irlSubmitting || parsedIrlFee < 1}
                  className="flex-1 py-3 px-5 min-h-[46px] rounded-lg bg-[#191714] hover:bg-[#C84B1C] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="tabular-nums">
                    {irlSubmitting
                      ? 'Logging IRL Ambassador Deal...'
                      : parsedIrlFee >= 1
                      ? `Book IRL Ambassador · $${parsedIrlFee.toLocaleString()}`
                      : 'Enter Sponsorship Fee to Submit'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const startDate = irlStartDate || toLocalDateKey(new Date());
                    const { startISO, endISO } = buildSafeISODateTime(startDate, '14:00', 60);
                    setPendingBooking({
                      type: 'tour',
                      summary: `IRL Brand Ambassador Kickoff: ${
                        irlBrandName.trim() || 'Brand Partner'
                      }`,
                      description: `Service: IRL Brand Ambassador\nTerm: ${irlDuration}\nProduct Line: ${
                        irlProductName.trim() || 'Featured Collection'
                      }\nIRL Channels: ${irlChannels.join(', ')}\nSponsorship Fee: ${
                        parsedIrlFee >= 1 ? `$${parsedIrlFee.toLocaleString()}` : 'Custom Quote'
                      }\nEntity: ${BIZ_CONTACT.legalName}\nContact: ${BIZ_CONTACT.email}`,
                      location: 'IRL Styling & Campaign Kickoff',
                      startDateTime: startISO,
                      endDateTime: endISO,
                      displayDate: startDate,
                      displayTime: '14:00 (1 hr)',
                      attendeeEmail: irlContactEmail.trim() || currentUser?.email || undefined,
                    });
                  }}
                  className="sm:w-auto py-3 px-5 min-h-[46px] rounded-lg bg-white hover:bg-[#F5F1E7] text-[#141210] border border-[#2B251F]/35 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Calendar className="w-4 h-4 text-[#C84B1C]" strokeWidth={2.2} />
                  <span>Hold Kickoff Call</span>
                </button>
              </div>
            </form>
          </CrinkledNotebookScrap>
        </WoodWritingDesk>
      )}

      {/* ==================================================================== */}
      {/* INTERACTIVE 3D REALISTIC EARTH BOOKING / TOUR GLOBE                  */}
      {/* ==================================================================== */}
      {subView === 'tour-map' && (
        <div className="space-y-3 animate-fadeIn">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-white/15 bg-[#0A101B] p-8 text-center text-xs text-white/65">
                Loading Interactive 3D Earth Booking Globe…
              </div>
            }
          >
            <Live3DTourGlobe
              scheduledStops={globeScheduledStops}
              cityRequests={cityRequests}
              onSelectDateKey={(dateKey) => {
                onOpenCalendar?.(dateKey);
              }}
              onBookCity={(city, country) => {
                setTourBookingForm((prev) => ({
                  ...prev,
                  city: `${city}, ${country}`,
                  type: 'City Stop for Tour',
                }));
                navigateSubView('book-me');
              }}
              onRequestCityStop={(city, country) => {
                setReqCity(city);
                setReqState(country);
                navigateSubView('tickets');
              }}
            />
          </Suspense>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-MENUS 3, 4, 5: BILLBOARDS / COMMERCIALS / BRAND COLLABS          */}
      {/* ==================================================================== */}
      {(subView === 'billboard' || subView === 'commercial' || subView === 'collab') &&
        renderCollabsStudio && (
          <div className="animate-fadeIn">{renderCollabsStudio(subView)}</div>
        )}

      {/* Official Business Footer */}
      <div
        className={`pt-3 border-t flex flex-wrap justify-between items-center gap-2 text-xs ${
          isTornPaperView
            ? 'border-white/15 text-white/80'
            : 'border-white/10 text-white/70'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#F3E5AB]">{BIZ_CONTACT.legalName}</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span>
            Contact: <strong className="text-white">{BIZ_CONTACT.email}</strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onCopyEmail}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
        >
          Copy Email
        </button>
      </div>
    </div>
  );
}
