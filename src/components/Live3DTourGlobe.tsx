/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isMobileOrLowMemDevice, releaseCanvas } from '../dressup/utils/mobilePerf';
import {
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Globe2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { TourCityRequest } from '../types';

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

interface Live3DTourGlobeProps {
  scheduledStops: GlobeScheduledStop[];
  cityRequests: TourCityRequest[];
  onSelectDateKey?: (dateKey: string) => void;
  onAddBookingToCalendar?: (stop: GlobeScheduledStop) => void;
  onRequestCityStop?: (city: string, country: string) => void;
  onBookCity?: (city: string, country: string) => void;
}

interface GlobeTerritory {
  id: string;
  name: string;
  shortLabel: string;
  hubCity: string;
  country: string;
  lat: number;
  lon: number;
  /** Equirectangular polygon ring in [lon, lat] degrees */
  poly: [number, number][];
  isUsState?: boolean;
}

interface GlobePinData {
  id: string;
  kind: 'scheduled' | 'request';
  status?: 'booked' | 'scheduled' | 'pending';
  city: string;
  shortCity: string;
  country: string;
  lat: number;
  lon: number;
  title: string;
  subtitle: string;
  dateKey?: string;
  requestCount?: number;
  territoryId?: string;
  bookings?: GlobeScheduledStop[];
}

function extractCleanCityName(locationLabel: string, fallback = 'Nashville, TN'): string {
  const cleaned = (locationLabel || '').split('·')[0].trim();
  return cleaned || fallback;
}

function extractShortCityName(cityLabel: string): string {
  const firstPart = (cityLabel || '').split(',')[0].split('·')[0].trim();
  return firstPart || cityLabel || 'City';
}

function formatBookingDateLong(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Module-scope reusable scratch vectors to guarantee zero GC inside the per-frame render loop
const _pinLocalPos = new THREE.Vector3();
const _pinWorldPos = new THREE.Vector3();
const _pinWorldNormal = new THREE.Vector3();
const _globeCenterWorld = new THREE.Vector3();
const _camToPinDir = new THREE.Vector3();
const _pinProjNdc = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

const SCRATCHED_STORAGE_KEY = 'thewclubbiggs_globe_scratched_live_v2';

// Curated global countries & US touring states with clean stylized equirectangular polygons
const GLOBE_TERRITORIES: GlobeTerritory[] = [
  // --- UNITED STATES KEY TOURING REGIONS ---
  {
    id: 'us-wa',
    name: 'Washington',
    shortLabel: 'WA',
    hubCity: 'Seattle',
    country: 'USA',
    lat: 47.4,
    lon: -120.5,
    isUsState: true,
    poly: [
      [-124.7, 48.9],
      [-117.0, 48.9],
      [-117.0, 45.9],
      [-124.0, 46.2],
    ],
  },
  {
    id: 'us-ca',
    name: 'California',
    shortLabel: 'CA',
    hubCity: 'Los Angeles',
    country: 'USA',
    lat: 36.8,
    lon: -119.5,
    isUsState: true,
    poly: [
      [-124.4, 42.0],
      [-120.0, 42.0],
      [-120.0, 39.0],
      [-114.6, 35.0],
      [-114.7, 32.7],
      [-117.2, 32.5],
      [-121.8, 36.4],
      [-123.7, 39.0],
    ],
  },
  {
    id: 'us-nv',
    name: 'Nevada',
    shortLabel: 'NV',
    hubCity: 'Las Vegas',
    country: 'USA',
    lat: 39.0,
    lon: -116.8,
    isUsState: true,
    poly: [
      [-120.0, 42.0],
      [-114.0, 42.0],
      [-114.0, 36.0],
      [-114.6, 35.0],
      [-120.0, 39.0],
    ],
  },
  {
    id: 'us-az',
    name: 'Arizona',
    shortLabel: 'AZ',
    hubCity: 'Phoenix',
    country: 'USA',
    lat: 34.2,
    lon: -111.7,
    isUsState: true,
    poly: [
      [-114.6, 37.0],
      [-109.0, 37.0],
      [-109.0, 31.3],
      [-111.1, 31.3],
      [-114.7, 32.7],
    ],
  },
  {
    id: 'us-co',
    name: 'Colorado',
    shortLabel: 'CO',
    hubCity: 'Denver',
    country: 'USA',
    lat: 39.0,
    lon: -105.5,
    isUsState: true,
    poly: [
      [-109.0, 41.0],
      [-102.0, 41.0],
      [-102.0, 37.0],
      [-109.0, 37.0],
    ],
  },
  {
    id: 'us-tx',
    name: 'Texas',
    shortLabel: 'TX',
    hubCity: 'Houston',
    country: 'USA',
    lat: 31.2,
    lon: -99.3,
    isUsState: true,
    poly: [
      [-103.0, 36.5],
      [-100.0, 36.5],
      [-100.0, 34.4],
      [-94.4, 33.6],
      [-93.8, 29.7],
      [-97.2, 26.0],
      [-99.5, 27.6],
      [-102.2, 29.8],
      [-106.5, 31.8],
      [-103.0, 32.0],
    ],
  },
  {
    id: 'us-la',
    name: 'Louisiana',
    shortLabel: 'LA',
    hubCity: 'New Orleans',
    country: 'USA',
    lat: 30.9,
    lon: -91.9,
    isUsState: true,
    poly: [
      [-94.0, 33.0],
      [-91.0, 33.0],
      [-89.2, 29.2],
      [-93.8, 29.7],
    ],
  },
  {
    id: 'us-il',
    name: 'Illinois',
    shortLabel: 'IL',
    hubCity: 'Chicago',
    country: 'USA',
    lat: 40.2,
    lon: -89.2,
    isUsState: true,
    poly: [
      [-90.6, 42.5],
      [-87.5, 42.5],
      [-87.5, 37.9],
      [-89.2, 37.0],
      [-91.4, 40.4],
    ],
  },
  {
    id: 'us-tn',
    name: 'Tennessee',
    shortLabel: 'TN',
    hubCity: 'Nashville',
    country: 'USA',
    lat: 35.85,
    lon: -86.4,
    isUsState: true,
    poly: [
      [-90.2, 36.6],
      [-81.8, 36.6],
      [-83.8, 35.0],
      [-90.3, 35.0],
    ],
  },
  {
    id: 'us-ga',
    name: 'Georgia',
    shortLabel: 'GA',
    hubCity: 'Atlanta',
    country: 'USA',
    lat: 32.7,
    lon: -83.4,
    isUsState: true,
    poly: [
      [-85.6, 35.0],
      [-83.1, 35.0],
      [-80.9, 32.0],
      [-81.5, 30.7],
      [-84.9, 30.7],
    ],
  },
  {
    id: 'us-fl',
    name: 'Florida',
    shortLabel: 'FL',
    hubCity: 'Miami',
    country: 'USA',
    lat: 28.0,
    lon: -81.8,
    isUsState: true,
    poly: [
      [-87.5, 31.0],
      [-81.4, 30.7],
      [-80.0, 25.6],
      [-81.5, 25.3],
      [-82.8, 28.4],
      [-85.0, 29.8],
    ],
  },
  {
    id: 'us-nc',
    name: 'North Carolina',
    shortLabel: 'NC',
    hubCity: 'Charlotte',
    country: 'USA',
    lat: 35.6,
    lon: -79.4,
    isUsState: true,
    poly: [
      [-83.8, 36.5],
      [-75.8, 36.5],
      [-76.0, 34.7],
      [-78.5, 33.9],
      [-83.1, 35.0],
    ],
  },
  {
    id: 'us-ny',
    name: 'New York',
    shortLabel: 'NY',
    hubCity: 'New York',
    country: 'USA',
    lat: 42.6,
    lon: -75.4,
    isUsState: true,
    poly: [
      [-79.8, 42.9],
      [-76.2, 44.3],
      [-73.3, 45.0],
      [-73.5, 40.7],
      [-75.2, 41.9],
      [-79.8, 42.0],
    ],
  },
  {
    id: 'us-pa',
    name: 'Pennsylvania',
    shortLabel: 'PA',
    hubCity: 'Philadelphia',
    country: 'USA',
    lat: 40.9,
    lon: -77.6,
    isUsState: true,
    poly: [
      [-80.5, 42.2],
      [-75.1, 42.0],
      [-74.8, 39.8],
      [-80.5, 39.7],
    ],
  },
  {
    id: 'us-ma',
    name: 'Massachusetts',
    shortLabel: 'MA',
    hubCity: 'Boston',
    country: 'USA',
    lat: 42.3,
    lon: -71.8,
    isUsState: true,
    poly: [
      [-73.4, 42.8],
      [-70.6, 42.8],
      [-70.0, 41.7],
      [-73.4, 42.0],
    ],
  },
  // --- INTERNATIONAL COUNTRIES ---
  {
    id: 'ca',
    name: 'Canada',
    shortLabel: 'CANADA',
    hubCity: 'Toronto',
    country: 'Canada',
    lat: 56.5,
    lon: -102.0,
    poly: [
      [-140.0, 69.0],
      [-125.0, 70.5],
      [-95.0, 71.0],
      [-78.0, 63.0],
      [-60.0, 60.0],
      [-55.0, 52.0],
      [-64.0, 45.0],
      [-74.0, 45.0],
      [-83.0, 43.0],
      [-95.0, 49.0],
      [-124.5, 49.0],
      [-134.0, 58.0],
    ],
  },
  {
    id: 'mx',
    name: 'Mexico',
    shortLabel: 'MEXICO',
    hubCity: 'Mexico City',
    country: 'Mexico',
    lat: 23.6,
    lon: -102.5,
    poly: [
      [-117.0, 32.5],
      [-106.5, 31.8],
      [-97.2, 26.0],
      [-96.0, 19.0],
      [-87.0, 21.4],
      [-88.5, 18.0],
      [-92.2, 14.8],
      [-104.5, 19.2],
      [-110.5, 24.5],
      [-114.5, 31.2],
    ],
  },
  {
    id: 'co',
    name: 'Colombia',
    shortLabel: 'COLOMBIA',
    hubCity: 'Bogotá',
    country: 'Colombia',
    lat: 4.6,
    lon: -74.1,
    poly: [
      [-78.5, 9.0],
      [-71.5, 11.8],
      [-67.5, 6.0],
      [-70.0, -3.0],
      [-78.8, 1.5],
    ],
  },
  {
    id: 'br',
    name: 'Brazil',
    shortLabel: 'BRAZIL',
    hubCity: 'São Paulo',
    country: 'Brazil',
    lat: -11.5,
    lon: -52.5,
    poly: [
      [-70.0, 2.0],
      [-60.0, 4.5],
      [-50.0, 2.0],
      [-35.0, -6.0],
      [-38.5, -15.0],
      [-43.0, -23.0],
      [-53.0, -33.0],
      [-58.0, -27.0],
      [-61.0, -14.0],
      [-73.0, -7.5],
    ],
  },
  {
    id: 'ar',
    name: 'Argentina',
    shortLabel: 'ARGENTINA',
    hubCity: 'Buenos Aires',
    country: 'Argentina',
    lat: -35.5,
    lon: -64.5,
    poly: [
      [-66.5, -22.0],
      [-57.5, -27.5],
      [-57.5, -38.0],
      [-67.0, -54.5],
      [-71.5, -52.0],
      [-70.0, -36.0],
      [-68.0, -24.0],
    ],
  },
  {
    id: 'gb',
    name: 'United Kingdom',
    shortLabel: 'UK',
    hubCity: 'London',
    country: 'UK',
    lat: 53.8,
    lon: -1.8,
    poly: [
      [-5.5, 58.6],
      [-1.5, 57.6],
      [1.7, 52.5],
      [1.3, 51.0],
      [-5.3, 50.1],
      [-5.0, 54.8],
    ],
  },
  {
    id: 'fr',
    name: 'France',
    shortLabel: 'FRANCE',
    hubCity: 'Paris',
    country: 'France',
    lat: 46.7,
    lon: 2.3,
    poly: [
      [-4.6, 48.4],
      [2.5, 51.0],
      [7.8, 48.9],
      [7.3, 43.7],
      [3.1, 42.5],
      [-1.8, 43.4],
      [-2.0, 46.2],
    ],
  },
  {
    id: 'es',
    name: 'Spain',
    shortLabel: 'SPAIN',
    hubCity: 'Madrid',
    country: 'Spain',
    lat: 40.3,
    lon: -3.7,
    poly: [
      [-9.2, 43.4],
      [-1.8, 43.4],
      [3.2, 42.4],
      [0.6, 38.6],
      [-5.6, 36.0],
      [-9.0, 37.2],
      [-8.8, 41.8],
    ],
  },
  {
    id: 'de',
    name: 'Germany',
    shortLabel: 'GERMANY',
    hubCity: 'Berlin',
    country: 'Germany',
    lat: 51.2,
    lon: 10.4,
    poly: [
      [6.2, 53.6],
      [14.2, 54.0],
      [14.9, 50.8],
      [13.4, 47.6],
      [7.6, 47.6],
      [6.0, 50.8],
    ],
  },
  {
    id: 'it',
    name: 'Italy',
    shortLabel: 'ITALY',
    hubCity: 'Milan',
    country: 'Italy',
    lat: 42.7,
    lon: 12.6,
    poly: [
      [7.0, 45.8],
      [13.7, 46.5],
      [13.8, 44.0],
      [18.4, 40.2],
      [15.6, 37.9],
      [12.3, 41.8],
      [8.8, 44.4],
    ],
  },
  {
    id: 'nl',
    name: 'Netherlands',
    shortLabel: 'NL',
    hubCity: 'Amsterdam',
    country: 'Netherlands',
    lat: 52.2,
    lon: 5.3,
    poly: [
      [3.5, 53.4],
      [7.1, 53.3],
      [6.7, 51.0],
      [3.4, 51.4],
    ],
  },
  {
    id: 'se',
    name: 'Sweden',
    shortLabel: 'SWEDEN',
    hubCity: 'Stockholm',
    country: 'Sweden',
    lat: 62.0,
    lon: 15.8,
    poly: [
      [11.2, 58.0],
      [14.0, 68.5],
      [23.5, 66.0],
      [19.0, 59.0],
      [16.0, 55.5],
      [12.5, 55.8],
    ],
  },
  {
    id: 'ng',
    name: 'Nigeria',
    shortLabel: 'NIGERIA',
    hubCity: 'Lagos',
    country: 'Nigeria',
    lat: 9.2,
    lon: 8.2,
    poly: [
      [2.8, 13.7],
      [14.2, 13.5],
      [13.0, 6.2],
      [8.5, 4.4],
      [2.8, 6.4],
    ],
  },
  {
    id: 'eg',
    name: 'Egypt',
    shortLabel: 'EGYPT',
    hubCity: 'Cairo',
    country: 'Egypt',
    lat: 26.8,
    lon: 30.8,
    poly: [
      [25.0, 31.6],
      [34.5, 31.2],
      [36.8, 22.0],
      [25.0, 22.0],
    ],
  },
  {
    id: 'za',
    name: 'South Africa',
    shortLabel: 'S. AFRICA',
    hubCity: 'Johannesburg',
    country: 'South Africa',
    lat: -29.0,
    lon: 24.5,
    poly: [
      [16.5, -28.6],
      [20.0, -24.5],
      [31.5, -22.5],
      [32.8, -27.0],
      [28.0, -33.0],
      [18.4, -34.4],
    ],
  },
  {
    id: 'ae',
    name: 'United Arab Emirates',
    shortLabel: 'UAE',
    hubCity: 'Dubai',
    country: 'UAE',
    lat: 24.2,
    lon: 54.4,
    poly: [
      [51.6, 24.2],
      [56.3, 26.0],
      [56.2, 22.8],
      [51.8, 22.7],
    ],
  },
  {
    id: 'in',
    name: 'India',
    shortLabel: 'INDIA',
    hubCity: 'Mumbai',
    country: 'India',
    lat: 21.8,
    lon: 79.0,
    poly: [
      [68.2, 24.0],
      [74.5, 34.0],
      [80.0, 30.5],
      [88.5, 27.0],
      [95.0, 27.5],
      [88.5, 21.6],
      [80.3, 13.0],
      [77.5, 8.1],
      [72.6, 19.2],
    ],
  },
  {
    id: 'jp',
    name: 'Japan',
    shortLabel: 'JAPAN',
    hubCity: 'Tokyo',
    country: 'Japan',
    lat: 36.2,
    lon: 138.3,
    poly: [
      [130.0, 31.2],
      [136.5, 34.0],
      [141.0, 35.8],
      [145.0, 44.0],
      [141.0, 45.2],
      [139.0, 39.5],
      [134.5, 35.5],
      [129.5, 33.4],
    ],
  },
  {
    id: 'kr',
    name: 'South Korea',
    shortLabel: 'KOREA',
    hubCity: 'Seoul',
    country: 'South Korea',
    lat: 36.4,
    lon: 127.8,
    poly: [
      [126.1, 38.0],
      [128.9, 38.2],
      [129.4, 35.1],
      [126.2, 34.4],
    ],
  },
  {
    id: 'au',
    name: 'Australia',
    shortLabel: 'AUSTRALIA',
    hubCity: 'Sydney',
    country: 'Australia',
    lat: -25.0,
    lon: 134.5,
    poly: [
      [113.5, -22.0],
      [129.0, -14.0],
      [136.5, -12.0],
      [142.5, -11.0],
      [153.5, -28.0],
      [149.8, -37.5],
      [138.0, -35.8],
      [128.0, -31.8],
      [115.0, -34.2],
    ],
  },
  {
    id: 'nz',
    name: 'New Zealand',
    shortLabel: 'NZ',
    hubCity: 'Auckland',
    country: 'New Zealand',
    lat: -41.2,
    lon: 173.2,
    poly: [
      [172.6, -34.4],
      [178.5, -37.7],
      [174.8, -41.4],
      [168.4, -46.6],
      [166.5, -45.5],
      [171.4, -41.8],
      [174.0, -38.6],
    ],
  },
];

// Background continental silhouettes so the entire world globe looks geographically cohesive
const BASE_CONTINENTS: [number, number][][] = [
  // North America mainland
  [
    [-165, 65], [-145, 70], [-125, 71], [-95, 71], [-76, 62], [-58, 56],
    [-62, 46], [-70, 42], [-76, 35], [-81, 25], [-84, 30], [-90, 29],
    [-97, 26], [-96, 19], [-87, 21], [-83, 10], [-78, 8], [-85, 11],
    [-94, 15], [-105, 19], [-115, 29], [-122, 37], [-125, 48], [-136, 58], [-152, 60],
  ],
  // Greenland
  [[-52, 60], [-42, 60], [-20, 72], [-22, 82], [-55, 81], [-68, 76], [-56, 68]],
  // South America
  [
    [-79, 9], [-72, 12], [-60, 8], [-50, 1], [-35, -6], [-39, -18],
    [-48, -26], [-56, -35], [-66, -54], [-74, -52], [-72, -36], [-71, -18], [-81, -4],
  ],
  // Europe
  [
    [-9.5, 37], [-9.2, 43.5], [-4.5, 48.5], [2, 51], [8, 54], [12, 58],
    [15, 68], [28, 71], [42, 67], [40, 47], [28, 41], [23, 37],
    [18, 40], [12, 44], [6, 43], [0, 38], [-6, 36],
  ],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 35.8], [10, 37], [15, 32], [32, 31.5],
    [43, 12], [51, 11.5], [41, -2], [40, -15], [33, -26], [26, -34],
    [18.4, -34.4], [14, -22], [12, -6], [8.5, 4.4], [-4, 5], [-15, 11],
  ],
  // Madagascar
  [[44, -25], [47, -25], [50, -13], [48, -12], [44, -18]],
  // Asia
  [
    [28, 41], [40, 47], [42, 67], [70, 72], [105, 76], [142, 72],
    [172, 66], [162, 54], [140, 52], [131, 42], [122, 38], [122, 30],
    [114, 22], [108, 12], [100, 14], [103, 2], [98, 16], [89, 22],
    [80, 13], [77, 8], [72, 20], [66, 25], [56, 26], [50, 29], [36, 36],
  ],
  // Indonesia / SE Islands
  [[96, 5], [106, -6], [120, -8], [128, -5], [118, 2], [104, 1]],
  // Australia
  [
    [113.5, -22], [129, -14], [136.5, -12], [142.5, -11], [153.5, -28],
    [149.8, -37.5], [138, -35.8], [128, -31.8], [115, -34.2],
  ],
  // Antarctica subtle polar ring
  [[-180, -72], [-120, -73], [-60, -68], [0, -71], [60, -69], [120, -67], [180, -72], [180, -89], [-180, -89]],
];

// City lookup for geocoding scheduled tour stops & fan city requests
const CITY_COORDS: Record<string, { lat: number; lon: number; country: string; territoryId?: string }> = {
  nashville: { lat: 36.1627, lon: -86.7816, country: 'USA', territoryId: 'us-tn' },
  memphis: { lat: 35.1495, lon: -90.049, country: 'USA', territoryId: 'us-tn' },
  knoxville: { lat: 35.9606, lon: -83.9207, country: 'USA', territoryId: 'us-tn' },
  tennessee: { lat: 35.85, lon: -86.4, country: 'USA', territoryId: 'us-tn' },
  atlanta: { lat: 33.749, lon: -84.388, country: 'USA', territoryId: 'us-ga' },
  georgia: { lat: 32.7, lon: -83.4, country: 'USA', territoryId: 'us-ga' },
  'los angeles': { lat: 34.0522, lon: -118.2437, country: 'USA', territoryId: 'us-ca' },
  'san diego': { lat: 32.7157, lon: -117.1611, country: 'USA', territoryId: 'us-ca' },
  la: { lat: 34.0522, lon: -118.2437, country: 'USA', territoryId: 'us-ca' },
  california: { lat: 36.8, lon: -119.5, country: 'USA', territoryId: 'us-ca' },
  'san francisco': { lat: 37.7749, lon: -122.4194, country: 'USA', territoryId: 'us-ca' },
  'new york': { lat: 40.7128, lon: -74.006, country: 'USA', territoryId: 'us-ny' },
  nyc: { lat: 40.7128, lon: -74.006, country: 'USA', territoryId: 'us-ny' },
  brooklyn: { lat: 40.6782, lon: -73.9442, country: 'USA', territoryId: 'us-ny' },
  miami: { lat: 25.7617, lon: -80.1918, country: 'USA', territoryId: 'us-fl' },
  orlando: { lat: 28.5383, lon: -81.3792, country: 'USA', territoryId: 'us-fl' },
  tampa: { lat: 27.9506, lon: -82.4572, country: 'USA', territoryId: 'us-fl' },
  florida: { lat: 28.0, lon: -81.8, country: 'USA', territoryId: 'us-fl' },
  houston: { lat: 29.7604, lon: -95.3698, country: 'USA', territoryId: 'us-tx' },
  dallas: { lat: 32.7767, lon: -96.797, country: 'USA', territoryId: 'us-tx' },
  austin: { lat: 30.2672, lon: -97.7431, country: 'USA', territoryId: 'us-tx' },
  'san antonio': { lat: 29.4241, lon: -98.4936, country: 'USA', territoryId: 'us-tx' },
  texas: { lat: 31.2, lon: -99.3, country: 'USA', territoryId: 'us-tx' },
  chicago: { lat: 41.8781, lon: -87.6298, country: 'USA', territoryId: 'us-il' },
  detroit: { lat: 42.3314, lon: -83.0458, country: 'USA', territoryId: 'us-il' },
  seattle: { lat: 47.6062, lon: -122.3321, country: 'USA', territoryId: 'us-wa' },
  portland: { lat: 45.5152, lon: -122.6784, country: 'USA', territoryId: 'us-wa' },
  'las vegas': { lat: 36.1699, lon: -115.1398, country: 'USA', territoryId: 'us-nv' },
  phoenix: { lat: 33.4484, lon: -112.074, country: 'USA', territoryId: 'us-az' },
  denver: { lat: 39.7392, lon: -104.9903, country: 'USA', territoryId: 'us-co' },
  'new orleans': { lat: 29.9511, lon: -90.0715, country: 'USA', territoryId: 'us-la' },
  charlotte: { lat: 35.2271, lon: -80.8431, country: 'USA', territoryId: 'us-nc' },
  raleigh: { lat: 35.7796, lon: -78.6382, country: 'USA', territoryId: 'us-nc' },
  philadelphia: { lat: 39.9526, lon: -75.1652, country: 'USA', territoryId: 'us-pa' },
  pittsburgh: { lat: 40.4406, lon: -79.9959, country: 'USA', territoryId: 'us-pa' },
  'washington dc': { lat: 38.9072, lon: -77.0369, country: 'USA', territoryId: 'us-pa' },
  boston: { lat: 42.3601, lon: -71.0589, country: 'USA', territoryId: 'us-ma' },
  toronto: { lat: 43.6532, lon: -79.3832, country: 'Canada', territoryId: 'ca' },
  montreal: { lat: 45.5017, lon: -73.5673, country: 'Canada', territoryId: 'ca' },
  vancouver: { lat: 49.2827, lon: -123.1207, country: 'Canada', territoryId: 'ca' },
  'mexico city': { lat: 19.4326, lon: -99.1332, country: 'Mexico', territoryId: 'mx' },
  bogota: { lat: 4.711, lon: -74.0721, country: 'Colombia', territoryId: 'co' },
  'sao paulo': { lat: -23.5505, lon: -46.6333, country: 'Brazil', territoryId: 'br' },
  rio: { lat: -22.9068, lon: -43.1729, country: 'Brazil', territoryId: 'br' },
  'buenos aires': { lat: -34.6037, lon: -58.3816, country: 'Argentina', territoryId: 'ar' },
  london: { lat: 51.5074, lon: -0.1278, country: 'UK', territoryId: 'gb' },
  manchester: { lat: 53.4808, lon: -2.2426, country: 'UK', territoryId: 'gb' },
  paris: { lat: 48.8566, lon: 2.3522, country: 'France', territoryId: 'fr' },
  madrid: { lat: 40.4168, lon: -3.7038, country: 'Spain', territoryId: 'es' },
  barcelona: { lat: 41.3851, lon: 2.1734, country: 'Spain', territoryId: 'es' },
  berlin: { lat: 52.52, lon: 13.405, country: 'Germany', territoryId: 'de' },
  milan: { lat: 45.4642, lon: 9.19, country: 'Italy', territoryId: 'it' },
  rome: { lat: 41.9028, lon: 12.4964, country: 'Italy', territoryId: 'it' },
  amsterdam: { lat: 52.3676, lon: 4.9041, country: 'Netherlands', territoryId: 'nl' },
  stockholm: { lat: 59.3293, lon: 18.0686, country: 'Sweden', territoryId: 'se' },
  lagos: { lat: 6.5244, lon: 3.3792, country: 'Nigeria', territoryId: 'ng' },
  cairo: { lat: 30.0444, lon: 31.2357, country: 'Egypt', territoryId: 'eg' },
  johannesburg: { lat: -26.2041, lon: 28.0473, country: 'South Africa', territoryId: 'za' },
  dubai: { lat: 25.2048, lon: 55.2708, country: 'UAE', territoryId: 'ae' },
  mumbai: { lat: 19.076, lon: 72.8777, country: 'India', territoryId: 'in' },
  tokyo: { lat: 35.6762, lon: 139.6503, country: 'Japan', territoryId: 'jp' },
  seoul: { lat: 37.5665, lon: 126.978, country: 'South Korea', territoryId: 'kr' },
  sydney: { lat: -33.8688, lon: 151.2093, country: 'Australia', territoryId: 'au' },
  melbourne: { lat: -37.8136, lon: 144.9631, country: 'Australia', territoryId: 'au' },
  auckland: { lat: -36.8509, lon: 174.7645, country: 'New Zealand', territoryId: 'nz' },
};

const CITY_COORD_ENTRIES = Object.entries(CITY_COORDS).sort((a, b) => b[0].length - a[0].length);

function geocodeLocation(raw: string): { lat: number; lon: number; country: string; territoryId?: string } {
  const lower = raw.toLowerCase().trim();
  for (const [key, coords] of CITY_COORD_ENTRIES) {
    const pattern = new RegExp(`(^|[^a-z])${escapeRegExp(key)}([^a-z]|$)`, 'i');
    if (pattern.test(lower)) return coords;
  }
  for (const t of GLOBE_TERRITORIES) {
    const nameMatch = new RegExp(`(^|[^a-z])${escapeRegExp(t.name.toLowerCase())}([^a-z]|$)`, 'i');
    const hubMatch = new RegExp(`(^|[^a-z])${escapeRegExp(t.hubCity.toLowerCase())}([^a-z]|$)`, 'i');
    if (nameMatch.test(lower) || hubMatch.test(lower)) {
      return { lat: t.lat, lon: t.lon, country: t.country, territoryId: t.id };
    }
  }
  return { lat: 36.1627, lon: -86.7816, country: 'USA', territoryId: 'us-tn' };
}

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

function vec3ToLatLon(localPoint: THREE.Vector3): { lat: number; lon: number } {
  const v = localPoint.clone().normalize();
  const phi = Math.acos(Math.max(-1, Math.min(1, v.y)));
  const lat = 90 - (phi * 180) / Math.PI;
  let theta = Math.atan2(v.z, -v.x);
  if (theta < 0) theta += Math.PI * 2;
  const lon = (theta * 180) / Math.PI - 180;
  return { lat, lon };
}

function pointInPolygon(lon: number, lat: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function findTerritoryAtLatLon(lat: number, lon: number): GlobeTerritory | null {
  // Check US states first (higher specificity)
  for (const t of GLOBE_TERRITORIES) {
    if (t.isUsState && pointInPolygon(lon, lat, t.poly)) {
      return t;
    }
  }
  for (const t of GLOBE_TERRITORIES) {
    if (!t.isUsState && pointInPolygon(lon, lat, t.poly)) {
      return t;
    }
  }
  // Nearest fallback within 8 degrees so taps near small nations (UK, Japan, UAE, NL, etc.) still register smoothly
  let best: GlobeTerritory | null = null;
  let bestDist = 9.5;
  for (const t of GLOBE_TERRITORIES) {
    const d = Math.hypot(t.lat - lat, (t.lon - lon) * Math.cos((lat * Math.PI) / 180));
    if (d < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

function targetRotationForLatLon(lat: number, lon: number): { rotX: number; rotY: number } {
  const targetY = -((lon + 90) * Math.PI) / 180;
  const targetX = Math.max(-0.92, Math.min(0.92, (lat * Math.PI) / 180));
  return { rotX: targetX, rotY: targetY };
}

function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  poly: [number, number][],
  w: number,
  h: number
) {
  ctx.beginPath();
  poly.forEach(([lon, lat], idx) => {
    const x = ((lon + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

// Deterministic pseudo-random helper so procedural terrain/clouds stay identical across renders
function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function lonToX(lon: number, w: number): number {
  return ((lon + 180) / 360) * w;
}

function latToY(lat: number, h: number): number {
  return ((90 - lat) / 180) * h;
}

function clipAllLandmasses(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.beginPath();
  const addPoly = (poly: [number, number][]) => {
    poly.forEach(([lon, lat], idx) => {
      const x = lonToX(lon, w);
      const y = latToY(lat, h);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };
  for (const poly of BASE_CONTINENTS) addPoly(poly);
  for (const t of GLOBE_TERRITORIES) addPoly(t.poly);
  ctx.clip();
}

function paintSoftBiomePatch(
  ctx: CanvasRenderingContext2D,
  lon: number,
  lat: number,
  rxDeg: number,
  ryDeg: number,
  innerColor: string,
  outerColor: string,
  w: number,
  h: number
) {
  const cx = lonToX(lon, w);
  const cy = latToY(lat, h);
  const rx = (rxDeg / 360) * w;
  const ry = (ryDeg / 180) * h;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.58, outerColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function buildBaseEarthTerrainCanvas(w = 2048, h = 1024): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Deep Natural Ocean with latitudinal depth variation
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#12385A');
  oceanGrad.addColorStop(0.14, '#0D2F54');
  oceanGrad.addColorStop(0.36, '#0A274A');
  oceanGrad.addColorStop(0.5, '#0B305B');
  oceanGrad.addColorStop(0.68, '#0A284C');
  oceanGrad.addColorStop(0.86, '#0F3459');
  oceanGrad.addColorStop(1, '#1A4468');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle oceanic bathymetry trenches & mid-ocean ridges
  for (let i = 0; i < 64; i++) {
    const lon = seededRand(i * 3.1 + 1) * 360 - 180;
    const lat = seededRand(i * 5.7 + 2) * 145 - 72.5;
    const rx = 14 + seededRand(i * 7.3 + 3) * 34;
    const ry = 8 + seededRand(i * 2.9 + 4) * 20;
    const isRidge = i % 3 === 0;
    paintSoftBiomePatch(
      ctx,
      lon,
      lat,
      rx,
      ry,
      isRidge ? 'rgba(26, 82, 128, 0.22)' : 'rgba(4, 18, 38, 0.28)',
      isRidge ? 'rgba(18, 62, 102, 0.08)' : 'rgba(5, 22, 44, 0.1)',
      w,
      h
    );
  }

  // 2. Continental Shelf Shallow Turquoise Coastal Halo
  const strokeAllLand = (width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const poly of BASE_CONTINENTS) {
      drawPolygonPath(ctx, poly, w, h);
      ctx.stroke();
    }
    for (const t of GLOBE_TERRITORIES) {
      if (!t.isUsState) {
        drawPolygonPath(ctx, t.poly, w, h);
        ctx.stroke();
      }
    }
  };
  strokeAllLand(26, 'rgba(22, 98, 140, 0.20)');
  strokeAllLand(13, 'rgba(36, 132, 168, 0.28)');
  strokeAllLand(5, 'rgba(72, 168, 196, 0.34)');

  // 3. Realistic Satellite Biome Landmasses (clipped to continents + islands)
  ctx.save();
  clipAllLandmasses(ctx, w, h);

  // Latitude base biome gradient (Arctic ice -> Boreal -> Temperate -> Subtropical -> Equatorial -> Antarctic)
  const biomeGrad = ctx.createLinearGradient(0, 0, 0, h);
  biomeGrad.addColorStop(0.0, '#EBF3F9');
  biomeGrad.addColorStop(0.09, '#D4E2EC');
  biomeGrad.addColorStop(0.16, '#50644E');
  biomeGrad.addColorStop(0.24, '#365836');
  biomeGrad.addColorStop(0.32, '#487440');
  biomeGrad.addColorStop(0.41, '#7D824E');
  biomeGrad.addColorStop(0.49, '#23562B');
  biomeGrad.addColorStop(0.56, '#2E6234');
  biomeGrad.addColorStop(0.65, '#787E4A');
  biomeGrad.addColorStop(0.75, '#4A6B40');
  biomeGrad.addColorStop(0.84, '#6E7A65');
  biomeGrad.addColorStop(0.90, '#DCE8F2');
  biomeGrad.addColorStop(1.0, '#F3F8FC');
  ctx.fillStyle = biomeGrad;
  ctx.fillRect(0, 0, w, h);

  // Major real-world deserts & arid basins
  paintSoftBiomePatch(ctx, 8, 24, 30, 12, 'rgba(206, 179, 132, 0.92)', 'rgba(182, 148, 98, 0.55)', w, h); // Sahara
  paintSoftBiomePatch(ctx, 26, 23, 16, 10, 'rgba(212, 184, 136, 0.9)', 'rgba(188, 152, 102, 0.5)', w, h); // Eastern Sahara / Egypt
  paintSoftBiomePatch(ctx, 46, 24, 15, 10, 'rgba(208, 178, 130, 0.92)', 'rgba(184, 148, 100, 0.5)', w, h); // Arabian Desert
  paintSoftBiomePatch(ctx, 64, 39, 20, 10, 'rgba(174, 154, 114, 0.78)', 'rgba(148, 132, 94, 0.35)', w, h); // Central Asia / Kyzylkum
  paintSoftBiomePatch(ctx, 100, 41, 18, 8, 'rgba(184, 162, 122, 0.78)', 'rgba(154, 136, 98, 0.35)', w, h); // Gobi
  paintSoftBiomePatch(ctx, -110, 33, 13, 9, 'rgba(184, 152, 110, 0.84)', 'rgba(156, 128, 88, 0.42)', w, h); // SW US / Sonora
  paintSoftBiomePatch(ctx, 133, -25, 19, 11, 'rgba(192, 126, 78, 0.88)', 'rgba(176, 122, 82, 0.48)', w, h); // Australian Outback
  paintSoftBiomePatch(ctx, 18, -24, 10, 8, 'rgba(184, 156, 112, 0.75)', 'rgba(154, 132, 92, 0.35)', w, h); // Kalahari / Namib
  paintSoftBiomePatch(ctx, -68, -42, 7, 13, 'rgba(142, 132, 106, 0.65)', 'rgba(120, 116, 94, 0.3)', w, h); // Patagonia

  // Lush equatorial & temperate rainforest belts
  paintSoftBiomePatch(ctx, -62, -5, 18, 13, 'rgba(24, 74, 34, 0.9)', 'rgba(34, 92, 44, 0.5)', w, h); // Amazon
  paintSoftBiomePatch(ctx, 21, 0, 14, 10, 'rgba(26, 78, 36, 0.88)', 'rgba(38, 96, 46, 0.48)', w, h); // Congo
  paintSoftBiomePatch(ctx, 112, 2, 18, 11, 'rgba(28, 84, 40, 0.88)', 'rgba(42, 104, 52, 0.48)', w, h); // SE Asia / Borneo
  paintSoftBiomePatch(ctx, -84, 36, 14, 9, 'rgba(46, 94, 48, 0.72)', 'rgba(58, 108, 56, 0.35)', w, h); // Eastern US forests
  paintSoftBiomePatch(ctx, 12, 49, 18, 9, 'rgba(54, 98, 52, 0.68)', 'rgba(68, 112, 60, 0.32)', w, h); // Western/Central Europe
  paintSoftBiomePatch(ctx, 138, 36, 8, 8, 'rgba(44, 92, 48, 0.75)', 'rgba(58, 106, 56, 0.35)', w, h); // Japan

  // Polar snowfields (Greenland + High Arctic + Antarctica)
  paintSoftBiomePatch(ctx, -42, 73, 22, 12, 'rgba(236, 244, 250, 0.95)', 'rgba(210, 224, 236, 0.6)', w, h);
  paintSoftBiomePatch(ctx, -104, 68, 32, 8, 'rgba(200, 214, 224, 0.65)', 'rgba(148, 166, 174, 0.25)', w, h);
  paintSoftBiomePatch(ctx, 92, 70, 52, 9, 'rgba(202, 216, 226, 0.62)', 'rgba(142, 160, 166, 0.25)', w, h);

  // Mountain ranges (Rockies, Andes, Alps, Himalayas, East African Rift)
  const mountainChains: [number, number][][] = [
    [[-126, 56], [-118, 48], [-111, 41], [-106, 35], [-104, 25]], // Rockies / Sierra Madre
    [[-76, 6], [-77, -6], [-71, -18], [-69, -32], [-72, -48]], // Andes
    [[6, 45], [11, 46.8], [16, 47.2]], // Alps
    [[72, 36], [80, 31], [89, 28], [97, 29]], // Himalayas / Tibet
    [[37, 8], [36, -3], [34, -14]], // East African Rift
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const chain of mountainChains) {
    ctx.beginPath();
    chain.forEach(([lon, lat], idx) => {
      const x = lonToX(lon, w);
      const y = latToY(lat, h);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(116, 108, 96, 0.56)';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(218, 224, 230, 0.38)';
    ctx.lineWidth = 4.2;
    ctx.stroke();
  }

  // Organic satellite terrain grain / forest & valley mottling
  for (let i = 0; i < 1600; i++) {
    const x = seededRand(i * 11.3 + 7) * w;
    const y = seededRand(i * 17.9 + 13) * h;
    const r = 3 + seededRand(i * 23.1 + 19) * 14;
    const bright = seededRand(i * 31.7 + 29) > 0.5;
    ctx.fillStyle = bright ? 'rgba(235, 240, 220, 0.055)' : 'rgba(14, 34, 18, 0.085)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 4. Crisp subtle natural shoreline outlines
  ctx.strokeStyle = 'rgba(10, 32, 52, 0.45)';
  ctx.lineWidth = 1.25;
  for (const poly of BASE_CONTINENTS) {
    drawPolygonPath(ctx, poly, w, h);
    ctx.stroke();
  }

  // 5. Delicate atmospheric cartography graticule
  ctx.strokeStyle = 'rgba(176, 220, 255, 0.07)';
  ctx.lineWidth = 0.9;
  for (let lon = -180; lon <= 180; lon += 15) {
    const x = lonToX(lon, w);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = latToY(lat, h);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle equator line
  ctx.strokeStyle = 'rgba(186, 230, 255, 0.13)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  return canvas;
}

function buildEarthRoughnessCanvas(w = 1024, h = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Oceans = glossy (low roughness ~0.27 -> RGB 68) for realistic sun reflection
  ctx.fillStyle = 'rgb(68, 68, 68)';
  ctx.fillRect(0, 0, w, h);

  // Landmasses = natural matte terrain (~0.84 -> RGB 214)
  ctx.save();
  clipAllLandmasses(ctx, w, h);
  ctx.fillStyle = 'rgb(214, 214, 214)';
  ctx.fillRect(0, 0, w, h);

  // Polar ice sheets slightly smoother (~0.58 -> RGB 148)
  ctx.fillStyle = 'rgb(148, 148, 148)';
  ctx.fillRect(0, 0, w, h * 0.11);
  ctx.fillRect(0, h * 0.88, w, h * 0.12);
  ctx.restore();

  return canvas;
}

function buildEarthBumpCanvas(w = 1024, h = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Flat sea level
  ctx.fillStyle = 'rgb(26, 26, 26)';
  ctx.fillRect(0, 0, w, h);

  // Raised continental shelf & landmass elevation
  ctx.save();
  clipAllLandmasses(ctx, w, h);
  ctx.fillStyle = 'rgb(118, 118, 118)';
  ctx.fillRect(0, 0, w, h);

  // Procedural topographic relief ridges
  const mountainChains: [number, number][][] = [
    [[-126, 56], [-118, 48], [-111, 41], [-106, 35], [-104, 25]],
    [[-76, 6], [-77, -6], [-71, -18], [-69, -32], [-72, -48]],
    [[6, 45], [11, 46.8], [16, 47.2]],
    [[72, 36], [80, 31], [89, 28], [97, 29]],
    [[37, 8], [36, -3], [34, -14]],
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const chain of mountainChains) {
    ctx.beginPath();
    chain.forEach(([lon, lat], idx) => {
      const x = lonToX(lon, w);
      const y = latToY(lat, h);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(215, 215, 215, 0.72)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 248, 248, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Subtle continental terrain roughness
  for (let i = 0; i < 650; i++) {
    const x = seededRand(i * 9.7 + 3) * w;
    const y = seededRand(i * 13.1 + 5) * h;
    const r = 2 + seededRand(i * 19.3 + 7) * 8;
    const v = Math.floor(96 + seededRand(i * 29.1 + 11) * 76);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

function buildEarthCloudsCanvas(w = 1024, h = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, w, h);

  // Soft wispy trade-wind cloud systems & mid-latitude weather fronts
  for (let i = 0; i < 165; i++) {
    const lon = seededRand(i * 6.3 + 41) * 360 - 180;
    const latRaw = (seededRand(i * 8.9 + 17) - 0.5) * 148;
    const cx = lonToX(lon, w);
    const cy = latToY(latRaw, h);
    const rx = 24 + seededRand(i * 14.1 + 23) * 86;
    const ry = 7 + seededRand(i * 4.7 + 31) * 20;
    const tilt = (seededRand(i * 19.7 + 5) - 0.5) * 0.45;
    const alpha = 0.14 + seededRand(i * 27.3 + 9) * 0.28;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(1, ry / Math.max(1, rx));
    const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(244, 249, 255, ${(alpha * 0.55).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return canvas;
}

function renderRealisticEarthMapCanvas(
  canvas: HTMLCanvasElement,
  baseTerrainCanvas: HTMLCanvasElement,
  highlightedIds: Set<string>,
  selectedTerritoryId: string | null,
  showStreetDetail: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  // 1. Stamp pre-rendered photorealistic satellite Earth terrain
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(baseTerrainCanvas, 0, 0, w, h);

  // 2. Interactive Territory Boundaries & Clean Orbital Cyan Highlights (Zero Gold)
  for (const t of GLOBE_TERRITORIES) {
    const isHighlighted = highlightedIds.has(t.id);
    const isSelected = selectedTerritoryId === t.id;

    drawPolygonPath(ctx, t.poly, w, h);

    if (isHighlighted) {
      ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.40)' : 'rgba(56, 189, 248, 0.24)';
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#FFFFFF' : '#7DD3FC';
      ctx.lineWidth = isSelected ? 2.6 : 1.55;
      ctx.stroke();
    } else if (isSelected) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
  }

  // 3. Close-Zoom Urban Street / Highway Grid Detail (reveals around hubs when zoomed in)
  if (showStreetDetail) {
    ctx.save();
    for (const t of GLOBE_TERRITORIES) {
      const cx = lonToX(t.lon, w);
      const cy = latToY(t.lat, h);
      const isHighlighted = highlightedIds.has(t.id);
      ctx.strokeStyle = isHighlighted ? 'rgba(224, 242, 254, 0.65)' : 'rgba(255, 255, 255, 0.36)';
      ctx.lineWidth = 0.9;
      for (let r = 4; r <= 12; r += 4) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let a = 0; a < 6; a++) {
        const ang = (a * Math.PI) / 3 + 0.3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 4. Crisp Satellite Cartography Labels (pure white with dark halo for clear readability over terrain)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const t of GLOBE_TERRITORIES) {
    const cx = lonToX(t.lon, w);
    const cy = latToY(t.lat, h);
    const isHighlighted = highlightedIds.has(t.id);

    ctx.font = t.isUsState
      ? '700 10px ui-sans-serif, system-ui, sans-serif'
      : '700 13px ui-sans-serif, system-ui, sans-serif';
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = 'rgba(6, 16, 28, 0.84)';
    ctx.strokeText(t.shortLabel, cx, cy);
    ctx.fillStyle = isHighlighted ? '#E0F2FE' : 'rgba(255, 255, 255, 0.92)';
    ctx.fillText(t.shortLabel, cx, cy);

    if (showStreetDetail || !t.isUsState) {
      ctx.font = '600 8.5px ui-sans-serif, system-ui, sans-serif';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(6, 16, 28, 0.82)';
      ctx.strokeText(t.hubCity, cx, cy + (t.isUsState ? 9.5 : 12.5));
      ctx.fillStyle = isHighlighted ? '#7DD3FC' : 'rgba(226, 240, 252, 0.84)';
      ctx.fillText(t.hubCity, cx, cy + (t.isUsState ? 9.5 : 12.5));
    }
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.30)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Live3DTourGlobe({
  scheduledStops,
  cityRequests,
  onSelectDateKey,
  onAddBookingToCalendar,
  onRequestCityStop,
  onBookCity,
}: Live3DTourGlobeProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [interactionMode, setInteractionMode] = useState<'rotate' | 'scratch'>('rotate');
  const [directoryOpen, setDirectoryOpen] = useState<boolean>(false);
  const [directoryTab, setDirectoryTab] = useState<'booked' | 'all' | 'highlighted'>('booked');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [zoomDistance, setZoomDistance] = useState<number>(3.05);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);

  // Locally marked territories (live — zero pre-seeded demo stops)
  const [scratchedIds, setScratchedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(SCRATCHED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string');
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [selectedTerritoryId, setSelectedTerritoryId] = useState<string | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  const interactionModeRef = useRef(interactionMode);
  interactionModeRef.current = interactionMode;

  useEffect(() => {
    try {
      localStorage.setItem(SCRATCHED_STORAGE_KEY, JSON.stringify(scratchedIds));
    } catch {
      // Ignore storage errors
    }
  }, [scratchedIds]);

  // Build city-aggregated interactive pins from booked cities / scheduled stops + fan city requests
  const pins = useMemo<GlobePinData[]>(() => {
    const list: GlobePinData[] = [];

    // Aggregate booked / scheduled / pending stops by normalized city so each booked city gets a crisp clickable pin
    const groupedBookedCities = new Map<
      string,
      {
        city: string;
        shortCity: string;
        country: string;
        lat: number;
        lon: number;
        territoryId?: string;
        stops: GlobeScheduledStop[];
      }
    >();

    scheduledStops.forEach((stop) => {
      const cleanCity = stop.cityLabel?.trim() || extractCleanCityName(stop.locationLabel, stop.title);
      const geo = geocodeLocation(`${cleanCity} ${stop.locationLabel || ''}`);
      const cityKey = `${extractShortCityName(cleanCity).toLowerCase()}|${geo.lat.toFixed(2)},${geo.lon.toFixed(2)}`;
      const existing = groupedBookedCities.get(cityKey);
      if (existing) {
        existing.stops.push(stop);
      } else {
        groupedBookedCities.set(cityKey, {
          city: cleanCity,
          shortCity: extractShortCityName(cleanCity),
          country: geo.country,
          lat: geo.lat,
          lon: geo.lon,
          territoryId: geo.territoryId,
          stops: [stop],
        });
      }
    });

    groupedBookedCities.forEach((group, key) => {
      const sortedStops = [...group.stops].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      const hasBooked = sortedStops.some((s) => s.status === 'booked');
      const hasScheduled = sortedStops.some((s) => !s.status || s.status === 'scheduled');
      const primaryStatus: 'booked' | 'scheduled' | 'pending' = hasBooked
        ? 'booked'
        : hasScheduled
        ? 'scheduled'
        : 'pending';
      const lead = sortedStops[0];
      const subtitle =
        sortedStops.length > 1
          ? `${sortedStops.length} dates booked · Next: ${formatBookingDateLong(lead.dateKey)}`
          : lead.timeLabel
          ? `${formatBookingDateLong(lead.dateKey)} · ${lead.timeLabel}`
          : formatBookingDateLong(lead.dateKey);

      list.push({
        id: `city-${key}`,
        kind: 'scheduled',
        status: primaryStatus,
        city: group.city,
        shortCity: group.shortCity,
        country: group.country,
        lat: group.lat,
        lon: group.lon,
        title: sortedStops.length === 1 ? lead.title : `${group.shortCity} Live Bookings`,
        subtitle,
        dateKey: lead.dateKey,
        territoryId: group.territoryId,
        bookings: sortedStops,
      });
    });

    const groupedRequests = new Map<
      string,
      { city: string; country: string; count: number; topSong: string; lat: number; lon: number; territoryId?: string }
    >();
    cityRequests.forEach((req) => {
      const key = req.city.trim().toLowerCase();
      if (!key) return;
      const geo = geocodeLocation(`${req.city} ${req.stateOrCountry || ''}`);
      const existing = groupedRequests.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groupedRequests.set(key, {
          city: req.city.trim(),
          country: req.stateOrCountry?.trim() || geo.country,
          count: 1,
          topSong: req.songTitle,
          lat: geo.lat,
          lon: geo.lon,
          territoryId: geo.territoryId,
        });
      }
    });

    groupedRequests.forEach((entry, key) => {
      list.push({
        id: `req-${key}`,
        kind: 'request',
        city: entry.city,
        shortCity: extractShortCityName(entry.city),
        country: entry.country,
        lat: entry.lat,
        lon: entry.lon,
        title: `${entry.city} Tour Vote`,
        subtitle: `${entry.count} fan ${entry.count === 1 ? 'request' : 'requests'} · "${entry.topSong}"`,
        requestCount: entry.count,
        territoryId: entry.territoryId,
      });
    });

    return list;
  }, [scheduledStops, cityRequests]);

  const bookedCityPins = useMemo(
    () => pins.filter((p) => p.kind === 'scheduled'),
    [pins]
  );

  const selectedPin = useMemo(
    () => (selectedPinId ? pins.find((p) => p.id === selectedPinId) || null : null),
    [pins, selectedPinId]
  );

  // Union of active highlighted territories (marked + scheduled stops + fan requests)
  const highlightedTerritoryIds = useMemo(() => {
    const set = new Set<string>(scratchedIds);
    pins.forEach((p) => {
      if (p.territoryId) set.add(p.territoryId);
    });
    return set;
  }, [scratchedIds, pins]);

  const highlightedIdsRef = useRef(highlightedTerritoryIds);
  highlightedIdsRef.current = highlightedTerritoryIds;

  const selectedTerritoryIdRef = useRef(selectedTerritoryId);
  selectedTerritoryIdRef.current = selectedTerritoryId;

  const selectedPinIdRef = useRef(selectedPinId);
  selectedPinIdRef.current = selectedPinId;

  const hoveredPinIdRef = useRef(hoveredPinId);
  hoveredPinIdRef.current = hoveredPinId;

  const showStreetDetail = zoomDistance < 2.25;
  const showStreetDetailRef = useRef(showStreetDetail);
  showStreetDetailRef.current = showStreetDetail;

  // Refs for imperative Three.js camera/globe targeting, live pin updates & projected screen overlays
  const targetRotRef = useRef<{ rotX: number; rotY: number }>({
    rotX: 0.48,
    rotY: -(((-86 + 90) * Math.PI) / 180),
  });
  const targetDistRef = useRef<number>(3.05);
  const autoSpinRef = useRef<boolean>(true);
  const baseTerrainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const pinsRef = useRef<GlobePinData[]>(pins);
  pinsRef.current = pins;
  const pinGroupRef = useRef<THREE.Group | null>(null);
  const pinClickTargetsRef = useRef<THREE.Object3D[]>([]);
  const pinHoldersRef = useRef<Map<string, THREE.Group>>(new Map());
  const pinLabelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const syncPinsFnRef = useRef<(() => void) | null>(null);

  const redrawGlobeTexture = useCallback(() => {
    const canvas = mapCanvasRef.current;
    const baseTerrain = baseTerrainCanvasRef.current;
    const texture = mapTextureRef.current;
    if (!canvas || !baseTerrain || !texture) return;
    renderRealisticEarthMapCanvas(
      canvas,
      baseTerrain,
      highlightedIdsRef.current,
      selectedTerritoryIdRef.current,
      showStreetDetailRef.current
    );
    texture.needsUpdate = true;
  }, []);

  useEffect(() => {
    redrawGlobeTexture();
  }, [highlightedTerritoryIds, selectedTerritoryId, showStreetDetail, redrawGlobeTexture]);

  const toggleScratchTerritory = useCallback((territoryId: string, forceAdd = false) => {
    setScratchedIds((prev) => {
      if (prev.includes(territoryId)) {
        return forceAdd ? prev : prev.filter((id) => id !== territoryId);
      }
      return [...prev, territoryId];
    });
  }, []);

  const toggleScratchTerritoryRef = useRef(toggleScratchTerritory);
  toggleScratchTerritoryRef.current = toggleScratchTerritory;

  const focusPin = useCallback((pin: GlobePinData, closeZoom = true) => {
    autoSpinRef.current = false;
    const rot = targetRotationForLatLon(pin.lat, pin.lon);
    targetRotRef.current = rot;
    targetDistRef.current = closeZoom ? 2.15 : 2.5;
    setZoomDistance(targetDistRef.current);
    setSelectedPinId(pin.id);
    if (pin.territoryId) {
      setSelectedTerritoryId(pin.territoryId);
    }
    setDirectoryOpen(false);
  }, []);

  const focusTerritory = useCallback(
    (territory: GlobeTerritory, closeZoom = false) => {
      autoSpinRef.current = false;
      const rot = targetRotationForLatLon(territory.lat, territory.lon);
      targetRotRef.current = rot;
      targetDistRef.current = closeZoom ? 1.98 : 2.38;
      setZoomDistance(targetDistRef.current);
      setSelectedTerritoryId(territory.id);
      const matchingPin =
        pinsRef.current.find((p) => p.territoryId === territory.id) || null;
      setSelectedPinId(matchingPin ? matchingPin.id : null);
    },
    []
  );

  const handleZoomStep = useCallback((delta: number) => {
    const next = Math.max(1.52, Math.min(4.1, targetDistRef.current + delta));
    targetDistRef.current = next;
    setZoomDistance(next);
  }, []);

  const handleResetView = useCallback(() => {
    autoSpinRef.current = true;
    targetDistRef.current = 3.05;
    setZoomDistance(3.05);
    targetRotRef.current = { rotX: 0.42, rotY: 0 };
    setSelectedPinId(null);
  }, []);

  // Main Three.js Realistic Earth Globe Scene (mounted once — live pin updates never tear down WebGL)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = isMobileOrLowMemDevice();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? 'default' : 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(rendererStr);

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.0 : isMobile ? 1.25 : 1.5)
    );
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 430);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Neutral studio IBL environment for realistic brushed steel & ocean reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 640) / (container.clientHeight || 430),
      0.1,
      60
    );
    camera.position.set(0, 0.24, targetDistRef.current);
    camera.lookAt(0, -0.06, 0);

    // Natural Orbital Daylight Lighting Rig (crisp white sun key, cool sky fill, blue rim)
    const hemiLight = new THREE.HemisphereLight('#C7E4FF', '#0E1929', 0.62);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFFDF8', 2.65);
    sunLight.position.set(-3.1, 2.3, 3.6);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#6CB4FF', 1.05);
    rimLight.position.set(3.6, 1.3, -2.6);
    scene.add(rimLight);

    const bounceFill = new THREE.PointLight('#90C6F8', 0.42, 10);
    bounceFill.position.set(1.8, -1.6, 2.4);
    scene.add(bounceFill);

    // Subtle Distant Starfield
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 14 + seededRand(i * 3.7 + 1) * 10;
      const theta = seededRand(i * 7.1 + 2) * Math.PI * 2;
      const phi = Math.acos(2 * seededRand(i * 11.3 + 3) - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#DCEEFF',
      size: 0.085,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Master Stand & Globe Rig
    const rigGroup = new THREE.Group();
    rigGroup.position.set(0, 0.04, 0);
    scene.add(rigGroup);

    // Soft studio pedestal contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.8, 2.8);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -1.46;
    rigGroup.add(shadowMesh);

    // --- BRUSHED STAINLESS-STEEL & GRAPHITE TITANIUM MERIDIAN STAND (Zero Gold) ---
    const standGroup = new THREE.Group();
    rigGroup.add(standGroup);

    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: '#C4CDD6',
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.15,
    });
    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: '#2B333F',
      metalness: 0.78,
      roughness: 0.32,
      envMapIntensity: 1.0,
    });
    const matteSlateBaseMat = new THREE.MeshStandardMaterial({
      color: '#11161F',
      metalness: 0.24,
      roughness: 0.54,
    });

    // Tilted meridian cradle group (Earth axial tilt ~23.4° visual ~15°)
    const cradleTiltGroup = new THREE.Group();
    cradleTiltGroup.rotation.z = -0.26;
    standGroup.add(cradleTiltGroup);

    // Curved half-meridian arc hugging the right/bottom side of the globe
    const meridianArcGeo = new THREE.TorusGeometry(1.12, 0.026, 18, 96, Math.PI * 1.08);
    const meridianArc = new THREE.Mesh(meridianArcGeo, darkTitaniumMat);
    meridianArc.rotation.z = -Math.PI * 0.54;
    cradleTiltGroup.add(meridianArc);

    // Satin stainless inner bevel along the meridian arc
    const meridianTrimGeo = new THREE.TorusGeometry(1.102, 0.008, 12, 84, Math.PI * 1.05);
    const meridianTrim = new THREE.Mesh(meridianTrimGeo, brushedSteelMat);
    meridianTrim.rotation.z = -Math.PI * 0.525;
    cradleTiltGroup.add(meridianTrim);

    // North & South pole machined steel axis pins
    const pinAxisGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 16);
    const northPin = new THREE.Mesh(pinAxisGeo, brushedSteelMat);
    northPin.position.set(0, 1.06, 0);
    cradleTiltGroup.add(northPin);

    const southPin = new THREE.Mesh(pinAxisGeo, brushedSteelMat);
    southPin.position.set(0, -1.06, 0);
    cradleTiltGroup.add(southPin);

    // Pole finial caps
    const capGeo = new THREE.CylinderGeometry(0.042, 0.032, 0.03, 20);
    const northCap = new THREE.Mesh(capGeo, darkTitaniumMat);
    northCap.position.set(0, 1.135, 0);
    cradleTiltGroup.add(northCap);

    const southCap = new THREE.Mesh(capGeo, darkTitaniumMat);
    southCap.position.set(0, -1.135, 0);
    cradleTiltGroup.add(southCap);

    // Pedestal neck stem & stepped modern slate-steel base
    const stemGeo = new THREE.CylinderGeometry(0.038, 0.068, 0.28, 24);
    const stemMesh = new THREE.Mesh(stemGeo, darkTitaniumMat);
    stemMesh.position.set(0, -1.24, 0);
    standGroup.add(stemMesh);

    const collarGeo = new THREE.CylinderGeometry(0.095, 0.11, 0.04, 28);
    const collarMesh = new THREE.Mesh(collarGeo, brushedSteelMat);
    collarMesh.position.set(0, -1.35, 0);
    standGroup.add(collarMesh);

    const baseUpperGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.06, 48);
    const baseUpper = new THREE.Mesh(baseUpperGeo, matteSlateBaseMat);
    baseUpper.position.set(0, -1.4, 0);
    standGroup.add(baseUpper);

    const baseSteelRingGeo = new THREE.TorusGeometry(0.51, 0.011, 12, 64);
    const baseSteelRing = new THREE.Mesh(baseSteelRingGeo, brushedSteelMat);
    baseSteelRing.rotation.x = Math.PI / 2;
    baseSteelRing.position.set(0, -1.425, 0);
    standGroup.add(baseSteelRing);

    const baseFootGeo = new THREE.CylinderGeometry(0.54, 0.57, 0.04, 48);
    const baseFoot = new THREE.Mesh(baseFootGeo, darkTitaniumMat);
    baseFoot.position.set(0, -1.445, 0);
    standGroup.add(baseFoot);

    // --- PHOTOREALISTIC INTERACTIVE EARTH GLOBE ---
    const globePivot = new THREE.Group();
    cradleTiltGroup.add(globePivot);

    const maxAniso = isMobile ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mapW = isMobile ? 1024 : 2048;
    const mapH = isMobile ? 512 : 1024;
    const auxW = isMobile ? 512 : 1024;
    const auxH = isMobile ? 256 : 512;

    const baseTerrainCanvas = buildBaseEarthTerrainCanvas(mapW, mapH);
    baseTerrainCanvasRef.current = baseTerrainCanvas;

    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = mapW;
    mapCanvas.height = mapH;
    mapCanvasRef.current = mapCanvas;

    renderRealisticEarthMapCanvas(
      mapCanvas,
      baseTerrainCanvas,
      highlightedIdsRef.current,
      selectedTerritoryIdRef.current,
      showStreetDetailRef.current
    );

    const mapTexture = new THREE.CanvasTexture(mapCanvas);
    mapTexture.colorSpace = THREE.SRGBColorSpace;
    mapTexture.anisotropy = maxAniso;
    mapTextureRef.current = mapTexture;

    // Linear data maps: Ocean vs Land roughness & topographic relief bump
    const roughnessCanvas = buildEarthRoughnessCanvas(auxW, auxH);
    const roughnessTexture = new THREE.CanvasTexture(roughnessCanvas);
    roughnessTexture.anisotropy = maxAniso;

    const bumpCanvas = buildEarthBumpCanvas(auxW, auxH);
    const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
    bumpTexture.anisotropy = maxAniso;

    const sphereGeo = new THREE.SphereGeometry(
      1.0,
      isSoftwareGl || isMobile ? 42 : 64,
      isSoftwareGl || isMobile ? 32 : 48
    );
    const sphereMat = new THREE.MeshStandardMaterial({
      map: mapTexture,
      roughnessMap: roughnessTexture,
      roughness: 1.0,
      metalness: 0.08,
      bumpMap: bumpTexture,
      bumpScale: 0.022,
      envMapIntensity: 0.85,
    });
    const globeMesh = new THREE.Mesh(sphereGeo, sphereMat);
    globePivot.add(globeMesh);

    // Translucent drifting atmospheric cloud shell
    const cloudsCanvas = buildEarthCloudsCanvas(auxW, auxH);
    const cloudsTexture = new THREE.CanvasTexture(cloudsCanvas);
    cloudsTexture.colorSpace = THREE.SRGBColorSpace;
    cloudsTexture.anisotropy = maxAniso;

    const cloudGeo = new THREE.SphereGeometry(
      1.012,
      isSoftwareGl || isMobile ? 36 : 56,
      isSoftwareGl || isMobile ? 24 : 40
    );
    const cloudMat = new THREE.MeshStandardMaterial({
      map: cloudsTexture,
      transparent: true,
      opacity: 0.44,
      roughness: 0.92,
      metalness: 0.0,
      depthWrite: false,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    globePivot.add(cloudMesh);

    // Realistic Rayleigh Blue Atmospheric Limb Scattering Halo
    const atmoGeo = new THREE.SphereGeometry(1.055, 48, 36);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(max(0.0, 0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.1);
          gl_FragColor = vec4(0.32, 0.68, 1.0, 1.0) * intensity * 0.82;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    globePivot.add(atmoMesh);

    // --- 3D BOOKED CITY PINS & ORBITAL FLIGHT ARCS (Zero Gold, Live-Synced Without Canvas Reset) ---
    const pinGroup = new THREE.Group();
    globePivot.add(pinGroup);
    pinGroupRef.current = pinGroup;

    const pinMatBooked = new THREE.MeshStandardMaterial({
      color: '#34D399',
      emissive: '#059669',
      emissiveIntensity: 0.65,
      metalness: 0.28,
      roughness: 0.2,
    });
    const pinMatScheduled = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.58,
      metalness: 0.32,
      roughness: 0.22,
    });
    const pinMatPending = new THREE.MeshStandardMaterial({
      color: '#818CF8',
      emissive: '#4F46E5',
      emissiveIntensity: 0.52,
      metalness: 0.3,
      roughness: 0.24,
    });
    const pinMatRequest = new THREE.MeshStandardMaterial({
      color: '#FB7185',
      emissive: '#BE123C',
      emissiveIntensity: 0.45,
      metalness: 0.3,
      roughness: 0.28,
    });
    const pinCollarMat = new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      metalness: 0.45,
      roughness: 0.24,
    });
    const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });

    const stemPinGeo = new THREE.CylinderGeometry(0.0055, 0.0028, 0.088, 10);
    const headPinGeo = new THREE.SphereGeometry(0.025, 16, 14);
    const collarPinGeo = new THREE.TorusGeometry(0.026, 0.004, 10, 24);
    const ringPinGeo = new THREE.RingGeometry(0.028, 0.044, 24);
    const hitProxyGeo = new THREE.SphereGeometry(0.072, 10, 8);

    const ringMatBooked = new THREE.MeshBasicMaterial({
      color: '#6EE7B7',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const ringMatScheduled = new THREE.MeshBasicMaterial({
      color: '#7DD3FC',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const ringMatPending = new THREE.MeshBasicMaterial({
      color: '#A5B4FC',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.84,
    });
    const ringMatRequest = new THREE.MeshBasicMaterial({
      color: '#FDA4AF',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });

    let dynamicArcGeos: THREE.BufferGeometry[] = [];
    let dynamicArcMats: THREE.Material[] = [];

    const rebuildPinsInScene = () => {
      // Clear previous pins & arcs cleanly
      while (pinGroup.children.length > 0) {
        pinGroup.remove(pinGroup.children[0]);
      }
      dynamicArcGeos.forEach((g) => g.dispose());
      dynamicArcMats.forEach((m) => m.dispose());
      dynamicArcGeos = [];
      dynamicArcMats = [];
      pinClickTargetsRef.current = [];
      pinHoldersRef.current.clear();

      const scheduledPoints: THREE.Vector3[] = [];
      pinsRef.current.forEach((pin) => {
        const surfacePos = latLonToVec3(pin.lat, pin.lon, 1.004);
        const normal = surfacePos.clone().normalize();
        if (pin.kind === 'scheduled') {
          scheduledPoints.push(surfacePos);
        }

        const holder = new THREE.Group();
        holder.position.copy(surfacePos);
        holder.quaternion.setFromUnitVectors(_upAxis, normal);
        holder.userData = { pinId: pin.id };

        const pinMat =
          pin.kind === 'request'
            ? pinMatRequest
            : pin.status === 'booked'
            ? pinMatBooked
            : pin.status === 'pending'
            ? pinMatPending
            : pinMatScheduled;
        const ringMat =
          pin.kind === 'request'
            ? ringMatRequest
            : pin.status === 'booked'
            ? ringMatBooked
            : pin.status === 'pending'
            ? ringMatPending
            : ringMatScheduled;

        // Composite 3-part beacon pin: tapered mast + luminous beacon orb + satin white equatorial collar + surface ring
        const stem = new THREE.Mesh(stemPinGeo, pinMat);
        stem.position.y = 0.042;
        holder.add(stem);

        const head = new THREE.Mesh(headPinGeo, pinMat);
        head.position.y = 0.092;
        head.userData = { pin };
        holder.add(head);

        const collar = new THREE.Mesh(collarPinGeo, pinCollarMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.092;
        holder.add(collar);

        const ring = new THREE.Mesh(ringPinGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.005;
        holder.add(ring);

        // Generous invisible collision sphere so clicking/tapping booked city pins is effortless
        const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
        hitProxy.position.y = 0.075;
        hitProxy.userData = { pin };
        holder.add(hitProxy);

        pinClickTargetsRef.current.push(hitProxy, head);
        pinHoldersRef.current.set(pin.id, holder);
        pinGroup.add(holder);
      });

      // Crisp flight path arcs connecting booked / scheduled tour cities
      for (let i = 0; i < scheduledPoints.length - 1; i++) {
        const start = scheduledPoints[i];
        const end = scheduledPoints[i + 1];
        const mid = start.clone().add(end).multiplyScalar(0.5);
        const dist = start.distanceTo(end);
        if (dist < 0.02) continue;
        mid.normalize().multiplyScalar(1.0 + Math.min(0.32, 0.1 + dist * 0.18));

        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const points = curve.getPoints(36);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(points);
        const arcMat = new THREE.LineBasicMaterial({
          color: '#7DD3FC',
          transparent: true,
          opacity: 0.8,
        });
        dynamicArcGeos.push(arcGeo);
        dynamicArcMats.push(arcMat);
        pinGroup.add(new THREE.Line(arcGeo, arcMat));
      }
    };

    syncPinsFnRef.current = rebuildPinsInScene;
    rebuildPinsInScene();

    // --- POINTER INTERACTION (Rotate Mode vs Mark Mode + Direct Pin Click/Hover + Wheel Zoom) ---
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isPointerDown = false;
    let movedDistance = 0;
    let lastX = 0;
    let lastY = 0;
    let lastHoverCheck = 0;

    const getNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const raycastPinAtPointer = (clientX: number, clientY: number): GlobePinData | null => {
      if (pinClickTargetsRef.current.length === 0) return null;
      getNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const pinHits = raycaster.intersectObjects(pinClickTargetsRef.current, false);
      if (pinHits.length === 0) return null;

      // Ensure pin is on the visible front hemisphere of the globe (not behind the Earth)
      const globeHits = raycaster.intersectObject(globeMesh, false);
      const closestGlobeDist = globeHits.length > 0 ? globeHits[0].distance : Infinity;
      for (const hit of pinHits) {
        if (hit.distance <= closestGlobeDist + 0.12) {
          const hitPin = hit.object.userData?.pin as GlobePinData | undefined;
          if (hitPin) return hitPin;
        }
      }
      return null;
    };

    const markAtPointer = (clientX: number, clientY: number, forceAdd: boolean) => {
      getNdc(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(globeMesh, false);
      if (hits.length === 0) return false;
      const localPt = globePivot.worldToLocal(hits[0].point.clone());
      const { lat, lon } = vec3ToLatLon(localPt);
      const territory = findTerritoryAtLatLon(lat, lon);
      if (!territory) return false;

      setSelectedTerritoryId(territory.id);
      toggleScratchTerritoryRef.current(territory.id, forceAdd);
      const matchingPin = pinsRef.current.find((p) => p.territoryId === territory.id) || null;
      setSelectedPinId(matchingPin ? matchingPin.id : null);
      return true;
    };

    const handlePointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      movedDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      autoSpinRef.current = false;

      // If clicking directly on a booked city pin, let pointerup select it cleanly without scratching behind it
      const pinHit = raycastPinAtPointer(e.clientX, e.clientY);
      if (!pinHit && interactionModeRef.current === 'scratch') {
        markAtPointer(e.clientX, e.clientY, true);
      }
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {}
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isPointerDown) {
        // Throttled hover raycast (20fps max) for instant pin hover feedback & pointer cursor
        const now = performance.now();
        if (now - lastHoverCheck < 50) return;
        lastHoverCheck = now;
        const hovered = raycastPinAtPointer(e.clientX, e.clientY);
        const nextId = hovered ? hovered.id : null;
        if (nextId !== hoveredPinIdRef.current) {
          hoveredPinIdRef.current = nextId;
          setHoveredPinId(nextId);
          renderer.domElement.style.cursor = nextId ? 'pointer' : '';
        }
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDistance += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      if (interactionModeRef.current === 'scratch') {
        markAtPointer(e.clientX, e.clientY, true);
        targetRotRef.current.rotY += dx * 0.002;
        return;
      }

      const zoomFactor = targetDistRef.current / 3.0;
      targetRotRef.current.rotY += dx * 0.0068 * zoomFactor;
      targetRotRef.current.rotX = Math.max(
        -1.05,
        Math.min(1.05, targetRotRef.current.rotX + dy * 0.006 * zoomFactor)
      );
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {}

      if (movedDistance < 8) {
        // Direct pin click works in BOTH Rotate & Mark modes
        const hitPin = raycastPinAtPointer(e.clientX, e.clientY);
        if (hitPin) {
          autoSpinRef.current = false;
          setSelectedPinId(hitPin.id);
          if (hitPin.territoryId) setSelectedTerritoryId(hitPin.territoryId);
          targetRotRef.current = targetRotationForLatLon(hitPin.lat, hitPin.lon);
          targetDistRef.current = Math.min(targetDistRef.current, 2.22);
          setZoomDistance(targetDistRef.current);
          setDirectoryOpen(false);
          return;
        }

        if (interactionModeRef.current === 'rotate') {
          getNdc(e.clientX, e.clientY);
          raycaster.setFromCamera(pointerNdc, camera);
          const globeHits = raycaster.intersectObject(globeMesh, false);
          if (globeHits.length > 0) {
            const localPt = globePivot.worldToLocal(globeHits[0].point.clone());
            const { lat, lon } = vec3ToLatLon(localPt);
            const territory = findTerritoryAtLatLon(lat, lon);
            if (territory) {
              setSelectedTerritoryId(territory.id);
              const matchingPin =
                pinsRef.current.find((p) => p.territoryId === territory.id) || null;
              setSelectedPinId(matchingPin ? matchingPin.id : null);
              targetRotRef.current = targetRotationForLatLon(territory.lat, territory.lon);
            }
          }
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = Math.max(1.52, Math.min(4.1, targetDistRef.current + e.deltaY * 0.0018));
      targetDistRef.current = next;
      setZoomDistance(next);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });

    let viewW = container.clientWidth || 640;
    let viewH = container.clientHeight || 430;
    const resizeObserver = new ResizeObserver(() => {
      viewW = container.clientWidth || 640;
      viewH = container.clientHeight || 430;
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH);
    });
    resizeObserver.observe(container);

    // Animation loop with GPU fenceSync pacing + zero-GC 3D→2D projected pin label sync
    let frameId = 0;
    let disposed = false;
    const gl2 = gl instanceof WebGL2RenderingContext ? gl : null;

    const afterDraw = (cb: () => void) => {
      if (!gl2) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl2.deleteSync(sync);
          return;
        }
        const status = sync ? gl2.getSyncParameter(sync, gl2.SYNC_STATUS) : gl2.SIGNALED;
        if (status === gl2.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl2.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    let lastTime = performance.now();
    const animate = () => {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.hidden) {
        frameId = 0;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (autoSpinRef.current && !isPointerDown) {
        targetRotRef.current.rotY += 0.13 * dt;
      }

      // Gentle independent atmospheric cloud drift
      cloudMesh.rotation.y += 0.018 * dt;

      const lerpAlpha = 1 - Math.exp(-6.2 * dt);
      globePivot.rotation.y += (targetRotRef.current.rotY - globePivot.rotation.y) * lerpAlpha;
      globePivot.rotation.x += (targetRotRef.current.rotX - globePivot.rotation.x) * lerpAlpha;
      camera.position.z += (targetDistRef.current - camera.position.z) * lerpAlpha;
      camera.lookAt(0, -0.06, 0);

      // Smoothly scale hovered / selected 3D pins
      const scaleAlpha = 1 - Math.exp(-12 * dt);
      pinHoldersRef.current.forEach((holder, pid) => {
        const targetScale =
          pid === selectedPinIdRef.current
            ? 1.42
            : pid === hoveredPinIdRef.current
            ? 1.24
            : 1.0;
        const nextScale = holder.scale.x + (targetScale - holder.scale.x) * scaleAlpha;
        holder.scale.setScalar(nextScale);
      });

      // Update world matrices once, then project front-facing booked city pins to 2D screen overlay
      globePivot.updateMatrixWorld(true);
      globePivot.getWorldPosition(_globeCenterWorld);

      const labelMap = pinLabelElsRef.current;
      if (labelMap.size > 0) {
        const activePins = pinsRef.current;
        for (let i = 0; i < activePins.length; i++) {
          const pin = activePins[i];
          const btnEl = labelMap.get(pin.id);
          if (!btnEl) continue;

          const phi = (90 - pin.lat) * (Math.PI / 180);
          const theta = (pin.lon + 180) * (Math.PI / 180);
          const r = 1.115;
          _pinLocalPos.set(
            -r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
          );
          _pinWorldPos.copy(_pinLocalPos).applyMatrix4(globePivot.matrixWorld);
          _pinWorldNormal.copy(_pinWorldPos).sub(_globeCenterWorld).normalize();
          _camToPinDir.copy(camera.position).sub(_pinWorldPos).normalize();
          const facing = _pinWorldNormal.dot(_camToPinDir);

          if (facing > 0.14) {
            _pinProjNdc.copy(_pinWorldPos).project(camera);
            const sx = (_pinProjNdc.x * 0.5 + 0.5) * viewW;
            const sy = (-_pinProjNdc.y * 0.5 + 0.5) * viewH;
            const inBounds = sx > 24 && sx < viewW - 24 && sy > 24 && sy < viewH - 36;
            if (inBounds) {
              btnEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -105%)`;
              btnEl.style.opacity = facing > 0.3 ? '1' : String(Math.max(0.25, (facing - 0.14) / 0.16));
              btnEl.style.pointerEvents = 'auto';
              btnEl.style.visibility = 'visible';
            } else {
              btnEl.style.opacity = '0';
              btnEl.style.pointerEvents = 'none';
              btnEl.style.visibility = 'hidden';
            }
          } else {
            btnEl.style.opacity = '0';
            btnEl.style.pointerEvents = 'none';
            btnEl.style.visibility = 'hidden';
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        frameId = window.requestAnimationFrame(animate);
      }
    };
    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.hidden) {
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        frameId = 0;
      } else if (!frameId) {
        lastTime = performance.now();
        frameId = window.requestAnimationFrame(animate);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    frameId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      syncPinsFnRef.current = null;
      pinGroupRef.current = null;
      pinClickTargetsRef.current = [];
      pinHoldersRef.current.clear();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('wheel', handleWheel);

      starGeo.dispose();
      starMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      cloudsTexture.dispose();
      roughnessTexture.dispose();
      bumpTexture.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      meridianArcGeo.dispose();
      meridianTrimGeo.dispose();
      pinAxisGeo.dispose();
      capGeo.dispose();
      stemGeo.dispose();
      collarGeo.dispose();
      baseUpperGeo.dispose();
      baseSteelRingGeo.dispose();
      baseFootGeo.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      brushedSteelMat.dispose();
      darkTitaniumMat.dispose();
      matteSlateBaseMat.dispose();
      stemPinGeo.dispose();
      headPinGeo.dispose();
      collarPinGeo.dispose();
      ringPinGeo.dispose();
      hitProxyGeo.dispose();
      pinMatBooked.dispose();
      pinMatScheduled.dispose();
      pinMatPending.dispose();
      pinMatRequest.dispose();
      pinCollarMat.dispose();
      hitProxyMat.dispose();
      ringMatBooked.dispose();
      ringMatScheduled.dispose();
      ringMatPending.dispose();
      ringMatRequest.dispose();
      dynamicArcGeos.forEach((g) => g.dispose());
      dynamicArcMats.forEach((m) => m.dispose());
      mapTexture.dispose();
      releaseCanvas(baseTerrainCanvas);
      releaseCanvas(mapCanvas);
      releaseCanvas(roughnessCanvas);
      releaseCanvas(bumpCanvas);
      releaseCanvas(cloudsCanvas);
      envTarget.dispose();
      pmremGenerator.dispose();
      const glCanvas = renderer.domElement;
      renderer.dispose();
      releaseCanvas(glCanvas);
    };
  }, []);

  // Re-sync 3D pins & flight arcs cleanly in place whenever booked cities or fan requests change
  useEffect(() => {
    syncPinsFnRef.current?.();
  }, [pins]);

  const selectedTerritory = useMemo(
    () => (selectedTerritoryId ? GLOBE_TERRITORIES.find((t) => t.id === selectedTerritoryId) || null : null),
    [selectedTerritoryId]
  );

  const filteredTerritories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GLOBE_TERRITORIES.filter((t) => {
      if (directoryTab === 'highlighted' && !highlightedTerritoryIds.has(t.id)) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.hubCity.toLowerCase().includes(q) ||
        t.country.toLowerCase().includes(q) ||
        t.shortLabel.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const aActive = highlightedTerritoryIds.has(a.id) ? 1 : 0;
      const bActive = highlightedTerritoryIds.has(b.id) ? 1 : 0;
      if (bActive !== aActive) return bActive - aActive;
      return a.name.localeCompare(b.name);
    });
  }, [searchQuery, directoryTab, highlightedTerritoryIds]);

  const filteredBookedPins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return bookedCityPins;
    return bookedCityPins.filter(
      (pin) =>
        pin.city.toLowerCase().includes(q) ||
        pin.country.toLowerCase().includes(q) ||
        pin.title.toLowerCase().includes(q) ||
        (pin.bookings || []).some((b) => b.title.toLowerCase().includes(q))
    );
  }, [bookedCityPins, searchQuery]);

  const highlightedCount = highlightedTerritoryIds.size;
  const selectedIsMarked = selectedTerritory ? highlightedTerritoryIds.has(selectedTerritory.id) : false;

  const getPinAccentColor = (pin: GlobePinData) => {
    if (pin.kind === 'request') return '#FB7185';
    if (pin.status === 'booked') return '#34D399';
    if (pin.status === 'pending') return '#818CF8';
    return '#38BDF8';
  };

  const getPinStatusLabel = (pin: GlobePinData) => {
    if (pin.kind === 'request') {
      return `${pin.requestCount || 1} Fan ${(pin.requestCount || 1) === 1 ? 'Vote' : 'Votes'}`;
    }
    if (pin.status === 'booked') return 'Confirmed Booking';
    if (pin.status === 'pending') return 'Pending Booking Hold';
    return 'Scheduled Live Stop';
  };

  return (
    <section
      aria-label="Interactive 3D Booking and Tour Globe"
      className="relative rounded-2xl overflow-hidden border border-sky-400/20 bg-[#060A12] text-[#F1F5F9] shadow-[0_24px_56px_rgba(0,0,0,0.65)]"
    >
      {/* Top Editorial Header Strip */}
      <div className="px-4 py-3 sm:px-5 border-b border-white/10 bg-[#0A101B] flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.2em] text-sky-400">
            <Globe2 className="w-3.5 h-3.5 shrink-0" />
            <span>Interactive 3D Booking &amp; Tour Globe</span>
          </div>
          <p className="text-xs text-white/65 mt-0.5">
            Click any pinned city directly on the 3D globe to inspect booking dates, venues &amp; times.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs tabular-nums">
          <div className="text-right">
            <span className="font-semibold text-emerald-300">{bookedCityPins.length}</span>
            <span className="text-white/55"> {bookedCityPins.length === 1 ? 'city' : 'cities'}</span>
          </div>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <div className="text-right">
            <span className="font-semibold text-sky-300">{scheduledStops.length}</span>
            <span className="text-white/55"> {scheduledStops.length === 1 ? 'booking' : 'bookings'}</span>
          </div>
        </div>
      </div>

      {/* Main Stage: Realistic 3D Earth Globe + Direct Projected City Pins + Booking Details Overlay */}
      <div className="relative h-[450px] sm:h-[510px] bg-[radial-gradient(circle_at_35%_32%,#10253F_0%,#08101C_52%,#04070D_100%)] overflow-hidden">
        {/* WebGL Canvas Container */}
        {webglUnavailable ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white/70">
            <Globe2 className="w-10 h-10 text-sky-400 mb-2" />
            <p className="text-sm font-semibold text-white">3D Globe Preview Unavailable</p>
            <p className="text-xs text-white/60 mt-1 max-w-sm">
              Use the city pins list below or directory panel to inspect booked cities and dates.
            </p>
          </div>
        ) : (
          <div
            ref={mountRef}
            className={`w-full h-full touch-none ${
              interactionMode === 'scratch' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
            }`}
          />
        )}

        {/* Direct Interactive 3D-Projected City Pin Labels on the Map Surface (zero backdrop-blur) */}
        {!webglUnavailable && (
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
            {pins.map((pin) => {
              const isSelected = selectedPin?.id === pin.id;
              const isHovered = hoveredPinId === pin.id;
              const accent = getPinAccentColor(pin);
              const bookingCount = pin.bookings?.length || 0;

              return (
                <button
                  key={pin.id}
                  ref={(el) => {
                    if (el) pinLabelElsRef.current.set(pin.id, el);
                    else pinLabelElsRef.current.delete(pin.id);
                  }}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    focusPin(pin, true);
                  }}
                  onMouseEnter={() => {
                    hoveredPinIdRef.current = pin.id;
                    setHoveredPinId(pin.id);
                  }}
                  onMouseLeave={() => {
                    if (hoveredPinIdRef.current === pin.id) {
                      hoveredPinIdRef.current = null;
                      setHoveredPinId(null);
                    }
                  }}
                  style={{
                    visibility: 'hidden',
                    opacity: 0,
                    willChange: 'transform, opacity',
                  }}
                  aria-label={`Inspect ${pin.city} — ${getPinStatusLabel(pin)}`}
                  className={`absolute top-0 left-0 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap border shadow-[0_6px_18px_rgba(0,0,0,0.6)] cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#0F1B2E] border-sky-300 text-white z-20'
                      : isHovered
                      ? 'bg-[#122036] border-white/45 text-white z-10'
                      : 'bg-[#09101C]/92 border-white/22 text-white/95 hover:border-sky-300'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: accent }}
                  />
                  <span>{pin.shortCity}</span>
                  {bookingCount > 1 && (
                    <span className="text-[10px] font-mono text-sky-300 tabular-nums">
                      ({bookingCount})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Top-Left Minimal Zoom & Detail Readout (solid rgba — zero backdrop-blur over WebGL) */}
        <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5">
          <div className="rounded-lg bg-[#0B121E]/94 border border-white/12 px-2.5 py-1.5 text-[11px] font-mono text-white/85 tabular-nums">
            {showStreetDetail ? 'Metro Grid Detail' : 'Orbital View'} ·{' '}
            {Math.round((4.1 - zoomDistance + 1) * 28)}%
          </div>
          <button
            type="button"
            onClick={() => handleZoomStep(-0.42)}
            aria-label="Zoom in globe"
            title="Zoom in"
            className="w-8 h-8 rounded-lg bg-[#0B121E]/94 hover:bg-[#162235] border border-white/15 text-white inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomStep(0.42)}
            aria-label="Zoom out globe"
            title="Zoom out"
            className="w-8 h-8 rounded-lg bg-[#0B121E]/94 hover:bg-[#162235] border border-white/15 text-white inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset globe view"
            title="Reset globe"
            className="w-8 h-8 rounded-lg bg-[#0B121E]/94 hover:bg-[#162235] border border-white/15 text-white/85 inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Top-Right Collapsible Booked Cities & Territories Directory (solid slate, zero backdrop-blur) */}
        <div className="absolute top-3 right-3 z-20 w-[216px] sm:w-[248px] max-w-[calc(100%-24px)]">
          <div className="rounded-xl bg-[#0B121E]/96 border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.62)] overflow-hidden">
            <button
              type="button"
              onClick={() => setDirectoryOpen((prev) => !prev)}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer hover:bg-white/[0.04] transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white tabular-nums">
                  {bookedCityPins.length} Booked {bookedCityPins.length === 1 ? 'City' : 'Cities'}
                </div>
                <div className="text-[10px] text-sky-400 truncate">
                  {highlightedCount} / {GLOBE_TERRITORIES.length} territories marked
                </div>
              </div>
              {directoryOpen ? (
                <ChevronUp className="w-4 h-4 text-white/65 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-white/65 shrink-0" />
              )}
            </button>

            {directoryOpen && (
              <div className="border-t border-white/10 p-2.5 space-y-2">
                {/* Search bar */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search booked city or region..."
                    aria-label="Search globe cities and territories"
                    className="w-full h-8 pl-7 pr-7 rounded-lg bg-[#060B14] border border-white/12 focus:border-sky-400 text-[11.5px] text-white placeholder:text-white/40 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-white/50 hover:text-white bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Booked / All / Marked filter */}
                <div className="grid grid-cols-3 gap-1 bg-[#060B14] p-0.5 rounded-lg border border-white/10">
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('booked')}
                    className={`h-7 rounded-md text-[10.5px] font-semibold cursor-pointer border-0 transition-colors ${
                      directoryTab === 'booked'
                        ? 'bg-emerald-400 text-[#051811]'
                        : 'bg-transparent text-white/60 hover:text-white'
                    }`}
                  >
                    Booked ({bookedCityPins.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('all')}
                    className={`h-7 rounded-md text-[10.5px] font-semibold cursor-pointer border-0 transition-colors ${
                      directoryTab === 'all'
                        ? 'bg-[#1D2B3E] text-white'
                        : 'bg-transparent text-white/60 hover:text-white'
                    }`}
                  >
                    All ({GLOBE_TERRITORIES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectoryTab('highlighted')}
                    className={`h-7 rounded-md text-[10.5px] font-semibold cursor-pointer border-0 transition-colors ${
                      directoryTab === 'highlighted'
                        ? 'bg-sky-400 text-[#06101B]'
                        : 'bg-transparent text-white/60 hover:text-white'
                    }`}
                  >
                    Marked
                  </button>
                </div>

                {/* Scrollable Booked Cities OR Territory List */}
                <div className="max-h-[205px] overflow-y-auto divide-y divide-white/[0.06] pr-0.5">
                  {directoryTab === 'booked' ? (
                    filteredBookedPins.length === 0 ? (
                      <div className="py-5 px-2 text-center text-[11px] text-white/55">
                        No booked cities match your filter yet.
                      </div>
                    ) : (
                      filteredBookedPins.map((pin) => {
                        const isSel = selectedPin?.id === pin.id;
                        const count = pin.bookings?.length || 1;
                        return (
                          <button
                            key={pin.id}
                            type="button"
                            onClick={() => focusPin(pin, true)}
                            className={`w-full px-2 py-2 flex items-center justify-between gap-2 text-left cursor-pointer border-0 transition-colors ${
                              isSel
                                ? 'bg-emerald-400/16 text-white'
                                : 'bg-transparent hover:bg-white/[0.05] text-white/85'
                            }`}
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: getPinAccentColor(pin) }}
                              />
                              <div className="min-w-0">
                                <div className="text-[11.5px] font-semibold truncate leading-tight">
                                  {pin.city}
                                </div>
                                <div className="text-[10px] text-white/55 truncate">
                                  {pin.dateKey ? formatBookingDateLong(pin.dateKey) : pin.country}
                                </div>
                              </div>
                            </div>
                            <span className="text-[10px] font-mono text-emerald-300 shrink-0 tabular-nums">
                              {count} {count === 1 ? 'date' : 'dates'}
                            </span>
                          </button>
                        );
                      })
                    )
                  ) : (
                    filteredTerritories.map((territory) => {
                      const isMarked = highlightedTerritoryIds.has(territory.id);
                      const isSel = selectedTerritoryId === territory.id;
                      return (
                        <button
                          key={territory.id}
                          type="button"
                          onClick={() => focusTerritory(territory, true)}
                          className={`w-full px-2 py-2 flex items-center justify-between gap-2 text-left cursor-pointer border-0 transition-colors ${
                            isSel ? 'bg-sky-400/18 text-white' : 'bg-transparent hover:bg-white/[0.05] text-white/85'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isMarked ? 'bg-sky-400' : 'bg-white/20'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-[11.5px] font-semibold truncate leading-tight">
                                {territory.name}
                              </div>
                              <div className="text-[10px] text-white/50 truncate">
                                {territory.hubCity}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[9.5px] font-mono uppercase shrink-0 ${
                              isMarked ? 'text-sky-300' : 'text-white/35'
                            }`}
                          >
                            {isMarked ? 'Active' : territory.shortLabel}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Interactive On-Map Booking Details Drawer (Appears Directly on 3D Map When a Pin is Clicked) */}
        {selectedPin && (
          <div
            role="dialog"
            aria-label={`Booking details for ${selectedPin.city}`}
            className="absolute left-3 right-3 sm:left-3.5 sm:right-auto sm:w-[348px] bottom-[62px] z-30 rounded-2xl bg-[#0A1220]/96 border border-sky-400/35 shadow-[0_18px_46px_rgba(0,0,0,0.78)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 border-b border-white/10 flex items-start justify-between gap-2.5 bg-[#0E182A]">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-sky-300">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: getPinAccentColor(selectedPin) }}
                  />
                  <span>{getPinStatusLabel(selectedPin)}</span>
                </div>
                <h4 className="text-sm font-bold text-white truncate mt-0.5">
                  {selectedPin.city}
                  {selectedPin.country &&
                  !selectedPin.city.toLowerCase().includes(selectedPin.country.toLowerCase())
                    ? ` · ${selectedPin.country}`
                    : ''}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPinId(null)}
                aria-label="Close booking details"
                className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white inline-flex items-center justify-center border-0 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Body: Full Booking List for Booked / Scheduled City OR Fan Vote Details */}
            <div className="p-3 max-h-[210px] overflow-y-auto space-y-2.5">
              {selectedPin.kind === 'scheduled' &&
              selectedPin.bookings &&
              selectedPin.bookings.length > 0 ? (
                selectedPin.bookings.map((booking) => {
                  const statusText =
                    booking.status === 'booked'
                      ? 'Confirmed Booked'
                      : booking.status === 'pending'
                      ? `Pending Hold${
                          booking.requestCount ? ` · ${booking.requestCount} req` : ''
                        }`
                      : booking.categoryLabel || 'Scheduled Event';

                  return (
                    <div
                      key={booking.id}
                      className="rounded-xl bg-[#070D18] border border-white/10 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-white leading-snug">
                          {booking.title}
                        </div>
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            booking.status === 'booked'
                              ? 'text-emerald-300'
                              : booking.status === 'pending'
                              ? 'text-indigo-300'
                              : 'text-sky-300'
                          }`}
                        >
                          {statusText}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-white/75 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="w-3 h-3 text-sky-400 shrink-0" />
                          <span>{formatBookingDateLong(booking.dateKey)}</span>
                        </span>
                        {booking.timeLabel && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-sky-400 shrink-0" />
                            <span>{booking.timeLabel}</span>
                          </span>
                        )}
                      </div>

                      {booking.locationLabel && (
                        <div className="flex items-center gap-1.5 text-[11px] text-white/65">
                          <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span className="truncate">{booking.locationLabel}</span>
                        </div>
                      )}

                      {booking.description && (
                        <p className="text-[11px] text-white/60 leading-relaxed">
                          {booking.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {onSelectDateKey && (
                          <button
                            type="button"
                            onClick={() => onSelectDateKey(booking.dateKey)}
                            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-[#08101C] text-[11px] font-bold cursor-pointer border-0 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <CalendarDays className="w-3 h-3" />
                            <span>View Date on Calendar</span>
                          </button>
                        )}
                        {onAddBookingToCalendar && (
                          <button
                            type="button"
                            onClick={() => onAddBookingToCalendar(booking)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#152236] hover:bg-[#1E314D] text-sky-200 border border-sky-400/30 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                          >
                            <CalendarPlus className="w-3 h-3" />
                            <span>Add to Calendar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-xl bg-[#070D18] border border-white/10 p-2.5 space-y-1">
                  <div className="text-xs font-bold text-white">{selectedPin.title}</div>
                  <p className="text-[11px] text-white/70">{selectedPin.subtitle}</p>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            {(onBookCity || onRequestCityStop) && (
              <div className="px-3 py-2 border-t border-white/10 bg-[#080E1A] flex items-center justify-between gap-2">
                <span className="text-[10.5px] text-white/55 truncate">
                  Want a date in {selectedPin.shortCity}?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (onBookCity) {
                      onBookCity(selectedPin.shortCity, selectedPin.country);
                    } else if (onRequestCityStop) {
                      onRequestCityStop(selectedPin.shortCity, selectedPin.country);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-[#06101B] text-[11px] font-bold cursor-pointer border-0 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{onBookCity ? 'Book This City' : 'Request Tour Stop'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bottom Centered Mode Switcher: Mark Mode vs Rotate */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 rounded-xl bg-[#0B121E]/95 border border-white/16 p-1 shadow-[0_12px_30px_rgba(0,0,0,0.65)]">
          <button
            type="button"
            onClick={() => setInteractionMode('scratch')}
            className={`px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border-0 transition-colors whitespace-nowrap ${
              interactionMode === 'scratch'
                ? 'bg-sky-400 text-[#06101B]'
                : 'bg-transparent text-white/75 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Mark Mode</span>
          </button>
          <button
            type="button"
            onClick={() => setInteractionMode('rotate')}
            className={`px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border-0 transition-colors whitespace-nowrap ${
              interactionMode === 'rotate'
                ? 'bg-white text-[#08101C]'
                : 'bg-transparent text-white/75 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Rotate</span>
          </button>
        </div>
      </div>

      {/* Quick-Jump Booked Cities Strip (Click Any Booked City to Rotate Globe & Inspect Details) */}
      {bookedCityPins.length > 0 && (
        <div className="px-4 py-2.5 sm:px-5 bg-[#080E18] border-t border-white/10 flex items-center gap-2 overflow-x-auto">
          <span className="text-[10.5px] font-mono uppercase tracking-wider text-white/55 whitespace-nowrap shrink-0 inline-flex items-center gap-1">
            <Navigation className="w-3 h-3 text-emerald-400" />
            <span>Booked Pins:</span>
          </span>
          {bookedCityPins.map((pin) => {
            const isSel = selectedPin?.id === pin.id;
            const count = pin.bookings?.length || 1;
            return (
              <button
                key={pin.id}
                type="button"
                onClick={() => focusPin(pin, true)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  isSel
                    ? 'bg-emerald-400/18 border-emerald-400/65 text-white'
                    : 'bg-[#10192A] border-white/12 text-white/80 hover:border-sky-400/50 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: getPinAccentColor(pin) }}
                />
                <span>{pin.shortCity}</span>
                <span className="text-[10px] font-mono text-white/55 tabular-nums">
                  {count > 1 ? `${count} dates` : pin.dateKey?.slice(5)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Selected Region & Booking Action Bar */}
      {selectedTerritory ? (
        <div className="px-4 py-3.5 sm:px-5 bg-[#0A101B] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
              <h4 className="text-sm font-semibold text-white truncate">
                {selectedPin
                  ? `${selectedPin.title} (${selectedPin.city})`
                  : `${selectedTerritory.hubCity}, ${selectedTerritory.name}`}
              </h4>
              <span className="text-[11px] font-mono uppercase tracking-wider text-sky-300">
                {selectedPin
                  ? getPinStatusLabel(selectedPin)
                  : selectedIsMarked
                  ? 'Marked Stop'
                  : 'Open Territory'}
              </span>
            </div>
            <p className="text-xs text-white/60 mt-0.5 truncate">
              {selectedPin
                ? selectedPin.subtitle
                : `${selectedTerritory.country} · Click any live city pin on the globe for booking details or book a date here.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleScratchTerritory(selectedTerritory.id, false)}
              className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer border transition-colors whitespace-nowrap ${
                selectedIsMarked
                  ? 'bg-sky-950/70 border-sky-400/50 text-sky-200 hover:bg-sky-900/70'
                  : 'bg-[#121B2B] border-white/15 text-white/85 hover:border-sky-400/55'
              }`}
            >
              {selectedIsMarked ? 'Clear Mark' : 'Mark Stop'}
            </button>

            {selectedPin?.kind === 'scheduled' && selectedPin.dateKey && onSelectDateKey && (
              <button
                type="button"
                onClick={() => onSelectDateKey(selectedPin.dateKey!)}
                className="px-3.5 py-2 min-h-[40px] rounded-lg bg-white hover:bg-slate-100 text-[#08101C] text-xs font-semibold cursor-pointer border-0 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Jump to {selectedPin.dateKey}</span>
              </button>
            )}

            {(onBookCity || onRequestCityStop) && (
              <button
                type="button"
                onClick={() => {
                  const city = selectedPin?.shortCity || selectedTerritory.hubCity;
                  const country = selectedPin?.country || selectedTerritory.country;
                  if (onBookCity) {
                    onBookCity(city, country);
                  } else if (onRequestCityStop) {
                    onRequestCityStop(city, country);
                  }
                }}
                className="px-3.5 py-2 min-h-[40px] rounded-lg bg-sky-400 hover:bg-sky-300 text-[#06101B] text-xs font-bold cursor-pointer border-0 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{onBookCity ? 'Book This City' : 'Request Tour Stop'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="px-4 py-3 sm:px-5 bg-[#0A101B] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-white/65">
          <span>
            {bookedCityPins.length > 0
              ? 'Click any live booked city pin on the globe to view dates, venues & booking details.'
              : 'No live booked cities pinned yet — tap any region on the globe to book a city or request a tour stop.'}
          </span>
        </div>
      )}
    </section>
  );
}
