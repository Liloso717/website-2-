import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Heart, MessageCircle, Repeat2 } from 'lucide-react';

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: HTMLElement) => void } };
  }
}

interface TweetItem {
  id: string;
  author: string;
  handle: string;
  text: string;
  createdAt: string;
  url: string;
  likes: string;
  replies: string;
  reposts: string;
  mediaUrl?: string;
  avatarUrl?: string;
}

interface TwitterFeedResponse {
  tweets?: TweetItem[];
}

const WIDGETS_SRC = 'https://platform.twitter.com/widgets.js';
const EMBED_TIMEOUT_MS = 8000;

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

function formatTweetDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

type FeedStatus = 'idle' | 'loading-posts' | 'posts' | 'loading-embed' | 'embed' | 'fallback';

interface TwitterFeedEmbedProps {
  handle: string;
  height?: number;
}

/**
 * X (Twitter) feed card. Loads only when it scrolls near the screen.
 * 1) Shows posts from the site's own /api/twitter-feed as native cards.
 * 2) If there are none, tries X's embedded timeline.
 * 3) If that doesn't render within a few seconds (logged-out limits, blockers),
 *    shows a clear "Open on X" card — never an empty black box.
 */
export const TwitterFeedEmbed: React.FC<TwitterFeedEmbedProps> = ({ handle, height = 520 }) => {
  const rootRef = useRef<HTMLElement>(null);
  const embedRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<FeedStatus>('idle');
  const [tweets, setTweets] = useState<TweetItem[]>([]);
  const profileUrl = `https://x.com/${handle}`;

  // Start when the card nears the screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el || status !== 'idle') return;
    const begin = () => setStatus('loading-posts');
    if (typeof IntersectionObserver === 'undefined') {
      begin();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          begin();
        }
      },
      { rootMargin: '300px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [status]);

  // Step 1: the site's own feed
  useEffect(() => {
    if (status !== 'loading-posts') return;
    let cancelled = false;
    fetch('/api/twitter-feed', { signal: AbortSignal.timeout?.(9000) })
      .then((res) => (res.ok ? (res.json() as Promise<TwitterFeedResponse>) : null))
      .then((data) => {
        if (cancelled) return;
        const list = (data?.tweets ?? []).filter((t) => t && t.id && t.text !== undefined);
        if (list.length > 0) {
          setTweets(list.slice(0, 8));
          setStatus('posts');
        } else {
          setStatus('loading-embed');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('loading-embed');
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  // Step 2: X's embedded timeline, with a render check
  useEffect(() => {
    if (status !== 'loading-embed') return;
    const el = embedRef.current;
    if (!el) return;
    let cancelled = false;
    let poll: number | undefined;

    const rendered = () => {
      const frame = el.querySelector('iframe');
      return Boolean(frame && frame.offsetHeight > 80);
    };

    const deadline = window.setTimeout(() => {
      if (poll) window.clearInterval(poll);
      if (!cancelled) setStatus(rendered() ? 'embed' : 'fallback');
    }, EMBED_TIMEOUT_MS);

    loadTwitterWidgets()
      .then(() => {
        if (cancelled) return;
        window.twttr?.widgets?.load(el);
        poll = window.setInterval(() => {
          if (rendered()) {
            window.clearInterval(poll);
            window.clearTimeout(deadline);
            if (!cancelled) setStatus('embed');
          }
        }, 400);
      })
      .catch(() => {
        window.clearTimeout(deadline);
        if (!cancelled) setStatus('fallback');
      });

    return () => {
      cancelled = true;
      window.clearTimeout(deadline);
      if (poll) window.clearInterval(poll);
    };
  }, [status]);

  const showEmbed = status === 'loading-embed' || status === 'embed';

  return (
    <section
      ref={rootRef}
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

      {(status === 'idle' || status === 'loading-posts') && (
        <div className="p-5 space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-white/[0.06] animate-pulse" />
          ))}
        </div>
      )}

      {status === 'posts' && (
        <ul className="divide-y divide-white/10 max-h-[560px] overflow-y-auto">
          {tweets.map((t) => (
            <li key={t.id}>
              <a
                href={t.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block px-4 sm:px-5 py-4 hover:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  {t.avatarUrl ? (
                    <img
                      src={t.avatarUrl}
                      alt=""
                      loading="lazy"
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-white/10 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{t.author}</div>
                    <div className="text-xs text-white/60 truncate">
                      {t.handle} · {formatTweetDate(t.createdAt)}
                    </div>
                  </div>
                </div>
                {t.text && (
                  <p className="text-[15px] leading-relaxed text-white/90 whitespace-pre-line break-words">
                    {t.text}
                  </p>
                )}
                {t.mediaUrl && (
                  <img
                    src={t.mediaUrl}
                    alt=""
                    loading="lazy"
                    className="mt-3 w-full max-h-80 object-cover rounded-xl border border-white/10"
                  />
                )}
                <div className="mt-3 flex items-center gap-5 text-xs text-white/60 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4" /> {t.replies}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Repeat2 className="w-4 h-4" /> {t.reposts}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="w-4 h-4" /> {t.likes}
                  </span>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}

      {showEmbed && (
        <div
          ref={embedRef}
          className="relative bg-black"
          style={{ minHeight: status === 'embed' ? undefined : 160 }}
        >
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
        </div>
      )}

      {status === 'fallback' && (
        <div className="p-5 sm:p-6 text-center space-y-3">
          <p className="text-[15px] text-white/85">See my latest posts on X.</p>
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-white text-black text-sm font-bold hover:bg-white/90 transition-colors"
          >
            Open @{handle} on X
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}
    </section>
  );
};

export default TwitterFeedEmbed;
