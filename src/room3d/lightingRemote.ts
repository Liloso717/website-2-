/**
 * House lighting remote, room basis: just lights on or off per room.
 * Default is every room on, following the real Nashville sunset/sunrise
 * sky as before; a room switched off stays off until switched back on.
 * The choice is local to this device.
 */

export type LightingZone =
  | 'biggs'
  | 'museum'
  | 'mancave'
  | 'showroom'
  | 'blankRoom'
  | 'garage'
  | 'rooftop'
  | 'poolPatio'
  | 'kitchenBar'
  | 'closet'
  | 'vip'
  | 'tank'
  | 'outside';

export const LIGHTING_ZONES: { id: LightingZone; label: string }[] = [
  { id: 'biggs', label: "Biggs' room" },
  { id: 'museum', label: 'Museum' },
  { id: 'mancave', label: 'Man cave' },
  { id: 'showroom', label: 'Showroom' },
  { id: 'blankRoom', label: 'Blank Room' },
  { id: 'garage', label: 'Garage' },
  { id: 'rooftop', label: 'Rooftop' },
  { id: 'poolPatio', label: 'Pool / patio' },
  { id: 'kitchenBar', label: 'Kitchen / bar' },
  { id: 'closet', label: 'Closet' },
  { id: 'vip', label: 'VIP' },
  { id: 'tank', label: 'Tank' },
  { id: 'outside', label: 'Outside' },
];

export type LightingRemoteState = Record<LightingZone, boolean>;

export const LIGHTING_REMOTE_STORAGE_KEY = 'thewclubbiggs_lighting_rooms_v1';

export const DEFAULT_LIGHTING_REMOTE: LightingRemoteState = Object.fromEntries(
  LIGHTING_ZONES.map(({ id }) => [id, true]),
) as LightingRemoteState;

export function normalizeLightingRemote(value: unknown): LightingRemoteState {
  const next = { ...DEFAULT_LIGHTING_REMOTE };
  if (!value || typeof value !== 'object') return next;
  const raw = value as Partial<Record<LightingZone, unknown>>;
  for (const { id } of LIGHTING_ZONES) {
    if (typeof raw[id] === 'boolean') next[id] = raw[id] as boolean;
  }
  return next;
}

export function loadLightingRemote(): LightingRemoteState {
  try {
    const raw = window.localStorage.getItem(LIGHTING_REMOTE_STORAGE_KEY);
    return raw ? normalizeLightingRemote(JSON.parse(raw)) : { ...DEFAULT_LIGHTING_REMOTE };
  } catch {
    return { ...DEFAULT_LIGHTING_REMOTE };
  }
}

export function saveLightingRemote(state: LightingRemoteState): void {
  try {
    window.localStorage.setItem(
      LIGHTING_REMOTE_STORAGE_KEY,
      JSON.stringify(normalizeLightingRemote(state)),
    );
  } catch {
    // Private mode / storage full: the remote still works for this visit.
  }
}
