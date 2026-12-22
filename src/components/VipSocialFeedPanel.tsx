import React, { useEffect, useMemo, useRef, useState } from 'react';
import { recordProfileInsight } from '../services/profileInsights';
import {
  CollabDealFeedCard,
  CollabOfferComposer,
  CollabOffersBoard,
  collabOfferActivityAt,
  useLatestCollabOffers,
  useMyAuthUid,
} from './CollabOffersBoard';
import type { CollabOffer, DirectThread } from '../services/collabDeals';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  Crown,
  ExternalLink,
  EyeOff,
  Film,
  Heart,
  ImagePlus,
  MessageSquare,
  MoreHorizontal,
  Play,
  Plus,
  Repeat2,
  Share2,
  Shirt,
  ShoppingBag,
  Star,
  Tag,
  LayoutGrid,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ListenerProfile,
  ModalType,
  ProfileReview,
  UgcBooking,
  WallAuthorRole,
  WallNote,
} from '../types';
import { dispatchMentionNotifications, postWallNote } from '../services/community';
import { computeProfileCoreMetrics } from '../utils/coreMetrics';
import { useFollowedProfiles } from '../utils/followStorage';
import { isSafeHttpUrl } from '../services/talent';
import { TONE_SWATCH_GRADIENTS } from './profileToneStyles';
import { WhoToFollowList } from './WhoToFollowList';
import { ProfileQuickFactsCard, loadProfileQuickFacts } from './ProfileQuickFactsCard';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { CrayonTileButton } from '../dressup/components/CrayonTileButton';
import { ProfileWardrobeGrid, WardrobeTitle, type WardrobeFit } from './ProfileWardrobeGrid';
import { TopFriendsCards } from './TopFriendsCards';
import { bestFitReport, rankTopFriends, type FriendFit } from '../utils/topFriends';
import { loadBestRunwayReportCard } from '../dressup/utils/runwayReportCard';
import {
  DAILY_FITCHECK_EVENT,
  computeDailyFitcheckStats,
  gradeFromFitcheckGpa,
  loadLocalDailyFitcheckLog,
  mergeDailyFitcheckLogs,
  type DailyFitcheckLog,
} from '../dressup/utils/dailyFitcheck';
import { subscribeSocialLooks, type SocialLookEntry } from '../services/socialLooks';
import { getItemById } from '../dressup/data/wardrobe';
import { encodeFitToUrl } from '../dressup/utils/fitShareLink';
import {
  buildEquippedItemsForSocialFit,
  consumePendingSocialFit,
  encodeSocialFitNote,
  loadLocalDressUpFits,
  parseSocialNote,
  type SelectableGameFit,
  type SocialFitMeta,
} from '../utils/socialFitBridge';
import { resolveDisplayAge } from '../utils/profileAgeStorage';
import { SafeVideoPlayer } from './SafeVideoPlayer';

const LIKES_STORAGE_KEY = 'wcb_vip_feed_likes_v1';
const REPOSTS_STORAGE_KEY = 'wcb_vip_feed_reposts_v1';
const HIDDEN_TAGGED_POSTS_KEY = 'wcb_hidden_tagged_posts_v1';

interface StarterFeedPost extends WallNote {
  cleanBody: string;
  fitMeta: SocialFitMeta | null;
  isStarter?: boolean;
}

const STARTER_FEED_POSTS: StarterFeedPost[] = [
  {
    id: 'starter-irl-nashville',
    profileId: 'host-mrbiggs717o',
    authorName: 'mrbiggs717o',
    authorHandle: '@Mrbiggs717o',
    authorRole: 'creator',
    isBrandedContent: false,
    note: 'Late night studio fit in Nashville — drop your IRL fit or game fit below.',
    cleanBody: 'Late night studio fit in Nashville — drop your IRL fit or game fit below.',
    trackTag: 'Nashville Studio',
    mediaUrl: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
    noteTone: 'navy',
    pinType: 'clip',
    createdAt: new Date(Date.now() - 1000 * 60 * 34).toISOString(),
    isStarter: true,
    fitMeta: {
      kind: 'irl',
      location: 'At the studio · Nashville',
    },
  },
  {
    id: 'starter-game-croc-fit',
    profileId: 'host-wclub-atelier',
    authorName: 'The W Club Atelier',
    authorHandle: '@thewclubbiggs',
    authorRole: 'brand',
    isBrandedContent: true,
    brandPartnerName: 'The W Club Atelier',
    taggedHandles: ['@Mrbiggs717o'],
    note: 'Croc Atelier Suit styled in Fitcheck — tap Try Fit to remix these pieces.',
    cleanBody: 'Croc Atelier Suit styled in Fitcheck — tap Try Fit to remix these pieces.',
    trackTag: 'Fitcheck Game Fit',
    noteTone: 'orange',
    pinType: 'clip',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    isStarter: true,
    fitMeta: {
      kind: 'game',
      name: 'Croc Atelier Suit',
      colorwayId: 'chocolate',
      backdropId: 'studio',
      itemIds: [
        'croc-blazer',
        'tan-silk-shirt',
        'croc-trousers',
        'croc-loafers',
        'wayfarer-shades',
      ],
    },
  },
  {
    id: 'starter-video-reveal',
    profileId: 'host-mrbiggs717o',
    authorName: 'mrbiggs717o',
    authorHandle: '@Mrbiggs717o',
    authorRole: 'creator',
    isBrandedContent: false,
    note: 'Runway motion preview — full reel from the W Club studio drop.',
    cleanBody: 'Runway motion preview — full reel from the W Club studio drop.',
    trackTag: 'Video Drop',
    mediaUrl: '/assets/aistudio/reveal_video.mp4',
    noteTone: 'navy',
    pinType: 'clip',
    createdAt: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
    isStarter: true,
    fitMeta: {
      kind: 'irl',
      location: 'Studio Reel · Video',
    },
  },
  {
    id: 'starter-irl-lookbook',
    profileId: 'host-wclub-street',
    authorName: 'WClub Streetwear',
    authorHandle: '@wclubfits',
    authorRole: 'brand',
    isBrandedContent: true,
    brandPartnerName: 'WClub Streetwear',
    taggedHandles: ['@Mrbiggs717o'],
    note: 'Off-duty archive layers before the show. Clean silhouettes only.',
    cleanBody: 'Off-duty archive layers before the show. Clean silhouettes only.',
    mediaUrl: '/assets/aistudio/CaptureOne1272_6faa460f.jpeg',
    noteTone: 'teal',
    pinType: 'clip',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    isStarter: true,
    fitMeta: {
      kind: 'irl',
      location: 'Backstage · IRL Fit',
    },
  },
];

function normalizeTagHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 30);
  return cleaned ? `@${cleaned}` : '';
}

function getPostTaggedHandles(post: StarterFeedPost): string[] {
  const authorNorm = (post.authorHandle || '').replace(/^@+/, '').toLowerCase();
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (raw: string) => {
    const formatted = normalizeTagHandle(raw);
    if (!formatted) return;
    const key = formatted.slice(1).toLowerCase();
    if (!key || key === authorNorm || seen.has(key)) return;
    seen.add(key);
    result.push(formatted);
  };

  if (Array.isArray(post.taggedHandles)) {
    for (const h of post.taggedHandles) {
      push(h);
      if (result.length >= 10) break;
    }
  }

  const matches = (post.cleanBody || '').match(/@[a-zA-Z0-9._-]{1,30}/g);
  if (matches) {
    for (const m of matches) {
      push(m);
      if (result.length >= 10) break;
    }
  }

  return result;
}

function loadStringSet(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveStringSet(key: string, values: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(values.slice(0, 200)));
  } catch {
    // Ignore quota errors
  }
}

function formatShortTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function isDisplayableVideoSrc(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('data:video/')) return true;
  if (url.startsWith('/')) return /\.(?:mp4|webm|mov|m4v)(?:\?.*)?$/i.test(url);
  return isSafeHttpUrl(url) && /\.(?:mp4|webm|mov|m4v)(?:\?.*)?$/i.test(url);
}

function isDisplayableImageSrc(url?: string): boolean {
  if (!url || isDisplayableVideoSrc(url)) return false;
  if (url.startsWith('/') || url.startsWith('data:image/')) return true;
  return isSafeHttpUrl(url) && /\.(?:png|jpe?g|webp|gif)(?:\?.*)?$/i.test(url);
}

function renderTweetBody(text: string): React.ReactNode {
  const tokens = text.split(/([@#][a-zA-Z0-9_.-]+)/g);
  return tokens.map((part, idx) => {
    if (/^[@#][a-zA-Z0-9_.-]+$/.test(part)) {
      return (
        <span key={idx} className="text-[#0284C7] font-semibold">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export type VipSocialTabMode = 'feed' | 'deals' | 'following' | 'followers' | 'profile';

export interface VipSocialFeedPanelProps {
  mode: VipSocialTabMode;
  feedView?: 'for-you';
  onChangeMode: (next: VipSocialTabMode) => void;
  wallNotes: WallNote[];
  listenerProfile: ListenerProfile | null;
  allProfiles: ListenerProfile[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  currentTrackTitle?: string;
  composerOpen?: boolean;
  onOpenComposer?: () => void;
  onCloseComposer?: () => void;
  onSelectProfile?: (profile: ListenerProfile) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onRecordCommunityAction?: (taskId: 'post_chat' | 'leave_note' | 'forum_topic') => Promise<void>;
  talentMarketSlot?: React.ReactNode;
  renderTalentMarket?: (dealsBoardSlot: React.ReactNode) => React.ReactNode;
  userProfileSlot?: React.ReactNode;
  ownProfileResetKey?: number;
  /** Start a private group chat to negotiate a collab offer. */
  onStartOfferGroupNegotiation?: (offer: CollabOffer) => Promise<void> | void;
  /** Open a private 1:1 thread in WClub Social > Messages. */
  onOpenDirectThread?: (thread: DirectThread) => void;
}

export const VipSocialFeedPanel: React.FC<VipSocialFeedPanelProps> = ({
  mode,
  feedView = 'for-you',
  onChangeMode,
  wallNotes,
  listenerProfile,
  allProfiles,
  profileReviews = [],
  ugcBookings = [],
  currentTrackTitle = '',
  composerOpen = false,
  onOpenComposer,
  onCloseComposer,
  onSelectProfile,
  onNavigateModal,
  onTriggerHaptic,
  onRecordCommunityAction,
  talentMarketSlot,
  renderTalentMarket,
  userProfileSlot,
  ownProfileResetKey = 0,
  onStartOfferGroupNegotiation,
  onOpenDirectThread,
}) => {
  const { followedIds, toggleFollow } = useFollowedProfiles();
  const isFollowing = (profileId: string) => followedIds.includes(profileId);

  const [viewedProfile, setViewedProfile] = useState<ListenerProfile | null>(null);
  const [localComposerOpen, setLocalComposerOpen] = useState(false);
  const isComposerVisible = composerOpen || localComposerOpen;
  const [quickTweetText, setQuickTweetText] = useState('');
  const [postingQuickTweet, setPostingQuickTweet] = useState(false);

  useEffect(() => {
    if (mode !== 'profile') {
      setViewedProfile(null);
    }
  }, [mode]);

  useEffect(() => {
    if (ownProfileResetKey > 0) {
      setViewedProfile(null);
      setActivePostId(null);
      setActiveBrandCollabId(null);
      setProfileSubTab('posts');
    }
  }, [ownProfileResetKey]);

  const openOwnSocialProfile = () => {
    onTriggerHaptic(6);
    setViewedProfile(null);
    setActivePostId(null);
    setActiveBrandCollabId(null);
    onChangeMode('profile');
  };

  const openInSocialProfile = (target: ListenerProfile) => {
    onTriggerHaptic(5);
    setActivePostId(null);
    setActiveBrandCollabId(null);
    setViewedProfile(target);
    setProfileSubTab('posts');
    onChangeMode('profile');
  };

  const openComposer = () => {
    setLocalComposerOpen(true);
    onOpenComposer?.();
  };
  const closeComposer = () => {
    setLocalComposerOpen(false);
    onCloseComposer?.();
  };

  // Composer state (IRL Fit/Video vs Dress-Up Game Fit + IG-style People & Brand Tags)
  const [composerTab, setComposerTab] = useState<'irl' | 'game'>('irl');
  const [draftAuthorRole, setDraftAuthorRole] = useState<WallAuthorRole>('creator');
  const [draftTaggedHandles, setDraftTaggedHandles] = useState<string[]>([]);
  const [draftTagInput, setDraftTagInput] = useState('');
  const [draftText, setDraftText] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftMediaUrl, setDraftMediaUrl] = useState('');
  const [draftMediaError, setDraftMediaError] = useState<string | null>(null);
  const [draftTrackTag, setDraftTrackTag] = useState('');
  const [draftIsBrandedContent, setDraftIsBrandedContent] = useState(false);
  const [draftBrandPartner, setDraftBrandPartner] = useState('');
  const [quickIsBrandedContent, setQuickIsBrandedContent] = useState(false);
  const [quickBrandPartner, setQuickBrandPartner] = useState('');
  const [gameFits, setGameFits] = useState<SelectableGameFit[]>(() => loadLocalDressUpFits());
  const [selectedGameFitId, setSelectedGameFitId] = useState<string>(
    () => loadLocalDressUpFits()[0]?.id || ''
  );
  const [customGameFitName, setCustomGameFitName] = useState('');
  const [posting, setPosting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Thread / Replies, Tag Overlays & Menu state
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [activeBrandCollabId, setActiveBrandCollabId] = useState<string | null>(null);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [revealedTagsPostIds, setRevealedTagsPostIds] = useState<string[]>([]);
  const [taggedFilter, setTaggedFilter] = useState<'all' | 'photos' | 'videos' | 'brands' | 'creators'>('all');
  const [hiddenTaggedPostIds, setHiddenTaggedPostIds] = useState<string[]>(() =>
    loadStringSet(HIDDEN_TAGGED_POSTS_KEY)
  );
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [likedIds, setLikedIds] = useState<string[]>(() => loadStringSet(LIKES_STORAGE_KEY));
  const [repostedIds, setRepostedIds] = useState<string[]>(() =>
    loadStringSet(REPOSTS_STORAGE_KEY)
  );
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [profileSubTab, setProfileSubTab] = useState<
    'posts' | 'fits' | 'collabs' | 'tagged' | 'followers' | 'following' | 'hub'
  >('posts');
  const [collabsSectionFilter, setCollabsSectionFilter] = useState<
    'all' | 'collaborators' | 'brands'
  >('all');
  const [localDailyFitcheckLog, setLocalDailyFitcheckLog] = useState<DailyFitcheckLog>(() =>
    loadLocalDailyFitcheckLog()
  );
  useEffect(() => {
    const syncDaily = () => setLocalDailyFitcheckLog(loadLocalDailyFitcheckLog());
    window.addEventListener(DAILY_FITCHECK_EVENT, syncDaily);
    return () => window.removeEventListener(DAILY_FITCHECK_EVENT, syncDaily);
  }, []);
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [copiedProfileShare, setCopiedProfileShare] = useState(false);
  // Dress-up looks posted to the WClub looks grid, shown in each profile's Fits tab
  const [socialLooks, setSocialLooks] = useState<SocialLookEntry[]>([]);
  const isProfileView = mode === 'profile';
  useEffect(() => {
    if (!isProfileView) return;
    try {
      return subscribeSocialLooks(setSocialLooks, () => setSocialLooks([]));
    } catch {
      return undefined;
    }
  }, [isProfileView]);

  // Refresh saved Fitcheck outfits whenever composer opens, and consume any fit sent from Dress-Up game
  useEffect(() => {
    const loaded = loadLocalDressUpFits();
    const pending = consumePendingSocialFit();
    if (pending && pending.kind === 'game') {
      const pendingFit: SelectableGameFit = {
        id: `pending_fit_${Date.now()}`,
        name: pending.name || 'Fitcheck Outfit',
        sourceLabel: 'From Dress-Up Game',
        colorwayId: pending.colorwayId || 'chocolate',
        backdropId: pending.backdropId || 'studio',
        itemIds: pending.itemIds || [],
      };
      setGameFits([pendingFit, ...loaded]);
      setSelectedGameFitId(pendingFit.id);
      setCustomGameFitName(pendingFit.name);
      if (pending.caption) setDraftText(pending.caption);
      setComposerTab('game');
      setLocalComposerOpen(true);
      onOpenComposer?.();
      return;
    }

    if (isComposerVisible) {
      setGameFits(loaded);
      if (!selectedGameFitId && loaded[0]) {
        setSelectedGameFitId(loaded[0].id);
      }
    }
  }, [isComposerVisible]);

  const selectedGameFit = useMemo(
    () => gameFits.find((f) => f.id === selectedGameFitId) || gameFits[0] || null,
    [gameFits, selectedGameFitId]
  );

  const profileById = useMemo(() => {
    const map = new Map<string, ListenerProfile>();
    for (const p of allProfiles) {
      map.set(p.profileId, p);
    }
    if (listenerProfile) {
      map.set(listenerProfile.profileId, listenerProfile);
    }
    return map;
  }, [allProfiles, listenerProfile]);

  const profileByHandle = useMemo(() => {
    const map = new Map<string, ListenerProfile>();
    for (const p of allProfiles) {
      const norm = (p.handle || '').replace(/^@+/, '').toLowerCase();
      if (norm) map.set(norm, p);
    }
    if (listenerProfile) {
      const norm = (listenerProfile.handle || '').replace(/^@+/, '').toLowerCase();
      if (norm) map.set(norm, listenerProfile);
    }
    return map;
  }, [allProfiles, listenerProfile]);

  const addDraftTagHandle = (raw: string) => {
    const normalized = normalizeTagHandle(raw);
    if (!normalized) return;
    setDraftTaggedHandles((prev) => {
      if (prev.length >= 10) return prev;
      const lower = normalized.toLowerCase();
      if (prev.some((h) => h.toLowerCase() === lower)) return prev;
      return [...prev, normalized];
    });
    setDraftTagInput('');
  };

  const removeDraftTagHandle = (handle: string) => {
    const lower = handle.toLowerCase();
    setDraftTaggedHandles((prev) => prev.filter((h) => h.toLowerCase() !== lower));
  };

  const toggleRevealPostTags = (postId: string) => {
    onTriggerHaptic(4);
    setRevealedTagsPostIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const toggleHideTaggedPost = (postId: string) => {
    onTriggerHaptic(5);
    setHiddenTaggedPostIds((prev) => {
      const next = prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId];
      saveStringSet(HIDDEN_TAGGED_POSTS_KEY, next);
      return next;
    });
  };

  const openTagComposerForProfile = (target: ListenerProfile | null) => {
    onTriggerHaptic(5);
    setComposerTab('irl');
    if (target?.handle) {
      addDraftTagHandle(target.handle);
    }
    openComposer();
  };

  const { topLevelPosts, repliesByParentId } = useMemo(() => {
    const posts: StarterFeedPost[] = [];
    const replyMap = new Map<string, (WallNote & { cleanBody: string })[]>();

    for (const n of wallNotes) {
      const parsed = parseSocialNote(n.note || '');
      if (parsed.parentId) {
        const list = replyMap.get(parsed.parentId) || [];
        list.push({ ...n, cleanBody: parsed.body });
        replyMap.set(parsed.parentId, list);
      } else {
        posts.push({ ...n, cleanBody: parsed.body, fitMeta: parsed.fitMeta });
      }
    }

    for (const [key, list] of replyMap.entries()) {
      list.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      replyMap.set(key, list);
    }

    return { topLevelPosts: posts, repliesByParentId: replyMap };
  }, [wallNotes]);

  // Post id → author profile id (for likes / reposts insights)
  const postAuthorById = useMemo(() => {
    const m = new Map<string, string>();
    topLevelPosts.forEach((p) => p.profileId && m.set(p.id, p.profileId));
    repliesByParentId.forEach((list) => list.forEach((p) => p.profileId && m.set(p.id, p.profileId)));
    return m;
  }, [topLevelPosts, repliesByParentId]);

  // Impressions: count a post when at least half of it is on screen (once per session)
  const feedRootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = feedRootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          void recordProfileInsight({
            targetProfileId: el.dataset.insightAuthor,
            field: 'impressions',
            viewerProfileId: listenerProfile?.profileId,
            itemId: el.dataset.insightPost,
          });
        });
      },
      { threshold: 0.5 }
    );
    root.querySelectorAll<HTMLElement>('[data-insight-author]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  });

  const latestCollabOffers = useLatestCollabOffers(6);
  const myAuthUid = useMyAuthUid();
  const [showOfferComposer, setShowOfferComposer] = useState(false);

  const feedStreamPosts = useMemo<StarterFeedPost[]>(() => {
    const combined =
      topLevelPosts.length === 0 ? STARTER_FEED_POSTS : [...topLevelPosts, ...STARTER_FEED_POSTS];
    return combined;
  }, [topLevelPosts, feedView]);

  const myHandleNorm = (listenerProfile?.handle || '').replace(/^@+/, '').toLowerCase();

  const myPosts = useMemo(() => {
    if (!listenerProfile) return [];
    return topLevelPosts.filter((p) => {
      if (p.profileId === listenerProfile.profileId) return true;
      const nh = (p.authorHandle || '').replace(/^@+/, '').toLowerCase();
      return Boolean(myHandleNorm && nh && nh === myHandleNorm);
    });
  }, [topLevelPosts, listenerProfile, myHandleNorm]);

  const followingProfiles = useMemo(() => {
    const set = new Set(followedIds);
    return allProfiles.filter((p) => set.has(p.profileId));
  }, [allProfiles, followedIds]);

  const followerProfiles = useMemo(() => {
    const others = allProfiles.filter((p) => p.profileId !== listenerProfile?.profileId);
    return others.slice(0, 24);
  }, [allProfiles, listenerProfile]);

  const activePost = useMemo(
    () =>
      activePostId
        ? feedStreamPosts.find((p) => p.id === activePostId) ||
          topLevelPosts.find((p) => p.id === activePostId) ||
          STARTER_FEED_POSTS.find((p) => p.id === activePostId) ||
          null
        : null,
    [activePostId, feedStreamPosts, topLevelPosts]
  );

  const toggleLike = (id: string) => {
    onTriggerHaptic(4);
    if (!likedIds.includes(id)) {
      void recordProfileInsight({
        targetProfileId: postAuthorById.get(id),
        field: 'likes',
        viewerProfileId: listenerProfile?.profileId,
      });
    }
    setLikedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringSet(LIKES_STORAGE_KEY, next);
      return next;
    });
  };

  const toggleRepost = (id: string) => {
    onTriggerHaptic(4);
    if (!repostedIds.includes(id)) {
      void recordProfileInsight({
        targetProfileId: postAuthorById.get(id),
        field: 'reposts',
        viewerProfileId: listenerProfile?.profileId,
      });
    }
    setRepostedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringSet(REPOSTS_STORAGE_KEY, next);
      return next;
    });
  };

  const handleTryGameFit = (fit: SocialFitMeta, autoShop = false) => {
    if (fit.kind !== 'game') return;
    onTriggerHaptic(8);
    try {
      const shareUrl = encodeFitToUrl({
        colorwayId: fit.colorwayId || 'chocolate',
        backdropId: fit.backdropId || 'studio',
        itemIds: fit.itemIds || [],
        name: fit.name,
        autoShop,
      });
      const parsed = new URL(shareUrl, window.location.origin);
      window.history.replaceState({}, '', `${parsed.pathname}${parsed.search}`);
    } catch {
      // Fallback to opening Fitcheck directly
    }
    onNavigateModal('shop');
  };

  const handlePhotoUpload = (file: File | null) => {
    if (!file) return;
    setDraftMediaError(null);

    if (file.type.startsWith('video/')) {
      if (file.size > 220000) {
        setDraftMediaError('Video file is too large for inline upload — paste a direct .mp4/.webm URL below.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const raw = typeof reader.result === 'string' ? reader.result : '';
        if (raw.startsWith('data:video/')) {
          setDraftMediaUrl(raw);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 760;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        if (compressed.length <= 320000) {
          setDraftMediaUrl(compressed);
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleSharePost = (post: StarterFeedPost) => {
    onTriggerHaptic(5);
    const fitUrl =
      post.fitMeta?.kind === 'game'
        ? encodeFitToUrl({
            colorwayId: post.fitMeta.colorwayId || 'chocolate',
            backdropId: post.fitMeta.backdropId || 'studio',
            itemIds: post.fitMeta.itemIds || [],
            name: post.fitMeta.name,
          })
        : window.location.href;
    const text = `${post.authorName}: "${post.cleanBody}" · ${fitUrl}`;
    try {
      navigator.clipboard?.writeText(text)?.catch?.(() => {});
    } catch {
      // Ignore clipboard errors
    }
    setCopiedPostId(post.id);
    window.setTimeout(() => {
      setCopiedPostId((curr) => (curr === post.id ? null : curr));
    }, 1500);
  };

  const handlePublishFitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || posting) return;

    if (composerTab === 'game' && !selectedGameFit) return;
    if (composerTab === 'irl' && !draftText.trim() && !draftMediaUrl.trim()) return;

    // Include any handle still typed into the tag input before submit
    const pendingTag = normalizeTagHandle(draftTagInput);
    const finalTaggedHandles = [...draftTaggedHandles];
    if (
      pendingTag &&
      finalTaggedHandles.length < 10 &&
      !finalTaggedHandles.some((h) => h.toLowerCase() === pendingTag.toLowerCase())
    ) {
      finalTaggedHandles.push(pendingTag);
    }

    setPosting(true);
    try {
      const captionBody = draftText.trim();
      const mediaKindLabel =
        composerTab === 'game'
          ? 'fit'
          : isDisplayableVideoSrc(draftMediaUrl.trim())
            ? 'video'
            : isDisplayableImageSrc(draftMediaUrl.trim())
              ? 'photo'
              : 'post';

      if (composerTab === 'game' && selectedGameFit) {
        const fitName = customGameFitName.trim() || selectedGameFit.name;
        const encodedNote = encodeSocialFitNote(
          {
            kind: 'game',
            name: fitName,
            colorwayId: selectedGameFit.colorwayId,
            backdropId: selectedGameFit.backdropId,
            itemIds: selectedGameFit.itemIds,
          },
          captionBody || `Styled "${fitName}" in Fitcheck`
        );
        await postWallNote({
          profile: listenerProfile,
          noteTone: listenerProfile.avatarTone || 'navy',
          note: encodedNote,
          trackTag: draftTrackTag.trim() || `${selectedGameFit.itemIds.length} Fitcheck pieces`,
          pinType: 'clip',
          taggedHandles: finalTaggedHandles,
          authorRole: draftAuthorRole,
          isBrandedContent: draftIsBrandedContent,
          brandPartnerName: draftIsBrandedContent ? draftBrandPartner.trim() || undefined : undefined,
        });
      } else {
        const encodedNote = encodeSocialFitNote(
          {
            kind: 'irl',
            location: draftLocation.trim() || listenerProfile.city || 'IRL Fit',
          },
          captionBody || 'Dropped an IRL fit check'
        );
        await postWallNote({
          profile: listenerProfile,
          noteTone: listenerProfile.avatarTone || 'navy',
          note: encodedNote,
          trackTag: draftTrackTag.trim() || undefined,
          mediaUrl: draftMediaUrl.trim() || undefined,
          pinType: draftMediaUrl.trim() ? 'clip' : 'note',
          taggedHandles: finalTaggedHandles,
          authorRole: draftAuthorRole,
          isBrandedContent: draftIsBrandedContent,
          brandPartnerName: draftIsBrandedContent ? draftBrandPartner.trim() || undefined : undefined,
        });
      }

      if (finalTaggedHandles.length > 0 || captionBody.includes('@')) {
        const rolePrefix = draftAuthorRole === 'brand' ? 'Brand' : 'Creator';
        const tagLine =
          finalTaggedHandles.length > 0
            ? `${rolePrefix} tagged ${finalTaggedHandles.join(' ')} in a ${mediaKindLabel}${captionBody ? `: ${captionBody}` : ''}`
            : captionBody;
        void dispatchMentionNotifications({
          fromProfile: listenerProfile,
          sourceType: 'note',
          text: tagLine,
        }).catch(() => {});
      }

      await onRecordCommunityAction?.('leave_note');
      onTriggerHaptic(8);
      setDraftText('');
      setDraftLocation('');
      setDraftMediaUrl('');
      setDraftTrackTag('');
      setCustomGameFitName('');
      setDraftTaggedHandles([]);
      setDraftTagInput('');
      setDraftIsBrandedContent(false);
      setDraftBrandPartner('');
      closeComposer();
      if (mode === 'profile') {
        setProfileSubTab('tagged');
      } else {
        onChangeMode('feed');
      }
    } finally {
      setPosting(false);
    }
  };

  const handlePublishQuickTweet = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (postingQuickTweet) return;
    if (!listenerProfile) {
      openOwnSocialProfile();
      return;
    }
    const cleanText = quickTweetText.trim();
    if (!cleanText) return;
    setPostingQuickTweet(true);
    try {
      await postWallNote({
        profile: listenerProfile,
        noteTone: listenerProfile.avatarTone || 'navy',
        note: cleanText,
        pinType: 'note',
        isBrandedContent: quickIsBrandedContent,
        brandPartnerName: quickIsBrandedContent ? quickBrandPartner.trim() || undefined : undefined,
      });
      if (cleanText.includes('@')) {
        void dispatchMentionNotifications({
          fromProfile: listenerProfile,
          sourceType: 'note',
          text: cleanText,
        }).catch(() => {});
      }
      await onRecordCommunityAction?.('leave_note');
      onTriggerHaptic([6, 12]);
      setQuickTweetText('');
      setQuickIsBrandedContent(false);
      setQuickBrandPartner('');
    } finally {
      setPostingQuickTweet(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || !activePost || !replyDraft.trim() || sendingReply) return;
    setSendingReply(true);
    try {
      await postWallNote({
        profile: listenerProfile,
        noteTone: listenerProfile.avatarTone || 'navy',
        note: `[reply:${activePost.id}] ${replyDraft.trim()}`,
        pinType: 'note',
      });
      void recordProfileInsight({
        targetProfileId: activePost.profileId,
        field: 'replies',
        viewerProfileId: listenerProfile.profileId,
      });
      onTriggerHaptic(6);
      setReplyDraft('');
    } finally {
      setSendingReply(false);
    }
  };

  const renderAvatar = (
    name: string,
    author: ListenerProfile | undefined,
    fallbackTone = 'navy',
    sizeClass = 'w-10 h-10',
    customSrc?: string
  ) => {
    const src = author?.avatarDataUrl || customSrc;
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden shrink-0 flex items-center justify-center text-white text-xs font-bold uppercase bg-neutral-200`}
        style={
          src
            ? undefined
            : {
                background:
                  TONE_SWATCH_GRADIENTS[
                    (author?.avatarTone || fallbackTone || 'navy') as keyof typeof TONE_SWATCH_GRADIENTS
                  ] || TONE_SWATCH_GRADIENTS.navy,
              }
        }
      >
        {src ? (
          <img
            src={src}
            alt={name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          (name || 'W').slice(0, 2)
        )}
      </div>
    );
  };

  const renderMinimalPostCard = (post: StarterFeedPost, inThreadView = false) => {
    const author = profileById.get(post.profileId);
    const isSelf = listenerProfile?.profileId === post.profileId;
    const followed = isFollowing(post.profileId);
    const replies = repliesByParentId.get(post.id) || [];
    const liked = likedIds.includes(post.id);
    const reposted = repostedIds.includes(post.id);
    const baseLikes = (post.id.charCodeAt(post.id.length - 1) % 34) + 12;
    const likeCount = baseLikes + (liked ? 1 : 0);
    const repostCount = (post.id.charCodeAt(0) % 4) + (reposted ? 1 : 0);
    const hasVideo = isDisplayableVideoSrc(post.mediaUrl);
    const hasImage = isDisplayableImageSrc(post.mediaUrl);
    const isGameFit = post.fitMeta?.kind === 'game';
    const gameEquipped = isGameFit
      ? buildEquippedItemsForSocialFit(post.fitMeta?.itemIds || [])
      : [];
    const gameItemNames = isGameFit
      ? (post.fitMeta?.itemIds || [])
          .map((id) => getItemById(id)?.name)
          .filter((n): n is string => Boolean(n))
          .slice(0, 3)
      : [];
    const gameFitTotalPrice = isGameFit
      ? (post.fitMeta?.itemIds || []).reduce((sum, id) => sum + (getItemById(id)?.price ?? 0), 0)
      : 0;
    const safeExternalLink =
      post.mediaUrl && !hasImage && !hasVideo && isSafeHttpUrl(post.mediaUrl) ? post.mediaUrl : '';

    const handleDisplay = post.authorHandle
      ? post.authorHandle.startsWith('@')
        ? post.authorHandle
        : `@${post.authorHandle}`
      : '@wclubmember';

    const secondaryContext = isGameFit
      ? `Fit · ${post.fitMeta?.name || 'Fitcheck Fit'}`
      : post.fitMeta?.location
      ? post.fitMeta.location
      : post.trackTag
      ? `♫ ${post.trackTag}`
      : '';

    const postTags = getPostTaggedHandles(post);
    const isBrandAuthor = post.authorRole === 'brand';
    const isTagsRevealed = revealedTagsPostIds.includes(post.id);
    const isCurrentUserTagged = Boolean(
      myHandleNorm && postTags.some((h) => h.replace(/^@+/, '').toLowerCase() === myHandleNorm)
    );
    const isHiddenFromMyTagged = hiddenTaggedPostIds.includes(post.id);

    const openTaggedHandleProfile = (handle: string, e: React.MouseEvent) => {
      e.stopPropagation();
      const target = profileByHandle.get(handle.replace(/^@+/, '').toLowerCase());
      if (target) {
        openInSocialProfile(target);
      }
    };

    const renderMediaTagOverlay = () => {
      if (postTags.length === 0) return null;
      return (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleRevealPostTags(post.id);
            }}
            aria-label={isTagsRevealed ? 'Hide tagged accounts' : 'Show tagged accounts'}
            aria-pressed={isTagsRevealed}
            className={`absolute bottom-2.5 left-2.5 z-20 min-h-[28px] px-2.5 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all shadow-sm ${
              isTagsRevealed
                ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18]'
                : 'bg-[#1E1B18]/85 hover:bg-[#1E1B18] text-white border-white/25'
            }`}
          >
            <Tag className="w-3 h-3" />
            <span>{postTags.length}</span>
          </button>

          {isTagsRevealed && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-3 bottom-12 z-20 flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto"
            >
              {postTags.map((tagHandle) => {
                const matchedProfile = profileByHandle.get(
                  tagHandle.replace(/^@+/, '').toLowerCase()
                );
                return (
                  <button
                    key={tagHandle}
                    type="button"
                    disabled={!matchedProfile}
                    onClick={(e) => openTaggedHandleProfile(tagHandle, e)}
                    className="relative px-2.5 py-1 rounded-lg bg-[#1E1B18]/92 hover:bg-[#FFD23F] text-[#FFFDF7] hover:text-[#1B1815] border border-[#FFD23F]/75 text-[11.5px] font-extrabold shadow-md inline-flex items-center gap-1 cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <UserCheck className="w-3 h-3 shrink-0" />
                    <span>{tagHandle}</span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      );
    };

    const showThreadLine = inThreadView ? replies.length > 0 : replies.length > 0;
    const canQuickFollow = !isSelf && !post.isStarter && Boolean(post.profileId) && !followed;

    return (
      <article
        key={post.id}
        data-insight-author={!post.isStarter && post.profileId ? post.profileId : undefined}
        data-insight-post={post.id}
        className={`px-3.5 sm:px-4 ${
          inThreadView ? 'pt-3.5 pb-3' : 'py-3.5 hover:bg-[#FAF3E1]/65 perf-feed-card'
        } bg-[#FFFDF7]/92 transition-colors`}
      >
        <div className="flex items-start gap-3">
          {/* LEFT GUTTER: Avatar + Threads-style Quick Follow Badge + Thread Spine */}
          <div className="w-10 shrink-0 flex flex-col items-center self-stretch">
            <div className="relative">
              <button
                type="button"
                disabled={!author}
                onClick={() => author && openInSocialProfile(author)}
                aria-label={author ? `View ${post.authorName} profile` : post.authorName}
                className="block rounded-full bg-transparent border-0 p-0 cursor-pointer disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E1B18]"
              >
                {renderAvatar(
                  post.authorName,
                  author,
                  post.noteTone,
                  'w-10 h-10',
                  post.profileId === 'host-mrbiggs717o'
                    ? '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'
                    : post.profileId === 'host-wclub-street'
                    ? '/assets/aistudio/CaptureOne1272_6faa460f.jpeg'
                    : undefined
                )}
              </button>
              {canQuickFollow && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTriggerHaptic(5);
                    toggleFollow(post.profileId);
                  }}
                  aria-label={`Follow ${post.authorName}`}
                  title={`Follow ${post.authorName}`}
                  className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                >
                  <Plus className="w-2.5 h-2.5 stroke-[3]" />
                </button>
              )}
            </div>

            {showThreadLine && (
              <span
                aria-hidden="true"
                className="w-[2px] flex-1 min-h-[18px] mt-2 rounded-full bg-neutral-200"
              />
            )}
          </div>

          {/* RIGHT CONTENT COLUMN: Author Row -> Body -> Media -> Action Bar */}
          <div className="flex-1 min-w-0">
            {/* Single-Line X / Threads Author Header */}
            <div className="flex items-start justify-between gap-2 relative">
              <button
                type="button"
                disabled={!author}
                onClick={() => author && openInSocialProfile(author)}
                className="min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer disabled:cursor-default"
              >
                <div className="flex items-center gap-1 flex-wrap leading-tight">
                  <span className="text-[14.5px] sm:text-[15px] font-bold text-[#0F1419] tracking-tight truncate max-w-[170px] sm:max-w-none hover:underline">
                    {post.authorName}
                  </span>
                  {post.isStarter && (
                    <BadgeCheck className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                  )}
                  {isBrandAuthor && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                      <Building2 className="w-2.5 h-2.5" />
                      <span>Brand</span>
                    </span>
                  )}
                  <span className="text-[13px] text-neutral-500 truncate">
                    {handleDisplay}
                  </span>
                  <span className="text-[13px] text-neutral-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[13px] text-neutral-500 tabular-nums shrink-0">
                    {formatShortTime(post.createdAt)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] mt-0.5">
                  {post.isBrandedContent ? (
                    <span
                      className="inline-flex items-center text-[#9A5B00]"
                      title={
                        post.brandPartnerName
                          ? `Branded Content · with ${post.brandPartnerName}`
                          : 'Branded Content'
                      }
                      aria-label={
                        post.brandPartnerName
                          ? `Branded Content with ${post.brandPartnerName}`
                          : 'Branded Content'
                      }
                    >
                      <Tag className="w-3.5 h-3.5 fill-[#FFD23F]" aria-hidden="true" />
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center text-[#5C5346]/70"
                      title="Not branded"
                      aria-label="Not branded"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-3.5 h-3.5"
                        aria-hidden="true"
                      >
                        <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
                        <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
                        <line x1="3" y1="21" x2="21" y2="3" />
                      </svg>
                    </span>
                  )}
                  {secondaryContext && (
                    <>
                      <span aria-hidden="true" className="text-neutral-400">·</span>
                      <span className="text-neutral-500 truncate">{secondaryContext}</span>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                aria-label="Post options"
                onClick={() => {
                  onTriggerHaptic(4);
                  setOpenMenuPostId((curr) => (curr === post.id ? null : post.id));
                }}
                className="-mt-1 -mr-1.5 w-8 h-8 rounded-full hover:bg-neutral-100 text-neutral-400 hover:text-[#0F1419] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {openMenuPostId === post.id && (
                <div className="absolute right-0 top-8 z-30 w-52 rounded-2xl bg-white border border-neutral-200 shadow-[0_14px_34px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs font-semibold text-neutral-800">
                  {isGameFit && post.fitMeta && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuPostId(null);
                          handleTryGameFit(post.fitMeta!, false);
                        }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-neutral-100 text-left flex items-center gap-2 cursor-pointer"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>Try Fit in Studio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuPostId(null);
                          handleTryGameFit(post.fitMeta!, true);
                        }}
                        className="w-full px-3 py-2 rounded-xl hover:bg-[#34C786]/15 text-[#14532D] text-left flex items-center gap-2 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {gameFitTotalPrice > 0
                            ? `Shop Fit Pieces ($${gameFitTotalPrice.toLocaleString()})`
                            : 'Shop Fit Pieces'}
                        </span>
                      </button>
                    </>
                  )}
                  {isCurrentUserTagged && !isSelf && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuPostId(null);
                        toggleHideTaggedPost(post.id);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-neutral-100 text-left flex items-center gap-2 cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>
                        {isHiddenFromMyTagged ? 'Show on my Tagged tab' : 'Hide from my Tagged tab'}
                      </span>
                    </button>
                  )}
                  {!isSelf && !post.isStarter && post.profileId && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuPostId(null);
                        toggleFollow(post.profileId);
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-neutral-100 text-left flex items-center gap-2 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{followed ? 'Unfollow' : 'Follow'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuPostId(null);
                      handleSharePost(post);
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-neutral-100 text-left flex items-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                </div>
              )}
            </div>

            {/* Thread / Post Body Text */}
            {post.cleanBody && (
              <div
                onClick={() => {
                  if (!inThreadView) {
                    onTriggerHaptic(4);
                    setActivePostId(post.id);
                  }
                }}
                className={`mt-1 ${!inThreadView ? 'cursor-pointer' : ''}`}
              >
                <p className="text-[14.5px] sm:text-[15px] text-[#0F1419] leading-[1.45] whitespace-pre-wrap break-words">
                  {renderTweetBody(post.cleanBody)}
                </p>
              </div>
            )}

            {/* Attached Visual Media (Fit, Video, or Photo) — Aligned to Content Column */}
            {(isGameFit || hasVideo || hasImage) && (
              <div className="mt-2.5">
                {isGameFit && post.fitMeta ? (
                  <div className="relative rounded-2xl overflow-hidden bg-[#FAF3E1] border-2 border-[#1E1B18]/20 shadow-[2px_3px_0_rgba(30,27,24,0.12)]">
                    <div
                      onClick={() => {
                        if (!inThreadView) {
                          onTriggerHaptic(4);
                          setActivePostId(post.id);
                        }
                      }}
                      className={`relative h-[280px] sm:h-[330px] w-full flex items-end justify-center pt-5 pb-3 px-4 ${
                        !inThreadView ? 'cursor-pointer' : ''
                      }`}
                    >
                      <LookbookFigureThumb
                        equippedItems={gameEquipped}
                        colorwayId={post.fitMeta.colorwayId || 'chocolate'}
                        alt={post.fitMeta.name || 'Fitcheck Fit'}
                        className="h-full"
                      />
                      {renderMediaTagOverlay()}
                    </div>

                    <div className="px-3.5 py-2.5 bg-[#FFFDF7]/95 backdrop-blur-md border-t border-[#1E1B18]/15 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-extrabold text-[#1B1815] truncate">
                          {post.fitMeta.name || 'Fitcheck Fit'}
                        </div>
                        <div className="text-[12px] text-[#5C5346] truncate">
                          {gameItemNames.length > 0
                            ? gameItemNames.join(' · ')
                            : `${(post.fitMeta.itemIds || []).length} styled pieces`}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTryGameFit(post.fitMeta!, false)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:translate-y-[1px]"
                        >
                          <Shirt className="w-3.5 h-3.5" />
                          <span>Try Fit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTryGameFit(post.fitMeta!, true)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:translate-y-[1px]"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>
                            {gameFitTotalPrice > 0
                              ? `Shop · $${gameFitTotalPrice.toLocaleString()}`
                              : 'Shop Fit'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : hasVideo && post.mediaUrl ? (
                  <div className="relative rounded-2xl overflow-hidden">
                    <SafeVideoPlayer
                      src={post.mediaUrl}
                      poster="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg"
                      loop
                      muted
                      preload="none"
                      className="rounded-2xl border border-neutral-200/70 overflow-hidden"
                      videoClassName="w-full max-h-[380px] aspect-[4/4.2] object-cover block"
                    />
                    {renderMediaTagOverlay()}
                  </div>
                ) : hasImage && post.mediaUrl ? (
                  <div
                    onClick={() => {
                      if (!inThreadView) {
                        onTriggerHaptic(4);
                        setActivePostId(post.id);
                      }
                    }}
                    className={`relative rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-200/80 ${
                      !inThreadView ? 'cursor-pointer' : ''
                    }`}
                  >
                    <img
                      src={post.mediaUrl}
                      alt={`${post.authorName} post media`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[380px] aspect-[4/4.2] object-cover block"
                    />
                    {renderMediaTagOverlay()}
                  </div>
                ) : null}
              </div>
            )}

            {/* Tagged Brands & Creators Strip */}
            {postTags.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5C5346]">
                  <Tag className="w-3 h-3" />
                  <span>Tagged</span>
                </span>
                {postTags.map((tagHandle) => {
                  const matchedProfile = profileByHandle.get(
                    tagHandle.replace(/^@+/, '').toLowerCase()
                  );
                  return (
                    <button
                      key={tagHandle}
                      type="button"
                      disabled={!matchedProfile}
                      onClick={(e) => openTaggedHandleProfile(tagHandle, e)}
                      className="px-2 py-0.5 rounded-md bg-[#FAF3E1] hover:bg-[#FFD23F] border border-[#1E1B18]/25 hover:border-[#1E1B18] text-[11.5px] font-extrabold text-[#1B1815] cursor-pointer disabled:cursor-default transition-colors"
                    >
                      {tagHandle}
                    </button>
                  );
                })}
              </div>
            )}

            {safeExternalLink && (
              <div className="mt-2">
                <a
                  href={safeExternalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline break-all"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>{safeExternalLink}</span>
                </a>
              </div>
            )}

            {/* Twitter / Threads Action Row */}
            <div className="mt-2 -ml-2 flex items-center justify-between max-w-[420px] text-neutral-500">
              <button
                type="button"
                onClick={() => toggleLike(post.id)}
                aria-label={liked ? 'Unlike post' : 'Like post'}
                className={`min-h-[36px] px-2 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-medium tabular-nums cursor-pointer transition-colors active:scale-95 ${
                  liked
                    ? 'text-[#FF3040] hover:bg-rose-50'
                    : 'text-neutral-500 hover:text-[#FF3040] hover:bg-rose-50/70'
                }`}
              >
                <Heart className={`w-[17px] h-[17px] ${liked ? 'fill-[#FF3040] text-[#FF3040]' : ''}`} />
                <span>{likeCount}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(5);
                  setActivePostId(post.id);
                }}
                aria-label="Reply to thread"
                className="min-h-[36px] px-2 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-medium tabular-nums text-neutral-500 hover:text-[#0284C7] hover:bg-sky-50/70 cursor-pointer transition-colors"
              >
                <MessageSquare className="w-[17px] h-[17px]" />
                <span>{replies.length}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleRepost(post.id)}
                aria-label="Repost"
                className={`min-h-[36px] px-2 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-medium tabular-nums cursor-pointer transition-colors ${
                  reposted
                    ? 'text-emerald-600 hover:bg-emerald-50'
                    : 'text-neutral-500 hover:text-emerald-600 hover:bg-emerald-50/70'
                }`}
              >
                <Repeat2 className="w-[18px] h-[18px]" />
                <span>{repostCount}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSharePost(post)}
                aria-label="Share post"
                className="min-h-[36px] min-w-[36px] rounded-full inline-flex items-center justify-center text-neutral-500 hover:text-[#0F1419] hover:bg-neutral-100 cursor-pointer transition-colors"
              >
                {copiedPostId === post.id ? (
                  <Check className="w-[17px] h-[17px] text-emerald-600" />
                ) : (
                  <Share2 className="w-[17px] h-[17px]" />
                )}
              </button>
            </div>

            {/* Threads-Style Inline Reply Prompt */}
            {!inThreadView && replies.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setActivePostId(post.id);
                }}
                className="mt-1 text-[12.5px] text-neutral-500 hover:text-[#0F1419] cursor-pointer bg-transparent border-0 p-0 tabular-nums transition-colors"
              >
                {replies.length} {replies.length === 1 ? 'reply' : 'replies'} · View thread
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  // =========================================================================
  // POST FIT COMPOSER SHEET (Dress-Up Game Fits + IRL Fits + Brand/Creator Tags)
  // =========================================================================
  const renderFitComposer = () => {
    if (!isComposerVisible) return null;

    const tagQueryNorm = draftTagInput.trim().replace(/^@+/, '').toLowerCase();
    const taggedLowerSet = new Set(draftTaggedHandles.map((h) => h.toLowerCase()));
    const tagSuggestions = allProfiles
      .filter((p) => {
        const formatted = normalizeTagHandle(p.handle || '');
        if (!formatted) return false;
        if (taggedLowerSet.has(formatted.toLowerCase())) return false;
        if (listenerProfile && p.profileId === listenerProfile.profileId) return false;
        if (!tagQueryNorm) return true;
        return (
          formatted.toLowerCase().includes(tagQueryNorm) ||
          (p.displayName || '').toLowerCase().includes(tagQueryNorm)
        );
      })
      .slice(0, 5);

    return (
      <div className="mx-3.5 mb-3 rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_4px_0_rgba(30,27,24,0.14)] p-4 space-y-3.5 animate-fadeIn">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[15px] font-extrabold text-[#1B1815] leading-tight">
              Post Photo, Video or Fit
            </h4>
            <p className="text-xs text-[#5C5346]">
              Tag brands &amp; creators — tagged posts appear right on their profile
            </p>
          </div>
          <button
            type="button"
            onClick={closeComposer}
            aria-label="Close fit composer"
            className="w-8 h-8 rounded-lg bg-[#FFFDF7] border-2 border-[#1E1B18] text-[#1B1815] hover:bg-[#FFD23F] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Mode Switcher: IRL Photo/Video (Blue) | Dress-Up Game Fit (Green) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setComposerTab('irl');
            }}
            className={`min-h-[38px] rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              composerTab === 'irl'
                ? 'bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Pic or Video</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setGameFits(loadLocalDressUpFits());
              setComposerTab('game');
            }}
            className={`min-h-[38px] rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              composerTab === 'game'
                ? 'bg-[#34C786] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
            }`}
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>Dress-Up Fit</span>
          </button>
        </div>

        {/* Posting As: Creator | Brand */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFDF7] border border-[#1E1B18]/15 px-3 py-2">
          <span className="text-[11.5px] font-extrabold text-[#5C5346]">Posting as</span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setDraftAuthorRole('creator');
              }}
              className={`min-h-[30px] px-2.5 rounded-lg text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all ${
                draftAuthorRole === 'creator'
                  ? 'bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18]'
                  : 'bg-[#FAF3E1] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18]'
              }`}
            >
              <UserCheck className="w-3 h-3" />
              <span>Creator</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setDraftAuthorRole('brand');
              }}
              className={`min-h-[30px] px-2.5 rounded-lg text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-all ${
                draftAuthorRole === 'brand'
                  ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18]'
                  : 'bg-[#FAF3E1] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18]'
              }`}
            >
              <Building2 className="w-3 h-3" />
              <span>Brand</span>
            </button>
          </div>
        </div>

        {/* Branded Content Disclosure: No (Organic) | Yes (Branded Content) */}
        <div className="rounded-xl bg-[#FFFDF7] border border-[#1E1B18]/15 px-3 py-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-extrabold text-[#5C5346]">
              Branded content?
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setDraftIsBrandedContent(false);
                }}
                className={`min-h-[30px] px-2.5 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-all ${
                  !draftIsBrandedContent
                    ? 'bg-[#34C786] text-[#151916] border-2 border-[#1E1B18]'
                    : 'bg-[#FAF3E1] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18]'
                }`}
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setDraftIsBrandedContent(true);
                }}
                className={`min-h-[30px] px-2.5 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-all ${
                  draftIsBrandedContent
                    ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18]'
                    : 'bg-[#FAF3E1] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18]'
                }`}
              >
                Yes · Branded
              </button>
            </div>
          </div>
          {draftIsBrandedContent && (
            <input
              type="text"
              maxLength={60}
              value={draftBrandPartner}
              onChange={(e) => setDraftBrandPartner(e.target.value)}
              placeholder="Brand partner name (optional, e.g. Nike or @brand)"
              className="w-full min-h-[36px] px-3 rounded-lg bg-[#FAF3E1]/70 border border-[#1E1B18]/25 text-xs font-semibold text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
            />
          )}
        </div>

        <form onSubmit={handlePublishFitPost} className="space-y-3">
          {composerTab === 'game' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-600">
                  Pick a Fitcheck Outfit ({gameFits.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(6);
                    onNavigateModal('shop');
                  }}
                  className="text-xs font-bold text-[#111111] underline cursor-pointer bg-transparent border-0 p-0"
                >
                  Style New Fit
                </button>
              </div>

              {/* Responsive Grid Picker of Live Dress-Up Game Fits */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {gameFits.map((fit) => {
                  const active = selectedGameFit?.id === fit.id;
                  const equipped = buildEquippedItemsForSocialFit(fit.itemIds);
                  return (
                    <button
                      key={fit.id}
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(4);
                        setSelectedGameFitId(fit.id);
                        setCustomGameFitName(fit.name);
                      }}
                      className={`w-full rounded-2xl overflow-hidden text-left border transition-all cursor-pointer bg-white ${
                        active
                          ? 'border-[#111111] ring-2 ring-[#111111]/15'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <div className="h-[118px] w-full bg-[#F5F4F0] flex items-end justify-center pt-2 pb-1">
                        <LookbookFigureThumb
                          equippedItems={equipped}
                          colorwayId={fit.colorwayId}
                          alt={fit.name}
                          className="h-full"
                        />
                      </div>
                      <div className="p-2">
                        <div className="text-[13px] font-bold text-[#111111] truncate">
                          {fit.name}
                        </div>
                        <div className="text-[12px] text-neutral-500 truncate">
                          {fit.itemIds.length} pieces · {fit.sourceLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                maxLength={36}
                value={customGameFitName}
                onChange={(e) => setCustomGameFitName(e.target.value)}
                placeholder={selectedGameFit ? selectedGameFit.name : 'Fit title'}
                className="w-full min-h-[40px] px-3.5 rounded-xl bg-white border border-neutral-200 text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
              />

              {draftMediaUrl && isDisplayableVideoSrc(draftMediaUrl) ? (
                <div className="relative rounded-2xl overflow-hidden border border-neutral-200 bg-black">
                  <SafeVideoPlayer
                    src={draftMediaUrl}
                    muted
                    compact
                    preload="metadata"
                    videoClassName="w-full max-h-52 object-cover block"
                  />
                  {draftTaggedHandles.length > 0 && (
                    <span className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] text-[11px] font-extrabold inline-flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      <span>{draftTaggedHandles.length} tagged</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setDraftMediaUrl('')}
                    aria-label="Remove video"
                    className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : draftMediaUrl && isDisplayableImageSrc(draftMediaUrl) ? (
                <div className="relative rounded-2xl overflow-hidden border border-neutral-200 bg-white">
                  <img
                    src={draftMediaUrl}
                    alt="IRL fit preview"
                    className="w-full max-h-52 object-cover block"
                  />
                  {draftTaggedHandles.length > 0 && (
                    <span className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-full bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] text-[11px] font-extrabold inline-flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      <span>{draftTaggedHandles.length} tagged</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setDraftMediaUrl('')}
                    aria-label="Remove photo"
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[104px] rounded-2xl border border-dashed border-neutral-300 bg-white hover:bg-neutral-50 flex flex-col items-center justify-center gap-1.5 text-neutral-600 cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-6 h-6 text-[#111111]" />
                  <span className="text-xs font-bold text-[#111111]">Upload Pic or Short Video</span>
                  <span className="text-[13px] text-neutral-400">
                    Camera roll fit pic, or paste any .mp4 / image URL below
                  </span>
                </button>
              )}

              {draftMediaError && (
                <p className="text-[13px] font-semibold text-rose-600">{draftMediaError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={36}
                  value={draftLocation}
                  onChange={(e) => setDraftLocation(e.target.value)}
                  placeholder="Where? (e.g. Nashville, At the studio)"
                  className="min-h-[40px] px-3.5 rounded-xl bg-white border border-neutral-200 text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
                />
                <input
                  type="url"
                  value={draftMediaUrl.startsWith('data:') ? '' : draftMediaUrl}
                  onChange={(e) => {
                    setDraftMediaError(null);
                    setDraftMediaUrl(e.target.value);
                  }}
                  placeholder="Or paste pic / .mp4 video URL"
                  className="min-h-[40px] px-3.5 rounded-xl bg-white border border-neutral-200 text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>
          )}

          {/* Instagram-Style Tag People & Brands Picker */}
          <div className="rounded-xl bg-[#FFFDF7] border border-[#1E1B18]/20 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-extrabold text-[#1B1815] inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" />
                <span>Tag People &amp; Brands</span>
              </span>
              <span className="text-[11px] font-bold text-[#5C5346] tabular-nums">
                {draftTaggedHandles.length}/10
              </span>
            </div>

            {draftTaggedHandles.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {draftTaggedHandles.map((handle) => (
                  <span
                    key={handle}
                    className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] text-[11.5px] font-extrabold"
                  >
                    <span>{handle}</span>
                    <button
                      type="button"
                      onClick={() => removeDraftTagHandle(handle)}
                      aria-label={`Remove ${handle} tag`}
                      className="w-4 h-4 rounded hover:bg-[#1E1B18]/15 inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={32}
                value={draftTagInput}
                onChange={(e) => setDraftTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addDraftTagHandle(draftTagInput);
                  }
                }}
                placeholder="Type @handle or search WClub profiles..."
                className="flex-1 min-h-[36px] px-3 rounded-lg bg-white border border-[#1E1B18]/20 text-xs text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
              />
              <button
                type="button"
                disabled={!normalizeTagHandle(draftTagInput) || draftTaggedHandles.length >= 10}
                onClick={() => {
                  onTriggerHaptic(4);
                  addDraftTagHandle(draftTagInput);
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#34C786] hover:bg-[#23B574] disabled:opacity-45 text-[#151916] border-2 border-[#1E1B18] text-xs font-extrabold cursor-pointer transition-colors"
              >
                + Tag
              </button>
            </div>

            {tagSuggestions.length > 0 && draftTaggedHandles.length < 10 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {tagSuggestions.map((profile) => {
                  const formatted = normalizeTagHandle(profile.handle || '');
                  if (!formatted) return null;
                  return (
                    <button
                      key={profile.profileId}
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(4);
                        addDraftTagHandle(formatted);
                      }}
                      className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-[#FAF3E1] hover:bg-[#5EA2FF] border border-[#1E1B18]/20 hover:border-[#1E1B18] text-[11px] font-bold text-[#1B1815] cursor-pointer transition-colors"
                    >
                      {renderAvatar(profile.displayName, profile, profile.avatarTone, 'w-4 h-4')}
                      <span className="truncate max-w-[120px]">{formatted}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <textarea
            rows={2}
            maxLength={240}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            disabled={!listenerProfile}
            placeholder={
              listenerProfile
                ? composerTab === 'game'
                  ? 'Add a caption for your Dress-Up fit...'
                  : 'Break down the pieces or vibe of your IRL fit...'
                : 'Create your profile first to post fits'
            }
            className="w-full resize-none rounded-xl bg-white border border-neutral-200 px-3.5 py-2.5 text-base sm:text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
          />

          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              maxLength={40}
              value={draftTrackTag}
              onChange={(e) => setDraftTrackTag(e.target.value)}
              placeholder={
                currentTrackTitle ? `Track tag (${currentTrackTitle})` : 'Optional track or brand tag'
              }
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-white border border-neutral-200 text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
            />

            {listenerProfile ? (
              <CrayonTileButton
                type="submit"
                tileColor={composerTab === 'game' ? 'mint' : 'cobalt'}
                compact
                disabled={
                  posting ||
                  (composerTab === 'game'
                    ? !selectedGameFit
                    : !draftText.trim() && !draftMediaUrl.trim())
                }
              >
                {posting
                  ? 'Posting...'
                  : draftTaggedHandles.length > 0
                    ? `Post & Tag (${draftTaggedHandles.length})`
                    : composerTab === 'game'
                      ? 'Post Game Fit'
                      : 'Post IRL Fit'}
              </CrayonTileButton>
            ) : (
              <CrayonTileButton
                tileColor="yellow"
                compact
                onClick={() => onNavigateModal('profile')}
              >
                Create Profile
              </CrayonTileButton>
            )}
          </div>
        </form>
      </div>
    );
  };

  // =========================================================================
  // THREAD DETAIL & REPLIES VIEW (Twitter / Threads Style)
  // =========================================================================
  if (activePost) {
    const replies = repliesByParentId.get(activePost.id) || [];
    return (
      <div className="bg-[#FFFDF7]/95 text-[#1B1815] flex flex-col">
        <div className="flex items-center justify-between px-3.5 sm:px-4 py-2.5 bg-[#FAF3E1]/95 border-b-2 border-[#1E1B18]/15">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setActivePostId(null);
            }}
            className="min-h-[38px] px-3 -ml-1 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border border-[#1E1B18]/25 hover:border-[#1E1B18] text-[#1B1815] inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="text-sm font-extrabold text-[#1B1815]">
            Thread{replies.length > 0 ? ` · ${replies.length}` : ''}
          </span>
          <span className="w-14" aria-hidden="true" />
        </div>

        <div className="max-h-[58dvh] overflow-y-auto divide-y divide-neutral-200/75">
          {renderMinimalPostCard(activePost, true)}

          <div className="px-3.5 sm:px-4 py-3">
            {replies.length === 0 ? (
              <div className="py-6 text-center text-xs text-neutral-500">
                No replies yet — drop the first reply below.
              </div>
            ) : (
              <div className="space-y-4">
                {replies.map((rep, idx) => {
                  const repAuthor = profileById.get(rep.profileId);
                  const repLiked = likedIds.includes(rep.id);
                  const isLast = idx === replies.length - 1;
                  return (
                    <div key={rep.id} className="flex items-start gap-3">
                      <div className="w-9 shrink-0 flex flex-col items-center self-stretch">
                        {renderAvatar(rep.authorName, repAuthor, rep.noteTone, 'w-9 h-9')}
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="w-[2px] flex-1 min-h-[14px] mt-1.5 rounded-full bg-neutral-200"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 pb-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[13.5px] font-bold text-[#0F1419] truncate">
                              {rep.authorName}
                            </span>
                            <span className="text-xs text-neutral-400 tabular-nums shrink-0">
                              · {formatShortTime(rep.createdAt)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleLike(rep.id)}
                            aria-label={repLiked ? 'Unlike reply' : 'Like reply'}
                            className={`min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                              repLiked
                                ? 'text-[#FF3040] hover:bg-rose-50'
                                : 'text-neutral-400 hover:text-[#FF3040] hover:bg-rose-50/70'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${repLiked ? 'fill-[#FF3040]' : ''}`} />
                          </button>
                        </div>
                        <p className="text-[14px] text-[#0F1419] leading-snug whitespace-pre-wrap break-words mt-0.5">
                          {renderTweetBody(rep.cleanBody)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSendReply}
          className="px-3.5 sm:px-4 py-3 border-t-2 border-[#1E1B18]/15 bg-[#FAF3E1]/95 flex items-center gap-2.5"
        >
          {listenerProfile &&
            renderAvatar(
              listenerProfile.displayName,
              listenerProfile,
              listenerProfile.avatarTone,
              'w-8 h-8'
            )}
          <input
            type="text"
            maxLength={240}
            value={replyDraft}
            onChange={(e) => setReplyDraft(e.target.value)}
            disabled={!listenerProfile}
            placeholder={
              listenerProfile
                ? `Reply to ${activePost.authorHandle || activePost.authorName}...`
                : 'Create profile to reply'
            }
            className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 text-base sm:text-sm text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
          />
          {listenerProfile ? (
            <CrayonTileButton
              type="submit"
              tileColor="cobalt"
              compact
              disabled={sendingReply || !replyDraft.trim()}
            >
              {sendingReply ? '...' : 'Reply'}
            </CrayonTileButton>
          ) : (
            <CrayonTileButton
              tileColor="yellow"
              compact
              onClick={openOwnSocialProfile}
            >
              Sign In
            </CrayonTileButton>
          )}
        </form>
      </div>
    );
  }

  // =========================================================================
  // BLENDED TALENT MARKETPLACE + LIVE DEALS & COLLABS INSIDE WCLUB SOCIAL
  // =========================================================================
  if (mode === 'deals') {
    const hireableCreators = allProfiles
      .filter((p) => p.availableForHire || p.primaryTalent)
      .slice(0, 8);

    const dealsBoardNode = (
      <CollabOffersBoard
        listenerProfile={listenerProfile}
        onTriggerHaptic={onTriggerHaptic}
        onStartGroupNegotiation={onStartOfferGroupNegotiation}
        onOpenDirectThread={onOpenDirectThread}
      />
    );

    const unifiedHubNode = renderTalentMarket
      ? renderTalentMarket(dealsBoardNode)
      : talentMarketSlot;

    return (
      <div className="bg-transparent text-[#1B1815]">
        <div className="px-4 py-3 bg-[#FAF3E1]/95 border-b-2 border-[#1E1B18]/15 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#1B1815]">
              Talent, Deals &amp; UGC
            </h4>
            <p className="text-xs text-[#5C5346]">
              UGC Ad Exchange, open collab deals, verified creators &amp; escrow bookings under one hub
            </p>
          </div>
          <div className="flex items-center gap-2">
            <CrayonTileButton
              tileColor="yellow"
              compact
              onClick={() => {
                onTriggerHaptic(5);
                onChangeMode('feed');
              }}
            >
              <span>For You</span>
            </CrayonTileButton>
            <CrayonTileButton
              tileColor="mint"
              compact
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('tour');
              }}
            >
              <span>Book Me</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </CrayonTileButton>
          </div>
        </div>

        <div className="p-3.5 sm:p-5 space-y-5 max-h-[72dvh] overflow-y-auto pb-20">
          {unifiedHubNode ? (
            unifiedHubNode
          ) : (
            <>
              {dealsBoardNode}
              {ugcBookings.length === 0 && (
                <div className="rounded-[24px] bg-[#F7F7F8] p-5 text-center space-y-2.5">
                  <Briefcase className="w-6 h-6 text-[#111111] mx-auto" />
                  <div className="text-sm font-bold text-[#111111]">Launch a live W Club deal</div>
                  <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                    Book creators for fit checks, music videos, brand promos, or rev-share campaigns.
                  </p>
                </div>
              )}

              {hireableCreators.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-neutral-100">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#111111]">
                      Open Creators ({hireableCreators.length})
                    </span>
                  </div>
                  <div className="divide-y divide-neutral-100">
                    {hireableCreators.map((creator) => {
                      const quickFacts = loadProfileQuickFacts(creator);
                      const creatorScore = computeProfileCoreMetrics({
                        profile: creator,
                        profileReviews,
                        bookings: ugcBookings,
                      }).score;
                      return (
                        <div
                          key={creator.profileId}
                          className="py-2.5 flex items-center justify-between gap-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => openInSocialProfile(creator)}
                            className="flex items-center gap-2.5 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer flex-1"
                          >
                            {renderAvatar(creator.displayName, creator, creator.avatarTone, 'w-10 h-10')}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#111111] truncate">
                                {creator.displayName}
                              </div>
                              <div className="text-[13px] text-neutral-500 truncate">
                                {creator.primaryTalent || 'VIP Creator'}
                                {creator.secondaryTalent ? ` · ${creator.secondaryTalent}` : ''} ·{' '}
                                {creator.city || quickFacts.baseCity} · Score {creatorScore}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => openInSocialProfile(creator)}
                            className="min-h-[34px] px-3.5 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                          >
                            View
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // WCLUB SOCIAL PROFILE (Instagram-Style Header · Scores · Tagged · Fits)
  // =========================================================================
  if (mode === 'profile' || mode === 'followers' || mode === 'following') {
    const activeProfile = viewedProfile || listenerProfile;
    const isOwnProfile = Boolean(
      !viewedProfile || (listenerProfile && viewedProfile.profileId === listenerProfile.profileId)
    );
    const activeProfileSub =
      mode === 'followers' ? 'followers' : mode === 'following' ? 'following' : profileSubTab;

    const activeMetrics = activeProfile
      ? computeProfileCoreMetrics({
          profile: activeProfile,
          profileReviews,
          bookings: ugcBookings,
        })
      : null;
    const activeScore = activeMetrics?.score ?? 0;
    const activeUgcRating = activeMetrics?.averageRating ?? 0;
    const activeUgcReviewCount = activeMetrics?.reviewCount ?? 0;
    const activeUgcDealsCount = activeMetrics?.totalDealsCount ?? 0;

    const activeQuickFacts = activeProfile ? loadProfileQuickFacts(activeProfile) : null;
    const activeAge = resolveDisplayAge(activeProfile);
    const activeLocation = activeProfile?.city || activeQuickFacts?.baseCity || '';
    const activeBio =
      activeProfile?.tagline ||
      activeProfile?.talentHeadline ||
      'WClub member sharing fits, videos & collabs.';
    const activePrimaryTalent = activeProfile?.primaryTalent || 'Creator';
    const activeSecondaryTalent =
      activeProfile?.secondaryTalent ||
      (activeProfile?.skills && activeProfile.skills.length > 0
        ? activeProfile.skills.slice(0, 2).join(', ')
        : '');

    const activeHandleNorm = (activeProfile?.handle || '').replace(/^@+/, '').toLowerCase();
    const activeNameNorm = (activeProfile?.displayName || '').trim().toLowerCase();

    const activeProfilePosts = activeProfile
      ? topLevelPosts.filter((p) => {
          if (p.profileId === activeProfile.profileId) return true;
          const pNorm = (p.authorHandle || '').replace(/^@+/, '').toLowerCase();
          return Boolean(activeHandleNorm && pNorm && pNorm === activeHandleNorm);
        })
      : [];

    // Brand collabs this profile has completed or is actively working on
    const profileBrandCollabs = activeProfile
      ? ugcBookings
          .filter((b) => {
            if (b.bookingRole !== 'brand_to_creator' && !b.isVipBrand) return false;
            const cHandle = (b.creatorHandle || '').replace(/^@+/, '').toLowerCase();
            const oHandle = (b.ownerHandle || '').replace(/^@+/, '').toLowerCase();
            const isCreator =
              b.creatorProfileId === activeProfile.profileId ||
              Boolean(activeHandleNorm && cHandle && cHandle === activeHandleNorm);
            const isOwner =
              b.ownerProfileId === activeProfile.profileId ||
              Boolean(activeHandleNorm && oHandle && oHandle === activeHandleNorm);
            return isCreator || isOwner;
          })
          .sort((a, b) => {
            const ta = Date.parse(a.completedAt || a.updatedAt || a.createdAt || '') || 0;
            const tb = Date.parse(b.completedAt || b.updatedAt || b.createdAt || '') || 0;
            return tb - ta;
          })
      : [];

    // Unified chronological Posts + Brand Collabs feed for the Instagram profile grid
    const combinedProfileGridItems: Array<
      | { kind: 'post'; sortTs: number; post: StarterFeedPost }
      | { kind: 'brand_collab'; sortTs: number; booking: UgcBooking }
    > = [
      ...activeProfilePosts.map((post) => ({
        kind: 'post' as const,
        sortTs: Date.parse(post.createdAt || '') || 0,
        post,
      })),
      ...profileBrandCollabs.map((booking) => ({
        kind: 'brand_collab' as const,
        sortTs: Date.parse(booking.completedAt || booking.updatedAt || booking.createdAt || '') || 0,
        booking,
      })),
    ].sort((a, b) => b.sortTs - a.sortTs);

    // Posts by OTHER brands & creators tagging or mentioning this profile (Instagram Tagged tab)
    const rawTaggedByCreatorsPosts = activeProfile
      ? feedStreamPosts.filter((p) => {
          const authorHandleNorm = (p.authorHandle || '').replace(/^@+/, '').toLowerCase();
          const isAuthoredByProfile =
            p.profileId === activeProfile.profileId ||
            Boolean(activeHandleNorm && authorHandleNorm && authorHandleNorm === activeHandleNorm);
          if (isAuthoredByProfile) return false;

          if (activeHandleNorm && Array.isArray(p.taggedHandles)) {
            if (
              p.taggedHandles.some(
                (h) => h.replace(/^@+/, '').toLowerCase() === activeHandleNorm
              )
            ) {
              return true;
            }
          }

          const haystack = `${p.cleanBody || ''} ${p.note || ''} ${p.trackTag || ''}`.toLowerCase();
          if (activeHandleNorm) {
            const escaped = activeHandleNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            if (new RegExp(`@${escaped}(?![a-z0-9_])`, 'i').test(haystack)) {
              return true;
            }
          }
          if (activeNameNorm.length >= 3 && haystack.includes(activeNameNorm)) {
            return true;
          }
          return false;
        })
      : [];

    const hiddenTaggedCount = isOwnProfile
      ? rawTaggedByCreatorsPosts.filter((p) => hiddenTaggedPostIds.includes(p.id)).length
      : 0;

    const taggedByCreatorsPosts = isOwnProfile
      ? rawTaggedByCreatorsPosts.filter((p) => !hiddenTaggedPostIds.includes(p.id))
      : rawTaggedByCreatorsPosts;

    const filteredTaggedPosts = taggedByCreatorsPosts.filter((p) => {
      if (taggedFilter === 'photos') return isDisplayableImageSrc(p.mediaUrl);
      if (taggedFilter === 'videos') return isDisplayableVideoSrc(p.mediaUrl);
      if (taggedFilter === 'brands') return p.authorRole === 'brand';
      if (taggedFilter === 'creators') return p.authorRole !== 'brand';
      return true;
    });

    const activeFollowerList = activeProfile
      ? allProfiles.filter((p) => p.profileId !== activeProfile.profileId).slice(0, 24)
      : followerProfiles;

    const activeFollowingList = isOwnProfile
      ? followingProfiles
      : activeProfile
        ? (() => {
            const candidates = allProfiles.filter((p) => p.profileId !== activeProfile.profileId);
            if (candidates.length === 0) return [];
            let hash = 0;
            for (let i = 0; i < activeProfile.profileId.length; i += 1) {
              hash = (hash * 31 + activeProfile.profileId.charCodeAt(i)) % 997;
            }
            const count = Math.min(candidates.length, 3 + (hash % 5));
            const offset = hash % candidates.length;
            const rotated = [...candidates.slice(offset), ...candidates.slice(0, offset)];
            return rotated.slice(0, count);
          })()
        : [];

    const isFollowingViewed = activeProfile ? isFollowing(activeProfile.profileId) : false;

    // Top 10 Friends & Fitcheck Report Card score computation
    const fitsByProfileId = new Map<string, FriendFit[]>();
    const addFriendFit = (pid: string | undefined, fit: FriendFit) => {
      if (!pid || !fit.itemIds.length) return;
      const list = fitsByProfileId.get(pid) ?? [];
      list.push(fit);
      fitsByProfileId.set(pid, list);
    };
    for (const post of topLevelPosts) {
      if (post.fitMeta?.kind === 'game') {
        addFriendFit(post.profileId, {
          itemIds: post.fitMeta.itemIds || [],
          colorwayId: post.fitMeta.colorwayId,
          backdropId: post.fitMeta.backdropId,
          name: post.fitMeta.name,
        });
      }
    }
    for (const look of socialLooks) {
      addFriendFit(look.profileId, {
        itemIds: look.itemIds,
        colorwayId: look.colorwayId,
        backdropId: look.backdropId,
        name: look.title,
      });
    }

    const activeProfileFriendFits: FriendFit[] = activeProfile
      ? [
          ...(fitsByProfileId.get(activeProfile.profileId) ?? []),
          ...(isOwnProfile
            ? loadLocalDressUpFits().map((f) => ({
                itemIds: f.itemIds,
                colorwayId: f.colorwayId,
                backdropId: f.backdropId,
                name: f.name,
              }))
            : []),
        ]
      : [];
    const computedFitReport = bestFitReport(activeProfileFriendFits);
    const savedOwnReport = isOwnProfile ? loadBestRunwayReportCard() : null;
    const activeFitReport =
      savedOwnReport && savedOwnReport.score >= computedFitReport.score
        ? { score: savedOwnReport.score, grade: savedOwnReport.grade }
        : computedFitReport;

    const activeFitcheckLog = isOwnProfile
      ? mergeDailyFitcheckLogs(localDailyFitcheckLog, activeProfile?.dailyFitcheckLog)
      : activeProfile?.dailyFitcheckLog || {};
    const activeFitcheckStats = computeDailyFitcheckStats(
      activeFitcheckLog,
      activeFitReport.score
    );
    const activeProfileGpaDisplay =
      activeFitcheckStats.totalDays > 0
        ? activeFitcheckStats.gpaFormatted
        : typeof activeProfile?.fitcheckGpa === 'number' && activeProfile.fitcheckGpa > 0
        ? activeProfile.fitcheckGpa.toFixed(2)
        : activeFitcheckStats.gpaFormatted;
    const activeProfileGradeDisplay =
      activeFitcheckStats.letterGrade ??
      (typeof activeProfile?.fitcheckGpa === 'number' && activeProfile.fitcheckGpa > 0
        ? gradeFromFitcheckGpa(activeProfile.fitcheckGpa)
        : activeFitReport.grade || null);

    // Unified Collaborators roster derived from real Brand Collabs, tagged posts, and collab reviews
    type ProfileCollaboratorEntry = {
      key: string;
      displayName: string;
      handle: string;
      profile: ListenerProfile | null;
      collabCount: number;
      contextLabel: string;
      isBrand: boolean;
    };
    const profileCollaborators: ProfileCollaboratorEntry[] = (() => {
      if (!activeProfile) return [];
      const byKey = new Map<string, ProfileCollaboratorEntry>();
      const profileById = new Map(allProfiles.map((p) => [p.profileId, p]));
      const profileByHandle = new Map(
        allProfiles
          .filter((p) => Boolean(p.handle))
          .map((p) => [p.handle.replace(/^@+/, '').toLowerCase(), p])
      );

      const upsertCollab = (params: {
        profileId?: string;
        handle?: string;
        displayName?: string;
        contextLabel: string;
        isBrand?: boolean;
      }) => {
        const cleanHandle = (params.handle || '').trim().replace(/^@+/, '').toLowerCase();
        if (
          (params.profileId && params.profileId === activeProfile.profileId) ||
          (cleanHandle && activeHandleNorm && cleanHandle === activeHandleNorm)
        ) {
          return;
        }
        const matched =
          (params.profileId ? profileById.get(params.profileId) : undefined) ||
          (cleanHandle ? profileByHandle.get(cleanHandle) : undefined) ||
          null;
        if (matched && matched.profileId === activeProfile.profileId) return;

        const key = matched
          ? `id:${matched.profileId}`
          : cleanHandle
          ? `h:${cleanHandle}`
          : `n:${(params.displayName || '').trim().toLowerCase()}`;
        if (!key || key === 'n:') return;

        const existing = byKey.get(key);
        if (existing) {
          existing.collabCount += 1;
          if (!existing.profile && matched) existing.profile = matched;
          if (params.isBrand) existing.isBrand = true;
          return;
        }

        const resolvedName =
          matched?.displayName ||
          (params.displayName || '').trim() ||
          (cleanHandle ? `@${cleanHandle}` : 'Collaborator');
        const resolvedHandle = matched?.handle
          ? matched.handle.startsWith('@')
            ? matched.handle
            : `@${matched.handle}`
          : cleanHandle
          ? `@${cleanHandle}`
          : '';

        byKey.set(key, {
          key,
          displayName: resolvedName,
          handle: resolvedHandle,
          profile: matched,
          collabCount: 1,
          contextLabel: params.contextLabel,
          isBrand: Boolean(params.isBrand),
        });
      };

      for (const b of profileBrandCollabs) {
        const isCreatorSide =
          b.creatorProfileId === activeProfile.profileId ||
          Boolean(
            activeHandleNorm &&
              b.creatorHandle.replace(/^@+/, '').toLowerCase() === activeHandleNorm
          );
        if (isCreatorSide) {
          upsertCollab({
            profileId: b.ownerProfileId,
            handle: b.ownerHandle,
            displayName: b.ownerName,
            contextLabel: b.isVipBrand ? 'VIP Brand Partner' : 'Brand Collab',
            isBrand: true,
          });
        } else {
          upsertCollab({
            profileId: b.creatorProfileId,
            handle: b.creatorHandle,
            displayName: b.creatorName,
            contextLabel: 'Creator Collab',
            isBrand: false,
          });
        }
        for (const rawParticipant of b.participants || []) {
          const h = rawParticipant.trim();
          if (h.startsWith('@')) {
            upsertCollab({
              handle: h,
              displayName: h,
              contextLabel: 'Campaign Collaborator',
              isBrand: false,
            });
          }
        }
      }

      for (const p of activeProfilePosts) {
        for (const h of p.taggedHandles || []) {
          upsertCollab({
            handle: h,
            displayName: h,
            contextLabel: p.isBrandedContent ? 'Branded Partner' : 'Tagged Collaborator',
            isBrand: Boolean(p.isBrandedContent),
          });
        }
        if (p.isBrandedContent && p.brandPartnerName) {
          upsertCollab({
            displayName: p.brandPartnerName,
            contextLabel: 'Branded Content Partner',
            isBrand: true,
          });
        }
      }

      for (const p of taggedByCreatorsPosts) {
        upsertCollab({
          profileId: p.profileId,
          handle: p.authorHandle,
          displayName: p.authorName,
          contextLabel: p.authorRole === 'brand' ? 'Brand Mention' : 'Tagged Together',
          isBrand: p.authorRole === 'brand',
        });
      }

      for (const r of profileReviews) {
        if (r.targetProfileId === activeProfile.profileId) {
          upsertCollab({
            profileId: r.reviewerProfileId,
            handle: r.reviewerHandle,
            displayName: r.reviewerName,
            contextLabel: 'Verified Collab Review',
          });
        } else if (r.reviewerProfileId === activeProfile.profileId) {
          upsertCollab({
            profileId: r.targetProfileId,
            contextLabel: 'Reviewed Collaborator',
          });
        }
      }

      return Array.from(byKey.values()).sort((a, b) => b.collabCount - a.collabCount);
    })();

    const topFriends = activeProfile
      ? rankTopFriends({
          friends: [...activeFollowingList, ...activeFollowerList].filter(
            (p) => p.profileId !== activeProfile.profileId
          ),
          fitsByProfileId,
          profileReviews,
          bookings: ugcBookings,
        })
      : [];

    const formattedHandle = activeProfile?.handle
      ? activeProfile.handle.startsWith('@')
        ? activeProfile.handle
        : `@${activeProfile.handle}`
      : '';

    const switchProfileTab = (
      tab: 'posts' | 'fits' | 'collabs' | 'tagged' | 'followers' | 'following' | 'hub'
    ) => {
      onTriggerHaptic(4);
      setActiveBrandCollabId(null);
      setProfileSubTab(tab);
      onChangeMode('profile');
    };

    const handleShareProfile = () => {
      if (!activeProfile) return;
      onTriggerHaptic(5);
      try {
        navigator.clipboard
          ?.writeText(`${activeProfile.displayName} (${formattedHandle}) on WClub Social`)
          ?.catch?.(() => {});
      } catch {
        // Ignore clipboard errors
      }
      setCopiedProfileShare(true);
      window.setTimeout(() => setCopiedProfileShare(false), 1600);
    };

    const renderGridTile = (post: StarterFeedPost, showCreatorTag = false) => {
      const hasVid = isDisplayableVideoSrc(post.mediaUrl);
      const hasImg = isDisplayableImageSrc(post.mediaUrl);
      const isGame = post.fitMeta?.kind === 'game';
      const creatorHandle = post.authorHandle
        ? post.authorHandle.startsWith('@')
          ? post.authorHandle
          : `@${post.authorHandle}`
        : post.authorName;

      return (
        <button
          key={post.id}
          type="button"
          onClick={() => setActivePostId(post.id)}
          className="aspect-[4/5] relative overflow-hidden bg-white text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#111111]"
        >
          {isGame && post.fitMeta ? (
            <div className="w-full h-full flex flex-col">
              <WardrobeTitle name={post.fitMeta.name || post.authorName || 'Fit'} small />
              <div className="flex-1 min-h-0 flex items-end justify-center">
                <LookbookFigureThumb
                  equippedItems={buildEquippedItemsForSocialFit(post.fitMeta.itemIds || [])}
                  colorwayId={post.fitMeta.colorwayId || 'chocolate'}
                  alt={post.fitMeta.name || 'Game Fit'}
                  className="h-[94%]"
                />
              </div>
            </div>
          ) : hasVid && post.mediaUrl ? (
            <div className="w-full h-full bg-black relative">
              <video
                src={post.mediaUrl}
                muted
                playsInline
                controls={false}
                disableRemotePlayback
                preload="metadata"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center">
                <Play className="w-3 h-3 fill-white" />
              </span>
            </div>
          ) : hasImg && post.mediaUrl ? (
            <img
              src={post.mediaUrl}
              alt={post.cleanBody}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
          ) : (
            <div className="w-full h-full p-2.5 flex flex-col justify-between bg-[#F5F5F7] text-[#111111]">
              <span className="text-[11px] sm:text-[12px] text-neutral-400">
                {formatShortTime(post.createdAt)}
              </span>
              <p className="text-[12px] sm:text-[13px] font-semibold leading-snug line-clamp-4">
                {post.cleanBody}
              </p>
            </div>
          )}

          {(post.isBrandedContent || (showCreatorTag && post.authorRole === 'brand')) && (
            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18] text-[9.5px] font-extrabold uppercase tracking-wider inline-flex items-center gap-0.5 shadow-xs">
              <Building2 className="w-2.5 h-2.5" />
              <span>{post.isBrandedContent ? 'Branded' : 'Brand'}</span>
            </span>
          )}

          {showCreatorTag && (
            <span className="absolute bottom-1.5 left-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] sm:text-[11px] font-semibold truncate backdrop-blur-[2px] inline-flex items-center gap-1">
              <Tag className="w-2.5 h-2.5 shrink-0 text-[#FFD23F]" />
              <span className="truncate">{creatorHandle}</span>
            </span>
          )}
        </button>
      );
    };

    const getBrandPartnerMeta = (booking: UgcBooking) => {
      const brandName = booking.ownerName || booking.ownerHandle || 'Brand Partner';
      const brandHandle = booking.ownerHandle
        ? booking.ownerHandle.startsWith('@')
          ? booking.ownerHandle
          : `@${booking.ownerHandle}`
        : '';
      const creatorName = booking.creatorName || activeProfile?.displayName || 'Creator';
      const creatorHandle = booking.creatorHandle
        ? booking.creatorHandle.startsWith('@')
          ? booking.creatorHandle
          : `@${booking.creatorHandle}`
        : formattedHandle || creatorName;
      const isCompleted = booking.status === 'completed';
      const dateLabel = formatShortTime(booking.completedAt || booking.createdAt || booking.eventDate);
      return { brandName, brandHandle, creatorName, creatorHandle, isCompleted, dateLabel };
    };

    const renderBrandCollabGridTile = (booking: UgcBooking) => {
      const { brandName, isCompleted } = getBrandPartnerMeta(booking);
      return (
        <button
          key={`collab-tile-${booking.bookingId}`}
          type="button"
          onClick={() => {
            onTriggerHaptic(5);
            setActiveBrandCollabId(booking.bookingId);
          }}
          className="aspect-[4/5] relative overflow-hidden bg-gradient-to-br from-[#16171D] via-[#20222C] to-[#0D0E12] text-left text-white cursor-pointer group p-2.5 sm:p-3 flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.12em] text-amber-300/95 truncate">
              Brand Collab
            </span>
            <span className="w-5 h-5 rounded-full bg-white/12 flex items-center justify-center shrink-0">
              <Briefcase className="w-2.5 h-2.5 text-white" />
            </span>
          </div>

          <div className="space-y-1 my-auto">
            <div className="text-[11px] sm:text-xs font-extrabold text-white/75 truncate">
              × {brandName}
            </div>
            <div className="text-[12.5px] sm:text-[14px] font-black leading-tight line-clamp-3 tracking-tight group-hover:text-amber-200 transition-colors">
              {booking.campaignTitle}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-white/15 text-[10px] sm:text-[11px]">
            <span className={isCompleted ? 'text-emerald-300 font-bold' : 'text-sky-300 font-bold'}>
              {isCompleted ? 'Completed' : 'In Progress'}
            </span>
            {booking.eventDate && (
              <span className="text-white/55 tabular-nums truncate">{booking.eventDate}</span>
            )}
          </div>
        </button>
      );
    };

    const renderBrandCollabPostCard = (booking: UgcBooking) => {
      const { brandName, brandHandle, creatorName, creatorHandle, isCompleted, dateLabel } =
        getBrandPartnerMeta(booking);
      const likeKey = `brand_collab_${booking.bookingId}`;
      const liked = likedIds.includes(likeKey);
      const baseLikes = (booking.bookingId.charCodeAt(booking.bookingId.length - 1) % 28) + 18;
      const likeCount = baseLikes + (liked ? 1 : 0);
      const shareKey = `brand_collab_share_${booking.bookingId}`;

      return (
        <article
          key={`collab-post-${booking.bookingId}`}
          className="bg-white border-b border-neutral-100 pb-4"
        >
          {/* Instagram Paid Partnership Header */}
          <div className="px-3.5 sm:px-4 py-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex items-center shrink-0">
                {renderAvatar(
                  creatorName,
                  activeProfile ?? undefined,
                  activeProfile?.avatarTone || 'navy',
                  'w-9 h-9 ring-2 ring-white z-10'
                )}
                <div
                  aria-hidden="true"
                  className="-ml-2.5 w-8 h-8 rounded-full bg-[#111111] text-white border-2 border-white flex items-center justify-center text-[11px] font-black uppercase shadow-xs"
                >
                  {brandName.slice(0, 2)}
                </div>
              </div>

              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[13.5px] font-extrabold text-[#111111] truncate">
                    {creatorHandle}
                  </span>
                  <span className="text-[13px] text-neutral-500">and</span>
                  <span className="text-[13.5px] font-extrabold text-[#111111] truncate">
                    {brandName}
                  </span>
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0095F6] shrink-0" />
                </div>
                <div className="text-[12px] text-neutral-500 truncate mt-0.5">
                  Paid partnership with {brandName} · {dateLabel}
                </div>
              </div>
            </div>

            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                isCompleted
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-sky-50 text-sky-700'
              }`}
            >
              {isCompleted ? 'Completed' : 'In Progress'}
            </span>
          </div>

          {/* 4:5 Instagram-Style Brand Campaign Poster */}
          <div className="px-3.5 sm:px-4">
            <div className="relative rounded-[20px] sm:rounded-[24px] overflow-hidden bg-gradient-to-br from-[#14151B] via-[#1E202A] to-[#0B0C10] text-white border border-neutral-200/70 p-5 sm:p-6 flex flex-col justify-between min-h-[280px] sm:min-h-[320px]">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300/95">
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Brand Partnership</span>
                </span>
                {booking.isVipBrand && (
                  <span className="text-white/75">VIP Brand</span>
                )}
              </div>

              <div className="py-5 space-y-2">
                <div className="text-xs sm:text-sm font-bold text-white/70">
                  {brandName} × {creatorName}
                </div>
                <h4 className="text-xl sm:text-2xl font-black tracking-tight leading-snug">
                  {booking.campaignTitle}
                </h4>
                {booking.deliverables && (
                  <p className="text-xs sm:text-[13px] text-white/75 leading-relaxed">
                    Deliverables: {booking.deliverables}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-white/80">
                <span className="font-semibold">
                  {booking.pricingModel === 'firm'
                    ? 'Sponsored Brand Deal'
                    : `${booking.splitPercentage}% Rev-Share Partnership`}
                </span>
                {booking.eventDate && (
                  <span className="tabular-nums text-white/65">{booking.eventDate}</span>
                )}
              </div>
            </div>
          </div>

          {/* IG Post Action Row */}
          <div className="px-3.5 sm:px-4 pt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleLike(likeKey)}
                aria-label={liked ? 'Unlike brand collab' : 'Like brand collab'}
                className={`min-h-[44px] px-1.5 -ml-1.5 inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums cursor-pointer transition-transform active:scale-90 ${
                  liked ? 'text-[#FF3B30]' : 'text-[#111111] hover:text-[#FF3B30]'
                }`}
              >
                <Heart className={`w-5 h-5 ${liked ? 'fill-[#FF3B30] text-[#FF3B30]' : ''}`} />
                <span>{likeCount}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(5);
                  try {
                    navigator.clipboard
                      ?.writeText(
                        `${creatorName} × ${brandName} — ${booking.campaignTitle} on WClub Social`
                      )
                      ?.catch?.(() => {});
                  } catch {
                    // Ignore clipboard errors
                  }
                  setCopiedPostId(shareKey);
                  window.setTimeout(() => setCopiedPostId(null), 1600);
                }}
                aria-label="Share brand collab"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#111111] hover:text-neutral-600 cursor-pointer"
              >
                {copiedPostId === shareKey ? (
                  <Check className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Share2 className="w-5 h-5" />
                )}
              </button>
            </div>

            <CrayonTileButton
              tileColor="mint"
              compact
              onClick={() => {
                onTriggerHaptic(6);
                setActiveBrandCollabId(null);
                onChangeMode('deals');
              }}
            >
              Book Collab
            </CrayonTileButton>
          </div>

          {/* IG Post Caption */}
          <div className="px-3.5 sm:px-4 pt-1 space-y-1">
            <p className="text-[13.5px] sm:text-[14px] text-[#111111] leading-snug break-words">
              <span className="font-bold mr-1.5">{creatorHandle}</span>
              <span>
                {booking.campaignDetails ||
                  `Official brand collab with ${brandName} — ${booking.deliverables || booking.campaignTitle}.`}
              </span>
            </p>
            {brandHandle && (
              <div className="text-[12.5px] font-semibold text-[#00376B]">
                {brandHandle} · #BrandCollab
              </div>
            )}
          </div>
        </article>
      );
    };

    // Brand Collab Post Detail View (when tapping a Brand Collab tile from the Posts grid)
    const activeBrandCollab = activeBrandCollabId
      ? profileBrandCollabs.find((b) => b.bookingId === activeBrandCollabId) || null
      : null;
    if (activeBrandCollab) {
      return (
        <div className="bg-white text-[#111111]">
          <div className="sticky top-0 z-10 px-3.5 sm:px-5 py-2.5 border-b border-neutral-100 bg-white/95 backdrop-blur-md flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setActiveBrandCollabId(null);
              }}
              className="min-h-[40px] px-2 -ml-1 rounded-full hover:bg-neutral-100 text-[#111111] inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Profile</span>
            </button>
            <span className="text-xs sm:text-sm font-extrabold text-[#111111]">Brand Collab</span>
            <span className="w-14" aria-hidden="true" />
          </div>
          <div className="pb-16">{renderBrandCollabPostCard(activeBrandCollab)}</div>
        </div>
      );
    }

    // First-time user onboarding directly inside WClub Social
    if (isOwnProfile && !activeProfile && userProfileSlot) {
      return (
        <div className="bg-white text-[#111111] p-4 pb-16">
          {userProfileSlot}
        </div>
      );
    }

    // Dedicated Edit Profile view when user taps "Edit profile"
    if (activeProfile && isOwnProfile && activeProfileSub === 'hub' && userProfileSlot) {
      return (
        <div className="bg-white text-[#111111]">
          <div className="sticky top-0 z-10 px-3.5 sm:px-5 py-2.5 border-b border-neutral-200 bg-white/95 backdrop-blur-md flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => switchProfileTab('posts')}
              className="min-h-[40px] px-2 -ml-1 rounded-full hover:bg-neutral-100 text-[#111111] inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Profile</span>
            </button>
            <span className="text-sm font-extrabold text-[#111111]">Edit profile</span>
            <button
              type="button"
              onClick={() => switchProfileTab('posts')}
              className="min-h-[40px] px-3 rounded-full text-xs font-bold text-[#0095F6] hover:bg-neutral-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </div>
          <div className="p-3 sm:p-5 bg-[#FAFAFA] pb-16">{userProfileSlot}</div>
        </div>
      );
    }

    return (
      <div className="bg-[#FFFDF7]/92 text-[#1B1815]">
        {/* Back bar when viewing another creator's profile */}
        {!isOwnProfile && activeProfile && (
          <div className="px-3.5 sm:px-5 py-2.5 bg-[#FAF3E1]/95 border-b-2 border-[#1E1B18]/15 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setViewedProfile(null);
                onChangeMode('feed');
              }}
              className="min-h-[38px] px-3 -ml-1 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border border-[#1E1B18]/25 hover:border-[#1E1B18] text-[#1B1815] inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Feed</span>
            </button>
            <span className="text-xs sm:text-sm font-extrabold text-[#1B1815] truncate">
              {formattedHandle || activeProfile.displayName}
            </span>
            {onSelectProfile ? (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(5);
                  onSelectProfile(activeProfile);
                }}
                className="min-h-[38px] px-2.5 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] border-2 border-[#1E1B18] text-xs font-extrabold text-[#14171F] cursor-pointer whitespace-nowrap shrink-0"
              >
                Full Card
              </button>
            ) : (
              <span className="w-10" aria-hidden="true" />
            )}
          </div>
        )}

        {/* Instagram-Style Social Profile Header */}
        <div className="px-3.5 sm:px-6 pt-4 pb-3.5 border-b-2 border-[#1E1B18]/15">
          {!activeProfile ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] mx-auto flex items-center justify-center">
                <Users className="w-6 h-6 text-[#1B1815]" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#1B1815]">Join WClub Social</h3>
                <p className="text-xs text-[#5C5346] max-w-xs mx-auto mt-1">
                  Create your profile to follow creators, post fits, and build your circle.
                </p>
              </div>
              <CrayonTileButton tileColor="yellow" onClick={openOwnSocialProfile}>
                Create Profile
              </CrayonTileButton>
            </div>
          ) : (
            <div className="max-w-2xl mx-auto">
              {/* Top Row: Avatar Left + Name & Score + Counts Right (Instagram Layout) */}
              <div className="flex items-center gap-4 sm:gap-7">
                <div className="relative shrink-0">
                  <div className="rounded-full p-[3px] bg-[conic-gradient(from_200deg,#FFD23F,#34C786,#5EA2FF,#FFD23F)]">
                    <div className="rounded-full p-[2px] bg-[#FFFDF7]">
                      {renderAvatar(
                        activeProfile.displayName,
                        activeProfile,
                        activeProfile.avatarTone,
                        'w-[72px] h-[72px] sm:w-[86px] sm:h-[86px]'
                      )}
                    </div>
                  </div>
                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(5);
                        onChangeMode('feed');
                        openComposer();
                      }}
                      aria-label="Create new post"
                      className="absolute -bottom-0.5 -right-0.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] flex items-center justify-center cursor-pointer shadow-[1px_2px_0_#1E1B18]"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
                    </button>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  {/* Display Name + Prominent VIP Badge + Verified Status + Score */}
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1.5 min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                      <h3 className="text-[16px] sm:text-[18px] font-extrabold text-[#111111] tracking-tight truncate">
                        {activeProfile.displayName}
                      </h3>
                      <span
                        title="WClub VIP Member"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[#FFD23F] text-[#1B1815] border-[1.5px] border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] text-[11px] font-black tracking-wide whitespace-nowrap shrink-0"
                      >
                        <Crown className="w-3 h-3 shrink-0" strokeWidth={2.5} />
                        <span>VIP</span>
                      </span>
                      <span
                        title="Verified Profile"
                        className="inline-flex items-center gap-1 text-[11.5px] sm:text-xs font-extrabold text-[#0D5BD9] whitespace-nowrap shrink-0"
                      >
                        <BadgeCheck
                          className="w-4 h-4 text-[#FFFDF7] fill-[#1D7AF2] shrink-0"
                          strokeWidth={2.2}
                        />
                        <span>Verified</span>
                      </span>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 text-[12.5px] sm:text-[13px] font-extrabold text-[#111111] tabular-nums shrink-0"
                      title="WClub Score"
                    >
                      <span className="text-neutral-400 font-semibold">Score</span>
                      <span>{activeScore}</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 text-[12.5px] sm:text-[13px] font-extrabold text-[#111111] tabular-nums shrink-0"
                      title="Fitcheck Report Card GPA & Grade"
                    >
                      <span className="text-neutral-400 font-semibold">GPA</span>
                      <span>{activeProfileGpaDisplay}</span>
                      {activeProfileGradeDisplay && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[10.5px] font-black leading-none text-[#1B1815]">
                          {activeProfileGradeDisplay}
                        </span>
                      )}
                    </span>
                  </div>

                  {/* Posts / Followers / Following Counts */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'posts', n: combinedProfileGridItems.length, label: 'posts' },
                        { id: 'followers', n: activeFollowerList.length, label: 'followers' },
                        { id: 'following', n: activeFollowingList.length, label: 'following' },
                      ] as const
                    ).map(({ id, n, label }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => switchProfileTab(id)}
                        className="min-h-[42px] flex flex-col items-start justify-center bg-transparent border-0 p-0 cursor-pointer text-left"
                      >
                        <span className="text-[15px] sm:text-[17px] font-bold text-[#111111] tabular-nums leading-tight">
                          {n.toLocaleString()}
                        </span>
                        <span className="text-[12px] sm:text-[13px] text-neutral-600 leading-tight truncate max-w-full">
                          {label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Category, Bio & UGC Rating + Fitcheck Report Card Score */}
              <div className="mt-3 space-y-1">
                <div className="text-[13px] text-neutral-500 leading-snug">
                  {activePrimaryTalent}
                  {activeLocation ? ` · ${activeLocation}` : ''}
                </div>
                <p className="text-[13.5px] sm:text-[14px] text-[#111111] leading-snug whitespace-pre-line break-words">
                  {activeBio}
                </p>

                {/* Ratings */}
                <div className="pt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12.5px] sm:text-[13px] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#111111]">
                    <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                    <span>
                      {activeUgcRating > 0
                        ? `${activeUgcReviewCount === 1 ? 'Rating' : 'Ratings'} ${activeUgcRating.toFixed(1)}`
                        : 'Ratings · New'}
                    </span>
                    {activeUgcReviewCount > 0 ? (
                      <span className="text-neutral-500 font-normal">
                        ({activeUgcReviewCount})
                      </span>
                    ) : activeUgcDealsCount > 0 ? (
                      <span className="text-neutral-500 font-normal">
                        · {activeUgcDealsCount} deal{activeUgcDealsCount === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </span>
                </div>

                {/* Daily Fitcheck Report Card Log (Daily Login Streak + Kept Grades + Profile GPA) */}
                <div className="mt-2.5 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20 p-2.5 sm:p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#1B1815]">
                        <Calendar className="w-3.5 h-3.5 text-[#1B1815] shrink-0" />
                        <span>Daily Fitcheck Report Card</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#5C5346] tabular-nums">
                        {activeProfileGpaDisplay !== '—' ? (
                          <>
                            <span className="font-extrabold text-[#1B1815]">
                              GPA {activeProfileGpaDisplay}
                            </span>
                            {activeProfileGradeDisplay && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[#FFD23F] border border-[#1E1B18] text-[10px] font-black leading-none text-[#1B1815]">
                                {activeProfileGradeDisplay}
                              </span>
                            )}
                            <span>
                              {activeFitcheckStats.totalDays > 0
                                ? `· ${activeFitcheckStats.honorStanding} · ${activeFitcheckStats.streakDays}d streak · ${activeFitcheckStats.totalDays} day${activeFitcheckStats.totalDays === 1 ? '' : 's'} kept`
                                : `· ${activeFitcheckStats.honorStanding} · Check in daily to build streak`}
                            </span>
                          </>
                        ) : (
                          <span>
                            Log a daily fitcheck in Dress-Up to keep grades &amp; build your GPA
                          </span>
                        )}
                      </div>
                    </div>

                    {isOwnProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(6);
                          onNavigateModal('shop');
                        }}
                        className={`min-h-[30px] px-2.5 rounded-lg border-[1.5px] border-[#1E1B18] shadow-[1.5px_2px_0_#1E1B18] text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all ${
                          activeFitcheckStats.checkedInToday
                            ? 'bg-[#34C786] hover:bg-[#23B574] text-[#151916]'
                            : 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                        }`}
                      >
                        {activeFitcheckStats.checkedInToday && activeFitcheckStats.todayEntry ? (
                          <>
                            <Check className="w-3 h-3 shrink-0" strokeWidth={2.8} />
                            <span>Today · {activeFitcheckStats.todayEntry.grade}</span>
                          </>
                        ) : (
                          <span>Log Today&apos;s Fit</span>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {activeFitcheckStats.recentDays.map((slot) => (
                      <div
                        key={slot.date}
                        title={
                          slot.entry
                            ? `${slot.date} · Grade ${slot.entry.grade} (${slot.entry.score}/100 · GPA ${slot.entry.gpa.toFixed(2)})`
                            : `${slot.date} · No daily fitcheck logged`
                        }
                        className={`rounded-lg px-1 py-1.5 text-center border transition-colors ${
                          slot.entry
                            ? slot.isToday
                              ? 'bg-[#FFD23F] border-[#1E1B18] text-[#1B1815] shadow-[1px_1.5px_0_#1E1B18]'
                              : 'bg-[#FFFDF7] border-[#1E1B18]/35 text-[#1B1815]'
                            : slot.isToday
                            ? 'bg-[#FFFDF7] border-dashed border-[#1E1B18]/65 text-[#5C5346]'
                            : 'bg-[#FFFDF7]/50 border-[#1E1B18]/12 text-[#9A8F80]'
                        }`}
                      >
                        <div className="text-[9.5px] font-bold leading-none">{slot.shortDay}</div>
                        <div className="mt-0.5 text-[12px] font-black leading-none tabular-nums">
                          {slot.entry ? slot.entry.grade : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Instagram-style handle + quick Add chip row */}
                <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                  {formattedHandle && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg border border-[#1E1B18]/20 bg-[#FAF3E1] text-[12px] font-bold text-[#1B1815]">
                      {formattedHandle}
                    </span>
                  )}
                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(5);
                        onChangeMode('feed');
                        openComposer();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#1E1B18]/25 bg-[#FFFDF7] hover:bg-[#FFD23F] hover:border-[#1E1B18] text-[12px] font-bold text-[#1B1815] cursor-pointer transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Dress-Up 3-Button Profile Action Row: Yellow · Blue · Green */}
              <div className="grid grid-cols-3 gap-2 mt-3.5">
                {isOwnProfile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => switchProfileTab('hub')}
                      className="min-h-[40px] px-2 sm:px-3 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12.5px] sm:text-[13px] font-extrabold truncate cursor-pointer transition-all active:translate-y-[1px]"
                    >
                      Edit profile
                    </button>
                    <button
                      type="button"
                      onClick={handleShareProfile}
                      className="min-h-[40px] px-2 sm:px-3 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12.5px] sm:text-[13px] font-extrabold truncate cursor-pointer transition-all active:translate-y-[1px]"
                    >
                      {copiedProfileShare ? 'Copied' : 'Share profile'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(6);
                        onChangeMode('deals');
                      }}
                      className="min-h-[40px] px-2 sm:px-3 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12.5px] sm:text-[13px] font-extrabold truncate cursor-pointer transition-all active:translate-y-[1px]"
                    >
                      Deals
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(6);
                        toggleFollow(activeProfile.profileId);
                      }}
                      className={`min-h-[40px] px-2 sm:px-3 rounded-lg border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12.5px] sm:text-[13px] font-extrabold truncate cursor-pointer transition-all active:translate-y-[1px] ${
                        isFollowingViewed
                          ? 'bg-[#FAF3E1] hover:bg-[#F4E8CC] text-[#1B1815]'
                          : 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                      }`}
                    >
                      {isFollowingViewed ? 'Following' : 'Follow'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(6);
                        setViewedProfile(null);
                        onChangeMode('deals');
                      }}
                      className="min-h-[40px] px-2 sm:px-3 rounded-lg bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12.5px] sm:text-[13px] font-extrabold truncate cursor-pointer transition-all active:translate-y-[1px]"
                    >
                      Collab
                    </button>
                    <button
                      type="button"
                      onClick={handleShareProfile}
                      className="min-h-[40px] px-2 sm:px-3 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12.5px] sm:text-[13px] font-extrabold truncate cursor-pointer transition-all active:translate-y-[1px]"
                    >
                      {copiedProfileShare ? 'Copied' : 'Share profile'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {isComposerVisible && <div className="pt-3">{renderFitComposer()}</div>}

        {activeProfile && (
          <TopFriendsCards
            friends={topFriends}
            renderAvatar={(p, size) => renderAvatar(p.displayName, p, p.avatarTone, size)}
            onOpenProfile={(p) => {
              onTriggerHaptic(5);
              openInSocialProfile(p);
            }}
          />
        )}

        {/* Instagram 4-Tab Profile Navigation: Posts · Fits · Brand Collabs · Tagged */}
        {Boolean(activeProfile) && (
          <>
            <div className="grid grid-cols-4 border-t-2 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1]/90">
              <button
                type="button"
                aria-label="Posts"
                title="Posts"
                onClick={() => switchProfileTab('posts')}
                className={`min-h-[46px] inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-[3px] transition-colors ${
                  activeProfileSub === 'posts'
                    ? 'bg-[#FFD23F] border-[#1E1B18] text-[#1B1815]'
                    : 'border-transparent text-[#5C5346] hover:bg-[#FFFDF7] hover:text-[#1B1815]'
                }`}
              >
                <LayoutGrid className="w-[20px] h-[20px] sm:w-[18px] sm:h-[18px]" strokeWidth={2} />
                <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wider">
                  Posts
                </span>
              </button>

              <button
                type="button"
                aria-label="Fits"
                title="Fits"
                onClick={() => switchProfileTab('fits')}
                className={`min-h-[46px] inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-[3px] transition-colors ${
                  activeProfileSub === 'fits'
                    ? 'bg-[#34C786] border-[#1E1B18] text-[#151916]'
                    : 'border-transparent text-[#5C5346] hover:bg-[#FFFDF7] hover:text-[#1B1815]'
                }`}
              >
                <Shirt className="w-[20px] h-[20px] sm:w-[18px] sm:h-[18px]" strokeWidth={2} />
                <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wider">
                  Fits
                </span>
              </button>

              <button
                type="button"
                aria-label="Collaborators and Brand Collabs"
                title="Collaborators & Brand Collabs"
                onClick={() => switchProfileTab('collabs')}
                className={`min-h-[46px] inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-[3px] transition-colors ${
                  activeProfileSub === 'collabs'
                    ? 'bg-[#5EA2FF] border-[#1E1B18] text-[#14171F]'
                    : 'border-transparent text-[#5C5346] hover:bg-[#FFFDF7] hover:text-[#1B1815]'
                }`}
              >
                <Briefcase className="w-[20px] h-[20px] sm:w-[18px] sm:h-[18px]" strokeWidth={2} />
                <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wider">
                  Collabs
                  {profileBrandCollabs.length + profileCollaborators.length > 0
                    ? ` (${profileBrandCollabs.length + profileCollaborators.length})`
                    : ''}
                </span>
              </button>

              <button
                type="button"
                aria-label="Tagged from other creators"
                title="Tagged"
                onClick={() => switchProfileTab('tagged')}
                className={`min-h-[46px] inline-flex items-center justify-center gap-1.5 cursor-pointer border-b-[3px] transition-colors ${
                  activeProfileSub === 'tagged'
                    ? 'bg-[#FFD23F] border-[#1E1B18] text-[#1B1815]'
                    : 'border-transparent text-[#5C5346] hover:bg-[#FFFDF7] hover:text-[#1B1815]'
                }`}
              >
                {/* Instagram-style Tagged person-in-frame icon */}
                <svg
                  viewBox="0 0 24 24"
                  className="w-[21px] h-[21px] sm:w-[19px] sm:h-[19px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 5.5 12 2.5l3 3h4a2 2 0 0 1 2 2v11.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2h4Z" />
                  <circle cx="12" cy="11.2" r="2.7" />
                  <path d="M7.5 18.5a4.8 4.8 0 0 1 9 0" />
                </svg>
                <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wider">
                  Tagged
                  {taggedByCreatorsPosts.length > 0 ? ` (${taggedByCreatorsPosts.length})` : ''}
                </span>
              </button>
            </div>

            {/* Profile Sub-Tab Content */}
            {activeProfileSub === 'posts' ? (
              combinedProfileGridItems.length === 0 ? (
                <div className="p-6 sm:p-8 text-center space-y-3 pb-16">
                  <div className="w-12 h-12 rounded-xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex items-center justify-center mx-auto">
                    <Shirt className="w-6 h-6 text-[#1B1815]" />
                  </div>
                  <div className="text-sm font-extrabold text-[#1B1815]">
                    {isOwnProfile ? 'No posts yet' : 'No posts shared yet'}
                  </div>
                  <p className="text-xs text-[#5C5346] max-w-xs mx-auto">
                    {isOwnProfile
                      ? 'Share a Dress-Up fit, IRL photo, or brand collab and it will appear here.'
                      : `${activeProfile?.displayName || 'This creator'} hasn't posted yet.`}
                  </p>
                  {isOwnProfile && (
                    <CrayonTileButton
                      tileColor="yellow"
                      compact
                      onClick={() => {
                        onChangeMode('feed');
                        openComposer();
                      }}
                    >
                      Post Now
                    </CrayonTileButton>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-[2px] sm:gap-1 bg-neutral-200 sm:bg-neutral-100 pb-16">
                  {combinedProfileGridItems.map((entry) =>
                    entry.kind === 'brand_collab'
                      ? renderBrandCollabGridTile(entry.booking)
                      : renderGridTile(entry.post, false)
                  )}
                </div>
              )
            ) : activeProfileSub === 'collabs' ? (
              <div className="p-3.5 sm:p-4 space-y-4 pb-16">
                {/* Combined Collaborators & Brand Collabs Sub-Filter */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="tablist"
                    aria-label="Filter Collabs view"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20"
                  >
                    {(
                      [
                        {
                          id: 'all' as const,
                          label: `All (${profileCollaborators.length + profileBrandCollabs.length})`,
                        },
                        {
                          id: 'collaborators' as const,
                          label: `Collaborators (${profileCollaborators.length})`,
                        },
                        {
                          id: 'brands' as const,
                          label: `Brand Collabs (${profileBrandCollabs.length})`,
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={collabsSectionFilter === opt.id}
                        onClick={() => {
                          onTriggerHaptic(4);
                          setCollabsSectionFilter(opt.id);
                        }}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11.5px] font-extrabold whitespace-nowrap cursor-pointer transition-all ${
                          collabsSectionFilter === opt.id
                            ? 'bg-[#5EA2FF] text-[#14171F] border-[1.5px] border-[#1E1B18] shadow-[1.5px_1.5px_0_#1E1B18]'
                            : 'text-[#5C5346] hover:text-[#1B1815]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      onChangeMode('deals');
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:translate-y-[1px] transition-all"
                  >
                    <Briefcase className="w-3.5 h-3.5 shrink-0" />
                    <span>{isOwnProfile ? 'Browse Deals' : 'Book Collab'}</span>
                  </button>
                </div>

                {/* Section 1: Collaborators */}
                {(collabsSectionFilter === 'all' || collabsSectionFilter === 'collaborators') && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#1B1815]">
                        <Users className="w-3.5 h-3.5 text-[#1B1815] shrink-0" />
                        <span>Collaborators</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#5C5346] tabular-nums">
                        {profileCollaborators.length}{' '}
                        {profileCollaborators.length === 1 ? 'partner' : 'partners'}
                      </span>
                    </div>

                    {profileCollaborators.length === 0 ? (
                      <div className="rounded-xl bg-[#FAF3E1]/70 border-2 border-[#1E1B18]/15 p-4 text-center space-y-1.5">
                        <div className="text-xs font-extrabold text-[#1B1815]">
                          No collaborators linked yet
                        </div>
                        <p className="text-[11.5px] text-[#5C5346] max-w-xs mx-auto">
                          {isOwnProfile
                            ? 'Tag creators on posts or complete a brand deal to showcase your collaborators here.'
                            : `${activeProfile?.displayName || 'This creator'} hasn't linked any collaborators yet.`}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {profileCollaborators.map((collab) => {
                          const canFollow = Boolean(
                            collab.profile &&
                              collab.profile.profileId !== listenerProfile?.profileId
                          );
                          const followingCollab = collab.profile
                            ? isFollowing(collab.profile.profileId)
                            : false;
                          return (
                            <div
                              key={collab.key}
                              className="rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 px-3 py-2.5 flex items-center justify-between gap-2.5"
                            >
                              <button
                                type="button"
                                disabled={!collab.profile}
                                onClick={() => {
                                  if (collab.profile) {
                                    openInSocialProfile(collab.profile);
                                  }
                                }}
                                className={`flex items-center gap-2.5 min-w-0 flex-1 text-left bg-transparent border-0 p-0 ${
                                  collab.profile ? 'cursor-pointer' : 'cursor-default'
                                }`}
                              >
                                <div
                                  className="w-10 h-10 rounded-xl overflow-hidden border-[1.5px] border-[#1E1B18] shrink-0 flex items-center justify-center text-white text-xs font-black uppercase"
                                  style={
                                    collab.profile?.avatarDataUrl
                                      ? undefined
                                      : {
                                          background: collab.profile
                                            ? TONE_SWATCH_GRADIENTS[collab.profile.avatarTone] ||
                                              TONE_SWATCH_GRADIENTS.navy
                                            : collab.isBrand
                                            ? 'linear-gradient(135deg, #1E1B18 0%, #4A433B 100%)'
                                            : TONE_SWATCH_GRADIENTS.teal,
                                        }
                                  }
                                >
                                  {collab.profile?.avatarDataUrl ? (
                                    <img
                                      src={collab.profile.avatarDataUrl}
                                      alt={collab.displayName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span>{collab.displayName.slice(0, 2)}</span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-extrabold text-[#1B1815] truncate">
                                    {collab.displayName}
                                  </div>
                                  <div className="text-[11px] font-semibold text-[#5C5346] truncate tabular-nums">
                                    {collab.handle ? `${collab.handle} · ` : ''}
                                    {collab.contextLabel}
                                    {collab.collabCount > 1 ? ` (${collab.collabCount})` : ''}
                                  </div>
                                </div>
                              </button>

                              {canFollow && collab.profile && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onTriggerHaptic(5);
                                    toggleFollow(collab.profile!.profileId);
                                  }}
                                  className={`min-h-[30px] px-2.5 rounded-lg border-[1.5px] border-[#1E1B18] shadow-[1.5px_1.5px_0_#1E1B18] text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer active:translate-y-[1px] transition-all ${
                                    followingCollab
                                      ? 'bg-[#34C786] text-[#151916]'
                                      : 'bg-[#5EA2FF] text-[#14171F]'
                                  }`}
                                >
                                  {followingCollab ? 'Following' : 'Follow'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Section 2: Brand Collabs */}
                {(collabsSectionFilter === 'all' || collabsSectionFilter === 'brands') && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-black text-[#1B1815]">
                        <Briefcase className="w-3.5 h-3.5 text-[#1B1815] shrink-0" />
                        <span>Brand Collabs</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#5C5346] tabular-nums">
                        {profileBrandCollabs.length}{' '}
                        {profileBrandCollabs.length === 1 ? 'deal' : 'deals'}
                      </span>
                    </div>

                    {profileBrandCollabs.length === 0 ? (
                      <div className="rounded-xl bg-[#FAF3E1]/70 border-2 border-[#1E1B18]/15 p-6 text-center space-y-2.5">
                        <div className="w-11 h-11 rounded-xl bg-[#5EA2FF] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] mx-auto flex items-center justify-center text-[#14171F]">
                          <Briefcase className="w-5 h-5" />
                        </div>
                        <div className="text-sm font-extrabold text-[#1B1815]">
                          No brand collabs yet
                        </div>
                        <p className="text-xs text-[#5C5346] max-w-xs mx-auto leading-relaxed">
                          {isOwnProfile
                            ? 'Brand partnerships and UGC deals you complete appear here as official collab posts.'
                            : `${activeProfile?.displayName || 'This creator'} hasn't published a brand collab yet.`}
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-neutral-100 rounded-xl border-2 border-[#1E1B18]/15 overflow-hidden bg-white">
                        {profileBrandCollabs.map((booking) => renderBrandCollabPostCard(booking))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : activeProfileSub === 'fits' ? (
              <ProfileWardrobeGrid
                displayName={activeProfile?.displayName || 'WClub'}
                isOwnProfile={isOwnProfile}
                fits={(() => {
                  const out: WardrobeFit[] = [];
                  const seen = new Set<string>();
                  const add = (f: WardrobeFit) => {
                    const key = [...f.itemIds].sort().join(',');
                    if (!f.itemIds.length || seen.has(key)) return;
                    seen.add(key);
                    out.push(f);
                  };
                  for (const post of activeProfilePosts) {
                    if (post.fitMeta?.kind === 'game') {
                      add({
                        id: post.id,
                        name: post.fitMeta.name || 'Fit',
                        itemIds: post.fitMeta.itemIds || [],
                        colorwayId: post.fitMeta.colorwayId,
                      });
                    }
                  }
                  for (const look of socialLooks) {
                    if (activeProfile && look.profileId === activeProfile.profileId) {
                      add({
                        id: look.lookId,
                        name: look.title,
                        itemIds: look.itemIds,
                        colorwayId: look.colorwayId,
                      });
                    }
                  }
                  if (isOwnProfile) {
                    for (const fit of loadLocalDressUpFits()) {
                      add({
                        id: fit.id,
                        name: fit.name,
                        itemIds: fit.itemIds,
                        colorwayId: fit.colorwayId,
                      });
                    }
                  }
                  return out;
                })()}
                onOpenFit={(fit) =>
                  handleTryGameFit({
                    kind: 'game',
                    name: fit.name,
                    itemIds: fit.itemIds,
                    colorwayId: fit.colorwayId,
                  })
                }
                onMakeFit={() => onNavigateModal('shop')}
              />
            ) : activeProfileSub === 'tagged' ? (
              <div className="pb-16">
                {/* Instagram-style Tagged Controls: Filter by Photos/Videos/Brands/Creators + Direct Tag CTA */}
                <div className="px-3.5 sm:px-4 py-3 bg-[#FAF3E1]/90 border-b border-[#1E1B18]/15 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-[13px] font-extrabold text-[#1B1815]">
                        Tagged Photos, Videos &amp; Fits
                      </div>
                      <p className="text-[11.5px] text-[#5C5346]">
                        {isOwnProfile
                          ? `When brands & creators tag ${formattedHandle || 'you'}, they appear here automatically.`
                          : `Photos, videos & fits where brands or creators tagged ${formattedHandle || activeProfile?.displayName}.`}
                      </p>
                    </div>

                    <CrayonTileButton
                      tileColor="mint"
                      compact
                      onClick={() => openTagComposerForProfile(activeProfile)}
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>
                        {isOwnProfile
                          ? 'Post & Tag'
                          : `Tag ${formattedHandle || activeProfile?.displayName || 'Profile'}`}
                      </span>
                    </CrayonTileButton>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${taggedByCreatorsPosts.length})` },
                          { id: 'photos', label: 'Photos' },
                          { id: 'videos', label: 'Videos' },
                          { id: 'brands', label: 'Brands' },
                          { id: 'creators', label: 'Creators' },
                        ] as const
                      ).map((chip) => {
                        const active = taggedFilter === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => {
                              onTriggerHaptic(4);
                              setTaggedFilter(chip.id);
                            }}
                            className={`min-h-[30px] px-2.5 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-all ${
                              active
                                ? chip.id === 'brands'
                                  ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18]'
                                  : chip.id === 'videos' || chip.id === 'photos'
                                    ? 'bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18]'
                                    : 'bg-[#34C786] text-[#151916] border-2 border-[#1E1B18]'
                                : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                            }`}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>

                    {isOwnProfile && hiddenTaggedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(5);
                          setHiddenTaggedPostIds([]);
                          saveStringSet(HIDDEN_TAGGED_POSTS_KEY, []);
                        }}
                        className="text-[11px] font-bold text-[#0284C7] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Restore {hiddenTaggedCount} hidden
                      </button>
                    )}
                  </div>
                </div>

                {filteredTaggedPosts.length === 0 ? (
                  <div className="p-8 sm:p-10 text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] mx-auto flex items-center justify-center text-[#1B1815]">
                      <Tag className="w-6 h-6" />
                    </div>
                    <div className="text-base font-extrabold text-[#1B1815]">
                      {taggedFilter === 'all'
                        ? isOwnProfile
                          ? 'Photos & videos of you'
                          : `No tagged media for ${activeProfile?.displayName} yet`
                        : `No ${taggedFilter} tagged yet`}
                    </div>
                    <p className="text-xs text-[#5C5346] max-w-xs mx-auto leading-relaxed">
                      {taggedFilter !== 'all'
                        ? 'Try switching back to All or drop a new tagged photo or video right now.'
                        : isOwnProfile
                          ? `When brands or creators tag ${formattedHandle || 'you'} in a photo, video, or fit, it appears right here like IG.`
                          : `Drop a photo or video and tag ${formattedHandle || activeProfile?.displayName} — it will show up right here on their profile.`}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {taggedFilter !== 'all' && (
                        <CrayonTileButton
                          tileColor="yellow"
                          compact
                          onClick={() => setTaggedFilter('all')}
                        >
                          Show All
                        </CrayonTileButton>
                      )}
                      <CrayonTileButton
                        tileColor="cobalt"
                        compact
                        onClick={() => openTagComposerForProfile(activeProfile)}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {isOwnProfile
                            ? 'Post & Tag Someone'
                            : `Tag ${formattedHandle || activeProfile?.displayName}`}
                        </span>
                      </CrayonTileButton>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-[2px] sm:gap-1 bg-neutral-200 sm:bg-neutral-100">
                    {filteredTaggedPosts.map((post) => renderGridTile(post, true))}
                  </div>
                )}
              </div>
            ) : activeProfileSub === 'followers' ? (
              <div className="bg-white pb-16">
                <WhoToFollowList
                  theme="light"
                  profiles={activeFollowerList}
                  currentProfileId={listenerProfile?.profileId}
                  profileReviews={profileReviews}
                  ugcBookings={ugcBookings}
                  onSelectProfile={(p) => openInSocialProfile(p)}
                  title="Followers"
                  subtitle={
                    isOwnProfile
                      ? 'WClub members in your circle'
                      : `Following ${activeProfile?.displayName}`
                  }
                  showSearchInput
                  searchQuery={discoverQuery}
                  onSearchQueryChange={setDiscoverQuery}
                  maxItems={25}
                />
              </div>
            ) : activeProfileSub === 'following' ? (
              activeFollowingList.length === 0 ? (
                <div className="p-8 text-center space-y-3 pb-16">
                  <div className="w-12 h-12 rounded-xl bg-[#34C786] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex items-center justify-center mx-auto">
                    <UserPlus className="w-6 h-6 text-[#151916]" />
                  </div>
                  <div className="text-sm font-extrabold text-[#1B1815]">Not following anyone yet</div>
                  <p className="text-xs text-[#5C5346] max-w-xs mx-auto">
                    Follow WClub creators to keep their fits and updates in your circle.
                  </p>
                  <CrayonTileButton
                    tileColor="cobalt"
                    compact
                    onClick={() => switchProfileTab('followers')}
                  >
                    Find People
                  </CrayonTileButton>
                </div>
              ) : (
                <div className="bg-white pb-16">
                  <WhoToFollowList
                    theme="light"
                    profiles={activeFollowingList}
                    currentProfileId={listenerProfile?.profileId}
                    profileReviews={profileReviews}
                    ugcBookings={ugcBookings}
                    onSelectProfile={(p) => openInSocialProfile(p)}
                    title="Following"
                    subtitle={
                      isOwnProfile
                        ? 'Creators you follow'
                        : `Creators ${activeProfile?.displayName} follows`
                    }
                    maxItems={30}
                  />
                </div>
              )
            ) : activeProfile ? (
              <div className="p-4 bg-[#FAFAFA] space-y-4 pb-16">
                {(activeAge || activeSecondaryTalent) && (
                  <div className="bg-white rounded-2xl border border-neutral-200/80 p-4 space-y-2 text-xs">
                    {activeAge && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Age</span>
                        <span className="font-semibold text-[#111111] tabular-nums">
                          {activeAge}
                        </span>
                      </div>
                    )}
                    {activeSecondaryTalent && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Secondary Skill</span>
                        <span className="font-semibold text-[#111111] truncate">
                          {activeSecondaryTalent}
                        </span>
                      </div>
                    )}
                  </div>
                )}
                <ProfileQuickFactsCard
                  targetProfile={activeProfile}
                  isOwner={isOwnProfile}
                  onTriggerHaptic={onTriggerHaptic}
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    );
  }

  // Collab offers & deal status changes appear as posts, in time order with the feed
  function renderFeedWithCollabUpdates() {
    const posts = feedStreamPosts.slice(0, 30);
    const pending = [...latestCollabOffers];
    const out: React.ReactNode[] = [];
    const flushNewerThan = (ts: number) => {
      while (pending.length && Date.parse(collabOfferActivityAt(pending[0])) >= ts) {
        const offer = pending.shift()!;
        out.push(
          <CollabDealFeedCard
            key={`collab-${offer.offerId}-${collabOfferActivityAt(offer)}`}
            offer={offer}
            onOpenDeals={() => onChangeMode('deals')}
            onTriggerHaptic={onTriggerHaptic}
            myUid={myAuthUid}
            myProfileId={listenerProfile?.profileId ?? null}
          />
        );
      }
    };
    for (const post of posts) {
      const ts = Date.parse((post as { createdAt?: string }).createdAt || '');
      if (Number.isFinite(ts)) flushNewerThan(ts);
      out.push(renderMinimalPostCard(post));
    }
    flushNewerThan(-Infinity);
    return out;
  }

  // =========================================================================
  // WCLUB SOCIAL HOME FEED (TWITTER / THREADS STREAM · DRESS-UP PALETTE)
  // =========================================================================
  return (
    <div className="bg-transparent text-[#1B1815]">
      {/* THREADS / X INLINE COMPOSER (Avatar Gutter + Clean Textarea + Yellow/Blue/Green Actions) */}
      <form
        onSubmit={handlePublishQuickTweet}
        className="px-3.5 sm:px-4 pt-3.5 pb-3 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1]/90"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 shrink-0 pt-0.5">
            {renderAvatar(
              listenerProfile?.displayName || 'W',
              listenerProfile ?? undefined,
              listenerProfile?.avatarTone || 'navy',
              'w-10 h-10'
            )}
          </div>

          <div className="flex-1 min-w-0">
            {listenerProfile && (
              <div className="text-[13px] font-extrabold text-[#1B1815] leading-tight mb-0.5 truncate">
                {listenerProfile.handle || listenerProfile.displayName}
              </div>
            )}

            <textarea
              rows={2}
              maxLength={280}
              value={quickTweetText}
              onChange={(e) => setQuickTweetText(e.target.value)}
              placeholder="What's new? Start a thread or drop a fit..."
              className="w-full resize-none bg-transparent border-0 p-0 text-base sm:text-[15px] leading-snug text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none"
            />

            {quickIsBrandedContent && (
              <div className="mt-2">
                <input
                  type="text"
                  maxLength={60}
                  value={quickBrandPartner}
                  onChange={(e) => setQuickBrandPartner(e.target.value)}
                  placeholder="Paid partnership with (optional brand name)..."
                  aria-label="Brand partner name"
                  className="w-full min-h-[34px] px-3 rounded-lg bg-[#FFFDF7] border border-[#1E1B18]/25 focus:border-[#1E1B18] focus:outline-none text-xs font-semibold text-[#1B1815] placeholder:text-[#7A7062]"
                />
              </div>
            )}

            <div className="mt-2 pt-2 border-t border-[#1E1B18]/12 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 -ml-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    setComposerTab('irl');
                    openComposer();
                  }}
                  aria-label="Add photo or video"
                  title="Photo or Video"
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#5EA2FF]/25 hover:bg-[#5EA2FF] text-[#14171F] border border-[#1E1B18]/25 hover:border-[#1E1B18] inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-[17px] h-[17px]" />
                  <span className="hidden sm:inline">Media</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    setGameFits(loadLocalDressUpFits());
                    setComposerTab('game');
                    openComposer();
                  }}
                  aria-label="Attach a fit"
                  title="Attach Fit"
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#34C786]/25 hover:bg-[#34C786] text-[#151916] border border-[#1E1B18]/25 hover:border-[#1E1B18] inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <Shirt className="w-[17px] h-[17px]" />
                  <span className="hidden sm:inline">Fit</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(6);
                    setShowOfferComposer((v) => !v);
                  }}
                  aria-expanded={showOfferComposer}
                  aria-label="Post a collab offer"
                  title="Collab Offer"
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
                    showOfferComposer
                      ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                      : 'bg-[#FFD23F]/35 hover:bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18]/25 hover:border-[#1E1B18]'
                  }`}
                >
                  <Briefcase className="w-[16px] h-[16px]" />
                  <span>Offer</span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={quickIsBrandedContent}
                  onClick={() => {
                    onTriggerHaptic(5);
                    setQuickIsBrandedContent((v) => !v);
                  }}
                  title="Mark whether this post is branded content"
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
                    quickIsBrandedContent
                      ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                      : 'bg-[#FFFDF7] hover:bg-[#FAF3E1] text-[#5C5346] border border-[#1E1B18]/25 hover:border-[#1E1B18]'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{quickIsBrandedContent ? 'Branded: Yes' : 'Branded: No'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {quickTweetText.length > 0 && (
                  <span className="text-[11px] font-bold text-[#5C5346] tabular-nums">
                    {280 - quickTweetText.length}
                  </span>
                )}
                <CrayonTileButton
                  type="submit"
                  tileColor="cobalt"
                  compact
                  disabled={postingQuickTweet || (Boolean(listenerProfile) && !quickTweetText.trim())}
                >
                  {postingQuickTweet ? 'Posting...' : 'Post'}
                </CrayonTileButton>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Collab offers are posted right here in the feed */}
      {showOfferComposer && (
        <CollabOfferComposer
          listenerProfile={listenerProfile}
          onTriggerHaptic={onTriggerHaptic}
          onDone={() => setShowOfferComposer(false)}
        />
      )}

      {/* Inline Slide-Down Fit & Media Composer Sheet */}
      {isComposerVisible && <div className="pt-3">{renderFitComposer()}</div>}

      {/* Clean Twitter / Threads Live Stream */}
      <div ref={feedRootRef} className="divide-y divide-[#1E1B18]/12 pb-12">
        {feedStreamPosts.length === 0 && latestCollabOffers.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2 bg-[#FFFDF7]/90">
            <MessageSquare className="w-7 h-7 text-[#5C5346]/40 mx-auto" />
            <div className="text-sm font-extrabold text-[#1B1815]">
              No posts yet
            </div>
            <p className="text-xs text-[#5C5346] max-w-xs mx-auto">
              Start a thread above or attach a fit to drop the first post.
            </p>
          </div>
        ) : (
          renderFeedWithCollabUpdates()
        )}
      </div>
    </div>
  );
};

