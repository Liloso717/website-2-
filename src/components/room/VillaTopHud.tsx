/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import type { WeatherMode } from '../../room3d/types';
import type { CareerTab } from '../../dressup/components/career/CareerSheet';

interface VillaTopHudProps {
  statusText: string;
  statusSwatchClass: string;
  isDarkSky: boolean;
  glassSurface: string;
  pillIdle: string;
  weatherMode: WeatherMode;
  weatherLabel: string;
  cutaway: boolean;
  bagCount: number;
  bagDrawerOpen: boolean;
  hudHidden: boolean;
  careerLevel: number;
  careerTierId: string;
  careerXpPct: number;
  careerEnergy: number;
  careerMaxEnergy: number;
  careerEnergyRatio: number;
  careerMoneyText: string;
  formattedWs: string;
  readyDrops: number;
  energyTooltip: string;
  onOpenCareer: (tab: CareerTab) => void;
  onToggleCutaway: () => void;
  onCycleWeather: () => void;
  onOpenBag: () => void;
  onToggleHudHidden: () => void;
  onClose: () => void;
}

const SunGlyph = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
);

const RainGlyph = ({ className = 'w-3.5 h-3.5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
    <path d="M8 19v2M12 17v4M16 19v2" />
  </svg>
);

const WallsGlyph = ({ open, className = 'w-3.5 h-3.5' }: { open: boolean; className?: string }) =>
  open ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 16.5L12 21l9-4.5" />
      <path d="M3 12l9 4.5 9-4.5" />
      <path d="M5 7.5L12 4l7 3.5" strokeDasharray="2.5 2.5" opacity="0.65" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 10.5L12 4l9 6.5" />
      <path d="M5 9.5V19h14V9.5" />
      <path d="M10 19v-5h4v5" />
    </svg>
  );

/**
 * Decluttered, mobile-first top bar for the 3D Villa.
 * Collapses cleanly into Zen Mode (`hudHidden`) so fans can view the full 3D house unobstructed.
 */
export const VillaTopHud = React.memo(function VillaTopHud({
  statusText,
  statusSwatchClass,
  isDarkSky,
  glassSurface,
  pillIdle,
  weatherMode,
  weatherLabel,
  cutaway,
  bagCount,
  bagDrawerOpen,
  hudHidden,
  careerLevel,
  careerTierId,
  careerXpPct,
  careerEnergy,
  careerMaxEnergy,
  careerEnergyRatio,
  careerMoneyText,
  formattedWs,
  readyDrops,
  energyTooltip,
  onOpenCareer,
  onToggleCutaway,
  onCycleWeather,
  onOpenBag,
  onToggleHudHidden,
  onClose,
}: VillaTopHudProps) {
  const dividerCls = isDarkSky ? 'bg-white/15' : 'bg-slate-900/12';
  const wallsActiveCls = 'bg-[#0C3A3D] text-[#F4D482] border-[#D8B15A]/70';

  if (hudHidden) {
    return (
      <div className="pointer-events-none fixed top-0 right-0 z-20 flex items-center gap-1.5 px-3 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-4 sm:pt-[max(0.875rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onToggleCutaway}
          aria-pressed={cutaway}
          title={cutaway ? 'Restore walls & roof (X)' : 'Remove walls & roof to see inside (X)'}
          className={`pointer-events-auto border rounded-full min-h-[44px] sm:min-h-[36px] px-3 text-xs font-bold flex items-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.16)] active:scale-95 transition-transform cursor-pointer whitespace-nowrap ${
            cutaway ? wallsActiveCls : glassSurface
          }`}
        >
          <WallsGlyph open={cutaway} className="w-3.5 h-3.5 shrink-0" />
          <span>{cutaway ? 'No Walls' : 'Walls'}</span>
        </button>
        <button
          type="button"
          onClick={onToggleHudHidden}
          title="Show Villa controls (H)"
          className={`pointer-events-auto border rounded-full min-h-[44px] sm:min-h-[36px] px-3.5 text-xs font-bold flex items-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.16)] cursor-pointer whitespace-nowrap ${glassSurface}`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Show HUD</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close 3D Room"
          title="Close 3D Room"
          className={`pointer-events-auto border rounded-full min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.16)] cursor-pointer ${glassSurface}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-2 px-2.5 pb-2 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-3.5 sm:pb-3 sm:pt-[max(0.875rem,env(safe-area-inset-top))]">
      {/* Compact Left Status + Career Strip (no cramped 6-chip overflow on 375px phones) */}
      <div
        role="group"
        aria-label="Villa status and career"
        className={`pointer-events-auto min-w-0 border rounded-full p-1 shadow-[0_6px_22px_rgba(0,0,0,0.14)] flex items-center gap-0.5 sm:gap-1 ${glassSurface}`}
      >
        {/* Clean location/status label (hidden on very narrow phones to prevent clipping) */}
        <div
          className="hidden md:flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 min-w-0 max-w-[170px]"
          title={statusText}
        >
          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-sm shrink-0 ${statusSwatchClass}`} />
          <span className="text-[11px] font-semibold truncate leading-none">{statusText}</span>
        </div>

        <span className={`hidden md:block w-px h-3.5 shrink-0 ${dividerCls}`} />

        {/* Level + Energy unified tap target */}
        <button
          type="button"
          onClick={() => onOpenCareer('ladder')}
          title={`${careerTierId}-List · Level ${careerLevel} (${careerXpPct}% XP) · ${energyTooltip}`}
          className={`relative min-h-[44px] sm:min-h-[32px] ${bagCount > 0 ? 'max-[400px]:hidden' : ''} flex items-center gap-2 px-2.5 max-[439px]:px-2 rounded-full transition-colors cursor-pointer shrink-0 ${pillIdle}`}
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rotate-45 shrink-0 ${
              careerEnergyRatio >= 0.5
                ? 'bg-emerald-500'
                : careerEnergyRatio > 0
                ? 'bg-amber-400'
                : 'bg-orange-500'
            }`}
          />
          <span className="text-[11px] font-extrabold whitespace-nowrap tabular-nums">
            Lv{careerLevel}
          </span>
          {/* Makes way for the bag on a phone, and for the buttons on a narrow one. It's over his head as well */}
          <span className={`${bagCount > 0 ? 'hidden sm:inline-flex' : 'inline-flex max-[400px]:hidden'} items-center gap-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums`}>
            <Zap
              className={`w-3 h-3 fill-current shrink-0 ${
                careerEnergy === 0 ? 'text-orange-500' : 'text-emerald-500'
              }`}
            />
            {careerEnergy}/{careerMaxEnergy}
          </span>
          {readyDrops > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" title="Free fit ready" />
          )}
        </button>

        {/* Money & Wins shown cleanly on sm+ (also right inside Quests/Shop on mobile) */}
        <button
          type="button"
          onClick={() => onOpenCareer('shop')}
          title="Money · Open Glow Up Shop"
          className={`hidden sm:flex min-h-[32px] px-2 rounded-full items-center gap-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums transition-colors cursor-pointer shrink-0 ${pillIdle}`}
        >
          <span className="text-emerald-500 font-extrabold">$</span>
          <span>{careerMoneyText}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenCareer('jobs')}
          title="Wins"
          className={`hidden sm:flex min-h-[32px] px-2 rounded-full items-center gap-0.5 text-[11px] font-bold whitespace-nowrap tabular-nums transition-colors cursor-pointer shrink-0 ${pillIdle}`}
        >
          <span className="text-amber-500 font-extrabold">W</span>
          <span>{formattedWs}</span>
        </button>

        {/* Primary Quests CTA */}
        <button
          type="button"
          onClick={() => onOpenCareer('jobs')}
          className="min-h-[44px] sm:min-h-[32px] px-3 max-[439px]:px-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-[11px] font-extrabold tracking-tight whitespace-nowrap transition-transform cursor-pointer shrink-0"
        >
          Quests
        </button>
      </div>

      {/* Right Utility Cluster: Walls Cutaway · Weather · Bag (conditional) · Zen Toggle · Close */}
      <div className="pointer-events-auto flex items-center gap-1.5 max-[439px]:gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleCutaway}
          aria-pressed={cutaway}
          aria-label={cutaway ? 'Walls hidden — tap to restore walls' : 'Remove walls to see inside house'}
          title={cutaway ? 'Restore walls & roof (X)' : 'Remove walls & roof to see inside (X)'}
          className={`border rounded-full min-h-[44px] sm:min-h-[36px] min-w-[44px] px-2.5 sm:px-3 text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.14)] active:scale-95 transition-transform cursor-pointer whitespace-nowrap ${
            cutaway ? wallsActiveCls : glassSurface
          }`}
        >
          <WallsGlyph open={cutaway} className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
          {/* The longer label would run into Quests on a phone; the dark button already says it's on. On most phones, or next to the bag, there's only room for the picture */}
          <span className={`whitespace-nowrap ${bagCount > 0 ? 'hidden sm:inline' : 'max-[439px]:hidden'}`}>
            {cutaway && <span className="hidden sm:inline">No </span>}Walls
          </span>
        </button>

        <button
          type="button"
          onClick={onCycleWeather}
          aria-label={`Weather: ${weatherLabel}`}
          title={`Weather: ${weatherLabel}`}
          className={`border rounded-full min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] sm:px-2.5 text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(0,0,0,0.12)] active:scale-95 transition-transform cursor-pointer ${glassSurface}`}
        >
          {weatherMode === 'rain' ? (
            <RainGlyph className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-sky-400" />
          ) : weatherMode === 'cloudy' ? (
            <Cloud className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400" />
          ) : (
            <SunGlyph className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-400" />
          )}
          <span className="hidden sm:inline whitespace-nowrap">{weatherLabel}</span>
        </button>

        {bagCount > 0 && (
          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Open shopping bag (${bagCount} items)`}
            title="Open Shopping Bag"
            className={`border rounded-full min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 text-[11px] font-semibold flex items-center justify-center gap-1 shadow-[0_6px_20px_rgba(0,0,0,0.12)] active:scale-95 transition-transform cursor-pointer ${
              bagDrawerOpen ? 'bg-emerald-600 text-white border-emerald-500' : glassSurface
            }`}
          >
            <ShoppingBag className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="text-[11px] font-extrabold tabular-nums">{bagCount}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleHudHidden}
          aria-label="Hide controls for unobstructed 3D view"
          title="Hide HUD (H)"
          className={`hidden sm:flex border rounded-full min-h-[36px] min-w-[36px] items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.12)] active:scale-95 transition-transform cursor-pointer ${glassSurface}`}
        >
          <EyeOff className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close 3D Room"
          title="Close 3D Room"
          className={`border rounded-full min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.12)] active:scale-95 transition-transform cursor-pointer ${glassSurface}`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});
