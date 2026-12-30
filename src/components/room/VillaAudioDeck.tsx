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

export type VillaAudioDeviceMode = 'radio';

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
  onClose: () => void;
  onInteractionGesture?: (kind: 'tune' | 'press' | 'scroll') => void;
}

function trackIndexToFmFreq(trackIdx: number, total: number): string {
  if (total <= 1) return '97.7';
  const norm = Math.max(0, Math.min(1, trackIdx / (total - 1)));
  const freq = 88.1 + Math.round(norm * 99) * 0.2;
  return freq.toFixed(1);
}

export const VillaAudioDeck: React.FC<VillaAudioDeckProps> = ({
  onClose,
  tracks,
  currentTrackIndex,
  trackTitle,
  trackArtist,
  trackArtwork,
  isPlaying,
  playbackPercent,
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
  const [showSongs, setShowSongs] = useState(false);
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
              onInteractionGesture?.('scroll');
              setShowSongs((open) => !open);
            }}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
              showSongs
                ? 'bg-[#d8b15a] text-[#12151a]'
                : 'bg-white/10 hover:bg-white/18 text-white/90'
            }`}
            title="Browse all songs"
          >
            <ListMusic className="w-3 h-3" />
            <span>{showSongs ? 'Dial' : `${totalTracks} Songs`}</span>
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

      {showSongs ? (
        /* Searchable Full 314-Song Library inside the Radio */
        <div className="px-3 py-2.5 bg-[#151920] border-b border-white/10 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onInteractionGesture?.('scroll');
                setSearchQuery(e.target.value);
              }}
              placeholder={`Search all ${totalTracks} songs...`}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/45 border border-white/15 text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#d8b15a]"
            />
            <button
              type="button"
              onClick={() => {
                playIpodSound('click', { enabled: true });
                onInteractionGesture?.('press');
                onToggleShuffle();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                shuffleMode
                  ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                  : 'bg-white/8 text-white/75 hover:bg-white/15 border border-white/10'
              }`}
              title="Toggle shuffle"
            >
              <Shuffle className="w-3 h-3" />
              <span>Shuffle</span>
            </button>
          </div>
          <div className="max-h-[168px] overflow-y-auto overscroll-contain divide-y divide-white/8 pr-0.5">
            {filteredSongs.map(({ track, idx }) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={`${track.index}-${idx}`}
                  type="button"
                  onClick={() => {
                    playIpodSound('radioLock', { enabled: true });
                    onInteractionGesture?.('press');
                    onSelectTrack(idx);
                  }}
                  className={`w-full text-left px-2 py-1.5 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#d8b15a]/20 text-[#fef3c7] font-bold rounded-md'
                      : 'text-white/85 hover:bg-white/8'
                  }`}
                >
                  <span className="truncate">
                    <span className="text-[10px] text-white/45 tabular-nums mr-1.5">#{idx + 1}</span>
                    {track.title}
                  </span>
                  <span className="text-[10px] text-white/50 shrink-0 truncate max-w-[90px]">
                    {active ? (isPlaying ? '♪ Playing' : '❚❚ Paused') : track.artist}
                  </span>
                </button>
              );
            })}
            {filteredSongs.length === 0 && (
              <div className="py-5 text-center text-xs text-white/50">No matching songs</div>
            )}
          </div>
        </div>
      ) : (
        /* Illuminated Analog FM Dial Window */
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
      )}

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
};
