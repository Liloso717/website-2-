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
import crewUrl from '../assets/images/lookbook/crew.webp';
import flameSheetUrl from '../assets/images/lookbook/flame-turn.webp';
import rooftopUrl from '../assets/images/art/rooftop.webp';
import tsuSheetUrl from '../assets/images/art/tsu-sheet.webp';
import tsuCapSheetUrl from '../assets/images/art/tsu-cap-sheet.webp';
import tigerAirportUrl from '../assets/images/lookbook/tiger-airport.webp';
import flameAirportUrl from '../assets/images/lookbook/flame-airport.webp';
import blackWhiteUrl from '../assets/images/lookbook/black-white.webp';
import figureUrl from '../assets/images/lookbook/figure.webp';
import tigerHoodieUrl from '../assets/images/lookbook/tiger-hoodie.webp';
import raceStandUrl from '../assets/images/lookbook/race-stand.webp';
import snakeFurUrl from '../assets/images/lookbook/snake-fur.webp';
import raceCrosswalkUrl from '../assets/images/lookbook/race-crosswalk.webp';
import suitNecklaceUrl from '../assets/images/lookbook/suit-necklace.webp';
import tanShirtUrl from '../assets/images/lookbook/tan-shirt.webp';
import tigerCarUrl from '../assets/images/lookbook/tiger-car.webp';
import tigerDetailsUrl from '../assets/images/lookbook/tiger-details.webp';
import suvUrl from '../assets/images/lookbook/suv.webp';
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
import { FRONT_PICTURES_Z } from './galleryLight';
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
export const ART_WALL_PICTURE = '/assets/villa/art-wall.webp?v=2';

const BACK_Z = -3.61;
const LEFT_X = -6.665;
const FACING_RIGHT = Math.PI / 2;

/**
 * The freestanding lookbook wall in the museum's open half: the walls were full,
 * so these six hang three to a side, facing the side-wall pictures and the glass.
 */
export const LOOKBOOK_WALL = { x: -2.15, thick: 0.12, z0: 0.05, z1: 3.15, top: 6.0 };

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
  // Along the side wall in the new half
  ...(
    [
      ['lookbook-tiger-hoodie', tigerHoodieUrl, 'Tiger Hoodie', 'W Club Lookbook'],
      ['lookbook-race-stand', raceStandUrl, 'Race Day', 'W Club Lookbook'],
      ['lookbook-snake-fur', snakeFurUrl, 'Snake Print and Fur', 'W Club Lookbook'],
    ] as const
  ).map(
    ([item, url, title, note], i): MuseumPhotoSpec => ({
      item,
      url,
      title,
      note,
      size: [0.78, 1.04],
      at: [-0.85, 5.1, FRONT_PICTURES_Z[i]],
      turn: -Math.PI / 2,
    })
  ),
  // On the freestanding lookbook wall, three to a side, in step with the side-wall pictures
  ...(
    [
      // Facing the side-wall pictures
      ['lookbook-race-crosswalk', raceCrosswalkUrl, 'Race Jacket Crosswalk', [0.66, 0.88], 1],
      ['lookbook-suit-necklace', suitNecklaceUrl, 'Brown Suit and Pendant', [0.66, 0.88], 1],
      ['lookbook-tan-shirt', tanShirtUrl, 'Fedora and Tan Shirt', [0.66, 0.88], 1],
      // Facing the glass
      ['lookbook-tiger-car', tigerCarUrl, 'Cash by the Tiger Car', [0.66, 0.88], -1],
      ['lookbook-tiger-details', tigerDetailsUrl, 'Teal Tiger, Every Angle', [0.7, 0.74], -1],
      ['lookbook-suv', suvUrl, 'Suit Up in the SUV', [0.7, 0.39], -1],
    ] as const
  ).map(
    ([item, url, title, size, side], i): MuseumPhotoSpec => ({
      item,
      url,
      title,
      note: 'W Club Lookbook',
      size: [size[0], size[1]],
      at: [LOOKBOOK_WALL.x + (side * LOOKBOOK_WALL.thick) / 2, 5.1, FRONT_PICTURES_Z[i % 3]],
      turn: (side * Math.PI) / 2,
    })
  ),
  // The art wall, written by scripts/house/hang_art_wall.py
  {
    item: 'art-peace-suit',
    url: peaceSuitUrl,
    title: 'Peace Sign in Houndstooth',
    note: 'Biggs Art Gallery',
    size: [0.371, 0.557],
    at: [LEFT_X, 5.921, 0.094],
    turn: FACING_RIGHT,
    crop: [0.0002, 0.0003, 0.1248, 0.2643],
  },
  {
    item: 'art-diamond-shades',
    url: diamondShadesUrl,
    title: 'Diamond Biggs Logo',
    note: 'Biggs Art Gallery',
    size: [0.602, 0.557],
    at: [LEFT_X, 5.921, -0.473],
    turn: FACING_RIGHT,
    crop: [0.1282, 0.0003, 0.3303, 0.2643],
  },
  {
    item: 'art-money-dance',
    url: moneyDanceUrl,
    title: 'Money Dance',
    note: 'Biggs Art Gallery',
    size: [0.371, 0.557],
    at: [LEFT_X, 5.921, -1.040],
    turn: FACING_RIGHT,
    crop: [0.3337, 0.0003, 0.4583, 0.2643],
  },
  {
    item: 'art-green-leather',
    url: greenLeatherUrl,
    title: 'Green Leather on the Stool',
    note: 'Biggs Art Gallery',
    size: [0.462, 0.557],
    at: [LEFT_X, 5.921, -1.536],
    turn: FACING_RIGHT,
    crop: [0.4617, 0.0003, 0.6165, 0.2643],
  },
  {
    item: 'studio-photo-3',
    url: monochromeUrl,
    title: 'After-Hours Monochrome',
    note: 'Photo Frame',
    size: [0.371, 0.557],
    at: [LEFT_X, 5.921, -2.033],
    turn: FACING_RIGHT,
    crop: [0.6199, 0.0003, 0.7444, 0.2643],
  },
  {
    item: 'art-pink-point',
    url: pinkPointUrl,
    title: 'Color Pop Pose',
    note: 'Biggs Art Gallery',
    size: [0.371, 0.557],
    at: [LEFT_X, 5.921, -2.484],
    turn: FACING_RIGHT,
    crop: [0.7478, 0.0003, 0.8723, 0.2643],
  },
  {
    item: 'art-twin-suits',
    url: twinSuitsUrl,
    title: 'Two Biggs, Two Suits',
    note: 'Biggs Art Gallery',
    size: [0.370, 0.557],
    at: [LEFT_X, 5.921, -2.935],
    turn: FACING_RIGHT,
    crop: [0.8757, 0.0003, 0.9998, 0.2643],
  },
  {
    item: 'museum-crew',
    url: crewUrl,
    title: 'Seven Biggs on the Crosswalk',
    note: 'Biggs Museum',
    size: [0.393, 0.524],
    at: [LEFT_X, 5.299, 0.083],
    turn: FACING_RIGHT,
    crop: [0.0002, 0.2691, 0.1262, 0.5062],
  },
  {
    item: 'museum-flame-sheet',
    url: flameSheetUrl,
    title: '717 Flame Set, All Around',
    note: 'Biggs Museum',
    size: [0.931, 0.524],
    at: [LEFT_X, 5.299, -0.659],
    turn: FACING_RIGHT,
    crop: [0.1296, 0.2691, 0.4285, 0.5062],
  },
  {
    item: 'museum-rooftop',
    url: rooftopUrl,
    title: 'Nashville Rooftop',
    note: 'Biggs Museum',
    size: [0.431, 0.524],
    at: [LEFT_X, 5.299, -1.420],
    turn: FACING_RIGHT,
    crop: [0.4319, 0.2691, 0.5696, 0.5062],
  },
  {
    item: 'museum-tsu-sheet',
    url: tsuSheetUrl,
    title: 'Tennessee State 615 Set',
    note: 'Biggs Museum',
    size: [0.931, 0.524],
    at: [LEFT_X, 5.299, -2.181],
    turn: FACING_RIGHT,
    crop: [0.5730, 0.2691, 0.8718, 0.5062],
  },
  {
    item: 'museum-tiger-airport',
    url: tigerAirportUrl,
    title: 'Teal Tiger Travel Fit',
    note: 'Biggs Museum',
    size: [0.393, 0.524],
    at: [LEFT_X, 5.299, -2.923],
    turn: FACING_RIGHT,
    crop: [0.8752, 0.2691, 0.9998, 0.5062],
  },
  {
    item: 'museum-flame-airport',
    url: flameAirportUrl,
    title: '717 Flame Set at the Airport',
    note: 'Biggs Museum',
    size: [0.382, 0.509],
    at: [LEFT_X, 4.700, 0.089],
    turn: FACING_RIGHT,
    crop: [0.0002, 0.5110, 0.1248, 0.7460],
  },
  {
    item: 'museum-tsu-cap-sheet',
    url: tsuCapSheetUrl,
    title: 'Tennessee State 615, With the Cap',
    note: 'Biggs Museum',
    size: [0.904, 0.509],
    at: [LEFT_X, 4.700, -0.634],
    turn: FACING_RIGHT,
    crop: [0.1282, 0.5110, 0.4246, 0.7460],
  },
  {
    item: 'museum-black-white',
    url: blackWhiteUrl,
    title: 'Black Long Sleeve, White Denim',
    note: 'Biggs Museum',
    size: [0.382, 0.509],
    at: [LEFT_X, 4.700, -1.357],
    turn: FACING_RIGHT,
    crop: [0.4280, 0.5110, 0.5525, 0.7460],
  },
  {
    item: 'art-blue-money',
    url: blueMoneyUrl,
    title: 'Blue Money',
    note: 'Biggs Art Gallery',
    size: [0.569, 0.509],
    at: [LEFT_X, 4.700, -1.913],
    turn: FACING_RIGHT,
    crop: [0.5559, 0.5110, 0.7424, 0.7460],
  },
  {
    item: 'museum-figure',
    url: figureUrl,
    title: 'Biggs, the Figure',
    note: 'Biggs Museum',
    size: [0.382, 0.509],
    at: [LEFT_X, 4.700, -2.468],
    turn: FACING_RIGHT,
    crop: [0.7458, 0.5110, 0.8704, 0.7460],
  },
  {
    item: 'art-on-the-mic',
    url: onTheMicUrl,
    title: 'On the Mic',
    note: 'Biggs Art Gallery',
    size: [0.381, 0.509],
    at: [LEFT_X, 4.700, -2.930],
    turn: FACING_RIGHT,
    crop: [0.8738, 0.5110, 0.9983, 0.7460],
  },
  {
    item: 'art-cash-run',
    url: cashRunUrl,
    title: 'Cash Run',
    note: 'Biggs Art Gallery',
    size: [0.352, 0.525],
    at: [LEFT_X, 4.101, 0.104],
    turn: FACING_RIGHT,
    crop: [0.0002, 0.7509, 0.1184, 0.9997],
  },
  {
    item: 'art-figure-set',
    url: figureSetUrl,
    title: 'Biggs Figure Set',
    note: 'Biggs Art Gallery',
    size: [0.525, 0.525],
    at: [LEFT_X, 4.101, -0.415],
    turn: FACING_RIGHT,
    crop: [0.1218, 0.7509, 0.2981, 0.9997],
  },
  {
    item: 'studio-photo-6',
    url: turntableUrl,
    title: '360° Turntable Hero Still',
    note: 'Interactive Visual',
    size: [0.353, 0.525],
    at: [LEFT_X, 4.101, -0.934],
    turn: FACING_RIGHT,
    crop: [0.3015, 0.7509, 0.4197, 0.9997],
  },
  {
    item: 'art-car-lift',
    url: carLiftUrl,
    title: 'Lifting the Whip',
    note: 'Biggs Art Gallery',
    size: [0.420, 0.525],
    at: [LEFT_X, 4.101, -1.401],
    turn: FACING_RIGHT,
    crop: [0.4231, 0.7509, 0.5642, 0.9997],
  },
  {
    item: 'art-rock-on',
    url: rockOnUrl,
    title: 'Rock On in Houndstooth',
    note: 'Biggs Art Gallery',
    size: [0.350, 0.525],
    at: [LEFT_X, 4.101, -1.866],
    turn: FACING_RIGHT,
    crop: [0.5676, 0.7509, 0.6848, 0.9997],
  },
  {
    item: 'art-diamond-smile',
    url: diamondSmileUrl,
    title: 'Diamond Biggs Logo, Smiling',
    note: 'Biggs Art Gallery',
    size: [0.567, 0.525],
    at: [LEFT_X, 4.101, -2.405],
    turn: FACING_RIGHT,
    crop: [0.6882, 0.7509, 0.8787, 0.9997],
  },
  {
    item: 'studio-photo-5',
    url: markUrl,
    title: 'Thewclubbiggs Signature Mark',
    note: 'Official Artwork',
    size: [0.352, 0.525],
    at: [LEFT_X, 4.101, -2.944],
    turn: FACING_RIGHT,
    crop: [0.8821, 0.7509, 0.9998, 0.9997],
  },
];

/** What's in the glass jewelry case in the showroom */
export const JEWELRY_PIECES: Pick<MuseumPhotoSpec, 'item' | 'url' | 'title' | 'note'>[] = [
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
      /** Watching from where he is, so the view stays put */
      inPlace?: boolean;
    };
