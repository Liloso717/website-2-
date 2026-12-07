/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TourCityRequest } from '../types';
import type { SavedBookingCard } from './tour/QuickBookingSheet';

export interface GlobeScheduledStop {
  id: string;
  title: string;
  locationLabel: string;
  cityLabel?: string;
  dateKey: string;
  timeLabel?: string;
  status?: 'booked' | 'scheduled' | 'pending';
  categoryLabel?: string;
  description?: string;
  requestCount?: number;
  startISO?: string;
  endISO?: string;
}

export type StickyNoteTone = 'confirmed' | 'pending' | 'request' | 'book-me-warm' | 'book-me-yellow';
export type MapFilterMode = 'all' | 'confirmed' | 'requests' | 'open';

export interface StickyNotePin {
  id: string;
  tone: StickyNoteTone;
  city: string;
  shortCity: string;
  country: string;
  lat: number;
  lon: number;
  /** 3D gallery wall coordinates where the sticky note is stuck (outside/around continents) */
  wallX: number;
  wallY: number;
  headline: string;
  serviceTag: string;
  dateLabel: string;
  budgetOrStatus: string;
  noteDetails: string;
  tiltDeg: number;
  dateKey?: string;
  requestCount?: number;
  bookings?: GlobeScheduledStop[];
  savedCards?: SavedBookingCard[];
  requestedSongs?: string[];
}

export interface StickyNotePalette {
  paperHex: string;
  borderHex: string;
  inkHex: string;
  mutedInkHex: string;
  pinHex: string;
  label: string;
}

/** Museum gallery sticky note pastel palette matching the reference installation */
export const STICKY_PALETTES: Record<StickyNoteTone, StickyNotePalette> = {
  confirmed: {
    paperHex: '#CBE3BE',
    borderHex: '#8FB97A',
    inkHex: '#182415',
    mutedInkHex: '#3B5235',
    pinHex: '#C82333',
    label: 'Booked',
  },
  pending: {
    paperHex: '#81B9E4',
    borderHex: '#4F8EC0',
    inkHex: '#102030',
    mutedInkHex: '#24415C',
    pinHex: '#C82333',
    label: 'Scheduled / Hold',
  },
  request: {
    paperHex: '#F394A7',
    borderHex: '#D8677E',
    inkHex: '#2B1117',
    mutedInkHex: '#5A2632',
    pinHex: '#C82333',
    label: 'Fan Vote',
  },
  'book-me-warm': {
    paperHex: '#F9B478',
    borderHex: '#DE8B48',
    inkHex: '#2B180A',
    mutedInkHex: '#5C371C',
    pinHex: '#C82333',
    label: 'Book Me Open',
  },
  'book-me-yellow': {
    paperHex: '#F3E99A',
    borderHex: '#D4C562',
    inkHex: '#24200B',
    mutedInkHex: '#544B1E',
    pinHex: '#C82333',
    label: 'Book Me Hub',
  },
};

// Map world coordinate space on the 3D gallery wall (in meters/scene units)
export const WORLD_HALF_W = 11.4;
export const WORLD_HALF_H = 5.1;

/** Project (lon, lat) onto the 3D gallery wall plane (X: -11.4..11.4, Y: -5.1..5.1) */
export function lonLatToWallXY(lon: number, lat: number): { x: number; y: number } {
  const clampedLat = Math.max(-56, Math.min(78, lat));
  const x = (lon / 180) * WORLD_HALF_W;
  const y = ((clampedLat - 11) / 67) * WORLD_HALF_H;
  return { x, y };
}

/** Crisp sculpted 3D continent & major island silhouettes ([lon, lat] CCW rings) */
export const CONTINENT_POLYGONS: Array<{ name: string; ring: [number, number][] }> = [
  {
    name: 'North America',
    ring: [
      [-166, 65], [-161, 59], [-152, 60], [-141, 60], [-133, 56], [-126, 50],
      [-124, 42], [-121, 35], [-115, 31], [-110, 24], [-105, 19], [-96, 16],
      [-89, 14], [-84, 10], [-78, 8], [-82, 11], [-84, 15], [-88, 17],
      [-87, 21], [-91, 20], [-96, 19], [-97, 26], [-93, 29], [-88, 30],
      [-84, 29], [-81, 25], [-80, 29], [-76, 35], [-74, 40], [-70, 42],
      [-65, 45], [-60, 46], [-56, 52], [-63, 58], [-74, 62], [-79, 55],
      [-84, 53], [-93, 58], [-94, 64], [-88, 69], [-105, 69], [-126, 70],
      [-145, 70], [-160, 70],
    ],
  },
  {
    name: 'Greenland',
    ring: [
      [-51, 60], [-43, 60], [-36, 65], [-21, 70], [-18, 76],
      [-32, 78], [-54, 78], [-66, 74], [-56, 68],
    ],
  },
  {
    name: 'Cuba',
    ring: [[-84.5, 22], [-79, 21.5], [-74.5, 20], [-76, 21.3], [-81.5, 23]],
  },
  {
    name: 'South America',
    ring: [
      [-78, 9], [-75, 4], [-80, -3], [-78, -11], [-71, -18], [-71, -30],
      [-74, -44], [-72, -53], [-67, -55], [-64, -48], [-62, -40], [-56, -35],
      [-51, -30], [-45, -24], [-39, -18], [-35, -7], [-41, -3], [-50, 1],
      [-58, 6], [-64, 10], [-72, 12],
    ],
  },
  {
    name: 'Great Britain',
    ring: [[-5.5, 50.2], [1.4, 51.1], [1.7, 52.8], [-1.5, 57.6], [-5.2, 58.6], [-5.0, 54.4]],
  },
  {
    name: 'Ireland',
    ring: [[-10.0, 51.7], [-6.2, 52.2], [-6.0, 55.1], [-9.8, 54.4]],
  },
  {
    name: 'Iceland',
    ring: [[-23.8, 64.0], [-14.0, 64.3], [-14.2, 66.2], [-22.8, 65.8]],
  },
  {
    name: 'Europe & Asia',
    ring: [
      [-9.3, 37.0], [-5.5, 36.1], [0.5, 38.6], [3.5, 43.2], [7.5, 43.8],
      [11.0, 42.5], [15.8, 38.0], [18.3, 40.3], [14.0, 44.5], [19.5, 41.0],
      [23.5, 37.0], [26.5, 40.5], [29.0, 41.0], [36.0, 36.8], [35.0, 31.5],
      [38.5, 22.0], [44.0, 13.0], [52.0, 16.0], [59.5, 22.5], [56.0, 26.2],
      [50.0, 29.0], [56.5, 26.8], [66.5, 25.2], [72.5, 20.5], [77.5, 8.2],
      [80.5, 13.5], [88.5, 22.0], [94.5, 17.0], [98.5, 15.0], [100.5, 7.0],
      [103.5, 1.5], [104.5, 4.5], [101.0, 13.5], [106.0, 10.5], [109.2, 14.0],
      [107.0, 20.8], [114.5, 22.2], [121.0, 26.5], [122.0, 31.5], [120.0, 36.5],
      [124.5, 39.8], [126.5, 35.0], [129.4, 35.2], [129.0, 40.0], [135.5, 44.0],
      [141.0, 53.0], [137.0, 56.0], [150.0, 59.5], [156.5, 51.5], [163.0, 59.0],
      [174.0, 64.5], [170.0, 68.5], [146.0, 72.0], [115.0, 74.5], [88.0, 73.5],
      [68.0, 70.5], [46.0, 68.0], [38.0, 66.5], [29.5, 70.8], [18.0, 69.5],
      [10.0, 63.5], [5.2, 60.0], [8.5, 57.5], [12.5, 56.0], [18.0, 59.5],
      [21.5, 64.5], [24.0, 60.2], [20.5, 54.8], [13.5, 54.2], [8.5, 54.0],
      [3.5, 51.5], [-4.5, 48.4], [-2.0, 43.4], [-9.1, 43.2],
    ],
  },
  {
    name: 'Africa',
    ring: [
      [-17.2, 14.8], [-15.0, 10.5], [-8.0, 4.5], [2.5, 6.2], [8.8, 4.2],
      [11.8, -4.0], [13.5, -16.0], [15.5, -26.5], [18.5, -34.4], [26.0, -33.8],
      [32.5, -26.5], [35.5, -19.5], [40.5, -11.5], [41.5, -1.5], [51.0, 11.6],
      [43.5, 11.8], [39.0, 16.5], [34.5, 25.0], [32.5, 31.2], [25.0, 31.6],
      [15.5, 31.8], [10.5, 37.0], [1.0, 36.2], [-5.8, 35.8], [-10.0, 30.0],
      [-16.0, 21.5],
    ],
  },
  {
    name: 'Madagascar',
    ring: [[44.2, -25.2], [47.2, -24.8], [50.2, -13.0], [48.2, -12.2], [44.0, -18.5]],
  },
  {
    name: 'Japan',
    ring: [[130.0, 31.4], [135.8, 33.8], [140.8, 35.8], [144.8, 43.8], [141.2, 45.1], [139.0, 39.2], [134.2, 35.5], [129.6, 33.4]],
  },
  {
    name: 'Philippines',
    ring: [[120.2, 18.2], [122.8, 17.5], [125.8, 7.5], [122.4, 7.2], [120.4, 13.8]],
  },
  {
    name: 'Sumatra & Java',
    ring: [[95.5, 5.2], [105.5, -5.8], [114.5, -8.2], [113.5, -6.5], [104.0, -1.5], [98.5, 3.8]],
  },
  {
    name: 'Borneo',
    ring: [[109.2, 1.5], [115.5, -3.5], [118.8, 1.5], [117.2, 6.5], [111.5, 3.2]],
  },
  {
    name: 'New Guinea',
    ring: [[131.5, -1.5], [141.0, -2.8], [150.5, -10.2], [145.0, -8.5], [136.0, -5.0]],
  },
  {
    name: 'Australia',
    ring: [
      [113.5, -22.2], [115.2, -34.2], [124.0, -33.2], [131.5, -31.8],
      [138.8, -35.8], [147.0, -38.5], [153.5, -28.0], [146.5, -18.0],
      [142.5, -10.8], [136.5, -12.2], [129.0, -14.5], [122.0, -18.0],
    ],
  },
  {
    name: 'New Zealand',
    ring: [[166.8, -45.8], [169.5, -46.5], [174.5, -41.5], [178.4, -37.6], [173.2, -34.5], [173.5, -38.8], [170.5, -42.5]],
  },
];

const CITY_COORDS: Record<string, { lat: number; lon: number; country: string; wallX: number; wallY: number }> = {
  nashville: { lat: 36.1627, lon: -86.7816, country: 'USA', wallX: -6.9, wallY: 4.55 },
  memphis: { lat: 35.1495, lon: -90.049, country: 'USA', wallX: -8.2, wallY: 4.45 },
  tennessee: { lat: 35.85, lon: -86.4, country: 'USA', wallX: -6.9, wallY: 4.55 },
  atlanta: { lat: 33.749, lon: -84.388, country: 'USA', wallX: -3.2, wallY: 1.55 },
  georgia: { lat: 32.7, lon: -83.4, country: 'USA', wallX: -3.2, wallY: 1.55 },
  'los angeles': { lat: 34.0522, lon: -118.2437, country: 'USA', wallX: -10.8, wallY: 1.6 },
  la: { lat: 34.0522, lon: -118.2437, country: 'USA', wallX: -10.8, wallY: 1.6 },
  'san francisco': { lat: 37.7749, lon: -122.4194, country: 'USA', wallX: -11.1, wallY: 2.85 },
  california: { lat: 36.8, lon: -119.5, country: 'USA', wallX: -10.8, wallY: 1.6 },
  'new york': { lat: 40.7128, lon: -74.006, country: 'USA', wallX: -3.35, wallY: 3.15 },
  nyc: { lat: 40.7128, lon: -74.006, country: 'USA', wallX: -3.35, wallY: 3.15 },
  brooklyn: { lat: 40.6782, lon: -73.9442, country: 'USA', wallX: -3.35, wallY: 3.15 },
  miami: { lat: 25.7617, lon: -80.1918, country: 'USA', wallX: -3.15, wallY: 0.1 },
  orlando: { lat: 28.5383, lon: -81.3792, country: 'USA', wallX: -3.15, wallY: 0.1 },
  florida: { lat: 28.0, lon: -81.8, country: 'USA', wallX: -3.15, wallY: 0.1 },
  houston: { lat: 29.7604, lon: -95.3698, country: 'USA', wallX: -9.85, wallY: 0.1 },
  dallas: { lat: 32.7767, lon: -96.797, country: 'USA', wallX: -9.85, wallY: 0.1 },
  austin: { lat: 30.2672, lon: -97.7431, country: 'USA', wallX: -9.85, wallY: 0.1 },
  texas: { lat: 31.2, lon: -99.3, country: 'USA', wallX: -9.85, wallY: 0.1 },
  chicago: { lat: 41.8781, lon: -87.6298, country: 'USA', wallX: -5.4, wallY: 4.9 },
  detroit: { lat: 42.3314, lon: -83.0458, country: 'USA', wallX: -5.4, wallY: 4.9 },
  seattle: { lat: 47.6062, lon: -122.3321, country: 'USA', wallX: -10.9, wallY: 4.1 },
  'las vegas': { lat: 36.1699, lon: -115.1398, country: 'USA', wallX: -10.5, wallY: 2.3 },
  'new orleans': { lat: 29.9511, lon: -90.0715, country: 'USA', wallX: -8.5, wallY: -0.3 },
  charlotte: { lat: 35.2271, lon: -80.8431, country: 'USA', wallX: -3.5, wallY: 2.0 },
  philadelphia: { lat: 39.9526, lon: -75.1652, country: 'USA', wallX: -3.3, wallY: 2.8 },
  boston: { lat: 42.3601, lon: -71.0589, country: 'USA', wallX: -2.9, wallY: 3.7 },
  toronto: { lat: 43.6532, lon: -79.3832, country: 'Canada', wallX: -4.1, wallY: 4.7 },
  montreal: { lat: 45.5017, lon: -73.5673, country: 'Canada', wallX: -3.4, wallY: 4.9 },
  vancouver: { lat: 49.2827, lon: -123.1207, country: 'Canada', wallX: -10.6, wallY: 4.7 },
  'mexico city': { lat: 19.4326, lon: -99.1332, country: 'Mexico', wallX: -8.9, wallY: -1.4 },
  bogota: { lat: 4.711, lon: -74.0721, country: 'Colombia', wallX: -7.5, wallY: -1.9 },
  'sao paulo': { lat: -23.5505, lon: -46.6333, country: 'Brazil', wallX: -1.5, wallY: -3.65 },
  rio: { lat: -22.9068, lon: -43.1729, country: 'Brazil', wallX: -1.5, wallY: -3.65 },
  'buenos aires': { lat: -34.6037, lon: -58.3816, country: 'Argentina', wallX: -6.4, wallY: -4.85 },
  london: { lat: 51.5074, lon: -0.1278, country: 'UK', wallX: -1.65, wallY: 4.75 },
  manchester: { lat: 53.4808, lon: -2.2426, country: 'UK', wallX: -1.65, wallY: 4.75 },
  paris: { lat: 48.8566, lon: 2.3522, country: 'France', wallX: 0.45, wallY: 5.15 },
  madrid: { lat: 40.4168, lon: -3.7038, country: 'Spain', wallX: -2.15, wallY: 2.3 },
  barcelona: { lat: 41.3851, lon: 2.1734, country: 'Spain', wallX: -1.8, wallY: 1.9 },
  berlin: { lat: 52.52, lon: 13.405, country: 'Germany', wallX: 2.45, wallY: 5.25 },
  milan: { lat: 45.4642, lon: 9.19, country: 'Italy', wallX: 1.6, wallY: 4.95 },
  amsterdam: { lat: 52.3676, lon: 4.9041, country: 'Netherlands', wallX: 1.1, wallY: 5.1 },
  stockholm: { lat: 59.3293, lon: 18.0686, country: 'Sweden', wallX: 3.5, wallY: 5.3 },
  lagos: { lat: 6.5244, lon: 3.3792, country: 'Nigeria', wallX: -1.25, wallY: -1.2 },
  cairo: { lat: 30.0444, lon: 31.2357, country: 'Egypt', wallX: 3.8, wallY: -1.2 },
  johannesburg: { lat: -26.2041, lon: 28.0473, country: 'South Africa', wallX: 1.1, wallY: -4.95 },
  dubai: { lat: 25.2048, lon: 55.2708, country: 'UAE', wallX: 4.25, wallY: -2.85 },
  mumbai: { lat: 19.076, lon: 72.8777, country: 'India', wallX: 5.45, wallY: -2.0 },
  tokyo: { lat: 35.6762, lon: 139.6503, country: 'Japan', wallX: 11.15, wallY: 2.6 },
  seoul: { lat: 37.5665, lon: 126.978, country: 'South Korea', wallX: 10.65, wallY: 4.35 },
  sydney: { lat: -33.8688, lon: 151.2093, country: 'Australia', wallX: 11.0, wallY: -4.5 },
  melbourne: { lat: -37.8136, lon: 144.9631, country: 'Australia', wallX: 8.4, wallY: -5.1 },
  auckland: { lat: -36.8509, lon: 174.7645, country: 'New Zealand', wallX: 11.45, wallY: -2.5 },
};

const CITY_COORD_ENTRIES = Object.entries(CITY_COORDS).sort((a, b) => b[0].length - a[0].length);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function geocodeLocation(raw: string): {
  lat: number;
  lon: number;
  country: string;
  wallX: number;
  wallY: number;
} {
  const lower = raw.toLowerCase().trim();
  for (const [key, coords] of CITY_COORD_ENTRIES) {
    const pattern = new RegExp(`(^|[^a-z])${escapeRegExp(key)}([^a-z]|$)`, 'i');
    if (pattern.test(lower)) return coords;
  }
  return { lat: 36.1627, lon: -86.7816, country: 'USA', wallX: -6.9, wallY: 4.55 };
}

export function extractCleanCityName(locationLabel: string, fallback = 'Nashville, TN'): string {
  const cleaned = (locationLabel || '').split('·')[0].trim();
  return cleaned || fallback;
}

export function extractShortCityName(cityLabel: string): string {
  const firstPart = (cityLabel || '').split(',')[0].split('·')[0].trim();
  return firstPart || cityLabel || 'City';
}

export function formatBookingDateLong(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Curated museum-wall Book Me sticky notes radiating cleanly around the raised 3D continents */
const BOOK_ME_WALL_HUBS: Array<{
  id: string;
  tone: StickyNoteTone;
  city: string;
  shortCity: string;
  country: string;
  lat: number;
  lon: number;
  wallX: number;
  wallY: number;
  serviceTag: string;
  headline: string;
  dateLabel: string;
  budgetOrStatus: string;
  noteDetails: string;
  tiltDeg: number;
}> = [
  {
    id: 'hub-nashville',
    tone: 'book-me-yellow',
    city: 'Nashville, TN',
    shortCity: 'Nashville',
    country: 'USA',
    lat: 36.1627,
    lon: -86.7816,
    wallX: -7.6,
    wallY: 4.85,
    serviceTag: 'HQ · Studio & Shows',
    headline: 'Home Base · Book Me',
    dateLabel: 'Open Dates',
    budgetOrStatus: 'Local HQ',
    noteDetails: 'Studio sessions, live sets, private events, pop-ups & brand shoots out of Nashville HQ.',
    tiltDeg: -3.2,
  },
  {
    id: 'hub-los-angeles',
    tone: 'book-me-warm',
    city: 'Los Angeles, CA',
    shortCity: 'Los Angeles',
    country: 'USA',
    lat: 34.0522,
    lon: -118.2437,
    wallX: -11.35,
    wallY: 1.55,
    serviceTag: 'Music Video · Brand',
    headline: 'West Coast Bookings',
    dateLabel: 'Fly-In Open',
    budgetOrStatus: 'Custom Budget',
    noteDetails: 'Music videos, fashion lookbooks, studio features, listening parties & brand appearances.',
    tiltDeg: 2.6,
  },
  {
    id: 'hub-new-york',
    tone: 'book-me-warm',
    city: 'New York, NY',
    shortCity: 'New York',
    country: 'USA',
    lat: 40.7128,
    lon: -74.006,
    wallX: -3.35,
    wallY: 3.15,
    serviceTag: 'Pop-Ups · Club Sets',
    headline: 'East Coast Bookings',
    dateLabel: 'Fly-In Open',
    budgetOrStatus: 'Custom Budget',
    noteDetails: 'Club performances, fashion week pop-ups, radio press runs & sponsor activations.',
    tiltDeg: 3.1,
  },
  {
    id: 'hub-atlanta',
    tone: 'book-me-yellow',
    city: 'Atlanta, GA',
    shortCity: 'Atlanta',
    country: 'USA',
    lat: 33.749,
    lon: -84.388,
    wallX: -3.15,
    wallY: 1.2,
    serviceTag: 'Features · Live Sets',
    headline: 'ATL Studio & Live',
    dateLabel: 'Open Dates',
    budgetOrStatus: 'Fast Reply',
    noteDetails: 'In-studio collaborations, live club bookings, meet & greets & street promo.',
    tiltDeg: -2.4,
  },
  {
    id: 'hub-houston',
    tone: 'book-me-warm',
    city: 'Houston, TX',
    shortCity: 'Houston',
    country: 'USA',
    lat: 29.7604,
    lon: -95.3698,
    wallX: -10.25,
    wallY: -0.45,
    serviceTag: 'Live Show · Hosting',
    headline: 'Texas Tour Stop',
    dateLabel: 'Open Dates',
    budgetOrStatus: 'Club / Venue',
    noteDetails: 'Headline sets, club hosting, listening parties & college bookings across Texas.',
    tiltDeg: -1.9,
  },
  {
    id: 'hub-miami',
    tone: 'book-me-yellow',
    city: 'Miami, FL',
    shortCity: 'Miami',
    country: 'USA',
    lat: 25.7617,
    lon: -80.1918,
    wallX: -2.95,
    wallY: -0.55,
    serviceTag: 'VIP · Yacht / Club',
    headline: 'Miami Weekend Sets',
    dateLabel: 'Fly-In Open',
    budgetOrStatus: 'VIP / Live',
    noteDetails: 'VIP club appearances, private parties, music video shoots & brand weekends.',
    tiltDeg: 2.3,
  },
  {
    id: 'hub-toronto',
    tone: 'pending',
    city: 'Toronto, Canada',
    shortCity: 'Toronto',
    country: 'Canada',
    lat: 43.6532,
    lon: -79.3832,
    wallX: -4.95,
    wallY: 5.15,
    serviceTag: 'North Tour · Radio',
    headline: 'Canada Booking Hub',
    dateLabel: 'Intl Open',
    budgetOrStatus: 'Tour Routing',
    noteDetails: 'Live showcases, radio drops, studio sessions & merch pop-ups in Toronto.',
    tiltDeg: 1.8,
  },
  {
    id: 'hub-sao-paulo',
    tone: 'book-me-yellow',
    city: 'São Paulo, Brazil',
    shortCity: 'São Paulo',
    country: 'Brazil',
    lat: -23.5505,
    lon: -46.6333,
    wallX: -2.15,
    wallY: -4.6,
    serviceTag: 'Festival · Tour',
    headline: 'South America Tour',
    dateLabel: 'Tour Routing',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Festival bookings, fan meet & greets & regional tour routing across Brazil.',
    tiltDeg: -2.9,
  },
  {
    id: 'hub-london',
    tone: 'book-me-warm',
    city: 'London, UK',
    shortCity: 'London',
    country: 'UK',
    lat: 51.5074,
    lon: -0.1278,
    wallX: -1.15,
    wallY: 5.05,
    serviceTag: 'UK Tour · Radio',
    headline: 'UK & Europe Hub',
    dateLabel: 'Intl Booking',
    budgetOrStatus: 'Tour Routing',
    noteDetails: 'Festival slots, UK club sets, radio guest spots & streetwear brand collabs.',
    tiltDeg: -2.7,
  },
  {
    id: 'hub-paris',
    tone: 'request',
    city: 'Paris, France',
    shortCity: 'Paris',
    country: 'France',
    lat: 48.8566,
    lon: 2.3522,
    wallX: 1.35,
    wallY: 5.25,
    serviceTag: 'Fashion · Lookbook',
    headline: 'Paris Fashion & Live',
    dateLabel: 'Intl Booking',
    budgetOrStatus: 'Ambassador',
    noteDetails: 'IRL brand ambassador styling, showroom appearances & intimate showcase sets.',
    tiltDeg: 2.8,
  },
  {
    id: 'hub-berlin',
    tone: 'pending',
    city: 'Berlin, Germany',
    shortCity: 'Berlin',
    country: 'Germany',
    lat: 52.52,
    lon: 13.405,
    wallX: 3.95,
    wallY: 5.3,
    serviceTag: 'Club Set · Visuals',
    headline: 'Central Europe Stop',
    dateLabel: 'Intl Open',
    budgetOrStatus: 'Tour Routing',
    noteDetails: 'Late-night live sets, creative shoots & European tour appearances.',
    tiltDeg: -1.6,
  },
  {
    id: 'hub-lagos',
    tone: 'book-me-warm',
    city: 'Lagos, Nigeria',
    shortCity: 'Lagos',
    country: 'Nigeria',
    lat: 6.5244,
    lon: 3.3792,
    wallX: -1.45,
    wallY: -2.4,
    serviceTag: 'Intl Collab · Shows',
    headline: 'West Africa Bookings',
    dateLabel: 'Intl Booking',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Cross-border artist collabs, live festival appearances & media features.',
    tiltDeg: 2.2,
  },
  {
    id: 'hub-dubai',
    tone: 'book-me-yellow',
    city: 'Dubai, UAE',
    shortCity: 'Dubai',
    country: 'UAE',
    lat: 25.2048,
    lon: 55.2708,
    wallX: 3.85,
    wallY: -3.2,
    serviceTag: 'VIP · Private Event',
    headline: 'VIP Appearances',
    dateLabel: 'Intl Booking',
    budgetOrStatus: 'VIP / Private',
    noteDetails: 'Private VIP performances, lounge hosting & luxury brand partnerships.',
    tiltDeg: -2.1,
  },
  {
    id: 'hub-mumbai',
    tone: 'confirmed',
    city: 'Mumbai, India',
    shortCity: 'Mumbai',
    country: 'India',
    lat: 19.076,
    lon: 72.8777,
    wallX: 6.1,
    wallY: -3.35,
    serviceTag: 'Festival · Press',
    headline: 'South Asia Hub',
    dateLabel: 'Intl Open',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Festival bookings, press interviews & international creative collaborations.',
    tiltDeg: 2.4,
  },
  {
    id: 'hub-tokyo',
    tone: 'book-me-warm',
    city: 'Tokyo, Japan',
    shortCity: 'Tokyo',
    country: 'Japan',
    lat: 35.6762,
    lon: 139.6503,
    wallX: 11.4,
    wallY: 2.35,
    serviceTag: 'Pop-Up · Merch',
    headline: 'Asia Tour & Capsule',
    dateLabel: 'Intl Booking',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Limited merch pop-ups, live sets, visual shoots & streetwear drops.',
    tiltDeg: -3.0,
  },
  {
    id: 'hub-seoul',
    tone: 'request',
    city: 'Seoul, South Korea',
    shortCity: 'Seoul',
    country: 'South Korea',
    lat: 37.5665,
    lon: 126.978,
    wallX: 10.6,
    wallY: 4.5,
    serviceTag: 'Collab · Live Set',
    headline: 'Seoul Creative Stop',
    dateLabel: 'Intl Open',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Artist features, studio sessions, fashion styling & showcase appearances.',
    tiltDeg: 2.5,
  },
  {
    id: 'hub-sydney',
    tone: 'pending',
    city: 'Sydney, Australia',
    shortCity: 'Sydney',
    country: 'Australia',
    lat: -33.8688,
    lon: 151.2093,
    wallX: 11.2,
    wallY: -4.65,
    serviceTag: 'Live Show · Press',
    headline: 'AU / NZ Tour Stop',
    dateLabel: 'Tour Routing',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Live venue dates, radio spots, listening parties & brand appearances.',
    tiltDeg: -2.2,
  },
];

export function buildStickyNotePins(
  scheduledStops: GlobeScheduledStop[],
  savedBookings: SavedBookingCard[],
  cityRequests: TourCityRequest[]
): StickyNotePin[] {
  const byCityKey = new Map<string, StickyNotePin>();
  const makeKey = (shortCity: string, lat: number, lon: number) =>
    `${shortCity.toLowerCase()}|${Math.round(lat)}|${Math.round(lon)}`;

  // 1. Live scheduled / booked / pending stops
  scheduledStops.forEach((stop) => {
    const cleanCity = stop.cityLabel?.trim() || extractCleanCityName(stop.locationLabel, stop.title);
    const shortCity = extractShortCityName(cleanCity);
    const geo = geocodeLocation(`${cleanCity} ${stop.locationLabel || ''}`);
    const key = makeKey(shortCity, geo.lat, geo.lon);
    const existing = byCityKey.get(key);
    if (existing) {
      existing.bookings = [...(existing.bookings || []), stop];
      if (stop.status === 'booked') existing.tone = 'confirmed';
      existing.dateLabel =
        existing.bookings.length > 1
          ? `${existing.bookings.length} Dates Booked`
          : formatBookingDateLong(stop.dateKey);
    } else {
      const tone: StickyNoteTone = stop.status === 'booked' ? 'confirmed' : 'pending';
      byCityKey.set(key, {
        id: `pin-stop-${key}`,
        tone,
        city: cleanCity,
        shortCity,
        country: geo.country,
        lat: geo.lat,
        lon: geo.lon,
        wallX: geo.wallX,
        wallY: geo.wallY,
        headline: stop.title,
        serviceTag: stop.categoryLabel || (tone === 'confirmed' ? 'Confirmed Show' : 'Booking Hold'),
        dateLabel: formatBookingDateLong(stop.dateKey),
        budgetOrStatus: stop.timeLabel || (tone === 'confirmed' ? 'Confirmed' : 'Pending Hold'),
        noteDetails:
          stop.description ||
          `${stop.title} in ${cleanCity} on ${formatBookingDateLong(stop.dateKey)}.`,
        tiltDeg: ((geo.lon * 7) % 6) - 3,
        dateKey: stop.dateKey,
        bookings: [stop],
      });
    }
  });

  // 2. Saved Quick Bookings from Book Me
  savedBookings.forEach((card) => {
    const rawCity = card.city?.trim() || 'Nashville, TN';
    const displayCity = rawCity.toLowerCase() === 'remote' ? 'Nashville, TN (Remote)' : rawCity;
    const shortCity = extractShortCityName(displayCity);
    const geo = geocodeLocation(rawCity.toLowerCase() === 'remote' ? 'Nashville' : rawCity);
    const key = makeKey(shortCity, geo.lat, geo.lon);
    const existing = byCityKey.get(key);
    if (existing) {
      existing.savedCards = [...(existing.savedCards || []), card];
      existing.tone = 'confirmed';
      existing.serviceTag = card.service;
      existing.budgetOrStatus = card.budget ? `$${card.budget}` : existing.budgetOrStatus;
    } else {
      byCityKey.set(key, {
        id: `pin-saved-${card.id}`,
        tone: 'confirmed',
        city: displayCity,
        shortCity,
        country: geo.country,
        lat: geo.lat,
        lon: geo.lon,
        wallX: geo.wallX,
        wallY: geo.wallY,
        headline: card.service,
        serviceTag: `Book Me · ${card.refId}`,
        dateLabel: formatBookingDateLong(card.date),
        budgetOrStatus: card.budget ? `$${card.budget}` : 'Booked',
        noteDetails:
          card.notes?.trim() ||
          `Saved Book Me request for ${card.service} (${card.name || 'Client'}) on ${formatBookingDateLong(card.date)}.`,
        tiltDeg: -2.4,
        dateKey: card.date,
        savedCards: [card],
      });
    }
  });

  // 3. Fan City Stop Requests
  const reqGrouped = new Map<
    string,
    {
      city: string;
      shortCity: string;
      country: string;
      lat: number;
      lon: number;
      wallX: number;
      wallY: number;
      songs: string[];
      count: number;
    }
  >();
  cityRequests.forEach((req) => {
    const cityLabel = req.stateOrCountry ? `${req.city}, ${req.stateOrCountry}` : req.city;
    const shortCity = extractShortCityName(cityLabel);
    const geo = geocodeLocation(cityLabel);
    const key = makeKey(shortCity, geo.lat, geo.lon);
    const cur = reqGrouped.get(key);
    if (cur) {
      cur.count += 1;
      if (req.songTitle && !cur.songs.includes(req.songTitle)) cur.songs.push(req.songTitle);
    } else {
      reqGrouped.set(key, {
        city: cityLabel,
        shortCity,
        country: geo.country,
        lat: geo.lat,
        lon: geo.lon,
        wallX: geo.wallX,
        wallY: geo.wallY,
        songs: req.songTitle ? [req.songTitle] : [],
        count: 1,
      });
    }
  });

  reqGrouped.forEach((group, key) => {
    const existing = byCityKey.get(key);
    if (existing) {
      existing.requestCount = (existing.requestCount || 0) + group.count;
      existing.requestedSongs = group.songs;
    } else {
      byCityKey.set(key, {
        id: `pin-req-${key}`,
        tone: 'request',
        city: group.city,
        shortCity: group.shortCity,
        country: group.country,
        lat: group.lat,
        lon: group.lon,
        wallX: group.wallX,
        wallY: group.wallY,
        headline: group.songs[0] ? `Play "${group.songs[0]}"` : 'Tour Stop Request',
        serviceTag: `${group.count} Fan ${group.count === 1 ? 'Vote' : 'Votes'}`,
        dateLabel: 'Tour Vote',
        budgetOrStatus: 'Open to Book',
        noteDetails: group.songs.length
          ? `Fans requested: ${group.songs.slice(0, 3).join(', ')}. Tap Book Me to lock a show in ${group.shortCity}.`
          : `Fan demand logged for ${group.city}. Tap Book Me to schedule a date.`,
        tiltDeg: 2.8,
        requestCount: group.count,
        requestedSongs: group.songs,
      });
    }
  });

  // 4. Curated Book Me Gallery Hubs
  BOOK_ME_WALL_HUBS.forEach((hub) => {
    const key = makeKey(hub.shortCity, hub.lat, hub.lon);
    const existing = byCityKey.get(key);
    if (existing) {
      existing.wallX = hub.wallX;
      existing.wallY = hub.wallY;
      existing.tiltDeg = hub.tiltDeg;
    } else {
      byCityKey.set(key, { ...hub });
    }
  });

  return Array.from(byCityKey.values());
}
