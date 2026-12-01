/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Crown,
  Handshake,
  Layers,
  Lock,
  Plus,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ListenerProfile } from '../types';
import { computeUgcBookingFees, formatUsd } from '../utils/coreMetrics';
import { shareFeatureLink } from '../utils/shareFeature';
import { BookingCreatorTarget, BookingServicePreset } from './UgcBookingPlannerSection';

export type CollabBundleAudience = 'both' | 'brands' | 'creators';

export interface CollabBundleMember {
  id: string;
  name: string;
  handle: string;
  role: string;
  splitPct: number;
  lockedPreferredSplit?: boolean;
}

export interface ParticipatingBrandCoSponsor {
  id: string;
  brandName: string;
  handleOrUrl: string;
  contributionUsd: number;
  deliverableFocus: string;
  dateWindow: string;
  joinedAt: string;
}

export interface CollabBundlePackage {
  id: string;
  title: string;
  audience: CollabBundleAudience;
  deliverables: string;
  basePriceUsd: number;
  dateWindow: string;
  members: CollabBundleMember[];
  openToCreatorTeamUp: boolean;
  openToCoSponsors: boolean;
  maxCoSponsors: number;
  coSponsorBuyInUsd: number;
  participatingBrands: ParticipatingBrandCoSponsor[];
  createdAt: string;
}

const STORAGE_KEY = 'wclub_collab_bundles_v1';

function toLocalDateKey(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToKey(dateKey: string, delta: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateKey)
    ? new Date(`${dateKey}T12:00:00`)
    : new Date();
  base.setDate(base.getDate() + delta);
  return toLocalDateKey(base);
}

const DEFAULT_COLLAB_BUNDLES: CollabBundlePackage[] = [
  {
    id: 'collab-visual-drop-squad',
    title: 'Visual Drop Squad',
    audience: 'both',
    deliverables: '2 Music Reels + 6 Campaign Stills + Wardrobe Styling + 30-Day Usage',
    basePriceUsd: 1800,
    dateWindow: 'Flexible · 3–7 Day Turnaround',
    members: [
      { id: 'm1', name: 'Mrbiggs717o', handle: '@mrbiggs717o', role: 'Lead Artist & Model', splitPct: 50 },
      { id: 'm2', name: 'Kairo Lens', handle: '@lensbykairo', role: 'Director & Edit', splitPct: 30 },
      { id: 'm3', name: 'Zoe Atelier', handle: '@styledbyzoe', role: 'Styling & Hair', splitPct: 20 },
    ],
    openToCreatorTeamUp: true,
    openToCoSponsors: true,
    maxCoSponsors: 3,
    coSponsorBuyInUsd: 450,
    participatingBrands: [
      {
        id: 'brand-seed-1',
        brandName: 'W Club Atelier',
        handleOrUrl: '@thewclubbiggs',
        contributionUsd: 450,
        deliverableFocus: 'Wardrobe Tag & Product Placement',
        dateWindow: 'Flexible Drop Window',
        joinedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'collab-lookbook-fitting-crew',
    title: 'Lookbook & Fitting Crew',
    audience: 'brands',
    deliverables: 'Half-Day Studio Lookbook + 4 Styled Fits + Garment Fitting Notes',
    basePriceUsd: 950,
    dateWindow: 'Book Any 1–5 Days',
    members: [
      { id: 'm4', name: 'Mrbiggs717o', handle: '@mrbiggs717o', role: 'Paid Model & Fitting', splitPct: 60 },
      { id: 'm5', name: 'Studio Light Nash', handle: '@studiolightnash', role: 'Editorial Photo', splitPct: 40 },
    ],
    openToCreatorTeamUp: true,
    openToCoSponsors: true,
    maxCoSponsors: 2,
    coSponsorBuyInUsd: 350,
    participatingBrands: [],
    createdAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'collab-creator-cypher-pack',
    title: 'Creator Cypher & Cross-Promo',
    audience: 'creators',
    deliverables: 'Joint Collab Reel + Cross-Posted Stories + Mixed 60s Cutdown',
    basePriceUsd: 550,
    dateWindow: 'Flexible · 72h Delivery',
    members: [
      { id: 'm6', name: 'Mrbiggs717o', handle: '@mrbiggs717o', role: 'Feature & Shoutout', splitPct: 55 },
      { id: 'm7', name: 'Mix By Dante', handle: '@mixbydante', role: 'Mix & Cutdowns', splitPct: 45 },
    ],
    openToCreatorTeamUp: true,
    openToCoSponsors: true,
    maxCoSponsors: 2,
    coSponsorBuyInUsd: 250,
    participatingBrands: [],
    createdAt: '2026-01-03T00:00:00.000Z',
  },
];

function loadCollabBundles(): CollabBundlePackage[] {
  if (typeof window === 'undefined') return DEFAULT_COLLAB_BUNDLES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COLLAB_BUNDLES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_COLLAB_BUNDLES;
    return parsed as CollabBundlePackage[];
  } catch {
    return DEFAULT_COLLAB_BUNDLES;
  }
}

function saveCollabBundles(items: CollabBundlePackage[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 24)));
  } catch {
    // ignore quota errors
  }
}

function normalizeHandle(raw: string, fallbackName: string): string {
  const trimmed = raw.trim();
  if (trimmed) return trimmed.startsWith('@') || /^https?:\/\//i.test(trimmed) ? trimmed : `@${trimmed}`;
  const slug = fallbackName.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18);
  return `@${slug || 'creator'}`;
}

function distributeEqualSplits(members: CollabBundleMember[]): CollabBundleMember[] {
  if (members.length === 0) return [];
  const lockedSum = members
    .filter((m) => m.lockedPreferredSplit)
    .reduce((sum, m) => sum + Math.max(1, Math.min(95, Math.round(m.splitPct || 0))), 0);
  const unlockedIndices = members
    .map((m, i) => (m.lockedPreferredSplit ? -1 : i))
    .filter((i) => i >= 0);

  if (unlockedIndices.length === 0) {
    return members;
  }

  const remaining = Math.max(unlockedIndices.length, 100 - lockedSum);
  const base = Math.floor(remaining / unlockedIndices.length);
  const rem = remaining - base * unlockedIndices.length;

  let unlockedPos = 0;
  return members.map((m) => {
    if (m.lockedPreferredSplit) return m;
    const pct = base + (unlockedPos < rem ? 1 : 0);
    unlockedPos += 1;
    return { ...m, splitPct: pct };
  });
}

interface CollabBundlesSectionProps {
  currentProfile: ListenerProfile | null;
  profiles: ListenerProfile[];
  isVipMember: boolean;
  onBookBundle: (target: BookingCreatorTarget, preset: BookingServicePreset) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const CollabBundlesSection: React.FC<CollabBundlesSectionProps> = ({
  currentProfile,
  profiles,
  isVipMember,
  onBookBundle,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [bundles, setBundles] = useState<CollabBundlePackage[]>(() => loadCollabBundles());
  const [audienceFilter, setAudienceFilter] = useState<'all' | 'brands' | 'creators'>('all');
  const [sharedId, setSharedId] = useState<string | null>(null);

  // Create Collab Bundle Drawer State
  const [builderOpen, setBuilderOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [audience, setAudience] = useState<CollabBundleAudience>('both');
  const [deliverables, setDeliverables] = useState('');
  const [basePriceInput, setBasePriceInput] = useState('1200');
  const [startDate, setStartDate] = useState(() => toLocalDateKey(new Date()));
  const [endDate, setEndDate] = useState(() => addDaysToKey(toLocalDateKey(new Date()), 4));
  const [openToCreatorTeamUp, setOpenToCreatorTeamUp] = useState(true);
  const [openToCoSponsors, setOpenToCoSponsors] = useState(true);
  const [maxCoSponsors, setMaxCoSponsors] = useState(3);
  const [coSponsorBuyInInput, setCoSponsorBuyInInput] = useState('350');
  const [draftMembers, setDraftMembers] = useState<CollabBundleMember[]>(() => {
    const leadLocked =
      currentProfile?.preferredSplitPct && currentProfile.preferredSplitPct > 0
        ? Math.max(1, Math.min(95, Math.round(currentProfile.preferredSplitPct)))
        : null;
    return [
      {
        id: 'draft-lead',
        name: currentProfile?.displayName || 'Lead Creator',
        handle: currentProfile?.handle || '@mrbiggs717o',
        role: currentProfile?.primaryTalent || 'Lead Creator',
        splitPct: leadLocked ?? 50,
        lockedPreferredSplit: Boolean(leadLocked),
      },
      {
        id: 'draft-partner',
        name: '',
        handle: '',
        role: 'Co-Creator / Video / Styling',
        splitPct: leadLocked ? Math.max(1, 100 - leadLocked) : 50,
      },
    ];
  });

  // Spectating Brand Participation Drawer State
  const [participateBundleId, setParticipateBundleId] = useState<string | null>(null);
  const [brandName, setBrandName] = useState('');
  const [brandHandleOrUrl, setBrandHandleOrUrl] = useState('');
  const [brandBuyInInput, setBrandBuyInInput] = useState('');
  const [brandDeliverableFocus, setBrandDeliverableFocus] = useState('Product Placement + Tag');
  const [brandStartDate, setBrandStartDate] = useState(() => toLocalDateKey(new Date()));
  const [brandEndDate, setBrandEndDate] = useState(() => addDaysToKey(toLocalDateKey(new Date()), 2));

  // Creator Team-Up Drawer State
  const [teamUpBundleId, setTeamUpBundleId] = useState<string | null>(null);
  const [joinCreatorName, setJoinCreatorName] = useState(currentProfile?.displayName || '');
  const [joinCreatorHandle, setJoinCreatorHandle] = useState(currentProfile?.handle || '');
  const [joinCreatorRole, setJoinCreatorRole] = useState(currentProfile?.primaryTalent || 'Model / UGC Creator');

  const visibleBundles = useMemo(() => {
    if (audienceFilter === 'all') return bundles;
    return bundles.filter((b) => b.audience === 'both' || b.audience === audienceFilter);
  }, [bundles, audienceFilter]);

  const draftSplitTotal = useMemo(
    () => draftMembers.reduce((sum, m) => sum + (Number(m.splitPct) || 0), 0),
    [draftMembers]
  );

  const participatingTargetBundle = useMemo(
    () => bundles.find((b) => b.id === participateBundleId) || null,
    [bundles, participateBundleId]
  );

  const teamUpTargetBundle = useMemo(
    () => bundles.find((b) => b.id === teamUpBundleId) || null,
    [bundles, teamUpBundleId]
  );

  const parsedBrandBuyIn = Math.max(
    50,
    Math.round(Number(brandBuyInInput.replace(/[^0-9.]/g, '')) || participatingTargetBundle?.coSponsorBuyInUsd || 300)
  );
  const coSponsorFees = useMemo(
    () =>
      computeUgcBookingFees({
        pricingModel: 'firm',
        firmPriceUsd: parsedBrandBuyIn,
        splitPercentage: 0,
        estimatedCampaignValueUsd: parsedBrandBuyIn,
        isVipBrand: isVipMember,
      }),
    [parsedBrandBuyIn, isVipMember]
  );

  const handleShareBundle = async (bundle: CollabBundlePackage) => {
    onTriggerHaptic(6);
    const totalPool =
      bundle.basePriceUsd +
      bundle.participatingBrands.reduce((sum, b) => sum + b.contributionUsd, 0);
    const res = await shareFeatureLink({
      feature: 'collab-bundle',
      id: bundle.id,
      title: `${bundle.title} (${bundle.members.length}-Creator Collab Bundle) · Thewclubbiggs®`,
      text: `Team up with or book ${bundle.members.map((m) => m.handle).join(' + ')} — ${bundle.deliverables} (${formatUsd(totalPool, false)} deal pool${bundle.openToCoSponsors ? ', open to co-sponsoring brands' : ''}).`,
    });
    if (res.status !== 'failed') {
      setSharedId(bundle.id);
      onShowToast?.('Collab Bundle Shared', bundle.title);
      window.setTimeout(() => setSharedId((prev) => (prev === bundle.id ? null : prev)), 2000);
    }
  };

  const handleCreateBundle = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMembers = draftMembers
      .filter((m) => m.name.trim() || m.handle.trim())
      .map((m, idx) => {
        const cleanHandle = normalizeHandle(m.handle, m.name);
        const matched =
          (currentProfile &&
            currentProfile.handle.toLowerCase() === cleanHandle.toLowerCase() &&
            currentProfile) ||
          profiles.find((p) => p.handle.toLowerCase() === cleanHandle.toLowerCase()) ||
          null;
        const profileLockedPct =
          matched?.preferredSplitPct && matched.preferredSplitPct > 0
            ? Math.max(1, Math.min(95, Math.round(matched.preferredSplitPct)))
            : null;
        const isLocked = Boolean(m.lockedPreferredSplit || profileLockedPct);
        return {
          id: m.id || `m_${Date.now()}_${idx}`,
          name: m.name.trim() || m.handle.replace(/^@/, ''),
          handle: cleanHandle,
          role: m.role.trim() || 'Collaborator',
          splitPct:
            profileLockedPct ?? Math.max(1, Math.min(95, Math.round(Number(m.splitPct) || 0))),
          ...(isLocked ? { lockedPreferredSplit: true } : {}),
        };
      });

    if (!title.trim() || !deliverables.trim() || cleanMembers.length < 2) {
      onShowToast?.('Add at least 2 creators', 'Collab Bundles require 2 or more creators.');
      return;
    }

    const lockedSum = cleanMembers
      .filter((m) => m.lockedPreferredSplit)
      .reduce((s, m) => s + m.splitPct, 0);
    const unlockedCount = cleanMembers.filter((m) => !m.lockedPreferredSplit).length;
    if (lockedSum > 100 || (unlockedCount > 0 && lockedSum + unlockedCount > 100)) {
      onShowToast?.(
        'Locked Creator Splits Exceed 100%',
        'Creators’ preferred profile splits are non-negotiable and cannot be reduced.'
      );
      return;
    }

    const totalPct = cleanMembers.reduce((s, m) => s + m.splitPct, 0);
    if (unlockedCount === 0 && totalPct !== 100) {
      onShowToast?.(
        'Locked Splits Must Total 100%',
        `Combined locked creator splits currently equal ${totalPct}%.`
      );
      return;
    }
    const normalizedMembers =
      totalPct === 100 ? cleanMembers : distributeEqualSplits(cleanMembers);

    const parsedBase = Math.max(100, Math.round(Number(basePriceInput.replace(/[^0-9.]/g, '')) || 1000));
    const parsedCoSponsor = Math.max(50, Math.round(Number(coSponsorBuyInInput.replace(/[^0-9.]/g, '')) || 300));
    const dateSpan =
      startDate && endDate
        ? startDate === endDate
          ? `${startDate} (1 Day)`
          : `${startDate} → ${endDate}`
        : 'Flexible Dates';

    const nextBundle: CollabBundlePackage = {
      id: `collab_${Date.now().toString(36)}`,
      title: title.trim(),
      audience,
      deliverables: deliverables.trim(),
      basePriceUsd: parsedBase,
      dateWindow: dateSpan,
      members: normalizedMembers,
      openToCreatorTeamUp,
      openToCoSponsors,
      maxCoSponsors: Math.max(1, Math.min(5, maxCoSponsors)),
      coSponsorBuyInUsd: parsedCoSponsor,
      participatingBrands: [],
      createdAt: new Date().toISOString(),
    };

    const nextList = [nextBundle, ...bundles];
    setBundles(nextList);
    saveCollabBundles(nextList);
    setBuilderOpen(false);
    setTitle('');
    setDeliverables('');
    onTriggerHaptic(12);
    onShowToast?.('Collab Bundle Published', `${nextBundle.title} (${nextBundle.members.length} creators)`);
  };

  const handleJoinAsCoSponsor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!participatingTargetBundle || !brandName.trim()) return;
    if (participatingTargetBundle.participatingBrands.length >= participatingTargetBundle.maxCoSponsors) {
      onShowToast?.('All Co-Sponsor Slots Filled', participatingTargetBundle.title);
      return;
    }

    const cleanBrand = brandName.trim();
    const dateSpan =
      brandStartDate && brandEndDate
        ? brandStartDate === brandEndDate
          ? `${brandStartDate} (1 Day)`
          : `${brandStartDate} → ${brandEndDate}`
        : participatingTargetBundle.dateWindow;

    const newCoSponsor: ParticipatingBrandCoSponsor = {
      id: `cospon_${Date.now().toString(36)}`,
      brandName: cleanBrand,
      handleOrUrl: normalizeHandle(brandHandleOrUrl, cleanBrand),
      contributionUsd: parsedBrandBuyIn,
      deliverableFocus: brandDeliverableFocus.trim() || 'Product Placement + Tag',
      dateWindow: dateSpan,
      joinedAt: new Date().toISOString(),
    };

    const nextList = bundles.map((b) =>
      b.id === participatingTargetBundle.id
        ? { ...b, participatingBrands: [...b.participatingBrands, newCoSponsor] }
        : b
    );
    setBundles(nextList);
    saveCollabBundles(nextList);
    onTriggerHaptic(12);
    onShowToast?.(
      `${cleanBrand} Joined Deal`,
      `+${formatUsd(parsedBrandBuyIn, false)} added to ${participatingTargetBundle.title} · 25% deposit (${formatUsd(coSponsorFees.nonRefundableDepositUsd)})`
    );
    setParticipateBundleId(null);
    setBrandName('');
    setBrandHandleOrUrl('');
  };

  const handleTeamUpCreator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamUpTargetBundle || !joinCreatorName.trim()) return;
    if (teamUpTargetBundle.members.length >= 5) {
      onShowToast?.('Squad Full (Max 5)', teamUpTargetBundle.title);
      return;
    }

    const cleanJoinHandle = normalizeHandle(joinCreatorHandle, joinCreatorName);
    const matchedProfile =
      (currentProfile &&
        currentProfile.handle.toLowerCase() === cleanJoinHandle.toLowerCase() &&
        currentProfile) ||
      profiles.find((p) => p.handle.toLowerCase() === cleanJoinHandle.toLowerCase()) ||
      null;
    const joinLockedPct =
      matchedProfile?.preferredSplitPct && matchedProfile.preferredSplitPct > 0
        ? Math.max(1, Math.min(95, Math.round(matchedProfile.preferredSplitPct)))
        : null;

    const existingLockedSum = teamUpTargetBundle.members
      .filter((m) => m.lockedPreferredSplit)
      .reduce((sum, m) => sum + m.splitPct, 0);
    const nextLockedSum = existingLockedSum + (joinLockedPct || 0);
    const nextUnlockedCount =
      teamUpTargetBundle.members.filter((m) => !m.lockedPreferredSplit).length +
      (joinLockedPct ? 0 : 1);

    if (nextLockedSum > 100 || (nextUnlockedCount > 0 && nextLockedSum + nextUnlockedCount > 100)) {
      onShowToast?.(
        'Cannot Override Locked Creator Splits',
        'Combined non-negotiable profile splits would exceed 100%.'
      );
      return;
    }

    const newMember: CollabBundleMember = {
      id: `join_${Date.now().toString(36)}`,
      name: joinCreatorName.trim(),
      handle: cleanJoinHandle,
      role: joinCreatorRole.trim() || 'Collaborator',
      splitPct: joinLockedPct ?? 0,
      ...(joinLockedPct ? { lockedPreferredSplit: true } : {}),
    };

    const nextList = bundles.map((b) => {
      if (b.id !== teamUpTargetBundle.id) return b;
      const updatedMembers = distributeEqualSplits([...b.members, newMember]);
      return { ...b, members: updatedMembers };
    });
    setBundles(nextList);
    saveCollabBundles(nextList);
    onTriggerHaptic(10);
    onShowToast?.(
      'Teamed Up on Collab Bundle',
      joinLockedPct
        ? `${newMember.handle} joined with locked ${joinLockedPct}% profile split`
        : `${newMember.handle} joined ${teamUpTargetBundle.title}`
    );
    setTeamUpBundleId(null);
  };

  const handleBookCollabBundle = (bundle: CollabBundlePackage) => {
    const lead = bundle.members[0];
    const coSponsorSum = bundle.participatingBrands.reduce((s, b) => s + b.contributionUsd, 0);
    const rosterLines = bundle.members
      .map((m) => `${m.name} (${m.handle} · ${m.role} · ${m.splitPct}% split)`)
      .join(' + ');
    const brandLines =
      bundle.participatingBrands.length > 0
        ? ` | Co-Sponsoring Brands: ${bundle.participatingBrands
            .map((b) => `${b.brandName} (+${formatUsd(b.contributionUsd, false)})`)
            .join(', ')}`
        : '';

    onTriggerHaptic(8);
    onBookBundle(
      {
        profileId: `collab_${bundle.id}`,
        displayName: `${bundle.title} (${bundle.members.length} Creators)`,
        handle: bundle.members.map((m) => m.handle).join(' · '),
        city: currentProfile?.city || 'Multi-Creator Squad',
        primaryTalent: lead?.role || 'Collab Bundle',
      },
      {
        id: `collab-${bundle.id}`,
        label: `Collab Bundle (${bundle.members.length} Creators)`,
        category: 'campaign_bundle',
        campaignTitle: `${bundle.title} — Multi-Creator Collab Bundle`,
        deliverables: bundle.deliverables,
        campaignDetails: `Multi-Creator Roster & Payout Split: ${rosterLines}. Window: ${bundle.dateWindow}.${brandLines}${
          coSponsorSum > 0 ? ` Current Co-Sponsor Pool: +${formatUsd(coSponsorSum, false)}.` : ''
        }`,
        priceUsd: bundle.basePriceUsd,
      }
    );
  };

  return (
    <section
      aria-label="Collab Bundles Multi-Creator Packages"
      className="rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#131C33] to-[#1A162D] border border-cyan-400/25 p-3.5 sm:p-5 text-white space-y-3"
    >
      {/* Compact Header + Filter Pills + Create Button */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-cyan-300 font-bold">
            <Layers className="w-3.5 h-3.5" />
            <span>Collab Bundles · Multi-Creator Packages</span>
          </div>
          <h3 className="text-sm sm:text-base font-extrabold text-white mt-0.5 leading-snug">
            Creators team up on deals — spectating brands can co-sponsor &amp; participate
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'brands', 'creators'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setAudienceFilter(tab);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border transition-colors ${
                audienceFilter === tab
                  ? 'bg-cyan-400 border-cyan-300 text-[#0F172A]'
                  : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/15'
              }`}
            >
              {tab === 'all' ? 'All Deals' : tab === 'brands' ? 'For Brands' : 'For Creators'}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              setBuilderOpen((prev) => !prev);
              setParticipateBundleId(null);
              setTeamUpBundleId(null);
            }}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-cyan-200 text-[#0F172A] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            {builderOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{builderOpen ? 'Close' : 'Build Collab Bundle'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Multi-Creator Bundle Builder */}
      {builderOpen && (
        <form
          onSubmit={handleCreateBundle}
          className="rounded-2xl bg-white text-[#0F172A] p-3.5 sm:p-4 space-y-3 border border-cyan-200/70 animate-fadeIn"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-[#0F172A]">
                Create Multi-Creator Collab Bundle
              </div>
              <div className="text-[11px] text-slate-500">
                Combine 2–5 creators, set payout splits, and optionally let spectating brands join in.
              </div>
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'both', label: 'Brands + Creators' },
                  { id: 'brands', label: 'Brands' },
                  { id: 'creators', label: 'Creators' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAudience(opt.id)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer border ${
                    audience === opt.id
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Bundle Name (e.g. Summer Drop Squad) *"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-semibold"
            />
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-1 h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200">
                <span className="text-xs font-bold text-slate-500">$</span>
                <input
                  required
                  type="number"
                  min={100}
                  max={100000}
                  value={basePriceInput}
                  onChange={(e) => setBasePriceInput(e.target.value)}
                  placeholder="Bundle Price *"
                  className="w-full bg-transparent text-xs font-bold tabular-nums focus:outline-none"
                />
              </div>
              <input
                type="date"
                aria-label="Bundle start date"
                value={startDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setStartDate(next);
                  if (endDate && next > endDate) setEndDate(next);
                }}
                className="h-9 px-2 rounded-xl bg-[#F8FAFF] border border-slate-200 text-[11px] font-semibold"
              />
              <input
                type="date"
                aria-label="Bundle end date"
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 px-2 rounded-xl bg-[#F8FAFF] border border-slate-200 text-[11px] font-semibold"
              />
            </div>
          </div>

          <input
            required
            type="text"
            maxLength={180}
            value={deliverables}
            onChange={(e) => setDeliverables(e.target.value)}
            placeholder="Deliverables (e.g. 3 Reels + 6 Stills + Hair & Styling + Cross-Promo) *"
            className="w-full h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
          />

          {/* Multi-Creator Roster & Payout Split */}
          <div className="rounded-xl bg-[#F8FAFF] border border-slate-200 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#0F172A]">
                Creator Roster ({draftMembers.length}/5) · Split Total:{' '}
                <span className={draftSplitTotal === 100 ? 'text-emerald-600' : 'text-amber-600'}>
                  {draftSplitTotal}%
                </span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDraftMembers((prev) => distributeEqualSplits(prev))}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Auto-Split Equally
                </button>
                {draftMembers.length < 5 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftMembers((prev) =>
                        distributeEqualSplits([
                          ...prev,
                          {
                            id: `draft_${Date.now()}`,
                            name: '',
                            handle: '',
                            role: 'Co-Creator',
                            splitPct: 0,
                          },
                        ])
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-[#0F172A] text-white text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Creator</span>
                  </button>
                )}
              </div>
            </div>

            {profiles.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <span className="text-[10px] font-bold text-slate-500 shrink-0">Quick add:</span>
                {profiles.slice(0, 6).map((p) => (
                  <button
                    key={p.profileId}
                    type="button"
                    onClick={() => {
                      if (draftMembers.length >= 5) return;
                      if (draftMembers.some((m) => m.handle.toLowerCase() === p.handle.toLowerCase())) return;
                      const pLocked =
                        p.preferredSplitPct && p.preferredSplitPct > 0
                          ? Math.max(1, Math.min(95, Math.round(p.preferredSplitPct)))
                          : null;
                      const emptyIdx = draftMembers.findIndex((m) => !m.name.trim() && !m.handle.trim());
                      if (emptyIdx >= 0) {
                        setDraftMembers((prev) =>
                          distributeEqualSplits(
                            prev.map((m, idx) =>
                              idx === emptyIdx
                                ? {
                                    ...m,
                                    name: p.displayName,
                                    handle: p.handle,
                                    role: p.primaryTalent || 'Creator',
                                    splitPct: pLocked ?? m.splitPct,
                                    lockedPreferredSplit: Boolean(pLocked),
                                  }
                                : m
                            )
                          )
                        );
                      } else {
                        setDraftMembers((prev) =>
                          distributeEqualSplits([
                            ...prev,
                            {
                              id: `p_${p.profileId}`,
                              name: p.displayName,
                              handle: p.handle,
                              role: p.primaryTalent || 'Creator',
                              splitPct: pLocked ?? 0,
                              ...(pLocked ? { lockedPreferredSplit: true } : {}),
                            },
                          ])
                        );
                      }
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 hover:border-blue-400 text-[10.5px] font-semibold text-slate-700 shrink-0 cursor-pointer"
                  >
                    + {p.handle}
                    {p.preferredSplitPct && p.preferredSplitPct > 0 ? ` (${p.preferredSplitPct}% 🔒)` : ''}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              {draftMembers.map((member, idx) => (
                <div key={member.id} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={member.name}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                      )
                    }
                    placeholder="Creator Name"
                    className="col-span-4 h-8 px-2 rounded-lg bg-white border border-slate-200 text-xs font-medium"
                  />
                  <input
                    type="text"
                    value={member.handle}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, handle: e.target.value } : m))
                      )
                    }
                    placeholder="@handle"
                    className="col-span-3 h-8 px-2 rounded-lg bg-white border border-slate-200 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={member.role}
                    onChange={(e) =>
                      setDraftMembers((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, role: e.target.value } : m))
                      )
                    }
                    placeholder="Role"
                    className="col-span-3 h-8 px-2 rounded-lg bg-white border border-slate-200 text-xs"
                  />
                  <div className="col-span-2 flex items-center gap-1">
                    {member.lockedPreferredSplit ? (
                      <span
                        title="Locked by creator's profile split — brands & creators cannot disagree"
                        className="w-full h-8 px-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-extrabold tabular-nums text-[#1D4ED8] inline-flex items-center justify-center gap-1 select-none cursor-not-allowed"
                      >
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{member.splitPct}%</span>
                      </span>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={95}
                        value={member.splitPct}
                        onChange={(e) =>
                          setDraftMembers((prev) =>
                            prev.map((m, i) =>
                              i === idx ? { ...m, splitPct: Number(e.target.value) || 0 } : m
                            )
                          )
                        }
                        aria-label="Split percentage"
                        className="w-full h-8 px-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold tabular-nums text-center"
                      />
                    )}
                    {draftMembers.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftMembers((prev) =>
                            distributeEqualSplits(prev.filter((_, i) => i !== idx))
                          )
                        }
                        aria-label="Remove creator"
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Spectating Brand Participation Settings */}
          <div className="rounded-xl bg-[#F0F9FF] border border-cyan-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 font-bold text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={openToCoSponsors}
                onChange={(e) => setOpenToCoSponsors(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Let spectating brands participate as co-sponsors</span>
            </label>
            {openToCoSponsors && (
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Slots:</span>
                  <select
                    value={maxCoSponsors}
                    onChange={(e) => setMaxCoSponsors(Number(e.target.value))}
                    className="h-7 px-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                  <span>Min Buy-In $</span>
                  <input
                    type="number"
                    min={50}
                    max={25000}
                    value={coSponsorBuyInInput}
                    onChange={(e) => setCoSponsorBuyInInput(e.target.value)}
                    className="w-20 h-7 px-2 rounded-lg bg-white border border-slate-200 text-xs font-bold tabular-nums"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={openToCreatorTeamUp}
                onChange={(e) => setOpenToCreatorTeamUp(e.target.checked)}
              />
              <span>Allow other creators to team up into this squad</span>
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer"
            >
              Publish Collab Bundle
            </button>
          </div>
        </form>
      )}

      {/* Spectating Brand Participation Form Drawer */}
      {participatingTargetBundle && (
        <form
          onSubmit={handleJoinAsCoSponsor}
          className="rounded-2xl bg-white text-[#0F172A] p-3.5 sm:p-4 space-y-3 border border-cyan-300 animate-fadeIn"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-extrabold text-[#0284C7]">
                <Building2 className="w-3.5 h-3.5" />
                <span>Spectating Brand Co-Sponsor Buy-In</span>
              </div>
              <h4 className="text-sm font-extrabold text-[#0F172A] mt-0.5">
                Participate in &ldquo;{participatingTargetBundle.title}&rdquo;
              </h4>
              <p className="text-[11px] text-slate-600">
                Join alongside {participatingTargetBundle.members.map((m) => m.handle).join(' + ')} (
                {participatingTargetBundle.participatingBrands.length}/
                {participatingTargetBundle.maxCoSponsors} brand slots filled). Your buy-in adds
                directly to the creator split pool.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setParticipateBundleId(null)}
              aria-label="Close co-sponsor drawer"
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Your Brand Name *"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-semibold"
            />
            <input
              type="text"
              value={brandHandleOrUrl}
              onChange={(e) => setBrandHandleOrUrl(e.target.value)}
              placeholder="@brandhandle or https://brand.com"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-mono"
            />
            <div className="flex items-center gap-1 h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200">
              <span className="text-xs font-bold text-slate-500">$</span>
              <input
                required
                type="number"
                min={participatingTargetBundle.coSponsorBuyInUsd}
                max={50000}
                value={brandBuyInInput}
                onChange={(e) => setBrandBuyInInput(e.target.value)}
                placeholder={`Min ${participatingTargetBundle.coSponsorBuyInUsd}`}
                className="w-full bg-transparent text-xs font-bold tabular-nums focus:outline-none"
              />
              <span className="text-[10px] text-slate-500 shrink-0">
                min ${participatingTargetBundle.coSponsorBuyInUsd}
              </span>
            </div>
            <select
              value={brandDeliverableFocus}
              onChange={(e) => setBrandDeliverableFocus(e.target.value)}
              className="h-9 px-2.5 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-semibold"
            >
              <option value="Product Placement + Tag">Product Placement + Tag</option>
              <option value="Co-Branded Cutdown Clip">Co-Branded Cutdown Clip</option>
              <option value="Wardrobe / Prop Feature">Wardrobe / Prop Feature</option>
              <option value="Audio / Story Shoutout">Audio / Story Shoutout</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Start Date (Day-to-Day)
              </span>
              <input
                type="date"
                value={brandStartDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setBrandStartDate(next);
                  if (brandEndDate && next > brandEndDate) setBrandEndDate(next);
                }}
                className="w-full h-8 px-2 rounded-lg bg-[#F8FAFF] border border-slate-200 text-xs font-semibold"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-bold text-slate-600 mb-0.5">End Date</span>
              <input
                type="date"
                min={brandStartDate || undefined}
                value={brandEndDate}
                onChange={(e) => setBrandEndDate(e.target.value)}
                className="w-full h-8 px-2 rounded-lg bg-[#F8FAFF] border border-slate-200 text-xs font-semibold"
              />
            </label>
          </div>

          <div className="rounded-xl bg-[#F8FAFF] border border-slate-200 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <div className="space-y-0.5">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  25% Non-Refundable Deposit: {formatUsd(coSponsorFees.nonRefundableDepositUsd)}
                  {!isVipMember ? ` · Due Now ${formatUsd(coSponsorFees.dueAtBookingUsd)}` : ''}
                </span>
              </div>
              <div className="text-[10.5px] text-slate-600">
                Buy-In {formatUsd(coSponsorFees.grossValueUsd)} ·{' '}
                {isVipMember
                  ? `VIP: Agency Fee Only (${formatUsd(coSponsorFees.agencyFeeUsd)}) · $0 Platform Fee`
                  : `Platform ${formatUsd(coSponsorFees.platformServiceFeeUsd)} + Agency ${formatUsd(coSponsorFees.agencyFeeUsd)} + Non-VIP Booking ${formatUsd(coSponsorFees.nonVipBookingFeeUsd)}`}
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#0284C7] text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
            >
              Join Deal · {formatUsd(parsedBrandBuyIn, false)}
            </button>
          </div>
        </form>
      )}

      {/* Creator Team-Up Drawer */}
      {teamUpTargetBundle && (
        <form
          onSubmit={handleTeamUpCreator}
          className="rounded-2xl bg-white text-[#0F172A] p-3.5 space-y-2.5 border border-emerald-300 animate-fadeIn"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-emerald-700">
                Team Up as Co-Creator
              </div>
              <div className="text-xs font-extrabold text-[#0F172A]">
                Join &ldquo;{teamUpTargetBundle.title}&rdquo; ({teamUpTargetBundle.members.length}/5
                creators — splits rebalance automatically)
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTeamUpBundleId(null)}
              aria-label="Close team up drawer"
              className="p-1 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              required
              type="text"
              value={joinCreatorName}
              onChange={(e) => setJoinCreatorName(e.target.value)}
              placeholder="Your Name *"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-semibold"
            />
            <input
              type="text"
              value={joinCreatorHandle}
              onChange={(e) => setJoinCreatorHandle(e.target.value)}
              placeholder="@handle"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-mono"
            />
            <input
              required
              type="text"
              value={joinCreatorRole}
              onChange={(e) => setJoinCreatorRole(e.target.value)}
              placeholder="Your Role (e.g. Hair Model, Video) *"
              className="h-9 px-3 rounded-xl bg-[#F8FAFF] border border-slate-200 text-xs font-medium"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Join Collab Squad
            </button>
          </div>
        </form>
      )}

      {/* Collab Bundles Cards — Horizontal Snap Rail on Mobile, Grid on Desktop */}
      <div className="flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-x-auto md:overflow-visible no-scrollbar snap-x snap-mandatory pb-0.5">
        {visibleBundles.map((bundle) => {
          const coSponsorPool = bundle.participatingBrands.reduce(
            (sum, b) => sum + b.contributionUsd,
            0
          );
          const totalPoolUsd = bundle.basePriceUsd + coSponsorPool;
          const openBrandSlots = Math.max(
            0,
            bundle.maxCoSponsors - bundle.participatingBrands.length
          );

          return (
            <article
              key={bundle.id}
              className="min-w-[280px] max-w-[310px] md:min-w-0 md:max-w-none snap-start shrink-0 rounded-2xl bg-white/[0.07] border border-white/15 p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-2">
                {/* Top Row: Audience Tag + Share */}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-extrabold text-cyan-300">
                    <Users className="w-3 h-3" />
                    <span>
                      {bundle.members.length} Creators ·{' '}
                      {bundle.audience === 'both'
                        ? 'Brands + Creators'
                        : bundle.audience === 'brands'
                        ? 'Brand Deal'
                        : 'Creator Deal'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleShareBundle(bundle)}
                    aria-label={`Share ${bundle.title}`}
                    className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
                  >
                    {sharedId === bundle.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Title & Deal Pool */}
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-white leading-snug">
                    {bundle.title}
                  </h4>
                  <span className="text-sm font-black text-cyan-300 tabular-nums shrink-0">
                    {formatUsd(totalPoolUsd, false)}
                  </span>
                </div>

                <p className="text-[11.5px] text-slate-200/90 leading-snug">
                  {bundle.deliverables}
                </p>

                <div className="text-[10.5px] text-slate-400">{bundle.dateWindow}</div>

                {/* Multi-Creator Split Roster */}
                <div className="rounded-xl bg-black/25 border border-white/10 p-2 space-y-1">
                  {bundle.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                    >
                      <span className="truncate text-white/95 font-semibold">
                        {m.handle}{' '}
                        <span className="text-slate-400 font-normal">· {m.role}</span>
                      </span>
                      <span className="text-cyan-200 font-bold shrink-0 inline-flex items-center gap-1">
                        {m.lockedPreferredSplit && (
                          <Lock
                            className="w-3 h-3 text-cyan-300"
                            aria-label="Locked creator preferred split"
                          />
                        )}
                        <span>
                          {m.splitPct}% ({formatUsd(Math.round((totalPoolUsd * m.splitPct) / 100), false)})
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                {/* Spectating Brand Co-Sponsor Participation Status */}
                {bundle.openToCoSponsors && (
                  <div className="rounded-xl bg-cyan-500/10 border border-cyan-400/25 p-2 space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[10.5px]">
                      <span className="font-bold text-cyan-200 inline-flex items-center gap-1">
                        <Handshake className="w-3 h-3" />
                        <span>
                          Co-Sponsor Brands ({bundle.participatingBrands.length}/
                          {bundle.maxCoSponsors})
                        </span>
                      </span>
                      <span className="text-cyan-100/80 font-mono">
                        from {formatUsd(bundle.coSponsorBuyInUsd, false)}
                      </span>
                    </div>
                    {bundle.participatingBrands.length > 0 ? (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {bundle.participatingBrands.map((b) => (
                          <span
                            key={b.id}
                            className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-semibold text-white"
                          >
                            {b.brandName} +{formatUsd(b.contributionUsd, false)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-300">
                        Spectating this deal? Claim a co-sponsor slot to join.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleBookCollabBundle(bundle)}
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-cyan-200 text-[#0F172A] text-[11px] font-extrabold cursor-pointer transition-colors whitespace-nowrap"
                >
                  Book Bundle
                </button>

                {bundle.openToCoSponsors && openBrandSlots > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      setParticipateBundleId(bundle.id);
                      setBrandBuyInInput(String(bundle.coSponsorBuyInUsd));
                      setBuilderOpen(false);
                      setTeamUpBundleId(null);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/35 border border-cyan-300/40 text-cyan-100 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Building2 className="w-3 h-3" />
                    <span>Join as Brand</span>
                  </button>
                )}

                {bundle.openToCreatorTeamUp && bundle.members.length < 5 && (
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(6);
                      setTeamUpBundleId(bundle.id);
                      setBuilderOpen(false);
                      setParticipateBundleId(null);
                    }}
                    title="Team up as a creator on this collab bundle"
                    className="px-2 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Team Up</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
