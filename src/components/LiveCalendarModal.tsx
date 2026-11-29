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
import { playIpodSound } from '../utils/ipodSounds';
import type { GlobeScheduledStop } from './Live3DTourGlobe';
const Live3DTourGlobe = lazy(() =>
  import('./Live3DTourGlobe').then((m) => ({ default: m.Live3DTourGlobe }))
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
  'Live Performance / Show',
  'City Stop for Tour',
  'Meet & Greet',
  'Host IRL Meetup',
  'Private Studio Listening Experience',
  'Walk Through / Club Appearance',
  'Music Feature / Studio Session',
  'Guest Speaker / Podcast',
  'Work Out With Me',
  'Stream Cameo',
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
    const list: LiveScheduleEvent[] = Object.values(availabilityByDate)
      .filter((slot) => slot.status === 'booked' && slot.dateKey >= todayKey)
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

    return list.sort((a, b) => a.sortTimestamp - b.sortTimestamp);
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
    const fromBooked: GlobeScheduledStop[] = Object.values(availabilityByDate)
      .filter((slot) => slot.status === 'booked')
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
    return [...fromBooked, ...fromPending];
  }, [availabilityByDate]);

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
        <div className="text-[11px] font-mono text-slate-600 tabular-nums">
          Thewclubbiggs® · {currentYear}
        </div>
      </div>

      {/* 1. HANGING CLIP EDITORIAL CALENDAR STRIP + LIQUID GLASS CONTROLS */}
      <section ref={calendarSectionRef} className="relative pt-1">
        <MetallicBinderClipSvg />

        <div className="relative z-10 rounded-[22px] overflow-hidden shadow-[0_22px_50px_-14px_rgba(15,23,42,0.38)] border border-white/85">
          {/* Editorial Color-Blocked Top Header Band (with tiny stars like IMG_3663) */}
          <div
            className="px-4 pt-5 pb-3 flex items-center justify-between gap-2"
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
              <div className="text-[11px] font-mono tracking-wider opacity-90 tabular-nums">
                {formatMonthNameOnly(currentYear, currentMonth)}/{pad2(currentMonth + 1)} ★{' '}
                {currentYear}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleJumpNextOpen}
                className="lg-pill lg-emerald h-9 px-3 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                Next Open
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="lg-pill lg-sunset h-9 px-3 text-[11px] font-bold cursor-pointer whitespace-nowrap"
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
                  className="text-[10.5px] font-mono font-bold tracking-wide opacity-80 select-none"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Grid with Dotted Editorial Week Dividers */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                const isRowEnd = idx < calendarCells.length - 7;
                if (!cell) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className={`h-11 sm:h-12 ${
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

                const eventDots = dayEvents.slice(0, 3).map((evt) => ({
                  id: evt.id,
                  color: CATEGORY_META[evt.category].dotHex,
                }));

                const statusTag = !isPast
                  ? availStatus === 'booked'
                    ? 'BKD'
                    : availStatus === 'blocked'
                    ? 'HLD'
                    : availStatus === 'pending'
                    ? `${availSlot?.requestCount || 1}r`
                    : ''
                  : '';

                return (
                  <div
                    key={cell.dateKey}
                    className={`pb-1 ${isRowEnd ? 'border-b border-dotted border-black/20' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDateKey(cell.dateKey);
                        onTriggerHaptic(6);
                      }}
                      aria-label={`${formatAgendaDateHeading(cell.dateKey)}, ${
                        isPast ? 'past date' : `booking ${availStatus}`
                      }${dayEvents.length > 0 ? `, ${dayEvents.length} items` : ''}`}
                      aria-pressed={isSelected}
                      className={`w-full h-11 sm:h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer tabular-nums ${
                        isSelected
                          ? 'lg-pill lg-cyan !rounded-xl text-white font-extrabold'
                          : isToday
                          ? 'bg-black/85 text-[#F7DF94] font-bold shadow-sm'
                          : !isPast && availStatus === 'booked'
                          ? 'bg-rose-900/20 hover:bg-rose-900/30 text-[#591220] font-bold border border-rose-800/35'
                          : !isPast && availStatus === 'blocked'
                          ? 'bg-black/10 text-black/45 line-through font-medium'
                          : !isPast && availStatus === 'pending'
                          ? 'bg-amber-400/35 hover:bg-amber-400/50 text-[#3B2506] font-bold border border-amber-700/35'
                          : dayEvents.length > 0
                          ? 'bg-white/75 hover:bg-white text-[#10141D] font-bold border border-black/15 shadow-xs'
                          : 'bg-transparent hover:bg-black/10 font-semibold'
                      }`}
                    >
                      <span className="text-xs sm:text-[13px] leading-none">{cell.day}</span>
                      <span
                        className="flex items-center justify-center gap-0.5 h-2"
                        aria-hidden="true"
                      >
                        {statusTag ? (
                          <span
                            className={`text-[7.5px] font-mono font-extrabold uppercase leading-none ${
                              isSelected
                                ? 'text-white'
                                : availStatus === 'booked'
                                ? 'text-rose-900'
                                : availStatus === 'pending'
                                ? 'text-amber-950'
                                : 'text-black/55'
                            }`}
                          >
                            {statusTag}
                          </span>
                        ) : eventDots.length > 0 ? (
                          eventDots.map((dot) => (
                            <span
                              key={dot.id}
                              className="w-1.5 h-1.5 rounded-full"
                              style={{
                                backgroundColor: isSelected ? '#FFFFFF' : dot.color,
                              }}
                            />
                          ))
                        ) : !isPast ? (
                          <span
                            className="w-1 h-1 rounded-full"
                            style={{
                              backgroundColor: isSelected ? '#FFFFFF' : '#059669',
                              opacity: isSelected ? 0.9 : 0.65,
                            }}
                          />
                        ) : null}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Editorial Month Footnote + Legend */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 opacity-90">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full shrink-0 bg-emerald-600 border border-black/20" />
                  <span>Open</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full shrink-0 bg-amber-500 border border-black/20" />
                  <span>Pending</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full shrink-0 bg-rose-700 border border-black/20" />
                  <span>Booked</span>
                </span>
                {(['event', 'experience', 'livestream'] as CalendarEventCategory[]).map((cat) => (
                  <span key={cat} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0 border border-black/20"
                      style={{ backgroundColor: CATEGORY_META[cat].dotHex }}
                    />
                    <span>{CATEGORY_META[cat].label}</span>
                  </span>
                ))}
              </div>
              <span className="font-semibold opacity-75 tabular-nums">
                {formatMonthLabel(currentYear, currentMonth)}
              </span>
            </div>
          </div>

          {/* Black Star Divider Strip (Signature Detail from IMG_3663) */}
          <div
            aria-hidden="true"
            className="bg-[#111318] text-white/85 text-[9px] tracking-[0.75em] py-1 text-center overflow-hidden whitespace-nowrap select-none"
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
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#F7DF94]">
                  {formatMonthNameOnly(currentYear, currentMonth)} Issue
                </div>
                <div className="text-xs sm:text-sm font-semibold">{monthTheme.caption}</div>
              </div>

              {activeMonths.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-[55%]">
                  {activeMonths.map((item) => {
                    const isActive = item.year === currentYear && item.month === currentMonth;
                    return (
                      <button
                        key={`${item.year}-${item.month}`}
                        type="button"
                        onClick={() => handleJumpToDate(item.firstDateKey)}
                        className={`lg-pill h-7 px-2.5 text-[10px] font-mono font-bold cursor-pointer whitespace-nowrap tabular-nums ${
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

      {/* 2. SELECTED DATE AGENDA & REAL-TIME BOOKING REQUESTS (UNIFIED LIVE CALENDAR) */}
      <section className="lg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5 pb-2.5 border-b border-white/15">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.18em]">
              <span className="text-[#7CC8FF]">Selected Date</span>
              <span aria-hidden="true" className="text-white/30">
                ·
              </span>
              {isSelectedDatePast ? (
                <span className="text-slate-400">Past Date</span>
              ) : selectedAvailabilityStatus === 'open' ? (
                <span className="text-emerald-300 font-bold">Open for Booking</span>
              ) : selectedAvailabilityStatus === 'pending' ? (
                <span className="text-amber-300 font-bold">
                  Pending ({selectedSlot?.requestCount || 1}{' '}
                  {(selectedSlot?.requestCount || 1) === 1 ? 'inquiry' : 'inquiries'})
                </span>
              ) : selectedAvailabilityStatus === 'booked' ? (
                <span className="text-rose-300 font-bold">
                  Booked{selectedSlot?.cityLabel ? ` · ${selectedSlot.cityLabel}` : ''}
                </span>
              ) : (
                <span className="text-slate-300 font-bold">Hold / Unavailable</span>
              )}
            </div>
            <h3
              className="text-base sm:text-lg font-semibold text-white tabular-nums mt-0.5"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {formatAgendaDateHeading(selectedDateKey)}
            </h3>
            {selectedSlot?.publicNote && (
              <p className="text-xs text-[#F7DF94] mt-0.5">{selectedSlot.publicNote}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canRequestBookingOnSelected && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(8);
                  setShowBookingForm((prev) => !prev);
                }}
                className="lg-pill lg-sunset h-9 px-3.5 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <CalendarCheck2 className="w-3.5 h-3.5" />
                <span>{showBookingForm ? 'Hide Booking Form' : 'Request This Date'}</span>
              </button>
            )}
            {canRequestBookingOnSelected && onOpenBookMeWithDate && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onOpenBookMeWithDate(selectedDateKey, selectedSlot?.cityLabel);
                }}
                className="lg-pill lg-obsidian h-9 px-3 text-xs font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Book Me Sheet</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Receipt confirmation after direct date booking */}
        {bookReceipt && (
          <div className="animate-fadeIn">
            <CrumpleReceipt
              receipt={bookReceipt}
              actionLabel="Request Another Date"
              onAction={() => setBookReceipt(null)}
            />
          </div>
        )}

        {/* Direct Live Booking Request Form right inside the Unified Live Calendar */}
        {canRequestBookingOnSelected && showBookingForm && !bookReceipt && (
          <form
            onSubmit={handleSubmitDirectBooking}
            className="rounded-2xl border border-[#F0C24B]/35 bg-white/[0.05] p-3.5 sm:p-4 space-y-3 animate-fadeIn"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-[#F0C24B]" />
                <span>Book {formatShortDate(selectedDateKey)} Directly</span>
              </div>
              <span className="text-[10.5px] font-mono text-slate-300">
                Syncs live to calendar &amp; Owner Inbox
              </span>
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

        {/* Inline Owner Availability Control (Visible only to Admin/Owner) */}
        {isOwnerAdmin && (
          <div className="rounded-2xl border border-[#F0C24B]/35 bg-[#19150C]/75 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-wider text-[#F6D377]">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Owner Date Controls · {selectedDateKey}</span>
              </span>
              {ownerFeedback && <span className="text-emerald-300 normal-case">{ownerFeedback}</span>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={60}
                value={ownerCityInput}
                onChange={(e) => setOwnerCityInput(e.target.value)}
                placeholder="Public city (e.g. Atlanta, GA)"
                className="lg-field rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                maxLength={120}
                value={ownerNoteInput}
                onChange={(e) => setOwnerNoteInput(e.target.value)}
                placeholder="Public note (e.g. Private Show / Studio Block)"
                className="lg-field rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'open' as const, label: 'Mark Open' },
                  { id: 'pending' as const, label: 'Pending' },
                  { id: 'booked' as const, label: 'Mark Booked' },
                  { id: 'blocked' as const, label: 'Block / Hold' },
                ]
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  disabled={ownerSaving}
                  onClick={() => handleOwnerSetStatus(btn.id)}
                  className={`px-3 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                    selectedAvailabilityStatus === btn.id
                      ? 'bg-[#F0C24B] border-[#F0C24B] text-[#14110A]'
                      : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {selectedDayEvents.length === 0 ? (
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs sm:text-sm text-slate-300">
              {selectedAvailabilityStatus === 'booked' || selectedAvailabilityStatus === 'blocked' ? (
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                  <span>
                    This date is marked <strong className="text-white">{selectedAvailabilityStatus}</strong>. Tap <strong className="text-white">Next Open</strong> above for the next available booking slot.
                  </span>
                </span>
              ) : isSelectedDatePast ? (
                <span>
                  No scheduled events or past livestreams logged on{' '}
                  <strong className="text-white">{formatShortDate(selectedDateKey)}</strong>.
                </span>
              ) : (
                <span>
                  No public events scheduled on{' '}
                  <strong className="text-white">{formatShortDate(selectedDateKey)}</strong> — this
                  date is open for direct booking requests above.
                </span>
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {selectedDayEvents.map((event) => {
              const meta = CATEGORY_META[event.category];
              return (
                <article
                  key={event.id}
                  className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5 sm:p-4 space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-300">
                        <span className="inline-flex items-center gap-1 text-white tabular-nums font-medium">
                          <Clock className="w-3 h-3 text-[#7CC8FF] shrink-0" />
                          <span>{event.timeLabel}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: meta.dotHex }}
                          />
                          <span>{event.categoryLabel}</span>
                        </span>
                        {event.isPastLivestream && event.viewCount && event.viewCount > 0 ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-slate-300">
                              <Eye className="w-3 h-3" />
                              <span>{formatViews(event.viewCount)}</span>
                            </span>
                          </>
                        ) : null}
                      </div>

                      <h4 className="text-sm sm:text-base font-semibold text-white leading-snug">
                        {event.title}
                      </h4>

                      <p className="text-xs text-slate-300 leading-relaxed">{event.description}</p>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-300/85">
                        {event.isPastLivestream ? (
                          <Tv className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 text-[#F7DF94] shrink-0" />
                        )}
                        <span className="truncate">{event.locationLabel}</span>
                      </div>
                    </div>

                    {/* Liquid Glass Action Pills */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {event.externalUrl && (
                        <a
                          href={event.externalUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => onTriggerHaptic(8)}
                          className="lg-pill lg-cyan h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <span>{event.externalLabel || 'Watch'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}

                      {!event.isPastLivestream && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAddToGoogleCalendar(event)}
                            title="Save to Google Calendar"
                            className="lg-pill lg-emerald h-9 px-3.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Google Cal</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onTriggerHaptic(6);
                              downloadEventIcs(event);
                            }}
                            title="Download .ics calendar reminder"
                            aria-label="Download .ics calendar reminder"
                            className="lg-pill lg-obsidian h-9 px-3.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5 text-[#F7DF94]" />
                            <span>.ics</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. CONFIRMED LIVE BOOKINGS (REAL FIRESTORE DATA ONLY — ZERO DEMO ENTRIES) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-[#11151E] font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#175CE8]" />
            <span>Confirmed Live Bookings</span>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            {upcomingEvents.length} live
          </span>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="lg-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">No confirmed bookings scheduled yet</div>
              <p className="text-xs text-slate-300 mt-0.5">
                All upcoming dates are currently live and open — tap any date above to submit a booking request.
              </p>
            </div>
            <button
              type="button"
              onClick={handleJumpNextOpen}
              className="lg-pill lg-emerald h-9 px-3.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Book an Open Date
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {upcomingEvents.map((evt) => {
              const meta = CATEGORY_META[evt.category];
              const isSelected = evt.dateKey === selectedDateKey;
              return (
                <button
                  key={`upcoming-${evt.id}`}
                  type="button"
                  onClick={() => handleJumpToDate(evt.dateKey)}
                  className={`lg-card text-left p-4 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer space-y-1.5 ${
                    isSelected ? 'ring-2 ring-[#1F7BF5] ring-offset-2 ring-offset-[#E1E5ED]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.dotHex }}
                      />
                      <span>{evt.categoryLabel}</span>
                    </span>
                    <span className="text-[#98F6F1] font-semibold tabular-nums">
                      {formatShortDate(evt.dateKey)} · {evt.timeLabel.split('–')[0].trim()}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-white leading-snug">{evt.title}</div>
                  <div className="text-xs text-slate-300/80 truncate">{evt.locationLabel}</div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. LIQUID GLASS SWITCH BAR -> TOUR DATES FAN REQUEST */}
      <section className="space-y-3">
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
              <span className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#FF9C59] font-bold">
                Tour Dates · Fan Request
              </span>
              <h3
                className="text-lg sm:text-xl font-semibold text-white mt-0.5"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Request Your City, Song &amp; Country
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                No tour dates scheduled right now — drop your city, country, and the song you want
                to hear live.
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
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5 text-[#35C8C2]" />
                  <span>Recent Requests ({cityRequests.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cityRequests.slice(0, 8).map((r) => (
                    <span
                      key={r.requestId}
                      className="px-2.5 py-1 rounded-full bg-white/[0.08] border border-white/15 text-[11px] text-white/95"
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

      {/* 5. LIVE INTERACTIVE 3D TOUR MAP (THREE.JS GLOBE) */}
      <Suspense
        fallback={
          <div className="rounded-2xl border border-white/15 bg-black/50 p-6 text-center text-xs text-white/60">
            Loading interactive 3D tour globe…
          </div>
        }
      >
        <Live3DTourGlobe
          scheduledStops={combinedGlobeStops}
          cityRequests={cityRequests}
          onSelectDateKey={(dateKey) => {
            handleJumpToDate(dateKey);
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
    </div>
  );
}
