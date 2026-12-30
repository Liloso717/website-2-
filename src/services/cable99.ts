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
  /** Someone has interacted with a TV (tapped it, opened the remote, picked a channel).
   *  Until then the TVs show the Advertise Here standby and no player boots or decodes. */
  engaged?: boolean;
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

/** House TV lineup: his own channels. */
export const FEATURED_CABLE99_CHANNEL_NUMBERS = [BIGGS_CHANNEL.ch, MIX_CHANNEL.ch] as const;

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
