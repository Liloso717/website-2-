/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BackdropId, EquippedItem, SuitColorwayId } from '../types/wardrobe';
import type { AvatarModelBaseId } from '../utils/modelBaseExtractor';
import type { SavedCustomLook } from '../data/lookbook';
import { getBackdropById, getColorwayById, getItemById } from '../data/wardrobe';
import { isOfficialMerchItem } from '../data/productArt';
import { calculateDripStats } from '../utils/dripMeter';
import { evaluateRunwayReportCard } from '../utils/runwayReportCard';
import { buildEquippedItemsForSocialFit } from '../../utils/socialFitBridge';
import { FAME_DROPS, LADDER, dropStatus, fitKey, type CareerState } from './careerMode';

/** An outfit for a career job, with everything that decides what the job pays. */
export interface JobFit {
  id: string;
  name: string;
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  modelBaseId: AvatarModelBaseId;
  score: number;
  grade: string;
  merch: boolean;
  key: string;
}

export const isTopGrade = (grade: string) => ['A', 'S', 'S+'].includes(grade);

/** Ready to wear, so there's always something to pick. All drawn for the plain Base #1 body. */
const READY_FITS: { id: string; name: string; itemIds: string[] }[] = [
  {
    id: 'cream',
    name: 'Cream Titan',
    itemIds: ['titan-615-jersey-white', 'biggs-cream-shorts', 'white-af1-sneakers', 'iced-gold-pendant', 'amber-wrap-shades'],
  },
  {
    id: 'green',
    name: 'Green money',
    itemIds: ['stripe-halfzip', 'biggs-cream-shorts', 'white-hightops', 'gold-diamond-watch', 'navy-ny-cap'],
  },
  {
    id: 'royal',
    name: 'Royal flames',
    itemIds: ['titan-615-jersey-white', 'biggs-flame-pants-royal', 'white-hightops', 'iced-gold-pendant'],
  },
  {
    id: 'sky',
    name: 'Sky flames',
    itemIds: ['grey-zip-sweatshirt', 'biggs-flame-pants-sky', 'white-af1-sneakers', 'gold-diamond-watch'],
  },
  {
    id: 'tiger',
    name: 'Full tiger',
    itemIds: ['tiger-jersey-white-blue-red', 'tiger-615-pants', 'tiger-615-sneakers', 'tiger-615-cap'],
  },
  {
    id: 'navy',
    name: 'Navy Titan',
    itemIds: ['titan-615-jersey', 'biggs-flame-pants-navy', 'white-af1-sneakers'],
  },
];

const MAX_SAVED = 12;

/** What 3D Biggs always has on, whatever he's dressed in: his portrait chain, his shades and his sneakers */
const ALWAYS_ON = ['mrbiggs-bust-chain', 'amber-wrap-shades', 'white-af1-sneakers'];

function buildJobFit(
  look: Pick<JobFit, 'id' | 'name'> &
    Partial<Pick<JobFit, 'colorwayId' | 'backdropId' | 'modelBaseId'>> & { itemIds: string[]; alwaysOn?: string[] }
): JobFit | null {
  const picked = buildEquippedItemsForSocialFit(look.itemIds);
  const equippedItems = [...picked, ...buildEquippedItemsForSocialFit(look.alwaysOn ?? [])];
  if (equippedItems.length === 0) return null;
  // What he always wears counts with the judges, but it isn't new and nobody's paying for it
  const itemIds = picked.map((eq) => eq.itemId);
  const colorwayId = look.colorwayId ?? 'emerald';
  const backdropId = look.backdropId ?? 'studio';
  const totalPrice = itemIds.reduce(
    (sum, id) => sum + (getItemById(id)?.price ?? 0),
    getColorwayById(colorwayId).price + getBackdropById(backdropId).price
  );
  const report = evaluateRunwayReportCard({
    equippedItems,
    colorwayId,
    backdropId,
    poseId: 'relaxed-stand',
    dripStats: calculateDripStats(equippedItems, colorwayId, backdropId, totalPrice),
    editionTitle: look.name,
  });
  return {
    id: look.id,
    name: look.name,
    equippedItems,
    colorwayId,
    backdropId,
    modelBaseId: look.modelBaseId ?? 'base-1',
    score: report.totalScore,
    grade: report.grade,
    merch: itemIds.some(isOfficialMerchItem),
    key: fitKey(itemIds, colorwayId),
  };
}

/** What 3D Biggs has on in his house, judged like any other fit */
export function houseFit(itemIds: string[]): JobFit {
  return buildJobFit({ id: 'house', name: "What he's wearing", itemIds, alwaysOn: ALWAYS_ON })!;
}

/** Saved looks first, then free outfits earned on the ladder, then the ready-made ones. */
export function listJobFits(savedLooks: SavedCustomLook[], career: CareerState): JobFit[] {
  return [
    ...savedLooks.slice(0, MAX_SAVED).map((look) => buildJobFit({ ...look, id: `saved:${look.id}` })),
    ...LADDER.filter((tier) => dropStatus(tier.id, career) === 'claimed').map((tier) =>
      buildJobFit({ ...FAME_DROPS[tier.id], id: `drop:${tier.id}` })
    ),
    ...READY_FITS.map((fit) => buildJobFit({ ...fit, id: `ready:${fit.id}` })),
  ].filter((fit): fit is JobFit => fit !== null);
}
