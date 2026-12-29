/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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
  /** A YouTube playlist instead of one video: latest first, one after another. `yt` is just the picture for it */
  ytList?: string;
  /** A hand-picked run of official music videos, one after another. `yt` is the first of them */
  ytQueue?: string[];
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

/**
 * Sports highlights, straight from the leagues' own YouTube channels. Each one is that channel's
 * long-form uploads playlist (UULF…), so the newest highlights are always first and it never goes
 * stale. Official channels: NBA (UCWJ2lWNubArHWmf3FIHbfcQ), WNBA (UCO9a_ryN_l7DIDS-VIt-zmw),
 * NFL (UCDVYQ4Zhbm3S2dlz7P1GBDg), ESPN College Football (UCzRWWsFjqHk1an4OnVPsl9g).
 */
export const HIGHLIGHTS_CHANNELS: Cable99Channel[] = [
  {
    ch: 801,
    call: 'NBA',
    name: 'NBA Highlights',
    cat: 'Sports',
    year: BIGGS_CHANNEL.year,
    decade: '2020s',
    yt: 'Rmol06OZu10',
    ytList: 'UULFWJ2lWNubArHWmf3FIHbfcQ',
    dur: 600,
    srcTitle: 'Latest from the official NBA channel',
    note: 'Latest official NBA highlights',
  },
  {
    ch: 802,
    call: 'WNBA',
    name: 'WNBA Highlights',
    cat: 'Sports',
    year: BIGGS_CHANNEL.year,
    decade: '2020s',
    yt: 'tP5VERXCMwk',
    ytList: 'UULFO9a_ryN_l7DIDS-VIt-zmw',
    dur: 600,
    srcTitle: 'Latest from the official WNBA channel',
    note: 'Latest official WNBA highlights',
  },
  {
    ch: 803,
    call: 'NFL',
    name: 'NFL Highlights',
    cat: 'Sports',
    year: BIGGS_CHANNEL.year,
    decade: '2020s',
    yt: 'PcIhkFSZA_k',
    ytList: 'UULFDVYQ4Zhbm3S2dlz7P1GBDg',
    dur: 600,
    srcTitle: 'Latest from the official NFL channel',
    note: 'Latest official NFL highlights',
  },
  {
    ch: 804,
    call: 'CFB',
    name: 'College Football Highlights',
    cat: 'Sports',
    year: BIGGS_CHANNEL.year,
    decade: '2020s',
    yt: 'trQ9NGNVIhg',
    ytList: 'UULFzRWWsFjqHk1an4OnVPsl9g',
    dur: 600,
    srcTitle: 'Latest from ESPN College Football',
    note: 'Latest ESPN college football highlights',
  },
];

/**
 * BET music videos by era. BET's own YouTube channel (@betnetworks, UCcVqCJ_9owb1zM43vqswMNQ) runs
 * shows and interviews, not era music-video playlists, so each era is curated BET-style from the
 * artists' official music videos: hip hop and R&B, one after another, looping.
 */
export const BET_CHANNELS: Cable99Channel[] = [
  {
    ch: 811,
    call: 'BET',
    name: "BET '90s Hip Hop & R&B",
    cat: 'Music',
    year: 1995,
    decade: '1990s',
    yt: '1plPyJdXKIY',
    ytQueue: [
      '1plPyJdXKIY', // Warren G ft. Nate Dogg — Regulate
      'eXvBjCO19QY', // 2Pac ft. Talent — Changes
      '8WEtxJ4-sh4', // TLC — Waterfalls
      '_JZom_gVfuw', // The Notorious B.I.G. — Juicy
      'zDKO6XYXioc', // Boyz II Men — End Of The Road
      '_CL6n0FJZpk', // Dr. Dre ft. Snoop Dogg — Nuthin' but a 'G' Thang
      'qq09UkPRdFY', // Mariah Carey — Fantasy
      'sQgd6MccwZc', // Destiny's Child — Say My Name
    ],
    dur: 600,
    srcTitle: "'90s hip hop & R&B music videos",
    note: "'90s hip hop & R&B videos",
  },
  {
    ch: 812,
    call: 'BET',
    name: 'BET Y2K Hip Hop & R&B',
    cat: 'Music',
    year: 2004,
    decade: '2000s',
    yt: 'PWgvGjAhvIw',
    ytQueue: [
      'PWgvGjAhvIw', // Outkast — Hey Ya!
      'ViwtNLUqkMY', // Beyoncé ft. Jay-Z — Crazy In Love
      'GxBSyx85Kp8', // Usher ft. Lil Jon, Ludacris — Yeah!
      'Urdlvw0SSEc', // Alicia Keys — Fallin'
      'GeZZr_p6vB8', // Nelly — Hot In Herre
      'UODX_pYpVxk', // Missy Elliott — Work It
      '5qm8PH4xAss', // 50 Cent — In Da Club
      'niqrrmev4mA', // Mary J. Blige — Family Affair
    ],
    dur: 600,
    srcTitle: 'Y2K hip hop & R&B music videos',
    note: 'Y2K hip hop & R&B videos',
  },
  {
    ch: 813,
    call: 'BET',
    name: 'BET 2010s Hip Hop & R&B',
    cat: 'Music',
    year: 2016,
    decade: '2010s',
    yt: 'uxpDa-c-4Mc',
    ytQueue: [
      'uxpDa-c-4Mc', // Drake — Hotline Bling
      'WDZJPJV__bQ', // Beyoncé — Formation
      'tvTRZJ-4EyI', // Kendrick Lamar — HUMBLE.
      'HL1UzIK-flA', // Rihanna ft. Drake — Work
      'VYOjWnS4cMY', // Childish Gambino — This Is America
      'PEGccV-NOm8', // Cardi B — Bodak Yellow
      '34Na4j8AVgA', // The Weeknd ft. Daft Punk — Starboy
      'PMivT7MJ41M', // Bruno Mars — That's What I Like
    ],
    dur: 600,
    srcTitle: '2010s hip hop & R&B music videos',
    note: '2010s hip hop & R&B videos',
  },
];

/** House TV lineup: his own channels first, then Sports highlights and BET eras. */
export const FEATURED_CABLE99_CHANNEL_NUMBERS = [
  BIGGS_CHANNEL.ch,
  MIX_CHANNEL.ch,
  ...HIGHLIGHTS_CHANNELS.map((c) => c.ch),
  ...BET_CHANNELS.map((c) => c.ch),
] as const;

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

export function formatChannelNumber(num: number): string {
  return String(Math.max(0, Math.min(999, Math.trunc(num)))).padStart(3, '0');
}

/** Syncs a channel to a continuous broadcast clock so zapping drops mid-show like real TV. */
export function getCable99LiveOffset(
  ch: Pick<Cable99Channel, 'ch' | 'dur' | 'live' | 'mix' | 'ytList' | 'ytQueue'>
): number {
  if (ch.live || ch.mix || ch.ytList || ch.ytQueue) return 0;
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
