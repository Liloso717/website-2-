/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Cloud,
  Layers,
  Monitor,
  Music2,
  RotateCcw,
  Shirt,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import {
  createVillaScene,
  type VillaSceneController,
} from '../room3d/createVillaScene';
import type {
  BiggsActivityMode,
  BiggsOutfitId,
  CameraPreset,
  RoomRuntimeSync,
  RoomSceneStateSnapshot,
  TimeOfDayMode,
  WeatherMode,
} from '../room3d/types';

export interface BiggsRoom3DModalProps {
  onClose: () => void;
  runtimeSync: RoomRuntimeSync;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
}

const ACTIVITY_ITEMS: { id: BiggsActivityMode; label: string; shortLabel: string; floorHint?: string }[] = [
  { id: 'auto', label: 'Auto', shortLabel: 'Auto' },
  { id: 'window', label: 'Window', shortLabel: 'Window', floorHint: '2F' },
  { id: 'work', label: 'Work', shortLabel: 'Work', floorHint: '2F' },
  { id: 'lounge', label: 'Rest', shortLabel: 'Rest', floorHint: '2F' },
  { id: 'showroom', label: 'Showroom', shortLabel: '1F Shop', floorHint: '1F' },
  { id: 'walk', label: 'Roam', shortLabel: 'Roam' },
  { id: 'sleep', label: 'Sleep', shortLabel: 'Sleep', floorHint: '2F' },
];

const OUTFIT_ITEMS: { id: BiggsOutfitId; label: string; dot: string }[] = [
  { id: 'teal-tank', label: 'Teal Fit', dot: '#1ea99f' },
  { id: 'cream-denim', label: 'Cream Fit', dot: '#e9d8bc' },
  { id: 'biggs-717', label: '717 Set', dot: '#d92838' },
];

const TIME_ORDER: TimeOfDayMode[] = ['live', 'morning', 'afternoon', 'sunset', 'night'];
const TIME_LABELS: Record<TimeOfDayMode, string> = {
  live: 'Live',
  morning: 'Morning',
  afternoon: 'Day',
  sunset: 'Sunset',
  night: 'Night',
};

const WEATHER_ORDER: WeatherMode[] = ['clear', 'cloudy', 'rain'];
const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
};

const CAMERA_ITEMS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: 'Villa' },
  { id: 'upstairs', label: '2F Loft' },
  { id: 'showroom', label: '1F Shop' },
  { id: 'cars', label: 'Cars' },
];

function SunIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

function RainIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
      <path d="M8 19v2M12 17v4M16 19v2" />
    </svg>
  );
}

export function BiggsRoom3DModal({
  onClose,
  runtimeSync,
  onTriggerHaptic,
}: BiggsRoom3DModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<VillaSceneController | null>(null);

  const [activityMode, setActivityMode] = useState<BiggsActivityMode>('auto');
  const [outfit, setOutfit] = useState<BiggsOutfitId>('teal-tank');
  const [timeMode, setTimeMode] = useState<TimeOfDayMode>('afternoon');
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('clear');
  const [cutaway, setCutaway] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [now, setNow] = useState<Date>(() => new Date());
  const [toast, setToast] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(true);
  const [drawerTab, setDrawerTab] = useState<'actions' | 'style' | 'camera'>('actions');

  const [snapshot, setSnapshot] = useState<RoomSceneStateSnapshot>({
    resolvedPose: 'window',
    floor: 'upstairs',
    isMoving: false,
    resolvedTimeSlot: 'afternoon',
    statusText: 'Looking out the upstairs glass',
  });

  // Live clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-fade subtle control hint
  useEffect(() => {
    const t = window.setTimeout(() => setShowHint(false), 6500);
    return () => window.clearTimeout(t);
  }, []);

  // Toast timer
  const toastTimerRef = useRef<number | null>(null);
  const pushToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Initialize Three.js Orthographic Villa Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const ctrl = createVillaScene({
      container,
      initialOutfit: outfit,
      initialActivity: activityMode,
      initialTime: timeMode,
      initialWeather: weatherMode,
      initialCutaway: cutaway,
      runtimeSync,
      onStateChange: (next) => setSnapshot(next),
      onToast: (msg) => pushToast(msg),
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
    // Mount once; subsequent updates flow via controller methods below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync live site runtime status into the 3D scene
  useEffect(() => {
    controllerRef.current?.setRuntimeSync(runtimeSync);
  }, [runtimeSync]);

  // Escape key closes room
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSelectActivity = (mode: BiggsActivityMode) => {
    onTriggerHaptic?.(8);
    setActivityMode(mode);
    controllerRef.current?.setActivityMode(mode);
  };

  const handleSelectOutfit = (id: BiggsOutfitId) => {
    onTriggerHaptic?.(8);
    setOutfit(id);
    controllerRef.current?.setOutfit(id);
    const label = OUTFIT_ITEMS.find((o) => o.id === id)?.label ?? id;
    pushToast(`Switched outfit to ${label}`);
  };

  const handleCycleTime = () => {
    onTriggerHaptic?.(6);
    const next = TIME_ORDER[(TIME_ORDER.indexOf(timeMode) + 1) % TIME_ORDER.length];
    setTimeMode(next);
    controllerRef.current?.setTimeOfDay(next);
  };

  const handleCycleWeather = () => {
    onTriggerHaptic?.(6);
    const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(weatherMode) + 1) % WEATHER_ORDER.length];
    setWeatherMode(next);
    controllerRef.current?.setWeather(next);
  };

  const handleToggleCutaway = () => {
    onTriggerHaptic?.(8);
    const next = !cutaway;
    setCutaway(next);
    controllerRef.current?.setCutaway(next);
    pushToast(next ? 'Roof Cutaway On · Open Interior View' : 'Full Architectural Glass Villa');
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    onTriggerHaptic?.(6);
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  const handleFloorToggle = () => {
    onTriggerHaptic?.(8);
    const targetFloor = snapshot.floor === 'downstairs' ? 'upstairs' : 'downstairs';
    setActivityMode(targetFloor === 'downstairs' ? 'showroom' : 'window');
    controllerRef.current?.goToFloor(targetFloor);
  };

  const isDarkSky = snapshot.resolvedTimeSlot === 'night' || snapshot.resolvedTimeSlot === 'sunset';
  const glassSurface = isDarkSky
    ? 'bg-slate-950/65 text-white border-white/15'
    : 'bg-white/75 text-slate-900 border-slate-900/10';
  const subText = isDarkSky ? 'text-white/65' : 'text-slate-500';
  const pillIdle = isDarkSky
    ? 'text-white/75 hover:bg-white/12 hover:text-white'
    : 'text-slate-600 hover:bg-slate-900/8 hover:text-slate-950';
  const pillActive = isDarkSky
    ? 'bg-white text-slate-950 shadow-sm'
    : 'bg-slate-900 text-white shadow-sm';

  const clockTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const clockDate = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  const statusDotColor =
    snapshot.resolvedPose === 'sleep'
      ? 'bg-indigo-400'
      : snapshot.floor === 'stairs' || snapshot.isMoving
      ? 'bg-sky-400'
      : runtimeSync.isPlayingMusic || snapshot.resolvedPose === 'work'
      ? 'bg-emerald-400'
      : 'bg-amber-400';

  const floorBadgeLabel =
    snapshot.floor === 'stairs'
      ? 'Stairs'
      : snapshot.floor === 'downstairs'
      ? '1F Showroom'
      : '2F Studio';

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden select-none"
      style={{ fontFamily: 'var(--font-sans, system-ui, -apple-system, sans-serif)' }}
    >
      {/* Full-bleed Interactive Three.js Orthographic Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Biggs Architectural Villa"
      />

      {/* TOP BAR — MINIMALIST LIVE CLOCK, STATUS & WEATHER/TIME HUD */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-5">
        {/* Top-Left: Live Clock + Synced Activity Status + Floor Switcher */}
        <div className="pointer-events-auto flex flex-col gap-1.5 max-w-[66vw] sm:max-w-sm">
          <div
            className={`backdrop-blur-xl border rounded-2xl px-3.5 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.12)] transition-colors duration-300 ${glassSurface}`}
          >
            <div className="flex items-baseline gap-2.5">
              <span className="text-lg sm:text-xl font-semibold tracking-tight tabular-nums leading-none">
                {clockTime}
              </span>
              <span className={`text-[11px] font-medium tracking-wide uppercase ${subText}`}>
                {clockDate}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${statusDotColor}`} />
              <span className="text-[11px] sm:text-xs font-medium truncate">
                {snapshot.statusText}
              </span>
            </div>
          </div>

          {/* Upstairs / Downstairs Live Floor Pill */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleFloorToggle}
              className={`backdrop-blur-xl border rounded-full px-3 py-1 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${glassSurface}`}
              title="Send Biggs upstairs or downstairs"
            >
              {snapshot.floor === 'downstairs' ? (
                <ArrowUp className="w-3 h-3" />
              ) : (
                <ArrowDown className="w-3 h-3" />
              )}
              <span>{floorBadgeLabel}</span>
              <span className={`text-[10px] font-normal ${subText}`}>
                · Go {snapshot.floor === 'downstairs' ? '2F' : '1F'}
              </span>
            </button>

            {runtimeSync.isPlayingMusic && (
              <span
                className={`backdrop-blur-xl border rounded-full px-2.5 py-1 text-[10px] font-semibold flex items-center gap-1 ${glassSurface}`}
              >
                <Music2 className="w-3 h-3 text-emerald-500" />
                <span>Synced</span>
              </span>
            )}
          </div>
        </div>

        {/* Top-Right: Weather, Day-Night Cycle, Cutaway, Reset & Close */}
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap justify-end">
          <button
            type="button"
            onClick={handleCycleTime}
            className={`backdrop-blur-xl border rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${glassSurface}`}
            title="Switch Time of Day"
          >
            {snapshot.resolvedTimeSlot === 'night' ? (
              <MoonIcon className="w-3.5 h-3.5" />
            ) : (
              <SunIcon className="w-3.5 h-3.5" />
            )}
            <span className="hidden min-[420px]:inline">{TIME_LABELS[timeMode]}</span>
          </button>

          <button
            type="button"
            onClick={handleCycleWeather}
            className={`backdrop-blur-xl border rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${glassSurface}`}
            title="Switch Weather"
          >
            {weatherMode === 'rain' ? (
              <RainIcon className="w-3.5 h-3.5" />
            ) : weatherMode === 'cloudy' ? (
              <Cloud className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span className="hidden min-[420px]:inline">{WEATHER_LABELS[weatherMode]}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleCutaway}
            className={`backdrop-blur-xl border rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
              cutaway ? pillActive + ' border-transparent' : glassSurface
            }`}
            title="Toggle Roof Cutaway View"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cutaway</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(6);
              setCameraPreset('hero');
              controllerRef.current?.resetCamera();
            }}
            className={`backdrop-blur-xl border rounded-full p-2 shadow-sm transition-all cursor-pointer ${glassSurface}`}
            aria-label="Reset camera view"
            title="Reset camera view"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(8);
              onClose();
            }}
            className={`backdrop-blur-xl border rounded-full p-2 shadow-sm transition-all cursor-pointer ${glassSurface}`}
            aria-label="Close 3D Room"
            title="Close 3D Room"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* SUBTLE CENTER FEEDBACK TOAST OR INTERACTION HINT */}
      {(toast || showHint) && (
        <div className="pointer-events-none fixed bottom-24 sm:bottom-22 left-1/2 -translate-x-1/2 z-20 px-4 w-max max-w-[90vw]">
          <div
            className={`backdrop-blur-xl border rounded-full px-3.5 py-1.5 text-[11px] font-medium shadow-md transition-opacity ${glassSurface}`}
          >
            {toast ?? 'Drag to orbit · Pinch/scroll to zoom · Tap desk, bed, sofa, rack or cars'}
          </div>
        </div>
      )}

      {/* BOTTOM FLOATING MINIMALIST CONTROL DOCK */}
      <div className="pointer-events-none fixed bottom-3 sm:bottom-5 left-0 right-0 z-20 flex flex-col items-center gap-2 px-2.5 sm:px-4 pb-[env(safe-area-inset-bottom,0px)]">
        {/* Desktop: Unified minimalist single glass bar */}
        <div
          className={`pointer-events-auto hidden md:flex items-center gap-1.5 backdrop-blur-2xl border rounded-full px-2.5 py-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.18)] max-w-full overflow-x-auto ${glassSurface}`}
        >
          {/* Activity Controls */}
          <div className="flex items-center gap-0.5">
            {ACTIVITY_ITEMS.map((item) => {
              const active = activityMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectActivity(item.id)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    active ? pillActive : pillIdle
                  }`}
                >
                  {item.id === 'work' && <Monitor className="w-3 h-3" />}
                  {item.id === 'showroom' && <Store className="w-3 h-3" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <span className={`w-px h-4 mx-1 ${isDarkSky ? 'bg-white/15' : 'bg-slate-900/12'}`} />

          {/* Outfit Switcher */}
          <div className="flex items-center gap-0.5">
            {OUTFIT_ITEMS.map((o) => {
              const active = outfit === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => handleSelectOutfit(o.id)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    active ? pillActive : pillIdle
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: o.dot }}
                  />
                  <span>{o.label}</span>
                </button>
              );
            })}
          </div>

          <span className={`w-px h-4 mx-1 ${isDarkSky ? 'bg-white/15' : 'bg-slate-900/12'}`} />

          {/* Camera Views */}
          <div className="flex items-center gap-0.5">
            {CAMERA_ITEMS.map((c) => {
              const active = cameraPreset === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleCameraPreset(c.id)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    active ? pillActive : pillIdle
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile: Clean 2-tier compact minimalist dock */}
        <div
          className={`pointer-events-auto flex md:hidden flex-col gap-1.5 backdrop-blur-2xl border rounded-2xl p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.2)] w-full max-w-md ${glassSurface}`}
        >
          <div className="flex items-center justify-between gap-1 px-1">
            {(
              [
                { id: 'actions', label: 'Actions', Icon: Sparkles },
                { id: 'style', label: 'Outfits', Icon: Shirt },
                { id: 'camera', label: 'Views', Icon: Camera },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDrawerTab(id)}
                className={`flex-1 py-1 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  drawerTab === id ? pillActive : pillIdle
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto px-0.5 pb-0.5 no-scrollbar">
            {drawerTab === 'actions' &&
              ACTIVITY_ITEMS.map((item) => {
                const active = activityMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectActivity(item.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active ? pillActive : pillIdle
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}

            {drawerTab === 'style' &&
              OUTFIT_ITEMS.map((o) => {
                const active = outfit === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleSelectOutfit(o.id)}
                    className={`flex-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active ? pillActive : pillIdle
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: o.dot }}
                    />
                    <span>{o.label}</span>
                  </button>
                );
              })}

            {drawerTab === 'camera' &&
              CAMERA_ITEMS.map((c) => {
                const active = cameraPreset === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleCameraPreset(c.id)}
                    className={`flex-1 px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      active ? pillActive : pillIdle
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
