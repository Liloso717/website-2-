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
            className="w-full max-w-md rounded-2xl border-2 border-[#1E1B18] bg-[#FAF3E1] text-[#1B1815] shadow-[6px_6px_0_#1E1B18] overflow-hidden"
          >
            {/* Dialog Header */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1]">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-center justify-center shrink-0">
                  <Lightbulb className="w-4 h-4 text-[#1B1815]" strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#5C5346] font-extrabold">
                    DIRECT TO DATABASE
                  </div>
                  <h2
                    id="suggest-improvements-title"
                    className="text-lg font-extrabold text-[#1B1815] leading-tight truncate"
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
                className="min-h-[36px] px-3 rounded-[10px] bg-[#FFFDF7] hover:bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 active:translate-y-[1px] transition-all"
              >
                <X className="w-4 h-4 text-[#1B1815]" strokeWidth={2.8} />
                <span>Close</span>
              </button>
            </div>

            {/* Dialog Body */}
            <div className="p-5 bg-[#FFFDF7]">
              {submittedTitle ? (
                <div className="py-4 text-center space-y-3.5 animate-fadeIn">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-[#34C786] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex items-center justify-center">
                    <Check className="w-6 h-6 text-[#151916]" strokeWidth={2.8} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-[#1B1815]">Feedback Saved!</h3>
                    <p className="text-xs text-[#5C5346] leading-relaxed">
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
                      className="px-4 py-2 min-h-[38px] rounded-[10px] bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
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
                      className="px-4 py-2 min-h-[38px] rounded-[10px] bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 active:translate-y-[1px] transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>View Community Board</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <p className="text-xs text-[#5C5346] leading-relaxed">
                    Have an idea to make the site, music player, or VIP hub better? Submit it
                    directly below.
                  </p>

                  {/* Category Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#5C5346] font-extrabold">
                      Category
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FEEDBACK_CATEGORIES.map((opt, idx) => {
                        const activeColor =
                          idx % 3 === 0
                            ? 'bg-[#FFD23F] text-[#1B1815]'
                            : idx % 3 === 1
                            ? 'bg-[#5EA2FF] text-[#14171F]'
                            : 'bg-[#34C786] text-[#151916]';
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setCategory(opt.value);
                              onTriggerHaptic(5);
                            }}
                            className={`px-3 py-2 rounded-xl text-xs font-extrabold text-left transition-all cursor-pointer ${
                              category === opt.value
                                ? `${activeColor} border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                                : 'bg-[#FAF3E1] border border-[#1E1B18]/20 text-[#5C5346] hover:border-[#1E1B18] hover:text-[#1B1815]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sender Identity */}
                  {listenerProfile ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF3E1] border border-[#1E1B18]/20 text-xs">
                      <span className="text-[#5C5346] truncate">
                        Sending as <strong className="text-[#1B1815]">{listenerProfile.displayName}</strong>{' '}
                        <span className="font-mono font-bold text-[#1B1815]">{listenerProfile.handle}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#34C786]/30 border border-[#1E1B18]/20 font-mono text-[11px] text-[#151916] font-extrabold shrink-0">
                        +90 Pts
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label
                        htmlFor="feedback-guest-name"
                        className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#5C5346] font-extrabold"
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
                        className="w-full rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 px-3 py-2 text-xs text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
                      />
                    </div>
                  )}

                  {/* Summary / Title */}
                  <div className="space-y-1">
                    <label
                      htmlFor="feedback-title"
                      className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#5C5346] font-extrabold"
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
                      className="w-full rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 px-3 py-2.5 text-xs text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18]"
                    />
                  </div>

                  {/* Details */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="feedback-details"
                        className="block text-[11px] font-mono uppercase tracking-[0.16em] text-[#5C5346] font-extrabold"
                      >
                        Details
                      </label>
                      <span className="text-[11px] font-mono text-[#7A7062] tabular-nums">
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
                      className="w-full rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 px-3 py-2 text-xs text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none focus:border-[#1E1B18] resize-none"
                    />
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl bg-rose-50 border-2 border-rose-300 px-3 py-2 text-xs font-bold text-rose-700">
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-3.5 py-2 min-h-[38px] rounded-[10px] bg-[#FAF3E1] hover:bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !title.trim() || !details.trim()}
                      className="px-4 py-2 min-h-[40px] rounded-[10px] bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:translate-y-[1px] transition-all"
                    >
                      <Send className="w-3.5 h-3.5" strokeWidth={2.5} />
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
