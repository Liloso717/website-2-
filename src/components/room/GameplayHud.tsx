/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Cloud, Moon, Music2, Pause, Play, SkipForward, Smartphone, Sun } from 'lucide-react';
import portraitUrl from '../../assets/images/villa_bio_portrait_460.webp';

interface GameplayHudProps {
  level: number;
  tierId: string;
  xpPct: number;
  /** Career energy doubles as the HP bar, like the reference gameplay HUD */
  energy: number;
  maxEnergy: number;
  location: string;
  /** "Nashville 5:42 PM · Rain · 58°" — real Nashville time + weather */
  skyLabel?: string;
  isDarkSky: boolean;
  /** MP3 card (bottom-right). Hidden in the car — the car radio deck owns audio there. */
  showMp3: boolean;
  trackTitle: string;
  trackSub: string;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNextTrack: () => void;
  onOpenPlayer: () => void;
  /** Biggs's VIP phone button, under the Nashville clock */
  onOpenPhone?: () => void;
}

/**
 * Gameplay HUD like Mike's reference video: Biggs's portrait with HP/XP bars
 * top-left, the Nashville clock top-right, and a compact MP3 PLAYER card
 * bottom-right. The round minimap (CityMiniMap) sits bottom-left and the
 * joystick above it. Everything sits below/above the existing top bar and
 * camera dock so nothing covers the stick or buttons at 390px.
 */
export const GameplayHud = React.memo(function GameplayHud({
  level,
  tierId,
  xpPct,
  energy,
  maxEnergy,
  location,
  skyLabel,
  isDarkSky,
  showMp3,
  trackTitle,
  trackSub,
  isPlaying,
  onTogglePlay,
  onNextTrack,
  onOpenPlayer,
  onOpenPhone,
}: GameplayHudProps) {
  const hp = maxEnergy > 0 ? Math.round((energy / maxEnergy) * 100) : 100;
  const time = skyLabel?.match(/(\d{1,2}:\d{2}\s*[AP]M)/i)?.[1] ?? '';
  const weather = skyLabel?.split('·').map((s) => s.trim()).filter(Boolean) ?? [];
  const weatherText = weather.slice(1).join(' · ');
  const rainy = /rain|drizzle|thunder/i.test(skyLabel ?? '');
  const cloudy = /cloud|overcast|fog|snow/i.test(skyLabel ?? '');

  return (
    <>
      {/* TOP-LEFT — portrait, HP + XP bars, where he is */}
      <div className="pointer-events-none fixed left-2.5 sm:left-3.5 top-[calc(env(safe-area-inset-top,0px)+54px)] z-20 select-none">
        <div className="flex items-start gap-1.5">
          <div className="w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] rounded-md overflow-hidden border-2 border-white/70 shadow-[0_6px_18px_rgba(0,0,0,0.45)] bg-[#0C3A3D]">
            <img src={portraitUrl} alt="Biggs" className="w-full h-full object-cover object-top" draggable={false} />
          </div>
          <div className="pt-0.5">
            <div className="text-[11px] font-black tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] leading-none">
              MRBIGGS717O <span className="text-[#F4D482]">Lv{level}</span>
            </div>
            <div className="mt-1.5 w-[118px] sm:w-[140px] h-[13px] rounded-[3px] border border-white/60 bg-black/55 overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-rose-700 to-rose-500 transition-[width] duration-500"
                style={{ width: `${Math.max(0, Math.min(100, hp))}%` }}
              />
              <span className="absolute inset-0 flex items-center px-1 text-[9px] font-extrabold text-white tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                HP {hp}/100
              </span>
            </div>
            <div className="mt-1 w-[118px] sm:w-[140px] h-[6px] rounded-[3px] border border-white/50 bg-black/55 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 transition-[width] duration-500"
                style={{ width: `${Math.max(0, Math.min(100, xpPct))}%` }}
              />
            </div>
            <div className="mt-1 text-[9.5px] font-bold tracking-[0.14em] text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] uppercase truncate max-w-[150px]">
              {tierId}-List · {location}
            </div>
          </div>
        </div>
      </div>

      {/* TOP-RIGHT — real Nashville clock + weather */}
      {time && (
        <div className="pointer-events-none fixed right-2.5 sm:right-3.5 top-[calc(env(safe-area-inset-top,0px)+54px)] z-20 select-none">
          <div className="flex items-center gap-1.5 rounded-md border border-white/50 bg-black/55 px-2 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.4)]">
            <span className="text-[13px] font-extrabold text-white tabular-nums tracking-wide leading-none">{time}</span>
            {rainy || cloudy ? (
              <Cloud className="w-3.5 h-3.5 text-sky-300" />
            ) : isDarkSky ? (
              <Moon className="w-3.5 h-3.5 text-[#F4D482]" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            )}
          </div>
          {weatherText && (
            <div className="mt-0.5 text-right text-[9.5px] font-bold text-white/85 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              Nashville · {weatherText}
            </div>
          )}
          {onOpenPhone && (
            <button
              type="button"
              onClick={onOpenPhone}
              aria-label="Open Biggs VIP phone"
              className="pointer-events-auto ml-auto mt-1.5 flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D8B15A]/70 bg-gradient-to-r from-[#5E0716]/95 to-[#1A0509]/95 px-3 text-[11px] font-black text-[#F4D482] shadow-[0_6px_18px_rgba(0,0,0,0.45)] active:scale-95 cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              VIP Phone
            </button>
          )}
        </div>
      )}

      {/* BOTTOM-RIGHT — MP3 PLAYER card, above the camera dock, JOG above it */}
      {showMp3 && (
        <div className="pointer-events-auto fixed right-2.5 sm:right-3.5 bottom-[calc(env(safe-area-inset-bottom,0px)+78px)] z-20 w-[150px] rounded-lg border border-white/45 bg-black/60 backdrop-blur-[2px] shadow-[0_8px_22px_rgba(0,0,0,0.45)] text-white select-none">
          <button
            type="button"
            onClick={onOpenPlayer}
            aria-label="Open the iPod player"
            className="w-full flex items-center gap-2 px-2 pt-1.5 pb-0.5 text-left cursor-pointer"
          >
            <span className="w-7 h-9 rounded-[4px] bg-gradient-to-b from-white to-slate-300 border border-black/30 flex flex-col items-center pt-1 shrink-0">
              <span className="w-4 h-2.5 rounded-[2px] bg-[#0C3A3D]" />
              <span className="mt-1 w-3.5 h-3.5 rounded-full border-2 border-slate-400" />
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-black tracking-[0.12em] leading-none">MP3 PLAYER</span>
              <span className="mt-1 block text-[10px] font-bold leading-tight truncate">{trackTitle}</span>
              <span className="block text-[9px] font-semibold text-white/70 leading-tight truncate">{trackSub}</span>
            </span>
          </button>
          <div className="flex items-center gap-1 px-1.5 pb-1.5">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause music' : 'Play music'}
              className="min-h-[36px] flex-1 rounded-md bg-white/12 hover:bg-white/20 active:scale-95 flex items-center justify-center gap-1 text-[10px] font-extrabold cursor-pointer transition-transform"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={onNextTrack}
              aria-label="Change track"
              className="min-h-[36px] flex-1 rounded-md bg-white/12 hover:bg-white/20 active:scale-95 flex items-center justify-center gap-1 text-[10px] font-extrabold cursor-pointer transition-transform"
            >
              <SkipForward className="w-3.5 h-3.5 fill-current" />
              Change Track
            </button>
            <Music2 className="w-3.5 h-3.5 text-[#F4D482] shrink-0" aria-hidden="true" />
          </div>
        </div>
      )}
    </>
  );
});
