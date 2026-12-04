import type { MouseEvent } from 'react';
import {
  Copy,
  Check,
  Disc3,
  Mail,
  ArrowUpRight,
  Link2,
  MessageSquarePlus,
  Music,
} from 'lucide-react';
import { BIZ_CONTACT } from '../../services/community';

export interface SiteFooterProps {
  copiedKey: string | null;
  copyEmail: (e?: MouseEvent) => void;
  openFeedbackVotesBoard: () => void;
  triggerHaptic: (pattern?: number | number[], minIntervalMs?: number) => void;
}

export function SiteFooter({
  copiedKey,
  copyEmail,
  openFeedbackVotesBoard,
  triggerHaptic,
}: SiteFooterProps) {
  return (
    <footer
      data-no-scrub
      className="perf-content-auto relative z-10 w-full border-t border-white/10 bg-[#0D0A08]/98 text-white px-5 sm:px-10 pt-12 pb-10"
    >
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-start justify-between gap-8">
        <div className="space-y-4 min-w-0">
          {/* Brand Identity */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full overflow-hidden border border-[#E5C158]/50 shrink-0">
              <img
                src="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg"
                alt="Thewclubbiggs Official Logo"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div
                className="text-base sm:text-lg font-semibold text-white leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {BIZ_CONTACT.legalName}
              </div>
              <div className="text-[11px] text-white/55">
                Thewclubbiggs® · Nashville, TN
              </div>
            </div>
          </div>

          <p className="text-xs text-white/60 max-w-md leading-relaxed">
            Bookings, music features, guest speaking, acting roles, commercials, billboards, and licensing.
          </p>

          <div className="inline-flex items-start gap-2 rounded-xl border border-[#F7DF94]/25 bg-[#F7DF94]/[0.06] px-3 py-2 max-w-md">
            <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#F7DF94] shrink-0 mt-0.5">
              Demo / Concept
            </span>
            <span className="text-[11px] text-white/75 leading-snug">
              This site is an interactive demo &amp; concept showcase for Thewclubbiggs® — store checkout, VIP club, and community tools are live previews.
            </span>
          </div>

          {/* Compact Glossy Multi-Color Social Icons Row */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href="https://lnkely.com/me/thewclubbiggs"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(8)}
              aria-label="Open Thewclubbiggs Official Link Hub on Lnkely"
              className="toy-btn toy-tan h-8 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Link2 className="w-3 h-3" strokeWidth={2.4} />
              <span>Link Hub</span>
              <ArrowUpRight className="w-3 h-3 opacity-80" strokeWidth={2.4} />
            </a>

            <a
              href="https://www.instagram.com/biggs717og"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="Instagram @biggs717og"
              title="Instagram @biggs717og"
              className="toy-btn toy-copper w-8 h-8 rounded-full flex items-center justify-center"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
            </a>

            <a
              href="https://www.tiktok.com/@thewclubbiggs"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="TikTok @thewclubbiggs"
              title="TikTok @thewclubbiggs"
              className="toy-btn toy-teal w-8 h-8 rounded-full flex items-center justify-center"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.75a4.85 4.85 0 0 1-1.01-.06z" />
              </svg>
            </a>

            <a
              href="https://www.youtube.com/@thewclubbiggs/live"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="YouTube @thewclubbiggs Live"
              title="YouTube @thewclubbiggs Live"
              className="toy-btn toy-orange w-8 h-8 rounded-full flex items-center justify-center"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.38.55A3.02 3.02 0 0 0 .5 6.19 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.81 3.02 3.02 0 0 0 2.12 2.14c1.88.55 9.38.55 9.38.55s7.5 0 9.38-.55a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" />
              </svg>
            </a>

            <a
              href="https://www.twitch.tv/biggs717o"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="Twitch biggs717o"
              title="Twitch biggs717o"
              className="toy-btn toy-navy w-8 h-8 rounded-full flex items-center justify-center"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4.265 3 3 6.236v13.223h4.502V21l2.531.001 2.39-2.388h3.658L21 13.694V3H4.265zm15.047 9.85-2.813 2.812h-4.502l-2.39 2.39v-2.39H5.812V4.688h13.5v8.162zM16.5 7.5h-1.688v4.5H16.5V7.5zm-4.5 0h-1.688v4.5H12V7.5z" />
              </svg>
            </a>

            <a
              href="https://x.com/mrbiggs717o"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="X / Twitter @mrbiggs717o"
              title="X / Twitter @mrbiggs717o"
              className="toy-btn toy-black w-8 h-8 rounded-full flex items-center justify-center"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>

            <a
              href="https://soundcloud.com/mrbiggs717o"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="SoundCloud mrbiggs717o"
              title="SoundCloud mrbiggs717o"
              className="toy-btn toy-brown w-8 h-8 rounded-full flex items-center justify-center"
            >
              <Disc3 className="w-3.5 h-3.5" strokeWidth={2.3} />
            </a>

            <a
              href="https://music.apple.com/us/artist/agentmdg007/1436720043"
              target="_blank"
              rel="noreferrer"
              onClick={() => triggerHaptic(6)}
              aria-label="Listen on Apple Music"
              title="Listen on Apple Music"
              className="toy-btn toy-orange w-8 h-8 rounded-full flex items-center justify-center"
            >
              <Music className="w-3.5 h-3.5" strokeWidth={2.3} />
            </a>
          </div>
        </div>

        {/* Direct Contact Column */}
        <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
            Contact
          </div>
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <a
              href={`mailto:${BIZ_CONTACT.email}`}
              className="toy-btn toy-sand min-h-[32px] py-1 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 max-w-full break-all sm:whitespace-nowrap"
            >
              <Mail className="w-3 h-3 shrink-0" strokeWidth={2.4} />
              <span>{BIZ_CONTACT.email}</span>
            </a>
            <button
              type="button"
              onClick={copyEmail}
              aria-label="Copy business email"
              title="Copy email"
              className="toy-btn toy-brown h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer"
            >
              {copiedKey === 'email' ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" strokeWidth={2.5} />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={2.3} />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                openFeedbackVotesBoard();
              }}
              className="toy-btn toy-teal h-8 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="w-3 h-3" strokeWidth={2.3} />
              <span>Feedback</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/45">
        <span>© {new Date().getFullYear()} {BIZ_CONTACT.legalName}. All Rights Reserved.</span>
        <a
          href="https://lnkely.com/me/thewclubbiggs"
          target="_blank"
          rel="noreferrer"
          className="text-white/65 hover:text-[#F7DF94] transition-colors underline underline-offset-4 decoration-white/20"
        >
          lnkely.com/me/thewclubbiggs
        </a>
      </div>
    </footer>
  );
}
