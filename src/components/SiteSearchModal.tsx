/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  Crown,
  Dumbbell,
  Film,
  Gamepad2,
  Megaphone,
  Music2,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { ListenerProfile, ModalType, ProfileReview, UgcBooking } from '../types';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { WhoToFollowList } from './WhoToFollowList';
import { useModalA11y } from '../utils/useModalA11y';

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
  const surfaceRef = useModalA11y<HTMLDivElement>(open);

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
        id: 'page-house',
        category: 'Pages',
        title: 'Biggs 3D House & Nashville',
        subtitle: 'Walk the house, drive Nashville, garage, man cave TV & museum',
        keywords: 'house 3d room villa nashville drive car garage man cave museum home tour',
        icon: <Building2 className="w-4 h-4 text-[#0D9488]" />,
        action: () => {
          onClose();
          onNavigateModal('room');
        },
      },
      {
        id: 'page-games',
        category: 'Pages',
        title: 'Games & Quests — Star Struck, Iron Meridian, Trivia',
        subtitle: 'Play Star Struck and Iron Meridian, tasks, quests, trivia & Top 10',
        keywords: 'games quests play star struck iron meridian trivia tasks points dress up game',
        icon: <Gamepad2 className="w-4 h-4 text-[#B45309]" />,
        action: () => {
          onClose();
          onNavigateModal('games');
        },
      },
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
        id: 'page-iron-meridian',
        category: 'Pages',
        title: 'Iron Meridian',
        subtitle: 'Play in Games & Quests — starts muted, tap Sound to turn it on',
        keywords: 'iron meridian game play shooter',
        icon: <Swords className="w-4 h-4 text-[#6D28D9]" />,
        action: () => {
          onClose();
          onNavigateModal('games');
        },
      },
      {
        id: 'page-advertise',
        category: 'Booking',
        title: 'Advertise with Biggs — Ads, Sponsors & Billboards',
        subtitle: 'Site sponsor frame, radio ads, billboards & promo pricing in Book Me',
        keywords: 'advertise advertising ad ads sponsor sponsorship billboard promo promote brand radio ad slot',
        icon: <Megaphone className="w-4 h-4 text-[#D97706]" />,
        action: () => {
          onClose();
          onOpenBookingPreset('Promo / Advertising');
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
        'Concert / Show',
        'Special Occasion',
        'Pop-Up Shops',
        'Meet & Greet',
        'Work Out With Me',
        'Consultations',
        'Endorsements',
        'Model',
        'Pay Me to Post',
        'Pay Me to Tweet',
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
  const isHandleQuery =
    normalizedQuery.startsWith('@') ||
    normalizedQuery === 'who to follow' ||
    normalizedQuery === 'follow' ||
    normalizedQuery === 'handles' ||
    normalizedQuery === 'profiles';
  const handleNeedle = normalizedQuery.replace(/^@+/, '');

  const matchedProfiles = useMemo(() => {
    if (profiles.length === 0) return [];
    if (!normalizedQuery) return profiles.slice(0, 6);
    if (
      (normalizedQuery.startsWith('@') && !handleNeedle) ||
      handleNeedle === 'handles' ||
      handleNeedle === 'profiles' ||
      handleNeedle === 'who to follow' ||
      handleNeedle === 'follow'
    ) {
      return profiles.slice(0, 25);
    }
    const needle = normalizedQuery.startsWith('@') ? handleNeedle : normalizedQuery;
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
      .slice(0, 25);
  }, [profiles, normalizedQuery, handleNeedle]);

  const matchedStatic = useMemo(() => {
    if (isHandleQuery) return [];
    if (!normalizedQuery) return staticEntries.slice(0, 6);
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
        ref={surfaceRef}
        tabIndex={-1}
        className="w-full max-w-[660px] rounded-2xl bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] shadow-[6px_6px_0_#1E1B18] overflow-hidden flex flex-col max-h-[78vh] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-3.5 bg-[#FAF3E1] border-b-2 border-[#1E1B18]/15">
          <Search className="w-5 h-5 text-[#1B1815] shrink-0" />
          <input
            ref={inputRef}
            data-autofocus
            aria-label="Search the site"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search house, games, advertise, @handles, songs, Book Me, Merch..."
            className="flex-1 min-w-0 min-h-[44px] bg-transparent text-base font-bold text-[#1B1815] placeholder:text-[#5D564E] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="min-h-[44px] text-[12px] font-extrabold text-[#1B1815] px-3 py-1 rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] cursor-pointer active:translate-y-[1px] transition-all"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close website search"
            className="min-h-[44px] min-w-[44px] px-3 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 active:translate-y-[1px] transition-all"
          >
            <X className="w-3.5 h-3.5" strokeWidth={3} />
            <span>Close</span>
          </button>
        </div>

        {/* Quick Filter Chips */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#FFFDF7] border-b-2 border-[#1E1B18]/15 flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Who to Follow', value: 'Who to Follow' },
            { label: '@handles', value: '@' },
            { label: 'Music', value: 'Music' },
            { label: 'Live Calendar', value: 'Live Calendar' },
            { label: 'Photo & Visuals', value: 'Photo & Visuals' },
            { label: 'Book Me', value: 'Book Me' },
            { label: 'Merch', value: 'Merch' },
            { label: '3D House', value: '3D House' },
            { label: 'Games', value: 'Games' },
            { label: 'Advertise', value: 'Advertise' },
            { label: 'Member', value: 'Member' },
          ].map((chip, idx) => {
            const hoverBg =
              idx % 3 === 0
                ? 'hover:bg-[#FFD23F]'
                : idx % 3 === 1
                ? 'hover:bg-[#5EA2FF]'
                : 'hover:bg-[#34C786]';
            const isSelected = query.trim().toLowerCase() === chip.value.toLowerCase();
            const activeBg =
              idx % 3 === 0
                ? 'bg-[#FFD23F] text-[#1B1815]'
                : idx % 3 === 1
                ? 'bg-[#5EA2FF] text-[#14171F]'
                : 'bg-[#34C786] text-[#151916]';
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => setQuery(chip.value)}
                className={`shrink-0 min-h-[44px] px-3 py-1 rounded-[10px] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[12px] font-extrabold cursor-pointer active:translate-y-[1px] transition-all whitespace-nowrap ${
                  isSelected ? activeBg : `bg-[#FAF3E1] text-[#1B1815] ${hoverBg}`
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 bg-[#FFFDF7] text-[#1B1815]">
          {/* Matching @Handles & Who to Follow Directory */}
          {matchedProfiles.length > 0 && (
            <WhoToFollowList
              profiles={matchedProfiles}
              profileReviews={profileReviews}
              ugcBookings={ugcBookings}
              title={
                isHandleQuery || !normalizedQuery
                  ? 'Who to Follow'
                  : `Handles & Creators (${matchedProfiles.length})`
              }
              maxItems={isHandleQuery ? 25 : 8}
              onSelectProfile={(member) => {
                onClose();
                if (onSelectProfile) {
                  onSelectProfile(member);
                } else {
                  onNavigateModal('talent');
                }
              }}
            />
          )}

          {/* Pages, Bookings & Features */}
          {matchedStatic.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-[#5D564E]">
                {normalizedQuery ? 'Sections & Booking' : 'Quick Jump'}
              </div>
              <div className="space-y-1.5">
                {matchedStatic.map((entry, idx) => {
                  const badgeBg =
                    idx % 3 === 0
                      ? 'bg-[#FFD23F] text-[#1B1815]'
                      : idx % 3 === 1
                      ? 'bg-[#5EA2FF] text-[#14171F]'
                      : 'bg-[#34C786] text-[#151916]';
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={entry.action}
                      className="w-full min-h-[44px] text-left flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#FAF3E1] hover:bg-[#FFD23F]/45 border-2 border-[#1E1B18]/20 hover:border-[#1E1B18] transition-all cursor-pointer text-[#1B1815] group"
                    >
                      <div className="w-9 h-9 rounded-[10px] bg-[#FFFDF7] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-center justify-center shrink-0">
                        {entry.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-extrabold text-[#1B1815] truncate">
                          {entry.title}
                        </div>
                        <div className="text-[12px] font-medium text-[#5D564E] truncate">{entry.subtitle}</div>
                      </div>
                      <span className={`text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border border-[#1E1B18] shrink-0 hidden sm:inline ${badgeBg}`}>
                        {entry.category}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#5D564E] group-hover:text-[#1B1815] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Matching Songs — 1-tap play brings up iPod */}
          {matchedTracks.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-[0.14em] text-[#5D564E]">
                  Songs · Play in Music ({matchedTracks.length})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchedTracks.map(({ track, idx }) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onPlayTrackAndOpenIpod(idx);
                    }}
                    className="w-full min-h-[44px] text-left flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#FAF3E1] text-[#1B1815] hover:bg-[#5EA2FF] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] active:translate-y-[1px] transition-all cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#34C786] border border-[#1E1B18] text-[#151916] flex items-center justify-center shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-extrabold truncate">{track.title}</div>
                      <div className="text-[12px] font-semibold text-[#5D564E] group-hover:text-[#14171F] truncate">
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
              <p className="text-[14px] font-extrabold text-[#1B1815]">
                No results for &ldquo;{query}&rdquo;
              </p>
              <p className="text-[12px] font-semibold text-[#5D564E] mt-1">
                Try searching an @handle, song title, &ldquo;3D House&rdquo;, &ldquo;Games&rdquo;, &ldquo;Advertise&rdquo;, &ldquo;Book Me&rdquo;, or &ldquo;Merch&rdquo;.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
