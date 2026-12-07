/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';

interface SafeVideoPlayerProps {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  preload?: 'none' | 'metadata' | 'auto';
  className?: string;
  videoClassName?: string;
  videoStyle?: React.CSSProperties;
  compact?: boolean;
  onError?: () => void;
  onToggleMute?: () => void;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

/**
 * Custom lightweight HTML5 video player with `controls={false}`.
 * Avoids iOS Safari / WebKit native Shadow DOM ModernMediaControls bugs
 * (such as `ReferenceError: Can't find variable: EmptyRanges` inside
 * WebKit's `syncControl` / `buffered` / `played` handler).
 */
export const SafeVideoPlayer: React.FC<SafeVideoPlayerProps> = ({
  src,
  poster,
  autoPlay = false,
  loop = false,
  muted: controlledMuted,
  preload = 'none',
  className = '',
  videoClassName = 'w-full h-full object-cover block',
  videoStyle,
  compact = false,
  onError,
  onToggleMute,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(Boolean(autoPlay));
  const [internalMuted, setInternalMuted] = useState(
    controlledMuted !== undefined ? controlledMuted : true
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const effectiveMuted =
    controlledMuted !== undefined ? controlledMuted : internalMuted;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = effectiveMuted;
  }, [effectiveMuted]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    setCurrentTime(0);
    setDuration(0);
    if (autoPlay) {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(false);
    }
  }, [src, autoPlay]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleMuteClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onToggleMute) {
        onToggleMute();
        return;
      }
      setInternalMuted((prev) => {
        const next = !prev;
        if (videoRef.current) videoRef.current.muted = next;
        return next;
      });
    },
    [onToggleMute]
  );

  const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const nextTime = Number(e.target.value);
    if (!Number.isFinite(nextTime) || !videoRef.current) return;
    try {
      videoRef.current.currentTime = nextTime;
      setCurrentTime(nextTime);
    } catch {
      // Ignore seek before metadata ready
    }
  }, []);

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div
      className={`relative select-none bg-black overflow-hidden group ${className}`}
      onClick={togglePlay}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay={autoPlay}
        loop={loop}
        muted={effectiveMuted}
        playsInline
        controls={false}
        disableRemotePlayback
        preload={preload}
        style={videoStyle}
        className={videoClassName}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (Number.isFinite(t)) setCurrentTime(t);
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0 && d !== duration) setDuration(d);
        }}
        onError={onError}
      />

      {/* Center Play Overlay when paused */}
      {!isPlaying && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label="Play video"
          className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-black/65 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-white ml-0.5" />
        </button>
      )}

      {/* Compact Bottom Controls Overlay */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent flex items-center gap-2 ${
          compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
        }`}
      >
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause video' : 'Play video'}
          className="w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-white" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-2">
          <div className="relative flex-1 h-5 flex items-center">
            <div className="w-full h-1 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full bg-white rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.1}
              value={duration > 0 ? currentTime : 0}
              onChange={handleSeek}
              aria-label="Seek video position"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          {!compact && duration > 0 && (
            <span className="text-[12px] font-mono tabular-nums text-white/85 shrink-0">
              {formatSeconds(currentTime)} / {formatSeconds(duration)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleMuteClick}
          aria-label={effectiveMuted ? 'Unmute video' : 'Mute video'}
          className="w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          {effectiveMuted ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
};
