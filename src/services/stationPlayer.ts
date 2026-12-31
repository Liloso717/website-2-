/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useSyncExternalStore } from 'react';

/** A radio station that plays a Spotify playlist, in Spotify's own player */
export interface ClubStation {
  id: string;
  name: string;
  /** What it plays */
  note: string;
  /** Where it is on the dial, for the ones that say */
  dial?: string;
  /** The playlist's id on Spotify */
  playlist: string;
  /** Who made the playlist */
  by: 'Rockstar Games' | 'Spotify' | 'a fan';
  color: string;
}

export const CLUB_STATIONS: ClubStation[] = [
  { id: 'dirty-south', name: 'Dirty South Classics', note: 'Southern rap', playlist: '37i9dQZF1DXcsfnAtkn9GL', by: 'Spotify', color: '#E2622A' },
  { id: 'radio-los-santos', name: 'Radio Los Santos', note: 'Hip-hop, GTA V', playlist: '3xJbVoB5fvWhCV8hVhsU5b', by: 'Rockstar Games', color: '#2F8F5B' },
  { id: 'west-coast', name: 'West Coast Classics', note: 'West Coast hip-hop', playlist: '0aslgxsPY13vd3X1IuxeE6', by: 'Rockstar Games', color: '#D79A1E' },
  { id: 'blonded', name: 'blonded 97.8', note: 'R&B and soul', dial: '97.8', playlist: '2XQpcYV7oU7bwNzTuabw27', by: 'a fan', color: '#7A6FD0' },
  { id: 'ifruit', name: 'iFruit Radio', note: 'Rap and grime', playlist: '3WBZcZ9qV7vyht2H1RcOEJ', by: 'Rockstar Games', color: '#D1456B' },
  { id: 'vibe', name: 'The Vibe 98.8', note: 'R&B and soul, GTA IV', dial: '98.8', playlist: '4Fg9S20VVaVjOM1iTuqoEh', by: 'Rockstar Games', color: '#9A4FB0' },
  { id: 'beat', name: 'The Beat 102.7', note: 'New York hip-hop, GTA IV', dial: '102.7', playlist: '1NpeX7SdfLdPmQSrO1baKJ', by: 'Rockstar Games', color: '#2C74C9' },
  { id: 'san-andreas', name: 'San Andreas Radio Los Santos', note: '90s rap', playlist: '0TNLQ99PGPOlyHrDSGLXew', by: 'Rockstar Games', color: '#3E7F86' },
];

/** Where the station was turned on: the car deck, or somewhere in the house */
export type StationOrigin = 'car' | 'house';

export interface StationState {
  station: ClubStation | null;
  /** Who turned it on, so leaving the car only pauses car-started music */
  origin: StationOrigin | null;
  playing: boolean;
  /** Turned on, and not heard yet */
  starting: boolean;
  /** The phone wants the play button on the player itself tapped first */
  needsTap: boolean;
  /** Spotify's player couldn't be reached */
  failed: boolean;
}

interface SpotifyController {
  loadUri: (uri: string) => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
  addListener: (event: string, handler: (e: { data?: { isPaused?: boolean; isBuffering?: boolean; position?: number } }) => void) => void;
}
interface SpotifyApi {
  createController: (el: HTMLElement, options: { uri: string; width: string; height: number }, done: (controller: SpotifyController) => void) => void;
}

const uriOf = (station: ClubStation) => `spotify:playlist:${station.playlist}`;
const OFF: StationState = { station: null, origin: null, playing: false, starting: false, needsTap: false, failed: false };

let state: StationState = OFF;
let controller: SpotifyController | null = null;
let waiting = 0;
let api: Promise<SpotifyApi> | null = null;
const listeners = new Set<() => void>();

const set = (next: Partial<StationState>) => {
  const merged = { ...state, ...next };
  if ((Object.keys(merged) as (keyof StationState)[]).every((key) => merged[key] === state[key])) return;
  state = merged;
  listeners.forEach((listener) => listener());
};

/** Spotify's script, once somebody turns a station on */
function spotify(): Promise<SpotifyApi> {
  api ??= new Promise<SpotifyApi>((resolve, reject) => {
    (window as unknown as { onSpotifyIframeApiReady: (ready: SpotifyApi) => void }).onSpotifyIframeApiReady = resolve;
    const script = document.createElement('script');
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error('Spotify did not load'));
    };
    document.body.appendChild(script);
  });
  return api;
}

/** If it hasn't started soon after it was told to, the phone wants its own play button tapped */
const askForTap = () => {
  window.clearTimeout(waiting);
  waiting = window.setTimeout(() => {
    if (state.station && !state.playing) set({ starting: false, needsTap: true });
  }, 2200);
};

/** Turns on a station. The player shows itself, in <StationPlayer /> */
export function playStation(id: string, origin: StationOrigin = 'house'): void {
  const station = CLUB_STATIONS.find((s) => s.id === id);
  if (!station) return;
  const same = state.station?.id === id;
  set({ station, origin, starting: true, needsTap: false, failed: false, playing: false });
  if (controller) {
    if (same) controller.resume();
    else {
      controller.loadUri(uriOf(station));
      controller.play();
    }
    askForTap();
  }
}

export function pauseStation(): void {
  window.clearTimeout(waiting);
  controller?.pause();
  set({ playing: false, starting: false, needsTap: false });
}

export function toggleStation(origin: StationOrigin = 'house'): void {
  if (state.playing) pauseStation();
  // Resuming the same station keeps whoever started it: a house station
  // resumed from the car deck still isn't the car's to pause on exit
  else if (state.station) playStation(state.station.id, state.origin ?? origin);
}

/** Biggs got out: pause the station only if the car deck started it */
export function pauseCarStation(): void {
  if (state.origin === 'car' && state.station) pauseStation();
}

/** The next one along, or the one before */
export function stepStation(by: 1 | -1, origin: StationOrigin = 'house'): void {
  const at = CLUB_STATIONS.findIndex((s) => s.id === state.station?.id);
  playStation(CLUB_STATIONS[(at + by + CLUB_STATIONS.length) % CLUB_STATIONS.length].id, origin);
}

export function stopStation(): void {
  window.clearTimeout(waiting);
  controller?.pause();
  set(OFF);
}

/** A plain cover for a station: its colour and its first letter */
export const stationArt = ({ name, color }: ClubStation): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${color}"/><text x="60" y="82" text-anchor="middle" font-family="system-ui,sans-serif" font-size="62" font-weight="800" fill="#fff">${name.charAt(0).toUpperCase()}</text></svg>`
  )}`;

// ---------- where Spotify's player goes ----------
// There's only one of it, and moving it on the page would start it over. So it stays put, and is laid over whichever
// iPod or radio has a place for it
const slots: HTMLElement[] = [];
export function addStationSlot(slot: HTMLElement): () => void {
  slots.push(slot);
  listeners.forEach((listener) => listener());
  return () => {
    slots.splice(slots.indexOf(slot), 1);
    listeners.forEach((listener) => listener());
  };
}
/** How tall Spotify's player is at its smallest, and the least it can be across */
export const PLAYER_TALL = 80;
const PLAYER_WIDE = 288;

/** Where the player goes: over the slot that was put up last, if it's in sight */
export function stationSlot(): { left: number; top: number; width: number } | null {
  for (let i = slots.length - 1; i >= 0; i -= 1) {
    const slot = slots[i];
    const box = slot.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || box.bottom < 0 || box.top > window.innerHeight) continue;
    // The iPod shrinks to fit small screens. The player can't, so it gets the room it needs all the same
    const tall = `${Math.round((PLAYER_TALL * slot.offsetHeight) / box.height)}px`;
    if (slot.style.height !== tall) slot.style.height = tall;
    const width = Math.max(box.width, Math.min(PLAYER_WIDE, window.innerWidth - 8));
    const left = Math.max(4, Math.min(window.innerWidth - width - 4, box.left + (box.width - width) / 2));
    return { left, top: box.top, width };
  }
  return null;
}
export const hasStationSlots = (): boolean => slots.length > 0;

/** Puts Spotify's player in there, for as long as a station's on. Returns what takes it out again */
export function mountStationPlayer(host: HTMLElement): () => void {
  let gone = false;
  const spot = document.createElement('div');
  host.appendChild(spot);
  spotify()
    .then((ready) => {
      if (gone || !state.station) return;
      const first = state.station;
      ready.createController(spot, { uri: uriOf(first), width: '100%', height: 80 }, (made) => {
        if (gone) {
          made.destroy();
          return;
        }
        controller = made;
        made.addListener('ready', () => {
          // Another one might have been picked while it was loading
          if (state.station && state.station.id !== first.id) made.loadUri(uriOf(state.station));
          made.play();
          askForTap();
        });
        made.addListener('playback_update', ({ data }) => {
          if (!data) return;
          const playing = !data.isPaused && !data.isBuffering;
          if (playing) window.clearTimeout(waiting);
          if (data.isBuffering) return;
          set({ playing, ...(playing ? { starting: false, needsTap: false } : {}) });
        });
      });
    })
    .catch(() => {
      if (!gone) set({ failed: true, playing: false, starting: false, needsTap: false });
    });
  return () => {
    gone = true;
    controller?.destroy();
    controller = null;
    host.replaceChildren();
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const stationNow = () => state;
export const subscribeStation = subscribe;
export const useStation = (): StationState => useSyncExternalStore(subscribe, stationNow, stationNow);
