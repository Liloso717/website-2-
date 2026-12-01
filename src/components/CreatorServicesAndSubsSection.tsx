/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Camera,
  Check,
  Clock,
  Crown,
  Edit3,
  Heart,
  MapPin,
  Package,
  Scissors,
  Share2,
  ShieldCheck,
  Shirt,
  Sparkles,
  Video,
} from 'lucide-react';
import { ListenerProfile, UgcBooking } from '../types';
import {
  computeCreatorSubscriptionSplit,
  computeUgcBookingFees,
  formatUsd,
} from '../utils/coreMetrics';
import { shareFeatureLink } from '../utils/shareFeature';
import {
  BookingServicePreset,
  UgcBookingModal,
} from './UgcBookingPlannerSection';

export interface ProfileQuickFactsData {
  baseCity: string;
  turnaround: string;
  heightAndSizing: string;
  availability: string;
  startingRate: string;
  specialties: string;
}

interface CreatorSubscriptionTier {
  id: string;
  name: string;
  monthlyPriceUsd: number;
  badge: string;
  perks: string[];
}

const DEFAULT_SUBSCRIPTION_TIERS: CreatorSubscriptionTier[] = [
  {
    id: 'tier-inner-circle',
    name: 'Inner Circle',
    monthlyPriceUsd: 9,
    badge: 'Fan Favorite',
    perks: ['Subscriber-only drops & behind-the-scenes clips', 'Priority shoutout queue', 'Monthly member badge'],
  },
  {
    id: 'tier-backstage',
    name: 'Backstage Studio',
    monthlyPriceUsd: 25,
    badge: 'Most Popular',
    perks: ['Weekly unreleased demos & lookbook previews', '15% off personal shoutouts', 'Direct subscriber Q&A access'],
  },
  {
    id: 'tier-exec-vip',
    name: 'Executive Patron',
    monthlyPriceUsd: 59,
    badge: 'VIP Access',
    perks: ['1 complimentary shoutout per quarter', 'Early access to fittings & live sessions', 'Name credited on monthly drops'],
  },
];

interface BookMeOfferCard {
  id: string;
  group: 'bundle' | 'shoutout' | 'modeling';
  title: string;
  subtitle: string;
  priceUsd: number;
  deliverables: string;
  presetCategory: BookingServicePreset['category'];
}

const BOOK_ME_OFFERS: BookMeOfferCard[] = [
  // Bundled Brand Campaign Packages
  {
    id: 'bundle-starter',
    group: 'bundle',
    title: 'Starter Brand Bundle',
    subtitle: '2 Reels + 2 Story Frames + 14-Day Ad Rights',
    priceUsd: 650,
    deliverables: '2 Edited Reels + 2 Stories + 14-Day Paid Usage',
    presetCategory: 'campaign_bundle',
  },
  {
    id: 'bundle-full-launch',
    group: 'bundle',
    title: 'Full Launch Campaign Bundle',
    subtitle: '4 Reels + 5 Raw UGC Hooks + Stills + 30-Day Rights',
    priceUsd: 1450,
    deliverables: '4 Reels + 5 Raw Hooks + 8 Campaign Stills + 30-Day Usage',
    presetCategory: 'campaign_bundle',
  },
  {
    id: 'bundle-retainer',
    group: 'bundle',
    title: 'Monthly Brand Retainer Pack',
    subtitle: '8 Videos + Lookbook Stills + Dedicated Story Drops',
    priceUsd: 2800,
    deliverables: '8 UGC Videos + Lookbook Stills + Weekly Story Mentions',
    presetCategory: 'campaign_bundle',
  },
  // Personal Shoutouts — Paid Video Messages
  {
    id: 'shoutout-personal',
    group: 'shoutout',
    title: 'Personal Birthday / Hype Video',
    subtitle: 'Custom 45–60s HD video message · 72h turnaround',
    priceUsd: 75,
    deliverables: 'Custom 45–60s Personal Shoutout Video (HD MP4)',
    presetCategory: 'shoutout',
  },
  {
    id: 'shoutout-brand-promo',
    group: 'shoutout',
    title: 'Event / Small Biz Shoutout Video',
    subtitle: '60s energy shoutout for pop-ups, drops & promos',
    priceUsd: 150,
    deliverables: '60s Custom Event or Business Promo Video Message',
    presetCategory: 'shoutout',
  },
  {
    id: 'shoutout-express',
    group: 'shoutout',
    title: '24-Hour Rush VIP Shoutout',
    subtitle: 'Priority same-day/24h studio personal video message',
    priceUsd: 225,
    deliverables: 'Priority 24h Custom HD Video Shoutout',
    presetCategory: 'shoutout',
  },
  // Book Me Services: Paid Model, Fitting, Hair Model
  {
    id: 'svc-paid-model',
    group: 'modeling',
    title: 'Paid Model',
    subtitle: 'Editorial, streetwear lookbook, e-comm & music video sets',
    priceUsd: 450,
    deliverables: 'Half-Day Paid Model Booking (Up to 4 Styled Looks)',
    presetCategory: 'paid_model',
  },
  {
    id: 'svc-fitting',
    group: 'modeling',
    title: 'Fitting',
    subtitle: 'Live garment fit check, designer capsule & sizing notes',
    priceUsd: 225,
    deliverables: '2-Hour Garment Fitting Session + Sizing Feedback',
    presetCategory: 'fitting',
  },
  {
    id: 'svc-hair-model',
    group: 'modeling',
    title: 'Hair Model',
    subtitle: 'Salon showcases, haircare brands & editorial transformations',
    priceUsd: 275,
    deliverables: 'Hair Model Session + Photo/Reel Campaign Rights',
    presetCategory: 'hair_model',
  },
];

function quickFactsKey(profileId: string): string {
  return `wclub_quick_facts_v1_${profileId}`;
}

function loadQuickFacts(profile: ListenerProfile): ProfileQuickFactsData {
  const defaults: ProfileQuickFactsData = {
    baseCity: profile.city || 'Nashville, TN · Travel Ready',
    turnaround: '48–72 Hours',
    heightAndSizing: '5\'11" · L Tops · 32W · Size 10.5',
    availability: 'Open for Campaigns, Models & Shoutouts',
    startingRate: '$75 Shoutouts · $225+ Sessions',
    specialties:
      [profile.primaryTalent, profile.secondaryTalent].filter(Boolean).join(' · ') ||
      'Brand Campaigns · Paid Model · Fitting · Hair Model',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(quickFactsKey(profile.profileId));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ProfileQuickFactsData>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

function subsStorageKey(): string {
  return 'wclub_creator_subscriptions_v1';
}

function loadSubscribedMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(subsStorageKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

interface CreatorServicesAndSubsSectionProps {
  targetProfile: ListenerProfile;
  currentProfile: ListenerProfile | null;
  isOwner?: boolean;
  isVipMember?: boolean;
  onBookingCreated?: (booking: UgcBooking) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const CreatorServicesAndSubsSection: React.FC<CreatorServicesAndSubsSectionProps> = ({
  targetProfile,
  currentProfile,
  isOwner = false,
  isVipMember = false,
  onBookingCreated,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [activeSection, setActiveSection] = useState<'book-me' | 'quick-facts' | 'subscriptions'>('book-me');
  const [facts, setFacts] = useState<ProfileQuickFactsData>(() => loadQuickFacts(targetProfile));
  const [editingFacts, setEditingFacts] = useState(false);
  const [activeServiceTab, setActiveServiceTab] = useState<'bundle' | 'shoutout' | 'modeling'>('bundle');
  const [shoutoutRecipient, setShoutoutRecipient] = useState('');
  const [shoutoutPrompt, setShoutoutPrompt] = useState('');
  const [activeBookingPreset, setActiveBookingPreset] = useState<BookingServicePreset | null>(null);
  const [copiedShareKey, setCopiedShareKey] = useState<string | null>(null);
  const [subscribedMap, setSubscribedMap] = useState<Record<string, string>>(() => loadSubscribedMap());

  const activeTierId = subscribedMap[targetProfile.profileId] || null;

  const visibleOffers = useMemo(
    () => BOOK_ME_OFFERS.filter((o) => o.group === activeServiceTab),
    [activeServiceTab]
  );

  const handleSaveFacts = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(quickFactsKey(targetProfile.profileId), JSON.stringify(facts));
    } catch {
      // Ignore storage quota errors
    }
    setEditingFacts(false);
    onTriggerHaptic(8);
    onShowToast?.('Quick Facts Updated', 'Your public profile quick facts are live.');
  };

  const triggerShare = async (
    key: string,
    payload: Parameters<typeof shareFeatureLink>[0]
  ) => {
    onTriggerHaptic(6);
    const res = await shareFeatureLink(payload);
    if (res.status !== 'failed') {
      setCopiedShareKey(key);
      onShowToast?.('Share Link Ready', payload.title);
      window.setTimeout(() => setCopiedShareKey((prev) => (prev === key ? null : prev)), 2000);
    }
  };

  const openBookingForOffer = (offer: BookMeOfferCard) => {
    onTriggerHaptic(8);
    const customNote =
      offer.group === 'shoutout' && (shoutoutRecipient.trim() || shoutoutPrompt.trim())
        ? `Shoutout for ${shoutoutRecipient.trim() || 'Recipient'}: ${
            shoutoutPrompt.trim() || 'Custom personal video message'
          }`
        : offer.subtitle;

    setActiveBookingPreset({
      id: offer.id,
      label: offer.title,
      category: offer.presetCategory,
      campaignTitle: offer.title,
      deliverables: offer.deliverables,
      campaignDetails: customNote,
      priceUsd: offer.priceUsd,
    });
  };

  const handleToggleSubscribe = (tier: CreatorSubscriptionTier) => {
    onTriggerHaptic([8, 16, 10]);
    const next = { ...subscribedMap };
    if (next[targetProfile.profileId] === tier.id) {
      delete next[targetProfile.profileId];
      onShowToast?.('Subscription Cancelled', `Unsubscribed from ${targetProfile.displayName}.`);
    } else {
      next[targetProfile.profileId] = tier.id;
      const split = computeCreatorSubscriptionSplit(tier.monthlyPriceUsd, 0.15);
      onShowToast?.(
        `Subscribed · ${tier.name} (${formatUsd(tier.monthlyPriceUsd, false)}/mo)`,
        `${targetProfile.displayName} receives ${formatUsd(split.creatorNetUsd)}/mo (15% platform cut).`
      );
    }
    setSubscribedMap(next);
    try {
      localStorage.setItem(subsStorageKey(), JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="space-y-3">
      {/* Compact 3-Tab Switcher — Eliminates vertical stacking on mobile */}
      <div
        role="tablist"
        aria-label="Creator services and profile sections"
        className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#EEF3FC] border border-[#DCE8FC]"
      >
        {(
          [
            { id: 'book-me', label: 'Book Me' },
            { id: 'quick-facts', label: 'Quick Facts' },
            { id: 'subscriptions', label: 'Subscriptions' },
          ] as const
        ).map((tab) => {
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                onTriggerHaptic(4);
                setActiveSection(tab.id);
              }}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* 1. PROFILE QUICK FACTS (EDITABLE FOR OWNER + 1-TAP SHAREABLE)         */}
      {/* ===================================================================== */}
      {activeSection === 'quick-facts' && (
      <section className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 space-y-3.5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] font-bold text-[#2563EB]">
              Profile Quick Facts
            </div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A]">
              At-a-Glance Booking Specs
            </h4>
          </div>
          <div className="flex items-center gap-1.5">
            {isOwner && (
              <button
                type="button"
                onClick={() => setEditingFacts((prev) => !prev)}
                className="h-8 px-2.5 rounded-xl bg-[#EEF3FC] hover:bg-blue-100 text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{editingFacts ? 'Cancel' : 'Edit Facts'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                void triggerShare('quick-facts', {
                  feature: 'quick-facts',
                  id: targetProfile.profileId,
                  title: `${targetProfile.displayName} Quick Facts · Thewclubbiggs®`,
                  text: `${targetProfile.displayName} (${targetProfile.handle}) · ${facts.baseCity} · ${facts.specialties} · ${facts.startingRate}`,
                })
              }
              className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedShareKey === 'quick-facts' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>
        </div>

        {editingFacts ? (
          <form onSubmit={handleSaveFacts} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                ['baseCity', 'Base City / Travel'],
                ['turnaround', 'Turnaround Time'],
                ['heightAndSizing', 'Height & Sizing (Model / Fitting)'],
                ['availability', 'Booking Availability'],
                ['startingRate', 'Starting Rates'],
                ['specialties', 'Specialties'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block text-[10.5px] font-bold text-slate-500 mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={facts[field]}
                  onChange={(e) => setFacts((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="w-full h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            ))}
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-black text-white text-xs font-extrabold cursor-pointer"
              >
                Save Quick Facts
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#2563EB]" />
                <span>Base</span>
              </div>
              <div className="font-bold text-[#0F172A] mt-0.5 leading-snug">{facts.baseCity}</div>
            </div>
            <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#2563EB]" />
                <span>Turnaround</span>
              </div>
              <div className="font-bold text-[#0F172A] mt-0.5 leading-snug">{facts.turnaround}</div>
            </div>
            <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Shirt className="w-3 h-3 text-[#2563EB]" />
                <span>Height / Sizing</span>
              </div>
              <div className="font-bold text-[#0F172A] mt-0.5 leading-snug">
                {facts.heightAndSizing}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-600" />
                <span>Availability</span>
              </div>
              <div className="font-bold text-emerald-700 mt-0.5 leading-snug">
                {facts.availability}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Starting Rate
              </div>
              <div className="font-bold text-[#0F172A] mt-0.5 leading-snug">
                {facts.startingRate}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Specialties
              </div>
              <div className="font-bold text-[#0F172A] mt-0.5 leading-snug">
                {facts.specialties}
              </div>
            </div>
          </div>
        )}
      </section>
      )}

      {/* ===================================================================== */}
      {/* 2. BOOK ME SERVICES: CAMPAIGN BUNDLES · SHOUTOUTS · MODEL/FITTING/HAIR */}
      {/* ===================================================================== */}
      {activeSection === 'book-me' && (
      <section className="rounded-[24px] bg-white border border-[#DCE8FC] p-4 sm:p-5 space-y-3.5 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.12)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] font-bold text-[#2563EB] flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5" />
              <span>Book Me Services</span>
            </div>
            <h4 className="text-sm sm:text-base font-extrabold text-[#0F172A] mt-0.5">
              Campaign Bundles, Paid Video Shoutouts &amp; Studio Bookings
            </h4>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              {isVipMember
                ? 'VIP Active: Agency Fee Only (5% · $0 Platform Fee · $0 Booking Fee) · 25% non-refundable deposit locks your date.'
                : 'Non-VIP: Platform (8%) + Agency (5%) + $15 Booking Fee · 25% non-refundable deposit required when booking.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              void triggerShare('book-me-menu', {
                feature: 'book-me',
                id: targetProfile.profileId,
                title: `Book ${targetProfile.displayName} · Campaigns, Shoutouts & Modeling`,
                text: `Book ${targetProfile.displayName} (${targetProfile.handle}) for Brand Campaign Bundles, Personal Shoutouts, Paid Model, Fitting & Hair Model sessions.`,
              })
            }
            className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {copiedShareKey === 'book-me-menu' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Menu</span>
              </>
            )}
          </button>
        </div>

        {/* Service Category Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EEF3FC] border border-[#DCE8FC]">
          {(
            [
              { id: 'bundle', label: 'Campaign Bundles', icon: Package },
              { id: 'shoutout', label: 'Personal Shoutouts', icon: Video },
              { id: 'modeling', label: 'Model · Fitting · Hair', icon: Camera },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeServiceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setActiveServiceTab(tab.id);
                }}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0F172A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Optional Shoutout Personalization Fields */}
        {activeServiceTab === 'shoutout' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] p-3">
            <input
              type="text"
              value={shoutoutRecipient}
              onChange={(e) => setShoutoutRecipient(e.target.value)}
              placeholder="Who is this shoutout for? (e.g. Jordan's 25th)"
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium"
            />
            <input
              type="text"
              value={shoutoutPrompt}
              onChange={(e) => setShoutoutPrompt(e.target.value)}
              placeholder="What should they say? (Occasion, vibe, inside joke)"
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium"
            />
          </div>
        )}

        {/* Service Offer Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {visibleOffers.map((offer) => {
            const breakdown = computeUgcBookingFees({
              pricingModel: 'firm',
              firmPriceUsd: offer.priceUsd,
              splitPercentage: 0,
              estimatedCampaignValueUsd: offer.priceUsd,
              isVipBrand: isVipMember,
            });
            const shareId = `offer-${offer.id}`;
            return (
              <article
                key={offer.id}
                className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#0F172A] leading-snug flex items-center gap-1.5">
                      {offer.presetCategory === 'hair_model' && (
                        <Scissors className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                      )}
                      <span>{offer.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void triggerShare(shareId, {
                          feature: offer.group === 'shoutout' ? 'shoutout' : offer.group === 'bundle' ? 'campaign-bundle' : 'book-me',
                          id: `${targetProfile.profileId}-${offer.id}`,
                          title: `${offer.title} with ${targetProfile.displayName} (${formatUsd(offer.priceUsd, false)})`,
                          text: `${offer.subtitle} — Book ${targetProfile.displayName} on Thewclubbiggs®`,
                        })
                      }
                      aria-label={`Share ${offer.title}`}
                      className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      {copiedShareKey === shareId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{offer.subtitle}</p>
                  <div className="pt-1 space-y-0.5 tabular-nums">
                    <div className="text-base font-black text-[#0F172A]">
                      {formatUsd(offer.priceUsd, false)}
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-600">
                      Non-refundable deposit (25%):{' '}
                      <strong className="text-[#1D4ED8]">
                        {formatUsd(breakdown.dueAtBookingUsd)} due today
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isVipMember
                        ? 'VIP: Agency Fee Only (5%) · $0 Platform Fee'
                        : 'Includes $15 non-VIP booking fee · Platform + Agency'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openBookingForOffer(offer)}
                  className="w-full py-2 px-3 rounded-xl bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Book · {formatUsd(breakdown.dueAtBookingUsd)} Deposit</span>
                </button>
              </article>
            );
          })}
        </div>
      </section>
      )}

      {/* ===================================================================== */}
      {/* 3. CREATOR MONTHLY SUBSCRIPTIONS (FANS SUBSCRIBE · 15% PLATFORM CUT)  */}
      {/* ===================================================================== */}
      {activeSection === 'subscriptions' && (
      <section className="rounded-[24px] bg-[#0F172A] text-white border border-slate-800 p-4 sm:p-5 space-y-3.5 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] font-bold text-amber-300 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              <span>Creator Monthly Subscriptions</span>
            </div>
            <h4 className="text-sm sm:text-base font-extrabold text-white mt-0.5">
              Subscribe to {targetProfile.displayName} Monthly
            </h4>
            <p className="text-[11.5px] text-slate-300 mt-0.5">
              Fans support monthly for exclusive access — transparent <strong>85% creator payout / 15% platform cut</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void triggerShare('creator-sub', {
                feature: 'creator-subscription',
                id: targetProfile.profileId,
                title: `Subscribe to ${targetProfile.displayName} (${targetProfile.handle}) Monthly`,
                text: `Join ${targetProfile.displayName}'s monthly fan club on Thewclubbiggs® starting at $9/mo.`,
              })
            }
            className="h-8 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {copiedShareKey === 'creator-sub' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Tiers</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {DEFAULT_SUBSCRIPTION_TIERS.map((tier) => {
            const isSubscribed = activeTierId === tier.id;
            const split = computeCreatorSubscriptionSplit(tier.monthlyPriceUsd, 0.15);
            const shareKey = `sub-${tier.id}`;
            return (
              <div
                key={tier.id}
                className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-3 ${
                  isSubscribed
                    ? 'bg-amber-400/15 border-amber-300/70'
                    : 'bg-white/[0.06] border-white/12'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-amber-300">
                      {tier.badge}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void triggerShare(shareKey, {
                          feature: 'creator-subscription',
                          id: `${targetProfile.profileId}-${tier.id}`,
                          title: `${tier.name} · ${targetProfile.displayName} (${formatUsd(tier.monthlyPriceUsd, false)}/mo)`,
                          text: `Subscribe to ${targetProfile.displayName}'s ${tier.name} tier on Thewclubbiggs®`,
                        })
                      }
                      aria-label={`Share ${tier.name} tier`}
                      className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                    >
                      {copiedShareKey === shareKey ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-white">{tier.name}</div>
                    <div className="text-lg font-black text-amber-300 tabular-nums">
                      {formatUsd(tier.monthlyPriceUsd, false)}
                      <span className="text-[11px] font-semibold text-slate-300">/month</span>
                    </div>
                    <div className="text-[10px] text-slate-300 tabular-nums mt-0.5">
                      Creator keeps {formatUsd(split.creatorNetUsd)} · Platform cut {formatUsd(split.platformCutUsd)} (15%)
                    </div>
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-200">
                    {tier.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleSubscribe(tier)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5 ${
                    isSubscribed
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-[#0F172A]'
                      : 'bg-white hover:bg-amber-300 text-[#0F172A]'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${isSubscribed ? 'fill-current' : ''}`} />
                  <span>{isSubscribed ? 'Subscribed · Manage' : `Subscribe · ${formatUsd(tier.monthlyPriceUsd, false)}/mo`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Pre-filled Booking Modal for Selected Book Me Service / Shoutout / Campaign Bundle */}
      {activeBookingPreset && (
        <UgcBookingModal
          creator={{
            profileId: targetProfile.profileId,
            displayName: targetProfile.displayName,
            handle: targetProfile.handle,
            city: targetProfile.city || 'Remote',
            primaryTalent: targetProfile.primaryTalent || 'Creator',
            preferredSplitPct: targetProfile.preferredSplitPct,
          }}
          currentProfile={currentProfile}
          isVipMember={isVipMember}
          initialPreset={activeBookingPreset}
          onClose={() => setActiveBookingPreset(null)}
          onBookingCreated={(booking) => {
            setActiveBookingPreset(null);
            onBookingCreated?.(booking);
          }}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
