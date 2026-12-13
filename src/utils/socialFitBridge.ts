/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BackdropId, EquippedItem, ModelPoseId, SuitColorwayId } from '../dressup/types/wardrobe';
import type { AvatarModelBaseId } from '../dressup/utils/modelBaseExtractor';
import { BACKDROPS, getItemById, SUIT_COLORWAYS, WARDROBE_ITEMS } from '../dressup/data/wardrobe';
import type { SavedCustomLook } from '../dressup/data/lookbook';

export const PENDING_SOCIAL_FIT_KEY = 'wcb_pending_social_fit_v1';

export type SocialFitKind = 'game' | 'irl';

export interface SocialFitMeta {
  kind: SocialFitKind;
  name?: string;
  location?: string;
  colorwayId?: SuitColorwayId;
  backdropId?: BackdropId;
  modelBaseId?: AvatarModelBaseId;
  poseId?: ModelPoseId;
  itemIds?: string[];
  caption?: string;
}

export interface SelectableGameFit {
  id: string;
  name: string;
  sourceLabel: string;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  modelBaseId?: AvatarModelBaseId;
  itemIds: string[];
}

const VALID_COLORWAYS = new Set<string>(SUIT_COLORWAYS.map((c) => c.id));
const VALID_BACKDROPS = new Set<string>(BACKDROPS.map((b) => b.id));
const VALID_ITEMS = new Set<string>(WARDROBE_ITEMS.map((i) => i.id));
const VALID_MODEL_BASES = new Set<string>([
  'base-1',
  'base-1-shades',
  'base-2',
  'base-2-amber',
  'base-3',
  'base-4',
  'base-5',
  'base-5-sky',
]);

const REPLY_PREFIX_RE = /^\[reply:([^\]]+)\]\s*/i;
const FIT_PREFIX_RE = /^\[fit:(game|irl)\|([^\]]*)\]\s*/i;

export function savePendingSocialFit(payload: SocialFitMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PENDING_SOCIAL_FIT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingSocialFit(): SocialFitMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PENDING_SOCIAL_FIT_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_SOCIAL_FIT_KEY);
    const parsed = JSON.parse(raw) as Partial<SocialFitMeta>;
    if (parsed.kind !== 'game' && parsed.kind !== 'irl') return null;
    return {
      kind: parsed.kind,
      name: typeof parsed.name === 'string' ? parsed.name : undefined,
      location: typeof parsed.location === 'string' ? parsed.location : undefined,
      colorwayId:
        typeof parsed.colorwayId === 'string' && VALID_COLORWAYS.has(parsed.colorwayId)
          ? (parsed.colorwayId as SuitColorwayId)
          : 'chocolate',
      backdropId:
        typeof parsed.backdropId === 'string' && VALID_BACKDROPS.has(parsed.backdropId)
          ? (parsed.backdropId as BackdropId)
          : 'studio',
      modelBaseId:
        typeof parsed.modelBaseId === 'string' && VALID_MODEL_BASES.has(parsed.modelBaseId)
          ? (parsed.modelBaseId as AvatarModelBaseId)
          : 'base-1',
      poseId: typeof parsed.poseId === 'string' ? (parsed.poseId as ModelPoseId) : undefined,
      itemIds: Array.isArray(parsed.itemIds)
        ? parsed.itemIds.filter((id): id is string => typeof id === 'string' && VALID_ITEMS.has(id))
        : [],
      caption: typeof parsed.caption === 'string' ? parsed.caption : undefined,
    };
  } catch {
    return null;
  }
}

function cleanField(value: string | undefined, maxLen: number): string {
  return (value || '').replace(/[\|\[\]]/g, '').trim().slice(0, maxLen);
}

/**
 * Encodes Dress-Up Game Fit or IRL Fit metadata into the standard wallNotes text
 * so it syncs cleanly through existing Firestore social posts without schema changes.
 */
export function encodeSocialFitNote(meta: SocialFitMeta, caption: string): string {
  const trimmedCaption = caption.trim();
  if (meta.kind === 'game') {
    const safeName = cleanField(meta.name || 'Fitcheck Look', 36);
    const cw = meta.colorwayId && VALID_COLORWAYS.has(meta.colorwayId) ? meta.colorwayId : 'chocolate';
    const bd = meta.backdropId && VALID_BACKDROPS.has(meta.backdropId) ? meta.backdropId : 'studio';
    const items = (meta.itemIds || [])
      .filter((id) => VALID_ITEMS.has(id))
      .slice(0, 10)
      .join('.');
    const prefix = `[fit:game|${safeName}|${cw}|${bd}|${items}]`;
    return trimmedCaption ? `${prefix} ${trimmedCaption}` : `${prefix} Styled in Fitcheck`;
  }

  const safeLocation = cleanField(meta.location || 'IRL Fit Check', 36);
  const prefix = `[fit:irl|${safeLocation}]`;
  return trimmedCaption ? `${prefix} ${trimmedCaption}` : `${prefix} Today's IRL fit`;
}

export interface ParsedSocialNote {
  parentId: string | null;
  body: string;
  fitMeta: SocialFitMeta | null;
}

export function parseSocialNote(rawNote: string): ParsedSocialNote {
  const text = rawNote || '';
  const replyMatch = text.match(REPLY_PREFIX_RE);
  if (replyMatch) {
    return {
      parentId: replyMatch[1].trim(),
      body: text.slice(replyMatch[0].length),
      fitMeta: null,
    };
  }

  const fitMatch = text.match(FIT_PREFIX_RE);
  if (fitMatch) {
    const kind = fitMatch[1].toLowerCase() as SocialFitKind;
    const parts = fitMatch[2].split('|');
    const body = text.slice(fitMatch[0].length).trim();

    if (kind === 'game') {
      const name = parts[0]?.trim() || 'Fitcheck Look';
      const rawCw = parts[1]?.trim() || 'chocolate';
      const rawBd = parts[2]?.trim() || 'studio';
      const rawItems = parts[3]?.trim() || '';
      const colorwayId: SuitColorwayId = VALID_COLORWAYS.has(rawCw)
        ? (rawCw as SuitColorwayId)
        : 'chocolate';
      const backdropId: BackdropId = VALID_BACKDROPS.has(rawBd)
        ? (rawBd as BackdropId)
        : 'studio';
      const itemIds = rawItems
        ? rawItems
            .split('.')
            .filter((id) => VALID_ITEMS.has(id))
            .slice(0, 10)
        : [];
      return {
        parentId: null,
        body,
        fitMeta: {
          kind: 'game',
          name,
          colorwayId,
          backdropId,
          itemIds,
        },
      };
    }

    return {
      parentId: null,
      body,
      fitMeta: {
        kind: 'irl',
        location: parts[0]?.trim() || 'IRL Fit',
      },
    };
  }

  return {
    parentId: null,
    body: text,
    fitMeta: null,
  };
}

export function buildEquippedItemsForSocialFit(itemIds: string[]): EquippedItem[] {
  return itemIds
    .map((id, idx) => {
      const meta = getItemById(id);
      if (!meta) return null;
      return {
        instanceId: `soc_${id}_${idx}`,
        itemId: id,
        x: meta.heroAnchor.x,
        y: meta.heroAnchor.y,
        scale: meta.heroAnchor.scale,
        rotation: meta.heroAnchor.rotation ?? 0,
        flipped: false,
        zIndex: idx + 1,
      };
    })
    .filter((item): item is EquippedItem => item !== null);
}

const CURATED_GAME_FITS: SelectableGameFit[] = [
  {
    id: 'starter-croc-atelier',
    name: 'Croc Atelier Suit',
    sourceLabel: 'Fitcheck Starter',
    colorwayId: 'chocolate',
    backdropId: 'studio',
    itemIds: ['croc-blazer', 'tan-silk-shirt', 'croc-trousers', 'croc-loafers', 'wayfarer-shades'],
  },
  {
    id: 'starter-nashville-night',
    name: 'Nashville Midnight',
    sourceLabel: 'Fitcheck Starter',
    colorwayId: 'chocolate',
    backdropId: 'studio',
    itemIds: ['croc-blazer', 'croc-fedora', 'mrbiggs-bust-chain', 'amber-rimless'],
  },
  {
    id: 'starter-runway-fur',
    name: 'Runway Fur & Crown',
    sourceLabel: 'Fitcheck Starter',
    colorwayId: 'chocolate',
    backdropId: 'studio',
    itemIds: ['fur-stole', 'iced-crown', 'bussdown-watch', 'ice-rimless'],
  },
];

export function loadLocalDressUpFits(): SelectableGameFit[] {
  const results: SelectableGameFit[] = [];

  if (typeof window !== 'undefined') {
    try {
      const rawLooks = window.localStorage.getItem('webstepper_saved_looks_v1');
      if (rawLooks) {
        const parsed = JSON.parse(rawLooks) as SavedCustomLook[];
        if (Array.isArray(parsed)) {
          for (const look of parsed) {
            if (!look || !Array.isArray(look.itemIds)) continue;
            const validIds = look.itemIds.filter((id) => VALID_ITEMS.has(id));
            results.push({
              id: look.id || `look_${results.length}`,
              name: look.name || 'Saved Fit',
              sourceLabel: 'Saved from Fitcheck',
              colorwayId: VALID_COLORWAYS.has(look.colorwayId) ? look.colorwayId : 'chocolate',
              backdropId: VALID_BACKDROPS.has(look.backdropId) ? look.backdropId : 'studio',
              itemIds: validIds,
            });
          }
        }
      }
    } catch {
      // Ignore storage errors
    }

    try {
      const rawLocker = window.localStorage.getItem('webstepper_saved_locker_v1');
      if (rawLocker) {
        const parsed = JSON.parse(rawLocker) as string[];
        if (Array.isArray(parsed)) {
          const validIds = parsed.filter((id) => typeof id === 'string' && VALID_ITEMS.has(id));
          if (validIds.length > 0) {
            results.push({
              id: 'saved-locker-fit',
              name: `Saved Locker Fit (${validIds.length})`,
              sourceLabel: 'Saved Pieces',
              colorwayId: 'chocolate',
              backdropId: 'studio',
              itemIds: validIds.slice(0, 10),
            });
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  for (const starter of CURATED_GAME_FITS) {
    if (!results.some((r) => r.id === starter.id)) {
      results.push(starter);
    }
  }

  return results;
}
