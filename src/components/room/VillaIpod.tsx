/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Pause, Play } from 'lucide-react';
import { CLUB_STATIONS, playStation, stationArt, stepStation, stopStation, toggleStation, useStation } from '../../services/stationPlayer';
import { nextIpodColor, useIpodColor } from '../../utils/ipodColors';
import { playIpodSound } from '../../utils/ipodSounds';
import type { VillaAudioControllerProps } from './VillaAudioDeck';

/** The iPod's glass is this many pixels wide here. The scene scales it to the one in his hand */
export const IPOD_GLASS = { w: 250, h: 196 };
const PER_METRE = IPOD_GLASS.w / 0.092;
const WHEEL = { below: 0.086 * PER_METRE, r: 0.0415 * PER_METRE, middle: 0.0165 * PER_METRE };
const HEAD = 28;
const ROW = 33;
const NOTCH = Math.PI / 8;
const TOP_SONGS = 25;

interface VillaIpodProps {
  audio: VillaAudioControllerProps;
  /** The scene moves this to wherever the iPod is on the screen */
  placeRef: React.Ref<HTMLDivElement>;
  /** Biggs's thumb does the same */
  onGesture: (kind: 'scroll' | 'press') => void;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
}

type Screen = 'menu' | 'songs' | 'top' | 'stations' | 'now';
interface Place {
  screen: Screen;
  /** Which row is picked */
  at: number;
}
interface Row {
  key: string;
  label: string;
  note?: string;
  opens?: boolean;
  on?: boolean;
  pick: () => void;
}

const TITLES: Record<Screen, string> = { menu: 'iPod', songs: 'Songs', top: 'Top Songs', stations: 'Radio Stations', now: 'Now Playing' };
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The iPod's own screen and click wheel, laid over the one Biggs is holding. */
export const VillaIpod: React.FC<VillaIpodProps> = ({ audio, placeRef, onGesture, onTriggerHaptic }) => {
  const { station, playing: stationPlaying, starting, needsTap, failed } = useStation();
  const color = useIpodColor();
  const [path, setPath] = useState<Place[]>([{ screen: 'menu', at: 0 }]);
  /** The same, up to date between one move of the finger and the next */
  const pathRef = useRef<Place[]>(path);
  const go = (next: Place[]) => {
    pathRef.current = next;
    setPath(next);
  };
  const { screen, at }: Place = path[path.length - 1];
  const listRef = useRef<HTMLDivElement>(null);
  /** How far down the list is, in rows. Only the ones in sight are on the page, since there are hundreds of songs */
  const [scrolled, setScrolled] = useState(0);

  const feel = (kind: 'scroll' | 'press') => {
    playIpodSound(kind === 'scroll' ? 'click' : 'select', { enabled: true });
    onTriggerHaptic?.(kind === 'scroll' ? 3 : 8);
    onGesture(kind);
  };
  const open = (next: Screen, from = 0) => go([...pathRef.current, { screen: next, at: Math.max(0, from) }]);
  const back = () => pathRef.current.length > 1 && go(pathRef.current.slice(0, -1));
  const moveTo = (to: number) => go([...pathRef.current.slice(0, -1), { screen, at: to }]);

  const { tracks } = audio;
  const top = useMemo(() => tracks.map((track, i) => ({ track, i })).sort((a, b) => b.track.plays - a.track.plays).slice(0, TOP_SONGS), [tracks]);
  const isPlaying = station ? stationPlaying : audio.isPlaying;

  const songRow = (track: { id: string; title: string }, i: number): Row => ({
    key: `${track.id}-${i}`,
    label: track.title,
    on: !station && i === audio.currentTrackIndex,
    pick: () => {
      stopStation();
      audio.onSelectTrack(i);
      open('now');
    },
  });
  const rowCount = screen === 'now' ? 0 : screen === 'menu' ? 6 : screen === 'songs' ? tracks.length : screen === 'top' ? top.length : CLUB_STATIONS.length;
  const rowAt = (i: number): Row | undefined => {
    if (screen === 'songs') return tracks[i] && songRow(tracks[i], i);
    if (screen === 'top') return top[i] && songRow(top[i].track, top[i].i);
    if (screen === 'stations') {
      const s = CLUB_STATIONS[i];
      return (
        s && {
          key: s.id,
          label: s.name,
          on: s.id === station?.id,
          pick: () => {
            playStation(s.id);
            open('now');
          },
        }
      );
    }
    const menu: Row[] = [
      { key: 'now', label: 'Now Playing', opens: true, pick: () => open('now') },
      { key: 'top', label: 'Top Songs', opens: true, pick: () => open('top') },
      { key: 'songs', label: 'Songs', note: String(tracks.length), opens: true, pick: () => open('songs', audio.currentTrackIndex) },
      { key: 'stations', label: 'Radio Stations', opens: true, pick: () => open('stations', CLUB_STATIONS.findIndex((s) => s.id === station?.id)) },
      { key: 'shuffle', label: 'Shuffle', note: audio.shuffleMode ? 'On' : 'Off', pick: audio.onToggleShuffle },
      { key: 'color', label: 'Color', note: color.name, pick: nextIpodColor },
    ];
    return menu[i];
  };

  // The row that's picked stays in sight
  useEffect(() => {
    const box = listRef.current;
    if (!box) return;
    const y = at * ROW;
    if (y < box.scrollTop) box.scrollTop = y;
    else if (y + ROW > box.scrollTop + box.clientHeight) box.scrollTop = y + ROW - box.clientHeight;
    setScrolled(Math.floor(box.scrollTop / ROW));
  }, [at, screen]);

  const turn = (by: number) => {
    const from = pathRef.current[pathRef.current.length - 1].at;
    const to = Math.max(0, Math.min(rowCount - 1, from + by));
    if (rowCount === 0 || to === from) return;
    feel('scroll');
    moveTo(to);
  };
  const playPause = () => (station ? toggleStation() : audio.onTogglePlay());
  const step = (by: 1 | -1) => (station ? stepStation(by) : by > 0 ? audio.onNextTrack() : audio.onPrevTrack());
  const select = () => (screen === 'now' ? playPause() : rowAt(at)?.pick());
  const press = (does: () => void) => () => {
    if (turned.current) return; // that was a turn of the wheel, not a press
    feel('press');
    does();
  };

  // ---------- the wheel ----------
  const wheelRef = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; angle: number; left: number; notchAt: number } | null>(null);
  const turned = useRef(false);
  const angleOf = (e: React.PointerEvent) => {
    const box = wheelRef.current!.getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
  };

  // On a computer the arrows, Enter and Escape work it too, before they reach Biggs
  const keysRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keysRef.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const does: Record<string, () => void> = {
      ArrowDown: () => turn(1),
      ArrowUp: () => turn(-1),
      ArrowRight: () => press(() => step(1))(),
      ArrowLeft: () => press(() => step(-1))(),
      Backspace: press(back),
    };
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) does.Enter = press(select);
    if (e.key === 'Escape' && path.length > 1) does.Escape = press(back);
    if (!does[e.key]) return;
    e.preventDefault();
    e.stopPropagation();
    does[e.key]();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keysRef.current(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const first = Math.max(0, scrolled - 3);
  const inSight = Array.from({ length: Math.min(rowCount - first, 13) }, (_, k) => first + k);
  // Its markings are on the wheel itself
  const spot = 'absolute w-[72px] h-[56px] cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-[#2C74C9]';

  return (
    <div ref={placeRef} role="group" aria-label="Biggs's iPod" className="fixed left-0 top-0 z-[15] w-0 h-0" style={{ visibility: 'hidden' }}>
      <div
        className="absolute overflow-hidden bg-[#F4F7FB] text-[#10151C] select-none"
        style={{ left: -IPOD_GLASS.w / 2, top: -IPOD_GLASS.h / 2, width: IPOD_GLASS.w, height: IPOD_GLASS.h, borderRadius: 4 }}
      >
        <div className="px-2 flex items-center gap-1.5 bg-gradient-to-b from-[#FDFEFF] to-[#CBD5E1] border-b border-[#94A3B8]" style={{ height: HEAD }}>
          <span className="w-4 shrink-0 text-[#25784B]">{isPlaying ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}</span>
          <h3 className="flex-1 min-w-0 text-center text-[14px] leading-[20px] font-bold truncate">
            {TITLES[screen as Screen]}
            {rowCount > 20 && <span className="font-semibold text-[12px] tabular-nums text-[#475569]">{`  ${at + 1} of ${rowCount}`}</span>}
          </h3>
          <span aria-hidden="true" className="w-[22px] h-[11px] rounded-[2px] border border-[#475569] p-px shrink-0">
            <span className="block h-full w-[78%] bg-[#4CAF6E]" />
          </span>
        </div>

        {screen === 'now' ? (
          <div className="flex flex-col px-2.5 pt-2.5 pb-2" style={{ height: IPOD_GLASS.h - HEAD }}>
            <div className="flex-1 min-h-0 flex gap-2.5">
              <img
                src={station ? stationArt(station) : audio.trackArtwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'}
                alt=""
                referrerPolicy="no-referrer"
                className="w-[92px] h-[92px] shrink-0 rounded-[3px] object-cover bg-[#CBD5E1]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-[1.2] font-bold line-clamp-3 break-words">{station ? station.name : audio.trackTitle}</p>
                <p className="mt-1 text-[13px] leading-[1.25] text-[#475569] line-clamp-2">{station ? station.note : audio.trackArtist}</p>
              </div>
            </div>
            {station ? (
              <p className="text-[12px] leading-tight text-[#334155]">
                {failed ? "Spotify didn't load." : stationPlaying ? 'Playing on Spotify.' : needsTap ? 'Tap play on Spotify below.' : starting ? 'Starting…' : 'Paused.'} Playlist by {station.by}.
              </p>
            ) : (
              <div className="flex items-center gap-1.5 text-[12px] font-semibold tabular-nums text-[#334155]">
                <span>{clock(audio.currentMs)}</span>
                <span className="flex-1 h-[9px] rounded-full border border-[#94A3B8] bg-white overflow-hidden">
                  <span className="block h-full bg-gradient-to-b from-[#7EB6F2] to-[#2C74C9]" style={{ width: `${Math.max(0, Math.min(100, audio.playbackPercent))}%` }} />
                </span>
                <span>{clock(audio.durationMs)}</span>
              </div>
            )}
          </div>
        ) : (
          <div
            ref={listRef}
            onScroll={(e) => setScrolled(Math.floor(e.currentTarget.scrollTop / ROW))}
            className="overflow-y-auto overscroll-contain no-scrollbar"
            style={{ height: IPOD_GLASS.h - HEAD }}
          >
            <div className="relative" style={{ height: rowCount * ROW }}>
              {inSight.map((i) => {
                const row = rowAt(i);
                if (!row) return null;
                return (
                  <button
                    key={row.key}
                    type="button"
                    aria-current={i === at || undefined}
                    onClick={() => {
                      feel('press');
                      moveTo(i);
                      row.pick();
                    }}
                    className={`absolute inset-x-0 px-2.5 flex items-center gap-1.5 text-left cursor-pointer ${i === at ? 'bg-gradient-to-b from-[#4A8CDB] to-[#1F5FB0] text-white' : ''}`}
                    style={{ top: i * ROW, height: ROW }}
                  >
                    <span className="flex-1 min-w-0 truncate text-[15px] font-semibold">{row.label}</span>
                    {row.on && <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-label="On now" />}
                    {row.note && <span className="text-[13px] shrink-0">{row.note}</span>}
                    {row.opens && <ChevronRight className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* The click wheel is the real one in his hand. This is what feels the finger on it */}
      <div
        ref={wheelRef}
        className="absolute rounded-full touch-none"
        style={{ left: -WHEEL.r, top: WHEEL.below - WHEEL.r, width: WHEEL.r * 2, height: WHEEL.r * 2 }}
        onPointerDown={(e) => {
          finger.current = { id: e.pointerId, angle: angleOf(e), left: 0, notchAt: 0 };
          turned.current = false;
        }}
        onPointerMove={(e) => {
          const f = finger.current;
          if (!f || f.id !== e.pointerId) return;
          const angle = angleOf(e);
          f.left += Math.atan2(Math.sin(angle - f.angle), Math.cos(angle - f.angle));
          f.angle = angle;
          const notches = Math.trunc(f.left / NOTCH);
          if (notches === 0) return;
          f.left -= notches * NOTCH;
          if (!turned.current) {
            turned.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }
          // Spun fast, a long list goes by faster, like a real one
          const since = (e.timeStamp - f.notchAt) / Math.abs(notches);
          f.notchAt = e.timeStamp;
          const rush = since > 90 ? 1 : since > 55 ? 2 : since > 34 ? 4 : 8;
          turn(notches * Math.max(1, Math.min(rush, Math.round(rowCount / 40))));
        }}
        onPointerUp={() => {
          finger.current = null;
          window.setTimeout(() => (turned.current = false), 0);
        }}
        onPointerCancel={() => {
          finger.current = null;
          turned.current = false;
        }}
      >
        <button type="button" aria-label="Menu" onClick={press(back)} className={spot} style={{ left: WHEEL.r - 36, top: 2 }} />
        <button type="button" aria-label={station ? 'Station before' : 'Previous song'} onClick={press(() => step(-1))} className={spot} style={{ left: -6, top: WHEEL.r - 28 }} />
        <button type="button" aria-label={station ? 'Next station' : 'Next song'} onClick={press(() => step(1))} className={spot} style={{ right: -6, top: WHEEL.r - 28 }} />
        <button type="button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={press(playPause)} className={spot} style={{ left: WHEEL.r - 36, bottom: 2 }} />
        <button
          type="button"
          aria-label="Select"
          onClick={press(select)}
          className="absolute rounded-full cursor-pointer active:bg-black/10 focus-visible:outline-2 focus-visible:outline-[#2C74C9]"
          style={{ left: WHEEL.r - WHEEL.middle, top: WHEEL.r - WHEEL.middle, width: WHEEL.middle * 2, height: WHEEL.middle * 2 }}
        />
      </div>
    </div>
  );
};
