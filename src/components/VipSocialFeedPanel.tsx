import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Camera,
  Check,
  ExternalLink,
  Film,
  Grid3X3,
  Heart,
  ImagePlus,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Play,
  Plus,
  Repeat2,
  Share2,
  Shirt,
  Sparkles,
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
import {
  resolveDisplayAge,
  sanitizeAgeInput,
  setProfileAge,
} from '../utils/profileAgeStorage';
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

const STORY_BACKDROPS = [
  '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
  '/assets/aistudio/CaptureOne1272_6faa460f.jpeg',
  '/assets/aistudio/IMG_3311_658d3675.jpeg',
  '/assets/aistudio/IMG_3797_df87e9f1.jpeg',
  '/assets/aistudio/IMG_3799_744622da.jpeg',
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

export type VipSocialTabMode = 'feed' | 'deals' | 'following' | 'followers' | 'profile';

export interface VipSocialFeedPanelProps {
  mode: VipSocialTabMode;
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
}

export const VipSocialFeedPanel: React.FC<VipSocialFeedPanelProps> = ({
  mode,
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
}) => {
  const { followedIds, toggleFollow } = useFollowedProfiles();
  const isFollowing = (profileId: string) => followedIds.includes(profileId);

  const [feedFilter, setFeedFilter] = useState<'all' | 'game' | 'irl' | 'video'>('all');
  const [viewedProfile, setViewedProfile] = useState<ListenerProfile | null>(null);
  const [myAgeDraft, setMyAgeDraft] = useState(() => resolveDisplayAge(listenerProfile));
  const [localComposerOpen, setLocalComposerOpen] = useState(false);
  const isComposerVisible = composerOpen || localComposerOpen;

  useEffect(() => {
    setMyAgeDraft(resolveDisplayAge(listenerProfile));
  }, [listenerProfile?.profileId, listenerProfile?.updatedAt]);

  useEffect(() => {
    if (mode !== 'profile') {
      setViewedProfile(null);
    }
  }, [mode]);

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
    'posts' | 'quick-facts' | 'followers' | 'following'
  >('posts');
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [copiedProfileShare, setCopiedProfileShare] = useState(false);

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

  const feedStreamPosts = useMemo<StarterFeedPost[]>(() => {
    const combined =
      topLevelPosts.length === 0 ? STARTER_FEED_POSTS : [...topLevelPosts, ...STARTER_FEED_POSTS];
    if (feedFilter === 'game') {
      return combined.filter((p) => p.fitMeta?.kind === 'game');
    }
    if (feedFilter === 'video') {
      return combined.filter((p) => isDisplayableVideoSrc(p.mediaUrl));
    }
    if (feedFilter === 'irl') {
      return combined.filter(
        (p) =>
          p.fitMeta?.kind === 'irl' ||
          (!p.fitMeta && (isDisplayableImageSrc(p.mediaUrl) || isDisplayableVideoSrc(p.mediaUrl)))
      );
    }
    return combined;
  }, [topLevelPosts, feedFilter]);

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

  const storyCapsules = useMemo(() => {
    const list: {
      id: string;
      name: string;
      backdropSrc: string;
      profile?: ListenerProfile;
      avatarSrc?: string;
      tone?: string;
      postId?: string;
    }[] = [
      {
        id: 'story-mrbiggs',
        name: 'mrbiggs',
        backdropSrc: STORY_BACKDROPS[0],
        avatarSrc: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
        tone: 'navy',
        postId: 'starter-irl-nashville',
      },
    ];

    allProfiles
      .filter((p) => p.profileId !== listenerProfile?.profileId)
      .slice(0, 8)
      .forEach((member, idx) => {
        list.push({
          id: member.profileId,
          name: (member.displayName || member.handle || 'Member').split(' ')[0],
          backdropSrc: member.avatarDataUrl || STORY_BACKDROPS[(idx + 1) % STORY_BACKDROPS.length],
          profile: member,
          avatarSrc: member.avatarDataUrl,
          tone: member.avatarTone,
        });
      });

    if (list.length < 4) {
      const defaults = [
        {
          id: 'story-atelier',
          name: 'Atelier',
          backdropSrc: STORY_BACKDROPS[1],
          avatarSrc: STORY_BACKDROPS[1],
          tone: 'orange',
          postId: 'starter-game-croc-fit',
        },
        {
          id: 'story-street',
          name: 'Street',
          backdropSrc: STORY_BACKDROPS[2],
          avatarSrc: STORY_BACKDROPS[2],
          tone: 'teal',
          postId: 'starter-irl-lookbook',
        },
        {
          id: 'story-backstage',
          name: 'Studio',
          backdropSrc: STORY_BACKDROPS[3],
          avatarSrc: STORY_BACKDROPS[3],
          tone: 'navy',
          postId: 'starter-irl-nashville',
        },
      ];
      for (const d of defaults) {
        if (list.length < 5) list.push(d);
      }
    }

    return list;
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
    setLikedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringSet(LIKES_STORAGE_KEY, next);
      return next;
    });
  };

  const toggleRepost = (id: string) => {
    onTriggerHaptic(4);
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
      navigator.clipboard?.writeText(text);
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

    const contextLine = isGameFit
      ? `Dress-Up Fit · ${post.fitMeta?.name || 'Fitcheck Look'} · ${formatShortTime(post.createdAt)}`
      : hasVideo
      ? `${post.fitMeta?.location || 'Video Drop'} · ${formatShortTime(post.createdAt)}`
      : post.fitMeta?.kind === 'irl'
      ? `${post.fitMeta.location || 'IRL Fit'} · ${formatShortTime(post.createdAt)}`
      : `${post.trackTag || 'WClub Social'} · ${formatShortTime(post.createdAt)}`;

    return (
      <article
        key={post.id}
        className={`${inThreadView ? 'pb-4' : 'py-4 perf-feed-card'} bg-white`}
      >
        {/* Minimalist Author Row (Matches Reference Layout) */}
        <div className="px-4 pb-3 flex items-center justify-between gap-2.5 relative">
          <button
            type="button"
            disabled={!author}
            onClick={() => author && openInSocialProfile(author)}
            className="flex items-center gap-3 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer disabled:cursor-default"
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
              <div className="flex items-center gap-1.5">
                <span className="text-[15px] font-bold text-[#111111] tracking-tight truncate">
                  {post.authorName}
                </span>
                {post.isStarter && (
                  <BadgeCheck className="w-3.5 h-3.5 text-[#111111] shrink-0" />
                )}
              </div>
              <div className="text-[13px] text-neutral-500 truncate leading-snug">
                {contextLine}
              </div>
            </div>
          </button>

          <button
            type="button"
            aria-label="Post options"
            onClick={() => {
              onTriggerHaptic(4);
              setOpenMenuPostId((curr) => (curr === post.id ? null : post.id));
            }}
            className="w-9 h-9 rounded-full hover:bg-neutral-100 text-neutral-500 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {openMenuPostId === post.id && (
            <div className="absolute right-4 top-12 z-30 w-44 rounded-2xl bg-white border border-neutral-200 shadow-[0_14px_34px_rgba(0,0,0,0.12)] p-1.5 space-y-0.5 text-xs font-semibold text-neutral-800">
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

        {/* Full-Bleed Rounded-3xl Visual Stage (Game Fit, IRL Photo, or Clean Note) */}
        <div className="px-4">
          {isGameFit && post.fitMeta ? (
            <div className="relative rounded-[28px] overflow-hidden bg-[#F5F4F0] border border-neutral-200/70">
              <div
                onClick={() => {
                  if (!inThreadView) {
                    onTriggerHaptic(4);
                    setActivePostId(post.id);
                  }
                }}
                className={`h-[330px] sm:h-[370px] w-full flex items-end justify-center pt-5 pb-3 px-4 ${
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
                  <div className="text-[11.5px] text-neutral-500 truncate">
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
              className="rounded-[28px]"
              videoClassName="w-full max-h-[400px] aspect-[4/4.2] object-cover block"
            />
          ) : hasImage && post.mediaUrl ? (
            <div
              onClick={() => {
                if (!inThreadView) {
                  onTriggerHaptic(4);
                  setActivePostId(post.id);
                }
              }}
              className={`rounded-[28px] overflow-hidden bg-neutral-100 ${
                !inThreadView ? 'cursor-pointer' : ''
              }`}
            >
              <img
                src={post.mediaUrl}
                alt={`${post.authorName} IRL fit`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full max-h-[400px] aspect-[4/4.2] object-cover block"
              />
            </div>
          ) : (
            <div
              onClick={() => {
                if (!inThreadView) {
                  onTriggerHaptic(4);
                  setActivePostId(post.id);
                }
              }}
              className={`rounded-[28px] bg-[#F5F5F7] px-5 py-6 text-[#111111] ${
                !inThreadView ? 'cursor-pointer' : ''
              }`}
            >
              <p className="text-[15px] font-medium leading-relaxed whitespace-pre-wrap break-words">
                {post.cleanBody}
              </p>
            </div>
          )}
        </div>

        {/* Minimalist Reference Action Row: ❤️ 43   🔁 1   💬 5        ↗ */}
        <div className="px-4 pt-3 flex items-center justify-between text-neutral-500">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => toggleLike(post.id)}
              aria-label={liked ? 'Unlike post' : 'Like post'}
              className={`min-h-[36px] inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums cursor-pointer transition-transform active:scale-90 ${
                liked ? 'text-[#FF3B30]' : 'text-neutral-500 hover:text-[#111111]'
              }`}
            >
              <Heart className={`w-[20px] h-[20px] ${liked ? 'fill-[#FF3B30] text-[#FF3B30]' : ''}`} />
              <span>{likeCount}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleRepost(post.id)}
              aria-label="Repost fit"
              className={`min-h-[36px] inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums cursor-pointer transition-colors ${
                reposted ? 'text-[#111111]' : 'text-neutral-500 hover:text-[#111111]'
              }`}
            >
              <Repeat2 className="w-[20px] h-[20px]" />
              <span>{repostCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(5);
                setActivePostId(post.id);
              }}
              aria-label="View comments"
              className="min-h-[36px] inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums text-neutral-500 hover:text-[#111111] cursor-pointer transition-colors"
            >
              <MessageSquare className="w-[19px] h-[19px]" />
              <span>{replies.length}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleSharePost(post)}
            aria-label="Share fit"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-neutral-500 hover:text-[#111111] cursor-pointer transition-colors"
          >
            {copiedPostId === post.id ? (
              <Check className="w-[19px] h-[19px] text-emerald-600" />
            ) : (
              <Share2 className="w-[19px] h-[19px]" />
            )}
          </button>
        </div>

        {/* Clean Unboxed Caption Below Media */}
        {(hasImage || hasVideo || isGameFit) && post.cleanBody && (
          <p className="px-4 pt-1 text-[13.5px] text-neutral-700 leading-relaxed whitespace-pre-wrap break-words">
            {post.cleanBody}
          </p>
        )}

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
                        <div className="text-[11.5px] font-bold text-[#111111] truncate">
                          {fit.name}
                        </div>
                        <div className="text-[10px] text-neutral-500 truncate">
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
                  <span className="text-[11px] text-neutral-400">
                    Camera roll fit pic, or paste any .mp4 / image URL below
                  </span>
                </button>
              )}

              {draftMediaError && (
                <p className="text-[11px] font-semibold text-rose-600">{draftMediaError}</p>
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
                          <span className="text-[11px] text-neutral-400 tabular-nums">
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
              onClick={() => onNavigateModal('profile')}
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
                        <div className="text-[11px] text-neutral-500 truncate">
                          {deal.ownerHandle || deal.ownerName} → {deal.creatorHandle || deal.creatorName}
                        </div>
                      </div>
                      <span
                        className={`text-[10.5px] font-semibold shrink-0 ${statusBadgeClass(
                          deal.status
                        )}`}
                      >
                        {deal.status === 'completed' ? 'Done' : 'Live'}
                      </span>
                    </div>

                    {deal.deliverables && (
                      <p className="text-[11.5px] text-neutral-600 line-clamp-2">{deal.deliverables}</p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 text-xs tabular-nums">
                      <span className="font-bold text-[#111111]">
                        {deal.pricingModel === 'percentage_split'
                          ? `${deal.splitPercentage}% Rev Split`
                          : `$${(deal.firmPriceUsd || deal.estimatedValueUsd || 0).toLocaleString()}`}
                      </span>
                      <span className="text-[11px] text-neutral-400">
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
                              <div className="text-[11.5px] text-neutral-500 truncate">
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
  // VIP SOCIAL PROFILE (Name · Age · Location · Bio · Primary Talent · Secondary Skill · Score)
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
    const activeAge = isOwnProfile ? myAgeDraft : resolveDisplayAge(activeProfile);
    const activeLocation = activeProfile?.city || activeQuickFacts?.baseCity || 'Not set';
    const activeBio =
      activeProfile?.tagline ||
      activeProfile?.talentHeadline ||
      'WClub VIP member sharing fits, videos & collabs.';
    const activePrimaryTalent = activeProfile?.primaryTalent || 'VIP Creator';
    const activeSecondaryTalent =
      activeProfile?.secondaryTalent ||
      (activeProfile?.skills && activeProfile.skills.length > 0
        ? activeProfile.skills.slice(0, 2).join(', ')
        : 'Add secondary skill');

    const activeProfilePosts = activeProfile
      ? topLevelPosts.filter((p) => {
          if (p.profileId === activeProfile.profileId) return true;
          const pNorm = (p.authorHandle || '').replace(/^@+/, '').toLowerCase();
          const aNorm = (activeProfile.handle || '').replace(/^@+/, '').toLowerCase();
          return Boolean(aNorm && pNorm && pNorm === aNorm);
        })
      : [];

    const isFollowingViewed = activeProfile ? isFollowing(activeProfile.profileId) : false;

    return (
      <div className="bg-white text-[#111111]">
        {/* Back bar when viewing another creator's VIP Social Profile */}
        {!isOwnProfile && activeProfile && (
          <div className="px-4 py-2.5 border-b border-neutral-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setViewedProfile(null);
                onChangeMode('feed');
              }}
              className="min-h-[34px] px-2 -ml-1 rounded-full hover:bg-neutral-100 text-[#111111] inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Feed</span>
            </button>
            <span className="text-xs font-bold text-neutral-500 truncate">
              {activeProfile.handle}
            </span>
            {onSelectProfile ? (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(5);
                  onSelectProfile(activeProfile);
                }}
                className="text-xs font-bold text-[#111111] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                Full Card
              </button>
            ) : (
              <span className="w-12" aria-hidden="true" />
            )}
          </div>
        )}

        {/* Profile Header Block */}
        <div className="p-4 space-y-4 border-b border-neutral-100">
          {!activeProfile ? (
            <div className="py-5 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-[#F5F5F7] mx-auto flex items-center justify-center">
                <Users className="w-7 h-7 text-[#111111]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111111]">Join WClub Social</h3>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto mt-1">
                  Create your profile to show your bio, age, location, talents, score, and post Dress-Up &amp; IRL fits.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModal('profile')}
                className="min-h-[42px] px-5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Create Profile
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4">
                {renderAvatar(
                  activeProfile.displayName,
                  activeProfile,
                  activeProfile.avatarTone,
                  'w-16 h-16'
                )}

                <div className="flex-1 grid grid-cols-3 gap-1 text-center">
                  <div className="py-1.5 rounded-xl bg-[#F7F7F8]">
                    <div className="text-base font-extrabold text-[#111111] tabular-nums">
                      {activeScore}
                    </div>
                    <div className="text-[11px] font-semibold text-neutral-500">Score</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setProfileSubTab('posts');
                      onChangeMode('profile');
                    }}
                    className="py-1.5 rounded-xl hover:bg-neutral-50 cursor-pointer transition-colors"
                  >
                    <div className="text-base font-bold text-[#111111] tabular-nums">
                      {activeProfilePosts.length}
                    </div>
                    <div className="text-[11px] text-neutral-500">Posts</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setProfileSubTab('followers');
                      onChangeMode('profile');
                    }}
                    className="py-1.5 rounded-xl hover:bg-neutral-50 cursor-pointer transition-colors"
                  >
                    <div className="text-base font-bold text-[#111111] tabular-nums">
                      {isOwnProfile ? followingProfiles.length : activeProfile.winsCount || 0}
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      {isOwnProfile ? 'Following' : "W's"}
                    </div>
                  </button>
                </div>
              </div>

              {/* Name + Handle + Bio */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base font-extrabold text-[#111111] truncate">
                    {activeProfile.displayName}
                  </h3>
                  <BadgeCheck className="w-4 h-4 text-[#111111] shrink-0" />
                  <span className="text-xs font-semibold text-neutral-400 truncate">
                    {activeProfile.handle}
                  </span>
                </div>

                {/* Bio */}
                <p className="text-[13px] text-neutral-700 leading-relaxed">{activeBio}</p>
              </div>

              {/* Core VIP Social Profile Details: Age · Location · Primary Talent · Secondary Skill/Talent · Score */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <div className="rounded-2xl bg-[#F7F7F8] px-3 py-2.5">
                  <div className="text-[10.5px] font-semibold text-neutral-400 uppercase tracking-wide">
                    Age
                  </div>
                  {isOwnProfile ? (
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={myAgeDraft}
                        onChange={(e) => {
                          const cleaned = sanitizeAgeInput(e.target.value);
                          setMyAgeDraft(cleaned);
                          setProfileAge(activeProfile.profileId, cleaned);
                        }}
                        placeholder="Add age"
                        aria-label="Your age"
                        className="w-full bg-transparent text-xs font-bold text-[#111111] placeholder:text-neutral-400 focus:outline-none tabular-nums"
                      />
                    </div>
                  ) : (
                    <div className="text-xs font-bold text-[#111111] mt-0.5 tabular-nums">
                      {activeAge || '—'}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#F7F7F8] px-3 py-2.5">
                  <div className="text-[10.5px] font-semibold text-neutral-400 uppercase tracking-wide">
                    Location
                  </div>
                  <div className="text-xs font-bold text-[#111111] mt-0.5 truncate flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-neutral-400 shrink-0" />
                    <span className="truncate">{activeLocation}</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F7F7F8] px-3 py-2.5">
                  <div className="text-[10.5px] font-semibold text-neutral-400 uppercase tracking-wide">
                    Primary Talent
                  </div>
                  <div className="text-xs font-bold text-[#111111] mt-0.5 truncate">
                    {activePrimaryTalent}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F7F7F8] px-3 py-2.5">
                  <div className="text-[10.5px] font-semibold text-neutral-400 uppercase tracking-wide">
                    Secondary Skill
                  </div>
                  <div className="text-xs font-bold text-[#111111] mt-0.5 truncate">
                    {activeSecondaryTalent}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              {isOwnProfile ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateModal('profile')}
                    className="min-h-[38px] px-3 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(5);
                      try {
                        navigator.clipboard?.writeText(
                          `${activeProfile.displayName} (${activeProfile.handle}) · Score ${activeScore} on WClub Social`
                        );
                      } catch {
                        // Ignore clipboard errors
                      }
                      setCopiedProfileShare(true);
                      window.setTimeout(() => setCopiedProfileShare(false), 1600);
                    }}
                    className="min-h-[38px] px-3 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111111] text-xs font-bold cursor-pointer transition-colors"
                  >
                    {copiedProfileShare ? 'Copied Handle!' : 'Share Profile'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      toggleFollow(activeProfile.profileId);
                    }}
                    className={`min-h-[38px] px-3 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      isFollowingViewed
                        ? 'bg-[#F5F5F7] text-[#111111] hover:bg-neutral-200'
                        : 'bg-[#111111] text-white hover:bg-black'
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
                    className="min-h-[38px] px-3 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111111] text-xs font-bold cursor-pointer transition-colors"
                  >
                    Book / Collab
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Profile Sub-Tabs: Fits | Quick Facts | Followers | Following */}
        <div className="grid grid-cols-4 border-b border-neutral-100 bg-white">
          {(
            [
              { id: 'posts', label: 'Posts', Icon: Grid3X3 },
              { id: 'quick-facts', label: 'Quick Facts', Icon: Sparkles },
              { id: 'followers', label: 'Creators', Icon: Users },
              { id: 'following', label: 'Following', Icon: UserCheck },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setProfileSubTab(id);
                onChangeMode('profile');
              }}
              className={`min-h-[44px] px-1 text-[10.5px] min-[390px]:text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
                activeProfileSub === id
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent text-neutral-400 hover:text-[#111111]'
              }`}
            >
              <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 hidden min-[370px]:block" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* Profile Sub-Tab Content */}
        {activeProfileSub === 'quick-facts' ? (
          activeProfile ? (
            <div className="p-3.5 bg-[#F8F8FA] pb-20">
              <ProfileQuickFactsCard
                targetProfile={activeProfile}
                isOwner={isOwnProfile}
                onTriggerHaptic={onTriggerHaptic}
              />
            </div>
          ) : (
            <div className="p-8 text-center space-y-2.5 pb-20">
              <Sparkles className="w-7 h-7 text-neutral-300 mx-auto" />
              <div className="text-sm font-bold text-[#111111]">Set up your Quick Facts</div>
              <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                Create your profile first to display your base city, sizing, turnaround &amp; rates here.
              </p>
              <button
                type="button"
                onClick={() => onNavigateModal('profile')}
                className="min-h-[38px] px-4 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer"
              >
                Create Profile
              </button>
            </div>
          )
        ) : activeProfileSub === 'posts' ? (
          activeProfilePosts.length === 0 ? (
            <div className="p-8 text-center space-y-2.5 pb-20">
              <Shirt className="w-7 h-7 text-neutral-300 mx-auto" />
              <div className="text-sm font-bold text-[#111111]">
                {isOwnProfile ? 'Share your first fit or video' : 'No posts shared yet'}
              </div>
              <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                {isOwnProfile
                  ? 'Post a Dress-Up fit from Fitcheck or an IRL pic / video and it will appear here.'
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
            <div className="grid grid-cols-3 gap-1 p-1.5 bg-white max-h-[46dvh] overflow-y-auto pb-20">
              {activeProfilePosts.map((post) => {
                const hasVid = isDisplayableVideoSrc(post.mediaUrl);
                const hasImg = isDisplayableImageSrc(post.mediaUrl);
                const isGame = post.fitMeta?.kind === 'game';
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setActivePostId(post.id)}
                    className="aspect-square relative rounded-2xl overflow-hidden bg-[#F5F4F0] text-left cursor-pointer group"
                  >
                    {isGame && post.fitMeta ? (
                      <div className="w-full h-full pt-2 flex items-end justify-center">
                        <LookbookFigureThumb
                          equippedItems={buildEquippedItemsForSocialFit(
                            post.fitMeta.itemIds || []
                          )}
                          colorwayId={post.fitMeta.colorwayId || 'chocolate'}
                          alt={post.fitMeta.name || 'Game Fit'}
                          className="h-full"
                        />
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
                        <span className="text-[10px] text-neutral-400">
                          {formatShortTime(post.createdAt)}
                        </span>
                        <p className="text-[11px] font-semibold leading-snug line-clamp-4">
                          {post.cleanBody}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )
        ) : activeProfileSub === 'followers' ? (
          <div className="p-3.5 bg-[#0F1117] pb-20">
            <WhoToFollowList
              profiles={followerProfiles}
              currentProfileId={listenerProfile?.profileId}
              profileReviews={profileReviews}
              ugcBookings={ugcBookings}
              onSelectProfile={(p) => openInSocialProfile(p)}
              title={`Creators & Members (${followerProfiles.length})`}
              showSearchInput
              searchQuery={discoverQuery}
              onSearchQueryChange={setDiscoverQuery}
              maxItems={25}
            />
          </div>
        ) : followingProfiles.length === 0 ? (
          <div className="p-8 text-center space-y-2.5 pb-20">
            <UserPlus className="w-7 h-7 text-neutral-300 mx-auto" />
            <div className="text-sm font-bold text-[#111111]">Not following anyone yet</div>
            <p className="text-xs text-neutral-500 max-w-xs mx-auto">
              Follow creators to see their Dress-Up game fits, videos, and IRL looks in your circle.
            </p>
            <button
              type="button"
              onClick={() => setProfileSubTab('followers')}
              className="min-h-[38px] px-4 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer"
            >
              Browse Creators
            </button>
          </div>
        ) : (
          <div className="p-3.5 bg-[#0F1117] pb-20">
            <WhoToFollowList
              profiles={followingProfiles}
              profileReviews={profileReviews}
              ugcBookings={ugcBookings}
              onSelectProfile={(p) => openInSocialProfile(p)}
              title={`Following (${followingProfiles.length})`}
              maxItems={30}
            />
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // WCLUB SOCIAL HOME "FOR YOU" FEED (Stories + Latest Deals/Collabs + Pics & Videos + Game Fits)
  // =========================================================================
  const featuredCreatorsForCollabs = allProfiles
    .filter((p) => p.availableForHire || p.primaryTalent)
    .slice(0, 6);

  return (
    <div className="bg-white text-[#111111]">
      {/* Signature Vertical Oval Photo-Story Capsules with Inset Circular Avatars */}
      <div className="px-4 pt-2 pb-3">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-0.5">
          {/* Post Fit/Media Oval Capsule */}
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(5);
              openComposer();
            }}
            className="w-[70px] h-[92px] rounded-[35px] shrink-0 bg-[#F4F4F6] hover:bg-neutral-200/80 border border-neutral-200/70 relative flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            aria-label="Post a fit, photo, or video"
          >
            <span className="w-9 h-9 rounded-full bg-[#111111] text-white flex items-center justify-center shadow-xs">
              <Plus className="w-4 h-4" strokeWidth={2.5} />
            </span>
            <span className="text-[10.5px] font-bold text-[#111111]">Post</span>
          </button>

          {storyCapsules.map((capsule) => (
            <button
              key={capsule.id}
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                if (capsule.profile) {
                  openInSocialProfile(capsule.profile);
                } else if (capsule.postId) {
                  setActivePostId(capsule.postId);
                }
              }}
              aria-label={capsule.name}
              className="w-[70px] h-[92px] rounded-[35px] shrink-0 relative overflow-hidden bg-neutral-200 cursor-pointer group border border-neutral-200/70"
            >
              <img
                src={capsule.backdropSrc}
                alt={capsule.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
              <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full p-[2px] bg-white shadow-sm">
                {renderAvatar(
                  capsule.name,
                  capsule.profile,
                  capsule.tone || 'navy',
                  'w-7 h-7',
                  capsule.avatarSrc
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Understated Feed Filter Row: For You · Videos · Game Fits · IRL · Talent & Deals */}
      <div className="px-3 sm:px-4 border-b border-neutral-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar min-w-0">
          {(
            [
              { id: 'all', label: 'For You' },
              { id: 'video', label: 'Videos' },
              { id: 'game', label: 'Game Fits' },
              { id: 'irl', label: 'IRL' },
            ] as const
          ).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setFeedFilter(id);
              }}
              className={`py-2.5 text-xs font-bold whitespace-nowrap shrink-0 border-b-2 cursor-pointer transition-colors ${
                feedFilter === id
                  ? 'border-[#111111] text-[#111111]'
                  : 'border-transparent text-neutral-400 hover:text-[#111111]'
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              onChangeMode('deals');
            }}
            className="py-2.5 text-xs font-bold whitespace-nowrap shrink-0 border-b-2 border-transparent text-neutral-400 hover:text-[#111111] cursor-pointer transition-colors"
          >
            Talent &amp; Deals{ugcBookings.length > 0 ? ` (${ugcBookings.length})` : ''}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(5);
            if (isComposerVisible) {
              closeComposer();
            } else {
              openComposer();
            }
          }}
          className="text-xs font-bold text-[#111111] hover:opacity-70 whitespace-nowrap shrink-0 cursor-pointer py-2 bg-transparent border-0"
        >
          {isComposerVisible ? 'Close' : '+ Post'}
        </button>
      </div>

      {/* Inline Slide-Down Fit & Media Composer Sheet */}
      {isComposerVisible && <div className="pt-3">{renderFitComposer()}</div>}

      {/* Minimalist For You Stream (Latest Deals/Collabs + Pics, Videos & Dress-Up Fits) */}
      <div className="max-h-[60dvh] overflow-y-auto divide-y divide-neutral-100 pb-16">
        {/* Latest Deals & Collabs Strip directly in For You Feed */}
        {feedFilter === 'all' && (
          <section className="px-4 py-3.5 bg-white space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#111111]" />
                <span className="text-xs font-bold text-[#111111]">Latest Deals &amp; Collabs</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(5);
                  onChangeMode('deals');
                }}
                className="text-xs font-bold text-neutral-500 hover:text-[#111111] inline-flex items-center gap-0.5 bg-transparent border-0 p-0 cursor-pointer"
              >
                <span>Talent Market</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {ugcBookings.slice(0, 6).map((deal) => (
                <button
                  key={deal.bookingId}
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    onChangeMode('deals');
                  }}
                  className="w-[min(228px,76vw)] shrink-0 rounded-[22px] bg-[#F7F7F8] hover:bg-neutral-200/70 border border-neutral-200/70 p-3 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#111111] tabular-nums">
                      {deal.pricingModel === 'percentage_split'
                        ? `${deal.splitPercentage}% Rev Split`
                        : `$${(deal.firmPriceUsd || deal.estimatedValueUsd || 0).toLocaleString()}`}
                    </span>
                    <span className="text-neutral-400 font-semibold">
                      {deal.status === 'completed' ? 'Completed' : 'Live Deal'}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-[#111111] truncate">
                    {deal.campaignTitle || 'Creator Collab'}
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">
                    {deal.ownerHandle || deal.ownerName} → {deal.creatorHandle || deal.creatorName}
                  </div>
                </button>
              ))}

              {featuredCreatorsForCollabs.slice(0, 4).map((creator) => {
                const cScore = computeProfileCoreMetrics({
                  profile: creator,
                  profileReviews,
                  bookings: ugcBookings,
                }).score;
                return (
                  <button
                    key={`collab-${creator.profileId}`}
                    type="button"
                    onClick={() => openInSocialProfile(creator)}
                    className="w-[min(216px,74vw)] shrink-0 rounded-[22px] bg-[#F7F7F8] hover:bg-neutral-200/70 border border-neutral-200/70 p-3 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    {renderAvatar(creator.displayName, creator, creator.avatarTone, 'w-10 h-10')}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#111111] truncate">
                        {creator.displayName}
                      </div>
                      <div className="text-[11px] text-neutral-500 truncate">
                        {creator.primaryTalent || 'Creator'}
                        {creator.city ? ` · ${creator.city}` : ''}
                      </div>
                      <div className="text-[10.5px] font-bold text-[#111111] mt-0.5 tabular-nums">
                        Open for Collabs · Score {cScore}
                      </div>
                    </div>
                  </button>
                );
              })}

              {ugcBookings.length === 0 && featuredCreatorsForCollabs.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    onChangeMode('deals');
                  }}
                  className="w-full rounded-[22px] bg-[#F7F7F8] hover:bg-neutral-200/70 border border-neutral-200/70 p-3.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111111]">
                      Pitch a Brand Collab or Book Verified Talent
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      Open the blended Talent Marketplace right inside WClub Social
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#111111] shrink-0" />
                </button>
              )}
            </div>
          </section>
        )}

        {feedStreamPosts.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2.5">
            {feedFilter === 'video' ? (
              <Film className="w-7 h-7 text-neutral-300 mx-auto" />
            ) : (
              <Shirt className="w-7 h-7 text-neutral-300 mx-auto" />
            )}
            <div className="text-sm font-bold text-[#111111]">
              {feedFilter === 'game'
                ? 'No Game Fits yet'
                : feedFilter === 'video'
                ? 'No Videos yet'
                : 'No IRL Fits yet'}
            </div>
            <p className="text-xs text-neutral-500 max-w-xs mx-auto">
              Be the first to share a Dress-Up fit, photo, or video clip to For You.
            </p>
            <button
              type="button"
              onClick={() => {
                setComposerTab(feedFilter === 'game' ? 'game' : 'irl');
                openComposer();
              }}
              className="min-h-[38px] px-4 rounded-full bg-[#111111] text-white text-xs font-bold cursor-pointer"
            >
              Post Now
            </button>
          </div>
        ) : (
          feedStreamPosts.slice(0, 30).map((post) => renderMinimalPostCard(post))
        )}
      </div>
    </div>
  );
};

