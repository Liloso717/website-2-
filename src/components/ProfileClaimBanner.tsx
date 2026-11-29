/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Disc3,
  Edit3,
  Flame,
  Globe,
  MapPin,
  Sparkles,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import {
  ListenerProfile,
  POPULAR_TALENT_CITIES,
  ProfileSocialLinks,
  TALENT_CATEGORIES,
  formatListenDuration,
} from '../types';
import { TOY_TONE_OPTIONS, sanitizeHandle } from '../services/community';
import {
  formatProfileSocialLinksInput,
  normalizeTalentCategory,
  parseProfileSocialLinksInput,
} from '../services/talent';
import { ToyTone } from './ToyIconPlate';

interface ProfileClaimBannerProps {
  profile: ListenerProfile | null;
  liveListenSeconds: number;
  liveTracksPlayed: number;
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
    availableForHire?: boolean;
    socialLinks?: ProfileSocialLinks;
  }) => Promise<void>;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  compact?: boolean;
  defaultEditing?: boolean;
  onOpenClubModal?: () => void;
  onCancel?: () => void;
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

/**
 * Center-crops and compresses any uploaded image into a crisp 160x160 JPEG data URL
 * so it loads instantaneously and fits cleanly in localStorage & Firestore.
 */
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

export function ProfileClaimBanner({
  profile,
  liveListenSeconds,
  liveTracksPlayed,
  onSaveProfile,
  onTriggerHaptic,
  compact = false,
  defaultEditing,
  onOpenClubModal,
  onCancel,
}: ProfileClaimBannerProps) {
  const [editing, setEditing] = useState(defaultEditing ?? !profile);
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [avatarTone, setAvatarTone] = useState<ToyTone>(profile?.avatarTone || 'navy');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string>(profile?.avatarDataUrl || '');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [tagline, setTagline] = useState(profile?.tagline || profile?.talentHeadline || '');
  const [city, setCity] = useState(profile?.city || '');
  const [primaryTalent, setPrimaryTalent] = useState<string>(
    normalizeTalentCategory(profile?.primaryTalent)
  );
  const [secondaryTalent, setSecondaryTalent] = useState<string>(
    normalizeTalentCategory(profile?.secondaryTalent)
  );
  const [portfolioSocialInput, setPortfolioSocialInput] = useState<string>(
    formatProfileSocialLinksInput(profile?.socialLinks, profile?.socialHandle)
  );
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openEditor = () => {
    setDisplayName(profile?.displayName || '');
    setAvatarTone(profile?.avatarTone || 'navy');
    setAvatarDataUrl(profile?.avatarDataUrl || '');
    setPhotoError(null);
    setTagline(profile?.tagline || profile?.talentHeadline || '');
    setCity(profile?.city || '');
    setPrimaryTalent(normalizeTalentCategory(profile?.primaryTalent));
    setSecondaryTalent(normalizeTalentCategory(profile?.secondaryTalent));
    setPortfolioSocialInput(
      formatProfileSocialLinksInput(profile?.socialLinks, profile?.socialHandle)
    );
    setEditing(true);
    onTriggerHaptic(8);
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }
    setPhotoError(null);
    try {
      const dataUrl = await resizeAvatarFileToDataUrl(file);
      setAvatarDataUrl(dataUrl);
      onTriggerHaptic(8);
    } catch {
      setPhotoError('Could not process that photo. Try another image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (!cleanName || saving) return;
    setSaving(true);
    try {
      const cleanBio = tagline.trim().slice(0, 120);
      const parsedSocials = parseProfileSocialLinksInput(portfolioSocialInput);
      await onSaveProfile({
        displayName: cleanName.slice(0, 50),
        handle: profile?.handle || sanitizeHandle(cleanName),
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
      setEditing(false);
      onTriggerHaptic([8, 18, 10]);
    } finally {
      setSaving(false);
    }
  };

  if (profile && !editing) {
    return (
      <div className="rounded-[22px] bg-white/95 text-[#0F172A] border border-slate-200/85 p-3.5 shadow-[0_12px_28px_rgba(15,23,42,0.08)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={openEditor}
            title="Tap to change profile picture"
            className="relative group shrink-0 cursor-pointer"
          >
            {profile.avatarDataUrl ? (
              <img
                src={profile.avatarDataUrl}
                alt={profile.displayName}
                className="w-11 h-11 rounded-2xl object-cover border-2 border-[#3B82F6]/60 shadow-sm"
              />
            ) : (
              <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white text-xs font-extrabold uppercase shadow-sm"
                style={{ background: TONE_SWATCH_GRADIENTS[profile.avatarTone] || TONE_SWATCH_GRADIENTS.navy }}
              >
                {profile.displayName.slice(0, 2)}
              </span>
            )}
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#2563EB] border-2 border-white flex items-center justify-center shadow-xs">
              <Camera className="w-2.5 h-2.5 text-white" strokeWidth={2.5} />
            </span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-extrabold text-slate-900 truncate">
                {profile.displayName}
              </span>
              <span className="text-[11px] font-mono text-blue-600 font-semibold">
                {profile.handle}
              </span>
              {profile.city && (
                <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500 font-medium">
                  <MapPin className="w-3 h-3" strokeWidth={2.2} />
                  {profile.city}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-500 mt-0.5 tabular-nums">
              <span className="inline-flex items-center gap-1 text-blue-600">
                <Flame className="w-3 h-3" strokeWidth={2.4} />
                {profile.streakDays}d Streak
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <Trophy className="w-3 h-3" strokeWidth={2.4} />
                {profile.winsCount} W&apos;s
              </span>
              <span className="inline-flex items-center gap-1 text-slate-600">
                <Disc3 className="w-3 h-3" strokeWidth={2.2} />
                {formatListenDuration(Math.max(profile.totalListenSeconds, liveListenSeconds))} ·{' '}
                {Math.max(profile.tracksPlayed, liveTracksPlayed)} tracks
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {compact && onOpenClubModal && (
            <button
              type="button"
              onClick={() => {
                onOpenClubModal();
                onTriggerHaptic(8);
              }}
              className="px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-bold text-white cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-transform active:scale-95"
              style={{
                background: 'linear-gradient(145deg, #4B9BF5 0%, #2563EB 100%)',
                boxShadow: '0 6px 14px rgba(37, 99, 235, 0.28)',
              }}
            >
              <Trophy className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>Profile</span>
            </button>
          )}
          <button
            type="button"
            onClick={openEditor}
            className="px-3.5 py-2 min-h-[36px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5 text-slate-600" strokeWidth={2.3} />
            <span>Edit</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[26px] overflow-hidden bg-white text-[#0F172A] border border-slate-200/85 shadow-[0_18px_42px_rgba(29,78,216,0.14)]"
    >
      {/* 3D Cobalt Glass Form Header (Matches User Profile Folder) */}
      <div
        className="px-4 sm:px-5 py-3.5 text-white flex items-center justify-between gap-3"
        style={{
          background:
            'linear-gradient(145deg, #4B9BF5 0%, #2B72D8 52%, #1C55B5 100%)',
          boxShadow: 'inset 0 1.5px 2px rgba(255, 255, 255, 0.4)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {avatarDataUrl ? (
            <img
              src={avatarDataUrl}
              alt="Profile preview"
              className="w-11 h-11 rounded-2xl object-cover border-2 border-white/75 shrink-0 shadow-md"
            />
          ) : (
            <span
              className="w-11 h-11 rounded-2xl border border-white/45 flex items-center justify-center shrink-0 shadow-inner"
              style={{ background: TONE_SWATCH_GRADIENTS[avatarTone] || TONE_SWATCH_GRADIENTS.navy }}
            >
              <User className="w-5 h-5 text-white" strokeWidth={2.4} />
            </span>
          )}
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
              {profile ? 'Edit Your Profile' : 'Create Your Profile'}
            </div>
            <div className="text-[11.5px] text-white/80 truncate mt-0.5">
              Instant setup — save your listening stats, streaks, badges &amp; W&apos;s.
            </div>
          </div>
        </div>

        {(profile || onCancel) && (
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              onCancel?.();
            }}
            className="px-3 py-1.5 rounded-xl bg-white/18 hover:bg-white/28 border border-white/30 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Form Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Avatar Photo + Color Swatches Row */}
        <div className="rounded-2xl bg-[#F4F7FC] border border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 min-h-[38px] rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-transform active:scale-95"
              style={{
                background: 'linear-gradient(145deg, #4B9BF5 0%, #2563EB 100%)',
                boxShadow: '0 6px 14px rgba(37, 99, 235, 0.28)',
              }}
            >
              <Camera className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>{avatarDataUrl ? 'Change Photo' : 'Upload Photo'}</span>
            </button>
            {avatarDataUrl && (
              <button
                type="button"
                onClick={() => {
                  setAvatarDataUrl('');
                  setPhotoError(null);
                  onTriggerHaptic(6);
                }}
                aria-label="Remove profile picture"
                className="px-2.5 py-2 min-h-[38px] rounded-xl bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-600 text-xs font-bold cursor-pointer inline-flex items-center gap-1 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={2.3} />
                <span>Remove</span>
              </button>
            )}
            {photoError && (
              <span className="text-[11px] text-rose-600 font-semibold">{photoError}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {TOY_TONE_OPTIONS.map((opt) => (
              <button
                key={opt.tone}
                type="button"
                title={opt.label}
                aria-label={`Choose ${opt.label} color`}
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

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Display Name *
            </label>
            <input
              required
              type="text"
              maxLength={50}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Biggs Studio Fan"
              className="w-full h-10 rounded-xl border border-slate-200 bg-[#F4F7FC] focus:bg-white px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] transition-colors"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              City / Market
            </label>
            <input
              type="text"
              list="profile-talent-cities-list"
              maxLength={60}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Nashville, TN or Atlanta, GA"
              className="w-full h-10 rounded-xl border border-slate-200 bg-[#F4F7FC] focus:bg-white px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] transition-colors"
            />
            <datalist id="profile-talent-cities-list">
              {POPULAR_TALENT_CITIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Primary Talent
            </label>
            <input
              type="text"
              list="profile-talent-suggestions-list"
              maxLength={50}
              value={primaryTalent}
              onChange={(e) => setPrimaryTalent(e.target.value)}
              placeholder="e.g. Producer, Videographer, Stylist"
              className="w-full h-10 rounded-xl border border-slate-200 bg-[#F4F7FC] focus:bg-white px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] transition-colors"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Secondary Talent (Optional)
            </label>
            <input
              type="text"
              list="profile-talent-suggestions-list"
              maxLength={50}
              value={secondaryTalent}
              onChange={(e) => setSecondaryTalent(e.target.value)}
              placeholder="e.g. Photographer, Audio Engineer, DJ"
              className="w-full h-10 rounded-xl border border-slate-200 bg-[#F4F7FC] focus:bg-white px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] transition-colors"
            />
          </div>
          <datalist id="profile-talent-suggestions-list">
            {TALENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Bio / Talent Headline (Optional)
          </label>
          <input
            type="text"
            maxLength={120}
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="e.g. Music Video Director & Colorist based in Atlanta"
            className="w-full h-10 rounded-xl border border-slate-200 bg-[#F4F7FC] focus:bg-white px-3.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] transition-colors"
          />
        </div>

        <div>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 mb-1">
            <Globe className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Tag Your Work / Portfolio / Social Media</span>
          </label>
          <input
            type="text"
            maxLength={240}
            value={portfolioSocialInput}
            onChange={(e) => setPortfolioSocialInput(e.target.value)}
            placeholder="e.g. @yourhandle, instagram.com/you, or https://yourportfolio.com"
            className="w-full h-10 rounded-xl border border-slate-200 bg-[#F4F7FC] focus:bg-white px-3.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] transition-colors"
          />
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving || !displayName.trim()}
            className="px-5 py-2.5 min-h-[42px] rounded-xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-45 inline-flex items-center gap-2 whitespace-nowrap transition-transform active:scale-95"
            style={{
              background: 'linear-gradient(145deg, #4B9BF5 0%, #2563EB 60%, #1D4ED8 100%)',
              boxShadow:
                '0 10px 22px rgba(37, 99, 235, 0.34), inset 0 1.5px 2px rgba(255, 255, 255, 0.45)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>{saving ? 'Saving...' : profile ? 'Save Changes' : 'Create Profile'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
