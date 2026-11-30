/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Calendar,
  Crown,
  Dumbbell,
  Film,
  Music2,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { ListenerProfile, ModalType, ProfileReview, UgcBooking } from '../types';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { computeProfileCoreMetrics } from '../utils/coreMetrics';
import { TONE_SWATCH_GRADIENTS } from './profileToneStyles';

export interface SiteSearchModalProps {
  open: boolean;
  tracks: SoundCloudTrackItem[];
  profiles?: ListenerProfile[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  onClose: () => void;
  onNavigateModal: (modal: ModalType) => void;
  onSelectProfile?: (profile: ListenerProfile) => void;
  onOpenBookingPreset: (preset: string) => void;
  onPlayTrackAndOpenIpod: (trackIndex: number) => void;
}

interface SearchEntry {
  id: string;
  category: 'Pages' | 'Booking' | 'Visuals' | 'Mixtapes' | 'Membership';
  title: string;
  subtitle: string;
  keywords: string;
  icon: React.ReactNode;
  action: () => void;
}

export function SiteSearchModal({
  open,
  tracks,
  profiles = [],
  profileReviews = [],
  ugcBookings = [],
  onClose,
  onNavigateModal,
  onSelectProfile,
  onOpenBookingPreset,
  onPlayTrackAndOpenIpod,
}: SiteSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const staticEntries = useMemo<SearchEntry[]>(
    () => [
      {
        id: 'page-music',
        category: 'Pages',
        title: 'Stream Music — Latest & All Songs',
        subtitle: 'Browse latest drops, 3D vinyl mixtape crate, and 100+ songs',
        keywords: 'music songs audio stream mixtapes latest ipod',
        icon: <Music2 className="w-4 h-4 text-[#0071E3]" />,
        action: () => {
          onClose();
          onNavigateModal('music');
        },
      },
      {
        id: 'page-events',
        category: 'Pages',
        title: 'Live Calendar · Events, Experiences & Past Livestreams',
        subtitle: 'Upcoming events, experiences, past livestreams & Tour Dates city/song/country requests',
        keywords: 'live calendar events experiences past livestreams twitch vod tour dates city song country',
        icon: <Calendar className="w-4 h-4 text-[#34C759]" />,
        action: () => {
          onClose();
          onNavigateModal('calendar');
        },
      },
      {
        id: 'page-visuals',
        category: 'Visuals',
        title: 'Photo & Visuals — Recent YouTube Videos & 3D Gallery',
        subtitle: 'Recent YouTube videos, photos, IRL streams, music videos, Health & Fitness & Fitcheck',
        keywords: 'photo visuals 3d carousel recent youtube videos irl stream music videos health fitness fitcheck instagram photos',
        icon: <Film className="w-4 h-4 text-[#AF52DE]" />,
        action: () => {
          onClose();
          onNavigateModal('Lookbook');
        },
      },
      {
        id: 'visual-health',
        category: 'Visuals',
        title: 'Health & Fitness Videos',
        subtitle: 'Training, wellness & conditioning videos inside Photo & Visuals',
        keywords: 'health fitness workout gym vids wellness training youtube',
        icon: <Dumbbell className="w-4 h-4 text-[#FF9500]" />,
        action: () => {
          onClose();
          onNavigateModal('Lookbook');
        },
      },
      {
        id: 'page-member',
        category: 'Membership',
        title: 'Member Sign Up — Courses, Music Videos & Exclusive IRL Vids',
        subtitle: 'Upgrade beyond Free Profile for courses, full music videos & exclusive IRL vault',
        keywords: 'member sign up membership courses music videos exclusive irl vids vault vip',
        icon: <Crown className="w-4 h-4 text-[#F59E0B]" />,
        action: () => {
          onClose();
          onNavigateModal('member');
        },
      },
      {
        id: 'page-bag',
        category: 'Pages',
        title: 'Merch · Dress-Up Studio',
        subtitle: 'Interactive 3D Order Rack, Dress-Up Fit Check, Digital Closet & capsule drops',
        keywords: 'shop merch store hoodies shirts drops dress up dressup closet avatar 3d rack fit check',
        icon: <ShoppingBag className="w-4 h-4 text-[#111318]" />,
        action: () => {
          onClose();
          onNavigateModal('shop');
        },
      },
      {
        id: 'page-club',
        category: 'Pages',
        title: 'The WClub Biggs · Free Profile & Top 10 Report Cards',
        subtitle: 'Build your Top 10, grade other fans with Report Cards, live chat & Top 100 leaderboard',
        keywords: 'free profile community club top 10 report card grade chat leaderboard forum',
        icon: <Users className="w-4 h-4 text-[#0071E3]" />,
        action: () => {
          onClose();
          onNavigateModal('club');
        },
      },
      {
        id: 'page-bio',
        category: 'Pages',
        title: 'Artist Bio & Press',
        subtitle: 'Nashville story, catalog milestones, social profiles & press',
        keywords: 'bio about artist nashville story press links',
        icon: <Sparkles className="w-4 h-4 text-[#6B7280]" />,
        action: () => {
          onClose();
          onNavigateModal('bio');
        },
      },
      // Unified Book Me categories
      ...[
        'Pop-Up Shops',
        'Meet & Greet',
        'Work Out With Me',
        'Consultations',
        'Endorsements',
        'Model',
        'Pay Me to Post',
        'Promo / Advertising',
        'Billboards',
        'Commercial',
        'Virtual Brand Ambassador',
        'IRL Brand Ambassador',
        'Co-Branded Merch / Capsule Partner',
        'Media / Radio / Label Partnership',
        'Equity / Joint Venture Partnership',
        'Brand Collabs',
        'Music Collabs',
        'Live Show / Club',
        'Festival / Concert',
        'Private Event / VIP',
      ].map((preset) => ({
        id: `book-${preset.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        category: 'Booking' as const,
        title: `Book Me — ${preset}`,
        subtitle: `Open direct booking inquiry for ${preset}`,
        keywords: `book booking hire inquiry ${preset.toLowerCase()}`,
        icon: <Briefcase className="w-4 h-4 text-[#0071E3]" />,
        action: () => {
          onClose();
          onOpenBookingPreset(preset);
        },
      })),
      // Mixtapes / Albums derived live from catalog
      ...Array.from(
        new Map(
          tracks
            .filter((t) => Boolean(t.album && t.album.trim()))
            .map((t) => [t.album!.trim().toLowerCase(), t])
        ).values()
      )
        .slice(0, 12)
        .map((tape) => ({
          id: `tape-${tape.id}`,
          category: 'Mixtapes' as const,
          title: tape.album!.trim(),
          subtitle: `${tape.artist || 'Thewclubbiggs'} · ${tape.genre || 'Album / Mixtape'}`,
          keywords: `mixtape album vinyl ${(tape.album || '').toLowerCase()} ${(tape.genre || '').toLowerCase()}`,
          icon: <Music2 className="w-4 h-4 text-[#111318]" />,
          action: () => {
            onClose();
            onNavigateModal('music');
          },
        })),
    ],
    [onClose, onNavigateModal, onOpenBookingPreset, tracks]
  );

  const normalizedQuery = query.trim().toLowerCase();
  const isHandleQuery = normalizedQuery.startsWith('@');
  const handleNeedle = normalizedQuery.replace(/^@+/, '');

  const matchedProfiles = useMemo(() => {
    if (profiles.length === 0) return [];
    if (!normalizedQuery) return [];
    if (isHandleQuery && !handleNeedle) {
      return profiles.slice(0, 8);
    }
    const needle = isHandleQuery ? handleNeedle : normalizedQuery;
    if (needle === 'handles' || needle === 'profiles') {
      return profiles.slice(0, 8);
    }
    return profiles
      .filter((member) => {
        const cleanHandle = (member.handle || '').toLowerCase().replace(/^@+/, '');
        const fullHandle = `@${cleanHandle}`;
        const displayName = (member.displayName || '').toLowerCase();
        const talent = `${member.primaryTalent || ''} ${member.secondaryTalent || ''} ${member.city || ''}`.toLowerCase();
        return (
          cleanHandle.includes(needle) ||
          fullHandle.includes(normalizedQuery) ||
          displayName.includes(needle) ||
          talent.includes(needle)
        );
      })
      .slice(0, 8);
  }, [profiles, normalizedQuery, isHandleQuery, handleNeedle]);

  const matchedStatic = useMemo(() => {
    if (isHandleQuery) return [];
    if (!normalizedQuery) return staticEntries.slice(0, 9);
    return staticEntries
      .filter(
        (item) =>
          item.title.toLowerCase().includes(normalizedQuery) ||
          item.subtitle.toLowerCase().includes(normalizedQuery) ||
          item.keywords.includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery)
      )
      .slice(0, 12);
  }, [isHandleQuery, normalizedQuery, staticEntries]);

  const matchedTracks = useMemo(() => {
    if (isHandleQuery) return [];
    const list = tracks.map((track, idx) => ({ track, idx }));
    if (!normalizedQuery) return list.slice(0, 6);
    return list
      .filter(
        ({ track, idx }) =>
          track.title.toLowerCase().includes(normalizedQuery) ||
          (track.artist || '').toLowerCase().includes(normalizedQuery) ||
          String(idx + 1) === normalizedQuery.replace(/^#/, '')
      )
      .slice(0, 10);
  }, [isHandleQuery, normalizedQuery, tracks]);

  if (!open) return null;

  return (
    <div
      data-no-scrub
      className="fixed inset-0 z-[120] bg-black/68 flex items-start justify-center pt-[8vh] sm:pt-[11vh] px-3 sm:px-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Website Search"
    >
      <div
        className="w-full max-w-[660px] rounded-[24px] bg-white text-[#111318] border border-black/15 shadow-[0_32px_90px_rgba(0,0,0,0.38)] overflow-hidden flex flex-col max-h-[78vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-black/10">
          <Search className="w-5 h-5 text-black shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search @handles, songs, Book Me, Live Calendar, Photo & Visuals, Merch..."
            className="flex-1 bg-transparent text-[15px] font-medium text-black placeholder:text-black/55 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] font-bold text-black/80 hover:text-black px-2 py-1 rounded-md bg-black/[0.07] cursor-pointer border-0"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close website search"
            className="h-9 px-3 rounded-full bg-[#111318] hover:bg-black text-white font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer border-0 shrink-0 active:scale-95 transition-transform"
          >
            <X className="w-3.5 h-3.5" strokeWidth={3} />
            <span>Close</span>
          </button>
        </div>

        {/* Quick Filter Chips */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#F8F9FB] border-b border-black/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { label: '@handles', value: '@' },
            { label: 'Music', value: 'Music' },
            { label: 'Live Calendar', value: 'Live Calendar' },
            { label: 'Photo & Visuals', value: 'Photo & Visuals' },
            { label: 'Book Me', value: 'Book Me' },
            { label: 'Merch', value: 'Merch' },
            { label: 'Member', value: 'Member' },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => setQuery(chip.value)}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-black/15 hover:border-black/40 text-[11px] font-bold text-black cursor-pointer transition-colors whitespace-nowrap"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 text-black">
          {/* Matching @Handles & User Profiles */}
          {matchedProfiles.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-black/65">
                  Profiles · @handles ({matchedProfiles.length})
                </span>
              </div>
              <div className="space-y-1">
                {matchedProfiles.map((member) => {
                  const formattedHandle = member.handle.startsWith('@')
                    ? member.handle
                    : `@${member.handle}`;
                  const stats = computeProfileCoreMetrics({
                    profile: member,
                    profileReviews,
                    bookings: ugcBookings,
                  });
                  return (
                    <button
                      key={member.profileId}
                      type="button"
                      onClick={() => {
                        onClose();
                        if (onSelectProfile) {
                          onSelectProfile(member);
                        } else {
                          onNavigateModal('talent');
                        }
                      }}
                      className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F1F3F6] transition-colors cursor-pointer border-0 bg-transparent text-black group"
                    >
                      <div
                        className="w-9 h-9 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-white text-xs font-black uppercase"
                        style={
                          member.avatarDataUrl
                            ? undefined
                            : {
                                background:
                                  TONE_SWATCH_GRADIENTS[member.avatarTone] ||
                                  TONE_SWATCH_GRADIENTS.navy,
                              }
                        }
                      >
                        {member.avatarDataUrl ? (
                          <img
                            src={member.avatarDataUrl}
                            alt={member.displayName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          member.displayName.slice(0, 2)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-bold text-black truncate">
                            {member.displayName}
                          </span>
                          <span className="text-[11.5px] font-mono font-bold text-[#0071E3] truncate">
                            {formattedHandle}
                          </span>
                        </div>
                        <div className="text-[11px] text-black/65 tabular-nums truncate">
                          {stats.ws} W&apos;s · {stats.points.toLocaleString()} Pts · {stats.score}/100 Score
                          {member.primaryTalent ? ` · ${member.primaryTalent}` : ''}
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-black/55 group-hover:text-black shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pages, Bookings & Features */}
          {matchedStatic.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-black/65">
                {normalizedQuery ? 'Sections & Booking' : 'Quick Jump'}
              </div>
              <div className="space-y-1">
                {matchedStatic.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={entry.action}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F1F3F6] transition-colors cursor-pointer border-0 bg-transparent text-black group"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#F2F4F7] group-hover:bg-white border border-black/10 flex items-center justify-center shrink-0">
                      {entry.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-bold text-black truncate">
                        {entry.title}
                      </div>
                      <div className="text-[11px] text-black/75 truncate">{entry.subtitle}</div>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-black/60 shrink-0 hidden sm:inline">
                      {entry.category}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-black/55 group-hover:text-black shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Matching Songs — 1-tap play brings up iPod */}
          {matchedTracks.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-black/65">
                  Songs · Play on iPod ({matchedTracks.length})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedTracks.map(({ track, idx }) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onPlayTrackAndOpenIpod(idx);
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F5F6F8] text-black hover:bg-[#111318] hover:text-white border border-black/10 transition-colors cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#0071E3] text-white flex items-center justify-center shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-bold truncate">{track.title}</div>
                      <div className="text-[10.5px] text-black/70 group-hover:text-white/75 truncate">
                        #{idx + 1} · {track.artist || 'Thewclubbiggs'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedProfiles.length === 0 && matchedStatic.length === 0 && matchedTracks.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-[14px] font-bold text-black">
                No results for &ldquo;{query}&rdquo;
              </p>
              <p className="text-[12px] text-black/70 mt-1">
                Try searching an @handle, song title, &ldquo;Book Me&rdquo;, &ldquo;Photo &amp; Visuals&rdquo;, &ldquo;Events&rdquo;, &ldquo;Member&rdquo;, or &ldquo;Merch&rdquo;.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
