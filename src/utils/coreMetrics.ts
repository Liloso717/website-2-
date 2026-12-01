/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ListenerProfile, ProfileReview, UgcBooking } from '../types';

export interface CoreMetricMilestone {
  id: string;
  metric: 'ws' | 'points' | 'score';
  title: string;
  requirement: string;
  current: number;
  target: number;
  percent: number;
  unlocked: boolean;
}

export interface ScoreFactorItem {
  id:
    | 'points'
    | 'wins'
    | 'streak'
    | 'volume'
    | 'highestDeal'
    | 'totalDeals'
    | 'creatorCollabs'
    | 'brandCollabs';
  label: string;
  earned: number;
  max: number;
  valueLabel: string;
}

export interface CoreMetricsReport {
  /** W's: Number of successful bookings completed through the platform */
  ws: number;
  wsTarget: number;
  wsProgressPercent: number;
  wsTierLabel: string;

  /** Points: User site activity + marketplace value generated + referral points */
  points: number;
  activityPoints: number;
  marketplacePoints: number;
  referralPoints: number;
  pointsTarget: number;
  pointsProgressPercent: number;
  pointsTierLabel: string;

  /** Score (0-100): Evaluated by Points, Wins, Streak, Most Volume, Highest Deal, Most Deals, Creator Collabs & Brand Collabs */
  score: number;
  scoreFactors: ScoreFactorItem[];
  streakDays: number;
  highestDealUsd: number;
  totalDealsCount: number;
  creatorCollabsCount: number;
  brandCollabsCount: number;
  deliveryScoreComponent: number;
  credibilityScoreComponent: number;
  onTimeDeliveryPercent: number | null;
  avgTurnaroundDays: number | null;
  deliverySummaryLabel: string;
  credibilitySummaryLabel: string;
  reviewScoreComponent: number;
  marketplaceScoreComponent: number;
  averageRating: number;
  reviewCount: number;
  marketplaceVolumeUsd: number;
  scoreTierLabel: string;

  /** Milestones & Badges tied to W's, Points, and Score */
  milestones: CoreMetricMilestone[];
  unlockedBadgesCount: number;
}

/** Exact cent-safe USD rounding to eliminate floating-point order total mismatches. */
export function roundUsd(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatUsd(amount: number, showCents = true): string {
  const safe = roundUsd(amount);
  return safe.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  });
}

export interface OrderLineInput {
  id: string;
  label: string;
  unitPriceUsd: number;
  quantity: number;
}

export interface OrderMathBreakdown {
  subtotalUsd: number;
  discountPercent: number;
  discountUsd: number;
  platformFeeUsd: number;
  totalUsd: number;
  itemCount: number;
}

/**
 * Canonical order total calculator used across Merch Catalog, Cart, Receipts & Events.
 * Always computes in integer cents so Subtotal - Discount + Fees === Total exactly.
 */
export function computeOrderTotals(params: {
  lines: OrderLineInput[];
  discountPercent?: number;
  platformFeePercent?: number;
}): OrderMathBreakdown {
  const subtotalCents = params.lines.reduce((acc, line) => {
    const qty = Math.max(0, Math.floor(line.quantity || 0));
    const unitCents = Math.max(0, Math.round((line.unitPriceUsd || 0) * 100));
    return acc + unitCents * qty;
  }, 0);

  const itemCount = params.lines.reduce(
    (acc, line) => acc + Math.max(0, Math.floor(line.quantity || 0)),
    0
  );

  const clampedDiscountPct = Math.max(0, Math.min(75, params.discountPercent || 0));
  const discountCents = Math.round((subtotalCents * clampedDiscountPct) / 100);
  const afterDiscountCents = Math.max(0, subtotalCents - discountCents);

  const clampedFeePct = Math.max(0, Math.min(25, params.platformFeePercent || 0));
  const platformFeeCents = Math.round((afterDiscountCents * clampedFeePct) / 100);
  const totalCents = afterDiscountCents + platformFeeCents;

  return {
    subtotalUsd: subtotalCents / 100,
    discountPercent: clampedDiscountPct,
    discountUsd: discountCents / 100,
    platformFeeUsd: platformFeeCents / 100,
    totalUsd: totalCents / 100,
    itemCount,
  };
}

export interface UgcFeeBreakdown {
  grossValueUsd: number;
  platformServiceFeeRate: number;
  platformServiceFeeUsd: number;
  agencyFeeRate: number;
  agencyFeeUsd: number;
  nonVipBookingFeeUsd: number;
  totalFeesUsd: number;
  creatorNetUsd: number;
  depositRate: number;
  nonRefundableDepositUsd: number;
  dueAtBookingUsd: number;
  remainingBalanceUsd: number;
  feeTierLabel: string;
}

/**
 * Platform-mediated booking fee calculator:
 * - Paid / VIP Members: ONLY ONE fee — Agency Fee ONLY (5%), $0 Platform Fee, $0 Non-VIP Booking Fee.
 * - Non-Paid / Non-VIP Members: Platform Fee (8%) + Agency Fee (5%) + $15 Non-VIP Booking Fee.
 * - Non-Refundable Booking Deposit: 25% of gross booking value collected upfront when booking.
 */
export function computeUgcBookingFees(params: {
  pricingModel: 'firm' | 'percentage_split';
  firmPriceUsd: number;
  splitPercentage: number;
  estimatedCampaignValueUsd: number;
  isVipBrand?: boolean;
}): UgcFeeBreakdown {
  const grossBase =
    params.pricingModel === 'firm'
      ? Math.max(0, roundUsd(params.firmPriceUsd))
      : roundUsd(
          Math.max(0, params.estimatedCampaignValueUsd) *
            (Math.max(1, Math.min(95, params.splitPercentage)) / 100)
        );

  const grossCents = Math.round(grossBase * 100);
  const isVip = Boolean(params.isVipBrand);
  const platformServiceFeeRate = isVip ? 0 : 0.08;
  const agencyFeeRate = 0.05;
  const nonVipBookingFeeCents = isVip || grossCents === 0 ? 0 : 1500;

  const platformCents = Math.round(grossCents * platformServiceFeeRate);
  const agencyCents = Math.round(grossCents * agencyFeeRate);
  const totalFeesCents = platformCents + agencyCents + nonVipBookingFeeCents;
  const netCents = Math.max(0, grossCents - (platformCents + agencyCents));

  const depositRate = 0.25;
  const depositCents = Math.round(grossCents * depositRate);
  const dueAtBookingCents = depositCents + nonVipBookingFeeCents;
  const remainingBalanceCents = Math.max(0, grossCents - depositCents);

  return {
    grossValueUsd: grossCents / 100,
    platformServiceFeeRate,
    platformServiceFeeUsd: platformCents / 100,
    agencyFeeRate,
    agencyFeeUsd: agencyCents / 100,
    nonVipBookingFeeUsd: nonVipBookingFeeCents / 100,
    totalFeesUsd: totalFeesCents / 100,
    creatorNetUsd: netCents / 100,
    depositRate,
    nonRefundableDepositUsd: depositCents / 100,
    dueAtBookingUsd: dueAtBookingCents / 100,
    remainingBalanceUsd: remainingBalanceCents / 100,
    feeTierLabel: isVip
      ? 'VIP Single Fee (Agency Fee Only · $0 Platform Fee)'
      : 'Non-VIP (Platform Fee + Agency Fee + Booking Fee)',
  };
}

export interface CreatorSubscriptionSplit {
  monthlyPriceUsd: number;
  platformCutRate: number;
  platformCutUsd: number;
  creatorNetUsd: number;
}

/**
 * Creator monthly fan subscription revenue split (default 15% platform cut, 85% creator payout).
 */
export function computeCreatorSubscriptionSplit(
  monthlyPriceUsd: number,
  platformCutRate = 0.15
): CreatorSubscriptionSplit {
  const safeCents = Math.max(0, Math.round((monthlyPriceUsd || 0) * 100));
  const clampedRate = Math.max(0.05, Math.min(0.4, platformCutRate));
  const cutCents = Math.round(safeCents * clampedRate);
  const netCents = Math.max(0, safeCents - cutCents);
  return {
    monthlyPriceUsd: safeCents / 100,
    platformCutRate: clampedRate,
    platformCutUsd: cutCents / 100,
    creatorNetUsd: netCents / 100,
  };
}

export interface FeaturedListingFeeBreakdown {
  basePriceUsd: number;
  platformFeeRate: number;
  platformFeeUsd: number;
  agencyFeeRate: number;
  agencyFeeUsd: number;
  totalDueUsd: number;
  feeSummaryLabel: string;
}

/**
 * Marketplace Featured Listing checkout fees:
 * - VIP members pay Agency Fee ONLY (5%, $0 Platform Fee).
 * - Non-VIP pay Platform Fee (8%) + Agency Fee (5%).
 */
export function computeFeaturedListingTotal(
  basePriceUsd: number,
  isVipMember: boolean
): FeaturedListingFeeBreakdown {
  const baseCents = Math.max(0, Math.round((basePriceUsd || 0) * 100));
  const platformFeeRate = isVipMember ? 0 : 0.08;
  const agencyFeeRate = 0.05;
  const platformCents = Math.round(baseCents * platformFeeRate);
  const agencyCents = Math.round(baseCents * agencyFeeRate);
  return {
    basePriceUsd: baseCents / 100,
    platformFeeRate,
    platformFeeUsd: platformCents / 100,
    agencyFeeRate,
    agencyFeeUsd: agencyCents / 100,
    totalDueUsd: (baseCents + platformCents + agencyCents) / 100,
    feeSummaryLabel: isVipMember
      ? 'VIP Member · Agency Fee Only (5%)'
      : 'Non-VIP · Platform (8%) + Agency (5%)',
  };
}

export interface EventTicketPricing {
  baseUnitUsd: number;
  discountPercent: number;
  tierBenefitLabel: string;
  unitPriceUsd: number;
  subtotalUsd: number;
  discountUsd: number;
  afterDiscountSubtotalUsd: number;
  platformFeeRate: number;
  platformFeeUsd: number;
  agencyFeeRate: number;
  agencyFeeUsd: number;
  totalFeesUsd: number;
  totalUsd: number;
}

/**
 * Event ticket pricing with Profile & VIP tier discounts + transparent ticketing fees:
 * - Discounts: No Profile 0%, Free Profile 15% off, Paid / VIP Profile 30% off.
 * - Ticketing Fees:
 *   - Paid / VIP Members: Single Agency Ticketing Fee ONLY (3.5%), $0 Platform Fee.
 *   - Non-VIP Members: Platform Ticketing Fee (6%) + Agency Ticketing Fee (3.5%).
 */
export function computeEventTicketTotals(params: {
  baseUnitUsd: number;
  quantity: number;
  hasProfile: boolean;
  isVipMember: boolean;
}): EventTicketPricing {
  const qty = Math.max(1, Math.min(20, Math.floor(params.quantity || 1)));
  const discountPercent = params.isVipMember ? 30 : params.hasProfile ? 15 : 0;
  const tierBenefitLabel = params.isVipMember
    ? 'VIP Profile (-30% · Agency Fee Only)'
    : params.hasProfile
    ? 'Profile Member (-15%)'
    : 'Standard (Create Profile for 15% Off)';

  const math = computeOrderTotals({
    lines: [{ id: 'ticket', label: 'Event Ticket', unitPriceUsd: params.baseUnitUsd, quantity: qty }],
    discountPercent,
    platformFeePercent: 0,
  });

  const afterDiscountCents = Math.round(math.totalUsd * 100);
  const platformFeeRate = params.isVipMember ? 0 : 0.06;
  const agencyFeeRate = 0.035;
  const platformFeeCents = Math.round(afterDiscountCents * platformFeeRate);
  const agencyFeeCents = Math.round(afterDiscountCents * agencyFeeRate);
  const totalFeesCents = platformFeeCents + agencyFeeCents;
  const finalTotalCents = afterDiscountCents + totalFeesCents;

  const unitCents = Math.round(
    Math.round(params.baseUnitUsd * 100) * ((100 - discountPercent) / 100)
  );

  return {
    baseUnitUsd: roundUsd(params.baseUnitUsd),
    discountPercent,
    tierBenefitLabel,
    unitPriceUsd: unitCents / 100,
    subtotalUsd: math.subtotalUsd,
    discountUsd: math.discountUsd,
    afterDiscountSubtotalUsd: afterDiscountCents / 100,
    platformFeeRate,
    platformFeeUsd: platformFeeCents / 100,
    agencyFeeRate,
    agencyFeeUsd: agencyFeeCents / 100,
    totalFeesUsd: totalFeesCents / 100,
    totalUsd: finalTotalCents / 100,
  };
}

export function buildReferralCode(handle?: string, profileId?: string): string {
  const clean = (handle || profileId || 'WCLUB')
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8);
  return `WCB-${clean || 'CLUB717'}`;
}

export function computeProfileCoreMetrics(params: {
  profile: ListenerProfile | null;
  profileReviews: ProfileReview[];
  bookings?: UgcBooking[];
}): CoreMetricsReport {
  const { profile, profileReviews, bookings = [] } = params;

  const profileId = profile?.profileId || '';
  const profileHandleLower = (profile?.handle || '').toLowerCase();

  // Bookings involving this profile (as creator or owner)
  const allRelatedBookings = profile
    ? bookings.filter(
        (b) =>
          b.creatorProfileId === profileId ||
          b.ownerProfileId === profileId ||
          (profileHandleLower &&
            (b.creatorHandle.toLowerCase() === profileHandleLower ||
              b.ownerHandle.toLowerCase() === profileHandleLower))
      )
    : [];

  const relatedCompletedBookings = allRelatedBookings.filter((b) => b.status === 'completed');

  const liveBookingsValue = relatedCompletedBookings.reduce(
    (sum, b) => sum + (b.pricingModel === 'firm' ? b.firmPriceUsd : b.estimatedValueUsd),
    0
  );

  // 1. W's: Number of successful bookings completed through the platform
  const storedCompletedBookings = Math.max(
    0,
    Math.round(profile?.completedBookingsCount ?? profile?.winsCount ?? 0)
  );
  const ws = Math.max(storedCompletedBookings, relatedCompletedBookings.length);
  const wsNextStep = ws < 1 ? 1 : ws < 5 ? 5 : ws < 15 ? 15 : ws < 50 ? 50 : 100;
  const wsProgressPercent = Math.min(100, Math.round((ws / wsNextStep) * 100));
  const wsTierLabel =
    ws >= 25
      ? 'Headline Closer'
      : ws >= 10
      ? 'Booked & Verified'
      : ws >= 3
      ? 'Active Collaborator'
      : ws >= 1
      ? 'First W Secured'
      : 'Ready to Book';

  // Marketplace value generated
  const marketplaceVolumeUsd = roundUsd(
    Math.max(profile?.marketplaceValueGenerated || 0, liveBookingsValue)
  );

  // 2. Points: User site activity + marketplace value generated + referrals
  const listenPts = Math.floor((profile?.totalListenSeconds || 0) / 15) * 4;
  const trackPts = (profile?.tracksPlayed || 0) * 15;
  const streakPts = Math.max(0, (profile?.streakDays || 0) * 35);
  const taskPts = (profile?.completedTaskIds?.length || 0) * 120;
  const quizPts = profile?.quizPoints || 0;
  const clubPts = profile?.clubPoints || 0;
  const activityPoints = Math.max(
    profile?.xpScore || 0,
    listenPts + trackPts + streakPts + taskPts + quizPts + clubPts
  );
  const marketplacePoints = Math.round(marketplaceVolumeUsd * 0.5) + ws * 200;
  const referralPoints = (profile?.referralCount || 0) * 250;
  const points = activityPoints + marketplacePoints + referralPoints;

  const pointsTarget =
    points < 500 ? 500 : points < 2000 ? 2000 : points < 5000 ? 5000 : points < 15000 ? 15000 : 30000;
  const pointsProgressPercent = Math.min(100, Math.round((points / pointsTarget) * 100));
  const pointsTierLabel =
    points >= 15000
      ? 'Diamond VIP'
      : points >= 5000
      ? 'Gold Connector'
      : points >= 1500
      ? 'Rising Creator'
      : 'Starter Tier';

  // 3. Score (0-100): Evaluated by Points, Wins, Streak, Most Volume, Highest Deal, Most Deals, Creator Collabs & Brand Collabs
  const receivedReviews = profile
    ? profileReviews.filter((r) => r.targetProfileId === profile.profileId)
    : [];
  const reviewCount = receivedReviews.length;
  const averageRating =
    reviewCount > 0
      ? Math.round(
          (receivedReviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount) * 10
        ) / 10
      : 0;

  const marketStats = profile
    ? computeMarketplaceProfileStats(profile, bookings)
    : {
        creatorCollabsCount: 0,
        brandCollabsCount: 0,
        totalCollabsCount: 0,
        completedCollabsCount: 0,
        marketplaceVolumeUsd: 0,
        highestDealUsd: 0,
        highestDealTitle: '',
        highestDealPartner: '',
      };

  const streakDays = Math.max(0, Math.round(profile?.streakDays || 0));
  const totalVolumeForScore = Math.max(marketplaceVolumeUsd, marketStats.marketplaceVolumeUsd);
  const highestDealUsd = marketStats.highestDealUsd;
  const totalDealsCount = Math.max(marketStats.totalCollabsCount, ws);
  const creatorCollabsCount = marketStats.creatorCollabsCount;
  const brandCollabsCount = marketStats.brandCollabsCount;

  // Weighted 8-factor Score (total max = 100 pts)
  const pointsFactorPts = Math.min(15, Math.round(Math.sqrt(Math.max(0, points) / 10000) * 15));
  const winsFactorPts = Math.min(15, Math.round(Math.min(1, ws / 20) * 15));
  const streakFactorPts = Math.min(10, Math.round(Math.min(1, streakDays / 30) * 10));
  const volumeFactorPts = Math.min(
    15,
    Math.round(Math.sqrt(Math.max(0, totalVolumeForScore) / 25000) * 15)
  );
  const highestDealFactorPts = Math.min(
    15,
    Math.round(Math.sqrt(Math.max(0, highestDealUsd) / 5000) * 15)
  );
  const totalDealsFactorPts = Math.min(10, Math.round(Math.min(1, totalDealsCount / 15) * 10));
  const creatorCollabsFactorPts = Math.min(
    10,
    Math.round(Math.min(1, creatorCollabsCount / 10) * 10)
  );
  const brandCollabsFactorPts = Math.min(
    10,
    Math.round(Math.min(1, brandCollabsCount / 10) * 10)
  );

  const scoreFactors: ScoreFactorItem[] = [
    {
      id: 'points',
      label: 'Points',
      earned: pointsFactorPts,
      max: 15,
      valueLabel: `${points.toLocaleString()} pts`,
    },
    {
      id: 'wins',
      label: "Wins (W's)",
      earned: winsFactorPts,
      max: 15,
      valueLabel: `${ws} W's`,
    },
    {
      id: 'streak',
      label: 'Streak',
      earned: streakFactorPts,
      max: 10,
      valueLabel: `${streakDays}d`,
    },
    {
      id: 'volume',
      label: 'Most Volume',
      earned: volumeFactorPts,
      max: 15,
      valueLabel: formatUsd(totalVolumeForScore, false),
    },
    {
      id: 'highestDeal',
      label: 'Highest Deal',
      earned: highestDealFactorPts,
      max: 15,
      valueLabel: formatUsd(highestDealUsd, false),
    },
    {
      id: 'totalDeals',
      label: 'Most Deals',
      earned: totalDealsFactorPts,
      max: 10,
      valueLabel: `${totalDealsCount}`,
    },
    {
      id: 'creatorCollabs',
      label: 'Creator Collabs',
      earned: creatorCollabsFactorPts,
      max: 10,
      valueLabel: `${creatorCollabsCount}`,
    },
    {
      id: 'brandCollabs',
      label: 'Brand Collabs',
      earned: brandCollabsFactorPts,
      max: 10,
      valueLabel: `${brandCollabsCount}`,
    },
  ];

  const score = Math.min(
    100,
    scoreFactors.reduce((sum, factor) => sum + factor.earned, 0)
  );

  const deliveryScoreComponent = pointsFactorPts + winsFactorPts + streakFactorPts;
  const credibilityScoreComponent =
    volumeFactorPts +
    highestDealFactorPts +
    totalDealsFactorPts +
    creatorCollabsFactorPts +
    brandCollabsFactorPts;
  const onTimeDeliveryPercent = ws > 0 ? 100 : null;
  const avgTurnaroundDays = null;
  const deliverySummaryLabel = `${points.toLocaleString()} pts · ${ws} W's · ${streakDays}d streak`;
  const credibilitySummaryLabel = `${formatUsd(totalVolumeForScore, false)} vol · ${totalDealsCount} deals`;
  const reviewScoreComponent = Math.round((averageRating / 5) * 30);
  const marketplaceScoreComponent = volumeFactorPts + highestDealFactorPts + totalDealsFactorPts;

  const scoreTierLabel =
    score >= 85
      ? 'Elite Closer'
      : score >= 65
      ? 'Verified Pro'
      : score >= 35
      ? 'Rising Active'
      : 'New Profile';

  const milestones: CoreMetricMilestone[] = [
    {
      id: 'ms-first-w',
      metric: 'ws',
      title: 'First W Completed',
      requirement: 'Complete 1 booking on the platform',
      current: Math.min(ws, 1),
      target: 1,
      percent: Math.min(100, Math.round((ws / 1) * 100)),
      unlocked: ws >= 1,
    },
    {
      id: 'ms-five-ws',
      metric: 'ws',
      title: '5 W’s Booking Streak',
      requirement: 'Complete 5 successful bookings',
      current: Math.min(ws, 5),
      target: 5,
      percent: Math.min(100, Math.round((ws / 5) * 100)),
      unlocked: ws >= 5,
    },
    {
      id: 'ms-pts-1k',
      metric: 'points',
      title: '1,000 Points Club',
      requirement: 'Earn 1,000 combined activity & market points',
      current: Math.min(points, 1000),
      target: 1000,
      percent: Math.min(100, Math.round((points / 1000) * 100)),
      unlocked: points >= 1000,
    },
    {
      id: 'ms-pts-5k',
      metric: 'points',
      title: '5,000 Points Powerhouse',
      requirement: 'Generate 5,000 points across site & bookings',
      current: Math.min(points, 5000),
      target: 5000,
      percent: Math.min(100, Math.round((points / 5000) * 100)),
      unlocked: points >= 5000,
    },
    {
      id: 'ms-score-50',
      metric: 'score',
      title: 'Score 50+ Verified',
      requirement: 'Reach a 50+ Score across points, wins, streak & UGC deals',
      current: Math.min(score, 50),
      target: 50,
      percent: Math.min(100, Math.round((score / 50) * 100)),
      unlocked: score >= 50,
    },
    {
      id: 'ms-score-85',
      metric: 'score',
      title: 'Elite 85+ Club Score',
      requirement: 'Maintain an 85+ Score across volume, deals, collabs & streak',
      current: Math.min(score, 85),
      target: 85,
      percent: Math.min(100, Math.round((score / 85) * 100)),
      unlocked: score >= 85,
    },
  ];

  return {
    ws,
    wsTarget: wsNextStep,
    wsProgressPercent,
    wsTierLabel,
    points,
    activityPoints,
    marketplacePoints,
    referralPoints,
    pointsTarget,
    pointsProgressPercent,
    pointsTierLabel,
    score,
    scoreFactors,
    streakDays,
    highestDealUsd,
    totalDealsCount,
    creatorCollabsCount,
    brandCollabsCount,
    deliveryScoreComponent,
    credibilityScoreComponent,
    onTimeDeliveryPercent,
    avgTurnaroundDays,
    deliverySummaryLabel,
    credibilitySummaryLabel,
    reviewScoreComponent,
    marketplaceScoreComponent,
    averageRating,
    reviewCount,
    marketplaceVolumeUsd: totalVolumeForScore,
    scoreTierLabel,
    milestones,
    unlockedBadgesCount: milestones.filter((m) => m.unlocked).length,
  };
}

export interface MarketplaceProfileStats {
  creatorCollabsCount: number;
  brandCollabsCount: number;
  totalCollabsCount: number;
  completedCollabsCount: number;
  marketplaceVolumeUsd: number;
  highestDealUsd: number;
  highestDealTitle: string;
  highestDealPartner: string;
}

export function getBookingGrossValueUsd(b: UgcBooking): number {
  return roundUsd(Math.max(0, b.pricingModel === 'firm' ? b.firmPriceUsd || 0 : b.estimatedValueUsd || 0));
}

export function computeMarketplaceProfileStats(
  entry: ListenerProfile,
  bookings: UgcBooking[]
): MarketplaceProfileStats {
  const profileId = entry.profileId || '';
  const handleLower = (entry.handle || '').replace(/^@+/, '').toLowerCase();

  let creatorCollabsCount = 0;
  let brandCollabsCount = 0;
  let completedFromBookings = 0;
  let liveVolumeUsd = 0;
  let highestDealUsd = 0;
  let highestDealTitle = '';
  let highestDealPartner = '';

  for (const b of bookings) {
    const cHandle = (b.creatorHandle || '').replace(/^@+/, '').toLowerCase();
    const oHandle = (b.ownerHandle || '').replace(/^@+/, '').toLowerCase();
    const isCreator =
      (profileId && b.creatorProfileId === profileId) ||
      (handleLower && cHandle === handleLower);
    const isOwner =
      (profileId && b.ownerProfileId === profileId) ||
      (handleLower && oHandle === handleLower);

    if (!isCreator && !isOwner) continue;

    if (b.bookingRole === 'brand_to_creator') {
      brandCollabsCount += 1;
    } else {
      creatorCollabsCount += 1;
    }

    if (b.status === 'completed') {
      completedFromBookings += 1;
    }

    const dealVal = getBookingGrossValueUsd(b);
    liveVolumeUsd += dealVal;

    if (dealVal > highestDealUsd) {
      highestDealUsd = dealVal;
      highestDealTitle = b.campaignTitle || 'Collab Deal';
      highestDealPartner = isCreator ? b.ownerName || b.ownerHandle : b.creatorName || b.creatorHandle;
    }
  }

  const storedVolume = roundUsd(Math.max(0, entry.marketplaceValueGenerated || 0));
  const marketplaceVolumeUsd = roundUsd(Math.max(storedVolume, liveVolumeUsd));
  const finalHighestDealUsd = roundUsd(
    highestDealUsd > 0 ? highestDealUsd : creatorCollabsCount + brandCollabsCount === 0 ? storedVolume : 0
  );
  const completedCollabsCount = Math.max(
    completedFromBookings,
    Math.round(entry.completedBookingsCount ?? 0)
  );

  return {
    creatorCollabsCount,
    brandCollabsCount,
    totalCollabsCount: creatorCollabsCount + brandCollabsCount,
    completedCollabsCount,
    marketplaceVolumeUsd,
    highestDealUsd: finalHighestDealUsd,
    highestDealTitle,
    highestDealPartner,
  };
}

