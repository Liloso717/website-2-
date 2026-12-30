/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Disc3,
  ListMusic,
  Pause,
  Play,
  Radio,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { SoundCloudTrackItem } from '../../data/soundcloudPlaylist';
import { playIpodSound } from '../../utils/ipodSounds';

export type VillaAudioDeviceMode = 'radio' | 'ipod';

export interface VillaAudioControllerProps {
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
  shuffleMode: boolean;
  onTogglePlay: (e?: React.MouseEvent) => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onSelectTrack: (idx: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
}

interface VillaAudioDeckProps extends VillaAudioControllerProps {
  mode: VillaAudioDeviceMode;
  onSwitchMode: (mode: VillaAudioDeviceMode) => void;
  onClose: () => void;
  onInteractionGesture?: (kind: 'tune' | 'press' | 'scroll') => void;
}

function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function trackIndexToFmFreq(trackIdx: number, total: number): string {
  if (total <= 1) return '97.7';
  const norm = Math.max(0, Math.min(1, trackIdx / (total - 1)));
  const freq = 88.1 + Math.round(norm * 99) * 0.2;
  return freq.toFixed(1);
}

export const VillaAudioDeck: React.FC<VillaAudioDeckProps> = ({
  mode,
  onSwitchMode,
  onClose,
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
  shuffleMode,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onSelectTrack,
  onToggleMute,
  onToggleShuffle,
  onInteractionGesture,
}) => {
  const [ipodScreen, setIpodScreen] = useState<'now-playing' | 'songs'>('now-playing');
  const [searchQuery, setSearchQuery] = useState('');

  const totalTracks = Math.max(1, tracks.length);
  const safeIndex = Math.max(0, Math.min(totalTracks - 1, currentTrackIndex));
  const fmFreq = trackIndexToFmFreq(safeIndex, totalTracks);

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tracks.map((track, idx) => ({ track, idx }));
    if (!q) return list;
    return list.filter(
      ({ track }) =>
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q)
    );
  }, [tracks, searchQuery]);

  const radioPresets = useMemo(() => {
    const pick = (ratio: number) =>
      Math.max(0, Math.min(totalTracks - 1, Math.floor((totalTracks - 1) * ratio)));
    return [
      { label: '717 FM', idx: pick(0) },
      { label: 'LOFT', idx: pick(0.32) },
      { label: 'LATE', idx: pick(0.66) },
      { label: 'VAULT', idx: pick(0.92) },
    ];
  }, [totalTracks]);

  const handleTuneSlider = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(totalTracks - 1, nextIdx));
    if (clamped === safeIndex) return;
    playIpodSound('radioTick', { enabled: true });
    onInteractionGesture?.('tune');
    onSelectTrack(clamped);
  };

  const handleTunePreset = (idx: number) => {
    playIpodSound('radioLock', { enabled: true });
    onInteractionGesture?.('press');
    onSelectTrack(idx);
  };

  const handleRandomFm = () => {
    playIpodSound('radioStatic', { enabled: true });
    onInteractionGesture?.('tune');
    const rand = Math.floor(Math.random() * totalTracks);
    onSelectTrack(rand === safeIndex ? (rand + 1) % totalTracks : rand);
  };

  if (mode === 'radio') {
    return (
      <div className="pointer-events-auto w-full max-w-[420px] rounded-2xl border border-[#d8b15a]/45 bg-[#12151a]/96 text-white shadow-[0_18px_48px_rgba(0,0,0,0.46)] overflow-hidden">
        {/* Radio Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#181c23]">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-3.5 h-3.5 text-[#f4d482] shrink-0" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#f4d482] truncate">
              WCLUB 717 FM Radio
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                isPlaying
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-400/25'
              }`}
            >
              {isPlaying ? 'ON AIR' : 'STANDBY'}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                playIpodSound('menu', { enabled: true });
                onSwitchMode('ipod');
              }}
              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 hover:bg-white/18 text-white/90 transition-colors cursor-pointer"
              title="Switch to Biggs Classic iPod"
            >
              iPod
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Close radio"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Illuminated Analog FM Dial Window */}
        <div className="px-3 pt-2.5 pb-2 bg-gradient-to-b from-[#2b1d0c] via-[#3a270f] to-[#201509] border-b border-[#d8b15a]/25">
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black tracking-tight tabular-nums text-[#fef3c7]">
                {fmFreq}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#f4d482]/80">
                MHz · CH {safeIndex + 1}/{totalTracks}
              </span>
            </div>
            <button
              type="button"
              onClick={handleRandomFm}
              className="px-2 py-0.5 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/30 text-[9.5px] font-bold text-[#fde68a] flex items-center gap-1 cursor-pointer transition-colors"
              title="Scan to random website song"
            >
              <Shuffle className="w-2.5 h-2.5" />
              <span>Scan</span>
            </button>
          </div>

          {/* Interactive Frequency Ruler Slider */}
          <div className="relative py-1">
            <div className="flex justify-between text-[8.5px] font-bold text-[#fde68a]/60 tabular-nums px-0.5 mb-1">
              <span>88</span>
              <span>92</span>
              <span>96</span>
              <span>100</span>
              <span>104</span>
              <span>108</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, totalTracks - 1)}
              value={safeIndex}
              onChange={(e) => handleTuneSlider(Number(e.target.value))}
              aria-label="FM Radio Frequency Tuner"
              className="w-full h-1.5 rounded-full appearance-none bg-black/50 accent-rose-500 cursor-pointer"
            />
          </div>

          {/* Station Presets */}
          <div className="flex items-center gap-1 mt-1.5">
            {radioPresets.map((preset) => {
              const isCurrent = preset.idx === safeIndex;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleTunePreset(preset.idx)}
                  className={`flex-1 py-0.5 rounded-md text-[9.5px] font-extrabold tracking-wide transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#d8b15a] text-[#12151a]'
                      : 'bg-black/35 text-[#fde68a]/80 hover:bg-black/55 border border-[#d8b15a]/20'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Track Readout + Transport Controls */}
        <div className="px-3 py-2.5 flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-lg bg-[#0c3a3d] border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
            {trackArtwork ? (
              <img src={trackArtwork} alt={trackTitle} className="w-full h-full object-cover" />
            ) : (
              <Disc3 className="w-5 h-5 text-[#f4d482]" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate text-white">{trackTitle || 'WCLUB Radio'}</div>
            <div className="text-[10px] text-white/60 truncate">{trackArtist || 'mrbiggs717o'}</div>
            <div className="mt-1.5 h-1 w-full rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-[width] duration-200"
                style={{ width: `${Math.max(0, Math.min(100, playbackPercent))}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                playIpodSound('radioTick', { enabled: true });
                onInteractionGesture?.('press');
                onPrevTrack();
              }}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/18 flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Previous song"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                playIpodSound('radioLock', { enabled: true });
                onInteractionGesture?.('press');
                onTogglePlay(e);
              }}
              className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center cursor-pointer transition-colors shadow-sm"
              aria-label={isPlaying ? 'Pause song' : 'Play song'}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                playIpodSound('radioTick', { enabled: true });
                onInteractionGesture?.('press');
                onNextTrack();
              }}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/18 flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Next song"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                playIpodSound('click', { enabled: true });
                onInteractionGesture?.('press');
                onToggleMute();
              }}
              className="w-7 h-7 rounded-full bg-white/8 hover:bg-white/16 text-white/75 flex items-center justify-center cursor-pointer transition-colors"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CLASSIC INTERACTIVE IPOD MODE
  return (
    <div className="pointer-events-auto w-full max-w-[360px] rounded-2xl border border-white/60 bg-gradient-to-b from-[#f1f4f8] via-[#dce1e9] to-[#c4ccd8] text-slate-900 shadow-[0_20px_52px_rgba(0,0,0,0.42)] overflow-hidden">
      {/* Brushed Aluminum Top Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-900/12">
        <div className="flex items-center gap-1.5 min-w-0">
          <Disc3 className="w-3.5 h-3.5 text-slate-700 shrink-0" />
          <span className="text-[11px] font-extrabold tracking-tight text-slate-800 truncate">
            Biggs Classic iPod
          </span>
          <span className="text-[9.5px] font-bold text-slate-500 tabular-nums shrink-0">
            {totalTracks} songs
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              playIpodSound('radioPowerUp', { enabled: true });
              onSwitchMode('radio');
            }}
            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/10 hover:bg-slate-900/18 text-slate-800 transition-colors cursor-pointer"
            title="Switch to WCLUB FM Radio"
          >
            Radio
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-slate-600 hover:text-slate-950 hover:bg-slate-900/10 transition-colors cursor-pointer"
            aria-label="Close iPod"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Side-by-Side Classic LCD Screen + Tactile Click Wheel */}
      <div className="p-2.5 flex items-center gap-3">
        {/* Backlit Classic iPod Screen */}
        <div className="flex-1 min-w-0 rounded-xl border-2 border-slate-800 bg-[#e8f0f8] overflow-hidden shadow-inner">
          {/* LCD Header */}
          <div className="px-2 py-1 bg-gradient-to-b from-slate-800 to-slate-900 text-white flex items-center justify-between text-[9.5px] font-bold">
            <span>{ipodScreen === 'songs' ? 'Website Songs' : isPlaying ? '▶ Now Playing' : '❚❚ Paused'}</span>
            <button
              type="button"
              onClick={() => {
                playIpodSound('menu', { enabled: true });
                onInteractionGesture?.('scroll');
                setIpodScreen((s) => (s === 'songs' ? 'now-playing' : 'songs'));
              }}
              className="flex items-center gap-0.5 text-emerald-300 hover:text-emerald-200 cursor-pointer"
            >
              <ListMusic className="w-2.5 h-2.5" />
              <span>{ipodScreen === 'songs' ? 'Player' : 'Songs'}</span>
            </button>
          </div>

          {ipodScreen === 'songs' ? (
            <div className="p-1.5 flex flex-col gap-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onInteractionGesture?.('scroll');
                  setSearchQuery(e.target.value);
                }}
                placeholder="Filter songs..."
                className="w-full px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <div className="max-h-[96px] overflow-y-auto divide-y divide-slate-300/60 pr-0.5">
                {filteredSongs.slice(0, 60).map(({ track, idx }) => {
                  const active = idx === safeIndex;
                  return (
                    <button
                      key={`${track.index}-${idx}`}
                      type="button"
                      onClick={() => {
                        playIpodSound('select', { enabled: true });
                        onInteractionGesture?.('press');
                        onSelectTrack(idx);
                        setIpodScreen('now-playing');
                      }}
                      className={`w-full text-left px-1.5 py-1 text-[10px] font-semibold truncate flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                        active
                          ? 'bg-blue-600 text-white rounded'
                          : 'text-slate-800 hover:bg-blue-500/15'
                      }`}
                    >
                      <span className="truncate">{track.title}</span>
                      {active && <span className="text-[8.5px] shrink-0">{isPlaying ? '♪' : '❚❚'}</span>}
                    </button>
                  );
                })}
                {filteredSongs.length === 0 && (
                  <div className="py-3 text-center text-[10px] text-slate-500">No matching songs</div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-2 flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <div className="w-11 h-11 rounded-md bg-[#0c3a3d] border border-slate-400/50 overflow-hidden flex items-center justify-center shrink-0">
                  {trackArtwork ? (
                    <img src={trackArtwork} alt={trackTitle} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-sm font-black text-[#f4d482]">W</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-extrabold text-slate-900 leading-tight truncate">
                    {trackTitle || 'WCLUB Track'}
                  </div>
                  <div className="text-[9.5px] font-semibold text-slate-600 truncate">
                    {trackArtist || 'mrbiggs717o'}
                  </div>
                  <div className="text-[9px] font-bold text-emerald-700 mt-0.5 tabular-nums">
                    #{safeIndex + 1} of {totalTracks}
                    {shuffleMode ? ' · Shuffle' : ''}
                  </div>
                </div>
              </div>

              {/* Scrubber + Time */}
              <div>
                <div className="h-1.5 w-full rounded-full bg-slate-300 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-blue-600 rounded-full transition-[width] duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, playbackPercent))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[8.5px] font-bold text-slate-500 tabular-nums mt-0.5">
                  <span>{formatMs(currentMs)}</span>
                  <span>{durationMs > 0 ? `-${formatMs(Math.max(0, durationMs - currentMs))}` : 'LIVE'}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Classic Tactile Click Wheel */}
        <div className="relative w-[104px] h-[104px] rounded-full bg-white border border-slate-300 shadow-[inset_0_2px_6px_rgba(0,0,0,0.08),0_4px_12px_rgba(0,0,0,0.12)] shrink-0">
          {/* Top: MENU */}
          <button
            type="button"
            onClick={() => {
              playIpodSound('menu', { enabled: true });
              onInteractionGesture?.('scroll');
              setIpodScreen((s) => (s === 'songs' ? 'now-playing' : 'songs'));
            }}
            className="absolute top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 text-[8.5px] font-black tracking-wider text-slate-600 hover:text-slate-950 cursor-pointer"
            title="Toggle Songs List"
          >
            MENU
          </button>

          {/* Left: Prev */}
          <button
            type="button"
            onClick={() => {
              playIpodSound('click', { enabled: true });
              onInteractionGesture?.('scroll');
              onPrevTrack();
            }}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-950 cursor-pointer"
            aria-label="Previous song"
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Right: Next */}
          <button
            type="button"
            onClick={() => {
              playIpodSound('click', { enabled: true });
              onInteractionGesture?.('scroll');
              onNextTrack();
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-slate-950 cursor-pointer"
            aria-label="Next song"
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Bottom: Play / Pause */}
          <button
            type="button"
            onClick={(e) => {
              playIpodSound('select', { enabled: true });
              onInteractionGesture?.('press');
              onTogglePlay(e);
            }}
            className="absolute bottom-1 left-1/2 -translate-x-1/2 p-1 text-slate-600 hover:text-slate-950 cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          </button>

          {/* Center Select / Shuffle Button */}
          <button
            type="button"
            onClick={(e) => {
              playIpodSound('select', { enabled: true });
              onInteractionGesture?.('press');
              if (ipodScreen === 'songs') {
                setIpodScreen('now-playing');
              } else {
                onTogglePlay(e);
              }
            }}
            onDoubleClick={() => {
              playIpodSound('click', { enabled: true });
              onInteractionGesture?.('press');
              onToggleShuffle();
            }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-gradient-to-b from-[#e2e7ef] to-[#c4ccd8] border border-slate-400/70 hover:brightness-105 active:scale-95 transition-all cursor-pointer shadow-inner"
            title="Play / Pause (Double-click for Shuffle)"
            aria-label="Center Select Button"
          />
        </div>
      </div>
    </div>
  );
};
