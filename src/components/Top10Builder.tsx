/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowBigUp,
  ArrowUp,
  Check,
  Link2,
  Play,
  Plus,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { SOUNDCLOUD_ALL_109_TRACKS, SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { ListenerProfile, SongRatingMap, Top10Ranking } from '../types';

interface Top10BuilderProps {
  profile: ListenerProfile | null;
  catalogTracks?: SoundCloudTrackItem[];
  songRatings: SongRatingMap;
  recentLists: Top10Ranking[];
  featuredSharedList: Top10Ranking | null;
  likedListIds: string[];
  copiedKey: string | null;
  onRateSong: (trackId: string, rating: number) => void;
  onPublishTop10: (title: string, trackIds: string[], avgRating?: number) => Promise<Top10Ranking | null>;
  onLikeList: (listId: string) => Promise<void>;
  onPlayTrackIndex: (trackIdx: number) => void;
  onCopyShareUrl: (listId: string, title: string) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const INITIAL_PICKER_LIMIT = 6;
const QUICK_CHART_MAX = 3;

export function Top10Builder({
  profile,
  catalogTracks,
  songRatings,
  recentLists,
  featuredSharedList,
  likedListIds,
  copiedKey,
  onPublishTop10,
  onLikeList,
  onPlayTrackIndex,
  onCopyShareUrl,
  onTriggerHaptic,
}: Top10BuilderProps) {
  const allTracks = useMemo(
    () => (catalogTracks && catalogTracks.length > 0 ? catalogTracks : SOUNDCLOUD_ALL_109_TRACKS),
    [catalogTracks]
  );

  const [viewMode, setViewMode] = useState<'build' | 'vote'>(
    featuredSharedList ? 'vote' : 'build'
  );
  const [listTitle, setListTitle] = useState(() =>
    profile ? `${profile.displayName}'s Top 3` : 'My Top 3'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    profile?.top10TrackIds && profile.top10TrackIds.length > 0
      ? profile.top10TrackIds.slice(0, QUICK_CHART_MAX)
      : ['track-64-2424685269', 'track-113-agentmdg007-fatmac', 'track-118-agentmdg007-takintrips']
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishedList, setPublishedList] = useState<Top10Ranking | null>(null);
  const [feedSort, setFeedSort] = useState<'upvotes' | 'newest'>('upvotes');
  const [expandedListIds, setExpandedListIds] = useState<string[]>([]);
  const [upvotingListId, setUpvotingListId] = useState<string | null>(null);

  const { trackMap, trackIndexMap } = useMemo(() => {
    const map = new Map<string, SoundCloudTrackItem>();
    const idxMap = new Map<string, number>();
    allTracks.forEach((t, idx) => {
      map.set(t.id, t);
      idxMap.set(t.id, idx);
    });
    return { trackMap: map, trackIndexMap: idxMap };
  }, [allTracks]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return allTracks.slice(0, INITIAL_PICKER_LIMIT);
    return allTracks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          (t.album ? t.album.toLowerCase().includes(q) : false)
      )
      .slice(0, 36);
  }, [allTracks, searchQuery]);

  const sortedCommunityLists = useMemo(() => {
    const base = [...recentLists];
    if (feedSort === 'newest') {
      return base.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    return base.sort(
      (a, b) => (b.likes || 0) - (a.likes || 0) || Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }, [recentLists, feedSort]);

  const ratedAvg = useMemo(() => {
    const vals = selectedIds
      .map((id) => songRatings[id])
      .filter((v) => typeof v === 'number' && v > 0);
    if (vals.length === 0) return undefined;
    return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
  }, [selectedIds, songRatings]);

  const resolvePlayIndex = (tid: string, fallbackIndex: number) => {
    const mapped = trackIndexMap.get(tid);
    return typeof mapped === 'number' ? mapped : Math.max(0, fallbackIndex - 1);
  };

  const handleToggleTrack = (trackId: string) => {
    if (selectedIds.includes(trackId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== trackId));
      onTriggerHaptic(6);
      return;
    }
    if (selectedIds.length >= QUICK_CHART_MAX) return;
    setSelectedIds((prev) => [...prev, trackId]);
    onTriggerHaptic(8);
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const copy = [...selectedIds];
    const [removed] = copy.splice(index, 1);
    copy.splice(index - 1, 0, removed);
    setSelectedIds(copy);
    onTriggerHaptic(6);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || selectedIds.length === 0 || publishing) return;
    setPublishing(true);
    try {
      const created = await onPublishTop10(listTitle.trim() || 'My Top 10', selectedIds, ratedAvg);
      if (created) {
        setPublishedList(created);
        onCopyShareUrl(created.listId, created.title);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleUpvoteList = async (list: Top10Ranking) => {
    const isOwn = Boolean(profile && list.profileId === profile.profileId);
    if (isOwn || likedListIds.includes(list.listId) || upvotingListId === list.listId) return;
    setUpvotingListId(list.listId);
    try {
      await onLikeList(list.listId);
      onTriggerHaptic([8, 16]);
    } finally {
      setUpvotingListId(null);
    }
  };

  const toggleExpanded = (listId: string) => {
    setExpandedListIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId]
    );
  };

  return (
    <div className="space-y-3.5 text-[#0F172A]">
      {/* CLEAN SEGMENTED MODE SWITCHER (SHORT SCROLL: BUILD OR VOTE) */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-200/75 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setViewMode('build');
              onTriggerHaptic(6);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
              viewMode === 'build'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Build ({selectedIds.length}/{QUICK_CHART_MAX})
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('vote');
              onTriggerHaptic(6);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
              viewMode === 'vote'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vote Charts ({recentLists.length})
          </button>
        </div>

        {viewMode === 'vote' && (
          <div className="inline-flex items-center gap-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFeedSort('upvotes')}
              className={`px-2.5 py-1 rounded-xl cursor-pointer transition-colors ${
                feedSort === 'upvotes'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Top
            </button>
            <button
              type="button"
              onClick={() => setFeedSort('newest')}
              className={`px-2.5 py-1 rounded-xl cursor-pointer transition-colors ${
                feedSort === 'newest'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              New
            </button>
          </div>
        )}
      </div>

      {/* SHARED SPOTLIGHT IF LOADED VIA ?top10= */}
      {featuredSharedList && (
        <div className="rounded-[22px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white p-4 space-y-2.5 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-extrabold truncate">{featuredSharedList.title}</div>
              <div className="text-[13px] text-white/80 truncate">
                {featuredSharedList.authorName} · {featuredSharedList.authorHandle}
              </div>
            </div>
            <button
              type="button"
              disabled={
                likedListIds.includes(featuredSharedList.listId) ||
                Boolean(profile && featuredSharedList.profileId === profile.profileId)
              }
              onClick={() => handleUpvoteList(featuredSharedList)}
              className="px-3 py-1.5 rounded-xl bg-white text-blue-700 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-70 shrink-0 tabular-nums"
            >
              <ArrowBigUp className="w-3.5 h-3.5" />
              <span>{featuredSharedList.likes}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {featuredSharedList.trackIds.slice(0, 6).map((tid, idx) => {
              const t = trackMap.get(tid);
              if (!t) return null;
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onPlayTrackIndex(resolvePlayIndex(tid, t.index))}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-left text-xs cursor-pointer"
                >
                  <span className="truncate font-semibold">
                    #{idx + 1} {t.title}
                  </span>
                  <Play className="w-3 h-3 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'build' ? (
        <form
          onSubmit={handlePublish}
          className="rounded-[24px] bg-white border border-slate-200/80 p-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)] space-y-3.5"
        >
          {/* Title + 1 Publish Button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              maxLength={80}
              value={listTitle}
              onChange={(e) => setListTitle(e.target.value)}
              placeholder="Name your Top 10..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!profile || selectedIds.length === 0 || publishing}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>
                {!profile ? 'Set Profile First' : publishing ? 'Publishing...' : 'Publish (+140 Pts)'}
              </span>
            </button>
          </div>

          {publishedList && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2 text-xs text-emerald-900">
              <span className="font-bold truncate inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                Published &amp; link copied
              </span>
              <button
                type="button"
                onClick={() => onCopyShareUrl(publishedList.listId, publishedList.title)}
                className="text-emerald-700 hover:text-emerald-900 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                {copiedKey === `top10-${publishedList.listId}` ? 'Copied' : 'Copy Link'}
              </button>
            </div>
          )}

          {/* Compact Selected List */}
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/60 overflow-hidden">
            {selectedIds.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-500">
                Tap up to {QUICK_CHART_MAX} songs below or hit Publish right away.
              </div>
            ) : (
              selectedIds.map((tid, idx) => {
                const t = trackMap.get(tid);
                if (!t) return null;
                return (
                  <div
                    key={tid}
                    className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-white transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrackIndex(resolvePlayIndex(tid, t.index))}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="w-5 text-xs font-extrabold text-blue-600 tabular-nums shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="text-xs font-bold text-slate-900 truncate">{t.title}</span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => handleMoveUp(idx)}
                          aria-label="Move up"
                          className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-200/70 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleTrack(tid)}
                        aria-label="Remove track"
                        className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Fast Search + Compact Track Picker */}
          <div className="space-y-2 pt-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${allTracks.length} songs...`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="max-h-[200px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
              {filteredTracks.map((t) => {
                const inList = selectedIds.includes(t.id);
                const playIdx = resolvePlayIndex(t.id, t.index);
                return (
                  <div
                    key={t.id}
                    className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                      inList
                        ? 'bg-blue-50/70 border-blue-200'
                        : 'bg-slate-50/60 border-slate-200/70 hover:bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrackIndex(playIdx)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <Play className="w-3 h-3 text-blue-600 shrink-0" />
                      <span className="text-xs font-semibold text-slate-800 truncate">
                        {t.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!inList && selectedIds.length >= 10}
                      onClick={() => handleToggleTrack(t.id)}
                      aria-label={inList ? `Remove ${t.title}` : `Add ${t.title}`}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-40 ${
                        inList
                          ? 'bg-blue-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-400 hover:text-blue-600'
                      }`}
                    >
                      {inList ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </form>
      ) : (
        /* CLEAN COMMUNITY CHARTS VOTING FEED */
        <div className="space-y-2.5">
          {sortedCommunityLists.length === 0 ? (
            <div className="rounded-[22px] bg-white border border-slate-200/80 p-6 text-center text-xs text-slate-500">
              No Top 10 charts yet. Switch to Build to publish the first one.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {sortedCommunityLists.slice(0, 12).map((list, idx) => {
                const isLiked = likedListIds.includes(list.listId);
                const isOwn = Boolean(profile && list.profileId === profile.profileId);
                const isExpanded = expandedListIds.includes(list.listId);
                const tracksToShow = isExpanded ? list.trackIds : list.trackIds.slice(0, 3);
                return (
                  <div
                    key={list.listId}
                    className="rounded-[22px] bg-white border border-slate-200/80 p-3.5 shadow-[0_6px_20px_rgba(15,23,42,0.04)] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-blue-600 tabular-nums">
                            #{idx + 1}
                          </span>
                          <h4 className="text-sm font-extrabold text-slate-900 truncate">
                            {list.title}
                          </h4>
                        </div>
                        <div className="text-[13px] text-slate-500 truncate">
                          {list.authorName} · {list.authorHandle}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isLiked || isOwn || upvotingListId === list.listId}
                          onClick={() => handleUpvoteList(list)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-65 tabular-nums ${
                            isLiked
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-blue-600 hover:bg-blue-700 text-white'
                          }`}
                        >
                          <ArrowBigUp className="w-3.5 h-3.5" />
                          <span>{list.likes}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyShareUrl(list.listId, list.title)}
                          aria-label="Copy chart link"
                          className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                        >
                          {copiedKey === `top10-${list.listId}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Link2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      {tracksToShow.map((tid, tIdx) => {
                        const t = trackMap.get(tid);
                        return (
                          <button
                            key={tid}
                            type="button"
                            onClick={() => t && onPlayTrackIndex(resolvePlayIndex(tid, t.index))}
                            className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-left hover:bg-slate-50 cursor-pointer"
                          >
                            <span className="text-xs text-slate-700 truncate">
                              <span className="font-bold text-slate-400 mr-1.5 tabular-nums">
                                {tIdx + 1}.
                              </span>
                              {t ? t.title : tid}
                            </span>
                            {t && <Play className="w-3 h-3 text-blue-600 shrink-0" />}
                          </button>
                        );
                      })}
                      {list.trackIds.length > 3 && (
                        <button
                          type="button"
                          onClick={() => toggleExpanded(list.listId)}
                          className="text-[13px] font-bold text-blue-600 hover:text-blue-800 px-2 pt-0.5 cursor-pointer"
                        >
                          {isExpanded ? 'Show less' : `Show all ${list.trackIds.length}`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
