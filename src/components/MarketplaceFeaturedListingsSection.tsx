/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Check,
  Crown,
  MapPin,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { ListenerProfile } from '../types';
import { computeFeaturedListingTotal, formatUsd } from '../utils/coreMetrics';
import { shareFeatureLink } from '../utils/shareFeature';
import { BookingCreatorTarget } from './UgcBookingPlannerSection';

export interface MarketplaceFeaturedListing {
  id: string;
  entityType: 'creator' | 'brand';
  profileId?: string;
  name: string;
  handle: string;
  city: string;
  category: string;
  headline: string;
  tierLabel: string;
  durationDays: number;
  createdAt: string;
}

const FEATURED_STORAGE_KEY = 'wclub_featured_marketplace_listings_v1';

const DEFAULT_FEATURED_LISTINGS: MarketplaceFeaturedListing[] = [
  {
    id: 'feat-biggs-studio',
    entityType: 'creator',
    profileId: 'mrbiggs717o',
    name: 'Mrbiggs717o Studio',
    handle: '@mrbiggs717o',
    city: 'Nashville, TN',
    category: 'Brand Campaigns · Shoutouts · Modeling',
    headline: 'Official W Club creator packages, paid video shoutouts & campaign shoots.',
    tierLabel: '30-Day Featured Partner',
    durationDays: 30,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'feat-atelier-brand',
    entityType: 'brand',
    name: 'W Club Atelier Brands',
    handle: '@thewclubbiggs',
    city: 'Atlanta, GA · Remote',
    category: 'Sponsored Lookbooks & Fittings',
    headline: 'Casting paid models, fittings, and hair models for upcoming seasonal capsules.',
    tierLabel: '14-Day Marketplace Boost',
    durationDays: 14,
    createdAt: '2026-01-02T00:00:00.000Z',
  },
];

const FEATURED_QUICK_DAYS = [1, 3, 7, 14, 30] as const;

function toDateKeyLocal(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysKey(dateKey: string, addDays: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
    ? new Date(`${dateKey}T12:00:00`)
    : new Date();
  base.setDate(base.getDate() + addDays);
  return toDateKeyLocal(base);
}

function countFeaturedDays(startKey: string, endKey: string): number {
  const s = Date.parse(`${startKey}T00:00:00`);
  const e = Date.parse(`${endKey}T00:00:00`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.max(1, Math.min(365, Math.round((e - s) / 86_400_000) + 1));
}

function computeFeaturedBasePriceUsd(days: number): number {
  const safeDays = Math.max(1, Math.min(365, Math.round(days)));
  if (safeDays === 7) return 39;
  if (safeDays === 14) return 69;
  if (safeDays === 30) return 119;
  const perDay = safeDays >= 30 ? 4 : safeDays >= 14 ? 5 : safeDays >= 7 ? 5.5 : 7;
  return Math.round(safeDays * perDay);
}

function loadFeaturedListings(): MarketplaceFeaturedListing[] {
  if (typeof window === 'undefined') return DEFAULT_FEATURED_LISTINGS;
  try {
    const raw = localStorage.getItem(FEATURED_STORAGE_KEY);
    if (!raw) return DEFAULT_FEATURED_LISTINGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_FEATURED_LISTINGS;
    return parsed as MarketplaceFeaturedListing[];
  } catch {
    return DEFAULT_FEATURED_LISTINGS;
  }
}

interface MarketplaceFeaturedListingsSectionProps {
  currentProfile: ListenerProfile | null;
  isVipMember: boolean;
  onBookFeatured: (target: BookingCreatorTarget) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const MarketplaceFeaturedListingsSection: React.FC<
  MarketplaceFeaturedListingsSectionProps
> = ({
  currentProfile,
  isVipMember,
  onBookFeatured,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [listings, setListings] = useState<MarketplaceFeaturedListing[]>(() =>
    loadFeaturedListings()
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [entityType, setEntityType] = useState<'creator' | 'brand'>('creator');
  const [startDate, setStartDate] = useState<string>(() => toDateKeyLocal(new Date()));
  const [endDate, setEndDate] = useState<string>(() => addDaysKey(toDateKeyLocal(new Date()), 2));
  const [name, setName] = useState(currentProfile?.displayName || '');
  const [handle, setHandle] = useState(currentProfile?.handle || '');
  const [city, setCity] = useState(currentProfile?.city || 'Nashville, TN');
  const [category, setCategory] = useState(
    currentProfile?.primaryTalent || 'Brand Campaigns · Modeling'
  );
  const [headline, setHeadline] = useState('');
  const [sharedId, setSharedId] = useState<string | null>(null);

  const selectedDays = useMemo(() => countFeaturedDays(startDate, endDate), [startDate, endDate]);
  const basePriceUsd = useMemo(() => computeFeaturedBasePriceUsd(selectedDays), [selectedDays]);
  const dateRangeSummary = useMemo(
    () =>
      selectedDays === 1
        ? `${startDate} (1 Day)`
        : `${startDate} → ${endDate} (${selectedDays} Days)`,
    [startDate, endDate, selectedDays]
  );

  const feeBreakdown = useMemo(
    () => computeFeaturedListingTotal(basePriceUsd, isVipMember),
    [basePriceUsd, isVipMember]
  );

  const handleShareListing = async (item: MarketplaceFeaturedListing) => {
    onTriggerHaptic(6);
    const res = await shareFeatureLink({
      feature: 'featured-listing',
      id: item.id,
      title: `Featured ${item.entityType === 'brand' ? 'Brand' : 'Creator'}: ${item.name} · Thewclubbiggs®`,
      text: `${item.name} (${item.handle}) is featured in Thewclubbiggs® Marketplace — ${item.headline}`,
    });
    if (res.status !== 'failed') {
      setSharedId(item.id);
      onShowToast?.('Featured Listing Shared', item.name);
      window.setTimeout(() => setSharedId((prev) => (prev === item.id ? null : prev)), 2000);
    }
  };

  const handleActivateFeatured = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !headline.trim()) return;
    const cleanHandle = handle.trim()
      ? handle.trim().startsWith('@')
        ? handle.trim()
        : `@${handle.trim()}`
      : `@${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}`;

    const nextItem: MarketplaceFeaturedListing = {
      id: `feat_${Date.now()}`,
      entityType,
      profileId: currentProfile?.profileId,
      name: name.trim(),
      handle: cleanHandle,
      city: city.trim() || 'Remote',
      category: category.trim() || (entityType === 'brand' ? 'Brand Partner' : 'Featured Creator'),
      headline: headline.trim(),
      tierLabel: `${selectedDays}-Day Run · ${startDate}${selectedDays > 1 ? ` → ${endDate}` : ''}`,
      durationDays: selectedDays,
      createdAt: new Date().toISOString(),
    };

    const updated = [nextItem, ...listings].slice(0, 12);
    setListings(updated);
    try {
      localStorage.setItem(FEATURED_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }

    setHeadline('');
    setDrawerOpen(false);
    onTriggerHaptic([10, 20, 12]);
    onShowToast?.(
      'Featured Listing Live!',
      `${nextItem.name} pinned to the Marketplace (${formatUsd(feeBreakdown.totalDueUsd)} total).`
    );
  };

  return (
    <section className="rounded-[22px] bg-gradient-to-br from-[#0F172A] via-[#131F3A] to-[#0F172A] text-white border border-slate-800 p-3.5 sm:p-5 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-amber-300 font-bold">
            <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
            <span>Featured Listings · Creators &amp; Brands</span>
          </div>
          <h3
            className="text-sm sm:text-lg font-extrabold tracking-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Pinned Marketplace Spotlight
          </h3>
          <p className="hidden sm:block text-xs text-slate-300">
            Creators &amp; brands pay to stay pinned at the top of the Talent Marketplace.{' '}
            <span className="text-amber-200 font-semibold">
              {isVipMember
                ? 'VIP: Agency Fee Only (5%, $0 Platform Fee)'
                : 'Non-VIP: Platform (8%) + Agency (5%)'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(8);
            setDrawerOpen((prev) => !prev);
          }}
          className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{drawerOpen ? 'Close Spotlight Form' : 'Pay to Get Featured'}</span>
        </button>
      </div>

      {/* Inline Pay-to-Be-Featured Checkout Form */}
      {drawerOpen && (
        <form
          onSubmit={handleActivateFeatured}
          className="rounded-2xl bg-white text-[#0F172A] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#0F172A]">
              Promote Your Creator Profile or Brand Campaign
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close featured form"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'creator', label: 'Creator Spotlight' },
                { id: 'brand', label: 'Brand Casting / Partner' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEntityType(opt.id)}
                className={`py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                  entityType === opt.id
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-[#F8FAFF] text-slate-700 border-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2 rounded-xl bg-[#F8FAFF] border border-slate-200 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-extrabold text-[#0F172A]">
                Flexible Day-to-Day Dates
              </span>
              <span className="text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                {dateRangeSummary} · {formatUsd(basePriceUsd, false)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[10px] font-bold text-slate-600 mb-0.5">Start Date</span>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStartDate(next);
                    if (endDate && next > endDate) setEndDate(next);
                  }}
                  className="w-full h-8 px-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0F172A]"
                />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold text-slate-600 mb-0.5">End Date</span>
                <input
                  type="date"
                  required
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-8 px-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0F172A]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {FEATURED_QUICK_DAYS.map((d) => {
                const active = selectedDays === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setEndDate(addDaysKey(startDate, d - 1))}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border transition-colors ${
                      active
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {d === 1 ? '1 Day' : `${d} Days`} · {formatUsd(computeFeaturedBasePriceUsd(d), false)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={entityType === 'brand' ? 'Brand Name *' : 'Creator Name *'}
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
            />
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@handle"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-mono"
            />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / Remote"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
            />
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category (e.g. Paid Model, UGC Brand, Stylist)"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
            />
          </div>

          <input
            required
            type="text"
            maxLength={140}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Spotlight Pitch (e.g. Booking summer brand bundles, fittings & shoutouts) *"
            className="w-full h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
          />

          <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <div className="space-y-0.5">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-500" />
                <span>{feeBreakdown.feeSummaryLabel}</span>
              </div>
              <div className="text-[11px] text-slate-600">
                Placement {formatUsd(feeBreakdown.basePriceUsd)}
                {feeBreakdown.platformFeeUsd > 0
                  ? ` + Platform ${formatUsd(feeBreakdown.platformFeeUsd)}`
                  : ' · $0 Platform Fee (VIP)'}{' '}
                + Agency {formatUsd(feeBreakdown.agencyFeeUsd)}
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              Activate Featured · {formatUsd(feeBreakdown.totalDueUsd)}
            </button>
          </div>
        </form>
      )}

      {/* Pinned Featured Cards — Compact horizontal swipe rail on mobile, 2-col grid on md+ */}
      <div className="flex md:grid md:grid-cols-2 gap-2.5 overflow-x-auto md:overflow-visible no-scrollbar snap-x snap-mandatory pb-0.5">
        {listings.slice(0, 4).map((item) => (
          <article
            key={item.id}
            className="min-w-[260px] max-w-[290px] md:min-w-0 md:max-w-none snap-start shrink-0 rounded-2xl bg-white/[0.07] border border-amber-300/35 p-3 sm:p-3.5 flex flex-col justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-extrabold text-amber-300">
                  <Star className="w-3 h-3 fill-amber-300" />
                  <span>
                    Featured {item.entityType === 'brand' ? 'Brand' : 'Creator'} · {item.tierLabel}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void handleShareListing(item)}
                  aria-label={`Share featured listing ${item.name}`}
                  className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  {sharedId === item.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <h4 className="text-sm font-extrabold text-white">{item.name}</h4>
                <span className="text-[11px] font-mono text-amber-200/90">{item.handle}</span>
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-0.5">
                  <MapPin className="w-3 h-3 text-amber-300" />
                  {item.city}
                </span>
                <span>·</span>
                <span>{item.category}</span>
              </div>
              <p className="text-xs text-slate-200/90 leading-relaxed pt-0.5">{item.headline}</p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(8);
                  onBookFeatured({
                    profileId: item.profileId || item.id,
                    displayName: item.name,
                    handle: item.handle,
                    city: item.city,
                    primaryTalent: item.category,
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-300 text-[#0F172A] text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                Book / Collaborate
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
