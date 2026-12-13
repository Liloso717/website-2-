import React, { useRef } from 'react';
import {
  Aperture,
  Camera,
  Download,
  Eye,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  applyStudioLightPreset,
  hexToRgba,
  PHOTO_GRADE_OPTIONS,
  PhotoAspectId,
  PhotoModeSettings,
  STUDIO_GEL_COLORS,
  STUDIO_LIGHT_PRESETS,
  StudioLightId,
  StudioLightingState,
} from '../utils/studioLighting';

interface StudioLightStageBackdropLayerProps {
  lighting: StudioLightingState;
}

/**
 * Volumetric studio spotlight wash + directional floor shadow rendered behind the model.
 */
export const StudioLightStageBackdropLayer: React.FC<
  StudioLightStageBackdropLayerProps
> = ({ lighting }) => {
  if (!lighting.enabled) return null;
  const keyLight = lighting.lights[0];
  const shadowShiftPct = keyLight.enabled ? ((50 - keyLight.x) / 50) * 14 : 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[6] overflow-hidden transition-opacity duration-300"
    >
      {/* Subtle studio atmosphere dim so directional gels read with crisp depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(8,10,16,0) 24%, rgba(8,10,16,0.34) 100%)',
        }}
      />

      {lighting.lights.map((light) => {
        if (!light.enabled || light.intensity <= 0) return null;
        const alpha = (light.intensity / 100) * 0.56;
        return (
          <div
            key={light.id}
            className="absolute inset-0"
            style={{
              mixBlendMode: 'screen',
              background: `radial-gradient(circle at ${light.x}% ${light.y}%, ${hexToRgba(
                light.color,
                alpha
              )} 0%, ${hexToRgba(light.color, alpha * 0.42)} ${Math.round(
                light.spread * 0.55
              )}%, rgba(0,0,0,0) ${Math.round(light.spread * 1.15)}%)`,
            }}
          />
        );
      })}

      {/* Dynamic opposing floor shadow driven by Key Light horizontal position */}
      {keyLight.enabled && (
        <div
          className="absolute bottom-2 left-1/2 w-[54%] h-7 rounded-full blur-xl transition-transform duration-100"
          style={{
            transform: `translateX(calc(-50% + ${shadowShiftPct}%))`,
            background: `radial-gradient(ellipse at center, rgba(10, 14, 24, ${
              0.16 + (keyLight.intensity / 100) * 0.2
            }) 0%, rgba(10, 14, 24, 0) 74%)`,
          }}
        />
      )}
    </div>
  );
};

interface StudioLightFrontWashAndHandlesProps {
  lighting: StudioLightingState;
  onChangeLighting: React.Dispatch<React.SetStateAction<StudioLightingState>>;
  interactiveHandles: boolean;
  stageContainerRef: React.RefObject<HTMLDivElement | null>;
  /** When true, only render the interactive Key/Rim light handle orbs (3D WebGL stage renders real lighting). */
  handlesOnly?: boolean;
}

/**
 * Directional specular highlight wash layered over the model + directly draggable
 * Key & Rim studio lamp handles with full pointer capture.
 */
export const StudioLightFrontWashAndHandles: React.FC<
  StudioLightFrontWashAndHandlesProps
> = ({
  lighting,
  onChangeLighting,
  interactiveHandles,
  stageContainerRef,
  handlesOnly = false,
}) => {
  const dragLightIdRef = useRef<StudioLightId | null>(null);

  if (!lighting.enabled) return null;

  const updateLightPosition = (
    lightId: StudioLightId,
    clientX: number,
    clientY: number
  ) => {
    const el = stageContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(4, Math.min(96, ((clientY - rect.top) / rect.height) * 100));
    onChangeLighting((prev) => {
      const nextLights: [typeof prev.lights[0], typeof prev.lights[1]] = [
        prev.lights[0].id === lightId
          ? { ...prev.lights[0], x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
          : prev.lights[0],
        prev.lights[1].id === lightId
          ? { ...prev.lights[1], x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
          : prev.lights[1],
      ];
      return {
        ...prev,
        presetId: 'custom',
        selectedLightId: lightId,
        lights: nextLights,
      };
    });
  };

  return (
    <>
      {/* Directional Specular Sheen Across Model (skipped when unified Three.js 3D lights handle shading) */}
      {!handlesOnly && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[36] overflow-hidden"
        >
          {lighting.lights.map((light) => {
            if (!light.enabled || light.intensity <= 0) return null;
            const alpha = (light.intensity / 100) * 0.34;
            return (
              <div
                key={`front-${light.id}`}
                className="absolute inset-0"
                style={{
                  mixBlendMode: 'soft-light',
                  background: `radial-gradient(circle at ${light.x}% ${light.y}%, ${hexToRgba(
                    light.color,
                    alpha
                  )} 0%, ${hexToRgba(light.color, alpha * 0.3)} ${Math.round(
                    light.spread * 0.5
                  )}%, rgba(0,0,0,0) ${Math.round(light.spread * 0.95)}%)`,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Draggable Studio Lamp Handles */}
      {interactiveHandles && lighting.showHandles && (
        <div className="pointer-events-none absolute inset-0 z-[45]">
          {lighting.lights.map((light) => {
            if (!light.enabled) return null;
            const isSelected = lighting.selectedLightId === light.id;
            return (
              <div
                key={`handle-${light.id}`}
                role="slider"
                tabIndex={0}
                aria-label={`Drag ${light.label} studio light`}
                aria-valuetext={`${Math.round(light.x)}% horizontal, ${Math.round(
                  light.y
                )}% vertical`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  dragLightIdRef.current = light.id;
                  onChangeLighting((prev) => ({
                    ...prev,
                    selectedLightId: light.id,
                  }));
                  updateLightPosition(light.id, e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (dragLightIdRef.current !== light.id) return;
                  e.stopPropagation();
                  updateLightPosition(light.id, e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (dragLightIdRef.current !== light.id) return;
                  e.stopPropagation();
                  dragLightIdRef.current = null;
                }}
                onPointerCancel={() => {
                  dragLightIdRef.current = null;
                }}
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: `${light.x}%`,
                  top: `${light.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-auto touch-none absolute group cursor-grab active:cursor-grabbing select-none flex flex-col items-center gap-0.5"
              >
                <div
                  className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-transform ${
                    isSelected
                      ? 'scale-110 ring-2 ring-white shadow-[0_0_20px_rgba(255,255,255,0.65)]'
                      : 'hover:scale-105 ring-1 ring-white/75'
                  }`}
                  style={{
                    background: `radial-gradient(circle at 35% 35%, #FFFFFF 0%, ${light.color} 72%, rgba(17,17,17,0.85) 100%)`,
                    boxShadow: `0 0 18px ${hexToRgba(light.color, 0.7)}, 0 3px 10px rgba(0,0,0,0.35)`,
                  }}
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#111111]" />
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded-full bg-[#111111]/85 text-white text-[9px] font-mono-tabular font-extrabold uppercase tracking-wider shadow-sm whitespace-nowrap transition-opacity ${
                    isSelected ? 'opacity-100' : 'opacity-75 group-hover:opacity-100'
                  }`}
                >
                  {light.label} · {light.intensity}%
                </span>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

interface StudioLightControlsBarProps {
  lighting: StudioLightingState;
  onChangeLighting: React.Dispatch<React.SetStateAction<StudioLightingState>>;
  onClose: () => void;
  onTickSound: () => void;
}

/**
 * Compact studio lighting controller panel docked strictly OUTSIDE/BELOW the model stage
 * so it never blocks or obscures any part of the dress-up model.
 */
export const StudioLightControlsBar: React.FC<StudioLightControlsBarProps> = ({
  lighting,
  onChangeLighting,
  onClose,
  onTickSound,
}) => {
  const activeLight =
    lighting.lights.find((l) => l.id === lighting.selectedLightId) ??
    lighting.lights[0];

  const updateActiveLight = (patch: Partial<typeof activeLight>) => {
    onChangeLighting((prev) => {
      const nextLights: [typeof prev.lights[0], typeof prev.lights[1]] = [
        prev.lights[0].id === activeLight.id
          ? { ...prev.lights[0], ...patch }
          : prev.lights[0],
        prev.lights[1].id === activeLight.id
          ? { ...prev.lights[1], ...patch }
          : prev.lights[1],
      ];
      return {
        ...prev,
        enabled: true,
        presetId: 'custom',
        lights: nextLights,
      };
    });
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="shrink-0 w-full rounded-2xl bg-[#141416] border border-[#1B1815]/25 text-white px-2.5 py-2 sm:px-3 sm:py-2.5 shadow-[0_8px_22px_rgba(0,0,0,0.2)] space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Lightbulb className="w-3.5 h-3.5 text-[#FFC37A] shrink-0" />
          <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider truncate">
            Studio Lights
          </span>
          <span className="hidden md:inline text-[11px] text-white/55 truncate">
            · Drag orbs on stage
          </span>
        </div>

        {/* Presets Inline on Desktop, Scrollable on Compact */}
        <div className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar">
          {STUDIO_LIGHT_PRESETS.map((preset) => {
            const active = lighting.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onTickSound();
                  onChangeLighting((prev) => applyStudioLightPreset(preset.id, prev));
                }}
                className={`h-6 px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#111111]'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              onTickSound();
              onChangeLighting((prev) => ({
                ...prev,
                showHandles: !prev.showHandles,
              }));
            }}
            className="h-6 px-2 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            title={lighting.showHandles ? 'Hide light handles' : 'Show light handles'}
          >
            <Eye
              className={`w-3 h-3 ${lighting.showHandles ? '' : 'opacity-45'}`}
            />
            <span className="hidden sm:inline">
              {lighting.showHandles ? 'Handles' : 'Hidden'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTickSound();
              onClose();
            }}
            aria-label="Close studio lighting controls"
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Presets Row on Compact Viewports */}
      <div className="flex lg:hidden items-center gap-1 overflow-x-auto no-scrollbar">
        {STUDIO_LIGHT_PRESETS.map((preset) => {
          const active = lighting.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onTickSound();
                onChangeLighting((prev) => applyStudioLightPreset(preset.id, prev));
              }}
              className={`h-6 px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#111111]'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {lighting.enabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
          {/* Select Key or Rim Light + Toggle */}
          <div className="flex items-center gap-1">
            {lighting.lights.map((l) => {
              const selected = lighting.selectedLightId === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onTickSound();
                    onChangeLighting((prev) => ({
                      ...prev,
                      selectedLightId: l.id,
                    }));
                  }}
                  className={`h-6 px-2 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-white text-[#111111]'
                      : 'bg-white/10 text-white/75 hover:bg-white/20'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: l.color }}
                  />
                  <span>{l.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onTickSound();
                updateActiveLight({ enabled: !activeLight.enabled });
              }}
              className={`h-6 px-2 rounded-full text-[11px] font-bold cursor-pointer ${
                activeLight.enabled
                  ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-white/10 text-white/55'
              }`}
            >
              {activeLight.enabled ? 'On' : 'Off'}
            </button>
          </div>

          {/* Gel Swatches */}
          <div className="flex items-center gap-1.5">
            {STUDIO_GEL_COLORS.map((gel) => {
              const active = activeLight.color.toLowerCase() === gel.hex.toLowerCase();
              return (
                <button
                  key={gel.id}
                  type="button"
                  title={gel.label}
                  aria-label={`${activeLight.label} light gel: ${gel.label}`}
                  onClick={() => {
                    onTickSound();
                    updateActiveLight({ color: gel.hex, enabled: true });
                  }}
                  style={{ backgroundColor: gel.hex }}
                  className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full cursor-pointer transition-transform ${
                    active
                      ? 'scale-115 ring-2 ring-white ring-offset-1 ring-offset-[#141416]'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                />
              );
            })}
          </div>

          {/* Intensity Slider */}
          <label className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-white/80 min-w-[112px] flex-1 sm:flex-none">
            <span>Power</span>
            <input
              type="range"
              min={10}
              max={100}
              value={activeLight.intensity}
              onChange={(e) =>
                updateActiveLight({ intensity: Number(e.target.value), enabled: true })
              }
              className="w-full sm:w-20 accent-[#FFC37A] cursor-pointer"
            />
            <span className="w-8 text-right">{activeLight.intensity}%</span>
          </label>
        </div>
      )}
    </div>
  );
};

interface PhotoModeTopBarProps {
  settings: PhotoModeSettings;
  onChangeSettings: React.Dispatch<React.SetStateAction<PhotoModeSettings>>;
  lighting: StudioLightingState;
  showLightTray: boolean;
  onToggleLightTray: () => void;
  onExitPhotoMode: () => void;
  onTickSound: () => void;
}

/**
 * Top Photo Mode bar rendered strictly ABOVE the stage canvas so zero controls
 * overlap the model's head or silhouette.
 */
export const PhotoModeTopBar: React.FC<PhotoModeTopBarProps> = ({
  settings,
  onChangeSettings,
  lighting,
  showLightTray,
  onToggleLightTray,
  onExitPhotoMode,
  onTickSound,
}) => (
  <div
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => e.stopPropagation()}
    className="shrink-0 relative z-20 flex items-center justify-between gap-2 px-0.5"
  >
    <div className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-[#111111] text-white text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider border border-white/15 shrink-0">
      <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
      <span>Photo</span>
      <span className="text-white/55">· {settings.aspect}</span>
    </div>

    {/* Aspect Ratio Switcher */}
    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-white/95 border border-[#1B1815]/15 overflow-x-auto no-scrollbar">
      {(['3:4', '1:1', '9:16', 'free'] as PhotoAspectId[]).map((aspect) => (
        <button
          key={aspect}
          type="button"
          onClick={() => {
            onTickSound();
            onChangeSettings((prev) => ({ ...prev, aspect }));
          }}
          className={`h-7 px-2 rounded-full text-[11px] font-mono-tabular font-bold uppercase cursor-pointer transition-colors whitespace-nowrap ${
            settings.aspect === aspect
              ? 'bg-[#111111] text-white'
              : 'text-[#3F3A34] hover:text-[#111111]'
          }`}
        >
          {aspect}
        </button>
      ))}
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => {
          onTickSound();
          onChangeSettings((prev) => ({ ...prev, showGrid: !prev.showGrid }));
        }}
        title="Toggle rule-of-thirds grid"
        aria-label="Toggle rule-of-thirds grid"
        className={`w-8 h-8 rounded-full border inline-flex items-center justify-center cursor-pointer transition-colors ${
          settings.showGrid
            ? 'bg-[#111111] text-white border-[#111111]'
            : 'bg-white/95 text-[#111111] border-[#1B1815]/15 hover:bg-white'
        }`}
      >
        <Aperture className="w-3.5 h-3.5" />
      </button>

      <button
        type="button"
        onClick={() => {
          onTickSound();
          onToggleLightTray();
        }}
        title="Adjust studio lighting"
        className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-extrabold cursor-pointer transition-colors ${
          showLightTray || lighting.enabled
            ? 'bg-[#111111] text-[#FFC37A] border-[#111111]'
            : 'bg-white/95 text-[#111111] border-[#1B1815]/15 hover:bg-white'
        }`}
      >
        <Lightbulb className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Lights</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onTickSound();
          onExitPhotoMode();
        }}
        aria-label="Exit photo mode"
        className="h-8 px-2.5 rounded-full bg-[#111111] hover:bg-[#222222] text-white border border-[#111111] inline-flex items-center gap-1 text-[11px] font-extrabold cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
        <span>Exit</span>
      </button>
    </div>
  </div>
);

interface PhotoModeStageFrameProps {
  settings: PhotoModeSettings;
  flashPulse: boolean;
  capturedShots: string[];
  activePreviewShot: string | null;
  onSelectPreviewShot: (url: string | null) => void;
  onDownloadShot: (url: string) => void;
  onShareShot?: () => void;
}

/**
 * Pure non-blocking viewfinder overlay inside the stage canvas: delicate hairline
 * crop brackets, optional rule-of-thirds guides, shutter flash, and captured preview sheet.
 * Zero opaque toolbars or HUD panels over the model.
 */
export const PhotoModeStageFrame: React.FC<PhotoModeStageFrameProps> = ({
  settings,
  flashPulse,
  capturedShots,
  activePreviewShot,
  onSelectPreviewShot,
  onDownloadShot,
  onShareShot,
}) => {
  const aspectClass: Record<PhotoAspectId, string> = {
    '3:4': 'aspect-[3/4] h-[94%] max-w-[94%]',
    '1:1': 'aspect-square h-[88%] max-w-[94%]',
    '9:16': 'aspect-[9/16] h-[95%] max-w-[94%]',
    free: 'inset-3',
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-[50] overflow-hidden">
      {/* Camera Shutter Flash */}
      {flashPulse && (
        <div className="pointer-events-none absolute inset-0 z-[65] bg-white animate-pulse" />
      )}

      {/* Editorial Viewfinder Crop Brackets + Optional Rule of Thirds Grid */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={`relative ${
            settings.aspect === 'free'
              ? 'w-[calc(100%-20px)] h-[calc(100%-20px)]'
              : aspectClass[settings.aspect]
          } border border-white/50 rounded-xl shadow-[0_0_0_9999px_rgba(8,10,16,0.28)] transition-all duration-200`}
        >
          <span className="absolute -top-0.5 -left-0.5 w-4 h-4 border-t-2 border-l-2 border-white rounded-tl-md" />
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 border-t-2 border-r-2 border-white rounded-tr-md" />
          <span className="absolute -bottom-0.5 -left-0.5 w-4 h-4 border-b-2 border-l-2 border-white rounded-bl-md" />
          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 border-b-2 border-r-2 border-white rounded-br-md" />

          {settings.showGrid && (
            <>
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
            </>
          )}
        </div>
      </div>

      {/* Captured Photo Full Preview Sheet (Shown only when inspecting a snapped photo) */}
      {activePreviewShot && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute inset-0 z-[70] bg-[#0B0C10]/94 backdrop-blur-md p-3 sm:p-5 flex flex-col items-center justify-between gap-3"
        >
          <div className="w-full flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-white text-xs font-mono-tabular font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-[#8CF7BE]" />
              <span>Studio Capture</span>
            </div>
            <button
              type="button"
              onClick={() => onSelectPreviewShot(null)}
              className="h-8 px-3 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Back to Camera</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            <img
              src={activePreviewShot}
              alt="Captured studio photograph"
              className="max-h-full max-w-full rounded-2xl object-contain shadow-[0_18px_54px_rgba(0,0,0,0.65)] border border-white/15"
            />
          </div>

          {capturedShots.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
              {capturedShots.map((shot, idx) => (
                <button
                  key={`${shot.slice(-24)}-${idx}`}
                  type="button"
                  onClick={() => onSelectPreviewShot(shot)}
                  className={`w-10 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    shot === activePreviewShot
                      ? 'border-[#8CF7BE]'
                      : 'border-white/25 opacity-65 hover:opacity-100'
                  }`}
                >
                  <img
                    src={shot}
                    alt={`Studio shot ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDownloadShot(activePreviewShot)}
              className="h-10 px-4 rounded-full bg-white hover:bg-neutral-100 text-[#111111] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save PNG</span>
            </button>
            {onShareShot && (
              <button
                type="button"
                onClick={() => {
                  onSelectPreviewShot(null);
                  onShareShot();
                }}
                className="h-10 px-4 rounded-full bg-[#8CF7BE] hover:bg-[#6EE7A8] text-[#0A1F18] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Fit</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface PhotoModeBottomDockProps {
  settings: PhotoModeSettings;
  onChangeSettings: React.Dispatch<React.SetStateAction<PhotoModeSettings>>;
  canRotateAvatar: boolean;
  onRotateAvatar: () => void;
  onSnapPhoto: () => void;
  isCapturing: boolean;
  capturedShots: string[];
  onSelectPreviewShot: (url: string | null) => void;
  onTickSound: () => void;
}

/**
 * Bottom Photo Mode shutter & film-grade dock rendered strictly BELOW the stage canvas
 * so zero controls ever cover the model's feet or lower silhouette.
 */
export const PhotoModeBottomDock: React.FC<PhotoModeBottomDockProps> = ({
  settings,
  onChangeSettings,
  canRotateAvatar,
  onRotateAvatar,
  onSnapPhoto,
  isCapturing,
  capturedShots,
  onSelectPreviewShot,
  onTickSound,
}) => (
  <div
    onPointerDown={(e) => e.stopPropagation()}
    onClick={(e) => e.stopPropagation()}
    className="shrink-0 w-full rounded-2xl bg-[#141416] border border-[#1B1815]/25 text-white px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-[0_8px_22px_rgba(0,0,0,0.22)] space-y-2"
  >
    {/* Film Color Grades + Camera Zoom/Tilt Sliders */}
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {PHOTO_GRADE_OPTIONS.map((grade) => {
          const active = settings.grade === grade.id;
          return (
            <button
              key={grade.id}
              type="button"
              onClick={() => {
                onTickSound();
                onChangeSettings((prev) => ({ ...prev, grade: grade.id }));
              }}
              className={`h-6 px-2.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-white text-[#111111]'
                  : 'bg-white/12 text-white/85 hover:bg-white/20'
              }`}
            >
              {grade.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-3 text-[11px] font-mono-tabular text-white/85 shrink-0">
        <label className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="w-3 h-3 text-white/60" />
          <span>Zoom</span>
          <input
            type="range"
            min={0.85}
            max={1.85}
            step={0.05}
            value={settings.zoom}
            onChange={(e) =>
              onChangeSettings((prev) => ({
                ...prev,
                zoom: Number(e.target.value),
              }))
            }
            className="w-20 accent-white cursor-pointer"
          />
          <span className="w-8">{settings.zoom.toFixed(1)}×</span>
        </label>

        <label className="hidden md:inline-flex items-center gap-1.5">
          <span>Tilt</span>
          <input
            type="range"
            min={-30}
            max={30}
            step={2}
            value={settings.panY}
            onChange={(e) =>
              onChangeSettings((prev) => ({
                ...prev,
                panY: Number(e.target.value),
              }))
            }
            className="w-16 accent-white cursor-pointer"
          />
        </label>
      </div>
    </div>

    {/* Main Shutter Row: Filmstrip Preview | Shutter Button | Rotate & Reset */}
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-[72px]">
        {capturedShots.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              onTickSound();
              onSelectPreviewShot(capturedShots[0]);
            }}
            className="relative w-10 h-10 rounded-xl overflow-hidden border-2 border-white shadow-md cursor-pointer"
            title="View captured photo"
          >
            <img
              src={capturedShots[0]}
              alt="Latest studio capture"
              className="w-full h-full object-cover"
            />
            {capturedShots.length > 1 && (
              <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-white text-[9px] font-mono-tabular font-bold">
                {capturedShots.length}
              </span>
            )}
          </button>
        ) : (
          <span className="text-[11px] font-mono-tabular text-white/55">
            Ready
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={isCapturing}
        onClick={onSnapPhoto}
        aria-label="Take studio photo"
        className="w-12 h-12 rounded-full p-1 border-2 border-white bg-white/15 hover:bg-white/25 active:scale-95 transition-all flex items-center justify-center cursor-pointer disabled:opacity-60 shadow-[0_0_20px_rgba(255,255,255,0.24)]"
      >
        <span className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#111111]">
          <Camera className="w-4 h-4" />
        </span>
      </button>

      <div className="flex items-center justify-end gap-1.5 min-w-[72px]">
        {canRotateAvatar && (
          <button
            type="button"
            onClick={() => {
              onTickSound();
              onRotateAvatar();
            }}
            title="Rotate model 90°"
            className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onTickSound();
            onChangeSettings((prev) => ({
              ...prev,
              zoom: 1,
              panY: 0,
              grade: 'clean',
            }));
          }}
          title="Reset framing & filter"
          className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-white flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </div>
);

