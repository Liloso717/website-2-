/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The places in and around the villa that brands can rent */
export type VillaAdSpaceId = 'billboard' | 'street-sign' | 'studio-banner' | 'shop-tv' | 'vip-phone';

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
    where: 'On TheWclubbiggs VIP wall, above the pool.',
    width: 1280,
    height: 480,
  },
  {
    id: 'vip-phone',
    label: 'Biggs VIP Phone',
    placement: 'Biggs VIP Phone',
    where: "On Biggs's VIP phone home screen, every time he pulls it out in the house.",
    width: 960,
    height: 540,
  },
  {
    id: 'shop-tv',
    label: 'TV Ad',
    placement: 'Villa TV Ad',
    where: 'On the shop TVs and the big screen by the river, right before the show starts.',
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
  /** Ad pricing tier ($500, $1,500, or $3,000 full ad-block takeover). */
  tierUsd?: 500 | 1500 | 3000;
  /** True for $3,000 exclusive takeover — blocks all competing ads and other tiers. */
  exclusiveTakeover?: boolean;
  /** Run length in hours (2 hours maximum). */
  durationHours?: number;
  /** ISO timestamp the run starts; before it the ad does not show. */
  startsAt?: string;
  /** ISO timestamp when the ad expires (max 2 hours from launch). Missing/invalid = not showing. */
  expiresAt?: string;
  /** Legacy last day it shows, as YYYY-MM-DD. */
  endsOn?: string;
  updatedAt: string;
}

export function getVillaAdSpace(id: string): VillaAdSpace | undefined {
  return VILLA_AD_SPACES.find((space) => space.id === id);
}
