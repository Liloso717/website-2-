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
        {[{ id: 'all' as const, label: 'All' }, ...COLLAB_OFFER_STATUSES].map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={filter === s.id}
            onClick={() => setFilter(s.id)}
            className={`min-h-[36px] px-3.5 rounded-full text-sm font-semibold whitespace-nowrap border cursor-pointer ${
              filter === s.id
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {visibleOffers.length === 0 ? (
        <p className="rounded-[22px] border border-dashed border-neutral-300 p-5 text-sm text-neutral-500 text-center">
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
                className="rounded-[22px] border border-neutral-200/80 bg-white p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[15px] font-bold text-[#111111] leading-snug">{offer.title}</div>
                    <div className="text-xs text-neutral-500 truncate">
                      {offer.authorName} · {offer.authorHandle} · {timeAgo(offer.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_STYLE[offer.status]}`}
                  >
                    {statusLabel(offer.status)}
                  </span>
                </div>

                {(offer.lookingFor || offer.budgetLabel) && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {offer.lookingFor && (
                      <span className="px-2.5 py-1 rounded-full bg-[#F5F5F7] text-neutral-700">
                        Looking for: {offer.lookingFor}
                      </span>
                    )}
                    {offer.budgetLabel && (
                      <span className="px-2.5 py-1 rounded-full bg-[#F5F5F7] font-bold text-[#111111]">
                        {offer.budgetLabel}
                      </span>
                    )}
                  </div>
                )}

                {offer.details && (
                  <p className="text-sm text-neutral-700 whitespace-pre-line break-words">{offer.details}</p>
                )}

                {isMine ? (
                  <div className="pt-1">
                    <div className="text-xs font-semibold text-neutral-500 mb-1.5">Deal status</div>
                    <div className="flex flex-wrap gap-1.5">
                      {COLLAB_OFFER_STATUSES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          disabled={busy}
                          onClick={() => handleStatus(offer, s.id)}
                          aria-pressed={offer.status === s.id}
                          className={`min-h-[36px] px-3 rounded-full text-xs font-bold border cursor-pointer disabled:opacity-60 ${
                            offer.status === s.id ? STATUS_STYLE[s.id] : 'bg-white text-neutral-600 border-neutral-200'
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
                        className="flex-1 min-h-[42px] rounded-xl bg-[#111111] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Message
                      </button>
                      {onStartGroupNegotiation && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleGroup(offer)}
                          className="flex-1 min-h-[42px] rounded-xl bg-[#F5F5F7] hover:bg-neutral-200 text-[#111111] text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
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
    <section className="rounded-[22px] border border-neutral-200/80 bg-white overflow-hidden flex flex-col max-h-[70dvh]">
      <header className="flex items-center gap-2 px-4 py-3 border-b border-neutral-100 shrink-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 -ml-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <div className="text-base font-bold truncate">{other.name}</div>
          <div className="text-xs text-neutral-500 truncate">
            {other.handle}
            {thread.offerTitle ? ` · Re: ${thread.offerTitle}` : ''} · Private
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-[#FAFAFB] min-h-[220px]">
        {messages.length === 0 && (
          <p className="text-sm text-neutral-500 text-center py-6">
            Start the negotiation — share your offer, rate or timeline.
          </p>
        )}
        {messages.map((m) => {
          const mine = m.profileId === me.profileId;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-line break-words ${
                  mine ? 'bg-[#111111] text-white rounded-br-md' : 'bg-white border border-neutral-200 text-[#111111] rounded-bl-md'
                }`}
              >
                {m.content}
                <div className={`text-[11px] mt-0.5 ${mine ? 'text-white/60' : 'text-neutral-400'}`}>
                  {timeAgo(m.createdAt)}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-center gap-2 p-3 border-t border-neutral-100 shrink-0">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder={`Message ${other.handle}`}
          aria-label="Message"
          className="flex-1 min-h-[44px] px-3.5 rounded-full bg-[#F5F5F7] border border-transparent focus:border-neutral-300 text-base sm:text-sm outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send"
          className="w-11 h-11 rounded-full bg-[#111111] text-white flex items-center justify-center disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
      {error && <p className="px-4 pb-3 text-xs text-red-600">{error}</p>}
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
                    className={`min-h-[34px] px-3 rounded-full text-xs font-bold border cursor-pointer disabled:opacity-60 transition-colors ${
                      offer.status === st.id
                        ? 'bg-[#0F1419] text-white border-[#0F1419]'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400'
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
                className="min-h-[36px] px-4 rounded-full bg-[#0F1419] hover:bg-black text-white text-xs font-bold cursor-pointer transition-colors"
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
    <form onSubmit={submit} className="px-4 py-3 border-b border-neutral-100 bg-[#FAFAFB] space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-[#111111]">New Collab Offer</span>
        <button
          type="button"
          onClick={onDone}
          aria-label="Close offer form"
          className="w-9 h-9 rounded-full hover:bg-neutral-200 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={80}
        placeholder="Offer title (e.g. Music video cameo)"
        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-neutral-200 text-base sm:text-sm"
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          value={lookingFor}
          onChange={(e) => setLookingFor(e.target.value)}
          maxLength={80}
          placeholder="Looking for (e.g. Videographer)"
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-neutral-200 text-base sm:text-sm"
        />
        <input
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          maxLength={40}
          placeholder="Budget (e.g. $300 or 20% split)"
          className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-neutral-200 text-base sm:text-sm"
        />
      </div>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        maxLength={600}
        rows={3}
        placeholder="Details: what, when, deliverables"
        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-neutral-200 text-base sm:text-sm resize-none"
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={posting}
        className="w-full min-h-[44px] rounded-xl bg-[#111111] text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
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
