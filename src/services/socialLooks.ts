/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, ensureGuestAuth, handleFirestoreError, OperationType } from '../firebase';
import type { BackdropId, ModelPoseId, SuitColorwayId } from '../dressup/types/wardrobe';
import type { AvatarModelBaseId } from '../dressup/utils/modelBaseExtractor';
import { BACKDROPS, SUIT_COLORWAYS, WARDROBE_ITEMS } from '../dressup/data/wardrobe';

export type SocialLookType = 'character_3d' | 'outfit_look';

export interface SocialLookEntry {
  lookId: string;
  lookType: SocialLookType;
  title: string;
  caption?: string;
  authorName: string;
  authorHandle: string;
  profileId?: string;
  ownerUid: string;
  modelBaseId: AvatarModelBaseId;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  poseId: ModelPoseId;
  itemIds: string[];
  likes: number;
  remixCount: number;
  createdAt: string;
  /** Client-only flag for curated house showcases merged beneath live player submissions */
  isCuratedShowcase?: boolean;
}

export interface CreateSocialLookInput {
  lookType: SocialLookType;
  title: string;
  caption?: string;
  authorName: string;
  authorHandle: string;
  profileId?: string;
  modelBaseId: AvatarModelBaseId;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  poseId?: ModelPoseId;
  itemIds: string[];
}

const VALID_MODEL_BASES = new Set<AvatarModelBaseId>([
  'base-1',
  'base-1-shades',
  'base-2',
  'base-2-amber',
  'base-3',
  'base-4',
  'base-5',
  'base-5-sky',
]);
const VALID_COLORWAYS = new Set<string>(SUIT_COLORWAYS.map((c) => c.id));
const VALID_BACKDROPS = new Set<string>(BACKDROPS.map((b) => b.id));
const VALID_ITEMS = new Set<string>(WARDROBE_ITEMS.map((i) => i.id));

const COLLECTION_NAME = 'social_looks';

/**
 * Curated WClub starter showcase looks merged client-side beneath live player
 * submissions so the gallery is richly populated on first visit without
 * auto-writing seed docs to Firestore.
 */
export const STARTER_SOCIAL_LOOKS: SocialLookEntry[] = [
  {
    lookId: 'showcase_crimson_maybach',
    lookType: 'character_3d',
    title: 'Crimson Plaid & Maybach',
    caption: 'Base #2 Crimson knit set parked in front of the two-tone S 680.',
    authorName: 'Mrbiggs717o',
    authorHandle: '@mrbiggs717o',
    ownerUid: 'house',
    modelBaseId: 'base-2',
    colorwayId: 'chocolate',
    backdropId: 'car-maybach-s680',
    poseId: 'default',
    itemIds: [],
    likes: 48,
    remixCount: 19,
    createdAt: '2026-11-18T19:00:00.000Z',
    isCuratedShowcase: true,
  },
  {
    lookId: 'showcase_amber_supercar',
    lookType: 'character_3d',
    title: 'Burnt Orange Garage Fit',
    caption: 'Brown & burnt-orange tartan shorts paired with the aqua Y2K exotic.',
    authorName: 'Kairo Vance',
    authorHandle: '@kairovance',
    ownerUid: 'house',
    modelBaseId: 'base-2-amber',
    colorwayId: 'chocolate',
    backdropId: 'car-teal-supercar',
    poseId: 'default',
    itemIds: [],
    likes: 37,
    remixCount: 14,
    createdAt: '2026-11-17T22:15:00.000Z',
    isCuratedShowcase: true,
  },
  {
    lookId: 'showcase_iced_medallion',
    lookType: 'outfit_look',
    title: 'Iced Medallion Runway',
    caption: 'Grey zip fleece, green plaid shorts, AF1s, navy fitted & custom gold medallion.',
    authorName: 'Sloane Mercer',
    authorHandle: '@sloanemercer',
    ownerUid: 'house',
    modelBaseId: 'base-1-shades',
    colorwayId: 'chocolate',
    backdropId: 'studio',
    poseId: 'default',
    itemIds: [
      'white-af1-sneakers',
      'green-plaid-shorts',
      'grey-zip-sweatshirt',
      'iced-gold-pendant',
      'gold-diamond-watch',
      'navy-ny-cap',
    ],
    likes: 42,
    remixCount: 23,
    createdAt: '2026-11-16T17:40:00.000Z',
    isCuratedShowcase: true,
  },
  {
    lookId: 'showcase_croc_atelier',
    lookType: 'outfit_look',
    title: 'Croc Atelier Tailoring',
    caption: 'Chocolate croc-embossed suit, tan silk shirt, loafers and dark frames.',
    authorName: 'Devon Brooks',
    authorHandle: '@devonbrooks',
    ownerUid: 'house',
    modelBaseId: 'base-1',
    colorwayId: 'chocolate',
    backdropId: 'magazine',
    poseId: 'default',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'wayfarer-shades',
      'mrbiggs-bust-chain',
    ],
    likes: 31,
    remixCount: 12,
    createdAt: '2026-11-15T14:20:00.000Z',
    isCuratedShowcase: true,
  },
  {
    lookId: 'showcase_base3_signature',
    lookType: 'character_3d',
    title: 'Base #3 Studio Cut',
    caption: 'Clean minimalist silhouette under the VIP spotlight.',
    authorName: 'Nadia Cole',
    authorHandle: '@nadiacole',
    ownerUid: 'house',
    modelBaseId: 'base-3',
    colorwayId: 'chocolate',
    backdropId: 'spotlight',
    poseId: 'default',
    itemIds: ['iced-gold-pendant', 'gold-diamond-watch'],
    likes: 29,
    remixCount: 9,
    createdAt: '2026-11-14T20:05:00.000Z',
    isCuratedShowcase: true,
  },
  {
    lookId: 'showcase_autumn_stripe',
    lookType: 'outfit_look',
    title: 'Autumn Stripe & Timber',
    caption: 'Espresso stripe half-zip layered with timber plaid shorts and amber wraps.',
    authorName: 'Trey Holloway',
    authorHandle: '@treyholloway',
    ownerUid: 'house',
    modelBaseId: 'base-1',
    colorwayId: 'chocolate',
    backdropId: 'chrome-grid',
    poseId: 'default',
    itemIds: [
      'white-hightops',
      'plaid-shorts',
      'stripe-halfzip',
      'amber-wrap-shades',
    ],
    likes: 26,
    remixCount: 11,
    createdAt: '2026-11-13T16:10:00.000Z',
    isCuratedShowcase: true,
  },
];

function sanitizeDoc(raw: Record<string, unknown>, id: string): SocialLookEntry {
  const rawBase = String(raw.modelBaseId || 'base-1') as AvatarModelBaseId;
  const modelBaseId: AvatarModelBaseId = VALID_MODEL_BASES.has(rawBase) ? rawBase : 'base-1';
  const rawColorway = String(raw.colorwayId || 'chocolate');
  const colorwayId: SuitColorwayId = VALID_COLORWAYS.has(rawColorway)
    ? (rawColorway as SuitColorwayId)
    : 'chocolate';
  const rawBackdrop = String(raw.backdropId || 'studio');
  const backdropId: BackdropId = VALID_BACKDROPS.has(rawBackdrop)
    ? (rawBackdrop as BackdropId)
    : 'studio';
  const rawItems = Array.isArray(raw.itemIds) ? raw.itemIds : [];
  const itemIds = rawItems
    .filter((item): item is string => typeof item === 'string' && VALID_ITEMS.has(item))
    .slice(0, 14);

  return {
    lookId: typeof raw.lookId === 'string' && raw.lookId ? raw.lookId : id,
    lookType: raw.lookType === 'character_3d' ? 'character_3d' : 'outfit_look',
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Untitled Look',
    caption: typeof raw.caption === 'string' ? raw.caption.trim() : undefined,
    authorName:
      typeof raw.authorName === 'string' && raw.authorName.trim()
        ? raw.authorName.trim()
        : 'WClub Member',
    authorHandle:
      typeof raw.authorHandle === 'string' && raw.authorHandle.trim()
        ? raw.authorHandle.trim()
        : '@member',
    profileId: typeof raw.profileId === 'string' ? raw.profileId : undefined,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '',
    modelBaseId,
    colorwayId,
    backdropId,
    poseId: (typeof raw.poseId === 'string' && raw.poseId ? raw.poseId : 'default') as ModelPoseId,
    itemIds,
    likes: typeof raw.likes === 'number' && Number.isFinite(raw.likes) ? Math.max(0, Math.floor(raw.likes)) : 0,
    remixCount:
      typeof raw.remixCount === 'number' && Number.isFinite(raw.remixCount)
        ? Math.max(0, Math.floor(raw.remixCount))
        : 0,
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt
        ? raw.createdAt
        : new Date().toISOString(),
  };
}

export function subscribeSocialLooks(
  onData: (looks: SocialLookEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        sanitizeDoc(d.data() as Record<string, unknown>, d.id)
      );
      onData(items);
    },
    (error) => {
      console.warn('subscribeSocialLooks snapshot error:', error);
      onError?.(error);
    }
  );
}

export async function submitSocialLook(
  input: CreateSocialLookInput
): Promise<SocialLookEntry> {
  const uid = await ensureGuestAuth();
  if (!uid) {
    throw new Error('Could not start a session to publish your look. Please try again.');
  }

  const lookId = `look_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanTitle = input.title.trim().slice(0, 60) || 'New WClub Look';
  const cleanCaption = (input.caption || '').trim().slice(0, 240);
  const cleanAuthorName = input.authorName.trim().slice(0, 50) || 'WClub Member';
  const rawHandle = input.authorHandle.trim().replace(/\s+/g, '');
  const cleanHandle = (rawHandle.startsWith('@') ? rawHandle : `@${rawHandle || 'member'}`).slice(
    0,
    32
  );
  const modelBaseId: AvatarModelBaseId = VALID_MODEL_BASES.has(input.modelBaseId)
    ? input.modelBaseId
    : 'base-1';
  const colorwayId: SuitColorwayId = VALID_COLORWAYS.has(input.colorwayId)
    ? input.colorwayId
    : 'chocolate';
  const backdropId: BackdropId = VALID_BACKDROPS.has(input.backdropId)
    ? input.backdropId
    : 'studio';
  const poseId: ModelPoseId = (input.poseId || 'default').slice(0, 36) as ModelPoseId;
  const itemIds = input.itemIds
    .filter((id) => typeof id === 'string' && VALID_ITEMS.has(id))
    .slice(0, 14);
  const createdAt = new Date().toISOString();

  const payload: Record<string, unknown> = {
    lookId,
    lookType: input.lookType === 'character_3d' ? 'character_3d' : 'outfit_look',
    title: cleanTitle,
    authorName: cleanAuthorName,
    authorHandle: cleanHandle,
    ownerUid: uid,
    modelBaseId,
    colorwayId,
    backdropId,
    poseId,
    itemIds,
    likes: 0,
    remixCount: 0,
    createdAt,
  };

  if (cleanCaption) {
    payload.caption = cleanCaption;
  }
  if (input.profileId && input.profileId.trim()) {
    payload.profileId = input.profileId.trim().slice(0, 64);
  }

  const path = `${COLLECTION_NAME}/${lookId}`;
  try {
    await setDoc(doc(db, COLLECTION_NAME, lookId), payload);
    return sanitizeDoc(payload, lookId);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function likeSocialLook(lookId: string): Promise<void> {
  const uid = await ensureGuestAuth();
  if (!uid) return;
  const path = `${COLLECTION_NAME}/${lookId}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, lookId), {
      likes: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function incrementSocialLookRemix(lookId: string): Promise<void> {
  const uid = await ensureGuestAuth();
  if (!uid) return;
  const path = `${COLLECTION_NAME}/${lookId}`;
  try {
    await updateDoc(doc(db, COLLECTION_NAME, lookId), {
      remixCount: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSocialLook(lookId: string): Promise<void> {
  const uid = await ensureGuestAuth();
  if (!uid) return;
  const path = `${COLLECTION_NAME}/${lookId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, lookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
