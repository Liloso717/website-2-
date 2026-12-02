import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Image as ImageIcon,
  MessageSquareText,
  Music2,
  Send,
  Users,
} from 'lucide-react';
import type { ListenerProfile, ProfileReview, UgcBooking, WallNote } from '../types';
import { postWallNote, subscribeWallNotes } from '../services/community';
import { computeProfileCoreMetrics } from '../utils/coreMetrics';
import { useFollowedProfiles } from '../utils/followStorage';
import { isSafeHttpUrl } from '../services/talent';
import { TONE_SWATCH_GRADIENTS } from './profileToneStyles';
import { WhoToFollowList } from './WhoToFollowList';

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export interface ProfileFeedSectionProps {
  targetProfile: ListenerProfile | null;
  isOwnProfile: boolean;
  allProfiles?: ListenerProfile[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  onSelectProfile?: (profile: ListenerProfile) => void;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const ProfileFeedSection: React.FC<ProfileFeedSectionProps> = ({
  targetProfile,
  isOwnProfile,
  allProfiles = [],
  profileReviews = [],
  ugcBookings = [],
  onSelectProfile,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [notes, setNotes] = useState<WallNote[]>([]);
  const [feedTab, setFeedTab] = useState<'posts' | 'following' | 'discover'>('posts');
  const [draftText, setDraftText] = useState('');
  const [draftTrackTag, setDraftTrackTag] = useState('');
  const [draftMediaUrl, setDraftMediaUrl] = useState('');
  const [showExtras, setShowExtras] = useState(false);
  const [posting, setPosting] = useState(false);
  const [discoverQuery, setDiscoverQuery] = useState('');
  const { followedIds } = useFollowedProfiles();

  useEffect(() => {
    const unsub = subscribeWallNotes(setNotes);
    return () => unsub();
  }, []);

  const profileById = useMemo(() => {
    const map = new Map<string, ListenerProfile>();
    for (const p of allProfiles) {
      map.set(p.profileId, p);
    }
    if (targetProfile) {
      map.set(targetProfile.profileId, targetProfile);
    }
    return map;
  }, [allProfiles, targetProfile]);

  const targetHandleNorm = (targetProfile?.handle || '').replace(/^@+/, '').toLowerCase();

  const myPosts = useMemo(() => {
    if (!targetProfile) return [];
    return notes.filter((n) => {
      if (n.profileId === targetProfile.profileId) return true;
      const noteHandle = (n.authorHandle || '').replace(/^@+/, '').toLowerCase();
      return Boolean(targetHandleNorm && noteHandle && noteHandle === targetHandleNorm);
    });
  }, [notes, targetProfile, targetHandleNorm]);

  const followingPosts = useMemo(() => {
    if (followedIds.length === 0) return [];
    const set = new Set(followedIds);
    return notes.filter((n) => set.has(n.profileId));
  }, [notes, followedIds]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProfile || !draftText.trim() || posting) return;
    setPosting(true);
    try {
      await postWallNote({
        profile: targetProfile,
        noteTone: targetProfile.avatarTone || 'navy',
        note: draftText.trim(),
        trackTag: draftTrackTag.trim() || undefined,
        mediaUrl: draftMediaUrl.trim() || undefined,
        pinType: draftMediaUrl.trim() ? 'clip' : 'note',
      });
      onTriggerHaptic?.(8);
      onShowToast?.('Posted to Your Feed', 'Live on your profile');
      setDraftText('');
      setDraftTrackTag('');
      setDraftMediaUrl('');
      setShowExtras(false);
      setFeedTab('posts');
    } catch {
      onShowToast?.('Could not publish post', 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const renderPostCard = (post: WallNote) => {
    const author = profileById.get(post.profileId);
    const authorScore = author
      ? computeProfileCoreMetrics({
          profile: author,
          profileReviews,
          bookings: ugcBookings,
        }).score
      : null;
    const handleLabel = post.authorHandle
      ? post.authorHandle.startsWith('@')
        ? post.authorHandle
        : `@${post.authorHandle}`
      : '';
    const safeMedia = post.mediaUrl && isSafeHttpUrl(post.mediaUrl) ? post.mediaUrl : '';
    const isImageMedia =
      safeMedia && /\.(?:png|jpe?g|webp|gif)(?:\?.*)?$/i.test(safeMedia);

    return (
      <article
        key={post.id}
        className="rounded-2xl bg-white border border-slate-200/85 p-4 space-y-2.5 shadow-[0_6px_20px_-12px_rgba(15,23,42,0.18)]"
      >
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            disabled={!author || !onSelectProfile}
            onClick={() => author && onSelectProfile?.(author)}
            className="flex items-center gap-2.5 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer disabled:cursor-default"
          >
            <div
              className="w-10 h-10 rounded-full overflow-hidden shrink-0 flex items-center justify-center text-white text-xs font-extrabold uppercase"
              style={
                author?.avatarDataUrl
                  ? undefined
                  : {
                      background:
                        TONE_SWATCH_GRADIENTS[author?.avatarTone || post.noteTone || 'navy'] ||
                        TONE_SWATCH_GRADIENTS.navy,
                    }
              }
            >
              {author?.avatarDataUrl ? (
                <img
                  src={author.avatarDataUrl}
                  alt={post.authorName}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              ) : (
                (post.authorName || 'W').slice(0, 2)
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm font-extrabold text-[#0F172A] truncate">
                  {post.authorName}
                </span>
                {handleLabel && (
                  <span className="text-xs font-medium text-slate-400 truncate">
                    {handleLabel}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                {authorScore !== null && (
                  <span className="font-bold text-[#0F172A]">♪ {authorScore}</span>
                )}
                {author?.primaryTalent && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-700">{author.primaryTalent}</span>
                  </>
                )}
                {author?.secondaryTalent && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{author.secondaryTalent}</span>
                  </>
                )}
              </div>
            </div>
          </button>

          <span className="text-[11px] font-medium text-slate-400 shrink-0 tabular-nums">
            {formatRelativeTime(post.createdAt)}
          </span>
        </div>

        <p className="text-sm text-[#1E293B] leading-relaxed whitespace-pre-wrap break-words">
          {post.note}
        </p>

        {post.trackTag && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
            <Music2 className="w-3.5 h-3.5 shrink-0" />
            <span>{post.trackTag}</span>
          </div>
        )}

        {safeMedia &&
          (isImageMedia ? (
            <img
              src={safeMedia}
              alt="Feed post attachment"
              loading="lazy"
              className="w-full max-h-[280px] object-cover rounded-xl border border-slate-200/80"
            />
          ) : (
            <a
              href={safeMedia}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] hover:underline break-all"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{safeMedia}</span>
            </a>
          ))}
      </article>
    );
  };

  if (!isOwnProfile) {
    // Public profile view: clean section showing this creator's feed posts
    return (
      <div className="pt-3 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
            <MessageSquareText className="w-4 h-4 text-[#2563EB]" />
            <span>Feed ({myPosts.length})</span>
          </div>
          {targetProfile?.handle && (
            <span className="text-[11px] text-slate-400 font-medium">
              Updates from {targetProfile.displayName}
            </span>
          )}
        </div>

        {myPosts.length === 0 ? (
          <div className="rounded-2xl bg-[#F8FAFF] border border-slate-200/75 px-4 py-5 text-center text-xs text-slate-500">
            No feed posts from {targetProfile?.displayName || 'this creator'} yet.
          </div>
        ) : (
          <div className="space-y-2.5">{myPosts.slice(0, 8).map(renderPostCard)}</div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Own Profile Feed Sub-Tabs: My Posts | Following | Who to Follow */}
      <div
        role="tablist"
        aria-label="Profile feed views"
        className="flex items-center gap-1 p-1.5 rounded-2xl bg-[#EEF3FC] border border-[#DCE8FC] overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'posts' as const, label: 'My Feed', count: myPosts.length },
            { id: 'following' as const, label: 'Following', count: followingPosts.length },
            { id: 'discover' as const, label: 'Who to Follow', count: Math.max(0, allProfiles.length - (targetProfile ? 1 : 0)) },
          ]
        ).map((tab) => {
          const active = feedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setFeedTab(tab.id);
                onTriggerHaptic?.(4);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                active
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span className={`ml-1.5 ${active ? 'text-[#2563EB]' : 'text-slate-400'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Post Composer (Own Profile) */}
      {feedTab !== 'discover' && targetProfile && (
        <form
          onSubmit={handlePublish}
          className="rounded-2xl bg-white border border-[#DCE8FC] p-4 space-y-3 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.16)]"
        >
          <textarea
            rows={2}
            maxLength={280}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Share a drop, open collab slot, or status update on your profile feed..."
            className="w-full resize-none bg-transparent text-base sm:text-sm font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none"
          />

          {showExtras && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <input
                type="text"
                maxLength={120}
                value={draftTrackTag}
                onChange={(e) => setDraftTrackTag(e.target.value)}
                placeholder="Tag a song or project (optional)"
                className="min-h-[40px] px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
              <input
                type="url"
                maxLength={300}
                value={draftMediaUrl}
                onChange={(e) => setDraftMediaUrl(e.target.value)}
                placeholder="Photo or clip URL (optional)"
                className="min-h-[40px] px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowExtras((prev) => !prev)}
              className="min-h-[38px] px-3 rounded-xl bg-[#F8FAFF] hover:bg-slate-100 text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{showExtras ? 'Hide Extras' : 'Add Song / Link'}</span>
            </button>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] text-slate-400 tabular-nums">
                {draftText.length}/280
              </span>
              <button
                type="submit"
                disabled={posting || !draftText.trim()}
                className="min-h-[40px] px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{posting ? 'Posting...' : 'Post'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Feed Content */}
      {feedTab === 'discover' ? (
        <WhoToFollowList
          profiles={allProfiles}
          currentProfileId={targetProfile?.profileId}
          profileReviews={profileReviews}
          ugcBookings={ugcBookings}
          onSelectProfile={onSelectProfile}
          title="Who to Follow"
          showSearchInput
          searchQuery={discoverQuery}
          onSearchQueryChange={setDiscoverQuery}
          maxItems={25}
        />
      ) : feedTab === 'following' ? (
        followingPosts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 p-6 text-center space-y-3">
            <Users className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="text-sm font-bold text-[#0F172A]">
              {followedIds.length === 0
                ? 'Follow creators to fill your Following Feed'
                : 'No posts yet from people you follow'}
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Browse handles with scores and primary &amp; secondary talents to find creators to follow.
            </p>
            <button
              type="button"
              onClick={() => setFeedTab('discover')}
              className="min-h-[42px] px-4 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
            >
              Browse Who to Follow
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">{followingPosts.slice(0, 20).map(renderPostCard)}</div>
        )
      ) : myPosts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200/80 p-6 text-center space-y-2">
          <MessageSquareText className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-[#0F172A]">Your profile feed is ready</div>
          <p className="text-xs text-slate-500">
            Post your first update above so fans, creators, and brands visiting your profile see what you’re up to.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">{myPosts.slice(0, 20).map(renderPostCard)}</div>
      )}
    </div>
  );
};
