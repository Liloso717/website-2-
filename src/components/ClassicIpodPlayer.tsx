/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Disc3,
  Flame,
  GripHorizontal,
  GripVertical,
  Heart,
  Layers,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  RotateCcw,
  Search,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Star,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import { SongRatingMap, WheelSpinResult } from '../types';
import {
  loadIpodClickerEnabled,
  playIpodSound,
  saveIpodClickerEnabled,
  type IpodSoundType,
} from '../utils/ipodSounds';
import type { IpodFmRulerDialHandle, RadioBand } from './IpodFmRulerDial';
import { lazyWithRetry } from '../utils/lazyWithRetry';

import { StationList } from './music/StationList';

const FmRadioWidgetBody = lazyWithRetry(() =>
  import('./IpodFmRulerDial').then((m) => ({ default: m.FmRadioWidgetBody }))
);

function quickFmTrackToFreq(trackIndex: number, totalTracks: number): { ch: number; freq: number } {
  const ch =
    totalTracks > 1
      ? Math.round((((trackIndex % totalTracks) + totalTracks) % totalTracks) / (totalTracks - 1) * 99)
      : 0;
  return { ch, freq: +(88.1 + Math.max(0, Math.min(99, ch)) * 0.2).toFixed(1) };
}

export interface IpodColorTheme {
  id: string;
  name: string;
  swatchBg: string;
  shellBg: string;
  shellBorder: string;
  shellTopHighlight: string;
  wheelBg: string;
  wheelBorder: string;
  wheelIconColor: string;
  centerBg: string;
  centerBorder: string;
  accentHex: string;
}

export const IPOD_COLOR_THEMES: IpodColorTheme[] = [
  {
    id: 'silver',
    name: 'Classic Silver',
    swatchBg: 'linear-gradient(145deg, #F3F5F8 0%, #C6CCD4 100%)',
    shellBg: 'linear-gradient(168deg, #F2F4F7 0%, #D9DEE6 48%, #BCC3CE 100%)',
    shellBorder: 'rgba(255, 255, 255, 0.72)',
    shellTopHighlight: 'rgba(255, 255, 255, 0.85)',
    wheelBg: 'linear-gradient(160deg, #FFFFFF 0%, #ECEFF4 100%)',
    wheelBorder: 'rgba(148, 163, 184, 0.55)',
    wheelIconColor: '#475569',
    centerBg: 'linear-gradient(155deg, #E2E6EC 0%, #C4CBD6 100%)',
    centerBorder: 'rgba(148, 163, 184, 0.65)',
    accentHex: '#2563EB',
  },
  {
    id: 'black',
    name: 'Onyx Black',
    swatchBg: 'linear-gradient(145deg, #3F434C 0%, #111216 100%)',
    shellBg: 'linear-gradient(168deg, #32363E 0%, #1C1E24 48%, #101115 100%)',
    shellBorder: 'rgba(255, 255, 255, 0.16)',
    shellTopHighlight: 'rgba(255, 255, 255, 0.22)',
    wheelBg: 'linear-gradient(160deg, #272A31 0%, #17191E 100%)',
    wheelBorder: 'rgba(255, 255, 255, 0.12)',
    wheelIconColor: '#E2E8F0',
    centerBg: 'linear-gradient(155deg, #2D3139 0%, #16181D 100%)',
    centerBorder: 'rgba(255, 255, 255, 0.14)',
    accentHex: '#F59E0B',
  },
  {
    id: 'gold',
    name: 'Club Gold',
    swatchBg: 'linear-gradient(145deg, #F7DF94 0%, #A97D22 100%)',
    shellBg: 'linear-gradient(168deg, #F4DC96 0%, #D4AC4E 50%, #9E741E 100%)',
    shellBorder: 'rgba(255, 244, 204, 0.58)',
    shellTopHighlight: 'rgba(255, 248, 220, 0.72)',
    wheelBg: 'linear-gradient(160deg, #FDF9EE 0%, #EEE3C6 100%)',
    wheelBorder: 'rgba(146, 108, 32, 0.38)',
    wheelIconColor: '#5B400E',
    centerBg: 'linear-gradient(155deg, #E8C76A 0%, #B38728 100%)',
    centerBorder: 'rgba(120, 86, 18, 0.45)',
    accentHex: '#D97706',
  },
  {
    id: 'lime',
    name: 'Lime Green',
    swatchBg: 'linear-gradient(145deg, #A3DF53 0%, #68AD21 100%)',
    shellBg: 'linear-gradient(168deg, #98D748 0%, #7CC12F 52%, #64A420 100%)',
    shellBorder: 'rgba(232, 255, 198, 0.52)',
    shellTopHighlight: 'rgba(244, 255, 224, 0.7)',
    wheelBg: 'linear-gradient(160deg, #FFFFFF 0%, #EDF3E7 100%)',
    wheelBorder: 'rgba(83, 138, 22, 0.32)',
    wheelIconColor: '#3F6A12',
    centerBg: 'linear-gradient(155deg, #8ED03D 0%, #6EB124 100%)',
    centerBorder: 'rgba(83, 138, 22, 0.4)',
    accentHex: '#65A30D',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Blue',
    swatchBg: 'linear-gradient(145deg, #5CA0FF 0%, #1B48A8 100%)',
    shellBg: 'linear-gradient(168deg, #4E90F5 0%, #255EC9 50%, #163B8C 100%)',
    shellBorder: 'rgba(191, 219, 254, 0.48)',
    shellTopHighlight: 'rgba(219, 234, 254, 0.55)',
    wheelBg: 'linear-gradient(160deg, #F8FBFF 0%, #E2ECF9 100%)',
    wheelBorder: 'rgba(30, 64, 175, 0.35)',
    wheelIconColor: '#1E3A8A',
    centerBg: 'linear-gradient(155deg, #3B7BE3 0%, #1C47A6 100%)',
    centerBorder: 'rgba(191, 219, 254, 0.42)',
    accentHex: '#3B82F6',
  },
  {
    id: 'teal',
    name: 'Nashville Teal',
    swatchBg: 'linear-gradient(145deg, #3ED6CE 0%, #0D6B67 100%)',
    shellBg: 'linear-gradient(168deg, #32C5BE 0%, #138F89 50%, #0A5E5B 100%)',
    shellBorder: 'rgba(180, 245, 240, 0.44)',
    shellTopHighlight: 'rgba(204, 251, 247, 0.55)',
    wheelBg: 'linear-gradient(160deg, #F6FCFC 0%, #DFEFEF 100%)',
    wheelBorder: 'rgba(13, 107, 103, 0.35)',
    wheelIconColor: '#0E524F',
    centerBg: 'linear-gradient(155deg, #25B0A9 0%, #0D6C68 100%)',
    centerBorder: 'rgba(180, 245, 240, 0.38)',
    accentHex: '#14B8A6',
  },
  {
    id: 'orange',
    name: 'Sunset Orange',
    swatchBg: 'linear-gradient(145deg, #FF994D 0%, #B9430C 100%)',
    shellBg: 'linear-gradient(168deg, #FA8B3C 0%, #DE5B18 50%, #A63A09 100%)',
    shellBorder: 'rgba(255, 224, 194, 0.45)',
    shellTopHighlight: 'rgba(255, 235, 214, 0.55)',
    wheelBg: 'linear-gradient(160deg, #2A1D17 0%, #18100C 100%)',
    wheelBorder: 'rgba(255, 224, 194, 0.16)',
    wheelIconColor: '#FDE6D2',
    centerBg: 'linear-gradient(155deg, #EC6D24 0%, #B2400B 100%)',
    centerBorder: 'rgba(255, 214, 179, 0.32)',
    accentHex: '#EE6B20',
  },
  {
    id: 'crimson',
    name: 'Studio Red',
    swatchBg: 'linear-gradient(145deg, #F2525A 0%, #8C131A 100%)',
    shellBg: 'linear-gradient(168deg, #E6454D 0%, #BA1E26 50%, #7F1017 100%)',
    shellBorder: 'rgba(254, 202, 202, 0.42)',
    shellTopHighlight: 'rgba(254, 226, 226, 0.52)',
    wheelBg: 'linear-gradient(160deg, #221A1B 0%, #140F10 100%)',
    wheelBorder: 'rgba(255, 255, 255, 0.14)',
    wheelIconColor: '#F8FAFC',
    centerBg: 'linear-gradient(155deg, #CF2B33 0%, #8B1319 100%)',
    centerBorder: 'rgba(254, 202, 202, 0.34)',
    accentHex: '#EF4444',
  },
  {
    id: 'pink',
    name: 'Rose Pink',
    swatchBg: 'linear-gradient(145deg, #F9A2C2 0%, #AE3867 100%)',
    shellBg: 'linear-gradient(168deg, #F493B7 0%, #D9598A 50%, #A3315E 100%)',
    shellBorder: 'rgba(252, 231, 243, 0.5)',
    shellTopHighlight: 'rgba(253, 242, 248, 0.6)',
    wheelBg: 'linear-gradient(160deg, #FFF7FA 0%, #F2DFE8 100%)',
    wheelBorder: 'rgba(157, 23, 77, 0.28)',
    wheelIconColor: '#7A1B45',
    centerBg: 'linear-gradient(155deg, #E46B9A 0%, #AE3766 100%)',
    centerBorder: 'rgba(252, 231, 243, 0.45)',
    accentHex: '#EC4899',
  },
];

type IpodScreen =
  | 'nowPlaying'
  | 'mainMenu'
  | 'topSongs'
  | 'recent'
  | 'saved'
  | 'songs'
  | 'spinWheel'
  | 'colors';

type PlayerWidgetMode = 'ipod' | 'radio';

type IpodSpinMode = 'random' | 'artist' | 'hot' | 'vip';

const IPOD_WHEEL_WEDGES = [
  { label: 'RAP', color: '#E8531E' },
  { label: '00', color: '#1F7BF5' },
  { label: 'CLUB', color: '#14A383' },
  { label: 'POP', color: '#7C3AED' },
  { label: 'LATE', color: '#E59A0B' },
  { label: 'VIP', color: '#0284C7' },
  { label: 'HEAT', color: '#E11D48' },
  { label: 'FAN', color: '#059669' },
] as const;

const IPOD_SLICE_DEG = 360 / IPOD_WHEEL_WEDGES.length;

function getIpodWheelWedge(deg: number): number {
  const normalized = ((deg % 360) + 360) % 360;
  const pointerAngle = (360 - normalized) % 360;
  return Math.floor(pointerAngle / IPOD_SLICE_DEG) % IPOD_WHEEL_WEDGES.length;
}

type IpodPlatformFilter = 'all' | 'sc' | 'am';
type IpodSortMode = 'order' | 'popular' | 'recent' | 'alpha' | 'likes';
type IpodTopRankMode = 'hot' | 'plays' | 'likes';
type IpodRecentMode = 'drops' | 'played';

const IPOD_SORT_ORDER: IpodSortMode[] = ['order', 'popular', 'recent', 'alpha', 'likes'];
const IPOD_SORT_LABELS: Record<IpodSortMode, string> = {
  order: '#',
  popular: 'Top',
  recent: 'Recent',
  alpha: 'A–Z',
  likes: 'Likes',
};

const IPOD_TOP_RANK_ORDER: IpodTopRankMode[] = ['hot', 'plays', 'likes'];
const IPOD_TOP_RANK_LABELS: Record<IpodTopRankMode, string> = {
  hot: 'Hot',
  plays: 'Plays',
  likes: 'Likes',
};

const IPOD_COLOR_STORAGE_KEY = 'thewclubbiggs_ipod_color_v1';
const IPOD_WIDGET_MODE_STORAGE_KEY = 'thewclubbiggs_player_widget_mode_v1';
const IPOD_DECK_POS_STORAGE_KEY = 'thewclubbiggs_ipod_deck_pos_v1';
const IPOD_MINI_POS_STORAGE_KEY = 'thewclubbiggs_ipod_mini_pos_v1';
const IPOD_RECENT_PLAYED_STORAGE_KEY = 'thewclubbiggs_ipod_recent_played_v1';

interface WidgetPosition {
  x: number;
  y: number;
}

function loadSavedWidgetPos(storageKey: string): WidgetPosition | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WidgetPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function clampWidgetPos(
  x: number,
  y: number,
  width: number,
  height: number,
  margin = 10
): WidgetPosition {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.round(Math.min(maxX, Math.max(margin, x))),
    y: Math.round(Math.min(maxY, Math.max(margin, y))),
  };
}

function isInteractiveDragTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'button, a, input, textarea, select, [role="slider"], [data-ipod-wheel], [data-ipod-screen]'
    )
  );
}

function formatIpodTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatIpodPlays(plays?: number): string {
  if (!plays || !Number.isFinite(plays) || plays <= 0) return '0';
  if (plays >= 1_000_000) return `${(plays / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (plays >= 1_000) return `${(plays / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return plays.toLocaleString('en-US');
}

export interface ClassicIpodPlayerProps {
  tracks: SoundCloudTrackItem[];
  currentTrackIndex: number;
  trackTitle: string;
  trackArtist: string;
  trackArtwork?: string;
  isPlaying: boolean;
  playbackPercent: number;
  currentMs: number;
  durationMs: number;
  isMuted: boolean;
  playerVolume: number;
  heroScrollOpacity: number;
  mobileMenuOpen: boolean;
  hidden: boolean;
  onScrollToTop: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTogglePlay: (e?: React.MouseEvent | React.TouchEvent) => void;
  onSelectTrack: (index: number) => void;
  onSeekBarClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onToggleMute: () => void;
  onVolumeChange: (nextVolume: number) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onOpenFullPlayer: () => void;
  onMusicTouchStart?: (e: React.TouchEvent) => void;
  onMusicTouchEnd?: (e: React.TouchEvent) => void;
  bringUpTrigger?: number;
  expandWidgetTrigger?: number;
  collapseWidgetTrigger?: number;
  requestedWidgetMode?: { mode: 'ipod' | 'radio'; seq: number } | null;
  isModalOpen?: boolean;
  isMusicModalOpen?: boolean;
  isRoomModalOpen?: boolean;
  hideMiniBar?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  savedTrackIds?: string[];
  copiedKey?: string | null;
  shuffleMode?: boolean;
  autoAdvanceQueue?: boolean;
  songRatings?: SongRatingMap;
  onToggleSaveTrack?: (trackId: string, e?: React.MouseEvent) => void;
  onShareTrack?: (trackIdx?: number, mode?: 'link' | 'social', e?: React.MouseEvent) => void;
  onToggleShuffleMode?: (e?: React.MouseEvent) => void;
  onToggleAutoAdvanceQueue?: () => void;
  onRateSong?: (trackId: string, rating: number) => void;
  onWheelDiscover?: (trackIndex: number, result: WheelSpinResult) => void;
  dockInFooter?: boolean;
}

export const ClassicIpodPlayer = React.memo(function ClassicIpodPlayer({
  tracks,
  currentTrackIndex,
  trackTitle,
  trackArtist,
  trackArtwork,
  isPlaying,
  playbackPercent,
  currentMs,
  durationMs,
  isMuted,
  playerVolume,
  heroScrollOpacity,
  mobileMenuOpen,
  hidden,
  onScrollToTop,
  onPrevTrack,
  onNextTrack,
  onTogglePlay,
  onSelectTrack,
  onSeekBarClick,
  onToggleMute,
  onVolumeChange,
  onTriggerHaptic,
  onOpenFullPlayer,
  onMusicTouchStart,
  onMusicTouchEnd,
  bringUpTrigger = 0,
  expandWidgetTrigger = 0,
  collapseWidgetTrigger = 0,
  requestedWidgetMode = null,
  isModalOpen = false,
  isMusicModalOpen = false,
  isRoomModalOpen = false,
  hideMiniBar = false,
  onExpandedChange,
  savedTrackIds = [],
  copiedKey = null,
  shuffleMode = false,
  autoAdvanceQueue = true,
  songRatings = {},
  onToggleSaveTrack,
  onShareTrack,
  onToggleShuffleMode,
  onToggleAutoAdvanceQueue,
  onRateSong,
  onWheelDiscover,
  dockInFooter = false,
}: ClassicIpodPlayerProps) {
  const [footerExpanded, setFooterExpanded] = useState<boolean>(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktopViewport(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);
  const [selectedColorId, setSelectedColorId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(IPOD_COLOR_STORAGE_KEY);
      if (saved && IPOD_COLOR_THEMES.some((t) => t.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'silver';
  });

  const [clickerEnabled, setClickerEnabled] = useState<boolean>(() => loadIpodClickerEnabled());

  const playSfx = (type: IpodSoundType, opts?: { dir?: 1 | -1; level?: number }) => {
    playIpodSound(type, { ...opts, enabled: clickerEnabled && !isMuted });
  };

  const toggleClickerSound = () => {
    const next = !clickerEnabled;
    setClickerEnabled(next);
    saveIpodClickerEnabled(next);
    onTriggerHaptic(8);
    if (next) {
      playIpodSound('confirm', { enabled: true });
    }
  };

  const [desktopMinimized, setDesktopMinimized] = useState<boolean>(true);
  const [pinnedOpen, setPinnedOpen] = useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);
  const [screen, setScreen] = useState<IpodScreen>('nowPlaying');
  const [screenHistory, setScreenHistory] = useState<IpodScreen[]>([]);
  const [songQuery, setSongQuery] = useState<string>('');
  const [topPlatformFilter, setTopPlatformFilter] = useState<IpodPlatformFilter>('all');
  const [topRankMode, setTopRankMode] = useState<IpodTopRankMode>('hot');
  const [recentMode, setRecentMode] = useState<IpodRecentMode>('drops');
  const [recentPlatformFilter, setRecentPlatformFilter] = useState<IpodPlatformFilter>('all');
  const [allPlatformFilter, setAllPlatformFilter] = useState<IpodPlatformFilter>('all');
  const [songSortMode, setSongSortMode] = useState<IpodSortMode>('order');
  const [savedPlatformFilter, setSavedPlatformFilter] = useState<IpodPlatformFilter>('all');
  const [recentPlayedIds, setRecentPlayedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(IPOD_RECENT_PLAYED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((id): id is string => typeof id === 'string').slice(0, 30);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [widgetMode, setWidgetMode] = useState<PlayerWidgetMode>(() => {
    try {
      const saved = localStorage.getItem(IPOD_WIDGET_MODE_STORAGE_KEY);
      if (saved === 'radio' || saved === 'ipod') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'ipod';
  });

  const handleSelectWidgetMode = (nextMode: PlayerWidgetMode) => {
    if (nextMode === widgetMode) return;
    setWidgetMode(nextMode);
    onTriggerHaptic(8);
    playSfx(nextMode === 'radio' ? 'radioStatic' : 'select', { dir: 1 });
    try {
      localStorage.setItem(IPOD_WIDGET_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage errors
    }
  };

  const [miniRadioSmackJolt, setMiniRadioSmackJolt] = useState(false);
  const miniRadioJoltTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (miniRadioJoltTimerRef.current) window.clearTimeout(miniRadioJoltTimerRef.current);
    };
  }, []);

  const triggerMiniSmackJolt = () => {
    setMiniRadioSmackJolt(true);
    if (miniRadioJoltTimerRef.current) window.clearTimeout(miniRadioJoltTimerRef.current);
    miniRadioJoltTimerRef.current = window.setTimeout(() => setMiniRadioSmackJolt(false), 320);
  };

  const handleMiniPlayClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (widgetMode === 'radio' && !isPlaying) {
      triggerMiniSmackJolt();
      onTriggerHaptic([20, 14, 22]);
      playSfx('radioSmack');
      onTogglePlay(e);
      return;
    }

    playSfx('transport');
    onTogglePlay(e);
  };

  const [mainMenuCursor, setMainMenuCursor] = useState<number>(1);
  const [songCursor, setSongCursor] = useState<number>(currentTrackIndex);
  const [colorCursor, setColorCursor] = useState<number>(0);
  const songSearchInputRef = useRef<HTMLInputElement | null>(null);
  const fmDialRef = useRef<IpodFmRulerDialHandle | null>(null);
  const [tunedFmInfo, setTunedFmInfo] = useState<{
    band?: RadioBand;
    freq: number;
    stationName: string | null;
    channelIndex: number;
  } | null>(null);

  const activeFmDisplay = useMemo(() => {
    if (tunedFmInfo) return tunedFmInfo;
    const { ch, freq } = quickFmTrackToFreq(currentTrackIndex, tracks.length);
    return {
      band: 'fm' as RadioBand,
      freq,
      stationName: null,
      channelIndex: ch,
    };
  }, [tunedFmInfo, currentTrackIndex, tracks.length]);

  useEffect(() => {
    if (widgetMode === 'radio') return;
    const { ch, freq } = quickFmTrackToFreq(currentTrackIndex, tracks.length);
    setTunedFmInfo({
      band: 'fm',
      freq,
      stationName: null,
      channelIndex: ch,
    });
  }, [currentTrackIndex, tracks.length, widgetMode]);

  // Interactive iPod Spin Wheel state
  const [ipodSpinMode, setIpodSpinMode] = useState<IpodSpinMode>('random');
  const [ipodWheelSpinning, setIpodWheelSpinning] = useState<boolean>(false);
  const [ipodWheelDeg, setIpodWheelDeg] = useState<number>(0);
  const [ipodPointerKick, setIpodPointerKick] = useState<number>(0);
  const [ipodWheelResult, setIpodWheelResult] = useState<{
    trackIndex: number;
    title: string;
    artist: string;
    wedgeLabel: string;
  } | null>(null);
  const ipodWheelDegRef = useRef<number>(0);
  const ipodSpinRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (ipodSpinRafRef.current) window.cancelAnimationFrame(ipodSpinRafRef.current);
    };
  }, []);

  // Draggable & placeable coordinates (null = default docked corner / bottom-center)
  const [deckPos, setDeckPos] = useState<WidgetPosition | null>(() =>
    loadSavedWidgetPos(IPOD_DECK_POS_STORAGE_KEY)
  );
  const [miniPos, setMiniPos] = useState<WidgetPosition | null>(() =>
    loadSavedWidgetPos(IPOD_MINI_POS_STORAGE_KEY)
  );
  const [isDraggingDeck, setIsDraggingDeck] = useState(false);
  const [isDraggingMini, setIsDraggingMini] = useState(false);
  const desktopDeckRef = useRef<HTMLElement | null>(null);
  const mobileDeckRef = useRef<HTMLDivElement | null>(null);
  const miniBarRef = useRef<HTMLElement | null>(null);
  const deckDragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    latestPos: WidgetPosition | null;
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    width: 258,
    height: 430,
    latestPos: null,
  });
  const miniDragRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    width: number;
    height: number;
    latestPos: WidgetPosition | null;
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    originX: 0,
    originY: 0,
    width: 190,
    height: 34,
    latestPos: null,
  });

  // Re-clamp persisted positions cleanly whenever viewport resizes
  useEffect(() => {
    const handleResize = () => {
      setDeckPos((prev) => {
        if (!prev) return prev;
        const rect =
          desktopDeckRef.current?.getBoundingClientRect() ||
          mobileDeckRef.current?.getBoundingClientRect();
        return clampWidgetPos(prev.x, prev.y, rect?.width || 260, rect?.height || 430);
      });
      setMiniPos((prev) => {
        if (!prev) return prev;
        const rect = miniBarRef.current?.getBoundingClientRect();
        return clampWidgetPos(prev.x, prev.y, rect?.width || 190, rect?.height || 34);
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const persistWidgetPos = (key: string, pos: WidgetPosition | null) => {
    try {
      if (pos) {
        localStorage.setItem(key, JSON.stringify(pos));
      } else {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleResetDeckPos = () => {
    setDeckPos(null);
    persistWidgetPos(IPOD_DECK_POS_STORAGE_KEY, null);
    onTriggerHaptic(8);
  };

  const handleResetMiniPos = () => {
    setMiniPos(null);
    persistWidgetPos(IPOD_MINI_POS_STORAGE_KEY, null);
    onTriggerHaptic(8);
  };

  const handleDeckPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    containerEl: HTMLElement | null,
    forceHandle = false
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!forceHandle && isInteractiveDragTarget(e.target)) return;
    if (!containerEl) return;

    const rect = containerEl.getBoundingClientRect();
    deckDragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      latestPos: null,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture optional
    }
    if (forceHandle) {
      e.preventDefault();
    }
  };

  const handleDeckPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = deckDragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;
    if (!state.moved && Math.hypot(dx, dy) < 4) return;

    if (!state.moved) {
      state.moved = true;
      setIsDraggingDeck(true);
      onTriggerHaptic(6);
    }

    const clamped = clampWidgetPos(
      state.originX + dx,
      state.originY + dy,
      state.width,
      state.height
    );
    state.latestPos = clamped;
    setDeckPos(clamped);
  };

  const handleDeckPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const state = deckDragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (state.moved && state.latestPos) {
      persistWidgetPos(IPOD_DECK_POS_STORAGE_KEY, state.latestPos);
      onTriggerHaptic(6);
    }
    setIsDraggingDeck(false);
  };

  const handleMiniPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    forceHandle = false
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!forceHandle && isInteractiveDragTarget(e.target)) return;
    const containerEl = miniBarRef.current;
    if (!containerEl) return;

    const rect = containerEl.getBoundingClientRect();
    miniDragRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
      latestPos: null,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture optional
    }
    if (forceHandle) {
      e.preventDefault();
    }
  };

  const handleMiniPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = miniDragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startClientX;
    const dy = e.clientY - state.startClientY;
    if (!state.moved && Math.hypot(dx, dy) < 4) return;

    if (!state.moved) {
      state.moved = true;
      setIsDraggingMini(true);
      onTriggerHaptic(6);
    }

    const clamped = clampWidgetPos(
      state.originX + dx,
      state.originY + dy,
      state.width,
      state.height
    );
    state.latestPos = clamped;
    setMiniPos(clamped);
  };

  const handleMiniPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const state = miniDragRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (state.moved && state.latestPos) {
      persistWidgetPos(IPOD_MINI_POS_STORAGE_KEY, state.latestPos);
      onTriggerHaptic(6);
    }
    setIsDraggingMini(false);
  };

  // Soft bring-up when a song is picked in the Music tab:
  // keeps desktop widget expanded & live beside the Music tab without covering mobile browse list
  useEffect(() => {
    if (bringUpTrigger <= 0) return;
    setScreen('nowPlaying');
    if (dockInFooter) return;
    setDesktopMinimized(false);
    setPinnedOpen(true);
  }, [bringUpTrigger, dockInFooter]);

  // Explicit "Open iPod Widget" click: opens full interactive iPod on both desktop & mobile
  useEffect(() => {
    if (expandWidgetTrigger <= 0) return;
    setScreen('nowPlaying');
    if (dockInFooter) {
      setMobileOpen(true);
      return;
    }
    setDesktopMinimized(false);
    setPinnedOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileOpen(true);
    }
  }, [expandWidgetTrigger, dockInFooter]);

  // External collapse request (e.g., tapping Biggs's 3D iPod in the Villa keeps him unobstructed!)
  useEffect(() => {
    if (collapseWidgetTrigger <= 0) return;
    setMobileOpen(false);
    setDesktopMinimized(true);
    setPinnedOpen(false);
  }, [collapseWidgetTrigger]);

  // External mode request (e.g., tapping the 3D Radio vs 3D iPod inside the 3D House)
  useEffect(() => {
    if (!requestedWidgetMode || requestedWidgetMode.seq <= 0) return;
    setWidgetMode(requestedWidgetMode.mode);
    setScreen('nowPlaying');
    try {
      localStorage.setItem(IPOD_WIDGET_MODE_STORAGE_KEY, requestedWidgetMode.mode);
    } catch {
      // Ignore storage errors
    }
  }, [requestedWidgetMode]);

  const [showVolumeHud, setShowVolumeHud] = useState<boolean>(false);
  const volumeHudTimerRef = useRef<number | null>(null);

  // Circular Click Wheel Drag Physics (for iPod Classic)
  const wheelElRef = useRef<HTMLDivElement | null>(null);
  const wheelDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastAngle: number;
    accumDeg: number;
    didDrag: boolean;
  }>({
    active: false,
    pointerId: null,
    lastAngle: 0,
    accumDeg: 0,
    didDrag: false,
  });
  const [wheelSpinGlow, setWheelSpinGlow] = useState<boolean>(false);

  const activeRowRef = useRef<HTMLButtonElement | null>(null);

  // Shared props for every highlightable song row (Songs, Saved, Top, Recent lists)
  const songRowProps = (listIdx: number, originalIndex: number, isHighlighted: boolean) => ({
    ref: isHighlighted ? activeRowRef : null,
    type: 'button' as const,
    onClick: () => {
      playSfx('confirm');
      onSelectTrack(originalIndex);
    },
    onMouseEnter: () => setSongCursor(listIdx),
    className: `w-full px-2 py-1.5 flex items-center justify-between gap-1.5 text-left cursor-pointer border-0 ${
      isHighlighted ? 'text-white font-semibold' : 'text-[#1E293B] bg-transparent hover:bg-[#DCE6F2]'
    }`,
    style: isHighlighted
      ? { background: 'linear-gradient(180deg, #5AA3FF 0%, #1E6CE0 100%)' }
      : undefined,
  });

  const isScrolledDown = heroScrollOpacity < 0.4;
  // On Hero: open at top, collapses on scroll unless pinned.
  // In Music tab: stays open right beside the tracklist unless minimized!
  // In other modals: docks cleanly as a floating mini-widget pill unless explicitly pinned open!
  const isDesktopCollapsed = isMusicModalOpen
    ? desktopMinimized
    : isModalOpen
    ? desktopMinimized || !pinnedOpen
    : desktopMinimized || (isScrolledDown && !pinnedOpen);
  const isWidgetExpanded =
    !hidden && !dockInFooter && (isDesktopViewport ? !isDesktopCollapsed : mobileOpen);
  useEffect(() => {
    onExpandedChange?.(isWidgetExpanded);
  }, [isWidgetExpanded, onExpandedChange]);
  const currentTrackObj = tracks[currentTrackIndex] || tracks[0];
  const isCurrentSaved = currentTrackObj ? savedTrackIds.includes(currentTrackObj.id) : false;
  const currentRating = currentTrackObj ? songRatings[currentTrackObj.id] || 0 : 0;

  const theme =
    IPOD_COLOR_THEMES.find((t) => t.id === selectedColorId) || IPOD_COLOR_THEMES[0];

  // Record recently played tracks whenever active track changes
  useEffect(() => {
    if (!currentTrackObj?.id) return;
    setRecentPlayedIds((prev) => {
      if (prev[0] === currentTrackObj.id) return prev;
      const next = [currentTrackObj.id, ...prev.filter((id) => id !== currentTrackObj.id)].slice(
        0,
        30
      );
      try {
        localStorage.setItem(IPOD_RECENT_PLAYED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [currentTrackObj?.id]);

  // Precompute per-platform popularity rank, normalized platform heat (0-100), and recency score
  const trackInsights = useMemo(() => {
    const scRanked = tracks
      .map((track, originalIndex) => ({ track, originalIndex }))
      .filter(({ track }) => track.source !== 'apple_music')
      .sort((a, b) => (b.track.plays || 0) - (a.track.plays || 0) || (b.track.likes || 0) - (a.track.likes || 0));

    const amRanked = tracks
      .map((track, originalIndex) => ({ track, originalIndex }))
      .filter(({ track }) => track.source === 'apple_music')
      .sort((a, b) => (b.track.plays || 0) - (a.track.plays || 0) || (b.track.likes || 0) - (a.track.likes || 0));

    const maxScPlays = Math.max(1, scRanked[0]?.track.plays || 1);
    const maxAmPlays = Math.max(1, amRanked[0]?.track.plays || 1);
    const maxScLikes = Math.max(1, ...scRanked.map((x) => x.track.likes || 0));
    const maxAmLikes = Math.max(1, ...amRanked.map((x) => x.track.likes || 0));

    const map = new Map<
      string,
      {
        platform: 'sc' | 'am';
        platformRank: number;
        heatPercent: number;
        likeHeatPercent: number;
        recencyScore: number;
      }
    >();

    const getRecencyScore = (track: SoundCloudTrackItem, originalIndex: number) => {
      if (track.releaseDate) {
        const parsed = Date.parse(track.releaseDate);
        if (Number.isFinite(parsed)) return parsed;
      }
      if (typeof track.scId === 'number' && Number.isFinite(track.scId) && track.scId > 0) {
        return track.scId;
      }
      return originalIndex;
    };

    scRanked.forEach(({ track, originalIndex }, rankIdx) => {
      const ratio = (track.plays || 0) / maxScPlays;
      const likeRatio = (track.likes || 0) / maxScLikes;
      map.set(track.id, {
        platform: 'sc',
        platformRank: rankIdx + 1,
        heatPercent: track.plays > 0 ? Math.max(8, Math.round(Math.pow(ratio, 0.7) * 100)) : 4,
        likeHeatPercent:
          track.likes > 0 ? Math.max(10, Math.round(Math.pow(likeRatio, 0.75) * 100)) : 4,
        recencyScore: getRecencyScore(track, originalIndex),
      });
    });

    amRanked.forEach(({ track, originalIndex }, rankIdx) => {
      const ratio = (track.plays || 0) / maxAmPlays;
      const likeRatio = (track.likes || 0) / maxAmLikes;
      map.set(track.id, {
        platform: 'am',
        platformRank: rankIdx + 1,
        heatPercent: track.plays > 0 ? Math.max(8, Math.round(Math.pow(ratio, 0.7) * 100)) : 4,
        likeHeatPercent:
          track.likes > 0 ? Math.max(10, Math.round(Math.pow(likeRatio, 0.75) * 100)) : 4,
        recencyScore: getRecencyScore(track, originalIndex),
      });
    });

    return {
      map,
      scCount: scRanked.length,
      amCount: amRanked.length,
    };
  }, [tracks]);

  const sortTrackEntries = (
    entries: { track: SoundCloudTrackItem; originalIndex: number }[],
    mode: IpodSortMode
  ) => {
    const copy = [...entries];
    if (mode === 'order') {
      return copy.sort((a, b) => a.originalIndex - b.originalIndex);
    }
    if (mode === 'popular') {
      return copy.sort((a, b) => {
        const aHeat = trackInsights.map.get(a.track.id)?.heatPercent || 0;
        const bHeat = trackInsights.map.get(b.track.id)?.heatPercent || 0;
        if (bHeat !== aHeat) return bHeat - aHeat;
        return (b.track.plays || 0) - (a.track.plays || 0);
      });
    }
    if (mode === 'recent') {
      return copy.sort((a, b) => {
        const aRec = trackInsights.map.get(a.track.id)?.recencyScore || 0;
        const bRec = trackInsights.map.get(b.track.id)?.recencyScore || 0;
        return bRec - aRec;
      });
    }
    if (mode === 'likes') {
      return copy.sort(
        (a, b) =>
          (b.track.likes || 0) - (a.track.likes || 0) ||
          (b.track.plays || 0) - (a.track.plays || 0)
      );
    }
    return copy.sort((a, b) => a.track.title.localeCompare(b.track.title));
  };

  const filterByPlatform = (
    entries: { track: SoundCloudTrackItem; originalIndex: number }[],
    platform: IpodPlatformFilter
  ) => {
    if (platform === 'all') return entries;
    if (platform === 'am') return entries.filter(({ track }) => track.source === 'apple_music');
    return entries.filter(({ track }) => track.source !== 'apple_music');
  };

  // Unified Top Songs (All platforms together OR filtered to SC / AM)
  const topDisplayEntries = useMemo(() => {
    const all = tracks.map((track, originalIndex) => ({ track, originalIndex }));
    const scoped = filterByPlatform(all, topPlatformFilter);

    if (topRankMode === 'likes') {
      return [...scoped].sort(
        (a, b) =>
          (b.track.likes || 0) - (a.track.likes || 0) ||
          (b.track.plays || 0) - (a.track.plays || 0)
      );
    }
    if (topRankMode === 'plays' || topPlatformFilter !== 'all') {
      return [...scoped].sort(
        (a, b) =>
          (b.track.plays || 0) - (a.track.plays || 0) ||
          (b.track.likes || 0) - (a.track.likes || 0)
      );
    }
    // Cross-platform "Hot": ranks by platform-normalized popularity so #1 SC & #1 AM rise together!
    return [...scoped].sort((a, b) => {
      const aMeta = trackInsights.map.get(a.track.id);
      const bMeta = trackInsights.map.get(b.track.id);
      const heatDiff = (bMeta?.heatPercent || 0) - (aMeta?.heatPercent || 0);
      if (heatDiff !== 0) return heatDiff;
      const rankDiff = (aMeta?.platformRank || 999) - (bMeta?.platformRank || 999);
      if (rankDiff !== 0) return rankDiff;
      return (b.track.plays || 0) - (a.track.plays || 0);
    });
  }, [tracks, topPlatformFilter, topRankMode, trackInsights]);

  // Recent Songs: either Newest Drops (by upload/release recency) or Recently Played
  const recentDisplayEntries = useMemo(() => {
    const all = tracks.map((track, originalIndex) => ({ track, originalIndex }));
    if (recentMode === 'played') {
      const byId = new Map(all.map((entry) => [entry.track.id, entry]));
      const playedEntries = recentPlayedIds
        .map((id) => byId.get(id))
        .filter((entry): entry is { track: SoundCloudTrackItem; originalIndex: number } => Boolean(entry));
      return filterByPlatform(playedEntries, recentPlatformFilter);
    }
    const scoped = filterByPlatform(all, recentPlatformFilter);
    return sortTrackEntries(scoped, 'recent');
  }, [tracks, recentMode, recentPlayedIds, recentPlatformFilter, trackInsights]);

  const savedSongEntries = useMemo(() => {
    if (!savedTrackIds.length) return [];
    const savedSet = new Set(savedTrackIds);
    const base = tracks
      .map((track, originalIndex) => ({ track, originalIndex }))
      .filter(({ track }) => savedSet.has(track.id));
    return sortTrackEntries(filterByPlatform(base, savedPlatformFilter), songSortMode);
  }, [tracks, savedTrackIds, savedPlatformFilter, songSortMode, trackInsights]);

  const mainMenuItems = useMemo(
    () => [
      { id: 'nowPlaying' as const, label: 'Now Playing', meta: isPlaying ? 'Live' : '' },
      {
        id: 'switchRadio' as const,
        label: 'AM / FM Radio Widget',
        meta:
          activeFmDisplay.band === 'am'
            ? `${Math.round(activeFmDisplay.freq)} AM`
            : `${activeFmDisplay.freq.toFixed(1)} FM`,
      },
      { id: 'spinWheel' as const, label: 'Spin Wheel · Surprise', meta: 'Spin' },
      {
        id: 'topAll' as const,
        label: 'Top Songs · All (SC + AM)',
        meta: `${tracks.length}`,
      },
      {
        id: 'topSC' as const,
        label: 'Top on SoundCloud',
        meta: `${trackInsights.scCount}`,
      },
      {
        id: 'topAM' as const,
        label: 'Top on Apple Music',
        meta: `${trackInsights.amCount}`,
      },
      {
        id: 'recent' as const,
        label: 'Recent Drops & Played',
        meta: `${recentPlayedIds.length > 0 ? recentPlayedIds.length : tracks.length}`,
      },
      { id: 'songs' as const, label: 'All Songs · Sort & Filter', meta: `${tracks.length}` },
      { id: 'saved' as const, label: 'Saved Songs', meta: `${savedTrackIds.length}` },
      { id: 'albums' as const, label: 'Mixtapes Crate', meta: '' },
      { id: 'colors' as const, label: 'Finish Color', meta: theme.name.split(' ')[0] },
      { id: 'clicker' as const, label: 'Clicker Sound', meta: clickerEnabled ? 'On' : 'Off' },
    ],
    [
      isPlaying,
      activeFmDisplay.freq,
      tracks.length,
      trackInsights.scCount,
      trackInsights.amCount,
      recentPlayedIds.length,
      savedTrackIds.length,
      theme.name,
      clickerEnabled,
    ]
  );

  const filteredSongEntries = useMemo(() => {
    const q = songQuery.trim().toLowerCase();
    const mapped = filterByPlatform(
      tracks.map((track, originalIndex) => ({ track, originalIndex })),
      allPlatformFilter
    );
    const searched = !q
      ? mapped
      : mapped.filter(({ track, originalIndex }) => {
          const numQuery = q.replace(/^#/, '');
          const platformText = track.source === 'apple_music' ? 'apple music am' : 'soundcloud sc';
          return (
            track.title.toLowerCase().includes(q) ||
            (track.artist || '').toLowerCase().includes(q) ||
            (track.artistHandle || '').toLowerCase().includes(q) ||
            (track.album || '').toLowerCase().includes(q) ||
            (track.genre || '').toLowerCase().includes(q) ||
            platformText.includes(q) ||
            String(originalIndex + 1) === numQuery
          );
        });
    return sortTrackEntries(searched, songSortMode);
  }, [tracks, songQuery, allPlatformFilter, songSortMode, trackInsights]);

  const cycleSongSortMode = () => {
    onTriggerHaptic(6);
    playSfx('click', { dir: 1 });
    setSongSortMode((prev) => {
      const idx = IPOD_SORT_ORDER.indexOf(prev);
      return IPOD_SORT_ORDER[(idx + 1) % IPOD_SORT_ORDER.length];
    });
    setSongCursor(0);
  };

  const cycleTopRankMode = () => {
    onTriggerHaptic(6);
    playSfx('click', { dir: 1 });
    setTopRankMode((prev) => {
      const idx = IPOD_TOP_RANK_ORDER.indexOf(prev);
      return IPOD_TOP_RANK_ORDER[(idx + 1) % IPOD_TOP_RANK_ORDER.length];
    });
    setSongCursor(0);
  };

  const navigateScreen = (next: IpodScreen) => {
    setScreen((prev) => {
      if (prev === next) return prev;
      setScreenHistory((hist) => [...hist.slice(-11), prev]);
      return next;
    });
  };

  const handleGoBack = () => {
    onTriggerHaptic(8);
    playSfx('menu');
    setScreenHistory((hist) => {
      if (hist.length > 0) {
        const previousScreen = hist[hist.length - 1];
        setScreen(previousScreen);
        return hist.slice(0, -1);
      }
      setScreen((curr) => (curr === 'mainMenu' ? 'nowPlaying' : 'mainMenu'));
      return hist;
    });
  };

  const openSongSearch = () => {
    onTriggerHaptic(8);
    playSfx('select');
    navigateScreen('songs');
    window.setTimeout(() => {
      songSearchInputRef.current?.focus();
    }, 60);
  };

  const handleSelectColor = (colorId: string) => {
    setSelectedColorId(colorId);
    onTriggerHaptic(6);
    playSfx('confirm');
    try {
      localStorage.setItem(IPOD_COLOR_STORAGE_KEY, colorId);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    if (screen === 'songs') {
      const currentPos = filteredSongEntries.findIndex((e) => e.originalIndex === currentTrackIndex);
      setSongCursor(currentPos >= 0 ? currentPos : 0);
    } else if (screen === 'topSongs' || screen === 'recent' || screen === 'saved') {
      setSongCursor(0);
    } else if (screen === 'colors') {
      const idx = IPOD_COLOR_THEMES.findIndex((t) => t.id === selectedColorId);
      setColorCursor(idx >= 0 ? idx : 0);
    }
  }, [screen, currentTrackIndex, selectedColorId]);

  useEffect(() => {
    if (
      (screen === 'songs' ||
        screen === 'topSongs' ||
        screen === 'recent' ||
        screen === 'saved' ||
        screen === 'mainMenu' ||
        screen === 'colors') &&
      activeRowRef.current
    ) {
      activeRowRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [songCursor, mainMenuCursor, colorCursor, screen]);

  useEffect(() => {
    if (hidden && mobileOpen) {
      setMobileOpen(false);
    }
  }, [hidden, mobileOpen]);

  useEffect(() => {
    return () => {
      if (volumeHudTimerRef.current) window.clearTimeout(volumeHudTimerRef.current);
    };
  }, []);

  const triggerVolumeHud = (nextVol: number) => {
    onVolumeChange(nextVol);
    setShowVolumeHud(true);
    if (volumeHudTimerRef.current) window.clearTimeout(volumeHudTimerRef.current);
    volumeHudTimerRef.current = window.setTimeout(() => {
      setShowVolumeHud(false);
    }, 1500);
  };

  const handleIpodSpin = () => {
    if (ipodWheelSpinning || tracks.length === 0) return;
    onTriggerHaptic([10, 20, 10]);
    playSfx('select');
    setIpodWheelSpinning(true);

    // Build candidate pool based on selected iPod Spin Mode
    const indexed = tracks.map((track, originalIndex) => ({ track, originalIndex }));
    let pool = indexed;
    if (ipodSpinMode === 'artist') {
      const mrbiggs = indexed.filter(({ track }) =>
        (track.artist || '').toLowerCase().includes('mrbiggs') ||
        (track.artist || '').toLowerCase().includes('thewclub')
      );
      if (mrbiggs.length > 0) pool = mrbiggs;
    } else if (ipodSpinMode === 'hot') {
      pool = [...indexed]
        .sort((a, b) => (b.track.plays || 0) - (a.track.plays || 0))
        .slice(0, Math.max(8, Math.ceil(indexed.length * 0.25)));
    } else if (ipodSpinMode === 'vip') {
      const amOrLiked = indexed.filter(
        ({ track }) => track.source === 'apple_music' || (track.likes || 0) > 0
      );
      if (amOrLiked.length > 0) pool = amOrLiked;
    }

    // Avoid repeating the exact same track if pool has >1
    const filteredPool =
      pool.length > 1 ? pool.filter((e) => e.originalIndex !== currentTrackIndex) : pool;
    const chosen = filteredPool[Math.floor(Math.random() * filteredPool.length)] || indexed[0];

    const startDeg = ipodWheelDegRef.current;
    const extraSpins = 4 + Math.floor(Math.random() * 3);
    const randomOffset = Math.random() * 360;
    const targetDeg = startDeg + extraSpins * 360 + randomOffset;
    const duration = 2250;
    const startTime = performance.now();
    let lastWedge = getIpodWheelWedge(startDeg);

    const animateSpin = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth quintic ease-out for mechanical roulette deceleration
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentDeg = startDeg + (targetDeg - startDeg) * eased;
      ipodWheelDegRef.current = currentDeg;
      setIpodWheelDeg(currentDeg);

      const wedge = getIpodWheelWedge(currentDeg);
      if (wedge !== lastWedge) {
        lastWedge = wedge;
        playSfx('click', { dir: 1 });
        setIpodPointerKick(-18);
        window.setTimeout(() => setIpodPointerKick(0), 65);
      }

      if (t < 1) {
        ipodSpinRafRef.current = window.requestAnimationFrame(animateSpin);
      } else {
        setIpodWheelSpinning(false);
        playSfx('confirm');
        onTriggerHaptic([12, 30, 18]);
        const landedWedge = IPOD_WHEEL_WEDGES[getIpodWheelWedge(currentDeg)];
        const resultObj = {
          trackIndex: chosen.originalIndex,
          title: chosen.track.title,
          artist: chosen.track.artist || 'Thewclubbiggs',
          wedgeLabel: landedWedge.label,
        };
        setIpodWheelResult(resultObj);

        if (onWheelDiscover) {
          onWheelDiscover(chosen.originalIndex, {
            trackId: chosen.track.id,
            title: chosen.track.title,
            artist: chosen.track.artist || 'Thewclubbiggs',
            genre: chosen.track.genre || 'Club Vault',
            mode:
              ipodSpinMode === 'artist'
                ? 'artist'
                : ipodSpinMode === 'hot'
                ? 'genre'
                : ipodSpinMode === 'vip'
                ? 'exclusive'
                : 'random',
            trackIndex: chosen.originalIndex,
            artwork: chosen.track.artwork || '',
          });
        } else {
          onSelectTrack(chosen.originalIndex);
        }
      }
    };

    ipodSpinRafRef.current = window.requestAnimationFrame(animateSpin);
  };

  const stepWheelDirection = (dir: 1 | -1) => {
    onTriggerHaptic(5);
    if (screen === 'spinWheel') {
      if (!ipodWheelSpinning) {
        handleIpodSpin();
      }
      return;
    }
    if (screen === 'mainMenu') {
      playSfx('click', { dir });
      setMainMenuCursor((prev) => (prev + dir + mainMenuItems.length) % mainMenuItems.length);
    } else if (screen === 'songs') {
      if (filteredSongEntries.length > 0) {
        playSfx('click', { dir });
        setSongCursor((prev) => (prev + dir + filteredSongEntries.length) % filteredSongEntries.length);
      }
    } else if (screen === 'topSongs') {
      if (topDisplayEntries.length > 0) {
        playSfx('click', { dir });
        setSongCursor((prev) => (prev + dir + topDisplayEntries.length) % topDisplayEntries.length);
      }
    } else if (screen === 'recent') {
      if (recentDisplayEntries.length > 0) {
        playSfx('click', { dir });
        setSongCursor(
          (prev) => (prev + dir + recentDisplayEntries.length) % recentDisplayEntries.length
        );
      }
    } else if (screen === 'saved') {
      if (savedSongEntries.length > 0) {
        playSfx('click', { dir });
        setSongCursor((prev) => (prev + dir + savedSongEntries.length) % savedSongEntries.length);
      }
    } else if (screen === 'colors') {
      playSfx('click', { dir });
      setColorCursor((prev) => {
        const nextIdx = (prev + dir + IPOD_COLOR_THEMES.length) % IPOD_COLOR_THEMES.length;
        setSelectedColorId(IPOD_COLOR_THEMES[nextIdx].id);
        try {
          localStorage.setItem(IPOD_COLOR_STORAGE_KEY, IPOD_COLOR_THEMES[nextIdx].id);
        } catch {}
        return nextIdx;
      });
    } else if (screen === 'nowPlaying') {
      const nextVol = Math.max(0, Math.min(100, playerVolume + dir * 6));
      playSfx('volume', { level: nextVol });
      triggerVolumeHud(nextVol);
    }
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = wheelElRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < rect.width * 0.2) return;

    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    wheelDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      lastAngle: angle,
      accumDeg: 0,
      didDrag: false,
    };
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!wheelDragRef.current.active) return;
    const el = wheelElRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;

    let delta = angle - wheelDragRef.current.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    wheelDragRef.current.lastAngle = angle;
    wheelDragRef.current.accumDeg += delta;

    const stepThreshold = 18;
    if (Math.abs(wheelDragRef.current.accumDeg) >= stepThreshold) {
      if (!wheelDragRef.current.didDrag) {
        wheelDragRef.current.didDrag = true;
        setWheelSpinGlow(true);
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
      }
      const dir: 1 | -1 = wheelDragRef.current.accumDeg > 0 ? 1 : -1;
      wheelDragRef.current.accumDeg = 0;
      stepWheelDirection(dir);
    }
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!wheelDragRef.current.active) return;
    const el = wheelElRef.current;
    if (el && wheelDragRef.current.pointerId !== null) {
      try {
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
    wheelDragRef.current.active = false;
    wheelDragRef.current.pointerId = null;
    setWheelSpinGlow(false);
    window.setTimeout(() => {
      wheelDragRef.current.didDrag = false;
    }, 30);
  };

  const handleMenuPress = () => {
    if (wheelDragRef.current.didDrag) return;
    if (screen === 'nowPlaying') {
      onTriggerHaptic(8);
      playSfx('menu');
      navigateScreen('mainMenu');
    } else {
      handleGoBack();
    }
  };

  const handleWheelLeft = () => {
    if (wheelDragRef.current.didDrag) return;
    onTriggerHaptic(6);
    playSfx('transport');
    onPrevTrack();
  };

  const handleWheelRight = () => {
    if (wheelDragRef.current.didDrag) return;
    onTriggerHaptic(6);
    playSfx('transport');
    onNextTrack();
  };

  const openMainMenuItem = (id: (typeof mainMenuItems)[number]['id']) => {
    if (id === 'clicker') {
      toggleClickerSound();
      return;
    }
    if (id === 'switchRadio') {
      handleSelectWidgetMode('radio');
      return;
    }
    playSfx('select');
    if (id === 'albums') {
      setMobileOpen(false);
      onOpenFullPlayer();
    } else if (id === 'topAll') {
      setTopPlatformFilter('all');
      navigateScreen('topSongs');
      setSongCursor(0);
    } else if (id === 'topSC') {
      setTopPlatformFilter('sc');
      navigateScreen('topSongs');
      setSongCursor(0);
    } else if (id === 'topAM') {
      setTopPlatformFilter('am');
      navigateScreen('topSongs');
      setSongCursor(0);
    } else if (id === 'songs') {
      openSongSearch();
    } else {
      navigateScreen(id);
      setSongCursor(0);
    }
  };

  const handleCenterPress = (e: React.MouseEvent) => {
    e.stopPropagation();
    onTriggerHaptic(10);
    if (screen === 'mainMenu') {
      const item = mainMenuItems[mainMenuCursor];
      if (!item) return;
      openMainMenuItem(item.id);
    } else if (screen === 'songs') {
      const pickedEntry = filteredSongEntries[songCursor] || filteredSongEntries[0];
      if (pickedEntry) {
        playSfx('confirm');
        onSelectTrack(pickedEntry.originalIndex);
      }
    } else if (screen === 'topSongs') {
      const pickedEntry = topDisplayEntries[songCursor] || topDisplayEntries[0];
      if (pickedEntry) {
        playSfx('confirm');
        onSelectTrack(pickedEntry.originalIndex);
      }
    } else if (screen === 'recent') {
      const pickedEntry = recentDisplayEntries[songCursor] || recentDisplayEntries[0];
      if (pickedEntry) {
        playSfx('confirm');
        onSelectTrack(pickedEntry.originalIndex);
      }
    } else if (screen === 'saved') {
      const pickedEntry = savedSongEntries[songCursor] || savedSongEntries[0];
      if (pickedEntry) {
        playSfx('confirm');
        onSelectTrack(pickedEntry.originalIndex);
      }
    } else if (screen === 'spinWheel') {
      handleIpodSpin();
    } else if (screen === 'colors') {
      const picked = IPOD_COLOR_THEMES[colorCursor];
      if (picked) handleSelectColor(picked.id);
    } else {
      playSfx('transport');
      onTogglePlay(e);
    }
  };

  const clampedPercent = Math.min(100, Math.max(0, playbackPercent || 0));
  const remainingMs = Math.max(0, (durationMs || 0) - (currentMs || 0));

  const screenTitle =
    screen === 'nowPlaying'
      ? 'Now Playing'
      : screen === 'mainMenu'
      ? 'iPod Classic'
      : screen === 'spinWheel'
      ? 'Spin Wheel'
      : screen === 'topSongs'
      ? topPlatformFilter === 'all'
        ? `Top All · ${IPOD_TOP_RANK_LABELS[topRankMode]}`
        : topPlatformFilter === 'sc'
        ? `Top SC (${topDisplayEntries.length})`
        : `Top AM (${topDisplayEntries.length})`
      : screen === 'recent'
      ? recentMode === 'played'
        ? `Played (${recentDisplayEntries.length})`
        : `Recent Drops (${recentDisplayEntries.length})`
      : screen === 'saved'
      ? `Saved (${savedSongEntries.length})`
      : screen === 'songs'
      ? songQuery.trim()
        ? `Search (${filteredSongEntries.length})`
        : `All · ${IPOD_SORT_LABELS[songSortMode]}`
      : 'Finish Color';

  const renderPlatformBadge = (
    track: SoundCloudTrackItem,
    isHighlighted: boolean,
    showRankWhenPopular = true
  ) => {
    const insight = trackInsights.map.get(track.id);
    const isAM = insight?.platform === 'am' || track.source === 'apple_music';
    const rank = insight?.platformRank;
    const isTop10 = Boolean(showRankWhenPopular && rank && rank <= 10);
    const label = isAM ? (isTop10 ? `AM #${rank}` : 'AM') : isTop10 ? `SC #${rank}` : 'SC';

    return (
      <span
        title={
          isAM
            ? `Apple Music${rank ? ` · #${rank} Most Played` : ''}`
            : `SoundCloud${rank ? ` · #${rank} Most Played` : ''}`
        }
        className={`inline-flex items-center px-[4px] py-[0.5px] rounded-[3px] text-[8.5px] font-extrabold tracking-tight leading-[1.2] shrink-0 uppercase ${
          isHighlighted
            ? 'bg-white/25 text-white border border-white/40'
            : isAM
            ? 'bg-[#E11D48] text-white'
            : 'bg-[#EA580C] text-white'
        }`}
      >
        {label}
      </span>
    );
  };

  const renderPlatformFilterChips = (
    active: IpodPlatformFilter,
    onChange: (next: IpodPlatformFilter) => void
  ) => (
    <div className="inline-flex items-center gap-0.5 bg-[#C5D2E2] p-[1.5px] rounded-[4px] shrink-0">
      {(
        [
          { id: 'all' as const, label: 'All' },
          { id: 'sc' as const, label: 'SC' },
          { id: 'am' as const, label: 'AM' },
        ]
      ).map((chip) => {
        const selected = active === chip.id;
        return (
          <button
            key={chip.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTriggerHaptic(5);
              onChange(chip.id);
              setSongCursor(0);
            }}
            className={`px-1.5 h-[16px] rounded-[3px] text-[9px] font-extrabold tracking-tight cursor-pointer border-0 transition-colors leading-none ${
              selected
                ? chip.id === 'sc'
                  ? 'bg-[#EA580C] text-white'
                  : chip.id === 'am'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-[#1E6CE0] text-white'
                : 'bg-transparent text-[#334155] hover:bg-white/60'
            }`}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );



  // =========================================================================
  // HARDWARE 1: CLASSIC IPOD (Bigger Interactive Screen + Live Search + Click Wheel)
  // =========================================================================
  const renderIpodNanoBody = (isMobileOverlay = false) => (
    <div
      className={`relative ${
        isMobileOverlay
          ? 'w-[min(86vw,296px)] p-[13px] pt-[14px] pb-[17px]'
          : 'w-[228px] sm:w-[244px] lg:w-[258px] p-[11px] pt-[12px] pb-[15px]'
      } rounded-[24px] transition-all duration-300`}
      style={{
        background: theme.shellBg,
        boxShadow: `
          inset 0 1.5px 1px ${theme.shellTopHighlight},
          inset 0 -3px 7px rgba(0, 0, 0, 0.28),
          inset 0 0 0 1px ${theme.shellBorder},
          0 20px 42px rgba(0, 0, 0, 0.58),
          0 4px 14px rgba(0, 0, 0, 0.36)
        `,
      }}
    >
      {/* Brushed anodized aluminum sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[24px] opacity-[0.14]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0px, rgba(255,255,255,0.35) 1px, transparent 1px, transparent 3px)',
        }}
      />

      {/* Bigger Recessed Interactive Color LCD Screen */}
      <div
        data-ipod-screen
        className="relative rounded-[9px] bg-[#0B0D10] p-[3.5px] mb-[12px]"
        style={{
          boxShadow:
            'inset 0 2px 6px rgba(0,0,0,0.88), 0 1px 0 rgba(255,255,255,0.35)',
        }}
      >
        <div
          className={`relative ${
            isMobileOverlay ? 'h-[214px]' : 'h-[184px] sm:h-[196px] lg:h-[208px]'
          } rounded-[5.5px] bg-gradient-to-b from-[#F7FAFD] to-[#E2EAF3] text-[#0F172A] overflow-hidden flex flex-col`}
        >
          {/* LCD Status Bar with Dedicated Back Button */}
          <div className="h-[22px] px-1.5 flex items-center justify-between gap-1 bg-gradient-to-b from-[#EFF4F9] to-[#CFD8E4] border-b border-[#B4C0CF] shrink-0">
            <div className="flex items-center min-w-[38px]">
              {screen !== 'nowPlaying' || screenHistory.length > 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleGoBack();
                  }}
                  aria-label="Go back to previous iPod screen"
                  title="Back"
                  className="h-[16px] px-1 rounded-[3px] bg-white/75 hover:bg-white border border-[#94A3B8]/80 text-[#0F172A] hover:text-[#1D6FE3] inline-flex items-center gap-0.5 text-[9.5px] font-bold tracking-tight cursor-pointer leading-none transition-colors"
                >
                  <ChevronLeft className="w-2.5 h-2.5 -ml-0.5 shrink-0" strokeWidth={2.8} />
                  <span>Back</span>
                </button>
              ) : isPlaying ? (
                <Play className="w-2.5 h-2.5 fill-[#1D6FE3] text-[#1D6FE3] ml-0.5" strokeWidth={2.2} />
              ) : (
                <Pause className="w-2.5 h-2.5 fill-[#475569] text-[#475569] ml-0.5" strokeWidth={2.2} />
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                playSfx('menu');
                navigateScreen(screen === 'mainMenu' ? 'nowPlaying' : 'mainMenu');
              }}
              title="Tap for iPod Main Menu"
              className="text-[11px] font-bold tracking-tight text-[#1E293B] hover:text-[#1D6FE3] truncate bg-transparent border-0 p-0 cursor-pointer flex-1 text-center"
            >
              {screenTitle}
            </button>

            <div className="flex items-center gap-1 min-w-[38px] justify-end">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="text-[#334155] hover:text-[#0F172A] cursor-pointer p-0 bg-transparent border-0 flex items-center"
              >
                {isMuted ? (
                  <VolumeX className="w-2.5 h-2.5 text-[#DC2626]" strokeWidth={2.5} />
                ) : (
                  <span aria-hidden="true" className="inline-flex items-center">
                    <span className="w-[13px] h-[7.5px] rounded-[1.5px] border border-[#475569] bg-white p-[0.5px] flex">
                      <span className="w-[82%] h-full bg-gradient-to-b from-[#74E05B] to-[#34A832]" />
                    </span>
                    <span className="w-[1.5px] h-[3.5px] bg-[#475569]" />
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Direct Interactive Screen Mode Tabs (Now · Top · New · All · Saved · Spin) */}
          <div className="grid grid-cols-6 bg-[#DCE5F0] border-b border-[#B4C0CF] shrink-0">
            {(
              [
                { id: 'nowPlaying' as const, label: 'Now' },
                { id: 'topSongs' as const, label: 'Top' },
                { id: 'recent' as const, label: 'New' },
                { id: 'songs' as const, label: 'All' },
                { id: 'saved' as const, label: 'Saved' },
                { id: 'spinWheel' as const, label: 'Spin' },
              ]
            ).map((tab) => {
              const active = screen === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(6);
                    if (tab.id === 'songs') {
                      openSongSearch();
                    } else {
                      playSfx('select');
                      navigateScreen(tab.id);
                      setSongCursor(0);
                    }
                  }}
                  className={`h-[22px] text-[9px] font-bold tracking-tight cursor-pointer border-0 transition-colors inline-flex items-center justify-center gap-0.5 px-0.5 whitespace-nowrap ${
                    active
                      ? 'text-white'
                      : tab.id === 'spinWheel'
                      ? 'text-[#C84B1C] hover:text-[#9A3412] bg-transparent hover:bg-white/60'
                      : 'text-[#334155] hover:text-[#0F172A] bg-transparent hover:bg-white/50'
                  }`}
                  style={
                    active
                      ? tab.id === 'spinWheel'
                        ? { background: 'linear-gradient(180deg, #F97316 0%, #C84B1C 100%)' }
                        : { background: 'linear-gradient(180deg, #5AA3FF 0%, #1E6CE0 100%)' }
                      : undefined
                  }
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* SCREEN 1: NOW PLAYING */}
          {screen === 'nowPlaying' && (
            <div className="flex-1 flex flex-col justify-between px-2.5 pt-2.5 pb-2.5 min-h-0">
              <div className="flex items-center gap-2.5 min-h-0">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenFullPlayer();
                  }}
                  title="Open Mixtapes Crate"
                  className="relative w-[62px] h-[62px] rounded-[6px] overflow-hidden shrink-0 border border-black/20 shadow-md cursor-pointer bg-[#1E293B] p-0"
                >
                  {trackArtwork ? (
                    <img
                      src={trackArtwork}
                      alt={trackTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#334155] to-[#0F172A]">
                      <Disc3 className="w-5 h-5 text-[#F5D273]" />
                    </span>
                  )}
                </button>

                <div className="min-w-0 flex-1 text-left">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenFullPlayer();
                    }}
                    title="Open full Music catalog"
                    className="text-left bg-transparent border-0 p-0 cursor-pointer group w-full"
                  >
                    <div className="text-[12.5px] font-bold text-[#0F172A] group-hover:text-[#1D6FE3] leading-[1.2] line-clamp-2 transition-colors">
                      {trackTitle}
                    </div>
                  </button>
                  <div className="text-[10.5px] font-medium text-[#475569] truncate mt-0.5">
                    {trackArtist || 'Thewclubbiggs'}
                  </div>
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    {currentTrackObj && renderPlatformBadge(currentTrackObj, false, true)}
                    {currentTrackObj && currentTrackObj.plays > 0 && (
                      <span className="text-[9.5px] font-mono font-bold tabular-nums text-[#334155]">
                        {formatIpodPlays(currentTrackObj.plays)} plays
                      </span>
                    )}
                    <span className="text-[9.5px] font-mono tabular-nums text-[#64748B]">
                      · {currentTrackIndex + 1}/{tracks.length}
                    </span>
                  </div>
                </div>
              </div>

              {showVolumeHud ? (
                <div className="animate-fadeIn">
                  <div className="flex items-center gap-1.5">
                    <Volume1 className="w-3 h-3 text-[#475569] shrink-0" />
                    <div className="relative h-[8px] flex-1 rounded-[3px] bg-[#CBD5E1] overflow-hidden border border-[#94A3B8]/60">
                      <div
                        className="h-full transition-all duration-75"
                        style={{
                          width: `${playerVolume}%`,
                          background:
                            'linear-gradient(180deg, #76B8FF 0%, #2678EB 52%, #1956BD 100%)',
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-mono font-bold tabular-nums text-[#334155]">
                      {Math.round(playerVolume)}%
                    </span>
                  </div>
                </div>
              ) : (
                <div>
                  <div
                    role="slider"
                    aria-label="Scrub track playback position"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(clampedPercent)}
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeekBarClick(e);
                    }}
                    title="Click to seek · Spin Click Wheel for volume"
                    className="py-1 -my-0.5 cursor-pointer w-full flex items-center"
                  >
                    <div className="relative h-[7px] w-full rounded-[3px] bg-[#CBD5E1] shadow-[inset_0_1px_2px_rgba(15,23,42,0.3)] overflow-hidden border border-[#94A3B8]/60">
                      <div
                        className="h-full transition-all duration-150"
                        style={{
                          width: `${Math.max(2, clampedPercent)}%`,
                          background:
                            'linear-gradient(180deg, #76B8FF 0%, #2678EB 52%, #1956BD 100%)',
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono font-semibold tabular-nums text-[#334155] mt-0.5">
                    <span>{formatIpodTime(currentMs)}</span>
                    <span>{durationMs > 0 ? `-${formatIpodTime(remainingMs)}` : '0:00'}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SCREEN 2: MAIN MENU */}
          {screen === 'mainMenu' && (
            <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
              {mainMenuItems.map((item, idx) => {
                const isHighlighted = mainMenuCursor === idx;
                return (
                  <button
                    key={item.id}
                    ref={isHighlighted ? activeRowRef : null}
                    type="button"
                    onMouseEnter={() => setMainMenuCursor(idx)}
                    onClick={() => {
                      onTriggerHaptic(8);
                      openMainMenuItem(item.id);
                    }}
                    className={`w-full px-2.5 py-[6.5px] flex items-center justify-between gap-1 text-[11px] font-semibold cursor-pointer border-0 ${
                      isHighlighted
                        ? 'text-white'
                        : 'text-[#0F172A] bg-transparent hover:bg-[#DCE6F2]'
                    }`}
                    style={
                      isHighlighted
                        ? {
                            background: 'linear-gradient(180deg, #5AA3FF 0%, #1E6CE0 100%)',
                          }
                        : undefined
                    }
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <span>{item.label}</span>
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      {item.meta && (
                        <span
                          className={`text-[10px] font-mono tabular-nums ${
                            isHighlighted ? 'text-white/85' : 'text-[#64748B]'
                          }`}
                        >
                          {item.meta}
                        </span>
                      )}
                      <ChevronRight className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* SCREEN 3: UNIFIED TOP SONGS (ALL TOGETHER + SC / AM PLATFORM FILTERS & HEAT BARS) */}
          {screen === 'topSongs' && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Compact Platform Filter + Popularity Rank Mode Bar */}
              <div className="px-1.5 h-[22px] bg-[#DCE5F0] border-b border-[#B4C0CF] flex items-center justify-between gap-1 shrink-0">
                {renderPlatformFilterChips(topPlatformFilter, setTopPlatformFilter)}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    cycleTopRankMode();
                  }}
                  title="Switch Top ranking: Hot (SC+AM together) · Plays · Likes"
                  className="h-[17px] px-1.5 rounded-[3px] bg-white/85 hover:bg-white border border-[#94A3B8]/80 text-[9px] font-bold text-[#1E293B] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  <Flame className="w-2.5 h-2.5 text-[#EA580C]" strokeWidth={2.4} />
                  <span>{IPOD_TOP_RANK_LABELS[topRankMode]}</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
                {topDisplayEntries.map(({ track, originalIndex }, listIdx) => {
                  const isHighlighted = songCursor === listIdx;
                  const isCurrent = currentTrackIndex === originalIndex;
                  const insight = trackInsights.map.get(track.id);
                  const isAM = insight?.platform === 'am' || track.source === 'apple_music';
                  const barPercent =
                    topRankMode === 'likes'
                      ? insight?.likeHeatPercent || 8
                      : insight?.heatPercent || 8;
                  const metricText =
                    topRankMode === 'likes'
                      ? `${formatIpodPlays(track.likes)}♥`
                      : formatIpodPlays(track.plays);

                  return (
                    <button
                      key={`top-${topPlatformFilter}-${track.id || originalIndex}`}
                      {...songRowProps(listIdx, originalIndex, isHighlighted)}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] leading-tight truncate flex items-center gap-1">
                          <span
                            className={`font-mono tabular-nums font-bold shrink-0 ${
                              isHighlighted
                                ? 'text-white/90'
                                : listIdx < 3
                                ? isAM
                                  ? 'text-[#E11D48]'
                                  : 'text-[#EA580C]'
                                : 'text-[#64748B]'
                            }`}
                          >
                            #{listIdx + 1}
                          </span>
                          <span className="truncate">{track.title}</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1">
                          {renderPlatformBadge(track, isHighlighted, true)}
                          <span
                            className={`text-[9px] font-mono tabular-nums shrink-0 ${
                              isHighlighted ? 'text-white/90' : 'text-[#475569]'
                            }`}
                          >
                            {metricText}
                          </span>
                          {/* Proportional platform popularity heat bar */}
                          <span
                            aria-hidden="true"
                            className={`flex-1 h-[3px] rounded-full overflow-hidden max-w-[68px] ${
                              isHighlighted ? 'bg-white/25' : 'bg-[#CBD5E1]'
                            }`}
                          >
                            <span
                              className="block h-full rounded-full"
                              style={{
                                width: `${barPercent}%`,
                                backgroundColor: isHighlighted
                                  ? '#FFFFFF'
                                  : isAM
                                  ? '#E11D48'
                                  : '#EA580C',
                              }}
                            />
                          </span>
                        </div>
                      </div>
                      {isCurrent ? (
                        <Volume2
                          className={`w-3 h-3 shrink-0 ${
                            isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                          }`}
                          strokeWidth={2.5}
                        />
                      ) : (
                        <Play
                          className={`w-2.5 h-2.5 shrink-0 ${
                            isHighlighted
                              ? 'text-white/90'
                              : isAM
                              ? 'text-[#E11D48]/80'
                              : 'text-[#EA580C]/80'
                          }`}
                          strokeWidth={2.3}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SCREEN 4: RECENT (NEWEST DROPS & RECENTLY PLAYED) */}
          {screen === 'recent' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-1.5 h-[22px] bg-[#DCE5F0] border-b border-[#B4C0CF] flex items-center justify-between gap-1 shrink-0">
                <div className="inline-flex items-center gap-0.5 bg-[#C5D2E2] p-[1.5px] rounded-[4px] shrink-0">
                  {(
                    [
                      { id: 'drops' as const, label: 'Drops' },
                      { id: 'played' as const, label: 'Played' },
                    ]
                  ).map((mode) => {
                    const selected = recentMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTriggerHaptic(5);
                          setRecentMode(mode.id);
                          setSongCursor(0);
                        }}
                        className={`px-1.5 h-[16px] rounded-[3px] text-[9px] font-extrabold tracking-tight cursor-pointer border-0 transition-colors leading-none ${
                          selected
                            ? 'bg-[#1E6CE0] text-white'
                            : 'bg-transparent text-[#334155] hover:bg-white/60'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
                {renderPlatformFilterChips(recentPlatformFilter, setRecentPlatformFilter)}
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
                {recentDisplayEntries.length === 0 ? (
                  <div className="px-3 py-6 text-center space-y-1">
                    <Clock className="w-4 h-4 mx-auto text-[#94A3B8]" />
                    <div className="text-[11px] font-semibold text-[#334155]">
                      No Recently Played Yet
                    </div>
                    <div className="text-[9.5px] text-[#64748B]">
                      Play any track or switch to Drops to see the newest releases.
                    </div>
                  </div>
                ) : (
                  recentDisplayEntries.map(({ track, originalIndex }, listIdx) => {
                    const isHighlighted = songCursor === listIdx;
                    const isCurrent = currentTrackIndex === originalIndex;
                    return (
                      <button
                        key={`recent-${recentMode}-${track.id || originalIndex}`}
                        {...songRowProps(listIdx, originalIndex, isHighlighted)}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] leading-tight truncate flex items-center gap-1">
                            {recentMode === 'drops' && listIdx < 8 && (
                              <span
                                className={`text-[8px] font-extrabold uppercase px-1 rounded-[2px] shrink-0 ${
                                  isHighlighted
                                    ? 'bg-white/25 text-white'
                                    : 'bg-[#0EA5E9]/15 text-[#0369A1]'
                                }`}
                              >
                                NEW
                              </span>
                            )}
                            <span className="truncate">{track.title}</span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1">
                            {renderPlatformBadge(track, isHighlighted, true)}
                            <span
                              className={`text-[9px] truncate ${
                                isHighlighted ? 'text-white/80' : 'text-[#64748B]'
                              }`}
                            >
                              {track.album || track.artist || 'Mrbiggs717o'}
                            </span>
                            {track.plays > 0 && (
                              <span
                                className={`text-[9px] font-mono tabular-nums shrink-0 ${
                                  isHighlighted ? 'text-white/90' : 'text-[#475569]'
                                }`}
                              >
                                · {formatIpodPlays(track.plays)}
                              </span>
                            )}
                          </div>
                        </div>
                        {isCurrent ? (
                          <Volume2
                            className={`w-3 h-3 shrink-0 ${
                              isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                            }`}
                            strokeWidth={2.5}
                          />
                        ) : (
                          <Play
                            className={`w-2.5 h-2.5 shrink-0 ${
                              isHighlighted ? 'text-white/90' : 'text-[#64748B]/75'
                            }`}
                            strokeWidth={2.3}
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SCREEN 5: ALL SONGS + LIVE SEARCH + PLATFORM FILTER + 1-TAP SORT */}
          {screen === 'songs' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-1.5 pt-1 pb-1 bg-[#DCE5F0] border-b border-[#B4C0CF] shrink-0 space-y-1">
                <div className="relative flex items-center">
                  <Search className="w-2.5 h-2.5 text-[#475569] absolute left-1.5 pointer-events-none" />
                  <input
                    ref={songSearchInputRef}
                    type="text"
                    value={songQuery}
                    onChange={(e) => {
                      setSongQuery(e.target.value);
                      setSongCursor(0);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    placeholder={`Search ${tracks.length} songs, SC, AM...`}
                    aria-label="Search songs on iPod"
                    className="w-full h-[21px] rounded-[4px] bg-white border border-[#94A3B8] pl-5 pr-5 text-[11px] text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E6CE0]"
                  />
                  {songQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSongQuery('');
                        setSongCursor(0);
                      }}
                      aria-label="Clear search"
                      className="absolute right-1 text-[#475569] hover:text-[#0F172A] bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>

                {/* Compact Platform Filter + 1-Tap Sort Bar */}
                <div className="flex items-center justify-between gap-1">
                  {renderPlatformFilterChips(allPlatformFilter, setAllPlatformFilter)}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      cycleSongSortMode();
                    }}
                    title="Tap to sort: # Order · Top · Recent · A–Z · Likes"
                    className="h-[17px] px-1.5 rounded-[3px] bg-white/90 hover:bg-white border border-[#94A3B8]/80 text-[9px] font-bold text-[#1E293B] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                  >
                    <ArrowUpDown className="w-2.5 h-2.5 text-[#1E6CE0]" strokeWidth={2.4} />
                    <span>{IPOD_SORT_LABELS[songSortMode]}</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
                {filteredSongEntries.length === 0 ? (
                  <div className="px-2.5 py-6 text-center text-[11px] text-[#475569]">
                    No matches for &ldquo;{songQuery}&rdquo;
                  </div>
                ) : (
                  filteredSongEntries.map(({ track, originalIndex }, listIdx) => {
                    const isHighlighted = songCursor === listIdx;
                    const isCurrent = currentTrackIndex === originalIndex;
                    return (
                      <button
                        key={track.id || `${track.index}-${originalIndex}`}
                        {...songRowProps(listIdx, originalIndex, isHighlighted)}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] leading-tight truncate">
                            <span
                              className={`font-mono tabular-nums mr-1 ${
                                isHighlighted ? 'text-white/80' : 'text-[#64748B]'
                              }`}
                            >
                              {songSortMode === 'order' ? `${originalIndex + 1}.` : `${listIdx + 1}.`}
                            </span>
                            {track.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1">
                            {renderPlatformBadge(track, isHighlighted, true)}
                            {track.plays > 0 && (
                              <span
                                className={`text-[9px] font-mono tabular-nums shrink-0 ${
                                  isHighlighted ? 'text-white/90' : 'text-[#475569]'
                                }`}
                              >
                                {formatIpodPlays(track.plays)}
                              </span>
                            )}
                            <span
                              className={`text-[9px] truncate ${
                                isHighlighted ? 'text-white/75' : 'text-[#64748B]'
                              }`}
                            >
                              · {track.album || track.artist || 'Mrbiggs717o'}
                            </span>
                          </div>
                        </div>
                        {isCurrent ? (
                          <Volume2
                            className={`w-3 h-3 shrink-0 ${
                              isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                            }`}
                            strokeWidth={2.5}
                          />
                        ) : (
                          <Play
                            className={`w-2.5 h-2.5 shrink-0 ${
                              isHighlighted ? 'text-white/90' : 'text-[#64748B]/70'
                            }`}
                            strokeWidth={2.3}
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SCREEN 6: SAVED SONGS (WITH PLATFORM FILTER & SORT) */}
          {screen === 'saved' && (
            <div className="flex-1 flex flex-col min-h-0">
              {savedTrackIds.length > 0 && (
                <div className="px-1.5 h-[22px] bg-[#DCE5F0] border-b border-[#B4C0CF] flex items-center justify-between gap-1 shrink-0">
                  {renderPlatformFilterChips(savedPlatformFilter, setSavedPlatformFilter)}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      cycleSongSortMode();
                    }}
                    title="Sort saved songs"
                    className="h-[17px] px-1.5 rounded-[3px] bg-white/90 hover:bg-white border border-[#94A3B8]/80 text-[9px] font-bold text-[#1E293B] inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                  >
                    <ArrowUpDown className="w-2.5 h-2.5 text-[#1E6CE0]" strokeWidth={2.4} />
                    <span>{IPOD_SORT_LABELS[songSortMode]}</span>
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
                {savedSongEntries.length === 0 ? (
                  <div className="px-3 py-6 text-center space-y-1.5">
                    <Heart className="w-4 h-4 mx-auto text-[#94A3B8]" />
                    <div className="text-[11px] font-semibold text-[#334155]">
                      {savedTrackIds.length > 0 ? 'No Saved Tracks on This Platform' : 'No Saved Songs Yet'}
                    </div>
                    <div className="text-[9.5px] text-[#64748B] leading-snug">
                      {savedTrackIds.length > 0
                        ? 'Switch to All to see your other saved tracks.'
                        : 'Tap Save below the iPod while listening to pin your favorite tracks here.'}
                    </div>
                  </div>
                ) : (
                  savedSongEntries.map(({ track, originalIndex }, listIdx) => {
                    const isHighlighted = songCursor === listIdx;
                    const isCurrent = currentTrackIndex === originalIndex;
                    return (
                      <button
                        key={`saved-${track.id || originalIndex}`}
                        {...songRowProps(listIdx, originalIndex, isHighlighted)}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] leading-tight truncate flex items-center gap-1">
                            <Heart
                              className={`w-2.5 h-2.5 shrink-0 fill-current ${
                                isHighlighted ? 'text-white' : 'text-[#EA580C]'
                              }`}
                            />
                            <span className="truncate">{track.title}</span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1">
                            {renderPlatformBadge(track, isHighlighted, true)}
                            {track.plays > 0 && (
                              <span
                                className={`text-[9px] font-mono tabular-nums shrink-0 ${
                                  isHighlighted ? 'text-white/90' : 'text-[#475569]'
                                }`}
                              >
                                {formatIpodPlays(track.plays)}
                              </span>
                            )}
                            <span
                              className={`text-[9px] truncate ${
                                isHighlighted ? 'text-white/75' : 'text-[#64748B]'
                              }`}
                            >
                              · {track.artist || 'Mrbiggs717o'}
                            </span>
                          </div>
                        </div>
                        {isCurrent ? (
                          <Volume2
                            className={`w-3 h-3 shrink-0 ${
                              isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                            }`}
                            strokeWidth={2.5}
                          />
                        ) : (
                          <Play
                            className={`w-2.5 h-2.5 shrink-0 ${
                              isHighlighted ? 'text-white/90' : 'text-[#64748B]/70'
                            }`}
                            strokeWidth={2.3}
                          />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SCREEN 5B: INTERACTIVE IPOD SPIN WHEEL */}
          {screen === 'spinWheel' && (
            <div className="flex-1 flex flex-col justify-between px-2 py-1.5 min-h-0 bg-gradient-to-b from-[#0E131D] via-[#131926] to-[#0B0F18] text-white">
              {/* Top Spin Mode Selector */}
              <div className="flex items-center justify-between gap-1 shrink-0">
                {(
                  [
                    { id: 'random' as const, label: 'All' },
                    { id: 'artist' as const, label: 'Biggs' },
                    { id: 'hot' as const, label: 'Top' },
                    { id: 'vip' as const, label: 'VIP' },
                  ]
                ).map((m) => {
                  const active = ipodSpinMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={ipodWheelSpinning}
                      onClick={() => {
                        onTriggerHaptic(5);
                        playSfx('click', { dir: 1 });
                        setIpodSpinMode(m.id);
                      }}
                      className={`flex-1 h-[16px] rounded-[3px] text-[8.5px] font-extrabold uppercase tracking-wider cursor-pointer border-0 transition-colors ${
                        active
                          ? 'bg-[#F0C24B] text-[#14110A]'
                          : 'bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Center Interactive SVG Roulette Wheel + Top Pointer + Center SPIN Button */}
              <div className="relative flex-1 flex items-center justify-center my-0.5 min-h-0">
                <div className="relative w-[84px] h-[84px] sm:w-[92px] sm:h-[92px] flex items-center justify-center">
                  {/* Top Metallic Needle Pointer */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20 transition-transform duration-75 origin-top"
                    style={{ transform: `translateX(-50%) rotate(${ipodPointerKick}deg)` }}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path d="M7 13L2 2H12L7 13Z" fill="#F6D377" stroke="#111318" strokeWidth="1.4" />
                    </svg>
                  </div>

                  {/* Rotating 8-Wedge Roulette Disc */}
                  <svg
                    viewBox="0 0 100 100"
                    className="w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
                    style={{
                      transform: `rotate(${ipodWheelDeg}deg)`,
                      willChange: 'transform',
                    }}
                  >
                    {IPOD_WHEEL_WEDGES.map((wedge, idx) => {
                      const startAngle = (idx * IPOD_SLICE_DEG - 90) * (Math.PI / 180);
                      const endAngle = ((idx + 1) * IPOD_SLICE_DEG - 90) * (Math.PI / 180);
                      const x1 = 50 + 47 * Math.cos(startAngle);
                      const y1 = 50 + 47 * Math.sin(startAngle);
                      const x2 = 50 + 47 * Math.cos(endAngle);
                      const y2 = 50 + 47 * Math.sin(endAngle);
                      const midAngle = (startAngle + endAngle) / 2;
                      const tx = 50 + 31 * Math.cos(midAngle);
                      const ty = 50 + 31 * Math.sin(midAngle);
                      const textRot = idx * IPOD_SLICE_DEG + IPOD_SLICE_DEG / 2;
                      return (
                        <g key={wedge.label}>
                          <path
                            d={`M 50 50 L ${x1} ${y1} A 47 47 0 0 1 ${x2} ${y2} Z`}
                            fill={wedge.color}
                            stroke="#0D111A"
                            strokeWidth="1.2"
                          />
                          <text
                            x={tx}
                            y={ty}
                            fill="#FFFFFF"
                            fontSize="5.4"
                            fontWeight="800"
                            textAnchor="middle"
                            dominantBaseline="central"
                            transform={`rotate(${textRot}, ${tx}, ${ty})`}
                          >
                            {wedge.label}
                          </text>
                        </g>
                      );
                    })}
                    {/* Outer metallic rim */}
                    <circle cx="50" cy="50" r="47.5" fill="none" stroke="#F6D377" strokeWidth="2.2" />
                  </svg>

                  {/* Tactile Center SPIN Hub Button */}
                  <button
                    type="button"
                    disabled={ipodWheelSpinning}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleIpodSpin();
                    }}
                    aria-label="Spin iPod Track Wheel"
                    title="Tap or press iPod Center button to spin"
                    className="absolute z-10 w-[30px] h-[30px] rounded-full bg-gradient-to-b from-[#FFF3C4] via-[#F0C24B] to-[#B8821B] text-[#14110A] border border-[#14110A] shadow-md text-[8.5px] font-black tracking-wider uppercase cursor-pointer active:scale-90 transition-transform disabled:opacity-75 flex items-center justify-center"
                  >
                    {ipodWheelSpinning ? '•••' : 'SPIN'}
                  </button>
                </div>
              </div>

              {/* Bottom Landed Track Result / Instruction Strip */}
              <div className="shrink-0 flex items-center justify-between gap-1.5 bg-white/[0.08] border border-white/12 rounded-[4px] px-1.5 py-1">
                {ipodWheelResult ? (
                  <>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="text-[9.5px] font-bold text-[#F6D377] truncate leading-tight">
                        {ipodWheelResult.title}
                      </div>
                      <div className="text-[8.5px] text-white/65 truncate leading-tight">
                        {ipodWheelResult.wedgeLabel} · {ipodWheelResult.artist}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleIpodSpin();
                      }}
                      disabled={ipodWheelSpinning}
                      className="h-[18px] px-1.5 rounded-[3px] bg-[#F0C24B] hover:bg-[#F7D06A] text-[#14110A] text-[8.5px] font-extrabold uppercase cursor-pointer border-0 shrink-0 disabled:opacity-60"
                    >
                      Again
                    </button>
                  </>
                ) : (
                  <div className="w-full flex items-center justify-between gap-1">
                    <span className="text-[9px] text-white/75 truncate flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5 text-[#F0C24B] shrink-0" />
                      <span>Tap SPIN or roll Click Wheel</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleIpodSpin();
                      }}
                      disabled={ipodWheelSpinning}
                      className="h-[17px] px-1.5 rounded-[3px] bg-[#F0C24B] text-[#14110A] text-[8.5px] font-extrabold uppercase cursor-pointer border-0 shrink-0"
                    >
                      Go
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SCREEN 5: COLORS */}
          {screen === 'colors' && (
            <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
              {IPOD_COLOR_THEMES.map((color, idx) => {
                const isHighlighted = colorCursor === idx;
                const isActive = color.id === selectedColorId;
                return (
                  <button
                    key={color.id}
                    ref={isHighlighted ? activeRowRef : null}
                    type="button"
                    onMouseEnter={() => setColorCursor(idx)}
                    onClick={() => {
                      handleSelectColor(color.id);
                      setColorCursor(idx);
                    }}
                    className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-1.5 text-[11px] cursor-pointer border-0 ${
                      isHighlighted
                        ? 'text-white font-semibold'
                        : 'text-[#1E293B] bg-transparent hover:bg-[#DCE6F2]'
                    }`}
                    style={
                      isHighlighted
                        ? {
                            background: 'linear-gradient(180deg, #5AA3FF 0%, #1E6CE0 100%)',
                          }
                        : undefined
                    }
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/25"
                        style={{ background: color.swatchBg }}
                      />
                      <span className="truncate">{color.name}</span>
                    </span>
                    {isActive && (
                      <span
                        className={`text-[10px] font-mono ${
                          isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                        }`}
                      >
                        On
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* PERSISTENT IN-SCREEN QUICK SKIP STRIP (Change songs prev/next without leaving current screen) */}
          {screen !== 'nowPlaying' && (
            <div className="h-[23px] px-1 bg-gradient-to-b from-[#E5EDF6] to-[#C8D4E3] border-t border-[#AEBCCC] flex items-center justify-between gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTriggerHaptic(6);
                  playSfx('transport');
                  onPrevTrack();
                }}
                aria-label="Previous song (stay on screen)"
                title="Previous song"
                className="w-[20px] h-[17px] rounded-[3px] bg-white/80 hover:bg-white border border-[#94A3B8]/75 text-[#1E293B] hover:text-[#1E6CE0] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <SkipBack className="w-2.5 h-2.5 fill-current" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTriggerHaptic(6);
                  playSfx('select');
                  navigateScreen('nowPlaying');
                }}
                title="Now Playing — tap to open full track view"
                className="flex-1 min-w-0 h-[17px] px-1 rounded-[3px] hover:bg-white/60 bg-transparent border-0 flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                {isPlaying ? (
                  <Play className="w-2 h-2 fill-[#1E6CE0] text-[#1E6CE0] shrink-0" strokeWidth={2.4} />
                ) : (
                  <Pause className="w-2 h-2 fill-[#475569] text-[#475569] shrink-0" strokeWidth={2.4} />
                )}
                <span className="text-[9.5px] font-bold text-[#0F172A] truncate leading-none">
                  {trackTitle}
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTriggerHaptic(6);
                  playSfx('transport');
                  onNextTrack();
                }}
                aria-label="Next song (stay on screen)"
                title="Next song"
                className="w-[20px] h-[17px] rounded-[3px] bg-white/80 hover:bg-white border border-[#94A3B8]/75 text-[#1E293B] hover:text-[#1E6CE0] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <SkipForward className="w-2.5 h-2.5 fill-current" strokeWidth={2.2} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Larger Tactile Circular Click Wheel */}
      <div className="flex items-center justify-center">
        <div
          ref={wheelElRef}
          data-ipod-wheel
          onPointerDown={handleWheelPointerDown}
          onPointerMove={handleWheelPointerMove}
          onPointerUp={handleWheelPointerUp}
          onPointerCancel={handleWheelPointerUp}
          title="Spin circularly to scroll songs or adjust volume"
          className={`relative w-[124px] h-[124px] lg:w-[132px] lg:h-[132px] rounded-full flex items-center justify-center touch-none transition-shadow duration-150 ${
            wheelSpinGlow ? 'ring-2 ring-[#3B82F6]/65' : ''
          }`}
          style={{
            background: theme.wheelBg,
            boxShadow: `
              inset 0 2px 4px rgba(0, 0, 0, 0.14),
              inset 0 0 0 1px ${theme.wheelBorder},
              0 1px 1px rgba(255, 255, 255, 0.35)
            `,
          }}
        >
          <button
            type="button"
            onClick={handleMenuPress}
            aria-label="Toggle iPod menu"
            title="Menu"
            className="absolute top-1 left-1/2 -translate-x-1/2 w-[62px] h-[28px] rounded-t-full flex items-center justify-center cursor-pointer bg-transparent border-0 active:scale-95 transition-transform"
            style={{ color: theme.wheelIconColor }}
          >
            <span className="text-[9.5px] font-bold tracking-[0.14em] uppercase">MENU</span>
          </button>

          <button
            type="button"
            onClick={handleWheelLeft}
            aria-label="Previous track"
            title="Previous"
            className="absolute left-1 top-1/2 -translate-y-1/2 w-[30px] h-[58px] rounded-l-full flex items-center justify-center cursor-pointer bg-transparent border-0 active:scale-95 transition-transform"
            style={{ color: theme.wheelIconColor }}
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={handleWheelRight}
            aria-label="Next track"
            title="Next"
            className="absolute right-1 top-1/2 -translate-y-1/2 w-[30px] h-[58px] rounded-r-full flex items-center justify-center cursor-pointer bg-transparent border-0 active:scale-95 transition-transform"
            style={{ color: theme.wheelIconColor }}
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              if (wheelDragRef.current.didDrag) return;
              playSfx('transport');
              onTogglePlay(e);
            }}
            aria-label={isPlaying ? 'Pause music' : 'Play music'}
            title={isPlaying ? 'Pause' : 'Play'}
            className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[62px] h-[28px] rounded-b-full flex items-center justify-center gap-0.5 cursor-pointer bg-transparent border-0 active:scale-95 transition-transform"
            style={{ color: theme.wheelIconColor }}
          >
            <Play className="w-3 h-3 fill-current" strokeWidth={2} />
            <Pause className="w-3 h-3 fill-current" strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={handleCenterPress}
            aria-label="Select or play/pause"
            title={isPlaying ? 'Pause / Select' : 'Play / Select'}
            className="relative z-10 w-[44px] h-[44px] lg:w-[48px] lg:h-[48px] rounded-full cursor-pointer active:scale-[0.94] transition-transform flex items-center justify-center"
            style={{
              background: theme.centerBg,
              boxShadow: `
                inset 0 1.5px 2px rgba(255, 255, 255, 0.45),
                inset 0 -2px 3px rgba(0, 0, 0, 0.22),
                0 0 0 1px ${theme.centerBorder}
              `,
            }}
          />
        </div>
      </div>
    </div>
  );

  // Mini Hardware Icon for the Collapsed Floating Widget Bar (reflects active widget choice)
  const renderMiniHardwareIcon = () =>
    widgetMode === 'radio' ? (
      <span
        className="w-6 h-4 rounded-[3px] p-[1.5px] flex flex-col justify-between shrink-0 border border-white/35"
        style={{ background: theme.shellBg }}
      >
        <span className="w-full h-[6px] rounded-[1px] bg-[#F5F0E3] border border-black/70 relative flex items-center justify-center overflow-hidden">
          <span className="w-[1.5px] h-full bg-[#E8431E]" />
        </span>
        <span className="flex items-center justify-between px-[1px]">
          <span className="w-[3px] h-[3px] rounded-full bg-black/55" />
          <span className="w-[5px] h-[2.5px] rounded-full bg-[#E8431E]" />
          <span className="w-[3px] h-[3px] rounded-full bg-black/55" />
        </span>
      </span>
    ) : (
      <span
        className="w-4 h-6 rounded-[3px] p-[1px] flex flex-col items-center justify-between shrink-0 border border-white/35"
        style={{ background: theme.shellBg }}
      >
        <span className="w-full h-[8px] rounded-[1px] bg-[#E2EAF4] border border-black/70" />
        <span
          className="w-[8px] h-[8px] rounded-full flex items-center justify-center"
          style={{ background: theme.wheelBg }}
        >
          <span
            className="w-[3px] h-[3px] rounded-full"
            style={{ background: theme.centerBg }}
          />
        </span>
      </span>
    );

  // UNIFIED COMPACT HARDWARE WRAPPER WITH WIDGET CHOICE (IPOD vs AM/FM RADIO) + QUICK ACTIONS + FINISH SWATCHES
  const renderHardwarePlayerDeck = (isMobileOverlay = false) => {
    const deckWidthClass = isMobileOverlay
      ? widgetMode === 'radio'
        ? 'w-[min(92vw,356px)]'
        : 'w-[min(86vw,296px)]'
      : widgetMode === 'radio'
      ? 'w-[274px] sm:w-[292px] lg:w-[306px]'
      : 'w-[228px] sm:w-[244px] lg:w-[258px]';

    return (
    <div
      data-no-scrub
      onTouchStart={widgetMode === 'radio' ? undefined : onMusicTouchStart}
      onTouchEnd={widgetMode === 'radio' ? undefined : onMusicTouchEnd}
      onClick={(e) => e.stopPropagation()}
      className="flex flex-col items-center select-none"
    >
      {/* HARDWARE WIDGET CHOICE SELECTOR (iPod Classic vs AM/FM Radio Tuner) */}
      <div
        role="tablist"
        aria-label="Choose player widget style"
        className={`mb-2 ${deckWidthClass} p-[3px] rounded-full bg-black/90 md:backdrop-blur-md border border-white/18 shadow-[0_8px_22px_rgba(0,0,0,0.48)] grid grid-cols-2 gap-1 transition-all duration-300`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={widgetMode === 'ipod'}
          onClick={() => handleSelectWidgetMode('ipod')}
          className={`rounded-full font-extrabold tracking-tight inline-flex items-center justify-center gap-1.5 cursor-pointer border-0 transition-all ${
            isMobileOverlay ? 'h-[34px] text-[12px]' : 'h-[24px] text-[10.5px]'
          } ${
            widgetMode === 'ipod'
              ? 'bg-white text-[#111318] shadow-sm'
              : 'bg-transparent text-white/70 hover:text-white hover:bg-white/10'
          }`}
        >
          <Disc3 className={`${isMobileOverlay ? 'w-3.5 h-3.5' : 'w-3 h-3'} shrink-0`} strokeWidth={2.4} />
          <span>iPod Classic</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={widgetMode === 'radio'}
          onClick={() => handleSelectWidgetMode('radio')}
          className={`rounded-full font-extrabold tracking-tight inline-flex items-center justify-center gap-1.5 cursor-pointer border-0 transition-all ${
            isMobileOverlay ? 'h-[34px] text-[12px]' : 'h-[24px] text-[10.5px]'
          } ${
            widgetMode === 'radio'
              ? 'bg-[#E8431E] text-white shadow-[0_2px_10px_rgba(232,67,30,0.45)]'
              : 'bg-transparent text-white/70 hover:text-white hover:bg-white/10'
          }`}
        >
          <Radio className={`${isMobileOverlay ? 'w-3.5 h-3.5' : 'w-3 h-3'} shrink-0`} strokeWidth={2.4} />
          <span>AM/FM Radio</span>
        </button>
      </div>

      {/* Selected Hardware Device: Classic iPod OR Standalone AM/FM Radio Widget (lazy-loaded) */}
      {widgetMode === 'radio' ? (
        <Suspense
          fallback={
            <div
              className={`${deckWidthClass} h-[300px] rounded-[24px] bg-[#17191F] border border-white/15 flex items-center justify-center text-white/75 text-xs font-mono`}
            >
              Tuning AM/FM Radio…
            </div>
          }
        >
          <FmRadioWidgetBody
            ref={fmDialRef}
            theme={theme}
            tracks={tracks}
            currentTrackIndex={currentTrackIndex}
            trackTitle={trackTitle}
            trackArtist={trackArtist}
            trackArtwork={trackArtwork}
            isPlaying={isPlaying}
            playbackPercent={playbackPercent}
            currentMs={currentMs}
            durationMs={durationMs}
            isMuted={isMuted}
            soundEnabled={clickerEnabled && !isMuted}
            isActive={isMobileOverlay ? mobileOpen : !isDesktopCollapsed && !mobileOpen}
            isMobileLayout={isMobileOverlay}
            onPrevTrack={onPrevTrack}
            onNextTrack={onNextTrack}
            onTogglePlay={onTogglePlay}
            onSelectTrack={onSelectTrack}
            onSeekBarClick={onSeekBarClick}
            onToggleMute={onToggleMute}
            onOpenFullPlayer={() => {
              setMobileOpen(false);
              onOpenFullPlayer();
            }}
            onTriggerHaptic={onTriggerHaptic}
            onStationChange={setTunedFmInfo}
          />
        </Suspense>
      ) : (
        renderIpodNanoBody(isMobileOverlay)
      )}

      {/* The stations, for either one */}
      <div className={`mt-1.5 ${deckWidthClass} rounded-2xl bg-[#0C3A3D] p-1.5`}>
        <StationList onPick={() => onTriggerHaptic?.(8)} />
      </div>

      {/* COMPACT QUICK ACTIONS + FINISH SWATCHES TRAY */}
      <div
        className={`mt-1.5 ${deckWidthClass} rounded-2xl bg-black/92 md:backdrop-blur-md border border-white/18 ${
          isMobileOverlay ? 'px-3 py-2.5' : 'px-2.5 py-2'
        } shadow-[0_12px_28px_rgba(0,0,0,0.62)] transition-all duration-300`}
      >
        {/* Row 1: Mixtapes · Drag Handle · Reset/Minimize */}
        <div className={`flex items-center justify-between ${isMobileOverlay ? 'gap-1.5 mb-2' : 'gap-1 mb-1.5'}`}>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenFullPlayer();
            }}
            className={`${
              isMobileOverlay ? 'h-8 px-2.5 text-[11.5px] gap-1' : 'h-5 px-1.5 text-[10px] gap-0.5'
            } rounded-md bg-white/10 hover:bg-white/20 border border-white/15 font-bold text-white/90 inline-flex items-center cursor-pointer transition-colors whitespace-nowrap`}
            title="Browse Mixtapes"
          >
            <Layers className={isMobileOverlay ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.3} />
            <span>Mixtapes</span>
          </button>

          {/* Tactile Drag Handle — shown only when floating, hidden when docked cleanly in footer */}
          {!dockInFooter ? (
            <div
              role="button"
              tabIndex={0}
              aria-label="Drag to move iPod widget. Double click to reset position."
              title={deckPos ? 'Drag to move · Double-click to reset' : 'Drag to move iPod anywhere'}
              onPointerDown={(e) =>
                handleDeckPointerDown(
                  e,
                  isMobileOverlay ? mobileDeckRef.current : desktopDeckRef.current,
                  true
                )
              }
              onPointerMove={handleDeckPointerMove}
              onPointerUp={handleDeckPointerEnd}
              onPointerCancel={handleDeckPointerEnd}
              onDoubleClick={handleResetDeckPos}
              className={`flex-1 ${isMobileOverlay ? 'h-8' : 'h-5'} rounded-md border flex items-center justify-center gap-1 touch-none select-none transition-colors ${
                isDraggingDeck
                  ? 'bg-[#E5C158]/25 border-[#E5C158]/60 text-[#F7DF94] cursor-grabbing'
                  : 'bg-white/[0.06] hover:bg-white/14 border-white/12 text-white/65 hover:text-white cursor-grab'
              }`}
            >
              <GripHorizontal className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span className={`${isMobileOverlay ? 'text-[10.5px]' : 'text-[9.5px]'} font-mono uppercase tracking-wider`}>Move</span>
            </div>
          ) : (
            <div className="flex-1 text-center text-[10px] font-mono uppercase tracking-wider text-white/45 truncate px-1">
              {widgetMode === 'radio' ? 'AM/FM Tuner' : 'iPod Classic'}
            </div>
          )}

          <div className="flex items-center gap-1">
            {!dockInFooter && deckPos && (
              <button
                type="button"
                onClick={handleResetDeckPos}
                aria-label="Reset iPod position"
                title="Reset position"
                className={`${isMobileOverlay ? 'w-8 h-8' : 'w-5 h-5'} rounded-md bg-white/10 hover:bg-white/20 text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer border-0`}
              >
                <RotateCcw className={isMobileOverlay ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.3} />
              </button>
            )}

            {isMobileOverlay ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close player"
                className="h-8 px-2.5 rounded-md bg-[#FAF7F0] hover:bg-white text-[#111318] border border-[#E5C158] text-[12px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shadow-sm"
              >
                <X className="w-3.5 h-3.5 text-[#111318]" strokeWidth={3} />
                <span>Close</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (dockInFooter) {
                    setFooterExpanded(false);
                  } else {
                    setDesktopMinimized(true);
                    setPinnedOpen(false);
                  }
                }}
                aria-label="Minimize player"
                title="Minimize player"
                className="w-5 h-5 rounded-md bg-white/10 hover:bg-white/20 text-white/85 inline-flex items-center justify-center cursor-pointer border-0"
              >
                <ChevronDown className="w-3 h-3" strokeWidth={2.4} />
              </button>
            )}
          </div>
        </div>

        {/* Row 2B: Studio Controls moved from Music Tab (Save · Share · Shuffle · Loop · Fade · Vol · Rate) */}
        <div className={`${isMobileOverlay ? 'mb-2 pt-2 space-y-2' : 'mb-1.5 pt-1.5 space-y-1.5'} border-t border-white/10`}>
          <div className={`flex items-center justify-between ${isMobileOverlay ? 'gap-1.5 flex-wrap' : 'gap-1'}`}>
            {onToggleSaveTrack && currentTrackObj && (
              <button
                type="button"
                onClick={(e) => {
                  onTriggerHaptic(8);
                  onToggleSaveTrack(currentTrackObj.id, e);
                }}
                title={isCurrentSaved ? 'Saved to Favorites' : 'Save track'}
                className={`${
                  isMobileOverlay ? 'h-7 px-2 text-[11px] gap-1' : 'h-5 px-1.5 text-[9.5px] gap-0.5'
                } rounded-md font-bold inline-flex items-center cursor-pointer border transition-colors ${
                  isCurrentSaved
                    ? 'bg-[#EE6B20] border-[#FF9C59] text-white'
                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/85'
                }`}
              >
                <Heart className={`${isMobileOverlay ? 'w-3 h-3' : 'w-2.5 h-2.5'} ${isCurrentSaved ? 'fill-current' : ''}`} />
                <span>{isCurrentSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}

            {onShareTrack && currentTrackObj && (
              <button
                type="button"
                onClick={(e) => {
                  onTriggerHaptic(8);
                  onShareTrack(currentTrackIndex, 'link', e);
                }}
                title="Copy share link"
                className={`${
                  isMobileOverlay ? 'h-7 px-2 text-[11px] gap-1' : 'h-5 px-1.5 text-[9.5px] gap-0.5'
                } rounded-md font-bold inline-flex items-center cursor-pointer border transition-colors ${
                  copiedKey === `share-link-${currentTrackObj.id}`
                    ? 'bg-[#35C8C2] border-[#76EEE8] text-black'
                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/85'
                }`}
              >
                {copiedKey === `share-link-${currentTrackObj.id}` ? (
                  <Check className={isMobileOverlay ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
                ) : (
                  <Share2 className={isMobileOverlay ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
                )}
                <span>{copiedKey === `share-link-${currentTrackObj.id}` ? 'Copied' : 'Share'}</span>
              </button>
            )}

            {onToggleShuffleMode && (
              <button
                type="button"
                onClick={(e) => {
                  onTriggerHaptic(8);
                  onToggleShuffleMode(e);
                }}
                title={shuffleMode ? 'Shuffle ON' : 'Enable Shuffle'}
                className={`${isMobileOverlay ? 'w-7 h-7' : 'w-5 h-5'} rounded-md inline-flex items-center justify-center cursor-pointer border transition-colors ${
                  shuffleMode
                    ? 'bg-[#35C8C2] border-[#76EEE8] text-black'
                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/85'
                }`}
              >
                <Shuffle className={isMobileOverlay ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
              </button>
            )}

            {onToggleAutoAdvanceQueue && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(8);
                  onToggleAutoAdvanceQueue();
                }}
                title={autoAdvanceQueue ? 'Auto-advance queue' : 'Loop 1 track'}
                className={`${isMobileOverlay ? 'w-7 h-7' : 'w-5 h-5'} rounded-md inline-flex items-center justify-center cursor-pointer border transition-colors ${
                  !autoAdvanceQueue
                    ? 'bg-[#EE6B20] border-[#FF9C59] text-white'
                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/85'
                }`}
              >
                {autoAdvanceQueue ? (
                  <Repeat className={isMobileOverlay ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
                ) : (
                  <Repeat1 className={isMobileOverlay ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={toggleClickerSound}
              aria-pressed={clickerEnabled}
              title={clickerEnabled ? 'iPod Clicker Sounds ON' : 'iPod Clicker Sounds OFF'}
              className={`${
                isMobileOverlay ? 'h-7 px-2 text-[10.5px] gap-1' : 'h-5 px-1 text-[9px] gap-0.5'
              } rounded-md font-bold inline-flex items-center cursor-pointer border transition-colors ${
                clickerEnabled
                  ? 'bg-[#EE6B20]/25 border-[#FF9C59]/65 text-[#FFD2B0]'
                  : 'bg-white/10 hover:bg-white/20 border-white/15 text-white/55'
              }`}
            >
              {clickerEnabled ? (
                <Volume1 className={isMobileOverlay ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
              ) : (
                <VolumeX className={isMobileOverlay ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
              )}
              <span>SFX</span>
            </button>
          </div>

          {/* Volume Slider + 1-5 Star Track Rating */}
          <div className={`flex items-center justify-between ${isMobileOverlay ? 'gap-2.5' : 'gap-1.5'}`}>
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={onToggleMute}
                title={isMuted ? 'Unmute' : 'Mute'}
                className={`${isMobileOverlay ? 'w-7 h-7' : 'w-4 h-4'} rounded text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer bg-transparent border-0 shrink-0`}
              >
                {isMuted || playerVolume === 0 ? (
                  <VolumeX className={`${isMobileOverlay ? 'w-4 h-4' : 'w-3 h-3'} text-red-400`} />
                ) : (
                  <Volume2 className={isMobileOverlay ? 'w-4 h-4' : 'w-3 h-3'} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : playerVolume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="iPod Volume"
                className={`w-full ${isMobileOverlay ? 'h-2' : 'h-1'} accent-[#EE6B20] cursor-pointer`}
              />
            </div>

            {onRateSong && currentTrackObj && (
              <div className="flex items-center gap-0.5 shrink-0" title="Rate current track 1-5 stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(8);
                      onRateSong(currentTrackObj.id, star);
                    }}
                    className={`${isMobileOverlay ? 'p-1' : 'p-0'} bg-transparent border-0 cursor-pointer hover:scale-110 transition-transform`}
                  >
                    <Star
                      className={`${isMobileOverlay ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} ${
                        star <= currentRating
                          ? 'fill-[#FF9C59] text-[#FF9C59]'
                          : 'text-white/30'
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Row 3: 9 Metallic Finish Swatches */}
        <div
          role="radiogroup"
          aria-label="Choose player finish color"
          className="flex items-center justify-between gap-1 pt-0.5"
        >
          {IPOD_COLOR_THEMES.map((color) => {
            const isSelected = color.id === theme.id;
            return (
              <button
                key={color.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${color.name} finish`}
                title={color.name}
                onClick={() => handleSelectColor(color.id)}
                className={`rounded-full cursor-pointer transition-all duration-150 ${
                  isMobileOverlay ? 'w-[18px] h-[18px]' : 'w-[13px] h-[13px]'
                } ${
                  isSelected
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-black/80 scale-110'
                    : 'opacity-80 hover:opacity-100 hover:scale-105 border border-white/25'
                }`}
                style={{ background: color.swatchBg }}
              />
            );
          })}
        </div>
      </div>
    </div>
    );
  };

  if (dockInFooter) {
    const returnToTopPortal =
      !hidden && !isModalOpen && heroScrollOpacity < 0.25 && !mobileMenuOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              data-no-scrub
              className="fixed top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fadeIn"
            >
              <button
                type="button"
                onClick={onScrollToTop}
                className="crystal-btn-glass h-9 px-4 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                title="Return to top"
              >
                <ArrowUp className="w-3.5 h-3.5 text-[#1F7BF5]" strokeWidth={2.4} />
                <span>Top</span>
              </button>
            </div>,
            document.body
          )
        : null;

    const onDemandOverlayPortal =
      mobileOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              data-no-scrub
              role="dialog"
              aria-modal="true"
              aria-label="Player Widget"
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-[75] bg-black/82 overflow-y-auto overscroll-contain animate-fadeIn flex items-end sm:items-center justify-center pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] px-3"
            >
              <div className="my-auto">{renderHardwarePlayerDeck(true)}</div>
            </div>,
            document.body
          )
        : null;

    return (
      <>
        <div
          data-no-scrub
          className="w-full flex flex-col items-center justify-center gap-3 pt-6 mt-6 border-t border-white/10"
        >
          {footerExpanded ? (
            <div className="animate-fadeIn">{renderHardwarePlayerDeck(false)}</div>
          ) : (
            <nav
              aria-label="Footer iPod Player"
              className="crystal-mini-bar rounded-full px-1.5 py-0.5 flex items-center gap-1 max-w-full"
            >
              <button
                type="button"
                onClick={() => {
                  playSfx(widgetMode === 'radio' ? 'radioStatic' : 'transport', { dir: -1 });
                  onPrevTrack();
                }}
                aria-label="Previous track"
                className="crystal-keycap w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <SkipBack className="w-2.5 h-2.5 fill-current" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={handleMiniPlayClick}
                aria-label={isPlaying ? 'Pause music' : 'Play music'}
                title={isPlaying ? 'Pause' : 'Play'}
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 ${
                  miniRadioSmackJolt ? 'scale-90 -rotate-12' : ''
                } ${isPlaying ? 'crystal-btn-orange' : 'crystal-btn-blue'}`}
              >
                {isPlaying ? (
                  <Pause className="w-3 h-3 fill-current" strokeWidth={2.5} />
                ) : (
                  <Play className="w-3 h-3 fill-current ml-0.5" strokeWidth={2.5} />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx(widgetMode === 'radio' ? 'radioStatic' : 'transport', { dir: 1 });
                  onNextTrack();
                }}
                aria-label="Next track"
                className="crystal-keycap w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <SkipForward className="w-2.5 h-2.5 fill-current" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx('wake');
                  setFooterExpanded(true);
                }}
                aria-label="Expand iPod Classic or AM/FM Radio Widget"
                className="flex items-center gap-1.5 px-1.5 py-0.5 text-left cursor-pointer min-w-0 bg-transparent border-0"
              >
                <span className="scale-[0.74] origin-center shrink-0 flex items-center -mx-0.5">
                  {renderMiniHardwareIcon()}
                </span>
                <div className="min-w-0 flex flex-col">
                  <span className="text-[11px] font-semibold text-[#141B27] truncate max-w-[96px] sm:max-w-[140px] leading-tight">
                    {trackTitle}
                  </span>
                  <div className="h-[2px] w-full bg-slate-900/10 rounded-full overflow-hidden mt-0.5">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, clampedPercent)}%`,
                        background:
                          'linear-gradient(90deg, #F14C1A 0%, #FF8E24 50%, #1F7BF5 100%)',
                      }}
                    />
                  </div>
                </div>
                <ChevronUp className="w-3.5 h-3.5 text-[#1F7BF5] shrink-0" strokeWidth={2.5} />
              </button>
            </nav>
          )}
        </div>

        {onDemandOverlayPortal}
        {returnToTopPortal}
      </>
    );
  }

  if (hidden) return null;

  const floatingContent = (
    <>
      {/* 1. DESKTOP PERSISTENT FLOATING IPOD WIDGET (Mounted ONLY on desktop viewports to save mobile CPU/RAM!) */}
      {isDesktopViewport && (
        <aside
          ref={desktopDeckRef}
          data-no-scrub
          aria-label="iPod Classic Floating Widget"
          onPointerDown={(e) => handleDeckPointerDown(e, desktopDeckRef.current, false)}
          onPointerMove={handleDeckPointerMove}
          onPointerUp={handleDeckPointerEnd}
          onPointerCancel={handleDeckPointerEnd}
          style={
            deckPos
              ? {
                  left: `${deckPos.x}px`,
                  top: `${deckPos.y}px`,
                }
              : undefined
          }
          className={`hidden md:flex fixed z-[60] flex-col items-end origin-bottom-right ${
            isDraggingDeck
              ? 'transition-none cursor-grabbing scale-[0.92] drop-shadow-[0_24px_48px_rgba(0,0,0,0.75)]'
              : isRoomModalOpen
              ? 'transition-[opacity,transform] duration-300 ease-out cursor-grab scale-[0.78]'
              : 'transition-[opacity,transform] duration-300 ease-out cursor-grab scale-[0.9]'
          } ${
            deckPos
              ? ''
              : isModalOpen
              ? 'bottom-3.5 right-3.5'
              : 'bottom-3 right-[104px] lg:right-[114px]'
          } ${
            isDesktopCollapsed
              ? 'translate-y-12 opacity-0 pointer-events-none'
              : 'translate-y-0 opacity-100 pointer-events-auto'
          }`}
        >
          {renderHardwarePlayerDeck(false)}
        </aside>
      )}

      {/* 2. FLOATING IPOD MINI-WIDGET BAR (Fixed to bottom of screen viewport, draggable on mobile & minimized desktop!) */}
      {!(hideMiniBar && !isWidgetExpanded) && (
      <nav
        ref={miniBarRef}
        data-no-scrub
        aria-label="Floating iPod Mini Widget"
        onPointerDown={(e) => handleMiniPointerDown(e, false)}
        onPointerMove={handleMiniPointerMove}
        onPointerUp={handleMiniPointerEnd}
        onPointerCancel={handleMiniPointerEnd}
        style={
          miniPos
            ? {
                left: `${miniPos.x}px`,
                top: `${miniPos.y}px`,
              }
            : undefined
        }
        className={`fixed z-[60] ${
          isDraggingMini
            ? 'transition-none scale-[1.02]'
            : 'transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'
        } ${
          miniPos
            ? ''
            : isModalOpen
            ? 'bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 md:left-auto md:translate-x-0 md:right-3 md:bottom-3'
            : 'bottom-[max(0.625rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2'
        } ${isDesktopCollapsed ? 'block' : 'block md:hidden'}`}
      >
        <div
          className={`crystal-mini-bar rounded-full px-1 py-0.5 flex items-center gap-0.5 max-w-[78vw] ${
            isDraggingMini ? 'ring-2 ring-[#F14C1A]/50' : ''
          }`}
        >
          {/* Dedicated Touch & Mouse Drag Grip */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Drag to place iPod bar anywhere. Double tap to reset."
            title={miniPos ? 'Drag to move · Double-click to reset' : 'Drag to move iPod bar'}
            onPointerDown={(e) => handleMiniPointerDown(e, true)}
            onPointerMove={handleMiniPointerMove}
            onPointerUp={handleMiniPointerEnd}
            onPointerCancel={handleMiniPointerEnd}
            onDoubleClick={handleResetMiniPos}
            className={`w-3.5 h-5 rounded-full flex items-center justify-center shrink-0 touch-none select-none ${
              isDraggingMini
                ? 'text-[#F14C1A] bg-slate-900/10 cursor-grabbing'
                : 'text-slate-400 hover:text-slate-700 hover:bg-slate-900/5 cursor-grab'
            }`}
          >
            <GripVertical className="w-2.5 h-2.5" strokeWidth={2.2} />
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx(widgetMode === 'radio' ? 'radioStatic' : 'transport', { dir: -1 });
              onPrevTrack();
            }}
            aria-label="Previous track"
            className="crystal-keycap w-6 h-6 md:w-5 md:h-5 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <SkipBack className="w-2.5 h-2.5 fill-current" strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={handleMiniPlayClick}
            aria-label={isPlaying ? 'Pause music' : 'Play music'}
            title={isPlaying ? 'Pause' : 'Play'}
            className={`w-7 h-7 md:w-6 md:h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform duration-150 ${
              miniRadioSmackJolt ? 'scale-90 -rotate-12' : ''
            } ${isPlaying ? 'crystal-btn-orange' : 'crystal-btn-blue'}`}
          >
            {isPlaying ? (
              <Pause className="w-3 h-3 md:w-2.5 md:h-2.5 fill-current" strokeWidth={2.5} />
            ) : (
              <Play className="w-3 h-3 md:w-2.5 md:h-2.5 fill-current ml-0.5" strokeWidth={2.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx(widgetMode === 'radio' ? 'radioStatic' : 'transport', { dir: 1 });
              onNextTrack();
            }}
            aria-label="Next track"
            className="crystal-keycap w-6 h-6 md:w-5 md:h-5 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <SkipForward className="w-2.5 h-2.5 fill-current" strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('wake');
              if (window.innerWidth < 768) {
                setMobileOpen(true);
              } else {
                setDesktopMinimized(false);
                setPinnedOpen(true);
              }
            }}
            aria-label="Expand iPod Classic or AM/FM Radio Widget"
            className="flex items-center gap-1 px-1 py-0.5 text-left cursor-pointer min-w-0 bg-transparent border-0"
          >
            <span className="scale-[0.72] origin-center shrink-0 flex items-center -mx-0.5">
              {renderMiniHardwareIcon()}
            </span>
            <div className="min-w-0 flex flex-col">
              <span className="text-[11px] md:text-[11px] font-semibold text-[#141B27] truncate max-w-[66px] sm:max-w-[82px] leading-tight">
                {trackTitle}
              </span>
              <div className="h-[2px] w-full bg-slate-900/10 rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(4, clampedPercent)}%`,
                    background: 'linear-gradient(90deg, #F14C1A 0%, #FF8E24 50%, #1F7BF5 100%)',
                  }}
                />
              </div>
            </div>
            <ChevronUp className="w-3 h-3 text-[#1F7BF5] shrink-0" strokeWidth={2.5} />
          </button>
        </div>
      </nav>
      )}

      {/* 3. MOBILE EXPANDED FLOATING PLAYER POPOVER (Non-blocking bottom dock in 3D Villa so Biggs stays in full view!) */}
      {!isDesktopViewport && mobileOpen && (
        isRoomModalOpen ? (
          <div
            data-no-scrub
            role="region"
            aria-label="Player Widget"
            className="md:hidden pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center justify-end px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
          >
            <div
              ref={mobileDeckRef}
              onPointerDown={(e) => handleDeckPointerDown(e, mobileDeckRef.current, false)}
              onPointerMove={handleDeckPointerMove}
              onPointerUp={handleDeckPointerEnd}
              onPointerCancel={handleDeckPointerEnd}
              style={
                deckPos
                  ? {
                      position: 'fixed',
                      left: `${deckPos.x}px`,
                      top: `${deckPos.y}px`,
                    }
                  : undefined
              }
              className="pointer-events-auto flex flex-col items-center gap-1 origin-bottom scale-[0.76] sm:scale-[0.84]"
            >
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setMobileOpen(false);
                }}
                className="min-h-[38px] px-4 rounded-full bg-[#09181A]/95 border border-white/25 text-white text-xs font-extrabold tracking-wide shadow-[0_8px_22px_rgba(0,0,0,0.45)] cursor-pointer active:scale-95 transition-transform"
              >
                Hide Widget · Watch Biggs
              </button>
              {renderHardwarePlayerDeck(true)}
            </div>
          </div>
        ) : (
          <div
            data-no-scrub
            role="dialog"
            aria-modal="true"
            aria-label="Player Widget"
            onClick={() => setMobileOpen(false)}
            className={`md:hidden fixed inset-0 z-[70] bg-black/82 overflow-y-auto overscroll-contain animate-fadeIn ${
              deckPos
                ? ''
                : 'flex items-end sm:items-center justify-center pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] px-3'
            }`}
          >
            <div
              ref={mobileDeckRef}
              onPointerDown={(e) => handleDeckPointerDown(e, mobileDeckRef.current, false)}
              onPointerMove={handleDeckPointerMove}
              onPointerUp={handleDeckPointerEnd}
              onPointerCancel={handleDeckPointerEnd}
              style={
                deckPos
                  ? {
                      position: 'fixed',
                      left: `${deckPos.x}px`,
                      top: `${deckPos.y}px`,
                    }
                  : undefined
              }
              className={`my-auto ${isDraggingDeck ? 'scale-[1.015]' : ''}`}
            >
              {renderHardwarePlayerDeck(true)}
            </div>
          </div>
        )
      )}

      {/* 4. COMPACT RETURN-TO-TOP PILL WHEN SCROLLED DOWN ON HERO */}
      {!isModalOpen && heroScrollOpacity < 0.25 && !mobileMenuOpen && (
        <div
          data-no-scrub
          className="fixed top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fadeIn"
        >
          <button
            type="button"
            onClick={onScrollToTop}
            className="crystal-btn-glass h-9 px-4 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            title="Return to top"
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#1F7BF5]" strokeWidth={2.4} />
            <span>Top</span>
          </button>
        </div>
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(floatingContent, document.body) : floatingContent;
});
