/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  MapPin,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  POPULAR_TALENT_CITIES,
  ProfileSocialLinks,
  TALENT_CATEGORIES,
} from '../types';
import { sanitizeHandle } from '../services/community';
import { ToyTone } from './ToyIconPlate';
import {
  resolveDisplayAge,
  sanitizeAgeInput,
  setProfileAge,
} from '../utils/profileAgeStorage';

interface ProfileQuickOnboardingProps {
  profile: ListenerProfile | null;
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
    preferredSplitPct?: number;
    socialLinks?: ProfileSocialLinks;
  }) => Promise<void>;
  onAgePendingSave: (age: string) => void;
  onDone: (goToVipSocial?: boolean) => void;
  onSkip: () => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
  embeddedInSocial?: boolean;
}

const STEP_META = [
  {
    step: 1,
    title: 'Your Name & Handle',
    explain: 'How people recognize you across WClub Social, Group Chat, and Leaderboards.',
  },
  {
    step: 2,
    title: 'Quick About You',
    explain: 'Add your city, age, and a short 1-line bio so members know who they are connecting with.',
  },
  {
    step: 3,
    title: 'Your Talents',
    explain: 'Pick what you do best so brands and creators can find you in Talent & Deals.',
  },
] as const;

const FEATURED_TALENTS = TALENT_CATEGORIES.slice(0, 12);
const FEATURED_CITIES = POPULAR_TALENT_CITIES.slice(0, 8);

function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileQuickOnboarding({
  profile,
  onSaveProfile,
  onAgePendingSave,
  onDone,
  onSkip,
  onTriggerHaptic,
  onShowToast,
  embeddedInSocial = false,
}: ProfileQuickOnboardingProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [handle, setHandle] = useState(
    profile?.handle ? profile.handle.replace(/^@/, '') : ''
  );
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(Boolean(profile?.handle));
  const [avatarDataUrl, setAvatarDataUrl] = useState(profile?.avatarDataUrl || '');
  const [city, setCity] = useState(profile?.city || '');
  const [age, setAge] = useState(resolveDisplayAge(profile));
  const [bio, setBio] = useState(profile?.tagline || '');
  const [primaryTalent, setPrimaryTalent] = useState(profile?.primaryTalent || '');
  const [secondaryTalent, setSecondaryTalent] = useState(profile?.secondaryTalent || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeStepMeta = STEP_META[step - 1];

  const handleNameChange = (value: string) => {
    setDisplayName(value);
    setErrorMsg(null);
    if (!handleManuallyEdited) {
      const suggested = sanitizeHandle(value).replace(/^@/, '');
      setHandle(suggested);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarImage(file);
      setAvatarDataUrl(compressed);
      onTriggerHaptic(8);
    } catch {
      setErrorMsg('Could not load that image. Try a JPG or PNG.');
    } finally {
      e.target.value = '';
    }
  };

  const handleNext = () => {
    if (step === 1 && !displayName.trim()) {
      setErrorMsg('Enter your name to continue.');
      return;
    }
    setErrorMsg(null);
    onTriggerHaptic(6);
    if (step === 1) setStep(2);
    else if (step === 2) setStep(3);
  };

  const handleSubmit = async (goToVipSocial: boolean) => {
    const cleanName = displayName.trim();
    if (!cleanName) {
      setStep(1);
      setErrorMsg('Enter your name to save your profile.');
      return;
    }
    const cleanHandle = sanitizeHandle(handle.trim() || cleanName);
    const cleanedAge = sanitizeAgeInput(age);

    setSaving(true);
    setErrorMsg(null);
    try {
      if (profile?.profileId) {
        setProfileAge(profile.profileId, cleanedAge);
      } else if (cleanedAge) {
        onAgePendingSave(cleanedAge);
      }

      await onSaveProfile({
        displayName: cleanName,
        handle: cleanHandle,
        avatarTone: profile?.avatarTone || 'teal',
        avatarDataUrl: avatarDataUrl || undefined,
        tagline: bio.trim(),
        city: city.trim(),
        socialHandle: profile?.socialHandle || cleanHandle,
        talentHeadline: profile?.talentHeadline || primaryTalent || '',
        primaryTalent: primaryTalent.trim() || undefined,
        secondaryTalent: secondaryTalent.trim() || undefined,
        availableForHire: profile?.availableForHire ?? Boolean(primaryTalent.trim()),
        socialLinks: profile?.socialLinks,
      });

      onTriggerHaptic([10, 20]);
      onShowToast?.(
        'Profile Ready',
        goToVipSocial
          ? 'Welcome to WClub Social — your card is live.'
          : 'Your profile is saved and live across WClub Social.'
      );
      onDone(goToVipSocial);
    } catch {
      setErrorMsg('Could not save right now. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Quick Profile Setup"
      className="rounded-[24px] bg-white border border-slate-200/90 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.14)] overflow-hidden"
    >
      {/* Top Progress Header */}
      <div className="px-4 sm:px-5 pt-4 pb-3 bg-gradient-to-r from-[#0F172A] via-[#132238] to-[#0F2C33] text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold tracking-wide text-teal-300">
              Easy Profile Setup · Step {step} of 3
            </div>
            <h3
              className="text-base sm:text-lg font-bold leading-snug text-white mt-0.5"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {activeStepMeta.title}
            </h3>
            <p className="text-xs text-white/75 mt-1 leading-relaxed">
              {activeStepMeta.explain}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(5);
              onSkip();
            }}
            aria-label="Skip quick setup"
            className="h-8 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white/85 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
          >
            <span>{profile ? 'Close' : 'Skip'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3-Step Visual Progress Bar */}
        <div className="grid grid-cols-3 gap-1.5 mt-3.5">
          {[1, 2, 3].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (idx <= step || displayName.trim()) {
                  setStep(idx as 1 | 2 | 3);
                  setErrorMsg(null);
                  onTriggerHaptic(5);
                }
              }}
              aria-label={`Go to step ${idx}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer border-0 ${
                idx <= step ? 'bg-teal-400' : 'bg-white/20 hover:bg-white/30'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Step Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {step === 1 && (
          <div className="space-y-3.5 animate-fadeIn">
            {/* Avatar Picker Row */}
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 hover:border-teal-500 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer transition-colors group"
                aria-label="Upload profile photo"
              >
                {avatarDataUrl ? (
                  <img
                    src={avatarDataUrl}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-6 h-6 text-slate-400 group-hover:text-teal-600 transition-colors" />
                )}
                <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-[#0F172A] text-white flex items-center justify-center shadow">
                  <Camera className="w-3 h-3" />
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                className="hidden"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900">
                  Profile Photo <span className="font-normal text-slate-400">(optional)</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  Tap the icon to upload a photo, or leave it blank and add one anytime.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">Display Name *</span>
                <input
                  type="text"
                  maxLength={32}
                  value={displayName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Jordan Biggs"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">@Handle</span>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    @
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    value={handle}
                    onChange={(e) => {
                      setHandleManuallyEdited(true);
                      setHandle(e.target.value.replace(/^@+/, '').replace(/\s+/g, ''));
                    }}
                    placeholder="yourhandle"
                    className="w-full h-11 pl-8 pr-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3.5 animate-fadeIn">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-teal-600" />
                  <span>City / Location</span>
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Nashville, TN"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">Age</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  value={age}
                  onChange={(e) => setAge(sanitizeAgeInput(e.target.value))}
                  placeholder="e.g. 24"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </label>
            </div>

            {/* Quick City Picks */}
            <div className="flex flex-wrap gap-1.5">
              {FEATURED_CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCity(c);
                    onTriggerHaptic(5);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors border ${
                    city === c
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">Short Bio</span>
              <input
                type="text"
                maxLength={120}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="One line about your vibe, music, or what you're building..."
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3.5 animate-fadeIn">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Primary Talent <span className="font-normal text-slate-400">(tap one)</span>
                </span>
                {primaryTalent && (
                  <span className="text-[11px] font-bold text-teal-700">{primaryTalent}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FEATURED_TALENTS.map((cat) => {
                  const selected = primaryTalent === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setPrimaryTalent(selected ? '' : cat);
                        if (secondaryTalent === cat) setSecondaryTalent('');
                        onTriggerHaptic(5);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors border ${
                        selected
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">
                Secondary Skill <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <select
                value={secondaryTalent}
                onChange={(e) => setSecondaryTalent(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
              >
                <option value="">None / Decide later</option>
                {TALENT_CATEGORIES.filter((c) => c !== primaryTalent).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {errorMsg && (
          <div className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            {errorMsg}
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setStep((prev) => (prev === 3 ? 2 : 1));
                setErrorMsg(null);
                onTriggerHaptic(5);
              }}
              className="h-10 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(5);
                onSkip();
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer bg-transparent border-0 px-1 py-2"
            >
              Edit full card instead
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              className="h-10 px-5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit(false)}
                className="h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Profile'}</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit(true)}
                className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {saving
                    ? 'Saving...'
                    : embeddedInSocial
                    ? 'Save & Go to Feed'
                    : 'Save & Open WClub Social'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
