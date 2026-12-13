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
  Camera,
  Check,
  ExternalLink,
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
  LayoutGrid,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ListenerProfile,
  ModalType,
  ProfileReview,
  UgcBooking,
  WallNote,
} from '../types';
import { postWallNote } from '../services/community';
import { computeProfileCoreMetrics } from '../utils/coreMetrics';
import { useFollowedProfiles } from '../utils/followStorage';
import { isSafeHttpUrl } from '../services/talent';
import { TONE_SWATCH_GRADIENTS } from './profileToneStyles';
import { WhoToFollowList } from './WhoToFollowList';
import { ProfileQuickFactsCard, loadProfileQuickFacts } from './ProfileQuickFactsCard';
import { LookbookFigureThumb } from '../dressup/components/LookbookFigureThumb';
import { ProfileWardrobeGrid, WardrobeTitle, type WardrobeFit } from './ProfileWardrobeGrid';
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
      setProfileSubTab('posts');
    }
  }, [ownProfileResetKey]);

  const openOwnSocialProfile = () => {
    onTriggerHaptic(6);
    setViewedProfile(null);
    setActivePostId(null);
    onChangeMode('profile');
  };

  const openInSocialProfile = (target: ListenerProfile) => {
    onTriggerHaptic(5);
    setActivePostId(null);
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

  // Composer state (IRL Fit/Video vs Dress-Up Game Fit)
  const [composerTab, setComposerTab] = useState<'irl' | 'game'>('irl');
  const [draftText, setDraftText] = useState('');
  const [draftLocation, setDraftLocation] = useState('');
  const [draftMediaUrl, setDraftMediaUrl] = useState('');
  const [draftMediaError, setDraftMediaError] = useState<string | null>(null);
  const [draftTrackTag, setDraftTrackTag] = useState('');
  const [gameFits, setGameFits] = useState<SelectableGameFit[]>(() => loadLocalDressUpFits());
  const [selectedGameFitId, setSelectedGameFitId] = useState<string>(
    () => loadLocalDressUpFits()[0]?.id || ''
  );
  const [customGameFitName, setCustomGameFitName] = useState('');
  const [posting, setPosting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Thread / Replies & Menu state
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [likedIds, setLikedIds] = useState<string[]>(() => loadStringSet(LIKES_STORAGE_KEY));
  const [repostedIds, setRepostedIds] = useState<string[]>(() =>
    loadStringSet(REPOSTS_STORAGE_KEY)
  );
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [profileSubTab, setProfileSubTab] = useState<
    'posts' | 'fits' | 'followers' | 'following' | 'hub'
  >('posts');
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

  const handleTryGameFit = (fit: SocialFitMeta) => {
    if (fit.kind !== 'game') return;
    onTriggerHaptic(8);
    try {
      const shareUrl = encodeFitToUrl({
        colorwayId: fit.colorwayId || 'chocolate',
        backdropId: fit.backdropId || 'studio',
        itemIds: fit.itemIds || [],
        name: fit.name,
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

    setPosting(true);
    try {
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
          draftText.trim() || `Styled "${fitName}" in Fitcheck`
        );
        await postWallNote({
          profile: listenerProfile,
          noteTone: listenerProfile.avatarTone || 'navy',
          note: encodedNote,
          trackTag: draftTrackTag.trim() || `${selectedGameFit.itemIds.length} Fitcheck pieces`,
          pinType: 'clip',
        });
      } else {
        const encodedNote = encodeSocialFitNote(
          {
            kind: 'irl',
            location: draftLocation.trim() || listenerProfile.city || 'IRL Fit',
          },
          draftText.trim() || 'Dropped an IRL fit check'
        );
        await postWallNote({
          profile: listenerProfile,
          noteTone: listenerProfile.avatarTone || 'navy',
          note: encodedNote,
          trackTag: draftTrackTag.trim() || undefined,
          mediaUrl: draftMediaUrl.trim() || undefined,
          pinType: draftMediaUrl.trim() ? 'clip' : 'note',
        });
      }

      await onRecordCommunityAction?.('leave_note');
      onTriggerHaptic(8);
      setDraftText('');
      setDraftLocation('');
      setDraftMediaUrl('');
      setDraftTrackTag('');
      setCustomGameFitName('');
      closeComposer();
      onChangeMode('feed');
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
      });
      await onRecordCommunityAction?.('leave_note');
      onTriggerHaptic([6, 12]);
      setQuickTweetText('');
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
    const safeExternalLink =
      post.mediaUrl && !hasImage && !hasVideo && isSafeHttpUrl(post.mediaUrl) ? post.mediaUrl : '';

    const handleDisplay = post.authorHandle
      ? post.authorHandle.startsWith('@')
        ? post.authorHandle
        : `@${post.authorHandle}`
      : '@wclubmember';

    const secondaryContext = isGameFit
      ? `Dress-Up Fit · ${post.fitMeta?.name || 'Fitcheck Look'}`
      : post.fitMeta?.location
      ? post.fitMeta.location
      : post.trackTag
      ? `♫ ${post.trackTag}`
      : '';

    return (
      <article
        key={post.id}
        data-insight-author={!post.isStarter && post.profileId ? post.profileId : undefined}
        data-insight-post={post.id}
        className={`${inThreadView ? 'pb-4' : 'py-3.5 perf-feed-card'} bg-white`}
      >
        {/* X / Twitter-Style Author Header Row */}
        <div className="px-4 pb-2 flex items-start justify-between gap-2.5 relative">
          <button
            type="button"
            disabled={!author}
            onClick={() => author && openInSocialProfile(author)}
            className="flex items-start gap-3 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer disabled:cursor-default"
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
            <div className="min-w-0">
              <div className="flex items-center gap-1 flex-wrap leading-tight">
                <span className="text-[14.5px] font-extrabold text-[#0F1419] tracking-tight truncate">
                  {post.authorName}
                </span>
                {post.isStarter && (
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                )}
                <span className="text-[12.5px] text-neutral-500 truncate">
                  {handleDisplay} · {formatShortTime(post.createdAt)}
                </span>
              </div>
              {secondaryContext && (
                <div className="text-[13px] text-neutral-500 truncate mt-0.5">
                  {secondaryContext}
                </div>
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
            className="w-8 h-8 rounded-full hover:bg-neutral-100 text-neutral-500 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {openMenuPostId === post.id && (
            <div className="absolute right-4 top-11 z-30 w-44 rounded-2xl bg-white border border-neutral-200 shadow-[0_14px_34px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs font-semibold text-neutral-800">
              {isGameFit && post.fitMeta && (
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuPostId(null);
                    handleTryGameFit(post.fitMeta!);
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-neutral-100 text-left flex items-center gap-2 cursor-pointer"
                >
                  <Shirt className="w-3.5 h-3.5" />
                  <span>Try Fit in Game</span>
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
                  <span>{followed ? 'Unfollow' : 'Follow Creator'}</span>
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
                <span>Copy Share Link</span>
              </button>
            </div>
          )}
        </div>

        {/* X / Twitter-Style Tweet Body Text (Always Crisp Above Media or Standalone) */}
        {post.cleanBody && (
          <div
            onClick={() => {
              if (!inThreadView) {
                onTriggerHaptic(4);
                setActivePostId(post.id);
              }
            }}
            className={`px-4 ${
              isGameFit || hasVideo || hasImage ? 'pb-2.5' : 'pb-1'
            } ${!inThreadView ? 'cursor-pointer' : ''}`}
          >
            <p className="text-[14.5px] sm:text-[15px] text-[#0F1419] leading-[1.45] whitespace-pre-wrap break-words">
              {renderTweetBody(post.cleanBody)}
            </p>
          </div>
        )}

        {/* Attached Visual Media (Game Fit, Video, or Photo) */}
        {(isGameFit || hasVideo || hasImage) && (
          <div className="px-4">
            {isGameFit && post.fitMeta ? (
              <div className="relative rounded-[24px] overflow-hidden bg-[#F5F4F0] border border-neutral-200/70">
                <div
                  onClick={() => {
                    if (!inThreadView) {
                      onTriggerHaptic(4);
                      setActivePostId(post.id);
                    }
                  }}
                  className={`h-[310px] sm:h-[350px] w-full flex items-end justify-center pt-5 pb-3 px-4 ${
                    !inThreadView ? 'cursor-pointer' : ''
                  }`}
                >
                  <LookbookFigureThumb
                    equippedItems={gameEquipped}
                    colorwayId={post.fitMeta.colorwayId || 'chocolate'}
                    alt={post.fitMeta.name || 'Dress-Up Game Fit'}
                    className="h-full"
                  />
                </div>

                {/* Quiet Editorial Strip at Bottom of Game Fit Card */}
                <div className="px-4 py-3 bg-white/92 backdrop-blur-md border-t border-neutral-200/70 flex items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-[#111111] truncate">
                      {post.fitMeta.name || 'Fitcheck Outfit'}
                    </div>
                    <div className="text-[13px] text-neutral-500 truncate">
                      {gameItemNames.length > 0
                        ? gameItemNames.join(' · ')
                        : `${(post.fitMeta.itemIds || []).length} styled pieces`}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleTryGameFit(post.fitMeta!)}
                    className="min-h-[36px] px-3.5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Shirt className="w-3.5 h-3.5" />
                    <span>Try Fit</span>
                  </button>
                </div>
              </div>
            ) : hasVideo && post.mediaUrl ? (
              <SafeVideoPlayer
                src={post.mediaUrl}
                poster="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg"
                loop
                muted
                preload="none"
                className="rounded-[24px]"
                videoClassName="w-full max-h-[380px] aspect-[4/4.2] object-cover block"
              />
            ) : hasImage && post.mediaUrl ? (
              <div
                onClick={() => {
                  if (!inThreadView) {
                    onTriggerHaptic(4);
                    setActivePostId(post.id);
                  }
                }}
                className={`rounded-[24px] overflow-hidden bg-neutral-100 border border-neutral-200/60 ${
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
              </div>
            ) : null}
          </div>
        )}

        {/* X / Twitter Action Row: 💬 Reply   🔁 Repost   ❤️ Like        ↗ Share */}
        <div className="px-4 pt-2.5 flex items-center justify-between text-neutral-500">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(5);
                setActivePostId(post.id);
              }}
              aria-label="Reply to post"
              className="min-h-[34px] inline-flex items-center gap-1.5 text-[12.5px] font-semibold tabular-nums text-neutral-500 hover:text-[#0284C7] cursor-pointer transition-colors"
            >
              <MessageSquare className="w-[18px] h-[18px]" />
              <span>{replies.length}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleRepost(post.id)}
              aria-label="Repost"
              className={`min-h-[34px] inline-flex items-center gap-1.5 text-[12.5px] font-semibold tabular-nums cursor-pointer transition-colors ${
                reposted ? 'text-emerald-600' : 'text-neutral-500 hover:text-emerald-600'
              }`}
            >
              <Repeat2 className="w-[19px] h-[19px]" />
              <span>{repostCount}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleLike(post.id)}
              aria-label={liked ? 'Unlike post' : 'Like post'}
              className={`min-h-[34px] inline-flex items-center gap-1.5 text-[12.5px] font-semibold tabular-nums cursor-pointer transition-transform active:scale-90 ${
                liked ? 'text-[#FF3B30]' : 'text-neutral-500 hover:text-[#FF3B30]'
              }`}
            >
              <Heart className={`w-[18px] h-[18px] ${liked ? 'fill-[#FF3B30] text-[#FF3B30]' : ''}`} />
              <span>{likeCount}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSharePost(post)}
            aria-label="Share post"
            className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-neutral-500 hover:text-[#111111] cursor-pointer transition-colors"
          >
            {copiedPostId === post.id ? (
              <Check className="w-[19px] h-[19px] text-emerald-600" />
            ) : (
              <Share2 className="w-[19px] h-[19px]" />
            )}
          </button>
        </div>

        {safeExternalLink && (
          <div className="px-4 pt-1">
            <a
              href={safeExternalLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] underline break-all"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{safeExternalLink}</span>
            </a>
          </div>
        )}
      </article>
    );
  };

  // =========================================================================
  // POST FIT COMPOSER SHEET (Dress-Up Game Fits + IRL Fits)
  // =========================================================================
  const renderFitComposer = () => {
    if (!isComposerVisible) return null;

    return (
      <div className="mx-3.5 mb-3 rounded-[26px] bg-[#F7F7F8] border border-neutral-200/90 p-4 space-y-3.5 animate-fadeIn">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[15px] font-bold text-[#111111] leading-tight">Post to For You</h4>
            <p className="text-xs text-neutral-500">
              Share a Dress-Up fit from Fitcheck or an IRL photo / video
            </p>
          </div>
          <button
            type="button"
            onClick={closeComposer}
            aria-label="Close fit composer"
            className="w-8 h-8 rounded-full bg-white border border-neutral-200 text-neutral-600 hover:text-black flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2-Mode Switcher: IRL Photo/Video | Dress-Up Game Fit */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-neutral-200/75">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setComposerTab('irl');
            }}
            className={`min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              composerTab === 'irl'
                ? 'bg-white text-[#111111] shadow-xs'
                : 'text-neutral-600 hover:text-[#111111]'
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
            className={`min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
              composerTab === 'game'
                ? 'bg-white text-[#111111] shadow-xs'
                : 'text-neutral-600 hover:text-[#111111]'
            }`}
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>Dress-Up Fit</span>
          </button>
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

              {/* Horizontal Picker of Live Dress-Up Game Fits */}
              <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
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
                      className={`w-[122px] shrink-0 rounded-2xl overflow-hidden text-left border transition-all cursor-pointer bg-white ${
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
              <button
                type="submit"
                disabled={
                  posting ||
                  (composerTab === 'game'
                    ? !selectedGameFit
                    : !draftText.trim() && !draftMediaUrl.trim())
                }
                className="min-h-[40px] px-5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors"
              >
                {posting ? 'Posting...' : composerTab === 'game' ? 'Post Game Fit' : 'Post IRL Fit'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateModal('profile')}
                className="min-h-[40px] px-4 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Create Profile
              </button>
            )}
          </div>
        </form>
      </div>
    );
  };

  // =========================================================================
  // POST DETAIL & COMMENTS VIEW
  // =========================================================================
  if (activePost) {
    const replies = repliesByParentId.get(activePost.id) || [];
    return (
      <div className="bg-white text-[#111111] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setActivePostId(null);
            }}
            className="min-h-[36px] px-2 -ml-1 rounded-full hover:bg-neutral-100 text-[#111111] inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="text-xs font-bold text-[#111111]">Comments ({replies.length})</span>
          <span className="w-12" aria-hidden="true" />
        </div>

        <div className="max-h-[54dvh] overflow-y-auto divide-y divide-neutral-100">
          {renderMinimalPostCard(activePost, true)}

          <div className="p-4 space-y-3">
            {replies.length === 0 ? (
              <div className="py-5 text-center text-xs text-neutral-400">
                No comments yet — be the first to rate this fit.
              </div>
            ) : (
              <div className="space-y-3.5">
                {replies.map((rep) => {
                  const repAuthor = profileById.get(rep.profileId);
                  const repLiked = likedIds.includes(rep.id);
                  return (
                    <div key={rep.id} className="flex items-start gap-2.5">
                      {renderAvatar(rep.authorName, repAuthor, rep.noteTone, 'w-8 h-8')}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#111111]">{rep.authorName}</span>
                          <span className="text-[13px] text-neutral-400 tabular-nums">
                            {formatShortTime(rep.createdAt)}
                          </span>
                        </div>
                        <p className="text-[13px] text-neutral-800 leading-snug whitespace-pre-wrap break-words">
                          {rep.cleanBody}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleLike(rep.id)}
                        className={`p-1.5 cursor-pointer ${
                          repLiked ? 'text-[#FF3B30]' : 'text-neutral-400 hover:text-[#111111]'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${repLiked ? 'fill-[#FF3B30]' : ''}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSendReply}
          className="px-4 py-3 border-t border-neutral-100 bg-white flex items-center gap-2"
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
            placeholder={listenerProfile ? 'Add a comment...' : 'Create profile to comment'}
            className="flex-1 min-h-[40px] px-3.5 rounded-full bg-[#F5F5F7] text-base sm:text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#111111]"
          />
          {listenerProfile ? (
            <button
              type="submit"
              disabled={sendingReply || !replyDraft.trim()}
              className="min-h-[38px] px-4 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {sendingReply ? '...' : 'Send'}
            </button>
          ) : (
            <button
              type="button"
              onClick={openOwnSocialProfile}
              className="min-h-[38px] px-3.5 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>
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

    const statusBadgeClass = (status: UgcBooking['status']) => {
      if (status === 'completed') {
        return 'text-emerald-700';
      }
      return 'text-neutral-600';
    };

    return (
      <div className="bg-white text-[#111111]">
        <div className="px-4 py-3.5 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h4 className="text-base font-bold text-[#111111]">Talent &amp; Deals</h4>
            <p className="text-xs text-neutral-500">
              Live creator collabs, UGC deals &amp; Talent Marketplace inside WClub Social
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(5);
                onChangeMode('feed');
              }}
              className="min-h-[36px] px-3.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111111] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>For You</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('tour');
              }}
              className="min-h-[36px] px-3.5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Book Me</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-5 max-h-[64dvh] overflow-y-auto pb-20">
          {/* Collab Offers board: post offers, track deal status, negotiate 1:1 or in a group */}
          <CollabOffersBoard
            listenerProfile={listenerProfile}
            onTriggerHaptic={onTriggerHaptic}
            onStartGroupNegotiation={onStartOfferGroupNegotiation}
            onOpenDirectThread={onOpenDirectThread}
          />

          {/* Active Deals Summary */}
          {ugcBookings.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-neutral-500">
                <span className="font-bold text-[#111111]">
                  Latest Deals &amp; Collabs ({ugcBookings.length})
                </span>
                <span>Updated live</span>
              </div>

              <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {ugcBookings.slice(0, 10).map((deal) => (
                  <div
                    key={deal.bookingId}
                    className="w-[240px] shrink-0 rounded-[22px] border border-neutral-200/80 bg-[#FAFAFB] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#111111] truncate">
                          {deal.campaignTitle || 'Creator Deal'}
                        </div>
                        <div className="text-[13px] text-neutral-500 truncate">
                          {deal.ownerHandle || deal.ownerName} → {deal.creatorHandle || deal.creatorName}
                        </div>
                      </div>
                      <span
                        className={`text-[12px] font-semibold shrink-0 ${statusBadgeClass(
                          deal.status
                        )}`}
                      >
                        {deal.status === 'completed' ? 'Done' : 'Live'}
                      </span>
                    </div>

                    {deal.deliverables && (
                      <p className="text-[13px] text-neutral-600 line-clamp-2">{deal.deliverables}</p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 text-xs tabular-nums">
                      <span className="font-bold text-[#111111]">
                        {deal.pricingModel === 'percentage_split'
                          ? `${deal.splitPercentage}% Rev Split`
                          : `$${(deal.firmPriceUsd || deal.estimatedValueUsd || 0).toLocaleString()}`}
                      </span>
                      <span className="text-[13px] text-neutral-400">
                        {deal.eventDate || formatShortTime(deal.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Blended Full Talent Marketplace Directly Inside WClub Social */}
          {talentMarketSlot ? (
            <div className="rounded-[26px] bg-[#0B0D12] text-white p-3.5 sm:p-4 border border-neutral-200/80 shadow-sm">
              {talentMarketSlot}
            </div>
          ) : (
            <>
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
                            className="min-h-[34px] px-3.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111111] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
  // WCLUB SOCIAL PROFILE (Clean Header · Following / Followers · Posts · Hub)
  // =========================================================================
  if (mode === 'profile' || mode === 'followers' || mode === 'following') {
    const activeProfile = viewedProfile || listenerProfile;
    const isOwnProfile = Boolean(
      !viewedProfile || (listenerProfile && viewedProfile.profileId === listenerProfile.profileId)
    );
    const activeProfileSub =
      mode === 'followers' ? 'followers' : mode === 'following' ? 'following' : profileSubTab;

    const activeScore = activeProfile
      ? computeProfileCoreMetrics({
          profile: activeProfile,
          profileReviews,
          bookings: ugcBookings,
        }).score
      : 0;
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

    const activeProfilePosts = activeProfile
      ? topLevelPosts.filter((p) => {
          if (p.profileId === activeProfile.profileId) return true;
          const pNorm = (p.authorHandle || '').replace(/^@+/, '').toLowerCase();
          const aNorm = (activeProfile.handle || '').replace(/^@+/, '').toLowerCase();
          return Boolean(aNorm && pNorm && pNorm === aNorm);
        })
      : [];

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

    const formattedHandle = activeProfile?.handle
      ? activeProfile.handle.startsWith('@')
        ? activeProfile.handle
        : `@${activeProfile.handle}`
      : '';

    const switchProfileTab = (tab: 'posts' | 'fits' | 'followers' | 'following' | 'hub') => {
      onTriggerHaptic(4);
      setProfileSubTab(tab);
      onChangeMode('profile');
    };

    // First-time user onboarding directly inside WClub Social
    if (isOwnProfile && !activeProfile && userProfileSlot) {
      return (
        <div className="bg-white text-[#111111] p-4 pb-20">
          {userProfileSlot}
        </div>
      );
    }

    return (
      <div className="bg-white text-[#111111]">
        {/* Back bar when viewing another creator's profile */}
        {!isOwnProfile && activeProfile && (
          <div className="px-4 py-2.5 border-b border-neutral-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setViewedProfile(null);
                onChangeMode('feed');
              }}
              className="min-h-[36px] px-2 -ml-1 rounded-full hover:bg-neutral-100 text-[#111111] inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Feed</span>
            </button>
            <span className="text-xs font-semibold text-neutral-500 truncate">
              {formattedHandle || activeProfile.displayName}
            </span>
            {onSelectProfile ? (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(5);
                  onSelectProfile(activeProfile);
                }}
                className="text-xs font-semibold text-[#111111] hover:underline bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap shrink-0"
              >
                Full Card
              </button>
            ) : (
              <span className="w-10" aria-hidden="true" />
            )}
          </div>
        )}

        {/* Clean, Uncluttered Social Profile Header */}
        <div className="px-4 pt-4 pb-3.5 border-b border-neutral-100">
          {!activeProfile ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-neutral-100 mx-auto flex items-center justify-center">
                <Users className="w-6 h-6 text-[#111111]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111111]">Join WClub Social</h3>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto mt-1">
                  Create your profile to follow creators, post fits, and build your circle.
                </p>
              </div>
              <button
                type="button"
                onClick={openOwnSocialProfile}
                className="min-h-[40px] px-5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Create Profile
              </button>
            </div>
          ) : (
            <div>
              {/* Instagram-style header: avatar left, counts right */}
              <div className="flex items-center gap-5">
                <div className="shrink-0 rounded-full p-[3px] bg-[conic-gradient(from_200deg,#F7CB3D,#E8531E,#C13584,#5851DB,#F7CB3D)]">
                  <div className="rounded-full p-[2px] bg-white">
                    {renderAvatar(
                      activeProfile.displayName,
                      activeProfile,
                      activeProfile.avatarTone,
                      'w-[76px] h-[76px]'
                    )}
                  </div>
                </div>
                <div className="flex-1 grid grid-cols-3 text-center">
                  {(
                    [
                      { id: 'posts', n: activeProfilePosts.length, label: 'posts' },
                      { id: 'followers', n: activeFollowerList.length, label: 'followers' },
                      { id: 'following', n: activeFollowingList.length, label: 'following' },
                    ] as const
                  ).map(({ id, n, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => switchProfileTab(id)}
                      className="min-h-[44px] flex flex-col items-center justify-center bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <span className="text-[17px] font-bold text-[#111111] tabular-nums leading-tight">
                        {n.toLocaleString()}
                      </span>
                      <span className="text-[13px] text-[#111111] leading-tight">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Name, category & bio */}
              <div className="mt-2.5">
                <div className="flex items-center gap-1 min-w-0">
                  <h3 className="text-[14px] font-bold text-[#111111] truncate">
                    {activeProfile.displayName}
                  </h3>
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0095F6] shrink-0" />
                </div>
                <div className="text-[13px] text-neutral-500 leading-snug">
                  {activePrimaryTalent}
                  {activeLocation ? ` · ${activeLocation}` : ''}
                </div>
                <p className="text-[13.5px] text-[#111111] leading-snug mt-0.5 whitespace-pre-line">
                  {activeBio}
                </p>
                {formattedHandle && (
                  <div className="text-[13px] font-semibold text-[#00376B] mt-0.5 truncate">
                    {formattedHandle} · WClub score {activeScore}
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1.5 mt-3">
                {isOwnProfile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => switchProfileTab(activeProfileSub === 'hub' ? 'posts' : 'hub')}
                      className="flex-1 min-h-[34px] px-3 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[#111111] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {activeProfileSub === 'hub' ? 'View posts' : 'Edit profile'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(5);
                        try {
                          navigator.clipboard
                            ?.writeText(
                              `${activeProfile.displayName} (${formattedHandle}) on WClub Social`
                            )
                            ?.catch?.(() => {});
                        } catch {
                          // Ignore clipboard errors
                        }
                        setCopiedProfileShare(true);
                        window.setTimeout(() => setCopiedProfileShare(false), 1600);
                      }}
                      className="flex-1 min-h-[34px] px-3 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[#111111] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copiedProfileShare ? 'Copied' : 'Share'}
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
                      className={`flex-1 min-h-[34px] px-3 rounded-lg text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        isFollowingViewed
                          ? 'bg-neutral-100 hover:bg-neutral-200 text-[#111111]'
                          : 'bg-[#0095F6] hover:bg-[#1877F2] text-white'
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
                      className="flex-1 min-h-[34px] px-3 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[#111111] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Collab
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => switchProfileTab('fits')}
                  className="flex-1 min-h-[34px] px-3 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[#111111] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Fits
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Clean 4-Tab Profile Navigation */}
        {Boolean(activeProfile) && (
          <>
            <div className="grid grid-cols-3 border-t border-neutral-200 bg-white">
              {(
                [
                  { id: 'posts', label: 'Posts', Icon: LayoutGrid },
                  { id: 'fits', label: 'Fits', Icon: Shirt },
                  { id: 'hub', label: isOwnProfile ? 'Hub' : 'About', Icon: Users },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={() => switchProfileTab(id)}
                  className={`min-h-[44px] inline-flex items-center justify-center cursor-pointer border-t-[1.5px] -mt-px transition-colors ${
                    activeProfileSub === id
                      ? 'border-[#111111] text-[#111111]'
                      : 'border-transparent text-neutral-400 hover:text-[#111111]'
                  }`}
                >
                  <Icon className="w-[22px] h-[22px]" strokeWidth={1.8} />
                </button>
              ))}
            </div>

            {/* Profile Sub-Tab Content */}
            {activeProfileSub === 'posts' ? (
              activeProfilePosts.length === 0 ? (
                <div className="p-8 text-center space-y-2.5 pb-20">
                  <Shirt className="w-7 h-7 text-neutral-300 mx-auto" />
                  <div className="text-sm font-bold text-[#111111]">
                    {isOwnProfile ? 'No posts yet' : 'No posts shared yet'}
                  </div>
                  <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                    {isOwnProfile
                      ? 'Share a Dress-Up fit or IRL photo and it will appear here.'
                      : `${activeProfile?.displayName || 'This creator'} hasn't posted yet.`}
                  </p>
                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onChangeMode('feed');
                        openComposer();
                      }}
                      className="min-h-[38px] px-4 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer"
                    >
                      Post Now
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-[2px] bg-neutral-200 pb-20">
                  {activeProfilePosts.map((post) => {
                    const hasVid = isDisplayableVideoSrc(post.mediaUrl);
                    const hasImg = isDisplayableImageSrc(post.mediaUrl);
                    const isGame = post.fitMeta?.kind === 'game';
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePostId(post.id)}
                        className="aspect-[4/5] relative overflow-hidden bg-white text-left cursor-pointer group"
                      >
                        {isGame && post.fitMeta ? (
                          <div className="w-full h-full flex flex-col">
                            <WardrobeTitle name={post.fitMeta.name || activeProfile?.displayName || 'Fit'} small />
                            <div className="flex-1 min-h-0 flex items-end justify-center">
                              <LookbookFigureThumb
                                equippedItems={buildEquippedItemsForSocialFit(
                                  post.fitMeta.itemIds || []
                                )}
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
                            <span className="text-[12px] text-neutral-400">
                              {formatShortTime(post.createdAt)}
                            </span>
                            <p className="text-[13px] font-semibold leading-snug line-clamp-4">
                              {post.cleanBody}
                            </p>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )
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
                      add({ id: look.lookId, name: look.title, itemIds: look.itemIds, colorwayId: look.colorwayId });
                    }
                  }
                  if (isOwnProfile) {
                    for (const fit of loadLocalDressUpFits()) {
                      add({ id: fit.id, name: fit.name, itemIds: fit.itemIds, colorwayId: fit.colorwayId });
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
            ) : activeProfileSub === 'followers' ? (
              <div className="bg-white pb-20">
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
                <div className="p-8 text-center space-y-2.5 pb-20">
                  <UserPlus className="w-7 h-7 text-neutral-300 mx-auto" />
                  <div className="text-sm font-bold text-[#111111]">Not following anyone yet</div>
                  <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                    Follow WClub creators to keep their fits and updates in your circle.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchProfileTab('followers')}
                    className="min-h-[38px] px-4 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer"
                  >
                    Find People
                  </button>
                </div>
              ) : (
                <div className="bg-white pb-20">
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
            ) : isOwnProfile && userProfileSlot ? (
              <div className="p-4 bg-[#FAFAFA] pb-20">{userProfileSlot}</div>
            ) : activeProfile ? (
              <div className="p-4 bg-[#FAFAFA] space-y-4 pb-20">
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
  // WCLUB SOCIAL HOME FEED (TWEETS & FOR YOU)
  // =========================================================================
  return (
    <div className="bg-white text-[#111111]">
      {/* SINGLE SIMPLE TYPE + POST TWEET BOX */}
      <form
        onSubmit={handlePublishQuickTweet}
        className="px-4 py-3 border-b border-neutral-100 bg-white flex items-center gap-2.5"
      >
        <input
          type="text"
          maxLength={280}
          value={quickTweetText}
          onChange={(e) => setQuickTweetText(e.target.value)}
          placeholder="What's happening?"
          className="flex-1 min-w-0 h-10 px-4 rounded-full bg-[#F5F6F8] border border-neutral-200/80 text-sm text-[#0F1419] placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-[#0F1419]"
        />
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(6);
            setShowOfferComposer((v) => !v);
          }}
          aria-expanded={showOfferComposer}
          className={`h-10 px-3.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
            showOfferComposer
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-white text-[#0F1419] border-neutral-200 hover:bg-neutral-50'
          }`}
        >
          + Offer
        </button>
        <button
          type="submit"
          disabled={postingQuickTweet || (Boolean(listenerProfile) && !quickTweetText.trim())}
          className="h-10 px-5 rounded-full bg-[#0F1419] hover:bg-black disabled:opacity-40 text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          {postingQuickTweet ? 'Posting...' : 'Post'}
        </button>
      </form>

      {/* Collab offers are posted right here in the feed */}
      {showOfferComposer && (
        <CollabOfferComposer
          listenerProfile={listenerProfile}
          onTriggerHaptic={onTriggerHaptic}
          onDone={() => setShowOfferComposer(false)}
        />
      )}

      {/* Inline Slide-Down Fit & Media Composer Sheet (when triggered from Dress-Up or Profile) */}
      {isComposerVisible && <div className="pt-3">{renderFitComposer()}</div>}

      {/* Clean X-Style Live Stream */}
      <div ref={feedRootRef} className="max-h-[64dvh] overflow-y-auto divide-y divide-neutral-100 pb-10">
        {feedStreamPosts.length === 0 && latestCollabOffers.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <MessageSquare className="w-7 h-7 text-neutral-300 mx-auto" />
            <div className="text-sm font-bold text-[#111111]">
              No posts yet
            </div>
            <p className="text-xs text-neutral-500 max-w-xs mx-auto">
              Type above and hit Post to drop the first update.
            </p>
          </div>
        ) : (
          renderFeedWithCollabUpdates()
        )}
      </div>
    </div>
  );
};

