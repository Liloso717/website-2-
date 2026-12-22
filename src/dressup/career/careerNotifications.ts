/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Local persistent activity feed for Dress-Up career & styling events,
 * surfaced inside the WClub Social Activity (Notifications) screen.
 *
 * Keeps follower terminology ("followers") consistent across WClub Social
 * and Dress-Up Fame career mode.
 */

import type { BackdropId, SuitColorwayId } from '../types/wardrobe';
import type { AvatarModelBaseId } from '../utils/modelBaseExtractor';
import {
  formatFans,
  formatMoney,
  levelFromXp,
  loadCareer,
  tierForLevel,
  type CareerJob,
  type CareerQuest,
  type LadderTier,
} from './careerMode';

export const DRESSUP_ACTIVITY_STORAGE_KEY = 'wcb_dressup_activity_v1';
export const DRESSUP_ACTIVITY_UPDATED_EVENT = 'wcb-dressup-activity-updated';
const MAX_ACTIVITY_ITEMS = 60;

export type DressUpActivityKind =
  | 'follow'
  | 'fit_like'
  | 'level_up'
  | 'tier_up'
  | 'quest_claimed';

export interface DressUpActivityFitSnapshot {
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  modelBaseId?: AvatarModelBaseId;
  itemIds: string[];
}

export interface DressUpActivityNotification {
  id: string;
  kind: DressUpActivityKind;
  actorHandle: string;
  actorName: string;
  avatarBg: string;
  /** Main single-flow action copy placed right after actorHandle */
  message: string;
  /** Quiet unboxed metadata line (e.g. "+48 followers · +$850") */
  meta?: string;
  deltaFollowers?: number;
  fitSnapshot?: DressUpActivityFitSnapshot;
  badgeText?: string;
  createdAt: string;
  isRead: boolean;
  followedBack?: boolean;
}

interface CommunityActor {
  handle: string;
  name: string;
  avatarBg: string;
}

const COMMUNITY_ACTORS: CommunityActor[] = [
  { handle: 'kendra.vvs', name: 'Kendra VVS', avatarBg: '#1E3A8A' },
  { handle: 'devon.atl', name: 'Devon ATL', avatarBg: '#0F766E' },
  { handle: 'talia.studio', name: 'Talia Studio', avatarBg: '#7C2D12' },
  { handle: 'marcus717', name: 'Marcus 717', avatarBg: '#3730A3' },
  { handle: 'paris.runway', name: 'Paris Runway', avatarBg: '#831843' },
  { handle: 'dre.wclub', name: 'Dre WClub', avatarBg: '#1F2937' },
  { handle: 'soho.archive', name: 'Soho Archive', avatarBg: '#3F6212' },
  { handle: 'y2k.vault', name: 'Y2K Vault', avatarBg: '#5B21B6' },
  { handle: 'nashville.drip', name: 'Nashville Drip', avatarBg: '#9A3412' },
  { handle: 'atelier.maya', name: 'Maya Atelier', avatarBg: '#0369A1' },
];

const MRBIGGS_ACTOR: CommunityActor = {
  handle: 'mrbiggs717o',
  name: 'Mrbiggs717o',
  avatarBg: '#0D2F8A',
};

function pickActor(seed: number, offset = 0): CommunityActor {
  const idx = Math.abs(seed + offset) % COMMUNITY_ACTORS.length;
  return COMMUNITY_ACTORS[idx];
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function writeActivity(items: DressUpActivityNotification[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DRESSUP_ACTIVITY_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_ACTIVITY_ITEMS))
    );
    window.dispatchEvent(new CustomEvent(DRESSUP_ACTIVITY_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }
}

function buildStarterActivity(): DressUpActivityNotification[] {
  const career = loadCareer();
  const now = Date.now();

  if (career.jobsDone > 0 || career.fans > 0) {
    const { level } = levelFromXp(career.xp);
    const tier = tierForLevel(level);
    const actorA = COMMUNITY_ACTORS[0];
    const actorB = COMMUNITY_ACTORS[1];
    const othersCount = Math.max(0, career.fans - 1);
    return [
      {
        id: 'starter-career-followers',
        kind: 'follow',
        actorHandle: actorA.handle,
        actorName: actorA.name,
        avatarBg: actorA.avatarBg,
        message:
          othersCount > 0
            ? `and ${formatFans(othersCount)} others started following you from Dress-Up gigs.`
            : 'started following you from Dress-Up.',
        meta: `${formatFans(career.fans)} followers · ${tier.id}-List · Lv ${level}`,
        deltaFollowers: career.fans,
        createdAt: new Date(now - 10 * 60 * 1000).toISOString(),
        isRead: false,
        followedBack: true,
      },
      {
        id: 'starter-career-like',
        kind: 'fit_like',
        actorHandle: actorB.handle,
        actorName: actorB.name,
        avatarBg: actorB.avatarBg,
        message: 'liked your latest Dress-Up fit.',
        meta: `${career.jobsDone} gig${career.jobsDone === 1 ? '' : 's'} completed`,
        fitSnapshot: {
          colorwayId: 'chocolate',
          backdropId: 'studio',
          modelBaseId: 'base-1',
          itemIds: ['croc-blazer', 'tan-silk-shirt', 'croc-trousers', 'croc-loafers'],
        },
        createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
        isRead: true,
      },
    ];
  }

  return [
    {
      id: 'starter-welcome-biggs',
      kind: 'follow',
      actorHandle: MRBIGGS_ACTOR.handle,
      actorName: MRBIGGS_ACTOR.name,
      avatarBg: MRBIGGS_ACTOR.avatarBg,
      message: 'started following you. Complete a Dress-Up job to grow your followers.',
      meta: 'E-List · Ready for your first gig',
      createdAt: new Date(now - 5 * 60 * 1000).toISOString(),
      isRead: false,
      followedBack: true,
    },
  ];
}

export function loadDressUpActivity(): DressUpActivityNotification[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DRESSUP_ACTIVITY_STORAGE_KEY);
    if (!raw) {
      const seeded = buildStarterActivity();
      window.localStorage.setItem(DRESSUP_ACTIVITY_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return buildStarterActivity();
    return parsed.filter(
      (item): item is DressUpActivityNotification =>
        Boolean(item) && typeof item.id === 'string' && typeof item.message === 'string'
    );
  } catch {
    return [];
  }
}

export function countUnreadDressUpActivity(
  items: readonly DressUpActivityNotification[] = loadDressUpActivity()
): number {
  return items.reduce((acc, item) => acc + (item.isRead ? 0 : 1), 0);
}

export function pushDressUpActivityItems(
  incoming: DressUpActivityNotification[]
): DressUpActivityNotification[] {
  if (incoming.length === 0) return loadDressUpActivity();
  const current = loadDressUpActivity();
  const next = [...incoming, ...current].slice(0, MAX_ACTIVITY_ITEMS);
  writeActivity(next);
  return next;
}

export function markDressUpActivityRead(id: string): DressUpActivityNotification[] {
  const current = loadDressUpActivity();
  let changed = false;
  const next = current.map((item) => {
    if (item.id === id && !item.isRead) {
      changed = true;
      return { ...item, isRead: true };
    }
    return item;
  });
  if (changed) writeActivity(next);
  return next;
}

export function markAllDressUpActivityRead(): DressUpActivityNotification[] {
  const current = loadDressUpActivity();
  const hasUnread = current.some((item) => !item.isRead);
  if (!hasUnread) return current;
  const next = current.map((item) => (item.isRead ? item : { ...item, isRead: true }));
  writeActivity(next);
  return next;
}

export function toggleFollowBackActivity(id: string): DressUpActivityNotification[] {
  const current = loadDressUpActivity();
  const next = current.map((item) =>
    item.id === id ? { ...item, followedBack: !item.followedBack, isRead: true } : item
  );
  writeActivity(next);
  return next;
}

/** Logs real Activity notifications whenever the player completes a Dress-Up career job. */
export function recordCareerJobActivity(params: {
  job: CareerJob;
  followersGained: number;
  pay: number;
  xp: number;
  ws: number;
  fitGrade: string;
  leveledUp: boolean;
  levelAfter: number;
  newTier: LadderTier | null;
  /** Energy cap after the job, apartment bonus included */
  maxEnergy: number;
  fitSnapshot: DressUpActivityFitSnapshot;
}): void {
  const now = Date.now();
  const seed = Math.floor(now / 1000) + params.followersGained;
  const followActor = pickActor(seed, 0);
  const likeActor = pickActor(seed, 3);
  const items: DressUpActivityNotification[] = [];

  if (params.newTier) {
    items.push({
      id: makeId('tier'),
      kind: 'tier_up',
      actorHandle: MRBIGGS_ACTOR.handle,
      actorName: MRBIGGS_ACTOR.name,
      avatarBg: MRBIGGS_ACTOR.avatarBg,
      message: `welcomed you to the ${params.newTier.name}.`,
      meta: `Level ${params.levelAfter} · Energy cap ${params.maxEnergy}`,
      badgeText: `${params.newTier.id}-List`,
      createdAt: new Date(now + 200).toISOString(),
      isRead: false,
    });
  } else if (params.leveledUp) {
    items.push({
      id: makeId('lvl'),
      kind: 'level_up',
      actorHandle: MRBIGGS_ACTOR.handle,
      actorName: MRBIGGS_ACTOR.name,
      avatarBg: MRBIGGS_ACTOR.avatarBg,
      message: `congratulated you on reaching Level ${params.levelAfter}.`,
      meta: `Dress-Up Fame · +${params.xp} XP`,
      badgeText: `Lv ${params.levelAfter}`,
      createdAt: new Date(now + 150).toISOString(),
      isRead: false,
    });
  }

  const others = Math.max(0, params.followersGained - 1);
  items.push({
    id: makeId('follow'),
    kind: 'follow',
    actorHandle: followActor.handle,
    actorName: followActor.name,
    avatarBg: followActor.avatarBg,
    message:
      others > 0
        ? `and ${formatFans(others)} others started following you after ${params.job.title}.`
        : `started following you after ${params.job.title}.`,
    meta: `+${formatFans(params.followersGained)} followers · +${formatMoney(params.pay)} · +${params.ws} W's`,
    deltaFollowers: params.followersGained,
    createdAt: new Date(now + 50).toISOString(),
    isRead: false,
    followedBack: false,
  });

  items.push({
    id: makeId('like'),
    kind: 'fit_like',
    actorHandle: likeActor.handle,
    actorName: likeActor.name,
    avatarBg: likeActor.avatarBg,
    message: `liked your ${params.fitGrade} fit from ${params.job.title}.`,
    fitSnapshot: params.fitSnapshot,
    createdAt: new Date(now).toISOString(),
    isRead: false,
  });

  pushDressUpActivityItems(items);
}

/** Logs an Activity notification when a player claims a Career Quest reward. */
export function recordCareerQuestActivity(params: {
  quest: CareerQuest;
  levelAfter: number;
  leveledUp: boolean;
}): void {
  const parts = [
    params.quest.reward.money ? `+${formatMoney(params.quest.reward.money)}` : '',
    params.quest.reward.xp ? `+${params.quest.reward.xp} XP` : '',
    params.quest.reward.ws ? `+${params.quest.reward.ws} W's` : '',
  ].filter(Boolean);

  pushDressUpActivityItems([
    {
      id: makeId('quest'),
      kind: 'quest_claimed',
      actorHandle: MRBIGGS_ACTOR.handle,
      actorName: MRBIGGS_ACTOR.name,
      avatarBg: MRBIGGS_ACTOR.avatarBg,
      message: `sent your "${params.quest.title}" quest reward.`,
      meta: [parts.join(' · '), params.leveledUp ? `Level ${params.levelAfter}` : '']
        .filter(Boolean)
        .join(' · '),
      badgeText: 'Quest',
      createdAt: new Date().toISOString(),
      isRead: false,
    },
  ]);
}
