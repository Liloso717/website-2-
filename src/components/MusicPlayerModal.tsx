/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Search,
  X,
  Layers,
  ListMusic,
  Disc3,
  Shuffle,
  ChevronsUpDown,
  Radio,
  ExternalLink,
  Cloud,
  FastForward,
  ShieldCheck,
} from 'lucide-react';
import {
  SOUNDCLOUD_ALL_109_TRACKS,
  SoundCloudTrackItem,
} from '../data/soundcloudPlaylist';
import {
  AD_FREE_PASS_COST_WS,
  SKIP_SINGLE_AD_COST_WS,
} from '../dressup/utils/virtualWallet';
import { RadioAdSlot, SongRatingMap, WheelSpinResult } from '../types';
import { AlbumCrateBrowser } from './AlbumCrateBrowser';
import { ModalStaggerItem } from './ModalStagger';
import { GlassStarLoader } from './GlassStarLoader';

interface MusicPlayerModalProps {
  isPlaying: boolean;
  tracksPlayedCount: number;
  currentTrackIndex: number;
  trackInfo: {
    title: string;
    artist: string;
    artwork: string;
    permalink: string;
    durationFormatted: string;
    genre: string;
    plays: number;
  };
  playbackProgress: {
    currentMs: number;
    durationMs: number;
    percent: number;
  };
  savedTrackIds: string[];
  copiedKey: string | null;
  shuffleMode: boolean;
  autoAdvanceQueue: boolean;
  isMuted: boolean;
  playerVolume: number;
  showShareSongBox: boolean;
  queueSearch: string;
  queueFilter:
    | 'all'
    | 'soundcloud'
    | 'mrbiggs'
    | 'liloso'
    | 'agentmdg007'
    | 'popular'
    | 'favorites';
  filteredQueueTracks: SoundCloudTrackItem[];
  musicQueueLoading: boolean;
  activeThemeBadgeBg: string;
  activeTrackRowRef: React.RefObject<HTMLDivElement | null>;
  onRotate: (secondsDelta: number) => void;
  onListenInBackground: () => void;
  onMusicTouchStart: (e: React.TouchEvent) => void;
  onMusicTouchEnd: (e: React.TouchEvent) => void;
  onTogglePlayMusic: (e?: React.MouseEvent | React.TouchEvent) => void;
  onToggleSaveTrack: (trackId: string, e?: React.MouseEvent) => void;
  onShareTrack: (trackIdx?: number, mode?: 'link' | 'social', e?: React.MouseEvent) => void;
  onSeekBarClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onToggleShuffleMode: (e?: React.MouseEvent) => void;
  onPrevTrack: (e?: React.MouseEvent | React.TouchEvent) => void;
  onNextTrack: (e?: React.MouseEvent | React.TouchEvent) => void;
  onToggleAutoAdvanceQueue: () => void;
  onToggleMuteVolume: () => void;
  onVolumeChange: (newVol: number) => void;
  getSongShareUrl: (trackIdx?: number) => string;
  setQueueSearch: React.Dispatch<React.SetStateAction<string>>;
  setQueueFilter: React.Dispatch<
    React.SetStateAction<
      'all' | 'soundcloud' | 'mrbiggs' | 'liloso' | 'agentmdg007' | 'popular' | 'favorites'
    >
  >;
  onTriggerShufflePlayAll: () => void;
  onSelectTrack: (index: number, shouldAutoPlay?: boolean) => void;
  onLocateActiveTrack: () => void;
  wheelSpins?: number;
  songRatings?: SongRatingMap;
  onWheelDiscover?: (trackIdx: number, result: WheelSpinResult) => void;
  onRateSong?: (trackId: string, rating: number) => void;
  onQuickDropSignup?: (email: string) => Promise<void>;
  catalogTracks?: SoundCloudTrackItem[];
  appleAlbums?: string[];
  catalogLoading?: boolean;
  onOpenCharts?: () => void;
  onBringUpIpod?: () => void;
  onExpandIpodWidget?: () => void;
  radioAdSlots?: RadioAdSlot[];
  onOpenRadioAdSlots?: () => void;
  availableWs?: number;
  adFreeActive?: boolean;
  adFreeRemainingLabel?: string;
  onSkipRadioAd?: () => boolean;
  onActivateAdFreePass?: () => boolean;
  scPlaybackBlocked?: boolean;
  onPauseBackgroundAudio?: () => void;
}

function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function MusicPlayerModal({
  isPlaying,
  tracksPlayedCount,
  currentTrackIndex,
  trackInfo,
  playbackProgress,
  savedTrackIds,
  shuffleMode,
  queueSearch,
  queueFilter,
  filteredQueueTracks,
  musicQueueLoading,
  activeTrackRowRef,
  onMusicTouchStart,
  onMusicTouchEnd,
  onTogglePlayMusic,
  onToggleSaveTrack,
  onSeekBarClick,
  onToggleShuffleMode,
  onPrevTrack,
  onNextTrack,
  setQueueSearch,
  setQueueFilter,
  onSelectTrack,
  catalogTracks,
  appleAlbums = [],
  catalogLoading = false,
  onOpenCharts,
  onBringUpIpod,
  radioAdSlots = [],
  onOpenRadioAdSlots,
  availableWs = 0,
  adFreeActive = false,
  adFreeRemainingLabel = '',
  onSkipRadioAd,
  onActivateAdFreePass,
  scPlaybackBlocked = false,
  onPauseBackgroundAudio,
}: MusicPlayerModalProps) {
  const [skippedRadioAdInSession, setSkippedRadioAdInSession] =
    React.useState(false);
  const allCatalog =
    catalogTracks && catalogTracks.length > 0 ? catalogTracks : SOUNDCLOUD_ALL_109_TRACKS;

  const currentTrackObj = allCatalog[currentTrackIndex] || allCatalog[0];
  const isCurrentSoundCloud = Boolean(
    currentTrackObj &&
      !currentTrackObj.audioPreviewUrl &&
      currentTrackObj.source !== 'apple_music'
  );
  const [showNativeScPlayer, setShowNativeScPlayer] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (scPlaybackBlocked && isCurrentSoundCloud) {
      setShowNativeScPlayer(true);
    }
  }, [scPlaybackBlocked, isCurrentSoundCloud]);

  const nativeScEmbedUrl = React.useMemo(() => {
    if (!currentTrackObj || !isCurrentSoundCloud) return '';
    const targetUrl = currentTrackObj.scId
      ? `https://api.soundcloud.com/tracks/${currentTrackObj.scId}`
      : currentTrackObj.streamUrl;
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(
      targetUrl
    )}&color=%23ff5500&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false`;
  }, [currentTrackObj, isCurrentSoundCloud]);

  const totalCatalogStreams = React.useMemo(
    () => allCatalog.reduce((sum, item) => sum + (item.plays || 0), 0) + tracksPlayedCount,
    [allCatalog, tracksPlayedCount]
  );

  const appleCount = React.useMemo(
    () =>
      allCatalog.filter((item) => item.source === 'apple_music' || Boolean(item.appleMusicUrl))
        .length,
    [allCatalog]
  );

  const soundcloudCount = React.useMemo(
    () =>
      allCatalog.filter((item) => item.source !== 'apple_music' && !item.appleMusicUrl).length,
    [allCatalog]
  );

  const latestTracks = React.useMemo(() => {
    const indexed = allCatalog.map((track, idx) => ({ track, idx }));
    const appleNewest = indexed.filter(
      ({ track }) => track.source === 'apple_music' || Boolean(track.appleMusicUrl)
    );
    if (appleNewest.length >= 6) {
      return appleNewest.slice(0, 6);
    }
    const remaining = indexed.filter(
      ({ track }) => !(track.source === 'apple_music' || Boolean(track.appleMusicUrl))
    );
    return [...appleNewest, ...remaining].slice(0, 6);
  }, [allCatalog]);

  const handlePickTrackAndShowIpod = React.useCallback(
    (index: number, shouldAutoPlay = true) => {
      onSelectTrack(index, shouldAutoPlay);
      onBringUpIpod?.();
    },
    [onSelectTrack, onBringUpIpod]
  );

  const [catalogView, setCatalogView] = React.useState<'albums' | 'songs'>('songs');
  const [selectedAppleAlbum, setSelectedAppleAlbum] = React.useState<string>('ALL');
  const [visibleCount, setVisibleCount] = React.useState<number>(24);
  const [activeAdIdx, setActiveAdIdx] = React.useState<number>(0);

  React.useEffect(() => {
    if (radioAdSlots.length <= 1) {
      setActiveAdIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setActiveAdIdx((prev) => (prev + 1) % radioAdSlots.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [radioAdSlots.length]);

  const activeRadioAd = radioAdSlots.length > 0 ? radioAdSlots[activeAdIdx % radioAdSlots.length] : null;

  React.useEffect(() => {
    setVisibleCount(24);
  }, [queueFilter, queueSearch, selectedAppleAlbum]);

  React.useEffect(() => {
    if (queueFilter !== 'agentmdg007' && selectedAppleAlbum !== 'ALL') {
      setSelectedAppleAlbum('ALL');
    }
  }, [queueFilter, selectedAppleAlbum]);

  const displayedQueueTracks = React.useMemo(() => {
    if (queueFilter === 'agentmdg007' && selectedAppleAlbum !== 'ALL') {
      return filteredQueueTracks.filter((item) => item.album === selectedAppleAlbum);
    }
    return filteredQueueTracks;
  }, [filteredQueueTracks, queueFilter, selectedAppleAlbum]);

  const paginatedQueueTracks = React.useMemo(
    () => displayedQueueTracks.slice(0, visibleCount),
    [displayedQueueTracks, visibleCount]
  );

  const progressPct = Math.max(0, Math.min(100, playbackProgress.percent || 0));

  return (
    <div
      className="pb-20 sm:pb-4 text-[#161D2A] space-y-4"
      onTouchStart={onMusicTouchStart}
      onTouchEnd={onMusicTouchEnd}
    >
      {/* 1. CLEAN UNBOXED CATALOG SUMMARY HEADER */}
      <div className="flex flex-wrap items-end justify-between gap-2 min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-[#E8531E]">Studio Catalog</span>
            <span aria-hidden="true">·</span>
            <span>{allCatalog.length} tracks</span>
            <span aria-hidden="true">·</span>
            <span>{totalCatalogStreams.toLocaleString()} streams</span>
            <span aria-hidden="true">·</span>
            <span>US &amp; International</span>
            {catalogLoading && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 text-sky-600 font-medium">
                  <GlassStarLoader size="xs" tone="light" />
                  <span>Syncing Apple Music</span>
                </span>
              </>
            )}
          </div>
          <h2
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#141B27] mt-0.5"
            style={{ fontFamily: 'var(--font-heading)', textWrap: 'balance' }}
          >
            Music &amp; Live Player
          </h2>
        </div>

        {onOpenCharts && (
          <button
            type="button"
            onClick={onOpenCharts}
            className="crystal-btn-glass h-9 px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Global &amp; Intl Analytics
          </button>
        )}
      </div>

      {/* 2. NOW PLAYING MUSIC INFO CRYSTAL CARD (Streamlined Essential Controls) */}
      <section
        aria-label="Now Playing Music Info"
        className="crystal-card rounded-[26px] p-4 sm:p-5 space-y-3.5"
      >
        {/* Track Identity Row */}
        <div className="flex items-center gap-3.5">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] overflow-hidden shrink-0 border border-white/95 shadow-[0_10px_22px_-8px_rgba(15,23,42,0.3)] bg-slate-200">
            <img
              src={trackInfo.artwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'}
              alt={trackInfo.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-medium text-slate-500 tabular-nums truncate block">
              Track #{currentTrackIndex + 1} · {isPlaying ? 'Playing' : 'Ready'}
              {currentTrackObj?.album ? ` · ${currentTrackObj.album}` : ''}
            </span>

            <h3 className="text-base sm:text-lg font-semibold text-[#131A26] truncate mt-0.5 leading-snug">
              {trackInfo.title}
            </h3>

            <div className="text-xs text-slate-500 truncate mt-0.5 tabular-nums flex items-center gap-1.5">
              <span className="font-medium text-slate-700 truncate">{trackInfo.artist}</span>
              {trackInfo.genre && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{trackInfo.genre}</span>
                </>
              )}
              {trackInfo.plays > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{trackInfo.plays.toLocaleString()} plays</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Crystal Seek Scrubber */}
        <div className="space-y-1">
          <div
            role="slider"
            aria-label="Track playback position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPct)}
            tabIndex={0}
            onClick={onSeekBarClick}
            className="group py-2 -my-1 cursor-pointer select-none"
          >
            <div className="relative h-2.5 w-full rounded-full bg-slate-900/[0.08] border border-white/90 shadow-[inset_0_1px_2px_rgba(15,23,42,0.14)] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${Math.max(2, progressPct)}%`,
                  background: 'linear-gradient(90deg, #F14C1A 0%, #FF8E24 45%, #2AA8FF 100%)',
                }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
            <span>{formatMs(playbackProgress.currentMs)}</span>
            <span>
              {playbackProgress.durationMs > 0
                ? formatMs(playbackProgress.durationMs)
                : trackInfo.durationFormatted || '2:00'}
            </span>
          </div>
        </div>

        {/* Focused Transport Strip (Prev · Play/Pause · Next · Shuffle) */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrevTrack}
              aria-label="Previous track"
              className="crystal-keycap w-11 h-11 rounded-2xl inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <SkipBack className="w-4 h-4 fill-current" strokeWidth={2.2} />
            </button>

            <button
              type="button"
              onClick={onTogglePlayMusic}
              className="crystal-btn-orange h-11 px-6 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" strokeWidth={2.4} />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current ml-0.5" strokeWidth={2.4} />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNextTrack}
              aria-label="Next track"
              className="crystal-keycap w-11 h-11 rounded-2xl inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <SkipForward className="w-4 h-4 fill-current" strokeWidth={2.2} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isCurrentSoundCloud && (
              <button
                type="button"
                onClick={() => {
                  const next = !showNativeScPlayer;
                  setShowNativeScPlayer(next);
                  if (next) {
                    onPauseBackgroundAudio?.();
                  }
                }}
                className={`h-10 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  showNativeScPlayer ? 'crystal-btn-blue' : 'crystal-btn-glass'
                }`}
              >
                <Radio className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                <span>{showNativeScPlayer ? 'Hide SC Bar' : 'SoundCloud Bar'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleShuffleMode}
              aria-label={shuffleMode ? 'Turn shuffle off' : 'Turn shuffle on'}
              title={shuffleMode ? 'Shuffle On' : 'Shuffle'}
              className={`w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer shrink-0 ${
                shuffleMode ? 'crystal-btn-blue' : 'crystal-btn-glass'
              }`}
            >
              <Shuffle className="w-4 h-4 shrink-0" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Direct Interactive SoundCloud Player Fallback (Auto-opens if browser blocks hidden autoplay, or on click) */}
        {isCurrentSoundCloud && showNativeScPlayer && nativeScEmbedUrl && (
          <div className="pt-2 border-t border-slate-900/[0.08] space-y-1.5 animate-fadeIn">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>
                {scPlaybackBlocked
                  ? 'Browser paused auto-stream — tap Play directly on the SoundCloud bar below:'
                  : 'Direct SoundCloud Waveform Player'}
              </span>
              {currentTrackObj?.permalink && (
                <a
                  href={currentTrackObj.permalink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#E8531E] hover:underline font-semibold shrink-0"
                >
                  <span>Open on SoundCloud</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="rounded-2xl overflow-hidden border border-slate-900/10 bg-white shadow-sm">
              <iframe
                key={nativeScEmbedUrl}
                width="100%"
                height="116"
                scrolling="no"
                frameBorder="no"
                allow="autoplay *; encrypted-media *"
                src={nativeScEmbedUrl}
                title={`SoundCloud Player: ${trackInfo.title}`}
              />
            </div>
          </div>
        )}
      </section>

      {/* 2B. COMPACT ON-AIR RADIO AD SLOT STRIP (Spend W's to Skip Ads or Go Ad-Free) */}
      {adFreeActive || skippedRadioAdInSession ? (
        <section
          aria-label="Ad-Free Radio Active"
          className="crystal-card rounded-[20px] px-3.5 py-2.5 flex items-center justify-between gap-3 border border-emerald-500/30 bg-emerald-50/70"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white inline-flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-4 h-4" strokeWidth={2.3} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-emerald-900 truncate">
                {adFreeActive ? 'Ad-Free Active (24h Pass)' : 'Radio Ad Skipped'}
                {adFreeActive && adFreeRemainingLabel ? ` · ${adFreeRemainingLabel}` : ''}
              </div>
              <div className="text-[11px] text-emerald-700/85 truncate">
                Uninterrupted listening · Balance: {availableWs.toLocaleString()} W&apos;s
              </div>
            </div>
          </div>
          {!adFreeActive && onActivateAdFreePass && (
            <button
              type="button"
              onClick={() => onActivateAdFreePass()}
              className="h-8 px-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              24h Ad-Free · {AD_FREE_PASS_COST_WS} W&apos;s
            </button>
          )}
        </section>
      ) : (
        <section
          aria-label="On-Air Radio Ad Slot"
          className="crystal-card rounded-[20px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#F14C1A] to-[#FF8E24] text-white inline-flex items-center justify-center shrink-0 shadow-sm">
              <Radio className="w-4 h-4" strokeWidth={2.3} />
            </span>
            {activeRadioAd ? (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-[#E8531E] truncate">
                  <span>On-Air Radio Ad</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeRadioAd.slotPlan} ({activeRadioAd.durationUnits}
                    {activeRadioAd.slotPlan === 'Hourly'
                      ? 'h'
                      : activeRadioAd.slotPlan === 'Daily'
                      ? 'd'
                      : 'w'}
                    )
                  </span>
                </div>
                <div className="text-xs sm:text-[13px] text-[#141B27] truncate">
                  <strong className="font-semibold">{activeRadioAd.stationOrBrand}</strong>
                  <span className="text-slate-600"> — {activeRadioAd.adCopy}</span>
                  {activeRadioAd.websiteUrl && (
                    <a
                      href={activeRadioAd.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 ml-1.5 text-[#1D4ED8] hover:underline font-medium"
                    >
                      <span>Visit</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-[#141B27] truncate">
                  Radio On-Air Ad Slots Available
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Skip ads with your W&apos;s ({availableWs.toLocaleString()} W&apos;s) or book a slot
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {onSkipRadioAd && (
              <button
                type="button"
                onClick={() => {
                  if (onSkipRadioAd()) {
                    setSkippedRadioAdInSession(true);
                  }
                }}
                title={`Spend ${SKIP_SINGLE_AD_COST_WS} W's to skip this radio ad`}
                className="h-8 px-2.5 rounded-full bg-[#0D2F8A] hover:bg-[#092166] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
              >
                <FastForward className="w-3 h-3" />
                <span>Skip · {SKIP_SINGLE_AD_COST_WS} W&apos;s</span>
              </button>
            )}
            {onActivateAdFreePass && (
              <button
                type="button"
                onClick={() => onActivateAdFreePass()}
                title={`Spend ${AD_FREE_PASS_COST_WS} W's to skip all ads for 24h`}
                className="h-8 px-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
              >
                <span>Ad-Free · {AD_FREE_PASS_COST_WS} W&apos;s</span>
              </button>
            )}
            {onOpenRadioAdSlots && (
              <button
                type="button"
                onClick={onOpenRadioAdSlots}
                className="crystal-btn-orange h-8 px-3 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Buy Ad Slot
              </button>
            )}
          </div>
        </section>
      )}

      {/* 3. CLEAN CRYSTAL SEARCH BAR */}
      <div className="crystal-search-shell rounded-full flex items-center h-11 overflow-hidden">
        <div className="flex items-center flex-1 min-w-0 pl-4 pr-3 gap-2.5">
          <Search className="w-4 h-4 text-slate-600 shrink-0" strokeWidth={2.1} />
          <input
            type="text"
            value={queueSearch}
            onChange={(e) => setQueueSearch(e.target.value)}
            placeholder={`Search ${allCatalog.length} songs, artists, or mixtapes...`}
            aria-label="Search all songs"
            className="w-full bg-transparent border-0 text-sm text-[#161D2A] placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          {queueSearch && (
            <button
              type="button"
              onClick={() => setQueueSearch('')}
              aria-label="Clear song search"
              className="w-7 h-7 rounded-full hover:bg-slate-900/10 text-slate-500 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>

      {/* 4. SINGLE SIMPLIFIED 4-TAB NAVIGATION */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => {
            setCatalogView('songs');
            setQueueFilter('all');
          }}
          className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            catalogView === 'songs' &&
            queueFilter !== 'agentmdg007' &&
            queueFilter !== 'soundcloud'
              ? 'crystal-btn-orange'
              : 'crystal-btn-glass'
          }`}
        >
          <ListMusic className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
          <span>All Songs ({allCatalog.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCatalogView('songs');
            setQueueFilter('agentmdg007');
          }}
          className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            catalogView === 'songs' && queueFilter === 'agentmdg007'
              ? 'crystal-btn-blue'
              : 'crystal-btn-glass'
          }`}
        >
          <Disc3 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
          <span>Apple Music ({appleCount})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setCatalogView('songs');
            setQueueFilter('soundcloud');
          }}
          className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            catalogView === 'songs' && queueFilter === 'soundcloud'
              ? 'crystal-btn-orange'
              : 'crystal-btn-glass'
          }`}
        >
          <Cloud className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
          <span>SoundCloud ({soundcloudCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setCatalogView('albums')}
          className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            catalogView === 'albums' ? 'crystal-btn-orange' : 'crystal-btn-glass'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
          <span>Mixtapes</span>
        </button>
      </div>

      {/* SoundCloud Quick Bar when SoundCloud Tab is Selected */}
      {catalogView === 'songs' && queueFilter === 'soundcloud' && (
        <div className="crystal-search-shell rounded-full px-4 h-11 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 min-w-0 truncate">
            <Cloud className="w-3.5 h-3.5 text-[#E8531E] shrink-0" strokeWidth={2.2} />
            <span className="truncate">SoundCloud Catalog · {soundcloudCount} tracks</span>
          </div>
          <a
            href="https://soundcloud.com/mrbiggs717o"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8531E] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open SoundCloud</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Apple Music Album Selector (Crystal Select Pill) */}
      {catalogView === 'songs' && queueFilter === 'agentmdg007' && appleAlbums.length > 0 && (
        <div className="crystal-search-shell rounded-full px-4 h-11 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 shrink-0">
            <ChevronsUpDown className="w-3.5 h-3.5 text-slate-500" strokeWidth={2.2} />
            <span>Release</span>
          </div>
          <select
            value={selectedAppleAlbum}
            onChange={(e) => setSelectedAppleAlbum(e.target.value)}
            aria-label="Filter by Apple Music release"
            className="flex-1 bg-transparent text-xs sm:text-sm font-semibold text-[#161D2A] text-right focus:outline-none cursor-pointer truncate"
          >
            <option value="ALL">All Releases ({appleCount} songs)</option>
            {appleAlbums.map((alb) => (
              <option key={alb} value={alb}>
                {alb}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* INSTANT PLAYABLE SONG SEARCH RESULTS (When searching while on Mixtapes view) */}
      {catalogView === 'albums' && queueSearch.trim() !== '' && (
        <div className="crystal-card rounded-[24px] overflow-hidden animate-fadeIn">
          <div className="px-4 py-2.5 border-b border-slate-900/[0.07] text-xs font-medium text-slate-600 tabular-nums">
            {filteredQueueTracks.length} {filteredQueueTracks.length === 1 ? 'song' : 'songs'} matching &ldquo;{queueSearch.trim()}&rdquo;
          </div>
          <div className="max-h-[240px] overflow-y-auto overscroll-contain divide-y divide-slate-900/[0.07]">
            {filteredQueueTracks.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                No songs found matching &ldquo;{queueSearch.trim()}&rdquo;.
              </div>
            ) : (
              filteredQueueTracks.slice(0, 30).map((track) => {
                const realIndex = allCatalog.findIndex((t) => t.id === track.id);
                const resolvedIdx = realIndex >= 0 ? realIndex : Math.max(0, track.index - 1);
                const isActiveTrack = resolvedIdx === currentTrackIndex;
                return (
                  <div
                    key={track.id}
                    onClick={() => handlePickTrackAndShowIpod(resolvedIdx, true)}
                    className={`w-full px-3.5 py-2.5 min-h-[54px] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                      isActiveTrack
                        ? 'bg-[#FF8652]/12 text-[#161D2A]'
                        : 'bg-transparent hover:bg-white/60 text-[#161D2A]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <img
                        src={track.artwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'}
                        alt={track.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-xl object-cover border border-white/90 shadow-sm shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-[#161D2A] truncate">
                          {track.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {track.artist}
                          {track.album ? ` · ${track.album}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                      {isActiveTrack && isPlaying ? 'Playing' : track.durationFormatted}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5. LATEST RELEASES (Tap-to-Play Strip, Zero Extra Row Buttons) */}
      {queueSearch.trim() === '' && latestTracks.length > 0 && (
        <section aria-label="Latest Releases">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-[#161D2A]">Latest Releases</h3>
            <span className="text-xs text-slate-500">Tap to play</span>
          </div>

          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-x-auto sm:overflow-visible snap-x snap-mandatory no-scrollbar pb-1.5 -mx-1 px-1">
            {latestTracks.map(({ track, idx }) => {
              const isCurrent = idx === currentTrackIndex;
              return (
                <div
                  key={`latest-${track.id}`}
                  onClick={() => handlePickTrackAndShowIpod(idx, true)}
                  className={`crystal-card rounded-[20px] p-2.5 cursor-pointer flex items-center gap-2.5 w-[72vw] max-w-[240px] sm:w-auto sm:max-w-none shrink-0 snap-start transition-transform active:scale-[0.98] ${
                    isCurrent ? 'ring-2 ring-[#F14C1A]/65' : ''
                  }`}
                >
                  <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-white/95 shadow-sm">
                    <img
                      src={track.artwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/20 flex items-center justify-center">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shadow ${
                          isCurrent ? 'crystal-btn-orange' : 'bg-white/90 text-[#161D2A]'
                        }`}
                      >
                        {isCurrent && isPlaying ? (
                          <Pause className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-[13px] font-semibold text-[#141B27] truncate">
                      {track.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {track.album || track.artist}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. MIXTAPES VIEW (Light Crystal Album Crate Browser) */}
      {catalogView === 'albums' && (
        <div className="pt-1">
          <AlbumCrateBrowser
            allCatalog={allCatalog}
            currentTrackIndex={currentTrackIndex}
            isPlaying={isPlaying}
            savedTrackIds={savedTrackIds}
            searchQuery={queueSearch}
            theme="light"
            onSelectTrack={(idx, autoPlay) => handlePickTrackAndShowIpod(idx, autoPlay ?? true)}
            onTogglePlayMusic={onTogglePlayMusic}
            onToggleSaveTrack={onToggleSaveTrack}
          />
        </div>
      )}

      {/* 7. ALL SONGS CRYSTAL TRACKLIST (Tap Any Row to Play/Pause — Zero Extra Row Buttons) */}
      {catalogView === 'songs' && (
        <section aria-label="Full Track Catalog" className="crystal-card rounded-[24px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-900/[0.07] text-xs text-slate-500 tabular-nums">
            Showing {paginatedQueueTracks.length} of {displayedQueueTracks.length}
          </div>

          <div className="max-h-[420px] overflow-y-auto overscroll-contain divide-y divide-slate-900/[0.07]">
            {musicQueueLoading ? (
              <div className="min-h-[260px] flex items-center justify-center p-8">
                <GlassStarLoader size="md" tone="light" label="Loading tracks..." />
              </div>
            ) : displayedQueueTracks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-3">
                <p>No tracks matched your search.</p>
                <button
                  type="button"
                  onClick={() => {
                    setQueueSearch('');
                    setQueueFilter('all');
                    setSelectedAppleAlbum('ALL');
                  }}
                  className="crystal-btn-blue h-9 px-4 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center"
                >
                  Reset
                </button>
              </div>
            ) : (
              <>
                {paginatedQueueTracks.map((item, rowIndex) => {
                  const actualIdx = item.index - 1;
                  const isCurrent = actualIdx === currentTrackIndex;
                  return (
                    <ModalStaggerItem
                      key={item.id}
                      index={rowIndex}
                      baseDelay={0.08}
                      staggerStep={0.02}
                    >
                      <div
                        ref={isCurrent ? activeTrackRowRef : null}
                        onClick={(e) => {
                          if (isCurrent) {
                            onTogglePlayMusic(e);
                          } else {
                            handlePickTrackAndShowIpod(actualIdx, true);
                          }
                        }}
                        className={`flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5 min-h-[58px] transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-gradient-to-r from-[#FF8652]/16 via-[#52D2FF]/10 to-transparent'
                            : 'hover:bg-white/65'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                          <span
                            className={`w-6 text-right text-[11px] font-mono tabular-nums shrink-0 ${
                              isCurrent ? 'text-[#F14C1A] font-bold' : 'text-slate-400'
                            }`}
                          >
                            {isCurrent && isPlaying ? '▶' : String(item.index).padStart(2, '0')}
                          </span>

                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-200 border border-white/95 shadow-sm shrink-0">
                            <img
                              src={item.artwork}
                              alt={item.title}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs sm:text-sm font-semibold truncate ${
                                isCurrent ? 'text-[#E8531E]' : 'text-[#141B27]'
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate flex items-center gap-1.5 tabular-nums mt-0.5">
                              <span>{item.artist}</span>
                              {item.album && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate max-w-[130px]">{item.album}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                          {isCurrent ? (isPlaying ? 'Playing' : 'Paused') : item.durationFormatted}
                        </span>
                      </div>
                    </ModalStaggerItem>
                  );
                })}

                {displayedQueueTracks.length > visibleCount && (
                  <div className="p-3.5 flex items-center justify-center bg-white/45">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 24)}
                      className="crystal-btn-glass h-9 px-4 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Show More ({displayedQueueTracks.length - visibleCount} left)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
