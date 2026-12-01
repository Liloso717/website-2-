/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Link2,
  Lock,
  MapPin,
  Music,
  Plus,
  Search,
  Send,
  Share2,
  Star,
  ThumbsUp,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  ModalType,
  POPULAR_TALENT_CITIES,
  ProfileReview,
  TALENT_CATEGORIES,
  TalentMediaType,
  TalentPortfolioItem,
  TalentSocialPlatform,
  UgcBooking,
} from '../types';
import {
  buildSocialProfileUrl,
  compressPortfolioImageToDataUrl,
  createTalentPortfolioItem,
  endorseTalentPortfolioItem,
  isSafeHttpUrl,
  loadEndorsedTalentIds,
  normalizeTalentCategory,
  parseSingleSocialInput,
  saveEndorsedTalentIds,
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
import { shareFeatureLink } from '../utils/shareFeature';
import { ToyTone } from './ToyIconPlate';

interface TalentMarketplaceModalProps {
  currentProfile: ListenerProfile | null;
  profiles: ListenerProfile[];
  portfolioItems: TalentPortfolioItem[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  isVipMember?: boolean;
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
  onBookingCompleted,
  onNavigateModal,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [viewMode, setViewMode] = useState<'creators' | 'showcase' | 'planner'>('creators');
  const [bookingTarget, setBookingTarget] = useState<BookingCreatorTarget | null>(null);
  const [bookingPreset, setBookingPreset] = useState<BookingServicePreset | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [endorsedIds, setEndorsedIds] = useState<string[]>(() => loadEndorsedTalentIds());
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);

  // Quick Post Work Proof drawer directly in marketplace
  const [showPostDrawer, setShowPostDrawer] = useState(false);
  const [workTitle, setWorkTitle] = useState('');
  const [workDesc, setWorkDesc] = useState('');
  const [workCategory, setWorkCategory] = useState<string>(
    currentProfile?.primaryTalent || ''
  );
  const [workCity, setWorkCity] = useState(currentProfile?.city || '');
  const [workPreviewUrl, setWorkPreviewUrl] = useState('');
  const [workTagInput, setWorkTagInput] = useState(
    currentProfile?.socialLinks?.instagram ||
      currentProfile?.socialLinks?.website ||
      currentProfile?.socialHandle ||
      ''
  );
  const [postError, setPostError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const workFileRef = useRef<HTMLInputElement | null>(null);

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

  const filteredWorks = useMemo(() => {
    const selectedLower = selectedCategory.toLowerCase();
    return portfolioItems.filter((w) => {
      if (selectedCity !== 'ALL' && normalizeCityKey(w.city) !== normalizeCityKey(selectedCity)) {
        return false;
      }
      if (selectedCategory !== 'ALL' && w.talentCategory.toLowerCase() !== selectedLower) {
        return false;
      }
      if (queryLower) {
        const hay = [
          w.title,
          w.description,
          w.creatorName,
          w.creatorHandle,
          w.city,
          w.talentCategory,
          w.socialHandle,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(queryLower)) return false;
      }
      return true;
    });
  }, [portfolioItems, selectedCity, selectedCategory, queryLower]);

  const selectedCreator = useMemo(
    () => allCreators.find((c) => c.profileId === selectedCreatorId) || null,
    [allCreators, selectedCreatorId]
  );

  const handleVouch = async (itemId: string) => {
    if (endorsedIds.includes(itemId)) return;
    onTriggerHaptic(8);
    const next = [...endorsedIds, itemId];
    setEndorsedIds(next);
    saveEndorsedTalentIds(next);
    try {
      await endorseTalentPortfolioItem(itemId);
      onShowToast?.('Vouch Added', 'Portfolio proof endorsement saved');
    } catch {
      // Revert optimistic vouch if blocked
      const reverted = endorsedIds.filter((id) => id !== itemId);
      setEndorsedIds(reverted);
      saveEndorsedTalentIds(reverted);
    }
  };

  const handleWorkFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPostError('Please pick a JPG, PNG, or WebP image.');
      return;
    }
    setPostError(null);
    try {
      const dataUrl = await compressPortfolioImageToDataUrl(file);
      setWorkPreviewUrl(dataUrl);
      onTriggerHaptic(8);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'Could not process photo.');
    }
  };

  const handleQuickPostWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProfile) {
      onNavigateModal('profile');
      return;
    }
    if (posting) return;
    const cleanTitle = workTitle.trim();
    const cleanDesc = workDesc.trim();
    const cleanCity = workCity.trim();
    const cleanTalent = normalizeTalentCategory(workCategory);
    const parsedTag = parseSingleSocialInput(workTagInput);
    if (cleanTitle.length < 2 || cleanDesc.length < 2 || !cleanCity || !cleanTalent || !parsedTag.handle) {
      setPostError('Enter a project title, talent, city, description, and your social or portfolio link.');
      return;
    }
    setPosting(true);
    setPostError(null);
    try {
      const inferredMediaType: TalentMediaType = workPreviewUrl
        ? 'photo'
        : parsedTag.platform === 'youtube' || parsedTag.platform === 'tiktok'
        ? 'video_link'
        : parsedTag.platform === 'soundcloud'
        ? 'audio_link'
        : 'project_link';
      await createTalentPortfolioItem({
        profileId: currentProfile.profileId,
        creatorName: currentProfile.displayName,
        creatorHandle: currentProfile.handle,
        avatarTone: currentProfile.avatarTone,
        avatarDataUrl: currentProfile.avatarDataUrl,
        city: cleanCity,
        talentCategory: cleanTalent,
        title: cleanTitle,
        description: cleanDesc,
        mediaType: inferredMediaType,
        previewImageDataUrl: workPreviewUrl || undefined,
        proofUrl: parsedTag.proofUrl || undefined,
        socialPlatform: parsedTag.platform,
        socialHandle: parsedTag.handle,
        socialUrl: parsedTag.socialUrl || undefined,
        availableForHire: true,
      });
      setWorkTitle('');
      setWorkDesc('');
      setWorkPreviewUrl('');
      setShowPostDrawer(false);
      onTriggerHaptic([8, 18, 10]);
      onShowToast?.('Work Proof Live', `${cleanTitle} is now listed in ${cleanCity}`);
    } catch {
      setPostError('Could not publish work proof. Check your link and try again.');
    } finally {
      setPosting(false);
    }
  };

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
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] leading-tight text-balance"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Talent &amp; Portfolio Proof Marketplace
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              Discover producers, directors, photographers, stylists, and creatives by city — every listing backed by real work samples and tagged social profiles.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 tabular-nums">
              <span className="text-[#0F172A] font-bold">{allCreators.length} Creators</span>
              <span aria-hidden="true">·</span>
              <span>{portfolioItems.length} Proof Works</span>
              <span aria-hidden="true">·</span>
              <span>{activeCitiesCount} Active Cities</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                if (!currentProfile) {
                  onNavigateModal('profile');
                } else {
                  setWorkCity(currentProfile.city || '');
                  setWorkCategory(currentProfile.primaryTalent || '');
                  setWorkTagInput(
                    currentProfile.socialLinks?.instagram ||
                      currentProfile.socialLinks?.website ||
                      currentProfile.socialHandle ||
                      ''
                  );
                  setShowPostDrawer((v) => !v);
                }
              }}
              className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{currentProfile ? 'Post Work Proof' : 'List Your Talent'}</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                onTriggerHaptic(6);
                const res = await shareFeatureLink({
                  feature: 'marketplace',
                  title: 'Thewclubbiggs® Talent & Brand Marketplace',
                  text: 'Explore Featured Creators & Brands, Book Me Services, Shoutouts & UGC Campaigns on Thewclubbiggs®',
                });
                if (res.status !== 'failed') {
                  onShowToast?.('Marketplace Link Shared', 'Link copied to clipboard.');
                }
              }}
              className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(6);
                onNavigateModal('profile');
              }}
              className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>My Profile</span>
            </button>
          </div>
        </div>
      </div>

      {/* Creators & Brands — Pay-to-Be-Featured Marketplace Showcase */}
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

      {/* Collab Bundles (Multi-Creator Packages + Spectating Brand Co-Sponsor Participation) */}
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

      {/* Inline Quick Post Work Proof Drawer */}
      {showPostDrawer && currentProfile && (
        <form
          onSubmit={handleQuickPostWork}
          className="rounded-[24px] bg-white border border-[#BFD7FC] p-4 sm:p-5 shadow-sm space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F172A]">
                Showcase Your Work in the Marketplace
              </h3>
              <p className="text-xs text-slate-500">
                Posting as {currentProfile.displayName} ({currentProfile.handle})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPostDrawer(false)}
              aria-label="Close post drawer"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Project / Work Title *
              </label>
              <input
                required
                type="text"
                maxLength={90}
                value={workTitle}
                onChange={(e) => setWorkTitle(e.target.value)}
                placeholder="e.g. Custom 3D Cover Art & Visuals"
                className="w-full h-10 rounded-xl border border-slate-200 bg-[#F8FAFF] focus:bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Talent *
              </label>
              <input
                required
                type="text"
                list="market-talent-datalist"
                maxLength={50}
                value={workCategory}
                onChange={(e) => setWorkCategory(e.target.value)}
                placeholder="e.g. Producer, Videographer, Stylist"
                className="w-full h-10 rounded-xl border border-slate-200 bg-[#F8FAFF] focus:bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
              />
              <datalist id="market-talent-datalist">
                {Array.from(
                  new Set(
                    [
                      currentProfile.primaryTalent,
                      currentProfile.secondaryTalent,
                      ...TALENT_CATEGORIES,
                    ].filter(Boolean) as string[]
                  )
                ).map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                City / Market *
              </label>
              <input
                required
                type="text"
                list="market-cities-datalist"
                maxLength={60}
                value={workCity}
                onChange={(e) => setWorkCity(e.target.value)}
                placeholder="e.g. Nashville, TN"
                className="w-full h-10 rounded-xl border border-slate-200 bg-[#F8FAFF] focus:bg-white px-3 text-xs font-medium focus:outline-none focus:border-[#2563EB]"
              />
              <datalist id="market-cities-datalist">
                {POPULAR_TALENT_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Tag Your Work / Portfolio / Social Media *
              </label>
              <input
                required
                type="text"
                maxLength={240}
                value={workTagInput}
                onChange={(e) => setWorkTagInput(e.target.value)}
                placeholder="Type @handle or paste IG, TikTok, YouTube, SoundCloud, or website link"
                className="w-full h-10 rounded-xl border border-slate-200 bg-[#F8FAFF] focus:bg-white px-3 text-xs font-mono font-medium focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Work Details &amp; Credits *
              </label>
              <textarea
                required
                rows={2}
                maxLength={400}
                value={workDesc}
                onChange={(e) => setWorkDesc(e.target.value)}
                placeholder="Share your role, gear, collaborators, or turnaround time."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] focus:bg-white p-3 text-xs font-medium focus:outline-none focus:border-[#2563EB] resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={workFileRef}
                type="file"
                accept="image/*"
                onChange={handleWorkFileSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => workFileRef.current?.click()}
                className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{workPreviewUrl ? 'Change Photo' : 'Upload Photo (Optional)'}</span>
              </button>
              {workPreviewUrl && (
                <button
                  type="button"
                  onClick={() => setWorkPreviewUrl('')}
                  className="h-9 px-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={posting}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{posting ? 'Publishing...' : 'Publish to Market'}</span>
            </button>
          </div>
          {postError && <p className="text-xs font-semibold text-rose-600">{postError}</p>}
        </form>
      )}

      {/* City Selector Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700">Browse by City</span>
          {selectedCity !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedCity('ALL')}
              className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
            >
              Clear city filter
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setSelectedCity('ALL');
            }}
            className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              selectedCity === 'ALL'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Cities ({allCreators.length})
          </button>
          {cityDirectory.map((entry) => {
            const active = normalizeCityKey(selectedCity) === normalizeCityKey(entry.label);
            return (
              <button
                key={entry.label}
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setSelectedCity(entry.label);
                }}
                className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {entry.label}
                {entry.count > 0 ? ` (${entry.count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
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

        {/* Segmented View Mode */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 shrink-0">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setViewMode('creators');
            }}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
              viewMode === 'creators'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Creators ({filteredCreators.length})
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setViewMode('showcase');
            }}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
              viewMode === 'showcase'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Work Proof ({filteredWorks.length})
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(4);
              setViewMode('planner');
            }}
            className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
              viewMode === 'planner'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bookings &amp; Planner ({ugcBookings.length})
          </button>
        </div>
      </div>

      {/* VIEW 3: POST-BOOKING EVENT PLANNER & PROJECT DASHBOARD */}
      {viewMode === 'planner' && (
        <UgcProjectDashboard
          bookings={ugcBookings}
          onBookingCompleted={onBookingCompleted}
          onTriggerHaptic={onTriggerHaptic}
          onShowToast={onShowToast}
        />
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
                        {creator.works.length > 0 && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#2563EB] shrink-0"
                            aria-label="Has portfolio proof"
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

                  {creator.preferredSplitPct && creator.preferredSplitPct > 0 ? (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg px-2 py-1 tabular-nums">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>{creator.preferredSplitPct}% Split Locked · Non-Negotiable</span>
                    </div>
                  ) : null}

                  {/* Work Sample Thumbnails Preview */}
                  {creator.works.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {creator.works.slice(0, 2).map((w) => (
                        <button
                          key={w.itemId}
                          type="button"
                          onClick={() => {
                            onTriggerHaptic(6);
                            setSelectedCreatorId(creator.profileId);
                            setInquiryOpen(false);
                            setInqSent(false);
                          }}
                          className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 text-left cursor-pointer"
                        >
                          {w.previewImageDataUrl ? (
                            <img
                              src={w.previewImageDataUrl}
                              alt={w.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          ) : (
                            <div className="w-full h-full p-2.5 flex flex-col justify-between bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0]">
                              <span className="text-[10px] font-bold text-[#1D4ED8] truncate">
                                {w.talentCategory}
                              </span>
                              <span className="text-[11px] font-bold text-slate-800 line-clamp-2 leading-tight">
                                {w.title}
                              </span>
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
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
                        <div className="flex items-center justify-between gap-1.5 text-[10.5px]">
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
                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                          &ldquo;{latestReview.comment}&rdquo;
                        </p>
                      </div>
                    );
                  })()}

                  {/* TheWclubbiggs Branded Profile Link Row */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F8FF] border border-[#DCE8FC] px-2.5 py-1.5">
                    <span className="text-[10.5px] font-mono font-bold text-[#0F172A] truncate inline-flex items-center gap-1">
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
                      className="text-[10.5px] font-bold text-[#2563EB] hover:text-[#1D4ED8] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  </div>

                  {/* Tagged Socials + View Portfolio Action */}
                  {creator.socialLinks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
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
                        <span className="text-[11px] font-semibold text-slate-500 truncate tabular-nums inline-flex items-center gap-1.5">
                          {ratingStats.count > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {ratingStats.average.toFixed(1)} ({ratingStats.count})
                            </span>
                          )}
                          {ratingStats.count > 0 && <span aria-hidden="true">·</span>}
                          <span>
                            {creator.works.length > 0
                              ? `${creator.works.length} ${creator.works.length === 1 ? 'work' : 'works'}`
                              : 'Talent profile'}
                          </span>
                        </span>
                      );
                    })()}
                    <div className="flex items-center gap-1.5 shrink-0">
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
                : 'Be the first creator listed in the Talent Market'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Add your primary &amp; secondary talent, city, and tagged social media links on your profile — or post your first piece of work proof now.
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
                  if (currentProfile) {
                    setShowPostDrawer(true);
                  } else {
                    onNavigateModal('profile');
                  }
                }}
                className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{currentProfile ? 'Post Work Proof' : 'Create Your Talent Profile'}</span>
              </button>
            </div>
          </div>
        )
      )}

      {/* VIEW 2: WORK PROOF SHOWCASE FEED */}
      {viewMode === 'showcase' && (
        filteredWorks.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWorks.map((work) => {
              const hasVouched = endorsedIds.includes(work.itemId);
              const safeProof = isSafeHttpUrl(work.proofUrl) ? work.proofUrl : '';
              const safeSocial = isSafeHttpUrl(work.socialUrl) ? work.socialUrl : '';

              return (
                <article
                  key={work.itemId}
                  className="rounded-2xl overflow-hidden bg-white border border-slate-200/85 flex flex-col justify-between"
                >
                  <div>
                    {work.previewImageDataUrl ? (
                      <div className="w-full aspect-[4/3] bg-slate-100 overflow-hidden">
                        <img
                          src={work.previewImageDataUrl}
                          alt={work.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-full aspect-[16/9] bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0] p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs font-bold text-[#1D4ED8]">
                          <span>{work.talentCategory}</span>
                          {work.mediaType === 'video_link' ? (
                            <Film className="w-4 h-4" />
                          ) : work.mediaType === 'audio_link' ? (
                            <Music className="w-4 h-4" />
                          ) : (
                            <Briefcase className="w-4 h-4" />
                          )}
                        </div>
                        <span className="text-sm font-extrabold text-[#0F172A] line-clamp-2">
                          {work.title}
                        </span>
                      </div>
                    )}

                    <div className="p-4 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          onTriggerHaptic(6);
                          setSelectedCreatorId(work.profileId);
                          setInquiryOpen(false);
                          setInqSent(false);
                        }}
                        className="text-left group cursor-pointer"
                      >
                        <h3 className="text-sm font-extrabold text-[#0F172A] group-hover:text-[#2563EB] transition-colors leading-snug">
                          {work.title}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 mt-0.5">
                          {work.creatorName} · {work.city} · {work.talentCategory}
                        </p>
                      </button>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {work.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {safeSocial ? (
                        <a
                          href={safeSocial}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono font-bold text-[#2563EB] hover:underline truncate inline-flex items-center gap-1"
                        >
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{work.socialHandle}</span>
                        </a>
                      ) : (
                        <span className="font-mono font-semibold text-slate-600 truncate">
                          {work.socialHandle}
                        </span>
                      )}

                      {safeProof && (
                        <a
                          href={safeProof}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-slate-800 hover:text-[#2563EB] inline-flex items-center gap-1 shrink-0"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Proof</span>
                        </a>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={hasVouched}
                      onClick={() => void handleVouch(work.itemId)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer tabular-nums transition-colors ${
                        hasVouched
                          ? 'bg-blue-50 text-[#1D4ED8]'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{hasVouched ? 'Vouched' : 'Vouch'} ({work.endorsements})</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[24px] bg-white border border-slate-200 p-8 text-center space-y-3">
            <Briefcase className="w-7 h-7 text-[#2563EB] mx-auto" />
            <h3 className="text-base font-extrabold text-[#0F172A]">
              No work proof samples match this filter yet
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Publish a photo, reel, beat, or project link with your tagged social media handle to verify your portfolio.
            </p>
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                if (currentProfile) {
                  setShowPostDrawer(true);
                } else {
                  onNavigateModal('profile');
                }
              }}
              className="px-4 py-2.5 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Post Work Proof</span>
            </button>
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
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-[#DCE8FC] text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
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
                  className="px-2.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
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

            {selectedCreator.preferredSplitPct && selectedCreator.preferredSplitPct > 0 ? (
              <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="inline-flex items-center gap-1.5 font-extrabold text-[#0F172A]">
                  <Lock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                  <span>Preferred Deal Split Locked: {selectedCreator.preferredSplitPct}%</span>
                </div>
                <span className="text-[11px] font-semibold text-[#1D4ED8]">
                  Non-Negotiable · Brands &amp; creators must honor
                </span>
              </div>
            ) : null}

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
                  Portfolio Proof ({selectedCreator.works.length})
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
                    <span>
                      {selectedCreator.preferredSplitPct && selectedCreator.preferredSplitPct > 0
                        ? `Book (${selectedCreator.preferredSplitPct}% Split Locked)`
                        : 'Book Creator'}
                    </span>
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

              {/* Portfolio Works Gallery */}
              {selectedCreator.works.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {selectedCreator.works.map((w) => {
                    const hasVouched = endorsedIds.includes(w.itemId);
                    const safeProof = isSafeHttpUrl(w.proofUrl) ? w.proofUrl : '';
                    return (
                      <div
                        key={w.itemId}
                        className="rounded-2xl overflow-hidden bg-[#F8FAFF] border border-slate-200/80 flex flex-col justify-between"
                      >
                        {w.previewImageDataUrl && (
                          <div className="w-full aspect-[4/3] bg-slate-100 overflow-hidden">
                            <img
                              src={w.previewImageDataUrl}
                              alt={w.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="p-3.5 space-y-2">
                          <h5 className="text-sm font-extrabold text-[#0F172A] leading-snug">
                            {w.title}
                          </h5>
                          <p className="text-xs text-slate-600 leading-relaxed">{w.description}</p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                            {safeProof ? (
                              <a
                                href={safeProof}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Open Proof Link</span>
                              </a>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-500">
                                {w.talentCategory}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={hasVouched}
                              onClick={() => void handleVouch(w.itemId)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums ${
                                hasVouched
                                  ? 'bg-blue-100 text-[#1D4ED8]'
                                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <ThumbsUp className="w-3 h-3" />
                              <span>{w.endorsements}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-2">
                  This creator listed their talent and verified socials above. Check their tagged social profiles for recent work.
                </p>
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
