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
  subscribeMyDirectThreads,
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
}

type View =
  | { name: 'board' }
  | { name: 'inbox' }
  | { name: 'thread'; thread: DirectThread };

export const CollabOffersBoard: React.FC<CollabOffersBoardProps> = ({
  listenerProfile,
  onTriggerHaptic,
  onStartGroupNegotiation,
}) => {
  const [offers, setOffers] = useState<CollabOffer[]>([]);
  const [filter, setFilter] = useState<'all' | CollabOfferStatus>('all');
  const [view, setView] = useState<View>({ name: 'board' });
  const [myUid, setMyUid] = useState<string | null>(null);
  const [threads, setThreads] = useState<DirectThread[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);

  // Post form
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [budget, setBudget] = useState('');
  const [details, setDetails] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => subscribeCollabOffers(setOffers), []);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    ensureGuestAuth().then((uid) => {
      if (cancelled || !uid) return;
      setMyUid(uid);
      unsub = subscribeMyDirectThreads(uid, setThreads);
    });
    return () => {
      cancelled = true;
      unsub?.();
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

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile) {
      setNotice('Create your WClub profile first to post an offer.');
      return;
    }
    if (title.trim().length < 3) {
      setNotice('Give your offer a title (3+ characters).');
      return;
    }
    setPosting(true);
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
      setTitle('');
      setLookingFor('');
      setBudget('');
      setDetails('');
      setShowForm(false);
      setNotice('Offer posted.');
    } else {
      setNotice('Could not post right now. Try again in a moment.');
    }
  };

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
      setView({ name: 'thread', thread: res.thread });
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

  const otherName = (t: DirectThread) => {
    const i = t.participantUids[0] === myUid ? 1 : 0;
    return { name: t.participantNames[i], handle: t.participantHandles[i] };
  };

  // ---------------------------------------------------------------------
  // Thread view
  // ---------------------------------------------------------------------
  if (view.name === 'thread' && listenerProfile) {
    return (
      <DirectThreadView
        thread={view.thread}
        me={listenerProfile}
        other={otherName(view.thread)}
        onBack={() => setView({ name: threads.length ? 'inbox' : 'board' })}
        onTriggerHaptic={onTriggerHaptic}
      />
    );
  }

  // ---------------------------------------------------------------------
  // Inbox view
  // ---------------------------------------------------------------------
  if (view.name === 'inbox') {
    return (
      <section className="rounded-[22px] border border-neutral-200/80 bg-white overflow-hidden">
        <header className="flex items-center gap-2 px-4 py-3 border-b border-neutral-100">
          <button
            type="button"
            onClick={() => setView({ name: 'board' })}
            aria-label="Back to offers"
            className="w-10 h-10 -ml-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h4 className="text-base font-bold">Messages</h4>
        </header>
        {threads.length === 0 ? (
          <p className="p-5 text-sm text-neutral-500">
            No conversations yet. Tap <strong>Message</strong> on an offer to start negotiating.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {threads.map((t) => {
              const o = otherName(t);
              return (
                <li key={t.threadId}>
                  <button
                    type="button"
                    onClick={() => setView({ name: 'thread', thread: t })}
                    className="w-full text-left px-4 py-3.5 hover:bg-neutral-50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold truncate">{o.name}</span>
                      <span className="text-xs text-neutral-400 shrink-0">{timeAgo(t.lastMessageAt)}</span>
                    </div>
                    {t.offerTitle && (
                      <div className="text-xs font-semibold text-amber-700 truncate">Re: {t.offerTitle}</div>
                    )}
                    <div className="text-sm text-neutral-500 truncate">
                      {t.lastMessagePreview || `Say hi to ${o.handle}`}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  // ---------------------------------------------------------------------
  // Board view
  // ---------------------------------------------------------------------
  return (
    <section className="space-y-3" aria-label="Collab offers">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-base font-bold text-[#111111]">Collab Offers</h4>
          <p className="text-xs text-neutral-500">Post a deal, track its status, negotiate in chat.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setView({ name: 'inbox' })}
            className="min-h-[40px] px-3.5 rounded-full bg-[#F5F5F7] hover:bg-neutral-200 text-[#111111] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Messages{threads.length ? ` (${threads.length})` : ''}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[40px] px-3.5 rounded-full bg-[#111111] hover:bg-black text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? 'Cancel' : 'Post Offer'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl bg-[#111111] text-white text-sm px-3.5 py-2.5">
          {notice}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handlePost}
          className="rounded-[22px] border border-neutral-200/80 bg-[#FAFAFB] p-4 space-y-2.5"
        >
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
          <button
            type="submit"
            disabled={posting}
            className="w-full min-h-[44px] rounded-xl bg-[#111111] text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
          >
            {posting ? 'Posting…' : 'Post Collab Offer'}
          </button>
        </form>
      )}

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5" role="tablist" aria-label="Filter by deal status">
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

const DirectThreadView: React.FC<{
  thread: DirectThread;
  me: ListenerProfile;
  other: { name: string; handle: string };
  onBack: () => void;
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
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 -ml-2 rounded-full hover:bg-neutral-100 flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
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
