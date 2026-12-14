/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  DollarSign,
  ExternalLink,
  Inbox,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  ProfileReview,
  TalentPortfolioItem,
  UgcAdChannel,
  UgcAdFormat,
  UgcAdOffer,
  UgcAdOfferStatus,
  UgcBooking,
  UgcCampaignGoal,
  UgcCreatorRateCard,
  UgcUsageRights,
} from '../types';
import {
  acceptCounterOfferBid,
  computeOfferEconomics,
  createUgcAdOffer,
  isValidSafeUrl,
  logUgcAdAttribution,
  respondToUgcAdOffer,
  reviewUgcAdDraft,
  subscribeUgcAdOffers,
  subscribeUgcRateCards,
  submitUgcAdDraft,
  upsertUgcRateCard,
} from '../services/ugcAdExchange';
import { formatUsd } from '../utils/coreMetrics';

interface UgcAdExchangeWorkspaceProps {
  currentProfile: ListenerProfile | null;
  profiles: ListenerProfile[];
  portfolioItems: TalentPortfolioItem[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  isVipMember?: boolean;
  onBookingCompleted?: (booking: UgcBooking) => Promise<void> | void;
  onNavigateProfile?: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

type ExchangeSubView = 'brand' | 'creator' | 'attribution';

interface ExchangeCreatorListing {
  profileId: string;
  creatorName: string;
  creatorHandle: string;
  city: string;
  primaryTalent: string;
  avatarDataUrl?: string;
  primaryChannel: UgcAdChannel;
  avgViewsPerPost: number;
  engagementRatePct: number;
  baseRateUsd: number;
  targetCpmUsd: number;
  whitelistingAddOnUsd: number;
  turnaroundHours: number;
  categories: string[];
  verifiedChannelUrl?: string;
  isVerifiedCard: boolean;
  openForOffers: boolean;
  worksCount: number;
  completedCount: number;
  avgRating: number;
}

const CHANNEL_LABELS: Record<UgcAdChannel, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram / Meta',
  tiktok: 'TikTok',
  multi: 'Multi-Channel',
};

const FORMAT_LABELS: Record<UgcAdFormat, string> = {
  midroll_60s: '60s Mid-Roll Integration',
  partnership_reel: '30s Partnership Ad / Reel',
  ugc_3pack: '3-Clip Paid UGC Bundle',
  story_sequence: 'Story + Link Sequence',
};

const USAGE_LABELS: Record<UgcUsageRights, string> = {
  organic_only: 'Organic Only',
  paid_30d: '30-Day Paid Whitelisting',
  paid_90d: '90-Day Partnership Ads',
  perpetual_whitelisting: 'Perpetual Paid Ad Rights',
};

const GOAL_LABELS: Record<UgcCampaignGoal, string> = {
  conversions: 'Direct Response / Sales',
  awareness: 'Brand Awareness / Reach',
  merch_drop: 'Merch / Capsule Drop',
  app_installs: 'App Installs & Signups',
};

const STATUS_META: Record<
  UgcAdOfferStatus,
  { label: string; toneClass: string }
> = {
  offer_sent: { label: 'Offer Sent', toneClass: 'text-[#2563EB]' },
  countered: { label: 'Counter Received', toneClass: 'text-amber-700' },
  accepted: { label: 'In Production', toneClass: 'text-[#0F172A]' },
  draft_submitted: { label: 'Draft Ready for Review', toneClass: 'text-[#2563EB]' },
  revision_requested: { label: 'Revision Requested', toneClass: 'text-amber-700' },
  approved_live: { label: 'Approved & Live', toneClass: 'text-emerald-700' },
  paid_out: { label: 'Paid Out', toneClass: 'text-emerald-700' },
  declined: { label: 'Declined', toneClass: 'text-rose-700' },
};

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function usageRightsMultiplier(rights: UgcUsageRights): number {
  switch (rights) {
    case 'paid_30d':
      return 1;
    case 'paid_90d':
      return 1.6;
    case 'perpetual_whitelisting':
      return 2.4;
    default:
      return 0;
  }
}

function inferChannelFromProfile(
  p: ListenerProfile,
  works: TalentPortfolioItem[]
): UgcAdChannel {
  if (p.socialLinks?.youtube) return 'youtube';
  if (p.socialLinks?.tiktok) return 'tiktok';
  if (p.socialLinks?.instagram) return 'instagram';
  const workPlat = works[0]?.socialPlatform;
  if (workPlat === 'youtube' || workPlat === 'instagram' || workPlat === 'tiktok') {
    return workPlat;
  }
  return 'instagram';
}

export const UgcAdExchangeWorkspace: React.FC<UgcAdExchangeWorkspaceProps> = ({
  currentProfile,
  profiles,
  portfolioItems,
  profileReviews = [],
  ugcBookings = [],
  isVipMember = false,
  onBookingCompleted,
  onNavigateProfile,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [subView, setSubView] = useState<ExchangeSubView>('brand');
  const [offers, setOffers] = useState<UgcAdOffer[]>([]);
  const [rateCards, setRateCards] = useState<UgcCreatorRateCard[]>([]);
  const [loadingExchange, setLoadingExchange] = useState(true);

  // Brand Campaign Brief state (drives AI/Fit matching + pre-fills 1-click offers)
  const [briefOpen, setBriefOpen] = useState(false);
  const [brandName, setBrandName] = useState(
    currentProfile?.displayName || 'Thewclubbiggs Brand Studio'
  );
  const [brandHandle, setBrandHandle] = useState(
    currentProfile?.handle || '@thewclubbiggs'
  );
  const [campaignTitle, setCampaignTitle] = useState('Summer Capsule Partnership Ad Wave');
  const [campaignGoal, setCampaignGoal] = useState<UgcCampaignGoal>('conversions');
  const [briefChannel, setBriefChannel] = useState<UgcAdChannel>('multi');
  const [briefFormat, setBriefFormat] = useState<UgcAdFormat>('partnership_reel');
  const [briefUsageRights, setBriefUsageRights] = useState<UgcUsageRights>('paid_30d');
  const [targetCpmUsd, setTargetCpmUsd] = useState('28');
  const [launchDate, setLaunchDate] = useState(() => {
    const dt = new Date(Date.now() + 10 * 86_400_000);
    return dt.toISOString().slice(0, 10);
  });
  const [briefSummary, setBriefSummary] = useState(
    'Native creator-led ad integration introducing our drop in the first 3 seconds with a genuine try-on or studio breakdown and clear CTA link.'
  );
  const [talkingPoints, setTalkingPoints] = useState<string[]>([
    'Hook viewers in first 3 seconds with native creator tone',
    'Show product detail & fit in natural lighting',
    'Include pinned link CTA & custom promo code',
  ]);
  const [newTalkingPoint, setNewTalkingPoint] = useState('');

  // Exchange Discovery Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | UgcAdChannel>('all');
  const [maxCpmFilter, setMaxCpmFilter] = useState<string>('all');
  const [pipelineFilter, setPipelineFilter] = useState<
    'all' | 'pending' | 'production' | 'review' | 'live'
  >('all');

  // 1-Click Offer Composer Modal
  const [offerTarget, setOfferTarget] = useState<ExchangeCreatorListing | null>(null);
  const [offerBidInput, setOfferBidInput] = useState('650');
  const [sendingOffer, setSendingOffer] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  // Creator Inbox state
  const [inboxScope, setInboxScope] = useState<'mine' | 'all'>('all');
  const [rateCardEditorOpen, setRateCardEditorOpen] = useState(false);
  const [rcChannel, setRcChannel] = useState<UgcAdChannel>('instagram');
  const [rcAvgViews, setRcAvgViews] = useState('28000');
  const [rcEngRate, setRcEngRate] = useState('6.4');
  const [rcBaseRate, setRcBaseRate] = useState('650');
  const [rcWhitelisting, setRcWhitelisting] = useState('250');
  const [rcTurnaround, setRcTurnaround] = useState('48');
  const [rcCategories, setRcCategories] = useState('Streetwear, Music, Lifestyle');
  const [rcChannelUrl, setRcChannelUrl] = useState('');
  const [rcAutoAccept, setRcAutoAccept] = useState('750');
  const [rcOpenForOffers, setRcOpenForOffers] = useState(true);
  const [savingRateCard, setSavingRateCard] = useState(false);

  // Inline Offer Action states (Counter / Submit Draft / Request Revision / Log Attribution)
  const [activeCounterId, setActiveCounterId] = useState<string | null>(null);
  const [counterBidInput, setCounterBidInput] = useState('');
  const [counterNoteInput, setCounterNoteInput] = useState('');

  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [draftUrlInput, setDraftUrlInput] = useState('');
  const [draftNoteInput, setDraftNoteInput] = useState('');
  const [draftCheckedPoints, setDraftCheckedPoints] = useState<string[]>([]);

  const [activeRevisionId, setActiveRevisionId] = useState<string | null>(null);
  const [revisionNoteInput, setRevisionNoteInput] = useState('');

  const [activeAttrId, setActiveAttrId] = useState<string | null>(null);
  const [attrLiveUrl, setAttrLiveUrl] = useState('');
  const [attrViews, setAttrViews] = useState('');
  const [attrConversions, setAttrConversions] = useState('');
  const [attrRevenue, setAttrRevenue] = useState('');

  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);

  // Live Firestore subscriptions (only active when this workspace is mounted)
  useEffect(() => {
    let settledOffers = false;
    let settledCards = false;
    const markSettled = () => {
      if (settledOffers && settledCards) setLoadingExchange(false);
    };

    const unsubOffers = subscribeUgcAdOffers(
      (items) => {
        setOffers(items);
        settledOffers = true;
        markSettled();
      },
      () => {
        settledOffers = true;
        markSettled();
      }
    );

    const unsubCards = subscribeUgcRateCards(
      (items) => {
        setRateCards(items);
        settledCards = true;
        markSettled();
      },
      () => {
        settledCards = true;
        markSettled();
      }
    );

    const timer = window.setTimeout(() => setLoadingExchange(false), 1200);
    return () => {
      window.clearTimeout(timer);
      unsubOffers();
      unsubCards();
    };
  }, []);

  // Hydrate Creator Rate Card form if current user already saved one
  const mySavedRateCard = useMemo(() => {
    if (!currentProfile) return null;
    return rateCards.find((c) => c.profileId === currentProfile.profileId) || null;
  }, [currentProfile, rateCards]);

  useEffect(() => {
    if (!mySavedRateCard) return;
    setRcChannel(mySavedRateCard.primaryChannel);
    setRcAvgViews(String(mySavedRateCard.avgViewsPerPost));
    setRcEngRate(String(mySavedRateCard.engagementRatePct));
    setRcBaseRate(String(mySavedRateCard.baseRateUsd));
    setRcWhitelisting(String(mySavedRateCard.whitelistingAddOnUsd));
    setRcTurnaround(String(mySavedRateCard.turnaroundHours));
    setRcCategories(mySavedRateCard.categories.join(', '));
    setRcChannelUrl(mySavedRateCard.verifiedChannelUrl || '');
    setRcAutoAccept(mySavedRateCard.autoAcceptFloorUsd ? String(mySavedRateCard.autoAcceptFloorUsd) : '');
    setRcOpenForOffers(mySavedRateCard.openForOffers);
  }, [mySavedRateCard]);

  // Build Verified Creator Exchange Roster from saved rateCards + profiles + portfolioItems
  const exchangeRoster = useMemo<ExchangeCreatorListing[]>(() => {
    const map = new Map<string, ExchangeCreatorListing>();
    const rateCardByProfile = new Map<string, UgcCreatorRateCard>();
    for (const rc of rateCards) {
      rateCardByProfile.set(rc.profileId, rc);
    }

    const worksByProfile = new Map<string, TalentPortfolioItem[]>();
    for (const item of portfolioItems) {
      const list = worksByProfile.get(item.profileId) || [];
      list.push(item);
      worksByProfile.set(item.profileId, list);
    }

    const reviewStats = new Map<string, { sum: number; count: number }>();
    for (const rev of profileReviews) {
      const cur = reviewStats.get(rev.targetProfileId) || { sum: 0, count: 0 };
      cur.sum += rev.rating;
      cur.count += 1;
      reviewStats.set(rev.targetProfileId, cur);
    }

    const completedByProfile = new Map<string, number>();
    for (const b of ugcBookings) {
      if (b.status === 'completed') {
        completedByProfile.set(
          b.creatorProfileId,
          (completedByProfile.get(b.creatorProfileId) || 0) + 1
        );
      }
    }
    for (const o of offers) {
      if (o.status === 'paid_out' || o.status === 'approved_live') {
        completedByProfile.set(
          o.creatorProfileId,
          (completedByProfile.get(o.creatorProfileId) || 0) + 1
        );
      }
    }

    // 1. Add all creators with published rate cards first
    for (const rc of rateCards) {
      const prof = profiles.find((p) => p.profileId === rc.profileId);
      const works = worksByProfile.get(rc.profileId) || [];
      const rStat = reviewStats.get(rc.profileId);
      map.set(rc.profileId, {
        profileId: rc.profileId,
        creatorName: rc.creatorName,
        creatorHandle: rc.creatorHandle,
        city: prof?.city || works[0]?.city || 'Remote',
        primaryTalent: prof?.primaryTalent || rc.categories[0] || 'UGC Creator',
        avatarDataUrl: prof?.avatarDataUrl || works[0]?.avatarDataUrl,
        primaryChannel: rc.primaryChannel,
        avgViewsPerPost: rc.avgViewsPerPost,
        engagementRatePct: rc.engagementRatePct,
        baseRateUsd: rc.baseRateUsd,
        targetCpmUsd: rc.targetCpmUsd,
        whitelistingAddOnUsd: rc.whitelistingAddOnUsd,
        turnaroundHours: rc.turnaroundHours,
        categories: rc.categories,
        verifiedChannelUrl: rc.verifiedChannelUrl,
        isVerifiedCard: true,
        openForOffers: rc.openForOffers,
        worksCount: works.length,
        completedCount: completedByProfile.get(rc.profileId) || 0,
        avgRating: rStat && rStat.count > 0 ? rStat.sum / rStat.count : 0,
      });
    }

    // 2. Add directory profiles with talent or portfolio items (deterministic transparent estimates)
    for (const p of profiles) {
      if (map.has(p.profileId)) continue;
      const works = worksByProfile.get(p.profileId) || [];
      const hasSignal = Boolean(
        p.primaryTalent || p.secondaryTalent || p.talentHeadline || works.length > 0
      );
      if (!hasSignal) continue;

      const endorsements = works.reduce((acc, w) => acc + (w.endorsements || 0), 0);
      const completed = completedByProfile.get(p.profileId) || 0;
      const rStat = reviewStats.get(p.profileId);
      const avgViews = Math.max(
        8500,
        Math.round(12000 + works.length * 4500 + endorsements * 320 + completed * 6500)
      );
      const baseRate = Math.max(
        250,
        Math.round((avgViews / 1000) * 24 / 25) * 25
      );
      const cpm = Math.round((baseRate / avgViews) * 1000);
      const cats = [p.primaryTalent, p.secondaryTalent, 'UGC'].filter(Boolean) as string[];

      map.set(p.profileId, {
        profileId: p.profileId,
        creatorName: p.displayName,
        creatorHandle: p.handle,
        city: (p.city || works[0]?.city || 'Remote').trim(),
        primaryTalent: p.primaryTalent || works[0]?.talentCategory || 'Creator',
        avatarDataUrl: p.avatarDataUrl || works[0]?.avatarDataUrl,
        primaryChannel: inferChannelFromProfile(p, works),
        avgViewsPerPost: avgViews,
        engagementRatePct: Number(Math.min(11.5, 4.2 + works.length * 0.45 + completed * 0.3).toFixed(1)),
        baseRateUsd: baseRate,
        targetCpmUsd: cpm,
        whitelistingAddOnUsd: Math.round(baseRate * 0.35),
        turnaroundHours: completed > 0 ? 48 : 72,
        categories: cats.slice(0, 4),
        isVerifiedCard: false,
        openForOffers: true,
        worksCount: works.length,
        completedCount: completed,
        avgRating: rStat && rStat.count > 0 ? rStat.sum / rStat.count : 0,
      });
    }

    // 3. Ensure at least flagship studio creator is always bookable if directory is still empty
    if (map.size === 0) {
      map.set('wclub-biggs-official', {
        profileId: 'wclub-biggs-official',
        creatorName: 'Thewclubbiggs',
        creatorHandle: '@thewclubbiggs',
        city: 'Nashville, TN',
        primaryTalent: 'Music, Streetwear & Visuals',
        primaryChannel: 'instagram',
        avgViewsPerPost: 42000,
        engagementRatePct: 7.8,
        baseRateUsd: 950,
        targetCpmUsd: 23,
        whitelistingAddOnUsd: 350,
        turnaroundHours: 48,
        categories: ['Streetwear', 'Music', 'Lifestyle'],
        isVerifiedCard: true,
        openForOffers: true,
        worksCount: 4,
        completedCount: 3,
        avgRating: 5.0,
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.isVerifiedCard !== b.isVerifiedCard) return a.isVerifiedCard ? -1 : 1;
      return b.avgViewsPerPost - a.avgViewsPerPost;
    });
  }, [rateCards, profiles, portfolioItems, profileReviews, ugcBookings, offers]);

  const targetCpmNum = Math.max(5, Number(targetCpmUsd) || 28);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const maxCpm = maxCpmFilter === 'all' ? Infinity : Number(maxCpmFilter) || Infinity;

    return exchangeRoster
      .filter((c) => {
        if (!c.openForOffers) return false;
        if (channelFilter !== 'all' && c.primaryChannel !== channelFilter) return false;
        if (c.targetCpmUsd > maxCpm) return false;
        if (!q) return true;
        return (
          c.creatorName.toLowerCase().includes(q) ||
          c.creatorHandle.toLowerCase().includes(q) ||
          c.primaryTalent.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.categories.some((cat) => cat.toLowerCase().includes(q))
        );
      })
      .map((creator) => {
        // Transparent brief-fit signals (no fake AI score numbers — explicit match reasons)
        const reasons: string[] = [];
        let rankWeight = 0;
        if (briefChannel === 'multi' || creator.primaryChannel === briefChannel) {
          reasons.push(`${CHANNEL_LABELS[creator.primaryChannel]} match`);
          rankWeight += 3;
        }
        if (creator.targetCpmUsd <= targetCpmNum) {
          reasons.push(`Under $${targetCpmNum} CPM`);
          rankWeight += 3;
        }
        if (creator.isVerifiedCard) {
          reasons.push('Verified card');
          rankWeight += 2;
        }
        if (creator.turnaroundHours <= 48) {
          reasons.push(`${creator.turnaroundHours}h SLA`);
          rankWeight += 1;
        }
        const rightsAddon = Math.round(
          creator.whitelistingAddOnUsd * usageRightsMultiplier(briefUsageRights)
        );
        const suggestedOfferUsd = creator.baseRateUsd + rightsAddon;
        const suggestedCpmUsd = Math.round((suggestedOfferUsd / creator.avgViewsPerPost) * 1000);
        return {
          creator,
          reasons,
          rankWeight,
          suggestedOfferUsd,
          suggestedCpmUsd,
        };
      })
      .sort((a, b) => b.rankWeight - a.rankWeight || a.suggestedCpmUsd - b.suggestedCpmUsd);
  }, [
    exchangeRoster,
    searchQuery,
    channelFilter,
    maxCpmFilter,
    briefChannel,
    targetCpmNum,
    briefUsageRights,
  ]);

  // Exchange-wide KPIs
  const exchangeKpis = useMemo(() => {
    const active = offers.filter((o) => o.status !== 'declined');
    const activeSpend = active.reduce((sum, o) => sum + (o.offerBidUsd || 0), 0);
    const totalViews = active.reduce(
      (sum, o) => sum + (o.actualViews && o.actualViews > 0 ? o.actualViews : o.expectedViews || 0),
      0
    );
    const blendedCpm = totalViews > 0 ? (activeSpend / totalViews) * 1000 : 0;
    const paidOutTotal = offers
      .filter((o) => o.status === 'paid_out')
      .reduce((sum, o) => sum + (o.creatorNetUsd || 0), 0);
    const needsReviewCount = offers.filter(
      (o) => o.status === 'draft_submitted' || o.status === 'countered'
    ).length;
    const totalRevenue = offers.reduce((sum, o) => sum + (o.attributedRevenueUsd || 0), 0);
    const totalConversions = offers.reduce((sum, o) => sum + (o.attributedConversions || 0), 0);
    const liveSpend = offers
      .filter((o) => o.status === 'approved_live' || o.status === 'paid_out')
      .reduce((sum, o) => sum + (o.offerBidUsd || 0), 0);
    const roas = liveSpend > 0 && totalRevenue > 0 ? totalRevenue / liveSpend : 0;

    return {
      activeSpend,
      totalViews,
      blendedCpm,
      paidOutTotal,
      needsReviewCount,
      totalRevenue,
      totalConversions,
      liveSpend,
      roas,
    };
  }, [offers]);

  // Pipeline filtered offers for Brand view
  const filteredBrandOffers = useMemo(() => {
    return offers.filter((o) => {
      if (pipelineFilter === 'all') return true;
      if (pipelineFilter === 'pending') return o.status === 'offer_sent' || o.status === 'countered';
      if (pipelineFilter === 'production') {
        return o.status === 'accepted' || o.status === 'revision_requested';
      }
      if (pipelineFilter === 'review') return o.status === 'draft_submitted';
      if (pipelineFilter === 'live') return o.status === 'approved_live' || o.status === 'paid_out';
      return true;
    });
  }, [offers, pipelineFilter]);

  // Creator Inbox filtered offers
  const creatorInboxOffers = useMemo(() => {
    if (inboxScope === 'all' || !currentProfile) return offers;
    const myId = currentProfile.profileId;
    const myHandle = currentProfile.handle.replace(/^@+/, '').toLowerCase();
    return offers.filter((o) => {
      const ch = o.creatorHandle.replace(/^@+/, '').toLowerCase();
      return o.creatorProfileId === myId || ch === myHandle;
    });
  }, [offers, inboxScope, currentProfile]);

  const liveAttributionOffers = useMemo(
    () => offers.filter((o) => o.status === 'approved_live' || o.status === 'paid_out'),
    [offers]
  );

  // Handlers
  const handleAddTalkingPoint = () => {
    const cleaned = newTalkingPoint.trim();
    if (!cleaned || talkingPoints.length >= 6) return;
    setTalkingPoints((prev) => [...prev, cleaned.slice(0, 140)]);
    setNewTalkingPoint('');
    onTriggerHaptic(4);
  };

  const openOfferComposer = (listing: ExchangeCreatorListing, suggestedBid: number) => {
    onTriggerHaptic(6);
    setOfferTarget(listing);
    setOfferBidInput(String(suggestedBid));
    setOfferError(null);
  };

  const offerEconomicsPreview = useMemo(() => {
    if (!offerTarget) return null;
    return computeOfferEconomics({
      offerBidUsd: Number(offerBidInput) || offerTarget.baseRateUsd,
      expectedViews: offerTarget.avgViewsPerPost,
      isVipBrand: isVipMember,
    });
  }, [offerTarget, offerBidInput, isVipMember]);

  const handleSendStructuredOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerTarget || sendingOffer) return;
    setOfferError(null);
    const bidVal = Number(offerBidInput);
    if (!campaignTitle.trim() || !briefSummary.trim()) {
      setOfferError('Please enter a campaign title and brief summary.');
      return;
    }
    if (!Number.isFinite(bidVal) || bidVal < 25) {
      setOfferError('Offer bid must be at least $25.');
      return;
    }

    setSendingOffer(true);
    try {
      const created = await createUgcAdOffer({
        brandName: brandName.trim() || 'Brand Partner',
        brandHandle: brandHandle.trim() || '@brandpartner',
        brandProfileId: currentProfile?.profileId,
        creatorProfileId: offerTarget.profileId,
        creatorName: offerTarget.creatorName,
        creatorHandle: offerTarget.creatorHandle,
        campaignTitle: campaignTitle.trim(),
        campaignGoal,
        channel: briefChannel === 'multi' ? offerTarget.primaryChannel : briefChannel,
        adFormat: briefFormat,
        usageRights: briefUsageRights,
        briefSummary: briefSummary.trim(),
        talkingPoints,
        offerBidUsd: bidVal,
        expectedViews: offerTarget.avgViewsPerPost,
        launchDate,
        isVipBrand: isVipMember,
      });
      onTriggerHaptic([8, 18, 12]);
      onShowToast?.(
        'Structured Offer Sent',
        `${formatUsd(created.offerBidUsd, false)} (${formatUsd(created.impliedCpmUsd, false)} CPM) sent to ${created.creatorName}.`
      );
      setOfferTarget(null);
    } catch {
      setOfferError('Could not dispatch offer right now. Please try again.');
    } finally {
      setSendingOffer(false);
    }
  };

  const handleCreatorRespond = async (
    offer: UgcAdOffer,
    action: 'accept' | 'counter' | 'decline'
  ) => {
    if (busyOfferId) return;
    if (action === 'counter') {
      const num = Number(counterBidInput);
      if (!Number.isFinite(num) || num < 25) {
        onShowToast?.('Invalid Counter Rate', 'Enter a counter rate of at least $25.');
        return;
      }
    }
    setBusyOfferId(offer.offerId);
    try {
      await respondToUgcAdOffer({
        offerId: offer.offerId,
        action,
        counterBidUsd: action === 'counter' ? Number(counterBidInput) : undefined,
        counterNote: action === 'counter' ? counterNoteInput : undefined,
      });
      onTriggerHaptic([6, 14]);
      setActiveCounterId(null);
      setCounterBidInput('');
      setCounterNoteInput('');
      onShowToast?.(
        action === 'accept'
          ? 'Offer Accepted · In Production'
          : action === 'counter'
            ? 'Counter Offer Sent'
            : 'Offer Declined',
        offer.campaignTitle
      );
    } catch {
      onShowToast?.('Action Failed', 'Could not update offer right now.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleBrandAcceptCounter = async (offer: UgcAdOffer) => {
    if (busyOfferId || !offer.counterBidUsd) return;
    setBusyOfferId(offer.offerId);
    try {
      await acceptCounterOfferBid({
        offerId: offer.offerId,
        acceptedBidUsd: offer.counterBidUsd,
        expectedViews: offer.expectedViews,
        isVipBrand: isVipMember,
      });
      onTriggerHaptic([8, 18, 12]);
      onShowToast?.(
        'Counter Accepted · Escrow Updated',
        `${formatUsd(offer.counterBidUsd, false)} locked with ${offer.creatorName}.`
      );
    } catch {
      onShowToast?.('Update Failed', 'Could not accept counter offer right now.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleCreatorSubmitDraft = async (offer: UgcAdOffer) => {
    if (busyOfferId) return;
    if (!isValidSafeUrl(draftUrlInput)) {
      onShowToast?.('Valid Draft URL Required', 'Paste an https:// link to your unlisted draft video or asset.');
      return;
    }
    setBusyOfferId(offer.offerId);
    try {
      await submitUgcAdDraft({
        offerId: offer.offerId,
        draftUrl: draftUrlInput,
        draftNote: draftNoteInput,
        checkedTalkingPoints: draftCheckedPoints,
      });
      onTriggerHaptic([8, 16]);
      setActiveDraftId(null);
      setDraftUrlInput('');
      setDraftNoteInput('');
      setDraftCheckedPoints([]);
      onShowToast?.('Draft Submitted for Review', `${offer.brandName} can now approve and release payout.`);
    } catch {
      onShowToast?.('Submission Failed', 'Could not submit draft link right now.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleBrandReviewDraft = async (
    offer: UgcAdOffer,
    decision: 'request_revision' | 'approve_live' | 'release_payout'
  ) => {
    if (busyOfferId) return;
    setBusyOfferId(offer.offerId);
    try {
      await reviewUgcAdDraft({
        offerId: offer.offerId,
        decision,
        revisionNote: decision === 'request_revision' ? revisionNoteInput : undefined,
        livePostUrl: offer.livePostUrl || offer.draftUrl,
        actualViews: offer.actualViews ?? offer.expectedViews,
      });
      onTriggerHaptic([10, 20, 14]);
      setActiveRevisionId(null);
      setRevisionNoteInput('');
      if (decision === 'release_payout') {
        await onBookingCompleted?.({
          bookingId: offer.offerId,
          bookingRole: 'brand_to_creator',
          ownerName: offer.brandName,
          ownerHandle: offer.brandHandle,
          ownerProfileId: offer.brandProfileId,
          creatorProfileId: offer.creatorProfileId,
          creatorName: offer.creatorName,
          creatorHandle: offer.creatorHandle,
          participants: [offer.brandHandle, offer.creatorHandle],
          campaignTitle: offer.campaignTitle,
          campaignDetails: offer.briefSummary,
          deliverables: FORMAT_LABELS[offer.adFormat],
          eventDate: offer.launchDate,
          pricingModel: 'firm',
          firmPriceUsd: offer.offerBidUsd,
          splitPercentage: 0,
          estimatedValueUsd: offer.offerBidUsd,
          platformFeeUsd: offer.platformFeeUsd,
          agencyFeeUsd: 0,
          creatorNetUsd: offer.creatorNetUsd,
          isVipBrand: isVipMember,
          status: 'completed',
          createdAt: offer.createdAt,
          updatedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        });
        onShowToast?.(
          'Auto-Payout Released (+1 W)',
          `${formatUsd(offer.creatorNetUsd)} released to ${offer.creatorName}.`
        );
      } else if (decision === 'approve_live') {
        onShowToast?.('Draft Approved & Live', `${offer.campaignTitle} is ready for attribution tracking.`);
      } else {
        onShowToast?.('Revision Requested', 'Notes sent back to creator.');
      }
    } catch {
      onShowToast?.('Review Action Failed', 'Could not update draft status right now.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleSaveAttribution = async (offer: UgcAdOffer) => {
    if (busyOfferId) return;
    if (attrLiveUrl.trim() && !isValidSafeUrl(attrLiveUrl)) {
      onShowToast?.('Invalid URL', 'Live post URL must start with https://');
      return;
    }
    setBusyOfferId(offer.offerId);
    try {
      await logUgcAdAttribution({
        offerId: offer.offerId,
        livePostUrl: attrLiveUrl.trim() || offer.livePostUrl,
        actualViews: Math.max(0, Number(attrViews) || 0),
        attributedConversions: Math.max(0, Number(attrConversions) || 0),
        attributedRevenueUsd: Math.max(0, Number(attrRevenue) || 0),
      });
      onTriggerHaptic(8);
      setActiveAttrId(null);
      onShowToast?.('Attribution Metrics Saved', `${offer.campaignTitle} CPM and ROAS updated.`);
    } catch {
      onShowToast?.('Save Failed', 'Could not update attribution metrics right now.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleSaveRateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProfile || savingRateCard) return;
    if (rcChannelUrl.trim() && !isValidSafeUrl(rcChannelUrl)) {
      onShowToast?.('Invalid Channel URL', 'Use a full https:// link to your YouTube, IG, or TikTok.');
      return;
    }
    setSavingRateCard(true);
    try {
      await upsertUgcRateCard({
        profileId: currentProfile.profileId,
        creatorName: currentProfile.displayName,
        creatorHandle: currentProfile.handle,
        primaryChannel: rcChannel,
        avgViewsPerPost: Math.max(500, Number(rcAvgViews) || 15000),
        engagementRatePct: Math.max(0, Math.min(100, Number(rcEngRate) || 5.0)),
        baseRateUsd: Math.max(25, Number(rcBaseRate) || 500),
        whitelistingAddOnUsd: Math.max(0, Number(rcWhitelisting) || 0),
        turnaroundHours: Math.max(12, Math.min(720, Number(rcTurnaround) || 48)),
        categories: rcCategories
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 6),
        verifiedChannelUrl: rcChannelUrl.trim() || undefined,
        autoAcceptFloorUsd: Number(rcAutoAccept) > 0 ? Number(rcAutoAccept) : undefined,
        openForOffers: rcOpenForOffers,
      });
      onTriggerHaptic([8, 18]);
      setRateCardEditorOpen(false);
      onShowToast?.('Verified Rate Card Published', 'Brands can now send 1-click offers at your CPM.');
    } catch {
      onShowToast?.('Save Failed', 'Could not publish rate card right now.');
    } finally {
      setSavingRateCard(false);
    }
  };

  const computedRateCardCpm = useMemo(() => {
    const v = Math.max(500, Number(rcAvgViews) || 15000);
    const r = Math.max(25, Number(rcBaseRate) || 500);
    return Math.round((r / v) * 1000);
  }, [rcAvgViews, rcBaseRate]);

  return (
    <div className="space-y-4 text-[#0F172A]">
      {/* Top Exchange Bar: Mode Switcher + Single-Elevation KPI Strip */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#2563EB]">
              Programmatic Creator Ad Marketplace · Verified CPM Bidding &amp; Auto-Payouts
            </div>
            <h3
              className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0F172A] mt-0.5"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              UGC Creator Ad Exchange
            </h3>
          </div>

          <div
            role="tablist"
            aria-label="UGC Ad Exchange Mode"
            className="grid grid-cols-3 sm:inline-grid w-full sm:w-auto gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80"
          >
            {(
              [
                { id: 'brand' as const, label: 'Brand Exchange', shortLabel: 'Exchange', count: filteredRoster.length },
                { id: 'creator' as const, label: 'Creator Inbox', shortLabel: 'Inbox', count: creatorInboxOffers.length },
                { id: 'attribution' as const, label: 'Attribution & ROI', shortLabel: 'ROI', count: liveAttributionOffers.length },
              ]
            ).map((tab) => {
              const active = subView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onTriggerHaptic(4);
                    setSubView(tab.id);
                  }}
                  className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors tabular-nums text-center truncate ${
                    active
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <span className="sm:hidden">{tab.shortLabel} ({tab.count})</span>
                  <span className="hidden sm:inline">{tab.label} ({tab.count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4-Column Flat KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200 pt-3.5 gap-4 tabular-nums">
          <div>
            <div className="text-xs font-medium text-slate-500">Active Ad Spend</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0F172A] mt-0.5">
              {formatUsd(exchangeKpis.activeSpend, false)}
            </div>
            <div className="text-xs text-slate-500">
              {offers.filter((o) => o.status !== 'declined').length} structured offers
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Projected / Live Views</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#0F172A] mt-0.5">
              {formatCompactCount(exchangeKpis.totalViews)}
            </div>
            <div className="text-xs text-slate-500">
              Blended CPM {exchangeKpis.blendedCpm > 0 ? formatUsd(exchangeKpis.blendedCpm, false) : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Needs Action</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#2563EB] mt-0.5">
              {exchangeKpis.needsReviewCount}
            </div>
            <div className="text-xs text-slate-500">Drafts &amp; counter bids</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Auto-Payouts Released</div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-0.5">
              {formatUsd(exchangeKpis.paidOutTotal, false)}
            </div>
            <div className="text-xs text-slate-500">
              {exchangeKpis.roas > 0 ? `${exchangeKpis.roas.toFixed(1)}x blended ROAS` : 'Escrow protected'}
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: BRAND EXCHANGE (Brief Builder + Verified Creator Roster + Queue) */}
      {/* =================================================================== */}
      {subView === 'brand' && (
        <div className="space-y-4">
          {/* Active Campaign Brief Summary & Collapsible Brief Composer */}
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-200">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-500">
                  Active Campaign Brief · Matching creators automatically
                </div>
                <div className="text-sm font-extrabold text-[#0F172A] truncate mt-0.5">
                  {campaignTitle}
                </div>
                <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {CHANNEL_LABELS[briefChannel]} · {FORMAT_LABELS[briefFormat]} · {USAGE_LABELS[briefUsageRights]} · Target ${targetCpmNum} CPM · Launch {launchDate}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setBriefOpen((v) => !v);
                }}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{briefOpen ? 'Hide Brief' : 'Edit Campaign Brief'}</span>
                {briefOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {briefOpen && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Brand Name</label>
                    <input
                      type="text"
                      maxLength={60}
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Brand @handle</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={brandHandle}
                      onChange={(e) => setBrandHandle(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-mono font-semibold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">Campaign Title</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={campaignTitle}
                      onChange={(e) => setCampaignTitle(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Goal</label>
                    <select
                      value={campaignGoal}
                      onChange={(e) => setCampaignGoal(e.target.value as UgcCampaignGoal)}
                      className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:border-[#2563EB] focus:outline-none"
                    >
                      {(Object.keys(GOAL_LABELS) as UgcCampaignGoal[]).map((k) => (
                        <option key={k} value={k}>
                          {GOAL_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Channel</label>
                    <select
                      value={briefChannel}
                      onChange={(e) => setBriefChannel(e.target.value as UgcAdChannel)}
                      className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:border-[#2563EB] focus:outline-none"
                    >
                      {(Object.keys(CHANNEL_LABELS) as UgcAdChannel[]).map((k) => (
                        <option key={k} value={k}>
                          {CHANNEL_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Ad Format</label>
                    <select
                      value={briefFormat}
                      onChange={(e) => setBriefFormat(e.target.value as UgcAdFormat)}
                      className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:border-[#2563EB] focus:outline-none"
                    >
                      {(Object.keys(FORMAT_LABELS) as UgcAdFormat[]).map((k) => (
                        <option key={k} value={k}>
                          {FORMAT_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Usage Rights</label>
                    <select
                      value={briefUsageRights}
                      onChange={(e) => setBriefUsageRights(e.target.value as UgcUsageRights)}
                      className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:border-[#2563EB] focus:outline-none"
                    >
                      {(Object.keys(USAGE_LABELS) as UgcUsageRights[]).map((k) => (
                        <option key={k} value={k}>
                          {USAGE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Target CPM ($)</label>
                    <input
                      type="number"
                      min={5}
                      max={500}
                      value={targetCpmUsd}
                      onChange={(e) => setTargetCpmUsd(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Creative Direction &amp; Ad Brief
                    </label>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={briefSummary}
                      onChange={(e) => setBriefSummary(e.target.value)}
                      className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Target Launch Date
                    </label>
                    <input
                      type="date"
                      value={launchDate}
                      onChange={(e) => setLaunchDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs font-medium"
                    />
                  </div>
                </div>

                {/* Brief Checklist Talking Points */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    Required Brief Talking Points ({talkingPoints.length}/6 — creators verify before draft upload)
                  </div>
                  <div className="space-y-1.5">
                    {talkingPoints.map((pt, idx) => (
                      <div
                        key={`${pt}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <span className="text-slate-700 font-medium">
                          {idx + 1}. {pt}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setTalkingPoints((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove talking point ${idx + 1}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  {talkingPoints.length < 6 && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={140}
                        value={newTalkingPoint}
                        onChange={(e) => setNewTalkingPoint(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTalkingPoint();
                          }
                        }}
                        placeholder="Add talking point (e.g. Mention 15% launch code on screen)"
                        className="flex-1 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:outline-none text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddTalkingPoint}
                        className="h-9 px-3 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Verified Creator Marketplace Roster */}
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Matched Verified Creators ({filteredRoster.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Ranked by channel fit and CPM against your active brief. Click Send Offer to lock escrow in one step.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search creator or niche..."
                    className="h-9 pl-8 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-[#2563EB] focus:outline-none w-44 sm:w-52"
                  />
                </div>
                <select
                  aria-label="Filter by channel"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value as 'all' | UgcAdChannel)}
                  className="h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold cursor-pointer focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="all">All Channels</option>
                  <option value="youtube">YouTube</option>
                  <option value="instagram">Instagram / Meta</option>
                  <option value="tiktok">TikTok</option>
                </select>
                <select
                  aria-label="Filter by max CPM"
                  value={maxCpmFilter}
                  onChange={(e) => setMaxCpmFilter(e.target.value)}
                  className="h-9 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold cursor-pointer focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="all">Any CPM</option>
                  <option value="25">≤ $25 CPM</option>
                  <option value="35">≤ $35 CPM</option>
                  <option value="50">≤ $50 CPM</option>
                </select>
              </div>
            </div>

            {loadingExchange ? (
              <div className="p-5 space-y-2.5">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : filteredRoster.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <SlidersHorizontal className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-[#0F172A]">No creators match those filters</div>
                <p className="text-xs text-slate-500">
                  Clear your channel or max CPM filter to view the full exchange roster.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setChannelFilter('all');
                    setMaxCpmFilter('all');
                  }}
                  className="mt-1 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                {/* Desktop High-Density SaaS Data Grid */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 pl-5 pr-3">Creator &amp; Fit</th>
                        <th className="py-2.5 px-3">Channel</th>
                        <th className="py-2.5 px-3 text-right">Avg Views</th>
                        <th className="py-2.5 px-3 text-right">Eng. Rate</th>
                        <th className="py-2.5 px-3 text-right">Est. CPM</th>
                        <th className="py-2.5 px-3 text-right">Suggested Bid</th>
                        <th className="py-2.5 px-3 text-right">Turnaround</th>
                        <th className="py-2.5 pl-3 pr-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredRoster.map(
                        ({ creator, reasons, suggestedOfferUsd, suggestedCpmUsd }) => (
                          <tr
                            key={creator.profileId}
                            className="hover:bg-slate-50/90 transition-colors"
                          >
                            <td className="py-3 pl-5 pr-3">
                              <div className="font-extrabold text-[#0F172A]">
                                {creator.creatorName}{' '}
                                <span className="font-mono font-semibold text-slate-500">
                                  {creator.creatorHandle}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {creator.primaryTalent} · {creator.city}
                                {reasons.length > 0 ? ` · ${reasons.slice(0, 2).join(' · ')}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="font-semibold text-slate-800">
                                {CHANNEL_LABELS[creator.primaryChannel]}
                              </div>
                              <div
                                className={`text-[11px] font-semibold ${
                                  creator.isVerifiedCard ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                              >
                                {creator.isVerifiedCard ? 'Verified Rate Card' : 'Directory Est.'}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-bold tabular-nums text-[#0F172A]">
                              {formatCompactCount(creator.avgViewsPerPost)}
                            </td>
                            <td className="py-3 px-3 text-right font-semibold tabular-nums text-slate-700">
                              {creator.engagementRatePct.toFixed(1)}%
                            </td>
                            <td className="py-3 px-3 text-right font-extrabold tabular-nums">
                              <span
                                className={
                                  suggestedCpmUsd <= targetCpmNum
                                    ? 'text-emerald-700'
                                    : 'text-slate-800'
                                }
                              >
                                {formatUsd(suggestedCpmUsd, false)}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-extrabold tabular-nums text-[#0F172A]">
                              {formatUsd(suggestedOfferUsd, false)}
                            </td>
                            <td className="py-3 px-3 text-right font-semibold tabular-nums text-slate-600">
                              {creator.turnaroundHours}h
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openOfferComposer(creator, suggestedOfferUsd)}
                                className="h-8 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                              >
                                <Send className="w-3 h-3" />
                                <span>Send Offer</span>
                              </button>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile & Tablet Clean Row Cards */}
                <div className="lg:hidden divide-y divide-slate-200">
                  {filteredRoster.map(
                    ({ creator, reasons, suggestedOfferUsd, suggestedCpmUsd }) => (
                      <div key={creator.profileId} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-[#0F172A] truncate">
                              {creator.creatorName}{' '}
                              <span className="font-mono text-xs font-semibold text-slate-500">
                                {creator.creatorHandle}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {CHANNEL_LABELS[creator.primaryChannel]} · {creator.primaryTalent} ·{' '}
                              {creator.isVerifiedCard ? (
                                <span className="text-emerald-700 font-semibold">Verified Card</span>
                              ) : (
                                'Directory Est.'
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openOfferComposer(creator, suggestedOfferUsd)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send Offer</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-4 gap-2 pt-1 text-xs tabular-nums">
                          <div>
                            <div className="text-[11px] text-slate-500">Avg Views</div>
                            <div className="font-bold text-[#0F172A]">
                              {formatCompactCount(creator.avgViewsPerPost)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Est. CPM</div>
                            <div
                              className={`font-bold ${
                                suggestedCpmUsd <= targetCpmNum
                                  ? 'text-emerald-700'
                                  : 'text-[#0F172A]'
                              }`}
                            >
                              {formatUsd(suggestedCpmUsd, false)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Suggested</div>
                            <div className="font-extrabold text-[#0F172A]">
                              {formatUsd(suggestedOfferUsd, false)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">SLA</div>
                            <div className="font-bold text-slate-700">
                              {creator.turnaroundHours}h
                            </div>
                          </div>
                        </div>

                        {reasons.length > 0 && (
                          <div className="text-[11px] text-slate-500">
                            {reasons.join(' · ')}
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              </>
            )}
          </section>

          {/* Brand Campaign Pipeline & Draft Review Queue */}
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Campaign Pipeline &amp; Draft Approvals ({filteredBrandOffers.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Review counter offers, inspect creator draft links against brief talking points, and trigger automated payouts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
                {(
                  [
                    { id: 'all' as const, label: 'All' },
                    { id: 'pending' as const, label: 'Offers / Counters' },
                    { id: 'production' as const, label: 'In Production' },
                    { id: 'review' as const, label: 'Draft Review' },
                    { id: 'live' as const, label: 'Live & Paid' },
                  ]
                ).map((stage) => (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setPipelineFilter(stage.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                      pipelineFilter === stage.id
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    {stage.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredBrandOffers.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <CheckCircle2 className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-[#0F172A]">No offers in this stage yet</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Select any matched creator above and click Send Offer to dispatch a structured brief with locked CPM and escrow.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredBrandOffers.map((offer) => {
                  const statusMeta = STATUS_META[offer.status];
                  const isBusy = busyOfferId === offer.offerId;
                  return (
                    <article key={offer.offerId} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold flex flex-wrap items-center gap-1.5">
                            <span className={statusMeta.toneClass}>{statusMeta.label}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-600">{CHANNEL_LABELS[offer.channel]}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-600">{FORMAT_LABELS[offer.adFormat]}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-500">{USAGE_LABELS[offer.usageRights]}</span>
                          </div>
                          <h5 className="text-sm sm:text-base font-extrabold text-[#0F172A] mt-0.5">
                            {offer.campaignTitle}
                          </h5>
                          <div className="text-xs text-slate-600 mt-0.5">
                            Creator: <strong className="text-[#0F172A]">{offer.creatorName}</strong>{' '}
                            <span className="font-mono text-[#2563EB]">{offer.creatorHandle}</span> · Launch {offer.launchDate}
                          </div>
                        </div>

                        <div className="text-right tabular-nums shrink-0">
                          <div className="text-base font-extrabold text-[#0F172A]">
                            {formatUsd(offer.offerBidUsd, false)}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatUsd(offer.impliedCpmUsd, false)} CPM · {formatCompactCount(offer.expectedViews)} est. views
                          </div>
                        </div>
                      </div>

                      {/* Counter-Offer Banner & 1-Click Accept */}
                      {offer.status === 'countered' && offer.counterBidUsd && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-xs text-amber-950">
                            <strong>Creator Counter Rate: {formatUsd(offer.counterBidUsd, false)}</strong>
                            {offer.counterNote ? ` — "${offer.counterNote}"` : ''}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleBrandAcceptCounter(offer)}
                              className="h-8 px-3 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              {isBusy ? 'Updating...' : `Accept ${formatUsd(offer.counterBidUsd, false)}`}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCreatorRespond(offer, 'decline')}
                              className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Submitted Draft Review Panel */}
                      {offer.draftUrl && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-[#0F172A]">
                              Submitted Draft Asset · {offer.checkedTalkingPoints.length}/{offer.talkingPoints.length} Brief Points Checked
                            </div>
                            <a
                              href={offer.draftUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Review Draft Link</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          {offer.draftNote && (
                            <p className="text-xs text-slate-600">Creator note: {offer.draftNote}</p>
                          )}
                          {offer.talkingPoints.length > 0 && (
                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                              {offer.talkingPoints.map((pt) => {
                                const checked = offer.checkedTalkingPoints.includes(pt);
                                return (
                                  <li
                                    key={pt}
                                    className={`flex items-start gap-1.5 ${
                                      checked ? 'text-emerald-800 font-medium' : 'text-slate-500'
                                    }`}
                                  >
                                    <CheckCircle2
                                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                                        checked ? 'text-emerald-600' : 'text-slate-300'
                                      }`}
                                    />
                                    <span>{pt}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          {/* Brand Approval Controls */}
                          {offer.status === 'draft_submitted' && (
                            <div className="pt-2 border-t border-slate-200 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleBrandReviewDraft(offer, 'release_payout')}
                                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                  <span>
                                    {isBusy
                                      ? 'Releasing...'
                                      : `Approve & Auto-Pay ${formatUsd(offer.creatorNetUsd, false)}`}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleBrandReviewDraft(offer, 'approve_live')}
                                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                                >
                                  Approve &amp; Track Live
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveRevisionId((cur) =>
                                      cur === offer.offerId ? null : offer.offerId
                                    )
                                  }
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer whitespace-nowrap"
                                >
                                  Request Revision
                                </button>
                              </div>

                              {activeRevisionId === offer.offerId && (
                                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                  <input
                                    type="text"
                                    maxLength={400}
                                    value={revisionNoteInput}
                                    onChange={(e) => setRevisionNoteInput(e.target.value)}
                                    placeholder="Timestamped edit note (e.g. 0:08 — show promo code larger on screen)"
                                    className="flex-1 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs focus:border-[#2563EB] focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleBrandReviewDraft(offer, 'request_revision')
                                    }
                                    className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    Send Revision Note
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Approved Live -> One-Click Auto-Payout Release */}
                      {offer.status === 'approved_live' && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-xs font-semibold text-emerald-700">
                            Campaign Live · Escrow funded ({formatUsd(offer.creatorNetUsd)} creator net ready)
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSubView('attribution')}
                              className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer whitespace-nowrap"
                            >
                              Log Attribution
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleBrandReviewDraft(offer, 'release_payout')}
                              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              Release Auto-Payout
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: CREATOR INBOX (Verified Rate Card + Incoming Brand Offers)   */}
      {/* =================================================================== */}
      {subView === 'creator' && (
        <div className="space-y-4">
          {/* Creator Verified Channel & Rate Card Bar */}
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-emerald-700">
                  {mySavedRateCard
                    ? 'Verified First-Party Rate Card Active'
                    : 'Set Your Verified Channel Stats & CPM Rate Card'}
                </div>
                <div className="text-sm font-extrabold text-[#0F172A] mt-0.5 tabular-nums">
                  {mySavedRateCard
                    ? `${CHANNEL_LABELS[mySavedRateCard.primaryChannel]} · ${formatCompactCount(
                        mySavedRateCard.avgViewsPerPost
                      )} avg views · ${formatUsd(mySavedRateCard.baseRateUsd, false)} base (${formatUsd(
                        mySavedRateCard.targetCpmUsd,
                        false
                      )} CPM) · +${formatUsd(mySavedRateCard.whitelistingAddOnUsd, false)} whitelisting`
                    : 'Publish your average views, target CPM, and whitelisting add-on so brands can send direct 1-click offers.'}
                </div>
              </div>
              {currentProfile ? (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setRateCardEditorOpen((v) => !v);
                  }}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>{rateCardEditorOpen ? 'Close Rate Card' : mySavedRateCard ? 'Edit Rate Card' : 'Publish Rate Card'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onNavigateProfile}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Create Profile to Publish Card
                </button>
              )}
            </div>

            {rateCardEditorOpen && currentProfile && (
              <form onSubmit={handleSaveRateCard} className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Primary Channel</label>
                    <select
                      value={rcChannel}
                      onChange={(e) => setRcChannel(e.target.value as UgcAdChannel)}
                      className="w-full h-10 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:border-[#2563EB] focus:outline-none"
                    >
                      <option value="youtube">YouTube</option>
                      <option value="instagram">Instagram / Meta</option>
                      <option value="tiktok">TikTok</option>
                      <option value="multi">Multi-Channel</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Avg 30d Views / Post</label>
                    <input
                      type="number"
                      min={500}
                      max={500000000}
                      value={rcAvgViews}
                      onChange={(e) => setRcAvgViews(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Engagement Rate (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      value={rcEngRate}
                      onChange={(e) => setRcEngRate(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Base Integration Rate ($)
                    </label>
                    <input
                      type="number"
                      min={25}
                      max={5000000}
                      value={rcBaseRate}
                      onChange={(e) => setRcBaseRate(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      30d Paid Whitelisting Add-On ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      value={rcWhitelisting}
                      onChange={(e) => setRcWhitelisting(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Draft Turnaround (Hours)
                    </label>
                    <input
                      type="number"
                      min={12}
                      max={720}
                      value={rcTurnaround}
                      onChange={(e) => setRcTurnaround(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold tabular-nums focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Categories (comma separated)
                    </label>
                    <input
                      type="text"
                      value={rcCategories}
                      onChange={(e) => setRcCategories(e.target.value)}
                      placeholder="Streetwear, Music, Fitness"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Verified Channel URL (Optional)
                    </label>
                    <input
                      type="url"
                      value={rcChannelUrl}
                      onChange={(e) => setRcChannelUrl(e.target.value)}
                      placeholder="https://youtube.com/@yourchannel"
                      className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="font-bold text-[#0F172A] tabular-nums">
                      Auto-Calculated CPM: <span className="text-[#2563EB]">{formatUsd(computedRateCardCpm, false)}</span>
                    </span>
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rcOpenForOffers}
                        onChange={(e) => setRcOpenForOffers(e.target.checked)}
                        className="rounded border-slate-300 text-[#2563EB]"
                      />
                      <span>Open for direct brand offers</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={savingRateCard}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingRateCard ? 'Publishing...' : 'Save & Publish Rate Card'}</span>
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Creator Direct Brand Offers Inbox */}
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Incoming Direct Brand Offers ({creatorInboxOffers.length})
                </h4>
                <p className="text-xs text-slate-500">
                  Accept in 1 click, counter with your rate, or submit your unlisted draft video directly against the brand brief.
                </p>
              </div>
              {currentProfile && (
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setInboxScope('mine')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      inboxScope === 'mine' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    My Inbox
                  </button>
                  <button
                    type="button"
                    onClick={() => setInboxScope('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      inboxScope === 'all' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    All Exchange Offers
                  </button>
                </div>
              )}
            </div>

            {creatorInboxOffers.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Inbox className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-[#0F172A]">No direct offers in this inbox yet</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Publish your verified rate card above or switch to Brand Exchange to dispatch a live test campaign offer.
                </p>
                <button
                  type="button"
                  onClick={() => setSubView('brand')}
                  className="mt-1 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
                >
                  Open Brand Exchange
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {creatorInboxOffers.map((offer) => {
                  const statusMeta = STATUS_META[offer.status];
                  const isBusy = busyOfferId === offer.offerId;
                  const canRespond = offer.status === 'offer_sent';
                  const canSubmitDraft =
                    offer.status === 'accepted' || offer.status === 'revision_requested';

                  return (
                    <article key={offer.offerId} className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold flex flex-wrap items-center gap-1.5">
                            <span className={statusMeta.toneClass}>{statusMeta.label}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-700 font-bold">{offer.brandName}</span>
                            <span className="font-mono text-slate-500">{offer.brandHandle}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-500">{USAGE_LABELS[offer.usageRights]}</span>
                          </div>
                          <h5 className="text-sm sm:text-base font-extrabold text-[#0F172A] mt-0.5">
                            {offer.campaignTitle}
                          </h5>
                          <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                            {offer.briefSummary}
                          </p>
                        </div>

                        <div className="text-right tabular-nums shrink-0">
                          <div className="text-base font-extrabold text-emerald-700">
                            {formatUsd(offer.creatorNetUsd, false)} net
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatUsd(offer.offerBidUsd, false)} gross · {formatUsd(offer.impliedCpmUsd, false)} CPM
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                            {offer.payoutStatus === 'auto_released'
                              ? 'Auto-Paid Out'
                              : 'Escrow Funded · Auto-Payout on Approval'}
                          </div>
                        </div>
                      </div>

                      {offer.status === 'revision_requested' && offer.revisionNote && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950">
                          <strong>Brand Revision Note:</strong> {offer.revisionNote}
                        </div>
                      )}

                      {/* 1-Click Creator Accept / Counter / Decline */}
                      {canRespond && (
                        <div className="space-y-2.5 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCreatorRespond(offer, 'accept')}
                              className="min-h-[36px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{isBusy ? 'Accepting...' : '1-Click Accept Offer'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCounterId((cur) =>
                                  cur === offer.offerId ? null : offer.offerId
                                );
                                setCounterBidInput(String(Math.round(offer.offerBidUsd * 1.15)));
                                setCounterNoteInput('');
                              }}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#0F172A] cursor-pointer whitespace-nowrap"
                            >
                              Counter Rate
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCreatorRespond(offer, 'decline')}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 text-xs font-bold text-rose-700 cursor-pointer whitespace-nowrap"
                            >
                              Decline
                            </button>
                          </div>

                          {activeCounterId === offer.offerId && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col sm:flex-row gap-2">
                              <input
                                type="number"
                                min={25}
                                value={counterBidInput}
                                onChange={(e) => setCounterBidInput(e.target.value)}
                                placeholder="Counter USD"
                                className="w-full sm:w-32 h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-bold tabular-nums focus:border-[#2563EB] focus:outline-none"
                              />
                              <input
                                type="text"
                                maxLength={300}
                                value={counterNoteInput}
                                onChange={(e) => setCounterNoteInput(e.target.value)}
                                placeholder="Short rationale (e.g. Includes 90d paid usage + raw vertical cut)"
                                className="flex-1 h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs focus:border-[#2563EB] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleCreatorRespond(offer, 'counter')}
                                className="h-9 px-3.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                              >
                                Send Counter
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Draft Submission Panel with Interactive Brief Checklist */}
                      {canSubmitDraft && (
                        <div className="pt-1 space-y-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (activeDraftId === offer.offerId) {
                                setActiveDraftId(null);
                              } else {
                                setActiveDraftId(offer.offerId);
                                setDraftUrlInput(offer.draftUrl || '');
                                setDraftNoteInput(offer.draftNote || '');
                                setDraftCheckedPoints(
                                  offer.checkedTalkingPoints.length > 0
                                    ? offer.checkedTalkingPoints
                                    : [...offer.talkingPoints]
                                );
                              }
                            }}
                            className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>
                              {activeDraftId === offer.offerId
                                ? 'Close Draft Uploader'
                                : offer.status === 'revision_requested'
                                  ? 'Upload Revised Draft'
                                  : 'Submit Draft for Brand Approval'}
                            </span>
                          </button>

                          {activeDraftId === offer.offerId && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                              {offer.talkingPoints.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="text-xs font-bold text-[#0F172A]">
                                    Verify Brief Talking Points Before Submitting
                                  </div>
                                  {offer.talkingPoints.map((pt) => {
                                    const checked = draftCheckedPoints.includes(pt);
                                    return (
                                      <label
                                        key={pt}
                                        className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) => {
                                            if (e.target.checked) {
                                              setDraftCheckedPoints((prev) => [...prev, pt]);
                                            } else {
                                              setDraftCheckedPoints((prev) =>
                                                prev.filter((item) => item !== pt)
                                              );
                                            }
                                          }}
                                          className="mt-0.5 rounded border-slate-300 text-[#2563EB]"
                                        />
                                        <span>{pt}</span>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                  <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Unlisted Draft Video / Asset URL *
                                  </label>
                                  <input
                                    type="url"
                                    value={draftUrlInput}
                                    onChange={(e) => setDraftUrlInput(e.target.value)}
                                    placeholder="https://frame.io/... or https://youtu.be/..."
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono focus:border-[#2563EB] focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Creator Delivery Note
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={400}
                                    value={draftNoteInput}
                                    onChange={(e) => setDraftNoteInput(e.target.value)}
                                    placeholder="e.g. 4K vertical cut + clean captions included"
                                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs focus:border-[#2563EB] focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleCreatorSubmitDraft(offer)}
                                  className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                                >
                                  {isBusy ? 'Submitting...' : 'Submit Draft to Brand'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: ATTRIBUTION, CPM & AUTOMATED PAYOUT LEDGER                   */}
      {/* =================================================================== */}
      {subView === 'attribution' && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-[#0F172A]">
                Live Attribution, CPM &amp; Payout Ledger
              </h4>
              <p className="text-xs text-slate-500">
                Track real views, effective CPM, conversions, ROAS, and automated creator payouts across live UGC ads.
              </p>
            </div>
            <div className="text-xs font-bold text-slate-700 tabular-nums">
              {exchangeKpis.totalConversions.toLocaleString()} conversions ·{' '}
              {formatUsd(exchangeKpis.totalRevenue, false)} attributed revenue
            </div>
          </div>

          {liveAttributionOffers.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <BarChart3 className="w-6 h-6 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-[#0F172A]">No approved live ad placements yet</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Once a brand approves a submitted creator draft, it appears here with live CPM, conversion attribution, and automated payout status.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {liveAttributionOffers.map((offer) => {
                const views = offer.actualViews ?? offer.expectedViews;
                const actualCpm = views > 0 ? (offer.offerBidUsd / views) * 1000 : offer.impliedCpmUsd;
                const rev = offer.attributedRevenueUsd || 0;
                const roas = offer.offerBidUsd > 0 && rev > 0 ? rev / offer.offerBidUsd : 0;
                const isEditing = activeAttrId === offer.offerId;
                const isBusy = busyOfferId === offer.offerId;

                return (
                  <div key={offer.offerId} className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold flex flex-wrap items-center gap-1.5">
                          <span className="text-emerald-700">
                            {offer.status === 'paid_out' ? 'Paid Out' : 'Live Placement'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-600">{CHANNEL_LABELS[offer.channel]}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-600">{offer.creatorName} ({offer.creatorHandle})</span>
                        </div>
                        <div className="text-sm font-extrabold text-[#0F172A] mt-0.5">
                          {offer.campaignTitle}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {offer.livePostUrl && (
                          <a
                            href={offer.livePostUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1"
                          >
                            <span>Live Ad</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {offer.status === 'approved_live' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setActiveAttrId(null);
                              } else {
                                setActiveAttrId(offer.offerId);
                                setAttrLiveUrl(offer.livePostUrl || offer.draftUrl || '');
                                setAttrViews(String(offer.actualViews ?? offer.expectedViews));
                                setAttrConversions(String(offer.attributedConversions ?? 0));
                                setAttrRevenue(String(offer.attributedRevenueUsd ?? 0));
                              }
                            }}
                            className="h-8 px-3 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{isEditing ? 'Close' : 'Log Live Stats'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
                      <div>
                        <div className="text-slate-500">Ad Spend</div>
                        <div className="font-extrabold text-[#0F172A]">{formatUsd(offer.offerBidUsd, false)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Live Views</div>
                        <div className="font-extrabold text-[#0F172A]">{formatCompactCount(views)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Effective CPM</div>
                        <div className="font-extrabold text-[#2563EB]">{formatUsd(actualCpm, false)}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Conversions / Rev</div>
                        <div className="font-extrabold text-[#0F172A]">
                          {(offer.attributedConversions || 0).toLocaleString()} · {formatUsd(rev, false)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">ROAS / Payout</div>
                        <div className="font-extrabold text-emerald-700">
                          {roas > 0 ? `${roas.toFixed(2)}x` : 'Tracking'} ·{' '}
                          {offer.payoutStatus === 'auto_released' ? 'Paid' : 'Escrow'}
                        </div>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                        <div className="lg:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Published Ad URL
                          </label>
                          <input
                            type="url"
                            value={attrLiveUrl}
                            onChange={(e) => setAttrLiveUrl(e.target.value)}
                            placeholder="https://..."
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Actual Views
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={attrViews}
                            onChange={(e) => setAttrViews(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-bold tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Conversions
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={attrConversions}
                            onChange={(e) => setAttrConversions(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-bold tabular-nums"
                          />
                        </div>
                        <div className="flex gap-2 items-end">
                          <div className="flex-1">
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Revenue ($)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={attrRevenue}
                              onChange={(e) => setAttrRevenue(e.target.value)}
                              className="w-full h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-bold tabular-nums"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSaveAttribution(offer)}
                            className="h-9 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {isBusy ? '...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* 1-CLICK STRUCTURED OFFER MODAL (Brand -> Creator)                   */}
      {/* =================================================================== */}
      {offerTarget && offerEconomicsPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Send UGC Ad Offer to ${offerTarget.creatorName}`}
          onClick={() => setOfferTarget(null)}
          className="fixed inset-0 z-[95] bg-slate-950/70 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-5 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl my-auto rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#2563EB]">
                  Structured Creator Ad Offer · Escrow Protected
                </div>
                <h4 className="text-base font-extrabold text-[#0F172A] truncate mt-0.5">
                  Send Offer to {offerTarget.creatorName} ({offerTarget.creatorHandle})
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setOfferTarget(null)}
                aria-label="Close offer builder"
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSendStructuredOffer}
              className="p-5 space-y-4 max-h-[80dvh] overflow-y-auto"
            >
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                <div className="font-extrabold text-[#0F172A]">{campaignTitle}</div>
                <div className="text-slate-600">
                  {CHANNEL_LABELS[briefChannel === 'multi' ? offerTarget.primaryChannel : briefChannel]} ·{' '}
                  {FORMAT_LABELS[briefFormat]} · {USAGE_LABELS[briefUsageRights]} · Launch {launchDate}
                </div>
                <div className="text-slate-500 pt-1">{briefSummary}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Your Guaranteed Flat Bid (USD)
                  </label>
                  <input
                    type="number"
                    min={25}
                    max={10000000}
                    value={offerBidInput}
                    onChange={(e) => setOfferBidInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-slate-300 text-sm font-extrabold tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Paid Usage &amp; Whitelisting Rights
                  </label>
                  <select
                    value={briefUsageRights}
                    onChange={(e) => setBriefUsageRights(e.target.value as UgcUsageRights)}
                    className="w-full h-10 px-2.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold focus:border-[#2563EB] focus:outline-none"
                  >
                    {(Object.keys(USAGE_LABELS) as UgcUsageRights[]).map((k) => (
                      <option key={k} value={k}>
                        {USAGE_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Transparent CPM & Escrow Economics */}
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Creator Verified Avg Views</span>
                  <span className="font-bold text-[#0F172A]">
                    {offerTarget.avgViewsPerPost.toLocaleString()} views
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Implied CPM at Your Bid</span>
                  <span
                    className={`font-extrabold ${
                      offerEconomicsPreview.impliedCpmUsd <= targetCpmNum
                        ? 'text-emerald-700'
                        : 'text-[#0F172A]'
                    }`}
                  >
                    {formatUsd(offerEconomicsPreview.impliedCpmUsd, false)} CPM
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Marketplace Fee ({isVipMember ? '5% VIP' : '10% Standard'})</span>
                  <span className="font-bold text-slate-700">
                    {formatUsd(offerEconomicsPreview.platformFeeUsd)}
                  </span>
                </div>
                <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between font-extrabold text-[#0F172A]">
                  <span>Creator Guaranteed Net Payout</span>
                  <span className="text-emerald-700">
                    {formatUsd(offerEconomicsPreview.creatorNetUsd)}
                  </span>
                </div>
              </div>

              {offerError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                  {offerError}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{offerTarget.turnaroundHours}h draft SLA</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOfferTarget(null)}
                    className="h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingOffer}
                    className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {sendingOffer
                        ? 'Sending...'
                        : `Lock Escrow & Send ${formatUsd(offerEconomicsPreview.offerBidUsd, false)}`}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
