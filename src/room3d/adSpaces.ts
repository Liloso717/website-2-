/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The places in and around the villa that brands can rent */
export type VillaAdSpaceId = 'billboard' | 'street-sign' | 'studio-banner' | 'shop-tv';

export interface VillaAdSpace {
  id: VillaAdSpaceId;
  label: string;
  /** What it's called on the sponsor form */
  placement: string;
  where: string;
  /** Size of the artwork, in pixels */
  width: number;
  height: number;
}

export const VILLA_AD_SPACES: VillaAdSpace[] = [
  {
    id: 'billboard',
    label: 'Rooftop Billboard',
    placement: 'Villa Rooftop Billboard',
    where: 'On the roof, both sides. The first thing people see from outside.',
    width: 1280,
    height: 640,
  },
  {
    id: 'street-sign',
    label: 'Street Sign',
    placement: 'Villa Street Sign',
    where: 'Out front on the lawn by the shop window, both sides.',
    width: 640,
    height: 1120,
  },
  {
    id: 'studio-banner',
    label: 'Studio Banner',
    placement: 'Villa Studio Banner',
    where: 'On the UGC studio wall, above the ball pit and pool.',
    width: 1280,
    height: 480,
  },
  {
    id: 'shop-tv',
    label: 'TV Ad',
    placement: 'Villa TV Ad',
    where: 'On the shop TVs and the big screen by the pool, right before the show starts.',
    width: 960,
    height: 540,
  },
];

export const VILLA_AD_PLACEMENTS = VILLA_AD_SPACES.map((space) => space.placement);

/** An ad the owner has put up. Everything in it is public. */
export interface VillaAd {
  spaceId: VillaAdSpaceId;
  brandName: string;
  tagline?: string;
  websiteUrl?: string;
  /** Finished artwork. Without it, the name and tagline are painted instead. */
  imageDataUrl?: string;
  /** Last day it shows, as YYYY-MM-DD. Without it, it stays until taken down. */
  endsOn?: string;
  updatedAt: string;
}

export function getVillaAdSpace(id: string): VillaAdSpace | undefined {
  return VILLA_AD_SPACES.find((space) => space.id === id);
}
