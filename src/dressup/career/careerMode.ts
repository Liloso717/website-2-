/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Fame career mode for the dress-up game (Kim Kardashian: Hollywood style):
 * do jobs with energy, earn Money, XP and W's, climb the E-list → A-list ladder.
 *
 * - Money ($) and XP live here, saved on the device.
 * - W's are paid into the existing virtual W's wallet (see virtualWallet.ts).
 * - Energy refills 1 bolt every 5 minutes up to the tier's cap.
 * - A Some Smooth in the 3D house gives a couple of bolts, every so often.
 * - Pay scales with the judges' score of the fit you're wearing, plus a bonus
 *   for wearing official W Club (Printful) merch.
 * - A fit not worn on the last few jobs earns bonus followers (fresh fit).
 * - Every ladder rung comes with a free outfit drop, claimed once.
 * - Money buys permanent upgrades in the Glow Up shop (stylist, apartment, car).
 */

export type LadderTierId = 'E' | 'D' | 'C' | 'B' | 'A';

export interface LadderTier {
  id: LadderTierId;
  name: string;
  minLevel: number;
  maxEnergy: number;
  blurb: string;
  mentorTip: string;
}

export const LADDER: LadderTier[] = [
  {
    id: 'E',
    name: 'E-List · Nobody… yet',
    minLevel: 1,
    maxEnergy: 10,
    blurb: 'Small gigs to get your name out',
    mentorTip: 'Mrbiggs717o: "Start small. A clean fit gets you paid more, even at the open mic."',
  },
  {
    id: 'D',
    name: 'D-List · Local Buzz',
    minLevel: 5,
    maxEnergy: 10,
    blurb: 'Photo shoots and club appearances',
    mentorTip: 'Mrbiggs717o: "Nashville is watching now. Wear the W Club pieces on shoots for bonus pay."',
  },
  {
    id: 'C',
    name: 'C-List · Rising Star',
    minLevel: 10,
    maxEnergy: 12,
    blurb: 'Brand deals and music video cameos',
    mentorTip: 'Mrbiggs717o: "Brands pay for a look that grades high. Get your Report Card up first."',
  },
  {
    id: 'B',
    name: 'B-List · Headliner',
    minLevel: 15,
    maxEnergy: 14,
    blurb: 'Runway headliner and talk shows',
    mentorTip: 'Mrbiggs717o: "Headliners don\u2019t repeat fits. Switch it up every job."',
  },
  {
    id: 'A',
    name: 'A-List · Icon',
    minLevel: 20,
    maxEnergy: 16,
    blurb: 'Collab drops and award shows',
    mentorTip: 'Mrbiggs717o: "You made it. Now we drop something together."',
  },
];

export const ENERGY_REGEN_MS = 5 * 60 * 1000;
export const ENERGY_REFILL_COST_WS = 20;
/** What a bottle of Some Smooth in the 3D house is worth, and how long until another one counts */
export const DRINK_ENERGY = 2;
export const DRINK_WAIT_MS = 10 * 60 * 1000;
export const OFFICIAL_MERCH_BONUS = 0.25;
/** Extra followers for wearing a fit you haven't worn on recent jobs */
export const FRESH_FIT_FAN_BONUS = 0.2;
/** Poses in the job mini-game, and the extra cash and followers for each one hit */
export const POSE_ROUNDS = 3;
export const POSE_HIT_BONUS = 0.05;
/** How many past job fits count as "recent" */
export const FRESH_FIT_MEMORY = 3;

export interface CareerJob {
  id: string;
  title: string;
  tier: LadderTierId;
  energy: number;
  pay: number;
  xp: number;
  ws: number;
}

export const CAREER_JOBS: CareerJob[] = [
  { id: 'open-mic-hype', title: 'Open mic hype crew', tier: 'E', energy: 1, pay: 120, xp: 15, ws: 1 },
  { id: 'mall-photo-booth', title: 'Mall photo booth model', tier: 'E', energy: 2, pay: 260, xp: 30, ws: 2 },
  { id: 'corner-store-promo', title: 'Corner store promo shoot', tier: 'E', energy: 2, pay: 300, xp: 35, ws: 2 },
  { id: 'broadway-shoot', title: 'Broadway photo shoot', tier: 'D', energy: 2, pay: 850, xp: 40, ws: 5 },
  { id: 'club-appearance', title: 'Club appearance', tier: 'D', energy: 3, pay: 1400, xp: 60, ws: 8 },
  { id: 'streetwear-campaign', title: 'Brand deal: streetwear campaign', tier: 'C', energy: 4, pay: 3200, xp: 110, ws: 15 },
  { id: 'music-video-cameo', title: 'Music video cameo', tier: 'C', energy: 4, pay: 3800, xp: 120, ws: 15 },
  { id: 'runway-headliner', title: 'Runway headliner', tier: 'B', energy: 5, pay: 8500, xp: 220, ws: 30 },
  { id: 'late-night-show', title: 'Late-night talk show', tier: 'B', energy: 5, pay: 9500, xp: 240, ws: 35 },
  { id: 'mrbiggs-collab', title: 'Mrbiggs717o collab drop', tier: 'A', energy: 6, pay: 22000, xp: 400, ws: 80 },
  { id: 'award-show', title: 'Award show red carpet', tier: 'A', energy: 6, pay: 25000, xp: 450, ws: 90 },
];

/* ---------------- levels ---------------- */

/** XP needed to go from `level` to `level + 1`. */
export function xpForNextLevel(level: number): number {
  return 100 + (Math.max(1, level) - 1) * 25;
}

export function levelFromXp(totalXp: number): { level: number; intoLevel: number; needed: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (remaining >= xpForNextLevel(level) && level < 99) {
    remaining -= xpForNextLevel(level);
    level += 1;
  }
  return { level, intoLevel: remaining, needed: xpForNextLevel(level) };
}

export function tierForLevel(level: number): LadderTier {
  let tier = LADDER[0];
  for (const t of LADDER) if (level >= t.minLevel) tier = t;
  return tier;
}

export function tierIndex(id: LadderTierId): number {
  return LADDER.findIndex((t) => t.id === id);
}

/* ---------------- saved state ---------------- */

const STORAGE_KEY = 'wcb_career_mode_v1';
export const CAREER_UPDATED_EVENT = 'wcb-career-updated';

export interface CareerState {
  money: number;
  xp: number;
  energy: number;
  /** When `energy` was last brought up to date (epoch ms) */
  energyAt: number;
  /** When a drink last gave him energy (epoch ms) */
  drankAt: number;
  jobsDone: number;
  /** Fans won from jobs (ranks the Top 100) */
  fans: number;
  /** Most money ever held (for story quests) */
  peakMoney: number;
  /** Local day the daily counters belong to (YYYY-MM-DD) */
  dayKey: string;
  dayJobs: number;
  dayMerchJobs: number;
  dayTopFitJobs: number;
  /** Claimed quest ids (daily ids include the day) */
  claimed: string[];
  /** Glow Up shop level owned in each line (0 = none) */
  upgrades: Record<UpgradeId, number>;
  /** Fits worn on the last few jobs, newest first (see fitKey) */
  recentFits: string[];
}

/* ---------------- glow up shop ---------------- */

export type UpgradeId = 'stylist' | 'apartment' | 'car';

export interface UpgradeLevel {
  name: string;
  price: number;
  /** Stylist and car: share added (0.1 = +10%). Apartment: bolts added. */
  bonus: number;
}

export interface UpgradeLine {
  id: UpgradeId;
  title: string;
  /** Each level replaces the one before it; bonuses don't stack within a line */
  levels: UpgradeLevel[];
  bonusText: (bonus: number) => string;
}

const pct = (n: number) => `+${Math.round(n * 100)}%`;

export const GLOW_UPS: UpgradeLine[] = [
  {
    id: 'stylist',
    title: 'Stylist',
    levels: [
      { name: 'Homie with taste', price: 2500, bonus: 0.1 },
      { name: 'Celebrity stylist', price: 15000, bonus: 0.25 },
      { name: 'Full glam team', price: 75000, bonus: 0.5 },
    ],
    bonusText: (b) => `${pct(b)} followers per job`,
  },
  {
    id: 'apartment',
    title: 'Apartment',
    levels: [
      { name: 'Downtown studio', price: 4000, bonus: 2 },
      { name: 'High-rise loft', price: 25000, bonus: 4 },
      { name: 'Penthouse', price: 120000, bonus: 6 },
    ],
    bonusText: (b) => `+${b} max energy`,
  },
  {
    id: 'car',
    title: 'Car',
    levels: [
      { name: 'Clean coupe', price: 6000, bonus: 0.1 },
      { name: 'Luxury SUV', price: 40000, bonus: 0.2 },
      { name: 'Exotic sports car', price: 200000, bonus: 0.35 },
    ],
    bonusText: (b) => `${pct(b)} cash per job`,
  },
];

/** Bonus from the level owned in a line, or 0 when nothing is owned. */
export function upgradeBonus(state: CareerState, id: UpgradeId): number {
  const line = GLOW_UPS.find((u) => u.id === id);
  return line?.levels[state.upgrades[id] - 1]?.bonus ?? 0;
}

/** The next level for sale in a line, or null when maxed out. */
export function nextUpgrade(state: CareerState, line: UpgradeLine): UpgradeLevel | null {
  return line.levels[state.upgrades[line.id]] ?? null;
}

/** Max energy: the ladder tier's cap plus the apartment bonus. */
export function energyCap(state: CareerState): number {
  return tierForLevel(levelFromXp(state.xp).level).maxEnergy + upgradeBonus(state, 'apartment');
}

/** Buys the next level in a line. Returns null when maxed out or short on cash. */
export function buyUpgrade(
  state: CareerState,
  id: UpgradeId,
  now = Date.now()
): { state: CareerState; bought: UpgradeLevel; line: UpgradeLine } | null {
  const line = GLOW_UPS.find((u) => u.id === id);
  if (!line) return null;
  const s = regenEnergy(state, now);
  const bought = nextUpgrade(s, line);
  if (!bought || s.money < bought.price) return null;
  const next: CareerState = {
    ...s,
    money: s.money - bought.price,
    upgrades: { ...s.upgrades, [id]: s.upgrades[id] + 1 },
  };
  // A new apartment arrives with its extra bolts already charged
  next.energy = s.energy + (energyCap(next) - energyCap(s));
  return { state: next, bought, line };
}

/* ---------------- fresh fits ---------------- */

/** Identifies a fit by what's worn, whatever order it was put on. Empty when nothing is worn. */
export function fitKey(itemIds: string[], colorwayId: string): string {
  if (itemIds.length === 0) return '';
  return `${colorwayId}|${[...new Set(itemIds)].sort().join(',')}`;
}

export function isFreshFit(state: CareerState, key: string): boolean {
  return key !== '' && !state.recentFits.includes(key);
}

export function localDayKey(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const START_STATE = (): CareerState => ({
  money: 500,
  xp: 0,
  energy: LADDER[0].maxEnergy,
  energyAt: Date.now(),
  drankAt: 0,
  jobsDone: 0,
  fans: 0,
  peakMoney: 500,
  dayKey: localDayKey(),
  dayJobs: 0,
  dayMerchJobs: 0,
  dayTopFitJobs: 0,
  claimed: [],
  upgrades: { stylist: 0, apartment: 0, car: 0 },
  recentFits: [],
});

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Reads saved upgrade levels, keeping each within what the shop sells. */
function readUpgrades(v: unknown): Record<UpgradeId, number> {
  const raw = (v && typeof v === 'object' ? v : {}) as Partial<Record<UpgradeId, unknown>>;
  const level = (id: UpgradeId) => {
    const max = GLOW_UPS.find((u) => u.id === id)?.levels.length ?? 0;
    return Math.min(max, Math.max(0, Math.floor(num(raw[id], 0))));
  };
  return { stylist: level('stylist'), apartment: level('apartment'), car: level('car') };
}

export function loadCareer(): CareerState {
  if (typeof window === 'undefined') return START_STATE();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return START_STATE();
    const p = JSON.parse(raw) as Partial<CareerState>;
    const base = START_STATE();
    return {
      money: Math.max(0, Math.round(num(p.money, base.money))),
      xp: Math.max(0, Math.round(num(p.xp, base.xp))),
      energy: Math.max(0, Math.round(num(p.energy, base.energy))),
      energyAt: num(p.energyAt, base.energyAt),
      drankAt: num(p.drankAt, 0),
      jobsDone: Math.max(0, Math.round(num(p.jobsDone, 0))),
      fans: Math.max(0, Math.round(num(p.fans, 0))),
      peakMoney: Math.max(0, Math.round(num(p.peakMoney, num(p.money, base.money)))),
      dayKey: typeof p.dayKey === 'string' ? p.dayKey : base.dayKey,
      dayJobs: Math.max(0, Math.round(num(p.dayJobs, 0))),
      dayMerchJobs: Math.max(0, Math.round(num(p.dayMerchJobs, 0))),
      dayTopFitJobs: Math.max(0, Math.round(num(p.dayTopFitJobs, 0))),
      claimed: Array.isArray(p.claimed)
        ? p.claimed.filter((id): id is string => typeof id === 'string').slice(-200)
        : [],
      upgrades: readUpgrades(p.upgrades),
      recentFits: Array.isArray(p.recentFits)
        ? p.recentFits.filter((k): k is string => typeof k === 'string').slice(0, FRESH_FIT_MEMORY)
        : [],
    };
  } catch {
    return START_STATE();
  }
}

export function saveCareer(state: CareerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(CAREER_UPDATED_EVENT));
  } catch {
    // Ignore storage errors
  }
}

/** Brings energy up to date with time passed. Returns a new state (unchanged if nothing to add). */
export function regenEnergy(state: CareerState, now = Date.now()): CareerState {
  const cap = energyCap(state);
  if (state.energy >= cap) {
    return state.energyAt === now ? state : { ...state, energyAt: now };
  }
  const gained = Math.floor((now - state.energyAt) / ENERGY_REGEN_MS);
  if (gained <= 0) return state;
  const energy = Math.min(cap, state.energy + gained);
  const energyAt = energy >= cap ? now : state.energyAt + gained * ENERGY_REGEN_MS;
  return { ...state, energy, energyAt };
}

/** Milliseconds until the next bolt, or 0 when full. */
export function msToNextBolt(state: CareerState, now = Date.now()): number {
  const cap = energyCap(state);
  if (state.energy >= cap) return 0;
  return Math.max(0, ENERGY_REGEN_MS - (now - state.energyAt));
}

/* ---------------- jobs ---------------- */

export interface JobPayout {
  pay: number;
  xp: number;
  ws: number;
  fans: number;
  styleMultiplier: number;
  merchBonus: boolean;
  freshFit: boolean;
}

/** Pay for a job given the judges' score (0–100) of the current fit, plus upgrades owned. */
export function computeJobPayout(
  state: CareerState,
  job: CareerJob,
  fitScore: number,
  wearingOfficialMerch: boolean,
  currentFitKey: string,
  poseHits = 0
): JobPayout {
  const s = Math.max(0, Math.min(100, fitScore)) / 100;
  const styleMultiplier = 0.6 + 0.8 * s; // 0.6× (weak fit) … 1.4× (perfect fit)
  const merch = wearingOfficialMerch ? 1 + OFFICIAL_MERCH_BONUS : 1;
  const freshFit = isFreshFit(state, currentFitKey);
  const car = 1 + upgradeBonus(state, 'car');
  const pose = 1 + POSE_HIT_BONUS * Math.max(0, Math.min(POSE_ROUNDS, poseHits));
  const fanBoost = (1 + upgradeBonus(state, 'stylist')) * (freshFit ? 1 + FRESH_FIT_FAN_BONUS : 1);
  return {
    pay: Math.round(job.pay * styleMultiplier * merch * car * pose),
    xp: Math.round(job.xp * (0.8 + 0.4 * s)),
    ws: job.ws,
    // Fans love a great fit: 1× (weak) … 3× (perfect) the job's XP
    fans: Math.round(job.xp * (1 + 2 * s) * fanBoost * pose),
    styleMultiplier,
    merchBonus: wearingOfficialMerch,
    freshFit,
  };
}

export interface JobResult {
  state: CareerState;
  payout: JobPayout;
  leveledUp: boolean;
  newTier: LadderTier | null;
}

/** Resets the daily counters when a new local day starts. */
export function rollDay(state: CareerState, now = Date.now()): CareerState {
  const today = localDayKey(now);
  if (state.dayKey === today) return state;
  return {
    ...state,
    dayKey: today,
    dayJobs: 0,
    dayMerchJobs: 0,
    dayTopFitJobs: 0,
    // Keep only story claims; old daily claims end with a day key
    claimed: state.claimed.filter((id) => !id.startsWith('daily:')),
  };
}

/** Spends energy and pays out. Returns null when the job can't be done. */
export function doJob(
  state: CareerState,
  job: CareerJob,
  fitScore: number,
  wearingOfficialMerch: boolean,
  currentFitKey: string,
  fitIsTopGrade = false,
  now = Date.now(),
  poseHits = 0
): JobResult | null {
  const current = rollDay(regenEnergy(state, now), now);
  const before = levelFromXp(current.xp);
  const tierBefore = tierForLevel(before.level);
  if (tierIndex(job.tier) > tierIndex(tierBefore.id)) return null;
  if (current.energy < job.energy) return null;

  const payout = computeJobPayout(current, job, fitScore, wearingOfficialMerch, currentFitKey, poseHits);
  const capBefore = energyCap(current);
  const next: CareerState = {
    ...current,
    money: current.money + payout.pay,
    xp: current.xp + payout.xp,
    energy: current.energy - job.energy,
    // Start the refill clock when dropping below full
    energyAt: current.energy >= capBefore ? now : current.energyAt,
    jobsDone: current.jobsDone + 1,
    fans: current.fans + payout.fans,
    peakMoney: Math.max(current.peakMoney, current.money + payout.pay),
    dayJobs: current.dayJobs + 1,
    dayMerchJobs: current.dayMerchJobs + (wearingOfficialMerch ? 1 : 0),
    dayTopFitJobs: current.dayTopFitJobs + (fitIsTopGrade ? 1 : 0),
    recentFits: currentFitKey
      ? [currentFitKey, ...current.recentFits.filter((k) => k !== currentFitKey)].slice(0, FRESH_FIT_MEMORY)
      : current.recentFits,
  };
  const after = levelFromXp(next.xp);
  const tierAfter = tierForLevel(after.level);
  return {
    state: next,
    payout,
    leveledUp: after.level > before.level,
    newTier: tierAfter.id !== tierBefore.id ? tierAfter : null,
  };
}

/** Fills energy to the current cap. */
export function refillEnergy(state: CareerState, now = Date.now()): CareerState {
  const cap = energyCap(state);
  return { ...state, energy: cap, energyAt: now };
}

/** Energy from finishing a Some Smooth. `waitMs` is above 0 when it's too soon after the last one that counted. */
export function drinkForEnergy(state: CareerState, now = Date.now()): { state: CareerState; gained: number; waitMs: number } {
  const current = regenEnergy(state, now);
  const cap = energyCap(current);
  if (current.energy >= cap) return { state: current, gained: 0, waitMs: 0 };
  const since = now - current.drankAt;
  if (since >= 0 && since < DRINK_WAIT_MS) return { state: current, gained: 0, waitMs: DRINK_WAIT_MS - since };
  const gained = Math.min(DRINK_ENERGY, cap - current.energy);
  return { state: { ...current, energy: current.energy + gained, drankAt: now }, gained, waitMs: 0 };
}

export function formatMoney(amount: number, compact = false): string {
  const n = Math.max(0, Math.round(amount));
  if (compact && n >= 10000) {
    const k = n / 1000;
    return `$${k >= 100 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `$${n.toLocaleString()}`;
}

export function formatFans(n: number): string {
  const v = Math.max(0, Math.round(n));
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (v >= 10_000) return `${Math.round(v / 1000)}K`;
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return v.toLocaleString();
}

export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/* ---------------- quests ---------------- */

export interface CareerQuest {
  /** Stable id; daily quest claim ids get the day appended */
  id: string;
  kind: 'daily' | 'story';
  title: string;
  detail: string;
  reward: { money?: number; xp?: number; ws?: number };
  /** Current progress and the target */
  progress: (s: CareerState) => number;
  target: number;
}

const tierReached = (id: LadderTierId) => (s: CareerState) =>
  tierIndex(tierForLevel(levelFromXp(s.xp).level).id) >= tierIndex(id) ? 1 : 0;

export const CAREER_QUESTS: CareerQuest[] = [
  {
    id: 'daily-3-jobs',
    kind: 'daily',
    title: 'Clock in',
    detail: 'Do 3 jobs today',
    reward: { money: 500, xp: 50 },
    progress: (s) => s.dayJobs,
    target: 3,
  },
  {
    id: 'daily-merch-job',
    kind: 'daily',
    title: 'Rep the W Club',
    detail: 'Do a job wearing official W Club merch',
    reward: { ws: 10 },
    progress: (s) => s.dayMerchJobs,
    target: 1,
  },
  {
    id: 'daily-top-fit',
    kind: 'daily',
    title: 'Dress to impress',
    detail: 'Do a job in a fit the judges grade A or better',
    reward: { xp: 75 },
    progress: (s) => s.dayTopFitJobs,
    target: 1,
  },
  {
    id: 'story-first-gig',
    kind: 'story',
    title: 'First gig',
    detail: 'Mrbiggs717o: "Every name starts somewhere. Do your first job."',
    reward: { money: 200 },
    progress: (s) => s.jobsDone,
    target: 1,
  },
  {
    id: 'story-d-list',
    kind: 'story',
    title: 'Local buzz',
    detail: 'Reach the D-List (Level 5)',
    reward: { ws: 25 },
    progress: tierReached('D'),
    target: 1,
  },
  {
    id: 'story-10k',
    kind: 'story',
    title: 'Stack it up',
    detail: 'Have $10,000 at once',
    reward: { ws: 30 },
    progress: (s) => (s.peakMoney >= 10000 ? 1 : 0),
    target: 1,
  },
  {
    id: 'story-c-list',
    kind: 'story',
    title: 'Rising star',
    detail: 'Reach the C-List (Level 10)',
    reward: { ws: 50 },
    progress: tierReached('C'),
    target: 1,
  },
  {
    id: 'story-b-list',
    kind: 'story',
    title: 'Headliner',
    detail: 'Reach the B-List (Level 15)',
    reward: { ws: 75 },
    progress: tierReached('B'),
    target: 1,
  },
  {
    id: 'story-a-list',
    kind: 'story',
    title: 'Icon',
    detail: 'Mrbiggs717o: "Reach the A-List and we drop something together."',
    reward: { ws: 150 },
    progress: tierReached('A'),
    target: 1,
  },
];

export function questClaimId(q: CareerQuest, s: CareerState): string {
  return q.kind === 'daily' ? `daily:${q.id}:${s.dayKey}` : q.id;
}

export function questStatus(q: CareerQuest, s: CareerState): 'claimed' | 'ready' | 'open' {
  if (s.claimed.includes(questClaimId(q, s))) return 'claimed';
  return q.progress(s) >= q.target ? 'ready' : 'open';
}

export function countClaimableQuests(s: CareerState): number {
  return CAREER_QUESTS.filter((q) => questStatus(q, s) === 'ready').length;
}

/** Claims a finished quest. W's are returned for the caller to pay into the wallet. */
export function claimQuest(
  state: CareerState,
  questId: string,
  now = Date.now()
): { state: CareerState; ws: number; leveledUp: boolean } | null {
  const s = rollDay(state, now);
  const q = CAREER_QUESTS.find((x) => x.id === questId);
  if (!q || questStatus(q, s) !== 'ready') return null;
  const before = levelFromXp(s.xp).level;
  const money = s.money + (q.reward.money ?? 0);
  const next: CareerState = {
    ...s,
    money,
    peakMoney: Math.max(s.peakMoney, money),
    xp: s.xp + (q.reward.xp ?? 0),
    claimed: [...s.claimed, questClaimId(q, s)],
  };
  return { state: next, ws: q.reward.ws ?? 0, leveledUp: levelFromXp(next.xp).level > before };
}

/* ---------------- fame drops ---------------- */

/**
 * A free outfit for reaching each rung. Virtual game items only, never real merch.
 * Every piece here has art that fits the plain Base #1 body, which "Wear it" uses.
 */
export const FAME_DROPS: Record<LadderTierId, { name: string; itemIds: string[] }> = {
  E: { name: 'Starter fit', itemIds: ['grey-zip-sweatshirt', 'green-plaid-shorts', 'white-af1-sneakers'] },
  D: { name: 'Local buzz fit', itemIds: ['stripe-halfzip', 'plaid-shorts', 'white-hightops'] },
  C: { name: 'Rising star fit', itemIds: ['tiger-615-cap', 'tiger-jersey-white-blue-red', 'tiger-615-pants'] },
  B: { name: 'Headliner fit', itemIds: ['wayfarer-shades', 'titan-615-jersey', 'biggs-flame-pants-navy'] },
  A: {
    name: 'Icon fit',
    itemIds: ['titan-615-jersey-white', 'biggs-flame-pants-sky', 'iced-gold-pendant', 'gold-diamond-watch'],
  },
};

const dropClaimId = (id: LadderTierId) => `drop:${id}`;

export function dropStatus(id: LadderTierId, s: CareerState): 'claimed' | 'ready' | 'locked' {
  if (s.claimed.includes(dropClaimId(id))) return 'claimed';
  return tierReached(id)(s) ? 'ready' : 'locked';
}

export function countReadyDrops(s: CareerState): number {
  return LADDER.filter((t) => dropStatus(t.id, s) === 'ready').length;
}

/** Claims a rung's drop. Returns null when it's locked or already claimed. */
export function claimFameDrop(
  state: CareerState,
  id: LadderTierId
): { state: CareerState; name: string; itemIds: string[] } | null {
  if (dropStatus(id, state) !== 'ready') return null;
  return { state: { ...state, claimed: [...state.claimed, dropClaimId(id)] }, ...FAME_DROPS[id] };
}
