/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  DollarSign,
  ExternalLink,
  Link2,
  MapPin,
  Search,
  Send,
  Share2,
  Star,
  User,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  ModalType,
  POPULAR_TALENT_CITIES,
  ProfileReview,
  TALENT_CATEGORIES,
  TalentPortfolioItem,
  TalentSocialPlatform,
  UgcBooking,
} from '../types';
import {
  buildSocialProfileUrl,
  isSafeHttpUrl,
  submitTalentBookingInquiry,
} from '../services/talent';
import { computeProfileRatingStats } from '../services/profileReviews';
import {
  BRAND_PROFILE_LABEL,
  buildBrandedProfileDisplay,
  buildShareableProfileUrl,
  formatAtHandle,
} from '../services/profileLinks';
import { ProfileReviewsSection } from './ProfileReviewsSection';
import {
  BookingCreatorTarget,
  BookingServicePreset,
  UgcBookingModal,
  UgcProjectDashboard,
} from './UgcBookingPlannerSection';
import { MarketplaceFeaturedListingsSection } from './MarketplaceFeaturedListingsSection';
import { CollabBundlesSection } from './CollabBundlesSection';
import { CollabOffersBoard } from './CollabOffersBoard';
import { UgcAdExchangeWorkspace } from './UgcAdExchangeWorkspace';
import { UgcCashPayPanel } from './UgcCashPayPanel';
import { shareFeatureLink } from '../utils/shareFeature';
import { ToyTone } from './ToyIconPlate';

interface TalentMarketplaceModalProps {
  currentProfile: ListenerProfile | null;
  profiles: ListenerProfile[];
  portfolioItems: TalentPortfolioItem[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  isVipMember?: boolean;
  dealsBoardSlot?: React.ReactNode;
  onBookingCompleted?: (booking: UgcBooking) => Promise<void> | void;
  onNavigateModal: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

interface TalentCreatorEntry {
  profileId: string;
  displayName: string;
  handle: string;
  avatarTone: ToyTone;
  avatarDataUrl?: string;
  city: string;
  primaryTalent: string;
  secondaryTalent: string;
  talentHeadline: string;
  preferredSplitPct?: number;
  socialLinks: { platform: TalentSocialPlatform; label: string; handle: string; url: string }[];
  works: TalentPortfolioItem[];
  totalEndorsements: number;
}

const TONE_GRADIENTS: Record<ToyTone, string> = {
  orange: 'linear-gradient(145deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(145deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(145deg, #60A5FA 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(145deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(145deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(145deg, #FCD34D 0%, #D97706 100%)',
  sand: 'linear-gradient(145deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(145deg, #475569 0%, #0F172A 100%)',
};

const SOCIAL_LABELS: Record<TalentSocialPlatform, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  website: 'Website',
};

function normalizeCityKey(city: string): string {
  return city.trim().toLowerCase();
}

export const TalentMarketplaceModal: React.FC<TalentMarketplaceModalProps> = ({
  currentProfile,
  profiles,
  portfolioItems,
  profileReviews = [],
  ugcBookings = [],
  isVipMember = false,
  dealsBoardSlot,
  onBookingCompleted,
  onNavigateModal,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [viewMode, setViewMode] = useState<'exchange' | 'pay' | 'creators' | 'planner'>('exchange');
  const [cashRecipientId, setCashRecipientId] = useState<string | null>(null);
  const [bookingTarget, setBookingTarget] = useState<BookingCreatorTarget | null>(null);
  const [bookingPreset, setBookingPreset] = useState<BookingServicePreset | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);

  // Direct booking/collab inquiry state inside creator detail lightbox
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inqName, setInqName] = useState(currentProfile?.displayName || '');
  const [inqEmail, setInqEmail] = useState('');
  const [inqCityOrBrand, setInqCityOrBrand] = useState(currentProfile?.city || '');
  const [inqMessage, setInqMessage] = useState('');
  const [inqSending, setInqSending] = useState(false);
  const [inqSent, setInqSent] = useState(false);

  // Build unified directory of creators from both listener_profiles (with talent/skills/works) and talent_portfolio_items
  const allCreators = useMemo<TalentCreatorEntry[]>(() => {
    const map = new Map<string, TalentCreatorEntry>();

    const worksByProfile = new Map<string, TalentPortfolioItem[]>();
    for (const item of portfolioItems) {
      const list = worksByProfile.get(item.profileId) || [];
      list.push(item);
      worksByProfile.set(item.profileId, list);
    }

    const pushSocial = (
      target: TalentCreatorEntry['socialLinks'],
      platform: TalentSocialPlatform,
      rawHandle?: string,
      rawUrl?: string
    ) => {
      const handle = (rawHandle || '').trim();
      const url = isSafeHttpUrl(rawUrl)
        ? rawUrl!
        : buildSocialProfileUrl(platform, handle);
      if (!url) return;
      if (target.some((s) => s.platform === platform && s.url === url)) return;
      target.push({
        platform,
        label: SOCIAL_LABELS[platform],
        handle: handle || url.replace(/^https?:\/\//i, '').slice(0, 28),
        url,
      });
    };

    // 1. Add profiles that have talent info or portfolio items
    for (const p of profiles) {
      const works = worksByProfile.get(p.profileId) || [];
      const hasTalentSignal = Boolean(
        p.primaryTalent ||
          p.secondaryTalent ||
          p.talentHeadline ||
          works.length > 0
      );
      if (!hasTalentSignal) continue;

      const socials: TalentCreatorEntry['socialLinks'] = [];
      pushSocial(socials, 'instagram', p.socialLinks?.instagram || p.socialHandle);
      pushSocial(socials, 'tiktok', p.socialLinks?.tiktok);
      pushSocial(socials, 'x', p.socialLinks?.x);
      pushSocial(socials, 'youtube', p.socialLinks?.youtube);
      pushSocial(socials, 'website', p.socialLinks?.website, p.socialLinks?.website);
      for (const w of works) {
        pushSocial(socials, w.socialPlatform, w.socialHandle, w.socialUrl);
      }

      map.set(p.profileId, {
        profileId: p.profileId,
        displayName: p.displayName,
        handle: p.handle,
        avatarTone: p.avatarTone,
        avatarDataUrl: p.avatarDataUrl || works[0]?.avatarDataUrl,
        city: (p.city || works[0]?.city || 'Remote').trim(),
        primaryTalent: p.primaryTalent || works[0]?.talentCategory || 'Creative',
        secondaryTalent: p.secondaryTalent || '',
        talentHeadline: p.talentHeadline || p.tagline || works[0]?.title || '',
        preferredSplitPct: p.preferredSplitPct || 0,
        socialLinks: socials,
        works,
        totalEndorsements: works.reduce((acc, w) => acc + (w.endorsements || 0), 0),
      });
    }

    // 2. Include creators present in portfolioItems who might not be in the top-40 leaderboard snapshot
    for (const [profileId, works] of worksByProfile.entries()) {
      if (map.has(profileId) || works.length === 0) continue;
      const latest = works[0];
      const socials: TalentCreatorEntry['socialLinks'] = [];
      for (const w of works) {
        pushSocial(socials, w.socialPlatform, w.socialHandle, w.socialUrl);
      }
      map.set(profileId, {
        profileId,
        displayName: latest.creatorName,
        handle: latest.creatorHandle,
        avatarTone: latest.avatarTone,
        avatarDataUrl: latest.avatarDataUrl,
        city: latest.city || 'Remote',
        primaryTalent: latest.talentCategory,
        secondaryTalent: '',
        talentHeadline: latest.title,
        socialLinks: socials,
        works,
        totalEndorsements: works.reduce((acc, w) => acc + (w.endorsements || 0), 0),
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.works.length !== a.works.length) return b.works.length - a.works.length;
      return b.totalEndorsements - a.totalEndorsements;
    });
  }, [profiles, portfolioItems]);

  const talentFilterOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const cat of TALENT_CATEGORIES) {
      seen.set(cat.toLowerCase(), cat);
    }
    for (const c of allCreators) {
      for (const t of [c.primaryTalent, c.secondaryTalent]) {
        const clean = t.trim();
        if (clean && !seen.has(clean.toLowerCase())) {
          seen.set(clean.toLowerCase(), clean);
        }
      }
    }
    for (const w of portfolioItems) {
      const clean = (w.talentCategory || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(seen.values());
  }, [allCreators, portfolioItems]);

  // Dynamic city list with live counts + major creative hubs
  const cityDirectory = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const city of POPULAR_TALENT_CITIES) {
      counts.set(normalizeCityKey(city), { label: city, count: 0 });
    }
    for (const c of allCreators) {
      const label = c.city.trim();
      if (!label) continue;
      const key = normalizeCityKey(label);
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { label, count: 1 });
      }
    }
    return Array.from(counts.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label);
    });
  }, [allCreators]);

  const activeCitiesCount = useMemo(
    () => new Set(allCreators.map((c) => normalizeCityKey(c.city)).filter(Boolean)).size,
    [allCreators]
  );

  const queryLower = searchQuery.trim().toLowerCase();

  const filteredCreators = useMemo(() => {
    const selectedLower = selectedCategory.toLowerCase();
    return allCreators.filter((c) => {
      if (selectedCity !== 'ALL' && normalizeCityKey(c.city) !== normalizeCityKey(selectedCity)) {
        return false;
      }
      if (
        selectedCategory !== 'ALL' &&
        c.primaryTalent.toLowerCase() !== selectedLower &&
        c.secondaryTalent.toLowerCase() !== selectedLower &&
        !c.works.some((w) => w.talentCategory.toLowerCase() === selectedLower)
      ) {
        return false;
      }
      if (queryLower) {
        const hay = [
          c.displayName,
          c.handle,
          c.city,
          c.primaryTalent,
          c.secondaryTalent,
          c.talentHeadline,
          ...c.works.map((w) => `${w.title} ${w.description} ${w.talentCategory}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(queryLower)) return false;
      }
      return true;
    });
  }, [allCreators, selectedCity, selectedCategory, queryLower]);

  const selectedCreator = useMemo(
    () => allCreators.find((c) => c.profileId === selectedCreatorId) || null,
    [allCreators, selectedCreatorId]
  );

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCreator || inqSending) return;
    if (!inqName.trim() || !inqEmail.trim() || !inqMessage.trim()) return;
    setInqSending(true);
    try {
      await submitTalentBookingInquiry({
        senderName: inqName,
        senderEmail: inqEmail,
        companyOrCity: inqCityOrBrand,
        talentName: selectedCreator.displayName,
        talentHandle: selectedCreator.handle,
        talentCity: selectedCreator.city,
        message: inqMessage,
      });
      setInqSent(true);
      setInqMessage('');
      onTriggerHaptic([8, 18, 10]);
      onShowToast?.('Collab Inquiry Sent', `Request logged for ${selectedCreator.displayName}`);
    } finally {
      setInqSending(false);
    }
  };

  return (
    <div className="space-y-5 text-[#0F172A]">
      {/* Editorial Marketplace Header */}
      <div className="rounded-[26px] bg-white border border-slate-200/85 p-5 sm:p-6 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] leading-tight text-balance"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Talent, Deals &amp; UGC Marketplace
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
              One unified hub for creator UGC ad campaigns, live collab deals, social-verified talent by city, and escrow bookings.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 tabular-nums">
              <span className="text-[#0F172A] font-bold">{allCreators.length} Creators</span>
              <span aria-hidden="true">·</span>
              <span>{ugcBookings.length} Bookings</span>
              <span aria-hidden="true">·</span>
              <span>{activeCitiesCount} Active Cities</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                setViewMode('pay');
              }}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors"
            >
              <DollarSign className="w-3.5 h-3.5 stroke-[2.75] shrink-0" />
              <span>Pay &amp; Request</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                onNavigateModal('profile');
              }}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>{currentProfile ? 'Edit Talent & Socials' : 'List Your Talent'}</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                onTriggerHaptic(6);
                const res = await shareFeatureLink({
                  feature: 'marketplace',
                  title: 'Thewclubbiggs® Talent, Deals & UGC Marketplace',
                  text: 'Explore UGC Ad Campaigns, Open Collab Deals, Featured Creators & Book Me Services on Thewclubbiggs®',
                });
                if (res.status !== 'failed') {
                  onShowToast?.('Marketplace Link Shared', 'Link copied to clipboard.');
                }
              }}
              className="px-3.5 py-2.5 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unified Umbrella Navigation: UGC Ad Exchange · Pay & Request · Deals & Bookings · Talent Directory */}
      <div className="grid grid-cols-2 sm:inline-grid sm:grid-cols-4 w-full sm:w-auto gap-1 p-1 rounded-xl bg-slate-200/70">
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(4);
            setViewMode('exchange');
          }}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap truncate transition-colors ${
            viewMode === 'exchange'
              ? 'bg-[#0F172A] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="sm:hidden">UGC Exchange</span>
          <span className="hidden sm:inline">UGC Ad Exchange</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(5);
            setViewMode('pay');
          }}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap truncate inline-flex items-center justify-center gap-1 transition-colors ${
            viewMode === 'pay'
              ? 'bg-[#00D632] text-[#052E16] shadow-xs'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <DollarSign className="w-3.5 h-3.5 stroke-[2.75] shrink-0" />
          <span>Pay &amp; Request</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(4);
            setViewMode('planner');
          }}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap truncate transition-colors tabular-nums ${
            viewMode === 'planner'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="sm:hidden">Deals ({ugcBookings.length})</span>
          <span className="hidden sm:inline">Deals &amp; Bookings ({ugcBookings.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(4);
            setViewMode('creators');
          }}
          className={`px-2.5 sm:px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap truncate transition-colors tabular-nums ${
            viewMode === 'creators'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span className="sm:hidden">Talent ({filteredCreators.length})</span>
          <span className="hidden sm:inline">Talent Directory ({filteredCreators.length})</span>
        </button>
      </div>

      {/* VIEW 0: AGENTIO-STYLE UGC CREATOR AD EXCHANGE */}
      {viewMode === 'exchange' && (
        <UgcAdExchangeWorkspace
          currentProfile={currentProfile}
          profiles={profiles}
          portfolioItems={portfolioItems}
          profileReviews={profileReviews}
          ugcBookings={ugcBookings}
          isVipMember={isVipMember}
          onBookingCompleted={onBookingCompleted}
          onNavigateProfile={() => onNavigateModal('profile')}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
      )}

      {/* VIEW: CASH APP-STYLE PAY & REQUEST */}
      {viewMode === 'pay' && (
        <UgcCashPayPanel
          currentProfile={currentProfile}
          profiles={profiles}
          initialRecipientProfileId={cashRecipientId}
          onClearInitialRecipient={() => setCashRecipientId(null)}
          onNavigateProfile={() => onNavigateModal('profile')}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
      )}

      {/* Creators & Brands — Pay-to-Be-Featured Marketplace Showcase (Talent Directory) */}
      {viewMode === 'creators' && (
        <MarketplaceFeaturedListingsSection
          currentProfile={currentProfile}
          isVipMember={isVipMember}
          onBookFeatured={(target) => {
            setBookingPreset(null);
            setBookingTarget(target);
          }}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
      )}

      {/* Collab Bundles (Multi-Creator Packages + Spectating Brand Co-Sponsor Participation) */}
      {viewMode === 'creators' && (
        <CollabBundlesSection
          currentProfile={currentProfile}
          profiles={profiles}
          isVipMember={isVipMember}
          onBookBundle={(target, preset) => {
            setBookingPreset(preset);
            setBookingTarget(target);
          }}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
      )}

      {/* Directory Search & Compact City / Talent Filters (Zero Horizontal Scroll) */}
      {viewMode === 'creators' && (
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search @handles, talents, names, cities..."
              aria-label="Search talent marketplace"
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <select
            aria-label="Filter by city"
            value={selectedCity}
            onChange={(e) => {
              onTriggerHaptic(4);
              setSelectedCity(e.target.value);
            }}
            className="h-10 rounded-xl bg-white border border-slate-200 px-3 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="ALL">All Cities ({allCreators.length})</option>
            {cityDirectory.map((entry) => (
              <option key={entry.label} value={entry.label}>
                {entry.label}
                {entry.count > 0 ? ` (${entry.count})` : ''}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by talent"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-10 rounded-xl bg-white border border-slate-200 px-3 text-xs font-bold text-slate-800 focus:outline-none focus:border-[#2563EB] cursor-pointer"
          >
            <option value="ALL">All Talents</option>
            {talentFilterOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* VIEW 3: UNIFIED DEALS BOARD & POST-BOOKING EVENT PLANNER */}
      {viewMode === 'planner' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
            {dealsBoardSlot ?? (
              <CollabOffersBoard
                listenerProfile={currentProfile}
                onTriggerHaptic={onTriggerHaptic}
              />
            )}
          </div>
          <UgcProjectDashboard
            bookings={ugcBookings}
            onBookingCompleted={onBookingCompleted}
            onTriggerHaptic={onTriggerHaptic}
            onShowToast={onShowToast}
          />
        </div>
      )}

      {/* VIEW 1: CREATORS BY CITY (3-Column Editorial Profile Directory) */}
      {viewMode === 'creators' && (
        filteredCreators.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCreators.map((creator) => (
              <article
                key={creator.profileId}
                className="rounded-2xl bg-white border border-slate-200/85 p-4 flex flex-col justify-between gap-3.5 hover:border-[#93C5FD] transition-colors"
              >
                <div className="space-y-3">
                  {/* Creator Identity Header */}
                  <div className="flex items-start gap-3">
                    {creator.avatarDataUrl ? (
                      <img
                        src={creator.avatarDataUrl}
                        alt={creator.displayName}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <span
                        className="w-14 h-14 rounded-2xl text-white text-sm font-extrabold uppercase flex items-center justify-center shrink-0"
                        style={{
                          background: TONE_GRADIENTS[creator.avatarTone] || TONE_GRADIENTS.navy,
                        }}
                      >
                        {creator.displayName.slice(0, 2)}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-extrabold text-[#0F172A] truncate">
                          {creator.displayName}
                        </h3>
                        {creator.socialLinks.length > 0 && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#2563EB] shrink-0"
                            aria-label="Verified social profiles"
                          />
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-500 truncate">
                        {creator.handle}
                      </p>
                      <p className="text-xs font-semibold text-slate-600 mt-1 truncate">
                        {[creator.city, creator.primaryTalent, creator.secondaryTalent]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  {/* Headline */}
                  {creator.talentHeadline && (
                    <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                      {creator.talentHeadline}
                    </p>
                  )}
                </div>

                {/* Tagged Socials + View Portfolio Action */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  {/* Latest Profile Review Snippet directly on the Card */}
                  {(() => {
                    const creatorReviews = profileReviews.filter(
                      (r) => r.targetProfileId === creator.profileId
                    );
                    const latestReview = creatorReviews[0];
                    if (!latestReview) return null;
                    return (
                      <div className="rounded-xl bg-[#F8FAFF] border border-[#E2ECFD] px-2.5 py-2 space-y-1">
                        <div className="flex items-center justify-between gap-1.5 text-[12px]">
                          <span className="font-mono font-bold text-[#2563EB] truncate">
                            {formatAtHandle(latestReview.reviewerHandle, latestReview.reviewerName)}
                          </span>
                          <span className="inline-flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-2.5 h-2.5 ${
                                  s <= latestReview.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            ))}
                          </span>
                        </div>
                        <p className="text-[13px] text-slate-600 line-clamp-2 leading-snug">
                          &ldquo;{latestReview.comment}&rdquo;
                        </p>
                      </div>
                    );
                  })()}

                  {/* TheWclubbiggs Branded Profile Link Row */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F8FF] border border-[#DCE8FC] px-2.5 py-1.5">
                    <span className="text-[12px] font-mono font-bold text-[#0F172A] truncate inline-flex items-center gap-1">
                      <Link2 className="w-3 h-3 text-[#2563EB] shrink-0" />
                      <span className="truncate">
                        {buildBrandedProfileDisplay(creator.handle, creator.displayName)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        onTriggerHaptic(6);
                        const shareUrl = buildShareableProfileUrl(
                          creator.handle,
                          creator.displayName
                        );
                        const branded = buildBrandedProfileDisplay(
                          creator.handle,
                          creator.displayName
                        );
                        try {
                          await navigator.clipboard.writeText(shareUrl);
                          onShowToast?.('TheWclubbiggs Link Copied', branded);
                        } catch {
                          onShowToast?.('Profile Link', shareUrl);
                        }
                      }}
                      aria-label={`Copy ${creator.displayName}'s TheWclubbiggs profile link`}
                      className="text-[12px] font-bold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>

                  {/* Tagged Socials + View Portfolio Action */}
                  {creator.socialLinks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                      {creator.socialLinks.slice(0, 3).map((s) => (
                        <a
                          key={`${s.platform}-${s.url}`}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                        >
                          <span>{s.label}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    {(() => {
                      const ratingStats = computeProfileRatingStats(
                        profileReviews,
                        creator.profileId
                      );
                      return (
                        <span className="text-[13px] font-semibold text-slate-500 truncate tabular-nums inline-flex items-center gap-1.5">
                          {ratingStats.count > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {ratingStats.average.toFixed(1)} ({ratingStats.count})
                            </span>
                          )}
                          {ratingStats.count > 0 && <span aria-hidden="true">·</span>}
                          <span>
                            {creator.socialLinks.length > 0
                              ? `${creator.socialLinks.length} ${creator.socialLinks.length === 1 ? 'social' : 'socials'}`
                              : 'Talent profile'}
                          </span>
                        </span>
                      );
                    })()}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {currentProfile?.profileId !== creator.profileId && (
                        <button
                          type="button"
                          onClick={() => {
                            onTriggerHaptic(6);
                            setCashRecipientId(creator.profileId);
                            setViewMode('pay');
                          }}
                          aria-label={`Pay or request money from ${creator.displayName}`}
                          className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-[#00D632] hover:bg-[#00BE2C] text-[#052E16] text-xs font-extrabold cursor-pointer whitespace-nowrap inline-flex items-center gap-0.5 transition-colors"
                        >
                          <DollarSign className="w-3.5 h-3.5 stroke-[2.75]" />
                          <span>Pay</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(8);
                          setBookingTarget({
                            profileId: creator.profileId,
                            displayName: creator.displayName,
                            handle: creator.handle,
                            city: creator.city,
                            primaryTalent: creator.primaryTalent,
                            preferredSplitPct: creator.preferredSplitPct,
                          });
                        }}
                        className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors"
                      >
                        Book
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(6);
                          setSelectedCreatorId(creator.profileId);
                          setInquiryOpen(false);
                          setInqSent(false);
                        }}
                        className="px-2.5 py-1.5 min-h-[36px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                      >
                        View
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-[24px] bg-white border border-slate-200 p-8 text-center space-y-3">
            <MapPin className="w-7 h-7 text-[#2563EB] mx-auto" />
            <h3 className="text-base font-extrabold text-[#0F172A]">
              {selectedCity !== 'ALL'
                ? `No talent listed in ${selectedCity} yet`
                : 'Be the first creator listed in the Talent Directory'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Add your primary &amp; secondary talent, city, and verified social media links on your profile so brands can find and book you.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {selectedCity !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCity('ALL');
                    setSelectedCategory('ALL');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2.5 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Show All Cities
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(8);
                  onNavigateModal('profile');
                }}
                className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
              >
                <User className="w-4 h-4" />
                <span>{currentProfile ? 'Update Talent & Socials' : 'Create Your Talent Profile'}</span>
              </button>
            </div>
          </div>
        )
      )}

      {/* FULL CREATOR PORTFOLIO & PROOF LIGHTBOX MODAL */}
      {selectedCreator && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedCreator.displayName} Portfolio`}
          className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedCreatorId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88dvh] overflow-y-auto rounded-[28px] bg-white text-[#0F172A] border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-5"
          >
            {/* Top Creator Bar */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {selectedCreator.avatarDataUrl ? (
                  <img
                    src={selectedCreator.avatarDataUrl}
                    alt={selectedCreator.displayName}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <span
                    className="w-16 h-16 rounded-2xl text-white text-base font-extrabold uppercase flex items-center justify-center shrink-0"
                    style={{
                      background:
                        TONE_GRADIENTS[selectedCreator.avatarTone] || TONE_GRADIENTS.navy,
                    }}
                  >
                    {selectedCreator.displayName.slice(0, 2)}
                  </span>
                )}
                <div className="min-w-0">
                  <h3
                    className="text-xl font-extrabold text-[#0F172A] truncate"
                    style={{ fontFamily: 'var(--font-heading)' }}
                  >
                    {selectedCreator.displayName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mt-0.5">
                    <span className="font-mono font-bold text-[#2563EB]">
                      {formatAtHandle(selectedCreator.handle, selectedCreator.displayName)}
                    </span>
                    {[
                      selectedCreator.city,
                      selectedCreator.primaryTalent,
                      selectedCreator.secondaryTalent,
                    ].filter(Boolean).length > 0 && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-slate-500">
                          {[
                            selectedCreator.city,
                            selectedCreator.primaryTalent,
                            selectedCreator.secondaryTalent,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </>
                    )}
                  </div>
                  {(() => {
                    const stats = computeProfileRatingStats(
                      profileReviews,
                      selectedCreator.profileId
                    );
                    if (stats.count === 0) return null;
                    return (
                      <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 mt-1 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{stats.average.toFixed(1)}</span>
                        <span className="text-slate-500 font-semibold">
                          ({stats.count} {stats.count === 1 ? 'review' : 'reviews'})
                        </span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCreatorId(null)}
                aria-label="Close portfolio modal"
                className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* TheWclubbiggs Branded Profile Link Strip */}
            <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span className="text-xs font-mono font-bold text-[#0F172A] truncate">
                  {buildBrandedProfileDisplay(
                    selectedCreator.handle,
                    selectedCreator.displayName
                  )}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    onTriggerHaptic(6);
                    const url = buildShareableProfileUrl(
                      selectedCreator.handle,
                      selectedCreator.displayName
                    );
                    const branded = buildBrandedProfileDisplay(
                      selectedCreator.handle,
                      selectedCreator.displayName
                    );
                    try {
                      await navigator.clipboard.writeText(url);
                      onShowToast?.('TheWclubbiggs Link Copied', branded);
                    } catch {
                      onShowToast?.('Profile Link', url);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-[#DCE8FC] text-[#1D4ED8] text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    onTriggerHaptic(8);
                    const url = buildShareableProfileUrl(
                      selectedCreator.handle,
                      selectedCreator.displayName
                    );
                    const handle = formatAtHandle(
                      selectedCreator.handle,
                      selectedCreator.displayName
                    );
                    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                      try {
                        await navigator.share({
                          title: `${selectedCreator.displayName} (${handle}) · ${BRAND_PROFILE_LABEL}`,
                          text: `Check out ${selectedCreator.displayName} (${handle}) on ${BRAND_PROFILE_LABEL}`,
                          url,
                        });
                        return;
                      } catch {}
                    }
                    try {
                      await navigator.clipboard.writeText(url);
                      onShowToast?.(
                        'TheWclubbiggs Link Copied',
                        buildBrandedProfileDisplay(
                          selectedCreator.handle,
                          selectedCreator.displayName
                        )
                      );
                    } catch {}
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {selectedCreator.talentHeadline && (
              <p className="text-sm text-slate-700 leading-relaxed">
                {selectedCreator.talentHeadline}
              </p>
            )}

            {(selectedCreator.primaryTalent || selectedCreator.secondaryTalent) && (
              <div className="text-xs text-slate-600">
                {selectedCreator.primaryTalent && (
                  <>
                    <span className="font-bold text-[#0F172A]">Primary Talent: </span>
                    <span>{selectedCreator.primaryTalent}</span>
                  </>
                )}
                {selectedCreator.primaryTalent && selectedCreator.secondaryTalent && (
                  <span className="mx-2 text-slate-300">·</span>
                )}
                {selectedCreator.secondaryTalent && (
                  <>
                    <span className="font-bold text-[#0F172A]">Secondary Talent: </span>
                    <span>{selectedCreator.secondaryTalent}</span>
                  </>
                )}
              </div>
            )}

            {/* Tagged Social Media Proof Strip */}
            {selectedCreator.socialLinks.length > 0 && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500 mr-1">Verified Socials:</span>
                {selectedCreator.socialLinks.map((s) => (
                  <a
                    key={`${s.platform}-${s.url}`}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-[#F4F8FF] hover:bg-[#E8F1FF] border border-[#DCE8FC] text-xs font-bold text-[#1D4ED8] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{s.label}:</span>
                    <span className="font-mono font-semibold text-slate-800">{s.handle}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}

            {/* Booking / Collab Request Toggle */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Book or Connect
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(8);
                      setBookingTarget({
                        profileId: selectedCreator.profileId,
                        displayName: selectedCreator.displayName,
                        handle: selectedCreator.handle,
                        city: selectedCreator.city,
                        primaryTalent: selectedCreator.primaryTalent,
                        preferredSplitPct: selectedCreator.preferredSplitPct,
                      });
                    }}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Book Creator</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(8);
                      setInquiryOpen((v) => !v);
                      setInqSent(false);
                    }}
                    className="px-4 py-2 min-h-[38px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{inquiryOpen ? 'Close Request Form' : 'Send Inquiry'}</span>
                  </button>
                </div>
              </div>

              {inquiryOpen && (
                inqSent ? (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs font-semibold text-emerald-800">
                    Your booking inquiry for {selectedCreator.displayName} has been submitted. You can also connect directly via their tagged socials above.
                  </div>
                ) : (
                  <form
                    onSubmit={handleSendInquiry}
                    className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        required
                        type="text"
                        maxLength={100}
                        value={inqName}
                        onChange={(e) => setInqName(e.target.value)}
                        placeholder="Your name *"
                        className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
                      />
                      <input
                        required
                        type="email"
                        maxLength={150}
                        value={inqEmail}
                        onChange={(e) => setInqEmail(e.target.value)}
                        placeholder="Your email *"
                        className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        value={inqCityOrBrand}
                        onChange={(e) => setInqCityOrBrand(e.target.value)}
                        placeholder="City or Brand (optional)"
                        className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      maxLength={700}
                      value={inqMessage}
                      onChange={(e) => setInqMessage(e.target.value)}
                      placeholder={`Describe your project, shoot date, budget, or collab idea for ${selectedCreator.displayName}...`}
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={inqSending}
                        className="px-4 py-2 min-h-[38px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {inqSending ? 'Sending...' : 'Send Collab Request'}
                      </button>
                    </div>
                  </form>
                )
              )}
            </div>

            {/* Peer Profile Reviews (Read & Leave Reviews on this user's profile) */}
            <ProfileReviewsSection
              targetProfileId={selectedCreator.profileId}
              targetName={selectedCreator.displayName}
              targetHandle={selectedCreator.handle}
              currentProfile={currentProfile}
              reviews={profileReviews}
              theme="light"
              onRequestCreateProfile={() => {
                setSelectedCreatorId(null);
                onNavigateModal('profile');
              }}
              onTriggerHaptic={onTriggerHaptic}
              onShowToast={onShowToast}
            />
          </div>
        </div>
      )}

      {/* Platform-Mediated Booking Modal (Firm Price or Percentage Split) */}
      {bookingTarget && (
        <UgcBookingModal
          creator={bookingTarget}
          currentProfile={currentProfile}
          isVipMember={isVipMember}
          initialPreset={bookingPreset}
          onClose={() => {
            setBookingTarget(null);
            setBookingPreset(null);
          }}
          onBookingCreated={() => {
            setBookingTarget(null);
            setBookingPreset(null);
            setViewMode('planner');
          }}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
