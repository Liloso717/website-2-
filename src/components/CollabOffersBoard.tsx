/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageCircle, Plus, Send, Users, X } from 'lucide-react';
import type { ListenerProfile } from '../types';
import { ensureGuestAuth } from '../firebase';
import {
  COLLAB_OFFER_STATUSES,
  type CollabOffer,
  type CollabOfferStatus,
  type DirectMessage,
  type DirectThread,
  openDirectThread,
  postCollabOffer,
  postDirectMessage,
  subscribeCollabOffers,
  subscribeDirectMessages,
  updateCollabOfferStatus,
} from '../services/collabDeals';

const STATUS_STYLE: Record<CollabOfferStatus, string> = {
  open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  negotiating: 'bg-amber-50 text-amber-800 border-amber-200',
  deal_made: 'bg-sky-50 text-sky-800 border-sky-200',
  closed: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

const statusLabel = (s: CollabOfferStatus) =>
  COLLAB_OFFER_STATUSES.find((x) => x.id === s)?.label ?? s;

function timeAgo(iso: string): string {
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

interface CollabOffersBoardProps {
  listenerProfile: ListenerProfile | null;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  /** Opens a private group chat to negotiate this offer (handled by WClub Social). */
  onStartGroupNegotiation?: (offer: CollabOffer) => Promise<void> | void;
  /** Opens a private 1:1 thread in WClub Social > Messages (the one inbox). */
  onOpenDirectThread?: (thread: DirectThread) => void;
}

export const CollabOffersBoard: React.FC<CollabOffersBoardProps> = ({
  listenerProfile,
  onTriggerHaptic,
  onStartGroupNegotiation,
  onOpenDirectThread,
}) => {
  const [offers, setOffers] = useState<CollabOffer[]>([]);
  const [filter, setFilter] = useState<'all' | CollabOfferStatus>('all');
  const [myUid, setMyUid] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);

  useEffect(() => subscribeCollabOffers(setOffers), []);

  useEffect(() => {
    let cancelled = false;
    ensureGuestAuth().then((uid) => {
      if (!cancelled && uid) setMyUid(uid);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const visibleOffers = useMemo(
    () => (filter === 'all' ? offers : offers.filter((o) => o.status === filter)),
    [offers, filter]
  );

  const handleStatus = async (offer: CollabOffer, status: CollabOfferStatus) => {
    if (offer.status === status) return;
    setBusyOfferId(offer.offerId);
    const ok = await updateCollabOfferStatus(offer.offerId, status);
    setBusyOfferId(null);
    onTriggerHaptic(6);
    if (!ok) setNotice('Could not update the deal status.');
  };

  const handleMessage = async (offer: CollabOffer) => {
    if (!listenerProfile) {
      setNotice('Create your WClub profile first to send messages.');
      return;
    }
    setBusyOfferId(offer.offerId);
    const res = await openDirectThread({
      me: listenerProfile,
      other: {
        profileId: offer.authorProfileId,
        displayName: offer.authorName,
        handle: offer.authorHandle,
      },
      offer: { offerId: offer.offerId, title: offer.title },
    });
    setBusyOfferId(null);
    if (res.ok) {
      onTriggerHaptic(8);
      onOpenDirectThread?.(res.thread);
    } else if (res.reason === 'recipient-unavailable') {
      setNotice(`${offer.authorHandle} can't receive messages yet. Try a group chat instead.`);
    } else {
      setNotice('Could not open messages right now.');
    }
  };

  const handleGroup = async (offer: CollabOffer) => {
    if (!listenerProfile) {
      setNotice('Create your WClub profile first to start a group chat.');
      return;
    }
    if (!onStartGroupNegotiation) return;
    setBusyOfferId(offer.offerId);
    try {
      await onStartGroupNegotiation(offer);
    } catch {
      setNotice('Could not start the group chat right now.');
    } finally {
      setBusyOfferId(null);
    }
  };

  // ---------------------------------------------------------------------
  // Board view
  // ---------------------------------------------------------------------
  return (
    <section className="space-y-3" aria-label="Collab offers">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-base font-bold text-[#111111]">Collab Offers</h4>
          <p className="text-xs text-neutral-500">
            Post offers from the WClub Social feed. Track status and negotiate in Messages.
          </p>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl bg-[#111111] text-white text-sm px-3.5 py-2.5">
          {notice}
        </div>
      )}


      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by deal status">
        {[{ id: 'all' as const, label: 'All' }, ...COLLAB_OFFER_STATUSES].map((s, idx) => {
          const activeClass =
            idx % 3 === 0
              ? 'bg-[#FFD23F] text-[#1B1815]'
              : idx % 3 === 1
              ? 'bg-[#34C786] text-[#151916]'
              : 'bg-[#5EA2FF] text-[#14171F]';
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={filter === s.id}
              onClick={() => setFilter(s.id)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer transition-all ${
                filter === s.id
                  ? `${activeClass} border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]`
                  : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {visibleOffers.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-[#1E1B18]/20 bg-[#FAF3E1]/65 p-5 text-sm font-semibold text-[#5C5346] text-center">
          {filter === 'all' ? 'No collab offers yet. Be the first to post one.' : `No ${statusLabel(filter)} offers.`}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {visibleOffers.map((offer) => {
            const isMine =
              (myUid && offer.ownerUid === myUid) ||
              (listenerProfile && offer.authorProfileId === listenerProfile.profileId);
            const busy = busyOfferId === offer.offerId;
            return (
              <li
                key={offer.offerId}
                className="rounded-2xl border-2 border-[#1E1B18]/20 bg-[#FFFDF7] shadow-[2px_3px_0_rgba(30,27,24,0.1)] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[15px] font-extrabold text-[#1B1815] leading-snug">{offer.title}</div>
                    <div className="text-xs text-[#5C5346] truncate">
                      {offer.authorName} · {offer.authorHandle} · {timeAgo(offer.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-extrabold px-2.5 py-1 rounded-lg border ${STATUS_STYLE[offer.status]}`}
                  >
                    {statusLabel(offer.status)}
                  </span>
                </div>

                {(offer.lookingFor || offer.budgetLabel) && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {offer.lookingFor && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF3E1] border border-[#1E1B18]/15 text-[#1B1815] font-semibold">
                        Looking for: {offer.lookingFor}
                      </span>
                    )}
                    {offer.budgetLabel && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFD23F]/45 border border-[#1E1B18]/25 font-extrabold text-[#1B1815]">
                        {offer.budgetLabel}
                      </span>
                    )}
                  </div>
                )}

                {offer.details && (
                  <p className="text-sm text-[#1B1815]/85 whitespace-pre-line break-words">{offer.details}</p>
                )}

                {isMine ? (
                  <div className="pt-1">
                    <div className="text-xs font-extrabold text-[#5C5346] mb-1.5">Deal status</div>
                    <div className="flex flex-wrap gap-1.5">
                      {COLLAB_OFFER_STATUSES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatus(offer, s.id)}
                          aria-pressed={offer.status === s.id}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-all ${
                            offer.status === s.id
                              ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                              : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18]'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  offer.status !== 'closed' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleMessage(offer)}
                        className="flex-1 min-h-[40px] rounded-xl bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer active:translate-y-[1px] transition-all"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Message
                      </button>
                      {onStartGroupNegotiation && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleGroup(offer)}
                          className="flex-1 min-h-[40px] rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer active:translate-y-[1px] transition-all"
                        >
                          <Users className="w-4 h-4" />
                          Group Chat
                        </button>
                      )}
                    </div>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

// ---------------------------------------------------------------------------
// 1:1 thread
// ---------------------------------------------------------------------------

export const DirectThreadView: React.FC<{
  thread: DirectThread;
  me: ListenerProfile;
  other: { name: string; handle: string };
  onBack?: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}> = ({ thread, me, other, onBack, onTriggerHaptic }) => {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => subscribeDirectMessages(thread.threadId, setMessages), [thread.threadId]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError(null);
    const ok = await postDirectMessage({ threadId: thread.threadId, profile: me, content: draft });
    setSending(false);
    if (ok) {
      setDraft('');
      onTriggerHaptic(5);
    } else {
      setError('Message not sent. Try again.');
    }
  };

  return (
    <section className="rounded-2xl border-2 border-[#1E1B18] bg-[#FAF3E1] shadow-[4px_4px_0_#1E1B18] overflow-hidden flex flex-col max-h-[70dvh]">
      <header className="flex items-center gap-2 px-4 py-3 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1] shrink-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-9 h-9 -ml-1 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-center justify-center cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#1B1815]" />
          </button>
        )}
        <div className="min-w-0">
          <div className="text-base font-extrabold text-[#1B1815] truncate">{other.name}</div>
          <div className="text-xs text-[#5C5346] truncate">
            {other.handle}
            {thread.offerTitle ? ` · Re: ${thread.offerTitle}` : ''} · Private
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-[#FFFDF7] min-h-[220px]">
        {messages.length === 0 && (
          <p className="text-sm text-[#5C5346] text-center py-6">
            Start the negotiation — share your offer, rate or timeline.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.profileId === me.profileId;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line break-words border-2 border-[#1E1B18] ${
                  mine
                    ? 'bg-[#5EA2FF] text-[#14171F] font-semibold rounded-br-md shadow-[2px_2px_0_#1E1B18]'
                    : 'bg-[#FAF3E1] text-[#1B1815] rounded-bl-md'
                }`}
              >
                {m.content}
                <div className={`text-[11px] mt-0.5 font-semibold ${mine ? 'text-[#14171F]/70' : 'text-[#5C5346]'}`}>
                  {timeAgo(m.createdAt)}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-center gap-2 p-3 border-t-2 border-[#1E1B18]/15 bg-[#FAF3E1] shrink-0">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder={`Message ${other.handle}`}
          aria-label="Message"
          className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 focus:border-[#1E1B18] text-base sm:text-sm text-[#1B1815] outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send"
          className="w-11 h-11 rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-center justify-center disabled:opacity-50 cursor-pointer active:translate-y-[1px] transition-all"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
      {error && <p className="px-4 pb-3 text-xs font-bold text-red-700">{error}</p>}
    </section>
  );
};

export default CollabOffersBoard;

// ---------------------------------------------------------------------------
// Home feed: collab offers & deal status changes as regular feed posts (live)
// ---------------------------------------------------------------------------

/** Latest collab offers, newest change first (new offers and status updates). */
export function useLatestCollabOffers(max = 6): CollabOffer[] {
  const [offers, setOffers] = useState<CollabOffer[]>([]);
  useEffect(() => subscribeCollabOffers(setOffers), []);
  return useMemo(
    () =>
      [...offers]
        .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt))
        .slice(0, max),
    [offers, max]
  );
}

export const collabOfferActivityAt = (o: CollabOffer) => o.updatedAt || o.createdAt;

/** One collab update shown as a full-width post in the WClub Social feed. */
export const CollabDealFeedCard: React.FC<{
  offer: CollabOffer;
  onOpenDeals: () => void;
  onTriggerHaptic?: (pattern?: number | number[]) => void;
  myUid?: string | null;
  myProfileId?: string | null;
}> = ({ offer, onOpenDeals, onTriggerHaptic, myUid, myProfileId }) => {
  const isNew = !offer.updatedAt || offer.updatedAt === offer.createdAt;
  const isOwner = Boolean(
    (myUid && offer.ownerUid === myUid) || (myProfileId && offer.authorProfileId === myProfileId)
  );
  const [savingStatus, setSavingStatus] = useState(false);
  return (
    <article className="px-3.5 sm:px-4 py-3.5 bg-white hover:bg-neutral-50/70 transition-colors">
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="w-10 h-10 rounded-full bg-[#0F1419] text-white text-xs font-black uppercase flex items-center justify-center shrink-0"
        >
          {(offer.authorName || offer.authorHandle || 'W').replace(/^@/, '').slice(0, 2)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 flex-wrap leading-tight">
            <span className="text-[14.5px] sm:text-[15px] font-bold text-[#0F1419] truncate">
              {offer.authorName || offer.authorHandle}
            </span>
            <span className="text-[13px] text-neutral-500 truncate">{offer.authorHandle}</span>
            <span className="text-[13px] text-neutral-400" aria-hidden="true">
              ·
            </span>
            <span className="text-[13px] text-neutral-500 tabular-nums shrink-0">
              {timeAgo(collabOfferActivityAt(offer))}
            </span>
          </div>

          <div className="text-[12px] text-neutral-500 mt-0.5">
            {isNew ? 'Collab offer' : `Deal update · ${statusLabel(offer.status)}`}
            {offer.budgetLabel ? ` · ${offer.budgetLabel}` : ''}
          </div>

          {/* Quoted-Thread Style Offer Card */}
          <div className="mt-2 rounded-2xl border border-neutral-200/90 bg-white p-3.5 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-[14.5px] font-bold text-[#0F1419] leading-snug">
                {offer.title}
              </h4>
              <span className="text-[11.5px] font-bold text-neutral-600 shrink-0">
                {statusLabel(offer.status)}
              </span>
            </div>

            {(offer.lookingFor || offer.budgetLabel) && (
              <div className="text-xs text-neutral-500">
                {offer.lookingFor ? `Looking for ${offer.lookingFor}` : ''}
                {offer.lookingFor && offer.budgetLabel ? ' · ' : ''}
                {offer.budgetLabel ? (
                  <span className="font-bold text-[#0F1419]">{offer.budgetLabel}</span>
                ) : null}
              </div>
            )}

            {offer.details && (
              <p className="text-[13.5px] text-neutral-700 line-clamp-3 whitespace-pre-line break-words leading-relaxed">
                {offer.details}
              </p>
            )}
          </div>

          {isOwner ? (
            <div className="mt-2.5">
              <div className="text-xs font-semibold text-neutral-500 mb-1.5">Update deal status</div>
              <div className="flex flex-wrap gap-1.5">
                {COLLAB_OFFER_STATUSES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={savingStatus}
                    aria-pressed={offer.status === st.id}
                    onClick={async () => {
                      if (offer.status === st.id) return;
                      setSavingStatus(true);
                      await updateCollabOfferStatus(offer.offerId, st.id);
                      setSavingStatus(false);
                      onTriggerHaptic?.(6);
                    }}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-all ${
                      offer.status === st.id
                        ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                        : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  onOpenDeals();
                }}
                className="min-h-[36px] px-4 rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold cursor-pointer active:translate-y-[1px] transition-all"
              >
                Message or Negotiate
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

// ---------------------------------------------------------------------------
// Offer composer (lives in the WClub Social feed)
// ---------------------------------------------------------------------------

export function useMyAuthUid(): string | null {
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    ensureGuestAuth().then((u) => {
      if (!cancelled && u) setUid(u);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return uid;
}

export const CollabOfferComposer: React.FC<{
  listenerProfile: ListenerProfile | null;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onDone: () => void;
}> = ({ listenerProfile, onTriggerHaptic, onDone }) => {
  const [title, setTitle] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [budget, setBudget] = useState('');
  const [details, setDetails] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile) {
      setError('Create your WClub profile first to post an offer.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Give your offer a title (3+ characters).');
      return;
    }
    setPosting(true);
    setError(null);
    const created = await postCollabOffer({
      profile: listenerProfile,
      title,
      details,
      lookingFor,
      budgetLabel: budget,
    });
    setPosting(false);
    if (created) {
      onTriggerHaptic([10, 22, 12]);
      onDone();
    } else {
      setError('Could not post right now. Try again in a moment.');
    }
  };

  return (
    <form
      onSubmit={submit}
      className="mx-3.5 my-3 rounded-2xl border-2 border-[#1E1B18] bg-[#FAF3E1] shadow-[4px_4px_0_#1E1B18] p-4 space-y-2.5 animate-fadeIn"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-extrabold text-[#1B1815]">New Collab Offer</span>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close offer form"
          className="w-8 h-8 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4 text-[#1B1815]" />
        </button>
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={80}
        placeholder="Offer title (e.g. Music video cameo)"
        className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 focus:border-[#1E1B18] text-base sm:text-sm text-[#1B1815] focus:outline-none"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          value={lookingFor}
          onChange={(e) => setLookingFor(e.target.value)}
          maxLength={80}
          placeholder="Looking for (e.g. Videographer)"
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 focus:border-[#1E1B18] text-base sm:text-sm text-[#1B1815] focus:outline-none"
        />
        <input
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          maxLength={40}
          placeholder="Budget (e.g. $300 or 20% split)"
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 focus:border-[#1E1B18] text-base sm:text-sm text-[#1B1815] focus:outline-none"
        />
      </div>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={600}
        rows={3}
        placeholder="Details: what, when, deliverables"
        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/20 focus:border-[#1E1B18] text-base sm:text-sm text-[#1B1815] resize-none focus:outline-none"
      />
      {error && <p className="text-xs font-bold text-red-700">{error}</p>}
      <button
        type="submit"
        disabled={posting}
        className="w-full min-h-[44px] rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] text-sm font-extrabold disabled:opacity-60 cursor-pointer active:translate-y-[1px] transition-all"
      >
        {posting ? 'Posting…' : 'Post Collab Offer'}
      </button>
    </form>
  );
};

export const CollabStatusBadge: React.FC<{ status: CollabOfferStatus }> = ({ status }) => (
  <span className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full border ${STATUS_STYLE[status]}`}>
    {statusLabel(status)}
  </span>
);
