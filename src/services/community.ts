/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, ensureGuestAuth } from '../firebase';
import {
  AD_MAX_HOURS,
  AD_MAX_PRICE_USD,
  AD_MIN_PRICE_USD,
  AD_TAKEOVER_TIER_USD,
  adTierForBudget,
  cleanAdBrandLink,
  computeAdWindow,
  isAdWindowLive,
  isHttpsUrl,
  isTakeoverSiteSponsor,
  sponsorTierLabel,
  type AdTierUsd,
} from '../config/advertise';
import {
  computeDailyFitcheckStats,
  loadLocalDailyFitcheckLog,
  mergeDailyFitcheckLogs,
  sanitizeDailyFitcheckLog,
} from '../dressup/utils/dailyFitcheck';
import {
  AchievementDefinition,
  ActivePresenceRecord,
  AdminBookingRecord,
  AdminInquiryRecord,
  ArtistTip,
  BIZ_CONTACT,
  BookingAvailabilitySlot,
  BookingAvailabilityStatus,
  ClubQuestDefinition,
  CommunityChatMessage,
  CommunitySuggestion,
  CreatorGroupChat,
  DailyActivityEntry,
  GroupChatCategory,
  GroupChatVisibility,
  DailySiteVisitPoint,
  EventTicketRequest,
  FlashCardItem,
  ForumCategory,
  ForumReply,
  ForumThread,
  ListenerProfile,
  ListenerReview,
  ListenerTaskDefinition,
  MemberEnrollment,
  MentionNotification,
  MentionSourceType,
  MusicBattle,
  RadioAdSlot,
  RadioAdSlotAccent,
  RadioAdSlotPlan,
  SiteSponsor,
  SiteSponsorAccent,
  SiteSponsorTier,
  SongRatingMap,
  TipPaymentMethod,
  TourCityContact,
  TourCityRequest,
  StoredDailyActivityRecord,
  SuggestionCategory,
  Top10Ranking,
  TriviaQuestion,
  VisitGranularity,
  VoiceRoomParticipant,
  WallNote,
  WallPinType,
} from '../types';
import { ToyTone } from '../components/ToyIconPlate';
import {
  normalizeTalentCategory,
  sanitizeSkillsList,
  sanitizeSocialLinks,
} from './talent';

export { BIZ_CONTACT };

export const LISTENER_PROFILE_STORAGE_KEY = 'biggs_listener_profile_v1';
export const TRACK_TIME_STORAGE_KEY = 'biggs_track_listen_map_v1';
export const DAILY_ACTIVITY_STORAGE_KEY = 'biggs_daily_activity_v1';
export const MENTIONS_SENT_STORAGE_KEY = 'biggs_mentions_sent_count_v1';
export const UPVOTED_THREADS_STORAGE_KEY = 'biggs_upvoted_threads_v1';
export const UPVOTED_SUGGESTIONS_STORAGE_KEY = 'biggs_upvoted_suggestions_v1';
export const ANSWERED_TRIVIA_STORAGE_KEY = 'biggs_answered_trivia_v1';
export const SONG_RATINGS_STORAGE_KEY = 'biggs_song_ratings_v1';
export const VOTED_BATTLES_STORAGE_KEY = 'biggs_voted_battles_v1';
export const UNLOCKED_PRIVATE_GROUPS_KEY = 'biggs_unlocked_private_groups_v1';
export const LIKED_TOP10_STORAGE_KEY = 'biggs_liked_top10_v1';
export const VISITOR_SESSION_ID_KEY = 'biggs_visitor_session_id_v1';
export const VISIT_COUNTED_KEY = 'biggs_visit_counted_v1';
export const RETURNING_VISITOR_KEY = 'biggs_returning_visitor_v1';
export const CLUB_EXPLORER_COUNTED_KEY = 'biggs_club_explorer_counted_v1';
export const DAILY_CHECKIN_STORAGE_KEY = 'biggs_daily_checkin_day_v1';
export const DAILY_ENGAGEMENT_POINTS_STORAGE_KEY = 'biggs_daily_engagement_pts_v1';
export const DAILY_ENGAGEMENT_POINTS_CAP = 1500;

export const ENGAGEMENT_POINT_REWARDS = {
  dailyCheckInBase: 100,
  dailyCheckInStreakStep: 15,
  dailyCheckInStreakCap: 150,
  postChat: 25,
  postUgcWallPin: 60,
  createForumThread: 75,
  postForumReply: 35,
  upvoteContent: 20,
  wallReaction: 15,
  rateSong: 15,
  likeTop10: 20,
  mentionFriend: 30,
} as const;

export function hasCheckedInToday(): boolean {
  try {
    return localStorage.getItem(DAILY_CHECKIN_STORAGE_KEY) === getTodayDayKey();
  } catch {
    return false;
  }
}

export function markDailyCheckInToday(): void {
  try {
    localStorage.setItem(DAILY_CHECKIN_STORAGE_KEY, getTodayDayKey());
  } catch {}
}

export function getTodayEngagementPointsEarned(): number {
  try {
    const raw = localStorage.getItem(DAILY_ENGAGEMENT_POINTS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { day?: string; pts?: number };
    return parsed.day === getTodayDayKey() && typeof parsed.pts === 'number' ? parsed.pts : 0;
  } catch {
    return 0;
  }
}

export function recordTodayEngagementPoints(added: number): number {
  const today = getTodayDayKey();
  const next = getTodayEngagementPointsEarned() + Math.max(0, added);
  try {
    localStorage.setItem(
      DAILY_ENGAGEMENT_POINTS_STORAGE_KEY,
      JSON.stringify({ day: today, pts: next })
    );
  } catch {}
  return next;
}

export const TOY_TONE_OPTIONS: { tone: ToyTone; label: string }[] = [
  { tone: 'brown', label: 'Brown' },
  { tone: 'tan', label: 'Tan' },
  { tone: 'orange', label: 'Orange' },
  { tone: 'black', label: 'Black' },
  { tone: 'teal', label: 'Teal' },
  { tone: 'navy', label: 'Navy' },
  { tone: 'copper', label: 'Copper' },
  { tone: 'sand', label: 'Sand' },
];

export const LISTENER_TASKS: ListenerTaskDefinition[] = [
  {
    id: 'claim_profile',
    title: 'Claim Listener Profile',
    description: 'Create your custom handle & Wrapped card (no Google sign-in needed).',
    winReward: 1,
    xpReward: 100,
    tone: 'copper',
    plateTone: 'tan',
  },
  {
    id: 'listen_1m',
    title: 'Stream 60 Seconds Live',
    description: 'Listen to tracks across the catalog for 1+ full minute.',
    winReward: 1,
    xpReward: 120,
    tone: 'orange',
    plateTone: 'black',
    actionLabel: 'Open Player',
    actionModal: 'music',
  },
  {
    id: 'spin_360',
    title: 'Spin the 360° Sculpture',
    description: 'Rotate or scrub mrbiggs717o around the hero turntable.',
    winReward: 1,
    xpReward: 80,
    tone: 'brown',
    plateTone: 'sand',
    actionLabel: 'Lookbook Rig',
    actionModal: 'Lookbook',
  },
  {
    id: 'post_chat',
    title: 'Join Live Community Chat',
    description: 'Send a live message or reply to a listener in the Social Wall chat.',
    winReward: 1,
    xpReward: 110,
    tone: 'teal',
    plateTone: 'tan',
    actionLabel: 'Open Chat',
    actionModal: 'media',
  },
  {
    id: 'share_top10',
    title: 'Publish Your Top 10 List',
    description: 'Curate & publish your shareable Top 10 ranking of SoundCloud & Apple Music tracks.',
    winReward: 1,
    xpReward: 140,
    tone: 'teal',
    plateTone: 'black',
    actionLabel: 'Build Top 10',
    actionModal: 'games',
  },
];

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'ach_first_spin',
    title: 'First Spin',
    description: 'Stream 60 seconds of music on Thewclubbiggs®.',
    tierLabel: 'Bronze',
    tone: 'brown',
    plateTone: 'tan',
    xpBonus: 50,
  },
  {
    id: 'ach_deep_rotation',
    title: 'Deep Rotation',
    description: 'Hit 5+ minutes of verified listening time.',
    tierLabel: 'Gold',
    tone: 'orange',
    plateTone: 'black',
    xpBonus: 150,
  },
  {
    id: 'ach_turntable_pro',
    title: '360° Operator',
    description: 'Spin or scrub the interactive 3D hero sculpture.',
    tierLabel: 'Bronze',
    tone: 'copper',
    plateTone: 'sand',
    xpBonus: 60,
  },
  {
    id: 'ach_club_voice',
    title: 'Club Voice',
    description: 'Send messages in the Live Community Chat room.',
    tierLabel: 'Silver',
    tone: 'teal',
    plateTone: 'tan',
    xpBonus: 80,
  },
  {
    id: 'ach_wall_writer',
    title: 'Wall Writer',
    description: 'Pin a colored cultural note on the Social Wall.',
    tierLabel: 'Silver',
    tone: 'sand',
    plateTone: 'brown',
    xpBonus: 80,
  },
  {
    id: 'ach_forum_founder',
    title: 'Forum Founder',
    description: 'Start or reply to a discussion in the Public Forum.',
    tierLabel: 'Silver',
    tone: 'navy',
    plateTone: 'orange',
    xpBonus: 100,
  },
  {
    id: 'ach_idea_architect',
    title: 'Idea Architect',
    description: 'Submit community feedback or suggestions for the club.',
    tierLabel: 'Silver',
    tone: 'copper',
    plateTone: 'brown',
    xpBonus: 90,
  },
  {
    id: 'ach_verified_critic',
    title: 'Verified Tastemaker',
    description: 'Post a track or imprint review and claim a Review Reward.',
    tierLabel: 'Gold',
    tone: 'teal',
    plateTone: 'navy',
    xpBonus: 120,
  },
  {
    id: 'ach_trivia_scholar',
    title: 'Trivia Scholar',
    description: 'Earn 100+ points in Quizzes & Flashcard Trivia.',
    tierLabel: 'Gold',
    tone: 'navy',
    plateTone: 'tan',
    xpBonus: 120,
  },
  {
    id: 'ach_streak_keeper',
    title: 'Streak & Level Master',
    description: 'Reach Level 3+ or unlock 5 total achievements.',
    tierLabel: 'Platinum',
    tone: 'orange',
    plateTone: 'black',
    xpBonus: 200,
  },
  {
    id: 'ach_wheel_explorer',
    title: 'Wheel Explorer',
    description: 'Spin the discovery wheel to uncover new tracks & artists.',
    tierLabel: 'Silver',
    tone: 'copper',
    plateTone: 'tan',
    xpBonus: 80,
  },
  {
    id: 'ach_battle_judge',
    title: 'Battle Judge',
    description: 'Vote in live track battles on the Social Wall.',
    tierLabel: 'Silver',
    tone: 'navy',
    plateTone: 'orange',
    xpBonus: 85,
  },
  {
    id: 'ach_top10_curator',
    title: 'Top 10 Tastemaker',
    description: 'Curate and share a custom Top 10 ranking list.',
    tierLabel: 'Gold',
    tone: 'teal',
    plateTone: 'black',
    xpBonus: 130,
  },
];

export const MUSIC_BATTLES_SEED: MusicBattle[] = [
  {
    battleId: 'battle_nashville_boss',
    title: 'Nashville Studio Clash · Track vs Track',
    trackAId: 'track-64-2424685269',
    trackATitle: 'Big bidness · Mrbiggs717o',
    trackBId: 'track-68-2424685257',
    trackBTitle: 'RUNTHISSHIT · Mrbiggs717o',
    votesA: 14,
    votesB: 11,
    updatedAt: new Date().toISOString(),
  },
  {
    battleId: 'battle_apple_heavyweights',
    title: 'Apple Music Showdown',
    trackAId: 'track-113-agentmdg007-fatmac',
    trackATitle: 'Fatmac · Apple Music',
    trackBId: 'track-118-agentmdg007-takintrips',
    trackBTitle: 'Takin Trips · Apple Music',
    votesA: 19,
    votesB: 22,
    updatedAt: new Date().toISOString(),
  },
  {
    battleId: 'battle_late_night_drive',
    title: 'Midnight Drive Rotation Battle',
    trackAId: 'track-73-2424685242',
    trackATitle: 'Ritz Carlton · Mrbiggs717o',
    trackBId: 'track-86-2424685188',
    trackBTitle: 'Big bawdy muzik · Mrbiggs717o',
    votesA: 12,
    votesB: 9,
    updatedAt: new Date().toISOString(),
  },
];

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 'tq_1',
    question: 'Which Apple Music artist profile is featured in Thewclubbiggs® audio catalog alongside mrbiggs717o?',
    options: ['agentmdg007', 'biggs360', 'clubvinyl717', 'terminal5sound'],
    correctIndex: 0,
    fact: 'agentmdg007 on Apple Music is integrated with playable previews and the full artist embed player.',
    xpValue: 50,
  },
  {
    id: 'tq_3',
    question: 'What is the signature tailored outfit featured in Lookbook 02 of the Cultural Imprint?',
    options: [
      'Monogram Cognac Leather Suit & Wide-Brim Fedora',
      'Neon Nylon Tracksuit & Visor',
      'All-White Linen Trench',
      'Distressed Denim Tuxedo',
    ],
    correctIndex: 0,
    fact: 'Lookbook 02 highlights custom brown monogram leather, a wide-brim felt fedora, and VVS diamond Cuban links.',
    xpValue: 50,
  },
  {
    id: 'tq_5',
    question: 'What is mrbiggs717o’s official X / Twitter handle shown on the Social Wall?',
    options: ['@thewclubbiggs717', '@biggs717o', '@agentbiggs', '@clubbiggsnyc'],
    correctIndex: 1,
    fact: '@biggs717o is the official X handle, while @biggs717og is Instagram and @thewclubbiggs is TikTok & YouTube.',
    xpValue: 45,
  },
  {
    id: 'tq_7',
    question: 'What interactive control lets fans inspect the 3D hero portrait from every angle?',
    options: [
      'Static slideshow',
      '360° Spatial Turntable Scrubbing & Auto-Spin',
      'PDF Viewer',
      '2D Map Pin',
    ],
    correctIndex: 1,
    fact: 'You can swipe, scroll, or use the bottom dock and Lookbook 0°/90°/180°/270° presets to spin the 360° sculpture.',
    xpValue: 45,
  },
];

export const FLASHCARD_ITEMS: FlashCardItem[] = [
  {
    id: 'fc_1',
    category: 'Catalog & Streaming',
    frontPrompt: 'How does audio work while browsing the Lookbook or rotating the 3D Hero?',
    backAnswer:
      'Music plays continuously in the background via the persistent SoundCloud + Apple Music audio engines, with swipe/dock controls at the bottom.',
    xpValue: 20,
    tone: 'orange',
  },
  {
    id: 'fc_2',
    category: 'Listen on Apple Music',
    frontPrompt: 'Where can you listen on Apple Music inside this site?',
    backAnswer:
      'Filter by "Apple Music" inside the Stream Music player for 30s instant previews, or tap Listen on Apple Music to open the full catalog.',
    xpValue: 20,
    tone: 'navy',
  },
  {
    id: 'fc_5',
    category: 'Social Channels',
    frontPrompt: 'Match the official handles across X, Instagram, TikTok, and YouTube.',
    backAnswer:
      'X: @biggs717o · Instagram: @biggs717og · TikTok & YouTube: @thewclubbiggs.',
    xpValue: 20,
    tone: 'copper',
  },
];

export const LEVEL_THRESHOLDS: { level: number; minXp: number; title: string; tone: ToyTone }[] = [
  { level: 1, minXp: 0, title: 'Initiated Listener', tone: 'brown' },
  { level: 2, minXp: 250, title: 'Studio Guest', tone: 'tan' },
  { level: 3, minXp: 600, title: 'Vinyl Head', tone: 'teal' },
  { level: 4, minXp: 1100, title: 'Club Regular', tone: 'navy' },
  { level: 5, minXp: 1800, title: 'Sound Architect', tone: 'copper' },
  { level: 6, minXp: 2700, title: 'Cultural Curator', tone: 'orange' },
  { level: 7, minXp: 3800, title: 'Platinum VIP', tone: 'black' },
  { level: 8, minXp: 5200, title: 'Imprint Legend', tone: 'orange' },
];

export const CLUB_QUESTS: ClubQuestDefinition[] = [
  {
    id: 'quest_listen_2m',
    category: 'Listening',
    title: '2-Minute Session Sprint',
    description: 'Stream 120 seconds of music to earn bonus Points and Club Points.',
    target: 120,
    unitLabel: 'sec',
    xpReward: 150,
    pointsReward: 300,
    tone: 'orange',
  },
  {
    id: 'quest_tracks_5',
    category: 'Listening',
    title: 'Catalog Crate Digger',
    description: 'Play across 5 tracks in the 120-track SoundCloud & Apple Music player.',
    target: 5,
    unitLabel: 'tracks',
    xpReward: 120,
    pointsReward: 250,
    tone: 'teal',
  },
  {
    id: 'quest_race_1000',
    category: 'Points Race',
    title: 'Points Race: Break 1,000 Pts',
    description: 'Reach 1,000 Total Points on the seasonal race track to cash in a big Points Drop.',
    target: 1000,
    unitLabel: 'Pts',
    xpReward: 250,
    pointsReward: 600,
    tone: 'orange',
  },
];

export const XP_RACE_CHECKPOINTS: { xp: number; label: string; bonusPoints: number }[] = [
  { xp: 500, label: 'Sprint Start', bonusPoints: 200 },
  { xp: 1500, label: 'Mid-Pack Surge', bonusPoints: 450 },
  { xp: 3000, label: 'Podium Contender', bonusPoints: 800 },
  { xp: 5000, label: 'Apex Imprint Crown', bonusPoints: 1500 },
];

export function computeLevelInfo(xpScore: number) {
  let current = LEVEL_THRESHOLDS[0];
  let next: (typeof LEVEL_THRESHOLDS)[number] | null = LEVEL_THRESHOLDS[1];

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xpScore >= LEVEL_THRESHOLDS[i].minXp) {
      current = LEVEL_THRESHOLDS[i];
      next = LEVEL_THRESHOLDS[i + 1] || null;
    }
  }

  const span = next ? Math.max(1, next.minXp - current.minXp) : 1;
  const progressInLevel = next ? Math.max(0, xpScore - current.minXp) : span;
  const percent = next ? Math.min(100, Math.round((progressInLevel / span) * 100)) : 100;
  const xpToNext = next ? Math.max(0, next.minXp - xpScore) : 0;

  return {
    level: current.level,
    title: current.title,
    tone: current.tone,
    nextLevel: next?.level || null,
    nextTitle: next?.title || null,
    xpToNext,
    percent,
  };
}

export function getTodayDayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDayKey(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeXpScore(
  totalListenSeconds: number,
  tracksPlayed: number,
  streakDays: number,
  winsCount: number,
  quizPoints = 0,
  reviewsCount = 0,
  suggestionsCount = 0,
  achievementCount = 0,
  wheelSpins = 0,
  battlesVoted = 0,
  top10SharedCount = 0
): number {
  return Math.max(
    0,
    Math.round(
      totalListenSeconds * 2 +
        tracksPlayed * 18 +
        streakDays * 75 +
        winsCount * 120 +
        quizPoints +
        reviewsCount * 150 +
        suggestionsCount * 90 +
        achievementCount * 75 +
        wheelSpins * 40 +
        battlesVoted * 75 +
        top10SharedCount * 120
    )
  );
}

/**
 * Club Score strictly ranges from 0–100 (every 50 points = +1 score up to 100),
 * while Points and W's continue accumulating as you listen and play.
 */
export const POINTS_PER_CLUB_SCORE = 50;

export interface ClubScoreProgress {
  /** Strictly clamped 0..100 integer */
  score: number;
  /** Total accumulated points */
  points: number;
  /** Points needed to reach the next +1 score (0 once score === 100) */
  pointsToNextScore: number;
  /** Exact 0..100 gauge percentage (matches score / 100) */
  scorePercent: number;
  /** True once score reaches 100/100 */
  isMaxScore: boolean;
}

export function computeClubScoreProgress(totalPoints: number): ClubScoreProgress {
  const safePoints = Number.isFinite(totalPoints) ? Math.max(0, Math.round(totalPoints)) : 0;
  const rawScore = Math.floor(safePoints / POINTS_PER_CLUB_SCORE);
  const score = Math.min(100, Math.max(0, rawScore));
  const isMaxScore = score >= 100;
  const pointsToNextScore = isMaxScore
    ? 0
    : Math.max(1, (score + 1) * POINTS_PER_CLUB_SCORE - safePoints);
  return {
    score,
    points: safePoints,
    pointsToNextScore,
    scorePercent: score,
    isMaxScore,
  };
}

export function evaluateUnlockedAchievements(params: {
  completedTaskIds: string[];
  totalListenSeconds: number;
  streakDays: number;
  quizPoints: number;
  reviewsCount: number;
  suggestionsCount: number;
  xpScore: number;
  wheelSpins?: number;
  battlesVoted?: number;
  top10SharedCount?: number;
  existingIds?: string[];
}): string[] {
  const set = new Set<string>(params.existingIds || []);
  const tasks = new Set(params.completedTaskIds);

  if (tasks.has('listen_1m') || params.totalListenSeconds >= 60) set.add('ach_first_spin');
  if (tasks.has('listen_5m') || params.totalListenSeconds >= 300) set.add('ach_deep_rotation');
  if (tasks.has('spin_360')) set.add('ach_turntable_pro');
  if (tasks.has('post_chat')) set.add('ach_club_voice');
  if (tasks.has('leave_note')) set.add('ach_wall_writer');
  if (tasks.has('forum_topic')) set.add('ach_forum_founder');
  if (tasks.has('submit_suggestion') || params.suggestionsCount >= 1) set.add('ach_idea_architect');
  if (tasks.has('submit_review') || params.reviewsCount >= 1) set.add('ach_verified_critic');
  if (tasks.has('trivia_100') || params.quizPoints >= 100) set.add('ach_trivia_scholar');
  if (tasks.has('spin_wheel') || (params.wheelSpins || 0) >= 1) set.add('ach_wheel_explorer');
  if (tasks.has('vote_battle') || (params.battlesVoted || 0) >= 1) set.add('ach_battle_judge');
  if (tasks.has('share_top10') || (params.top10SharedCount || 0) >= 1) set.add('ach_top10_curator');

  const levelInfo = computeLevelInfo(params.xpScore);
  if (params.streakDays >= 3 || levelInfo.level >= 3 || set.size >= 5) {
    set.add('ach_streak_keeper');
  }

  return Array.from(set).slice(0, 25);
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 30);
  return `@${cleaned || 'listener'}`;
}

export function loadLocalListenerProfile(): ListenerProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LISTENER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ListenerProfile;
    if (!parsed || !parsed.profileId || !parsed.displayName) return null;
    const starterPoints =
      typeof parsed.clubPoints === 'number'
        ? parsed.clubPoints
        : Math.max(150, Math.round((parsed.xpScore || 0) * 1.25));
    return {
      ...parsed,
      city: parsed.city ?? '',
      socialHandle: parsed.socialHandle ?? '',
      quizPoints: parsed.quizPoints ?? 0,
      reviewsCount: parsed.reviewsCount ?? 0,
      suggestionsCount: parsed.suggestionsCount ?? 0,
      unlockedAchievementIds: parsed.unlockedAchievementIds ?? [],
      clubPoints: starterPoints,
      pointsSpent: parsed.pointsSpent ?? 0,
      completedQuestIds: parsed.completedQuestIds ?? [],
      redeemedRewardIds: parsed.redeemedRewardIds ?? [],
      wheelSpins: parsed.wheelSpins ?? 0,
      battlesVoted: parsed.battlesVoted ?? 0,
      top10SharedCount: parsed.top10SharedCount ?? 0,
      top10TrackIds: parsed.top10TrackIds ?? [],
    };
  } catch {
    return null;
  }
}

export function loadMentionsSentCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(MENTIONS_SENT_STORAGE_KEY);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export function incrementMentionsSentCount(delta = 1): number {
  const next = loadMentionsSentCount() + Math.max(0, delta);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(MENTIONS_SENT_STORAGE_KEY, String(next));
    } catch {}
  }
  return next;
}

export function saveLocalListenerProfile(profile: ListenerProfile) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LISTENER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {}
}

export function loadTrackListenMap(): Record<
  string,
  { seconds: number; title: string; artist: string; genre: string }
> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(TRACK_TIME_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveTrackListenMap(
  map: Record<string, { seconds: number; title: string; artist: string; genre: string }>
) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TRACK_TIME_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function computeTopTrackFromMap(
  map: Record<string, { seconds: number; title: string; artist: string; genre: string }>
): { topTrackTitle?: string; topArtist?: string; topGenre?: string } {
  const entries = Object.values(map);
  if (entries.length === 0) return {};
  let best = entries[0];
  for (const item of entries) {
    if (item.seconds > best.seconds) best = item;
  }
  return {
    topTrackTitle: best.title.slice(0, 140),
    topArtist: best.artist.slice(0, 100),
    topGenre: best.genre.slice(0, 60),
  };
}

function loadStringArray(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStringArray(key: string, ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(ids.slice(-200)));
  } catch {}
}

export const loadUpvotedThreadIds = () => loadStringArray(UPVOTED_THREADS_STORAGE_KEY);
export const saveUpvotedThreadIds = (ids: string[]) =>
  saveStringArray(UPVOTED_THREADS_STORAGE_KEY, ids);

export const loadUpvotedSuggestionIds = () => loadStringArray(UPVOTED_SUGGESTIONS_STORAGE_KEY);
export const saveUpvotedSuggestionIds = (ids: string[]) =>
  saveStringArray(UPVOTED_SUGGESTIONS_STORAGE_KEY, ids);

export const loadAnsweredTriviaIds = () => loadStringArray(ANSWERED_TRIVIA_STORAGE_KEY);
export const saveAnsweredTriviaIds = (ids: string[]) =>
  saveStringArray(ANSWERED_TRIVIA_STORAGE_KEY, ids);

export const loadVotedBattleIds = () => loadStringArray(VOTED_BATTLES_STORAGE_KEY);
export const saveVotedBattleIds = (ids: string[]) =>
  saveStringArray(VOTED_BATTLES_STORAGE_KEY, ids);

export const loadLikedTop10Ids = () => loadStringArray(LIKED_TOP10_STORAGE_KEY);
export const saveLikedTop10Ids = (ids: string[]) =>
  saveStringArray(LIKED_TOP10_STORAGE_KEY, ids);

export function loadSongRatings(): SongRatingMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SONG_RATINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveSongRating(trackId: string, rating: number): SongRatingMap {
  const prev = loadSongRatings();
  const next: SongRatingMap = {
    ...prev,
    [trackId]: Math.max(1, Math.min(5, Math.round(rating))),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SONG_RATINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function createNewProfileId(): string {
  return `lp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchListenerProfileById(
  profileId: string
): Promise<ListenerProfile | null> {
  const cleanId = profileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return null;
  try {
    const snap = await getDoc(doc(db, 'listener_profiles', cleanId));
    if (!snap.exists()) return null;
    const data = snap.data() as ListenerProfile;
    return {
      ...data,
      profileId: data.profileId || snap.id,
      dailyActivityMap: sanitizeDailyActivityMap(data.dailyActivityMap),
      dailyFitcheckLog: sanitizeDailyFitcheckLog(data.dailyFitcheckLog),
    };
  } catch {
    return null;
  }
}

export async function fetchListenerProfileByHandle(
  rawHandle: string
): Promise<ListenerProfile | null> {
  const cleanedSlug = rawHandle
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 30);
  if (!cleanedSlug) return null;
  const normalizedLower = cleanedSlug.toLowerCase();
  const exactHandle = `@${cleanedSlug}`;

  try {
    const exactQuery = query(
      collection(db, 'listener_profiles'),
      where('handle', '==', exactHandle),
      limit(1)
    );
    const exactSnap = await getDocs(exactQuery);
    if (!exactSnap.empty) {
      const d = exactSnap.docs[0];
      const data = d.data() as ListenerProfile;
      return {
        ...data,
        profileId: data.profileId || d.id,
        dailyActivityMap: sanitizeDailyActivityMap(data.dailyActivityMap),
        dailyFitcheckLog: sanitizeDailyFitcheckLog(data.dailyFitcheckLog),
      };
    }

    // Case-insensitive fallback scan across recent/top profiles
    const fallbackQuery = query(collection(db, 'listener_profiles'), limit(80));
    const fallbackSnap = await getDocs(fallbackQuery);
    for (const d of fallbackSnap.docs) {
      const data = d.data() as ListenerProfile;
      const docSlug = (data.handle || '').replace(/^@+/, '').trim().toLowerCase();
      if (docSlug && docSlug === normalizedLower) {
        return {
          ...data,
          profileId: data.profileId || d.id,
          dailyActivityMap: sanitizeDailyActivityMap(data.dailyActivityMap),
          dailyFitcheckLog: sanitizeDailyFitcheckLog(data.dailyFitcheckLog),
        };
      }
    }
    return null;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.LIST, 'listener_profiles');
    } catch {}
    return null;
  }
}

export async function upsertListenerProfileInFirestore(profile: ListenerProfile): Promise<void> {
  const mergedActivity = mergeDailyActivityMaps(
    loadDailyActivityMap(),
    profile.dailyActivityMap
  );
  const mergedFitcheckLog = mergeDailyFitcheckLogs(
    loadLocalDailyFitcheckLog(),
    profile.dailyFitcheckLog
  );
  const fitcheckStats = computeDailyFitcheckStats(mergedFitcheckLog);
  const payload = {
    profileId: profile.profileId.slice(0, 64),
    handle: profile.handle.slice(0, 32),
    displayName: profile.displayName.slice(0, 50),
    avatarTone: profile.avatarTone,
    avatarDataUrl: (profile.avatarDataUrl || '').slice(0, 95000),
    tagline: (profile.tagline || '').slice(0, 120),
    city: (profile.city || '').slice(0, 60),
    socialHandle: (profile.socialHandle || '').slice(0, 32),
    totalListenSeconds: Math.max(0, Math.min(50000000, Math.round(profile.totalListenSeconds))),
    tracksPlayed: Math.max(0, Math.min(1000000, Math.round(profile.tracksPlayed))),
    topTrackTitle: (profile.topTrackTitle || '').slice(0, 140),
    topArtist: (profile.topArtist || '').slice(0, 100),
    topGenre: (profile.topGenre || '').slice(0, 60),
    streakDays: Math.max(1, Math.min(3650, Math.round(profile.streakDays))),
    lastActiveDay: profile.lastActiveDay.slice(0, 12),
    winsCount: Number.isFinite(profile.winsCount) ? Math.max(0, Math.round(profile.winsCount)) : 0,
    completedTaskIds: profile.completedTaskIds.slice(0, 25),
    unlockedAchievementIds: (profile.unlockedAchievementIds || []).slice(0, 25),
    quizPoints: Number.isFinite(profile.quizPoints || 0)
      ? Math.max(0, Math.round(profile.quizPoints || 0))
      : 0,
    reviewsCount: Math.max(0, Math.min(100000, Math.round(profile.reviewsCount || 0))),
    suggestionsCount: Math.max(0, Math.min(100000, Math.round(profile.suggestionsCount || 0))),
    clubPoints: Number.isFinite(profile.clubPoints ?? 0)
      ? Math.max(0, Math.round(profile.clubPoints ?? 0))
      : 0,
    pointsSpent: Number.isFinite(profile.pointsSpent ?? 0)
      ? Math.max(0, Math.round(profile.pointsSpent ?? 0))
      : 0,
    completedQuestIds: (profile.completedQuestIds || []).slice(0, 25),
    redeemedRewardIds: (profile.redeemedRewardIds || []).slice(0, 30),
    wheelSpins: Math.max(0, Math.min(100000, Math.round(profile.wheelSpins || 0))),
    battlesVoted: Math.max(0, Math.min(100000, Math.round(profile.battlesVoted || 0))),
    top10SharedCount: Math.max(0, Math.min(100000, Math.round(profile.top10SharedCount || 0))),
    top10TrackIds: (profile.top10TrackIds || []).slice(0, 10).map((id) => id.slice(0, 48)),
    dailyActivityMap: mergedActivity,
    talentHeadline: (profile.talentHeadline || '').trim().slice(0, 90),
    primaryTalent: normalizeTalentCategory(profile.primaryTalent),
    secondaryTalent: normalizeTalentCategory(profile.secondaryTalent),
    skills: sanitizeSkillsList(profile.skills),
    availableForHire: Boolean(profile.availableForHire),
    rateLabel: (profile.rateLabel || '').trim().slice(0, 50),
    preferredSplitPct: Number.isFinite(profile.preferredSplitPct || 0)
      ? Math.max(0, Math.min(95, Math.round(profile.preferredSplitPct || 0)))
      : 0,
    socialLinks: sanitizeSocialLinks(profile.socialLinks),
    completedBookingsCount: Math.max(0, Math.min(100000, Math.round(profile.completedBookingsCount || 0))),
    marketplaceValueGenerated: Math.max(0, Math.min(100000000, Math.round(profile.marketplaceValueGenerated || 0))),
    referralCode: (profile.referralCode || '').trim().slice(0, 24),
    referredBy: (profile.referredBy || '').trim().slice(0, 32),
    referralCount: Math.max(0, Math.min(100000, Math.round(profile.referralCount || 0))),
    profileCouponClaimed: Boolean(profile.profileCouponClaimed),
    fitcheckGpa:
      fitcheckStats.totalDays > 0
        ? fitcheckStats.gpa
        : typeof profile.fitcheckGpa === 'number' && Number.isFinite(profile.fitcheckGpa)
        ? Number(Math.max(0, Math.min(4, profile.fitcheckGpa)).toFixed(2))
        : 0,
    fitcheckStreak: Math.max(0, Math.min(3650, Math.round(fitcheckStats.streakDays))),
    fitcheckTotalDays: Math.max(0, Math.min(3650, Math.round(fitcheckStats.totalDays))),
    fitcheckLastDate: fitcheckStats.lastDate.slice(0, 12),
    dailyFitcheckLog: mergedFitcheckLog,
    xpScore: Number.isFinite(profile.xpScore) ? Math.max(0, Math.round(profile.xpScore)) : 0,
    createdAt: profile.createdAt.slice(0, 40),
    updatedAt: new Date().toISOString().slice(0, 40),
  };

  const ownerUid = await ensureGuestAuth();
  if (!ownerUid) return; // can't prove ownership; skip cloud sync (local profile still works)

  try {
    await setDoc(
      doc(db, 'listener_profiles', payload.profileId),
      { ...payload, ownerUid },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `listener_profiles/${payload.profileId}`);
  }
}

export function subscribeLeaderboard(
  onData: (profiles: ListenerProfile[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'listener_profiles'), orderBy('xpScore', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ListenerProfile[] = snapshot.docs.map((d) => {
        const data = d.data() as ListenerProfile;
        return {
          ...data,
          profileId: data.profileId || d.id,
          city: data.city ?? '',
          socialHandle: data.socialHandle ?? '',
          quizPoints: data.quizPoints ?? 0,
          reviewsCount: data.reviewsCount ?? 0,
          suggestionsCount: data.suggestionsCount ?? 0,
          unlockedAchievementIds: data.unlockedAchievementIds ?? [],
          clubPoints: data.clubPoints ?? Math.round((data.xpScore || 0) * 1.25),
          pointsSpent: data.pointsSpent ?? 0,
          completedQuestIds: data.completedQuestIds ?? [],
          redeemedRewardIds: data.redeemedRewardIds ?? [],
          wheelSpins: data.wheelSpins ?? 0,
          battlesVoted: data.battlesVoted ?? 0,
          top10SharedCount: data.top10SharedCount ?? 0,
          top10TrackIds: data.top10TrackIds ?? [],
          dailyActivityMap: sanitizeDailyActivityMap(data.dailyActivityMap),
          talentHeadline: data.talentHeadline ?? '',
          primaryTalent: normalizeTalentCategory(data.primaryTalent),
          secondaryTalent: normalizeTalentCategory(data.secondaryTalent),
          skills: Array.isArray(data.skills) ? data.skills : [],
          availableForHire: Boolean(data.availableForHire),
          rateLabel: data.rateLabel ?? '',
          preferredSplitPct:
            typeof data.preferredSplitPct === 'number' && Number.isFinite(data.preferredSplitPct)
              ? Math.max(0, Math.min(95, Math.round(data.preferredSplitPct)))
              : 0,
          socialLinks: sanitizeSocialLinks(data.socialLinks),
          completedBookingsCount: data.completedBookingsCount ?? 0,
          marketplaceValueGenerated: data.marketplaceValueGenerated ?? 0,
          referralCode: data.referralCode ?? '',
          referredBy: data.referredBy ?? '',
          referralCount: data.referralCount ?? 0,
          profileCouponClaimed: Boolean(data.profileCouponClaimed),
          fitcheckGpa:
            typeof data.fitcheckGpa === 'number' && Number.isFinite(data.fitcheckGpa)
              ? Number(Math.max(0, Math.min(4, data.fitcheckGpa)).toFixed(2))
              : 0,
          fitcheckStreak: typeof data.fitcheckStreak === 'number' ? Math.max(0, Math.round(data.fitcheckStreak)) : 0,
          fitcheckTotalDays: typeof data.fitcheckTotalDays === 'number' ? Math.max(0, Math.round(data.fitcheckTotalDays)) : 0,
          fitcheckLastDate: typeof data.fitcheckLastDate === 'string' ? data.fitcheckLastDate.slice(0, 12) : '',
          dailyFitcheckLog: sanitizeDailyFitcheckLog(data.dailyFitcheckLog),
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'listener_profiles');
      } catch {}
    }
  );
}

/**
 * True number of ranked profiles. The leaderboard list itself stays capped
 * (top 40 by XP for display), so counting that list undercounts everyone
 * below the cap — ask Firestore for the aggregate instead. Null on failure
 * so callers can fall back to the list length.
 */
export async function fetchLeaderboardTotalCount(): Promise<number | null> {
  try {
    const snap = await getCountFromServer(collection(db, 'listener_profiles'));
    return snap.data().count;
  } catch {
    return null;
  }
}

export function subscribeCommunityChat(
  onData: (messages: CommunityChatMessage[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'community_chat'), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CommunityChatMessage[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CommunityChatMessage, 'id'>),
        }))
        .reverse();
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'community_chat');
      } catch {}
    }
  );
}

export async function postCommunityChatMessage(params: {
  profile: ListenerProfile;
  content: string;
  replyToName?: string;
}): Promise<void> {
  const msgId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload: Record<string, unknown> = {
    profileId: params.profile.profileId.slice(0, 64),
    authorName: params.profile.displayName.slice(0, 50),
    authorHandle: params.profile.handle.slice(0, 32),
    avatarTone: params.profile.avatarTone,
    streakDays: Math.max(1, Math.round(params.profile.streakDays)),
    winsCount: Math.max(0, Math.round(params.profile.winsCount)),
    content: params.content.trim().slice(0, 500),
    createdAt: new Date().toISOString().slice(0, 40),
  };
  if (params.replyToName && params.replyToName.trim()) {
    payload.replyToName = params.replyToName.trim().slice(0, 50);
  }
  try {
    await setDoc(doc(db, 'community_chat', msgId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `community_chat/${msgId}`);
  }
}

export const loadUnlockedPrivateGroupIds = (): string[] =>
  loadStringArray(UNLOCKED_PRIVATE_GROUPS_KEY);

export const saveUnlockedPrivateGroupIds = (ids: string[]) =>
  saveStringArray(UNLOCKED_PRIVATE_GROUPS_KEY, ids);

export function normalizeGroupHandle(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase();
  return cleaned ? `@${cleaned.slice(0, 30)}` : '';
}

function generateGroupInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

/**
 * Resolve invited @handles to account uids via their public listener
 * profiles, so private-room membership is uid-bound (handles prove nothing).
 * Unresolvable handles stay listed but cannot read a private room until the
 * owner re-invites them once their profile exists.
 */
async function resolveHandleUids(handles: string[]): Promise<string[]> {
  const variants: string[] = [];
  for (const h of handles.slice(0, 20)) {
    const bare = h.replace(/^@+/, '');
    variants.push(`@${bare}`, bare);
  }
  const uids = new Set<string>();
  for (let i = 0; i < variants.length; i += 20) {
    try {
      const snap = await getDocs(
        query(
          collection(db, 'listener_profiles'),
          where('handle', 'in', variants.slice(i, i + 20)),
          limit(20)
        )
      );
      snap.docs.forEach((d) => {
        const uid = (d.data() as { ownerUid?: string }).ownerUid;
        if (uid) uids.add(uid);
      });
    } catch {
      // Best effort: unresolved invitees simply get no uid membership yet.
    }
  }
  return Array.from(uids);
}

export function subscribeCreatorGroupChats(
  onData: (rooms: CreatorGroupChat[]) => void,
  onError?: (err: unknown) => void
) {
  // Rules are not filters: a single list-all query would be denied once any
  // private room exists. Subscribe to public rooms, rooms I'm a uid-member
  // of, and rooms I own, then merge.
  const buckets: Record<string, CreatorGroupChat[]> = { pub: [], mine: [], owned: [] };
  const unsubs: Array<() => void> = [];
  let cancelled = false;
  const emit = () => {
    const byId = new Map<string, CreatorGroupChat>();
    for (const list of Object.values(buckets)) {
      for (const room of list) byId.set(room.roomId, room);
    }
    onData(
      Array.from(byId.values())
        .sort((x, y) => (y.lastMessageAt || '').localeCompare(x.lastMessageAt || ''))
        .slice(0, 50)
    );
  };
  const attach = (key: string, q: ReturnType<typeof query>) => {
    unsubs.push(
      onSnapshot(
        q,
        (snapshot) => {
          buckets[key] = snapshot.docs.map((d) => ({
            roomId: d.id,
            ...(d.data() as Omit<CreatorGroupChat, 'roomId'>),
          }));
          emit();
        },
        (error) => {
          if (onError) onError(error);
          try {
            handleFirestoreError(error, OperationType.LIST, 'creator_group_chats');
          } catch {}
        }
      )
    );
  };
  attach(
    'pub',
    query(collection(db, 'creator_group_chats'), where('visibility', '==', 'public'), limit(50))
  );
  ensureGuestAuth().then((uid) => {
    if (cancelled || !uid) return;
    attach(
      'mine',
      query(
        collection(db, 'creator_group_chats'),
        where('memberUids', 'array-contains', uid),
        limit(50)
      )
    );
    attach(
      'owned',
      query(collection(db, 'creator_group_chats'), where('ownerUid', '==', uid), limit(50))
    );
  });
  return () => {
    cancelled = true;
    unsubs.forEach((u) => u());
  };
}

export async function createCreatorGroupChat(params: {
  profile: ListenerProfile;
  name: string;
  description?: string;
  visibility: GroupChatVisibility;
  category: GroupChatCategory;
  invitedHandles?: string[];
  invitedUids?: string[];
}): Promise<CreatorGroupChat> {
  const roomId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const creatorHandle =
    normalizeGroupHandle(params.profile.handle) ||
    `@${params.profile.displayName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'creator'}`;

  const memberSet = new Set<string>([creatorHandle]);
  for (const h of params.invitedHandles || []) {
    const normalized = normalizeGroupHandle(h);
    if (normalized && memberSet.size < 50) {
      memberSet.add(normalized);
    }
  }
  const memberHandles = Array.from(memberSet);

  const ownerUid = await ensureGuestAuth();
  if (!ownerUid) {
    throw new Error('Sign-in unavailable — group chats need an account.');
  }
  const inviteCode = params.visibility === 'private' ? generateGroupInviteCode() : undefined;
  const invitedUids = await resolveHandleUids(
    memberHandles.filter((h) => h !== creatorHandle)
  );
  const memberUids = Array.from(
    new Set([ownerUid, ...(params.invitedUids || []), ...invitedUids])
  ).slice(0, 50);

  const payload: Record<string, unknown> = {
    roomId,
    name: params.name.trim().slice(0, 60),
    visibility: params.visibility,
    category: params.category,
    creatorProfileId: params.profile.profileId.slice(0, 64),
    creatorName: params.profile.displayName.slice(0, 50),
    creatorHandle,
    creatorAvatarTone: params.profile.avatarTone,
    ownerUid,
    memberHandles,
    memberUids,
    memberCount: memberHandles.length,
    lastMessageAt: nowIso,
    createdAt: nowIso,
  };
  if (params.description && params.description.trim()) {
    payload.description = params.description.trim().slice(0, 200);
  }
  if (inviteCode) {
    payload.inviteCode = inviteCode;
  }

  try {
    await setDoc(doc(db, 'creator_group_chats', roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `creator_group_chats/${roomId}`);
  }

  return payload as unknown as CreatorGroupChat;
}

export async function addMembersToCreatorGroupChat(
  room: CreatorGroupChat,
  handlesToAdd: string[]
): Promise<string[]> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign-in unavailable — group chats need an account.');
  const existing = (room.memberHandles || []).map(normalizeGroupHandle).filter(Boolean);
  const set = new Set<string>(existing);
  let added = 0;
  for (const raw of handlesToAdd) {
    const norm = normalizeGroupHandle(raw);
    if (norm && !set.has(norm) && set.size < 50 && added < 10) {
      set.add(norm);
      added += 1;
    }
  }
  const nextHandles = Array.from(set);
  const resolved = await resolveHandleUids(handlesToAdd.map(normalizeGroupHandle).filter(Boolean));
  const nextUids = Array.from(
    new Set([...(room.memberUids || []), uid, ...resolved])
  ).slice(0, 50);
  const uidsChanged =
    nextUids.length !== (room.memberUids || []).length ||
    nextUids.some((u) => !(room.memberUids || []).includes(u));
  if (nextHandles.length === existing.length && !uidsChanged) return nextHandles;

  try {
    await updateDoc(doc(db, 'creator_group_chats', room.roomId), {
      memberHandles: nextHandles,
      memberUids: nextUids,
      memberCount: nextHandles.length,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `creator_group_chats/${room.roomId}`);
  }
  return nextHandles;
}

export function subscribeGroupChatMessages(
  roomId: string,
  onData: (messages: CommunityChatMessage[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'creator_group_chats', roomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CommunityChatMessage[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CommunityChatMessage, 'id'>),
        }))
        .reverse();
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `creator_group_chats/${roomId}/messages`
        );
      } catch {}
    }
  );
}

export async function postGroupChatMessage(params: {
  roomId: string;
  profile: ListenerProfile;
  content: string;
  replyToName?: string;
}): Promise<void> {
  await ensureGuestAuth();
  const msgId = `gmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const cleanContent = params.content.trim().slice(0, 500);
  const payload: Record<string, unknown> = {
    profileId: params.profile.profileId.slice(0, 64),
    authorName: params.profile.displayName.slice(0, 50),
    authorHandle: params.profile.handle.slice(0, 32),
    avatarTone: params.profile.avatarTone,
    streakDays: Math.max(1, Math.round(params.profile.streakDays)),
    winsCount: Math.max(0, Math.round(params.profile.winsCount)),
    content: cleanContent,
    createdAt: nowIso,
  };
  if (params.replyToName && params.replyToName.trim()) {
    payload.replyToName = params.replyToName.trim().slice(0, 50);
  }
  try {
    await setDoc(doc(db, 'creator_group_chats', params.roomId, 'messages', msgId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `creator_group_chats/${params.roomId}/messages/${msgId}`
    );
  }
  try {
    const preview = `${params.profile.displayName.slice(0, 24)}: ${cleanContent}`.slice(0, 140);
    await updateDoc(doc(db, 'creator_group_chats', params.roomId), {
      lastMessagePreview: preview,
      lastMessageAt: nowIso,
    });
  } catch {
    // Non-blocking preview update
  }
}

export function subscribeWallNotes(
  onData: (notes: WallNote[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'wall_notes'), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: WallNote[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WallNote, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'wall_notes');
      } catch {}
    }
  );
}

export async function postWallNote(params: {
  profile: ListenerProfile;
  noteTone: ToyTone;
  note: string;
  trackTag?: string;
  pinType?: WallPinType;
  mediaUrl?: string;
  taggedHandles?: string[];
  authorRole?: 'creator' | 'brand';
  isBrandedContent?: boolean;
  brandPartnerName?: string;
}): Promise<void> {
  const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload: Record<string, unknown> = {
    profileId: params.profile.profileId.slice(0, 64),
    authorName: params.profile.displayName.slice(0, 50),
    authorHandle: params.profile.handle.slice(0, 32),
    noteTone: params.noteTone,
    note: params.note.trim().slice(0, 280),
    pinType: params.pinType || 'note',
    createdAt: new Date().toISOString().slice(0, 40),
  };
  if (params.trackTag && params.trackTag.trim()) {
    payload.trackTag = params.trackTag.trim().slice(0, 120);
  }
  if (params.mediaUrl && params.mediaUrl.trim()) {
    // https-only: a javascript:/data: link must never reach the wall.
    if (!isHttpsUrl(params.mediaUrl.trim())) {
      throw new Error('That link needs to be a full https:// link.');
    }
    payload.mediaUrl = params.mediaUrl.trim().slice(0, 300);
  }
  if (Array.isArray(params.taggedHandles) && params.taggedHandles.length > 0) {
    const cleanTags = Array.from(
      new Set(
        params.taggedHandles
          .map((raw) => {
            const slug = raw
              .trim()
              .replace(/^@+/, '')
              .replace(/[^a-zA-Z0-9._-]/g, '')
              .slice(0, 30);
            return slug ? `@${slug}` : '';
          })
          .filter((h) => h.length >= 2 && h.length <= 32)
      )
    ).slice(0, 10);
    if (cleanTags.length > 0) {
      payload.taggedHandles = cleanTags;
    }
  }
  if (params.authorRole === 'brand' || params.authorRole === 'creator') {
    payload.authorRole = params.authorRole;
  }
  if (typeof params.isBrandedContent === 'boolean') {
    payload.isBrandedContent = params.isBrandedContent;
  }
  if (params.isBrandedContent && params.brandPartnerName && params.brandPartnerName.trim()) {
    payload.brandPartnerName = params.brandPartnerName.trim().slice(0, 60);
  }
  try {
    await setDoc(doc(db, 'wall_notes', noteId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wall_notes/${noteId}`);
  }
}

export function subscribeForumThreads(
  onData: (threads: ForumThread[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'forum_threads'), orderBy('lastActivityAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ForumThread[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ForumThread, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'forum_threads');
      } catch {}
    }
  );
}

export async function createForumThread(params: {
  profile: ListenerProfile;
  category: ForumCategory;
  title: string;
  body: string;
}): Promise<string> {
  const threadId = `th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  try {
    await setDoc(doc(db, 'forum_threads', threadId), {
      profileId: params.profile.profileId.slice(0, 64),
      authorName: params.profile.displayName.slice(0, 50),
      authorHandle: params.profile.handle.slice(0, 32),
      avatarTone: params.profile.avatarTone,
      category: params.category,
      title: params.title.trim().slice(0, 120),
      body: params.body.trim().slice(0, 1200),
      upvotes: 1,
      replyCount: 0,
      createdAt: nowIso,
      lastActivityAt: nowIso,
    });
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `forum_threads/${threadId}`);
  }
}

export async function upvoteForumThread(threadId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'forum_threads', threadId), {
      upvotes: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `forum_threads/${threadId}`);
  }
}

export function subscribeForumReplies(
  threadId: string,
  onData: (replies: ForumReply[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'forum_threads', threadId, 'replies'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ForumReply[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ForumReply, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, `forum_threads/${threadId}/replies`);
      } catch {}
    }
  );
}

export async function postForumReply(params: {
  threadId: string;
  profile: ListenerProfile;
  body: string;
}): Promise<void> {
  const replyId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const batch = writeBatch(db);
  batch.set(doc(db, 'forum_threads', params.threadId, 'replies', replyId), {
    profileId: params.profile.profileId.slice(0, 64),
    authorName: params.profile.displayName.slice(0, 50),
    authorHandle: params.profile.handle.slice(0, 32),
    avatarTone: params.profile.avatarTone,
    body: params.body.trim().slice(0, 600),
    createdAt: nowIso,
  });
  batch.update(doc(db, 'forum_threads', params.threadId), {
    replyCount: increment(1),
    lastActivityAt: nowIso,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `forum_threads/${params.threadId}/replies/${replyId}`
    );
  }
}

export function subscribeCommunitySuggestions(
  onData: (suggestions: CommunitySuggestion[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'community_suggestions'),
    orderBy('upvotes', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CommunitySuggestion[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CommunitySuggestion, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'community_suggestions');
      } catch {}
    }
  );
}

export async function createCommunitySuggestion(params: {
  profile: ListenerProfile;
  category: SuggestionCategory;
  title: string;
  details: string;
}): Promise<void> {
  const suggestionId = `sug_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  try {
    await setDoc(doc(db, 'community_suggestions', suggestionId), {
      profileId: params.profile.profileId.slice(0, 64),
      authorName: params.profile.displayName.slice(0, 50),
      authorHandle: params.profile.handle.slice(0, 32),
      avatarTone: params.profile.avatarTone,
      category: params.category,
      title: params.title.trim().slice(0, 120),
      details: params.details.trim().slice(0, 800),
      status: 'Open',
      upvotes: 1,
      createdAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `community_suggestions/${suggestionId}`);
  }
}

export async function upvoteCommunitySuggestion(suggestionId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'community_suggestions', suggestionId), {
      upvotes: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `community_suggestions/${suggestionId}`);
  }
}

export function subscribeListenerReviews(
  onData: (reviews: ListenerReview[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'listener_reviews'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ListenerReview[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ListenerReview, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'listener_reviews');
      } catch {}
    }
  );
}

/* ==========================================================================
   @-MENTIONS EXTRACTION & REAL-TIME FIRESTORE NOTIFICATIONS
   ========================================================================== */

export function normalizeHandleLower(handle: string): string {
  const cleaned = handle
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .toLowerCase()
    .slice(0, 30);
  return cleaned ? `@${cleaned}` : '';
}

export function extractMentionHandles(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/@[a-zA-Z0-9._-]{1,30}/g);
  if (!matches) return [];
  const unique = new Set<string>();
  for (const m of matches) {
    const normalized = normalizeHandleLower(m);
    if (normalized && normalized.length >= 2) {
      unique.add(normalized);
    }
    if (unique.size >= 10) break;
  }
  return Array.from(unique);
}

export async function dispatchMentionNotifications(params: {
  fromProfile: ListenerProfile;
  sourceType: MentionSourceType;
  text: string;
  explicitTargetHandle?: string;
}): Promise<void> {
  const extracted = extractMentionHandles(params.text);
  if (params.explicitTargetHandle) {
    const exp = normalizeHandleLower(params.explicitTargetHandle);
    if (exp && !extracted.includes(exp)) {
      extracted.push(exp);
    }
  }
  const senderLower = normalizeHandleLower(params.fromProfile.handle);
  const targets = extracted.filter((h) => h && h !== senderLower).slice(0, 10);
  if (targets.length === 0) return;

  const nowIso = new Date().toISOString().slice(0, 40);
  const cleanSnippet = params.text.trim().replace(/\s+/g, ' ').slice(0, 180) || 'Tagged you';
  const batch = writeBatch(db);

  for (const targetHandle of targets) {
    const notifId = `men_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    batch.set(doc(db, 'mention_notifications', notifId), {
      targetHandle: targetHandle.slice(0, 32),
      fromProfileId: params.fromProfile.profileId.slice(0, 64),
      fromName: params.fromProfile.displayName.slice(0, 50),
      fromHandle: params.fromProfile.handle.slice(0, 32),
      fromAvatarTone: params.fromProfile.avatarTone,
      sourceType: params.sourceType,
      snippet: cleanSnippet,
      isRead: false,
      createdAt: nowIso,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'mention_notifications');
  }
}

export function subscribeMentionNotifications(
  handle: string,
  onData: (notifications: MentionNotification[]) => void,
  onError?: (err: unknown) => void
) {
  const normalized = normalizeHandleLower(handle);
  if (!normalized) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'mention_notifications'),
    where('targetHandle', '==', normalized),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: MentionNotification[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MentionNotification, 'id'>),
        }))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'mention_notifications');
      } catch {}
    }
  );
}

export async function markMentionNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'mention_notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mention_notifications/${notificationId}`);
  }
}

export async function markAllMentionsRead(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of notificationIds.slice(0, 40)) {
    batch.update(doc(db, 'mention_notifications', id), { isRead: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'mention_notifications');
  }
}

/* ==========================================================================
   DAILY LISTENER ACTIVITY LOGGING & RECHARTS SERIES BUILDER
   ========================================================================== */

export type { StoredDailyActivityRecord };

export function sanitizeDailyActivityMap(
  raw?: Record<string, StoredDailyActivityRecord> | null
): Record<string, StoredDailyActivityRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const validKeys = Object.keys(raw)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort()
    .slice(-31);
  const out: Record<string, StoredDailyActivityRecord> = {};
  for (const key of validKeys) {
    const entry = raw[key];
    if (!entry || typeof entry !== 'object') continue;
    out[key] = {
      listenSeconds: Math.max(0, Math.min(86400, Math.round(Number(entry.listenSeconds) || 0))),
      tracksPlayed: Math.max(0, Math.min(10000, Math.round(Number(entry.tracksPlayed) || 0))),
      streakDay: Math.max(0, Math.min(3650, Math.round(Number(entry.streakDay) || 0))),
    };
  }
  return out;
}

export function mergeDailyActivityMaps(
  localMap?: Record<string, StoredDailyActivityRecord> | null,
  remoteMap?: Record<string, StoredDailyActivityRecord> | null
): Record<string, StoredDailyActivityRecord> {
  const cleanLocal = sanitizeDailyActivityMap(localMap);
  const cleanRemote = sanitizeDailyActivityMap(remoteMap);
  const mergedKeys = Array.from(
    new Set([...Object.keys(cleanLocal), ...Object.keys(cleanRemote)])
  )
    .sort()
    .slice(-31);

  const merged: Record<string, StoredDailyActivityRecord> = {};
  for (const key of mergedKeys) {
    const a = cleanLocal[key];
    const b = cleanRemote[key];
    merged[key] = {
      listenSeconds: Math.max(a?.listenSeconds || 0, b?.listenSeconds || 0),
      tracksPlayed: Math.max(a?.tracksPlayed || 0, b?.tracksPlayed || 0),
      streakDay: Math.max(a?.streakDay || 0, b?.streakDay || 0),
    };
  }
  return merged;
}

export function loadDailyActivityMap(): Record<string, StoredDailyActivityRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DAILY_ACTIVITY_STORAGE_KEY);
    return raw ? sanitizeDailyActivityMap(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function saveDailyActivityMap(map: Record<string, StoredDailyActivityRecord>) {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = sanitizeDailyActivityMap(map);
    localStorage.setItem(DAILY_ACTIVITY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {}
}

export function recordTodayListenActivity(
  secondsDelta: number,
  tracksDelta = 0,
  streakDays = 1
): void {
  const dayKey = getTodayDayKey();
  const map = loadDailyActivityMap();
  const prev = map[dayKey] || { listenSeconds: 0, tracksPlayed: 0, streakDay: streakDays };
  map[dayKey] = {
    listenSeconds: Math.max(0, prev.listenSeconds + secondsDelta),
    tracksPlayed: Math.max(0, prev.tracksPlayed + tracksDelta),
    streakDay: Math.max(prev.streakDay, streakDays),
  };
  saveDailyActivityMap(map);
}

function formatDayKeyOffset(
  daysAgo: number,
  baseDate: Date = new Date()
): { dateKey: string; label: string } {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const monthShort = d.toLocaleDateString('en-US', { month: 'short' });
  return {
    dateKey: `${y}-${m}-${day}`,
    label: daysAgo === 0 ? 'Today' : `${monthShort} ${d.getDate()}`,
  };
}

export function buildDailyActivitySeries(params: {
  days: 7 | 14 | 30;
  liveListenSeconds: number;
  streakDays: number;
  tracksPlayed: number;
  remoteActivityMap?: Record<string, StoredDailyActivityRecord>;
}): DailyActivityEntry[] {
  const map = mergeDailyActivityMaps(loadDailyActivityMap(), params.remoteActivityMap);
  const baseDate = new Date();
  const todayKey = formatDayKeyOffset(0, baseDate).dateKey;
  const safeStreak = Math.max(1, params.streakDays);

  const otherDaysRecordedSec = Object.entries(map).reduce((acc, [key, rec]) => {
    return key === todayKey ? acc : acc + (rec?.listenSeconds || 0);
  }, 0);

  const series: DailyActivityEntry[] = [];
  for (let offset = params.days - 1; offset >= 0; offset--) {
    const { dateKey, label } = formatDayKeyOffset(offset, baseDate);
    const isToday = offset === 0;
    const stored = map[dateKey];

    let daySeconds = stored?.listenSeconds || 0;
    if (isToday) {
      daySeconds = Math.max(
        daySeconds,
        Math.max(0, params.liveListenSeconds - otherDaysRecordedSec)
      );
    }

    let streakVal = stored?.streakDay || 0;
    if (offset < safeStreak) {
      streakVal = Math.max(streakVal, safeStreak - offset);
    }

    series.push({
      dateKey,
      label,
      listenSeconds: daySeconds,
      listenMinutes: Number((daySeconds / 60).toFixed(1)),
      tracksPlayed: isToday
        ? Math.max(stored?.tracksPlayed || 0, params.tracksPlayed)
        : stored?.tracksPlayed || 0,
      streakDay: streakVal,
      isToday,
    });
  }

  return series;
}

/* ==========================================================================
   HUD SITE VISITOR TICKER COUNTER & LIVE ACTIVE PRESENCE
   ========================================================================== */

export function getOrCreateVisitorSessionId(): string {
  if (typeof window === 'undefined') return `sess_${Date.now().toString(36)}`;
  try {
    const existing = sessionStorage.getItem(VISITOR_SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
    const created = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(VISITOR_SESSION_ID_KEY, created);
    return created;
  } catch {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

function isTransientOfflineError(error: unknown): boolean {
  if (!error) return false;
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code || '') : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('Failed to get document because the client is offline') ||
    msg.includes('Could not reach Cloud Firestore backend')
  );
}

export async function recordSiteVisitOnce(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  let isReturningVisitor = false;
  try {
    if (sessionStorage.getItem(VISIT_COUNTED_KEY) === '1') return;
    sessionStorage.setItem(VISIT_COUNTED_KEY, '1');
    isReturningVisitor = localStorage.getItem(RETURNING_VISITOR_KEY) === '1';
    localStorage.setItem(RETURNING_VISITOR_KEY, '1');
  } catch {}

  const statsRef = doc(db, 'site_stats', 'global');
  const todayKey = getTodayDayKey();
  const dailyRef = doc(db, 'site_stats', `daily_${todayKey}`);
  const nowIso = new Date().toISOString().slice(0, 40);

  try {
    await setDoc(
      statsRef,
      {
        totalVisits: increment(1),
        updatedAt: nowIso,
      },
      { merge: true }
    );
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'site_stats/global');
      } catch {}
    }
  }

  try {
    await setDoc(
      dailyRef,
      {
        dateKey: todayKey,
        totalVisits: increment(1),
        newVisits: increment(isReturningVisitor ? 0 : 1),
        returningVisits: increment(isReturningVisitor ? 1 : 0),
        clubExplorers: increment(0),
        updatedAt: nowIso,
      },
      { merge: true }
    );
  } catch (error) {
    if (!isTransientOfflineError(error)) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `site_stats/daily_${todayKey}`);
      } catch {}
    }
  }
}

export async function recordClubExplorerVisit(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    if (sessionStorage.getItem(CLUB_EXPLORER_COUNTED_KEY) === '1') return;
    sessionStorage.setItem(CLUB_EXPLORER_COUNTED_KEY, '1');
  } catch {}

  const todayKey = getTodayDayKey();
  const dailyRef = doc(db, 'site_stats', `daily_${todayKey}`);
  const nowIso = new Date().toISOString().slice(0, 40);
  try {
    await setDoc(
      dailyRef,
      {
        dateKey: todayKey,
        totalVisits: increment(0),
        newVisits: increment(0),
        returningVisits: increment(0),
        clubExplorers: increment(1),
        updatedAt: nowIso,
      },
      { merge: true }
    );
  } catch {}
}

export async function fetchDailySiteStatsHistory(daysCount = 30): Promise<DailySiteVisitPoint[]> {
  const baseDate = new Date();
  const dayOffsets = Array.from({ length: daysCount }, (_, i) => daysCount - 1 - i);
  const results = await Promise.all(
    dayOffsets.map(async (offset) => {
      const { dateKey, label } = formatDayKeyOffset(offset, baseDate);
      try {
        const snap = await getDoc(doc(db, 'site_stats', `daily_${dateKey}`));
        if (snap.exists()) {
          const data = snap.data() as Partial<DailySiteVisitPoint>;
          return {
            dateKey,
            label,
            totalVisits: Number(data.totalVisits || 0),
            newVisits: Number(data.newVisits || 0),
            returningVisits: Number(data.returningVisits || 0),
            clubExplorers: Number(data.clubExplorers || 0),
            updatedAt: data.updatedAt,
          };
        }
      } catch {}
      return {
        dateKey,
        label,
        totalVisits: 0,
        newVisits: 0,
        returningVisits: 0,
        clubExplorers: 0,
      };
    })
  );
  return results;
}

export function subscribeTodayDailySiteStats(onData: (point: DailySiteVisitPoint) => void) {
  const todayKey = getTodayDayKey();
  return onSnapshot(
    doc(db, 'site_stats', `daily_${todayKey}`),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<DailySiteVisitPoint>;
        onData({
          dateKey: todayKey,
          label: 'Today',
          totalVisits: Number(data.totalVisits || 0),
          newVisits: Number(data.newVisits || 0),
          returningVisits: Number(data.returningVisits || 0),
          clubExplorers: Number(data.clubExplorers || 0),
          updatedAt: data.updatedAt,
        });
      }
    },
    () => {}
  );
}

export function aggregateVisitChartData(
  dailyPoints: DailySiteVisitPoint[],
  granularity: VisitGranularity
): DailySiteVisitPoint[] {
  if (granularity === 'daily') {
    return dailyPoints.slice(-14);
  }
  if (granularity === 'weekly') {
    const buckets: DailySiteVisitPoint[] = [];
    for (let i = 0; i < dailyPoints.length; i += 7) {
      const chunk = dailyPoints.slice(i, i + 7);
      if (chunk.length === 0) continue;
      buckets.push({
        dateKey: chunk[0].dateKey,
        label: chunk.length > 1 ? `${chunk[0].label}–${chunk[chunk.length - 1].label}` : chunk[0].label,
        totalVisits: chunk.reduce((acc, p) => acc + p.totalVisits, 0),
        newVisits: chunk.reduce((acc, p) => acc + p.newVisits, 0),
        returningVisits: chunk.reduce((acc, p) => acc + p.returningVisits, 0),
        clubExplorers: chunk.reduce((acc, p) => acc + p.clubExplorers, 0),
      });
    }
    return buckets;
  }
  const byMonth = new Map<string, DailySiteVisitPoint>();
  for (const pt of dailyPoints) {
    const monthKey = pt.dateKey.slice(0, 7);
    const parsed = new Date(`${monthKey}-01T12:00:00`);
    const monthLabel = Number.isNaN(parsed.getTime())
      ? monthKey
      : parsed.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const prev = byMonth.get(monthKey) || {
      dateKey: monthKey,
      label: monthLabel,
      totalVisits: 0,
      newVisits: 0,
      returningVisits: 0,
      clubExplorers: 0,
    };
    prev.totalVisits += pt.totalVisits;
    prev.newVisits += pt.newVisits;
    prev.returningVisits += pt.returningVisits;
    prev.clubExplorers += pt.clubExplorers;
    byMonth.set(monthKey, prev);
  }
  return Array.from(byMonth.values());
}

export function subscribeSiteVisitStats(
  onData: (totalVisits: number) => void,
  onError?: (err: unknown) => void
) {
  const statsRef = doc(db, 'site_stats', 'global');
  return onSnapshot(
    statsRef,
    (snap) => {
      if (snap.exists()) {
        const val = snap.data()?.totalVisits;
        onData(typeof val === 'number' && val >= 0 ? val : 1);
      } else {
        onData(1);
      }
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.GET, 'site_stats/global');
      } catch {}
    }
  );
}

export async function upsertActivePresence(params: {
  sessionId: string;
  handle?: string;
  activeView?: string;
}): Promise<void> {
  const cleanId = params.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return;
  const payload: Record<string, unknown> = {
    sessionId: cleanId,
    lastSeenMs: Date.now(),
    updatedAt: new Date().toISOString().slice(0, 40),
  };
  if (params.handle) {
    payload.handle = params.handle.slice(0, 32);
  }
  if (params.activeView) {
    payload.activeView = params.activeView.slice(0, 40);
  }
  const ownerUid = await ensureGuestAuth();
  if (!ownerUid) return;
  payload.ownerUid = ownerUid;
  try {
    await setDoc(doc(db, 'active_presence', cleanId), payload, { merge: true });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, `active_presence/${cleanId}`);
    } catch {}
  }
}

export async function removeActivePresence(sessionId: string): Promise<void> {
  const cleanId = sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return;
  try {
    await deleteDoc(doc(db, 'active_presence', cleanId));
  } catch {}
}

export function subscribeActivePresenceRecords(
  onData: (records: ActivePresenceRecord[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'active_presence'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ActivePresenceRecord[] = snapshot.docs.map((d) => ({
        ...(d.data() as ActivePresenceRecord),
        sessionId: d.id,
      }));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'active_presence');
      } catch {}
    }
  );
}

/* ==========================================================================
   MUSIC BATTLES, SHAREABLE TOP 10 LISTS & EVENT TICKET BOOKINGS
   ========================================================================== */

export function ensureAndSubscribeMusicBattles(
  onData: (battles: MusicBattle[]) => void,
  onError?: (err: unknown) => void
) {
  let seeded = false;
  const q = query(collection(db, 'music_battles'), limit(12));
  return onSnapshot(
    q,
    async (snapshot) => {
      if (snapshot.empty && !seeded) {
        seeded = true;
        try {
          const batch = writeBatch(db);
          const nowIso = new Date().toISOString().slice(0, 40);
          for (const item of MUSIC_BATTLES_SEED) {
            batch.set(doc(db, 'music_battles', item.battleId), {
              ...item,
              updatedAt: nowIso,
            });
          }
          await batch.commit();
        } catch {}
        onData(MUSIC_BATTLES_SEED);
        return;
      }
      const list: MusicBattle[] = snapshot.docs.map((d) => ({
        ...(d.data() as MusicBattle),
        battleId: d.id,
      }));
      onData(list.length > 0 ? list : MUSIC_BATTLES_SEED);
    },
    (error) => {
      onData(MUSIC_BATTLES_SEED);
      if (onError) onError(error);
    }
  );
}

export async function castBattleVote(battleId: string, side: 'A' | 'B'): Promise<void> {
  const ref = doc(db, 'music_battles', battleId);
  const nowIso = new Date().toISOString().slice(0, 40);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const seed = MUSIC_BATTLES_SEED.find((b) => b.battleId === battleId);
      if (seed) {
        await setDoc(ref, {
          ...seed,
          votesA: seed.votesA + (side === 'A' ? 1 : 0),
          votesB: seed.votesB + (side === 'B' ? 1 : 0),
          updatedAt: nowIso,
        });
      }
      return;
    }
    await updateDoc(ref, {
      ...(side === 'A' ? { votesA: increment(1) } : { votesB: increment(1) }),
      updatedAt: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `music_battles/${battleId}`);
  }
}

export async function saveTop10ListToFirestore(params: {
  profile: ListenerProfile;
  title: string;
  trackIds: string[];
  avgRating?: number;
}): Promise<Top10Ranking> {
  const listId = `top10_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const cleanTrackIds = params.trackIds.slice(0, 10).map((id) => id.slice(0, 48));
  const payload: Record<string, unknown> = {
    listId,
    profileId: params.profile.profileId.slice(0, 64),
    authorName: params.profile.displayName.slice(0, 50),
    authorHandle: params.profile.handle.slice(0, 32),
    title: params.title.trim().slice(0, 100) || `${params.profile.displayName}'s Top 10`,
    trackIds: cleanTrackIds,
    likes: 0,
    createdAt: nowIso,
  };
  if (params.profile.city && params.profile.city.trim()) {
    payload.city = params.profile.city.trim().slice(0, 60);
  }
  if (typeof params.avgRating === 'number' && !Number.isNaN(params.avgRating)) {
    payload.avgRating = Math.max(0, Math.min(5, Number(params.avgRating.toFixed(2))));
  }
  try {
    await setDoc(doc(db, 'top10_lists', listId), payload);
    return {
      listId,
      profileId: payload.profileId as string,
      authorName: payload.authorName as string,
      authorHandle: payload.authorHandle as string,
      city: payload.city as string | undefined,
      title: payload.title as string,
      trackIds: cleanTrackIds,
      avgRating: payload.avgRating as number | undefined,
      likes: 0,
      createdAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `top10_lists/${listId}`);
  }
}

export async function loadTop10ListById(listId: string): Promise<Top10Ranking | null> {
  const cleanId = listId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return null;
  try {
    const snap = await getDoc(doc(db, 'top10_lists', cleanId));
    if (!snap.exists()) return null;
    return {
      ...(snap.data() as Top10Ranking),
      listId: snap.id,
    };
  } catch {
    return null;
  }
}

export function subscribeRecentTop10Lists(
  onData: (lists: Top10Ranking[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'top10_lists'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const lists: Top10Ranking[] = snapshot.docs.map((d) => ({
        ...(d.data() as Top10Ranking),
        listId: d.id,
      }));
      onData(lists);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function likeTop10List(listId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'top10_lists', listId), {
      likes: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `top10_lists/${listId}`);
  }
}

export async function submitEventTicketBooking(payload: EventTicketRequest): Promise<string> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign-in unavailable — booking needs an account.');
  const bookingId = `tkt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const record: Record<string, unknown> = {
    tourId: payload.tourId.slice(0, 48),
    eventTitle: payload.eventTitle.trim().slice(0, 140),
    fullName: payload.fullName.trim().slice(0, 100),
    email: payload.email.trim().slice(0, 150),
    ticketTier: payload.ticketTier.trim().slice(0, 50),
    quantity: Math.max(1, Math.min(20, Math.round(payload.quantity || 1))),
    createdAt: nowIso,
  };
  if (payload.city && payload.city.trim()) {
    record.city = payload.city.trim().slice(0, 80);
  }
  if (payload.phone && payload.phone.trim()) {
    record.phone = payload.phone.trim().slice(0, 40);
  }
  if (payload.notes && payload.notes.trim()) {
    record.notes = payload.notes.trim().slice(0, 500);
  }
  const dateMatch = payload.tourId.match(/^(?:book-me|avail)-(\d{4}-\d{2}-\d{2})$/);
  const bookingRef = doc(db, 'event_bookings', bookingId);
  try {
    if (!dateMatch) {
      await setDoc(bookingRef, record);
      return bookingId;
    }
    // Booking + public calendar slot move together: firestore.rules only
    // accepts the availability write with this brand-new booking as proof
    // (lastBookingId), so the calendar cannot be inflated on its own.
    const dateKey = dateMatch[1];
    // Rules only accept public calendar writes inside the near-term window;
    // outside it, land the booking alone rather than failing the whole write.
    if (!/^20(26|27|28)-/.test(dateKey)) {
      await setDoc(bookingRef, record);
      return bookingId;
    }
    const availRef = doc(db, 'booking_availability', dateKey);
    const cleanCity = payload.city ? payload.city.trim().slice(0, 80) : '';
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(availRef);
      tx.set(bookingRef, record);
      if (!snap.exists()) {
        const slot: Record<string, unknown> = {
          dateKey,
          status: 'pending',
          requestCount: 1,
          lastBookingId: bookingId,
          updatedAt: nowIso,
        };
        if (cleanCity) slot.cityLabel = cleanCity;
        tx.set(availRef, slot);
        return;
      }
      const existing = snap.data() as BookingAvailabilitySlot;
      if (existing.status === 'booked' || existing.status === 'blocked') return;
      const nextCount = Math.max(0, Number(existing.requestCount || 0)) + 1;
      if (nextCount > 50) return; // rules cap; booking above still lands
      const update: Record<string, unknown> = {
        status: 'pending',
        requestCount: nextCount,
        lastBookingId: bookingId,
        updatedAt: nowIso,
      };
      // City label is set once; rules reject overwriting an existing one.
      if (cleanCity && !existing.cityLabel) update.cityLabel = cleanCity;
      tx.update(availRef, update);
    });
    return bookingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `event_bookings/${bookingId}`);
  }
}

// =============================================================================
// REAL-TIME BOOKING AVAILABILITY CALENDAR (Zero-PII public dates synced with bookings)
// =============================================================================

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function subscribeBookingAvailability(
  onData: (slotsByDate: Record<string, BookingAvailabilitySlot>) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'booking_availability'), limit(365));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, BookingAvailabilitySlot> = {};
      snapshot.docs.forEach((d) => {
        if (!DATE_KEY_PATTERN.test(d.id)) return;
        const raw = d.data() as BookingAvailabilitySlot;
        map[d.id] = {
          ...raw,
          dateKey: d.id,
        };
      });
      onData(map);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'booking_availability');
      } catch {}
    }
  );
}

export async function setOwnerBookingAvailability(params: {
  dateKey: string;
  status: BookingAvailabilityStatus;
  cityLabel?: string;
  publicNote?: string;
  requestCount?: number;
}): Promise<void> {
  if (!DATE_KEY_PATTERN.test(params.dateKey)) return;
  const ref = doc(db, 'booking_availability', params.dateKey);
  const cleanCity = params.cityLabel ? params.cityLabel.trim().slice(0, 80) : '';
  const cleanNote = params.publicNote ? params.publicNote.trim().slice(0, 120) : '';

  if (params.status === 'open' && !cleanCity && !cleanNote) {
    try {
      await deleteDoc(ref);
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `booking_availability/${params.dateKey}`);
    }
  }

  const record: Record<string, unknown> = {
    dateKey: params.dateKey,
    status: params.status,
    requestCount: Math.max(0, Math.min(1000, Math.round(params.requestCount ?? 0))),
    updatedAt: new Date().toISOString().slice(0, 40),
  };
  if (cleanCity) {
    record.cityLabel = cleanCity;
  }
  if (cleanNote) {
    record.publicNote = cleanNote;
  }

  try {
    await setDoc(ref, record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `booking_availability/${params.dateKey}`);
  }
}

// =============================================================================
// TOUR CITY & SONG REQUESTS (When no tour dates are live)
// =============================================================================

export async function submitTourCityRequest(params: {
  city: string;
  stateOrCountry?: string;
  songTitle: string;
  fanName?: string;
  fanHandle?: string;
}): Promise<TourCityRequest> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign-in unavailable — city votes need an account.');
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const record: Record<string, unknown> = {
    requestId,
    city: params.city.trim().slice(0, 80),
    songTitle: params.songTitle.trim().slice(0, 140),
    createdAt: nowIso,
  };
  if (params.stateOrCountry && params.stateOrCountry.trim()) {
    record.stateOrCountry = params.stateOrCountry.trim().slice(0, 60);
  }
  if (params.fanName && params.fanName.trim()) {
    record.fanName = params.fanName.trim().slice(0, 60);
  }
  if (params.fanHandle && params.fanHandle.trim()) {
    record.fanHandle = params.fanHandle.trim().replace(/^@+/, '').slice(0, 32);
  }

  try {
    await setDoc(doc(db, 'tour_city_requests', requestId), record);
    return {
      requestId,
      city: record.city as string,
      stateOrCountry: record.stateOrCountry as string | undefined,
      songTitle: record.songTitle as string,
      fanName: record.fanName as string | undefined,
      fanHandle: record.fanHandle as string | undefined,
      createdAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tour_city_requests/${requestId}`);
  }
}

/**
 * Saves the private email/phone a fan left with their city vote. This goes in
 * its own `tour_city_contacts` collection (admin-read-only in firestore.rules),
 * never in the public `tour_city_requests` doc, so contact details are never
 * exposed by the public city-request feed.
 */
export async function submitTourCityContact(params: {
  requestId: string;
  city: string;
  stateOrCountry?: string;
  contact: string;
}): Promise<TourCityContact> {
  const uid = await ensureGuestAuth();
  if (!uid) throw new Error('Sign-in unavailable — city votes need an account.');
  const contact = params.contact.trim().slice(0, 160);
  if (!contact) {
    throw new Error('No contact provided');
  }
  const contactId = `contact_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const record: Record<string, unknown> = {
    contactId,
    requestId: params.requestId,
    city: params.city.trim().slice(0, 80),
    contact,
    createdAt: nowIso,
  };
  if (params.stateOrCountry && params.stateOrCountry.trim()) {
    record.stateOrCountry = params.stateOrCountry.trim().slice(0, 60);
  }
  // No handleFirestoreError here: it logs auth details, and this write carries PII.
  await setDoc(doc(db, 'tour_city_contacts', contactId), record);
  return {
    contactId,
    requestId: params.requestId,
    city: record.city as string,
    stateOrCountry: record.stateOrCountry as string | undefined,
    contact,
    createdAt: nowIso,
  };
}

export function subscribeTourCityRequests(
  onData: (requests: TourCityRequest[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'tour_city_requests'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const requests: TourCityRequest[] = snapshot.docs.map((d) => ({
        ...(d.data() as TourCityRequest),
        requestId: d.id,
      }));
      onData(requests);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

/**
 * Every city vote, for the City Demand Leaderboard. The live subscription
 * above only carries the newest 100, so ranking from it silently drops
 * older votes once the board passes 100. Page through the whole collection
 * once (newest first) instead. `complete` is false if the safety cap was
 * hit, so the UI can say "N+" rather than a wrong exact total.
 */
/** True city-vote total; the live list is capped at the newest 100. */
export async function fetchTourCityRequestTotalCount(): Promise<number | null> {
  try {
    const snap = await getCountFromServer(collection(db, 'tour_city_requests'));
    return snap.data().count;
  } catch {
    return null;
  }
}

export async function fetchAllTourCityRequests(): Promise<{
  requests: TourCityRequest[];
  complete: boolean;
}> {
  const PAGE = 500;
  const MAX = 10000;
  const requests: TourCityRequest[] = [];
  let cursor: Parameters<typeof startAfter>[0] | null = null;
  for (;;) {
    const q = cursor
      ? query(
          collection(db, 'tour_city_requests'),
          orderBy('createdAt', 'desc'),
          startAfter(cursor),
          limit(PAGE)
        )
      : query(collection(db, 'tour_city_requests'), orderBy('createdAt', 'desc'), limit(PAGE));
    const snapshot = await getDocs(q);
    for (const d of snapshot.docs) {
      requests.push({ ...(d.data() as TourCityRequest), requestId: d.id });
    }
    if (snapshot.docs.length < PAGE) return { requests, complete: true };
    if (requests.length >= MAX) return { requests, complete: false };
    cursor = snapshot.docs[snapshot.docs.length - 1];
  }
}

// =============================================================================
// OFFICIAL MEMBER SIGN UP (Distinct from Free Profile)
// Unlocks Courses, Exclusive Music Videos & Exclusive IRL Vids
// =============================================================================

export const MEMBER_PROFILE_STORAGE_KEY = 'thewclubbiggs_official_member_v1';

export function loadLocalMemberProfile(): MemberEnrollment | null {
  try {
    const raw = localStorage.getItem(MEMBER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MemberEnrollment;
    if (parsed && parsed.memberId && parsed.email && parsed.status === 'active') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveLocalMemberProfile(member: MemberEnrollment): void {
  try {
    localStorage.setItem(MEMBER_PROFILE_STORAGE_KEY, JSON.stringify(member));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalMemberProfile(): void {
  try {
    localStorage.removeItem(MEMBER_PROFILE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export const PENDING_MEMBER_STORAGE_KEY = 'thewclubbiggs_pending_member_v1';

/** A VIP request waiting on payment confirmation — never treated as active VIP. */
export function loadLocalPendingMember(): MemberEnrollment | null {
  try {
    const raw = localStorage.getItem(PENDING_MEMBER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MemberEnrollment;
    if (parsed && parsed.memberId && parsed.email && parsed.status === 'pending') return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveLocalPendingMember(member: MemberEnrollment): void {
  try {
    localStorage.setItem(PENDING_MEMBER_STORAGE_KEY, JSON.stringify(member));
  } catch {
    // ignore storage errors
  }
}

export function clearLocalPendingMember(): void {
  try {
    localStorage.removeItem(PENDING_MEMBER_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

/** Watches one membership doc so a pending request unlocks when the owner activates it. */
export function subscribeMembership(
  memberId: string,
  onData: (member: MemberEnrollment | null) => void
) {
  return onSnapshot(
    doc(db, 'memberships', memberId),
    (snap) => onData(snap.exists() ? ({ ...(snap.data() as MemberEnrollment), memberId: snap.id }) : null),
    () => onData(null)
  );
}

/** Owner-only: activate a pending membership after payment is confirmed (rules enforce admin). */
export async function activateMembership(memberId: string): Promise<void> {
  await updateDoc(doc(db, 'memberships', memberId), { status: 'active' });
}

/** Owner-only list for the inbox (rules: admin read). */
export function subscribeMemberships(onData: (members: MemberEnrollment[]) => void) {
  const q = query(collection(db, 'memberships'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) =>
      onData(snap.docs.map((d) => ({ ...(d.data() as MemberEnrollment), memberId: d.id }))),
    () => onData([])
  );
}

export async function enrollOfficialMember(params: {
  fullName: string;
  email: string;
  handle: string;
  tier: 'All-Access Member' | 'VIP Studio Member' | 'Creator VIP' | 'Brand VIP Club';
  accountType?: 'creator' | 'brand';
  billingCycle?: 'monthly' | 'yearly';
  priceUsd?: number;
  uid?: string;
}): Promise<MemberEnrollment> {
  const memberId = `mem_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const cleanHandle = params.handle
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 30) || 'member';

  // Bind to the caller's account (Google or silent guest) when available so
  // rules can tie the record to its owner; guest flow still works without it.
  const boundUid = (params.uid && params.uid.trim()) || (await ensureGuestAuth()) || undefined;
  const record: Record<string, unknown> = {
    memberId,
    fullName: params.fullName.trim().slice(0, 100),
    email: params.email.trim().toLowerCase().slice(0, 150),
    handle: cleanHandle,
    tier: params.tier,
    // Pending until payment is confirmed and the owner activates it — no free VIP.
    status: 'pending',
    createdAt: nowIso,
  };
  if (boundUid) {
    record.uid = boundUid.slice(0, 128);
  }
  if (params.accountType) {
    record.accountType = params.accountType;
  }
  if (params.billingCycle) {
    record.billingCycle = params.billingCycle;
  }
  if (typeof params.priceUsd === 'number' && Number.isFinite(params.priceUsd) && params.priceUsd >= 0) {
    record.priceUsd = Math.round(params.priceUsd * 100) / 100;
  }

  try {
    await setDoc(doc(db, 'memberships', memberId), record);
    const enrollment: MemberEnrollment = {
      memberId,
      uid: record.uid as string | undefined,
      fullName: record.fullName as string,
      email: record.email as string,
      handle: cleanHandle,
      tier: params.tier,
      accountType: params.accountType,
      billingCycle: params.billingCycle,
      priceUsd: record.priceUsd as number | undefined,
      status: 'pending',
      createdAt: nowIso,
    };
    saveLocalPendingMember(enrollment);
    return enrollment;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `memberships/${memberId}`);
  }
}

// =============================================================================
// SITE SPONSORS (Booked via Book Me -> pending until paid + owner-activated)
// =============================================================================

export const SITE_SPONSORS_STORAGE_KEY = 'thewclubbiggs_site_sponsors_v1';

export const FEATURED_SITE_SPONSOR: SiteSponsor = {
  sponsorId: 'featured-thewclubbiggs-llc',
  brandName: 'TheWclubbiggs LLC',
  tagline: 'Official Music, Merch, Dress-Up Studio & WClub Social',
  websiteUrl: 'https://thewclubbiggs.myshopify.com',
  badgeText: 'FEATURED',
  accentTone: 'gold',
  logoDataUrl: '/assets/aistudio/thewclubbiggs_logo.webp',
  slotTier: 'Season Partner',
  // House sponsor: explicit far-future expiry so fail-closed expiry keeps it up.
  startsAt: '2020-01-01T00:00:00.000Z',
  expiresAt: '2099-01-01T00:00:00.000Z',
  active: true,
  createdAt: '2099-01-01T00:00:00.000Z',
};

export function withFeaturedSiteSponsor(list: SiteSponsor[]): SiteSponsor[] {
  const live = list.filter((item) => item && item.active === true && isAdWindowLive(item));
  // $3,000 Ad-Block Takeover: zero competing ads — no other tiers or sponsors (not even default featured) can appear
  const activeTakeover = live.find(isTakeoverSiteSponsor);
  if (activeTakeover) {
    // Pending sponsors ride along (invisible to display resolvers) so the
    // owner inbox can activate them; they never render in the frame.
    return [activeTakeover, ...list.filter((item) => item && item.active !== true)];
  }
  const rest = list.filter(
    (item) =>
      item &&
      item.sponsorId !== FEATURED_SITE_SPONSOR.sponsorId &&
      item.brandName.trim().toLowerCase() !== 'thewclubbiggs llc'
  );
  return [FEATURED_SITE_SPONSOR, ...rest];
}

export function loadLocalSiteSponsors(): SiteSponsor[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SITE_SPONSORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SiteSponsor =>
        Boolean(
          item &&
            typeof item.sponsorId === 'string' &&
            typeof item.brandName === 'string' &&
            item.sponsorId !== FEATURED_SITE_SPONSOR.sponsorId &&
            item.active === true
        )
    );
  } catch {
    return [];
  }
}

function saveLocalSiteSponsors(list: SiteSponsor[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Only active sponsors persist locally; pending ones must not publish from cache.
    const persistable = list.filter(
      (item) => item.sponsorId !== FEATURED_SITE_SPONSOR.sponsorId && item.active === true
    );
    localStorage.setItem(SITE_SPONSORS_STORAGE_KEY, JSON.stringify(persistable.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

export async function submitSiteSponsorBooking(params: {
  brandName: string;
  tagline: string;
  websiteUrl?: string;
  badgeText?: string;
  accentTone: SiteSponsorAccent;
  logoDataUrl?: string;
  slotTier: SiteSponsorTier;
  tierUsd?: AdTierUsd;
  durationHours?: number;
  exclusiveTakeover?: boolean;
  placementZones?: string[];
  customPlacement?: string;
  startDate?: string;
  endDate?: string;
  dateRangeLabel?: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  budget?: string;
  budgetUsd?: number;
  notes?: string;
}): Promise<{ sponsor: SiteSponsor; bookingRef: string }> {
  const sponsorId = `spn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString().slice(0, 40);
  const cleanBrandName = params.brandName.trim().slice(0, 60);
  const cleanTagline = params.tagline.trim().slice(0, 110);
  const cleanUrl = cleanAdBrandLink(params.websiteUrl);
  if (params.websiteUrl?.trim() && !cleanUrl) {
    throw new Error('That website link doesn’t look right — use a full link like https://yourbrand.com.');
  }
  // $500 floor / $50,000 cap, tier derived from budget (Advertise tiers).
  const parsedBudget =
    typeof params.budgetUsd === 'number' && Number.isFinite(params.budgetUsd)
      ? Math.round(params.budgetUsd)
      : Math.round(Number((params.budget || '').replace(/[^0-9.]/g, '')) || 0);
  const tierUsd = adTierForBudget(parsedBudget);
  if (!tierUsd || parsedBudget > AD_MAX_PRICE_USD) {
    throw new Error(
      parsedBudget > AD_MAX_PRICE_USD
        ? `Top amount is $${AD_MAX_PRICE_USD.toLocaleString()} — enter that or less.`
        : `Sponsorship starts at $${AD_MIN_PRICE_USD} firm — enter a budget of $${AD_MIN_PRICE_USD} or more.`
    );
  }
  const isTakeover = tierUsd === AD_TAKEOVER_TIER_USD;
  const slotTier = sponsorTierLabel(tierUsd);
  const cleanBadge = (params.badgeText || (isTakeover ? 'TAKEOVER' : '')).trim().toUpperCase().slice(0, 18);
  const cleanLogo =
    params.logoDataUrl && params.logoDataUrl.length <= 90000 ? params.logoDataUrl : undefined;
  // Requested window, capped at 2 hours; activation recomputes it.
  const adWindow = computeAdWindow(params.startDate, params.durationHours, nowMs);

  const chosenZones = (params.placementZones || [])
    .map((z) => z.trim())
    .filter(Boolean);
  const cleanCustomPlacement = (params.customPlacement || '').trim().slice(0, 120);
  const allPlacements = [
    ...chosenZones.filter((z) => z !== 'Custom Placement'),
    ...(cleanCustomPlacement ? [`Custom: ${cleanCustomPlacement}`] : []),
  ];
  const placementSummary =
    allPlacements.length > 0 ? allPlacements.join(', ') : 'Main Page Top Frame';
  const includesTopFrame =
    chosenZones.length === 0 || chosenZones.includes('Main Page Top Frame');

  // Pending/inactive: nothing publishes until payment is confirmed and the
  // owner activates it from the inbox (rules enforce public create inactive).
  const publicRecord: Record<string, unknown> = {
    sponsorId,
    brandName: cleanBrandName,
    tagline: cleanTagline,
    accentTone: params.accentTone,
    slotTier,
    tierUsd,
    rateUsd: parsedBudget,
    exclusiveTakeover: isTakeover,
    durationHours: adWindow.durationHours,
    startsAt: adWindow.startsAt,
    expiresAt: adWindow.expiresAt,
    startsAtMs: adWindow.startsAtMs,
    expiresAtMs: adWindow.expiresAtMs,
    active: false,
    createdAt: nowIso,
  };
  if (cleanUrl) publicRecord.websiteUrl = cleanUrl;
  if (cleanBadge) publicRecord.badgeText = cleanBadge;
  if (cleanLogo) publicRecord.logoDataUrl = cleanLogo;

  const sponsorObj: SiteSponsor = {
    sponsorId,
    brandName: cleanBrandName,
    tagline: cleanTagline,
    websiteUrl: cleanUrl,
    badgeText: cleanBadge || undefined,
    accentTone: params.accentTone,
    logoDataUrl: cleanLogo,
    slotTier,
    tierUsd,
    rateUsd: parsedBudget,
    exclusiveTakeover: isTakeover,
    durationHours: adWindow.durationHours,
    startsAt: adWindow.startsAt,
    expiresAt: adWindow.expiresAt,
    startsAtMs: adWindow.startsAtMs,
    expiresAtMs: adWindow.expiresAtMs,
    active: false,
    createdAt: nowIso,
  };

  if (includesTopFrame) {
    // Public pending record (zero PII). A failure must surface, not publish locally.
    await setDoc(doc(db, 'site_sponsors', sponsorId), publicRecord);
  }

  // Write private booking contact & invoice details to PII-protected event_bookings (admin-only read)
  let bookingRef = sponsorId.toUpperCase();
  try {
    bookingRef = await submitEventTicketBooking({
      tourId: `sponsor-${sponsorId}`,
      eventTitle: `Sponsor Placement (PENDING payment): ${cleanBrandName} (${slotTier})`.slice(0, 120),
      city: placementSummary.slice(0, 80),
      fullName: params.contactName.trim() || cleanBrandName,
      email: params.contactEmail.trim() || BIZ_CONTACT.email,
      phone: params.contactPhone?.trim() || undefined,
      ticketTier: `${slotTier} · $${parsedBudget} · pending`.slice(0, 50),
      quantity: Math.max(1, allPlacements.length || 1),
      notes: [
        `Brand: ${cleanBrandName}`,
        `Tagline: ${cleanTagline}`,
        `Placements: ${placementSummary}`,
        params.dateRangeLabel?.trim()
          ? `Dates: ${params.dateRangeLabel.trim()}`
          : params.startDate?.trim()
          ? `Start Date: ${params.startDate.trim()}${params.endDate?.trim() ? ` → ${params.endDate.trim()}` : ''}`
          : '',
        cleanUrl ? `URL: ${cleanUrl}` : '',
        params.notes?.trim() ? `Notes: ${params.notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' | ')
        .slice(0, 500),
    });
  } catch {
    // fallback ref stays sponsorId
  }

  return { sponsor: sponsorObj, bookingRef };
}

export function subscribeSiteSponsors(
  onData: (sponsors: SiteSponsor[]) => void,
  onError?: (err: unknown) => void
) {
  const localInitial = loadLocalSiteSponsors();
  onData(withFeaturedSiteSponsor(localInitial));

  const q = query(collection(db, 'site_sponsors'), orderBy('createdAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      const remoteList: SiteSponsor[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as SiteSponsor),
          sponsorId: d.id,
        }))
;

      // Merge any locally cached active sponsors not yet echoed back
      const localList = loadLocalSiteSponsors();
      const seen = new Set(remoteList.map((s) => s.sponsorId));
      const merged = [
        ...remoteList,
        ...localList.filter((s) => !seen.has(s.sponsorId)),
      ].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      saveLocalSiteSponsors(merged);
      onData(withFeaturedSiteSponsor(merged));
    },
    (error) => {
      const fallback = loadLocalSiteSponsors();
      onData(withFeaturedSiteSponsor(fallback));
      if (onError) onError(error);
    }
  );
}

/**
 * Owner-only: activate a pending sponsor after payment is confirmed. The run
 * window is recomputed from activation (or the requested future start) so it
 * always gets its full capped run. Rules enforce admin-only update.
 */
export async function activateSiteSponsor(sponsor: SiteSponsor): Promise<void> {
  const requestedStartMs = sponsor.startsAt ? Date.parse(sponsor.startsAt) : NaN;
  const startDate =
    Number.isFinite(requestedStartMs) && requestedStartMs > Date.now()
      ? new Date(requestedStartMs).toLocaleDateString('en-CA')
      : undefined;
  const adWindow = computeAdWindow(startDate, sponsor.durationHours);
  await updateDoc(doc(db, 'site_sponsors', sponsor.sponsorId), {
    active: true,
    startsAt: adWindow.startsAt,
    expiresAt: adWindow.expiresAt,
    startsAtMs: adWindow.startsAtMs,
    expiresAtMs: adWindow.expiresAtMs,
    durationHours: adWindow.durationHours,
  });
}

// =============================================================================
// LIVE VOICE ROOM (CLUBHOUSE / SPACES REAL PARTICIPANTS ONLY)
// =============================================================================

const VOICE_ROOM_STALE_MS = 3 * 60 * 1000;

export async function upsertVoiceRoomParticipant(
  participant: VoiceRoomParticipant
): Promise<void> {
  const cleanId = participant.participantId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanId) return;

  const payload: Record<string, unknown> = {
    participantId: cleanId,
    displayName: (participant.displayName || 'Guest').trim().slice(0, 50) || 'Guest',
    handle: sanitizeHandle(participant.handle || 'guest').slice(0, 32),
    avatarTone: participant.avatarTone || 'navy',
    role: participant.role === 'speaker' ? 'speaker' : 'listener',
    muted: Boolean(participant.muted),
    isSpeaking: Boolean(participant.isSpeaking && !participant.muted && participant.role === 'speaker'),
    speakingLevel:
      typeof participant.speakingLevel === 'number' && Number.isFinite(participant.speakingLevel)
        ? Math.max(0, Math.min(1, Number(participant.speakingLevel.toFixed(3))))
        : 0,
    speakingUpdatedAtMs:
      typeof participant.speakingUpdatedAtMs === 'number' && Number.isFinite(participant.speakingUpdatedAtMs)
        ? Math.max(0, Math.round(participant.speakingUpdatedAtMs))
        : Date.now(),
    handRaised: Boolean(participant.handRaised),
    joinedAt: (participant.joinedAt || new Date().toISOString()).slice(0, 40),
    lastSeenMs: Number.isFinite(participant.lastSeenMs)
      ? Math.max(0, Math.round(participant.lastSeenMs))
      : Date.now(),
  };

  if (participant.handRaised) {
    payload.handRaisedAtMs =
      typeof participant.handRaisedAtMs === 'number' && Number.isFinite(participant.handRaisedAtMs)
        ? Math.max(0, Math.round(participant.handRaisedAtMs))
        : Date.now();
  }

  if (participant.profileId) {
    const cleanProfileId = participant.profileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (cleanProfileId) payload.profileId = cleanProfileId;
  }
  if (
    participant.avatarDataUrl &&
    !participant.avatarDataUrl.includes('/assets/aistudio/') &&
    (participant.avatarDataUrl.startsWith('data:image/') ||
      participant.avatarDataUrl.startsWith('https://'))
  ) {
    payload.avatarDataUrl = participant.avatarDataUrl.slice(0, 95000);
  }
  if (participant.reaction) {
    payload.reaction = participant.reaction.slice(0, 16);
    payload.reactionAtMs = Number.isFinite(participant.reactionAtMs)
      ? Math.max(0, Math.round(participant.reactionAtMs!))
      : Date.now();
  }

  const ownerUid = await ensureGuestAuth();
  if (!ownerUid) return;
  payload.ownerUid = ownerUid;
  try {
    await setDoc(doc(db, 'voice_room_participants', cleanId), payload, { merge: true });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, `voice_room_participants/${cleanId}`);
    } catch {
      // Keep voice room resilient if network drops momentarily
    }
  }
}

export async function inviteVoiceParticipantToStage(participantId: string): Promise<void> {
  const cleanId = participantId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanId) return;
  try {
    await updateDoc(doc(db, 'voice_room_participants', cleanId), {
      role: 'speaker',
      muted: true,
      isSpeaking: false,
      speakingLevel: 0,
      handRaised: false,
      lastSeenMs: Date.now(),
    });
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.UPDATE, `voice_room_participants/${cleanId}`);
    } catch {
      // Ignore if participant already left the room
    }
  }
}

export async function removeVoiceRoomParticipant(participantId: string): Promise<void> {
  const cleanId = participantId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanId) return;
  try {
    await deleteDoc(doc(db, 'voice_room_participants', cleanId));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.DELETE, `voice_room_participants/${cleanId}`);
    } catch {
      // Ignore cleanup failures if tab is unloading or doc already removed
    }
  }
}

export function subscribeVoiceRoomParticipants(
  onData: (participants: VoiceRoomParticipant[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'voice_room_participants'),
    orderBy('lastSeenMs', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const cutoff = Date.now() - VOICE_ROOM_STALE_MS;
      const active: VoiceRoomParticipant[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as VoiceRoomParticipant),
          participantId: d.id,
        }))
        .filter((p) => typeof p.lastSeenMs === 'number' && p.lastSeenMs >= cutoff);
      onData(active);
    },
    (error) => {
      onData([]);
      if (onError) onError(error);
    }
  );
}

// =============================================================================
// PAID RADIO ON-AIR AD SLOTS (HOURLY, DAILY, WEEKLY)
// =============================================================================

const LOCAL_RADIO_ADS_KEY = 'biggs_radio_ad_slots_v1';

export const RADIO_AD_PLANS: {
  id: RadioAdSlotPlan;
  label: string;
  unitLabel: string;
  unitPlural: string;
  cadenceHint: string;
  maxUnits: number;
  unitMs: number;
  summary: string;
}[] = [
  {
    id: 'Hourly',
    label: 'Hourly Slot',
    unitLabel: 'hour',
    unitPlural: 'hours',
    cadenceHint: 'Per Hour',
    maxUnits: 24,
    unitMs: 60 * 60 * 1000,
    summary: 'Prime-time on-air radio spotlight scheduled by the hour',
  },
  {
    id: 'Daily',
    label: 'Daily Slot',
    unitLabel: 'day',
    unitPlural: 'days',
    cadenceHint: 'Per Day',
    maxUnits: 14,
    unitMs: 24 * 60 * 60 * 1000,
    summary: 'Pick your start date — runs up to 2 hours once paid & approved',
  },
  {
    id: 'Weekly',
    label: 'Weekly Slot',
    unitLabel: 'week',
    unitPlural: 'weeks',
    cadenceHint: 'Per Week',
    maxUnits: 8,
    unitMs: 7 * 24 * 60 * 60 * 1000,
    summary: 'Flagship placement — runs up to 2 hours once paid & approved',
  },
];

function loadLocalRadioAdSlots(): RadioAdSlot[] {
  try {
    const raw = localStorage.getItem(LOCAL_RADIO_ADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RadioAdSlot =>
        Boolean(item && typeof item.slotId === 'string' && item.active === true) &&
        isAdWindowLive(item)
    );
  } catch {
    return [];
  }
}

function saveLocalRadioAdSlots(slots: RadioAdSlot[]) {
  try {
    // Only active slots persist locally; pending ones must not publish from cache.
    const persistable = slots.filter((slot) => slot.active === true);
    localStorage.setItem(LOCAL_RADIO_ADS_KEY, JSON.stringify(persistable.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

export async function submitRadioAdSlotBooking(params: {
  stationOrBrand: string;
  adCopy: string;
  websiteUrl?: string;
  slotPlan: RadioAdSlotPlan;
  durationUnits: number;
  budgetUsd: number;
  accentTone: RadioAdSlotAccent;
  placementZones?: string[];
  customPlacement?: string;
  startDate?: string;
  endDate?: string;
  dateRangeLabel?: string;
  contactName: string;
  contactEmail: string;
  paymentMethod?: string;
}): Promise<{ slot: RadioAdSlot; bookingRef: string }> {
  const planMeta =
    RADIO_AD_PLANS.find((p) => p.id === params.slotPlan) || RADIO_AD_PLANS[0];
  const safeUnits = Math.max(1, Math.min(24, Math.min(planMeta.maxUnits, Math.round(params.durationUnits || 1))));
  // $500 floor / $50,000 cap, same as the Advertise tiers. No $1 on-air ads.
  const safeBudgetUsd = Math.round(Number(params.budgetUsd));
  if (!adTierForBudget(safeBudgetUsd) || safeBudgetUsd > AD_MAX_PRICE_USD) {
    throw new Error(
      safeBudgetUsd > AD_MAX_PRICE_USD
        ? `Top amount is $${AD_MAX_PRICE_USD.toLocaleString()} — enter that or less.`
        : `Radio ads start at $${AD_MIN_PRICE_USD} firm — enter a budget of $${AD_MIN_PRICE_USD} or more.`
    );
  }

  const slotId = `rad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const nowMs = Date.now();
  // Plan/units are the requested cadence; the actual run is capped at 2 hours.
  const durationHours = planMeta.id === 'Hourly' ? Math.min(AD_MAX_HOURS, safeUnits) : AD_MAX_HOURS;
  const adWindow = computeAdWindow(params.startDate, durationHours, nowMs);
  const cleanBrand = params.stationOrBrand.trim().slice(0, 60) || 'Ad Sponsor';
  const cleanCopy = params.adCopy.trim().slice(0, 140) || 'Live Ad Placement';

  const chosenZones = (params.placementZones || [])
    .map((z) => z.trim())
    .filter(Boolean);
  const cleanCustomPlacement = (params.customPlacement || '').trim().slice(0, 120);
  const allPlacements = [
    ...chosenZones.filter((z) => z !== 'Custom Ad Spot'),
    ...(cleanCustomPlacement ? [`Custom: ${cleanCustomPlacement}`] : []),
  ];
  const placementSummary =
    allPlacements.length > 0 ? allPlacements.join(', ') : 'Live Radio On-Air';
  const includesRadio =
    chosenZones.length === 0 || chosenZones.includes('Live Radio On-Air');

  const cleanUrl = cleanAdBrandLink(params.websiteUrl);
  if (params.websiteUrl?.trim() && !cleanUrl) {
    throw new Error('That website link doesn’t look right — use a full link like https://yourbrand.com.');
  }

  // Pending/inactive: nothing goes on-air until payment is confirmed and the
  // owner activates it from the inbox (rules enforce public create inactive).
  const slotObj: RadioAdSlot = {
    slotId,
    stationOrBrand: cleanBrand,
    adCopy: cleanCopy,
    ...(cleanUrl ? { websiteUrl: cleanUrl } : {}),
    slotPlan: planMeta.id,
    durationUnits: safeUnits,
    durationHours: adWindow.durationHours,
    rateUsd: safeBudgetUsd,
    startsAt: adWindow.startsAt,
    expiresAt: adWindow.expiresAt,
    startsAtMs: adWindow.startsAtMs,
    expiresAtMs: adWindow.expiresAtMs,
    accentTone: params.accentTone,
    exclusiveTakeover: safeBudgetUsd >= AD_TAKEOVER_TIER_USD,
    active: false,
    createdAt: new Date(nowMs).toISOString().slice(0, 40),
  };

  if (includesRadio) {
    // Public pending record (zero PII). A failure must surface, not publish locally.
    await setDoc(doc(db, 'radio_ad_slots', slotId), slotObj);
  }

  let bookingRef = slotId.toUpperCase();
  try {
    bookingRef = await submitEventTicketBooking({
      tourId: `ad-slot-${slotId}`,
      eventTitle: `Ad Placement (PENDING payment, ${planMeta.id} x${safeUnits}): ${cleanBrand}`.slice(0, 120),
      city: placementSummary.slice(0, 80),
      fullName: params.contactName.trim() || cleanBrand,
      email: params.contactEmail.trim() || BIZ_CONTACT.email,
      ticketTier: `${params.dateRangeLabel || `${planMeta.id} · ${safeUnits} ${safeUnits === 1 ? planMeta.unitLabel : planMeta.unitPlural}`} · $${safeBudgetUsd}`.slice(0, 50),
      quantity: safeUnits,
      notes: [
        `Brand: ${cleanBrand}`,
        `Copy: ${cleanCopy}`,
        `Placements: ${placementSummary}`,
        params.dateRangeLabel?.trim()
          ? `Dates: ${params.dateRangeLabel.trim()}`
          : params.startDate?.trim()
          ? `Start Date: ${params.startDate.trim()}${params.endDate?.trim() ? ` → ${params.endDate.trim()}` : ''}`
          : '',
        `Budget: $${safeBudgetUsd}`,
        `Payment: ${params.paymentMethod || 'Card / Invoice'}`,
        cleanUrl ? `URL: ${cleanUrl}` : '',
      ]
        .filter(Boolean)
        .join(' | ')
        .slice(0, 500),
    });
  } catch {
    // fallback ref stays slotId
  }

  return { slot: slotObj, bookingRef };
}

export function subscribeRadioAdSlots(
  onData: (slots: RadioAdSlot[]) => void,
  onError?: (err: unknown) => void
) {
  const localInitial = loadLocalRadioAdSlots();
  if (localInitial.length > 0) {
    onData(localInitial);
  }

  const q = query(collection(db, 'radio_ad_slots'), orderBy('createdAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      // Pending slots ride along for the owner inbox; display resolvers filter them out.
      const remoteList: RadioAdSlot[] = snapshot.docs.map((d) => ({
        ...(d.data() as RadioAdSlot),
        slotId: d.id,
      }));

      const localList = loadLocalRadioAdSlots();
      const seen = new Set(remoteList.map((s) => s.slotId));
      const merged = [
        ...remoteList,
        ...localList.filter((s) => !seen.has(s.slotId)),
      ].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      saveLocalRadioAdSlots(merged);
      onData(merged);
    },
    (error) => {
      onData(loadLocalRadioAdSlots());
      if (onError) onError(error);
    }
  );
}

/**
 * Owner-only: activate a pending radio slot after payment is confirmed. The
 * run window is recomputed from activation (or the requested future start).
 */
export async function activateRadioAdSlot(slot: RadioAdSlot): Promise<void> {
  const requestedStartMs = slot.startsAt ? Date.parse(slot.startsAt) : NaN;
  const startDate =
    Number.isFinite(requestedStartMs) && requestedStartMs > Date.now()
      ? new Date(requestedStartMs).toLocaleDateString('en-CA')
      : undefined;
  const adWindow = computeAdWindow(startDate, slot.durationHours);
  await updateDoc(doc(db, 'radio_ad_slots', slot.slotId), {
    active: true,
    startsAt: adWindow.startsAt,
    expiresAt: adWindow.expiresAt,
    startsAtMs: adWindow.startsAtMs,
    expiresAtMs: adWindow.expiresAtMs,
    durationHours: adWindow.durationHours,
  });
}

// =============================================================================
// ARTIST TIP JAR (PUBLIC SHOUTOUTS + PRIVATE RECEIPT RECORD)
// =============================================================================

const LOCAL_TIPS_KEY = 'biggs_artist_tips_v1';

function loadLocalArtistTips(): ArtistTip[] {
  try {
    const raw = localStorage.getItem(LOCAL_TIPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalArtistTips(tips: ArtistTip[]) {
  try {
    localStorage.setItem(LOCAL_TIPS_KEY, JSON.stringify(tips.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

export async function submitArtistTip(params: {
  supporterName: string;
  supporterHandle?: string;
  amountUsd: number;
  note?: string;
  paymentMethod: TipPaymentMethod;
  receiptEmail?: string;
}): Promise<{ tip: ArtistTip; receiptRef: string }> {
  const tipId = `tip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const cleanName = params.supporterName.trim().slice(0, 50) || 'Anonymous Supporter';
  const cleanHandle = (params.supporterHandle || '').trim().replace(/^@+/, '').slice(0, 30);
  const cleanNote = (params.note || '').trim().slice(0, 140);
  const safeAmount = Math.max(1, Math.min(10000, Math.round(Number(params.amountUsd || 5) * 100) / 100));

  const tipObj: ArtistTip = {
    tipId,
    supporterName: cleanName,
    ...(cleanHandle ? { supporterHandle: `@${cleanHandle}`.slice(0, 32) } : {}),
    amountUsd: safeAmount,
    ...(cleanNote ? { note: cleanNote } : {}),
    paymentMethod: params.paymentMethod,
    createdAt: nowIso,
  };

  const existingLocal = loadLocalArtistTips();
  saveLocalArtistTips([tipObj, ...existingLocal.filter((t) => t.tipId !== tipId)]);

  try {
    await setDoc(doc(db, 'artist_tips', tipId), tipObj);
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `artist_tips/${tipId}`);
    } catch {
      // resilient local fallback
    }
  }

  let receiptRef = tipId.toUpperCase();
  if (params.receiptEmail && params.receiptEmail.trim()) {
    try {
      receiptRef = await submitEventTicketBooking({
        tourId: `tip-${tipId}`,
        eventTitle: `Artist Tip ($${safeAmount} via ${params.paymentMethod})`,
        city: 'Direct Supporter Tip',
        fullName: cleanName,
        email: params.receiptEmail.trim(),
        ticketTier: `Tip · $${safeAmount} · ${params.paymentMethod}`.slice(0, 50),
        quantity: 1,
        notes: cleanNote ? `Note: ${cleanNote}` : 'Direct artist support tip',
      });
    } catch {
      // keep tipId ref
    }
  }

  return { tip: tipObj, receiptRef };
}

export function subscribeArtistTips(
  onData: (tips: ArtistTip[]) => void,
  onError?: (err: unknown) => void
) {
  const localInitial = loadLocalArtistTips();
  if (localInitial.length > 0) {
    onData(localInitial);
  }

  const q = query(collection(db, 'artist_tips'), orderBy('createdAt', 'desc'), limit(15));
  return onSnapshot(
    q,
    (snapshot) => {
      const remoteList: ArtistTip[] = snapshot.docs.map((d) => ({
        ...(d.data() as ArtistTip),
        tipId: d.id,
      }));

      const localList = loadLocalArtistTips();
      const seen = new Set(remoteList.map((t) => t.tipId));
      const merged = [
        ...remoteList,
        ...localList.filter((t) => !seen.has(t.tipId)),
      ].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      saveLocalArtistTips(merged);
      onData(merged);
    },
    (error) => {
      onData(loadLocalArtistTips());
      if (onError) onError(error);
    }
  );
}

// =============================================================================
// OWNER ADMIN BOOKINGS & INQUIRIES INBOX (Admin-only Firestore subscriptions)
// =============================================================================

export function subscribeAdminBookings(
  onData: (bookings: AdminBookingRecord[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'event_bookings'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AdminBookingRecord[] = snapshot.docs.map((d) => {
        const raw = d.data() as Omit<AdminBookingRecord, 'id'>;
        return {
          ...raw,
          id: d.id,
        };
      });
      onData(list);
    },
    (error) => {
      console.warn('Admin bookings listener notice:', error);
      if (onError) onError(error);
    }
  );
}

export function subscribeAdminInquiries(
  onData: (inquiries: AdminInquiryRecord[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AdminInquiryRecord[] = snapshot.docs.map((d) => {
        const raw = d.data() as Omit<AdminInquiryRecord, 'id'>;
        return {
          ...raw,
          id: d.id,
        };
      });
      onData(list);
    },
    (error) => {
      console.warn('Admin inquiries listener notice:', error);
      if (onError) onError(error);
    }
  );
}

export async function submitContactInquiry(params: {
  name: string;
  email: string;
  company?: string;
  projectType?: string;
  message: string;
}): Promise<string> {
  const inquiryId = `inq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const cleanName = params.name.trim().slice(0, 100);
  const cleanEmail = params.email.trim().slice(0, 150);
  const cleanMessage = params.message.trim().slice(0, 1000);
  const record: Record<string, string> = {
    name: cleanName,
    email: cleanEmail,
    message: cleanMessage,
    createdAt: new Date().toISOString().slice(0, 40),
  };
  if (params.company && params.company.trim()) {
    record.company = params.company.trim().slice(0, 100);
  }
  if (params.projectType && params.projectType.trim()) {
    record.projectType = params.projectType.trim().slice(0, 50);
  }
  try {
    await setDoc(doc(db, 'inquiries', inquiryId), record);
    return inquiryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inquiries/${inquiryId}`);
  }
}

export function subscribeAdminTourCityContacts(
  onData: (contacts: TourCityContact[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(collection(db, 'tour_city_contacts'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((d) => ({
          ...(d.data() as Omit<TourCityContact, 'contactId'>),
          contactId: d.id,
        }))
      );
    },
    (error) => {
      console.warn('Admin tour contacts listener notice:', error);
      if (onError) onError(error);
    }
  );
}

export type AdminDeletableCollection =
  | 'event_bookings'
  | 'inquiries'
  | 'community_suggestions'
  | 'radio_ad_slots'
  | 'site_sponsors'
  | 'artist_tips'
  | 'tour_city_requests'
  | 'tour_city_contacts'
  | 'ad_requests';

export async function deleteAdminRecord(
  collectionName: AdminDeletableCollection,
  docId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, docId));
    if (collectionName === 'radio_ad_slots') {
      saveLocalRadioAdSlots(loadLocalRadioAdSlots().filter((item) => item.slotId !== docId));
    } else if (collectionName === 'site_sponsors') {
      saveLocalSiteSponsors(loadLocalSiteSponsors().filter((item) => item.sponsorId !== docId));
    } else if (collectionName === 'artist_tips') {
      saveLocalArtistTips(loadLocalArtistTips().filter((item) => item.tipId !== docId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${docId}`);
  }
}

