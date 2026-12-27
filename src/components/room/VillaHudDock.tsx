/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  Image as ImageIcon,
  RotateCw,
  User,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CameraPreset, ShowroomPovMode } from '../../room3d/types';
import {
  CORNER_CAMERA_PRESETS,
  getLabelForCameraPreset,
  getZoneForCameraPreset,
  ROOM_CORNER_FOR_ZONE,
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
  onStepCameraAngle: (delta: -1 | 1) => void;
  onCycleCornerAngle: () => void;
  onZoomCamera: (direction: 'in' | 'out') => void;
  onSelectPovMode: (mode: ShowroomPovMode) => void;
  onWalkToMuseum: () => void;
  onTriggerHaptic?: (ms?: number) => void;
}

const POV_CYCLE_ORDER: ShowroomPovMode[] = ['third-person', 'second-person', 'first-person'];

/**
 * Clean single-row bottom dock with one-tap camera angle stepping, instant 90-degree
 * corner angles, POV switching, and a Zone-Grouped Room Navigator.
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
  onStepCameraAngle,
  onCycleCornerAngle,
  onZoomCamera,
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
  const activeCorner = CORNER_CAMERA_PRESETS.find((c) => c.id === cameraPreset);
  const isRoomCorner =
    cameraPreset === 'shop-corner' ||
    cameraPreset === 'loft-corner' ||
    cameraPreset === 'studio-corner' ||
    cameraPreset === 'museum-corner';
  const isAnyCorner = Boolean(activeCorner) || isRoomCorner;
  const dividerCls = isDarkSky ? 'bg-white/15' : 'bg-slate-900/12';

  const handleCyclePov = () => {
    const idx = POV_CYCLE_ORDER.indexOf(povMode);
    const next = POV_CYCLE_ORDER[(idx + 1) % POV_CYCLE_ORDER.length];
    onSelectPovMode(next);
  };

  const povShortLabel =
    povMode === 'first-person' ? '1st' : povMode === 'second-person' ? '2nd' : '3rd';
  const PovIcon =
    povMode === 'first-person' ? Eye : povMode === 'second-person' ? Camera : User;

  return (
    <>
      {anglesOpen && (
        <div
          role="dialog"
          aria-label="Villa rooms and camera angles"
          className={`pointer-events-auto w-full max-w-[400px] rounded-2xl border p-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.28)] flex flex-col gap-2.5 ${glassSurface}`}
        >
          {/* Quick 4-Corner Compass Bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-1">
              <span
                className={`text-[11px] font-semibold ${
                  isDarkSky ? 'text-white/65' : 'text-slate-500'
                }`}
              >
                Corner Angles
              </span>
              {selectedZone !== 'outside' && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    onSelectCameraPreset(ROOM_CORNER_FOR_ZONE[selectedZone]);
                    onCloseAngles();
                  }}
                  className={`text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === ROOM_CORNER_FOR_ZONE[selectedZone]
                      ? 'text-emerald-500'
                      : isDarkSky
                      ? 'text-[#F4D482] hover:text-white'
                      : 'text-[#0C3A3D] hover:text-emerald-700'
                  }`}
                >
                  {currentZoneGroup.shortLabel} Corner
                </button>
              )}
            </div>
            <div
              role="group"
              aria-label="Exterior corner angles"
              className="grid grid-cols-4 gap-1"
            >
              {CORNER_CAMERA_PRESETS.map((corner) => {
                const isCurrent = cameraPreset === corner.id;
                return (
                  <button
                    key={corner.id}
                    type="button"
                    aria-pressed={isCurrent}
                    title={corner.label}
                    onClick={() => {
                      onTriggerHaptic?.(6);
                      onSelectCameraPreset(corner.id);
                      onCloseAngles();
                    }}
                    className={`min-h-[38px] sm:min-h-[34px] px-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#0C3A3D] text-[#F4D482] border border-[#D8B15A]/60'
                        : isDarkSky
                        ? 'bg-white/8 hover:bg-white/14 text-white'
                        : 'bg-slate-900/6 hover:bg-slate-900/12 text-slate-900'
                    }`}
                  >
                    {corner.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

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
              const isCurrent = cameraPreset === spot.id;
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
                  className={`min-h-[42px] sm:min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0C3A3D] text-[#F4D482] border border-[#D8B15A]/60'
                      : isDarkSky
                      ? 'bg-white/8 hover:bg-white/14 text-white'
                      : 'bg-slate-900/6 hover:bg-slate-900/12 text-slate-900'
                  }`}
                >
                  <span className="truncate">{spot.label}</span>
                  {isCurrent && (
                    <span className="text-[10px] font-bold opacity-85 shrink-0">Active</span>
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
              className="min-h-[42px] sm:min-h-[36px] w-full px-3 rounded-xl bg-[#D8B15A] hover:bg-[#E5C372] active:scale-[0.99] text-[#07191C] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-transform cursor-pointer whitespace-nowrap"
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
        {/* Mobile One-Tap POV Switcher (< sm) */}
        <button
          type="button"
          onClick={handleCyclePov}
          title="Switch Camera POV (V)"
          aria-label={`Camera view ${povShortLabel} person. Tap to switch POV.`}
          className="sm:hidden min-h-[40px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 bg-emerald-600 text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          <PovIcon className="w-3.5 h-3.5" />
          <span>{povShortLabel}</span>
        </button>

        {/* Desktop POV Segmented Toggle (sm+) */}
        <div
          className="hidden sm:flex items-center gap-0.5 shrink-0"
          role="group"
          aria-label="Camera Point of View"
        >
          <button
            type="button"
            onClick={() => onSelectPovMode('third-person')}
            className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              povMode === 'third-person' ? 'bg-emerald-600 text-white' : pillIdle
            }`}
            title="Third-Person View (3)"
          >
            <User className="w-3 h-3" />
            <span>3rd</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectPovMode('second-person')}
            className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              povMode === 'second-person' ? 'bg-emerald-600 text-white' : pillIdle
            }`}
            title="Second-Person Orbit View (2)"
          >
            <Camera className="w-3 h-3" />
            <span>2nd</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectPovMode('first-person')}
            className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              povMode === 'first-person' ? 'bg-emerald-600 text-white' : pillIdle
            }`}
            title="First-Person POV (1)"
          >
            <Eye className="w-3 h-3" />
            <span>1st</span>
          </button>
        </div>

        <span className={`w-px h-4 mx-0.5 shrink-0 ${dividerCls}`} />

        {/* One-Tap Prev / Room Angle Menu / Next Camera Switcher */}
        <div className="flex items-center gap-0.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(5);
              onStepCameraAngle(-1);
            }}
            title="Previous camera angle ([)"
            aria-label="Previous camera angle"
            className={`min-h-[40px] sm:min-h-[34px] w-8 sm:w-7 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${pillIdle}`}
          >
            <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          <button
            type="button"
            aria-expanded={anglesOpen}
            onClick={() => {
              onTriggerHaptic?.(6);
              onToggleAngles();
            }}
            className={`min-h-[40px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors min-w-0 ${
              anglesOpen ? pillActive : pillIdle
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[92px] sm:max-w-[160px]">
              {`${activeZoneLabel} · ${activeSpotLabel}`}
            </span>
            {anglesOpen ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(5);
              onStepCameraAngle(1);
            }}
            title="Next camera angle (])"
            aria-label="Next camera angle"
            className={`min-h-[40px] sm:min-h-[34px] w-8 sm:w-7 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${pillIdle}`}
          >
            <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>

        <span className={`w-px h-4 mx-0.5 shrink-0 ${dividerCls}`} />

        {/* One-Tap Corner Angle Switch (works in every POV) */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic?.(6);
            onCycleCornerAngle();
          }}
          title="Switch corner angle (C)"
          aria-label="Switch corner angle"
          className={`min-h-[40px] sm:min-h-[34px] px-2.5 sm:px-3 rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors shrink-0 ${
            isAnyCorner
              ? 'bg-[#0C3A3D] text-[#F4D482]'
              : pillIdle
          }`}
        >
          <RotateCw className="w-3.5 h-3.5 shrink-0" />
          <span>{activeCorner ? activeCorner.shortLabel : 'Corner'}</span>
        </button>

        <span className={`w-px h-4 mx-0.5 shrink-0 ${dividerCls}`} />

        {/* Smooth Pan / Zoom In & Out (works in 1st, 2nd, and 3rd POV) */}
        <div className="flex items-center gap-0.5 shrink-0" role="group" aria-label="Zoom camera in or out">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(5);
              onZoomCamera('out');
            }}
            title="Pan / Zoom out (-)"
            aria-label="Zoom out"
            className={`min-h-[40px] sm:min-h-[34px] w-8 sm:w-7 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${pillIdle}`}
          >
            <ZoomOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(5);
              onZoomCamera('in');
            }}
            title="Pan / Zoom in (+)"
            aria-label="Zoom in"
            className={`min-h-[40px] sm:min-h-[34px] w-8 sm:w-7 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${pillIdle}`}
          >
            <ZoomIn className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>

        {/* One-Tap 2F Museum Jump (desktop) */}
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic?.(8);
            onWalkToMuseum();
          }}
          title="Walk Biggs to the 2F Museum"
          className={`hidden md:flex min-h-[34px] px-3 rounded-full text-xs font-bold items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors shrink-0 ${
            activePresetZone === 'museum'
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
