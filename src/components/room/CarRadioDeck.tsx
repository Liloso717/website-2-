/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useId } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {
  CLUB_STATIONS,
  playStation,
  stepStation,
  stopStation,
  toggleStation,
  useStation,
} from '../../services/stationPlayer';
import { StationList } from '../music/StationList';
import { StationSlot } from '../music/StationPlayer';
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
  tunerOpen: boolean;
  onToggleTuner: () => void;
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
  tunerOpen,
  onToggleTuner,
  onOpenGps,
}: CarRadioDeckProps) {
  const { station, playing, starting, needsTap, failed } = useStation();
  const drawerId = useId();

  const siteAudioPlaying = !station && Boolean(audio?.isPlaying);
  const isAnythingPlaying = station ? playing : siteAudioPlaying;
  const activeLabel = failed
    ? "Spotify didn't load"
    : needsTap
      ? 'Tap play on Spotify'
      : station
        ? station.name
        : siteAudioPlaying && audio?.trackTitle
          ? audio.trackTitle
          : 'FM Radio';

  const handleTogglePov = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('select', { enabled: loadIpodClickerEnabled() });
    onTogglePov();
  }, [onTogglePov, onTriggerHaptic]);

  const handleToggleTuner = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('select', { enabled: loadIpodClickerEnabled() });
    onToggleTuner();
  }, [onToggleTuner, onTriggerHaptic]);

  const handleStationPick = useCallback(() => {
    onTriggerHaptic?.(8);
    playIpodSound('radioStatic', { enabled: loadIpodClickerEnabled() });
  }, [onTriggerHaptic]);

  const handleTurnOffRadio = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('menu', { enabled: loadIpodClickerEnabled() });
    stopStation();
  }, [onTriggerHaptic]);

  const handlePrev = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('radioStatic', { enabled: loadIpodClickerEnabled(), dir: -1 });
    if (station) {
      stepStation(-1, 'car');
    } else if (audio?.isPlaying) {
      audio.onPrevTrack();
    } else if (CLUB_STATIONS.length > 0) {
      playStation(CLUB_STATIONS[CLUB_STATIONS.length - 1].id, 'car');
    }
  }, [audio, onTriggerHaptic, station]);

  const handleTogglePlay = useCallback(() => {
    onTriggerHaptic?.(8);
    if (station) {
      playIpodSound(playing ? 'select' : 'radioPowerUp', { enabled: loadIpodClickerEnabled() });
      toggleStation('car');
    } else if (audio?.isPlaying) {
      playIpodSound('select', { enabled: loadIpodClickerEnabled() });
      audio.onTogglePlay();
    } else if (CLUB_STATIONS.length > 0) {
      playIpodSound('radioPowerUp', { enabled: loadIpodClickerEnabled() });
      playStation(CLUB_STATIONS[0].id, 'car');
    }
  }, [audio, onTriggerHaptic, playing, station]);

  const handleNext = useCallback(() => {
    onTriggerHaptic?.(6);
    playIpodSound('radioStatic', { enabled: loadIpodClickerEnabled(), dir: 1 });
    if (station) {
      stepStation(1, 'car');
    } else if (audio?.isPlaying) {
      audio.onNextTrack();
    } else if (CLUB_STATIONS.length > 0) {
      playStation(CLUB_STATIONS[0].id, 'car');
    }
  }, [audio, onTriggerHaptic, station]);

  const dividerCls = isDarkSky ? 'bg-white/15' : 'bg-slate-900/12';
  const povActiveCls = 'bg-[#0C3A3D] text-[#F4D482] border-[#D8B15A]/60 shadow-sm';
  const tunerOpenCls = isDarkSky
    ? 'bg-white/14 text-white'
    : 'bg-[#0C3A3D]/10 text-[#0C3A3D]';
  const dialCls = isDarkSky ? 'text-[#F4D482]' : 'text-[#0C3A3D]';

  return (
    <div className="car-deck-in pointer-events-none flex flex-col items-center gap-2 w-full">
      {tunerOpen && (
        <section
          id={drawerId}
          aria-label={`${carName} car stereo station tuner`}
          className="car-drawer-in pointer-events-auto w-full max-w-md bg-[#0C3A3D]/95 border border-[#D8B15A]/40 rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.4)] text-white overflow-hidden backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#D8B15A]/20 bg-black/20">
            <div className="flex items-center gap-1.5 min-w-0">
              <Radio className="w-3.5 h-3.5 text-[#F4D482] shrink-0" aria-hidden="true" />
              <span className="text-[12px] font-extrabold text-white truncate">
                {carName}
              </span>
              <span aria-hidden="true" className="text-white/35 text-[10px] shrink-0">
                ·
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F4D482]/90 whitespace-nowrap shrink-0">
                Car Stereo · FM
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {station && (
                <button
                  type="button"
                  onClick={handleTurnOffRadio}
                  aria-label={`Turn off ${station.name}`}
                  className="min-h-[44px] min-w-[44px] px-2.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-[11px] font-bold text-white/90 transition-all cursor-pointer whitespace-nowrap"
                >
                  Off
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleTuner}
                aria-label="Close station tuner"
                title="Close tuner (R)"
                className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/12 active:scale-95 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="py-2">
            <StationSlot className="px-2 pb-2" />
            <StationList className="px-2" onPick={handleStationPick} origin="car" />
          </div>
        </section>
      )}

      <div
        role="toolbar"
        aria-label={`${carName} driving view and radio controls`}
        className={`pointer-events-auto flex items-center gap-1 sm:gap-1.5 border rounded-full p-1 shadow-[0_10px_32px_rgba(0,0,0,0.24)] max-w-full backdrop-blur-md ${glassSurface}`}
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
          {/* Station Selector / Drawer Toggle */}
          <button
            type="button"
            onClick={handleToggleTuner}
            aria-expanded={tunerOpen}
            aria-controls={tunerOpen ? drawerId : undefined}
            aria-label={
              failed
                ? `Car radio: Spotify didn't load. ${tunerOpen ? 'Close' : 'Open'} station tuner to retry`
                : needsTap
                  ? `Car radio: tap play on Spotify to hear ${station?.name ?? 'the station'}. ${tunerOpen ? 'Close' : 'Open'} station tuner`
                  : `Car radio: ${activeLabel}. ${tunerOpen ? 'Close' : 'Open'} station tuner`
            }
            title="Car radio stations (R)"
            className={`min-h-[44px] min-w-[44px] max-w-[136px] sm:max-w-[205px] px-2.5 rounded-full flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all ${
              tunerOpen ? tunerOpenCls : pillIdle
            }`}
          >
            <span className="relative flex items-center justify-center w-3.5 h-3.5 shrink-0" aria-hidden="true">
              {station ? (
                <>
                  {playing && (
                    <span
                      className="absolute inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400/75 animate-ping"
                    />
                  )}
                  <span
                    className={`relative inline-flex w-2.5 h-2.5 rounded-full ${starting ? 'animate-pulse' : ''}`}
                    style={{
                      backgroundColor: station.color,
                      boxShadow: playing
                        ? `0 0 8px ${station.color}`
                        : `0 0 4px ${station.color}88`,
                    }}
                  />
                </>
              ) : siteAudioPlaying ? (
                <>
                  <span className="absolute inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400/75 animate-ping" />
                  <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
                </>
              ) : (
                <Radio className="w-3.5 h-3.5 opacity-80" />
              )}
            </span>

            <span className="text-[11px] font-bold truncate leading-none">
              {activeLabel}
            </span>

            {station?.dial && !needsTap && !failed && (
              <span
                className={`hidden sm:inline text-[10px] font-extrabold tabular-nums leading-none shrink-0 ${dialCls}`}
              >
                {station.dial}
              </span>
            )}

            {tunerOpen ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
            )}
          </button>

          {/* Skip Back */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label={station || !siteAudioPlaying ? 'Previous radio station' : 'Previous track'}
            title={station || !siteAudioPlaying ? 'Previous station' : 'Previous track'}
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-all ${pillIdle}`}
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          </button>

          {/* Play / Pause */}
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-pressed={isAnythingPlaying}
            aria-label={
              isAnythingPlaying
                ? 'Pause car radio'
                : station
                  ? `Play ${station.name}`
                  : 'Play car radio'
            }
            title={isAnythingPlaying ? 'Pause' : 'Play'}
            className="min-h-[44px] min-w-[44px] rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm cursor-pointer active:scale-95 transition-all"
          >
            {isAnythingPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>

          {/* Skip Forward */}
          <button
            type="button"
            onClick={handleNext}
            aria-label={station || !siteAudioPlaying ? 'Next radio station' : 'Next track'}
            title={station || !siteAudioPlaying ? 'Next station' : 'Next track'}
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-all ${pillIdle}`}
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
});
