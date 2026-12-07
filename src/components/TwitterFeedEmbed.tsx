import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: HTMLElement) => void } };
  }
}

const WIDGETS_SRC = 'https://platform.twitter.com/widgets.js';

/** Load X's widget script once, only when needed. */
function loadTwitterWidgets(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.twttr?.widgets) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${WIDGETS_SRC}"]`);
  return new Promise((resolve, reject) => {
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('X widgets failed to load')), { once: true });
    if (!existing) {
      script.src = WIDGETS_SRC;
      script.async = true;
      script.charset = 'utf-8';
      document.body.appendChild(script);
    }
  });
}

interface TwitterFeedEmbedProps {
  handle: string;
  height?: number;
}

/**
 * Embedded X (Twitter) timeline. The X script loads only when the card scrolls
 * near the screen, and a plain "Open on X" link is always shown in case X
 * blocks the embed (privacy blockers, logged-out limits).
 */
export const TwitterFeedEmbed: React.FC<TwitterFeedEmbedProps> = ({ handle, height = 520 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const profileUrl = `https://x.com/${handle}`;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || status !== 'idle') return;

    const start = () => {
      setStatus('loading');
      loadTwitterWidgets()
        .then(() => {
          window.twttr?.widgets?.load(el);
          setStatus('ready');
        })
        .catch(() => setStatus('failed'));
    };

    if (typeof IntersectionObserver === 'undefined') {
      start();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: '300px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [status]);

  return (
    <section
      aria-label={`@${handle} on X`}
      className="rounded-2xl border border-white/15 bg-[#0B0B0D] overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
    >
      <div className="h-14 px-4 sm:px-5 flex items-center justify-between gap-3 border-b border-white/10 bg-black">
        <div className="inline-flex items-center gap-2.5 text-white min-w-0">
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-md bg-white text-black font-black text-sm flex items-center justify-center shrink-0"
          >
            𝕏
          </span>
          <span className="text-sm font-bold truncate">Latest on X · @{handle}</span>
        </div>
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 px-3.5 rounded-full bg-white text-black text-xs font-bold inline-flex items-center gap-1.5 shrink-0 hover:bg-white/90 transition-colors"
        >
          <span>Follow</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div ref={containerRef} className="relative bg-black" style={{ minHeight: status === 'failed' ? undefined : height }}>
        {status !== 'failed' && (
          <a
            className="twitter-timeline"
            data-theme="dark"
            data-height={height}
            data-dnt="true"
            data-chrome="noheader nofooter transparent"
            href={`https://twitter.com/${handle}?ref_src=twsrc%5Etfw`}
          >
            <span className="block p-5 text-sm text-white/70">Loading posts from @{handle}…</span>
          </a>
        )}
        {status === 'failed' && (
          <div className="p-5 text-sm text-white/75 space-y-3">
            <p>Posts couldn&apos;t load here. See them on X instead.</p>
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white text-black text-sm font-bold"
            >
              Open @{handle} on X
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
};

export default TwitterFeedEmbed;
