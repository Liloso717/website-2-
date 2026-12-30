/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Radio, X } from 'lucide-react';
import { watchBiggsLiveStatus, type BiggsLiveStatus } from '../services/biggsLive';

const dismissedKey = (videoId: string) => `biggs-live-dismissed:${videoId}`;

const wasDismissed = (videoId: string): boolean => {
  try {
    return window.sessionStorage.getItem(dismissedKey(videoId)) === '1';
  } catch {
    return false;
  }
};

/**
 * Site-wide "Biggs is LIVE" banner. Polls the same live status the house TVs use
 * (see services/biggsLive) and only appears while a stream is actually live.
 * Dismissing hides it for that stream for the rest of the session.
 */
export const BiggsLiveBanner: React.FC = () => {
  const [status, setStatus] = useState<BiggsLiveStatus | null>(null);
  const [dismissedVideoId, setDismissedVideoId] = useState<string | null>(null);

  useEffect(() => watchBiggsLiveStatus(setStatus), []);

  if (!status?.live || !status.videoId) return null;
  if (dismissedVideoId === status.videoId || wasDismissed(status.videoId)) return null;

  const title = status.title.trim();
  const watchUrl = `https://www.youtube.com/watch?v=${status.videoId}`;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(dismissedKey(status.videoId), '1');
    } catch {
      // Session storage unavailable; the in-memory dismissal below still applies.
    }
    setDismissedVideoId(status.videoId);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={title ? `Biggs is live now: ${title}` : 'Biggs is live now'}
      // Below the header, sponsor frame and hero Specs pill so it never
      // covers the sponsor slot (paid) or those controls on a 390px phone.
      className="fixed left-1/2 -translate-x-1/2 top-[calc(max(0.45rem,env(safe-area-inset-top))+158px)] sm:top-[156px] z-40 w-[min(94vw,580px)]"
    >
      <div className="flex items-center gap-2.5 rounded-2xl border border-red-400/40 bg-[#1A0505]/95 px-3.5 py-2.5 text-[#FAF7F0] shadow-[0_16px_38px_rgba(0,0,0,0.55)] backdrop-blur-md">
        <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
        </span>
        <span className="shrink-0 rounded-md bg-red-600 px-1.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-white">
          Live
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold sm:text-sm">
          Biggs is live{title ? `: ${title}` : ' now'}
        </span>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={title ? `Watch live on YouTube: ${title}` : 'Watch Biggs live on YouTube'}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-red-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          Watch live
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss live banner for this stream"
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
