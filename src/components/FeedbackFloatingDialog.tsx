/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Check, Lightbulb, Send, Sparkles, X } from 'lucide-react';
import { ListenerProfile, SuggestionCategory } from '../types';
import { createCommunitySuggestion } from '../services/community';
import { ToyIconPlate } from './ToyIconPlate';

interface FeedbackFloatingDialogProps {
  listenerProfile: ListenerProfile | null;
  heroScrollOpacity: number;
  isModalOpen: boolean;
  mobileMenuOpen: boolean;
  externalOpen?: boolean;
  onExternalOpenChange?: (next: boolean) => void;
  onRecordSuggestionCreated: () => Promise<void>;
  onOpenFeedbackBoard: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const FEEDBACK_CATEGORIES: { value: SuggestionCategory; label: string }[] = [
  { value: 'Website & 3D', label: 'Website & Experience' },
  { value: 'Music & Beats', label: 'Music & Player' },
  { value: 'Merch & Lookbook', label: 'Merch & Photo/Videos' },
  { value: 'Tour & Events', label: 'Live Events & Booking' },
];

function getOrCreateGuestFeedbackId(): string {
  const key = 'wcb_guest_feedback_id_v1';
  if (typeof window === 'undefined') return 'guest_listener';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
    const generated = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
}

export function FeedbackFloatingDialog({
  listenerProfile,
  externalOpen,
  onExternalOpenChange,
  onRecordSuggestionCreated,
  onOpenFeedbackBoard,
  onTriggerHaptic,
}: FeedbackFloatingDialogProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    if (onExternalOpenChange) onExternalOpenChange(next);
  };
  const [category, setCategory] = useState<SuggestionCategory>('Website & 3D');
  const [guestName, setGuestName] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedTitle, setSubmittedTitle] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    onTriggerHaptic(6);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDetails = details.trim();
    if (cleanTitle.length < 2) {
      setErrorMsg('Please enter a short summary (at least 2 characters).');
      return;
    }
    if (cleanDetails.length < 2) {
      setErrorMsg('Please add a few details about your suggestion.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const effectiveProfile: ListenerProfile = listenerProfile || {
        profileId: getOrCreateGuestFeedbackId(),
        displayName: guestName.trim().slice(0, 50) || 'Guest Listener',
        handle: guestName.trim()
          ? `@${guestName
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, '')
              .slice(0, 24) || 'guest'}`
          : '@guest_listener',
        avatarTone: 'orange',
        tagline: '',
        totalListenSeconds: 0,
        tracksPlayed: 0,
        streakDays: 1,
        lastActiveDay: new Date().toISOString().slice(0, 10),
        winsCount: 0,
        completedTaskIds: [],
        xpScore: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await createCommunitySuggestion({
        profile: effectiveProfile,
        category,
        title: cleanTitle,
        details: cleanDetails,
      });

      if (listenerProfile) {
        await onRecordSuggestionCreated();
      }

      setSubmittedTitle(cleanTitle);
      setTitle('');
      setDetails('');
      onTriggerHaptic([10, 24, 14]);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
      setErrorMsg('Could not send feedback right now. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* SUGGEST IMPROVEMENTS DIALOG (Opened cleanly via Menu Drawer & Footer) */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="suggest-improvements-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-3.5 sm:p-5 bg-black/78 animate-fadeIn"
          onClick={handleClose}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] border border-[#D4AF37]/45 bg-[#14100D] text-[#FAF7F0] shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden"
          >
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 bg-gradient-to-r from-[#24160C] via-[#17120E] to-[#101C28]">
              <div className="flex items-center gap-3 min-w-0">
                <ToyIconPlate tone="orange" size="md">
                  <Lightbulb className="w-4 h-4 text-white" strokeWidth={2.4} />
                </ToyIconPlate>
                <div className="min-w-0">
                  <div className="text-[12px] font-mono uppercase tracking-[0.2em] text-[#F3E5AB] font-bold">
                    DIRECT TO DATABASE
                  </div>
                  <h2
                    id="suggest-improvements-title"
                    className="text-lg font-bold text-white leading-tight truncate"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Suggest Improvements
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close Suggest Improvements dialog"
                className="min-h-[38px] px-3 rounded-full bg-[#FAF7F0] hover:bg-white text-[#111318] border-2 border-[#E5C158] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 shadow-md active:scale-95 transition-transform"
              >
                <X className="w-4 h-4 text-[#111318]" strokeWidth={3} />
                <span>Close</span>
              </button>
            </div>

            {/* Dialog Body */}
            <div className="p-5">
              {submittedTitle ? (
                <div className="py-4 text-center space-y-3.5 animate-fadeIn">
                  <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                    <Check className="w-6 h-6 text-emerald-300" strokeWidth={2.6} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-white">Feedback Saved!</h3>
                    <p className="text-xs text-white/75 leading-relaxed">
                      &ldquo;{submittedTitle}&rdquo; has been saved directly to the database
                      {listenerProfile
                        ? ' and you earned +90 Pts · +150 Club Pts.'
                        : ' for The W Club Biggs team to review.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedTitle(null);
                        onTriggerHaptic(6);
                      }}
                      className="toy-btn toy-tan px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold cursor-pointer"
                    >
                      Send Another
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenFeedbackBoard();
                        onTriggerHaptic(8);
                      }}
                      className="toy-btn toy-orange px-3.5 py-2 min-h-[38px] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>View Community Board</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <p className="text-xs text-white/70 leading-relaxed">
                    Have an idea to make the site, music player, or VIP hub better? Submit it
                    directly below.
                  </p>

                  {/* Category Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-[12px] font-mono uppercase tracking-[0.18em] text-[#F3E5AB] font-bold">
                      Category
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FEEDBACK_CATEGORIES.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setCategory(opt.value);
                            onTriggerHaptic(5);
                          }}
                          className={`px-3 py-2 rounded-xl text-[13px] font-bold text-left transition-all cursor-pointer border ${
                            category === opt.value
                              ? 'bg-[#FF8A3D]/25 border-[#FF9C59] text-white'
                              : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sender Identity */}
                  {listenerProfile ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-[13px]">
                      <span className="text-white/70 truncate">
                        Sending as <strong className="text-white">{listenerProfile.displayName}</strong>{' '}
                        <span className="font-mono text-[#F3E5AB]">{listenerProfile.handle}</span>
                      </span>
                      <span className="font-mono text-[12px] text-[#35C8C2] font-bold shrink-0">
                        +90 Pts
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label
                        htmlFor="feedback-guest-name"
                        className="block text-[12px] font-mono uppercase tracking-[0.18em] text-white/65"
                      >
                        Your Name (Optional)
                      </label>
                      <input
                        id="feedback-guest-name"
                        type="text"
                        maxLength={50}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Guest Listener"
                        className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF9C59]"
                      />
                    </div>
                  )}

                  {/* Summary / Title */}
                  <div className="space-y-1">
                    <label
                      htmlFor="feedback-title"
                      className="block text-[12px] font-mono uppercase tracking-[0.18em] text-[#F3E5AB] font-bold"
                    >
                      Improvement Title
                    </label>
                    <input
                      id="feedback-title"
                      required
                      type="text"
                      minLength={2}
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Add bass boost or lyrics preview"
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2.5 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF9C59]"
                    />
                  </div>

                  {/* Details */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="feedback-details"
                        className="block text-[12px] font-mono uppercase tracking-[0.18em] text-[#F3E5AB] font-bold"
                      >
                        Details
                      </label>
                      <span className="text-[12px] font-mono text-white/45 tabular-nums">
                        {details.length}/800
                      </span>
                    </div>
                    <textarea
                      id="feedback-details"
                      required
                      rows={3}
                      minLength={2}
                      maxLength={800}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Tell us what would make your experience even better..."
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF9C59] resize-none"
                    />
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl bg-red-500/15 border border-red-400/40 px-3 py-2 text-xs text-red-200">
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-3.5 py-2 min-h-[38px] rounded-full text-xs font-semibold text-white/70 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !title.trim() || !details.trim()}
                      className="toy-btn toy-orange pl-2.5 pr-4 py-2 min-h-[40px] rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ToyIconPlate tone="black" size="xs">
                        <Send className="w-3 h-3 text-[#FF9C59]" strokeWidth={2.4} />
                      </ToyIconPlate>
                      <span>{submitting ? 'Sending...' : 'Send Feedback'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
