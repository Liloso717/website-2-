/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  Cloud,
  Crown,
  ListMusic,
  Megaphone,
  Moon,
  Music2,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Sun,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { CLUB_STATIONS, pauseStation, playStation, stopStation, useStation } from '../../services/stationPlayer';
import { fetchWallVideos, type WallVideo } from '../../services/villaMedia';
import type { VillaAd } from '../../room3d/adSpaces';
import type { VillaAudioControllerProps } from './VillaAudioDeck';
import { StationSlot } from '../music/StationPlayer';

export type VipPhoneApp =
  | 'home'
  | 'social'
  | 'spotify'
  | 'youtube'
  | 'soundcloud'
  | 'songs'
  | 'weather'
  | 'stats'
  | 'sponsors';

export interface VipPhoneData {
  /** "Nashville 5:42 PM · Rain · 58°" — real Nashville time + weather */
  skyLabel?: string;
  isDarkSky: boolean;
  level: number;
  tierId: string;
  xpPct: number;
  energy: number;
  maxEnergy: number;
  wins: number;
  fans: number;
  jobsDone: number;
  location: string;
  /** In the car the car deck owns audio — phone music apps stay quiet there */
  driving: boolean;
  audio?: VillaAudioControllerProps;
  wallVideos: WallVideo[];
  /** The paid sponsor on Biggs's phone, or null while the slot is open */
  sponsorAd: VillaAd | null;
  onBookSponsor?: () => void;
  onVisitSponsor?: (href: string) => void;
  onTriggerHaptic?: (ms?: number) => void;
}

const APP_TITLES: Record<Exclude<VipPhoneApp, 'home' | 'social'>, string> = {
  spotify: 'Spotify',
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  songs: 'Biggs Songs',
  weather: 'Nashville Weather',
  stats: 'Level & Wins',
  sponsors: 'Sponsors',
};

function nashvilleNow(): { time: string; date: string } {
  const now = new Date();
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    hour: 'numeric',
    minute: '2-digit',
  }).format(now);
  const date = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);
  return { time, date };
}

function parseSky(skyLabel?: string): { condition: string; temp: string } {
  const parts = (skyLabel ?? '').split('·').map((s) => s.trim()).filter(Boolean);
  return { condition: parts[1] ?? 'Nashville', temp: parts[2] ?? '' };
}

/**
 * Biggs's VIP phone screen: a red/gold home screen with Nashville
 * time/weather, level/energy/wins widgets and the sponsor slot, plus the
 * apps — Club Social (rendered by the overlay), Spotify stations, YouTube,
 * SoundCloud, all 314 Biggs songs, weather, stats and sponsors. Everything
 * plays in-house on tap; nothing autoplays.
 */
export const BiggsVipPhone: React.FC<{
  app: Exclude<VipPhoneApp, 'social'>;
  data: VipPhoneData;
  onOpenApp: (app: VipPhoneApp) => void;
}> = ({ app, data, onOpenApp }) => {
  const [clock, setClock] = useState(nashvilleNow);
  useEffect(() => {
    const id = window.setInterval(() => setClock(nashvilleNow()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const sky = parseSky(data.skyLabel);
  const hp = data.maxEnergy > 0 ? Math.round((data.energy / data.maxEnergy) * 100) : 100;
  const tap = (next: VipPhoneApp) => {
    data.onTriggerHaptic?.(8);
    onOpenApp(next);
  };

  if (app !== 'home') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-[#12060A] text-white">
        <div className="flex shrink-0 items-center gap-1 border-b border-[#D8B15A]/35 bg-gradient-to-r from-[#3D0A12] to-[#1A0509] px-1.5 py-1">
          <button
            type="button"
            onClick={() => tap('home')}
            aria-label="Back to phone home screen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#F4D482] active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h3 className="text-sm font-black tracking-wide">{APP_TITLES[app]}</h3>
          <span className="ml-auto pr-2 text-[10px] font-black tracking-[0.18em] text-[#F4D482]">VIP</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
          {app === 'spotify' && <SpotifyApp data={data} />}
          {app === 'youtube' && <YouTubeApp data={data} />}
          {app === 'soundcloud' && <SongsApp data={data} source="soundcloud" />}
          {app === 'songs' && <SongsApp data={data} source="all" />}
          {app === 'weather' && <WeatherApp data={data} clock={clock} sky={sky} />}
          {app === 'stats' && <StatsApp data={data} hp={hp} />}
          {app === 'sponsors' && <SponsorsApp data={data} />}
        </div>
      </div>
    );
  }

  const apps: { id: VipPhoneApp; label: string; bg: string; glyph: React.ReactNode; badge?: string }[] = [
    { id: 'social', label: 'Club Social', bg: 'from-[#B3122E] to-[#5E0716]', glyph: <span className="text-lg font-black text-[#F4D482]">W</span> },
    { id: 'spotify', label: 'Spotify', bg: 'from-[#1DB954] to-[#0E6B31]', glyph: <Music2 className="h-6 w-6 text-white" /> },
    { id: 'youtube', label: 'YouTube', bg: 'from-[#FF0033] to-[#8F0018]', glyph: <Play className="h-6 w-6 fill-current text-white" /> },
    { id: 'soundcloud', label: 'SoundCloud', bg: 'from-[#FF7700] to-[#B34A00]', glyph: <Cloud className="h-6 w-6 text-white" /> },
    { id: 'songs', label: 'Biggs Songs', bg: 'from-[#D8B15A] to-[#8A6414]', glyph: <ListMusic className="h-6 w-6 text-white" />, badge: '314' },
    { id: 'weather', label: 'Weather', bg: 'from-[#2C7FB8] to-[#14486E]', glyph: <Sun className="h-6 w-6 text-white" /> },
    { id: 'stats', label: 'Level & Wins', bg: 'from-[#7E22CE] to-[#3B0764]', glyph: <Trophy className="h-6 w-6 text-white" /> },
    { id: 'sponsors', label: 'Sponsors', bg: 'from-[#334155] to-[#0F172A]', glyph: <Megaphone className="h-6 w-6 text-[#F4D482]" /> },
  ];

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-y-auto overscroll-y-contain px-3.5 pb-3 pt-3 text-white"
      style={{
        background:
          'radial-gradient(circle at 50% -10%, rgba(216,177,90,0.4) 0%, rgba(94,7,22,0.55) 42%, #12060A 78%)',
      }}
    >
      {/* Lock/home clock + Nashville weather */}
      <button type="button" onClick={() => tap('weather')} className="text-center active:scale-[0.99] cursor-pointer" aria-label="Open Nashville weather">
        <span className="block text-[11px] font-bold text-white/85">{clock.date} · Nashville, TN</span>
        <span className="block text-[44px] font-black leading-none tracking-tight tabular-nums">{clock.time}</span>
        <span className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-[#F4D482]">
          {/rain|thunder/i.test(sky.condition) ? <Cloud className="h-4 w-4" /> : /cloud|fog|snow/i.test(sky.condition) ? <Cloud className="h-4 w-4" /> : data.isDarkSky ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          {sky.condition}{sky.temp ? ` · ${sky.temp}` : ''}
        </span>
      </button>

      {/* Level / energy / wins widget */}
      <button
        type="button"
        onClick={() => tap('stats')}
        aria-label="Open level, energy and wins"
        className="mt-3 w-full rounded-2xl border border-[#D8B15A]/45 bg-black/45 px-3 py-2.5 text-left backdrop-blur-[2px] active:scale-[0.99] cursor-pointer"
      >
        <span className="flex items-center gap-2 text-[11px] font-black tracking-wide">
          <Crown className="h-4 w-4 text-[#F4D482]" />
          MRBIGGS717O <span className="text-[#F4D482]">Lv{data.level}</span>
          <span className="ml-auto flex items-center gap-1 text-[#F4D482]">
            <Trophy className="h-3.5 w-3.5" /> {data.wins.toLocaleString()} wins
          </span>
        </span>
        <span className="mt-2 flex items-center gap-2">
          <Zap className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span className="relative h-[11px] flex-1 overflow-hidden rounded-[3px] border border-white/40 bg-black/60">
            <span className="block h-full bg-gradient-to-r from-rose-700 to-rose-500" style={{ width: `${Math.max(0, Math.min(100, hp))}%` }} />
          </span>
          <span className="text-[10px] font-extrabold tabular-nums">Energy {hp}/100</span>
        </span>
        <span className="mt-1 block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">
          {data.tierId}-List · {data.location}
        </span>
      </button>

      {/* Sponsor slot on the phone home screen */}
      <SponsorSlotCard data={data} onOpen={() => tap('sponsors')} />

      {/* App grid */}
      <div className="mt-4 grid grid-cols-4 gap-x-2 gap-y-3.5">
        {apps.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => tap(a.id)}
            className="group flex flex-col items-center gap-1 active:scale-95 transition-transform cursor-pointer"
          >
            <span className={`relative flex h-[52px] w-[52px] items-center justify-center rounded-[15px] bg-gradient-to-br ${a.bg} shadow-[0_6px_14px_rgba(0,0,0,0.45)] ring-1 ring-white/25 group-hover:brightness-110`}>
              {a.glyph}
              {a.badge && (
                <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#B3122E] px-1.5 py-px text-[9px] font-black text-white ring-2 ring-[#12060A]">
                  {a.badge}
                </span>
              )}
            </span>
            <span className="max-w-full truncate text-[10px] font-semibold text-white/90">{a.label}</span>
          </button>
        ))}
      </div>

      <p className="mt-auto pt-4 text-center text-[10px] font-bold tracking-[0.2em] text-[#F4D482]/80">
        THEWCLUBBIGGS® VIP
      </p>
    </div>
  );
};

/** The rentable sponsor card on the phone home screen: paid ad, or Advertise Here standby. */
const SponsorSlotCard: React.FC<{ data: VipPhoneData; onOpen: () => void }> = ({ data, onOpen }) => {
  const ad = data.sponsorAd;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={ad ? `Sponsored: ${ad.brandName}` : 'Advertise on Biggs VIP phone'}
      className="mt-2.5 w-full overflow-hidden rounded-2xl border border-[#D8B15A]/60 bg-black/50 text-left active:scale-[0.99] cursor-pointer"
    >
      {ad?.imageDataUrl ? (
        <img src={ad.imageDataUrl} alt={ad.brandName} className="h-[74px] w-full object-cover" draggable={false} />
      ) : null}
      <span className="flex items-center gap-2 px-3 py-2">
        <Megaphone className="h-4 w-4 shrink-0 text-[#F4D482]" />
        <span className="min-w-0">
          <span className="block truncate text-xs font-black">
            {ad ? ad.brandName : 'Advertise Here — on Biggs’s VIP phone'}
          </span>
          <span className="block truncate text-[10px] font-semibold text-white/70">
            {ad ? ad.tagline || 'Sponsored' : 'Sponsors can advertise right here · tap to book'}
          </span>
        </span>
        <span className="ml-auto shrink-0 rounded-full bg-[#D8B15A] px-2 py-0.5 text-[9px] font-black tracking-wide text-[#1A0509]">
          {ad ? 'SPONSORED' : 'OPEN'}
        </span>
      </span>
    </button>
  );
};

const DrivingNote: React.FC = () => (
  <p className="mx-3 mt-3 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-white/85">
    In the car the car radio owns the sound — phone music waits until Biggs is out.
  </p>
);

const SpotifyApp: React.FC<{ data: VipPhoneData }> = ({ data }) => {
  const { station, playing, starting } = useStation();
  return (
    <div className="px-3 py-3">
      <p className="text-xs font-semibold text-white/70">Biggs’s stations on Spotify — tap one to play it in the house.</p>
      {data.driving && <DrivingNote />}
      <div className="mt-3 flex flex-col gap-2">
        {CLUB_STATIONS.map((s) => {
          const on = station?.id === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              disabled={data.driving}
              onClick={() => {
                data.onTriggerHaptic?.(8);
                if (on && playing) pauseStation();
                else {
                  if (data.audio?.isPlaying) data.audio.onTogglePlay();
                  playStation(s.id, 'house');
                }
              }}
              className={`flex min-h-[52px] items-center gap-2.5 rounded-xl px-3 text-left active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-50 ${
                on ? 'bg-[#1DB954] text-black' : 'bg-white/10 text-white hover:bg-white/16'
              }`}
            >
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-extrabold leading-tight">{s.name}</span>
                <span className={`block truncate text-[11px] font-semibold ${on ? 'text-black/70' : 'text-white/65'}`}>{s.note} · {s.by}</span>
              </span>
              {on && starting ? (
                <span className="text-[10px] font-black">STARTING…</span>
              ) : on && playing ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current" />
              )}
            </button>
          );
        })}
      </div>
      {station && (
        <>
          <StationSlot className="mt-3 rounded-xl bg-black/50 p-1.5" />
          <button
            type="button"
            onClick={() => stopStation()}
            className="mt-2 min-h-[44px] w-full rounded-xl bg-white/10 text-xs font-extrabold active:scale-[0.99] cursor-pointer"
          >
            Turn station off
          </button>
        </>
      )}
    </div>
  );
};

const YouTubeApp: React.FC<{ data: VipPhoneData }> = ({ data }) => {
  const [videos, setVideos] = useState<WallVideo[]>(data.wallVideos);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let live = true;
    setLoading(true);
    void fetchWallVideos(12).then((v) => {
      if (!live) return;
      if (v.length > 0) setVideos(v);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, []);
  const playing = videos.find((v) => v.id === playingId) ?? null;
  return (
    <div className="px-3 py-3">
      <p className="flex items-center gap-2 text-xs font-semibold text-white/70">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FF0033]">
          <Play className="h-3.5 w-3.5 fill-current text-white" />
        </span>
        @Thewclubbiggs on YouTube — tap a video, it plays right here.
      </p>
      {data.driving && <DrivingNote />}
      {playing && !data.driving && (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/20 bg-black">
          <div className="aspect-video w-full">
            <iframe
              key={playing.id}
              title={playing.title}
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(playing.id)}?autoplay=1&rel=0`}
              className="h-full w-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
          <div className="flex items-center gap-2 px-2.5 py-2">
            <span className="min-w-0 flex-1 truncate text-xs font-extrabold">{playing.title}</span>
            <button
              type="button"
              onClick={() => setPlayingId(null)}
              className="min-h-[36px] shrink-0 rounded-lg bg-white/12 px-2.5 text-[11px] font-extrabold active:scale-95 cursor-pointer"
            >
              Stop
            </button>
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {videos.map((v) => (
          <button
            key={v.id}
            type="button"
            disabled={data.driving}
            onClick={() => {
              data.onTriggerHaptic?.(8);
              if (data.audio?.isPlaying) data.audio.onTogglePlay();
              pauseStation();
              setPlayingId(v.id);
            }}
            className="flex min-h-[56px] items-center gap-2.5 rounded-xl bg-white/10 px-2.5 text-left active:scale-[0.99] cursor-pointer disabled:opacity-50"
          >
            <span className="relative h-11 w-[72px] shrink-0 overflow-hidden rounded-lg bg-black">
              <img src={v.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" draggable={false} />
              <span className="absolute inset-0 flex items-center justify-center">
                <Play className="h-4 w-4 fill-current text-white drop-shadow" />
              </span>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-extrabold leading-tight">{v.title}</span>
              <span className="block text-[11px] font-semibold text-white/65">{v.note}</span>
            </span>
          </button>
        ))}
        {videos.length === 0 && (
          <p className="rounded-xl bg-white/8 px-3 py-3 text-xs font-semibold text-white/75">
            {loading ? 'Loading Biggs’s videos…' : 'Videos couldn’t load right now — close and reopen the phone to try again.'}
          </p>
        )}
      </div>
    </div>
  );
};

const SongsApp: React.FC<{ data: VipPhoneData; source: 'all' | 'soundcloud' }> = ({ data, source }) => {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(60);
  const audio = data.audio;
  const tracks = useMemo(() => {
    const all = (audio?.tracks ?? []).map((track, idx) => ({ track, idx }));
    return source === 'soundcloud' ? all.filter(({ track }) => track.source !== 'apple_music') : all;
  }, [audio?.tracks, source]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      ({ track }) =>
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        (track.album ?? '').toLowerCase().includes(q)
    );
  }, [tracks, query]);
  const total = tracks.length;
  const loading = total <= 1;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 pt-3">
        <p className="text-xs font-semibold text-white/70">
          {source === 'all'
            ? loading
              ? 'Loading Biggs’s songs…'
              : `All ${total} Biggs songs — SoundCloud + Apple Music, tap to play.`
            : loading
              ? 'Loading Biggs’s SoundCloud…'
              : `${total} songs on SoundCloud — tap to play.`}
        </p>
        {data.driving && <DrivingNote />}
        <label className="mt-2.5 flex min-h-[44px] items-center gap-2 rounded-xl bg-white/12 px-3">
          <Search className="h-4 w-4 shrink-0 text-white/60" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(60);
            }}
            placeholder="Search songs…"
            aria-label="Search Biggs songs"
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-white placeholder:text-white/45 focus:outline-none"
          />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 py-2.5">
        <div className="flex flex-col gap-1.5">
          {filtered.slice(0, shown).map(({ track, idx }) => {
            const current = audio?.currentTrackIndex === idx;
            return (
              <button
                key={`${track.id}-${idx}`}
                type="button"
                disabled={data.driving || !audio}
                onClick={() => {
                  data.onTriggerHaptic?.(8);
                  pauseStation();
                  if (current) audio?.onTogglePlay();
                  else audio?.onSelectTrack(idx);
                }}
                className={`flex min-h-[52px] items-center gap-2.5 rounded-xl px-2.5 text-left active:scale-[0.99] cursor-pointer disabled:opacity-50 ${
                  current ? 'bg-[#D8B15A] text-black' : 'bg-white/10 text-white'
                }`}
              >
                {track.artwork ? (
                  <img src={track.artwork} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-cover" draggable={false} />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-black/40">
                    <Music2 className="h-4 w-4" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-extrabold leading-tight">{track.title}</span>
                  <span className={`block truncate text-[11px] font-semibold ${current ? 'text-black/65' : 'text-white/60'}`}>
                    {track.artist}{track.album ? ` · ${track.album}` : ''} · {track.durationFormatted}
                  </span>
                </span>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black ${current ? 'bg-black/15' : 'bg-white/12 text-[#F4D482]'}`}>
                  {track.source === 'apple_music' ? 'APPLE' : 'SOUNDCLOUD'}
                </span>
                {current && audio?.isPlaying ? <Pause className="h-4 w-4 shrink-0 fill-current" /> : <Play className="h-4 w-4 shrink-0 fill-current" />}
              </button>
            );
          })}
          {filtered.length === 0 && !loading && (
            <p className="rounded-xl bg-white/8 px-3 py-3 text-xs font-semibold text-white/75">No songs match “{query}”.</p>
          )}
          {filtered.length > shown && (
            <button
              type="button"
              onClick={() => setShown((s) => s + 60)}
              className="min-h-[44px] rounded-xl bg-white/12 text-xs font-extrabold active:scale-[0.99] cursor-pointer"
            >
              Show more ({filtered.length - shown} more)
            </button>
          )}
        </div>
      </div>
      {audio && (
        <div className="shrink-0 border-t border-[#D8B15A]/35 bg-[#1A0509] px-3 py-2">
          <p className="truncate text-[11px] font-extrabold">
            {audio.trackTitle} <span className="font-semibold text-white/60">· {audio.trackArtist}</span>
          </p>
          <div className="mt-1.5 flex items-center justify-center gap-2">
            <button type="button" aria-label="Previous song" disabled={data.driving} onClick={() => { pauseStation(); audio.onPrevTrack(); }} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/12 active:scale-95 cursor-pointer disabled:opacity-50">
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button type="button" aria-label={audio.isPlaying ? 'Pause' : 'Play'} disabled={data.driving} onClick={() => { pauseStation(); audio.onTogglePlay(); }} className="flex min-h-[44px] min-w-[56px] items-center justify-center rounded-full bg-[#D8B15A] text-black active:scale-95 cursor-pointer disabled:opacity-50">
              {audio.isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
            </button>
            <button type="button" aria-label="Next song" disabled={data.driving} onClick={() => { pauseStation(); audio.onNextTrack(); }} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/12 active:scale-95 cursor-pointer disabled:opacity-50">
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const WeatherApp: React.FC<{
  data: VipPhoneData;
  clock: { time: string; date: string };
  sky: { condition: string; temp: string };
}> = ({ data, clock, sky }) => (
  <div className="px-4 py-5 text-center">
    <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/65">Nashville, TN</p>
    <div className="mt-3 flex justify-center text-[#F4D482]">
      {/rain|thunder/i.test(sky.condition) ? <Cloud className="h-16 w-16" /> : /cloud|fog|snow/i.test(sky.condition) ? <Cloud className="h-16 w-16" /> : data.isDarkSky ? <Moon className="h-16 w-16" /> : <Sun className="h-16 w-16" />}
    </div>
    <p className="mt-2 text-5xl font-black tabular-nums">{sky.temp || '—'}</p>
    <p className="mt-1 text-base font-extrabold">{sky.condition}</p>
    <p className="mt-1 text-sm font-semibold text-white/70">{clock.date} · {clock.time}</p>
    <p className="mx-auto mt-5 max-w-[260px] rounded-2xl border border-[#D8B15A]/40 bg-black/40 px-3.5 py-3 text-xs font-semibold leading-relaxed text-white/80">
      Real Nashville weather and time — the sky over Biggs’s house and the city follows this, sunrise to sunset, no toggles.
    </p>
  </div>
);

const StatsApp: React.FC<{ data: VipPhoneData; hp: number }> = ({ data, hp }) => (
  <div className="px-3.5 py-4">
    <div className="rounded-2xl border border-[#D8B15A]/50 bg-gradient-to-br from-[#3D0A12] to-black/60 px-4 py-4 text-center">
      <Crown className="mx-auto h-8 w-8 text-[#F4D482]" />
      <p className="mt-1.5 text-sm font-black tracking-wide">MRBIGGS717O</p>
      <p className="text-4xl font-black text-[#F4D482]">Level {data.level}</p>
      <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">{data.tierId}-List · {data.location}</p>
      <div className="mt-3 h-[8px] overflow-hidden rounded bg-black/70">
        <div className="h-full bg-gradient-to-r from-sky-600 to-cyan-400" style={{ width: `${Math.max(0, Math.min(100, data.xpPct))}%` }} />
      </div>
      <p className="mt-1 text-[10px] font-bold text-white/65">XP to next level · {Math.round(data.xpPct)}%</p>
    </div>
    <div className="mt-3 grid grid-cols-2 gap-2.5">
      <div className="rounded-2xl bg-white/10 px-3.5 py-3.5">
        <Zap className="h-5 w-5 text-rose-400" />
        <p className="mt-1 text-2xl font-black tabular-nums">{hp}<span className="text-sm text-white/60">/100</span></p>
        <p className="text-[11px] font-bold uppercase tracking-wide text-white/65">Energy</p>
        <div className="mt-2 h-[8px] overflow-hidden rounded bg-black/60">
          <div className="h-full bg-gradient-to-r from-rose-700 to-rose-500" style={{ width: `${Math.max(0, Math.min(100, hp))}%` }} />
        </div>
      </div>
      <div className="rounded-2xl bg-white/10 px-3.5 py-3.5">
        <Trophy className="h-5 w-5 text-[#F4D482]" />
        <p className="mt-1 text-2xl font-black tabular-nums">{data.wins.toLocaleString()}</p>
        <p className="text-[11px] font-bold uppercase tracking-wide text-white/65">Wins</p>
      </div>
      <div className="rounded-2xl bg-white/10 px-3.5 py-3.5">
        <Users className="h-5 w-5 text-sky-300" />
        <p className="mt-1 text-2xl font-black tabular-nums">{data.fans.toLocaleString()}</p>
        <p className="text-[11px] font-bold uppercase tracking-wide text-white/65">Fans</p>
      </div>
      <div className="rounded-2xl bg-white/10 px-3.5 py-3.5">
        <ListMusic className="h-5 w-5 text-emerald-300" />
        <p className="mt-1 text-2xl font-black tabular-nums">{data.jobsDone.toLocaleString()}</p>
        <p className="text-[11px] font-bold uppercase tracking-wide text-white/65">Jobs done</p>
      </div>
    </div>
  </div>
);

const SponsorsApp: React.FC<{ data: VipPhoneData }> = ({ data }) => {
  const ad = data.sponsorAd;
  let visitHost = '';
  try {
    visitHost = ad?.websiteUrl ? new URL(ad.websiteUrl).hostname.replace(/^www\./, '') : '';
  } catch {
    visitHost = '';
  }
  return (
    <div className="px-3.5 py-4">
      <p className="text-xs font-semibold leading-relaxed text-white/75">
        Sponsors can advertise on Biggs’s VIP phone — the home-screen slot every fan sees when he pulls his phone out.
      </p>
      <div className="mt-3">
        <SponsorSlotCard data={data} onOpen={() => {}} />
      </div>
      <p className="mt-3 text-xs font-bold text-white/70">
        Status: {ad ? `Taken by ${ad.brandName}` : 'Open — Advertise Here is showing'}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {[
          ['$500 Spotlight', 'One placement, up to 2 hours'],
          ['$1,500 Prime', 'Billboard + house TV + site frame, up to 2 hours'],
          ['$3,000 Takeover', 'Every spot incl. this phone, no competing ads, up to 2 hours'],
        ].map(([tier, note]) => (
          <div key={tier} className="rounded-xl bg-white/10 px-3.5 py-2.5">
            <p className="text-[13px] font-extrabold text-[#F4D482]">{tier}</p>
            <p className="text-[11px] font-semibold text-white/70">{note}</p>
          </div>
        ))}
      </div>
      {ad?.websiteUrl && data.onVisitSponsor && (
        <button
          type="button"
          onClick={() => data.onVisitSponsor?.(ad.websiteUrl!)}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white/12 px-4 text-sm font-extrabold active:scale-[0.99] cursor-pointer"
        >
          Visit {visitHost || 'sponsor'} <ArrowUpRight className="h-4 w-4" />
          <span className="text-[10px] font-semibold text-white/60">leaves the house</span>
        </button>
      )}
      {data.onBookSponsor && (
        <button
          type="button"
          onClick={data.onBookSponsor}
          className="mt-2.5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#D8B15A] px-4 text-sm font-black text-black active:scale-[0.99] cursor-pointer"
        >
          <Megaphone className="h-4 w-4" />
          {ad ? 'Book this phone slot next' : 'Advertise on Biggs’s phone'}
        </button>
      )}
    </div>
  );
};
