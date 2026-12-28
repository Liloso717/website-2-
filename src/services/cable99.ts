/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const CABLE99_URL = 'https://cable99.live/';
const CABLE99_CHANNELS_JS_URL = 'https://cable99.live/channels.js?v=6';

export interface Cable99Channel {
  ch: number;
  call: string;
  name: string;
  cat: string;
  year: number;
  decade: string;
  yt: string;
  dur: number;
  srcTitle: string;
  fallback?: string;
  /** On air right now, all day, from the broadcaster's own YouTube channel */
  live?: boolean;
  /** What a live channel shows, such as News or Music */
  topic?: string;
}

export interface ShopTvVisualState {
  powered: boolean;
  mode: 'cable99-channel' | 'wclub';
  channelNumber: number;
  callSign: string;
  title: string;
  category?: string;
  year?: number;
  ytId?: string;
  dur?: number;
  fallbackUrl?: string;
  muted?: boolean;
  live?: boolean;
}

function resolveFallbackUrl(raw?: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${CABLE99_URL}${trimmed.replace(/^\/+/, '')}`;
}

/** Featured house preset lineup from cable99.live in requested order. */
export const FEATURED_CABLE99_CHANNEL_NUMBERS = [2, 1, 6, 7, 9, 11, 21, 24, 25, 67] as const;

/** The name live channels are listed under */
export const LIVE_TV = 'Live TV';

const onAir = (ch: number, call: string, name: string, topic: string, yt: string): Cable99Channel => ({
  ch,
  call,
  name,
  cat: LIVE_TV,
  topic,
  year: 0,
  decade: '',
  yt,
  dur: 0,
  srcTitle: name,
  live: true,
});

/**
 * Live all day, each from its owner's official YouTube channel, which YouTube lets other sites show in its player.
 * A stream gets a new id when its owner restarts it, so the server looks up the current ones (/api/live-tv).
 * These are the ones that were on when the list was made. Keep the numbers in step with LIVE_STREAMS in server.ts.
 */
export const LIVE_TV_CHANNELS: Cable99Channel[] = [
  onAir(201, 'TALK', 'talkSPORT', 'Sports', 'uLWEssCrXYc'),
  onAir(202, 'LOFI', 'Lofi Girl: Hip Hop Radio', 'Music', 'rFZHOHl-L8A'),
  onAir(203, 'JAZZ', 'Lofi Girl: Jazz Radio', 'Music', 'E2vONfzoyRI'),
  onAir(204, 'NASA', 'NASA: Space Station', 'Space', '-7rurBIgjgw'),
  onAir(205, 'SEN', 'Sen: Earth from Space', 'Space', 'fO9e9jnhYK8'),
  onAir(206, 'REEF', 'Explore: Tropical Reef', 'Nature', 'DHUnz4dyb54'),
  onAir(207, 'CATS', 'Explore: Kitten Rescue', 'Nature', 'OOT6YlOYgaU'),
  onAir(208, 'ABC', 'ABC News Live', 'News', 'KQhNZQ_Uag8'),
  onAir(209, 'FOX', 'LiveNOW from FOX', 'News', 'C96oohpWBGw'),
  onAir(210, 'SKY', 'Sky News', 'News', '53SxFKpbKDE'),
  onAir(211, 'AJE', 'Al Jazeera English', 'News', 'gCNeDWCI0vo'),
  onAir(212, 'F24', 'FRANCE 24 English', 'News', 'HvZt-nh9sGg'),
  onAir(213, 'YFIN', 'Yahoo Finance', 'Money', 'KQp-e_XQnDE'),
];

/** The live channels, with today's stream ids where the server could find them */
async function loadLiveTv(): Promise<Cable99Channel[]> {
  try {
    const res = await fetch('/api/live-tv');
    const ids = res.ok ? ((await res.json()) as { ids?: Record<string, unknown> }).ids : undefined;
    return LIVE_TV_CHANNELS.map((channel) => {
      const id = ids?.[channel.ch];
      return typeof id === 'string' && /^[\w-]{11}$/.test(id) ? { ...channel, yt: id } : channel;
    });
  } catch {
    return LIVE_TV_CHANNELS;
  }
}

/** Curated instant lineup from cable99.live so the TV and remote respond immediately before the full 100-channel guide finishes loading. */
export const FALLBACK_CABLE99_CHANNELS: Cable99Channel[] = [
  {
    ch: 1,
    call: 'NICK',
    name: "SpongeBob Classic '99",
    cat: 'Cartoons',
    year: 1999,
    decade: '1990s',
    yt: '8B8jplhrlso',
    dur: 13843,
    srcTitle: "SpongeBob's Classic Episode Marathon (1999)",
    fallback: 'https://cable99.live/clips/spongebob.mp4',
  },
  {
    ch: 2,
    call: 'TOON',
    name: "Dragon Ball Z '99",
    cat: 'Anime',
    year: 1999,
    decade: '1990s',
    yt: 'xdxw06hGAso',
    dur: 61,
    srcTitle: 'Toonami - Dragon Ball Z 1999 Promo',
    fallback: 'https://cable99.live/clips/dbz.mp4',
  },
  {
    ch: 3,
    call: 'MTRX',
    name: 'The Matrix (1999)',
    cat: 'Movies',
    year: 1999,
    decade: '1990s',
    yt: 'vKQi3bBA1y8',
    dur: 140,
    srcTitle: 'The Matrix (1999) Official Theatrical Trailer',
    fallback: 'https://cable99.live/clips/matrix.mp4',
  },
  {
    ch: 4,
    call: 'KWB',
    name: "Kids' WB 2001",
    cat: 'Cartoons',
    year: 2001,
    decade: '2000s',
    yt: 'nNSmd06AJFk',
    dur: 5537,
    srcTitle: 'KASW WB 61: 2001 Commercial Break',
  },
  {
    ch: 5,
    call: 'JETX',
    name: "Jetix / Fox Kids '04",
    cat: 'Cartoons',
    year: 2004,
    decade: '2000s',
    yt: 'fe-0Hxvzozc',
    dur: 3310,
    srcTitle: 'Jetix on ABC Family Commercial Breaks (July 2004)',
  },
  {
    ch: 6,
    call: 'DSNY',
    name: "Disney Channel '98",
    cat: 'Cartoons',
    year: 1998,
    decade: '1990s',
    yt: 'p1GMnczOjjc',
    dur: 91,
    srcTitle: 'Zoog Disney (1998) Bumpers - Disney Channel',
  },
  {
    ch: 7,
    call: 'BOOM',
    name: 'Tom & Jerry Classics',
    cat: 'Cartoons',
    year: 1995,
    decade: '1990s',
    yt: 'pEl3-0GHyoQ',
    dur: 3169,
    srcTitle: 'Tom and Jerry Classic Cartoon Compilation',
  },
  {
    ch: 8,
    call: 'NKTN',
    name: 'Nicktoons 2002',
    cat: 'Cartoons',
    year: 2002,
    decade: '2000s',
    yt: 'kL_pL9GHlQc',
    dur: 905,
    srcTitle: 'Nickelodeon 2002 Commercials',
  },
  {
    ch: 9,
    call: 'FOX',
    name: 'The Simpsons 90s Vault',
    cat: 'Cartoons',
    year: 1996,
    decade: '1990s',
    yt: 'Qh9u5VZBKXo',
    dur: 519,
    srcTitle: 'Every Simpsons Couch Gag (Season 1-10)',
  },
  {
    ch: 10,
    call: 'CN04',
    name: "Cartoon Network City '04",
    cat: 'Cartoons',
    year: 2004,
    decade: '2000s',
    yt: 'pbbYs-Ki1x8',
    dur: 3035,
    srcTitle: 'Cartoon Network City - Bumpers Compilation (HQ)',
  },
  {
    ch: 11,
    call: 'NICK',
    name: "Nickelodeon '96",
    cat: 'Cartoons',
    year: 1996,
    decade: '1990s',
    yt: 'wVu_udKTlNI',
    dur: 726,
    srcTitle: 'Nick Menus 96-98 V6',
  },
  {
    ch: 12,
    call: 'TN99',
    name: "Toonami '99 Vault",
    cat: 'Anime',
    year: 1999,
    decade: '1990s',
    yt: '4Yi07doy70k',
    dur: 603,
    srcTitle: 'Toonami Moltar Promos & Bumpers (April 1999)',
  },
  {
    ch: 13,
    call: 'ASAC',
    name: "Adult Swim Action '03",
    cat: 'Anime',
    year: 2003,
    decade: '2000s',
    yt: 'DnzcJypc2GU',
    dur: 295,
    srcTitle: 'Old School Adult Swim Action 2002-2003',
  },
  {
    ch: 14,
    call: 'OVA9',
    name: '90s Anime VHS Trailers',
    cat: 'Anime',
    year: 1995,
    decade: '1990s',
    yt: 'gypRfMb3_PM',
    dur: 122,
    srcTitle: 'Manga Entertainment VHS',
  },
  {
    ch: 15,
    call: 'CBBP',
    name: "Cowboy Bebop '98",
    cat: 'Anime',
    year: 1998,
    decade: '1990s',
    yt: 'EL-D9LrFJd4',
    dur: 90,
    srcTitle: 'Cowboy Bebop - Opening Tank! (1998)',
    fallback: 'https://cable99.live/clips/bebop.mp4',
  },
  {
    ch: 21,
    call: 'MTV4',
    name: "MTV '94 Broadcast",
    cat: 'Music',
    year: 1994,
    decade: '1990s',
    yt: '7FuEdmkbeN4',
    dur: 2995,
    srcTitle: 'MTV Dreamtime - July 18, 1994 Music Videos with Commercials',
  },
  {
    ch: 24,
    call: 'VH1',
    name: "VH1 Classics '98",
    cat: 'Music',
    year: 1998,
    decade: '1990s',
    yt: 'FR4q1pSIh2M',
    dur: 1107,
    srcTitle: 'VH1 POP UP VIDEO: METAL MANIA 1998 - UPCONVERT',
  },
  {
    ch: 25,
    call: 'YMTV',
    name: '90s Hip-Hop TV',
    cat: 'Music',
    year: 1995,
    decade: '1990s',
    yt: 'ayTS0w1__FU',
    dur: 1766,
    srcTitle: 'YO! MTV RAPS 1990',
  },
  {
    ch: 67,
    call: 'STCM',
    name: '90s Sitcom Network Promos',
    cat: 'Movies',
    year: 1997,
    decade: '1990s',
    yt: 'CSB13OraIfY',
    dur: 3817,
    srcTitle: 'Over One Hour of 1990s NBC Commercials!',
  },
  ...LIVE_TV_CHANNELS,
];

export const DEFAULT_SHOP_TV_STATE: ShopTvVisualState = {
  powered: true,
  mode: 'cable99-channel',
  channelNumber: 1,
  callSign: 'NICK',
  title: "SpongeBob Classic '99",
  category: 'Cartoons',
  year: 1999,
  ytId: '8B8jplhrlso',
  dur: 13843,
  fallbackUrl: 'https://cable99.live/clips/spongebob.mp4',
  // Quiet until someone opens the TV or taps its speaker
  muted: true,
};

let cachedChannels: Cable99Channel[] | null = null;
let inflightPromise: Promise<Cable99Channel[]> | null = null;

function parseChannelsScript(source: string): Cable99Channel[] {
  const start = source.indexOf('[');
  const end = source.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  const parsed = JSON.parse(source.slice(start, end + 1));
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (item): item is Cable99Channel =>
        Boolean(item) &&
        typeof item.ch === 'number' &&
        typeof item.name === 'string' &&
        typeof item.yt === 'string' &&
        item.yt.length > 0
    )
    .map((item) => ({
      ch: item.ch,
      call: typeof item.call === 'string' ? item.call : `CH${String(item.ch).padStart(2, '0')}`,
      name: item.name,
      cat: typeof item.cat === 'string' ? item.cat : 'Broadcast',
      year: typeof item.year === 'number' ? item.year : 2000,
      decade: typeof item.decade === 'string' ? item.decade : '2000s',
      yt: item.yt,
      dur: typeof item.dur === 'number' && item.dur > 10 ? item.dur : 600,
      srcTitle: typeof item.srcTitle === 'string' ? item.srcTitle : item.name,
      fallback: resolveFallbackUrl((item as { fallback?: unknown }).fallback),
    }))
    .sort((a, b) => a.ch - b.ch);
}

/** Loads the live 100-channel lineup directly from cable99.live (with instant fallback if offline). */
export async function loadCable99Channels(): Promise<Cable99Channel[]> {
  if (cachedChannels && cachedChannels.length > 0) return cachedChannels;
  if (inflightPromise) return inflightPromise;
  const lineup = fetch(CABLE99_CHANNELS_JS_URL, { mode: 'cors' })
    .then((res) => (res.ok ? res.text() : ''))
    .then((text) => (text ? parseChannelsScript(text) : []))
    .catch((): Cable99Channel[] => []);
  inflightPromise = Promise.all([lineup, loadLiveTv()])
    .then(([list, live]) => {
      if (list.length >= 10) {
        const byCh = new Map<number, Cable99Channel>();
        for (const fallbackCh of FALLBACK_CABLE99_CHANNELS) byCh.set(fallbackCh.ch, fallbackCh);
        for (const remoteCh of list) byCh.set(remoteCh.ch, remoteCh);
        for (const liveCh of live) byCh.set(liveCh.ch, liveCh);
        cachedChannels = Array.from(byCh.values()).sort((a, b) => a.ch - b.ch);
      } else {
        cachedChannels = [...FALLBACK_CABLE99_CHANNELS.filter((c) => !c.live), ...live];
      }
      return cachedChannels;
    })
    .catch(() => {
      cachedChannels = FALLBACK_CABLE99_CHANNELS;
      return cachedChannels;
    })
    .finally(() => {
      inflightPromise = null;
    });
  return inflightPromise;
}

export function formatChannelNumber(num: number): string {
  return String(Math.max(0, Math.min(999, Math.trunc(num)))).padStart(3, '0');
}

/** Syncs a channel to Cable 99's continuous broadcast clock so zapping drops mid-show like real TV. */
export function getCable99LiveOffset(ch: Pick<Cable99Channel, 'ch' | 'dur'>): number {
  const dur = Math.max(60, Number(ch.dur) || 300);
  if (dur <= 90) return 0;
  const win = Math.max(30, dur - 35);
  return (Math.floor(Date.now() / 1000) + ch.ch * 173) % win;
}

export function getCable99ProgramProgress(ch: Pick<Cable99Channel, 'ch' | 'dur'>): number {
  const dur = Math.max(60, Number(ch.dur) || 300);
  const offset = getCable99LiveOffset(ch);
  return Math.max(0.03, Math.min(0.98, offset / dur));
}

export function formatBroadcastDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function getCable99ThumbUrl(ytId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg`;
}
