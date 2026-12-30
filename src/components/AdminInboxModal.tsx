/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  CalendarPlus,
  Check,
  CheckCheck,
  Copy,
  DollarSign,
  ExternalLink,
  Inbox,
  Lightbulb,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdminBookingRecord,
  AdminInquiryRecord,
  ArtistTip,
  buildSafeISODateTime,
  CommunitySuggestion,
  MemberEnrollment,
  PendingBooking,
  RadioAdSlot,
  SiteSponsor,
  TourCityContact,
  TourCityRequest,
} from '../types';
import {
  activateMembership,
  activateRadioAdSlot,
  activateSiteSponsor,
  AdminDeletableCollection,
  BIZ_CONTACT,
  deleteAdminRecord,
  subscribeAdminTourCityContacts,
  subscribeArtistTips,
  subscribeMemberships,
} from '../services/community';
import {
  subscribeAdminAdRequests,
  type AdminAdRequestRecord,
} from '../services/adRequests';
import { playIpodSound } from '../utils/ipodSounds';
import { VillaAdSpacesAdmin } from './VillaAdSpacesAdmin';

interface AdminInboxModalProps {
  currentUser: FirebaseUser | null;
  isOwnerAdmin: boolean;
  bookings: AdminBookingRecord[];
  inquiries: AdminInquiryRecord[];
  feedbackItems: CommunitySuggestion[];
  tourRequests: TourCityRequest[];
  radioAdSlots: RadioAdSlot[];
  siteSponsors: SiteSponsor[];
  lastSeenAt: string;
  unreadCount: number;
  loading?: boolean;
  onMarkAllRead: () => void;
  onSignInOwner: () => Promise<void>;
  onSignOutOwner: () => Promise<void>;
  onScheduleCalendarHold: (booking: PendingBooking) => void;
  onNotify?: (title: string, subtitle?: string) => void;
}

type InboxTab = 'all' | 'bookings' | 'inquiries' | 'feedback' | 'tour' | 'adrequests' | 'ads' | 'tips';

function classifyBooking(b: AdminBookingRecord): {
  label: string;
  accentClass: string;
} {
  const id = (b.tourId || '').toLowerCase();
  const title = (b.eventTitle || '').toLowerCase();
  const tier = (b.ticketTier || '').toLowerCase();
  if (id.startsWith('radio-') || title.includes('radio ad')) {
    return {
      label: 'Radio Ad Slot',
      accentClass: 'text-[#FF9E5E] bg-[#FF9E5E]/15 border-[#FF9E5E]/30',
    };
  }
  if (id.startsWith('sponsor-') || title.includes('sponsor')) {
    return {
      label: 'Sponsorship',
      accentClass: 'text-[#F7DF94] bg-[#F7DF94]/15 border-[#F7DF94]/30',
    };
  }
  if (id.startsWith('tip-') || tier.startsWith('tip')) {
    return {
      label: 'Tip Receipt',
      accentClass: 'text-emerald-300 bg-emerald-400/15 border-emerald-400/30',
    };
  }
  if (id.startsWith('merch-') || title.includes('merch')) {
    return {
      label: 'Merch Order',
      accentClass: 'text-sky-300 bg-sky-400/15 border-sky-400/30',
    };
  }
  if (title.includes('billboard')) {
    return {
      label: 'Billboard Ad',
      accentClass: 'text-amber-300 bg-amber-400/15 border-amber-400/30',
    };
  }
  if (title.includes('commercial')) {
    return {
      label: 'Commercial',
      accentClass: 'text-violet-300 bg-violet-400/15 border-violet-400/30',
    };
  }
  if (title.includes('collab') || title.includes('feature')) {
    return {
      label: 'Collab',
      accentClass: 'text-teal-300 bg-teal-400/15 border-teal-400/30',
    };
  }
  return {
    label: 'Book Me',
    accentClass: 'text-[#F7DF94] bg-[#F7DF94]/15 border-[#F7DF94]/35',
  };
}

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function AdminDeleteButton({
  deleting,
  confirming,
  onClick,
  className = '',
}: {
  deleting: boolean;
  confirming: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={deleting}
      onClick={onClick}
      className={`h-8 px-3 rounded-full text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${className} ${
        confirming
          ? 'bg-rose-500 text-white'
          : 'bg-white/[0.06] hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 border border-white/10'
      }`}
    >
      <Trash2 className="w-3 h-3 shrink-0" />
      <span>{deleting ? 'Removing...' : confirming ? 'Confirm Delete' : 'Delete'}</span>
    </button>
  );
}

export function AdminInboxModal({
  currentUser,
  isOwnerAdmin,
  bookings,
  inquiries,
  feedbackItems,
  tourRequests,
  radioAdSlots,
  siteSponsors,
  lastSeenAt,
  unreadCount,
  loading = false,
  onMarkAllRead,
  onSignInOwner,
  onSignOutOwner,
  onScheduleCalendarHold,
  onNotify,
}: AdminInboxModalProps) {
  const [activeTab, setActiveTab] = useState<InboxTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [artistTips, setArtistTips] = useState<ArtistTip[]>([]);
  const [memberships, setMemberships] = useState<MemberEnrollment[]>([]);
  const [adRequests, setAdRequests] = useState<AdminAdRequestRecord[]>([]);
  const [tourContacts, setTourContacts] = useState<TourCityContact[]>([]);
  const [activatingKey, setActivatingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOwnerAdmin) return;
    const unsubTips = subscribeArtistTips(
      (list) => setArtistTips(list),
      () => {}
    );
    const unsubMembers = subscribeMemberships(setMemberships);
    const unsubAdRequests = subscribeAdminAdRequests(setAdRequests, () => {});
    const unsubTourContacts = subscribeAdminTourCityContacts(setTourContacts, () => {});
    return () => {
      unsubTips?.();
      unsubMembers?.();
      unsubAdRequests?.();
      unsubTourContacts?.();
    };
  }, [isOwnerAdmin]);

  const totalTipsUsd = useMemo(
    () => artistTips.reduce((sum, tip) => sum + (Number(tip.amountUsd) || 0), 0),
    [artistTips]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredBookings = useMemo(() => {
    if (!normalizedQuery) return bookings;
    return bookings.filter((b) =>
      [b.eventTitle, b.fullName, b.email, b.phone, b.city, b.ticketTier, b.notes, b.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [bookings, normalizedQuery]);

  const filteredInquiries = useMemo(() => {
    if (!normalizedQuery) return inquiries;
    return inquiries.filter((i) =>
      [i.name, i.email, i.company, i.projectType, i.message, i.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [inquiries, normalizedQuery]);

  const filteredFeedback = useMemo(() => {
    if (!normalizedQuery) return feedbackItems;
    return feedbackItems.filter((f) =>
      [f.title, f.details, f.authorName, f.authorHandle, f.category, f.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [feedbackItems, normalizedQuery]);

  const filteredTourRequests = useMemo(() => {
    if (!normalizedQuery) return tourRequests;
    return tourRequests.filter((r) =>
      [r.city, r.stateOrCountry, r.songTitle, r.fanName, r.fanHandle]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [tourRequests, normalizedQuery]);

  const filteredAds = useMemo(() => {
    if (!normalizedQuery) return radioAdSlots;
    return radioAdSlots.filter((a) =>
      [a.stationOrBrand, a.adCopy, a.slotPlan, a.websiteUrl]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [radioAdSlots, normalizedQuery]);

  const filteredSponsors = useMemo(() => {
    const real = siteSponsors.filter((s) => s.sponsorId !== 'featured-thewclubbiggs-llc');
    if (!normalizedQuery) return real;
    return real.filter((s) =>
      [s.brandName, s.tagline, s.slotTier, s.websiteUrl]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [siteSponsors, normalizedQuery]);

  const filteredAdRequests = useMemo(() => {
    if (!normalizedQuery) return adRequests;
    return adRequests.filter((r) =>
      [r.name, r.contact, r.brandLink, r.packageName, r.message, r.status, r.requestId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [adRequests, normalizedQuery]);

  const filteredTourContacts = useMemo(() => {
    if (!normalizedQuery) return tourContacts;
    return tourContacts.filter((c) =>
      [c.city, c.stateOrCountry, c.contact, c.requestId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [tourContacts, normalizedQuery]);

  const filteredTips = useMemo(() => {
    if (!normalizedQuery) return artistTips;
    return artistTips.filter((t) =>
      [t.supporterName, t.supporterHandle, t.note, t.paymentMethod, String(t.amountUsd)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [artistTips, normalizedQuery]);

  const pendingAds = filteredAds.filter((a) => a.active !== true);
  const liveAds = filteredAds.filter((a) => a.active === true);
  const pendingSponsors = filteredSponsors.filter((sp) => sp.active !== true);
  const liveSponsors = filteredSponsors.filter((sp) => sp.active === true);
  const pendingMembers = memberships.filter((m) => m.status !== 'active');

  const handleActivate = async (key: string, work: () => Promise<void>, label: string) => {
    setActivatingKey(key);
    try {
      await work();
      playIpodSound('confirm');
      onNotify?.('Activated', `${label} is live now (payment confirmed by you)`);
    } catch (err) {
      console.warn('Activate error:', err);
      onNotify?.('Could Not Activate', 'Publish the updated Firestore rules and sign in as owner, then try again');
    } finally {
      setActivatingKey(null);
    }
  };

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    playIpodSound('click');
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleDelete = async (collectionName: AdminDeletableCollection, docId: string) => {
    const key = `${collectionName}:${docId}`;
    if (confirmDeleteKey !== key) {
      setConfirmDeleteKey(key);
      playIpodSound('click');
      return;
    }
    setDeletingKey(key);
    try {
      await deleteAdminRecord(collectionName, docId);
      setConfirmDeleteKey(null);
      playIpodSound('confirm');
      onNotify?.('Entry Removed', 'Deleted from your Firestore database');
    } catch (err) {
      console.warn('Delete admin record error:', err);
      onNotify?.('Could Not Delete', 'Please verify you are signed in as the owner account');
    } finally {
      setDeletingKey(null);
    }
  };

  const handleOwnerLogin = async () => {
    setSigningIn(true);
    setSignInError(null);
    try {
      await onSignInOwner();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.';
      setSignInError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  // ===========================================================================
  // AUTH GATE (Non-owner or signed-out state)
  // ===========================================================================
  if (!isOwnerAdmin) {
    return (
      <div className="py-6 sm:py-10 max-w-md mx-auto text-center space-y-5 animate-fadeIn">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#F7DF94]/25 to-[#C89B2D]/15 border border-[#F7DF94]/40 flex items-center justify-center shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
          <Lock className="w-6 h-6 text-[#F7DF94]" strokeWidth={2.2} />
        </div>

        <div className="space-y-1.5">
          <h2
            className="text-xl sm:text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Owner Bookings Inbox
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Private live inbox for bookings, contact form messages, feedback, tour city requests,
            radio ad slots, sponsorships, and tips.
          </p>
        </div>

        {currentUser && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-left text-xs text-amber-100 space-y-1">
            <div className="font-semibold text-amber-200">Signed in as {currentUser.email}</div>
            <p className="text-amber-100/80 leading-relaxed">
              This account is not authorized as the site owner. Please switch to{' '}
              <strong className="text-white">Vtro6tv@gmail.com</strong> or{' '}
              <strong className="text-white">biggs717o@gmail.com</strong>.
            </p>
          </div>
        )}

        {signInError && (
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {signInError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={signingIn}
            onClick={handleOwnerLogin}
            className="w-full sm:w-auto px-5 h-11 rounded-full bg-gradient-to-b from-[#F7DF94] to-[#C89B2D] hover:from-[#FCE9AB] hover:to-[#D9AA38] text-[#141008] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_22px_rgba(212,175,55,0.3)] transition-transform active:scale-95"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={2.4} />
            <span>
              {signingIn
                ? 'Signing In...'
                : currentUser
                ? 'Switch to Owner Google Account'
                : 'Sign In with Owner Google Account'}
            </span>
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={() => {
                playIpodSound('click');
                onSignOutOwner().catch(() => {});
              }}
              className="w-full sm:w-auto px-4 h-11 rounded-full bg-white/10 hover:bg-white/16 text-white border border-white/20 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // AUTHENTICATED OWNER INBOX DASHBOARD
  // ===========================================================================
  const isNewEntry = (createdAt?: string) => {
    if (!createdAt) return false;
    if (!lastSeenAt) return true;
    return createdAt > lastSeenAt;
  };

  const totalInboxCount =
    bookings.length +
    inquiries.length +
    feedbackItems.length +
    tourRequests.length +
    adRequests.length +
    tourContacts.length;

  return (
    <div className="space-y-4 pb-8 text-slate-100 animate-fadeIn">
      {/* Top Owner Status & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[13px] font-mono text-emerald-300 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Owner Live Feed · {currentUser?.email}</span>
          </div>
          <h2
            className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Owner Inbox · Bookings, Contact, Feedback &amp; Tour
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => {
                playIpodSound('confirm');
                onMarkAllRead();
              }}
              className="h-9 px-3.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Mark Read ({unreadCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playIpodSound('click');
              onSignOutOwner().catch(() => {});
            }}
            className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* 4 Compact Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-2xl border border-[#F7DF94]/30 bg-white/[0.04] px-3.5 py-3">
          <div className="text-[13px] font-mono text-slate-400">Bookings &amp; Orders</div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-white">{bookings.length}</span>
            {unreadCount > 0 && (
              <span className="text-[13px] font-mono font-bold text-[#F7DF94]">
                {unreadCount} new
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-3">
          <div className="text-[13px] font-mono text-slate-400">Contact &amp; Inquiries</div>
          <div className="mt-1 text-2xl font-bold text-white tabular-nums">{inquiries.length}</div>
        </div>

        <div className="rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-3">
          <div className="text-[13px] font-mono text-slate-400">Feedback &amp; Tour Req</div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-white">{feedbackItems.length}</span>
            <span className="text-[13px] font-mono text-sky-300">
              · {tourRequests.length} cities
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/12 bg-white/[0.04] px-3.5 py-3">
          <div className="text-[13px] font-mono text-slate-400">Live Ads &amp; Tips</div>
          <div className="mt-1 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-bold text-emerald-300">
              ${totalTipsUsd.toLocaleString()}
            </span>
            <span className="text-[13px] font-mono text-slate-400">
              · {radioAdSlots.filter((a) => a.active === true).length + siteSponsors.filter((sp) => sp.active === true && sp.sponsorId !== 'featured-thewclubbiggs-llc').length} live · {pendingAds.length + pendingSponsors.length + pendingMembers.length} pending
            </span>
          </div>
        </div>
      </div>

      {/* Search & Category Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${totalInboxCount})` },
              { id: 'bookings', label: `Bookings (${bookings.length})` },
              { id: 'inquiries', label: `Contact (${inquiries.length})` },
              { id: 'feedback', label: `Feedback (${feedbackItems.length})` },
              { id: 'tour', label: `Tour Req (${tourRequests.length + tourContacts.length})` },
              { id: 'adrequests', label: `Ad Requests (${adRequests.length})` },
              {
                id: 'ads',
                label: `Ads & Sponsors (${radioAdSlots.length + siteSponsors.length})`,
              },
              { id: 'tips', label: `Tips (${artistTips.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playIpodSound('click');
                setActiveTab(tab.id);
              }}
              className={`h-8 px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#F7DF94] text-[#141008]'
                  : 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 border border-white/12'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, city, email..."
            aria-label="Search owner inbox"
            className="w-full h-9 pl-8 pr-8 rounded-full bg-white/[0.07] border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F7DF94]/70"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-xs text-slate-400">
          Syncing live activity from Firestore...
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 1: BOOKINGS, AD INVOICES, SPONSORSHIPS & ORDERS               */}
      {/* ===================================================================== */}
      {(activeTab === 'all' || activeTab === 'bookings') && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-[#F7DF94] font-semibold">
            Bookings &amp; Order Submissions ({filteredBookings.length})
          </h3>

          {filteredBookings.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center space-y-1.5">
              <Inbox className="w-6 h-6 text-slate-500 mx-auto" />
              <div className="text-xs font-semibold text-slate-300">
                {normalizedQuery ? 'No bookings match your search.' : 'No bookings received yet.'}
              </div>
              <p className="text-[13px] text-slate-400 max-w-sm mx-auto">
                Book Me requests, Radio Ad Slots, Sponsorships, Billboards, Commercials, Collabs,
                and Merch orders appear here live.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredBookings.map((item) => {
                const badge = classifyBooking(item);
                const fresh = isNewEntry(item.createdAt);
                const deleteKey = `event_bookings:${item.id}`;
                const isConfirming = confirmDeleteKey === deleteKey;
                const copySummary = [
                  `${badge.label}: ${item.eventTitle}`,
                  `Ref: ${item.id}`,
                  `Client: ${item.fullName} (${item.email})`,
                  item.phone ? `Phone: ${item.phone}` : null,
                  item.city ? `City/Location: ${item.city}` : null,
                  `Tier/Budget: ${item.ticketTier}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`,
                  item.notes ? `Notes: ${item.notes}` : null,
                  `Submitted: ${formatTimestamp(item.createdAt)}`,
                ]
                  .filter(Boolean)
                  .join('\n');

                const mailSubject = encodeURIComponent(
                  `Re: ${item.eventTitle} (${BIZ_CONTACT.legalName} · Ref ${item.id.slice(0, 12)})`
                );
                const mailBody = encodeURIComponent(
                  `Hey ${item.fullName},\n\nThanks for reaching out regarding "${item.eventTitle}" (${item.ticketTier}). Let's lock in the details!\n\n— Michael Morris (Mrbiggs717o)\n${BIZ_CONTACT.legalName}`
                );

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                      fresh
                        ? 'border-[#F7DF94]/50 bg-gradient-to-br from-[#F7DF94]/[0.08] via-white/[0.04] to-transparent'
                        : 'border-white/12 bg-white/[0.035]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`text-[12px] font-mono font-bold px-2 py-0.5 rounded-md border ${badge.accentClass}`}
                          >
                            {badge.label}
                          </span>
                          {fresh && (
                            <span className="text-[12px] font-mono font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-400 text-[#071A12]">
                              NEW
                            </span>
                          )}
                          <span className="text-[13px] font-mono text-slate-400 tabular-nums">
                            {formatTimestamp(item.createdAt)}
                          </span>
                        </div>
                        <h4 className="text-sm sm:text-[15px] font-bold text-white leading-snug">
                          {item.eventTitle}
                        </h4>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono font-bold text-[#F7DF94] tabular-nums">
                          {item.ticketTier}
                          {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                        </div>
                        <div className="text-[12px] font-mono text-slate-500">
                          Ref: {item.id.slice(0, 14)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-200 bg-black/30 rounded-xl px-3 py-2 border border-white/[0.08]">
                      <span className="font-semibold text-white">{item.fullName}</span>
                      <a
                        href={`mailto:${item.email}?subject=${mailSubject}&body=${mailBody}`}
                        className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 hover:underline"
                      >
                        <Mail className="w-3 h-3 shrink-0" />
                        <span>{item.email}</span>
                      </a>
                      {item.phone && (
                        <a
                          href={`tel:${item.phone}`}
                          className="inline-flex items-center gap-1 text-emerald-300 hover:underline tabular-nums"
                        >
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{item.phone}</span>
                        </a>
                      )}
                      {item.city && (
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{item.city}</span>
                        </span>
                      )}
                    </div>

                    {item.notes && (
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {item.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.08]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={`mailto:${item.email}?subject=${mailSubject}&body=${mailBody}`}
                          onClick={() => playIpodSound('click')}
                          className="h-8 px-3 rounded-full bg-[#F7DF94] hover:bg-[#FCE9AB] text-[#141008] text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Mail className="w-3 h-3 shrink-0" />
                          <span>Reply Email</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => {
                            playIpodSound('click');
                            const tomorrow = new Date(Date.now() + 86400000 * 3)
                              .toISOString()
                              .split('T')[0];
                            const { startISO, endISO } = buildSafeISODateTime(
                              tomorrow,
                              '18:00',
                              120
                            );
                            onScheduleCalendarHold({
                              type: 'tour',
                              summary: `${item.eventTitle} — ${item.fullName}`,
                              description: copySummary,
                              location: item.city || 'Nashville, TN / Remote',
                              startDateTime: startISO,
                              endDateTime: endISO,
                              displayDate: tomorrow,
                              displayTime: '18:00 (2 hrs)',
                              attendeeEmail: item.email,
                            });
                          }}
                          className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3 h-3 text-[#F7DF94] shrink-0" />
                          <span>Add to Calendar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyText(item.id, copySummary)}
                          className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3 text-slate-300" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <AdminDeleteButton
                        deleting={deletingKey === deleteKey}
                        confirming={isConfirming}
                        onClick={() => handleDelete('event_bookings', item.id)}
                        className="whitespace-nowrap"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 2: CONTACT FORM RESPONSES & BRAND INQUIRIES                   */}
      {/* ===================================================================== */}
      {(activeTab === 'all' || activeTab === 'inquiries') && (
        <section className="space-y-2.5 pt-1">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-sky-300 font-semibold">
            Contact Form Responses &amp; Inquiries ({filteredInquiries.length})
          </h3>

          {filteredInquiries.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
              {normalizedQuery
                ? 'No contact messages match your search.'
                : 'No contact form responses yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredInquiries.map((inq) => {
                const fresh = isNewEntry(inq.createdAt);
                const deleteKey = `inquiries:${inq.id}`;
                const isConfirming = confirmDeleteKey === deleteKey;
                const mailSubject = encodeURIComponent(
                  `Re: ${inq.projectType || 'Contact Message'} — ${BIZ_CONTACT.legalName}`
                );

                return (
                  <article
                    key={inq.id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      fresh
                        ? 'border-sky-400/50 bg-sky-400/[0.08]'
                        : 'border-white/12 bg-white/[0.035]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[12px] font-mono font-bold px-2 py-0.5 rounded-md border text-sky-200 bg-sky-500/15 border-sky-400/30">
                            {inq.projectType || 'Contact Inquiry'}
                          </span>
                          {fresh && (
                            <span className="text-[12px] font-mono font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-400 text-[#071A12]">
                              NEW
                            </span>
                          )}
                          <span className="text-[13px] font-mono text-slate-400 tabular-nums">
                            {formatTimestamp(inq.createdAt)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-white">
                          {inq.name}
                          {inq.company ? (
                            <span className="font-normal text-slate-300"> · {inq.company}</span>
                          ) : null}
                        </div>
                      </div>

                      <a
                        href={`mailto:${inq.email}?subject=${mailSubject}`}
                        className="text-xs text-sky-300 hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <Mail className="w-3 h-3" />
                        <span>{inq.email}</span>
                      </a>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                      {inq.message}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.08]">
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`mailto:${inq.email}?subject=${mailSubject}`}
                          onClick={() => playIpodSound('click')}
                          className="h-8 px-3 rounded-full bg-sky-400 hover:bg-sky-300 text-[#071525] text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MessageSquare className="w-3 h-3 shrink-0" />
                          <span>Reply</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              inq.id,
                              `${inq.name}${inq.company ? ` (${inq.company})` : ''} <${inq.email}>\nType: ${inq.projectType || 'Contact'}\n${inq.message}`
                            )
                          }
                          className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === inq.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <AdminDeleteButton
                        deleting={deletingKey === deleteKey}
                        confirming={isConfirming}
                        onClick={() => handleDelete('inquiries', inq.id)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 3: FEEDBACK & SITE SUGGESTIONS                                */}
      {/* ===================================================================== */}
      {(activeTab === 'all' || activeTab === 'feedback') && (
        <section className="space-y-2.5 pt-1">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-[#FF9E5E] font-semibold flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Site Feedback &amp; Suggestions ({filteredFeedback.length})</span>
          </h3>

          {filteredFeedback.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
              {normalizedQuery ? 'No feedback matches your search.' : 'No feedback submitted yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredFeedback.map((fb) => {
                const fresh = isNewEntry(fb.createdAt);
                const deleteKey = `community_suggestions:${fb.id}`;
                const isConfirming = confirmDeleteKey === deleteKey;
                return (
                  <article
                    key={fb.id}
                    className={`rounded-2xl border p-4 space-y-2 ${
                      fresh
                        ? 'border-[#FF9E5E]/50 bg-[#FF9E5E]/[0.08]'
                        : 'border-white/12 bg-white/[0.035]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[12px] font-mono font-bold px-2 py-0.5 rounded-md border text-[#FFB380] bg-[#FF9E5E]/15 border-[#FF9E5E]/30">
                            {fb.category}
                          </span>
                          {fresh && (
                            <span className="text-[12px] font-mono font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-400 text-[#071A12]">
                              NEW
                            </span>
                          )}
                          <span className="text-[13px] font-mono text-slate-400 tabular-nums">
                            {formatTimestamp(fb.createdAt)}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white">{fb.title}</h4>
                        <div className="text-[13px] text-slate-400">
                          From <strong className="text-slate-200">{fb.authorName}</strong>{' '}
                          <span className="font-mono text-[#F7DF94]">{fb.authorHandle}</span> ·{' '}
                          {fb.upvotes} {fb.upvotes === 1 ? 'vote' : 'votes'}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                      {fb.details}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            fb.id,
                            `Feedback (${fb.category}): ${fb.title}\nBy: ${fb.authorName} (${fb.authorHandle})\n${fb.details}`
                          )
                        }
                        className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === fb.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <AdminDeleteButton
                        deleting={deletingKey === deleteKey}
                        confirming={isConfirming}
                        onClick={() => handleDelete('community_suggestions', fb.id)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 4: TOUR CITY & SONG REQUESTS                                  */}
      {/* ===================================================================== */}
      {(activeTab === 'all' || activeTab === 'tour') && (
        <section className="space-y-2.5 pt-1">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-teal-300 font-semibold flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>Tour City &amp; Song Requests ({filteredTourRequests.length})</span>
          </h3>

          {filteredTourRequests.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
              {normalizedQuery
                ? 'No tour requests match your search.'
                : 'No tour city requests yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTourRequests.map((req) => {
                const fresh = isNewEntry(req.createdAt);
                const deleteKey = `tour_city_requests:${req.requestId}`;
                const isConfirming = confirmDeleteKey === deleteKey;
                const cityLabel = req.stateOrCountry
                  ? `${req.city}, ${req.stateOrCountry}`
                  : req.city;
                return (
                  <article
                    key={req.requestId}
                    className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      fresh
                        ? 'border-teal-400/50 bg-teal-400/[0.08]'
                        : 'border-white/12 bg-white/[0.035]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[12px] font-mono font-bold px-2 py-0.5 rounded-md border text-teal-200 bg-teal-500/15 border-teal-400/30">
                          Tour Request
                        </span>
                        {fresh && (
                          <span className="text-[12px] font-mono font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-400 text-[#071A12]">
                            NEW
                          </span>
                        )}
                        <span className="text-[13px] font-mono text-slate-400 tabular-nums">
                          {formatTimestamp(req.createdAt)}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white">{cityLabel}</div>
                      <div className="text-xs text-slate-300">
                        Song: <span className="text-[#F7DF94] font-semibold">{req.songTitle}</span>
                        {req.fanName ? (
                          <span className="text-slate-400"> · Requested by {req.fanName}</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            req.requestId,
                            `Tour Request: ${cityLabel}\nSong: ${req.songTitle}${req.fanName ? `\nFan: ${req.fanName}` : ''}`
                          )
                        }
                        className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === req.requestId ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <AdminDeleteButton
                        deleting={deletingKey === deleteKey}
                        confirming={isConfirming}
                        onClick={() => handleDelete('tour_city_requests', req.requestId)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {filteredTourContacts.length > 0 && (
            <div className="space-y-2 pt-1">
              <h4 className="text-[13px] font-mono uppercase tracking-[0.14em] text-teal-200/80 font-semibold">
                City Vote Contacts ({filteredTourContacts.length})
              </h4>
              {filteredTourContacts.map((c) => {
                const deleteKey = `tour_city_contacts:${c.contactId}`;
                const isConfirming = confirmDeleteKey === deleteKey;
                const isEmail = c.contact.includes('@');
                return (
                  <article
                    key={c.contactId}
                    className="rounded-2xl border border-teal-400/25 bg-teal-400/[0.05] p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-bold text-white">
                        {c.city}
                        {c.stateOrCountry ? `, ${c.stateOrCountry}` : ''}
                      </div>
                      <a
                        href={isEmail ? `mailto:${c.contact}` : `tel:${c.contact}`}
                        className="inline-flex items-center gap-1 text-xs text-sky-300 hover:underline break-all"
                      >
                        {isEmail ? <Mail className="w-3 h-3 shrink-0" /> : <Phone className="w-3 h-3 shrink-0" />}
                        <span>{c.contact}</span>
                      </a>
                      <div className="text-[12px] font-mono text-slate-400 tabular-nums">
                        {formatTimestamp(c.createdAt)} · vote {c.requestId}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            c.contactId,
                            `City Vote Contact: ${c.city}${c.stateOrCountry ? `, ${c.stateOrCountry}` : ''}\nContact: ${c.contact}\nVote: ${c.requestId}`
                          )
                        }
                        className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === c.contactId ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <AdminDeleteButton
                        deleting={deletingKey === deleteKey}
                        confirming={isConfirming}
                        onClick={() => handleDelete('tour_city_contacts', c.contactId)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 4B: PAID AD REQUESTS (ad_requests, pending payment)          */}
      {/* ===================================================================== */}
      {(activeTab === 'all' || activeTab === 'adrequests') && (
        <section className="space-y-2.5 pt-1">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-amber-300 font-semibold flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5" />
            <span>Paid Ad Requests ({filteredAdRequests.length})</span>
          </h3>
          {filteredAdRequests.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
              {normalizedQuery
                ? 'No ad requests match your search.'
                : 'No paid ad requests yet. Advertise-with-Biggs requests land here, pending payment.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAdRequests.map((req) => {
                const fresh = isNewEntry(req.createdAt);
                const deleteKey = `ad_requests:${req.requestId}`;
                const isConfirming = confirmDeleteKey === deleteKey;
                const copySummary = [
                  `Ad Request: ${req.packageName} (${req.name})`,
                  `Ref: ${req.requestId}`,
                  `Contact: ${req.contact}`,
                  `Brand: ${req.brandLink}`,
                  `Tier: $${req.tierUsd.toLocaleString()} x ${req.adCount} · $${req.priceUsd.toLocaleString()} · ${req.durationHours}h${req.exclusiveTakeover ? ' · takeover' : ''}`,
                  `Starts: ${formatTimestamp(req.startsAt)}`,
                  req.message ? `Message: ${req.message}` : null,
                  `Status: ${req.status}`,
                ]
                  .filter(Boolean)
                  .join('\n');
                return (
                  <article
                    key={req.requestId}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      fresh
                        ? 'border-amber-400/50 bg-amber-400/[0.08]'
                        : 'border-white/12 bg-white/[0.035]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[12px] font-mono font-bold px-2 py-0.5 rounded-md border text-amber-200 bg-amber-500/15 border-amber-400/30">
                            {req.status || 'pending-payment'}
                          </span>
                          {fresh && (
                            <span className="text-[12px] font-mono font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-400 text-[#071A12]">
                              NEW
                            </span>
                          )}
                          <span className="text-[13px] font-mono text-slate-400 tabular-nums">
                            {formatTimestamp(req.createdAt)}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-white">
                          {req.name} · {req.packageName}
                        </div>
                        <div className="text-xs text-slate-300">
                          ${req.tierUsd.toLocaleString()} tier × {req.adCount} · $
                          {req.priceUsd.toLocaleString()} · {req.durationHours}h
                          {req.exclusiveTakeover ? ' · exclusive takeover' : ''} · starts{' '}
                          {formatTimestamp(req.startsAt)}
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-xs">
                        <div className="font-semibold text-sky-300 break-all">{req.contact}</div>
                        {req.brandLink && /^https?:\/\//i.test(req.brandLink) && (
                          <a
                            href={req.brandLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[13px] text-sky-300 hover:underline break-all"
                          >
                            <span>{req.brandLink}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
                    {req.message && (
                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                        {req.message}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => handleCopyText(req.requestId, copySummary)}
                        className="h-8 px-3 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-slate-200 text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === req.requestId ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <AdminDeleteButton
                        deleting={deletingKey === deleteKey}
                        confirming={isConfirming}
                        onClick={() => handleDelete('ad_requests', req.requestId)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECTION 5: LIVE RADIO AD SLOTS & MAIN PAGE SPONSORS                   */}
      {/* ===================================================================== */}
      {activeTab === 'ads' && (
        <div className="space-y-4">
          <VillaAdSpacesAdmin />
          {pendingAds.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-amber-300 font-semibold">
                Pending Radio Ads — activate only after Cash App payment confirms ({pendingAds.length})
              </h3>
              <div className="space-y-2">
                {pendingAds.map((slot) => (
                  <div key={slot.slotId} className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.06] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-bold text-white">{slot.stationOrBrand} · ${slot.rateUsd.toLocaleString()} · {slot.slotPlan}</div>
                      <p className="text-xs text-slate-300">{slot.adCopy}</p>
                      <p className="text-[12px] text-amber-200/80">Requested start {slot.startsAt?.slice(0, 10)} · up to 2 hrs once activated</p>
                    </div>
                    <button
                      type="button"
                      disabled={activatingKey === `radio:${slot.slotId}`}
                      onClick={() => void handleActivate(`radio:${slot.slotId}`, () => activateRadioAdSlot(slot), slot.stationOrBrand)}
                      className="min-h-11 px-4 rounded-full bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-[13px] font-black cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {activatingKey === `radio:${slot.slotId}` ? 'Activating...' : 'Payment Confirmed · Activate'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="space-y-2.5">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-[#FF9E5E] font-semibold flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              <span>Live On-Air Radio Ad Slots ({liveAds.length})</span>
            </h3>
            {liveAds.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
                No active radio ad slots right now.
              </div>
            ) : (
              <div className="space-y-2">
                {liveAds.map((slot) => {
                  const deleteKey = `radio_ad_slots:${slot.slotId}`;
                  const isConfirming = confirmDeleteKey === deleteKey;
                  return (
                    <div
                      key={slot.slotId}
                      className="rounded-2xl border border-white/12 bg-white/[0.035] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">{slot.stationOrBrand}</span>
                          <span className="text-[13px] font-mono font-bold text-[#F7DF94] tabular-nums">
                            ${slot.rateUsd.toLocaleString()} · {slot.slotPlan} ({slot.durationUnits})
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">{slot.adCopy}</p>
                        {slot.websiteUrl && /^https?:\/\//i.test(slot.websiteUrl) && (
                          <a
                            href={slot.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[13px] text-sky-300 hover:underline"
                          >
                            <span>{slot.websiteUrl}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={deletingKey === deleteKey}
                        onClick={() => handleDelete('radio_ad_slots', slot.slotId)}
                        className={`h-8 px-3 rounded-full text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                          isConfirming
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/[0.06] hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 border border-white/10'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isConfirming ? 'Confirm Remove' : 'Remove Live Ad'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {pendingSponsors.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-amber-300 font-semibold">
                Pending Sponsors — activate only after Cash App payment confirms ({pendingSponsors.length})
              </h3>
              <div className="space-y-2">
                {pendingSponsors.map((sp) => (
                  <div key={sp.sponsorId} className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.06] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-bold text-white">{sp.brandName} · {sp.slotTier}{sp.rateUsd ? ` · $${sp.rateUsd.toLocaleString()}` : ''}</div>
                      <p className="text-xs text-slate-300">{sp.tagline}</p>
                      <p className="text-[12px] text-amber-200/80">Requested start {sp.startsAt?.slice(0, 10)} · up to 2 hrs once activated</p>
                    </div>
                    <button
                      type="button"
                      disabled={activatingKey === `sponsor:${sp.sponsorId}`}
                      onClick={() => void handleActivate(`sponsor:${sp.sponsorId}`, () => activateSiteSponsor(sp), sp.brandName)}
                      className="min-h-11 px-4 rounded-full bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-[13px] font-black cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {activatingKey === `sponsor:${sp.sponsorId}` ? 'Activating...' : 'Payment Confirmed · Activate'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          {pendingMembers.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-amber-300 font-semibold">
                Pending VIP Memberships — activate only after Cash App payment confirms ({pendingMembers.length})
              </h3>
              <div className="space-y-2">
                {pendingMembers.map((m) => (
                  <div key={m.memberId} className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.06] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-bold text-white">{m.fullName} (@{m.handle}) · {m.tier}{m.priceUsd ? ` · $${m.priceUsd.toLocaleString()}` : ''}</div>
                      <p className="text-xs text-slate-300">{m.email}</p>
                    </div>
                    <button
                      type="button"
                      disabled={activatingKey === `member:${m.memberId}`}
                      onClick={() => void handleActivate(`member:${m.memberId}`, () => activateMembership(m.memberId), m.fullName)}
                      className="min-h-11 px-4 rounded-full bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-[13px] font-black cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {activatingKey === `member:${m.memberId}` ? 'Activating...' : 'Payment Confirmed · Activate VIP'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="space-y-2.5">
            <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-[#F7DF94] font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Live Main Page Sponsors ({liveSponsors.length})</span>
            </h3>
            {liveSponsors.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
                No active site sponsors right now.
              </div>
            ) : (
              <div className="space-y-2">
                {liveSponsors.map((sp) => {
                  const deleteKey = `site_sponsors:${sp.sponsorId}`;
                  const isConfirming = confirmDeleteKey === deleteKey;
                  return (
                    <div
                      key={sp.sponsorId}
                      className="rounded-2xl border border-white/12 bg-white/[0.035] p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">{sp.brandName}</span>
                          <span className="text-[13px] font-mono text-[#F7DF94]">{sp.slotTier}</span>
                        </div>
                        <p className="text-xs text-slate-300">{sp.tagline}</p>
                        {sp.websiteUrl && /^https?:\/\//i.test(sp.websiteUrl) && (
                          <a
                            href={sp.websiteUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[13px] text-sky-300 hover:underline"
                          >
                            <span>{sp.websiteUrl}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={deletingKey === deleteKey}
                        onClick={() => handleDelete('site_sponsors', sp.sponsorId)}
                        className={`h-8 px-3 rounded-full text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                          isConfirming
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/[0.06] hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 border border-white/10'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{isConfirming ? 'Confirm Remove' : 'Remove Sponsor'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION 6: ARTIST TIPS                                                */}
      {/* ===================================================================== */}
      {activeTab === 'tips' && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-emerald-300 font-semibold flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5" />
            <span>Artist Tips ({filteredTips.length} · ${totalTipsUsd.toLocaleString()})</span>
          </h3>
          {filteredTips.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-xs text-slate-400">
              No tips logged yet.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTips.map((tip) => (
                <div
                  key={tip.tipId}
                  className="rounded-2xl border border-white/12 bg-white/[0.035] p-3.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{tip.supporterName}</span>
                      <span className="text-xs font-mono font-bold text-emerald-300 tabular-nums">
                        ${tip.amountUsd} · {tip.paymentMethod}
                      </span>
                    </div>
                    {tip.note && <p className="text-xs text-slate-300 mt-0.5">{tip.note}</p>}
                  </div>
                  <span className="text-[13px] font-mono text-slate-400 tabular-nums">
                    {formatTimestamp(tip.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
