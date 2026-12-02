import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Bookmark,
  Briefcase,
  Camera,
  Check,
  ExternalLink,
  Grid3X3,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Music2,
  Plus,
  Repeat2,
  Send,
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

const REPLY_PREFIX_RE = /^\[reply:([^\]]+)\]\s*/i;
const LIKES_STORAGE_KEY = 'wcb_vip_feed_likes_v1';
const REPOSTS_STORAGE_KEY = 'wcb_vip_feed_reposts_v1';
const BOOKMARKS_STORAGE_KEY = 'wcb_vip_feed_bookmarks_v1';

interface StarterFeedPost extends WallNote {
  cleanBody: string;
  isStarter?: boolean;
  cardGradient?: string;
}

const STARTER_FEED_POSTS: StarterFeedPost[] = [
  {
    id: 'starter-wclub-welcome',
    profileId: 'host-mrbiggs717o',
    authorName: 'mrbiggs717o',
    authorHandle: '@Mrbiggs717o',
    note: 'Late night studio session in Nashville — new drops loading for The W Club. Drop your favorite track in the replies.',
    cleanBody:
      'Late night studio session in Nashville — new drops loading for The W Club. Drop your favorite track in the replies.',
    trackTag: 'TheWclubbiggs · Studio Preview',
    mediaUrl: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
    noteTone: 'navy',
    pinType: 'clip',
    createdAt: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    isStarter: true,
  },
  {
    id: 'starter-wclub-lookbook',
    profileId: 'host-wclub-atelier',
    authorName: 'The W Club Atelier',
    authorHandle: '@thewclubbiggs',
    note: 'AW26 Lookbook pieces are live in the Saved Locker. Pack your favorite fits and drop a fit check here.',
    cleanBody:
      'AW26 Lookbook pieces are live in the Saved Locker. Pack your favorite fits and drop a fit check here.',
    trackTag: 'AW26 Archive',
    noteTone: 'orange',
    pinType: 'note',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    isStarter: true,
    cardGradient: 'linear-gradient(135deg, #1E293B 0%, #0F172A 55%, #1D4ED8 100%)',
  },
  {
    id: 'starter-wclub-vip',
    profileId: 'host-wclub-radio',
    authorName: 'WClub Live Radio',
    authorHandle: '@wclubradio',
    note: 'Jump into Messages anytime for The W Club Group Chat, Live Space, and creator rooms.',
    cleanBody:
      'Jump into Messages anytime for The W Club Group Chat, Live Space, and creator rooms.',
    noteTone: 'teal',
    pinType: 'note',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 11).toISOString(),
    isStarter: true,
    cardGradient: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 52%, #7C3AED 100%)',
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

function parseFeedNote(note: WallNote): { parentId: string | null; body: string } {
  const m = (note.note || '').match(REPLY_PREFIX_RE);
  if (m) {
    return {
      parentId: m[1].trim(),
      body: note.note.slice(m[0].length),
    };
  }
  return { parentId: null, body: note.note || '' };
}

function isDisplayableImageSrc(url?: string): boolean {
  if (!url) return false;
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
  onSelectProfile?: (profile: ListenerProfile) => void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onRecordCommunityAction?: (taskId: 'post_chat' | 'leave_note' | 'forum_topic') => Promise<void>;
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
  onSelectProfile,
  onNavigateModal,
  onTriggerHaptic,
  onRecordCommunityAction,
}) => {
  const { followedIds, toggleFollow } = useFollowedProfiles();
  const isFollowing = (profileId: string) => followedIds.includes(profileId);

  const [draftText, setDraftText] = useState('');
  const [draftMediaUrl, setDraftMediaUrl] = useState('');
  const [draftTrackTag, setDraftTrackTag] = useState('');
  const [showAttachRow, setShowAttachRow] = useState(false);
  const [posting, setPosting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Thread / Replies state
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [likedIds, setLikedIds] = useState<string[]>(() => loadStringSet(LIKES_STORAGE_KEY));
  const [repostedIds, setRepostedIds] = useState<string[]>(() => loadStringSet(REPOSTS_STORAGE_KEY));
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() =>
    loadStringSet(BOOKMARKS_STORAGE_KEY)
  );
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [profileSubTab, setProfileSubTab] = useState<
    'posts' | 'quick-facts' | 'followers' | 'following'
  >('posts');
  const [discoverQuery, setDiscoverQuery] = useState('');
  const [copiedProfileShare, setCopiedProfileShare] = useState(false);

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
      const parsed = parseFeedNote(n);
      if (parsed.parentId) {
        const list = replyMap.get(parsed.parentId) || [];
        list.push({ ...n, cleanBody: parsed.body });
        replyMap.set(parsed.parentId, list);
      } else {
        posts.push({ ...n, cleanBody: parsed.body });
      }
    }

    for (const [key, list] of replyMap.entries()) {
      list.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      replyMap.set(key, list);
    }

    return { topLevelPosts: posts, repliesByParentId: replyMap };
  }, [wallNotes]);

  const feedStreamPosts = useMemo<StarterFeedPost[]>(() => {
    if (topLevelPosts.length === 0) return STARTER_FEED_POSTS;
    return topLevelPosts;
  }, [topLevelPosts]);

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

  const storyProfiles = useMemo(() => {
    return allProfiles
      .filter((p) => p.profileId !== listenerProfile?.profileId)
      .slice(0, 10);
  }, [allProfiles, listenerProfile]);

  const activePost = useMemo(
    () =>
      activePostId
        ? feedStreamPosts.find((p) => p.id === activePostId) ||
          topLevelPosts.find((p) => p.id === activePostId) ||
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

  const toggleBookmark = (id: string) => {
    onTriggerHaptic(4);
    setBookmarkedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveStringSet(BOOKMARKS_STORAGE_KEY, next);
      return next;
    });
  };

  const handlePhotoUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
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
        if (compressed.length <= 280000) {
          setDraftMediaUrl(compressed);
          setShowAttachRow(true);
        }
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const handleSharePost = (post: StarterFeedPost) => {
    onTriggerHaptic(5);
    const text = `${post.authorName} (${post.authorHandle || '@wclub'}): "${post.cleanBody}" — TheWclubbiggs VIP`;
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

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || (!draftText.trim() && !draftMediaUrl.trim()) || posting) return;
    setPosting(true);
    try {
      await postWallNote({
        profile: listenerProfile,
        noteTone: listenerProfile.avatarTone || 'navy',
        note: draftText.trim() || 'Dropped a new photo on the VIP Feed',
        trackTag: draftTrackTag.trim() || undefined,
        mediaUrl: draftMediaUrl.trim() || undefined,
        pinType: draftMediaUrl.trim() ? 'clip' : 'note',
      });
      await onRecordCommunityAction?.('leave_note');
      onTriggerHaptic(8);
      setDraftText('');
      setDraftMediaUrl('');
      setDraftTrackTag('');
      setShowAttachRow(false);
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
    sizeClass = 'w-9 h-9',
    customSrc?: string
  ) => {
    const src = author?.avatarDataUrl || customSrc;
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden shrink-0 flex items-center justify-center text-white text-xs font-extrabold uppercase border border-slate-200/80`}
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
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          (name || 'W').slice(0, 2)
        )}
      </div>
    );
  };

  const renderInstagramPostCard = (post: StarterFeedPost, inThreadView = false) => {
    const author = profileById.get(post.profileId);
    const authorScore = author
      ? computeProfileCoreMetrics({
          profile: author,
          profileReviews,
          bookings: ugcBookings,
        }).score
      : null;
    const isSelf = listenerProfile?.profileId === post.profileId;
    const followed = isFollowing(post.profileId);
    const replies = repliesByParentId.get(post.id) || [];
    const liked = likedIds.includes(post.id);
    const reposted = repostedIds.includes(post.id);
    const bookmarked = bookmarkedIds.includes(post.id);
    const baseLikes = (post.id.charCodeAt(post.id.length - 1) % 19) + 14;
    const likeCount = baseLikes + (liked ? 1 : 0);
    const hasImage = isDisplayableImageSrc(post.mediaUrl);
    const safeExternalLink =
      post.mediaUrl && !hasImage && isSafeHttpUrl(post.mediaUrl) ? post.mediaUrl : '';
    const handleClean = (post.authorHandle || post.authorName || 'member')
      .replace(/^@+/, '')
      .toLowerCase()
      .replace(/\s+/g, '');

    return (
      <article
        key={post.id}
        className={`${
          inThreadView ? 'pb-4 border-b border-slate-200/80' : 'border-b border-slate-200/80 bg-white'
        }`}
      >
        {/* Instagram Top Author Header */}
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={!author || !onSelectProfile}
            onClick={() => author && onSelectProfile?.(author)}
            className="flex items-center gap-2.5 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer disabled:cursor-default"
          >
            <span className="p-[2px] rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-violet-600 shrink-0">
              <span className="block p-[1.5px] rounded-full bg-white">
                {renderAvatar(
                  post.authorName,
                  author,
                  post.noteTone,
                  'w-8 h-8',
                  post.profileId === 'host-mrbiggs717o'
                    ? '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'
                    : undefined
                )}
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-[13px] font-bold text-slate-900 truncate">
                  {handleClean}
                </span>
                {(post.isStarter || (authorScore !== null && authorScore >= 50)) && (
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0095F6] shrink-0" />
                )}
                <span className="text-[11px] text-slate-400 tabular-nums ml-1">
                  · {formatShortTime(post.createdAt)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {post.trackTag ||
                  (author?.primaryTalent
                    ? `${author.primaryTalent}${author.secondaryTalent ? ` · ${author.secondaryTalent}` : ''}`
                    : 'The W Club VIP')}
              </div>
            </div>
          </button>

          {!isSelf && !post.isStarter && post.profileId && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                toggleFollow(post.profileId);
              }}
              className={`min-h-[30px] px-3 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                followed
                  ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  : 'bg-[#0095F6] text-white hover:bg-[#007AD9]'
              }`}
            >
              {followed ? 'Following' : 'Follow'}
            </button>
          )}
        </div>

        {/* Instagram Visual Stage (Photo or Editorial Typography Card) */}
        <div
          onClick={() => {
            if (!inThreadView) {
              onTriggerHaptic(4);
              setActivePostId(post.id);
            }
          }}
          className={!inThreadView ? 'cursor-pointer' : ''}
        >
          {hasImage && post.mediaUrl ? (
            <div className="w-full bg-slate-100 max-h-[380px] overflow-hidden flex items-center justify-center">
              <img
                src={post.mediaUrl}
                alt={`${post.authorName} post`}
                loading="lazy"
                className="w-full max-h-[380px] object-cover"
              />
            </div>
          ) : (
            <div
              className="mx-3.5 rounded-2xl p-5 sm:p-6 text-white min-h-[146px] flex flex-col justify-between shadow-sm"
              style={{
                background:
                  post.cardGradient ||
                  TONE_SWATCH_GRADIENTS[
                    (post.noteTone || 'navy') as keyof typeof TONE_SWATCH_GRADIENTS
                  ] ||
                  'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono uppercase tracking-[0.14em] text-white/70">
                <span>@{handleClean}</span>
                {post.trackTag && (
                  <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                    <Music2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{post.trackTag}</span>
                  </span>
                )}
              </div>
              <p className="text-[15px] sm:text-base font-semibold leading-relaxed text-white my-3 whitespace-pre-wrap break-words">
                {post.cleanBody}
              </p>
              <div className="text-[10.5px] text-white/60 font-medium">TheWclubbiggs VIP Feed</div>
            </div>
          )}
        </div>

        {/* Instagram Action Bar: Heart, Comment, Repost, Share | Bookmark */}
        <div className="px-3.5 pt-2.5 pb-1 flex items-center justify-between">
          <div className="flex items-center gap-3.5 text-slate-800">
            <button
              type="button"
              onClick={() => toggleLike(post.id)}
              aria-label={liked ? 'Unlike post' : 'Like post'}
              className={`min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold cursor-pointer transition-transform active:scale-90 ${
                liked ? 'text-rose-500' : 'hover:text-slate-500'
              }`}
            >
              <Heart className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(5);
                setActivePostId(post.id);
              }}
              aria-label="Comment on post"
              className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold hover:text-slate-500 cursor-pointer transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => toggleRepost(post.id)}
              aria-label="Repost"
              className={`min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold cursor-pointer transition-colors ${
                reposted ? 'text-emerald-600' : 'hover:text-slate-500'
              }`}
            >
              <Repeat2 className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleSharePost(post)}
              aria-label="Share post"
              className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold hover:text-slate-500 cursor-pointer transition-colors"
            >
              {copiedPostId === post.id ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => toggleBookmark(post.id)}
            aria-label={bookmarked ? 'Remove bookmark' : 'Save post'}
            className={`min-h-[34px] inline-flex items-center justify-center cursor-pointer transition-colors ${
              bookmarked ? 'text-slate-900' : 'text-slate-700 hover:text-slate-500'
            }`}
          >
            <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-slate-900' : ''}`} />
          </button>
        </div>

        {/* Likes + Instagram Caption + View Comments */}
        <div className="px-3.5 pb-3.5 space-y-1">
          <div className="text-xs font-bold text-slate-900 tabular-nums">
            {likeCount.toLocaleString()} likes
          </div>

          {hasImage && (
            <p className="text-[13px] text-slate-800 leading-snug whitespace-pre-wrap break-words">
              <span className="font-bold text-slate-900 mr-1.5">{handleClean}</span>
              {post.cleanBody}
            </p>
          )}

          {safeExternalLink && (
            <a
              href={safeExternalLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#007AFF] hover:underline break-all"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{safeExternalLink}</span>
            </a>
          )}

          {!inThreadView && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setActivePostId(post.id);
              }}
              className="block text-xs text-slate-500 hover:text-slate-800 font-medium pt-0.5 bg-transparent border-0 p-0 cursor-pointer"
            >
              {replies.length > 0
                ? `View all ${replies.length} comment${replies.length === 1 ? '' : 's'}`
                : 'Add a comment...'}
            </button>
          )}
        </div>
      </article>
    );
  };

  // =========================================================================
  // POST DETAIL & COMMENTS THREAD VIEW
  // =========================================================================
  if (activePost) {
    const replies = repliesByParentId.get(activePost.id) || [];
    return (
      <div className="rounded-[22px] bg-white text-slate-900 border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200/80 bg-slate-50/70">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setActivePostId(null);
            }}
            className="min-h-[36px] px-2 -ml-1 rounded-lg text-slate-700 hover:text-slate-950 inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Feed</span>
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
            Post &amp; Comments
          </span>
          <span className="w-12" aria-hidden="true" />
        </div>

        <div className="max-h-[54dvh] overflow-y-auto">
          {renderInstagramPostCard(activePost, true)}

          <div className="p-3.5 space-y-3">
            <div className="text-xs font-bold text-slate-700 tabular-nums">
              Comments ({replies.length})
            </div>

            {replies.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">
                No comments yet — drop the first reply below.
              </div>
            ) : (
              <div className="space-y-3">
                {replies.map((rep) => {
                  const repAuthor = profileById.get(rep.profileId);
                  const repHandle = (rep.authorHandle || rep.authorName || 'member')
                    .replace(/^@+/, '')
                    .toLowerCase()
                    .replace(/\s+/g, '');
                  const repLiked = likedIds.includes(rep.id);
                  return (
                    <div key={rep.id} className="flex items-start gap-2.5">
                      {renderAvatar(rep.authorName, repAuthor, rep.noteTone, 'w-7 h-7')}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900">{repHandle}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatShortTime(rep.createdAt)}
                          </span>
                        </div>
                        <p className="text-[13px] text-slate-800 leading-snug whitespace-pre-wrap break-words">
                          {rep.cleanBody}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleLike(rep.id)}
                        className={`p-1 cursor-pointer ${
                          repLiked ? 'text-rose-500' : 'text-slate-400 hover:text-slate-700'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${repLiked ? 'fill-rose-500' : ''}`} />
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
          className="px-3.5 py-2.5 border-t border-slate-200/80 bg-slate-50 flex items-center gap-2"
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
              listenerProfile ? 'Add a comment...' : 'Create profile to comment'
            }
            className="flex-1 min-h-[40px] px-3.5 rounded-full bg-white border border-slate-200 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0095F6]"
          />
          {listenerProfile ? (
            <button
              type="submit"
              disabled={sendingReply || !replyDraft.trim()}
              className="min-h-[38px] px-4 rounded-full bg-[#0095F6] hover:bg-[#007AD9] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {sendingReply ? '...' : 'Post'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateModal('profile')}
              className="min-h-[38px] px-3.5 rounded-full bg-slate-900 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>
          )}
        </form>
      </div>
    );
  }

  // =========================================================================
  // INSTAGRAM-STYLE PROFILE SECTION (Posts Grid · Followers · Following)
  // =========================================================================
  if (mode === 'profile' || mode === 'followers' || mode === 'following') {
    const activeProfileSub =
      mode === 'followers' ? 'followers' : mode === 'following' ? 'following' : profileSubTab;

    const myScore = listenerProfile
      ? computeProfileCoreMetrics({
          profile: listenerProfile,
          profileReviews,
          bookings: ugcBookings,
        }).score
      : 0;

    return (
      <div className="rounded-[22px] bg-white text-slate-900 border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Profile Header Block */}
        <div className="p-4 space-y-3.5 border-b border-slate-200/80">
          {!listenerProfile ? (
            <div className="py-4 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-violet-600 p-[2.5px] mx-auto">
                <div className="w-full h-full rounded-full bg-white flex items-center justify-center">
                  <Users className="w-6 h-6 text-slate-700" />
                </div>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Create Your VIP Profile</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto mt-1">
                  Claim your @handle to post photos &amp; drops to the Feed, follow creators, and showcase your primary &amp; secondary talent.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModal('profile')}
                className="min-h-[42px] px-5 rounded-xl bg-[#0095F6] hover:bg-[#007AD9] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Create Profile
              </button>
            </div>
          ) : (
            <>
              {/* Instagram Row: Avatar Left + 3 Tappable Stats Right */}
              <div className="flex items-center gap-4">
                <span className="p-[2.5px] rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-violet-600 shrink-0">
                  <span className="block p-[2px] rounded-full bg-white">
                    {renderAvatar(
                      listenerProfile.displayName,
                      listenerProfile,
                      listenerProfile.avatarTone,
                      'w-16 h-16'
                    )}
                  </span>
                </span>

                <div className="flex-1 grid grid-cols-3 gap-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setProfileSubTab('posts');
                      onChangeMode('profile');
                    }}
                    className="py-1.5 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">
                      {myPosts.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Posts</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setProfileSubTab('followers');
                      onChangeMode('profile');
                    }}
                    className="py-1.5 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">
                      {followerProfiles.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Followers</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setProfileSubTab('following');
                      onChangeMode('profile');
                    }}
                    className="py-1.5 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <div className="text-base font-extrabold text-slate-900 tabular-nums">
                      {followingProfiles.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">Following</div>
                  </button>
                </div>
              </div>

              {/* Name, Handle, Talent, Bio */}
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {listenerProfile.displayName}
                  </h3>
                  <BadgeCheck className="w-4 h-4 text-[#0095F6] shrink-0" />
                  <span className="text-xs font-semibold text-slate-500 tabular-nums ml-auto">
                    ♪ {myScore}
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-500">{listenerProfile.handle}</div>
                {(listenerProfile.primaryTalent || listenerProfile.secondaryTalent) && (
                  <div className="text-xs font-semibold text-[#007AFF]">
                    {listenerProfile.primaryTalent}
                    {listenerProfile.secondaryTalent ? ` · ${listenerProfile.secondaryTalent}` : ''}
                  </div>
                )}
                {listenerProfile.tagline && (
                  <p className="text-xs text-slate-700 leading-relaxed pt-0.5">
                    {listenerProfile.tagline}
                  </p>
                )}
                {(() => {
                  const qf = loadProfileQuickFacts(listenerProfile);
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(4);
                        setProfileSubTab('quick-facts');
                        onChangeMode('profile');
                      }}
                      className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#F4F7FE] hover:bg-[#E8F0FE] border border-[#DCE8FC] text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors text-left"
                    >
                      <MapPin className="w-3 h-3 text-[#2563EB] shrink-0" />
                      <span className="truncate max-w-[140px]">{qf.baseCity}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-[#1D4ED8] font-bold truncate max-w-[160px]">
                        {qf.startingRate}
                      </span>
                    </button>
                  );
                })()}
              </div>

              {/* Instagram-style Dual Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateModal('profile')}
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold cursor-pointer transition-colors"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    try {
                      navigator.clipboard?.writeText(
                        `${listenerProfile.displayName} (${listenerProfile.handle}) on TheWclubbiggs`
                      );
                    } catch {
                      // Ignore clipboard errors
                    }
                    setCopiedProfileShare(true);
                    window.setTimeout(() => setCopiedProfileShare(false), 1600);
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold cursor-pointer transition-colors"
                >
                  {copiedProfileShare ? 'Copied Handle!' : 'Share Profile'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Profile Sub-Tabs: Posts | Quick Facts | Followers | Following */}
        <div className="grid grid-cols-4 border-b border-slate-200/80 bg-slate-50/50">
          <button
            type="button"
            onClick={() => {
              setProfileSubTab('posts');
              onChangeMode('profile');
            }}
            className={`min-h-[42px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
              activeProfileSub === 'posts'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5 shrink-0" />
            <span>Posts</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileSubTab('quick-facts');
              onChangeMode('profile');
            }}
            className={`min-h-[42px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
              activeProfileSub === 'quick-facts'
                ? 'border-[#2563EB] text-[#1D4ED8]'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Quick Facts</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileSubTab('followers');
              onChangeMode('profile');
            }}
            className={`min-h-[42px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
              activeProfileSub === 'followers'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Followers</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileSubTab('following');
              onChangeMode('profile');
            }}
            className={`min-h-[42px] text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer border-b-2 transition-colors ${
              activeProfileSub === 'following'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-400 hover:text-slate-700'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Following</span>
          </button>
        </div>

        {/* Profile Sub-Tab Content */}
        {activeProfileSub === 'posts' ? (
          myPosts.length === 0 ? (
            <div className="p-8 text-center space-y-2.5">
              <Camera className="w-7 h-7 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-900">Share your first post</div>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Your photos and status posts on the VIP Feed will show up here in your Instagram-style grid.
              </p>
              <button
                type="button"
                onClick={() => onChangeMode('feed')}
                className="min-h-[38px] px-4 rounded-xl bg-[#0095F6] hover:bg-[#007AD9] text-white text-xs font-bold cursor-pointer"
              >
                New Post
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-0.5 bg-slate-200 max-h-[46dvh] overflow-y-auto">
              {myPosts.map((post) => {
                const hasImg = isDisplayableImageSrc(post.mediaUrl);
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setActivePostId(post.id)}
                    className="aspect-square relative overflow-hidden bg-slate-900 text-left cursor-pointer group"
                  >
                    {hasImg && post.mediaUrl ? (
                      <img
                        src={post.mediaUrl}
                        alt={post.cleanBody}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <div
                        className="w-full h-full p-2.5 flex flex-col justify-between text-white"
                        style={{
                          background:
                            TONE_SWATCH_GRADIENTS[
                              (post.noteTone || 'navy') as keyof typeof TONE_SWATCH_GRADIENTS
                            ] || TONE_SWATCH_GRADIENTS.navy,
                        }}
                      >
                        <span className="text-[9px] font-mono uppercase opacity-75">
                          {formatShortTime(post.createdAt)}
                        </span>
                        <p className="text-[11px] font-bold leading-snug line-clamp-4">
                          {post.cleanBody}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )
        ) : activeProfileSub === 'quick-facts' ? (
          listenerProfile ? (
            <div className="p-3.5 bg-slate-50/70">
              <ProfileQuickFactsCard
                targetProfile={listenerProfile}
                isOwner
                onTriggerHaptic={onTriggerHaptic}
              />
            </div>
          ) : (
            <div className="p-8 text-center space-y-2.5">
              <Sparkles className="w-7 h-7 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-900">Profile Quick Facts</div>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Create your profile to display your base city, turnaround time, sizing, availability, and starting rates right on your Social Feed profile.
              </p>
              <button
                type="button"
                onClick={() => onNavigateModal('profile')}
                className="min-h-[38px] px-4 rounded-xl bg-[#0095F6] hover:bg-[#007AD9] text-white text-xs font-bold cursor-pointer"
              >
                Create Profile
              </button>
            </div>
          )
        ) : activeProfileSub === 'followers' ? (
          <div className="p-3.5 bg-[#0F1117]">
            <WhoToFollowList
              profiles={followerProfiles}
              currentProfileId={listenerProfile?.profileId}
              profileReviews={profileReviews}
              ugcBookings={ugcBookings}
              onSelectProfile={onSelectProfile}
              title={`Followers & Who to Follow (${followerProfiles.length})`}
              showSearchInput
              searchQuery={discoverQuery}
              onSearchQueryChange={setDiscoverQuery}
              maxItems={25}
            />
          </div>
        ) : followingProfiles.length === 0 ? (
          <div className="p-8 text-center space-y-2.5">
            <UserPlus className="w-7 h-7 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-900">Not following anyone yet</div>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              Follow creators in Followers / Who to Follow to build your circle.
            </p>
            <button
              type="button"
              onClick={() => setProfileSubTab('followers')}
              className="min-h-[38px] px-4 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              Browse Who to Follow
            </button>
          </div>
        ) : (
          <div className="p-3.5 bg-[#0F1117]">
            <WhoToFollowList
              profiles={followingProfiles}
              profileReviews={profileReviews}
              ugcBookings={ugcBookings}
              onSelectProfile={onSelectProfile}
              title={`Following (${followingProfiles.length})`}
              maxItems={30}
            />
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SOCIAL FEED DEALS SECTION (Live Creator & Brand Deals + Open Talent)
  // =========================================================================
  if (mode === 'deals') {
    const hireableCreators = allProfiles
      .filter((p) => p.availableForHire || p.primaryTalent)
      .slice(0, 8);

    const statusBadgeClass = (status: UgcBooking['status']) => {
      if (status === 'completed' || status === 'paid') {
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      }
      if (status === 'cancelled' || status === 'declined') {
        return 'bg-rose-50 text-rose-700 border-rose-200';
      }
      return 'bg-blue-50 text-blue-700 border-blue-200';
    };

    return (
      <div className="rounded-[22px] bg-white text-slate-900 border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] font-bold text-teal-700">
              W Club Social Deals
            </div>
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
              Live Collabs, UGC &amp; Brand Deals
            </h4>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('talent');
              }}
              className="min-h-[34px] px-3 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Briefcase className="w-3.5 h-3.5 text-teal-300" />
              <span>Talent Market</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('tour');
              }}
              className="min-h-[34px] px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Book Me</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3.5 sm:p-4 space-y-4 max-h-[58dvh] overflow-y-auto">
          {/* Active UGC & Brand Deals Stream */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Active Deals ({ugcBookings.length})
              </span>
              <span className="text-[11px] text-slate-400">Updated live</span>
            </div>

            {ugcBookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center space-y-2">
                <Briefcase className="w-6 h-6 text-teal-600 mx-auto" />
                <div className="text-xs font-bold text-slate-900">
                  Launch the first live W Club deal
                </div>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  Book creators for music videos, fit checks, brand promos, or rev-share campaigns directly inside VIP Talent Market.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(6);
                    onNavigateModal('talent');
                  }}
                  className="min-h-[36px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Open Talent Market
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {ugcBookings.slice(0, 12).map((deal) => (
                  <div
                    key={deal.bookingId}
                    className="rounded-2xl border border-slate-200/90 bg-white p-3.5 space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {deal.campaignTitle || 'Creator Deal'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {deal.ownerHandle || deal.ownerName} → {deal.creatorHandle || deal.creatorName}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${statusBadgeClass(
                          deal.status
                        )}`}
                      >
                        {deal.status}
                      </span>
                    </div>

                    {deal.deliverables && (
                      <p className="text-xs text-slate-600 line-clamp-2">{deal.deliverables}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] font-semibold text-slate-600 tabular-nums">
                      <span className="text-slate-900 font-extrabold">
                        {deal.pricingModel === 'split'
                          ? `${deal.splitPercentage}% Rev Split`
                          : `$${(deal.firmPriceUsd || deal.estimatedValueUsd || 0).toLocaleString()}`}
                      </span>
                      <span className="text-slate-400">
                        {deal.eventDate || formatShortTime(deal.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Open Creators Available for Deals */}
          {hireableCreators.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Open Creators for Deals ({hireableCreators.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(5);
                    onNavigateModal('talent');
                  }}
                  className="text-[11px] font-bold text-[#007AFF] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  See all
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {hireableCreators.map((creator) => {
                  const qf = loadProfileQuickFacts(creator);
                  return (
                    <button
                      key={creator.profileId}
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(5);
                        if (onSelectProfile) {
                          onSelectProfile(creator);
                        } else {
                          onNavigateModal('talent');
                        }
                      }}
                      className="rounded-2xl border border-slate-200/85 bg-slate-50/70 hover:bg-slate-100/80 p-3 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
                    >
                      {renderAvatar(creator.displayName, creator, creator.avatarTone, 'w-10 h-10')}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {creator.displayName}
                          </span>
                          <BadgeCheck className="w-3.5 h-3.5 text-[#0095F6] shrink-0" />
                        </div>
                        <div className="text-[11px] text-teal-700 font-semibold truncate">
                          {creator.primaryTalent || 'W Club Creator'}
                        </div>
                        <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                          {qf.startingRate}
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // INSTAGRAM-STYLE FEED SECTION (Stories Row + Photo Composer + Feed Cards)
  // =========================================================================
  return (
    <div className="rounded-[22px] bg-white text-slate-900 border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Instagram Stories / Active Creators Strip */}
      <div className="px-3 py-3 border-b border-slate-200/80 bg-slate-50/50">
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
          {/* Your Story / Profile Shortcut */}
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              if (listenerProfile) {
                setShowAttachRow(true);
              } else {
                onNavigateModal('profile');
              }
            }}
            className="flex flex-col items-center gap-1 shrink-0 w-[60px] cursor-pointer bg-transparent border-0 p-0"
          >
            <div className="relative">
              {renderAvatar(
                listenerProfile?.displayName || 'You',
                listenerProfile || undefined,
                'navy',
                'w-12 h-12'
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#0095F6] border-2 border-white text-white flex items-center justify-center">
                <Plus className="w-3 h-3" strokeWidth={3} />
              </span>
            </div>
            <span className="text-[10.5px] font-semibold text-slate-700 truncate w-full text-center">
              {listenerProfile ? 'Your Post' : 'Join'}
            </span>
          </button>

          {/* Artist Host Story */}
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setActivePostId(feedStreamPosts[0]?.id || null);
            }}
            className="flex flex-col items-center gap-1 shrink-0 w-[60px] cursor-pointer bg-transparent border-0 p-0"
          >
            <span className="p-[2px] rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-violet-600">
              <span className="block p-[1.5px] rounded-full bg-white">
                {renderAvatar(
                  'mrbiggs717o',
                  undefined,
                  'navy',
                  'w-11 h-11',
                  '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'
                )}
              </span>
            </span>
            <span className="text-[10.5px] font-semibold text-slate-700 truncate w-full text-center">
              mrbiggs
            </span>
          </button>

          {storyProfiles.map((member) => (
            <button
              key={member.profileId}
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                onSelectProfile?.(member);
              }}
              className="flex flex-col items-center gap-1 shrink-0 w-[60px] cursor-pointer bg-transparent border-0 p-0"
            >
              <span className="p-[2px] rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-violet-600">
                <span className="block p-[1.5px] rounded-full bg-white">
                  {renderAvatar(member.displayName, member, member.avatarTone, 'w-11 h-11')}
                </span>
              </span>
              <span className="text-[10.5px] font-medium text-slate-600 truncate w-full text-center">
                {(member.handle || member.displayName).replace(/^@+/, '')}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Clean Instagram-Style Photo & Caption Composer */}
      <form
        onSubmit={handlePublishPost}
        className="px-3.5 py-3 border-b border-slate-200/80 bg-white space-y-2.5"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
        />

        <div className="flex items-start gap-2.5">
          {renderAvatar(
            listenerProfile?.displayName || 'W',
            listenerProfile || undefined,
            listenerProfile?.avatarTone || 'navy',
            'w-9 h-9'
          )}
          <div className="flex-1 min-w-0 space-y-2">
            <textarea
              rows={2}
              maxLength={280}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              disabled={!listenerProfile}
              placeholder={
                listenerProfile
                  ? 'Share a photo, fit check, studio drop, or status...'
                  : 'Create your profile to post photos & updates to the Feed'
              }
              className="w-full resize-none bg-slate-50 rounded-xl px-3 py-2 text-base sm:text-xs text-slate-900 placeholder:text-slate-400 border border-slate-200/80 focus:outline-none focus:border-[#0095F6]"
            />

            {draftMediaUrl && isDisplayableImageSrc(draftMediaUrl) && (
              <div className="relative inline-block rounded-xl overflow-hidden border border-slate-200">
                <img
                  src={draftMediaUrl}
                  alt="Upload preview"
                  className="max-h-36 w-auto object-cover block"
                />
                <button
                  type="button"
                  onClick={() => setDraftMediaUrl('')}
                  aria-label="Remove attached photo"
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {showAttachRow && listenerProfile && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="url"
                  value={draftMediaUrl.startsWith('data:') ? '' : draftMediaUrl}
                  onChange={(e) => setDraftMediaUrl(e.target.value)}
                  placeholder="Or paste photo URL (https://...)"
                  className="min-h-[36px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0095F6]"
                />
                <input
                  type="text"
                  value={draftTrackTag}
                  onChange={(e) => setDraftTrackTag(e.target.value)}
                  placeholder={
                    currentTrackTitle ? `Tag song (e.g. ${currentTrackTitle})` : 'Tag a song'
                  }
                  className="min-h-[36px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0095F6]"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          {listenerProfile ? (
            <>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Camera className="w-3.5 h-3.5 text-[#0095F6]" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAttachRow((prev) => !prev)}
                  className="min-h-[34px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-slate-600" />
                  <span>{showAttachRow ? 'Hide' : 'URL / Song'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={posting || (!draftText.trim() && !draftMediaUrl.trim())}
                className="min-h-[36px] px-5 rounded-xl bg-[#0095F6] hover:bg-[#007AD9] text-white text-xs font-bold cursor-pointer disabled:opacity-40 transition-colors"
              >
                {posting ? 'Posting...' : 'Post'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateModal('profile')}
              className="ml-auto min-h-[36px] px-4 rounded-xl bg-[#0095F6] hover:bg-[#007AD9] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Create Profile to Post
            </button>
          )}
        </div>
      </form>

      {/* Instagram Feed Stream */}
      <div className="max-h-[58dvh] overflow-y-auto divide-y divide-slate-200/80">
        {feedStreamPosts.slice(0, 30).map((post) => renderInstagramPostCard(post))}
      </div>
    </div>
  );
};
