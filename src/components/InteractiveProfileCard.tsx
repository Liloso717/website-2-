/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Lock,
  MapPin,
  Palette,
  Percent,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import {
  ListenerProfile,
  POPULAR_TALENT_CITIES,
  ProfileReview,
  ProfileSocialLinks,
  TALENT_CATEGORIES,
  TalentPortfolioItem,
  UgcBooking,
} from '../types';
import { TOY_TONE_OPTIONS, sanitizeHandle } from '../services/community';
import {
  buildSocialLinkRows,
  formatProfileSocialLinksInput,
  normalizeTalentCategory,
  parseProfileSocialLinksInput,
} from '../services/talent';
import { TONE_ACCENT_BARS, TONE_SWATCH_GRADIENTS } from './profileToneStyles';
import {
  BRAND_PROFILE_LABEL,
  buildBrandedProfileDisplay,
  buildShareableProfileUrl,
  formatAtHandle,
  normalizeProfileSlug,
} from '../services/profileLinks';
import { ToyTone } from './ToyIconPlate';
import { formatRelativeTime as formatReviewTime } from '../utils/formatTime';
import { CoreMetricsReport, formatUsd } from '../utils/coreMetrics';
import {
  resolveDisplayAge,
  sanitizeAgeInput,
  setProfileAge,
} from '../utils/profileAgeStorage';

interface InteractiveProfileCardProps {
  profile: ListenerProfile | null;
  clubScore: number;
  userRank: number | null;
  averageRating: number;
  reviewCount: number;
  profileReviews?: ProfileReview[];
  coreMetrics?: CoreMetricsReport;
  totalPoints?: number;
  ugcBookings?: UgcBooking[];
  portfolioItems?: TalentPortfolioItem[];
  onPreviewPublicProfile?: (profile: ListenerProfile) => void;
  onReviewOtherProfiles?: () => void;
  onOpenMarketplace?: () => void;
  onShowToast?: (title: string, subtitle?: string) => void;
  onSaveProfile: (input: {
    displayName: string;
    handle: string;
    avatarTone: ToyTone;
    avatarDataUrl?: string;
    tagline: string;
    city: string;
    socialHandle: string;
    talentHeadline?: string;
    primaryTalent?: string;
    secondaryTalent?: string;
    preferredSplitPct?: number;
    socialLinks?: ProfileSocialLinks;
  }) => Promise<void>;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}


function resizeAvatarFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected photo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const out = canvas.toDataURL('image/jpeg', 0.8);
        canvas.width = 0;
        canvas.height = 0;
        resolve(out);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const InteractiveProfileCard: React.FC<InteractiveProfileCardProps> = ({
  profile,
  clubScore,
  userRank,
  averageRating,
  reviewCount,
  profileReviews = [],
  coreMetrics,
  totalPoints,
  ugcBookings = [],
  portfolioItems = [],
  onPreviewPublicProfile,
  onReviewOtherProfiles,
  onOpenMarketplace,
  onShowToast,
  onSaveProfile,
  onTriggerHaptic,
}) => {
  const initialSocialStr = formatProfileSocialLinksInput(
    profile?.socialLinks,
    profile?.socialHandle
  );

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [handleInput, setHandleInput] = useState(
    profile?.handle ? normalizeProfileSlug(profile.handle, profile.displayName) : ''
  );
  const [city, setCity] = useState(profile?.city || '');
  const [ageInput, setAgeInput] = useState(() => resolveDisplayAge(profile));
  const [primaryTalent, setPrimaryTalent] = useState(
    normalizeTalentCategory(profile?.primaryTalent)
  );
  const [secondaryTalent, setSecondaryTalent] = useState(
    normalizeTalentCategory(profile?.secondaryTalent)
  );
  const [preferredSplitInput, setPreferredSplitInput] = useState<string>(
    profile?.preferredSplitPct && profile.preferredSplitPct > 0
      ? String(profile.preferredSplitPct)
      : ''
  );
  const [bioHeadline, setBioHeadline] = useState(
    profile?.tagline || profile?.talentHeadline || ''
  );
  const [portfolioSocialInput, setPortfolioSocialInput] = useState(initialSocialStr);
  const [avatarTone, setAvatarTone] = useState<ToyTone>(profile?.avatarTone || 'navy');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string>(profile?.avatarDataUrl || '');
  const [showPalette, setShowPalette] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const [showAllCardReviews, setShowAllCardReviews] = useState(false);
  const [showAllMilestones, setShowAllMilestones] = useState(false);
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync external profile changes when user isn't mid-edit
  const lastProfileStampRef = useRef<string>(profile?.updatedAt || '');
  useEffect(() => {
    const stamp = profile?.updatedAt || '';
    if (stamp && stamp !== lastProfileStampRef.current) {
      lastProfileStampRef.current = stamp;
      setDisplayName(profile?.displayName || '');
      setHandleInput(
        profile?.handle ? normalizeProfileSlug(profile.handle, profile.displayName) : ''
      );
      setCity(profile?.city || '');
      setAgeInput(resolveDisplayAge(profile));
      setPrimaryTalent(normalizeTalentCategory(profile?.primaryTalent));
      setSecondaryTalent(normalizeTalentCategory(profile?.secondaryTalent));
      setPreferredSplitInput(
        profile?.preferredSplitPct && profile.preferredSplitPct > 0
          ? String(profile.preferredSplitPct)
          : ''
      );
      setBioHeadline(profile?.tagline || profile?.talentHeadline || '');
      setPortfolioSocialInput(
        formatProfileSocialLinksInput(profile?.socialLinks, profile?.socialHandle)
      );
      setAvatarTone(profile?.avatarTone || 'navy');
      setAvatarDataUrl(profile?.avatarDataUrl || '');
    }
  }, [profile]);

  const effectiveHandle = useMemo(() => {
    const raw = handleInput.trim() || profile?.handle || displayName.trim();
    return raw ? sanitizeHandle(raw) : '@yourhandle';
  }, [handleInput, profile?.handle, displayName]);

  const effectiveBrandedDisplay = useMemo(
    () => buildBrandedProfileDisplay(effectiveHandle, displayName),
    [effectiveHandle, displayName]
  );

  const effectiveShareUrl = useMemo(
    () => buildShareableProfileUrl(effectiveHandle, displayName),
    [effectiveHandle, displayName]
  );

  const myCardReviews = useMemo(() => {
    if (!profile) return [];
    return profileReviews.filter((r) => r.targetProfileId === profile.profileId);
  }, [profileReviews, profile]);

  const cardHighlights = useMemo(() => {
    const milestones = coreMetrics?.milestones ?? [];
    const unlocked = milestones.filter((m) => m.unlocked);
    const highestUnlocked = unlocked.length > 0 ? unlocked[unlocked.length - 1] : null;
    const nextLocked = milestones.find((m) => !m.unlocked) ?? null;

    const latestBooking = ugcBookings[0];
    const latestWork = profile
      ? portfolioItems.find((w) => w.profileId === profile.profileId) ?? portfolioItems[0]
      : portfolioItems[0];

    const latestCollab = latestBooking
      ? {
          title: latestBooking.campaignTitle,
          meta: `${latestBooking.status === 'completed' ? 'Completed' : 'In the Works'} · ${
            latestBooking.pricingModel === 'firm'
              ? formatUsd(latestBooking.firmPriceUsd, false)
              : `${latestBooking.splitPercentage}% split`
          }`,
          isCompleted: latestBooking.status === 'completed',
        }
      : latestWork
      ? {
          title: latestWork.title,
          meta: `${latestWork.talentCategory} · Work Proof`,
          isCompleted: true,
        }
      : null;

    return {
      unlockedCount: unlocked.length,
      totalMilestones: milestones.length,
      highestUnlocked,
      nextLocked,
      latestCollab,
    };
  }, [coreMetrics, ugcBookings, portfolioItems, profile]);

  const isDirty = useMemo(() => {
    if (!profile) {
      return Boolean(displayName.trim());
    }
    const baseSocial = formatProfileSocialLinksInput(
      profile.socialLinks,
      profile.socialHandle
    );
    const savedSlug = normalizeProfileSlug(profile.handle, profile.displayName);
    const currentSlug = normalizeProfileSlug(handleInput || profile.handle, displayName);
    return (
      displayName.trim() !== (profile.displayName || '').trim() ||
      currentSlug !== savedSlug ||
      city.trim() !== (profile.city || '').trim() ||
      normalizeTalentCategory(primaryTalent) !==
        normalizeTalentCategory(profile.primaryTalent) ||
      normalizeTalentCategory(secondaryTalent) !==
        normalizeTalentCategory(profile.secondaryTalent) ||
      (preferredSplitInput.trim() === ''
        ? 0
        : Math.max(0, Math.min(95, Math.round(Number(preferredSplitInput) || 0)))) !==
        (profile.preferredSplitPct || 0) ||
      bioHeadline.trim() !== (profile.tagline || profile.talentHeadline || '').trim() ||
      portfolioSocialInput.trim() !== baseSocial.trim() ||
      avatarTone !== (profile.avatarTone || 'navy') ||
      (avatarDataUrl || '') !== (profile.avatarDataUrl || '')
    );
  }, [
    profile,
    displayName,
    handleInput,
    city,
    primaryTalent,
    secondaryTalent,
    preferredSplitInput,
    bioHeadline,
    portfolioSocialInput,
    avatarTone,
    avatarDataUrl,
  ]);

  const parsedLinksPreview = useMemo(() => {
    const parsed = parseProfileSocialLinksInput(portfolioSocialInput);
    return buildSocialLinkRows(parsed.socialLinks, parsed.socialHandle);
  }, [portfolioSocialInput]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Choose a JPG, PNG, or WebP photo.');
      return;
    }
    setPhotoError(null);
    try {
      const dataUrl = await resizeAvatarFileToDataUrl(file);
      setAvatarDataUrl(dataUrl);
      onTriggerHaptic(8);
    } catch {
      setPhotoError('Could not load that photo. Try another image.');
    }
  };

  const handleReset = () => {
    setDisplayName(profile?.displayName || '');
    setHandleInput(
      profile?.handle ? normalizeProfileSlug(profile.handle, profile.displayName) : ''
    );
    setCity(profile?.city || '');
    setAgeInput(resolveDisplayAge(profile));
    setPrimaryTalent(normalizeTalentCategory(profile?.primaryTalent));
    setSecondaryTalent(normalizeTalentCategory(profile?.secondaryTalent));
    setPreferredSplitInput(
      profile?.preferredSplitPct && profile.preferredSplitPct > 0
        ? String(profile.preferredSplitPct)
        : ''
    );
    setBioHeadline(profile?.tagline || profile?.talentHeadline || '');
    setPortfolioSocialInput(
      formatProfileSocialLinksInput(profile?.socialLinks, profile?.socialHandle)
    );
    setAvatarTone(profile?.avatarTone || 'navy');
    setAvatarDataUrl(profile?.avatarDataUrl || '');
    setPhotoError(null);
    setShowPalette(false);
    onTriggerHaptic(4);
  };

  const handleCopyProfileLink = async () => {
    onTriggerHaptic(6);
    try {
      await navigator.clipboard.writeText(effectiveShareUrl);
      setCopiedProfileLink(true);
      onShowToast?.('TheWclubbiggs Link Copied', effectiveBrandedDisplay);
      window.setTimeout(() => setCopiedProfileLink(false), 2000);
    } catch {
      onShowToast?.('Profile Link', effectiveShareUrl);
    }
  };

  const handleShareProfileLink = async () => {
    onTriggerHaptic(8);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${displayName.trim() || 'Member'} (${effectiveHandle}) · ${BRAND_PROFILE_LABEL}`,
          text: `Check out my ${BRAND_PROFILE_LABEL} profile card (${effectiveHandle})`,
          url: effectiveShareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await handleCopyProfileLink();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName || saving) return;
    setSaving(true);
    try {
      const cleanBio = bioHeadline.trim().slice(0, 120);
      const parsedSocials = parseProfileSocialLinksInput(portfolioSocialInput);
      const cleanHandle = sanitizeHandle(handleInput.trim() || profile?.handle || cleanName);
      setHandleInput(normalizeProfileSlug(cleanHandle, cleanName));
      await onSaveProfile({
        displayName: cleanName.slice(0, 50),
        handle: cleanHandle,
        avatarTone,
        avatarDataUrl: avatarDataUrl || '',
        tagline: cleanBio,
        city: city.trim().slice(0, 60),
        socialHandle: parsedSocials.socialHandle,
        primaryTalent: normalizeTalentCategory(primaryTalent),
        secondaryTalent: normalizeTalentCategory(secondaryTalent),
        preferredSplitPct:
          preferredSplitInput.trim() === ''
            ? 0
            : Math.max(0, Math.min(95, Math.round(Number(preferredSplitInput) || 0))),
        talentHeadline: cleanBio.slice(0, 90),
        socialLinks: parsedSocials.socialLinks,
      });
      if (profile?.profileId) {
        setProfileAge(profile.profileId, ageInput);
      }
      setShowPalette(false);
      setJustSaved(true);
      onTriggerHaptic([8, 16, 8]);
      window.setTimeout(() => setJustSaved(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const inlineFieldClass =
    'bg-transparent border-0 border-b border-transparent hover:border-slate-300/90 focus:border-[#2563EB] focus:outline-none transition-colors rounded-none px-0 py-0.5';

  return (
    <form
      onSubmit={handleSave}
      aria-label="Interactive Profile Card"
      className="relative rounded-[28px] overflow-hidden bg-white text-[#0F172A] border border-[#D8E5FB] shadow-[0_18px_44px_-16px_rgba(29,78,216,0.16)]"
    >
      {/* Signature Top Card Accent Hairline */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full"
        style={{ background: TONE_ACCENT_BARS[avatarTone] || TONE_ACCENT_BARS.navy }}
      />

      <div className="p-5 sm:p-6 space-y-5">
        {/* Card Top Row: Photo Avatar + Direct On-Card Name / City + Right Metric Summary */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            {/* Avatar Photo Tap Target */}
            <div className="relative shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Tap to upload or change photo"
                aria-label="Upload or change profile photo"
                className="group relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden border-2 border-white shadow-[0_8px_20px_rgba(37,99,235,0.2)] cursor-pointer flex items-center justify-center transition-transform active:scale-95"
                style={
                  avatarDataUrl
                    ? undefined
                    : { background: TONE_SWATCH_GRADIENTS[avatarTone] || TONE_SWATCH_GRADIENTS.navy }
                }
              >
                {avatarDataUrl ? (
                  <img
                    src={avatarDataUrl}
                    alt={displayName || 'Profile photo'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : displayName.trim() ? (
                  <span className="text-lg font-black text-white uppercase tracking-tight">
                    {displayName.trim().slice(0, 2)}
                  </span>
                ) : (
                  <User className="w-7 h-7 text-white" strokeWidth={2.2} />
                )}
                <span className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="w-5 h-5 text-white" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPalette((v) => !v);
                  onTriggerHaptic(4);
                }}
                aria-label="Choose card accent color"
                title="Card color"
                className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-white border border-slate-200 shadow-xs flex items-center justify-center text-slate-600 hover:text-[#2563EB] cursor-pointer transition-colors"
              >
                <Palette className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Direct On-Card Name + Handle + City */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5">
                <input
                  required
                  type="text"
                  maxLength={50}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Tap to type your name..."
                  aria-label="Display Name"
                  style={{ fontFamily: 'var(--font-heading)' }}
                  className={`${inlineFieldClass} w-full text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] placeholder:text-slate-400 leading-tight`}
                />
                {profile && (
                  <CheckCircle2
                    className="w-4 h-4 text-[#007AFF] fill-[#DBEAFE] shrink-0"
                    strokeWidth={2.4}
                    aria-label="Active profile"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 font-semibold">
                {/* Direct On-Card @handle */}
                <span className="inline-flex items-center min-w-[96px] max-w-[180px] font-mono">
                  <span className="font-extrabold text-[#2563EB] select-none">@</span>
                  <input
                    type="text"
                    maxLength={30}
                    value={handleInput}
                    onChange={(e) =>
                      setHandleInput(e.target.value.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, ''))
                    }
                    placeholder={
                      displayName.trim()
                        ? normalizeProfileSlug(displayName, 'handle')
                        : 'yourhandle'
                    }
                    aria-label="Your @ handle"
                    className={`${inlineFieldClass} w-full text-xs font-mono font-bold text-[#2563EB] placeholder:text-blue-400/70`}
                  />
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 min-w-[120px] flex-1 max-w-[210px]">
                  <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <input
                    type="text"
                    list="card-talent-cities-list"
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Add city (e.g. Atlanta, GA)"
                    aria-label="City or Market"
                    className={`${inlineFieldClass} w-full text-xs font-semibold text-slate-700 placeholder:text-slate-400`}
                  />
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 w-[74px] shrink-0">
                  <span className="text-[11px] font-semibold text-slate-400 select-none">Age</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={ageInput}
                    onChange={(e) => {
                      const next = sanitizeAgeInput(e.target.value);
                      setAgeInput(next);
                      if (profile?.profileId) {
                        setProfileAge(profile.profileId, next);
                      }
                    }}
                    placeholder="—"
                    aria-label="Your age"
                    className={`${inlineFieldClass} w-9 text-xs font-semibold text-slate-700 placeholder:text-slate-400 tabular-nums`}
                  />
                </span>
                {userRank && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="tabular-nums text-slate-500">Rank #{userRank}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Side Edit Hint (Metrics & Rating live in the dedicated card strip below) */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            <span className="text-[11px] font-medium text-slate-400">
              Tap any line to edit card
            </span>
          </div>
        </div>

        {/* Optional Card Color & Photo Removal Strip (Only shown when palette icon clicked) */}
        {showPalette && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">Card Tone</span>
              <div className="flex items-center gap-1.5">
                {TOY_TONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.tone}
                    type="button"
                    title={opt.label}
                    aria-label={`Choose ${opt.label} card color`}
                    onClick={() => {
                      setAvatarTone(opt.tone);
                      onTriggerHaptic(6);
                    }}
                    className={`w-6 h-6 rounded-full cursor-pointer flex items-center justify-center transition-transform ${
                      avatarTone === opt.tone
                        ? 'ring-2 ring-offset-2 ring-[#2563EB] scale-110'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ background: TONE_SWATCH_GRADIENTS[opt.tone] }}
                  >
                    {avatarTone === opt.tone && (
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {avatarDataUrl && (
              <button
                type="button"
                onClick={() => {
                  setAvatarDataUrl('');
                  setPhotoError(null);
                  onTriggerHaptic(6);
                }}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Photo</span>
              </button>
            )}
          </div>
        )}

        {photoError && <p className="text-xs font-semibold text-rose-600">{photoError}</p>}

        {/* TheWclubbiggs Branded Profile Link Bar */}
        <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCE8FC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Link2 className="w-4 h-4 text-[#2563EB] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500 leading-none mb-0.5">
                {BRAND_PROFILE_LABEL} Profile Link
              </div>
              {profile && onPreviewPublicProfile ? (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(6);
                    onPreviewPublicProfile(profile);
                  }}
                  title="Preview your live TheWclubbiggs profile card"
                  className="text-xs font-mono font-bold text-[#0F172A] hover:text-[#2563EB] truncate block max-w-full text-left cursor-pointer transition-colors"
                >
                  <span className="text-[#0F172A]">TheWclubbiggs.com/</span>
                  <span className="text-[#2563EB]">{formatAtHandle(effectiveHandle, displayName)}</span>
                </button>
              ) : (
                <div className="text-xs font-mono font-bold text-[#0F172A] truncate">
                  <span>TheWclubbiggs.com/</span>
                  <span className="text-[#2563EB]">{formatAtHandle(effectiveHandle, displayName)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyProfileLink()}
              className="px-2.5 py-1.5 min-h-[32px] rounded-xl bg-white hover:bg-blue-50 border border-[#DCE8FC] text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              {copiedProfileLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleShareProfileLink()}
              aria-label="Share your TheWclubbiggs profile link"
              className="px-2.5 py-1.5 min-h-[32px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Core Profile Stats on Card: Score · W's · Points + Badge/Milestone, Marketplace Volume & Rating, Latest Collab */}
        {coreMetrics && (
          <div className="space-y-2.5">
            {/* Score · W's · Points Row */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setShowScoreBreakdown((v) => !v);
                }}
                aria-expanded={showScoreBreakdown}
                title="Score is evaluated by Points, Wins, Streak, Most Volume, Highest Deal, Most Deals, Creator Collabs & Brand Collabs"
                className="rounded-2xl bg-[#F8FAFF] hover:bg-[#F1F6FF] border border-[#DCE8FC] p-3 text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Score</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-700 truncate">
                    {coreMetrics.scoreTierLabel}
                  </span>
                </div>
                <div className="text-lg sm:text-xl font-black text-[#0F172A] tabular-nums leading-none">
                  {clubScore}
                  <span className="text-[11px] font-bold text-slate-400">/100</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white overflow-hidden border border-slate-200/60">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${Math.max(4, clubScore)}%` }}
                  />
                </div>
                <div className="text-[9.5px] font-semibold text-slate-500 truncate">
                  Tap for 8-factor score
                </div>
              </button>

              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                    <span>W&apos;s</span>
                  </span>
                  <span className="text-[10px] font-bold text-amber-700 truncate">
                    {coreMetrics.wsTierLabel}
                  </span>
                </div>
                <div className="text-lg sm:text-xl font-black text-[#0F172A] tabular-nums leading-none">
                  {coreMetrics.ws.toLocaleString()}
                </div>
                <div className="h-1.5 w-full rounded-full bg-white overflow-hidden border border-slate-200/60">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all duration-500"
                    style={{ width: `${Math.max(4, coreMetrics.wsProgressPercent)}%` }}
                  />
                </div>
                <div className="text-[9.5px] font-semibold text-slate-500 truncate">
                  Bookings completed
                </div>
              </div>

              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <Sparkles className="w-3 h-3 text-[#2563EB] shrink-0" />
                    <span>Points</span>
                  </span>
                  <span className="text-[10px] font-bold text-[#1D4ED8] truncate">
                    {coreMetrics.pointsTierLabel}
                  </span>
                </div>
                <div className="text-lg sm:text-xl font-black text-[#007AFF] tabular-nums leading-none">
                  {(totalPoints ?? coreMetrics.points).toLocaleString()}
                </div>
                <div className="h-1.5 w-full rounded-full bg-white overflow-hidden border border-slate-200/60">
                  <div
                    className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                    style={{ width: `${Math.max(4, coreMetrics.pointsProgressPercent)}%` }}
                  />
                </div>
                <div className="text-[9.5px] font-semibold text-slate-500 truncate">
                  Activity &amp; market pts
                </div>
              </div>
            </div>

            {/* Expandable 8-Factor Score Breakdown */}
            {showScoreBreakdown && (
              <div className="rounded-2xl bg-[#F4F8FF] border border-[#BFDBFE] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                    Score Evaluation Breakdown
                  </span>
                  <span className="text-[11px] font-black text-[#0F172A] tabular-nums">
                    {clubScore}/100
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {coreMetrics.scoreFactors.map((factor) => {
                    const pct = Math.max(4, Math.round((factor.earned / factor.max) * 100));
                    return (
                      <div
                        key={factor.id}
                        className="rounded-xl bg-white border border-[#DCE8FC] px-2.5 py-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-extrabold text-[#0F172A] truncate">
                            {factor.label}
                          </span>
                          <span className="text-[10px] font-black text-[#1D4ED8] tabular-nums shrink-0">
                            {factor.earned}/{factor.max}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2563EB]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="text-[9.5px] font-semibold text-slate-500 tabular-nums truncate">
                          {factor.valueLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Badge & Highest/Latest Milestone · Marketplace Volume & Rating · Latest Collab */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Badge + Highest / Latest Milestone */}
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setShowAllMilestones((v) => !v);
                }}
                aria-expanded={showAllMilestones}
                className="rounded-2xl bg-[#F8FAFF] hover:bg-[#F1F6FF] border border-[#DCE8FC] p-3 text-left transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Badges {cardHighlights.unlockedCount}/{cardHighlights.totalMilestones}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                      showAllMilestones ? 'rotate-180 text-[#2563EB]' : ''
                    }`}
                  />
                </div>
                {cardHighlights.highestUnlocked ? (
                  <>
                    <div className="text-xs font-extrabold text-[#0F172A] truncate">
                      {cardHighlights.highestUnlocked.title}
                    </div>
                    <div className="text-[10.5px] font-semibold text-emerald-700 truncate">
                      Highest milestone unlocked
                    </div>
                  </>
                ) : cardHighlights.nextLocked ? (
                  <>
                    <div className="text-xs font-extrabold text-[#0F172A] truncate">
                      Next: {cardHighlights.nextLocked.title}
                    </div>
                    <div className="text-[10.5px] font-medium text-slate-500 tabular-nums truncate">
                      {cardHighlights.nextLocked.current}/{cardHighlights.nextLocked.target} ·{' '}
                      {coreMetrics.wsTierLabel}
                    </div>
                  </>
                ) : null}
              </button>

              {/* Marketplace Volume & Rating */}
              <div className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-3 space-y-1">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span>Marketplace</span>
                </div>
                <div className="text-xs font-extrabold text-[#0F172A] tabular-nums truncate">
                  {formatUsd(coreMetrics.marketplaceVolumeUsd, false)} volume
                </div>
                <div className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 tabular-nums">
                  {reviewCount > 0 ? (
                    <>
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                      <span className="font-bold text-amber-700">{averageRating.toFixed(1)}</span>
                      <span>
                        ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-500">Awaiting 1st review</span>
                  )}
                </div>
              </div>

              {/* Latest Collab */}
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onOpenMarketplace?.();
                }}
                className="rounded-2xl bg-[#F8FAFF] hover:bg-[#F1F6FF] border border-[#DCE8FC] p-3 text-left transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  <Briefcase className="w-3.5 h-3.5 shrink-0" />
                  <span>Latest Collab</span>
                </div>
                {cardHighlights.latestCollab ? (
                  <>
                    <div className="text-xs font-extrabold text-[#0F172A] truncate">
                      {cardHighlights.latestCollab.title}
                    </div>
                    <div
                      className={`text-[10.5px] font-semibold truncate ${
                        cardHighlights.latestCollab.isCompleted
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {cardHighlights.latestCollab.meta}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-extrabold text-[#0F172A] truncate">
                      No collabs yet
                    </div>
                    <div className="text-[10.5px] font-bold text-[#2563EB] truncate">
                      Open UGC Marketplace →
                    </div>
                  </>
                )}
              </button>
            </div>

            {/* Expandable Full Milestones Checklist right on the Profile Card */}
            {showAllMilestones && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {coreMetrics.milestones.map((ms) => (
                  <div
                    key={ms.id}
                    className={`rounded-xl border px-3 py-2 space-y-1 ${
                      ms.unlocked
                        ? 'bg-[#F4F8FF] border-[#BFDBFE]'
                        : 'bg-slate-50/80 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-extrabold text-[#0F172A] truncate">
                        {ms.title}
                      </span>
                      <span
                        className={`text-[10px] font-bold tabular-nums shrink-0 ${
                          ms.unlocked ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {ms.unlocked ? 'Unlocked' : `${ms.current}/${ms.target}`}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-white overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          ms.unlocked ? 'bg-emerald-500' : 'bg-[#2563EB]'
                        }`}
                        style={{ width: `${ms.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Direct On-Card Bio / Talent Headline */}
        <div className="pt-3 border-t border-slate-100">
          <input
            type="text"
            maxLength={120}
            value={bioHeadline}
            onChange={(e) => setBioHeadline(e.target.value)}
            placeholder="Write your bio / talent headline right here..."
            aria-label="Bio or Talent Headline"
            className={`${inlineFieldClass} w-full text-sm font-medium text-slate-700 placeholder:text-slate-400 leading-relaxed`}
          />
        </div>

        {/* Direct On-Card Primary & Secondary Talent (Clean 2-Column Editorial Row, Zero Boxes) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 pt-3 border-t border-slate-100">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-400">Primary Talent</div>
            <input
              type="text"
              list="card-talent-suggestions-list"
              maxLength={50}
              value={primaryTalent}
              onChange={(e) => setPrimaryTalent(e.target.value)}
              placeholder="e.g. Producer, Videographer, Stylist"
              aria-label="Primary Talent"
              className={`${inlineFieldClass} w-full text-sm font-bold text-[#0F172A] placeholder:text-slate-400 placeholder:font-medium`}
            />
          </div>

          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-400">Secondary Talent</div>
            <input
              type="text"
              list="card-talent-suggestions-list"
              maxLength={50}
              value={secondaryTalent}
              onChange={(e) => setSecondaryTalent(e.target.value)}
              placeholder="Optional — e.g. Photographer, DJ"
              aria-label="Secondary Talent"
              className={`${inlineFieldClass} w-full text-sm font-bold text-[#0F172A] placeholder:text-slate-400 placeholder:font-medium`}
            />
          </div>
        </div>

        {/* Locked Creator Preferred Split Setting (Non-Negotiable on Deals) */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0F172A]">
              <Lock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
              <span>Preferred Deal Split (Non-Negotiable)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center h-8 px-2.5 rounded-xl bg-[#F8FAFF] border border-[#DCE8FC] focus-within:border-[#2563EB]">
                <input
                  type="number"
                  min={0}
                  max={95}
                  value={preferredSplitInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      setPreferredSplitInput('');
                      return;
                    }
                    const clamped = Math.max(0, Math.min(95, Math.round(Number(raw) || 0)));
                    setPreferredSplitInput(clamped === 0 ? '' : String(clamped));
                  }}
                  placeholder="Not set"
                  aria-label="Creator Preferred Split Percentage"
                  className="w-14 bg-transparent text-xs font-extrabold tabular-nums text-[#0F172A] focus:outline-none text-right"
                />
                <Percent className="w-3 h-3 text-[#2563EB] ml-1 shrink-0" />
              </div>
              {[25, 40, 50, 60, 70].map((pct) => {
                const active = Number(preferredSplitInput) === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      onTriggerHaptic(4);
                      setPreferredSplitInput(active ? '' : String(pct));
                    }}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold tabular-nums cursor-pointer border transition-colors ${
                      active
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {pct}%
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {Number(preferredSplitInput) > 0 ? (
              <>
                <span className="font-bold text-[#1D4ED8]">
                  Locked at {Math.min(95, Math.round(Number(preferredSplitInput)))}%:
                </span>{' '}
                Brands and other creators booking or teaming up with you on split deals cannot edit, lower, or disagree with your profile split.
              </>
            ) : (
              'Set your preferred % split here so brands and other creators must honor it on every split deal and Collab Bundle.'
            )}
          </p>
        </div>

        {/* Direct On-Card Single Input for Work / Portfolio / Social Media */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <input
              type="text"
              maxLength={240}
              value={portfolioSocialInput}
              onChange={(e) => setPortfolioSocialInput(e.target.value)}
              placeholder="Tag your work / portfolio / social media (e.g. @handle, instagram.com/you)"
              aria-label="Tag Your Work, Portfolio, or Social Media"
              className={`${inlineFieldClass} w-full text-xs font-mono font-medium text-slate-800 placeholder:text-slate-400 placeholder:font-sans`}
            />
          </div>

          {parsedLinksPreview.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-5.5">
              {parsedLinksPreview.map((entry) => (
                <a
                  key={`${entry.key}-${entry.url}`}
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
                >
                  <span>{entry.label}:</span>
                  <span className="font-mono font-semibold text-slate-700">{entry.handle}</span>
                  <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Profile Reviews Directly on the Profile Card */}
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-extrabold text-[#0F172A]">
                Profile Reviews ({myCardReviews.length})
              </span>
              {myCardReviews.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>{averageRating.toFixed(1)}</span>
                </span>
              )}
            </div>

            {onReviewOtherProfiles && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onReviewOtherProfiles();
                }}
                className="text-[11px] font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Review other profiles →
              </button>
            )}
          </div>

          {myCardReviews.length > 0 ? (
            <div className="space-y-2">
              {(showAllCardReviews ? myCardReviews : myCardReviews.slice(0, 2)).map((rev) => (
                <div
                  key={rev.reviewId}
                  className="rounded-2xl bg-[#F8FAFF] border border-[#E2ECFD] px-3 py-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {rev.reviewerAvatarDataUrl ? (
                        <img
                          src={rev.reviewerAvatarDataUrl}
                          alt={rev.reviewerName}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-6 h-6 rounded-lg text-white text-[9px] font-extrabold uppercase flex items-center justify-center shrink-0"
                          style={{
                            background:
                              TONE_SWATCH_GRADIENTS[rev.reviewerAvatarTone] ||
                              TONE_SWATCH_GRADIENTS.navy,
                          }}
                        >
                          {rev.reviewerName.slice(0, 2)}
                        </span>
                      )}
                      <span className="text-xs font-extrabold text-[#0F172A] truncate">
                        {rev.reviewerName}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[#2563EB] truncate">
                        {formatAtHandle(rev.reviewerHandle, rev.reviewerName)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="inline-flex items-center gap-0.5"
                        aria-label={`${rev.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              s <= rev.rating
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400">
                        {formatReviewTime(rev.createdAt)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{rev.comment}</p>
                </div>
              ))}

              {myCardReviews.length > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setShowAllCardReviews((v) => !v);
                  }}
                  className="text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                >
                  {showAllCardReviews
                    ? 'Show fewer reviews'
                    : `Show all ${myCardReviews.length} reviews`}
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No profile reviews yet — share your {BRAND_PROFILE_LABEL} link so other members can leave a review on your card.
            </p>
          )}
        </div>

        {/* Card Footer Save Bar (Only shows Save / Reset when dirty or unsaved; shows Saved confirmation) */}
        {(isDirty || !profile || justSaved) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-[11.5px] font-medium text-slate-500">
              {justSaved
                ? 'Profile card saved.'
                : !profile
                ? 'Type your name on the card and save to publish.'
                : 'Unsaved edits on your card'}
            </span>

            {(isDirty || !profile) && (
              <div className="flex items-center gap-2 shrink-0">
                {profile && isDirty && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || !displayName.trim()}
                  className="px-4 py-2 min-h-[38px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer disabled:opacity-45 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                  <span>
                    {saving ? 'Saving...' : profile ? 'Save Card' : 'Publish Profile Card'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shared Autocomplete Datalists */}
      <datalist id="card-talent-cities-list">
        {POPULAR_TALENT_CITIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="card-talent-suggestions-list">
        {TALENT_CATEGORIES.map((cat) => (
          <option key={cat} value={cat} />
        ))}
      </datalist>
    </form>
  );
};
