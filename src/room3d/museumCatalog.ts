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
import snakeFurUrl from '../assets/images/lookbook/snake-fur.webp';
import raceCrosswalkUrl from '../assets/images/lookbook/race-crosswalk.webp';
import suitNecklaceUrl from '../assets/images/lookbook/suit-necklace.webp';
import tanShirtUrl from '../assets/images/lookbook/tan-shirt.webp';
import tigerDetailsUrl from '../assets/images/lookbook/tiger-details.webp';
import suvUrl from '../assets/images/lookbook/suv.webp';
import jewelCrownUrl from '../assets/images/art/jewel-crown.webp';
import jewelPendantUrl from '../assets/images/art/jewel-pendant.webp';
import jewelRingUrl from '../assets/images/art/jewel-ring.webp';
import jewelWatchUrl from '../assets/images/art/jewel-watch.webp';
// Byte-identical duplicate removed for a lighter repo; public copy is canonical.
const markUrl = '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp';
const casinoCashUrl = '/assets/aistudio/IMG_0740_9703559c.jpeg';
const boardroomUrl = '/assets/aistudio/temp_image_209A0C9C-96B0-4974-81B6-EB93BBDFBD7B_8da75d00.jpeg';
// Real-life human Biggs IRL photos for the 2F Museum walls
const irlChildhoodUrl = '/assets/aistudio/IMG_4375_2f1f7a27.jpeg';
const irlGraduationUrl = '/assets/aistudio/IMG_1617_ac3c0f1b.jpeg';
const irlOceanUrl = '/assets/aistudio/IMG_4869_d628a7ee.png';
const irlSkylineWindowUrl = '/assets/aistudio/IMG_3721_39caa1ce.jpeg';
const irlGulchSkylineUrl = '/assets/aistudio/IMG_3523_f7a743dc.jpeg';
const irlGulchWSignUrl = '/assets/aistudio/IMG_3524_2014f502.jpeg';
const irlGulchRailingUrl = '/assets/aistudio/IMG_3521_4f52bcd5.jpeg';
const irlGulchProfileUrl = '/assets/aistudio/IMG_3519_6bd3298f.jpeg';
const irlGulchStanceUrl = '/assets/aistudio/IMG_3520_d4b41395.jpeg';
const irlDaybedLoungeUrl = '/assets/aistudio/IMG_3237_3ed8b92b.jpeg';
const irlBroadwayCrosswalkUrl = '/assets/aistudio/Untitled-4_9ac06774.jpeg';
const irlBroadwayNightUrl = '/assets/aistudio/Untitled-2_1f69db95.jpeg';
import monochromeUrl from '../assets/images/villa_photo_monochrome.webp';
import onsetUrl from '../assets/images/villa_photo_onset.webp';
import portraitUrl from '../assets/images/villa_photo_portrait.webp';
import sessionUrl from '../assets/images/villa_photo_session.webp';
import turntableUrl from '../assets/images/villa_photo_turntable.webp';

export interface MuseumPhotoSpec {
  item: string;
  url: string;
  title: string;
  note: string;
  size: [number, number];
  at: [number, number, number];
  turn: number;
  /** Part of the IRL gallery wall: where it sits in IRL_WALL_PICTURE (left, top, right, bottom, 0..1) */
  crop?: [number, number, number, number];
}

export type ArtBookChapter =
  | 'Executive & High-Stakes'
  | 'Character & Figure Art'
  | '3D Lookbook Renders'
  | 'Marks & Logos';

export interface ArtBookPiece {
  item: string;
  url: string;
  title: string;
  chapter: ArtBookChapter;
  note: string;
}

/** All 14 IRL Biggs wall photos packed in one crisp atlas for a single 3D draw call & light GPU memory. */
export const IRL_WALL_PICTURE = '/assets/villa/irl-photos-wall.webp?v=3';

const BACK_Z = -3.61;
const LEFT_X = -6.665;
const FACING_RIGHT = Math.PI / 2;

/**
 * Single source of truth for the 2F Museum Photo Gallery walls & in-room Photo Viewer.
 * Contains ONLY real-life (IRL) human Biggs photography — cartoon/3D character art lives
 * separately inside BIGGS_ART_BOOK (the Biggs Art Photo Book).
 */
export const MUSEUM_PHOTOS: MuseumPhotoSpec[] = [
  // Back wall hero IRL frames (first 3 align with museum.glb stand-in frames)
  {
    item: 'studio-photo-1',
    url: sessionUrl,
    title: 'Broadway Night — Green Knit Set',
    note: 'Biggs IRL · Nashville',
    size: [0.62, 0.93],
    at: [-6.14, 5.02, BACK_Z],
    turn: 0,
  },
  {
    item: 'studio-photo-2',
    url: portraitUrl,
    title: 'Lower Broadway Walk',
    note: 'Biggs IRL · Nashville',
    size: [0.9, 1.35],
    at: [-5.08, 5.1, BACK_Z],
    turn: 0,
  },
  {
    item: 'studio-photo-4',
    url: onsetUrl,
    title: 'Shades & Scarf Close-Up',
    note: 'Biggs IRL · Nashville',
    size: [0.66, 0.88],
    at: [-4.02, 5.02, BACK_Z],
    turn: 0,
  },
  // Left gallery wall: 2 rows × 7 columns of real-life human Biggs IRL photos
  // Row 0 (top, y = 5.62)
  {
    item: 'irl-childhood-throwback',
    url: irlChildhoodUrl,
    title: 'Day One Strong',
    note: 'Biggs IRL · Throwback',
    size: [0.326, 0.58],
    at: [LEFT_X, 5.62, 0.02],
    turn: FACING_RIGHT,
    crop: [0.012, 0.0061, 0.1321, 0.4961],
  },
  {
    item: 'irl-graduation-portrait',
    url: irlGraduationUrl,
    title: 'High School Graduation',
    note: 'Biggs IRL · Milestone',
    size: [0.39, 0.58],
    at: [LEFT_X, 5.62, -0.46],
    turn: FACING_RIGHT,
    crop: [0.1453, 0.014, 0.2844, 0.4883],
  },
  {
    item: 'irl-ocean-waves',
    url: irlOceanUrl,
    title: 'Ocean Shore Waves',
    note: 'Biggs IRL',
    size: [0.41, 0.547],
    at: [LEFT_X, 5.62, -0.94],
    turn: FACING_RIGHT,
    crop: [0.2878, 0.0385, 0.427, 0.4637],
  },
  {
    item: 'irl-skyline-window',
    url: irlSkylineWindowUrl,
    title: 'Skyline Window View',
    note: 'Biggs IRL',
    size: [0.41, 0.547],
    at: [LEFT_X, 5.62, -1.42],
    turn: FACING_RIGHT,
    crop: [0.4304, 0.0385, 0.5696, 0.4626],
  },
  {
    item: 'irl-gulch-skyline',
    url: irlGulchSkylineUrl,
    title: 'Gulch Balcony Overlook',
    note: 'Biggs IRL · Nashville',
    size: [0.41, 0.547],
    at: [LEFT_X, 5.62, -1.9],
    turn: FACING_RIGHT,
    crop: [0.573, 0.0385, 0.7122, 0.4626],
  },
  {
    item: 'irl-gulch-w-sign',
    url: irlGulchWSignUrl,
    title: 'Gulch Balcony W Sign',
    note: 'Biggs IRL · Nashville',
    size: [0.41, 0.547],
    at: [LEFT_X, 5.62, -2.38],
    turn: FACING_RIGHT,
    crop: [0.7156, 0.0385, 0.8547, 0.4626],
  },
  {
    item: 'irl-gulch-railing',
    url: irlGulchRailingUrl,
    title: 'Gulch Glass Railing',
    note: 'Biggs IRL · Nashville',
    size: [0.41, 0.547],
    at: [LEFT_X, 5.62, -2.86],
    turn: FACING_RIGHT,
    crop: [0.8582, 0.0385, 0.9973, 0.4626],
  },
  // Row 1 (bottom, y = 4.78)
  {
    item: 'irl-gulch-profile',
    url: irlGulchProfileUrl,
    title: 'Gulch Balcony Profile',
    note: 'Biggs IRL · Nashville',
    size: [0.41, 0.547],
    at: [LEFT_X, 4.78, 0.02],
    turn: FACING_RIGHT,
    crop: [0.0027, 0.5363, 0.1418, 0.9604],
  },
  {
    item: 'irl-gulch-stance',
    url: irlGulchStanceUrl,
    title: 'Gulch Balcony Stance',
    note: 'Biggs IRL · Nashville',
    size: [0.41, 0.547],
    at: [LEFT_X, 4.78, -0.46],
    turn: FACING_RIGHT,
    crop: [0.1453, 0.5363, 0.2844, 0.9604],
  },
  {
    item: 'irl-daybed-lounge',
    url: irlDaybedLoungeUrl,
    title: 'Daybed Lounge',
    note: 'Biggs IRL',
    size: [0.41, 0.547],
    at: [LEFT_X, 4.78, -0.94],
    turn: FACING_RIGHT,
    crop: [0.2878, 0.5363, 0.427, 0.9604],
  },
  {
    item: 'museum-rooftop',
    url: rooftopUrl,
    title: 'Nashville Rooftop',
    note: 'Biggs IRL · Nashville',
    size: [0.41, 0.499],
    at: [LEFT_X, 4.78, -1.42],
    turn: FACING_RIGHT,
    crop: [0.4304, 0.5552, 0.5696, 0.9425],
  },
  {
    item: 'studio-photo-3',
    url: monochromeUrl,
    title: 'After-Hours on Broadway',
    note: 'Biggs IRL · Nashville',
    size: [0.387, 0.58],
    at: [LEFT_X, 4.78, -1.9],
    turn: FACING_RIGHT,
    crop: [0.573, 0.5095, 0.7122, 0.9872],
  },
  {
    item: 'irl-broadway-crosswalk',
    url: irlBroadwayCrosswalkUrl,
    title: 'Broadway Crosswalk Night',
    note: 'Biggs IRL · Nashville',
    size: [0.387, 0.58],
    at: [LEFT_X, 4.78, -2.38],
    turn: FACING_RIGHT,
    crop: [0.7156, 0.5095, 0.8547, 0.9872],
  },
  {
    item: 'irl-broadway-night',
    url: irlBroadwayNightUrl,
    title: 'Bridgestone Arena Night',
    note: 'Biggs IRL · Nashville',
    size: [0.387, 0.58],
    at: [LEFT_X, 4.78, -2.86],
    turn: FACING_RIGHT,
    crop: [0.8582, 0.5095, 0.9973, 0.9872],
  },
];

/**
 * Biggs Art Photo Book: all 32 cartoon, 3D character, and illustrated Biggs artworks,
 * kept completely separate from the human IRL museum walls.
 */
export const BIGGS_ART_BOOK: ArtBookPiece[] = [
  // Executive & High-Stakes
  {
    item: 'art-casino-cash',
    url: casinoCashUrl,
    title: 'High-Stakes Poker Table',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-executive-boardroom',
    url: boardroomUrl,
    title: 'TheWclubbiggs Executive Boardroom',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-blue-money',
    url: blueMoneyUrl,
    title: 'Blue Money',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-cash-run',
    url: cashRunUrl,
    title: 'Cash Run',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-money-dance',
    url: moneyDanceUrl,
    title: 'Money Dance',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-car-lift',
    url: carLiftUrl,
    title: 'Lifting the Whip',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'lookbook-suv',
    url: suvUrl,
    title: 'Suit Up in the SUV',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-twin-suits',
    url: twinSuitsUrl,
    title: 'Two Biggs, Two Suits',
    chapter: 'Executive & High-Stakes',
    note: 'Biggs Art Book',
  },
  // Character & Figure Art
  {
    item: 'art-peace-suit',
    url: peaceSuitUrl,
    title: 'Peace Sign in Houndstooth',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-rock-on',
    url: rockOnUrl,
    title: 'Rock On in Houndstooth',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-green-leather',
    url: greenLeatherUrl,
    title: 'Green Leather on the Stool',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-pink-point',
    url: pinkPointUrl,
    title: 'Color Pop Pose',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-on-the-mic',
    url: onTheMicUrl,
    title: 'On the Mic',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'museum-figure',
    url: figureUrl,
    title: 'Biggs, the Figure',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'art-figure-set',
    url: figureSetUrl,
    title: 'Biggs Figure Set',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'studio-photo-6',
    url: turntableUrl,
    title: '360° Turntable Hero Still',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  {
    item: 'museum-crew',
    url: crewUrl,
    title: 'Seven Biggs on the Crosswalk',
    chapter: 'Character & Figure Art',
    note: 'Biggs Art Book',
  },
  // 3D Lookbook Renders
  {
    item: 'museum-flame-sheet',
    url: flameSheetUrl,
    title: '717 Flame Set, All Around',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'museum-flame-airport',
    url: flameAirportUrl,
    title: '717 Flame Set at the Airport',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'museum-tsu-sheet',
    url: tsuSheetUrl,
    title: 'Tennessee State 615 Set',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'museum-tsu-cap-sheet',
    url: tsuCapSheetUrl,
    title: 'Tennessee State 615, With the Cap',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'museum-tiger-airport',
    url: tigerAirportUrl,
    title: 'Teal Tiger Travel Fit',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'lookbook-tiger-details',
    url: tigerDetailsUrl,
    title: 'Teal Tiger, Every Angle',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'lookbook-tiger-hoodie',
    url: tigerHoodieUrl,
    title: 'Tiger Hoodie',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'lookbook-snake-fur',
    url: snakeFurUrl,
    title: 'Snake Print and Fur',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'lookbook-race-crosswalk',
    url: raceCrosswalkUrl,
    title: 'Race Jacket Crosswalk',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'lookbook-suit-necklace',
    url: suitNecklaceUrl,
    title: 'Brown Suit and Pendant',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'lookbook-tan-shirt',
    url: tanShirtUrl,
    title: 'Fedora and Tan Shirt',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  {
    item: 'museum-black-white',
    url: blackWhiteUrl,
    title: 'Black Long Sleeve, White Denim',
    chapter: '3D Lookbook Renders',
    note: 'W Club 3D Lookbook',
  },
  // Marks & Logos
  {
    item: 'art-diamond-shades',
    url: diamondShadesUrl,
    title: 'Diamond Biggs Logo',
    chapter: 'Marks & Logos',
    note: 'Official Artwork',
  },
  {
    item: 'art-diamond-smile',
    url: diamondSmileUrl,
    title: 'Diamond Biggs Logo, Smiling',
    chapter: 'Marks & Logos',
    note: 'Official Artwork',
  },
  {
    item: 'studio-photo-5',
    url: markUrl,
    title: 'Thewclubbiggs Signature Mark',
    chapter: 'Marks & Logos',
    note: 'Official Artwork',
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
      /** Which set to look through. The museum's IRL pictures by default. */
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
