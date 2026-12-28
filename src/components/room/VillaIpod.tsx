/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Pause, Play } from 'lucide-react';
import { CLUB_STATIONS, playStation, setUnderIpod, stepStation, stopStation, toggleStation, useStation } from '../../services/stationPlayer';
import { playIpodSound } from '../../utils/ipodSounds';
import type { VillaAudioControllerProps } from './VillaAudioDeck';

/** The iPod's glass is this many pixels wide here. The scene scales it to the one in his hand */
export const IPOD_GLASS = { w: 250, h: 196 };
const PER_METRE = IPOD_GLASS.w / 0.092;
const WHEEL = { below: 0.086 * PER_METRE, r: 0.0415 * PER_METRE, middle: 0.0165 * PER_METRE };
const ROW = 33;
const NOTCH = Math.PI / 8;

interface VillaIpodProps {
  audio: VillaAudioControllerProps;
  /** The scene moves this to wherever the iPod is on the screen */
  placeRef: React.Ref<HTMLDivElement>;
  /** Biggs's thumb does the same */
  onGesture: (kind: 'scroll' | 'press') => void;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
}

type Screen = 'menu' | 'songs' | 'stations' | 'now';
interface Row {
  key: string;
  label: string;
  note?: string;
  opens?: boolean;
  on?: boolean;
  pick: () => void;
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The iPod's own screen and click wheel, laid over the one Biggs is holding. */
export const VillaIpod: React.FC<VillaIpodProps> = ({ audio, placeRef, onGesture, onTriggerHaptic }) => {
  const { station, playing: stationPlaying, needsTap } = useStation();
  const [path, setPath] = useState<{ screen: Screen; at: number }[]>([{ screen: 'menu', at: 0 }]);
  const { screen, at } = path[path.length - 1];
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setUnderIpod(true);
    return () => setUnderIpod(false);
  }, []);

  const feel = (kind: 'scroll' | 'press') => {
    playIpodSound(kind === 'scroll' ? 'click' : 'select', { enabled: true });
    onTriggerHaptic?.(kind === 'scroll' ? 3 : 8);
    onGesture(kind);
  };
  const open = (next: Screen, from = 0) => setPath((p) => [...p, { screen: next, at: from }]);
  const back = () => setPath((p) => (p.length > 1 ? p.slice(0, -1) : p));
  const moveTo = (to: number) => setPath((p) => [...p.slice(0, -1), { ...p[p.length - 1], at: to }]);

  const isPlaying = station ? stationPlaying : audio.isPlaying;
  const rows: Record<Exclude<Screen, 'now'>, Row[]> = {
    menu: [
      { key: 'now', label: 'Now Playing', opens: true, pick: () => open('now') },
      { key: 'songs', label: 'Songs', note: String(audio.tracks.length), opens: true, pick: () => open('songs', Math.max(0, audio.currentTrackIndex)) },
      { key: 'stations', label: 'Radio Stations', opens: true, pick: () => open('stations', Math.max(0, CLUB_STATIONS.findIndex((s) => s.id === station?.id))) },
      { key: 'shuffle', label: 'Shuffle', note: audio.shuffleMode ? 'On' : 'Off', pick: audio.onToggleShuffle },
    ],
    songs: audio.tracks.map((track, i) => ({
      key: `${track.id}-${i}`,
      label: track.title,
      on: !station && i === audio.currentTrackIndex,
      pick: () => {
        stopStation();
        audio.onSelectTrack(i);
        open('now');
      },
    })),
    stations: CLUB_STATIONS.map((s) => ({
      key: s.id,
      label: s.name,
      on: s.id === station?.id,
      pick: () => {
        playStation(s.id);
        open('now');
      },
    })),
  };
  const list: Row[] = screen === 'now' ? [] : rows[screen as Exclude<Screen, 'now'>];

  // The row that's picked stays in sight
  useEffect(() => {
    const box = listRef.current;
    if (!box) return;
    const top = at * ROW;
    if (top < box.scrollTop) box.scrollTop = top;
    else if (top + ROW > box.scrollTop + box.clientHeight) box.scrollTop = top + ROW - box.clientHeight;
  }, [at, screen]);

  const turnRef = useRef<(by: number) => void>(() => {});
  turnRef.current = (by) => {
    if (list.length === 0) return;
    const to = Math.max(0, Math.min(list.length - 1, at + by));
    if (to === at) return;
    feel('scroll');
    moveTo(to);
  };
  const press = (does: () => void) => () => {
    if (turned.current) return; // that was a turn of the wheel, not a press
    feel('press');
    does();
  };

  // ---------- the wheel ----------
  const wheelRef = useRef<HTMLDivElement>(null);
  const finger = useRef<{ id: number; angle: number; left: number } | null>(null);
  const turned = useRef(false);
  const angleOf = (e: React.PointerEvent) => {
    const box = wheelRef.current!.getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
  };

  const title = screen === 'menu' ? 'iPod' : screen === 'songs' ? 'Songs' : screen === 'stations' ? 'Radio Stations' : 'Now Playing';
  const step = (by: 1 | -1) => (station ? stepStation(by) : by > 0 ? audio.onNextTrack() : audio.onPrevTrack());
  // Their markings are on the wheel itself
  const spot = 'absolute w-[72px] h-[56px] cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-[#2C74C9]';

  return (
    <div ref={placeRef} role="group" aria-label="Biggs's iPod" className="fixed left-0 top-0 z-[15] w-0 h-0" style={{ visibility: 'hidden' }}>
      <div
        className="absolute flex flex-col overflow-hidden bg-[#F4F7FB] text-[#10151C] select-none"
        style={{ left: -IPOD_GLASS.w / 2, top: -IPOD_GLASS.h / 2, width: IPOD_GLASS.w, height: IPOD_GLASS.h, borderRadius: 4 }}
      >
        <div className="shrink-0 h-[28px] px-2 flex items-center gap-1.5 bg-gradient-to-b from-[#FDFEFF] to-[#CBD5E1] border-b border-[#94A3B8]">
          <span className="w-4 shrink-0 text-[#2F8F5B]">{isPlaying ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5 fill-current" />}</span>
          <h3 className="flex-1 min-w-0 text-center text-[14px] leading-none font-bold truncate">{title}</h3>
          <span aria-hidden="true" className="w-[22px] h-[11px] rounded-[2px] border border-[#475569] p-px shrink-0">
            <span className="block h-full w-[78%] bg-[#4CAF6E]" />
          </span>
        </div>

        {screen === 'now' ? (
          <div className="flex-1 min-h-0 flex flex-col px-2.5 pt-2.5 pb-2">
            <div className="flex-1 min-h-0 flex gap-2.5">
              {station ? (
                <span aria-hidden="true" className="w-[88px] h-[88px] shrink-0 rounded-[3px] flex items-center justify-center text-white text-[34px] font-extrabold" style={{ backgroundColor: station.color }}>
                  {station.name.charAt(0).toUpperCase()}
                </span>
              ) : (
                <img src={audio.trackArtwork || '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg'} alt="" className="w-[88px] h-[88px] shrink-0 rounded-[3px] object-cover bg-[#CBD5E1]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-[1.2] font-bold line-clamp-3 break-words">{station ? station.name : audio.trackTitle}</p>
                <p className="mt-1 text-[13px] leading-[1.25] text-[#475569] line-clamp-2">{station ? station.note : audio.trackArtist}</p>
              </div>
            </div>
            {station ? (
              <p className="text-[12px] leading-tight text-[#475569]">
                {stationPlaying ? 'Playing on Spotify.' : needsTap ? 'Tap play on Spotify below.' : 'Paused.'} Playlist by {station.by}.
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
          <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar">
            {list.map((row, i) => (
              <button
                key={row.key}
                type="button"
                aria-current={i === at || undefined}
                onClick={() => {
                  feel('press');
                  moveTo(i);
                  row.pick();
                }}
                className={`w-full px-2.5 flex items-center gap-1.5 text-left cursor-pointer ${i === at ? 'bg-gradient-to-b from-[#5C9DE6] to-[#1F5FB0] text-white' : ''}`}
                style={{ height: ROW }}
              >
                <span className="flex-1 min-w-0 truncate text-[15px] font-semibold">{row.label}</span>
                {row.on && <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-label="On now" />}
                {row.note && <span className="text-[13px] shrink-0">{row.note}</span>}
                {row.opens && <ChevronRight className="w-4 h-4 shrink-0" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* The click wheel is the real one in his hand. This is what feels the finger on it */}
      <div
        ref={wheelRef}
        className="absolute rounded-full touch-none"
        style={{ left: -WHEEL.r, top: WHEEL.below - WHEEL.r, width: WHEEL.r * 2, height: WHEEL.r * 2 }}
        onPointerDown={(e) => {
          finger.current = { id: e.pointerId, angle: angleOf(e), left: 0 };
          turned.current = false;
        }}
        onPointerMove={(e) => {
          const f = finger.current;
          if (!f || f.id !== e.pointerId) return;
          const now = angleOf(e);
          f.left += Math.atan2(Math.sin(now - f.angle), Math.cos(now - f.angle));
          f.angle = now;
          while (Math.abs(f.left) > NOTCH) {
            if (!turned.current) {
              turned.current = true;
              e.currentTarget.setPointerCapture?.(e.pointerId);
            }
            const by = Math.sign(f.left);
            f.left -= by * NOTCH;
            turnRef.current(by);
          }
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
        <button
          type="button"
          aria-label={isPlaying ? 'Pause' : 'Play'}
          onClick={press(() => (station ? toggleStation() : audio.onTogglePlay()))}
          className={spot}
          style={{ left: WHEEL.r - 36, bottom: 2 }}
        />
        <button
          type="button"
          aria-label="Select"
          onClick={press(() => (screen === 'now' ? (station ? toggleStation() : audio.onTogglePlay()) : list[at]?.pick()))}
          className="absolute rounded-full cursor-pointer active:bg-black/10 focus-visible:outline-2 focus-visible:outline-[#2C74C9]"
          style={{ left: WHEEL.r - WHEEL.middle, top: WHEEL.r - WHEEL.middle, width: WHEEL.middle * 2, height: WHEEL.middle * 2 }}
        />
      </div>
    </div>
  );
};
