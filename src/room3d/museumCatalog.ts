/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import markUrl from '../assets/images/villa_photo_mark.webp';
import monochromeUrl from '../assets/images/villa_photo_monochrome.webp';
import onsetUrl from '../assets/images/villa_photo_onset.webp';
import portraitUrl from '../assets/images/villa_photo_portrait.webp';
import sessionUrl from '../assets/images/villa_photo_session.webp';
import turntableUrl from '../assets/images/villa_photo_turntable.webp';
import type { CameraPreset } from './types';

export interface MuseumPhotoSpec {
  item: string;
  url: string;
  title: string;
  note: string;
  size: [number, number];
  at: [number, number, number];
  turn: number;
}

const BACK_Z = -3.61;
const LEFT_X = -6.665;
const FACING_RIGHT = Math.PI / 2;

/** Single source of truth for both the 3D 2F Museum frames and the in-room Exhibit Lightbox */
export const MUSEUM_PHOTOS: MuseumPhotoSpec[] = [
  {
    item: 'studio-photo-1',
    url: sessionUrl,
    title: 'Nashville Studio Session',
    note: 'Official Lookbook',
    size: [0.62, 0.93],
    at: [-6.14, 5.02, BACK_Z],
    turn: 0,
  },
  {
    item: 'studio-photo-2',
    url: portraitUrl,
    title: 'Cultural Imprint Portrait',
    note: 'Editorial Visual',
    size: [0.9, 1.35],
    at: [-5.08, 5.1, BACK_Z],
    turn: 0,
  },
  {
    item: 'studio-photo-4',
    url: onsetUrl,
    title: 'On-Set Studio Capture',
    note: 'Nashville',
    size: [0.66, 0.88],
    at: [-4.02, 5.02, BACK_Z],
    turn: 0,
  },
  {
    item: 'studio-photo-3',
    url: monochromeUrl,
    title: 'After-Hours Monochrome',
    note: 'Photo Frame',
    size: [0.7, 1.05],
    at: [LEFT_X, 5.05, -2.4],
    turn: FACING_RIGHT,
  },
  {
    item: 'studio-photo-6',
    url: turntableUrl,
    title: '360° Turntable Hero Still',
    note: 'Interactive Visual',
    size: [0.72, 1.07],
    at: [LEFT_X, 5.05, -1.15],
    turn: FACING_RIGHT,
  },
  {
    item: 'studio-photo-5',
    url: markUrl,
    title: 'Thewclubbiggs Signature Mark',
    note: 'Official Artwork',
    size: [0.66, 0.985],
    at: [LEFT_X, 5.05, 0.1],
    turn: FACING_RIGHT,
  },
];

export type VillaExhibitSelection =
  | {
      kind: 'photo';
      itemId: string;
      title: string;
    }
  | {
      kind: 'video';
      videoId: string | 'reel';
      title: string;
      source: 'museum' | 'shop-tv';
    };

export type VillaZoneId = 'shop' | 'studio' | 'loft' | 'museum' | 'outside';

export interface VillaCameraSpot {
  id: CameraPreset;
  label: string;
  zone: VillaZoneId;
}

export interface VillaZoneGroup {
  id: VillaZoneId;
  label: string;
  shortLabel: string;
  defaultPreset: CameraPreset;
  spots: VillaCameraSpot[];
}

export const CORNER_CAMERA_PRESETS: { id: CameraPreset; shortLabel: string; label: string }[] = [
  { id: 'corner-fl', shortLabel: 'FL', label: 'Front-Left Corner' },
  { id: 'corner-fr', shortLabel: 'FR', label: 'Front-Right Corner' },
  { id: 'corner-br', shortLabel: 'BR', label: 'Back-Right Corner' },
  { id: 'corner-bl', shortLabel: 'BL', label: 'Back-Left Corner' },
];

export const ROOM_CORNER_FOR_ZONE: Record<VillaZoneId, CameraPreset> = {
  shop: 'shop-corner',
  studio: 'studio-corner',
  loft: 'loft-corner',
  museum: 'museum-corner',
  outside: 'corner-fr',
};

/** Organized floor/zone grouping with dedicated wide corner angles for every room and all 4 exterior corners */
export const VILLA_CAMERA_ZONES: VillaZoneGroup[] = [
  {
    id: 'shop',
    label: '1F Shop',
    shortLabel: '1F Shop',
    defaultPreset: 'showroom',
    spots: [
      { id: 'showroom', label: 'Showroom', zone: 'shop' },
      { id: 'shop-corner', label: 'Corner View', zone: 'shop' },
      { id: 'lockers', label: 'Lockers', zone: 'shop' },
      { id: 'rack', label: 'Merch Rack', zone: 'shop' },
      { id: 'tv', label: 'Shop TV', zone: 'shop' },
    ],
  },
  {
    id: 'studio',
    label: '1F UGC Studio',
    shortLabel: 'Studio',
    defaultPreset: 'ugc',
    spots: [
      { id: 'ugc', label: 'Whole Studio', zone: 'studio' },
      { id: 'studio-corner', label: 'Corner View', zone: 'studio' },
      { id: 'pool', label: 'Pool', zone: 'studio' },
      { id: 'ballpit', label: 'Ball Pit', zone: 'studio' },
      { id: 'gym', label: 'Gym', zone: 'studio' },
      { id: 'selfie', label: 'Giant Donut', zone: 'studio' },
      { id: 'cereal', label: 'Cereal Bowl', zone: 'studio' },
      { id: 'mancave', label: 'Man Cave', zone: 'studio' },
      { id: 'truck', label: 'Lifted Dually', zone: 'studio' },
    ],
  },
  {
    id: 'loft',
    label: '2F Loft',
    shortLabel: '2F Loft',
    defaultPreset: 'upstairs',
    spots: [
      { id: 'upstairs', label: 'Loft View', zone: 'loft' },
      { id: 'loft-corner', label: 'Corner View', zone: 'loft' },
      { id: 'studio', label: 'Studio Desk', zone: 'loft' },
      { id: 'bedroom', label: 'Bedroom', zone: 'loft' },
      { id: 'bio', label: 'Bio Wall', zone: 'loft' },
      { id: 'calendar', label: 'Calendar', zone: 'loft' },
      { id: 'map', label: 'Tour Map', zone: 'loft' },
    ],
  },
  {
    id: 'museum',
    label: '2F Museum',
    shortLabel: 'Museum',
    defaultPreset: 'photos',
    spots: [
      { id: 'photos', label: 'Photo Wall', zone: 'museum' },
      { id: 'videos', label: 'Video Wall', zone: 'museum' },
      { id: 'museum-corner', label: 'Corner View', zone: 'museum' },
    ],
  },
  {
    id: 'outside',
    label: 'Outside',
    shortLabel: 'Outside',
    defaultPreset: 'hero',
    spots: [
      { id: 'hero', label: 'Full Villa', zone: 'outside' },
      { id: 'corner-fl', label: 'Front-Left', zone: 'outside' },
      { id: 'corner-fr', label: 'Front-Right', zone: 'outside' },
      { id: 'corner-br', label: 'Back-Right', zone: 'outside' },
      { id: 'corner-bl', label: 'Back-Left', zone: 'outside' },
      { id: 'front', label: 'Front', zone: 'outside' },
      { id: 'above', label: 'Above', zone: 'outside' },
      { id: 'cars', label: 'Driveway', zone: 'outside' },
    ],
  },
];

export const ALL_VILLA_CAMERA_SPOTS: VillaCameraSpot[] = VILLA_CAMERA_ZONES.flatMap((z) => z.spots);

export function getZoneForCameraPreset(preset: CameraPreset): VillaZoneId {
  return ALL_VILLA_CAMERA_SPOTS.find((s) => s.id === preset)?.zone ?? 'outside';
}

export function getLabelForCameraPreset(preset: CameraPreset): string {
  return (
    ALL_VILLA_CAMERA_SPOTS.find((s) => s.id === preset)?.label ??
    (preset === 'side' ? 'Side' : 'Showroom')
  );
}
