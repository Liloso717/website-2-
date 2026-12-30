/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Music2, Play, Radio, X, Youtube } from 'lucide-react';
import { CLUB_STATIONS, pauseStation, playStation, useStation } from '../../services/stationPlayer';
import { StationSlot } from '../music/StationPlayer';
import type { WallVideo } from '../../services/villaMedia';

/**
 * Biggs's phone, music edition: Apple Music, Spotify and YouTube inside the
 * 3D house — nothing sends fans out to another app. Official embeds only,
 * nothing plays until a play button is tapped, one app at a time, and
 * closing the phone stops the lot. Embeds mount only while the phone is
 * open on that app, so the house carries no extra weight until it's used.
 */

// Mike's artist page, already linked from the site footer and track data
const APPLE_MUSIC_EMBED = 'https://embed.music.apple.com/us/artist/agentmdg007/1436720043';

type MusicApp = 'apple' | 'spotify' | 'youtube';

/** The GTA radio playlists (Rockstar's own) get their own clean section on his phone */
const GTA_STATIONS = CLUB_STATIONS.filter((s) => s.by === 'Rockstar Games');
const MORE_STATIONS = CLUB_STATIONS.filter((s) => s.by !== 'Rockstar Games');

const APPS: { id: MusicApp; label: string; bg: string; icon: React.ReactNode }[] = [
  { id: 'apple', label: 'Apple Music', bg: 'from-[#FA2C55] to-[#C81E3A]', icon: <Music2 className="w-6 h-6 text-white" /> },
  { id: 'spotify', label: 'Spotify', bg: 'from-[#1ED760] to-[#148A3C]', icon: <Radio className="w-6 h-6 text-white" /> },
  { id: 'youtube', label: 'YouTube', bg: 'from-[#FF0033] to-[#B3001B]', icon: <Youtube className="w-6 h-6 text-white" /> },
];

interface BiggsMusicPhoneProps {
  /** His newest channel videos, the same ones hanging on the house walls */
  wallVideos: WallVideo[];
  onClose: () => void;
  onTriggerHaptic?: (ms?: number) => void;
}

export const BiggsMusicPhone: React.FC<BiggsMusicPhoneProps> = ({ wallVideos, onClose, onTriggerHaptic }) => {
  const [app, setApp] = useState<MusicApp>('apple');
  const [videoId, setVideoId] = useState<string | null>(null);
  const { station, playing } = useStation();
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '')
  );

  useEffect(() => {
    const id = window.setInterval(
      () => setClock(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '')),
      30_000
    );
    return () => window.clearInterval(id);
  }, []);

  // Leaving the phone stops Spotify; the Apple/YouTube frames unmount with it
  useEffect(() => () => pauseStation(), []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pickApp = (next: MusicApp) => {
    if (next === app) return;
    onTriggerHaptic?.(6);
    // One app at a time: Spotify pauses, the other frames unmount
    if (app === 'spotify') pauseStation();
    if (next !== 'youtube') setVideoId(null);
    setApp(next);
  };

  return (
    <div data-villa-panel="true" className="fixed inset-0 z-40 flex items-center justify-end px-3 py-3 pointer-events-none">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-[#081216]/10 pointer-events-auto" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Biggs phone — Apple Music, Spotify and YouTube"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="biggs-phone-rise relative z-10 pointer-events-auto w-[min(80vw,340px)] h-[min(82dvh,660px)] flex flex-col overflow-hidden rounded-[38px] bg-[#0D1116] border-[3px] border-[#2A3138] ring-1 ring-[#D8B15A]/60 shadow-[0_26px_70px_rgba(0,0,0,0.65)] text-white select-none"
      >
        {/* Status bar with the notch */}
        <div className="relative shrink-0 px-5 pt-2.5 pb-1 flex items-center justify-between text-[12px] font-bold">
          <span>{clock}</span>
          <span aria-hidden="true" className="absolute left-1/2 -translate-x-1/2 top-1.5 w-24 h-[22px] rounded-full bg-black" />
          <span className="text-white/70">5G ▂▄▆</span>
        </div>

        <div className="shrink-0 px-4 pb-2 flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-black tracking-tight">Biggs Phone</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Put phone away"
            className="min-h-[44px] px-3.5 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-[13px] font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" /> Pocket
          </button>
        </div>

        {/* App icons */}
        <div className="shrink-0 px-4 pb-3 grid grid-cols-3 gap-2" role="tablist" aria-label="Music apps">
          {APPS.map(({ id, label, bg, icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={app === id}
              onClick={() => pickApp(id)}
              className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                app === id ? 'bg-white/16 ring-2 ring-[#D8B15A]' : 'bg-white/6 hover:bg-white/10'
              }`}
            >
              <span className={`w-10 h-10 rounded-[12px] bg-gradient-to-br ${bg} flex items-center justify-center shadow`}>{icon}</span>
              <span className="text-[11px] font-bold leading-none">{label}</span>
            </button>
          ))}
        </div>

        {/* The app that's open. Only this one is mounted, so only it can play. */}
        <div className="flex-1 min-h-0 mx-3 mb-3 rounded-[22px] overflow-hidden bg-black/40 flex flex-col">
          {app === 'apple' && (
            <>
              <p className="shrink-0 px-3.5 py-2 text-[12px] font-semibold text-white/75">
                agentmdg007 on Apple Music — tap play on a song
              </p>
              <iframe
                title="Apple Music — agentmdg007"
                src={APPLE_MUSIC_EMBED}
                className="flex-1 min-h-0 w-full border-0 bg-white"
                allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
                loading="lazy"
              />
            </>
          )}

          {app === 'spotify' && (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 flex flex-col gap-2">
              <StationSlot className="rounded-2xl bg-[#0C3A3D] p-1.5" />
              {!station && (
                <p className="px-1 text-[12px] font-semibold text-white/75">Pick a station, then tap play on Spotify</p>
              )}
              {[
                { label: 'GTA Radio', stations: GTA_STATIONS },
                { label: 'More stations', stations: MORE_STATIONS },
              ].map((group) => (
                <div key={group.label} className="flex flex-col gap-2">
                  <p className="px-1 pt-1 text-[11px] font-black uppercase tracking-widest text-white/55">{group.label}</p>
                {group.stations.map((s) => {
                  const on = station?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        onTriggerHaptic?.(8);
                        playStation(s.id, 'house');
                      }}
                      className={`min-h-[52px] w-full rounded-2xl px-3 flex items-center gap-3 text-left cursor-pointer active:scale-[0.98] transition-transform ${
                        on ? 'bg-white/16 ring-2 ring-[#1ED760]' : 'bg-white/6 hover:bg-white/10'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-9 h-9 shrink-0 rounded-[10px] flex items-center justify-center text-[15px] font-black text-white"
                        style={{ background: s.color }}
                      >
                        {s.name.charAt(0)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-extrabold leading-tight">{s.name}</span>
                        <span className="block truncate text-[11.5px] font-semibold text-white/65">
                          {s.note}
                          {s.dial ? ` · ${s.dial}` : ''}
                        </span>
                      </span>
                      {on && <span className="shrink-0 text-[11px] font-extrabold text-[#1ED760]">{playing ? 'Playing' : 'On'}</span>}
                    </button>
                  );
                })}
                </div>
              ))}
            </div>
          )}

          {app === 'youtube' && (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col">
              {videoId ? (
                <div className="shrink-0 aspect-video w-full bg-black">
                  <iframe
                    key={videoId}
                    title="YouTube — Thewclubbiggs"
                    src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&modestbranding=1`}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              ) : (
                <p className="shrink-0 px-3.5 py-2.5 text-[12px] font-semibold text-white/75">
                  @thewclubbiggs on YouTube — tap a video to play it here
                </p>
              )}
              <div className="p-3 pt-1 flex flex-col gap-2">
                {wallVideos.length === 0 && (
                  <p className="px-1 py-4 text-center text-[13px] font-semibold text-white/65">
                    Videos couldn't load right now — try again in a bit
                  </p>
                )}
                {wallVideos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={videoId === v.id}
                    onClick={() => {
                      onTriggerHaptic?.(8);
                      setVideoId(v.id);
                    }}
                    className={`min-h-[56px] w-full rounded-2xl p-1.5 flex items-center gap-3 text-left cursor-pointer active:scale-[0.98] transition-transform ${
                      videoId === v.id ? 'bg-white/16 ring-2 ring-[#FF0033]' : 'bg-white/6 hover:bg-white/10'
                    }`}
                  >
                    <span className="relative w-[76px] h-[44px] shrink-0 overflow-hidden rounded-[10px] bg-black/60">
                      <img src={v.coverUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                      <span className="absolute inset-0 flex items-center justify-center">
                        <Play className="w-4 h-4 text-white fill-current drop-shadow" />
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-extrabold leading-tight">{v.title}</span>
                      <span className="block truncate text-[11.5px] font-semibold text-white/65">{v.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Home bar */}
        <div aria-hidden="true" className="shrink-0 pb-2 flex justify-center">
          <span className="w-32 h-[5px] rounded-full bg-white/35" />
        </div>
      </section>
    </div>
  );
};
