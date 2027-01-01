/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { BIZ_CONTACT } from '../services/community';
import { GlassStarLoader } from './GlassStarLoader';

export type ChatMode = 'fan' | 'booking';
export type ChatBookingSubView = 'book-me' | 'tickets' | 'billboard' | 'commercial' | 'collab';

export interface ChatBookingDraft {
  bookingType: string;
  subView: ChatBookingSubView;
  city: string;
  venue: string;
  date: string;
  notes: string;
}

export interface ChatSuggestedAction {
  type:
    | 'open_music'
    | 'search_song'
    | 'open_booking'
    | 'open_calendar'
    | 'open_vip'
    | 'open_merch'
    | 'open_lookbook'
    | 'open_room'
    | 'open_contact';
  label: string;
  query?: string;
}

interface ActivityTraceItem {
  kind: 'thought' | 'output';
  text: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  intent?: ChatMode;
  bookingDraft?: ChatBookingDraft | null;
  suggestedAction?: ChatSuggestedAction | null;
  followUps?: string[];
  activityTrace?: ActivityTraceItem[];
  isError?: boolean;
  retryPayload?: string;
}

interface FanBookingChatWidgetProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  hidden: boolean;
  currentTrackTitle: string;
  totalTracks: number;
  copiedKey: string | null;
  onCopyEmail: (e?: React.MouseEvent) => void;
  onApplyBookingDraft: (draft: ChatBookingDraft) => void;
  onExecuteAction: (action: ChatSuggestedAction) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const ALL_IN_ONE_STARTERS = [
  'Best tracks to start with?',
  'What is inside the 3D House?',
  'Shop official merch',
  'Book Biggs for a show or collab',
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-concierge',
  role: 'assistant',
  text: "Hey, I'm Biggs's virtual assistant. Ask me about his music, the 3D House & Museum, official merch, or share your city, date, and project to draft a booking for his team.",
  followUps: ['Stream Just Heat', 'Explore the 3D House', 'Book a feature or show'],
};

export function FanBookingChatWidget({
  open,
  onOpenChange,
  hidden,
  currentTrackTitle,
  totalTracks,
  copiedKey,
  onCopyEmail,
  onApplyBookingDraft,
  onExecuteAction,
  onTriggerHaptic,
}: FanBookingChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);
  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [expandedTraceIds, setExpandedTraceIds] = useState<Record<string, boolean>>({});

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (hidden && open) {
      onOpenChange(false);
    }
  }, [hidden, open, onOpenChange]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 140);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        onTriggerHaptic(6);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onOpenChange, onTriggerHaptic]);

  useEffect(() => {
    if (!open) return;
    const el = scrollBodyRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, open]);

  const handleResetChat = () => {
    abortControllerRef.current?.abort();
    setSending(false);
    setInteractionId(null);
    setExpandedTraceIds({});
    setMessages([WELCOME_MESSAGE]);
    setInputValue('');
    onTriggerHaptic(6);
  };

  const sendMessage = async (rawText: string, retryErrorId?: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const priorTurns = messages
      .filter((m) => !m.isError && m.id !== WELCOME_MESSAGE.id)
      .slice(-16)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    if (retryErrorId) {
      setMessages((prev) => prev.filter((m) => m.id !== retryErrorId));
    } else {
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: trimmed,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInputValue('');
    }

    setSending(true);
    onTriggerHaptic(6);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const historyForRequest = retryErrorId
        ? priorTurns.slice(0, -1)
        : priorTurns;

      const response = await fetch('/api/fan-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          mode: 'all',
          history: historyForRequest,
          previousInteractionId: interactionId || undefined,
          currentTrackTitle: currentTrackTitle || undefined,
          totalTracks,
        }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as {
        interactionId?: string;
        reply?: string;
        intent?: ChatMode;
        bookingDraft?: ChatBookingDraft | null;
        suggestedAction?: ChatSuggestedAction | null;
        followUps?: string[];
        activityTrace?: ActivityTraceItem[];
        error?: string;
      };

      if (!response.ok || !data.reply) {
        const errorText =
          typeof data.error === 'string' && data.error.trim()
            ? data.error.trim()
            : `Unable to reach Biggs's Assistant (HTTP ${response.status}). Please try again.`;

        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: errorText,
            isError: true,
            retryPayload: trimmed,
          },
        ]);
        return;
      }

      if (typeof data.interactionId === 'string' && data.interactionId.trim()) {
        setInteractionId(data.interactionId.trim());
      }

      const assistantMsg: ChatMessage = {
        id: `asst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: data.reply,
        intent: data.intent === 'booking' ? 'booking' : 'fan',
        bookingDraft: data.bookingDraft || null,
        suggestedAction: data.suggestedAction || null,
        followUps: Array.isArray(data.followUps) ? data.followUps.slice(0, 3) : [],
        activityTrace: Array.isArray(data.activityTrace) ? data.activityTrace : [],
      };

      setMessages((prev) => [...prev, assistantMsg]);
      onTriggerHaptic(8);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: "Connection interrupted while reaching Biggs's Assistant. Please try again.",
          isError: true,
          retryPayload: trimmed,
        },
      ]);
    } finally {
      if (abortControllerRef.current === controller) {
        setSending(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  if (hidden || !open) return null;

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <>
      {/* MOBILE BACKDROP WHEN EXPANDED */}
      <div
        data-no-scrub
        onClick={() => {
          onOpenChange(false);
          onTriggerHaptic(6);
        }}
        className="md:hidden fixed inset-0 z-40 bg-black/55 animate-fadeIn"
        aria-hidden="true"
      />

      {/* EXPANDED BIGGS'S ASSISTANT PANEL */}
      <section
        data-no-scrub
        role="dialog"
        aria-modal="false"
        aria-label="Biggs's Assistant"
        className="fixed z-40 inset-x-3 bottom-3 md:inset-x-auto md:bottom-5 md:right-5 md:w-[392px] max-h-[80dvh] md:max-h-[min(580px,calc(100dvh-96px))] flex flex-col rounded-[22px] border border-[#D4AF37]/45 bg-[#14100D]/98 text-[#FAF7F0] shadow-[0_24px_70px_rgba(0,0,0,0.78)] overflow-hidden animate-fadeIn mb-safe"
      >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/10 bg-gradient-to-r from-[#24160C] via-[#17120E] to-[#121820] shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full overflow-hidden border border-[#E5C158]/55 shrink-0">
                  <img
                    src="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp"
                    alt="Biggs's Assistant"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    className="text-sm font-bold text-white truncate leading-tight"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    Biggs&apos;s Assistant
                  </h2>
                  <p className="text-[12px] text-[#F3E5AB]/75 truncate">
                    WClub Concierge · Music · 3D House · Bookings
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  aria-label="Start new conversation"
                  title="New chat"
                  className="min-w-[36px] min-h-[36px] rounded-full bg-white/8 hover:bg-white/15 text-white/75 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C158]"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onTriggerHaptic(6);
                  }}
                  aria-label="Close Biggs's Assistant"
                  className="min-h-[36px] px-3 rounded-full bg-[#FAF7F0] hover:bg-white text-[#111318] border border-[#E5C158] text-[13px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-95 shadow-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E5C158]"
                >
                  <X className="w-3.5 h-3.5 text-[#111318]" strokeWidth={3} />
                  <span>Close</span>
                </button>
              </div>
            </div>
          </div>

          {/* Messages Body */}
          <div
            ref={scrollBodyRef}
            className="flex-1 min-h-[210px] overflow-y-auto overscroll-contain px-3.5 py-3 space-y-3"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const hasTrace = Boolean(msg.activityTrace && msg.activityTrace.length > 0);
              const traceExpanded = Boolean(expandedTraceIds[msg.id]);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#EE6B20] text-white rounded-br-sm font-medium'
                        : msg.isError
                        ? 'bg-red-500/15 border border-red-400/40 text-red-100 rounded-bl-sm'
                        : 'bg-white/[0.07] border border-white/10 text-[#FAF7F0] rounded-bl-sm'
                    }`}
                  >
                    {msg.text}

                    {msg.isError && msg.retryPayload && (
                      <div className="mt-2 pt-2 border-t border-red-300/20">
                        <button
                          type="button"
                          onClick={() => sendMessage(msg.retryPayload || '', msg.id)}
                          disabled={sending}
                          className="text-[13px] font-bold text-[#F7DF94] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          Try again
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Live Activity / Reasoning Trace Disclosure */}
                  {!isUser && hasTrace && (
                    <div className="max-w-[88%]">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTraceIds((prev) => ({
                            ...prev,
                            [msg.id]: !prev[msg.id],
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[12px] font-mono text-white/50 hover:text-[#F3E5AB] cursor-pointer px-1"
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>Activity trace</span>
                        {traceExpanded ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                      </button>
                      {traceExpanded && (
                        <div className="mt-1 rounded-xl bg-black/45 border border-white/10 px-2.5 py-2 text-[12px] text-white/65 leading-relaxed space-y-1">
                          {msg.activityTrace?.map((item, idx) => (
                            <p key={`${msg.id}-trace-${idx}`}>{item.text}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Structured Booking Draft Handoff Card */}
                  {!isUser && msg.bookingDraft && (
                    <div className="w-full max-w-[92%] rounded-2xl border border-[#D4AF37]/45 bg-gradient-to-br from-[#21180F] to-[#121920] p-3 space-y-2 shadow-md">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-mono uppercase tracking-[0.16em] text-[#F3E5AB] font-bold">
                          Booking Inquiry Ready
                        </span>
                        <span className="text-[12px] font-semibold text-[#5EEAD4] truncate">
                          {msg.bookingDraft.bookingType}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[13px] text-white/80">
                        {msg.bookingDraft.city && (
                          <div className="truncate">
                            <span className="text-white/45">City: </span>
                            {msg.bookingDraft.city}
                          </div>
                        )}
                        {msg.bookingDraft.venue && (
                          <div className="truncate">
                            <span className="text-white/45">Venue: </span>
                            {msg.bookingDraft.venue}
                          </div>
                        )}
                        {msg.bookingDraft.date && (
                          <div className="truncate">
                            <span className="text-white/45">Date: </span>
                            {msg.bookingDraft.date}
                          </div>
                        )}
                      </div>

                      {msg.bookingDraft.notes && (
                        <p className="text-[13px] text-white/70 leading-snug line-clamp-2">
                          {msg.bookingDraft.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onTriggerHaptic(10);
                            onOpenChange(false);
                            onApplyBookingDraft(msg.bookingDraft!);
                          }}
                          className="toy-btn toy-teal h-8 px-3 rounded-full text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" strokeWidth={2.3} />
                          <span>Open Pre-Filled Form</span>
                          <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            onCopyEmail(e);
                            onTriggerHaptic(6);
                          }}
                          className="h-8 px-2.5 rounded-full bg-white/10 hover:bg-white/16 border border-white/15 text-[12px] font-semibold text-white/85 inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title={`Copy ${BIZ_CONTACT.email}`}
                        >
                          {copiedKey === 'email' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-300" />
                              <span>Copied Email</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy Email</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* One-Click Site Action Jump Chip */}
                  {!isUser && msg.suggestedAction && (
                    <button
                      type="button"
                      onClick={() => {
                        onTriggerHaptic(8);
                        onOpenChange(false);
                        onExecuteAction(msg.suggestedAction!);
                      }}
                      className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/10 hover:bg-[#EE6B20]/25 border border-[#D4AF37]/35 text-[13px] font-semibold text-[#F7DF94] hover:text-white cursor-pointer transition-colors"
                    >
                      {msg.suggestedAction.type === 'search_song' ? (
                        <Search className="w-3 h-3" />
                      ) : (
                        <ArrowUpRight className="w-3 h-3" />
                      )}
                      <span>{msg.suggestedAction.label}</span>
                    </button>
                  )}
                </div>
              );
            })}

            {/* Live Working Status Indicator */}
            {sending && (
              <div className="flex items-start gap-2">
                <div className="rounded-2xl rounded-bl-sm bg-white/[0.06] border border-[#D4AF37]/25 px-3 py-2 text-[13px] text-[#F3E5AB] inline-flex items-center gap-2">
                  <GlassStarLoader size="xs" tone="dark" />
                  <span>Biggs&apos;s Assistant is replying...</span>
                </div>
              </div>
            )}
          </div>

          {/* Contextual Starter / Follow-Up Chips */}
          {!sending && (
            <div className="px-3.5 pb-2 pt-1.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06]">
              {(messages.length <= 1
                ? ALL_IN_ONE_STARTERS
                : lastAssistantMsg?.followUps && lastAssistantMsg.followUps.length > 0
                ? lastAssistantMsg.followUps
                : ALL_IN_ONE_STARTERS
              ).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  className="shrink-0 min-h-[32px] px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-[12.5px] font-medium text-white/85 hover:text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="px-3 py-2.5 border-t border-white/10 bg-black/40 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              maxLength={800}
              disabled={sending}
              placeholder="Ask about music, 3D House, merch, or bookings..."
              aria-label="Message Biggs's Assistant"
              className="flex-1 min-w-0 min-h-[40px] rounded-full bg-white/[0.07] border border-white/15 px-3.5 text-[13px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#EE6B20] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !inputValue.trim()}
              aria-label="Send message"
              className="toy-btn toy-orange min-w-[40px] min-h-[40px] rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45"
            >
              <Send className="w-4 h-4" strokeWidth={2.4} />
            </button>
          </form>
        </section>
    </>
  );
}
