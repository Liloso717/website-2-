/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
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
import { CoreMetricsReport } from '../utils/coreMetrics';
import {
  resolveDisplayAge,
  sanitizeAgeInput,
  setProfileAge,
} from '../utils/profileAgeStorage';
import { useFollowedProfiles } from '../utils/followStorage';
import { WhoToFollowList } from './WhoToFollowList';

interface InteractiveProfileCardProps {
  profile: ListenerProfile | null;
  clubScore: number;
  userRank: number | null;
  averageRating: number;
  reviewCount: number;
  profileReviews?: ProfileReview[];
  allProfiles?: ListenerProfile[];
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
  allProfiles = [],
  coreMetrics,
  totalPoints,
  ugcBookings = [],
  onPreviewPublicProfile,
  onShowToast,
  onSaveProfile,
  onTriggerHaptic,
}) => {
  const { followedIds } = useFollowedProfiles();
  const [followDrawerTab, setFollowDrawerTab] = useState<'following' | 'followers' | null>(null);

  const followingProfiles = useMemo(() => {
    const set = new Set(followedIds);
    return allProfiles.filter((p) => set.has(p.profileId) && p.profileId !== profile?.profileId);
  }, [allProfiles, followedIds, profile?.profileId]);

  const followerProfiles = useMemo(() => {
    return allProfiles
      .filter((p) => p.profileId !== profile?.profileId)
      .slice(0, 24);
  }, [allProfiles, profile?.profileId]);

  const followingCount = Math.max(followingProfiles.length, followedIds.length);
  const followersCount = followerProfiles.length;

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
  const [showScoreBreakdown, setShowScoreBreakdown] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
        preferredSplitPct: 0,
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
      aria-label="Edit Full Profile Card"
      className="relative rounded-[26px] overflow-hidden bg-white text-[#0F172A] border border-slate-200/90 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)]"
    >
      {/* Top Card Accent Hairline */}
      <div
        aria-hidden="true"
        className="h-1.5 w-full"
        style={{ background: TONE_ACCENT_BARS[avatarTone] || TONE_ACCENT_BARS.navy }}
      />

      <div className="p-4 sm:p-6 space-y-4">
        {/* Identity Header: Avatar + Name / Handle / City / Age + Share Controls */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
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
                className="group relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-white shadow-[0_8px_18px_rgba(15,23,42,0.16)] cursor-pointer flex items-center justify-center transition-transform active:scale-95"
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

            {/* Direct On-Card Name + Handle + City + Age */}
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

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-semibold">
                <span className="inline-flex items-center min-w-[90px] max-w-[170px] font-mono">
                  <span className="font-extrabold text-[#2563EB] select-none">@</span>
                  <input
                    type="text"
                    maxLength={30}
                    value={handleInput}
                    onChange={(e) =>
                      setHandleInput(
                        e.target.value.replace(/^@+/, '').replace(/[^a-zA-Z0-9._-]/g, '')
                      )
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
                <span className="inline-flex items-center gap-1 min-w-[110px] flex-1 max-w-[190px]">
                  <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                  <input
                    type="text"
                    list="card-talent-cities-list"
                    maxLength={60}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Add city"
                    aria-label="City or Market"
                    className={`${inlineFieldClass} w-full text-xs font-semibold text-slate-700 placeholder:text-slate-400`}
                  />
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 w-[68px] shrink-0">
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
                    className={`${inlineFieldClass} w-8 text-xs font-semibold text-slate-700 placeholder:text-slate-400 tabular-nums`}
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

              {/* Clickable Following / Followers Row */}
              <div className="pt-1.5 flex items-center gap-4 text-xs sm:text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setFollowDrawerTab((prev) => (prev === 'following' ? null : 'following'));
                  }}
                  aria-expanded={followDrawerTab === 'following'}
                  className={`inline-flex items-baseline gap-1 cursor-pointer transition-colors hover:underline underline-offset-4 ${
                    followDrawerTab === 'following' ? 'underline decoration-2 text-[#2563EB]' : ''
                  }`}
                >
                  <span className="font-extrabold text-[#0F172A] tabular-nums">
                    {followingCount.toLocaleString()}
                  </span>
                  <span className="font-medium text-slate-500">Following</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setFollowDrawerTab((prev) => (prev === 'followers' ? null : 'followers'));
                  }}
                  aria-expanded={followDrawerTab === 'followers'}
                  className={`inline-flex items-baseline gap-1 cursor-pointer transition-colors hover:underline underline-offset-4 ${
                    followDrawerTab === 'followers' ? 'underline decoration-2 text-[#2563EB]' : ''
                  }`}
                >
                  <span className="font-extrabold text-[#0F172A] tabular-nums">
                    {followersCount.toLocaleString()}
                  </span>
                  <span className="font-medium text-slate-500">Followers</span>
                </button>
              </div>
            </div>
          </div>

          {/* Compact Copy / Share / Preview Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {profile && onPreviewPublicProfile && (
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(6);
                  onPreviewPublicProfile(profile);
                }}
                className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
              >
                Preview
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopyProfileLink()}
              className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              {copiedProfileLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleShareProfileLink()}
              aria-label="Share your TheWclubbiggs profile link"
              className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          </div>
        </div>

        {/* Optional Card Color & Photo Removal Strip */}
        {showPalette && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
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

        {/* Expandable Following / Followers Member Drawer */}
        {followDrawerTab && (
          <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setFollowDrawerTab('following');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    followDrawerTab === 'following'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  Following ({followingCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(4);
                    setFollowDrawerTab('followers');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    followDrawerTab === 'followers'
                      ? 'bg-[#0F172A] text-white'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  Followers ({followersCount})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setFollowDrawerTab(null)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto">
              <WhoToFollowList
                profiles={followDrawerTab === 'following' ? followingProfiles : followerProfiles}
                currentProfileId={profile?.profileId}
                profileReviews={profileReviews}
                ugcBookings={ugcBookings}
                onSelectProfile={onPreviewPublicProfile}
                title={followDrawerTab === 'following' ? 'Following' : 'Followers'}
                subtitle={
                  followDrawerTab === 'following'
                    ? 'Creators and members you follow'
                    : 'Community members following your profile'
                }
                emptyMessage={
                  followDrawerTab === 'following'
                    ? 'You are not following anyone yet. Open Followers to follow members.'
                    : 'No followers yet.'
                }
                maxItems={24}
                theme="light"
              />
            </div>
          </div>
        )}

        {/* Quiet Single-Row Stats Strip (Replaces 6 Cluttered Stat Boxes) */}
        {coreMetrics && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2 px-3 rounded-2xl bg-slate-50 border border-slate-200/75 text-xs">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic(4);
                  setShowScoreBreakdown((v) => !v);
                }}
                aria-expanded={showScoreBreakdown}
                className="inline-flex items-center gap-1.5 font-extrabold text-[#0F172A] hover:text-[#2563EB] cursor-pointer transition-colors tabular-nums"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Score {clubScore}/100</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    showScoreBreakdown ? 'rotate-180 text-[#2563EB]' : ''
                  }`}
                />
              </button>

              <span className="inline-flex items-center gap-1 font-bold text-slate-700 tabular-nums">
                <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>{coreMetrics.ws.toLocaleString()} W&apos;s</span>
              </span>

              <span className="inline-flex items-center gap-1 font-bold text-[#1D4ED8] tabular-nums">
                <Sparkles className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span>{(totalPoints ?? coreMetrics.points).toLocaleString()} Pts</span>
              </span>

              {reviewCount > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-700 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                  <span>
                    {averageRating.toFixed(1)} ({reviewCount})
                  </span>
                </span>
              )}

              <span className="ml-auto hidden sm:inline text-[11px] font-mono text-slate-400 truncate">
                TheWclubbiggs.com/{formatAtHandle(effectiveHandle, displayName)}
              </span>
            </div>

            {/* Expandable 8-Factor Score Breakdown */}
            {showScoreBreakdown && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-600">
                    Score Breakdown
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
                        className="rounded-xl bg-white border border-slate-200/80 px-2.5 py-2 space-y-1"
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
          </div>
        )}

        {/* Bio / Headline */}
        <div className="pt-3 border-t border-slate-100">
          <div className="text-[11px] font-semibold text-slate-400 mb-0.5">Bio / Headline</div>
          <input
            type="text"
            maxLength={120}
            value={bioHeadline}
            onChange={(e) => setBioHeadline(e.target.value)}
            placeholder="Write a short bio or talent headline..."
            aria-label="Bio or Talent Headline"
            className={`${inlineFieldClass} w-full text-sm font-medium text-slate-700 placeholder:text-slate-400 leading-relaxed`}
          />
        </div>

        {/* Primary & Secondary Talent (Splits are decided during deal negotiation) */}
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

        {/* Portfolio & Social Links */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <input
              type="text"
              maxLength={240}
              value={portfolioSocialInput}
              onChange={(e) => setPortfolioSocialInput(e.target.value)}
              placeholder="Social or portfolio links (e.g. @handle, instagram.com/you)"
              aria-label="Portfolio or Social Media Links"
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

        {/* Save / Reset Footer Bar */}
        {(isDirty || !profile || justSaved) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <span className="text-[11.5px] font-medium text-slate-500">
              {justSaved
                ? 'Profile card saved.'
                : !profile
                ? 'Type your name and save to publish your card.'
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
