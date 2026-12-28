/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UPCOMING_TOUR_DATES } from '../data/tourSchedule';
import type { BookingAvailabilitySlot, BookingAvailabilityStatus, TourCityRequest } from '../types';
import {
  buildStickyNotePins,
  extractShortCityName,
  geocodeLocation,
  type GlobeScheduledStop,
  type StickyNotePin,
} from '../components/worldMapData';
import { BOOKINGS_CHANGED, cardHex } from '../components/tour/cardColors';
import { subscribeBookingAvailability, subscribeTourCityRequests } from './community';

// What's on the Live Calendar and its tour map. The calendar page and Biggs's bedroom wall both read it from here.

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

/**
 * Editorial color-blocked month themes inspired by the hanging clip calendar strip.
 * Reuses the already-optimized Artist Bio photos so zero extra media weight is added.
 */
export const EDITORIAL_MONTH_THEMES = [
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

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Replay';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return `${seconds}s`;
}

export function buildLocalIso(dateKey: string, time24: string): string {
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

/** Past Twitch streams from the social stats feed, on the days they happened */
export function pastStreamEvents(data: any): LiveScheduleEvent[] {
  const rawStreams: any[] = Array.isArray(data?.twitch?.recentStreams)
    ? data.twitch.recentStreams
    : [];
  return rawStreams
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
}

/** Tour dates and confirmed bookings from today on */
export function upcomingScheduleEvents(
  availabilityByDate: Record<string, BookingAvailabilitySlot>,
  todayKey: string
): LiveScheduleEvent[] {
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
}

/** The same dates as stops on the tour map, with pending requests */
export function scheduleMapStops(
  availabilityByDate: Record<string, BookingAvailabilitySlot>,
  todayKey: string
): GlobeScheduledStop[] {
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
}

export function streamMapStops(pastLivestreams: LiveScheduleEvent[]): GlobeScheduledStop[] {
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
}

export interface DayStickyNote {
  bg: string;
  border: string;
  fold: string;
  ink: string;
  topTag: string;
  subText?: string;
}

/** The one sticky note shown on a day: what's happening, else its booking status, else your own note */
export function dayStickyNote({
  dayEvents,
  isPast,
  slot: availSlot,
  personalNote: personalNoteText,
  ownRequest,
}: {
  dayEvents: LiveScheduleEvent[];
  isPast: boolean;
  slot?: BookingAvailabilitySlot;
  personalNote: string;
  /** What this visitor has asked to book that day, and the card colour they picked */
  ownRequest?: { service: string; hex: string };
}): DayStickyNote | null {
  const primaryEvent = dayEvents.find((evt) => evt.category === 'livestream') || dayEvents[0] || null;
  const availStatus: BookingAvailabilityStatus = availSlot?.status || 'open';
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

  let cellSticky: DayStickyNote | null = null;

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
  } else if (!isPast && ownRequest) {
    cellSticky = {
      bg: ownRequest.hex,
      border: ownRequest.hex,
      fold: 'rgba(255,255,255,0.45)',
      ink: '#FFFFFF',
      topTag: 'YOURS',
      subText: ownRequest.service,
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

  return cellSticky;
}

const NOTES_KEY = 'biggs_live_calendar_sticky_notes_v1';
const NOTES_CHANGED = 'wclub:calendar-notes';

/** The notes a visitor has written on days, kept in their browser */
export function loadDayNotes(): Record<string, string> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(NOTES_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveDayNotes(notes: Record<string, string>) {
  try {
    window.localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    window.dispatchEvent(new Event(NOTES_CHANGED));
  } catch {
    // Storage is full or turned off
  }
}

/** One of this visitor's Quick Booking requests, as a card in the colour they picked */
export interface WallCard {
  id: string;
  dateKey: string;
  hex: string;
  service: string;
  when: string;
  city: string;
  lat: number;
  lon: number;
  wallX: number;
  wallY: number;
  /** The note it's under on the tour map page */
  opens: string;
}

/** Everything a wall calendar and wall map show */
export interface WallSchedule {
  todayKey: string;
  noteFor: (dateKey: string) => DayStickyNote | null;
  /** How many things are on that day */
  countFor: (dateKey: string) => number;
  pins: StickyNotePin[];
  cards: WallCard[];
}

/** Hands over the schedule now and every time something on it changes. Returns a function that stops it. */
export function watchLiveSchedule(onChange: (schedule: WallSchedule) => void): () => void {
  let availability: Record<string, BookingAvailabilitySlot> = {};
  let requests: TourCityRequest[] = [];
  let streams: LiveScheduleEvent[] = [];
  let readSavedBookings: typeof import('../components/tour/QuickBookingSheet').loadSavedBookings = () => [];
  let timer = 0;
  let stopped = false;

  const publish = () => {
    if (stopped) return;
    const now = new Date();
    const todayKey = toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
    const notes = loadDayNotes();
    const byDate = new Map<string, LiveScheduleEvent[]>();
    [...streams, ...upcomingScheduleEvents(availability, todayKey)].forEach((event) => {
      byDate.set(event.dateKey, [...(byDate.get(event.dateKey) || []), event]);
    });
    const saved = readSavedBookings();
    const stops = scheduleMapStops(availability, todayKey);
    const streamStops = streamMapStops(streams);
    const onPage = buildStickyNotePins(stops, saved, requests, streamStops);
    const cards = saved
      .filter((card) => card.date >= todayKey)
      .map((card): WallCard => {
        const remote = /^remote\b/i.test(card.city.trim());
        const { lat, lon, wallX, wallY } = geocodeLocation(card.city);
        const [y, m, d] = card.date.split('-').map(Number);
        return {
          id: card.id,
          dateKey: card.date,
          hex: cardHex(card.theme),
          service: card.service,
          when: `${new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}, ${new Date(
            `2000-01-01T${card.time || '20:00'}`
          ).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`,
          city: remote ? 'Remote' : extractShortCityName(card.city),
          lat,
          lon,
          wallX,
          wallY,
          opens: onPage.find((pin) => pin.savedCards?.some((own) => own.id === card.id))?.id ?? '',
        };
      });
    onChange({
      todayKey,
      cards,
      countFor: (key) => byDate.get(key)?.length || 0,
      noteFor: (key) =>
        dayStickyNote({
          dayEvents: byDate.get(key) || [],
          isPast: key < todayKey,
          slot: availability[key],
          personalNote: notes[key]?.trim() || '',
        }),
      // Their own requests hang as cards instead
      pins: buildStickyNotePins(stops, [], requests, streamStops),
    });
  };
  // Several things often arrive together, so wait a moment and draw once
  const soon = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(publish, 60);
  };

  const stopAvailability = subscribeBookingAvailability(
    (map) => {
      availability = map;
      soon();
    },
    () => {}
  );
  const stopRequests = subscribeTourCityRequests(
    (list) => {
      requests = list;
      soon();
    },
    () => {}
  );
  fetch('/api/social-stats')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      streams = pastStreamEvents(data);
      soon();
    })
    .catch(() => {});
  import('../components/tour/QuickBookingSheet')
    .then((sheet) => {
      readSavedBookings = sheet.loadSavedBookings;
      soon();
    })
    .catch(() => {});
  // Coming back to the tab also catches a new day
  const onVisible = () => {
    if (!document.hidden) soon();
  };
  window.addEventListener(NOTES_CHANGED, soon);
  window.addEventListener(BOOKINGS_CHANGED, soon);
  window.addEventListener('storage', soon);
  document.addEventListener('visibilitychange', onVisible);
  soon();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    stopAvailability();
    stopRequests();
    window.removeEventListener(NOTES_CHANGED, soon);
    window.removeEventListener(BOOKINGS_CHANGED, soon);
    window.removeEventListener('storage', soon);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
