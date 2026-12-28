/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TourCityRequest } from '../types';
import { cardHex } from './tour/cardColors';
import type { SavedBookingCard } from './tour/QuickBookingSheet';

export interface GlobeScheduledStop {
  id: string;
  title: string;
  locationLabel: string;
  cityLabel?: string;
  dateKey: string;
  timeLabel?: string;
  status?: 'booked' | 'scheduled' | 'pending' | 'livestream';
  categoryLabel?: string;
  description?: string;
  requestCount?: number;
  startISO?: string;
  endISO?: string;
  externalUrl?: string;
  externalLabel?: string;
  viewCount?: number;
}

export type StickyNoteTone =
  | 'confirmed'
  | 'pending'
  | 'request'
  | 'livestream'
  | 'book-me-warm'
  | 'book-me-yellow';
export type MapFilterMode = 'all' | 'livestream' | 'confirmed' | 'requests' | 'open';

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
  timeLabel?: string;
  budgetOrStatus: string;
  noteDetails: string;
  tiltDeg: number;
  dateKey?: string;
  requestCount?: number;
  bookings?: GlobeScheduledStop[];
  savedCards?: SavedBookingCard[];
  /** This visitor's own request, in the card colour they picked */
  cardHex?: string;
  requestedSongs?: string[];
  externalUrl?: string;
  externalLabel?: string;
  viewCount?: number;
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
  livestream: {
    paperHex: '#E9D5FF',
    borderHex: '#9333EA',
    inkHex: '#240C4B',
    mutedInkHex: '#5B21B6',
    pinHex: '#7E22CE',
    label: 'Past Livestream',
  },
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

/** A note's colours: its own card's if it's this visitor's request */
export const notePalette = (note: Pick<StickyNotePin, 'tone' | 'cardHex'>): StickyNotePalette =>
  note.cardHex
    ? { paperHex: note.cardHex, borderHex: '#FFFFFF', inkHex: '#FFFFFF', mutedInkHex: '#FFFFFF', pinHex: '#C82333', label: 'Your request' }
    : STICKY_PALETTES[note.tone];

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

// The flat map everything is drawn on, in its own units
export const SVG_W = 1040;
export const SVG_H = 650;
export const NOTE_W = 158;
export const NOTE_H = 68;

/** Convert gallery-wall coordinates (X: -11.4..11.4, Y: -5.1..5.3) to tight flat 2D SVG coords */
export function wallToSvg(wx: number, wy: number): { x: number; y: number } {
  return {
    x: SVG_W / 2 + wx * 44.5,
    y: SVG_H * 0.515 - wy * 56,
  };
}

export function lonLatToSvg(lon: number, lat: number): { x: number; y: number } {
  const { x, y } = lonLatToWallXY(lon, lat);
  return wallToSvg(x, y);
}

export function ringToPath(ring: [number, number][]): string {
  if (ring.length === 0) return '';
  return (
    ring
      .map(([lon, lat], idx) => {
        const { x, y } = lonLatToSvg(lon, lat);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + ' Z'
  );
}

export function polylineToPath(line: [number, number][]): string {
  if (line.length < 2) return '';
  return line
    .map(([lon, lat], idx) => {
      const { x, y } = lonLatToSvg(lon, lat);
      return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Deterministic light relaxation so enlarged sticky notes stay crisp and never obscure each other */
export function computeNoteLayout(notes: Pick<StickyNotePin, 'id' | 'wallX' | 'wallY'>[], noteW = NOTE_W, noteH = NOTE_H): Map<string, { x: number; y: number }> {
  const boxes = notes.map((note) => {
    const pt = wallToSvg(note.wallX, note.wallY);
    return {
      id: note.id,
      x: Math.max(8, Math.min(SVG_W - noteW - 8, pt.x - noteW / 2)),
      y: Math.max(8, Math.min(SVG_H - noteH - 8, pt.y - noteH / 2)),
    };
  });

  const padX = 6;
  const padY = 6;
  for (let iter = 0; iter < 14; iter++) {
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = noteW + padX - Math.abs(a.x - b.x);
        const overlapY = noteH + padY - Math.abs(a.y - b.y);
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY) {
            const shift = overlapX * 0.52;
            if (a.x <= b.x) {
              a.x -= shift;
              b.x += shift;
            } else {
              a.x += shift;
              b.x -= shift;
            }
          } else {
            const shift = overlapY * 0.52;
            if (a.y <= b.y) {
              a.y -= shift;
              b.y += shift;
            } else {
              a.y += shift;
              b.y -= shift;
            }
          }
          a.x = Math.max(8, Math.min(SVG_W - noteW - 8, a.x));
          a.y = Math.max(8, Math.min(SVG_H - noteH - 8, a.y));
          b.x = Math.max(8, Math.min(SVG_W - noteW - 8, b.x));
          b.y = Math.max(8, Math.min(SVG_H - noteH - 8, b.y));
        }
      }
    }
  }

  const map = new Map<string, { x: number; y: number }>();
  boxes.forEach((b) => map.set(b.id, { x: b.x, y: b.y }));
  return map;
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

/** Clean world map stencil polylines for major international country borders ([lon, lat]) */
export const COUNTRY_BORDER_STENCILS: [number, number][][] = [
  // North America: Alaska–Canada, US–Canada, US–Mexico, Central America
  [[-141.0, 69.6], [-141.0, 60.2], [-135.5, 59.0], [-130.2, 55.8]],
  [[-123.2, 49.0], [-95.2, 49.0], [-89.5, 48.0], [-84.5, 46.5], [-82.5, 42.5], [-79.0, 43.2], [-75.0, 45.0], [-71.0, 45.0], [-67.5, 47.2], [-67.0, 45.1]],
  [[-117.1, 32.5], [-111.0, 31.3], [-108.2, 31.8], [-106.5, 31.8], [-103.5, 29.0], [-101.0, 29.7], [-97.2, 26.0]],
  [[-92.2, 14.8], [-90.5, 16.5], [-89.1, 17.8], [-88.3, 18.0]],
  [[-89.3, 14.4], [-87.5, 13.4], [-85.5, 14.5], [-83.2, 15.0]],
  [[-85.7, 11.1], [-83.7, 10.9]],
  [[-82.9, 9.6], [-82.8, 8.2]],

  // South America: Colombia, Venezuela, Guyanas, Ecuador, Peru, Brazil, Bolivia, Paraguay, Chile, Argentina, Uruguay
  [[-71.8, 11.6], [-72.5, 9.0], [-70.0, 7.0], [-67.5, 6.2], [-66.9, 1.3]],
  [[-66.9, 1.3], [-64.0, 4.2], [-60.7, 5.2], [-59.8, 8.2]],
  [[-60.7, 5.2], [-58.0, 1.8], [-55.5, 2.2], [-52.0, 3.8]],
  [[-57.5, 6.0], [-56.0, 2.2]],
  [[-54.0, 5.7], [-54.2, 2.3]],
  [[-79.0, 1.4], [-75.3, -0.2], [-78.5, -4.5], [-80.4, -3.5]],
  [[-75.3, -0.2], [-70.0, -4.2], [-73.8, -7.5], [-70.6, -9.8], [-69.5, -11.0]],
  [[-69.5, -11.0], [-69.0, -15.5], [-70.3, -18.3]],
  [[-69.5, -11.0], [-65.3, -10.5], [-60.5, -13.8], [-57.8, -19.8], [-54.5, -25.6], [-57.6, -30.2], [-53.4, -33.7]],
  [[-69.4, -17.5], [-67.0, -22.8], [-62.6, -22.2], [-58.2, -20.1]],
  [[-62.6, -22.2], [-57.6, -25.3], [-54.6, -25.6]],
  [[-58.4, -33.8], [-57.6, -30.2]],
  [[-70.3, -18.3], [-67.8, -23.0], [-68.5, -28.0], [-70.0, -33.5], [-71.5, -40.0], [-72.8, -46.5], [-72.0, -52.0], [-68.5, -54.8]],

  // Europe: Iberia, France, Benelux, Germany, Alps, Italy, Nordic, Central & Eastern Europe
  [[-8.9, 41.9], [-6.8, 41.8], [-7.0, 39.0], [-7.4, 37.2]],
  [[-1.8, 43.3], [3.1, 42.4]],
  [[2.5, 51.1], [6.0, 49.5], [8.2, 49.0], [7.5, 47.6], [6.1, 46.2], [7.5, 43.8]],
  [[3.4, 51.4], [6.0, 51.8], [7.1, 53.2]],
  [[6.0, 51.8], [6.0, 49.5]],
  [[8.6, 54.9], [9.8, 54.8]],
  [[7.5, 47.6], [9.6, 47.5], [10.4, 46.6], [8.5, 45.8], [6.8, 46.0]],
  [[9.6, 47.5], [13.5, 48.5], [16.9, 48.2], [16.0, 46.8], [13.7, 46.5], [10.4, 46.6]],
  [[14.2, 53.9], [14.7, 51.0], [12.1, 50.3], [13.8, 48.8]],
  [[14.7, 51.0], [18.9, 49.5], [22.6, 49.1], [23.8, 52.0], [23.5, 54.3], [19.6, 54.4]],
  [[16.9, 48.2], [18.9, 49.5]],
  [[16.9, 48.2], [22.2, 48.4], [21.0, 46.2], [16.5, 46.5]],
  [[13.7, 46.5], [16.5, 46.5], [19.0, 45.8], [18.5, 42.5]],
  [[19.0, 45.8], [22.5, 44.5], [22.5, 41.5], [20.5, 40.5]],
  [[22.2, 48.4], [26.8, 48.2], [29.5, 45.3], [28.5, 43.7], [22.5, 44.5]],
  [[22.5, 44.2], [28.5, 43.7]],
  [[22.5, 41.5], [26.4, 41.7], [26.0, 40.8]],
  [[22.6, 49.1], [23.8, 52.0], [31.5, 52.1], [38.0, 50.0], [39.5, 47.2]],
  [[23.5, 54.3], [28.2, 56.1], [31.5, 52.1]],
  [[21.0, 56.0], [28.2, 56.1], [27.8, 59.4]],
  [[11.4, 59.0], [12.2, 62.5], [15.5, 66.0], [20.5, 69.0], [29.0, 70.0]],
  [[20.5, 69.0], [24.0, 65.8]],
  [[28.8, 69.2], [30.0, 65.0], [31.2, 62.5], [27.8, 60.5]],

  // Africa: Maghreb, Sahel, West, Central, East & Southern Africa
  [[-8.6, 27.7], [-5.0, 30.0], [-1.8, 35.1]],
  [[-16.0, 21.3], [-12.0, 21.3], [-12.0, 26.0], [-8.6, 27.7]],
  [[8.6, 36.8], [9.5, 32.5], [11.5, 33.1]],
  [[9.5, 32.5], [11.8, 23.5], [15.0, 23.0], [25.0, 20.0], [25.0, 31.6]],
  [[25.0, 22.0], [36.8, 22.0]],
  [[-12.0, 21.3], [-5.5, 25.0], [4.2, 19.2], [11.8, 23.5]],
  [[-12.2, 14.8], [-5.5, 15.5], [-5.5, 25.0]],
  [[-16.4, 16.0], [-12.2, 14.8], [-11.5, 12.2]],
  [[-11.5, 12.2], [-8.0, 10.2], [-7.5, 4.5]],
  [[-3.0, 5.1], [-2.8, 11.0], [0.8, 11.0], [1.2, 6.2]],
  [[2.8, 6.4], [3.6, 11.8], [4.2, 14.0], [13.5, 13.7]],
  [[4.2, 19.2], [4.2, 14.0]],
  [[13.5, 13.7], [15.5, 23.0]],
  [[13.5, 13.7], [14.5, 10.0], [11.5, 6.5], [8.8, 4.5]],
  [[14.5, 10.0], [15.5, 7.5], [22.8, 10.8], [24.0, 20.0]],
  [[10.0, 2.2], [16.0, 2.2], [18.5, 4.5], [27.4, 5.0]],
  [[24.0, 10.0], [33.5, 9.5], [35.5, 15.0], [38.0, 17.8]],
  [[33.5, 9.5], [35.0, 4.5], [41.8, 4.0], [48.0, 10.8]],
  [[35.0, 4.5], [31.2, 3.6], [29.6, -1.5], [31.5, -1.0], [34.0, 0.0], [34.0, -1.0], [39.2, -4.6]],
  [[34.0, -1.0], [37.5, -3.2], [39.2, -4.6]],
  [[29.6, -1.5], [29.5, -8.5], [34.5, -10.5], [40.4, -10.5]],
  [[12.2, -5.8], [16.5, -5.8], [21.8, -7.8], [24.0, -10.8], [29.5, -8.5]],
  [[12.2, -17.2], [23.4, -17.8], [24.0, -10.8]],
  [[23.4, -17.8], [28.0, -16.5], [30.4, -15.0], [33.2, -14.0], [35.0, -17.5], [32.8, -22.4]],
  [[20.0, -22.0], [20.0, -28.5], [16.5, -28.6]],
  [[20.0, -22.0], [25.2, -17.8], [29.4, -22.2], [25.8, -25.8], [20.0, -26.8]],
  [[29.4, -22.2], [31.3, -22.4], [32.0, -26.8], [32.8, -26.8]],
  [[29.4, -22.2], [31.2, -22.4]],

  // Middle East & Eurasia: Turkey, Levant, Arabia, Caucasus, Iran, Central Asia, South & East Asia
  [[29.0, 41.0], [35.8, 36.8], [42.4, 37.2], [44.8, 39.5], [41.5, 41.5]],
  [[35.8, 36.8], [36.2, 33.2], [38.8, 33.4], [41.2, 37.2]],
  [[35.0, 31.5], [35.6, 29.5], [39.2, 32.0], [42.0, 32.2], [48.0, 29.8]],
  [[44.8, 39.5], [45.5, 34.5], [48.5, 30.0]],
  [[39.2, 32.0], [35.6, 29.5]],
  [[43.4, 16.5], [48.0, 18.8], [52.0, 19.0], [55.5, 22.0], [56.2, 24.5]],
  [[51.6, 24.0], [55.5, 22.0]],
  [[48.5, 38.8], [54.0, 37.5], [61.2, 35.6], [61.0, 29.8], [61.5, 25.2]],
  [[48.5, 46.5], [53.0, 51.0], [62.0, 54.0], [72.0, 54.5], [82.0, 50.8], [87.2, 49.1]],
  [[53.0, 42.0], [66.0, 41.0], [71.5, 42.5], [80.2, 42.2]],
  [[54.0, 37.5], [66.0, 37.2], [71.0, 37.2], [74.8, 37.2]],
  [[61.2, 35.6], [66.2, 29.5], [71.5, 34.0], [74.8, 37.2]],
  [[68.5, 23.8], [71.0, 27.5], [74.6, 31.5], [74.8, 36.8]],
  [[74.8, 36.8], [79.0, 32.5], [81.0, 30.2], [88.1, 27.8], [92.0, 27.8], [97.3, 28.2]],
  [[80.2, 30.0], [88.1, 26.8]],
  [[88.8, 22.0], [89.0, 26.2], [92.3, 24.8], [92.2, 21.0]],
  [[97.3, 28.2], [94.8, 24.0], [92.3, 21.2]],
  [[97.3, 28.2], [98.8, 24.0], [100.8, 21.5]],
  [[87.2, 49.1], [95.0, 50.5], [106.0, 50.2], [116.5, 49.8], [120.0, 47.0], [110.0, 42.5], [96.0, 43.0], [87.2, 49.1]],
  [[116.5, 49.8], [122.0, 53.3], [130.5, 48.0], [135.0, 48.4], [131.0, 42.6]],
  [[100.8, 21.5], [105.0, 23.0], [108.0, 21.5]],
  [[100.8, 21.5], [98.5, 16.0], [99.2, 10.0]],
  [[100.8, 21.5], [102.5, 17.8], [105.8, 15.0], [107.6, 14.6]],
  [[102.8, 14.2], [105.8, 14.4], [106.2, 11.5], [104.5, 10.4]],
  [[100.2, 6.5], [102.2, 6.2]],
  [[124.2, 40.0], [128.0, 41.5], [130.6, 42.4]],
  [[126.2, 37.9], [128.4, 38.6]],

  // Oceania: Indonesia–Papua New Guinea border
  [[141.0, -2.6], [141.0, -9.1]],
];

/** Crisp internal state & province border stencil lines (US 48 states, Canadian provinces, Australian states) */
export const STATE_BORDER_STENCILS: [number, number][][] = [
  // === UNITED STATES (West Coast & Mountain West) ===
  // WA–OR
  [[-124.0, 46.2], [-119.0, 46.0], [-117.0, 46.0]],
  // OR–CA & ID–NV–UT
  [[-124.2, 42.0], [-111.0, 42.0]],
  // CA–NV–AZ
  [[-120.0, 42.0], [-120.0, 39.0], [-114.6, 35.0], [-114.6, 32.7]],
  // WA–ID & OR–ID
  [[-117.0, 49.0], [-117.0, 42.0]],
  // ID–MT & ID–WY
  [[-116.0, 49.0], [-114.5, 45.5], [-111.0, 44.5], [-111.0, 42.0]],
  // MT–WY
  [[-111.0, 45.0], [-104.0, 45.0]],
  // NV–UT & AZ–UT (Four Corners latitude 37°)
  [[-114.0, 42.0], [-114.0, 37.0]],
  [[-114.6, 37.0], [-102.0, 37.0]],
  // WY–CO & UT–CO
  [[-111.0, 41.0], [-102.0, 41.0]],
  [[-109.0, 41.0], [-109.0, 31.3]], // UT–CO & AZ–NM spine
  // CO–NM & NM–TX
  [[-103.0, 37.0], [-103.0, 32.0], [-106.5, 32.0]],

  // === UNITED STATES (Great Plains & Texas) ===
  // MT/WY/CO eastern border (104° / 102° W)
  [[-104.0, 49.0], [-104.0, 41.0]],
  [[-102.0, 41.0], [-102.0, 36.5]],
  // ND–SD
  [[-104.0, 45.9], [-96.5, 45.9]],
  // SD–NE
  [[-104.0, 43.0], [-96.5, 42.8]],
  // NE–KS
  [[-102.0, 40.0], [-95.3, 40.0]],
  // KS–OK
  [[-102.0, 37.0], [-94.6, 37.0]],
  // OK Panhandle & OK–TX (Red River)
  [[-103.0, 36.5], [-100.0, 36.5], [-100.0, 34.5], [-94.4, 33.6]],

  // === UNITED STATES (Midwest & Mississippi Corridor) ===
  // ND/SD–MN & NE/KS/OK/TX eastern spine
  [[-97.2, 49.0], [-96.5, 43.5], [-95.9, 41.2], [-94.6, 39.1], [-94.6, 36.5], [-94.0, 33.0], [-93.8, 29.7]],
  // MN–IA
  [[-96.5, 43.5], [-91.2, 43.5]],
  // IA–MO
  [[-95.8, 40.6], [-91.5, 40.6]],
  // MO–AR
  [[-94.6, 36.5], [-89.7, 36.5]],
  // AR–LA
  [[-94.0, 33.0], [-91.1, 33.0]],
  // Mississippi River border (MN/WI, IA/IL, MO/IL, MO/KY, AR/TN, AR/MS, LA/MS)
  [[-92.2, 46.8], [-92.8, 44.8], [-91.2, 43.5], [-90.2, 41.8], [-91.4, 40.2], [-90.2, 38.6], [-89.2, 37.0], [-90.1, 35.1], [-91.1, 33.0], [-91.5, 31.0], [-89.7, 31.0], [-89.5, 30.2]],
  // WI–IL
  [[-90.6, 42.5], [-87.8, 42.5]],
  // WI–MI (Upper Peninsula)
  [[-90.4, 46.5], [-87.6, 45.1]],
  // IL–IN & MI–IN/OH
  [[-87.5, 41.8], [-87.5, 38.5], [-88.0, 37.8]],
  [[-86.6, 41.7], [-83.4, 41.7]],
  // IN–OH
  [[-84.8, 41.7], [-84.8, 39.1]],

  // === UNITED STATES (South & Appalachian Spine) ===
  // Ohio River (IL/IN/OH – KY/WV)
  [[-89.2, 37.0], [-87.5, 37.9], [-85.8, 38.3], [-84.5, 39.1], [-82.6, 38.4], [-80.6, 40.6]],
  // KY–TN & VA–NC (36.5° N corridor)
  [[-89.5, 36.5], [-75.9, 36.5]],
  // TN–MS/AL/GA (35° N)
  [[-90.2, 35.0], [-83.1, 35.0]],
  // MS–AL
  [[-88.2, 35.0], [-88.4, 30.3]],
  // AL–GA
  [[-85.6, 35.0], [-85.1, 32.8], [-85.0, 31.0]],
  // AL/GA–FL
  [[-87.6, 31.0], [-85.0, 31.0], [-84.9, 30.7], [-82.0, 30.5], [-81.4, 30.7]],
  // GA–SC (Savannah River)
  [[-83.3, 35.0], [-81.0, 32.0]],
  // NC–SC
  [[-83.1, 35.0], [-81.0, 35.1], [-78.6, 33.9]],
  // TN–NC & KY–VA/WV
  [[-84.3, 35.0], [-81.7, 36.6]],
  [[-83.7, 36.6], [-82.0, 37.5], [-82.6, 38.4]],
  // WV–VA & WV–PA/MD
  [[-82.0, 37.5], [-80.2, 37.4], [-79.2, 38.8], [-77.7, 39.3]],
  [[-80.5, 39.7], [-78.5, 39.7]],

  // === UNITED STATES (Mid-Atlantic & New England) ===
  // PA–MD/DE & PA–NY
  [[-80.5, 39.7], [-75.5, 39.7]],
  [[-79.8, 42.0], [-75.0, 42.0]],
  // VA–MD (Potomac)
  [[-77.7, 39.3], [-76.3, 38.0]],
  // PA–NJ & NY–NJ
  [[-75.5, 39.7], [-75.0, 41.3], [-73.9, 41.0]],
  // NY–VT/MA/CT
  [[-73.3, 45.0], [-73.5, 41.0]],
  // VT–NH & NH–ME
  [[-71.5, 45.0], [-72.5, 42.7]],
  [[-71.0, 45.2], [-70.7, 43.1]],
  // MA–VT/NH & MA–CT/RI
  [[-73.5, 42.7], [-70.8, 42.8]],
  [[-73.5, 42.0], [-71.1, 42.0]],
  [[-71.8, 42.0], [-71.8, 41.3]],

  // === CANADIAN PROVINCES ===
  // YT–NT & BC–YT/NT (60° N)
  [[-136.0, 68.5], [-128.0, 64.0], [-124.0, 60.0]],
  [[-139.0, 60.0], [-95.0, 60.0]],
  // BC–AB
  [[-120.0, 60.0], [-120.0, 54.0], [-114.1, 49.0]],
  // AB–SK & SK–MB & MB–ON & ON–QC
  [[-110.0, 60.0], [-110.0, 49.0]],
  [[-102.0, 60.0], [-101.4, 49.0]],
  [[-89.0, 56.8], [-95.1, 52.8], [-95.1, 49.0]],
  [[-79.5, 51.5], [-79.5, 47.4], [-74.6, 45.0]],
  // NT–NU
  [[-110.0, 69.0], [-102.0, 60.0]],

  // === AUSTRALIAN STATES ===
  // WA–NT/SA (129° E)
  [[129.0, -14.8], [129.0, -31.7]],
  // NT–SA (26° S) & NT–QLD (138° E)
  [[129.0, -26.0], [141.0, -26.0]],
  [[138.0, -16.8], [138.0, -26.0]],
  // SA–QLD/NSW/VIC (141° E)
  [[141.0, -26.0], [141.0, -37.8]],
  // QLD–NSW (29° S) & NSW–VIC
  [[141.0, -29.0], [153.5, -28.2]],
  [[141.0, -34.0], [146.5, -36.0], [149.9, -37.5]],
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

/** "Atlanta, GA" or "Tokyo, Japan": the city with its state, or its country when there isn't one */
export function placeName(pin: Pick<StickyNotePin, 'city' | 'shortCity' | 'country' | 'tone'>): string {
  if (pin.tone === 'livestream') return 'Live on Twitch';
  const city = pin.city.trim();
  if (/,\s*\S/.test(city)) return city;
  return pin.country && !city.toLowerCase().includes(pin.country.toLowerCase()) ? `${city || pin.shortCity}, ${pin.country}` : city || pin.shortCity;
}

/** When he's there and how it stands: "Dec 30, 2026, booked" */
export function stopLine(pin: Pick<StickyNotePin, 'dateLabel' | 'tone' | 'requestCount' | 'bookings'>): string {
  if (pin.tone === 'confirmed' || pin.tone === 'pending') {
    const more = (pin.bookings?.length ?? 1) - 1;
    const day = more > 0 ? `${formatBookingDateLong(pin.bookings!.map((stop) => stop.dateKey).sort()[0])} and ${more} more` : pin.dateLabel;
    return `${day}, ${pin.tone === 'confirmed' ? 'booked' : 'on hold'}`;
  }
  if (pin.tone === 'livestream') return `${pin.dateLabel}, past stream`;
  if (pin.tone === 'request') return pin.requestCount && pin.requestCount > 1 ? `${pin.requestCount} fans want a show` : 'A fan wants a show';
  return 'Open to book';
}

/** The places on his tour: dates first, soonest on top, then where fans want him, then anywhere he's open to */
export function tourStops(pins: StickyNotePin[]): StickyNotePin[] {
  const rank: Record<StickyNoteTone, number> = { confirmed: 0, pending: 0, request: 1, 'book-me-warm': 2, 'book-me-yellow': 2, livestream: 3 };
  return [...pins].sort((a, b) => rank[a.tone] - rank[b.tone] || (a.dateKey ?? '9').localeCompare(b.dateKey ?? '9'));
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

/** Curated well-spaced global Book Me hubs so the tour map stays crisp and uncluttered */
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
    tiltDeg: -2.0,
  },
  {
    id: 'hub-los-angeles',
    tone: 'book-me-warm',
    city: 'Los Angeles, CA',
    shortCity: 'Los Angeles',
    country: 'USA',
    lat: 34.0522,
    lon: -118.2437,
    wallX: -11.1,
    wallY: 1.55,
    serviceTag: 'Music Video · Brand',
    headline: 'West Coast Bookings',
    dateLabel: 'Fly-In Open',
    budgetOrStatus: 'Custom Budget',
    noteDetails: 'Music videos, fashion lookbooks, studio features, listening parties & brand appearances.',
    tiltDeg: 2.0,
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
    tiltDeg: 2.2,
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
    tiltDeg: -1.8,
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
    tiltDeg: -2.0,
  },
  {
    id: 'hub-paris',
    tone: 'book-me-yellow',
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
    tiltDeg: 2.0,
  },
  {
    id: 'hub-tokyo',
    tone: 'book-me-warm',
    city: 'Tokyo, Japan',
    shortCity: 'Tokyo',
    country: 'Japan',
    lat: 35.6762,
    lon: 139.6503,
    wallX: 11.2,
    wallY: 2.35,
    serviceTag: 'Pop-Up · Merch',
    headline: 'Asia Tour & Capsule',
    dateLabel: 'Intl Booking',
    budgetOrStatus: 'Open Inquiry',
    noteDetails: 'Limited merch pop-ups, live sets, visual shoots & streetwear drops.',
    tiltDeg: -2.0,
  },
];

export function buildStickyNotePins(
  scheduledStops: GlobeScheduledStop[],
  savedBookings: SavedBookingCard[],
  cityRequests: TourCityRequest[],
  pastLivestreams: GlobeScheduledStop[] = []
): StickyNotePin[] {
  const byCityKey = new Map<string, StickyNotePin>();
  const livestreamPins: StickyNotePin[] = [];
  const makeKey = (shortCity: string, lat: number, lon: number) =>
    `${shortCity.toLowerCase()}|${Math.round(lat)}|${Math.round(lon)}`;

  // 0. Consolidated Purple Previous Livestream Pin (clean single pin on map holding all past Twitch replays)
  const sortedStreams = [...pastLivestreams].sort((a, b) =>
    b.dateKey > a.dateKey ? 1 : b.dateKey < a.dateKey ? -1 : 0
  );
  if (sortedStreams.length > 0) {
    const latest = sortedStreams[0];
    livestreamPins.push({
      id: 'pin-livestream-twitch-hub',
      tone: 'livestream',
      city: 'Twitch · Nashville, TN',
      shortCity:
        sortedStreams.length > 1
          ? `Twitch (${sortedStreams.length})`
          : 'Twitch Live',
      country: 'USA',
      lat: 39.2,
      lon: -91.5,
      wallX: -6.9,
      wallY: 4.5,
      headline: latest.title || 'Previous Twitch Livestreams',
      serviceTag: `${sortedStreams.length} Past ${sortedStreams.length === 1 ? 'Livestream' : 'Livestreams'}`,
      dateLabel: formatBookingDateLong(latest.dateKey),
      timeLabel: latest.timeLabel || 'Past Stream',
      budgetOrStatus:
        latest.viewCount && latest.viewCount > 0
          ? `${latest.viewCount.toLocaleString()} views`
          : 'Replay Live',
      noteDetails:
        sortedStreams.length > 1
          ? `Latest replay from ${formatBookingDateLong(latest.dateKey)} plus ${sortedStreams.length - 1} more recorded Twitch streams below.`
          : latest.description ||
            `Previous Twitch livestream recorded on ${formatBookingDateLong(latest.dateKey)}.`,
      tiltDeg: -1.6,
      dateKey: latest.dateKey,
      bookings: sortedStreams,
      externalUrl: latest.externalUrl || 'https://www.twitch.tv/biggs717o/videos',
      externalLabel: 'Watch Latest Replay',
      viewCount: latest.viewCount,
    });
  }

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
      if (!existing.timeLabel && stop.timeLabel) existing.timeLabel = stop.timeLabel;
      if (!existing.externalUrl && stop.externalUrl) {
        existing.externalUrl = stop.externalUrl;
        existing.externalLabel = stop.externalLabel || 'Book Tickets';
      }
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
        timeLabel: stop.timeLabel,
        budgetOrStatus: stop.timeLabel || (tone === 'confirmed' ? 'Confirmed' : 'Pending Hold'),
        noteDetails:
          stop.description ||
          `${stop.title} in ${cleanCity} on ${formatBookingDateLong(stop.dateKey)}.`,
        tiltDeg: ((geo.lon * 7) % 6) - 3,
        dateKey: stop.dateKey,
        bookings: [stop],
        externalUrl: stop.externalUrl,
        externalLabel: stop.externalLabel,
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
        cardHex: cardHex(card.theme),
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

  const priorityPins: StickyNotePin[] = [];
  const otherPins: StickyNotePin[] = [];
  byCityKey.forEach((pin) => {
    if (pin.tone === 'confirmed' || pin.tone === 'pending' || pin.tone === 'request') {
      priorityPins.push(pin);
    } else {
      otherPins.push(pin);
    }
  });

  return [...livestreamPins, ...priorityPins, ...otherPins];
}
