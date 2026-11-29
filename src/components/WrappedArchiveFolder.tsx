/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { Check, Disc3, Download, Play, Share2 } from 'lucide-react';
import { ListenerProfile } from '../types';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { WrappedTrackTile } from '../utils/wrappedImage';

export interface WrappedExportPayload {
  topTracks: WrappedTrackTile[];
  topMixtapeTitle: string;
  topMixtapeArtist: string;
  topMixtapeArtwork?: string;
}

interface WrappedArchiveFolderProps {
  profile: ListenerProfile | null;
  effectiveListenSeconds: number;
  savedTrackCount: number;
  score: number;
  points: number;
  wins: number;
  playlistsMade: number;
  currentTrackTitle: string;
  catalogTracks: SoundCloudTrackItem[];
  savedTrackIds: string[];
  trackListenMap?: Record<string, { seconds: number; title: string; artist: string; genre: string }>;
  copiedKey: string | null;
  wrappedPngPreview: string | null;
  onDismissPreview: () => void;
  onShareWrapped: () => void;
  onDownloadWrappedPng: (payload: WrappedExportPayload) => void;
  onPlayTrackIndex?: (trackIdx: number) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const KRAFT_TEXTURE_STYLE: React.CSSProperties = {
  backgroundColor: '#BE9263',
  backgroundImage:
    'radial-gradient(rgba(72, 43, 18, 0.13) 0.75px, transparent 0.75px), radial-gradient(rgba(255, 240, 215, 0.14) 0.65px, transparent 0.65px), linear-gradient(135deg, #CA9F71 0%, #BC8F60 52%, #AD8052 100%)',
  backgroundSize: '14px 14px, 23px 23px, 100% 100%',
  backgroundPosition: '0 0, 7px 9px, 0 0',
};

function deriveMixtapeForTrack(track?: SoundCloudTrackItem): { title: string; artist: string } {
  if (!track) {
    return { title: 'Just Heat', artist: 'mrbiggs717o' };
  }
  if (track.album && track.album.trim()) {
    return { title: track.album.trim(), artist: track.artist || 'mrbiggs717o' };
  }
  const artistLower = (track.artist || '').toLowerCase();
  const genreLower = (track.genre || '').toLowerCase();
  if (artistLower === '00' || track.artistHandle.toLowerCase().includes('liloso')) {
    return { title: 'Just Heat', artist: '00 · liloso' };
  }
  if (genreLower.includes('pop') || genreLower.includes('r&b')) {
    return { title: 'Late Night Pop & Melodic', artist: 'mrbiggs717o' };
  }
  if (track.plays >= 260) {
    return { title: 'Mrbiggs717o · Greatest Hits', artist: 'mrbiggs717o' };
  }
  return { title: 'Thewclubbiggs Mixtape', artist: track.artist || 'mrbiggs717o' };
}

const BulldogClipSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 88"
    aria-hidden="true"
    className={`drop-shadow-[0_8px_12px_rgba(0,0,0,0.45)] select-none pointer-events-none ${className}`}
  >
    <defs>
      <linearGradient id="clip-metal-h" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#8E949E" />
        <stop offset="28%" stopColor="#F3F4F6" />
        <stop offset="56%" stopColor="#9DA3AE" />
        <stop offset="84%" stopColor="#E5E7EB" />
        <stop offset="100%" stopColor="#7C828C" />
      </linearGradient>
      <linearGradient id="clip-metal-v" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#E5E7EB" />
        <stop offset="45%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#9CA3AF" />
      </linearGradient>
    </defs>
    <rect
      x="38"
      y="4"
      width="44"
      height="46"
      rx="12"
      fill="url(#clip-metal-v)"
      stroke="#6B7280"
      strokeWidth="2"
    />
    <circle cx="60" cy="23" r="8.5" fill="#0B0B0D" stroke="#9CA3AF" strokeWidth="2" />
    <rect
      x="30"
      y="40"
      width="60"
      height="12"
      rx="6"
      fill="url(#clip-metal-h)"
      stroke="#52525B"
      strokeWidth="1.4"
    />
    <rect
      x="10"
      y="48"
      width="100"
      height="32"
      rx="6"
      fill="url(#clip-metal-h)"
      stroke="#4B5563"
      strokeWidth="1.6"
    />
    <line x1="16" y1="69" x2="104" y2="69" stroke="rgba(255,255,255,0.68)" strokeWidth="2" />
  </svg>
);

const PaperclipSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 36 74"
    aria-hidden="true"
    className={`drop-shadow-[0_3px_4px_rgba(0,0,0,0.3)] select-none pointer-events-none ${className}`}
  >
    <path
      d="M12 20V54C12 61 24 61 24 54V16C24 6 8 6 8 16V48C8 53 16 53 16 48V20"
      fill="none"
      stroke="#D4D4D8"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M12 20V54C12 61 24 61 24 54V16C24 6 8 6 8 16V48"
      fill="none"
      stroke="#71717A"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);

export const WrappedArchiveFolder: React.FC<WrappedArchiveFolderProps> = ({
  profile,
  effectiveListenSeconds,
  savedTrackCount,
  score,
  points,
  wins,
  playlistsMade,
  currentTrackTitle,
  catalogTracks,
  savedTrackIds,
  trackListenMap,
  copiedKey,
  wrappedPngPreview,
  onDismissPreview,
  onShareWrapped,
  onDownloadWrappedPng,
  onPlayTrackIndex,
  onTriggerHaptic,
}) => {
  const [folderView, setFolderView] = useState<'open' | 'cover'>('open');
  const [failedArtIds, setFailedArtIds] = useState<Record<string, boolean>>({});

  const streakDays = profile?.streakDays || 1;
  const displayName = profile?.displayName || 'Guest Listener';
  const handle = profile?.handle || '@listener';
  const folderTabLabel = (handle.replace(/^@/, '') || 'THEWCLUBBIGGS').toUpperCase().slice(0, 14);
  const topTrackTitle = profile?.topTrackTitle || currentTrackTitle || 'Wtfbennie N OSO';

  const minutesLabel =
    effectiveListenSeconds > 0 && effectiveListenSeconds < 60
      ? '<1 min'
      : `${Math.round(effectiveListenSeconds / 60).toLocaleString()} min`;

  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'W';

  // Top 4 songs prioritized by user's listen history -> saved -> catalog plays
  const topSongs = useMemo(() => {
    const scoreById = new Map<string, number>();
    if (trackListenMap) {
      for (const [id, entry] of Object.entries(trackListenMap)) {
        scoreById.set(id, (scoreById.get(id) || 0) + (entry.seconds || 0) * 10 + 50);
      }
    }
    savedTrackIds.forEach((id, i) => {
      scoreById.set(id, (scoreById.get(id) || 0) + 40 - i * 0.1);
    });

    const indexed = catalogTracks.map((track, idx) => ({
      track,
      catalogIdx: idx,
      rankScore:
        (scoreById.get(track.id) || 0) +
        (track.title.toLowerCase() === topTrackTitle.toLowerCase() ? 500 : 0),
    }));

    indexed.sort((a, b) => b.rankScore - a.rankScore || b.track.plays - a.track.plays);
    return indexed.slice(0, 4);
  }, [catalogTracks, savedTrackIds, trackListenMap, topTrackTitle]);

  const topMixtape = useMemo(() => {
    const primary = topSongs[0];
    const meta = deriveMixtapeForTrack(primary?.track);
    return {
      title: meta.title,
      artist: meta.artist,
      artwork: primary?.track.artwork,
      catalogIdx: primary?.catalogIdx ?? 0,
    };
  }, [topSongs]);

  const handleDownload = () => {
    onDownloadWrappedPng({
      topTracks: topSongs.map(({ track }) => ({
        title: track.title,
        artist: track.artist,
        artwork: track.artwork,
      })),
      topMixtapeTitle: topMixtape.title,
      topMixtapeArtist: topMixtape.artist,
      topMixtapeArtwork: topMixtape.artwork,
    });
  };

  const statRows: Array<{ label: string; value: string }> = [
    { label: 'Score', value: `${Math.min(100, Math.max(0, Math.round(score)))}/100` },
    { label: 'Points', value: points.toLocaleString() },
    { label: 'Wins', value: wins.toLocaleString() },
    { label: 'Minutes', value: minutesLabel },
    { label: 'Streak', value: `${streakDays}d` },
    { label: 'Songs Saved', value: String(savedTrackCount) },
    { label: 'Playlists Made', value: String(playlistsMade) },
  ];

  return (
    <section id="profile-section-wrapped" className="space-y-3 animate-fadeIn">
      {/* Compact Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center p-1 rounded-full bg-white/95 border border-slate-200/90 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setFolderView('open');
              onTriggerHaptic(6);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              folderView === 'open'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Open Folder
          </button>
          <button
            type="button"
            onClick={() => {
              setFolderView('cover');
              onTriggerHaptic(6);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              folderView === 'cover'
                ? 'bg-[#2563EB] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Folder Cover
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onShareWrapped();
              onTriggerHaptic(10);
            }}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
          >
            {copiedKey === 'wrapped-share' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={2.6} />
            ) : (
              <Share2 className="w-3.5 h-3.5 text-[#2563EB]" strokeWidth={2.4} />
            )}
            <span>{copiedKey === 'wrapped-share' ? 'Copied' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="px-4 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>Download PNG</span>
          </button>
        </div>
      </div>

      {/* Editorial Obsidian Display Tray */}
      <div className="relative overflow-hidden rounded-[26px] bg-[#070709] border border-white/10 px-3.5 sm:px-6 pt-9 pb-6 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        {folderView === 'cover' ? (
          /* CLOSED ARCHIVE FOLDER COVER */
          <div className="flex flex-col items-center justify-center py-4 sm:py-6">
            <button
              type="button"
              onClick={() => {
                setFolderView('open');
                onTriggerHaptic(8);
              }}
              aria-label="Open Wrapped Archive Folder"
              className="group relative w-full max-w-[330px] aspect-[3/4] text-left cursor-pointer transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] rotate-[2deg] hover:rotate-0 hover:scale-[1.015] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <BulldogClipSvg className="absolute -top-8 left-1/2 -translate-x-1/2 w-[78px] h-auto z-20" />

              <div
                style={KRAFT_TEXTURE_STYLE}
                className="absolute top-6 -right-6 w-7 h-44 rounded-r-xl shadow-[6px_6px_16px_rgba(0,0,0,0.35)] flex items-center justify-center z-0"
              >
                <div className="bg-[#F6F3EC] rounded-sm px-1 py-3 shadow-xs">
                  <span
                    className="block text-[9px] font-semibold tracking-[0.22em] text-[#1A1816] uppercase select-none"
                    style={{ writingMode: 'vertical-rl', fontFamily: 'Georgia, serif' }}
                  >
                    {folderTabLabel}
                  </span>
                </div>
              </div>

              <div
                style={KRAFT_TEXTURE_STYLE}
                className="relative z-10 w-full h-full rounded-[14px] shadow-[0_22px_45px_rgba(0,0,0,0.6)] border border-[#D8B287]/35 flex flex-col justify-end p-6 sm:p-7"
              >
                <div className="rounded-[12px] bg-[#F6F3EC] border border-[#1E1C1A]/85 px-5 py-4 shadow-[0_4px_12px_rgba(0,0,0,0.16)] text-center text-[#121110]">
                  <div className="flex items-baseline justify-center gap-2 leading-none">
                    <span
                      className="text-[28px] sm:text-[32px] italic font-normal"
                      style={{ fontFamily: 'Georgia, serif' }}
                    >
                      My
                    </span>
                    <span className="text-[36px] sm:text-[42px] font-extrabold tracking-tight tabular-nums">
                      2026
                    </span>
                  </div>
                  <div className="text-[36px] sm:text-[42px] font-extrabold tracking-tight leading-[0.96] mt-0.5">
                    Wrapped
                  </div>
                  <div
                    className="text-[22px] sm:text-[26px] italic text-[#22201D] mt-1 leading-tight"
                    style={{ fontFamily: 'Georgia, serif' }}
                  >
                    in Sound
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-[11px] font-semibold text-[#3B2611]/85">
                  <span className="truncate">{displayName}</span>
                  <span className="underline underline-offset-2 group-hover:text-black shrink-0">
                    Tap to open
                  </span>
                </div>
              </div>
            </button>
          </div>
        ) : (
          /* OPEN ARCHIVE FOLDER SPREAD — ONLY THE 10 REQUESTED ITEMS */
          <div className="relative mx-auto max-w-[820px] pr-5 sm:pr-7">
            {/* Protruding Right-Side File Tab */}
            <div
              style={KRAFT_TEXTURE_STYLE}
              className="absolute top-3 right-0 w-6 sm:w-7 h-36 sm:h-44 rounded-r-xl shadow-[6px_6px_16px_rgba(0,0,0,0.45)] flex items-center justify-center z-0"
            >
              <div className="bg-[#F6F3EC] rounded-[3px] px-0.5 sm:px-1 py-2.5 shadow-xs">
                <span
                  className="block text-[8px] sm:text-[9px] font-semibold tracking-[0.2em] text-[#1A1816] uppercase select-none"
                  style={{ writingMode: 'vertical-rl', fontFamily: 'Georgia, serif' }}
                >
                  {folderTabLabel}
                </span>
              </div>
            </div>

            {/* Open Kraft Folder Body */}
            <div
              style={KRAFT_TEXTURE_STYLE}
              className="relative z-10 rounded-[12px] border border-[#D8B287]/35 shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-3.5 sm:p-5"
            >
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-0 bottom-0 left-[44%] w-4 -translate-x-1/2 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(60,36,12,0) 0%, rgba(60,36,12,0.16) 50%, rgba(255,245,225,0.08) 100%)',
                }}
              />

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-4 items-center">
                {/* LEFT HALF: Bulldog Clip + Pink Library Card (Profile Pic + 7 Exact Stats) */}
                <div className="md:col-span-5 relative pt-2 flex flex-col items-center">
                  <BulldogClipSvg className="absolute -top-10 left-1/2 -translate-x-1/2 w-[72px] sm:w-[80px] h-auto z-30" />

                  <div className="relative w-full max-w-[276px] -rotate-[2deg] bg-[#ECC0C4] text-[#1D1517] shadow-[0_14px_28px_rgba(0,0,0,0.3)] border border-[#2B1F22]/30 px-3.5 pt-3 pb-3.5 z-20">
                    <div className="text-center text-[10px] font-extrabold tracking-[0.16em] uppercase border-b border-[#2B1F22]/75 pb-1.5">
                      LISTENER WRAPPED
                    </div>

                    {/* User Profile Pic + Name/Handle */}
                    <div className="flex items-center gap-2.5 py-2.5 border-b border-[#2B1F22]/70">
                      <div className="w-12 h-12 rounded-xl overflow-hidden border-[1.5px] border-[#2B1F22]/75 bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
                        {profile?.avatarDataUrl ? (
                          <img
                            src={profile.avatarDataUrl}
                            alt={`${displayName} profile`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-base font-extrabold tracking-tight">
                            {initials}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div
                          style={{ fontFamily: "'Caveat', cursive" }}
                          className="text-[21px] leading-none font-bold text-[#140F10] truncate"
                        >
                          {displayName}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#3C2B2F] truncate mt-0.5">
                          {handle}
                        </div>
                      </div>
                    </div>

                    {/* Exact 7 Stat Rows */}
                    <div className="divide-y divide-[#2B1F22]/30">
                      {statRows.map((row) => (
                        <div
                          key={row.label}
                          className="grid grid-cols-12 items-center min-h-[30px]"
                        >
                          <div className="col-span-6 pr-2 border-r border-[#2B1F22]/55 text-[10px] font-mono font-bold uppercase tracking-wide text-[#3C2B2F]">
                            {row.label}
                          </div>
                          <div
                            style={{ fontFamily: "'Caveat', cursive" }}
                            className="col-span-6 pl-2.5 text-[19px] leading-none font-bold text-[#140F10] truncate tabular-nums"
                          >
                            {row.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* RIGHT HALF: Paper-Clipped 2x2 Contact Sheet (Top Songs) + Bottom Slip (Top Mixtape) */}
                <div className="md:col-span-7 relative">
                  {/* White 2x2 Contact Sheet — Top Songs */}
                  <div className="relative bg-[#F9F8F5] text-[#151413] shadow-[0_14px_30px_rgba(0,0,0,0.32)] pl-7 sm:pl-8 pr-3 sm:pr-4 py-3 sm:py-3.5 z-20">
                    <PaperclipSvg className="absolute -top-4 left-12 sm:left-16 w-6 h-12 -rotate-12 z-30" />

                    <div className="absolute left-1.5 sm:left-2 top-3.5 bottom-3.5 flex flex-col justify-between items-center pointer-events-none select-none">
                      <span
                        className="text-[11px] font-bold tracking-wider text-[#262523] tabular-nums"
                        style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                      >
                        2026
                      </span>
                      <span
                        className="text-[16px] sm:text-[18px] italic text-[#181715]"
                        style={{
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                          fontFamily: 'Georgia, serif',
                        }}
                      >
                        Top Songs
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {topSongs.map(({ track, catalogIdx }, i) => {
                        const artFailed = !!failedArtIds[track.id];
                        return (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() => {
                              onPlayTrackIndex?.(catalogIdx);
                              onTriggerHaptic(8);
                            }}
                            className="group relative bg-[#18181B] p-1.5 text-left cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                          >
                            <div className="relative aspect-square overflow-hidden bg-[#222226]">
                              {track.artwork && !artFailed ? (
                                <img
                                  src={track.artwork}
                                  alt={track.title}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedArtIds((prev) => ({ ...prev, [track.id]: true }))
                                  }
                                  className="w-full h-full object-cover grayscale contrast-125 group-hover:grayscale-0 group-hover:scale-105 transition-all duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950 text-zinc-400">
                                  <span className="text-lg font-mono font-bold">0{i + 1}</span>
                                </div>
                              )}
                              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                                <span className="w-8 h-8 rounded-full bg-white/95 text-[#141413] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
                                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                </span>
                              </span>
                            </div>
                            <div className="pt-1.5 px-0.5 flex items-center justify-between gap-1">
                              <span className="text-[9.5px] sm:text-[10px] font-bold tracking-wide text-white/95 uppercase truncate">
                                {track.title}
                              </span>
                              <span className="text-[9px] font-mono text-white/45 shrink-0">
                                0{i + 1}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Peeking Slip — Top Mixtape */}
                  <button
                    type="button"
                    onClick={() => {
                      onPlayTrackIndex?.(topMixtape.catalogIdx);
                      onTriggerHaptic(8);
                    }}
                    className="group relative -mt-1.5 ml-2 w-[calc(100%-0.5rem)] bg-[#FAF8F4] text-[#181715] shadow-[0_8px_18px_rgba(0,0,0,0.22)] px-3 pt-3.5 pb-2.5 border border-black/10 z-10 flex items-center gap-3 text-left cursor-pointer hover:bg-white transition-colors"
                  >
                    <div className="w-11 h-11 bg-zinc-900 overflow-hidden shrink-0 flex items-center justify-center">
                      {topMixtape.artwork ? (
                        <img
                          src={topMixtape.artwork}
                          alt={topMixtape.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover grayscale contrast-125 group-hover:grayscale-0 transition-all"
                        />
                      ) : (
                        <Disc3 className="w-5 h-5 text-white/60" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                        Top Mixtape
                      </div>
                      <div
                        className="text-sm font-bold italic leading-tight truncate group-hover:text-[#2563EB]"
                        style={{ fontFamily: 'Georgia, serif' }}
                      >
                        {topMixtape.title}
                      </div>
                      <div className="text-[10.5px] text-zinc-500 truncate">
                        {topMixtape.artist}
                      </div>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-zinc-900 text-white flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] transition-colors">
                      <Play className="w-3 h-3 fill-current ml-0.5" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Compact Downloaded PNG Confirmation */}
      {wrappedPngPreview && (
        <div className="rounded-2xl bg-white border border-slate-200/90 px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={wrappedPngPreview}
              alt="Wrapped Folder PNG Preview"
              className="w-14 h-11 object-cover rounded-lg border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-900 truncate">
                Wrapped PNG Saved
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                Ready to share
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissPreview}
            className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
};
