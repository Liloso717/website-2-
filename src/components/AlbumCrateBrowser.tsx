/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Layers,
  LayoutGrid,
  Pause,
  Play,
  Shuffle,
  Volume2,
} from 'lucide-react';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';

export interface AlbumCollection {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  tracks: Array<{ track: SoundCloudTrackItem; catalogIndex: number }>;
  totalPlays: number;
  sourceLabel: string;
  releaseYear?: string;
  spineBg: string;
  spineText: string;
}

const SPINE_PALETTES = [
  { bg: '#1F1A17', text: '#FAF7F0' },
  { bg: '#C9201C', text: '#FFFFFF' },
  { bg: '#9CB8C9', text: '#0F172A' },
  { bg: '#141519', text: '#F8FAFC' },
  { bg: '#EFE6D8', text: '#181410' },
  { bg: '#262C42', text: '#F1F5F9' },
  { bg: '#F28522', text: '#1A1108' },
  { bg: '#0E5E5A', text: '#F0FDFA' },
  { bg: '#5B341C', text: '#FDF4E7' },
  { bg: '#D4A84B', text: '#1A1305' },
  { bg: '#2B3E78', text: '#EFF6FF' },
  { bg: '#7A1F3D', text: '#FDF2F8' },
];

type AlbumSortMode = 'featured' | 'az' | 'tracks' | 'plays';
type AlbumViewMode = 'crate' | 'shelf';

function deriveAlbumMeta(track: SoundCloudTrackItem): {
  key: string;
  title: string;
  artist: string;
  sourceLabel: string;
} {
  if (track.album && track.album.trim()) {
    return {
      key: `alb:${track.album.trim().toLowerCase()}`,
      title: track.album.trim(),
      artist: track.artist || 'Mrbiggs717o',
      sourceLabel: track.source === 'apple_music' ? 'Mixtape' : 'Studio Mixtape',
    };
  }

  const artistLower = (track.artist || '').toLowerCase();
  const genreLower = (track.genre || '').toLowerCase();

  if (artistLower === '00' || track.artistHandle.toLowerCase().includes('liloso')) {
    return {
      key: 'sc:just-heat',
      title: 'Just Heat',
      artist: '00 · liloso',
      sourceLabel: 'Mixtape',
    };
  }
  if (genreLower.includes('pop') || genreLower.includes('r&b')) {
    return {
      key: 'sc:late-night-pop',
      title: 'Late Night Pop & Melodic',
      artist: 'Mrbiggs717o',
      sourceLabel: 'Collection',
    };
  }
  if (track.plays >= 260) {
    return {
      key: 'sc:greatest-hits',
      title: 'Mrbiggs717o · Greatest Hits',
      artist: 'Mrbiggs717o',
      sourceLabel: 'Greatest Hits',
    };
  }
  return {
    key: 'sc:nashville-vault',
    title: 'Nashville Studio Vault',
    artist: track.artist || 'Mrbiggs717o',
    sourceLabel: 'Studio Tape',
  };
}

interface AlbumCrateBrowserProps {
  allCatalog: SoundCloudTrackItem[];
  currentTrackIndex: number;
  isPlaying: boolean;
  savedTrackIds: string[];
  searchQuery?: string;
  theme?: 'dark' | 'light';
  onSelectTrack: (index: number, shouldAutoPlay?: boolean) => void;
  onTogglePlayMusic: (e?: React.MouseEvent | React.TouchEvent) => void;
  onToggleSaveTrack: (trackId: string, e?: React.MouseEvent) => void;
}

export function AlbumCrateBrowser({
  allCatalog,
  currentTrackIndex,
  isPlaying,
  savedTrackIds,
  searchQuery = '',
  theme = 'dark',
  onSelectTrack,
  onTogglePlayMusic,
  onToggleSaveTrack,
}: AlbumCrateBrowserProps) {
  const isLight = theme === 'light';
  const [viewMode, setViewMode] = useState<AlbumViewMode>('crate');
  const [sortMode, setSortMode] = useState<AlbumSortMode>('featured');
  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  const touchStartYRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const albums = useMemo<AlbumCollection[]>(() => {
    const map = new Map<string, AlbumCollection>();

    allCatalog.forEach((track, catalogIndex) => {
      const meta = deriveAlbumMeta(track);
      const existing = map.get(meta.key);
      if (existing) {
        existing.tracks.push({ track, catalogIndex });
        existing.totalPlays += track.plays || 0;
        if (!existing.artwork && track.artwork) {
          existing.artwork = track.artwork;
        }
      } else {
        const palette = SPINE_PALETTES[map.size % SPINE_PALETTES.length];
        map.set(meta.key, {
          id: meta.key,
          title: meta.title,
          artist: meta.artist,
          artwork: track.artwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg',
          tracks: [{ track, catalogIndex }],
          totalPlays: track.plays || 0,
          sourceLabel: meta.sourceLabel,
          releaseYear: track.releaseDate ? track.releaseDate.slice(0, 4) : undefined,
          spineBg: palette.bg,
          spineText: palette.text,
        });
      }
    });

    const list = Array.from(map.values());
    if (sortMode === 'az') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === 'tracks') {
      list.sort((a, b) => b.tracks.length - a.tracks.length);
    } else if (sortMode === 'plays') {
      list.sort((a, b) => b.totalPlays - a.totalPlays);
    } else {
      // Featured: richest albums with >=2 tracks first, then singles
      list.sort((a, b) => {
        const scoreA = (a.tracks.length > 1 ? 1000 : 0) + a.tracks.length * 10 + a.totalPlays * 0.01;
        const scoreB = (b.tracks.length > 1 ? 1000 : 0) + b.tracks.length * 10 + b.totalPlays * 0.01;
        return scoreB - scoreA;
      });
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (alb) =>
        alb.title.toLowerCase().includes(q) ||
        alb.artist.toLowerCase().includes(q) ||
        alb.tracks.some((t) => t.track.title.toLowerCase().includes(q))
    );
  }, [allCatalog, sortMode, searchQuery]);

  const safeFocusedIndex = albums.length > 0 ? Math.min(focusedIndex, albums.length - 1) : 0;
  const activeAlbum = albums[safeFocusedIndex] || null;

  const stepAlbum = (delta: number) => {
    if (albums.length === 0) return;
    setFocusedIndex((prev) => (prev + delta + albums.length) % albums.length);
  };

  const handleCrateWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const now = Date.now();
    if (now - wheelLockRef.current < 85) return;
    if (Math.abs(e.deltaY) < 10) return;
    e.preventDefault();
    wheelLockRef.current = now;
    stepAlbum(e.deltaY > 0 ? 1 : -1);
  };

  const handleCrateTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handleCrateTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const diff = touchStartYRef.current - endY;
    touchStartYRef.current = null;
    if (Math.abs(diff) > 22) {
      stepAlbum(diff > 0 ? 1 : -1);
    }
  };

  const handlePlayAlbum = (album: AlbumCollection, shuffle = false) => {
    if (album.tracks.length === 0) return;
    const chosen = shuffle
      ? album.tracks[Math.floor(Math.random() * album.tracks.length)]
      : album.tracks[0];
    onSelectTrack(chosen.catalogIndex, true);
  };

  // Chunk albums into shelf rows of 3 for the Wooden Vinyl Shelf view
  const shelfRows = useMemo(() => {
    const rows: AlbumCollection[][] = [];
    for (let i = 0; i < albums.length; i += 3) {
      rows.push(albums.slice(i, i + 3));
    }
    return rows;
  }, [albums]);

  // Visible slice for the 3D Crate Stack around safeFocusedIndex (-3 to +3)
  const crateSlots = useMemo(() => {
    if (albums.length === 0) return [];
    const offsets = [-3, -2, -1, 0, 1, 2, 3];
    const items: Array<{ album: AlbumCollection; index: number; offset: number }> = [];
    for (const offset of offsets) {
      const idx = safeFocusedIndex + offset;
      if (idx >= 0 && idx < albums.length) {
        items.push({ album: albums[idx], index: idx, offset });
      }
    }
    return items;
  }, [albums, safeFocusedIndex]);

  return (
    <div className="space-y-4">
      {/* TOP BAR: VIEW SWITCHER (3D CRATE vs VINYL SHELF) + SORT + SEARCH */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* 2-Way Segmented Switcher */}
          <div
            className={`inline-flex items-center p-1 rounded-full ${
              isLight ? 'bg-white/60 border border-white/95 shadow-sm' : 'bg-black/65 border border-white/15'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('crate')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border-0 transition-all ${
                viewMode === 'crate'
                  ? isLight
                    ? 'crystal-btn-orange'
                    : 'bg-[#FAF7F0] text-[#141413] shadow'
                  : isLight
                  ? 'bg-transparent text-slate-600 hover:text-slate-900'
                  : 'bg-transparent text-white/75 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={2.3} />
              <span>3D Crate</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('shelf')}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border-0 transition-all ${
                viewMode === 'shelf'
                  ? isLight
                    ? 'crystal-btn-orange'
                    : 'bg-[#FAF7F0] text-[#141413] shadow'
                  : isLight
                  ? 'bg-transparent text-slate-600 hover:text-slate-900'
                  : 'bg-transparent text-white/75 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" strokeWidth={2.3} />
              <span>Vinyl Shelf</span>
            </button>
          </div>

          {/* Sort Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'featured', label: 'Featured' },
                { id: 'az', label: 'A–Z' },
                { id: 'tracks', label: 'Tracks' },
                { id: 'plays', label: 'Top' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSortMode(s.id);
                  setFocusedIndex(0);
                }}
                className={`h-8 px-3 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  sortMode === s.id
                    ? isLight
                      ? 'crystal-btn-blue'
                      : 'bg-[#EE6B20] border border-[#FDBA74]/60 text-white'
                    : isLight
                    ? 'crystal-btn-glass'
                    : 'bg-white/8 border border-white/12 text-white/70 hover:text-white hover:bg-white/15'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {albums.length === 0 ? (
        <div
          className={`rounded-2xl p-10 text-center text-sm ${
            isLight
              ? 'crystal-card text-slate-500'
              : 'border border-white/12 bg-black/50 text-white/65'
          }`}
        >
          No mixtapes match &ldquo;{searchQuery.trim()}&rdquo;.
        </div>
      ) : viewMode === 'crate' ? (
        /* ==============================================================
           VIEW 1: 3D STACKED ALBUM SPINE FLIPPER (IMAGE 1 STYLE)
           ============================================================== */
        <div
          onWheel={handleCrateWheel}
          onTouchStart={handleCrateTouchStart}
          onTouchEnd={handleCrateTouchEnd}
          className="relative rounded-3xl overflow-hidden border border-white/15 bg-gradient-to-b from-[#DCE3EC] via-[#E9EEF4] to-[#CFD8E4] px-4 py-5 select-none shadow-[inset_0_2px_20px_rgba(255,255,255,0.65)]"
        >
          {/* Subtle top/bottom ambient studio vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#C7D2E0]/85 to-transparent z-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#C7D2E0]/85 to-transparent z-20"
          />

          {/* Top Floating Mixtape Counter & Flip Controls */}
          <div className="relative z-30 flex items-center justify-between mb-1">
            <span className="px-2.5 py-1 rounded-full bg-white/80 backdrop-blur-sm border border-black/10 text-[11px] font-mono font-bold text-[#1E293B] tabular-nums shadow-sm">
              {safeFocusedIndex + 1} / {albums.length} Mixtapes
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepAlbum(-1)}
                aria-label="Previous mixtape in crate"
                className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-black/10 text-[#0F172A] flex items-center justify-center shadow-sm cursor-pointer active:scale-95 transition-transform"
              >
                <ChevronUp className="w-4 h-4" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => stepAlbum(1)}
                aria-label="Next mixtape in crate"
                className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-black/10 text-[#0F172A] flex items-center justify-center shadow-sm cursor-pointer active:scale-95 transition-transform"
              >
                <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </div>
          </div>

          {/* 3D Perspective Vinyl Crate Stage */}
          <div
            className="relative h-[400px] sm:h-[440px] w-full flex items-center justify-center overflow-hidden"
            style={{ perspective: '950px' }}
          >
            {/* Soft Studio Gallery Spotlight Behind Focused Vinyl */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(240px circle at 50% 48%, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.16) 52%, transparent 76%)',
              }}
            />
            {crateSlots.map(({ album, index, offset }) => {
              const isCenter = offset === 0;
              const isAlbumPlaying =
                isPlaying && album.tracks.some((t) => t.catalogIndex === currentTrackIndex);

              // Geometric stack positioning for stacked 3D vinyl records
              const translateY =
                offset === 0
                  ? 0
                  : offset < 0
                  ? -96 - (Math.abs(offset) - 1) * 52
                  : 96 + (offset - 1) * 52;
              const rotateX = isCenter ? 0 : offset < 0 ? -56 : 56;
              const scale = isCenter ? 1 : Math.max(0.82, 0.94 - Math.abs(offset) * 0.045);
              const opacity = Math.abs(offset) >= 3 ? 0.65 : 1;
              const zIndex = 20 - Math.abs(offset);

              return (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => {
                    if (isCenter) {
                      handlePlayAlbum(album);
                    } else {
                      setFocusedIndex(index);
                    }
                  }}
                  style={{
                    zIndex,
                    opacity,
                    transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
                    transition: 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 240ms ease',
                    willChange: 'transform, opacity',
                  }}
                  className="absolute w-[92%] max-w-[348px] cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-[#EE6B20] group"
                >
                  {isCenter ? (
                    /* CENTER FOCUSED VINYL: Square 12" Cover Sleeve + Peeking Grooved Picture-Label Vinyl Record */
                    <div className="flex flex-col items-center">
                      <div className="relative flex items-center justify-start w-[238px] sm:w-[274px] h-[160px] sm:h-[182px]">
                        {/* Peeking Glossy 12" Grooved Vinyl Disc with Artwork Picture Label */}
                        <div
                          aria-hidden="true"
                          className={`absolute right-0 top-1/2 -translate-y-1/2 w-[148px] h-[148px] sm:w-[170px] sm:h-[170px] rounded-full shadow-[0_16px_34px_rgba(15,23,42,0.52)] border border-black/80 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center justify-center overflow-hidden ${
                            isAlbumPlaying ? 'translate-x-2.5' : 'group-hover:translate-x-2.5'
                          }`}
                          style={{
                            backgroundColor: '#0E0F12',
                            backgroundImage:
                              'repeating-radial-gradient(circle at center, #0E0F12 0px, #0E0F12 2.2px, #23252C 3px, #111216 4.2px)',
                          }}
                        >
                          {/* Specular Vinyl Groove Light Sheen */}
                          <div
                            className="absolute inset-0 rounded-full pointer-events-none opacity-45"
                            style={{
                              background:
                                'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.28) 28deg, transparent 62deg, transparent 180deg, rgba(255,255,255,0.22) 210deg, transparent 248deg)',
                            }}
                          />
                          {/* Inner Grooved Run-Out Ring + Center Picture Disc Label */}
                          <div
                            className={`relative w-[44%] h-[44%] rounded-full overflow-hidden ring-2 ring-black/75 shadow-[inset_0_0_6px_rgba(0,0,0,0.6)] flex items-center justify-center ${
                              isAlbumPlaying ? 'animate-spin-vinyl' : ''
                            }`}
                            style={{ backgroundColor: album.spineBg }}
                          >
                            <img
                              src={album.artwork}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                            {/* Center Spindle Hole */}
                            <span className="absolute w-2.5 h-2.5 rounded-full bg-[#DCE3EC] ring-[1.5px] ring-black/80 shadow-inner" />
                          </div>
                        </div>

                        {/* Square 12" Vinyl Record Jacket / Sleeve */}
                        <div className="relative z-10 w-[160px] h-[160px] sm:w-[182px] sm:h-[182px] rounded-[5px] overflow-hidden bg-[#16161A] shadow-[0_18px_36px_rgba(15,23,42,0.42),6px_0_14px_rgba(0,0,0,0.34)] border border-black/25">
                          <img
                            src={album.artwork}
                            alt={album.title}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                          {/* Subtle Cardboard Sleeve Spine Seam + Paper Sheen */}
                          <div
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 w-[6px] bg-gradient-to-r from-black/45 via-white/18 to-transparent pointer-events-none"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-white/14 pointer-events-none"
                          />
                          <div className="absolute top-2 left-2.5 px-2 py-0.5 rounded-full bg-black/72 text-[10px] font-mono font-bold text-white tabular-nums">
                            {album.tracks.length} {album.tracks.length === 1 ? 'Track' : 'Tracks'}
                          </div>
                          <div className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#EE6B20] text-white shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                            {isAlbumPlaying ? (
                              <Volume2 className="w-4 h-4" strokeWidth={2.5} />
                            ) : (
                              <Play className="w-4 h-4 ml-0.5 fill-white" strokeWidth={2.2} />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Crisp Vinyl Spine Label Strip Beneath Focused Record */}
                      <div
                        className="mt-2 w-[92%] max-w-[300px] px-3 py-1.5 rounded-md flex items-center justify-between gap-2 text-left shadow-md border border-black/15"
                        style={{
                          backgroundColor: album.spineBg,
                          color: album.spineText,
                        }}
                      >
                        <div className="min-w-0 truncate text-xs sm:text-[13px]">
                          <span className="font-extrabold">{album.title}</span>{' '}
                          <span className="opacity-75 font-medium">{album.artist}</span>
                        </div>
                        <span className="text-[10px] font-mono uppercase opacity-75 shrink-0">
                          {album.sourceLabel}
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* TILTED 3D VINYL SLEEVE + PEEKING VINYL EDGE + SPINE */
                    <div className="flex flex-col items-center">
                      {/* Above-center records show spine on TOP and jacket angling down; below-center show jacket angling up and spine on BOTTOM */}
                      {offset < 0 && (
                        <div
                          className="w-full h-[22px] px-3 flex items-center justify-center rounded-t-[3px] shadow-md z-10"
                          style={{
                            backgroundColor: album.spineBg,
                            color: album.spineText,
                          }}
                        >
                          <span className="text-[11px] truncate">
                            <strong className="font-bold">{album.title}</strong>{' '}
                            <span className="opacity-80 font-normal">{album.artist}</span>
                          </span>
                        </div>
                      )}

                      <div
                        className="relative w-[92%] h-[68px] flex items-center justify-center"
                        style={{
                          transform: `rotateX(${rotateX}deg)`,
                          transformOrigin: offset < 0 ? 'top center' : 'bottom center',
                        }}
                      >
                        {/* Subtle Peeking Vinyl Wax Rim on Right Side of Stacked Jacket */}
                        <div
                          aria-hidden="true"
                          className="absolute right-0.5 top-1/2 -translate-y-1/2 w-[56px] h-[56px] rounded-full border border-black/70 shadow-md"
                          style={{
                            backgroundColor: '#101115',
                            backgroundImage:
                              'repeating-radial-gradient(circle at center, #101115 0px, #101115 2px, #25272F 3px, #101115 4px)',
                          }}
                        />
                        <div className="relative z-10 w-[86%] h-full mr-5 overflow-hidden rounded-[2px] shadow-[0_10px_24px_rgba(15,23,42,0.28)] border border-black/20">
                          <img
                            src={album.artwork}
                            alt={album.title}
                            className="w-full h-full object-cover"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35"
                          />
                        </div>
                      </div>

                      {offset > 0 && (
                        <div
                          className="w-full h-[22px] px-3 flex items-center justify-center rounded-b-[3px] shadow-md z-10"
                          style={{
                            backgroundColor: album.spineBg,
                            color: album.spineText,
                          }}
                        >
                          <span className="text-[11px] truncate">
                            <strong className="font-bold">{album.title}</strong>{' '}
                            <span className="opacity-80 font-normal">{album.artist}</span>
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative z-30 text-center text-[10.5px] font-mono text-[#334155]/85 mt-1">
            Scroll, swipe, or tap any vinyl sleeve to flip through the crate
          </div>
        </div>
      ) : (
        /* ==============================================================
           VIEW 2: WARM WOODEN VINYL RECORD SHELVES (IMAGE 2 TOP STYLE)
           ============================================================== */
        <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-[#2B231E] via-[#211A16] to-[#17120F] p-4 sm:p-5 space-y-6 max-h-[450px] overflow-y-auto">
          {shelfRows.map((row, rowIdx) => (
            <div key={`shelf-${rowIdx}`} className="relative">
              {/* Row of up to 3 Vinyl Sleeves with Peeking Black Vinyl Disc */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 px-2 sm:px-4 items-end">
                {row.map((album) => {
                  const globalIdx = albums.findIndex((a) => a.id === album.id);
                  const isSelected = globalIdx === safeFocusedIndex;
                  const isAlbumPlaying =
                    isPlaying && album.tracks.some((t) => t.catalogIndex === currentTrackIndex);

                  return (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => {
                        setFocusedIndex(globalIdx);
                        if (isSelected) {
                          handlePlayAlbum(album);
                        }
                      }}
                      className="group relative text-left bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F7DF94]"
                      title={`${album.title} · ${album.tracks.length} tracks`}
                    >
                      <div className="relative pr-5 pt-1">
                        {/* Peeking Glossy Black Vinyl Disc */}
                        <div
                          aria-hidden="true"
                          className={`absolute right-0.5 top-1/2 -translate-y-1/2 w-[78%] aspect-square rounded-full bg-[#111215] border border-white/15 shadow-[0_6px_16px_rgba(0,0,0,0.65)] transition-transform duration-300 flex items-center justify-center ${
                            isSelected || isAlbumPlaying
                              ? 'translate-x-1.5'
                              : 'group-hover:translate-x-1.5'
                          }`}
                          style={{
                            backgroundImage:
                              'repeating-radial-gradient(circle at center, #121316 0px, #121316 2px, #24262C 3px, #121316 4px)',
                          }}
                        >
                          <span
                            className={`relative w-[38%] h-[38%] rounded-full border border-black/60 overflow-hidden flex items-center justify-center ${
                              isAlbumPlaying ? 'animate-spin-vinyl' : ''
                            }`}
                            style={{ backgroundColor: album.spineBg }}
                          >
                            <img
                              src={album.artwork}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute w-1.5 h-1.5 rounded-full bg-[#111215] ring-1 ring-white/40" />
                          </span>
                        </div>

                        {/* Square Vinyl Record Sleeve */}
                        <div
                          className={`relative z-10 w-full aspect-square rounded-[3px] overflow-hidden bg-[#18181B] shadow-[0_8px_20px_rgba(0,0,0,0.6)] transition-all duration-200 ${
                            isSelected
                              ? 'ring-2 ring-[#F7DF94] -translate-y-1'
                              : 'ring-1 ring-white/15 group-hover:-translate-y-1'
                          }`}
                        >
                          <img
                            src={album.artwork}
                            alt={album.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2">
                            <div className="text-[11px] font-bold text-white truncate leading-tight">
                              {album.title}
                            </div>
                            <div className="text-[9.5px] font-mono text-white/75 truncate tabular-nums">
                              {album.tracks.length} {album.tracks.length === 1 ? 'track' : 'tracks'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 3D Beveled Warm Wooden Shelf Plank */}
              <div
                aria-hidden="true"
                className="relative z-20 mt-0.5 h-[14px] w-full rounded-[3px]"
                style={{
                  background:
                    'linear-gradient(180deg, #C79667 0%, #A97546 38%, #7C4F28 75%, #5C381B 100%)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,235,205,0.48), 0 8px 18px rgba(0,0,0,0.62)',
                }}
              />
            </div>
          ))}
        </div>
      )}

      {/* SELECTED ALBUM DETAILS + PLAYABLE TRACKLIST */}
      {activeAlbum && (
        <div
          className={`rounded-[24px] overflow-hidden ${
            isLight ? 'crystal-card' : 'border border-white/15 bg-black/62'
          }`}
        >
          <div
            className={`p-3.5 sm:p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isLight ? 'border-slate-900/[0.07]' : 'bg-white/[0.04] border-white/10'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-16 h-12 shrink-0 flex items-center">
                <div
                  aria-hidden="true"
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full border border-white/15 shadow-md flex items-center justify-center overflow-hidden"
                  style={{
                    backgroundColor: '#0E0F12',
                    backgroundImage:
                      'repeating-radial-gradient(circle at center, #0E0F12 0px, #0E0F12 1.8px, #24262D 2.6px, #111216 3.5px)',
                  }}
                >
                  <span
                    className={`relative w-[44%] h-[44%] rounded-full overflow-hidden flex items-center justify-center ${
                      isPlaying &&
                      activeAlbum.tracks.some((t) => t.catalogIndex === currentTrackIndex)
                        ? 'animate-spin-vinyl'
                        : ''
                    }`}
                  >
                    <img src={activeAlbum.artwork} alt="" className="w-full h-full object-cover" />
                    <span className="absolute w-1.5 h-1.5 rounded-full bg-[#111215]" />
                  </span>
                </div>
                <img
                  src={activeAlbum.artwork}
                  alt={activeAlbum.title}
                  className="relative z-10 w-12 h-12 rounded-[6px] object-cover border border-white/70 shrink-0 shadow-[4px_0_10px_rgba(0,0,0,0.3)]"
                />
              </div>
              <div className="min-w-0">
                <div
                  className={`text-[11px] font-medium tabular-nums ${
                    isLight ? 'text-[#E8531E]' : 'font-mono uppercase tracking-wider text-[#FF9C59] font-bold'
                  }`}
                >
                  {activeAlbum.sourceLabel} · {activeAlbum.tracks.length}{' '}
                  {activeAlbum.tracks.length === 1 ? 'Track' : 'Tracks'}
                  {activeAlbum.releaseYear ? ` · ${activeAlbum.releaseYear}` : ''}
                </div>
                <h3
                  className={`text-sm sm:text-base font-semibold truncate ${
                    isLight ? 'text-[#141B27]' : 'text-white'
                  }`}
                >
                  {activeAlbum.title}
                </h3>
                <div
                  className={`text-xs truncate ${
                    isLight ? 'text-slate-500' : 'text-white/65'
                  }`}
                >
                  {activeAlbum.artist}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handlePlayAlbum(activeAlbum, false)}
                className={`${
                  isLight ? 'crystal-btn-orange h-10 px-4' : 'toy-btn toy-orange h-8 px-3.5'
                } rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap`}
              >
                <Play className="w-3.5 h-3.5 fill-current" strokeWidth={2.2} />
                <span>Play Mixtape</span>
              </button>
              {activeAlbum.tracks.length > 1 && (
                <button
                  type="button"
                  onClick={() => handlePlayAlbum(activeAlbum, true)}
                  className={`${
                    isLight ? 'crystal-btn-glass h-10 px-3.5' : 'toy-btn toy-tan h-8 px-3'
                  } rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap`}
                >
                  <Shuffle className="w-3.5 h-3.5" strokeWidth={2.3} />
                  <span>Shuffle</span>
                </button>
              )}
            </div>
          </div>

          <div
            className={`max-h-[240px] overflow-y-auto divide-y ${
              isLight ? 'divide-slate-900/[0.07]' : 'divide-white/[0.06]'
            }`}
          >
            {activeAlbum.tracks.map(({ track, catalogIndex }, idx) => {
              const isCurrent = catalogIndex === currentTrackIndex;
              const isSaved = savedTrackIds.includes(track.id);
              return (
                <div
                  key={track.id}
                  onClick={() => {
                    if (isCurrent) {
                      onTogglePlayMusic();
                    } else {
                      onSelectTrack(catalogIndex, true);
                    }
                  }}
                  className={`px-3.5 py-2.5 min-h-[54px] flex items-center gap-3 cursor-pointer transition-colors ${
                    isCurrent
                      ? isLight
                        ? 'bg-[#FF8652]/14'
                        : 'bg-[#EE6B20]/18'
                      : isLight
                      ? 'hover:bg-white/60'
                      : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <span
                    className={`w-5 text-center text-[11px] font-mono tabular-nums shrink-0 ${
                      isLight ? 'text-slate-400' : 'text-white/55'
                    }`}
                  >
                    {isCurrent && isPlaying ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#F14C1A] mx-auto" strokeWidth={2.4} />
                    ) : isCurrent ? (
                      <Pause
                        className={`w-3.5 h-3.5 mx-auto ${isLight ? 'text-[#F14C1A]' : 'text-[#F7DF94]'}`}
                        strokeWidth={2.4}
                      />
                    ) : (
                      idx + 1
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        isCurrent
                          ? isLight
                            ? 'text-[#E8531E]'
                            : 'text-[#F7DF94]'
                          : isLight
                          ? 'text-[#141B27]'
                          : 'text-white'
                      }`}
                    >
                      {track.title}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        isLight ? 'text-slate-500' : 'text-white/55'
                      }`}
                    >
                      {track.artist}
                      {track.genre ? ` · ${track.genre}` : ''}
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-mono tabular-nums shrink-0 ${
                      isLight ? 'text-slate-400' : 'text-white/50'
                    }`}
                  >
                    {track.durationFormatted || '2:00'}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSaveTrack(track.id, e);
                    }}
                    aria-label={isSaved ? 'Remove from saved tracks' : 'Save track'}
                    className={`p-2 rounded-full cursor-pointer bg-transparent border-0 shrink-0 ${
                      isLight ? 'hover:bg-slate-900/5' : 'hover:bg-white/10'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        isSaved
                          ? 'fill-[#19A988] text-[#19A988]'
                          : isLight
                          ? 'text-slate-400'
                          : 'text-white/40'
                      }`}
                      strokeWidth={2.2}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
