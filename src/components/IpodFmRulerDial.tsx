/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Pause,
  Pencil,
  Play,
  Radio,
  RotateCcw,
  Settings,
  SkipBack,
  SkipForward,
  Star,
  Trash2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { SoundCloudTrackItem } from '../data/soundcloudPlaylist';
import {
  playIpodSound,
  setFmStaticScrubLevel,
  stopFmStaticBed,
} from '../utils/ipodSounds';

export type RadioBand = 'am' | 'fm';

export interface FmRadioShellTheme {
  id: string;
  name: string;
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

export interface FmPresetStation {
  id: string;
  band: RadioBand;
  channelIndex: number;
  freq: number;
  freqLabel: string;
  callSign: string;
  name: string;
  shortLabel: string;
  vibe: 'late' | 'biggs' | 'nashville' | 'heat' | 'am' | 'club' | 'fresh';
}

export interface SavedFavoriteStation {
  id: string;
  band: RadioBand;
  channelIndex: number;
  freq: number;
  freqLabel: string;
  name: string;
  callSign: string;
  trackId?: string;
  createdAt: number;
}

export interface RadioWidgetSettings {
  band: RadioBand;
  bandNames: {
    am: string;
    fm: string;
  };
  presetCustomNames: Record<string, string>;
  favorites: SavedFavoriteStation[];
}

// AM Band (SoundCloud): 530 kHz -> 1700 kHz in 10 kHz steps (118 channels)
export const AM_MIN_FREQ = 530;
export const AM_STEP_KHZ = 10;
export const AM_CHANNEL_COUNT = 118;

// FM Band (Apple Music): 88.1 MHz -> 107.9 MHz in 0.2 MHz steps (100 channels)
export const FM_MIN_FREQ = 88.1;
export const FM_STEP_MHZ = 0.2;
export const FM_CHANNEL_COUNT = 100;

const PX_PER_CHANNEL = 14;
const RADIO_SETTINGS_STORAGE_KEY = 'thewclubbiggs_radio_settings_v1';
const RADIO_SETTINGS_SYNC_EVENT = 'wcb-radio-settings-updated';

export const DEFAULT_BAND_NAMES: Record<RadioBand, string> = {
  am: 'SoundCloud',
  fm: 'Apple Music',
};

// AM = SoundCloud built-in stations (TheWclubbiggs)
export const AM_PRESET_STATIONS: FmPresetStation[] = [
  {
    id: 'am-late',
    band: 'am',
    channelIndex: 8, // 610 kHz
    freq: 610,
    freqLabel: '610',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Late Night',
    shortLabel: '610',
    vibe: 'late',
  },
  {
    id: 'am-biggs',
    band: 'am',
    channelIndex: 18, // 710 kHz
    freq: 710,
    freqLabel: '710',
    callSign: 'BIGGS',
    name: 'TheWclubbiggs · 717 AM',
    shortLabel: '710',
    vibe: 'biggs',
  },
  {
    id: 'am-nashville',
    band: 'am',
    channelIndex: 35, // 880 kHz
    freq: 880,
    freqLabel: '880',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Studio',
    shortLabel: '880',
    vibe: 'nashville',
  },
  {
    id: 'am-heat',
    band: 'am',
    channelIndex: 48, // 1010 kHz
    freq: 1010,
    freqLabel: '1010',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Top Plays',
    shortLabel: '1010',
    vibe: 'heat',
  },
  {
    id: 'am-club',
    band: 'am',
    channelIndex: 71, // 1240 kHz
    freq: 1240,
    freqLabel: '1240',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Afterhours',
    shortLabel: '1240',
    vibe: 'club',
  },
  {
    id: 'am-fresh',
    band: 'am',
    channelIndex: 99, // 1520 kHz
    freq: 1520,
    freqLabel: '1520',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · New Drops',
    shortLabel: '1520',
    vibe: 'fresh',
  },
];

// FM = Apple Music built-in stations (TheWclubbiggs)
export const FM_PRESET_STATIONS: FmPresetStation[] = [
  {
    id: 'fm-late',
    band: 'fm',
    channelIndex: 2, // 88.5 MHz
    freq: 88.5,
    freqLabel: '88.5',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Late Night',
    shortLabel: '88.5',
    vibe: 'late',
  },
  {
    id: 'fm-biggs',
    band: 'fm',
    channelIndex: 18, // 91.7 MHz
    freq: 91.7,
    freqLabel: '91.7',
    callSign: 'BIGGS',
    name: 'TheWclubbiggs · 717 FM',
    shortLabel: '91.7',
    vibe: 'biggs',
  },
  {
    id: 'fm-nashville',
    band: 'fm',
    channelIndex: 31, // 94.3 MHz
    freq: 94.3,
    freqLabel: '94.3',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Studio Live',
    shortLabel: '94.3',
    vibe: 'nashville',
  },
  {
    id: 'fm-heat',
    band: 'fm',
    channelIndex: 49, // 97.9 MHz
    freq: 97.9,
    freqLabel: '97.9',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Top Charts',
    shortLabel: '97.9',
    vibe: 'heat',
  },
  {
    id: 'fm-gold',
    band: 'fm',
    channelIndex: 67, // 101.5 MHz
    freq: 101.5,
    freqLabel: '101.5',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Gold Vault',
    shortLabel: '101.5',
    vibe: 'am',
  },
  {
    id: 'fm-club',
    band: 'fm',
    channelIndex: 83, // 104.7 MHz
    freq: 104.7,
    freqLabel: '104.7',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · Afterhours',
    shortLabel: '104.7',
    vibe: 'club',
  },
  {
    id: 'fm-fresh',
    band: 'fm',
    channelIndex: 95, // 107.1 MHz
    freq: 107.1,
    freqLabel: '107.1',
    callSign: 'WCLB',
    name: 'TheWclubbiggs · New Drops',
    shortLabel: '107.1',
    vibe: 'fresh',
  },
];

const AM_PRESET_BY_CHANNEL = new Map<number, FmPresetStation>(
  AM_PRESET_STATIONS.map((s) => [s.channelIndex, s])
);
const FM_PRESET_BY_CHANNEL = new Map<number, FmPresetStation>(
  FM_PRESET_STATIONS.map((s) => [s.channelIndex, s])
);

export function getBandChannelCount(band: RadioBand): number {
  return band === 'am' ? AM_CHANNEL_COUNT : FM_CHANNEL_COUNT;
}

export function getBandPresets(band: RadioBand): FmPresetStation[] {
  return band === 'am' ? AM_PRESET_STATIONS : FM_PRESET_STATIONS;
}

export function radioChannelToFreq(channelIndex: number, band: RadioBand = 'fm'): number {
  const count = getBandChannelCount(band);
  const clamped = Math.max(0, Math.min(count - 1, channelIndex));
  if (band === 'am') {
    return Math.round(AM_MIN_FREQ + clamped * AM_STEP_KHZ);
  }
  return Number((FM_MIN_FREQ + clamped * FM_STEP_MHZ).toFixed(1));
}

export function formatRadioFreq(freq: number, band: RadioBand): string {
  return band === 'am' ? `${Math.round(freq)}` : freq.toFixed(1);
}

export function getBandTrackEntries(
  band: RadioBand,
  tracks: SoundCloudTrackItem[]
): Array<{ track: SoundCloudTrackItem; idx: number }> {
  const all = tracks.map((track, idx) => ({ track, idx }));
  if (!all.length) return [];
  const filtered =
    band === 'am'
      ? all.filter(({ track }) => track.source !== 'apple_music')
      : all.filter(({ track }) => track.source === 'apple_music');
  return filtered.length > 0 ? filtered : all;
}

export function radioTrackIndexToChannel(
  trackIndex: number,
  tracks: SoundCloudTrackItem[],
  band: RadioBand
): number {
  const count = getBandChannelCount(band);
  const bandEntries = getBandTrackEntries(band, tracks);
  if (bandEntries.length <= 1) {
    return getBandPresets(band)[1]?.channelIndex ?? 18;
  }
  const posInBand = bandEntries.findIndex((entry) => entry.idx === trackIndex);
  const normalized =
    posInBand >= 0
      ? posInBand
      : ((trackIndex % bandEntries.length) + bandEntries.length) % bandEntries.length;
  return Math.round((normalized / Math.max(1, bandEntries.length - 1)) * (count - 1));
}

export function getPresetForChannel(
  channelIndex: number,
  band: RadioBand = 'fm'
): FmPresetStation | null {
  const map = band === 'am' ? AM_PRESET_BY_CHANNEL : FM_PRESET_BY_CHANNEL;
  return map.get(Math.round(channelIndex)) ?? null;
}

function makeCallSign(name: string, fallback: string): string {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  const firstWord = cleaned.split(/\s+/)[0] || '';
  return (firstWord.slice(0, 5) || fallback).toUpperCase();
}

function loadRadioSettings(): RadioWidgetSettings {
  const fallback: RadioWidgetSettings = {
    band: 'am',
    bandNames: { ...DEFAULT_BAND_NAMES },
    presetCustomNames: {},
    favorites: [],
  };
  try {
    const raw = localStorage.getItem(RADIO_SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<RadioWidgetSettings>;
    const band: RadioBand = parsed.band === 'fm' || parsed.band === 'am' ? parsed.band : 'am';
    const bandNames = {
      am:
        typeof parsed.bandNames?.am === 'string' && parsed.bandNames.am.trim()
          ? parsed.bandNames.am.trim().slice(0, 22)
          : DEFAULT_BAND_NAMES.am,
      fm:
        typeof parsed.bandNames?.fm === 'string' && parsed.bandNames.fm.trim()
          ? parsed.bandNames.fm.trim().slice(0, 22)
          : DEFAULT_BAND_NAMES.fm,
    };
    const presetCustomNames: Record<string, string> = {};
    if (parsed.presetCustomNames && typeof parsed.presetCustomNames === 'object') {
      for (const [k, v] of Object.entries(parsed.presetCustomNames)) {
        if (typeof v === 'string' && v.trim()) {
          presetCustomNames[k] = v.trim().slice(0, 28);
        }
      }
    }
    const favorites: SavedFavoriteStation[] = Array.isArray(parsed.favorites)
      ? parsed.favorites
          .filter(
            (f): f is SavedFavoriteStation =>
              Boolean(f) &&
              (f.band === 'am' || f.band === 'fm') &&
              typeof f.channelIndex === 'number' &&
              typeof f.name === 'string' &&
              f.name.trim().length > 0
          )
          .slice(0, 24)
          .map((f) => {
            const count = getBandChannelCount(f.band);
            const ch = Math.max(0, Math.min(count - 1, Math.round(f.channelIndex)));
            const freq = radioChannelToFreq(ch, f.band);
            const name = f.name.trim().slice(0, 28);
            return {
              id: typeof f.id === 'string' && f.id ? f.id : `${f.band}-${ch}`,
              band: f.band,
              channelIndex: ch,
              freq,
              freqLabel: formatRadioFreq(freq, f.band),
              name,
              callSign: makeCallSign(name, 'WCLB'),
              trackId: typeof f.trackId === 'string' ? f.trackId : undefined,
              createdAt: typeof f.createdAt === 'number' ? f.createdAt : Date.now(),
            };
          })
      : [];
    return { band, bandNames, presetCustomNames, favorites };
  } catch {
    return fallback;
  }
}

function persistRadioSettings(next: RadioWidgetSettings, sourceId?: string) {
  try {
    localStorage.setItem(RADIO_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    queueMicrotask(() => {
      try {
        window.dispatchEvent(
          new CustomEvent(RADIO_SETTINGS_SYNC_EVENT, {
            detail: { settings: next, sourceId },
          })
        );
      } catch {
        // Ignore dispatch errors
      }
    });
  } catch {
    // Ignore storage errors
  }
}

export function resolveTrackIndexForFmChannel(
  channelIndex: number,
  tracks: SoundCloudTrackItem[],
  currentTrackIndex: number,
  band: RadioBand = 'fm',
  favoriteStation?: SavedFavoriteStation | null
): number {
  if (!tracks.length) return 0;

  // If tuned to a user-saved favorite station pinned to a specific track, jump right to it!
  if (favoriteStation?.trackId) {
    const pinnedIdx = tracks.findIndex((t) => t.id === favoriteStation.trackId);
    if (pinnedIdx >= 0) return pinnedIdx;
  }

  const count = getBandChannelCount(band);
  const clamped = Math.max(0, Math.min(count - 1, Math.round(channelIndex)));
  const bandEntries = getBandTrackEntries(band, tracks);
  if (!bandEntries.length) return 0;

  const preset = getPresetForChannel(clamped, band);
  if (preset) {
    let pool = bandEntries;

    if (preset.vibe === 'heat') {
      pool = [...bandEntries]
        .sort((a, b) => (b.track.plays || 0) - (a.track.plays || 0))
        .slice(0, Math.min(12, bandEntries.length));
    } else if (preset.vibe === 'am') {
      pool = [...bandEntries]
        .sort((a, b) => (b.track.plays || 0) - (a.track.plays || 0))
        .slice(0, Math.min(14, bandEntries.length));
    } else if (preset.vibe === 'nashville') {
      pool = [...bandEntries]
        .sort((a, b) => (b.track.plays || 0) - (a.track.plays || 0))
        .slice(0, Math.min(16, bandEntries.length));
    } else if (preset.vibe === 'fresh') {
      pool = [...bandEntries]
        .sort((a, b) => {
          const da = a.track.releaseDate ? Date.parse(a.track.releaseDate) || 0 : a.track.scId || a.idx;
          const db = b.track.releaseDate ? Date.parse(b.track.releaseDate) || 0 : b.track.scId || b.idx;
          return db - da;
        })
        .slice(0, Math.min(14, bandEntries.length));
    } else if (preset.vibe === 'biggs') {
      const sig = bandEntries.filter(
        (x) =>
          (x.track.artist || '').toLowerCase().includes('biggs') ||
          (x.track.title || '').toLowerCase().includes('biggs')
      );
      if (sig.length) pool = sig;
    } else if (preset.vibe === 'club') {
      const liked = [...bandEntries]
        .sort((a, b) => (b.track.likes || 0) - (a.track.likes || 0))
        .slice(0, Math.min(15, bandEntries.length));
      if (liked.length) pool = liked;
    } else if (preset.vibe === 'late') {
      const mid = bandEntries.slice(
        Math.floor(bandEntries.length * 0.35),
        Math.max(1, Math.floor(bandEntries.length * 0.7))
      );
      if (mid.length) pool = mid;
    }

    const nonCurrent = pool.filter((x) => x.idx !== currentTrackIndex);
    const activePool = nonCurrent.length > 0 ? nonCurrent : pool;
    const pick =
      activePool[(clamped + Math.floor(Math.max(0, currentTrackIndex) / 3)) % activePool.length] ||
      pool[0];
    return pick.idx;
  }

  const slot = Math.floor((clamped / count) * bandEntries.length) % bandEntries.length;
  return bandEntries[slot]?.idx ?? bandEntries[0].idx;
}

function formatRadioTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Mechanical odometer rolling digit drum inside the vermilion needle reticle
 */
const DIGIT_CELL_H = 22;
const DIGITS_0_TO_9 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const RollingDigit = React.memo(function RollingDigit({
  digit,
  hidden = false,
}: {
  digit: number;
  hidden?: boolean;
}) {
  const safeDigit = Math.max(0, Math.min(9, digit));
  return (
    <span
      aria-hidden={hidden}
      className={`inline-block overflow-hidden relative transition-[width,opacity] duration-150 ${
        hidden ? 'w-0 opacity-0' : 'w-[11px] opacity-100'
      }`}
      style={{ height: `${DIGIT_CELL_H}px` }}
    >
      <span
        className="block will-change-transform transition-transform duration-100 ease-out"
        style={{
          transform: `translate3d(0, ${-safeDigit * DIGIT_CELL_H}px, 0)`,
        }}
      >
        {DIGITS_0_TO_9.map((n) => (
          <span
            key={n}
            className="block font-mono font-black text-[17px] leading-[22px] text-center tabular-nums"
            style={{ height: `${DIGIT_CELL_H}px` }}
          >
            {n}
          </span>
        ))}
      </span>
    </span>
  );
});

export interface IpodFmRulerDialHandle {
  nudgeChannel: (dir: 1 | -1) => void;
  stepPreset: (dir: 1 | -1) => void;
  sweepToTrackIndex: (trackIndex: number) => void;
}

export interface FmRadioWidgetBodyProps {
  theme: FmRadioShellTheme;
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
  soundEnabled: boolean;
  isActive?: boolean;
  isMobileLayout?: boolean;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTogglePlay: (e?: React.MouseEvent | React.TouchEvent) => void;
  onSelectTrack: (index: number) => void;
  onSeekBarClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onToggleMute: () => void;
  onOpenFullPlayer: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  /** The Spotify station that's on, which the readout shows instead of where the needle is */
  onAir?: { name: string; dial?: string } | null;
  onStationChange?: (info: {
    band: RadioBand;
    freq: number;
    stationName: string | null;
    channelIndex: number;
  }) => void;
}

export const FmRadioWidgetBody = forwardRef<IpodFmRulerDialHandle, FmRadioWidgetBodyProps>(
  function FmRadioWidgetBody(
    {
      theme,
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
      soundEnabled,
      isActive = true,
      isMobileLayout = false,
      onPrevTrack,
      onNextTrack,
      onTogglePlay,
      onSelectTrack,
      onSeekBarClick,
      onToggleMute,
      onOpenFullPlayer,
      onTriggerHaptic,
      onStationChange,
      onAir,
    },
    ref
  ) {
    const [settings, setSettings] = useState<RadioWidgetSettings>(() => loadRadioSettings());
    const band = settings.band;
    const channelCount = getBandChannelCount(band);
    const instanceIdRef = useRef<string>(
      `radio-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`
    );

    // Settings drawer state
    const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
    const [saveNameDraft, setSaveNameDraft] = useState<string>('');
    const [editingFavoriteId, setEditingFavoriteId] = useState<string | null>(null);
    const [editingFavoriteName, setEditingFavoriteName] = useState<string>('');
    const [amBandNameDraft, setAmBandNameDraft] = useState<string>(settings.bandNames.am);
    const [fmBandNameDraft, setFmBandNameDraft] = useState<string>(settings.bandNames.fm);
    const [editingPresetKey, setEditingPresetKey] = useState<string | null>(null);
    const [editingPresetName, setEditingPresetName] = useState<string>('');
    const [settingsToast, setSettingsToast] = useState<string | null>(null);
    const settingsToastTimerRef = useRef<number | null>(null);

    // Interactive "Smack the Radio" physics (single smack wakes radio & plays immediately)
    const [smackCount, setSmackCount] = useState<number>(0);
    const [isPressingSmack, setIsPressingSmack] = useState<boolean>(false);
    const [smackBurst, setSmackBurst] = useState<{
      id: number;
      dir: 1 | -1;
      power: 'ignite' | 'skip';
      label: string;
    } | null>(null);
    const smackBurstTimerRef = useRef<number | null>(null);

    useEffect(() => {
      return () => {
        if (smackBurstTimerRef.current) window.clearTimeout(smackBurstTimerRef.current);
      };
    }, []);

    const triggerSmackVisual = useCallback(
      (power: 'ignite' | 'skip', label: string, dirHint?: 1 | -1) => {
        const nextCount = smackCount + 1;
        setSmackCount(nextCount);
        const dir: 1 | -1 = dirHint ?? (nextCount % 2 === 0 ? 1 : -1);
        setSmackBurst({
          id: Date.now() + nextCount,
          dir,
          power,
          label,
        });
        if (smackBurstTimerRef.current) window.clearTimeout(smackBurstTimerRef.current);
        smackBurstTimerRef.current = window.setTimeout(() => setSmackBurst(null), 900);
      },
      [smackCount]
    );

    const flashSettingsToast = useCallback((msg: string) => {
      setSettingsToast(msg);
      if (settingsToastTimerRef.current) window.clearTimeout(settingsToastTimerRef.current);
      settingsToastTimerRef.current = window.setTimeout(() => setSettingsToast(null), 1800);
    }, []);

    const updateSettings = useCallback(
      (updater: (prev: RadioWidgetSettings) => RadioWidgetSettings) => {
        const next = updater(settingsRef.current);
        settingsRef.current = next;
        setSettings(next);
        persistRadioSettings(next, instanceIdRef.current);
      },
      []
    );

    // Sync settings across desktop/mobile mounted radio instances without setState-in-render
    useEffect(() => {
      const handleSync = (evt: Event) => {
        const custom = evt as CustomEvent<{
          settings?: RadioWidgetSettings;
          sourceId?: string;
        }>;
        const payload = custom.detail;
        if (!payload?.settings || payload.sourceId === instanceIdRef.current) return;
        settingsRef.current = payload.settings;
        setSettings(payload.settings);
        setAmBandNameDraft(payload.settings.bandNames.am);
        setFmBandNameDraft(payload.settings.bandNames.fm);
      };
      window.addEventListener(RADIO_SETTINGS_SYNC_EVENT, handleSync);
      return () => window.removeEventListener(RADIO_SETTINGS_SYNC_EVENT, handleSync);
    }, []);

    const initialChannel = useMemo(() => {
      return radioTrackIndexToChannel(currentTrackIndex, tracks, band);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const [displayPos, setDisplayPos] = useState<number>(initialChannel);
    const [isDragging, setIsDragging] = useState<boolean>(false);
    const [isCoasting, setIsCoasting] = useState<boolean>(false);
    const [lockedChannel, setLockedChannel] = useState<number>(initialChannel);
    const [lockFlash, setLockFlash] = useState<boolean>(false);
    const [viewportWidth, setViewportWidth] = useState<number>(256);

    const tapeViewportRef = useRef<HTMLDivElement | null>(null);
    const bandRef = useRef<RadioBand>(band);
    const settingsRef = useRef<RadioWidgetSettings>(settings);
    const posRef = useRef<number>(initialChannel);
    const velRef = useRef<number>(0);
    const targetSnapRef = useRef<number | null>(null);
    const isDraggingRef = useRef<boolean>(false);
    const dragMovedRef = useRef<boolean>(false);
    const isAutoSweepingRef = useRef<boolean>(false);
    const shouldSelectTrackOnSettleRef = useRef<boolean>(false);
    const isActiveRef = useRef<boolean>(isActive);
    const lastTickChannelRef = useRef<number>(initialChannel);
    const lastSettledChannelRef = useRef<number>(initialChannel);
    const soundEnabledRef = useRef<boolean>(soundEnabled);
    const tracksRef = useRef<SoundCloudTrackItem[]>(tracks);
    const currentTrackIndexRef = useRef<number>(currentTrackIndex);
    const onSelectTrackRef = useRef(onSelectTrack);
    const onTriggerHapticRef = useRef(onTriggerHaptic);
    const onStationChangeRef = useRef(onStationChange);
    const rafRef = useRef<number | null>(null);
    const lockFlashTimerRef = useRef<number | null>(null);
    const suppressNextTrackSyncRef = useRef<boolean>(false);

    const pointerSamplesRef = useRef<Array<{ x: number; t: number }>>([]);
    const dragStartXRef = useRef<number>(0);
    const dragStartPosRef = useRef<number>(initialChannel);
    const activePointerIdRef = useRef<number | null>(null);

    useEffect(() => {
      bandRef.current = band;
      settingsRef.current = settings;
    }, [band, settings]);

    useEffect(() => {
      soundEnabledRef.current = soundEnabled;
      if (!soundEnabled) {
        stopFmStaticBed();
      }
    }, [soundEnabled]);

    useEffect(() => {
      isActiveRef.current = isActive;
      if (!isActive) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        isDraggingRef.current = false;
        dragMovedRef.current = false;
        velRef.current = 0;
        targetSnapRef.current = null;
        shouldSelectTrackOnSettleRef.current = false;
        isAutoSweepingRef.current = false;
        setIsDragging(false);
        setIsCoasting(false);
        stopFmStaticBed();
      }
    }, [isActive]);

    useEffect(() => {
      tracksRef.current = tracks;
      currentTrackIndexRef.current = currentTrackIndex;
      onSelectTrackRef.current = onSelectTrack;
      onTriggerHapticRef.current = onTriggerHaptic;
      onStationChangeRef.current = onStationChange;
    }, [tracks, currentTrackIndex, onSelectTrack, onTriggerHaptic, onStationChange]);

    useEffect(() => {
      const el = tapeViewportRef.current;
      if (!el) return;
      const update = () => {
        if (el.clientWidth > 0) setViewportWidth(el.clientWidth);
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }, [settingsOpen]);

    useEffect(() => {
      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (lockFlashTimerRef.current) window.clearTimeout(lockFlashTimerRef.current);
        if (settingsToastTimerRef.current) window.clearTimeout(settingsToastTimerRef.current);
        stopFmStaticBed();
      };
    }, []);

    const getFavoriteAtChannel = useCallback(
      (ch: number, targetBand: RadioBand, currentSettings: RadioWidgetSettings) => {
        const rounded = Math.round(ch);
        return (
          currentSettings.favorites.find(
            (f) => f.band === targetBand && f.channelIndex === rounded
          ) || null
        );
      },
      []
    );

    const getStationDisplayName = useCallback(
      (ch: number, targetBand: RadioBand, currentSettings: RadioWidgetSettings): string | null => {
        const rounded = Math.round(ch);
        const fav = getFavoriteAtChannel(rounded, targetBand, currentSettings);
        if (fav) return fav.name;
        const preset = getPresetForChannel(rounded, targetBand);
        if (preset) {
          const custom = currentSettings.presetCustomNames[`${targetBand}:${rounded}`];
          return custom || preset.name;
        }
        return null;
      },
      [getFavoriteAtChannel]
    );

    const getBandAnchorChannels = useCallback(
      (targetBand: RadioBand, currentSettings: RadioWidgetSettings): number[] => {
        const set = new Set<number>();
        for (const p of getBandPresets(targetBand)) set.add(p.channelIndex);
        for (const f of currentSettings.favorites) {
          if (f.band === targetBand) set.add(f.channelIndex);
        }
        return Array.from(set).sort((a, b) => a - b);
      },
      []
    );

    const settleOnChannel = useCallback(
      (channelIdx: number, triggerTrackPlay: boolean) => {
        const activeBand = bandRef.current;
        const curSettings = settingsRef.current;
        const count = getBandChannelCount(activeBand);
        const clamped = Math.max(0, Math.min(count - 1, Math.round(channelIdx)));
        posRef.current = clamped;
        velRef.current = 0;
        targetSnapRef.current = null;
        isAutoSweepingRef.current = false;
        shouldSelectTrackOnSettleRef.current = false;
        setDisplayPos(clamped);
        setIsCoasting(false);
        setLockedChannel(clamped);
        stopFmStaticBed();

        const fav = getFavoriteAtChannel(clamped, activeBand, curSettings);
        const preset = getPresetForChannel(clamped, activeBand);
        const stationName = getStationDisplayName(clamped, activeBand, curSettings);
        const freq = radioChannelToFreq(clamped, activeBand);

        if (isActiveRef.current) {
          onStationChangeRef.current?.({
            band: activeBand,
            freq,
            stationName,
            channelIndex: clamped,
          });
        }

        if (triggerTrackPlay && isActiveRef.current) {
          playIpodSound('radioLock', {
            enabled: soundEnabledRef.current,
            isPreset: Boolean(fav || preset),
          });
          onTriggerHapticRef.current(fav || preset ? [8, 20, 10] : 8);

          setLockFlash(true);
          if (lockFlashTimerRef.current) window.clearTimeout(lockFlashTimerRef.current);
          lockFlashTimerRef.current = window.setTimeout(() => setLockFlash(false), 540);

          if (tracksRef.current.length > 0) {
            const nextTrackIdx = resolveTrackIndexForFmChannel(
              clamped,
              tracksRef.current,
              currentTrackIndexRef.current,
              activeBand,
              fav
            );
            if (nextTrackIdx !== currentTrackIndexRef.current) {
              suppressNextTrackSyncRef.current = true;
              onSelectTrackRef.current(nextTrackIdx);
            }
          }
        }
        lastSettledChannelRef.current = clamped;
      },
      [getFavoriteAtChannel, getStationDisplayName]
    );

    const ensureAnimationLoop = useCallback(() => {
      if (!isActiveRef.current) return;
      if (rafRef.current !== null) return;
      let lastTime = performance.now();

      const step = (now: number) => {
        if (!isActiveRef.current) {
          rafRef.current = null;
          stopFmStaticBed();
          return;
        }
        const activeBand = bandRef.current;
        const curSettings = settingsRef.current;
        const count = getBandChannelCount(activeBand);
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isDraggingRef.current) {
          rafRef.current = requestAnimationFrame(step);
          return;
        }

        const target = targetSnapRef.current;

        if (target !== null) {
          const diff = target - posRef.current;
          const speed = Math.abs(diff);

          if (speed < 0.015 && Math.abs(velRef.current) < 0.15) {
            const shouldPlay = shouldSelectTrackOnSettleRef.current;
            shouldSelectTrackOnSettleRef.current = false;
            rafRef.current = null;
            settleOnChannel(target, shouldPlay);
            return;
          }

          const stiffness = isAutoSweepingRef.current ? 11.2 : 14.5;
          const stepMove = diff * (1 - Math.exp(-stiffness * dt));
          posRef.current += stepMove;
          velRef.current = stepMove / dt;

          const nearest = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
          if (nearest !== lastTickChannelRef.current) {
            lastTickChannelRef.current = nearest;
            if (shouldSelectTrackOnSettleRef.current) {
              const isNamedStation = Boolean(
                getFavoriteAtChannel(nearest, activeBand, curSettings) ||
                  getPresetForChannel(nearest, activeBand)
              );
              const freqVal = radioChannelToFreq(nearest, activeBand);
              const isMajor =
                activeBand === 'am'
                  ? freqVal % 100 === 0
                  : Math.abs((freqVal % 1) - 0.1) < 0.05;
              playIpodSound('radioTick', {
                enabled: soundEnabledRef.current,
                isMajor,
                isPreset: isNamedStation,
              });
              onTriggerHapticRef.current(isNamedStation ? 6 : 3);
            }
          }

          if (shouldSelectTrackOnSettleRef.current) {
            const staticIntensity = Math.min(0.85, Math.min(1, speed * 0.22) * 0.75);
            setFmStaticScrubLevel(
              staticIntensity,
              posRef.current / Math.max(1, count - 1),
              soundEnabledRef.current
            );
          }
          setDisplayPos(posRef.current);
          rafRef.current = requestAnimationFrame(step);
          return;
        }

        const vel = velRef.current;
        if (Math.abs(vel) > 0.05) {
          posRef.current += vel * dt;

          if (posRef.current < 0) {
            posRef.current = 0;
            velRef.current = 0;
            targetSnapRef.current = 0;
          } else if (posRef.current > count - 1) {
            posRef.current = count - 1;
            velRef.current = 0;
            targetSnapRef.current = count - 1;
          } else {
            velRef.current = vel * Math.exp(-3.3 * dt);

            const nearest = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
            if (nearest !== lastTickChannelRef.current) {
              lastTickChannelRef.current = nearest;
              const isNamedStation = Boolean(
                getFavoriteAtChannel(nearest, activeBand, curSettings) ||
                  getPresetForChannel(nearest, activeBand)
              );
              const freqVal = radioChannelToFreq(nearest, activeBand);
              const isMajor =
                activeBand === 'am'
                  ? freqVal % 100 === 0
                  : Math.abs((freqVal % 1) - 0.1) < 0.05;
              playIpodSound('radioTick', {
                enabled: soundEnabledRef.current,
                isMajor,
                isPreset: isNamedStation,
              });
              onTriggerHapticRef.current(isNamedStation ? 6 : 3);
            }

            const offCenter = Math.abs(posRef.current - nearest) * 2;
            const speedNorm = Math.min(1, Math.abs(velRef.current) / 28);
            const staticLevel = Math.min(0.95, speedNorm * 0.72 + offCenter * 0.34);
            setFmStaticScrubLevel(
              staticLevel,
              posRef.current / Math.max(1, count - 1),
              soundEnabledRef.current
            );

            if (Math.abs(velRef.current) < 3.1) {
              let snapChannel = Math.max(
                0,
                Math.min(count - 1, Math.round(posRef.current + velRef.current * 0.12))
              );
              const anchors = getBandAnchorChannels(activeBand, curSettings);
              let closestAnchor: number | null = null;
              let closestDist = 1.25;
              for (const anchorCh of anchors) {
                const dist = Math.abs(anchorCh - posRef.current);
                if (dist < closestDist) {
                  closestDist = dist;
                  closestAnchor = anchorCh;
                }
              }
              if (closestAnchor !== null) {
                snapChannel = closestAnchor;
              }
              targetSnapRef.current = snapChannel;
              isAutoSweepingRef.current = false;
            }
          }

          setDisplayPos(posRef.current);
          rafRef.current = requestAnimationFrame(step);
          return;
        }

        const shouldPlay = shouldSelectTrackOnSettleRef.current;
        shouldSelectTrackOnSettleRef.current = false;
        rafRef.current = null;
        settleOnChannel(Math.round(posRef.current), shouldPlay);
      };

      rafRef.current = requestAnimationFrame(step);
    }, [getBandAnchorChannels, getFavoriteAtChannel, settleOnChannel]);

    const sweepToChannel = useCallback(
      (targetChannel: number, autoPlayOnArrive = true, explicitBand?: RadioBand) => {
        const targetBand = explicitBand ?? bandRef.current;
        const count = getBandChannelCount(targetBand);
        const clamped = Math.max(0, Math.min(count - 1, Math.round(targetChannel)));
        shouldSelectTrackOnSettleRef.current = autoPlayOnArrive;
        setIsCoasting(true);
        isAutoSweepingRef.current = true;
        velRef.current = 0;
        targetSnapRef.current = clamped;
        ensureAnimationLoop();
      },
      [ensureAnimationLoop]
    );

    // Switch between AM (SoundCloud) and FM (Apple Music)
    const handleSwitchBand = useCallback(
      (nextBand: RadioBand, targetChannel?: number, autoPlay = true) => {
        if (nextBand === bandRef.current && targetChannel === undefined) return;
        onTriggerHaptic(8);
        playIpodSound('radioStatic', {
          enabled: soundEnabledRef.current,
          dir: nextBand === 'fm' ? 1 : -1,
        });

        bandRef.current = nextBand;
        updateSettings((prev) => (prev.band === nextBand ? prev : { ...prev, band: nextBand }));

        const count = getBandChannelCount(nextBand);
        const bandFav = settingsRef.current.favorites.find((f) => f.band === nextBand);
        const defaultCh =
          targetChannel !== undefined
            ? Math.max(0, Math.min(count - 1, Math.round(targetChannel)))
            : bandFav
            ? bandFav.channelIndex
            : getBandPresets(nextBand)[1]?.channelIndex ?? 18;

        // Place dial cleanly within the new band range & sweep slightly for mechanical feel
        const startOffset = Math.max(0, Math.min(count - 1, defaultCh - 5));
        posRef.current = startOffset;
        setDisplayPos(startOffset);
        lastTickChannelRef.current = startOffset;

        if (autoPlay && tracksRef.current.length > 0) {
          const fav = getFavoriteAtChannel(defaultCh, nextBand, settingsRef.current);
          const nextTrackIdx = resolveTrackIndexForFmChannel(
            defaultCh,
            tracksRef.current,
            currentTrackIndexRef.current,
            nextBand,
            fav
          );
          if (nextTrackIdx !== currentTrackIndexRef.current) {
            suppressNextTrackSyncRef.current = true;
            onSelectTrackRef.current(nextTrackIdx);
          }
        }
        // Smooth visual glide to the band's channel (track already selected above so no double skip!)
        sweepToChannel(defaultCh, false, nextBand);
      },
      [getFavoriteAtChannel, onTriggerHaptic, sweepToChannel, updateSettings]
    );

    // Band-aware Prev / Next song skips (AM skips SoundCloud tracks, FM skips Apple Music tracks)
    const handleBandSkip = useCallback(
      (dir: 1 | -1) => {
        onTriggerHaptic(6);
        playIpodSound('radioStatic', { enabled: soundEnabledRef.current, dir });

        const activeBand = bandRef.current;
        const bandEntries = getBandTrackEntries(activeBand, tracksRef.current);
        // With a station on, it's on to the next station
        if (onAir || bandEntries.length === 0) {
          if (dir === 1) onNextTrack();
          else onPrevTrack();
          return;
        }
        const curPos = bandEntries.findIndex((e) => e.idx === currentTrackIndexRef.current);
        const nextBandPos =
          curPos >= 0
            ? (curPos + dir + bandEntries.length) % bandEntries.length
            : dir === 1
            ? 0
            : bandEntries.length - 1;
        const targetTrackIdx = bandEntries[nextBandPos].idx;
        if (targetTrackIdx !== currentTrackIndexRef.current) {
          onSelectTrackRef.current(targetTrackIdx);
        } else if (dir === 1) {
          onNextTrack();
        } else {
          onPrevTrack();
        }
      },
      [onAir, onNextTrack, onPrevTrack, onTriggerHaptic]
    );

    useImperativeHandle(
      ref,
      () => ({
        nudgeChannel: (dir: 1 | -1) => {
          const count = getBandChannelCount(bandRef.current);
          const base = targetSnapRef.current ?? Math.round(posRef.current);
          const next = Math.max(0, Math.min(count - 1, base + dir));
          shouldSelectTrackOnSettleRef.current = true;
          setIsCoasting(true);
          isAutoSweepingRef.current = false;
          targetSnapRef.current = next;
          ensureAnimationLoop();
        },
        stepPreset: (dir: 1 | -1) => {
          const activeBand = bandRef.current;
          const anchors = getBandAnchorChannels(activeBand, settingsRef.current);
          if (!anchors.length) return;
          const curr = Math.round(posRef.current);
          if (dir === 1) {
            const nextCh = anchors.find((ch) => ch > curr) ?? anchors[0];
            sweepToChannel(nextCh, true);
          } else {
            const prevCh = [...anchors].reverse().find((ch) => ch < curr) ?? anchors[anchors.length - 1];
            sweepToChannel(prevCh, true);
          }
        },
        sweepToTrackIndex: (trackIndex: number) => {
          if (suppressNextTrackSyncRef.current) {
            suppressNextTrackSyncRef.current = false;
            return;
          }
          const ch = radioTrackIndexToChannel(trackIndex, tracksRef.current, bandRef.current);
          sweepToChannel(ch, false);
        },
      }),
      [ensureAnimationLoop, getBandAnchorChannels, sweepToChannel]
    );

    // Visually sync dial when track changes externally (NEVER auto-selects or skips songs)
    const prevTrackIdxRef = useRef<number>(currentTrackIndex);
    useEffect(() => {
      if (prevTrackIdxRef.current === currentTrackIndex) return;
      prevTrackIdxRef.current = currentTrackIndex;
      if (suppressNextTrackSyncRef.current) {
        suppressNextTrackSyncRef.current = false;
        return;
      }
      const nextCh = radioTrackIndexToChannel(currentTrackIndex, tracks, bandRef.current);
      if (!isActiveRef.current) {
        posRef.current = nextCh;
        lastTickChannelRef.current = nextCh;
        lastSettledChannelRef.current = nextCh;
        setDisplayPos(nextCh);
        setLockedChannel(nextCh);
        return;
      }
      shouldSelectTrackOnSettleRef.current = false;
      setIsCoasting(true);
      isAutoSweepingRef.current = true;
      targetSnapRef.current = nextCh;
      ensureAnimationLoop();
    }, [currentTrackIndex, tracks, ensureAnimationLoop]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDraggingRef.current = true;
      dragMovedRef.current = false;
      isAutoSweepingRef.current = false;
      activePointerIdRef.current = e.pointerId;
      targetSnapRef.current = null;
      velRef.current = 0;
      dragStartXRef.current = e.clientX;
      dragStartPosRef.current = posRef.current;
      pointerSamplesRef.current = [{ x: e.clientX, t: performance.now() }];
      setIsDragging(true);
      setIsCoasting(false);
      onTriggerHaptic(5);

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Optional
      }
      ensureAnimationLoop();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current || activePointerIdRef.current !== e.pointerId) return;
      e.stopPropagation();

      const activeBand = bandRef.current;
      const count = getBandChannelCount(activeBand);
      const now = performance.now();
      const dx = e.clientX - dragStartXRef.current;
      if (Math.abs(dx) >= 4) {
        dragMovedRef.current = true;
      }
      let nextPos = dragStartPosRef.current - dx / PX_PER_CHANNEL;

      if (nextPos < 0) nextPos = nextPos * 0.25;
      if (nextPos > count - 1) {
        nextPos = count - 1 + (nextPos - (count - 1)) * 0.25;
      }

      posRef.current = nextPos;
      setDisplayPos(nextPos);

      const samples = pointerSamplesRef.current;
      samples.push({ x: e.clientX, t: now });
      while (samples.length > 6 || (samples.length > 2 && now - samples[0].t > 95)) {
        samples.shift();
      }

      const clampedNearest = Math.max(0, Math.min(count - 1, Math.round(nextPos)));
      if (clampedNearest !== lastTickChannelRef.current) {
        lastTickChannelRef.current = clampedNearest;
        const isNamedStation = Boolean(
          getFavoriteAtChannel(clampedNearest, activeBand, settingsRef.current) ||
            getPresetForChannel(clampedNearest, activeBand)
        );
        const freqVal = radioChannelToFreq(clampedNearest, activeBand);
        const isMajor =
          activeBand === 'am' ? freqVal % 100 === 0 : Math.abs((freqVal % 1) - 0.1) < 0.05;
        playIpodSound('radioTick', {
          enabled: soundEnabledRef.current,
          isMajor,
          isPreset: isNamedStation,
        });
        onTriggerHaptic(isNamedStation ? 6 : 3);
      }

      let instSpeed = 0;
      if (samples.length >= 2) {
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dtMs = Math.max(8, last.t - first.t);
        instSpeed = Math.abs((last.x - first.x) / PX_PER_CHANNEL) / (dtMs / 1000);
      }
      const offCenter = Math.abs(nextPos - clampedNearest) * 2;
      const staticLevel = Math.min(
        0.95,
        Math.min(1, instSpeed / 26) * 0.72 + offCenter * 0.36 + 0.14
      );
      setFmStaticScrubLevel(
        staticLevel,
        Math.max(0, Math.min(1, nextPos / Math.max(1, count - 1))),
        soundEnabledRef.current
      );
    };

    const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current || activePointerIdRef.current !== e.pointerId) return;
      e.stopPropagation();
      const didMove = dragMovedRef.current;
      isDraggingRef.current = false;
      dragMovedRef.current = false;
      activePointerIdRef.current = null;
      setIsDragging(false);

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (!didMove) {
        velRef.current = 0;
        targetSnapRef.current = null;
        shouldSelectTrackOnSettleRef.current = false;
        setIsCoasting(false);
        stopFmStaticBed();
        return;
      }

      const activeBand = bandRef.current;
      const count = getBandChannelCount(activeBand);
      const samples = pointerSamplesRef.current;
      let flingVel = 0;
      if (samples.length >= 2) {
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dtSec = Math.max(0.012, (last.t - first.t) / 1000);
        const rawPxPerSec = (last.x - first.x) / dtSec;
        flingVel = -(rawPxPerSec / PX_PER_CHANNEL);
        flingVel = Math.max(-74, Math.min(74, flingVel));
      }

      shouldSelectTrackOnSettleRef.current = true;

      if (Math.abs(flingVel) > 2.2) {
        velRef.current = flingVel;
        targetSnapRef.current = null;
        setIsCoasting(true);
      } else {
        velRef.current = 0;
        let snap = Math.max(0, Math.min(count - 1, Math.round(posRef.current)));
        const anchors = getBandAnchorChannels(activeBand, settingsRef.current);
        for (const anchorCh of anchors) {
          if (Math.abs(anchorCh - posRef.current) <= 0.75) {
            snap = anchorCh;
            break;
          }
        }
        targetSnapRef.current = snap;
        setIsCoasting(true);
      }

      ensureAnimationLoop();
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 1) return;
      const impulse = Math.max(-36, Math.min(36, delta * 0.22));
      velRef.current = Math.max(-65, Math.min(65, velRef.current + impulse));
      targetSnapRef.current = null;
      shouldSelectTrackOnSettleRef.current = true;
      setIsCoasting(true);
      ensureAnimationLoop();
    };

    const clampedPos = Math.max(0, Math.min(channelCount - 1, displayPos));
    const currentFreq =
      band === 'am'
        ? AM_MIN_FREQ + clampedPos * AM_STEP_KHZ
        : FM_MIN_FREQ + clampedPos * FM_STEP_MHZ;

    // Digits for rolling odometer reticle
    const amRounded = Math.round(currentFreq);
    const amThousands = Math.floor(amRounded / 1000);
    const amHundreds = Math.floor((amRounded % 1000) / 100);
    const amTens = Math.floor((amRounded % 100) / 10);
    const amOnes = amRounded % 10;

    const fmTenthsTotal = Math.round(currentFreq * 10);
    const fmHundreds = Math.floor(fmTenthsTotal / 1000);
    const fmTens = Math.floor((fmTenthsTotal % 1000) / 100);
    const fmOnes = Math.floor((fmTenthsTotal % 100) / 10);
    const fmTenths = fmTenthsTotal % 10;

    const nearestChannel = Math.round(clampedPos);
    const activeFavorite = getFavoriteAtChannel(nearestChannel, band, settings);
    const activePreset = getPresetForChannel(nearestChannel, band);
    const activeStationName = getStationDisplayName(nearestChannel, band, settings);
    const isTuning = isDragging || isCoasting;
    const isLockedNamed = !isTuning && Boolean(activeStationName);

    const distFromChannel = Math.abs(clampedPos - nearestChannel);
    const signalBars = isTuning
      ? Math.max(1, Math.round((1 - distFromChannel * 1.6) * 3))
      : activeFavorite || activePreset
      ? 4
      : 3;

    const currentTrackObj = tracks[currentTrackIndex] || tracks[0];

    // Open Radio Settings drawer with pre-filled draft for current station
    const openRadioSettings = useCallback(() => {
      onTriggerHaptic(6);
      playIpodSound('select', { enabled: soundEnabledRef.current });
      const curCh = Math.max(0, Math.min(getBandChannelCount(band) - 1, Math.round(posRef.current)));
      const existingFav = getFavoriteAtChannel(curCh, band, settings);
      const defaultSuggestedName =
        existingFav?.name ||
        getStationDisplayName(curCh, band, settings) ||
        (trackTitle ? trackTitle.slice(0, 24) : `TheWclubbiggs ${formatRadioFreq(radioChannelToFreq(curCh, band), band)}`);
      setSaveNameDraft(defaultSuggestedName);
      setAmBandNameDraft(settings.bandNames.am);
      setFmBandNameDraft(settings.bandNames.fm);
      setEditingFavoriteId(null);
      setEditingPresetKey(null);
      setSettingsOpen(true);
    }, [band, getFavoriteAtChannel, getStationDisplayName, onTriggerHaptic, settings, trackTitle]);

    // Quick-save or save from settings for current frequency
    const handleSaveCurrentFavorite = useCallback(
      (customNameInput?: string) => {
        const curCh = Math.max(
          0,
          Math.min(getBandChannelCount(band) - 1, Math.round(posRef.current))
        );
        const freq = radioChannelToFreq(curCh, band);
        const freqLabel = formatRadioFreq(freq, band);
        const fallbackLabel =
          getStationDisplayName(curCh, band, settings) ||
          (trackTitle ? trackTitle.slice(0, 24) : `TheWclubbiggs ${freqLabel}`);
        const cleanName = (customNameInput ?? saveNameDraft).trim().slice(0, 28) || fallbackLabel;
        const callSign = makeCallSign(cleanName, 'WCLB');

        onTriggerHaptic([8, 18, 8]);
        playIpodSound('confirm', { enabled: soundEnabledRef.current });

        const nextStation: SavedFavoriteStation = {
          id: `${band}-${curCh}`,
          band,
          channelIndex: curCh,
          freq,
          freqLabel,
          name: cleanName,
          callSign,
          trackId: currentTrackObj?.id,
          createdAt: Date.now(),
        };

        updateSettings((prev) => {
          const withoutSame = prev.favorites.filter(
            (f) => !(f.band === band && f.channelIndex === curCh)
          );
          return {
            ...prev,
            favorites: [nextStation, ...withoutSame].slice(0, 24),
          };
        });

        setSaveNameDraft(cleanName);
        flashSettingsToast(`Saved "${cleanName}"`);
      },
      [
        band,
        currentTrackObj?.id,
        flashSettingsToast,
        getStationDisplayName,
        onTriggerHaptic,
        saveNameDraft,
        settings,
        trackTitle,
        updateSettings,
      ]
    );

    const handleRenameFavorite = useCallback(
      (favId: string, nextNameRaw: string) => {
        const trimmed = nextNameRaw.trim().slice(0, 28);
        if (!trimmed) return;
        onTriggerHaptic(6);
        playIpodSound('confirm', { enabled: soundEnabledRef.current });
        updateSettings((prev) => ({
          ...prev,
          favorites: prev.favorites.map((f) =>
            f.id === favId
              ? { ...f, name: trimmed, callSign: makeCallSign(trimmed, 'WCLB') }
              : f
          ),
        }));
        setEditingFavoriteId(null);
        setEditingFavoriteName('');
        flashSettingsToast(`Renamed to "${trimmed}"`);
      },
      [flashSettingsToast, onTriggerHaptic, updateSettings]
    );

    const handleDeleteFavorite = useCallback(
      (favId: string) => {
        onTriggerHaptic(6);
        playIpodSound('menu', { enabled: soundEnabledRef.current });
        updateSettings((prev) => ({
          ...prev,
          favorites: prev.favorites.filter((f) => f.id !== favId),
        }));
        if (editingFavoriteId === favId) {
          setEditingFavoriteId(null);
        }
        flashSettingsToast('Removed favorite');
      },
      [editingFavoriteId, flashSettingsToast, onTriggerHaptic, updateSettings]
    );

    const handleSaveBandNames = useCallback(() => {
      const nextAm = amBandNameDraft.trim().slice(0, 22) || DEFAULT_BAND_NAMES.am;
      const nextFm = fmBandNameDraft.trim().slice(0, 22) || DEFAULT_BAND_NAMES.fm;
      onTriggerHaptic(6);
      playIpodSound('confirm', { enabled: soundEnabledRef.current });
      updateSettings((prev) => ({
        ...prev,
        bandNames: { am: nextAm, fm: nextFm },
      }));
      setAmBandNameDraft(nextAm);
      setFmBandNameDraft(nextFm);
      flashSettingsToast('Station names updated');
    }, [amBandNameDraft, fmBandNameDraft, flashSettingsToast, onTriggerHaptic, updateSettings]);

    const handleRenamePreset = useCallback(
      (presetKey: string, nextNameRaw: string) => {
        const trimmed = nextNameRaw.trim().slice(0, 28);
        onTriggerHaptic(6);
        playIpodSound('confirm', { enabled: soundEnabledRef.current });
        updateSettings((prev) => {
          const nextMap = { ...prev.presetCustomNames };
          if (trimmed) {
            nextMap[presetKey] = trimmed;
          } else {
            delete nextMap[presetKey];
          }
          return { ...prev, presetCustomNames: nextMap };
        });
        setEditingPresetKey(null);
        setEditingPresetName('');
        flashSettingsToast(trimmed ? `Preset renamed` : 'Preset restored');
      },
      [flashSettingsToast, onTriggerHaptic, updateSettings]
    );

    const handleTuneFavorite = useCallback(
      (fav: SavedFavoriteStation) => {
        setSettingsOpen(false);
        if (fav.band !== bandRef.current) {
          handleSwitchBand(fav.band, fav.channelIndex, true);
        } else {
          onTriggerHaptic(6);
          sweepToChannel(fav.channelIndex, true);
        }
      },
      [handleSwitchBand, onTriggerHaptic, sweepToChannel]
    );

    // Quick-tune memory strip under the dial: prioritizes user's saved favorites for active band + default presets
    const quickTuneButtons = useMemo(() => {
      const items: Array<{
        id: string;
        channelIndex: number;
        label: string;
        fullName: string;
        isFavorite: boolean;
      }> = [];
      const seen = new Set<number>();

      for (const fav of settings.favorites) {
        if (fav.band !== band) continue;
        if (seen.has(fav.channelIndex)) continue;
        seen.add(fav.channelIndex);
        items.push({
          id: `fav-${fav.id}`,
          channelIndex: fav.channelIndex,
          label: fav.freqLabel,
          fullName: fav.name,
          isFavorite: true,
        });
      }

      for (const preset of getBandPresets(band)) {
        if (seen.has(preset.channelIndex)) continue;
        seen.add(preset.channelIndex);
        const customName = settings.presetCustomNames[`${band}:${preset.channelIndex}`];
        items.push({
          id: preset.id,
          channelIndex: preset.channelIndex,
          label: preset.shortLabel,
          fullName: customName || preset.name,
          isFavorite: false,
        });
      }

      return items.slice(0, 7);
    }, [band, settings.favorites, settings.presetCustomNames]);

    // Build graduated tick scale for active band (AM kHz or FM MHz)
    const rulerTicks = useMemo(() => {
      const favByChannel = new Map<number, SavedFavoriteStation>();
      for (const fav of settings.favorites) {
        if (fav.band === band) favByChannel.set(fav.channelIndex, fav);
      }

      return Array.from({ length: channelCount }, (_, idx) => {
        const freq = radioChannelToFreq(idx, band);
        const preset = getPresetForChannel(idx, band);
        const favorite = favByChannel.get(idx) || null;
        const customPresetName = preset
          ? settings.presetCustomNames[`${band}:${idx}`]
          : undefined;

        if (band === 'am') {
          const isHundred = freq % 100 === 0;
          const isFifty = freq % 50 === 0 && !isHundred;
          return {
            idx,
            freq,
            preset,
            favorite,
            callSign: favorite
              ? favorite.callSign
              : preset
              ? customPresetName
                ? makeCallSign(customPresetName, preset.callSign)
                : preset.callSign
              : null,
            label: isHundred || idx === 0 || idx === channelCount - 1 ? String(freq) : null,
            isMajor: isHundred || idx === 0 || idx === channelCount - 1,
            isHalf: isFifty,
          };
        }

        const whole = Math.floor(freq);
        const decimal = Math.round((freq - whole) * 10);
        const isEvenWholeLabel = decimal === 1 && whole % 2 === 0;
        const isOddMajor = decimal === 1 && whole % 2 === 1;
        const isHalf = decimal === 5;
        return {
          idx,
          freq,
          preset,
          favorite,
          callSign: favorite
            ? favorite.callSign
            : preset
            ? customPresetName
              ? makeCallSign(customPresetName, preset.callSign)
              : preset.callSign
            : null,
          label: isEvenWholeLabel ? String(whole) : idx === channelCount - 1 ? '108' : null,
          isMajor: isEvenWholeLabel || isOddMajor || idx === channelCount - 1,
          isHalf,
        };
      });
    }, [band, channelCount, settings.favorites, settings.presetCustomNames]);

    const tapeTranslateX = viewportWidth / 2 - displayPos * PX_PER_CHANNEL;
    const clampedPercent = Math.min(100, Math.max(0, playbackPercent || 0));
    const remainingMs = Math.max(0, (durationMs || 0) - (currentMs || 0));

    const isDarkShell =
      theme.id === 'black' ||
      theme.id === 'crimson' ||
      theme.id === 'orange' ||
      theme.id === 'cobalt';

    const bandAccent = band === 'am' ? '#EA580C' : '#E8431E';
    const bandTrackCount = getBandTrackEntries(band, tracks).length;

    const handleSmackRadio = (
      e?: React.MouseEvent | React.TouchEvent,
      options?: { source?: 'button' | 'chassis' }
    ) => {
      const source = options?.source ?? 'button';

      if (isPlaying) {
        if (source === 'chassis') {
          // Smack the top of the playing radio to jolt it into the next song
          onTriggerHaptic([16, 18, 12]);
          playIpodSound('radioSmack', { enabled: soundEnabledRef.current });
          triggerSmackVisual('skip', 'THWACK · NEXT!');
          handleBandSkip(1);
          return;
        }
        // Clean 1-tap pause on the center transport button
        onTriggerHaptic(8);
        playIpodSound('transport', { enabled: soundEnabledRef.current });
        onTogglePlay(e);
        return;
      }

      // Single crisp smack wakes the radio and starts playback immediately
      onTriggerHaptic([22, 16, 26]);
      playIpodSound('radioSmack', { enabled: soundEnabledRef.current });
      triggerSmackVisual('ignite', 'SMACK · ON AIR!');
      onTogglePlay(e);
    };

    const chassisAnimate = smackBurst
      ? smackBurst.power === 'ignite'
        ? {
            rotate: [0, smackBurst.dir * 6.5, -smackBurst.dir * 4.2, smackBurst.dir * 2.1, -smackBurst.dir * 0.7, 0],
            y: [0, 9, -4, 2, 0],
            scale: [1, 0.94, 1.03, 0.99, 1],
          }
        : {
            rotate: [0, smackBurst.dir * 5, -smackBurst.dir * 3.2, smackBurst.dir * 1.4, 0],
            y: [0, 6, -2.5, 1, 0],
            scale: [1, 0.96, 1.015, 1],
          }
      : isPressingSmack
      ? {
          rotate: 0,
          y: 2.5,
          scale: 0.985,
        }
      : {
          rotate: 0,
          y: 0,
          scale: 1,
        };

    return (
      <motion.div
        animate={chassisAnimate}
        transition={
          smackBurst
            ? { duration: smackBurst.power === 'ignite' ? 0.42 : 0.34, ease: [0.22, 1, 0.36, 1] }
            : { type: 'spring', stiffness: 460, damping: 24 }
        }
        className={`relative rounded-[24px] select-none ${
          isMobileLayout
            ? 'w-full max-w-[356px] p-[14px] pt-[12px] pb-[15px]'
            : 'w-[274px] sm:w-[292px] lg:w-[306px] p-[12px] pt-[11px] pb-[13px]'
        }`}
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
        {/* Floating Comic Smack Impact Callout + Radial Sparks */}
        <AnimatePresence>
          {smackBurst && (
            <motion.div
              key={smackBurst.id}
              initial={{ opacity: 0, y: 12, scale: 0.72, rotate: smackBurst.dir * -8 }}
              animate={{ opacity: 1, y: -18, scale: 1, rotate: smackBurst.dir * 3 }}
              exit={{ opacity: 0, y: -30, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 480, damping: 22 }}
              className="pointer-events-none absolute left-1/2 -top-3 -translate-x-1/2 z-40"
            >
              <div
                className={`px-2.5 py-1 rounded-lg border-2 border-[#1B1815] shadow-[2px_3px_0_#1B1815] text-[10.5px] font-black tracking-wide whitespace-nowrap inline-flex items-center gap-1 ${
                  smackBurst.power === 'ignite'
                    ? 'bg-[#34C786] text-[#151916]'
                    : smackBurst.power === 'skip'
                    ? 'bg-[#5EA2FF] text-[#14171F]'
                    : 'bg-[#FFD23F] text-[#1B1815]'
                }`}
              >
                <Zap className="w-3 h-3 fill-current shrink-0" />
                <span>{smackBurst.label}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Brushed anodized aluminum sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[24px] opacity-[0.14]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0px, rgba(255,255,255,0.35) 1px, transparent 1px, transparent 3px)',
          }}
        />

        {/* TOP HARDWARE SPEAKER GRILLE (INTERACTIVE SMACK BUMPER) + TUNER LABEL + SETTINGS & MUTE */}
        <div className="relative z-10 flex items-center justify-between gap-2 mb-2 px-0.5">
          {/* Interactive Smackable Micro-Perforated Speaker Grille */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSmackRadio(e, { source: 'chassis' });
            }}
            title={
              isPlaying
                ? 'Smack the radio top to jolt to the next track!'
                : 'Smack the radio to play!'
            }
            aria-label={isPlaying ? 'Smack radio for next track' : 'Smack radio to play'}
            className="group flex items-center gap-2 min-w-0 bg-transparent border-0 p-0.5 -m-0.5 rounded-lg hover:bg-black/10 active:scale-95 transition-all cursor-pointer text-left"
          >
            <div aria-hidden="true" className="grid grid-cols-8 gap-[2.5px] shrink-0">
              {Array.from({ length: 16 }).map((_, i) => (
                <span
                  key={i}
                  className="w-[2.5px] h-[2.5px] rounded-full"
                  style={{
                    backgroundColor: isDarkShell ? 'rgba(0,0,0,0.68)' : 'rgba(15,23,42,0.42)',
                    boxShadow: isDarkShell
                      ? '0 0.5px 0 rgba(255,255,255,0.16)'
                      : '0 0.5px 0 rgba(255,255,255,0.65)',
                  }}
                />
              ))}
            </div>
            <span
              className={`font-mono font-black tracking-[0.06em] truncate ${
                isMobileLayout ? 'text-[10.5px]' : 'text-[9.5px]'
              }`}
              style={{ color: isDarkShell ? 'rgba(255,255,255,0.84)' : 'rgba(15,23,42,0.74)' }}
            >
              {band === 'am' ? 'TheWclubbiggs · AM' : 'TheWclubbiggs · FM'}
            </span>
          </button>

          {/* Right: Signal Strength + Lock LED + Settings + Mute */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-end gap-[1.5px] h-[9px]" aria-hidden="true">
              {[1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="w-[2px] rounded-[0.5px] transition-colors duration-100"
                  style={{
                    height: `${bar * 2.2}px`,
                    backgroundColor:
                      bar <= signalBars
                        ? activeFavorite
                          ? '#F59E0B'
                          : isLockedNamed
                          ? bandAccent
                          : isTuning
                          ? '#D97706'
                          : '#16A34A'
                        : isDarkShell
                        ? 'rgba(255,255,255,0.2)'
                        : 'rgba(15,23,42,0.2)',
                  }}
                />
              ))}
            </span>

            <span
              aria-hidden="true"
              title={
                activeFavorite
                  ? 'Favorite Station Locked'
                  : isLockedNamed
                  ? 'Preset Station Locked'
                  : isTuning
                  ? 'Tuning Static'
                  : band === 'am'
                  ? 'AM SoundCloud'
                  : 'FM Apple Music'
              }
              className="w-[7px] h-[7px] rounded-full border border-black/35 transition-all duration-150"
              style={{
                backgroundColor: activeFavorite
                  ? '#F59E0B'
                  : isLockedNamed
                  ? '#FF4B24'
                  : isTuning
                  ? '#F59E0B'
                  : isPlaying
                  ? '#22C55E'
                  : '#64748B',
                boxShadow: activeFavorite
                  ? '0 0 8px rgba(245,158,11,0.9)'
                  : isLockedNamed
                  ? '0 0 8px rgba(232,67,30,0.9)'
                  : isTuning
                  ? '0 0 6px rgba(245,158,11,0.75)'
                  : undefined,
              }}
            />

            {/* Radio Settings Button (Rename & Save Favorite Stations) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (settingsOpen) {
                  onTriggerHaptic(5);
                  playIpodSound('menu', { enabled: soundEnabledRef.current });
                  setSettingsOpen(false);
                } else {
                  openRadioSettings();
                }
              }}
              aria-label={settingsOpen ? 'Close radio settings' : 'Open radio station settings'}
              aria-pressed={settingsOpen}
              title="Radio settings · Rename & save favorite stations"
              className={`rounded-full inline-flex items-center justify-center cursor-pointer border-0 transition-colors ${
                isMobileLayout ? 'w-8 h-8' : 'w-5 h-5'
              } ${
                settingsOpen
                  ? 'bg-[#E8431E] text-white shadow-[0_0_8px_rgba(232,67,30,0.6)]'
                  : 'bg-black/15 hover:bg-black/25'
              }`}
              style={
                settingsOpen
                  ? undefined
                  : { color: isDarkShell ? '#F8FAFC' : '#1E293B' }
              }
            >
              <Settings className={isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.5} />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute radio' : 'Mute radio'}
              className={`rounded-full inline-flex items-center justify-center cursor-pointer border-0 bg-black/15 hover:bg-black/25 transition-colors ${
                isMobileLayout ? 'w-8 h-8' : 'w-5 h-5'
              }`}
              style={{ color: isDarkShell ? '#F8FAFC' : '#1E293B' }}
            >
              {isMuted ? (
                <VolumeX
                  className={`${isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} text-[#EF4444]`}
                  strokeWidth={2.5}
                />
              ) : (
                <Radio className={isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.4} />
              )}
            </button>
          </div>
        </div>

        {/* TWO-STATION BAND SELECTOR: AM (SoundCloud) vs FM (Apple Music) */}
        <div
          data-ipod-screen
          role="tablist"
          aria-label="Radio band selector"
          className="relative z-10 grid grid-cols-2 gap-1 p-[3px] rounded-[10px] bg-[#0E1016] border border-black/35 mb-2 shadow-[inset_0_1px_4px_rgba(0,0,0,0.75)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={band === 'am'}
            onClick={(e) => {
              e.stopPropagation();
              handleSwitchBand('am');
            }}
            title={`AM Band · ${settings.bandNames.am} (SoundCloud)`}
            className={`px-2 rounded-[7px] font-extrabold tracking-tight cursor-pointer border-0 transition-all flex items-center justify-center gap-1 min-w-0 whitespace-nowrap ${
              isMobileLayout ? 'h-[34px] text-[12px]' : 'h-[24px] text-[10px]'
            } ${
              band === 'am'
                ? 'bg-[#EA580C] text-white shadow-[0_2px_8px_rgba(234,88,12,0.5)]'
                : 'bg-transparent text-[#94A3B8] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <span
              className={`font-mono font-black opacity-90 shrink-0 ${
                isMobileLayout ? 'text-[11px]' : 'text-[9.5px]'
              }`}
            >
              AM
            </span>
            <span className="opacity-55 shrink-0">·</span>
            <span className="truncate">{settings.bandNames.am}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={band === 'fm'}
            onClick={(e) => {
              e.stopPropagation();
              handleSwitchBand('fm');
            }}
            title={`FM Band · ${settings.bandNames.fm} (Apple Music)`}
            className={`px-2 rounded-[7px] font-extrabold tracking-tight cursor-pointer border-0 transition-all flex items-center justify-center gap-1 min-w-0 whitespace-nowrap ${
              isMobileLayout ? 'h-[34px] text-[12px]' : 'h-[24px] text-[10px]'
            } ${
              band === 'fm'
                ? 'bg-[#E11D48] text-white shadow-[0_2px_8px_rgba(225,29,72,0.5)]'
                : 'bg-transparent text-[#94A3B8] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <span
              className={`font-mono font-black opacity-90 shrink-0 ${
                isMobileLayout ? 'text-[11px]' : 'text-[9.5px]'
              }`}
            >
              FM
            </span>
            <span className="opacity-55 shrink-0">·</span>
            <span className="truncate">{settings.bandNames.fm}</span>
          </button>
        </div>

        {/* RECESSED STUDIO TUNER GLASS BEZEL: TUNER VIEW OR RADIO SETTINGS PANEL */}
        <div
          data-ipod-screen
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className={`relative z-10 rounded-[12px] bg-[#0E1016] mb-[10px] ${
            isMobileLayout ? 'p-[9px] pb-[10px]' : 'p-[7px] pb-[8px]'
          }`}
          style={{
            boxShadow:
              'inset 0 2px 8px rgba(0,0,0,0.92), 0 1px 0 rgba(255,255,255,0.38)',
          }}
        >
          {settingsOpen ? (
            /* =====================================================================
               RADIO SETTINGS VIEW (Rename AM/FM Stations, Save & Manage Favorites)
               ===================================================================== */
            <div
              className={`flex flex-col overflow-y-auto overscroll-contain pr-0.5 text-left ${
                isMobileLayout ? 'gap-2.5 max-h-[290px]' : 'gap-2 max-h-[206px]'
              }`}
            >
              {/* Settings Header */}
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`font-black tracking-[0.06em] uppercase text-[#FAF6EE] truncate ${
                      isMobileLayout ? 'text-[12px]' : 'text-[10.5px]'
                    }`}
                  >
                    Radio Settings
                  </span>
                  {settingsToast && (
                    <span
                      className={`font-mono font-bold text-[#F59E0B] truncate ${
                        isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
                      }`}
                    >
                      · {settingsToast}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTriggerHaptic(5);
                    playIpodSound('menu', { enabled: soundEnabledRef.current });
                    setSettingsOpen(false);
                  }}
                  className={`rounded-[5px] bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer border-0 shrink-0 whitespace-nowrap ${
                    isMobileLayout ? 'h-[30px] px-3 text-[12px]' : 'h-[19px] px-2 text-[9.5px]'
                  }`}
                >
                  Done
                </button>
              </div>

              {/* 1. Save Current Tuned Frequency as a Favorite Station */}
              <div className="rounded-[8px] bg-white/[0.05] border border-white/10 p-2 space-y-1.5">
                <div
                  className={`flex items-center justify-between gap-1 font-mono text-[#CBD5E1] ${
                    isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
                  }`}
                >
                  <span className="font-bold text-[#F6D377] uppercase tracking-wider">
                    Save Current Station
                  </span>
                  <span className="tabular-nums text-white/85">
                    {band.toUpperCase()} {formatRadioFreq(currentFreq, band)}{' '}
                    {band === 'am' ? 'kHz' : 'MHz'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={saveNameDraft}
                    maxLength={28}
                    onChange={(e) => setSaveNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveCurrentFavorite();
                      }
                    }}
                    placeholder="Station name…"
                    aria-label="Favorite station name"
                    className={`flex-1 min-w-0 px-2.5 rounded-[5px] bg-[#171B26] border border-white/15 focus:border-[#E8431E] focus:outline-none font-semibold text-white placeholder:text-white/35 ${
                      isMobileLayout ? 'h-[36px] text-[16px]' : 'h-[24px] text-[11px]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSaveCurrentFavorite();
                    }}
                    className={`rounded-[5px] bg-[#E8431E] hover:bg-[#FF5733] text-white font-extrabold cursor-pointer border-0 shrink-0 inline-flex items-center gap-1 whitespace-nowrap ${
                      isMobileLayout
                        ? 'h-[36px] px-3 text-[12px]'
                        : 'h-[24px] px-2.5 text-[10px]'
                    }`}
                  >
                    <Star className={isMobileLayout ? 'w-3.5 h-3.5 fill-current' : 'w-2.5 h-2.5 fill-current'} />
                    <span>{activeFavorite ? 'Update' : 'Save'}</span>
                  </button>
                </div>
              </div>

              {/* 2. Saved Favorite Stations List (Tune · Rename · Remove) */}
              <div className="space-y-1.5">
                <div
                  className={`flex items-center justify-between font-mono text-[#94A3B8] px-0.5 ${
                    isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
                  }`}
                >
                  <span className="font-bold uppercase tracking-wider">
                    Favorite Stations ({settings.favorites.length})
                  </span>
                  <span>Tap to tune</span>
                </div>

                {settings.favorites.length === 0 ? (
                  <div
                    className={`rounded-[7px] bg-white/[0.03] border border-white/8 px-2.5 py-2.5 text-[#94A3B8] text-center ${
                      isMobileLayout ? 'text-[12px]' : 'text-[10px]'
                    }`}
                  >
                    No saved favorites yet. Tune any AM or FM frequency and tap Save above.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {settings.favorites.map((fav) => {
                      const isEditing = editingFavoriteId === fav.id;
                      return (
                        <div
                          key={fav.id}
                          className={`rounded-[7px] bg-white/[0.06] border border-white/10 flex items-center justify-between gap-1.5 ${
                            isMobileLayout ? 'px-2 py-1.5 min-h-[42px]' : 'px-1.5 py-1'
                          }`}
                        >
                          {isEditing ? (
                            <div className="flex-1 flex items-center gap-1.5 min-w-0">
                              <input
                                type="text"
                                value={editingFavoriteName}
                                maxLength={28}
                                autoFocus
                                onChange={(e) => setEditingFavoriteName(e.target.value)}
                                onKeyDown={(e) => {
                                  e.stopPropagation();
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleRenameFavorite(fav.id, editingFavoriteName);
                                  } else if (e.key === 'Escape') {
                                    setEditingFavoriteId(null);
                                  }
                                }}
                                aria-label="Rename favorite station"
                                className={`flex-1 min-w-0 px-2 rounded-[4px] bg-[#171B26] border border-[#F59E0B] focus:outline-none font-semibold text-white ${
                                  isMobileLayout ? 'h-[34px] text-[16px]' : 'h-[22px] text-[10.5px]'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => handleRenameFavorite(fav.id, editingFavoriteName)}
                                aria-label="Save new station name"
                                className={`rounded-[4px] bg-[#16A34A] text-white inline-flex items-center justify-center cursor-pointer border-0 shrink-0 ${
                                  isMobileLayout ? 'w-[32px] h-[32px]' : 'w-[20px] h-[20px]'
                                }`}
                              >
                                <Check className={isMobileLayout ? 'w-4 h-4' : 'w-2.5 h-2.5'} strokeWidth={2.8} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingFavoriteId(null)}
                                aria-label="Cancel rename"
                                className={`rounded-[4px] bg-white/10 text-white/80 inline-flex items-center justify-center cursor-pointer border-0 shrink-0 ${
                                  isMobileLayout ? 'w-[32px] h-[32px]' : 'w-[20px] h-[20px]'
                                }`}
                              >
                                <X className={isMobileLayout ? 'w-4 h-4' : 'w-2.5 h-2.5'} strokeWidth={2.6} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleTuneFavorite(fav)}
                                title={`Tune to ${fav.band.toUpperCase()} ${fav.freqLabel} · ${fav.name}`}
                                className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer flex items-center gap-1.5 group"
                              >
                                <span
                                  className={`font-mono font-black uppercase shrink-0 tabular-nums ${
                                    isMobileLayout ? 'text-[11px]' : 'text-[9px]'
                                  } ${
                                    fav.band === 'am' ? 'text-[#FB923C]' : 'text-[#FF6A47]'
                                  }`}
                                >
                                  {fav.band.toUpperCase()} {fav.freqLabel}
                                </span>
                                <span
                                  className={`font-bold text-[#FAF6EE] group-hover:text-[#F6D377] truncate ${
                                    isMobileLayout ? 'text-[12.5px]' : 'text-[10.5px]'
                                  }`}
                                >
                                  {fav.name}
                                </span>
                              </button>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingFavoriteId(fav.id);
                                    setEditingFavoriteName(fav.name);
                                  }}
                                  aria-label={`Rename ${fav.name}`}
                                  title="Rename station"
                                  className={`rounded-[5px] bg-white/[0.08] hover:bg-white/20 text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer border-0 ${
                                    isMobileLayout ? 'w-[30px] h-[30px]' : 'w-[20px] h-[20px]'
                                  }`}
                                >
                                  <Pencil className={isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.3} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFavorite(fav.id)}
                                  aria-label={`Delete ${fav.name}`}
                                  title="Remove favorite"
                                  className={`rounded-[5px] bg-white/[0.08] hover:bg-[#DC2626]/70 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer border-0 ${
                                    isMobileLayout ? 'w-[30px] h-[30px]' : 'w-[20px] h-[20px]'
                                  }`}
                                >
                                  <Trash2 className={isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.3} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Rename Main Two Stations (AM SoundCloud & FM Apple Music) */}
              <div className="rounded-[8px] bg-white/[0.04] border border-white/10 p-2 space-y-2">
                <div
                  className={`flex items-center justify-between font-mono text-[#94A3B8] ${
                    isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
                  }`}
                >
                  <span className="font-bold uppercase tracking-wider">
                    Rename Main Bands
                  </span>
                  <span>AM = SC · FM = Apple</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="space-y-1">
                    <label
                      className={`block font-mono font-bold text-[#FB923C] ${
                        isMobileLayout ? 'text-[10px]' : 'text-[8.5px]'
                      }`}
                    >
                      AM (SoundCloud)
                    </label>
                    <input
                      type="text"
                      value={amBandNameDraft}
                      maxLength={22}
                      onChange={(e) => setAmBandNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') handleSaveBandNames();
                      }}
                      className={`w-full px-2 rounded-[5px] bg-[#171B26] border border-white/15 focus:border-[#EA580C] focus:outline-none font-semibold text-white ${
                        isMobileLayout ? 'h-[34px] text-[16px]' : 'h-[22px] text-[10.5px]'
                      }`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      className={`block font-mono font-bold text-[#FF6A47] ${
                        isMobileLayout ? 'text-[10px]' : 'text-[8.5px]'
                      }`}
                    >
                      FM (Apple Music)
                    </label>
                    <input
                      type="text"
                      value={fmBandNameDraft}
                      maxLength={22}
                      onChange={(e) => setFmBandNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') handleSaveBandNames();
                      }}
                      className={`w-full px-2 rounded-[5px] bg-[#171B26] border border-white/15 focus:border-[#E11D48] focus:outline-none font-semibold text-white ${
                        isMobileLayout ? 'h-[34px] text-[16px]' : 'h-[22px] text-[10.5px]'
                      }`}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAmBandNameDraft(DEFAULT_BAND_NAMES.am);
                      setFmBandNameDraft(DEFAULT_BAND_NAMES.fm);
                      updateSettings((prev) => ({
                        ...prev,
                        bandNames: { ...DEFAULT_BAND_NAMES },
                        presetCustomNames: {},
                      }));
                      flashSettingsToast('Defaults restored');
                    }}
                    className={`rounded-[5px] bg-white/[0.06] hover:bg-white/15 text-[#94A3B8] hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer border-0 ${
                      isMobileLayout ? 'h-[30px] px-2.5 text-[11px]' : 'h-[20px] px-1.5 text-[9px]'
                    }`}
                  >
                    <RotateCcw className={isMobileLayout ? 'w-3 h-3' : 'w-2.5 h-2.5'} />
                    <span>Reset Names</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBandNames}
                    className={`rounded-[5px] bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer border-0 ${
                      isMobileLayout ? 'h-[30px] px-3 text-[11.5px]' : 'h-[20px] px-2 text-[9.5px]'
                    }`}
                  >
                    Save Names
                  </button>
                </div>
              </div>

              {/* 4. Rename Built-In Presets for Current Band */}
              <div className="space-y-1.5">
                <div
                  className={`font-mono font-bold uppercase tracking-wider text-[#94A3B8] px-0.5 ${
                    isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
                  }`}
                >
                  {band.toUpperCase()} Band Presets
                </div>
                <div className="space-y-1">
                  {getBandPresets(band).map((preset) => {
                    const key = `${band}:${preset.channelIndex}`;
                    const displayName = settings.presetCustomNames[key] || preset.name;
                    const isEditing = editingPresetKey === key;
                    return (
                      <div
                        key={preset.id}
                        className={`rounded-[6px] bg-white/[0.04] border border-white/8 flex items-center justify-between gap-1.5 ${
                          isMobileLayout ? 'px-2 py-1.5 min-h-[38px]' : 'px-1.5 py-1'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-1.5 min-w-0">
                            <input
                              type="text"
                              value={editingPresetName}
                              maxLength={28}
                              autoFocus
                              onChange={(e) => setEditingPresetName(e.target.value)}
                              onKeyDown={(e) => {
                                e.stopPropagation();
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleRenamePreset(key, editingPresetName);
                                } else if (e.key === 'Escape') {
                                  setEditingPresetKey(null);
                                }
                              }}
                              className={`flex-1 min-w-0 px-2 rounded-[4px] bg-[#171B26] border border-[#E8431E] focus:outline-none font-semibold text-white ${
                                isMobileLayout ? 'h-[32px] text-[16px]' : 'h-[20px] text-[10px]'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => handleRenamePreset(key, editingPresetName)}
                              aria-label="Save preset name"
                              className={`rounded-[4px] bg-[#16A34A] text-white inline-flex items-center justify-center cursor-pointer border-0 shrink-0 ${
                                isMobileLayout ? 'w-[30px] h-[30px]' : 'w-[18px] h-[18px]'
                              }`}
                            >
                              <Check className={isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.8} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPresetKey(null)}
                              aria-label="Cancel preset rename"
                              className={`rounded-[4px] bg-white/10 text-white/80 inline-flex items-center justify-center cursor-pointer border-0 shrink-0 ${
                                isMobileLayout ? 'w-[30px] h-[30px]' : 'w-[18px] h-[18px]'
                              }`}
                            >
                              <X className={isMobileLayout ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} strokeWidth={2.6} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setSettingsOpen(false);
                                sweepToChannel(preset.channelIndex, true);
                              }}
                              className="flex-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer flex items-center gap-1.5"
                            >
                              <span
                                className={`font-mono font-bold text-[#94A3B8] tabular-nums shrink-0 ${
                                  isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
                                }`}
                              >
                                {preset.freqLabel}
                              </span>
                              <span
                                className={`font-semibold text-[#E2E8F0] truncate ${
                                  isMobileLayout ? 'text-[12px]' : 'text-[10px]'
                                }`}
                              >
                                {displayName}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPresetKey(key);
                                setEditingPresetName(displayName);
                              }}
                              aria-label={`Rename preset ${displayName}`}
                              title="Rename preset"
                              className={`rounded-[4px] bg-white/[0.07] hover:bg-white/20 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer border-0 shrink-0 ${
                                isMobileLayout ? 'w-[28px] h-[28px]' : 'w-[18px] h-[18px]'
                              }`}
                            >
                              <Pencil className={isMobileLayout ? 'w-3 h-3' : 'w-2.5 h-2.5'} strokeWidth={2.3} />
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* =====================================================================
               LIVE TUNER VIEW (Station Lock-In + Rolling Needle Digits + Ruler Tape)
               ===================================================================== */
            <>
              {/* Station Name Lock-In Banner + Favorite Star + Rolling Digits Reticle */}
              <div className="flex items-center justify-between gap-1.5 mb-2 px-0.5">
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-1">
                    <span
                      className={`font-mono font-extrabold tracking-[0.12em] uppercase shrink-0 ${
                        isMobileLayout ? 'text-[9.5px]' : 'text-[8.5px]'
                      } ${
                        activeFavorite && !isTuning
                          ? 'text-[#F59E0B]'
                          : isLockedNamed
                          ? 'text-[#FF5733]'
                          : isTuning
                          ? 'text-[#F59E0B]'
                          : 'text-[#34D399]'
                      }`}
                    >
                      {onAir && !isTuning
                        ? 'ON AIR'
                        : isTuning
                        ? 'TUNING'
                        : activeFavorite
                        ? 'SAVED FAV'
                        : activePreset
                        ? 'LOCKED'
                        : band === 'am'
                        ? 'TheWclubbiggs AM'
                        : 'TheWclubbiggs FM'}
                    </span>
                    <span className={`text-[8.5px] font-mono text-white/35 truncate ${onAir ? 'hidden' : ''}`}>
                      · {bandTrackCount} {band === 'am' ? 'SC' : 'AM'}
                    </span>
                  </div>
                  <div
                    className={`font-black tracking-[0.01em] truncate leading-tight transition-colors ${
                      isMobileLayout ? 'text-[12px]' : 'text-[11.5px]'
                    } ${
                      activeFavorite && !isTuning
                        ? 'text-[#F6D377]'
                        : isLockedNamed
                        ? lockFlash
                          ? 'text-[#FF8566]'
                          : 'text-[#FAF6EE]'
                        : isTuning
                        ? 'text-[#F6D377]'
                        : 'text-[#CBD5E1]'
                    }`}
                  >
                    {onAir && !isTuning
                      ? onAir.name
                      : activeStationName
                      ? activeStationName
                      : isTuning
                      ? 'FLING TAPE TO TUNE…'
                      : `TheWclubbiggs · CH ${String(nearestChannel + 1).padStart(2, '0')}`}
                  </div>
                </div>

                {/* Quick Save / Rename Favorite Star Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeFavorite) {
                      openRadioSettings();
                    } else {
                      handleSaveCurrentFavorite(
                        activeStationName ||
                          (trackTitle
                            ? trackTitle.slice(0, 24)
                            : `TheWclubbiggs ${formatRadioFreq(currentFreq, band)}`)
                      );
                    }
                  }}
                  aria-label={
                    activeFavorite
                      ? 'Edit saved favorite station'
                      : 'Save current frequency as favorite station'
                  }
                  title={
                    activeFavorite
                      ? 'Saved favorite · Tap to rename in Settings'
                      : 'Save this frequency as a favorite station'
                  }
                  className={`rounded-[6px] inline-flex items-center justify-center cursor-pointer border transition-all shrink-0 ${
                    isMobileLayout ? 'w-[32px] h-[32px]' : 'w-[24px] h-[24px]'
                  } ${
                    activeFavorite
                      ? 'bg-[#F59E0B]/20 border-[#F59E0B]/70 text-[#F59E0B]'
                      : 'bg-white/[0.06] hover:bg-white/15 border-white/15 text-white/60 hover:text-[#F6D377]'
                  }`}
                >
                  <Star
                    className={`${isMobileLayout ? 'w-3.5 h-3.5' : 'w-3 h-3'} ${
                      activeFavorite ? 'fill-current' : ''
                    }`}
                    strokeWidth={2.3}
                  />
                </button>

                {/* Rolling Frequency Digits Perched Above the Vermilion Needle */}
                <div
                  className={`shrink-0 inline-flex items-center px-1.5 py-[2px] rounded-[5px] border bg-[#13161F] transition-all duration-150 ${
                    lockFlash
                      ? 'border-[#FF6A47] shadow-[0_0_14px_rgba(232,67,30,0.7)] scale-[1.03]'
                      : activeFavorite && !isTuning
                      ? 'border-[#F59E0B] shadow-[0_0_10px_rgba(245,158,11,0.4)]'
                      : isLockedNamed
                      ? 'border-[#E8431E] shadow-[0_0_10px_rgba(232,67,30,0.45)]'
                      : 'border-[#E8431E]/80 shadow-[0_2px_6px_rgba(0,0,0,0.5)]'
                  }`}
                >
                  {onAir && !isTuning ? (
                    <span className="font-mono font-black text-[15px] leading-[22px] tabular-nums text-[#FF5733]">
                      {onAir.dial ?? 'FM'}
                      {onAir.dial && <span className="ml-1 text-[9px] font-extrabold">MHz</span>}
                    </span>
                  ) : band === 'am' ? (
                    <>
                      <span className="inline-flex items-center text-[#FB923C]">
                        <RollingDigit digit={amThousands} hidden={amThousands === 0} />
                        <RollingDigit digit={amHundreds} />
                        <RollingDigit digit={amTens} />
                        <RollingDigit digit={amOnes} />
                      </span>
                      <span className="ml-0.5 text-[8px] font-mono font-extrabold tracking-[0.06em] text-[#FB923C]/90 uppercase self-end pb-[2px]">
                        kHz
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center text-[#FF5733]">
                        <RollingDigit digit={fmHundreds} hidden={fmHundreds === 0} />
                        <RollingDigit digit={fmTens} />
                        <RollingDigit digit={fmOnes} />
                        <span className="font-mono font-black text-[17px] leading-[22px] w-[5px] text-center text-[#E8431E]">
                          .
                        </span>
                        <RollingDigit digit={fmTenths} />
                      </span>
                      <span className="ml-0.5 text-[8px] font-mono font-extrabold tracking-[0.06em] text-[#E8431E]/90 uppercase self-end pb-[2px]">
                        MHz
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* FULL-WIDTH FLINGABLE GRADUATED RULER TICK TAPE WITH FIXED VERMILION NEEDLE */}
              <div
                ref={tapeViewportRef}
                role="slider"
                aria-label={`${band.toUpperCase()} Radio Ruler Dial`}
                aria-valuemin={band === 'am' ? AM_MIN_FREQ : FM_MIN_FREQ}
                aria-valuemax={band === 'am' ? 1700 : 107.9}
                aria-valuenow={band === 'am' ? amRounded : Number(currentFreq.toFixed(1))}
                aria-valuetext={`${formatRadioFreq(currentFreq, band)} ${band === 'am' ? 'kHz' : 'MHz'}${
                  activeStationName ? ` ${activeStationName}` : ''
                }`}
                tabIndex={0}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                onWheel={handleWheel}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    sweepToChannel(
                      Math.min(channelCount - 1, Math.round(posRef.current) + 1),
                      true
                    );
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    sweepToChannel(Math.max(0, Math.round(posRef.current) - 1), true);
                  }
                }}
                className={`relative w-full rounded-[8px] overflow-hidden border border-[#2C313E] touch-none ${
                  isMobileLayout ? 'h-[82px]' : 'h-[68px]'
                } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                style={{
                  background:
                    band === 'am'
                      ? 'linear-gradient(180deg, #EFE5CE 0%, #FAF3E3 44%, #EFE3C8 100%)'
                      : 'linear-gradient(180deg, #E8E1D0 0%, #F8F4EA 44%, #EDE7D6 100%)',
                  boxShadow:
                    'inset 0 3px 8px rgba(15,17,22,0.42), inset 0 -2px 5px rgba(15,17,22,0.22)',
                }}
              >
                {/* Curved Recessed Glass Vignette on Left & Right */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-9 z-10"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(14,16,22,0.56) 0%, rgba(14,16,22,0) 100%)',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-9 z-10"
                  style={{
                    background:
                      'linear-gradient(270deg, rgba(14,16,22,0.56) 0%, rgba(14,16,22,0) 100%)',
                  }}
                />

                {/* Horizontal Vernier Tick Tape */}
                <div
                  className="absolute inset-y-0 left-0 will-change-transform pointer-events-none"
                  style={{
                    width: `${channelCount * PX_PER_CHANNEL}px`,
                    transform: `translate3d(${tapeTranslateX}px, 0, 0)`,
                  }}
                >
                  <div className="absolute left-0 right-0 bottom-[18px] h-[1px] bg-[#1E222B]/22" />

                  {rulerTicks.map((tick) => {
                    const x = tick.idx * PX_PER_CHANNEL;
                    const isNearNeedle = Math.abs(tick.idx - displayPos) < 0.45;
                    const isFav = Boolean(tick.favorite);
                    const hasStation = isFav || Boolean(tick.preset);
                    return (
                      <div
                        key={tick.idx}
                        className="absolute top-0 bottom-0"
                        style={{ left: `${x}px` }}
                      >
                        {tick.label && (
                          <span
                            className={`absolute top-[6px] -translate-x-1/2 font-mono font-extrabold tracking-tight text-[#1E222B] tabular-nums leading-none ${
                              isMobileLayout ? 'text-[11px]' : 'text-[10px]'
                            }`}
                          >
                            {tick.label}
                          </span>
                        )}

                        {/* Saved Favorite (Gold) or Built-In Preset (Vermilion) Diamond Marker */}
                        {hasStation && (
                          <span
                            className={`absolute -translate-x-1/2 w-[5.5px] h-[5.5px] rotate-45 rounded-[1px] ${
                              isMobileLayout ? 'top-[22px]' : 'top-[18px]'
                            }`}
                            style={{
                              backgroundColor: isFav
                                ? '#D97706'
                                : isNearNeedle
                                ? '#FF3B12'
                                : bandAccent,
                              boxShadow: isNearNeedle
                                ? isFav
                                  ? '0 0 7px rgba(217,119,6,0.9)'
                                  : '0 0 7px rgba(232,67,30,0.85)'
                                : undefined,
                            }}
                          />
                        )}

                        {/* Precision Graduated Ruler Tick */}
                        <span
                          className="absolute bottom-[18px] -translate-x-1/2 rounded-t-[0.5px]"
                          style={{
                            width: hasStation ? '2px' : tick.isMajor ? '1.5px' : '1px',
                            height: hasStation
                              ? isMobileLayout
                                ? '26px'
                                : '22px'
                              : tick.isMajor
                              ? isMobileLayout
                                ? '22px'
                                : '18px'
                              : tick.isHalf
                              ? isMobileLayout
                                ? '15px'
                                : '13px'
                              : '9px',
                            backgroundColor: isFav
                              ? '#B45309'
                              : tick.preset
                              ? bandAccent
                              : tick.isMajor
                              ? '#151820'
                              : 'rgba(24,28,37,0.44)',
                          }}
                        />

                        {/* Etched Call Sign Under Favorite / Preset Tick */}
                        {tick.callSign && (
                          <span
                            className={`absolute bottom-[4px] -translate-x-1/2 font-mono font-black tracking-[0.04em] whitespace-nowrap leading-none ${
                              isMobileLayout ? 'text-[8.5px]' : 'text-[8px]'
                            } ${isFav ? 'text-[#92400E]' : 'text-[#B82D10]'}`}
                          >
                            {tick.callSign}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* FIXED CENTER VERMILION TUNING NEEDLE */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center"
                >
                  <span
                    className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent"
                    style={{ borderTopColor: bandAccent }}
                  />
                  <span
                    className="flex-1 w-[2px] -mt-[1px]"
                    style={{
                      background:
                        band === 'am'
                          ? 'linear-gradient(180deg, #FB923C 0%, #EA580C 58%, #C2410C 100%)'
                          : 'linear-gradient(180deg, #FF532B 0%, #E8431E 58%, #C82C0B 100%)',
                      boxShadow: lockFlash
                        ? '0 0 10px rgba(232,67,30,0.95)'
                        : '0 0 4px rgba(232,67,30,0.6)',
                    }}
                  />
                  <span
                    className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[5px] border-l-transparent border-r-transparent -mt-[1px]"
                    style={{ borderBottomColor: bandAccent }}
                  />
                </div>
              </div>

              {/* SAVED FAVORITES & PRESET MEMORY BUTTONS */}
              <div
                className={`mt-2 flex items-center ${
                  isMobileLayout
                    ? 'gap-1 overflow-x-auto no-scrollbar pb-0.5'
                    : 'gap-[3.5px]'
                }`}
              >
                {quickTuneButtons.map((btn) => {
                  const isLocked = lockedChannel === btn.channelIndex && !isTuning;
                  const isNear = nearestChannel === btn.channelIndex;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTriggerHaptic(6);
                        sweepToChannel(btn.channelIndex, true);
                      }}
                      title={`${band.toUpperCase()} ${btn.label} · ${btn.fullName}`}
                      className={`rounded-[5px] font-mono font-extrabold tabular-nums cursor-pointer border transition-all leading-none flex items-center justify-center gap-0.5 whitespace-nowrap ${
                        isMobileLayout
                          ? 'flex-1 min-w-[44px] h-[30px] text-[10.5px] px-1.5 shrink-0'
                          : 'flex-1 h-[22px] text-[9px] px-0.5'
                      } ${
                        isLocked
                          ? btn.isFavorite
                            ? 'bg-[#D97706] text-white border-[#FCD34D] shadow-[0_0_9px_rgba(245,158,11,0.6)]'
                            : 'bg-[#E8431E] text-white border-[#FF8164] shadow-[0_0_9px_rgba(232,67,30,0.6)]'
                          : isNear
                          ? 'bg-[#E8431E]/25 text-[#FF8C70] border-[#E8431E]/60'
                          : btn.isFavorite
                          ? 'bg-[#F59E0B]/15 hover:bg-[#F59E0B]/28 text-[#FCD34D] border-[#F59E0B]/45'
                          : 'bg-white/[0.07] hover:bg-white/[0.15] text-[#CBD5E1] hover:text-white border-white/10'
                      }`}
                    >
                      {btn.isFavorite && (
                        <Star
                          className={
                            isMobileLayout
                              ? 'w-[8.5px] h-[8.5px] fill-current shrink-0'
                              : 'w-[7px] h-[7px] fill-current shrink-0'
                          }
                        />
                      )}
                      <span>{btn.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* NOW PLAYING TRACK STRIP + PROGRESS BAR */}
        <div
          data-ipod-screen
          className={`relative z-10 rounded-[10px] bg-black/22 border border-black/15 mb-2.5 ${
            isMobileLayout ? 'px-2.5 py-2' : 'px-2 py-1.5'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenFullPlayer}
              title="Open full catalog"
              className={`rounded-[6px] overflow-hidden shrink-0 border border-black/25 bg-[#181B24] p-0 cursor-pointer ${
                isMobileLayout ? 'w-[40px] h-[40px]' : 'w-[34px] h-[34px]'
              }`}
            >
              {trackArtwork ? (
                <img
                  src={trackArtwork}
                  alt={trackTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center">
                  <Disc3 className="w-4 h-4 text-[#F5D273]" />
                </span>
              )}
            </button>

            <div className="min-w-0 flex-1 text-left">
              <div
                className={`font-extrabold truncate leading-tight ${
                  isMobileLayout ? 'text-[12px]' : 'text-[11.5px]'
                }`}
                style={{ color: isDarkShell ? '#F8FAFC' : '#0F172A' }}
              >
                {trackTitle}
              </div>
              <div
                className={`font-semibold truncate leading-tight mt-0.5 ${
                  isMobileLayout ? 'text-[11px]' : 'text-[9.5px]'
                }`}
                style={{
                  color: isDarkShell ? 'rgba(226,232,240,0.72)' : 'rgba(30,41,59,0.72)',
                }}
              >
                {trackArtist || 'TheWclubbiggs'} ·{' '}
                {onAir ? 'Spotify' : currentTrackObj?.source === 'apple_music' ? 'FM Apple Music' : 'AM SoundCloud'}
              </div>
            </div>
          </div>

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
            className={`cursor-pointer w-full flex items-center ${onAir ? 'invisible' : ''} ${
              isMobileLayout ? 'mt-1.5 py-2 -my-1' : 'mt-1.5 py-0.5'
            }`}
          >
            <div
              className={`relative w-full rounded-full bg-black/25 overflow-hidden ${
                isMobileLayout ? 'h-[6px]' : 'h-[5px]'
              }`}
            >
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.max(2, clampedPercent)}%`,
                  background:
                    band === 'am'
                      ? 'linear-gradient(90deg, #EA580C 0%, #FB923C 100%)'
                      : 'linear-gradient(90deg, #E8431E 0%, #FF7852 100%)',
                }}
              />
            </div>
          </div>
          <div
            className={`flex items-center justify-between font-mono font-bold tabular-nums mt-0.5 ${onAir ? 'invisible' : ''} ${
              isMobileLayout ? 'text-[10.5px]' : 'text-[9px]'
            }`}
            style={{ color: isDarkShell ? 'rgba(226,232,240,0.72)' : 'rgba(30,41,59,0.72)' }}
          >
            <span>{formatRadioTime(currentMs)}</span>
            <span>{durationMs > 0 ? `-${formatRadioTime(remainingMs)}` : '0:00'}</span>
          </div>
        </div>

        {/* PHYSICAL TACTILE RADIO TRANSPORT & FINE-TUNE HARDWARE DECK */}
        <div
          data-ipod-wheel
          className={`relative z-10 flex items-center justify-between px-0.5 ${
            isMobileLayout ? 'gap-2' : 'gap-1.5'
          }`}
        >
          {/* Fine Tune Step Down */}
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(5);
              if (settingsOpen) setSettingsOpen(false);
              const next = Math.max(0, Math.round(posRef.current) - 1);
              sweepToChannel(next, true);
            }}
            aria-label={band === 'am' ? 'Tune down 10 kHz' : 'Tune down 0.2 MHz'}
            title={band === 'am' ? 'Tune -10 kHz' : 'Tune -0.2 MHz'}
            className={`rounded-[10px] flex items-center justify-center cursor-pointer active:scale-95 transition-transform border ${
              isMobileLayout ? 'h-[42px] w-[38px]' : 'h-[32px] w-[30px]'
            }`}
            style={{
              background: theme.wheelBg,
              borderColor: theme.wheelBorder,
              color: theme.wheelIconColor,
              boxShadow: '0 2px 5px rgba(0,0,0,0.22), inset 0 1px 1px rgba(255,255,255,0.45)',
            }}
          >
            <ChevronLeft className={isMobileLayout ? 'w-4 h-4' : 'w-3.5 h-3.5'} strokeWidth={2.6} />
          </button>

          {/* Skip Previous Track on Active Band (with Radio Static) */}
          <button
            type="button"
            onClick={() => handleBandSkip(-1)}
            aria-label={onAir ? 'Station before' : `Previous ${band === 'am' ? 'SoundCloud' : 'Apple Music'} song`}
            title={onAir ? 'Station before' : `Previous ${band === 'am' ? 'AM SoundCloud' : 'FM Apple Music'} song`}
            className={`flex-1 rounded-[11px] flex items-center justify-center cursor-pointer active:scale-95 transition-transform border ${
              isMobileLayout ? 'h-[44px]' : 'h-[34px]'
            }`}
            style={{
              background: theme.wheelBg,
              borderColor: theme.wheelBorder,
              color: theme.wheelIconColor,
              boxShadow: '0 2px 6px rgba(0,0,0,0.24), inset 0 1px 1px rgba(255,255,255,0.45)',
            }}
          >
            <SkipBack className={`${isMobileLayout ? 'w-4 h-4' : 'w-3.5 h-3.5'} fill-current`} strokeWidth={2.2} />
          </button>

          {/* Tactile Vermilion Interactive Smack-to-Play / Pause Button */}
          <div className="relative shrink-0">
            {/* Radial impact spark lines radiating off the button on smack */}
            <AnimatePresence>
              {smackBurst && (
                <motion.div
                  key={`sparks-${smackBurst.id}`}
                  aria-hidden="true"
                  initial={{ opacity: 1, scale: 0.65 }}
                  animate={{ opacity: 0, scale: 1.55 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.36, ease: 'easeOut' }}
                  className="pointer-events-none absolute -inset-2.5 flex items-center justify-center"
                >
                  <span
                    className={`w-full h-full rounded-[18px] border-2 ${
                      smackBurst.power === 'ignite'
                        ? 'border-[#34C786]'
                        : 'border-[#FFD23F]'
                    }`}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              whileTap={{ scale: 0.9, y: 1.5 }}
              transition={{ type: 'spring', stiffness: 520, damping: 24 }}
              onPointerDown={() => setIsPressingSmack(true)}
              onPointerUp={() => setIsPressingSmack(false)}
              onPointerCancel={() => setIsPressingSmack(false)}
              onPointerLeave={() => setIsPressingSmack(false)}
              onClick={(e) => handleSmackRadio(e, { source: 'button' })}
              aria-label={isPlaying ? 'Pause radio' : 'Play radio'}
              title={isPlaying ? 'Pause radio' : 'Play radio'}
              className={`relative rounded-[13px] flex items-center justify-center cursor-pointer border border-[#FF8566]/60 text-white shrink-0 select-none ${
                isMobileLayout ? 'h-[46px] w-[66px]' : 'h-[38px] w-[54px]'
              }`}
              style={{
                background:
                  band === 'am'
                    ? 'linear-gradient(180deg, #F97316 0%, #C2410C 100%)'
                    : 'linear-gradient(180deg, #F4552F 0%, #D43411 100%)',
                boxShadow:
                  '0 4px 10px rgba(212,52,17,0.42), inset 0 1.5px 1px rgba(255,255,255,0.38)',
              }}
            >
              {isPlaying ? (
                <Pause className={`${isMobileLayout ? 'w-5 h-5' : 'w-4 h-4'} fill-current`} strokeWidth={2.3} />
              ) : (
                <Play className={`${isMobileLayout ? 'w-5 h-5' : 'w-4 h-4'} fill-current ml-0.5`} strokeWidth={2.3} />
              )}
            </motion.button>
          </div>

          {/* Skip Next Track on Active Band (with Radio Static) */}
          <button
            type="button"
            onClick={() => handleBandSkip(1)}
            aria-label={onAir ? 'Next station' : `Next ${band === 'am' ? 'SoundCloud' : 'Apple Music'} song`}
            title={onAir ? 'Next station' : `Next ${band === 'am' ? 'AM SoundCloud' : 'FM Apple Music'} song`}
            className={`flex-1 rounded-[11px] flex items-center justify-center cursor-pointer active:scale-95 transition-transform border ${
              isMobileLayout ? 'h-[44px]' : 'h-[34px]'
            }`}
            style={{
              background: theme.wheelBg,
              borderColor: theme.wheelBorder,
              color: theme.wheelIconColor,
              boxShadow: '0 2px 6px rgba(0,0,0,0.24), inset 0 1px 1px rgba(255,255,255,0.45)',
            }}
          >
            <SkipForward className={`${isMobileLayout ? 'w-4 h-4' : 'w-3.5 h-3.5'} fill-current`} strokeWidth={2.2} />
          </button>

          {/* Fine Tune Step Up */}
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(5);
              if (settingsOpen) setSettingsOpen(false);
              const next = Math.min(channelCount - 1, Math.round(posRef.current) + 1);
              sweepToChannel(next, true);
            }}
            aria-label={band === 'am' ? 'Tune up 10 kHz' : 'Tune up 0.2 MHz'}
            title={band === 'am' ? 'Tune +10 kHz' : 'Tune +0.2 MHz'}
            className={`rounded-[10px] flex items-center justify-center cursor-pointer active:scale-95 transition-transform border ${
              isMobileLayout ? 'h-[42px] w-[38px]' : 'h-[32px] w-[30px]'
            }`}
            style={{
              background: theme.wheelBg,
              borderColor: theme.wheelBorder,
              color: theme.wheelIconColor,
              boxShadow: '0 2px 5px rgba(0,0,0,0.22), inset 0 1px 1px rgba(255,255,255,0.45)',
            }}
          >
            <ChevronRight className={isMobileLayout ? 'w-4 h-4' : 'w-3.5 h-3.5'} strokeWidth={2.6} />
          </button>
        </div>
      </motion.div>
    );
  }
);
