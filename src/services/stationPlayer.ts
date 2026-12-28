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
  { id: 'blonded', name: 'blonded 97.8', note: 'R&B and soul', playlist: '2XQpcYV7oU7bwNzTuabw27', by: 'a fan', color: '#7A6FD0' },
  { id: 'ifruit', name: 'iFruit Radio', note: 'Rap and grime', playlist: '3WBZcZ9qV7vyht2H1RcOEJ', by: 'Rockstar Games', color: '#D1456B' },
  { id: 'vibe', name: 'The Vibe 98.8', note: 'R&B and soul, GTA IV', playlist: '4Fg9S20VVaVjOM1iTuqoEh', by: 'Rockstar Games', color: '#9A4FB0' },
  { id: 'beat', name: 'The Beat 102.7', note: 'New York hip-hop, GTA IV', playlist: '1NpeX7SdfLdPmQSrO1baKJ', by: 'Rockstar Games', color: '#2C74C9' },
  { id: 'san-andreas', name: 'San Andreas Radio Los Santos', note: '90s rap', playlist: '0TNLQ99PGPOlyHrDSGLXew', by: 'Rockstar Games', color: '#3E7F86' },
];

export interface StationState {
  station: ClubStation | null;
  playing: boolean;
  /** The phone wants the play button on the player itself tapped first */
  needsTap: boolean;
  /** Spotify's player couldn't be reached */
  failed: boolean;
  /** Biggs has the iPod up close, so the player goes under it */
  underIpod: boolean;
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
const OFF = { station: null, playing: false, needsTap: false, failed: false };

let state: StationState = { ...OFF, underIpod: false };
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

/** If it hasn't started by itself soon, the phone wants its own play button tapped */
const askForTap = () => {
  window.clearTimeout(waiting);
  waiting = window.setTimeout(() => {
    if (state.station && !state.playing) set({ needsTap: true });
  }, 2600);
};

/** Turns on a station. The player shows itself, in <StationPlayer /> */
export function playStation(id: string): void {
  const station = CLUB_STATIONS.find((s) => s.id === id);
  if (!station) return;
  const same = state.station?.id === id;
  set({ station, needsTap: false, failed: false, ...(same ? {} : { playing: false }) });
  if (controller) {
    if (same) controller.resume();
    else {
      controller.loadUri(uriOf(station));
      controller.play();
    }
  }
  askForTap();
}

export function pauseStation(): void {
  window.clearTimeout(waiting);
  controller?.pause();
  set({ playing: false, needsTap: false });
}

export function toggleStation(): void {
  if (state.playing) pauseStation();
  else if (state.station) playStation(state.station.id);
}

/** The next one along, or the one before */
export function stepStation(by: 1 | -1): void {
  const at = CLUB_STATIONS.findIndex((s) => s.id === state.station?.id);
  playStation(CLUB_STATIONS[(at + by + CLUB_STATIONS.length) % CLUB_STATIONS.length].id);
}

export function stopStation(): void {
  window.clearTimeout(waiting);
  controller?.pause();
  set(OFF);
}

export const setUnderIpod = (underIpod: boolean): void => set({ underIpod });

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
          set({ playing, ...(playing ? { needsTap: false } : {}) });
        });
      });
    })
    .catch(() => {
      if (!gone) set({ failed: true, playing: false, needsTap: false });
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
