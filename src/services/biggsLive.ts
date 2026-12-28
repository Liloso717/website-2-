/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BIGGS_CHANNEL, type Cable99Channel } from './cable99';

/** What the server says is on his YouTube: the stream that's live now, or his last one to watch back */
export interface BiggsLiveStatus {
  live: boolean;
  videoId: string;
  title: string;
  /** How long the last one runs, in seconds. 0 while it's live */
  seconds: number;
  /** "Streamed 2 weeks ago" */
  when: string;
}

/** How often to ask whether he's gone live */
const EVERY_MS = 60_000;

const asChannel = ({ live, videoId, title, seconds, when }: BiggsLiveStatus): Cable99Channel => ({
  ...BIGGS_CHANNEL,
  yt: videoId,
  srcTitle: title,
  dur: live ? 0 : seconds > 10 ? seconds : BIGGS_CHANNEL.dur,
  live,
  note: live ? 'Live on YouTube now' : when ? `Replay, ${when.charAt(0).toLowerCase()}${when.slice(1)}` : 'Replay of his last stream',
});

/**
 * Hands over the raw live status now, and again whenever what's on his YouTube changes: he goes live, or he stops.
 * `onAnswer` (optional) comes after the first try, whether or not it worked. Returns a function that stops it.
 */
export function watchBiggsLiveStatus(
  onChange: (status: BiggsLiveStatus) => void,
  onAnswer?: () => void,
): () => void {
  let stopped = false;
  let timer = 0;
  let last = '';
  const ask = async () => {
    window.clearTimeout(timer);
    if (stopped) return;
    if (!document.hidden) {
      try {
        const res = await fetch('/api/youtube-live', { signal: AbortSignal.timeout(9000) });
        const data = (res.ok ? await res.json() : null) as Partial<BiggsLiveStatus> | null;
        if (stopped) return;
        if (data && typeof data.videoId === 'string' && /^[\w-]{11}$/.test(data.videoId)) {
          const now: BiggsLiveStatus = {
            live: data.live === true,
            videoId: data.videoId,
            title: typeof data.title === 'string' ? data.title : '',
            seconds: typeof data.seconds === 'number' ? data.seconds : 0,
            when: typeof data.when === 'string' ? data.when : '',
          };
          const key = `${now.live}|${now.videoId}|${now.seconds}|${now.title}`;
          if (key !== last) {
            last = key;
            onChange(now);
          }
        }
      } catch {
        // Whatever's on stays on
      }
      if (!stopped) onAnswer?.();
    }
    if (!stopped) timer = window.setTimeout(ask, EVERY_MS);
  };
  const onVisible = () => {
    if (!document.hidden) void ask();
  };
  document.addEventListener('visibilitychange', onVisible);
  void ask();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/**
 * Hands over his channel now, and again whenever what's on it changes: he goes live, or he stops. `onAnswer` comes after
 * the first try, whether or not it worked, so the TV knows not to wait any longer. Returns a function that stops it.
 */
export function watchBiggsLive(onChange: (channel: Cable99Channel) => void, onAnswer: () => void): () => void {
  return watchBiggsLiveStatus((status) => onChange(asChannel(status)), onAnswer);
}
