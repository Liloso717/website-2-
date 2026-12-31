/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback } from 'react';
import { Eye, Pause, Play, Radio, SkipBack, SkipForward } from 'lucide-react';
import { loadIpodClickerEnabled, playIpodSound } from '../../utils/ipodSounds';

export interface CarRadioDeckProps {
  carName: string;
  driverPov: boolean;
  onTogglePov: () => void;
  isDarkSky: boolean;
  glassSurface: string;
  pillIdle: string;
  onTriggerHaptic?: (ms: number) => void;
  audio?: {
    isPlaying: boolean;
    trackTitle?: string;
    onTogglePlay: () => void;
    onPrevTrack: () => void;
    onNextTrack: () => void;
  };
  onOpenGps?: () => void;
}

const CarGlyph = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
    <circle cx="7" cy="17" r="2" />
    <path d="M9 17h6" />
    <circle cx="17" cy="17" r="2" />
  </svg>
);

/**
 * Compact, tactile in-car stereo + Driver POV control bar shown while Biggs is driving.
 * Designed to sit cleanly in the bottom HUD dock without blocking the left thumbstick or road view.
 */
export const CarRadioDeck = React.memo(function CarRadioDeck({
  carName,
  driverPov,
  onTogglePov,
  isDarkSky,
  glassSurface,
  pillIdle,
  onTriggerHaptic,
  audio,
  onOpenGps,
}: CarRadioDeckProps) {
  const siteAudioPlaying = Boolean(audio?.isPlaying);
  const activeLabel = audio?.trackTitle ?? 'WCLUB 717 FM';

  const handleTogglePov = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('select', { enabled: loadIpodClickerEnabled() });
    onTogglePov();
  }, [onTogglePov, onTriggerHaptic]);

  const handlePrev = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('radioStatic', { enabled: loadIpodClickerEnabled(), dir: -1 });
    audio?.onPrevTrack();
  }, [audio, onTriggerHaptic]);

  const handleTogglePlay = useCallback(() => {
    onTriggerHaptic?.(8);
    playIpodSound('select', { enabled: loadIpodClickerEnabled() });
    audio?.onTogglePlay();
  }, [audio, onTriggerHaptic]);

  const handleNext = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('radioStatic', { enabled: loadIpodClickerEnabled(), dir: 1 });
    audio?.onNextTrack();
  }, [audio, onTriggerHaptic]);

  const dividerCls = isDarkSky ? 'bg-white/15' : 'bg-slate-900/12';
  const povActiveCls = 'bg-[#0C3A3D] text-[#F4D482] border-[#D8B15A]/60 shadow-sm';

  return (
    <div className="car-deck-in pointer-events-none flex flex-col items-center gap-2 w-full">
      <div
        role="toolbar"
        aria-label={`${carName} driving view and radio controls`}
        className={`pointer-events-auto flex items-center gap-1 sm:gap-1.5 border rounded-full p-1 shadow-[0_10px_32px_rgba(0,0,0,0.28)] max-w-full ${glassSurface}`}
      >
        {/* Camera View Toggle: Driver POV vs Chase */}
        <button
          type="button"
          onClick={handleTogglePov}
          aria-pressed={driverPov}
          aria-label={
            driverPov
              ? 'Driver POV active. Switch to Chase camera'
              : 'Chase camera active. Switch to Driver POV'
          }
          title="Switch view (C)"
          className={`min-h-[44px] min-w-[82px] sm:min-w-[106px] px-2.5 sm:px-3 rounded-full border text-[11px] font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-all ${
            driverPov ? povActiveCls : `border-transparent ${pillIdle}`
          }`}
        >
          {driverPov ? (
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CarGlyph className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {driverPov ? (
              <>
                Driver<span className="hidden min-[380px]:inline"> POV</span>
              </>
            ) : (
              'Chase'
            )}
          </span>
        </button>

        <span aria-hidden="true" className={`w-px h-5 shrink-0 ${dividerCls}`} />

        {onOpenGps && (
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(6);
              onOpenGps();
            }}
            aria-label="Open GPS navigation and mini map"
            title="GPS"
            className={`min-h-[44px] min-w-[44px] px-2 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-all text-[11px] font-extrabold ${pillIdle}`}
          >
            GPS
          </button>
        )}

        {/* In-Car Radio Controls */}
        <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
          <div
            aria-label={`Car radio: ${activeLabel}`}
            className={`min-h-[44px] min-w-[44px] max-w-[136px] sm:max-w-[205px] px-2.5 rounded-full flex items-center gap-1.5 ${pillIdle}`}
          >
            {siteAudioPlaying ? (
              <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)] shrink-0" aria-hidden="true" />
            ) : (
              <Radio className="w-3.5 h-3.5 opacity-80 shrink-0" aria-hidden="true" />
            )}
            <span className="text-[11px] font-bold truncate leading-none">{activeLabel}</span>
          </div>

          {/* Skip Back */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous track"
            title="Previous track"
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-all ${pillIdle}`}
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          </button>

          {/* Play / Pause */}
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-pressed={siteAudioPlaying}
            aria-label={siteAudioPlaying ? 'Pause car radio' : 'Play car radio'}
            title={siteAudioPlaying ? 'Pause' : 'Play'}
            className="min-h-[44px] min-w-[44px] rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm cursor-pointer active:scale-95 transition-all"
          >
            {siteAudioPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>

          {/* Skip Forward */}
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next track"
            title="Next track"
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-all ${pillIdle}`}
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
});
