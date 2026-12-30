/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Disc3,
  Flame,
  Link2,
  Lock,
  RotateCcw,
  Unlock,
  Zap,
  Volume2,
  TrendingUp,
  UserPlus,
  UserCheck,
  MessageCircle,
  Play,
  X,
  BarChart3,
  Clock,
  Music,
} from 'lucide-react';
import { SOUNDCLOUD_ALL_109_TRACKS, SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { GUESS_SONG_CHALLENGES } from '../data/guessSongChallenges';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Cell,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  DailySiteVisitPoint,
  ListenerProfile,
  ListenerReview,
  ModalType,
  ProfileReview,
  ProfileSocialLinks,
  SongRatingMap,
  TalentPortfolioItem,
  Top10Ranking,
  UgcBooking,
  formatListenDuration,
} from '../types';
import {
  ACHIEVEMENT_DEFINITIONS,
  CLUB_QUESTS,
  FLASHCARD_ITEMS,
  LEVEL_THRESHOLDS,
  LISTENER_TASKS,
  TRIVIA_QUESTIONS,
  XP_RACE_CHECKPOINTS,
  buildDailyActivitySeries,
  computeClubScoreProgress,
  computeLevelInfo,
  loadAnsweredTriviaIds,
  loadMentionsSentCount,
  loadTrackListenMap,
  saveAnsweredTriviaIds,
  subscribeListenerReviews,
} from '../services/community';
import { GamesHubStudio } from './GamesHubStudio';
import { Top10Builder } from './Top10Builder';
import { generateWrappedCardPng } from '../utils/wrappedImage';
import { WrappedArchiveFolder, WrappedExportPayload } from './WrappedArchiveFolder';
import { ToyIconPlate, ToyTone } from './ToyIconPlate';
import { SegmentedControl } from './dissolve/segmented-control';
import { UserProfileTwoStep } from './UserProfileTwoStep';
import { VipLifeOsHub } from './VipLifeOsHub';
import { VipLeaderboardStudio, VipLeaderboardSort } from './VipLeaderboardStudio';
import {
  MarketplaceProfileStats,
  computeMarketplaceProfileStats,
  computeProfileCoreMetrics,
} from '../utils/coreMetrics';
import { ProfileReviewsSection } from './ProfileReviewsSection';
import {
  buildBrandedProfileDisplay,
  buildShareableProfileUrl,
} from '../services/profileLinks';
import { formatRelativeTime } from '../utils/formatTime';

interface ListenerClubModalProps {
  profile: ListenerProfile | null;
  leaderboard: ListenerProfile[];
  leaderboardLoading: boolean;
  /** True ranked total; the list above is capped at the top 40 for display. */
  leaderboardTotalCount?: number | null;
  liveListenSeconds: number;
  liveTracksPlayed: number;
  savedTrackCount: number;
  currentTrackTitle: string;
  currentTrackArtist: string;
  copiedKey: string | null;
  onSaveProfile: (input: {
    displayName: string;
    handle: string;
    avatarTone: ToyTone;
    avatarDataUrl?: string;
    tagline: string;
    city: string;
    socialHandle: string;
    talentHeadline?: string;
    primaryTalent?: string;
    secondaryTalent?: string;
    availableForHire?: boolean;
    preferredSplitPct?: number;
    socialLinks?: ProfileSocialLinks;
  }) => Promise<void>;
  onAddQuizPoints: (points: number, sourceLabel: string) => Promise<void>;
  onRecordReviewSubmitted: () => Promise<void>;
  onShareWrapped: (text: string) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  initialTab?: ClubSubTab;
  songRatings?: SongRatingMap;
  recentTop10Lists?: Top10Ranking[];
  featuredSharedList?: Top10Ranking | null;
  likedTop10Ids?: string[];
  onRateSong?: (trackId: string, rating: number) => void;
  onPublishTop10?: (title: string, trackIds: string[], avgRating?: number) => Promise<Top10Ranking | null>;
  onLikeTop10?: (listId: string) => Promise<void>;
  onPlayTrackIndex?: (trackIdx: number) => void;
  onCopyTop10Share?: (listId: string, title: string) => void;
  dailyVisitHistory?: DailySiteVisitPoint[];
  totalSiteVisits?: number;
  activeHereNow?: number;
  onClaimQuest?: (questId: string) => Promise<void>;
  savedTrackIds?: string[];
  catalogTracks?: SoundCloudTrackItem[];
  viewMode?: 'profile' | 'games' | 'vip';
  socialWallSlot?: React.ReactNode;
  analyticsSlot?: React.ReactNode;
  talentMarketSlot?: React.ReactNode;
  unreadMentionCount?: number;
  trackListenMap?: Record<string, { seconds: number; title: string; artist: string; genre: string }>;
  checkedInToday?: boolean;
  onDailyCheckIn?: () => Promise<void>;
  isOfficialMember?: boolean;
  memberTier?: string;
  portfolioItems?: TalentPortfolioItem[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  onClaimReferralCode?: (code: string) => Promise<boolean>;
  onShowToast?: (title: string, subtitle?: string) => void;
  onPreviewPublicProfile?: (profile: ListenerProfile) => void;
  renderSocialWall?: (slots: {
    leaderboardSlot: React.ReactNode;
    analyticsSlot?: React.ReactNode;
    profileSlot?: React.ReactNode;
    leaderboardCount: number;
  }) => React.ReactNode;
}

export type ClubSubTab =
  | 'profile'
  | 'dailyActivity'
  | 'stats'
  | 'leaderboard'
  | 'socialWall'
  | 'artistryAnalytics'
  | 'talentMarket'
  | 'cashin'
  | 'wrapped'
  | 'top10'
  | 'race'
  | 'trivia'
  | 'achievements'
  | 'tasks';

type VipSubView =
  | 'menu'
  | 'analytics'
  | 'social'
  | 'leaderboard'
  | 'talent';

type ProfileSectionKey =
  | 'wrapped'
  | 'achievements'
  | 'stats';

type GamesSectionKey =
  | 'tasks'
  | 'race'
  | 'trivia'
  | 'top10';
type LeaderboardSort = VipLeaderboardSort;

export function ListenerClubModal({
  profile,
  leaderboard,
  leaderboardLoading,
  leaderboardTotalCount,
  liveListenSeconds,
  liveTracksPlayed,
  savedTrackCount,
  currentTrackTitle,
  copiedKey,
  onSaveProfile,
  onAddQuizPoints,
  onRecordReviewSubmitted: _onRecordReviewSubmitted,
  onShareWrapped,
  onNavigateModal,
  onTriggerHaptic,
  initialTab,
  songRatings = {},
  recentTop10Lists = [],
  featuredSharedList = null,
  likedTop10Ids = [],
  onRateSong,
  onPublishTop10,
  onLikeTop10,
  onPlayTrackIndex,
  onCopyTop10Share,
  totalSiteVisits = 1,
  activeHereNow = 1,
  onClaimQuest,
  savedTrackIds = [],
  catalogTracks,
  viewMode = 'profile',
  socialWallSlot,
  analyticsSlot,
  talentMarketSlot,
  unreadMentionCount = 0,
  trackListenMap,
  checkedInToday = false,
  onDailyCheckIn,
  isOfficialMember = false,
  memberTier,
  portfolioItems = [],
  profileReviews = [],
  ugcBookings = [],
  onClaimReferralCode,
  onShowToast,
  onPreviewPublicProfile,
  renderSocialWall,
}: ListenerClubModalProps) {
  const allCatalog =
    catalogTracks && catalogTracks.length > 0 ? catalogTracks : SOUNDCLOUD_ALL_109_TRACKS;
  const isUserProfileMode = viewMode === 'profile';
  const isGamesMode = viewMode === 'games';
  const isVipClubMode = viewMode === 'vip';
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [vipSubView, setVipSubView] = useState<VipSubView>(() =>
    initialTab === 'talentMarket' ? 'talent' : 'social'
  );

  const navigateVipSubView = (next: VipSubView) => {
    setVipSubView(next);
    onTriggerHaptic(8);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  const [profileSubView, setProfileSubView] = useState<'menu' | ProfileSectionKey>(() => {
    if (
      initialTab === 'stats' ||
      initialTab === 'wrapped' ||
      initialTab === 'achievements'
    ) {
      return initialTab;
    }
    return 'menu';
  });

  const [gamesSubView, setGamesSubView] = useState<'menu' | GamesSectionKey>(() => {
    if (
      initialTab === 'tasks' ||
      initialTab === 'race' ||
      initialTab === 'trivia' ||
      initialTab === 'top10'
    ) {
      return initialTab;
    }
    return 'menu';
  });

  useEffect(() => {
    if (viewMode === 'profile') {
      if (
        initialTab === 'stats' ||
        initialTab === 'wrapped' ||
        initialTab === 'achievements'
      ) {
        setProfileSubView(initialTab);
      } else {
        setProfileSubView('menu');
      }
    } else if (viewMode === 'games') {
      if (
        initialTab === 'tasks' ||
        initialTab === 'race' ||
        initialTab === 'trivia' ||
        initialTab === 'top10'
      ) {
        setGamesSubView(initialTab);
      } else {
        setGamesSubView('menu');
      }
    } else if (viewMode === 'vip') {
      setVipSubView(initialTab === 'talentMarket' ? 'talent' : 'social');
      if (
        initialTab === 'stats' ||
        initialTab === 'wrapped' ||
        initialTab === 'achievements'
      ) {
        setProfileSubView(initialTab);
      } else {
        setProfileSubView('menu');
      }
    }
  }, [viewMode, initialTab]);

  const navigateProfileSubView = (next: 'menu' | ProfileSectionKey) => {
    setProfileSubView(next);
    onTriggerHaptic(8);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateGamesSubView = (next: 'menu' | GamesSectionKey) => {
    setGamesSubView(next);
    onTriggerHaptic(8);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [sortBy, setSortBy] = useState<LeaderboardSort>('score');
  const [activityDays, setActivityDays] = useState<7 | 14 | 30>(7);
  const [statsChartView, setStatsChartView] = useState<'milestones' | 'trend'>('milestones');
  const [wrappedPngPreview, setWrappedPngPreview] = useState<string | null>(null);
  const [claimingQuestId, setClaimingQuestId] = useState<string | null>(null);

  // Public User Profile Inspector State (Followers, Comments, Reactions)
  const [inspectedProfileId, setInspectedProfileId] = useState<string | null>(null);
  const [followedProfileIds, setFollowedProfileIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('biggs_followed_profiles_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [profileReactions, setProfileReactions] = useState<
    Record<string, { fire: number; crown: number; vibe: number; userPicked?: string }>
  >(() => {
    try {
      const raw = localStorage.getItem('biggs_profile_reactions_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [profileCommentsMap, setProfileCommentsMap] = useState<
    Record<string, { id: string; author: string; text: string; createdAt: string }[]>
  >(() => {
    try {
      const raw = localStorage.getItem('biggs_profile_comments_v1');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [profileCommentDraft, setProfileCommentDraft] = useState('');

  const toggleFollowMember = (targetId: string) => {
    setFollowedProfileIds((prev) => {
      const next = prev.includes(targetId)
        ? prev.filter((id) => id !== targetId)
        : [...prev, targetId];
      try {
        localStorage.setItem('biggs_followed_profiles_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    onTriggerHaptic(8);
  };

  const toggleProfileReaction = (targetId: string, kind: 'fire' | 'crown' | 'vibe') => {
    setProfileReactions((prev) => {
      const cur = prev[targetId] || { fire: 0, crown: 0, vibe: 0 };
      const already = cur.userPicked === kind;
      const nextEntry = {
        ...cur,
        [kind]: Math.max(0, (cur[kind] || 0) + (already ? -1 : 1)),
        userPicked: already ? undefined : kind,
      };
      const nextMap = { ...prev, [targetId]: nextEntry };
      try {
        localStorage.setItem('biggs_profile_reactions_v1', JSON.stringify(nextMap));
      } catch {}
      return nextMap;
    });
    onTriggerHaptic(6);
  };

  const handleAddProfileComment = (targetId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = profileCommentDraft.trim().slice(0, 260);
    if (!text) return;
    const newComment = {
      id: `pc_${Date.now()}`,
      author: profile ? `${profile.displayName} (${profile.handle})` : 'Guest Listener',
      text,
      createdAt: new Date().toISOString(),
    };
    setProfileCommentsMap((prev) => {
      const next = { ...prev, [targetId]: [newComment, ...(prev[targetId] || [])].slice(0, 25) };
      try {
        localStorage.setItem('biggs_profile_comments_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    setProfileCommentDraft('');
    onTriggerHaptic(8);
  };

  const inspectedMember = useMemo(() => {
    if (!inspectedProfileId) return null;
    if (profile && profile.profileId === inspectedProfileId) return profile;
    return leaderboard.find((m) => m.profileId === inspectedProfileId) || null;
  }, [inspectedProfileId, profile, leaderboard]);

  useEffect(() => {
    if (!initialTab) return;
    if (
      initialTab === 'stats' ||
      initialTab === 'wrapped' ||
      initialTab === 'achievements'
    ) {
      setProfileSubView(initialTab);
    } else if (
      initialTab === 'tasks' ||
      initialTab === 'race' ||
      initialTab === 'trivia' ||
      initialTab === 'top10'
    ) {
      setGamesSubView(initialTab);
    } else if (initialTab === 'socialWall') {
      setVipSubView('social');
    } else if (initialTab === 'profile' || initialTab === 'dailyActivity') {
      setProfileSubView('menu');
    }
  }, [initialTab]);

  // Trivia, Guess-the-Song & Flashcards state
  const [triviaMode, setTriviaMode] = useState<'quiz' | 'guess_song' | 'flashcards'>('quiz');
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [answeredKeys, setAnsweredKeys] = useState<string[]>(() => loadAnsweredTriviaIds());
  const [flashcardIndex, setFlashcardIndex] = useState<number>(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState<boolean>(false);
  const [flashcardBusy, setFlashcardBusy] = useState<boolean>(false);
  const [guessIdx, setGuessIdx] = useState<number>(0);
  const [guessSelected, setGuessSelected] = useState<string | null>(null);
  const [guessFeedback, setGuessFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [guessPlaying, setGuessPlaying] = useState(false);
  const guessAudioRef = React.useRef<HTMLAudioElement | null>(null);

  const [reviews, setReviews] = useState<ListenerReview[]>([]);

  useEffect(() => {
    const unsubReviews = subscribeListenerReviews(setReviews);
    return () => unsubReviews();
  }, []);

  useEffect(() => {
    return () => {
      if (guessAudioRef.current) {
        guessAudioRef.current.pause();
        guessAudioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isGamesMode || gamesSubView !== 'trivia' || triviaMode !== 'guess_song') {
      if (guessAudioRef.current) {
        guessAudioRef.current.pause();
      }
      setGuessPlaying(false);
    }
  }, [isGamesMode, gamesSubView, triviaMode]);

  const effectiveListenSeconds = Math.max(
    profile?.totalListenSeconds || 0,
    liveListenSeconds
  );
  const effectiveTracksPlayed = Math.max(
    profile?.tracksPlayed || 0,
    liveTracksPlayed
  );
  const completedTaskIds = profile?.completedTaskIds || [];
  const unlockedAchievementIds = profile?.unlockedAchievementIds || [];
  const completedQuestIds = profile?.completedQuestIds || [];
  const clubPoints = profile?.clubPoints ?? Math.round((profile?.xpScore || 0) * 1.25);
  const quizPoints = profile?.quizPoints || 0;
  const reviewsCount = profile?.reviewsCount || 0;
  const xpScore = profile?.xpScore || 0;
  const mentionsSentCount = useMemo(
    () => loadMentionsSentCount(),
    [profile?.updatedAt, xpScore]
  );

  const levelInfo = useMemo(() => computeLevelInfo(xpScore), [xpScore]);
  const clubScoreProgress = useMemo(() => computeClubScoreProgress(xpScore), [xpScore]);

  const dailyActivityData = useMemo(
    () =>
      buildDailyActivitySeries({
        days: activityDays,
        liveListenSeconds: effectiveListenSeconds,
        streakDays: profile?.streakDays || 1,
        tracksPlayed: effectiveTracksPlayed,
        remoteActivityMap: profile?.dailyActivityMap,
      }),
    [
      activityDays,
      effectiveListenSeconds,
      profile?.streakDays,
      profile?.dailyActivityMap,
      effectiveTracksPlayed,
    ]
  );

  const thirtyDayActivityData = useMemo(
    () =>
      buildDailyActivitySeries({
        days: 30,
        liveListenSeconds: effectiveListenSeconds,
        streakDays: profile?.streakDays || 1,
        tracksPlayed: effectiveTracksPlayed,
        remoteActivityMap: profile?.dailyActivityMap,
      }),
    [
      effectiveListenSeconds,
      profile?.streakDays,
      profile?.dailyActivityMap,
      effectiveTracksPlayed,
    ]
  );

  const profileKeyPrefix = profile?.profileId || 'guest';

  const currentQuestion = TRIVIA_QUESTIONS[quizIndex] || TRIVIA_QUESTIONS[0];
  const currentQuestionKey = `${profileKeyPrefix}:q:${currentQuestion.id}`;
  const isCurrentQuestionMastered = answeredKeys.includes(currentQuestionKey);

  const currentGuess = GUESS_SONG_CHALLENGES[guessIdx] || GUESS_SONG_CHALLENGES[0];
  const currentGuessKey = `${profileKeyPrefix}:gs:${currentGuess.id}`;
  const isCurrentGuessMastered = answeredKeys.includes(currentGuessKey);

  const currentFlashcard = FLASHCARD_ITEMS[flashcardIndex] || FLASHCARD_ITEMS[0];
  const currentFlashcardKey = `${profileKeyPrefix}:fc:${currentFlashcard.id}`;
  const isCurrentCardStudied = answeredKeys.includes(currentFlashcardKey);

  const cityStandings = useMemo(() => {
    const map = new Map<string, { city: string; totalXp: number; fans: number }>();
    for (const p of leaderboard) {
      const c = (p.city || 'Nashville, TN').trim() || 'Nashville, TN';
      const prev = map.get(c) || { city: c, totalXp: 0, fans: 0 };
      prev.totalXp += p.xpScore || 0;
      prev.fans += 1;
      map.set(c, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.totalXp - a.totalXp);
  }, [leaderboard]);

  const marketplaceStatsByProfile = useMemo(() => {
    const map: Record<string, MarketplaceProfileStats> = {};
    for (const p of leaderboard) {
      map[p.profileId] = computeMarketplaceProfileStats(p, ugcBookings);
    }
    return map;
  }, [leaderboard, ugcBookings]);

  const scoreByProfile = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of leaderboard) {
      map[p.profileId] = computeProfileCoreMetrics({
        profile: p,
        bookings: ugcBookings,
        profileReviews,
      }).score;
    }
    return map;
  }, [leaderboard, ugcBookings, profileReviews]);

  const sortedLeaderboard = useMemo(() => {
    const copy = [...leaderboard];
    copy.sort((a, b) => {
      const aMp = marketplaceStatsByProfile[a.profileId];
      const bMp = marketplaceStatsByProfile[b.profileId];

      if (sortBy === 'score') {
        return (
          (scoreByProfile[b.profileId] || 0) - (scoreByProfile[a.profileId] || 0) ||
          (bMp?.marketplaceVolumeUsd || 0) - (aMp?.marketplaceVolumeUsd || 0) ||
          (b.winsCount || 0) - (a.winsCount || 0) ||
          (b.xpScore || 0) - (a.xpScore || 0)
        );
      }
      if (sortBy === 'volume') {
        return (
          (bMp?.marketplaceVolumeUsd || 0) - (aMp?.marketplaceVolumeUsd || 0) ||
          (bMp?.highestDealUsd || 0) - (aMp?.highestDealUsd || 0) ||
          (b.winsCount || 0) - (a.winsCount || 0) ||
          (b.xpScore || 0) - (a.xpScore || 0)
        );
      }
      if (sortBy === 'highest_deal') {
        return (
          (bMp?.highestDealUsd || 0) - (aMp?.highestDealUsd || 0) ||
          (bMp?.marketplaceVolumeUsd || 0) - (aMp?.marketplaceVolumeUsd || 0) ||
          (b.winsCount || 0) - (a.winsCount || 0) ||
          (b.xpScore || 0) - (a.xpScore || 0)
        );
      }
      if (sortBy === 'most_deals') {
        const aDeals = Math.max(aMp?.totalCollabsCount || 0, aMp?.completedCollabsCount || 0);
        const bDeals = Math.max(bMp?.totalCollabsCount || 0, bMp?.completedCollabsCount || 0);
        return (
          bDeals - aDeals ||
          (bMp?.marketplaceVolumeUsd || 0) - (aMp?.marketplaceVolumeUsd || 0) ||
          (bMp?.highestDealUsd || 0) - (aMp?.highestDealUsd || 0) ||
          (b.xpScore || 0) - (a.xpScore || 0)
        );
      }
      if (sortBy === 'creator_collabs') {
        return (
          (bMp?.creatorCollabsCount || 0) - (aMp?.creatorCollabsCount || 0) ||
          (bMp?.totalCollabsCount || 0) - (aMp?.totalCollabsCount || 0) ||
          (bMp?.marketplaceVolumeUsd || 0) - (aMp?.marketplaceVolumeUsd || 0) ||
          (b.xpScore || 0) - (a.xpScore || 0)
        );
      }
      if (sortBy === 'brand_collabs') {
        return (
          (bMp?.brandCollabsCount || 0) - (aMp?.brandCollabsCount || 0) ||
          (bMp?.marketplaceVolumeUsd || 0) - (aMp?.marketplaceVolumeUsd || 0) ||
          (bMp?.totalCollabsCount || 0) - (aMp?.totalCollabsCount || 0) ||
          (b.xpScore || 0) - (a.xpScore || 0)
        );
      }
      if (sortBy === 'wins') {
        return (
          (b.winsCount || 0) - (a.winsCount || 0) ||
          b.xpScore - a.xpScore ||
          b.streakDays - a.streakDays
        );
      }
      if (sortBy === 'time') {
        return b.totalListenSeconds - a.totalListenSeconds || b.xpScore - a.xpScore;
      }
      if (sortBy === 'streak') {
        return b.streakDays - a.streakDays || b.winsCount - a.winsCount || b.xpScore - a.xpScore;
      }
      return b.xpScore - a.xpScore;
    });
    return copy;
  }, [leaderboard, sortBy, marketplaceStatsByProfile, scoreByProfile]);

  const userRank = useMemo(() => {
    if (!profile) return null;
    const idx = sortedLeaderboard.findIndex((p) => p.profileId === profile.profileId);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedLeaderboard, profile]);

  const playlistsMade = useMemo(() => {
    if (!profile) return 0;
    return recentTop10Lists.filter(
      (list) =>
        list.profileId === profile.profileId ||
        list.authorHandle.toLowerCase() === profile.handle.toLowerCase()
    ).length;
  }, [recentTop10Lists, profile]);

  const wrappedMinutes =
    effectiveListenSeconds > 0 && effectiveListenSeconds < 60
      ? '<1'
      : String(Math.round(effectiveListenSeconds / 60));

  const wrappedShareText = `My Thewclubbiggs® Wrapped (${profile?.handle || '@listener'}): Score ${clubScoreProgress.score}/100 · ${xpScore.toLocaleString()} pts · ${(profile?.winsCount || 0).toLocaleString()} W's · ${wrappedMinutes} min listened · ${profile?.streakDays || 1}d streak · ${savedTrackCount} songs saved · ${playlistsMade} playlists made`;

  const handleSelectQuizOption = async (optIdx: number) => {
    if (quizFeedback !== null) return;
    setSelectedOptionIdx(optIdx);
    const isCorrect = optIdx === currentQuestion.correctIndex;
    setQuizFeedback(isCorrect ? 'correct' : 'wrong');
    onTriggerHaptic(isCorrect ? [10, 20, 12] : 12);

    if (isCorrect && profile && !isCurrentQuestionMastered) {
      const next = [...answeredKeys, currentQuestionKey];
      setAnsweredKeys(next);
      saveAnsweredTriviaIds(next);
      await onAddQuizPoints(currentQuestion.xpValue, 'Trivia Quiz');
    }
  };

  const handleNextQuestion = () => {
    setSelectedOptionIdx(null);
    setQuizFeedback(null);
    setQuizIndex((prev) => (prev + 1) % TRIVIA_QUESTIONS.length);
    onTriggerHaptic(6);
  };

  const handlePrevQuestion = () => {
    setSelectedOptionIdx(null);
    setQuizFeedback(null);
    setQuizIndex((prev) => (prev - 1 + TRIVIA_QUESTIONS.length) % TRIVIA_QUESTIONS.length);
    onTriggerHaptic(6);
  };

  const handlePlayGuessPreview = () => {
    if (!currentGuess.audioPreviewUrl) return;
    if (guessAudioRef.current) {
      if (guessPlaying) {
        guessAudioRef.current.pause();
        setGuessPlaying(false);
        return;
      }
      guessAudioRef.current.src = currentGuess.audioPreviewUrl;
      guessAudioRef.current.play().then(() => setGuessPlaying(true)).catch(() => {});
      return;
    }
    const audio = new Audio(currentGuess.audioPreviewUrl);
    guessAudioRef.current = audio;
    audio.onended = () => setGuessPlaying(false);
    audio.play().then(() => setGuessPlaying(true)).catch(() => {});
  };

  const handleSelectGuessOption = async (optTitle: string) => {
    if (guessFeedback !== null) return;
    setGuessSelected(optTitle);
    const isCorrect = optTitle === currentGuess.correctTitle;
    setGuessFeedback(isCorrect ? 'correct' : 'wrong');
    onTriggerHaptic(isCorrect ? [10, 20, 12] : 12);
    if (isCorrect && profile && !isCurrentGuessMastered) {
      const next = [...answeredKeys, currentGuessKey];
      setAnsweredKeys(next);
      saveAnsweredTriviaIds(next);
      await onAddQuizPoints(currentGuess.xpValue, 'Guess the Song');
    }
  };

  const handleNextGuess = () => {
    if (guessAudioRef.current) {
      guessAudioRef.current.pause();
    }
    setGuessPlaying(false);
    setGuessSelected(null);
    setGuessFeedback(null);
    setGuessIdx((prev) => (prev + 1) % GUESS_SONG_CHALLENGES.length);
  };

  const handleClaimFlashcard = async () => {
    if (!profile || isCurrentCardStudied || flashcardBusy) return;
    setFlashcardBusy(true);
    try {
      const next = [...answeredKeys, currentFlashcardKey];
      setAnsweredKeys(next);
      saveAnsweredTriviaIds(next);
      await onAddQuizPoints(currentFlashcard.xpValue, 'Flashcard Study');
      onTriggerHaptic([10, 20]);
    } finally {
      setFlashcardBusy(false);
    }
  };

  const handleDownloadWrappedPng = async (payload: WrappedExportPayload) => {
    try {
      const dataUrl = await generateWrappedCardPng({
        profile,
        liveListenSeconds: effectiveListenSeconds,
        savedTrackCount,
        score: clubScoreProgress.score,
        points: xpScore,
        wins: profile?.winsCount || 0,
        streakDays: profile?.streakDays || 1,
        playlistsMade,
        topMixtapeTitle: payload.topMixtapeTitle,
        topMixtapeArtist: payload.topMixtapeArtist,
        topMixtapeArtwork: payload.topMixtapeArtwork,
        topTracks: payload.topTracks,
      });
      if (!dataUrl) return;
      setWrappedPngPreview(dataUrl);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `thewclubbiggs-wrapped-${(profile?.handle || 'listener').replace(/^@/, '')}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onTriggerHaptic([10, 20]);
    } catch {}
  };

  const getQuestProgressVal = (questId: string): number => {
    if (questId === 'quest_listen_2m') return effectiveListenSeconds;
    if (questId === 'quest_tracks_5') return effectiveTracksPlayed;
    if (questId === 'quest_mention_1') return mentionsSentCount;
    if (questId === 'quest_trivia_100') return quizPoints;
    if (questId === 'quest_review_1') return reviewsCount;
    if (questId === 'quest_race_1000') return xpScore;
    return 0;
  };

  const isProfileDetailActive =
    (isUserProfileMode || (isVipClubMode && vipSubView === 'social')) &&
    profileSubView !== 'menu';

  const embeddedSocialProfileSlot = (
    <UserProfileTwoStep
      profile={profile}
      levelInfo={levelInfo}
      xpScore={xpScore}
      clubPoints={clubPoints}
      quizPoints={quizPoints}
      reviewsCount={reviewsCount}
      effectiveListenSeconds={effectiveListenSeconds}
      effectiveTracksPlayed={effectiveTracksPlayed}
      savedTrackCount={savedTrackCount}
      savedTrackIds={savedTrackIds}
      unlockedAchievementIds={unlockedAchievementIds}
      userRank={userRank}
      dailyActivityData={dailyActivityData}
      thirtyDayActivityData={thirtyDayActivityData}
      activityDays={activityDays}
      onChangeActivityDays={setActivityDays}
      songRatings={songRatings}
      recentTop10Lists={recentTop10Lists}
      allCatalog={allCatalog}
      trackListenMap={trackListenMap}
      currentTrackTitle={currentTrackTitle}
      checkedInToday={checkedInToday}
      onDailyCheckIn={onDailyCheckIn}
      isOfficialMember={isOfficialMember}
      memberTier={memberTier}
      portfolioItems={portfolioItems}
      profileReviews={profileReviews}
      allProfiles={leaderboard}
      ugcBookings={ugcBookings}
      onClaimReferralCode={onClaimReferralCode}
      onSaveProfile={onSaveProfile}
      onOpenSection={(section) => navigateProfileSubView(section)}
      onNavigateModal={onNavigateModal}
      onPlayTrackIndex={onPlayTrackIndex}
      onTriggerHaptic={onTriggerHaptic}
      onShowToast={onShowToast}
      onPreviewPublicProfile={onPreviewPublicProfile}
      embeddedInSocial
      onOpenSocialFeed={() => onNavigateModal('club')}
    />
  );

  return (
    <div ref={containerRef} className="space-y-4 animate-fadeIn">
      {/* Header & Main Hub: Two-Step User Profile vs Games & Quests vs Sorted Life OS VIP */}
      {isUserProfileMode ? (
        profileSubView === 'menu' ? (
          <UserProfileTwoStep
            profile={profile}
            levelInfo={levelInfo}
            xpScore={xpScore}
            clubPoints={clubPoints}
            quizPoints={quizPoints}
            reviewsCount={reviewsCount}
            effectiveListenSeconds={effectiveListenSeconds}
            effectiveTracksPlayed={effectiveTracksPlayed}
            savedTrackCount={savedTrackCount}
            savedTrackIds={savedTrackIds}
            unlockedAchievementIds={unlockedAchievementIds}
            userRank={userRank}
            dailyActivityData={dailyActivityData}
            thirtyDayActivityData={thirtyDayActivityData}
            activityDays={activityDays}
            onChangeActivityDays={setActivityDays}
            songRatings={songRatings}
            recentTop10Lists={recentTop10Lists}
            allCatalog={allCatalog}
            trackListenMap={trackListenMap}
            currentTrackTitle={currentTrackTitle}
            checkedInToday={checkedInToday}
            onDailyCheckIn={onDailyCheckIn}
            isOfficialMember={isOfficialMember}
            memberTier={memberTier}
            portfolioItems={portfolioItems}
            profileReviews={profileReviews}
            allProfiles={leaderboard}
            ugcBookings={ugcBookings}
            onClaimReferralCode={onClaimReferralCode}
            onSaveProfile={onSaveProfile}
            onOpenSection={(section) => navigateProfileSubView(section)}
            onNavigateModal={onNavigateModal}
            onPlayTrackIndex={onPlayTrackIndex}
            onTriggerHaptic={onTriggerHaptic}
            onShowToast={onShowToast}
            onPreviewPublicProfile={onPreviewPublicProfile}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 animate-fadeIn">
            <button
              type="button"
              onClick={() => navigateProfileSubView('menu')}
              className="pl-2.5 pr-4 py-2 min-h-[40px] rounded-full bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 shadow-xs text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-[#0F172A]" strokeWidth={2.6} />
              <span>Back to Profile</span>
            </button>

            <span className="text-xs font-bold tracking-tight text-slate-700">
              {profileSubView === 'stats' && 'Listener Music Analytics'}
              {profileSubView === 'wrapped' && 'Wrapped Card'}
              {profileSubView === 'achievements' && 'Levels & Badges'}
            </span>
          </div>
        )
      ) : isGamesMode ? (
        gamesSubView === 'menu' ? (
          <GamesHubStudio
            profile={profile}
            clubPoints={clubPoints}
            xpScore={xpScore}
            quizPoints={quizPoints}
            completedTaskCount={
              LISTENER_TASKS.filter((task) => completedTaskIds.includes(task.id)).length
            }
            completedQuestCount={
              CLUB_QUESTS.filter((quest) => completedQuestIds.includes(quest.id)).length
            }
            recentTop10Count={recentTop10Lists.length}
            onOpenGame={(section) => navigateGamesSubView(section)}
            onNavigateModal={onNavigateModal}
            onTriggerHaptic={onTriggerHaptic}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 animate-fadeIn">
            <button
              type="button"
              onClick={() => navigateGamesSubView('menu')}
              className="pl-2.5 pr-4 py-2 min-h-[40px] rounded-full bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 shadow-xs text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-[#0F172A]" strokeWidth={2.6} />
              <span>Back to Games</span>
            </button>

            <span className="text-xs font-bold tracking-tight text-slate-700">
              {gamesSubView === 'tasks' && "Tasks & W's"}
              {gamesSubView === 'race' && 'Quests'}
              {gamesSubView === 'trivia' && 'Trivia'}
              {gamesSubView === 'top10' && 'Top 10'}
            </span>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {vipSubView === 'menu' ? (
            <VipLifeOsHub
              profile={profile}
              allCatalog={allCatalog}
              totalSiteVisits={totalSiteVisits}
              activeHereNow={activeHereNow}
              topCityName={cityStandings[0]?.city || 'Nashville, TN'}
              leaderboardCount={Math.max(leaderboard.length, leaderboardTotalCount ?? 0)}
              userRank={userRank}
              recentTop10Lists={recentTop10Lists}
              unreadMentionCount={unreadMentionCount}
              effectiveTracksPlayed={effectiveTracksPlayed}
              xpScore={xpScore}
              clubPoints={xpScore}
              xpToNext={levelInfo.xpToNext}
              nextLevel={levelInfo.nextLevel}
              levelTitle={levelInfo.title}
              levelPercent={levelInfo.percent}
              levelNumber={levelInfo.level}
              streakDays={profile?.streakDays || 1}
              checkedInToday={checkedInToday}
              currentTrackTitle={currentTrackTitle}
              dailyActivityData={dailyActivityData}
              onDailyCheckIn={onDailyCheckIn}
              onOpenVipSubView={navigateVipSubView}
              onOpenLeaderboardCategory={(cat) => {
                setSortBy(cat);
                navigateVipSubView('leaderboard');
              }}
              onNavigateModal={onNavigateModal}
              onTriggerHaptic={onTriggerHaptic}
            />
          ) : vipSubView === 'social' ? (
            isProfileDetailActive ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 animate-fadeIn">
                <button
                  type="button"
                  onClick={() => navigateProfileSubView('menu')}
                  className="pl-2.5 pr-4 py-2 min-h-[40px] rounded-full bg-white hover:bg-slate-100 text-[#0F172A] border border-slate-200 shadow-xs text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 text-[#0F172A]" strokeWidth={2.6} />
                  <span>Back to Profile</span>
                </button>

                <span className="text-xs font-bold tracking-tight text-slate-700">
                  {profileSubView === 'stats' && 'Listener Music Analytics'}
                  {profileSubView === 'wrapped' && 'Wrapped Card'}
                  {profileSubView === 'achievements' && 'Levels & Badges'}
                </span>
              </div>
            ) : (
              <div className="wclub-vip-intro-banner rounded-[22px] bg-white/82 backdrop-blur-md border border-white/90 px-4 py-3 shadow-[0_8px_24px_rgba(15,23,42,0.06)] flex flex-wrap items-center justify-between gap-2.5 animate-fadeIn">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold tracking-tight text-[#141729]">
                      The WClub Biggs VIP
                    </span>
                    <span className="text-[13px] font-semibold text-teal-700">
                      · WClub Social Mini-Ecosystem
                    </span>
                  </div>
                  <p className="text-[13px] text-slate-600 leading-snug mt-0.5">
                    Everything in one spot: For You, User Profile &amp; Onboarding, Talent &amp; Deals, and Analytics.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      onNavigateModal('profile');
                    }}
                    className="h-8 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[13px] font-bold cursor-pointer transition-colors"
                  >
                    {profile ? 'My Profile' : 'Quick Profile Setup'}
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/60 animate-fadeIn">
              <button
                type="button"
                onClick={() => navigateVipSubView('social')}
                className="pl-2.5 pr-4 py-2 min-h-[40px] rounded-full bg-white/75 hover:bg-white/95 backdrop-blur-md text-[#18162B] border border-white/85 shadow-sm text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-[#18162B]" strokeWidth={2.6} />
                <span>Back to WClub Social</span>
              </button>

              <span className="text-xs font-extrabold tracking-tight text-[#433E66] bg-white/60 backdrop-blur-md border border-white/75 px-3 py-1.5 rounded-full">
                {vipSubView === 'analytics' && 'Artist Music & Site Analytics'}
                {vipSubView === 'leaderboard' && 'Global Leaderboards'}
                {vipSubView === 'talent' && 'Talent, Deals & UGC Marketplace'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* GROUPED ARTIST MUSIC ANALYTICS & SITE ANALYTICS INSIDE THE WCLUB BIGGS VIP */}
      {isVipClubMode && vipSubView === 'analytics' && analyticsSlot && (
        <div className="rounded-3xl bg-[#111216] text-white p-4 sm:p-5 border border-slate-200/70 shadow-xl animate-fadeIn">
          {analyticsSlot}
        </div>
      )}

      {/* UNIFIED TALENT, DEALS & UGC MARKETPLACE INSIDE THE WCLUB BIGGS VIP */}
      {isVipClubMode && vipSubView === 'talent' && talentMarketSlot && (
        <div className="rounded-[28px] bg-[#F8FAFC] text-[#0F172A] p-3.5 sm:p-5 border border-slate-200 shadow-lg animate-fadeIn">
          {talentMarketSlot}
        </div>
      )}

      {/* EMBEDDED WCLUB SOCIAL MINI-ECOSYSTEM (Includes Unified Profile & Onboarding, Leaderboards & Analytics) */}
      {isVipClubMode && vipSubView === 'social' && (
        <div
          className={
            isProfileDetailActive
              ? 'hidden'
              : 'rounded-2xl sm:rounded-[28px] bg-white border border-slate-200/80 shadow-[0_14px_38px_rgba(15,23,42,0.08)] overflow-x-clip animate-fadeIn'
          }
        >
          {renderSocialWall
            ? renderSocialWall({
                leaderboardSlot: (
                  <VipLeaderboardStudio
                    profile={profile}
                    sortedLeaderboard={sortedLeaderboard}
                    leaderboardLoading={leaderboardLoading}
                    sortBy={sortBy}
                    userRank={userRank}
                    ugcBookings={ugcBookings}
                    marketplaceStatsByProfile={marketplaceStatsByProfile}
                    scoreByProfile={scoreByProfile}
                    onSelectSort={setSortBy}
                    onInspectProfile={setInspectedProfileId}
                    onOpenMarketplace={() => onNavigateModal('talent')}
                    onPlayCareer={() => onNavigateModal('shop')}
                    onCreateProfile={() => onNavigateModal('profile')}
                    onTriggerHaptic={onTriggerHaptic}
                  />
                ),
                analyticsSlot,
                profileSlot: embeddedSocialProfileSlot,
                leaderboardCount: Math.max(leaderboard.length, leaderboardTotalCount ?? 0),
              })
            : socialWallSlot || (
                <button
                  type="button"
                  onClick={() => onNavigateModal('media')}
                  className="toy-btn toy-copper px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
                >
                  Open WClub Social
                </button>
              )}
        </div>
      )}

      {/* PUBLIC USER PROFILE INSPECTOR (Achievements, Favorites, Reviews, Playlists, Followers, Comments & Reactions) */}
      {inspectedMember && (() => {
        const isSelfInspected = profile?.profileId === inspectedMember.profileId;
        const memberLvl = computeLevelInfo(inspectedMember.xpScore || 0);
        const memberBadges = ACHIEVEMENT_DEFINITIONS.filter((a) =>
          (inspectedMember.unlockedAchievementIds || []).includes(a.id)
        );
        const memberReviews = reviews.filter(
          (r) =>
            r.authorHandle.toLowerCase() === inspectedMember.handle.toLowerCase() ||
            r.authorName.toLowerCase() === inspectedMember.displayName.toLowerCase()
        );
        const memberPlaylists = recentTop10Lists.filter(
          (list) =>
            list.authorHandle.toLowerCase() === inspectedMember.handle.toLowerCase() ||
            list.profileId === inspectedMember.profileId
        );
        const favIds = isSelfInspected
          ? Array.from(new Set([...savedTrackIds, ...(inspectedMember.top10TrackIds || [])]))
          : inspectedMember.top10TrackIds || [];
        const memberFavoriteTracks = favIds
          .map((id) => allCatalog.find((t) => t.id === id))
          .filter((t): t is SoundCloudTrackItem => Boolean(t))
          .slice(0, 6);
        const isFollowing = followedProfileIds.includes(inspectedMember.profileId);
        const baseFollowers =
          12 +
          (inspectedMember.winsCount || 0) * 3 +
          (inspectedMember.reviewsCount || 0) * 2 +
          (inspectedMember.unlockedAchievementIds?.length || 0);
        const followerCount = baseFollowers + (isFollowing ? 1 : 0);
        const reacts = profileReactions[inspectedMember.profileId] || {
          fire: 4 + (inspectedMember.winsCount || 0),
          crown: 2 + Math.floor((inspectedMember.streakDays || 1) / 2),
          vibe: 3,
        };
        const memberComments = profileCommentsMap[inspectedMember.profileId] || [];

        return (
          <div className="rounded-2xl border-2 border-[#D4AF37]/60 bg-gradient-to-br from-[#21160D] via-[#12100E] to-[#0B1D2C] p-4 sm:p-5 space-y-4 shadow-2xl animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {inspectedMember.avatarDataUrl ? (
                  <img
                    src={inspectedMember.avatarDataUrl}
                    alt={`${inspectedMember.displayName} avatar`}
                    className="w-11 h-11 rounded-full object-cover border-2 border-[#F3E5AB]/70 shrink-0 shadow-md"
                  />
                ) : (
                  <ToyIconPlate tone={inspectedMember.avatarTone || 'orange'} size="lg">
                    <span className="text-sm font-extrabold uppercase">
                      {inspectedMember.displayName.slice(0, 2)}
                    </span>
                  </ToyIconPlate>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-lg font-bold text-white truncate">
                      {inspectedMember.displayName}
                    </h3>
                    <span className="text-[13px] font-mono text-[#F3E5AB]">
                      {inspectedMember.handle}
                    </span>
                    <span className="text-[12px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/12 text-white">
                      Lvl {memberLvl.level} · {memberLvl.title}
                    </span>
                  </div>
                  <div className="text-xs text-white/70 mt-0.5 flex flex-wrap items-center gap-2 tabular-nums">
                    <span>{inspectedMember.winsCount || 0} W&apos;s</span>
                    <span>·</span>
                    <span>{(inspectedMember.clubPoints || 0).toLocaleString()} Club Pts</span>
                    <span>·</span>
                    <span>{followerCount} Followers</span>
                    {inspectedMember.city && (
                      <>
                        <span>·</span>
                        <span>{inspectedMember.city}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isSelfInspected && (
                  <button
                    type="button"
                    onClick={() => toggleFollowMember(inspectedMember.profileId)}
                    className={`toy-btn pl-2.5 pr-3.5 py-1.5 min-h-[38px] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                      isFollowing ? 'toy-teal' : 'toy-orange'
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectedProfileId(null)}
                  className="min-h-[38px] px-3 rounded-full bg-[#FAF7F0] hover:bg-white text-[#111318] border-2 border-[#E5C158] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 shadow-md active:scale-95 transition-transform"
                  aria-label="Close user profile"
                >
                  <X className="w-3.5 h-3.5 text-[#111318]" strokeWidth={3} />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* TheWclubbiggs Branded Profile Link Strip */}
            <div className="rounded-xl bg-black/55 border border-white/12 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="w-3.5 h-3.5 text-[#35C8C2] shrink-0" />
                <span className="text-[13px] font-mono font-bold text-[#F3E5AB] truncate">
                  {buildBrandedProfileDisplay(
                    inspectedMember.handle,
                    inspectedMember.displayName
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  onTriggerHaptic(6);
                  const url = buildShareableProfileUrl(
                    inspectedMember.handle,
                    inspectedMember.displayName
                  );
                  const branded = buildBrandedProfileDisplay(
                    inspectedMember.handle,
                    inspectedMember.displayName
                  );
                  try {
                    await navigator.clipboard.writeText(url);
                    onShowToast?.('TheWclubbiggs Link Copied', branded);
                  } catch {
                    onShowToast?.('Profile Link', url);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/18 text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                <Copy className="w-3 h-3" />
                <span>Copy Link</span>
              </button>
            </div>

            {/* Quick Reactions Row */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'fire', label: 'Fire', count: reacts.fire, tone: 'toy-orange' },
                  { key: 'crown', label: 'Crown W', count: reacts.crown, tone: 'toy-copper' },
                  { key: 'vibe', label: 'Good Taste', count: reacts.vibe, tone: 'toy-teal' },
                ] as const
              ).map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => toggleProfileReaction(inspectedMember.profileId, r.key)}
                  className={`toy-btn px-3 py-1 rounded-full text-[13px] font-bold cursor-pointer tabular-nums ${
                    reacts.userPicked === r.key ? r.tone : 'toy-black'
                  }`}
                >
                  {r.label} ({r.count})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Achievements */}
              <div className="rounded-xl bg-black/55 border border-white/12 p-3 space-y-2">
                <div className="text-[12px] font-mono uppercase tracking-wider text-[#F3E5AB] font-bold">
                  Achievements ({memberBadges.length}/{ACHIEVEMENT_DEFINITIONS.length})
                </div>
                {memberBadges.length === 0 ? (
                  <p className="text-xs text-white/55">
                    Working toward first badge — currently {(inspectedMember.xpScore || 0).toLocaleString()} Pts.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {memberBadges.slice(0, 8).map((b) => (
                      <span
                        key={b.id}
                        className="px-2.5 py-1 rounded-full bg-white/10 border border-[#D4AF37]/35 text-[13px] font-semibold text-white"
                      >
                        {b.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Favorite Songs */}
              <div className="rounded-xl bg-black/55 border border-white/12 p-3 space-y-2">
                <div className="text-[12px] font-mono uppercase tracking-wider text-[#FF9C59] font-bold">
                  Favorite Songs &amp; Rotation
                </div>
                {memberFavoriteTracks.length > 0 ? (
                  <div className="space-y-1.5">
                    {memberFavoriteTracks.map((trk) => (
                      <div
                        key={trk.id}
                        className="flex items-center justify-between gap-2 text-xs text-white/90"
                      >
                        <span className="truncate">
                          {trk.title} <span className="text-white/50">· {trk.artist}</span>
                        </span>
                        {onPlayTrackIndex && (
                          <button
                            type="button"
                            onClick={() => onPlayTrackIndex(trk.index - 1)}
                            className="toy-btn toy-orange px-2 py-0.5 rounded-full text-[12px] font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>Play</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : inspectedMember.topTrackTitle ? (
                  <div className="text-xs text-white/85">
                    #1 Most Played: <strong>{inspectedMember.topTrackTitle}</strong>{' '}
                    <span className="text-white/55">· {inspectedMember.topArtist || 'mrbiggs717o'}</span>
                  </div>
                ) : (
                  <p className="text-xs text-white/55">No favorite songs pinned yet.</p>
                )}
              </div>

              {/* Public Playlists */}
              <div className="rounded-xl bg-black/55 border border-white/12 p-3 space-y-2">
                <div className="text-[12px] font-mono uppercase tracking-wider text-[#35C8C2] font-bold">
                  Public Playlists ({memberPlaylists.length})
                </div>
                {memberPlaylists.length === 0 ? (
                  <p className="text-xs text-white/55">
                    No public Top 10 playlists published yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {memberPlaylists.slice(0, 3).map((pl) => (
                      <div
                        key={pl.listId}
                        className="flex items-center justify-between gap-2 text-xs text-white/90"
                      >
                        <span className="truncate font-semibold">{pl.title}</span>
                        <span className="text-[12px] font-mono text-white/55 shrink-0">
                          {pl.trackIds.length} tracks · {pl.likes} likes
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Music Reviews */}
              <div className="rounded-xl bg-black/55 border border-white/12 p-3 space-y-2">
                <div className="text-[12px] font-mono uppercase tracking-wider text-[#E69566] font-bold">
                  Music Reviews ({memberReviews.length})
                </div>
                {memberReviews.length === 0 ? (
                  <p className="text-xs text-white/55">
                    No public track reviews posted yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {memberReviews.slice(0, 2).map((rev) => (
                      <div key={rev.id} className="text-xs space-y-0.5">
                        <div className="font-semibold text-white truncate">
                          {rev.targetLabel} · {rev.rating}/5 ★
                        </div>
                        <p className="text-[13px] text-white/65 line-clamp-2">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Profile Wall Comments */}
            <div className="rounded-xl bg-black/55 border border-white/12 p-3 space-y-2.5">
              <div className="text-[12px] font-mono uppercase tracking-wider text-white/70 font-bold inline-flex items-center gap-1.5">
                <MessageCircle className="w-3 h-3 text-[#35C8C2]" />
                <span>Profile Comments ({memberComments.length})</span>
              </div>
              <form
                onSubmit={(e) => handleAddProfileComment(inspectedMember.profileId, e)}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={260}
                  value={profileCommentDraft}
                  onChange={(e) => setProfileCommentDraft(e.target.value)}
                  placeholder={`Leave a comment for ${inspectedMember.displayName}...`}
                  className="flex-1 bg-black/75 border border-white/20 rounded-full px-3.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF9C59]"
                />
                <button
                  type="submit"
                  disabled={!profileCommentDraft.trim()}
                  className="toy-btn toy-teal px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-45 whitespace-nowrap"
                >
                  Comment
                </button>
              </form>
              {memberComments.length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                  {memberComments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg bg-white/[0.04] px-3 py-1.5 text-xs flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px] font-mono text-white/55">
                        <span className="text-[#F3E5AB] font-bold">{c.author}</span>
                        <span>{formatRelativeTime(c.createdAt)}</span>
                      </div>
                      <p className="text-white/85">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Peer Profile Reviews (Rate & Review this Member's Profile) */}
            <ProfileReviewsSection
              targetProfileId={inspectedMember.profileId}
              targetName={inspectedMember.displayName}
              targetHandle={inspectedMember.handle}
              currentProfile={profile}
              reviews={profileReviews}
              theme="dark"
              onRequestCreateProfile={() => {
                setInspectedProfileId(null);
                onNavigateModal('profile');
              }}
              onTriggerHaptic={onTriggerHaptic}
              onShowToast={onShowToast}
            />
          </div>
        );
      })()}

      <div
        className={
          isProfileDetailActive || (isGamesMode && gamesSubView !== 'menu')
            ? 'rounded-3xl bg-[#111216] text-white p-4 sm:p-5 border border-slate-200/70 shadow-xl space-y-4'
            : 'space-y-4'
        }
      >

      {/* 30-Day Habit Tracker now lives inline in frosted glass directly on UserProfileTwoStep */}

      {/* USER PROFILE SECTION 1: PERSONAL STATS & RECHARTS MILESTONES */}
      {isProfileDetailActive && profileSubView === 'stats' && (() => {
        const storedListenMap =
          trackListenMap && Object.keys(trackListenMap).length > 0
            ? trackListenMap
            : loadTrackListenMap();
        const listenedEntries = Object.entries(storedListenMap)
          .map(([id, entry]) => ({ id, ...entry }))
          .filter((entry) => entry.seconds > 0)
          .sort((a, b) => b.seconds - a.seconds);

        // Aggregate Top Genres by listening time (seconds -> minutes), with graceful catalog fallback when user hasn't streamed yet
        const genreTotals = new Map<string, { genre: string; seconds: number; tracks: number }>();
        listenedEntries.forEach((entry) => {
          const cleanGenre = (entry.genre || 'Hip-Hop / Rap').trim();
          const prev = genreTotals.get(cleanGenre) || { genre: cleanGenre, seconds: 0, tracks: 0 };
          genreTotals.set(cleanGenre, {
            genre: cleanGenre,
            seconds: prev.seconds + entry.seconds,
            tracks: prev.tracks + 1,
          });
        });

        const hasPersonalGenreData = genreTotals.size > 0;
        let topGenresData = Array.from(genreTotals.values())
          .sort((a, b) => b.seconds - a.seconds)
          .slice(0, 6)
          .map((item) => ({
            genre: item.genre.length > 16 ? `${item.genre.slice(0, 15)}…` : item.genre,
            fullGenre: item.genre,
            minutes: Math.max(0.1, Number((item.seconds / 60).toFixed(1))),
            seconds: item.seconds,
            tracks: item.tracks,
          }));

        if (!hasPersonalGenreData) {
          const catalogGenreCounts = new Map<string, number>();
          allCatalog.forEach((t) => {
            const g = (t.genre || 'Hip-Hop / Rap').trim();
            catalogGenreCounts.set(g, (catalogGenreCounts.get(g) || 0) + 1);
          });
          topGenresData = Array.from(catalogGenreCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([genre, count]) => ({
              genre: genre.length > 16 ? `${genre.slice(0, 15)}…` : genre,
              fullGenre: genre,
              minutes: count,
              seconds: 0,
              tracks: count,
            }));
        }

        const primaryTopGenre = hasPersonalGenreData
          ? topGenresData[0]?.fullGenre || profile?.topGenre || 'Hip-Hop / Rap'
          : profile?.topGenre || topGenresData[0]?.fullGenre || 'Hip-Hop / Rap';

        const ratedTracksCount = Object.keys(songRatings || {}).length;
        const totalMinutesListened = Math.max(
          0,
          Number((effectiveListenSeconds / 60).toFixed(1))
        );
        const milestoneChartData = [
          {
            label: 'Songs Played',
            value: effectiveTracksPlayed,
            unit: effectiveTracksPlayed === 1 ? 'song' : 'songs',
            color: '#FF8A3D',
          },
          {
            label: 'Time Listening',
            value: Number(totalMinutesListened.toFixed(1)),
            unit: 'mins',
            color: '#35C8C2',
          },
          {
            label: 'Saved Tracks',
            value: savedTrackCount,
            unit: savedTrackCount === 1 ? 'track' : 'tracks',
            color: '#D4AF37',
          },
          {
            label: 'Rated Songs',
            value: ratedTracksCount,
            unit: ratedTracksCount === 1 ? 'rating' : 'ratings',
            color: '#C26B3B',
          },
          {
            label: 'Tasks Done',
            value: completedTaskIds.length,
            unit: completedTaskIds.length === 1 ? 'task' : 'tasks',
            color: '#60A5FA',
          },
          {
            label: 'Badges',
            value: unlockedAchievementIds.length,
            unit: unlockedAchievementIds.length === 1 ? 'badge' : 'badges',
            color: '#A78BFA',
          },
        ];

        const genreBarColors = ['#FF8A3D', '#35C8C2', '#D4AF37', '#C26B3B', '#60A5FA', '#A78BFA'];

        return (
          <section
            id="profile-section-stats"
            className="rounded-2xl border border-white/15 bg-black/35 p-3.5 sm:p-5 space-y-4 animate-fadeIn"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <ToyIconPlate tone="orange" size="sm">
                  <BarChart3 className="w-3.5 h-3.5 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white leading-tight">
                    Listener Music Analytics
                  </h3>
                  <div className="text-xs text-white/65 truncate">
                    Your personal listening breakdown: songs played, listen time, top genres &amp; top tracks
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModal('music');
                    onTriggerHaptic(8);
                  }}
                  className="toy-btn toy-orange pl-2 pr-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>Stream Music</span>
                </button>
              </div>
            </div>

            {/* 4 Key Personal Milestone KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-black/50 border border-[#FF9C59]/35 p-3.5">
                <div className="flex items-center justify-between gap-1 text-[12px] font-mono uppercase tracking-wider text-[#FF9C59]">
                  <span>Songs Played</span>
                  <Music className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {effectiveTracksPlayed}
                </div>
                <div className="text-[13px] text-white/60 tabular-nums mt-0.5">
                  {listenedEntries.length} unique tracks tracked
                </div>
              </div>

              <div className="rounded-2xl bg-black/50 border border-[#35C8C2]/35 p-3.5">
                <div className="flex items-center justify-between gap-1 text-[12px] font-mono uppercase tracking-wider text-[#35C8C2]">
                  <span>Time Listening</span>
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {formatListenDuration(effectiveListenSeconds)}
                </div>
                <div className="text-[13px] text-white/60 tabular-nums mt-0.5">
                  {totalMinutesListened} total mins logged
                </div>
              </div>

              <div className="rounded-2xl bg-black/50 border border-[#D4AF37]/35 p-3.5">
                <div className="flex items-center justify-between gap-1 text-[12px] font-mono uppercase tracking-wider text-[#F3E5AB]">
                  <span>Top Genre</span>
                  <Disc3 className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-lg sm:text-xl font-bold text-white truncate mt-1">
                  {primaryTopGenre}
                </div>
                <div className="text-[13px] text-white/60 tabular-nums mt-0.5">
                  {hasPersonalGenreData
                    ? `${genreTotals.size} genre${genreTotals.size === 1 ? '' : 's'} streamed`
                    : 'Catalog default · play to personalize'}
                </div>
              </div>

              <div className="rounded-2xl bg-black/50 border border-white/15 p-3.5">
                <div className="flex items-center justify-between gap-1 text-[12px] font-mono uppercase tracking-wider text-white/75">
                  <span>Streak &amp; Saved</span>
                  <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </div>
                <div className="text-2xl font-bold text-white tabular-nums mt-1">
                  {profile?.streakDays || 1}d
                </div>
                <div className="text-[13px] text-white/60 tabular-nums mt-0.5">
                  {savedTrackCount} saved · {ratedTracksCount} rated
                </div>
              </div>
            </div>

            {/* Recharts Graph 1: Personal Milestones & 7-Day Listening Trend */}
            <div className="rounded-2xl border border-[#35C8C2]/25 bg-black/45 p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-[0.18em] text-[#35C8C2] font-bold">
                    PERSONAL MILESTONES
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-white">
                    {statsChartView === 'milestones'
                      ? 'Songs Played, Time Spent Listening & Club Milestones'
                      : '7-Day Songs Played & Time Spent Listening (Minutes)'}
                  </div>
                </div>

                <SegmentedControl<'milestones' | 'trend'>
                  size="sm"
                  ariaLabel="Personal milestones chart view"
                  value={statsChartView}
                  onChange={(next) => setStatsChartView(next)}
                  onTriggerHaptic={onTriggerHaptic}
                  segments={[
                    {
                      value: 'milestones',
                      label: 'Milestones',
                      icon: ({ color, size }) => <BarChart3 color={color} size={size} />,
                    },
                    {
                      value: 'trend',
                      label: '7-Day Trend',
                      icon: ({ color, size }) => <TrendingUp color={color} size={size} />,
                    },
                  ]}
                />
              </div>

              <div className="w-full h-[220px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  {statsChartView === 'milestones' ? (
                    <BarChart
                      data={milestoneChartData}
                      margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: 'rgba(255,255,255,0.78)', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        contentStyle={{
                          backgroundColor: '#16110D',
                          border: '1px solid rgba(53,200,194,0.45)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#FAF7F0',
                        }}
                        formatter={(val: unknown, _name: unknown, item: { payload?: { unit?: string; label?: string } }) => [
                          `${val} ${item?.payload?.unit || ''}`.trim(),
                          item?.payload?.label || 'Milestone',
                        ]}
                      />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={42}>
                        {milestoneChartData.map((item) => (
                          <Cell key={item.label} fill={item.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <ComposedChart
                      data={dailyActivityData}
                      margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: 'rgba(255,255,255,0.75)', fontSize: 10 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                        contentStyle={{
                          backgroundColor: '#16110D',
                          border: '1px solid rgba(255,138,61,0.45)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#FAF7F0',
                        }}
                        formatter={(val: unknown, name: unknown) => [
                          name === 'Time Spent Listening' ? `${val} mins` : `${val} songs`,
                          String(name || ''),
                        ]}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px', color: 'rgba(255,255,255,0.8)' }}
                      />
                      <Bar
                        dataKey="tracksPlayed"
                        name="Songs Played"
                        fill="#FF8A3D"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                      <Line
                        type="monotone"
                        dataKey="listenMinutes"
                        name="Time Spent Listening"
                        stroke="#35C8C2"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: '#35C8C2', strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                      />
                    </ComposedChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recharts Graph 2: Top Genres Breakdown */}
            <div className="rounded-2xl border border-white/12 bg-black/45 p-3.5 sm:p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[12px] font-mono uppercase tracking-[0.18em] text-[#F3E5AB] font-bold">
                    TOP GENRES
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-white">
                    {hasPersonalGenreData
                      ? 'Your Listening Time by Genre (Minutes)'
                      : 'Catalog Genres Overview (Stream Tracks to Personalize)'}
                  </div>
                </div>
                <span className="text-[12px] font-mono px-2.5 py-1 rounded-full bg-white/10 text-white/75">
                  {hasPersonalGenreData ? 'Live Personal Data' : 'Starter Preview'}
                </span>
              </div>

              <div className="w-full h-[210px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={topGenresData}
                    margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis
                      dataKey="genre"
                      tick={{ fill: 'rgba(255,255,255,0.75)', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(255,255,255,0.15)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={hasPersonalGenreData}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                      contentStyle={{
                        backgroundColor: '#16110D',
                        border: '1px solid rgba(212,175,55,0.45)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#FAF7F0',
                      }}
                      formatter={(val: unknown) => [
                        hasPersonalGenreData ? `${val} mins` : `${val} tracks`,
                        hasPersonalGenreData ? 'Listening Time' : 'Catalog Tracks',
                      ]}
                    />
                    <Bar dataKey="minutes" radius={[8, 8, 0, 0]} maxBarSize={44}>
                      {topGenresData.map((entry, idx) => (
                        <Cell
                          key={entry.fullGenre}
                          fill={genreBarColors[idx % genreBarColors.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Most Played Tracks List */}
            {listenedEntries.length > 0 && (
              <div className="rounded-2xl border border-white/12 bg-black/40 p-3.5 space-y-2">
                <div className="text-[12px] font-mono uppercase tracking-[0.18em] text-[#FF9C59] font-bold">
                  YOUR MOST LISTENED TRACKS
                </div>
                <div className="space-y-1.5">
                  {listenedEntries.slice(0, 5).map((item, idx) => {
                    const catalogIdx = allCatalog.findIndex((t) => t.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-mono text-[12px] font-bold text-[#F3E5AB] w-5 shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{item.title}</div>
                            <div className="text-[12px] font-mono text-white/55 truncate">
                              {item.artist} · {item.genre || 'Hip-Hop / Rap'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[13px] font-bold text-[#35C8C2] tabular-nums">
                            {formatListenDuration(item.seconds)}
                          </span>
                          {onPlayTrackIndex && catalogIdx >= 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onPlayTrackIndex(catalogIdx);
                                onTriggerHaptic(8);
                              }}
                              className="toy-btn toy-sand px-2.5 py-1 rounded-full text-[12px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                              <span>Play</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );
      })()}

      {/* USER PROFILE SECTION 2: WRAPPED ARCHIVE FOLDER */}
      {isProfileDetailActive && profileSubView === 'wrapped' && (
        <WrappedArchiveFolder
          profile={profile}
          effectiveListenSeconds={effectiveListenSeconds}
          savedTrackCount={savedTrackCount}
          score={clubScoreProgress.score}
          points={xpScore}
          wins={profile?.winsCount || 0}
          playlistsMade={playlistsMade}
          currentTrackTitle={currentTrackTitle}
          catalogTracks={
            catalogTracks && catalogTracks.length > 0
              ? catalogTracks
              : SOUNDCLOUD_ALL_109_TRACKS
          }
          savedTrackIds={savedTrackIds}
          trackListenMap={trackListenMap}
          copiedKey={copiedKey}
          wrappedPngPreview={wrappedPngPreview}
          onDismissPreview={() => setWrappedPngPreview(null)}
          onShareWrapped={() => onShareWrapped(wrappedShareText)}
          onDownloadWrappedPng={handleDownloadWrappedPng}
          onPlayTrackIndex={onPlayTrackIndex}
          onTriggerHaptic={onTriggerHaptic}
        />
      )}

      {/* GAMES SECTION: TRIVIA (CLEAN COBALT & WHITE GLASS) */}
      {isGamesMode && gamesSubView === 'trivia' && (
        <section id="profile-section-trivia" className="space-y-3.5 animate-fadeIn text-[#0F172A]">
          {/* Compact Top Bar: Mode Segmented Control + Score */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-200/75 border border-slate-200">
              {(
                [
                  { id: 'quiz', label: 'Quiz' },
                  { id: 'guess_song', label: 'Guess Song' },
                  { id: 'flashcards', label: 'Cards' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    setTriviaMode(mode.id);
                    onTriggerHaptic(8);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                    triviaMode === mode.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <div className="text-xs font-bold text-slate-600 tabular-nums">
              {quizPoints.toLocaleString()} Trivia Pts
            </div>
          </div>

          {triviaMode === 'guess_song' ? (
            <div className="rounded-[24px] bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-500 tabular-nums">
                  Song {guessIdx + 1} of {GUESS_SONG_CHALLENGES.length} · +{currentGuess.xpValue} Pts
                  {isCurrentGuessMastered ? ' · Done' : ''}
                </div>
                {currentGuess.audioPreviewUrl && (
                  <button
                    type="button"
                    onClick={handlePlayGuessPreview}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                      guessPlaying
                        ? 'bg-amber-500 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{guessPlaying ? 'Pause Clip' : 'Play Clip'}</span>
                  </button>
                )}
              </div>

              <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                {currentGuess.clue}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {currentGuess.options.map((optTitle) => {
                  const isSelected = guessSelected === optTitle;
                  const isCorrect = optTitle === currentGuess.correctTitle;
                  let style =
                    'bg-slate-50 hover:bg-blue-50/70 border-slate-200 text-slate-900';
                  if (guessFeedback !== null) {
                    if (isCorrect) style = 'bg-emerald-50 border-emerald-400 text-emerald-900';
                    else if (isSelected) style = 'bg-rose-50 border-rose-300 text-rose-900';
                    else style = 'bg-slate-50/60 border-slate-100 text-slate-400';
                  }
                  return (
                    <button
                      key={optTitle}
                      type="button"
                      disabled={guessFeedback !== null}
                      onClick={() => handleSelectGuessOption(optTitle)}
                      className={`px-4 py-3 rounded-2xl border text-left text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors disabled:cursor-default ${style}`}
                    >
                      <span className="truncate">{optTitle}</span>
                      {guessFeedback !== null && isCorrect && (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={2.6} />
                      )}
                    </button>
                  );
                })}
              </div>

              {guessFeedback !== null && (
                <div className="rounded-2xl px-3.5 py-2.5 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800 truncate">
                    {guessFeedback === 'correct'
                      ? `Correct · +${currentGuess.xpValue} Pts`
                      : `Answer: ${currentGuess.correctTitle}`}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextGuess}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ) : triviaMode === 'quiz' ? (
            <div className="rounded-[24px] bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-500 tabular-nums">
                  Question {quizIndex + 1} of {TRIVIA_QUESTIONS.length} · +{currentQuestion.xpValue} Pts
                  {isCurrentQuestionMastered ? ' · Done' : ''}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevQuestion}
                    className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Previous question"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Next question"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h3
                className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {currentQuestion.question}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = selectedOptionIdx === idx;
                  const isCorrectOpt = idx === currentQuestion.correctIndex;
                  let style =
                    'bg-slate-50 hover:bg-blue-50/70 border-slate-200 text-slate-900';
                  if (quizFeedback !== null) {
                    if (isCorrectOpt) style = 'bg-emerald-50 border-emerald-400 text-emerald-900';
                    else if (isSelected) style = 'bg-rose-50 border-rose-300 text-rose-900';
                    else style = 'bg-slate-50/60 border-slate-100 text-slate-400';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={quizFeedback !== null}
                      onClick={() => handleSelectQuizOption(idx)}
                      className={`px-4 py-3 rounded-2xl border text-left text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors disabled:cursor-default ${style}`}
                    >
                      <span className="leading-snug">{opt}</span>
                      {quizFeedback !== null && isCorrectOpt && (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={2.6} />
                      )}
                    </button>
                  );
                })}
              </div>

              {quizFeedback !== null && (
                <div className="rounded-2xl px-3.5 py-2.5 bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs animate-fadeIn">
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900">
                      {quizFeedback === 'correct'
                        ? `Correct · +${currentQuestion.xpValue} Pts`
                        : `Answer: ${currentQuestion.options[currentQuestion.correctIndex]}`}
                    </span>
                    <p className="text-[13px] text-slate-500 mt-0.5 line-clamp-2">
                      {currentQuestion.fact}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* CLEAN SINGLE FLASHCARD FLIP */
            <div className="space-y-3">
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  setFlashcardFlipped((prev) => !prev);
                  onTriggerHaptic(8);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFlashcardFlipped((prev) => !prev);
                  }
                }}
                className={`rounded-[24px] border p-5 sm:p-6 min-h-[190px] flex flex-col justify-between gap-4 cursor-pointer transition-all shadow-[0_8px_24px_rgba(15,23,42,0.06)] ${
                  flashcardFlipped
                    ? 'bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] border-blue-400/50 text-white'
                    : 'bg-white border-slate-200/80 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold opacity-75 tabular-nums">
                  <span>
                    Card {flashcardIndex + 1} / {FLASHCARD_ITEMS.length} · {currentFlashcard.category}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <RotateCcw className="w-3.5 h-3.5" />
                    Tap to flip
                  </span>
                </div>

                <div
                  className="text-base sm:text-xl font-extrabold leading-snug"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {flashcardFlipped ? currentFlashcard.backAnswer : currentFlashcard.frontPrompt}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-current/10">
                  <span className="text-xs font-semibold opacity-75">
                    +{currentFlashcard.xpValue} Trivia Pts
                  </span>
                  {flashcardFlipped && !isCurrentCardStudied && (
                    <button
                      type="button"
                      disabled={!profile || flashcardBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleClaimFlashcard();
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {!profile ? 'Set Profile First' : `Claim +${currentFlashcard.xpValue}`}
                    </button>
                  )}
                  {flashcardFlipped && isCurrentCardStudied && (
                    <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Claimed
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardFlipped(false);
                    setFlashcardIndex(
                      (prev) => (prev - 1 + FLASHCARD_ITEMS.length) % FLASHCARD_ITEMS.length
                    );
                    onTriggerHaptic(6);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlashcardFlipped(false);
                    setFlashcardIndex((prev) => (prev + 1) % FLASHCARD_ITEMS.length);
                    onTriggerHaptic(6);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* USER PROFILE SECTION 4: LEVELS & BADGES */}
      {isProfileDetailActive && profileSubView === 'achievements' && (
        <section
          id="profile-section-achievements"
          className="rounded-2xl border border-white/15 bg-black/35 p-3.5 sm:p-4 space-y-4 animate-fadeIn"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <ToyIconPlate tone="sand" size="sm">
              <Award className="w-3.5 h-3.5 text-[#381F0E]" strokeWidth={2.4} />
            </ToyIconPlate>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white leading-tight">
                Levels &amp; Badges
              </h3>
              <div className="text-xs text-white/65 tabular-nums truncate">
                Level {levelInfo.level} {levelInfo.title} · {unlockedAchievementIds.length}/{ACHIEVEMENT_DEFINITIONS.length} badges unlocked
              </div>
            </div>
          </div>

          <div className="space-y-4">
          {/* Level Ladder */}
          <div className="rounded-2xl bg-[#FAF7F0] text-[#141413] border border-[#C59B27]/45 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-mono uppercase tracking-wider text-amber-900 font-bold">
                  CLUB LEVEL PROGRESSION (8 TIERS)
                </div>
                <div className="text-sm font-bold text-[#141413]">
                  Current Rank: Level {levelInfo.level} · {levelInfo.title}
                </div>
              </div>
              <span className="toy-plate toy-orange px-3 py-1 text-xs font-mono font-bold text-white">
                {xpScore.toLocaleString()} Total Pts
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LEVEL_THRESHOLDS.map((lvl) => {
                const reached = xpScore >= lvl.minXp;
                const isCurrent = levelInfo.level === lvl.level;
                return (
                  <div
                    key={lvl.level}
                    className={`rounded-xl border p-2.5 transition-all ${
                      isCurrent
                        ? 'bg-[#141413] text-white border-[#FF9C59] ring-2 ring-[#FF9C59]/40'
                        : reached
                        ? 'bg-white border-emerald-500/40 text-[#141413]'
                        : 'bg-black/5 border-black/10 text-zinc-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[12px] font-mono font-bold uppercase">
                        Lvl {lvl.level}
                      </span>
                      {reached ? (
                        <Unlock className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Lock className="w-3 h-3 opacity-60" />
                      )}
                    </div>
                    <div className="text-xs font-bold truncate mt-0.5">{lvl.title}</div>
                    <div className="text-[12px] font-mono opacity-75">{lvl.minXp} Pts</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Achievement Badges Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ACHIEVEMENT_DEFINITIONS.map((ach) => {
              const unlocked = unlockedAchievementIds.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-3.5 flex items-start justify-between gap-3 transition-all ${
                    unlocked
                      ? 'bg-gradient-to-br from-[#23150A] to-[#0B1D2C] border-[#D4AF37]/65 text-white shadow-md'
                      : 'bg-neutral-900/75 border-white/12 text-white/75'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <ToyIconPlate tone={unlocked ? ach.tone : 'black'} size="md">
                      {unlocked ? (
                        <Award className="w-4 h-4 text-white" strokeWidth={2.5} />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-white/50" strokeWidth={2.3} />
                      )}
                    </ToyIconPlate>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-bold text-white">
                          {ach.title}
                        </span>
                        <span className="text-[12px] font-mono px-1.5 py-0.5 rounded-full bg-white/10 text-[#F3E5AB]">
                          {ach.tierLabel} · +{ach.xpBonus} Pts
                        </span>
                      </div>
                      <p className="text-[13px] text-white/70 mt-1 leading-relaxed">
                        {ach.description}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`toy-plate px-2.5 py-1 text-[12px] font-bold shrink-0 ${
                      unlocked ? 'toy-teal text-white' : 'toy-black text-white/55'
                    }`}
                  >
                    {unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
              );
            })}
          </div>
          </div>
        </section>
      )}

      {/* GAMES SECTION: TASKS & W'S (CLEAN COBALT & WHITE GLASS) */}
      {isGamesMode && gamesSubView === 'tasks' && (
        <section id="games-section-tasks" className="space-y-3.5 animate-fadeIn text-[#0F172A]">
          <div
            className="rounded-[22px] text-white px-4 py-3.5 flex items-center justify-between gap-3"
            style={{
              background: 'linear-gradient(145deg, #3B82F6 0%, #1D4ED8 100%)',
              boxShadow: '0 12px 28px -8px rgba(29, 78, 216, 0.35)',
            }}
          >
            <div>
              <h3 className="text-base font-extrabold leading-tight">Tasks &amp; W&apos;s</h3>
              <p className="text-xs text-white/80 tabular-nums">
                {LISTENER_TASKS.filter((task) => completedTaskIds.includes(task.id)).length +
                  (checkedInToday ? 1 : 0)}{' '}
                of {LISTENER_TASKS.length + 1} completed
              </p>
            </div>
          </div>

          <div className="rounded-[24px] bg-white border border-slate-200/80 divide-y divide-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.05)] overflow-hidden">
            {/* Daily Check-In Task Row */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 bg-emerald-50/45 hover:bg-emerald-50/75 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    checkedInToday
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-emerald-500 text-white shadow-xs'
                  }`}
                >
                  {checkedInToday ? (
                    <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                  ) : (
                    <Flame className="w-3.5 h-3.5" strokeWidth={2.4} />
                  )}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs sm:text-sm font-bold truncate ${
                      checkedInToday ? 'text-slate-400 line-through' : 'text-slate-900'
                    }`}
                  >
                    Daily Check-In
                  </div>
                  <div className="text-[13px] text-slate-500 tabular-nums">
                    {checkedInToday
                      ? `Checked in today · Day ${Math.max(1, profile?.streakDays || 1)} streak`
                      : '+100 Pts bonus · Build your daily streak'}
                  </div>
                </div>
              </div>

              {checkedInToday ? (
                <span className="text-xs font-bold text-emerald-600 shrink-0">Done</span>
              ) : onDailyCheckIn ? (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(8);
                    void onDailyCheckIn();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors shadow-xs"
                >
                  Check In
                </button>
              ) : null}
            </div>

            {LISTENER_TASKS.map((task) => {
              const isDone = completedTaskIds.includes(task.id);
              return (
                <div
                  key={task.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                      ) : (
                        <Zap className="w-3.5 h-3.5" strokeWidth={2.2} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-xs sm:text-sm font-bold truncate ${
                          isDone ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="text-[13px] text-slate-500 tabular-nums">
                        +{task.winReward} W · +{task.xpReward} Pts
                      </div>
                    </div>
                  </div>

                  {isDone ? (
                    <span className="text-xs font-bold text-emerald-600 shrink-0">Done</span>
                  ) : task.actionModal ? (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateModal(task.actionModal!);
                        onTriggerHaptic(8);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                    >
                      {task.actionLabel || 'Go'}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* VIP SECTION: IRIDESCENT GLASS GLOBAL LEADERBOARDS */}
      {isVipClubMode && vipSubView === 'leaderboard' && (
        <VipLeaderboardStudio
          profile={profile}
          sortedLeaderboard={sortedLeaderboard}
          leaderboardLoading={leaderboardLoading}
          sortBy={sortBy}
          userRank={userRank}
          ugcBookings={ugcBookings}
          marketplaceStatsByProfile={marketplaceStatsByProfile}
          scoreByProfile={scoreByProfile}
          onSelectSort={setSortBy}
          onInspectProfile={setInspectedProfileId}
          onOpenMarketplace={() => onNavigateModal('talent')}
          onPlayCareer={() => onNavigateModal('shop')}
          onCreateProfile={() => onNavigateModal('profile')}
          onTriggerHaptic={onTriggerHaptic}
        />
      )}

      {/* GAMES SECTION: TOP 10 (CLEAN COBALT & WHITE GLASS) */}
      {isGamesMode &&
        gamesSubView === 'top10' &&
        onRateSong &&
        onPublishTop10 &&
        onLikeTop10 &&
        onPlayTrackIndex &&
        onCopyTop10Share && (
          <section id="games-section-top10" className="animate-fadeIn">
            <Top10Builder
              profile={profile}
              catalogTracks={allCatalog}
              songRatings={songRatings}
              recentLists={recentTop10Lists}
              featuredSharedList={featuredSharedList}
              likedListIds={likedTop10Ids}
              copiedKey={copiedKey}
              onRateSong={onRateSong}
              onPublishTop10={onPublishTop10}
              onLikeList={onLikeTop10}
              onPlayTrackIndex={onPlayTrackIndex}
              onCopyShareUrl={onCopyTop10Share}
              onTriggerHaptic={onTriggerHaptic}
            />
          </section>
        )}

      {/* GAMES SECTION: QUESTS (CLEAN COBALT & WHITE GLASS) */}
      {isGamesMode && gamesSubView === 'race' && (
        <section id="games-section-race" className="space-y-3.5 animate-fadeIn text-[#0F172A]">
          {/* Compact Cobalt Progress Header */}
          <div
            className="rounded-[22px] text-white p-4 space-y-3"
            style={{
              background: 'linear-gradient(145deg, #3B82F6 0%, #1D4ED8 100%)',
              boxShadow: '0 12px 28px -8px rgba(29, 78, 216, 0.35)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold leading-tight">Quests</h3>
                <p className="text-xs text-white/80 tabular-nums">
                  {CLUB_QUESTS.filter((quest) => completedQuestIds.includes(quest.id)).length} of{' '}
                  {CLUB_QUESTS.length} claimed
                </p>
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#6EE7B7] to-white"
                style={{ width: `${Math.min(100, Math.round((xpScore / 5000) * 100))}%` }}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-[12px] font-bold tabular-nums">
              {XP_RACE_CHECKPOINTS.map((cp) => {
                const hit = xpScore >= cp.xp;
                return (
                  <div
                    key={cp.label}
                    className={`rounded-xl px-2 py-1 text-center ${
                      hit ? 'bg-white text-blue-700' : 'bg-white/12 text-white/80'
                    }`}
                  >
                    {cp.xp >= 1000 ? `${cp.xp / 1000}K` : cp.xp}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compact Quest Rows (Button Only When Ready to Claim) */}
          <div className="rounded-[24px] bg-white border border-slate-200/80 divide-y divide-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.05)] overflow-hidden">
            {CLUB_QUESTS.map((quest) => {
              const claimed = completedQuestIds.includes(quest.id);
              const val = getQuestProgressVal(quest.id);
              const clampedVal = Math.min(val, quest.target);
              const fill = Math.min(100, Math.round((clampedVal / Math.max(1, quest.target)) * 100));
              const ready = val >= quest.target && !claimed;

              return (
                <div key={quest.id} className="px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {quest.title}
                      </div>
                      <div className="text-[13px] text-slate-500 tabular-nums">
                        {clampedVal}/{quest.target} {quest.unitLabel} · +{quest.pointsReward} Pts
                      </div>
                    </div>

                    {claimed ? (
                      <span className="text-xs font-bold text-emerald-600 inline-flex items-center gap-1 shrink-0">
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                        Claimed
                      </span>
                    ) : ready ? (
                      <button
                        type="button"
                        disabled={!profile || claimingQuestId === quest.id || !onClaimQuest}
                        onClick={async () => {
                          if (!onClaimQuest || !ready) return;
                          setClaimingQuestId(quest.id);
                          try {
                            await onClaimQuest(quest.id);
                            onTriggerHaptic([10, 20]);
                          } finally {
                            setClaimingQuestId(null);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {claimingQuestId === quest.id ? 'Claiming...' : 'Claim'}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                        {clampedVal}/{quest.target}
                      </span>
                    )}
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        claimed ? 'bg-emerald-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${Math.max(4, fill)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      </div>
    </div>
  );
}
