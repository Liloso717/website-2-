/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import blueMoneyUrl from '../assets/images/art/blue-money.webp';
import carLiftUrl from '../assets/images/art/car-lift.webp';
import cashRunUrl from '../assets/images/art/cash-run.webp';
import diamondShadesUrl from '../assets/images/art/diamond-shades.webp';
import diamondSmileUrl from '../assets/images/art/diamond-smile.webp';
import figureSetUrl from '../assets/images/art/figure-set.webp';
import greenLeatherUrl from '../assets/images/art/green-leather.webp';
import moneyDanceUrl from '../assets/images/art/money-dance.webp';
import onTheMicUrl from '../assets/images/art/on-the-mic.webp';
import peaceSuitUrl from '../assets/images/art/peace-suit.webp';
import pinkPointUrl from '../assets/images/art/pink-point.webp';
import rockOnUrl from '../assets/images/art/rock-on.webp';
import twinSuitsUrl from '../assets/images/art/twin-suits.webp';
import jewelBustUrl from '../assets/images/art/jewel-bust.webp';
import jewelCrownUrl from '../assets/images/art/jewel-crown.webp';
import jewelPendantUrl from '../assets/images/art/jewel-pendant.webp';
import jewelRingUrl from '../assets/images/art/jewel-ring.webp';
import jewelWatchUrl from '../assets/images/art/jewel-watch.webp';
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
  /** Part of the art wall: where it is in ART_WALL_PICTURE (left, top, right, bottom, from 0 to 1) */
  crop?: [number, number, number, number];
}

/** Everything on the art wall in one picture, so it's one thing to load and draw. In row order. */
export const ART_WALL_PICTURE = '/assets/villa/art-wall.webp?v=1';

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
    size: [0.373, 0.56],
    at: [LEFT_X, 5.854, -2.377],
    crop: [0.7095, 0.0007, 0.8525, 0.3034],
    turn: FACING_RIGHT,
  },
  {
    item: 'studio-photo-6',
    url: turntableUrl,
    title: '360° Turntable Hero Still',
    note: 'Interactive Visual',
    size: [0.47, 0.699],
    at: [LEFT_X, 4.263, -0.607],
    crop: [0.1733, 0.6424, 0.3438, 0.9993],
    turn: FACING_RIGHT,
  },
  {
    item: 'studio-photo-5',
    url: markUrl,
    title: 'Thewclubbiggs Signature Mark',
    note: 'Official Artwork',
    size: [0.468, 0.699],
    at: [LEFT_X, 4.263, -2.86],
    crop: [0.8301, 0.6424, 0.9995, 0.9993],
    turn: FACING_RIGHT,
  },
  {
    item: 'art-peace-suit',
    url: peaceSuitUrl,
    title: 'Peace Sign in Houndstooth',
    note: 'Biggs Art Gallery',
    size: [0.373, 0.56],
    at: [LEFT_X, 5.854, 0.067],
    turn: FACING_RIGHT,
    crop: [0.0005, 0.0007, 0.1436, 0.3034],
  },
  {
    item: 'art-diamond-shades',
    url: diamondShadesUrl,
    title: 'Diamond Biggs Logo',
    note: 'Biggs Art Gallery',
    size: [0.605, 0.56],
    at: [LEFT_X, 5.854, -0.579],
    turn: FACING_RIGHT,
    crop: [0.1465, 0.0007, 0.3794, 0.3034],
  },
  {
    item: 'art-money-dance',
    url: moneyDanceUrl,
    title: 'Money Dance',
    note: 'Biggs Art Gallery',
    size: [0.373, 0.56],
    at: [LEFT_X, 5.854, -1.225],
    turn: FACING_RIGHT,
    crop: [0.3823, 0.0007, 0.5254, 0.3034],
  },
  {
    item: 'art-green-leather',
    url: greenLeatherUrl,
    title: 'Green Leather on the Stool',
    note: 'Biggs Art Gallery',
    size: [0.465, 0.56],
    at: [LEFT_X, 5.854, -1.801],
    turn: FACING_RIGHT,
    crop: [0.5283, 0.0007, 0.7065, 0.3034],
  },
  {
    item: 'art-pink-point',
    url: pinkPointUrl,
    title: 'Color Pop Pose',
    note: 'Biggs Art Gallery',
    size: [0.373, 0.56],
    at: [LEFT_X, 5.854, -2.907],
    turn: FACING_RIGHT,
    crop: [0.8555, 0.0007, 0.9985, 0.3034],
  },
  {
    item: 'art-on-the-mic',
    url: onTheMicUrl,
    title: 'On the Mic',
    note: 'Biggs Art Gallery',
    size: [0.485, 0.648],
    at: [LEFT_X, 5.093, 0.012],
    turn: FACING_RIGHT,
    crop: [0.0005, 0.3075, 0.1763, 0.6383],
  },
  {
    item: 'art-figure-set',
    url: figureSetUrl,
    title: 'Biggs Figure Set',
    note: 'Biggs Art Gallery',
    size: [0.648, 0.648],
    at: [LEFT_X, 5.093, -0.712],
    turn: FACING_RIGHT,
    crop: [0.1792, 0.3075, 0.4146, 0.6383],
  },
  {
    item: 'art-twin-suits',
    url: twinSuitsUrl,
    title: 'Two Biggs, Two Suits',
    note: 'Biggs Art Gallery',
    size: [0.43, 0.648],
    at: [LEFT_X, 5.093, -1.408],
    turn: FACING_RIGHT,
    crop: [0.4175, 0.3075, 0.5732, 0.6383],
  },
  {
    item: 'art-blue-money',
    url: blueMoneyUrl,
    title: 'Blue Money',
    note: 'Biggs Art Gallery',
    size: [0.725, 0.648],
    at: [LEFT_X, 5.093, -2.143],
    turn: FACING_RIGHT,
    crop: [0.5762, 0.3075, 0.8394, 0.6383],
  },
  {
    item: 'art-rock-on',
    url: rockOnUrl,
    title: 'Rock On in Houndstooth',
    note: 'Biggs Art Gallery',
    size: [0.432, 0.648],
    at: [LEFT_X, 5.093, -2.878],
    turn: FACING_RIGHT,
    crop: [0.8423, 0.3075, 0.999, 0.6383],
  },
  {
    item: 'art-cash-run',
    url: cashRunUrl,
    title: 'Cash Run',
    note: 'Biggs Art Gallery',
    size: [0.469, 0.699],
    at: [LEFT_X, 4.263, 0.02],
    turn: FACING_RIGHT,
    crop: [0.0005, 0.6424, 0.1704, 0.9993],
  },
  {
    item: 'art-car-lift',
    url: carLiftUrl,
    title: 'Lifting the Whip',
    note: 'Biggs Art Gallery',
    size: [0.559, 0.699],
    at: [LEFT_X, 4.263, -1.278],
    turn: FACING_RIGHT,
    crop: [0.3467, 0.6424, 0.5498, 0.9993],
  },
  {
    item: 'art-diamond-smile',
    url: diamondSmileUrl,
    title: 'Diamond Biggs Logo, Smiling',
    note: 'Biggs Art Gallery',
    size: [0.755, 0.699],
    at: [LEFT_X, 4.263, -2.092],
    turn: FACING_RIGHT,
    crop: [0.5527, 0.6424, 0.8271, 0.9993],
  },
];

/** What's in the glass jewelry case in the showroom */
export const JEWELRY_PIECES: Pick<MuseumPhotoSpec, 'item' | 'url' | 'title' | 'note'>[] = [
  { item: 'mrbiggs-bust-chain', url: jewelBustUrl, title: 'Mrbiggs Bust Cuban', note: 'Chain' },
  { item: 'iced-gold-pendant', url: jewelPendantUrl, title: 'Custom Gold Pendant', note: 'Chain' },
  { item: 'diamond-crown-chain', url: jewelCrownUrl, title: 'Diamond Crown Biggs Cuban', note: 'Chain' },
  { item: 'gold-diamond-watch', url: jewelWatchUrl, title: 'Gold Diamond Watch', note: 'Watch' },
  { item: 'signet-ring', url: jewelRingUrl, title: 'Platinum Signet Ring', note: 'Ring' },
];

export type VillaExhibitSelection =
  | {
      kind: 'photo';
      itemId: string;
      title: string;
      /** Which set to look through. The museum's pictures by default. */
      from?: 'jewelry';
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
      { id: 'jewelry', label: 'Jewelry Case', zone: 'shop' },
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
      { id: 'studio-banner', label: 'Studio Banner', zone: 'studio' },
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
      { id: 'art', label: 'Art Gallery', zone: 'museum' },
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
      { id: 'billboard', label: 'Billboard', zone: 'outside' },
      { id: 'street-sign', label: 'Street Sign', zone: 'outside' },
      { id: 'mailbox', label: 'Mailbox', zone: 'outside' },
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
