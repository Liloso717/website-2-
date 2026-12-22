/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarCheck2,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Lock,
  MapPin,
  Music2,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Tv,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  BookingAvailabilitySlot,
  BookingAvailabilityStatus,
  buildSafeISODateTime,
  PendingBooking,
  TourCityRequest,
} from '../types';
import {
  BIZ_CONTACT,
  setOwnerBookingAvailability,
  submitEventTicketBooking,
  submitTourCityRequest,
  subscribeBookingAvailability,
  subscribeTourCityRequests,
} from '../services/community';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';
import { CalendarDayStickyPopup } from './CalendarDayStickyPopup';
import { playIpodSound } from '../utils/ipodSounds';
import { UPCOMING_TOUR_DATES } from '../data/tourSchedule';
import type { GlobeScheduledStop } from './WorldBookingMap';
import { lazyWithRetry } from '../utils/lazyWithRetry';
const WorldBookingMap = lazyWithRetry(() =>
  import('./WorldBookingMap').then((m) => ({ default: m.WorldBookingMap }))
);

export type CalendarEventCategory = 'event' | 'experience' | 'tour' | 'livestream';

export interface LiveScheduleEvent {
  id: string;
  dateKey: string; // Local YYYY-MM-DD
  sortTimestamp: number;
  title: string;
  category: CalendarEventCategory;
  categoryLabel: string;
  timeLabel: string;
  locationLabel: string;
  description: string;
  startISO: string;
  endISO: string;
  externalUrl?: string;
  externalLabel?: string;
  isPastLivestream?: boolean;
  durationLabel?: string;
  viewCount?: number;
}

interface LiveCalendarModalProps {
  currentUser: FirebaseUser | null;
  isOwnerAdmin?: boolean;
  initialDateKey?: string;
  setPendingBooking: React.Dispatch<React.SetStateAction<PendingBooking | null>>;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onOpenBookMeWithDate?: (dateKey: string, city?: string) => void;
}

const BOOKING_SERVICE_OPTIONS = [
  'Concert / Show',
  'Special Occasion',
  'City Stop for Tour',
  'Meet & Greet',
  'Host IRL Meetup',
  'Private Studio Listening Experience',
  'Walk Through / Club Appearance',
  'Music Feature / Studio Session',
  'Guest Speaker / Podcast',
  'Work Out With Me',
  'Stream Cameo',
  'Pay Me to Tweet',
  'Brand Collab / Commercial',
] as const;

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CATEGORY_META: Record<
  CalendarEventCategory,
  {
    label: string;
    dotHex: string;
    badgeBgClass: string;
    barClass: string;
  }
> = {
  event: {
    label: 'Event',
    dotHex: '#EE6B20',
    badgeBgClass: 'bg-[#EE6B20]/20 border-[#FF9C59]/45 text-[#FFD7BA]',
    barClass: 'bg-[#EE6B20]',
  },
  experience: {
    label: 'Experience',
    dotHex: '#35C8C2',
    badgeBgClass: 'bg-[#149691]/25 border-[#35C8C2]/45 text-[#98F6F1]',
    barClass: 'bg-[#35C8C2]',
  },
  tour: {
    label: 'Tour Date',
    dotHex: '#E5C158',
    badgeBgClass: 'bg-[#E5C158]/20 border-[#E5C158]/45 text-[#F9E6A4]',
    barClass: 'bg-[#E5C158]',
  },
  livestream: {
    label: 'Past Livestream',
    dotHex: '#A855F7',
    badgeBgClass: 'bg-purple-500/20 border-purple-400/45 text-purple-200',
    barClass: 'bg-purple-400',
  },
};

/**
 * Editorial color-blocked month themes inspired by the hanging clip calendar strip.
 * Reuses the already-optimized Artist Bio photos so zero extra media weight is added.
 */
const EDITORIAL_MONTH_THEMES = [
  {
    headerBg: '#B84B6E',
    headerText: '#FFFFFF',
    sheetBg: '#C4E4F0',
    sheetInk: '#162834',
    accentDot: '#26658C',
    photo: '/assets/aistudio/CaptureOne1272_6faa460f.jpeg',
    photoPos: 'object-[50%_20%]',
    caption: 'Nashville Night Sessions · Mrbiggs717o',
  },
  {
    headerBg: '#234C8E',
    headerText: '#FFFFFF',
    sheetBg: '#F4DF6D',
    sheetInk: '#1E1A0E',
    accentDot: '#C25A1A',
    photo: '/assets/aistudio/Untitled-7_859a93b1.jpeg',
    photoPos: 'object-[46%_22%]',
    caption: 'Broadway Lights · The W Club Biggs LLC',
  },
  {
    headerBg: '#198C88',
    headerText: '#FFFFFF',
    sheetBg: '#F4F1E4',
    sheetInk: '#171C22',
    accentDot: '#198C88',
    photo: '/assets/aistudio/Untitled-8_3384b2df.jpeg',
    photoPos: 'object-[36%_24%]',
    caption: 'Downtown Music City · Live Schedule',
  },
  {
    headerBg: '#1E2430',
    headerText: '#F8FAFC',
    sheetBg: '#E7EDF6',
    sheetInk: '#141B26',
    accentDot: '#EE6B20',
    photo: '/assets/aistudio/IMG_3311_658d3675.jpeg',
    photoPos: 'object-[50%_28%]',
    caption: 'After Hours · Studio & Stream Log',
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function formatAgendaDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatMonthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function formatMonthNameOnly(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
  });
}

function formatMonthShort(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Replay';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${seconds}s`;
}

function formatViews(views: number): string {
  if (!Number.isFinite(views) || views <= 0) return '';
  if (views >= 1000) return `${(views / 1000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${views} ${views === 1 ? 'view' : 'views'}`;
}

function buildLocalIso(dateKey: string, time24: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = (time24 || '19:00').split(':').map(Number);
  const dt = new Date(
    y,
    (m || 1) - 1,
    d || 1,
    Number.isFinite(hh) ? hh : 19,
    Number.isFinite(mm) ? mm : 0
  );
  return Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
}

function buildIcsDateUtc(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '20261204T220000Z';
  return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadEventIcs(event: LiveScheduleEvent) {
  const escapeIcs = (str: string) =>
    str
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thewclubbiggs//Live Calendar//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@${typeof window !== 'undefined' ? window.location.hostname : 'thewclubbiggs'}`,
    `DTSTAMP:${buildIcsDateUtc(new Date().toISOString())}`,
    `DTSTART:${buildIcsDateUtc(event.startISO)}`,
    `DTEND:${buildIcsDateUtc(event.endISO)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `LOCATION:${escapeIcs(event.locationLabel)}`,
    `DESCRIPTION:${escapeIcs(event.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Brushed chrome bulldog binder clip perched at the top of the hanging editorial calendar.
 */
function MetallicBinderClipSvg() {
  return (
    <svg
      viewBox="0 0 120 68"
      aria-hidden="true"
      className="w-[82px] sm:w-[92px] h-auto mx-auto -mb-3 relative z-20 drop-shadow-[0_10px_14px_rgba(15,23,42,0.34)] select-none"
    >
      <defs>
        <linearGradient id="clip-chrome-body" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="28%" stopColor="#A9B3C1" />
          <stop offset="52%" stopColor="#FFFFFF" />
          <stop offset="78%" stopColor="#7A8494" />
          <stop offset="100%" stopColor="#D7DFEB" />
        </linearGradient>
        <linearGradient id="clip-chrome-lip" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#8E98A8" />
          <stop offset="100%" stopColor="#464E5C" />
        </linearGradient>
      </defs>
      {/* Top rounded handle */}
      <path
        d="M 43 32 L 45 14 C 46 6, 52 3, 60 3 C 68 3, 74 6, 75 14 L 77 32 Z"
        fill="url(#clip-chrome-body)"
        stroke="#4B5563"
        strokeWidth="1.5"
      />
      {/* Hanging hole inside clip handle */}
      <circle cx="60" cy="17" r="5" fill="#E1E5ED" stroke="#5A6475" strokeWidth="1.2" />
      {/* Wide metal jaw clamping the calendar top edge */}
      <rect
        x="14"
        y="30"
        width="92"
        height="26"
        rx="7"
        fill="url(#clip-chrome-body)"
        stroke="#464F5E"
        strokeWidth="1.5"
      />
      {/* Bottom chrome bevel lip */}
      <rect
        x="18"
        y="48"
        width="84"
        height="7"
        rx="3.5"
        fill="url(#clip-chrome-lip)"
      />
      {/* Specular highlight streak */}
      <line
        x1="24"
        y1="35"
        x2="96"
        y2="35"
        stroke="rgba(255,255,255,0.88)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LiveCalendarModal({
  currentUser,
  isOwnerAdmin = false,
  initialDateKey,
  setPendingBooking,
  onTriggerHaptic,
  onOpenBookMeWithDate,
}: LiveCalendarModalProps) {
  const calendarSectionRef = useRef<HTMLElement | null>(null);
  const tourRequestSectionRef = useRef<HTMLElement | null>(null);
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(
    () => toDateKey(today.getFullYear(), today.getMonth(), today.getDate()),
    [today]
  );

  const [currentYear, setCurrentYear] = useState(() => {
    if (initialDateKey && /^\d{4}-\d{2}-\d{2}$/.test(initialDateKey)) {
      return Number(initialDateKey.slice(0, 4)) || today.getFullYear();
    }
    return today.getFullYear();
  });
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (initialDateKey && /^\d{4}-\d{2}-\d{2}$/.test(initialDateKey)) {
      return (Number(initialDateKey.slice(5, 7)) || today.getMonth() + 1) - 1;
    }
    return today.getMonth();
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    initialDateKey && /^\d{4}-\d{2}-\d{2}$/.test(initialDateKey) ? initialDateKey : todayKey
  );
  const [stickyPopupDateKey, setStickyPopupDateKey] = useState<string | null>(null);
  const [personalDayNotes, setPersonalDayNotes] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem('biggs_live_calendar_sticky_notes_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [pastLivestreams, setPastLivestreams] = useState<LiveScheduleEvent[]>([]);

  // Real-Time Firestore Booking Availability state (unified into this single live calendar)
  const [availabilityByDate, setAvailabilityByDate] = useState<
    Record<string, BookingAvailabilitySlot>
  >({});
  const [showBookingForm, setShowBookingForm] = useState<boolean>(Boolean(initialDateKey));
  const [bookName, setBookName] = useState(currentUser?.displayName || '');
  const [bookEmail, setBookEmail] = useState(currentUser?.email || '');
  const [bookPhone, setBookPhone] = useState('');
  const [bookType, setBookType] = useState<string>(BOOKING_SERVICE_OPTIONS[0]);
  const [bookCity, setBookCity] = useState('');
  const [bookVenue, setBookVenue] = useState('');
  const [bookTime, setBookTime] = useState('20:00');
  const [bookBudget, setBookBudget] = useState('');
  const [bookNotes, setBookNotes] = useState('');
  const [bookSubmitting, setBookSubmitting] = useState(false);
  const [bookReceipt, setBookReceipt] = useState<CrumpleReceiptData | null>(null);
  const [bookError, setBookError] = useState<string | null>(null);

  // Inline Owner Date Status Controls
  const [ownerCityInput, setOwnerCityInput] = useState('');
  const [ownerNoteInput, setOwnerNoteInput] = useState('');
  const [ownerSaving, setOwnerSaving] = useState(false);
  const [ownerFeedback, setOwnerFeedback] = useState<string | null>(null);

  // Tour Dates liquid-glass switch -> Request City, Song & Country
  const [showTourRequest, setShowTourRequest] = useState<boolean>(false);
  const [cityRequests, setCityRequests] = useState<TourCityRequest[]>([]);
  const [reqCity, setReqCity] = useState('');
  const [reqCountry, setReqCountry] = useState('');
  const [reqSong, setReqSong] = useState('');
  const [reqFanName, setReqFanName] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqSavedMsg, setReqSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialDateKey && /^\d{4}-\d{2}-\d{2}$/.test(initialDateKey)) {
      const [y, m] = initialDateKey.split('-').map(Number);
      setCurrentYear(y);
      setCurrentMonth((m || 1) - 1);
      setSelectedDateKey(initialDateKey);
      setShowBookingForm(true);
    }
  }, [initialDateKey]);

  useEffect(() => {
    const unsub = subscribeTourCityRequests(
      (list) => setCityRequests(list),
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

  useEffect(() => {
    const slot = availabilityByDate[selectedDateKey];
    setOwnerCityInput(slot?.cityLabel || '');
    setOwnerNoteInput(slot?.publicNote || '');
    setOwnerFeedback(null);
    setBookError(null);
  }, [selectedDateKey, availabilityByDate]);

  // Load real previous Twitch livestreams onto their calendar dates
  useEffect(() => {
    let active = true;
    fetch('/api/social-stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const rawStreams: any[] = Array.isArray(data?.twitch?.recentStreams)
          ? data.twitch.recentStreams
          : [];
        const mapped: LiveScheduleEvent[] = rawStreams
          .map((vod): LiveScheduleEvent | null => {
            const dt = new Date(vod.createdAt);
            if (Number.isNaN(dt.getTime())) return null;
            const dateKey = toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate());
            const lengthSec = Number(vod.lengthSeconds || 0);
            const endDt = new Date(dt.getTime() + Math.max(60, lengthSec) * 1000);
            const durationLabel = formatDuration(lengthSec);
            const categoryText = vod.game ? `Category: ${vod.game}` : 'Twitch Past Livestream';
            return {
              id: `twitch-vod-${vod.id}`,
              dateKey,
              sortTimestamp: dt.getTime(),
              title: String(vod.title || 'Twitch Past Livestream').trim(),
              category: 'livestream',
              categoryLabel: 'Past Livestream',
              timeLabel: `${dt.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              })} · ${durationLabel}`,
              locationLabel: 'Twitch · twitch.tv/biggs717o',
              description: categoryText,
              startISO: dt.toISOString(),
              endISO: endDt.toISOString(),
              externalUrl: String(vod.url || 'https://www.twitch.tv/biggs717o/videos'),
              externalLabel: 'Watch Replay',
              isPastLivestream: true,
              durationLabel,
              viewCount: Number(vod.viewCount || 0),
            };
          })
          .filter((item): item is LiveScheduleEvent => Boolean(item));
        setPastLivestreams(mapped);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const upcomingEvents = useMemo<LiveScheduleEvent[]>(() => {
    const tourStopEvents: LiveScheduleEvent[] = UPCOMING_TOUR_DATES.filter(
      (stop) => stop.dateKey >= todayKey
    ).map((stop) => {
      const startISO = buildLocalIso(stop.dateKey, stop.startTime24);
      const endISO = buildLocalIso(stop.dateKey, stop.endTime24);
      return {
        id: stop.id,
        dateKey: stop.dateKey,
        sortTimestamp: Date.parse(startISO) || 0,
        title: stop.title,
        category: 'tour',
        categoryLabel: 'Tour Date',
        timeLabel: stop.timeLabel,
        locationLabel: `${stop.venue} · ${stop.city}`,
        description: stop.description,
        startISO,
        endISO,
        externalUrl: stop.ticketUrl,
        externalLabel: stop.ticketLabel,
      };
    });

    const tourDateKeys = new Set(tourStopEvents.map((evt) => evt.dateKey));

    const bookedEvents: LiveScheduleEvent[] = Object.values(availabilityByDate)
      .filter((slot) => slot.status === 'booked' && slot.dateKey >= todayKey && !tourDateKeys.has(slot.dateKey))
      .map((slot) => {
        const startISO = buildLocalIso(slot.dateKey, '19:00');
        const endISO = buildLocalIso(slot.dateKey, '22:00');
        return {
          id: `live-booked-${slot.dateKey}`,
          dateKey: slot.dateKey,
          sortTimestamp: Date.parse(startISO) || 0,
          title: slot.publicNote?.trim() || 'Confirmed Live Booking',
          category: 'tour',
          categoryLabel: 'Booked',
          timeLabel: '7:00 PM – 10:00 PM',
          locationLabel: slot.cityLabel?.trim() || 'Location Confirmed Upon Booking',
          description:
            slot.publicNote?.trim() ||
            'Confirmed live booking synced in real time on the Live Calendar.',
          startISO,
          endISO,
        };
      });

    return [...tourStopEvents, ...bookedEvents].sort((a, b) => a.sortTimestamp - b.sortTimestamp);
  }, [availabilityByDate, todayKey]);

  const allCalendarItems = useMemo<LiveScheduleEvent[]>(() => {
    return [...pastLivestreams, ...upcomingEvents].sort(
      (a, b) => a.sortTimestamp - b.sortTimestamp
    );
  }, [pastLivestreams, upcomingEvents]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, LiveScheduleEvent[]>();
    for (const evt of allCalendarItems) {
      const existing = map.get(evt.dateKey) || [];
      existing.push(evt);
      map.set(evt.dateKey, existing);
    }
    return map;
  }, [allCalendarItems]);

  const activeMonths = useMemo(() => {
    const map = new Map<
      string,
      { year: number; month: number; count: number; firstDateKey: string }
    >();
    for (const evt of allCalendarItems) {
      const [y, m] = evt.dateKey.split('-').map(Number);
      const monthIdx = (m || 1) - 1;
      const key = `${y}-${pad2(monthIdx)}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (evt.dateKey > existing.firstDateKey) {
          existing.firstDateKey = evt.dateKey;
        }
      } else {
        map.set(key, { year: y, month: monthIdx, count: 1, firstDateKey: evt.dateKey });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.year !== b.year ? a.year - b.year : a.month - b.month
    );
  }, [allCalendarItems]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const cells: Array<{ day: number; dateKey: string } | null> = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({
        day,
        dateKey: toDateKey(currentYear, currentMonth, day),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [currentYear, currentMonth]);

  const selectedDayEvents = eventsByDate.get(selectedDateKey) || [];
  const selectedSlot = availabilityByDate[selectedDateKey];
  const selectedAvailabilityStatus: BookingAvailabilityStatus = selectedSlot?.status || 'open';
  const isSelectedDatePast = selectedDateKey < todayKey;
  const canRequestBookingOnSelected =
    !isSelectedDatePast &&
    (selectedAvailabilityStatus === 'open' || selectedAvailabilityStatus === 'pending');

  const handleJumpNextOpen = () => {
    for (let offset = 1; offset <= 90; offset++) {
      const candidate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
      const key = toDateKey(candidate.getFullYear(), candidate.getMonth(), candidate.getDate());
      const st = availabilityByDate[key]?.status || 'open';
      if (st === 'open') {
        handleJumpToDate(key);
        setShowBookingForm(true);
        return;
      }
    }
  };

  const handleSubmitDirectBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRequestBookingOnSelected || bookSubmitting) return;
    if (!bookName.trim() || !bookEmail.trim() || !bookCity.trim()) {
      setBookError('Please enter your name, email, and city.');
      return;
    }
    setBookSubmitting(true);
    setBookError(null);
    try {
      const cleanBudget = bookBudget.trim()
        ? /^\d/.test(bookBudget.trim())
          ? `$${bookBudget.trim()}`
          : bookBudget.trim()
        : 'Open / Quote';
      const venuePart = bookVenue.trim() ? ` @ ${bookVenue.trim()}` : '';
      const refId = await submitEventTicketBooking({
        tourId: `avail-${selectedDateKey}`,
        eventTitle: `Booking Request: ${bookType}${venuePart} (${selectedDateKey})`,
        city: bookCity.trim(),
        fullName: bookName.trim(),
        email: bookEmail.trim(),
        phone: bookPhone.trim() || undefined,
        ticketTier: `${bookType} · Budget: ${cleanBudget}`,
        quantity: 1,
        notes: `Date: ${selectedDateKey} | Start: ${bookTime || '20:00'} | ${
          bookNotes.trim() || 'Requested directly from Live Calendar'
        }`,
      });
      playIpodSound('confirm');
      onTriggerHaptic([10, 20, 12]);
      setBookReceipt({
        receiptNumber: refId,
        title: 'LIVE DATE BOOKING REQUEST',
        category: bookType,
        customerName: bookName.trim(),
        customerEmail: bookEmail.trim(),
        dateLabel: formatAgendaDateHeading(selectedDateKey),
        items: [
          {
            label: bookType,
            detail: `${bookCity.trim()}${venuePart}`,
            amount: cleanBudget,
          },
          {
            label: 'Target Time',
            detail: bookTime || '20:00',
            amount: 'PENDING',
          },
        ],
        totalLabel: 'ESTIMATED BUDGET',
        totalAmount: cleanBudget,
        statusLabel: 'Synced Live to Calendar & Owner Inbox',
        notes: bookNotes.trim() || undefined,
      });
      setBookVenue('');
      setBookBudget('');
      setBookNotes('');
    } catch {
      setBookError('Could not log booking request right now. Please try again.');
    } finally {
      setBookSubmitting(false);
    }
  };

  const handleOwnerSetStatus = async (status: BookingAvailabilityStatus) => {
    if (!isOwnerAdmin || ownerSaving) return;
    setOwnerSaving(true);
    setOwnerFeedback(null);
    try {
      await setOwnerBookingAvailability({
        dateKey: selectedDateKey,
        status,
        cityLabel: ownerCityInput.trim() || undefined,
        publicNote: ownerNoteInput.trim() || undefined,
      });
      playIpodSound('confirm');
      onTriggerHaptic(8);
      setOwnerFeedback(`Date marked ${status.toUpperCase()} live.`);
    } catch {
      setOwnerFeedback('Failed to update date status.');
    } finally {
      setOwnerSaving(false);
    }
  };

  const monthTheme =
    EDITORIAL_MONTH_THEMES[
      ((currentMonth % EDITORIAL_MONTH_THEMES.length) + EDITORIAL_MONTH_THEMES.length) %
        EDITORIAL_MONTH_THEMES.length
    ];

  const handleShiftMonth = (delta: number) => {
    const next = new Date(currentYear, currentMonth + delta, 1);
    setCurrentYear(next.getFullYear());
    setCurrentMonth(next.getMonth());
    onTriggerHaptic(6);
  };

  const handleJumpToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDateKey(todayKey);
    onTriggerHaptic(6);
  };

  const handleJumpToDate = (dateKey: string) => {
    const [y, m] = dateKey.split('-').map(Number);
    setCurrentYear(y);
    setCurrentMonth((m || 1) - 1);
    setSelectedDateKey(dateKey);
    onTriggerHaptic(6);
  };

  const handleSavePersonalDayNote = (dateKey: string, note: string) => {
    setPersonalDayNotes((prev) => {
      const next = { ...prev };
      if (note.trim()) next[dateKey] = note.trim();
      else delete next[dateKey];
      try {
        window.localStorage.setItem('biggs_live_calendar_sticky_notes_v1', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleShiftPopupDay = (deltaDays: number) => {
    const baseKey = stickyPopupDateKey || selectedDateKey;
    const [y, m, d] = baseKey.split('-').map(Number);
    const shifted = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
    const nextKey = toDateKey(shifted.getFullYear(), shifted.getMonth(), shifted.getDate());
    setCurrentYear(shifted.getFullYear());
    setCurrentMonth(shifted.getMonth());
    setSelectedDateKey(nextKey);
    setStickyPopupDateKey(nextKey);
    onTriggerHaptic(5);
  };

  const handleAddToGoogleCalendar = (event: LiveScheduleEvent) => {
    onTriggerHaptic(8);
    setPendingBooking({
      type: 'tour',
      summary: `Thewclubbiggs: ${event.title}`,
      description: event.description,
      location: event.locationLabel,
      startDateTime: event.startISO,
      endDateTime: event.endISO,
      displayDate: formatAgendaDateHeading(event.dateKey),
      displayTime: event.timeLabel,
      attendeeEmail: currentUser?.email || undefined,
    });
  };

  const combinedGlobeStops = useMemo<GlobeScheduledStop[]>(() => {
    const fromOfficialTour: GlobeScheduledStop[] = UPCOMING_TOUR_DATES.filter(
      (stop) => stop.dateKey >= todayKey
    ).map((stop) => ({
      id: stop.id,
      title: stop.title,
      locationLabel: `${stop.venue} · ${stop.city}`,
      cityLabel: stop.city,
      dateKey: stop.dateKey,
      timeLabel: stop.timeLabel,
      status: 'booked',
      categoryLabel: 'Official Tour Date',
      description: stop.description,
      startISO: buildLocalIso(stop.dateKey, stop.startTime24),
      endISO: buildLocalIso(stop.dateKey, stop.endTime24),
      externalUrl: stop.ticketUrl,
      externalLabel: stop.ticketLabel,
    }));

    const officialKeys = new Set(fromOfficialTour.map((s) => s.dateKey));

    const fromBooked: GlobeScheduledStop[] = Object.values(availabilityByDate)
      .filter((slot) => slot.status === 'booked' && !officialKeys.has(slot.dateKey))
      .map((slot) => ({
        id: `booked-${slot.dateKey}`,
        title: slot.publicNote?.trim() || 'Confirmed Live Booking',
        locationLabel: slot.cityLabel?.trim() || 'Location Confirmed Upon Booking',
        cityLabel: slot.cityLabel?.trim() || undefined,
        dateKey: slot.dateKey,
        status: 'booked',
        categoryLabel: 'Confirmed Booking',
        description:
          slot.publicNote?.trim() || 'Confirmed live appearance locked on the Live Calendar.',
        requestCount: slot.requestCount,
        startISO: buildLocalIso(slot.dateKey, '19:00'),
        endISO: buildLocalIso(slot.dateKey, '22:00'),
      }));
    const fromPending: GlobeScheduledStop[] = Object.values(availabilityByDate)
      .filter((slot) => slot.status === 'pending' && Boolean(slot.cityLabel?.trim()))
      .map((slot) => ({
        id: `pending-${slot.dateKey}`,
        title: slot.publicNote?.trim() || 'Pending Booking Request',
        locationLabel: slot.cityLabel!.trim(),
        cityLabel: slot.cityLabel!.trim(),
        dateKey: slot.dateKey,
        status: 'pending',
        categoryLabel: 'Pending Hold',
        description:
          slot.publicNote?.trim() ||
          `${slot.requestCount || 1} live booking ${
            (slot.requestCount || 1) === 1 ? 'request' : 'requests'
          } logged for this date.`,
        requestCount: slot.requestCount,
        startISO: buildLocalIso(slot.dateKey, '20:00'),
        endISO: buildLocalIso(slot.dateKey, '22:00'),
      }));
    return [...fromOfficialTour, ...fromBooked, ...fromPending];
  }, [availabilityByDate, todayKey]);

  const pastLivestreamsForMap = useMemo<GlobeScheduledStop[]>(() => {
    return pastLivestreams.map((evt) => ({
      id: evt.id,
      title: evt.title,
      locationLabel: evt.locationLabel,
      cityLabel: 'Twitch · Nashville, TN',
      dateKey: evt.dateKey,
      timeLabel: evt.timeLabel,
      status: 'livestream',
      categoryLabel: 'Past Livestream',
      description: evt.description,
      startISO: evt.startISO,
      endISO: evt.endISO,
      externalUrl: evt.externalUrl,
      externalLabel: evt.externalLabel,
      viewCount: evt.viewCount,
    }));
  }, [pastLivestreams]);

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-20 sm:pb-4 animate-fadeIn text-[#11151E]">
      {/* Liquid Glass Top Title Bar */}
      <div className="flex flex-wrap items-end justify-between gap-2 pb-1">
        <div>
          <h2
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#10141D] leading-none"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            live calendar
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Events, booking availability, tour dates &amp; past livestreams — all in one live calendar.
          </p>
        </div>
        <div className="text-[13px] font-mono text-slate-600 tabular-nums">
          Thewclubbiggs® · {currentYear}
        </div>
      </div>

      {/* UNIFIED BLENDED TOUR MAP + LIVE CALENDAR HANGING EDITORIAL SHEET */}
      <section className="relative pt-1">
        <MetallicBinderClipSvg />

        <div className="relative z-10 rounded-[24px] overflow-hidden shadow-[0_22px_50px_-14px_rgba(15,23,42,0.4)] border border-white/85">
          {/* Top Half: Blended Interactive Tour Map + Tour Merch Dates Roster */}
          <Suspense
            fallback={
              <div className="bg-[#141311] p-6 text-center text-xs text-white/60">
                Loading tour map…
              </div>
            }
          >
            <WorldBookingMap
              blended
              scheduledStops={combinedGlobeStops}
              cityRequests={cityRequests}
              pastLivestreams={pastLivestreamsForMap}
              onSelectDateKey={(dateKey) => {
                handleJumpToDate(dateKey);
                setStickyPopupDateKey(dateKey);
                calendarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onAddBookingToCalendar={(stop) => {
                onTriggerHaptic(8);
                const fallbackStart = buildLocalIso(stop.dateKey, '19:00');
                const fallbackEnd = buildLocalIso(stop.dateKey, '22:00');
                setPendingBooking({
                  type: 'tour',
                  summary: `Thewclubbiggs: ${stop.title}`,
                  description:
                    stop.description ||
                    `${stop.categoryLabel || 'Live Booking'} in ${stop.cityLabel || stop.locationLabel}`,
                  location: stop.locationLabel || stop.cityLabel || 'Nashville, TN',
                  startDateTime: stop.startISO || fallbackStart,
                  endDateTime: stop.endISO || fallbackEnd,
                  displayDate: formatAgendaDateHeading(stop.dateKey),
                  displayTime: stop.timeLabel || '7:00 PM – 10:00 PM',
                  attendeeEmail: currentUser?.email || undefined,
                });
              }}
              onRequestCityStop={(city, country) => {
                setReqCity(city);
                setReqCountry(country);
                setShowTourRequest(true);
                onTriggerHaptic(8);
                window.requestAnimationFrame(() => {
                  tourRequestSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                });
              }}
              onBookCity={(city, country) => {
                setBookCity(`${city}, ${country}`);
                setShowBookingForm(true);
                handleJumpNextOpen();
                calendarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                onTriggerHaptic(8);
              }}
            />
          </Suspense>

          {/* Seamless Star Seam Blending Tour Map into Monthly Live Calendar */}
          <div
            aria-hidden="true"
            className="bg-[#111318] border-y border-white/10 text-[#E2C59B]/80 text-[10px] tracking-[0.8em] py-1 text-center overflow-hidden whitespace-nowrap select-none"
          >
            ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★
          </div>

          {/* Bottom Half: Blended Editorial Monthly Calendar */}
          <div
            ref={calendarSectionRef as React.RefObject<HTMLDivElement>}
            className="px-4 pt-3.5 pb-3 flex items-center justify-between gap-2"
            style={{
              backgroundColor: monthTheme.headerBg,
              color: monthTheme.headerText,
            }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                aria-label="Previous month"
                className="lg-pill lg-obsidian w-9 h-9 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4 text-white" />
              </button>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                aria-label="Next month"
                className="lg-pill lg-obsidian w-9 h-9 cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="text-center min-w-0">
              <div
                className="text-base sm:text-lg font-bold tracking-tight leading-tight truncate"
                style={{ fontFamily: "'Caveat', cursive", fontSize: '1.45rem' }}
              >
                ★ Mrbiggs717o ★
              </div>
              <div className="text-[13px] font-mono tracking-wider opacity-90 tabular-nums">
                {formatMonthNameOnly(currentYear, currentMonth)}/{pad2(currentMonth + 1)} ★{' '}
                {currentYear}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleJumpNextOpen}
                className="lg-pill lg-emerald h-9 px-3 text-[13px] font-bold cursor-pointer whitespace-nowrap"
              >
                Next Open
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="lg-pill lg-sunset h-9 px-3 text-[13px] font-bold cursor-pointer whitespace-nowrap"
              >
                Today
              </button>
            </div>
          </div>

          {/* Editorial Dotted-Row Monthly Grid Sheet */}
          <div
            className="px-3.5 py-3.5 sm:px-5 sm:py-4 space-y-2"
            style={{
              backgroundColor: monthTheme.sheetBg,
              color: monthTheme.sheetInk,
            }}
          >
            {/* Weekday Header Strip with Tiny Dot Separators */}
            <div className="grid grid-cols-7 gap-1 text-center pb-1.5 border-b border-dotted border-black/30">
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  className="text-[12px] font-mono font-bold tracking-wide opacity-80 select-none"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Grid with Readable Sticky Notes Right Inside Each Calendar Cell */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarCells.map((cell, idx) => {
                const isRowEnd = idx < calendarCells.length - 7;
                if (!cell) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className={`min-h-[68px] sm:min-h-[82px] ${
                        isRowEnd ? 'border-b border-dotted border-black/20' : ''
                      }`}
                    />
                  );
                }

                const dayEvents = eventsByDate.get(cell.dateKey) || [];
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === todayKey;
                const isPast = cell.dateKey < todayKey;
                const availSlot = availabilityByDate[cell.dateKey];
                const availStatus: BookingAvailabilityStatus = availSlot?.status || 'open';

                const livestreamEvent = dayEvents.find((evt) => evt.category === 'livestream');
                const primaryEvent = livestreamEvent || dayEvents[0] || null;
                const personalNoteText = personalDayNotes[cell.dateKey]?.trim() || '';
                const hasPersonalNote = Boolean(personalNoteText);

                const getCategoryStickyStyle = (cat: CalendarEventCategory) => {
                  if (cat === 'livestream') {
                    return { bg: '#DFC4FE', border: '#9333EA', fold: '#C084FC', ink: '#240C4B' };
                  }
                  if (cat === 'experience') {
                    return { bg: '#CBE3BE', border: '#6C9E55', fold: '#B2D39F', ink: '#172812' };
                  }
                  if (cat === 'tour') {
                    return { bg: '#F394A7', border: '#C94B67', fold: '#E57A90', ink: '#301018' };
                  }
                  return { bg: '#81B9E4', border: '#4A8BC0', fold: '#69A6D6', ink: '#0F2233' };
                };

                // Determine the single crisp, readable sticky note shown inside this day cell
                let cellSticky: {
                  bg: string;
                  border: string;
                  fold: string;
                  ink: string;
                  topTag: string;
                  subText?: string;
                } | null = null;

                if (primaryEvent) {
                  const st = getCategoryStickyStyle(primaryEvent.category);
                  cellSticky = {
                    ...st,
                    topTag:
                      primaryEvent.category === 'livestream'
                        ? 'LIVE'
                        : primaryEvent.category === 'tour'
                        ? 'TOUR'
                        : primaryEvent.category === 'experience'
                        ? 'EXP'
                        : 'EVENT',
                    subText: primaryEvent.title,
                  };
                } else if (!isPast && availStatus === 'booked') {
                  cellSticky = {
                    bg: '#F394A7',
                    border: '#C94B67',
                    fold: '#DF748C',
                    ink: '#330D16',
                    topTag: 'BOOKED',
                    subText: availSlot?.cityLabel?.trim() || availSlot?.publicNote?.trim() || 'Show',
                  };
                } else if (!isPast && availStatus === 'pending') {
                  cellSticky = {
                    bg: '#F9B478',
                    border: '#D67F38',
                    fold: '#EA9E5C',
                    ink: '#331A06',
                    topTag: `${availSlot?.requestCount || 1} REQ`,
                    subText: availSlot?.cityLabel?.trim() || 'Hold',
                  };
                } else if (!isPast && availStatus === 'blocked') {
                  cellSticky = {
                    bg: '#D8DCE3',
                    border: '#8E96A5',
                    fold: '#BFC5D0',
                    ink: '#242933',
                    topTag: 'HOLD',
                  };
                } else if (hasPersonalNote) {
                  cellSticky = {
                    bg: '#CBE3BE',
                    border: '#6C9E55',
                    fold: '#B2D39F',
                    ink: '#172812',
                    topTag: 'NOTE',
                    subText: personalNoteText,
                  };
                } else if (!isPast) {
                  cellSticky = {
                    bg: '#F3E99A',
                    border: '#CBB94E',
                    fold: '#E3D578',
                    ink: '#292308',
                    topTag: 'OPEN',
                  };
                }

                const noteTiltDeg = ((cell.day * 5) % 5) - 2;

                return (
                  <div
                    key={cell.dateKey}
                    className={`pb-1 ${isRowEnd ? 'border-b border-dotted border-black/20' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playIpodSound('select');
                        setSelectedDateKey(cell.dateKey);
                        setStickyPopupDateKey(cell.dateKey);
                        onTriggerHaptic(6);
                      }}
                      aria-label={`${formatAgendaDateHeading(cell.dateKey)}, ${
                        isPast ? 'past date' : `booking ${availStatus}`
                      }${dayEvents.length > 0 ? `, ${dayEvents.length} items` : ''}${
                        hasPersonalNote ? ', has pinned note' : ''
                      }`}
                      aria-pressed={isSelected}
                      className={`w-full min-h-[68px] sm:min-h-[82px] p-1 sm:p-1.5 rounded-xl flex flex-col items-stretch justify-between gap-1 text-left transition-all cursor-pointer tabular-nums ${
                        isSelected
                          ? 'lg-pill lg-cyan !rounded-xl text-white font-extrabold ring-2 ring-[#0E7490]'
                          : isToday
                          ? 'bg-black/85 text-[#F7DF94] font-bold shadow-sm'
                          : livestreamEvent
                          ? 'bg-purple-200/65 hover:bg-purple-200/90 text-[#240C4B] font-bold border border-purple-500/40'
                          : !isPast && availStatus === 'booked'
                          ? 'bg-rose-900/15 hover:bg-rose-900/25 text-[#591220] font-bold border border-rose-800/30'
                          : !isPast && availStatus === 'blocked'
                          ? 'bg-black/8 text-black/45 font-medium'
                          : !isPast && availStatus === 'pending'
                          ? 'bg-amber-400/25 hover:bg-amber-400/40 text-[#3B2506] font-bold border border-amber-700/30'
                          : dayEvents.length > 0
                          ? 'bg-white/80 hover:bg-white text-[#10141D] font-bold border border-black/15 shadow-xs'
                          : 'bg-white/25 hover:bg-white/55 font-semibold'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-0.5 px-0.5">
                        <span className="text-xs sm:text-[13px] font-extrabold leading-none">
                          {cell.day}
                        </span>
                        {dayEvents.length > 1 && (
                          <span className="text-[9px] font-mono font-black px-1 rounded bg-black/15 leading-tight">
                            +{dayEvents.length - 1}
                          </span>
                        )}
                      </div>

                      {cellSticky ? (
                        <div
                          className="relative flex-1 min-h-[34px] sm:min-h-[42px] w-full rounded-[4px] px-1 sm:px-1.5 py-1 flex flex-col justify-center overflow-hidden shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
                          style={{
                            backgroundColor: cellSticky.bg,
                            border: `1.5px solid ${cellSticky.border}`,
                            color: cellSticky.ink,
                            transform: `rotate(${noteTiltDeg * 0.6}deg)`,
                          }}
                        >
                          <span className="text-[9.5px] sm:text-[10.5px] font-mono font-black uppercase leading-none tracking-tight truncate">
                            {cellSticky.topTag}
                          </span>
                          {cellSticky.subText && (
                            <span className="text-[9px] sm:text-[10px] font-bold leading-[1.15] mt-0.5 line-clamp-2 break-words opacity-90">
                              {cellSticky.subText}
                            </span>
                          )}
                          {/* Folded corner */}
                          <span
                            aria-hidden="true"
                            className="absolute right-0 bottom-0 w-[6px] h-[6px]"
                            style={{
                              background: `linear-gradient(135deg, ${cellSticky.fold} 50%, rgba(0,0,0,0.18) 50%)`,
                            }}
                          />
                        </div>
                      ) : (
                        <div className="flex-1" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Editorial Month Footnote + Interactive Sticky Note Legend */}
            <div className="pt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {[
                  { label: 'Open', bg: '#F3E99A', border: '#CBB94E', fold: '#E3D578' },
                  { label: 'Pending', bg: '#F9B478', border: '#D67F38', fold: '#EA9E5C' },
                  { label: 'Booked', bg: '#F394A7', border: '#C94B67', fold: '#DF748C' },
                  { label: CATEGORY_META.event.label, bg: '#81B9E4', border: '#4A8BC0', fold: '#69A6D6' },
                  { label: CATEGORY_META.experience.label, bg: '#CBE3BE', border: '#7EAD67', fold: '#B2D39F' },
                ].map((item, lIdx) => (
                  <span key={item.label} className="inline-flex items-center gap-1.5 opacity-95">
                    <span
                      className="relative inline-block w-3.5 h-3.5 rounded-[2px] shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.22)]"
                      style={{
                        backgroundColor: item.bg,
                        border: `1.5px solid ${item.border}`,
                        transform: `rotate(${lIdx % 2 === 0 ? -3 : 3}deg)`,
                      }}
                    >
                      <span
                        className="absolute right-0 bottom-0 w-[4px] h-[4px]"
                        style={{
                          background: `linear-gradient(135deg, ${item.fold} 50%, rgba(0,0,0,0.18) 50%)`,
                        }}
                      />
                    </span>
                    <span className="font-bold">{item.label}</span>
                  </span>
                ))}

                {/* Interactive Purple Sticky Pill for Previous Livestreams */}
                <button
                  type="button"
                  onClick={() => {
                    playIpodSound('select');
                    const newest = [...pastLivestreams].sort(
                      (a, b) => b.sortTimestamp - a.sortTimestamp
                    )[0];
                    if (newest) {
                      handleJumpToDate(newest.dateKey);
                      setStickyPopupDateKey(newest.dateKey);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#DFC4FE] border border-[#9333EA] text-[#240C4B] font-extrabold shadow-xs hover:brightness-95 cursor-pointer transition-all"
                  title="Jump to latest purple Previous Livestream sticky note"
                >
                  <Tv className="w-3 h-3 text-[#6B21A8] shrink-0" />
                  <span>
                    Past Livestream{pastLivestreams.length > 0 ? ` (${pastLivestreams.length})` : ''}
                  </span>
                </button>
              </div>
              <span className="font-bold opacity-80 tabular-nums">
                {formatMonthLabel(currentYear, currentMonth)}
              </span>
            </div>
          </div>

          {/* Black Star Divider Strip (Signature Detail from IMG_3663) */}
          <div
            aria-hidden="true"
            className="bg-[#111318] text-white/85 text-[11px] tracking-[0.75em] py-1 text-center overflow-hidden whitespace-nowrap select-none"
          >
            ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★ ★
          </div>

          {/* Full-Color Editorial Artist Photo Strip Band */}
          <div className="relative h-28 sm:h-36 bg-neutral-950 overflow-hidden">
            <img
              key={monthTheme.photo}
              src={monthTheme.photo}
              alt={monthTheme.caption}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${monthTheme.photoPos}`}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-black/65 flex items-end justify-between px-4 py-3">
              <div className="text-white">
                <div className="text-[12px] font-mono uppercase tracking-[0.2em] text-[#F7DF94]">
                  {formatMonthNameOnly(currentYear, currentMonth)} Issue
                </div>
                <div className="text-xs sm:text-sm font-semibold">{monthTheme.caption}</div>
              </div>

              {activeMonths.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeMonths.map((item) => {
                    const isActive = item.year === currentYear && item.month === currentMonth;
                    return (
                      <button
                        key={`${item.year}-${item.month}`}
                        type="button"
                        onClick={() => handleJumpToDate(item.firstDateKey)}
                        className={`lg-pill h-7 px-2.5 text-[12px] font-mono font-bold cursor-pointer whitespace-nowrap tabular-nums ${
                          isActive ? 'lg-emerald' : 'lg-obsidian'
                        }`}
                      >
                        {formatMonthShort(item.year, item.month)} · {item.count}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* UPCOMING LIVE TOUR SCHEDULE */}
      {UPCOMING_TOUR_DATES.some((stop) => stop.dateKey >= todayKey) && (
        <section className="lg-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#F7DF94]">
                <Ticket className="w-3.5 h-3.5" />
                <span>Live Tour Schedule</span>
              </div>
              <h3
                className="text-lg sm:text-xl font-bold text-white leading-tight mt-0.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Upcoming Tour Dates
              </h3>
            </div>
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-slate-300 tabular-nums">
              {UPCOMING_TOUR_DATES.filter((stop) => stop.dateKey >= todayKey).length} Scheduled
            </span>
          </div>

          <div className="space-y-2.5">
            {UPCOMING_TOUR_DATES.filter((stop) => stop.dateKey >= todayKey).map((stop) => (
              <div
                key={stop.id}
                className="rounded-2xl bg-white/[0.07] border border-white/15 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider">
                    <span className="text-[#F7DF94] tabular-nums">{stop.dateLabel}</span>
                    <span className="text-white/35">·</span>
                    <span className="text-emerald-300 inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {stop.city}
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-white leading-snug">
                    {stop.title}
                  </div>
                  <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-white/90">{stop.venue}</span>
                    <span className="text-white/35">•</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 text-slate-400" />
                      {stop.timeLabel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playIpodSound('select');
                      handleJumpToDate(stop.dateKey);
                      setStickyPopupDateKey(stop.dateKey);
                      calendarSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }}
                    className="lg-pill lg-obsidian h-9 px-3.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#7CC8FF]" />
                    <span>View Date</span>
                  </button>
                  <a
                    href={stop.ticketUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lg-pill lg-sunset h-9 px-4 text-xs font-extrabold no-underline inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    <span>{stop.ticketLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* On-demand Direct Booking Request Form / Receipt (only shown when triggered from a Day Sticky or Tour Map) */}
      {(bookReceipt || (canRequestBookingOnSelected && showBookingForm)) && (
        <section className="lg-card p-4 sm:p-5 space-y-3 animate-fadeIn">
          {bookReceipt && (
            <CrumpleReceipt
              receipt={bookReceipt}
              actionLabel="Request Another Date"
              onAction={() => setBookReceipt(null)}
            />
          )}

          {canRequestBookingOnSelected && showBookingForm && !bookReceipt && (
            <form
              onSubmit={handleSubmitDirectBooking}
              className="rounded-2xl border border-[#F0C24B]/35 bg-white/[0.05] p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[#F0C24B]" />
                  <span>Book {formatAgendaDateHeading(selectedDateKey)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBookingForm(false)}
                  className="text-xs font-mono text-slate-300 hover:text-white bg-transparent border-0 cursor-pointer"
                >
                  Hide ×
                </button>
              </div>

              {bookError && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                  {bookError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={bookName}
                  onChange={(e) => setBookName(e.target.value)}
                  placeholder="Your Name / Brand / Promoter *"
                  className="lg-field rounded-xl px-3.5 py-2.5 text-xs"
                />
                <input
                  required
                  type="email"
                  maxLength={150}
                  value={bookEmail}
                  onChange={(e) => setBookEmail(e.target.value)}
                  placeholder="Contact Email *"
                  className="lg-field rounded-xl px-3.5 py-2.5 text-xs"
                />
                <select
                  value={bookType}
                  onChange={(e) => setBookType(e.target.value)}
                  aria-label="Booking type"
                  className="lg-field rounded-xl px-3.5 py-2.5 text-xs bg-[#11151E] text-white"
                >
                  {BOOKING_SERVICE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="text"
                  maxLength={80}
                  value={bookCity}
                  onChange={(e) => setBookCity(e.target.value)}
                  placeholder="City / State or Remote *"
                  className="lg-field rounded-xl px-3.5 py-2.5 text-xs"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={bookVenue}
                  onChange={(e) => setBookVenue(e.target.value)}
                  placeholder="Venue / Studio / Platform"
                  className="lg-field rounded-xl px-3.5 py-2.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={bookTime}
                    onChange={(e) => setBookTime(e.target.value)}
                    aria-label="Start time"
                    className="lg-field rounded-xl px-3 py-2.5 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={50}
                    value={bookBudget}
                    onChange={(e) => setBookBudget(e.target.value)}
                    placeholder="Budget ($)"
                    className="lg-field rounded-xl px-3 py-2.5 text-xs"
                  />
                </div>
                <input
                  type="tel"
                  maxLength={40}
                  value={bookPhone}
                  onChange={(e) => setBookPhone(e.target.value)}
                  placeholder="Phone / WhatsApp (optional)"
                  className="lg-field rounded-xl px-3.5 py-2.5 text-xs sm:col-span-2"
                />
              </div>

              <textarea
                rows={2}
                maxLength={400}
                value={bookNotes}
                onChange={(e) => setBookNotes(e.target.value)}
                placeholder="Event details, set length, travel coverage, or production notes..."
                className="w-full lg-field rounded-xl px-3.5 py-2.5 text-xs resize-y"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={bookSubmitting}
                  className="lg-pill lg-sunset h-10 px-5 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {bookSubmitting
                      ? 'Sending Request...'
                      : `Submit Booking Request (${formatShortDate(selectedDateKey)})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { startISO, endISO } = buildSafeISODateTime(
                      selectedDateKey,
                      bookTime || '20:00',
                      180
                    );
                    setPendingBooking({
                      type: 'tour',
                      summary: `Booking Hold (${bookType}): ${bookCity.trim() || 'TBD'}`,
                      description: `Requested via Live Calendar.\nType: ${bookType}\nVenue: ${
                        bookVenue.trim() || 'TBD'
                      }\nBudget: ${bookBudget.trim() || 'Quote'}\nNotes: ${
                        bookNotes.trim() || 'None'
                      }\nContact: ${BIZ_CONTACT.email}`,
                      location: [bookVenue.trim(), bookCity.trim()].filter(Boolean).join(', ') || 'TBD',
                      startDateTime: startISO,
                      endDateTime: endISO,
                      displayDate: formatAgendaDateHeading(selectedDateKey),
                      displayTime: bookTime || '20:00',
                      attendeeEmail: bookEmail.trim() || currentUser?.email || undefined,
                    });
                  }}
                  className="lg-pill lg-obsidian h-10 px-4 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#F7DF94]" />
                  <span>Add Google Cal Hold</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* LIQUID GLASS SWITCH BAR -> TOUR DATES FAN REQUEST */}
      <section ref={tourRequestSectionRef} className="space-y-3">
        <button
          type="button"
          role="switch"
          aria-checked={showTourRequest}
          onClick={() => {
            onTriggerHaptic(8);
            setShowTourRequest((prev) => !prev);
          }}
          className="lg-pill lg-obsidian w-full px-4 py-3.5 !rounded-full flex items-center justify-between gap-3 cursor-pointer text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-white/10 border border-white/30 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-[#7CC8FF]" />
            </span>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-white leading-tight">
                Tour Dates · Fan Requests
              </div>
              <div className="text-xs text-slate-300 mt-0.5 truncate tabular-nums">
                Request your city, song &amp; country ({cityRequests.length} requests)
              </div>
            </div>
          </div>

          {/* Liquid Glass Toggle Knob inspired by IMG_3664 Switch */}
          <span
            aria-hidden="true"
            className={`relative w-14 h-8 rounded-full border border-white/45 p-1 transition-colors shrink-0 flex items-center ${
              showTourRequest
                ? 'bg-gradient-to-r from-[#2463EB] via-[#4F8DFF] to-[#9B4DFF] justify-end shadow-[0_0_16px_rgba(79,141,255,0.6)]'
                : 'bg-white/12 justify-start'
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] block" />
          </span>
        </button>

        {showTourRequest && (
          <div className="lg-card p-4 sm:p-5 space-y-3.5 animate-fadeIn">
            <div>
              <span className="text-[12px] font-mono uppercase tracking-[0.18em] text-[#FF9C59] font-bold">
                Tour Dates · Fan Request
              </span>
              <h3
                className="text-lg sm:text-xl font-semibold text-white mt-0.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Request Your City, Song &amp; Country
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Want a live show in your city? Drop your city, country, and the song you want to
                hear live.
              </p>
            </div>

            {reqSavedMsg && (
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{reqSavedMsg}</span>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reqCity.trim() || !reqCountry.trim() || !reqSong.trim() || reqSubmitting) {
                  return;
                }
                setReqSubmitting(true);
                setReqSavedMsg(null);
                try {
                  await submitTourCityRequest({
                    city: reqCity.trim(),
                    stateOrCountry: reqCountry.trim(),
                    songTitle: reqSong.trim(),
                    fanName: reqFanName.trim() || currentUser?.displayName || undefined,
                  });
                  onTriggerHaptic(10);
                  setReqSavedMsg(
                    `Request saved: ${reqCity.trim()}, ${reqCountry.trim()} — "${reqSong.trim()}"!`
                  );
                  setReqCity('');
                  setReqCountry('');
                  setReqSong('');
                } finally {
                  setReqSubmitting(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  type="text"
                  maxLength={80}
                  value={reqCity}
                  onChange={(e) => setReqCity(e.target.value)}
                  placeholder="City (e.g. Nashville, London) *"
                  className="lg-field rounded-full px-4 py-2.5 text-xs"
                />
                <input
                  required
                  type="text"
                  maxLength={60}
                  value={reqCountry}
                  onChange={(e) => setReqCountry(e.target.value)}
                  placeholder="Country (e.g. USA, UK, Canada) *"
                  className="lg-field rounded-full px-4 py-2.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  required
                  type="text"
                  maxLength={140}
                  value={reqSong}
                  onChange={(e) => setReqSong(e.target.value)}
                  placeholder="Song you wanna hear live *"
                  className="lg-field rounded-full px-4 py-2.5 text-xs"
                />
                <input
                  type="text"
                  maxLength={60}
                  value={reqFanName}
                  onChange={(e) => setReqFanName(e.target.value)}
                  placeholder="Your @Handle (optional)"
                  className="lg-field rounded-full px-4 py-2.5 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={reqSubmitting}
                className="lg-pill lg-sunset h-10 px-5 text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{reqSubmitting ? 'Sending...' : 'Request City, Song & Country'}</span>
              </button>
            </form>

            {cityRequests.length > 0 && (
              <div className="pt-2.5 border-t border-white/15 space-y-2">
                <div className="text-[13px] font-mono uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5 text-[#35C8C2]" />
                  <span>Recent Requests ({cityRequests.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cityRequests.slice(0, 8).map((r) => (
                    <span
                      key={r.requestId}
                      className="px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-[13px] text-white/95"
                    >
                      <strong className="text-white">
                        {r.city}
                        {r.stateOrCountry ? `, ${r.stateOrCountry}` : ''}
                      </strong>{' '}
                      · <span className="text-[#FF9C59]">{r.songTitle}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Interactive Pop-Up Sticky Note when clicking any calendar day */}
      <CalendarDayStickyPopup
        dateKey={stickyPopupDateKey}
        todayKey={todayKey}
        formattedHeading={
          stickyPopupDateKey ? formatAgendaDateHeading(stickyPopupDateKey) : ''
        }
        availabilitySlot={stickyPopupDateKey ? availabilityByDate[stickyPopupDateKey] : undefined}
        dayEvents={stickyPopupDateKey ? eventsByDate.get(stickyPopupDateKey) || [] : []}
        personalNote={stickyPopupDateKey ? personalDayNotes[stickyPopupDateKey] || '' : ''}
        onSavePersonalNote={handleSavePersonalDayNote}
        onClose={() => setStickyPopupDateKey(null)}
        onShiftDay={handleShiftPopupDay}
        onOpenBookingForm={(dateKey) => {
          handleJumpToDate(dateKey);
          setShowBookingForm(true);
        }}
        onOpenBookMeWithDate={onOpenBookMeWithDate}
        onAddEventToCalendar={handleAddToGoogleCalendar}
        isOwnerAdmin={isOwnerAdmin}
        ownerSaving={ownerSaving}
        onOwnerSetStatus={handleOwnerSetStatus}
      />
    </div>
  );
}
