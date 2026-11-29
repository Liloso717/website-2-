/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  MapPin,
  Palette,
  RotateCcw,
  Share2,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import {
  ListenerProfile,
  POPULAR_TALENT_CITIES,
  ProfileReview,
  ProfileSocialLinks,
  TALENT_CATEGORIES,
  TalentSocialPlatform,
} from '../types';
import { TOY_TONE_OPTIONS, sanitizeHandle } from '../services/community';
import {
  buildSocialProfileUrl,
  formatProfileSocialLinksInput,
  normalizeTalentCategory,
  parseProfileSocialLinksInput,
} from '../services/talent';
import {
  BRAND_PROFILE_LABEL,
  buildBrandedProfileDisplay,
  buildShareableProfileUrl,
  formatAtHandle,
  normalizeProfileSlug,
} from '../services/profileLinks';
import { ToyTone } from './ToyIconPlate';

interface InteractiveProfileCardProps {
  profile: ListenerProfile | null;
  clubScore: number;
  userRank: number | null;
  averageRating: number;
  reviewCount: number;
  profileReviews?: ProfileReview[];
  onPreviewPublicProfile?: (profile: ListenerProfile) => void;
  onReviewOtherProfiles?: () => void;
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
    socialLinks?: ProfileSocialLinks;
  }) => Promise<void>;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

function formatReviewTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(ts).toLocaleDateString();
}

const TONE_SWATCH_GRADIENTS: Record<ToyTone, string> = {
  orange: 'linear-gradient(145deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(145deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(145deg, #60A5FA 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(145deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(145deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(145deg, #FCD34D 0%, #D97706 100%)',
  sand: 'linear-gradient(145deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(145deg, #475569 0%, #0F172A 100%)',
};

const TONE_ACCENT_BARS: Record<ToyTone, string> = {
  orange: 'linear-gradient(90deg, #FB923C 0%, #EA580C 100%)',
  teal: 'linear-gradient(90deg, #2DD4BF 0%, #0D9488 100%)',
  navy: 'linear-gradient(90deg, #3B82F6 0%, #1D4ED8 100%)',
  copper: 'linear-gradient(90deg, #F472B6 0%, #DB2777 100%)',
  brown: 'linear-gradient(90deg, #A78BFA 0%, #6D28D9 100%)',
  tan: 'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)',
  sand: 'linear-gradient(90deg, #34D399 0%, #059669 100%)',
  black: 'linear-gradient(90deg, #334155 0%, #0F172A 100%)',
};

const SOCIAL_PLATFORM_LABELS: Record<TalentSocialPlatform, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  website: 'Portfolio',
};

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
  onPreviewPublicProfile,
  onReviewOtherProfiles,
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
  const [showAllCardReviews, setShowAllCardReviews] = useState(false);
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

  const myCardReviews = useMemo(() => {
    if (!profile) return [];
    return profileReviews.filter((r) => r.targetProfileId === profile.profileId);
  }, [profileReviews, profile]);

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
    const links = parsed.socialLinks;
    const rows: { key: TalentSocialPlatform; label: string; handle: string; url: string }[] = [];
    const push = (key: TalentSocialPlatform, raw?: string) => {
      const val = (raw || '').trim();
      if (!val) return;
      const url = buildSocialProfileUrl(key, val);
      if (!url) return;
      rows.push({
        key,
        label: SOCIAL_PLATFORM_LABELS[key],
        handle: key === 'website' ? val.replace(/^https?:\/\//i, '').slice(0, 28) : val,
        url,
      });
    };
    push('instagram', links.instagram || parsed.socialHandle);
    push('tiktok', links.tiktok);
    push('x', links.x);
    push('youtube', links.youtube);
    push('website', links.website);
    return rows;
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
        talentHeadline: cleanBio.slice(0, 90),
        socialLinks: parsedSocials.socialLinks,
      });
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

          {/* Right Side Unboxed Card Stats Summary */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1.5 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            <div className="flex items-baseline gap-1 tabular-nums">
              <span
                className="text-2xl font-black tracking-tight text-[#0F172A] leading-none"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                {clubScore}
              </span>
              <span className="text-xs font-bold text-slate-400">/100 Score</span>
            </div>
            {reviewCount > 0 ? (
              <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{averageRating.toFixed(1)}</span>
                <span className="text-slate-500 font-semibold">
                  ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            ) : (
              <span className="text-[11px] font-medium text-slate-400">
                Tap any line to edit card
              </span>
            )}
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
