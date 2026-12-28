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
  /** It's his own channel, and what's on it */
  own?: boolean;
  note?: string;
  /** Going out right now, so there's nowhere to skip to */
  live?: boolean;
  /** One of many, picked at random, with another after it. Each starts from the top */
  mix?: boolean;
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
  own?: boolean;
  note?: string;
  live?: boolean;
  mix?: boolean;
}

function resolveFallbackUrl(raw?: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${CABLE99_URL}${trimmed.replace(/^\/+/, '')}`;
}

/**
 * His own channel, on every TV in the house: his YouTube live while he's streaming, and his last stream the rest of the
 * time. This is what's on it until the site has looked (see biggsLive.ts).
 */
export const BIGGS_CHANNEL: Cable99Channel = {
  ch: 717,
  call: 'BIGGS',
  name: 'Mrbiggs717o Live',
  cat: 'Mrbiggs717o',
  year: new Date().getFullYear(),
  decade: '2020s',
  yt: '9scZBCVcPs8',
  dur: 13146,
  srcTitle: 'Live with Restream, December 12',
  own: true,
  note: 'Replay of his last stream',
};

/** His videos and Shorts, one after another in any order. What's on it is picked as it goes (see biggsMix.ts). */
export const MIX_CHANNEL: Cable99Channel = {
  ch: 718,
  call: 'BIGGS',
  name: 'Mrbiggs717o Videos & Shorts',
  cat: 'Mrbiggs717o',
  year: BIGGS_CHANNEL.year,
  decade: '2020s',
  yt: '5cTlTC1-wsk',
  dur: 60,
  srcTitle: '',
  own: true,
  mix: true,
  note: 'His videos and Shorts, shuffled',
};

/** Featured house preset lineup, his own first and then from cable99.live in requested order. */
export const FEATURED_CABLE99_CHANNEL_NUMBERS = [BIGGS_CHANNEL.ch, MIX_CHANNEL.ch, 2, 1, 6, 7, 9, 11, 21, 24, 25, 67] as const;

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
];

export const DEFAULT_SHOP_TV_STATE: ShopTvVisualState = {
  powered: true,
  mode: 'cable99-channel',
  channelNumber: BIGGS_CHANNEL.ch,
  callSign: BIGGS_CHANNEL.call,
  title: BIGGS_CHANNEL.name,
  category: BIGGS_CHANNEL.cat,
  year: BIGGS_CHANNEL.year,
  ytId: BIGGS_CHANNEL.yt,
  dur: BIGGS_CHANNEL.dur,
  own: true,
  note: BIGGS_CHANNEL.note,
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
  inflightPromise = fetch(CABLE99_CHANNELS_JS_URL, { mode: 'cors' })
    .then((res) => (res.ok ? res.text() : ''))
    .then((text) => {
      const list = text ? parseChannelsScript(text) : [];
      if (list.length >= 10) {
        const byCh = new Map<number, Cable99Channel>();
        for (const fallbackCh of FALLBACK_CABLE99_CHANNELS) byCh.set(fallbackCh.ch, fallbackCh);
        for (const remoteCh of list) byCh.set(remoteCh.ch, remoteCh);
        cachedChannels = Array.from(byCh.values()).sort((a, b) => a.ch - b.ch);
      } else {
        cachedChannels = FALLBACK_CABLE99_CHANNELS;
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
export function getCable99LiveOffset(ch: Pick<Cable99Channel, 'ch' | 'dur' | 'live' | 'mix'>): number {
  if (ch.live || ch.mix) return 0;
  const dur = Math.max(60, Number(ch.dur) || 300);
  if (dur <= 90) return 0;
  const win = Math.max(30, dur - 35);
  return (Math.floor(Date.now() / 1000) + ch.ch * 173) % win;
}

export function getCable99ProgramProgress(ch: Pick<Cable99Channel, 'ch' | 'dur' | 'live'>): number {
  if (ch.live) return 1;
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
