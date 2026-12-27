/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Image as ImageIcon,
  User,
} from 'lucide-react';
import type { CameraPreset, ShowroomPovMode } from '../../room3d/types';
import {
  getLabelForCameraPreset,
  getZoneForCameraPreset,
  VILLA_CAMERA_ZONES,
  type VillaZoneId,
} from '../../room3d/museumCatalog';

interface VillaHudDockProps {
  povMode: ShowroomPovMode;
  cameraPreset: CameraPreset;
  anglesOpen: boolean;
  isDarkSky: boolean;
  glassSurface: string;
  pillIdle: string;
  pillActive: string;
  onToggleAngles: () => void;
  onCloseAngles: () => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onSelectPovMode: (mode: ShowroomPovMode) => void;
  onWalkToMuseum: () => void;
  onTriggerHaptic?: (ms?: number) => void;
}

/**
 * Clean single-row bottom dock with a Zone-Grouped Room Navigator
 * (1F Shop · 2F Loft · 2F Museum · Outside) replacing the flat 15-button grid.
 */
export const VillaHudDock = React.memo(function VillaHudDock({
  povMode,
  cameraPreset,
  anglesOpen,
  isDarkSky,
  glassSurface,
  pillIdle,
  pillActive,
  onToggleAngles,
  onCloseAngles,
  onSelectCameraPreset,
  onSelectPovMode,
  onWalkToMuseum,
  onTriggerHaptic,
}: VillaHudDockProps) {
  const activePresetZone = getZoneForCameraPreset(cameraPreset);
  const [selectedZone, setSelectedZone] = useState<VillaZoneId>(activePresetZone);

  useEffect(() => {
    setSelectedZone(activePresetZone);
  }, [activePresetZone]);

  const currentZoneGroup =
    VILLA_CAMERA_ZONES.find((z) => z.id === selectedZone) ?? VILLA_CAMERA_ZONES[0];
  const activeZoneLabel =
    VILLA_CAMERA_ZONES.find((z) => z.id === activePresetZone)?.shortLabel ?? '1F Shop';
  const activeSpotLabel = getLabelForCameraPreset(cameraPreset);
  const dividerCls = isDarkSky ? 'bg-white/15' : 'bg-slate-900/12';

  return (
    <>
      {anglesOpen && (
        <div
          role="dialog"
          aria-label="Villa rooms and camera angles"
          className={`pointer-events-auto w-full max-w-[380px] rounded-2xl border p-2 shadow-[0_14px_40px_rgba(0,0,0,0.28)] flex flex-col gap-2 ${glassSurface}`}
        >
          {/* Floor and room tabs */}
          <div
            role="tablist"
            aria-label="Villa zones"
            className={`grid grid-cols-5 gap-1 p-1 rounded-xl ${
              isDarkSky ? 'bg-white/6' : 'bg-slate-900/6'
            }`}
          >
            {VILLA_CAMERA_ZONES.map((zone) => {
              const isSelected = zone.id === selectedZone;
              return (
                <button
                  key={zone.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => {
                    onTriggerHaptic?.(5);
                    setSelectedZone(zone.id);
                  }}
                  className={`min-h-[38px] sm:min-h-[32px] px-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected ? pillActive : pillIdle
                  }`}
                >
                  {zone.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Spots inside Selected Zone */}
          <div className="grid grid-cols-2 gap-1.5">
            {currentZoneGroup.spots.map((spot) => {
              const isCurrent = cameraPreset === spot.id && povMode === 'third-person';
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-pressed={isCurrent}
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    onSelectCameraPreset(spot.id);
                    onCloseAngles();
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0C3A3D] text-[#F4D482] border border-[#D8B15A]/60'
                      : isDarkSky
                      ? 'bg-white/8 hover:bg-white/14 text-white'
                      : 'bg-slate-900/6 hover:bg-slate-900/12 text-slate-900'
                  }`}
                >
                  <span className="truncate">{spot.label}</span>
                  {isCurrent && (
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                      Here
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Contextual One-Tap Museum Walk Action when browsing Museum tab */}
          {selectedZone === 'museum' && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(8);
                onWalkToMuseum();
                onCloseAngles();
              }}
              className="min-h-[44px] sm:min-h-[38px] w-full px-3 rounded-xl bg-[#D8B15A] hover:bg-[#E5C372] active:scale-[0.99] text-[#07191C] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-transform cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Walk Biggs into 2F Museum</span>
            </button>
          )}
        </div>
      )}

      {/* Compact Single-Row Bottom Dock */}
      <div
        className={`pointer-events-auto flex items-center gap-1 border rounded-full p-1 shadow-[0_10px_32px_rgba(0,0,0,0.2)] max-w-full ${glassSurface}`}
      >
        {/* POV Segmented Toggle */}
        <div
          className="flex items-center gap-0.5 shrink-0"
          role="group"
          aria-label="Camera Point of View"
        >
          <button
            type="button"
            onClick={() => onSelectPovMode('third-person')}
            className={`min-h-[40px] sm:min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              povMode === 'third-person' ? 'bg-emerald-600 text-white' : pillIdle
            }`}
            title="Third-Person View (3)"
          >
            <User className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
            <span>3rd</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectPovMode('second-person')}
            className={`min-h-[40px] sm:min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              povMode === 'second-person' ? 'bg-emerald-600 text-white' : pillIdle
            }`}
            title="Second-Person Mirror View (2)"
          >
            <Camera className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
            <span>2nd</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectPovMode('first-person')}
            className={`min-h-[40px] sm:min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              povMode === 'first-person' ? 'bg-emerald-600 text-white' : pillIdle
            }`}
            title="First-Person POV (1)"
          >
            <Eye className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
            <span>1st</span>
          </button>
        </div>

        <span className={`w-px h-4 mx-0.5 shrink-0 ${dividerCls}`} />

        {/* Zone-Grouped Room Navigator Trigger */}
        <button
          type="button"
          aria-expanded={anglesOpen}
          onClick={() => {
            onTriggerHaptic?.(6);
            onToggleAngles();
          }}
          className={`min-h-[40px] sm:min-h-[34px] px-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
            anglesOpen ? pillActive : pillIdle
          }`}
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[130px] sm:max-w-[180px]">
            {povMode === 'third-person' ? `${activeZoneLabel} · ${activeSpotLabel}` : 'Rooms'}
          </span>
          {anglesOpen ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>

        {/* One-Tap 2F Museum Jump (visible on sm+ so the new Museum is effortless to reach) */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic?.(8);
            onWalkToMuseum();
          }}
          title="Walk Biggs to the 2F Museum"
          className={`hidden sm:flex min-h-[34px] px-3 rounded-full text-xs font-bold items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
            activePresetZone === 'museum' && povMode === 'third-person'
              ? 'bg-[#0C3A3D] text-[#F4D482]'
              : pillIdle
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Museum</span>
        </button>
      </div>
    </>
  );
});
