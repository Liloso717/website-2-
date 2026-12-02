/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  FolderCheck,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ListenerProfile,
  ProfileReview,
  TalentPortfolioItem,
  UgcBooking,
} from '../types';
import {
  CoreMetricsReport,
  computeMarketplaceProfileStats,
  formatUsd,
  getBookingGrossValueUsd,
} from '../utils/coreMetrics';

type AnalyticsRange = '7d' | '30d' | 'all';

interface UserUgcAnalyticsDashboardProps {
  profile: ListenerProfile | null;
  coreMetrics: CoreMetricsReport;
  ugcBookings: UgcBooking[];
  portfolioItems: TalentPortfolioItem[];
  profileReviews: ProfileReview[];
  onOpenMarketplace: () => void;
  onOpenTracker: () => void;
  onOpenPortfolio: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

function getBookingTimestampMs(b: UgcBooking): number {
  const candidates = [b.completedAt, b.updatedAt, b.createdAt];
  for (const val of candidates) {
    if (!val) continue;
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
      try {
        return (val as { toMillis: () => number }).toMillis();
      } catch {
        // fallback below
      }
    }
    if (typeof val === 'object' && 'seconds' in val && typeof (val as { seconds?: number }).seconds === 'number') {
      return (val as { seconds: number }).seconds * 1000;
    }
    if (typeof val === 'string') {
      const parsed = Date.parse(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return Date.now();
}

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortAxisDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const SCORE_BAR_COLORS = [
  '#2563EB',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#6366F1',
];

export function UserUgcAnalyticsDashboard({
  profile,
  coreMetrics,
  ugcBookings,
  portfolioItems,
  profileReviews,
  onOpenMarketplace,
  onOpenTracker,
  onOpenPortfolio,
  onTriggerHaptic,
}: UserUgcAnalyticsDashboardProps) {
  const [range, setRange] = useState<AnalyticsRange>('30d');

  const profileId = profile?.profileId || '';
  const handleLower = (profile?.handle || '').replace(/^@+/, '').toLowerCase();

  // Filter strictly to UGC bookings involving this user profile
  const myBookings = useMemo(() => {
    if (!profile) return [];
    return ugcBookings.filter((b) => {
      const cHandle = (b.creatorHandle || '').replace(/^@+/, '').toLowerCase();
      const oHandle = (b.ownerHandle || '').replace(/^@+/, '').toLowerCase();
      return (
        (profileId && (b.creatorProfileId === profileId || b.ownerProfileId === profileId)) ||
        (handleLower && (cHandle === handleLower || oHandle === handleLower))
      );
    });
  }, [profile, profileId, handleLower, ugcBookings]);

  const rangedBookings = useMemo(() => {
    if (range === 'all') return myBookings;
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 86_400_000;
    return myBookings.filter((b) => getBookingTimestampMs(b) >= cutoff);
  }, [myBookings, range]);

  const marketStats = useMemo(() => {
    if (!profile) {
      return {
        creatorCollabsCount: 0,
        brandCollabsCount: 0,
        totalCollabsCount: 0,
        completedCollabsCount: 0,
        marketplaceVolumeUsd: 0,
        highestDealUsd: 0,
        highestDealTitle: '',
        highestDealPartner: '',
      };
    }
    return computeMarketplaceProfileStats(profile, rangedBookings);
  }, [profile, rangedBookings]);

  const allTimeStats = useMemo(() => {
    if (!profile) {
      return {
        creatorCollabsCount: 0,
        brandCollabsCount: 0,
        totalCollabsCount: 0,
        completedCollabsCount: 0,
        marketplaceVolumeUsd: 0,
        highestDealUsd: 0,
        highestDealTitle: '',
        highestDealPartner: '',
      };
    }
    return computeMarketplaceProfileStats(profile, myBookings);
  }, [profile, myBookings]);

  // Financial & pipeline metrics strictly from UGC bookings
  const financialSummary = useMemo(() => {
    let grossUsd = 0;
    let creatorNetUsd = 0;
    let brandVolumeUsd = 0;
    let creatorVolumeUsd = 0;
    let firmCount = 0;
    let splitCount = 0;
    let completedCount = 0;
    let inTheWorksCount = 0;
    let vipDealsCount = 0;

    for (const b of rangedBookings) {
      const gross = getBookingGrossValueUsd(b);
      grossUsd += gross;
      creatorNetUsd += Math.max(0, b.creatorNetUsd || gross * 0.87);

      if (b.bookingRole === 'brand_to_creator') {
        brandVolumeUsd += gross;
      } else {
        creatorVolumeUsd += gross;
      }

      if (b.pricingModel === 'firm') firmCount += 1;
      else splitCount += 1;

      if (b.status === 'completed') completedCount += 1;
      else inTheWorksCount += 1;

      if (b.isVipBrand) vipDealsCount += 1;
    }

    const total = rangedBookings.length;
    const effectiveGross = Math.max(
      grossUsd,
      range === 'all' ? allTimeStats.marketplaceVolumeUsd : 0
    );
    const effectiveCompleted = Math.max(
      completedCount,
      range === 'all' ? coreMetrics.ws : 0
    );
    const effectiveTotal = Math.max(total, effectiveCompleted);
    const completionRate =
      effectiveTotal > 0 ? Math.round((effectiveCompleted / effectiveTotal) * 100) : 0;
    const avgDealUsd = effectiveTotal > 0 ? effectiveGross / effectiveTotal : 0;

    return {
      grossUsd: effectiveGross,
      creatorNetUsd: creatorNetUsd > 0 ? creatorNetUsd : effectiveGross * 0.9,
      brandVolumeUsd,
      creatorVolumeUsd,
      firmCount,
      splitCount,
      completedCount: effectiveCompleted,
      inTheWorksCount,
      vipDealsCount,
      total: effectiveTotal,
      completionRate,
      avgDealUsd,
    };
  }, [rangedBookings, range, allTimeStats.marketplaceVolumeUsd, coreMetrics.ws]);

  // Time-series chart data for UGC Deal Volume & Bookings
  const timelineSeries = useMemo(() => {
    const bucketCount = range === '7d' ? 7 : range === '30d' ? 10 : 6;
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    if (range === '7d') {
      const map = new Map<string, { label: string; volumeUsd: number; deals: number }>();
      for (let i = 6; i >= 0; i -= 1) {
        const dt = new Date(now.getTime() - i * 86_400_000);
        map.set(toDayKey(dt), { label: formatShortAxisDate(dt), volumeUsd: 0, deals: 0 });
      }
      for (const b of rangedBookings) {
        const key = toDayKey(new Date(getBookingTimestampMs(b)));
        const bucket = map.get(key);
        if (bucket) {
          bucket.volumeUsd += getBookingGrossValueUsd(b);
          bucket.deals += 1;
        }
      }
      return Array.from(map.values());
    }

    if (range === '30d') {
      // 10 buckets of 3 days each
      const buckets: { startMs: number; endMs: number; label: string; volumeUsd: number; deals: number }[] = [];
      for (let i = bucketCount - 1; i >= 0; i -= 1) {
        const endMs = now.getTime() - i * 3 * 86_400_000 + 86_400_000;
        const startMs = endMs - 3 * 86_400_000;
        buckets.push({
          startMs,
          endMs,
          label: formatShortAxisDate(new Date(startMs)),
          volumeUsd: 0,
          deals: 0,
        });
      }
      for (const b of rangedBookings) {
        const ts = getBookingTimestampMs(b);
        const match = buckets.find((bk) => ts >= bk.startMs && ts < bk.endMs);
        if (match) {
          match.volumeUsd += getBookingGrossValueUsd(b);
          match.deals += 1;
        }
      }
      return buckets.map(({ label, volumeUsd, deals }) => ({ label, volumeUsd, deals }));
    }

    // All time: last 6 calendar months
    const monthBuckets: { key: string; label: string; volumeUsd: number; deals: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      monthBuckets.push({
        key,
        label: dt.toLocaleDateString('en-US', { month: 'short' }),
        volumeUsd: 0,
        deals: 0,
      });
    }
    for (const b of rangedBookings) {
      const dt = new Date(getBookingTimestampMs(b));
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const match = monthBuckets.find((m) => m.key === key);
      if (match) {
        match.volumeUsd += getBookingGrossValueUsd(b);
        match.deals += 1;
      }
    }
    return monthBuckets.map(({ label, volumeUsd, deals }) => ({ label, volumeUsd, deals }));
  }, [rangedBookings, range]);

  // Portfolio proof & endorsements
  const myPortfolio = useMemo(() => {
    if (!profile) return [];
    return portfolioItems
      .filter((item) => item.profileId === profile.profileId)
      .sort((a, b) => (b.endorsements || 0) - (a.endorsements || 0));
  }, [profile, portfolioItems]);

  const totalEndorsements = useMemo(
    () => myPortfolio.reduce((sum, item) => sum + (item.endorsements || 0), 0),
    [myPortfolio]
  );

  // Reviews distribution (5★ down to 1★)
  const reviewDistribution = useMemo(() => {
    const mine = profile
      ? profileReviews.filter((r) => r.targetProfileId === profile.profileId)
      : [];
    const total = mine.length;
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = mine.filter((r) => Math.round(r.rating) === stars).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { stars, count, pct };
    });
  }, [profile, profileReviews]);

  // 8-factor UGC Score chart data
  const scoreFactorChartData = useMemo(
    () =>
      coreMetrics.scoreFactors.map((factor, idx) => ({
        name: factor.label,
        earned: factor.earned,
        max: factor.max,
        pct: factor.max > 0 ? Math.round((factor.earned / factor.max) * 100) : 0,
        valueLabel: factor.valueLabel,
        color: SCORE_BAR_COLORS[idx % SCORE_BAR_COLORS.length],
      })),
    [coreMetrics.scoreFactors]
  );

  const brandSharePct = useMemo(() => {
    const sum = marketStats.brandCollabsCount + marketStats.creatorCollabsCount;
    if (sum === 0) return 50;
    return Math.round((marketStats.brandCollabsCount / sum) * 100);
  }, [marketStats.brandCollabsCount, marketStats.creatorCollabsCount]);

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* Header + Timeframe Control */}
      <div className="rounded-[24px] bg-[#0F172A] text-white p-4 sm:p-5 border border-slate-800 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.55)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-sky-300 font-semibold flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 shrink-0" />
              <span>User Profile · UGC &amp; Creator Analytics</span>
            </div>
            <h3
              className="text-lg sm:text-xl font-extrabold tracking-tight text-white mt-0.5 leading-tight"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {profile?.displayName ? `${profile.displayName}’s UGC Analytics` : 'Your UGC Analytics'}
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-[54ch]">
              Dedicated strictly to your UGC deals, creator &amp; brand collabs, credibility score, portfolio endorsements, and client reviews.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="UGC analytics date range"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700/80 shrink-0"
          >
            {(
              [
                { id: '7d' as const, label: '7D' },
                { id: '30d' as const, label: '30D' },
                { id: 'all' as const, label: 'All Time' },
              ]
            ).map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setRange(opt.id);
                    onTriggerHaptic(4);
                  }}
                  className={`min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Top 4 UGC KPI Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4">
          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
              <span>UGC Deal Volume</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums leading-tight">
              {formatUsd(financialSummary.grossUsd, false)}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              Est. Net {formatUsd(financialSummary.creatorNetUsd, false)} · Avg {formatUsd(financialSummary.avgDealUsd, false)}
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
              <span>Collabs &amp; W&apos;s</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums leading-tight">
              {financialSummary.completedCount} W&apos;s
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {financialSummary.total} total deals · {financialSummary.completionRate}% closed
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
              <span>UGC Score</span>
              <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums leading-tight">
              {coreMetrics.score}
              <span className="text-sm font-semibold text-slate-400">/100</span>
            </div>
            <div className="text-[11px] text-amber-200/90 font-medium truncate">
              {coreMetrics.scoreTierLabel} · {coreMetrics.streakDays}d streak
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
              <span>Proof &amp; Rating</span>
              <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-white tabular-nums leading-tight">
              {coreMetrics.reviewCount > 0 ? `${coreMetrics.averageRating.toFixed(1)} ★` : 'New'}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">
              {coreMetrics.reviewCount} reviews · {myPortfolio.length} works · {totalEndorsements} likes
            </div>
          </div>
        </div>
      </div>

      {/* Chart 1: UGC Deal Volume & Bookings Activity */}
      <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_12px_30px_-14px_rgba(29,78,216,0.12)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A] tracking-tight">
              UGC Revenue &amp; Booking Velocity
            </h4>
            <p className="text-xs text-slate-500">
              Gross UGC deal value tracked across{' '}
              {range === '7d' ? 'the last 7 days' : range === '30d' ? 'the last 30 days' : 'the last 6 months'}.
            </p>
          </div>
          <div className="text-right tabular-nums">
            <div className="text-xs font-bold text-[#1D4ED8]">
              {rangedBookings.length} booking{rangedBookings.length === 1 ? '' : 's'}
            </div>
            <div className="text-[11px] text-slate-500">
              {formatUsd(financialSummary.grossUsd, false)} gross
            </div>
          </div>
        </div>

        {rangedBookings.length === 0 ? (
          <div className="rounded-2xl bg-[#F8FAFF] border border-dashed border-[#CBD8F0] p-5 text-center space-y-2.5">
            <TrendingUp className="w-6 h-6 text-[#2563EB] mx-auto" />
            <div className="text-sm font-bold text-[#0F172A]">
              No UGC bookings logged in this timeframe yet
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Book a creator collab or accept a brand campaign on the Talent Marketplace to track live deal velocity, payout splits, and completion rate here.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onOpenMarketplace();
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Open UGC Marketplace</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onOpenTracker();
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Open 30-Day Tracker</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineSeries} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="ugcVolumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #DCE8FC',
                    fontSize: 12,
                    color: '#0F172A',
                  }}
                  formatter={(value, name) => {
                    const num = typeof value === 'number' ? value : Number(value || 0);
                    return [
                      name === 'volumeUsd' ? formatUsd(num, false) : `${num} deals`,
                      name === 'volumeUsd' ? 'Deal Volume' : 'Bookings',
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="volumeUsd"
                  stroke="#2563EB"
                  strokeWidth={2.4}
                  fill="url(#ugcVolumeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Deal Mix (Brand vs Creator) + Status Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Collab Split & Pricing Mix */}
        <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.1)] space-y-4">
          <div>
            <h4 className="text-sm font-extrabold text-[#0F172A]">
              Brand vs. Creator Collab Split
            </h4>
            <p className="text-xs text-slate-500">
              How your UGC work breaks down across brand campaigns and creator collabs.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-[#1D4ED8]">
                Brand Deals · {marketStats.brandCollabsCount} ({formatUsd(financialSummary.brandVolumeUsd, false)})
              </span>
              <span className="text-[#059669]">
                Creator Collabs · {marketStats.creatorCollabsCount} ({formatUsd(financialSummary.creatorVolumeUsd, false)})
              </span>
            </div>
            <div className="h-3 rounded-full bg-emerald-100 overflow-hidden flex">
              <div
                className="h-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${brandSharePct}%` }}
              />
              <div
                className="h-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${100 - brandSharePct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
            <div className="rounded-xl bg-[#F8FAFF] p-3">
              <div className="text-[11px] text-slate-500 font-semibold">Firm Price Deals</div>
              <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {financialSummary.firmCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFF] p-3">
              <div className="text-[11px] text-slate-500 font-semibold">Percentage Splits</div>
              <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                {financialSummary.splitCount}
              </div>
            </div>
          </div>

          {/* Highest Deal Highlight */}
          <div className="rounded-xl bg-[#0F172A] text-white p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10.5px] font-mono text-amber-300 font-semibold">
                Highest Single Deal
              </div>
              <div className="text-sm font-bold text-white truncate mt-0.5">
                {allTimeStats.highestDealTitle || 'Ready for your first flagship deal'}
              </div>
              {allTimeStats.highestDealPartner && (
                <div className="text-[11px] text-slate-300 truncate">
                  with {allTimeStats.highestDealPartner}
                </div>
              )}
            </div>
            <div className="text-lg font-extrabold text-amber-300 tabular-nums shrink-0">
              {formatUsd(allTimeStats.highestDealUsd, false)}
            </div>
          </div>
        </div>

        {/* Status Pipeline */}
        <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.1)] space-y-3.5">
          <div>
            <h4 className="text-sm font-extrabold text-[#0F172A]">
              UGC Deal Pipeline Status
            </h4>
            <p className="text-xs text-slate-500">
              Conversion health across pending requests, active work, and completed W&apos;s.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                label: 'Completed (W’s)',
                count: financialSummary.completedCount,
                barClass: 'bg-emerald-500',
                textClass: 'text-emerald-700',
              },
              {
                label: 'In The Works (Active)',
                count: financialSummary.inTheWorksCount,
                barClass: 'bg-blue-500',
                textClass: 'text-blue-700',
              },
              {
                label: 'VIP Brand Bookings',
                count: financialSummary.vipDealsCount,
                barClass: 'bg-amber-500',
                textClass: 'text-amber-700',
              },
            ].map((row) => {
              const denom = Math.max(1, financialSummary.total);
              const pct = Math.min(100, Math.round((row.count / denom) * 100));
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-slate-700">{row.label}</span>
                    <span className={`font-bold ${row.textClass}`}>
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.barClass} transition-all duration-300`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 font-medium">
              Referral credits earned: <strong className="text-[#0F172A] tabular-nums">{profile?.referralCount || 0}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onOpenTracker();
              }}
              className="text-[#2563EB] hover:text-[#1D4ED8] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Manage Tracker</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 8-Factor UGC Credibility Score Breakdown */}
      <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.1)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              8-Factor UGC Credibility Score Breakdown
            </h4>
            <p className="text-xs text-slate-500">
              Exact weighting powering your {coreMetrics.score}/100 creator &amp; marketplace score.
            </p>
          </div>
          <span className="text-xs font-extrabold text-[#1D4ED8] tabular-nums">
            {coreMetrics.score} / 100 pts · {coreMetrics.scoreTierLabel}
          </span>
        </div>

        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={scoreFactorChartData}
              layout="vertical"
              margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fontSize: 10.5, fill: '#64748B' }}
                tickFormatter={(v: number) => `${v}%`}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={106}
                tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #DCE8FC',
                  fontSize: 12,
                  color: '#0F172A',
                }}
                formatter={(_value, _name, item) => {
                  const p = item?.payload as
                    | { earned: number; max: number; valueLabel: string }
                    | undefined;
                  if (!p) return ['', ''];
                  return [`${p.earned}/${p.max} pts (${p.valueLabel})`, 'Score Factor'];
                }}
              />
              <Bar dataKey="pct" radius={[0, 6, 6, 0]} barSize={16}>
                {scoreFactorChartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Reviews Rating Distribution + Top Portfolio Works */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Rating Breakdown */}
        <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.1)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-[#0F172A]">Client &amp; Peer Reviews</h4>
            <span className="text-xs font-bold text-amber-600 tabular-nums">
              {coreMetrics.reviewCount > 0
                ? `${coreMetrics.averageRating.toFixed(1)} ★ avg (${coreMetrics.reviewCount})`
                : '0 reviews yet'}
            </span>
          </div>

          <div className="space-y-2">
            {reviewDistribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-2.5 text-xs tabular-nums">
                <span className="w-8 font-bold text-slate-700 shrink-0">{row.stars} ★</span>
                <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-slate-500 font-semibold shrink-0">
                  {row.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Portfolio Proof */}
        <div className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.1)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-[#0F172A]">Top Portfolio Proof</h4>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onOpenPortfolio();
              }}
              className="text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Manage ({myPortfolio.length})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {myPortfolio.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAFF] border border-dashed border-[#CBD8F0] p-4 text-center space-y-2">
              <FolderCheck className="w-5 h-5 text-[#2563EB] mx-auto" />
              <div className="text-xs font-semibold text-slate-600">
                Add UGC clips, modeling shots, or campaign deliverables to track endorsements.
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {myPortfolio.slice(0, 4).map((item, idx) => (
                <div
                  key={item.itemId}
                  className="flex items-center justify-between gap-2.5 py-2 border-b border-slate-100 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0F172A] truncate">
                      {idx + 1}. {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {item.talentCategory} · {item.socialPlatform || item.mediaType}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] tabular-nums shrink-0">
                    <Sparkles className="w-3 h-3" />
                    <span>{item.endorsements || 0}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Quick Action Bar */}
      <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Users className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span>
            Ready to grow your UGC volume? Pitch brands or book creator collabs directly.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            onOpenMarketplace();
          }}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
        >
          <span>Open UGC Marketplace</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
