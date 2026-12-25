export type BiggsActivityMode =
  | 'auto'
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'walk'
  | 'sleep';

export type BiggsResolvedPose =
  | 'window'
  | 'work'
  | 'lounge'
  | 'showroom'
  | 'walk'
  | 'sleep';

export type BiggsOutfitId = 'teal-tank' | 'cream-denim' | 'biggs-717';

export type TimeOfDayMode = 'live' | 'morning' | 'afternoon' | 'sunset' | 'night';

export type WeatherMode = 'clear' | 'cloudy' | 'rain';

export type CameraPreset = 'hero' | 'upstairs' | 'showroom' | 'cars';

export type VillaFloor = 'upstairs' | 'downstairs' | 'stairs';

export interface RoomRuntimeSync {
  isPlayingMusic: boolean;
  currentTrackTitle?: string;
  activeVisitorsCount?: number;
  completedTasksCount?: number;
  userDisplayName?: string;
}

export interface RoomSceneStateSnapshot {
  resolvedPose: BiggsResolvedPose;
  floor: VillaFloor;
  isMoving: boolean;
  resolvedTimeSlot: Exclude<TimeOfDayMode, 'live'>;
  statusText: string;
}
