/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Camera,
  Check,
  Compass,
  ExternalLink,
  Film,
  Globe,
  Link2,
  MapPin,
  Music,
  Plus,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  ListenerProfile,
  POPULAR_TALENT_CITIES,
  TALENT_CATEGORIES,
  TalentMediaType,
  TalentPortfolioItem,
  TalentSocialPlatform,
} from '../types';
import {
  buildSocialProfileUrl,
  compressPortfolioImageToDataUrl,
  createTalentPortfolioItem,
  isSafeHttpUrl,
  normalizeTalentCategory,
  parseSingleSocialInput,
} from '../services/talent';

interface ProfileTalentPortfolioSectionProps {
  profile: ListenerProfile | null;
  portfolioItems: TalentPortfolioItem[];
  onEditTalentProfile: () => void;
  onOpenMarketplace: () => void;
  onPortfolioCreated?: (item: TalentPortfolioItem) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

const SOCIAL_PLATFORM_LABELS: Record<TalentSocialPlatform, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  website: 'Website',
};

export function ProfileTalentPortfolioSection({
  profile,
  portfolioItems,
  onEditTalentProfile,
  onOpenMarketplace,
  onPortfolioCreated,
  onTriggerHaptic,
}: ProfileTalentPortfolioSectionProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [talentCategory, setTalentCategory] = useState<string>(
    profile?.primaryTalent || ''
  );
  const [city, setCity] = useState(profile?.city || '');
  const [previewImageDataUrl, setPreviewImageDataUrl] = useState('');
  const [socialOrProofInput, setSocialOrProofInput] = useState(
    profile?.socialLinks?.instagram ||
      profile?.socialLinks?.website ||
      profile?.socialHandle ||
      ''
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const myWorks = useMemo(() => {
    if (!profile) return [];
    return portfolioItems.filter((item) => item.profileId === profile.profileId);
  }, [portfolioItems, profile]);

  const socialEntries = useMemo(() => {
    const links = profile?.socialLinks || {};
    const rows: { key: TalentSocialPlatform; label: string; handle: string; url: string }[] = [];
    const addRow = (key: TalentSocialPlatform, raw?: string) => {
      const val = (raw || '').trim();
      if (!val) return;
      const url = buildSocialProfileUrl(key, val);
      if (!url) return;
      rows.push({
        key,
        label: SOCIAL_PLATFORM_LABELS[key],
        handle: key === 'website' ? val.replace(/^https?:\/\//i, '').slice(0, 32) : val,
        url,
      });
    };
    addRow('instagram', links.instagram || profile?.socialHandle);
    addRow('tiktok', links.tiktok);
    addRow('x', links.x);
    addRow('youtube', links.youtube);
    addRow('website', links.website);
    return rows;
  }, [profile]);

  const openComposer = () => {
    if (!profile) {
      onEditTalentProfile();
      return;
    }
    setTalentCategory(profile.primaryTalent || '');
    setCity(profile.city || '');
    setSocialOrProofInput(
      profile.socialLinks?.instagram ||
        profile.socialLinks?.tiktok ||
        profile.socialLinks?.website ||
        profile.socialHandle ||
        ''
    );
    setUploadError(null);
    setComposerOpen(true);
    onTriggerHaptic(8);
  };

  const handleWorkPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Select a JPG, PNG, or WebP image for your work sample.');
      return;
    }
    setUploadError(null);
    try {
      const compressed = await compressPortfolioImageToDataUrl(file);
      setPreviewImageDataUrl(compressed);
      onTriggerHaptic(8);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handlePublishWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || submitting) return;
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanCity = city.trim();
    const cleanTalent = normalizeTalentCategory(talentCategory);
    const parsedTag = parseSingleSocialInput(socialOrProofInput);
    if (cleanTitle.length < 2 || cleanDesc.length < 2 || !cleanCity || !cleanTalent || !parsedTag.handle) {
      setUploadError('Please fill in title, talent, city, work description, and your social or portfolio link.');
      return;
    }
    setSubmitting(true);
    setUploadError(null);
    try {
      const inferredMediaType: TalentMediaType = previewImageDataUrl
        ? 'photo'
        : parsedTag.platform === 'youtube' || parsedTag.platform === 'tiktok'
        ? 'video_link'
        : parsedTag.platform === 'soundcloud'
        ? 'audio_link'
        : 'project_link';
      const created = await createTalentPortfolioItem({
        profileId: profile.profileId,
        creatorName: profile.displayName,
        creatorHandle: profile.handle,
        avatarTone: profile.avatarTone,
        avatarDataUrl: profile.avatarDataUrl,
        city: cleanCity,
        talentCategory: cleanTalent,
        title: cleanTitle,
        description: cleanDesc,
        mediaType: inferredMediaType,
        previewImageDataUrl: previewImageDataUrl || undefined,
        proofUrl: parsedTag.proofUrl || undefined,
        socialPlatform: parsedTag.platform,
        socialHandle: parsedTag.handle,
        socialUrl: parsedTag.socialUrl || undefined,
        availableForHire: true,
      });
      setTitle('');
      setDescription('');
      setPreviewImageDataUrl('');
      setComposerOpen(false);
      onPortfolioCreated?.(created);
      onTriggerHaptic([8, 18, 10]);
    } catch {
      setUploadError('Could not publish portfolio proof. Check your link and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasTalentSetup = Boolean(
    profile?.primaryTalent ||
      profile?.secondaryTalent ||
      profile?.talentHeadline ||
      myWorks.length > 0
  );

  return (
    <section
      aria-label="Talent & Portfolio Proof"
      className="rounded-[26px] bg-white border border-[#DCE8FC] p-4 sm:p-5 shadow-[0_14px_34px_-14px_rgba(29,78,216,0.12)] space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] leading-tight"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Talent &amp; Portfolio Showcase
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            {hasTalentSetup
              ? [
                  profile?.primaryTalent || null,
                  profile?.secondaryTalent || null,
                  profile?.city || 'Add your city',
                ]
                  .filter(Boolean)
                  .join(' · ')
              : 'Add your primary & secondary talent, showcase work proof, and tag your socials to get discovered by city.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(8);
              onOpenMarketplace();
            }}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-[#F4F8FF] hover:bg-[#E8F1FF] border border-[#DCE8FC] text-[#1D4ED8] text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>Talent Market</span>
          </button>

          <button
            type="button"
            onClick={openComposer}
            className="px-3.5 py-2 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{profile ? 'Add Work Proof' : 'Set Up Talent'}</span>
          </button>
        </div>
      </div>

      {/* Talent Summary Metadata (Unboxed Editorial Hierarchy) */}
      {profile && (hasTalentSetup || socialEntries.length > 0) && (
        <div className="pt-3 border-t border-slate-100 space-y-2.5">
          {(profile.tagline || profile.talentHeadline) && (
            <p className="text-sm font-bold text-[#0F172A] leading-snug">
              {profile.tagline || profile.talentHeadline}
            </p>
          )}

          {(profile.primaryTalent || profile.secondaryTalent) && (
            <div className="text-xs text-slate-600 font-medium leading-relaxed">
              {profile.primaryTalent && (
                <>
                  <span className="font-bold text-slate-900">Primary Talent: </span>
                  <span>{profile.primaryTalent}</span>
                </>
              )}
              {profile.primaryTalent && profile.secondaryTalent && (
                <span className="mx-2 text-slate-300">·</span>
              )}
              {profile.secondaryTalent && (
                <>
                  <span className="font-bold text-slate-900">Secondary Talent: </span>
                  <span>{profile.secondaryTalent}</span>
                </>
              )}
            </div>
          )}

          {socialEntries.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5">
              {socialEntries.map((entry) => (
                <a
                  key={entry.key}
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] underline-offset-4 hover:underline"
                >
                  <span>{entry.label}:</span>
                  <span className="font-mono font-semibold text-slate-700">{entry.handle}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Inline Add Portfolio Work Proof Card (Direct-on-card typing, zero heavy boxes) */}
      {composerOpen && profile && (
        <form
          onSubmit={handlePublishWork}
          className="rounded-2xl bg-[#F8FAFF] border border-[#DCE8FC] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <input
                required
                type="text"
                maxLength={90}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Type project / work title..."
                aria-label="Work or project title"
                className="w-full bg-transparent border-0 border-b border-slate-200 focus:border-[#2563EB] focus:outline-none pb-1 text-base font-extrabold text-[#0F172A] placeholder:text-slate-400"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Appears on your profile and live in the Talent Market.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Close work composer"
              className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            <div>
              <div className="text-[11px] font-semibold text-slate-400">Talent *</div>
              <input
                required
                type="text"
                list="work-talent-suggestions-list"
                maxLength={50}
                value={talentCategory}
                onChange={(e) => setTalentCategory(e.target.value)}
                placeholder="e.g. Producer, Videographer, Photographer"
                aria-label="Talent"
                className="w-full bg-transparent border-0 border-b border-slate-200 focus:border-[#2563EB] focus:outline-none py-1 text-xs font-bold text-[#0F172A] placeholder:text-slate-400 placeholder:font-medium"
              />
              <datalist id="work-talent-suggestions-list">
                {Array.from(
                  new Set(
                    [
                      profile.primaryTalent,
                      profile.secondaryTalent,
                      ...TALENT_CATEGORIES,
                    ].filter(Boolean) as string[]
                  )
                ).map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-400">City / Market *</div>
              <input
                required
                type="text"
                list="popular-talent-cities-list"
                maxLength={60}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Atlanta, GA"
                aria-label="City or Market"
                className="w-full bg-transparent border-0 border-b border-slate-200 focus:border-[#2563EB] focus:outline-none py-1 text-xs font-bold text-[#0F172A] placeholder:text-slate-400 placeholder:font-medium"
              />
              <datalist id="popular-talent-cities-list">
                {POPULAR_TALENT_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-slate-400">Work Breakdown / Credits *</div>
            <textarea
              required
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you shot, produced, designed, or styled and your exact role..."
              aria-label="Work Breakdown or Credits"
              className="w-full bg-transparent border-0 border-b border-slate-200 focus:border-[#2563EB] focus:outline-none py-1 text-xs font-medium text-slate-800 placeholder:text-slate-400 resize-none"
            />
          </div>

          {/* Single Tag Your Work / Portfolio / Social Input + Optional Cover Photo */}
          <div className="space-y-3">
            <div>
              <div className="text-[11px] font-semibold text-slate-400">
                Tag Your Work / Portfolio / Social Media *
              </div>
              <input
                required
                type="text"
                maxLength={240}
                value={socialOrProofInput}
                onChange={(e) => setSocialOrProofInput(e.target.value)}
                placeholder="Type @handle or paste IG, TikTok, YouTube, SoundCloud, or website link"
                aria-label="Tag Your Work, Portfolio, or Social Media"
                className="w-full bg-transparent border-0 border-b border-slate-200 focus:border-[#2563EB] focus:outline-none py-1 text-xs font-mono font-medium text-slate-900 placeholder:text-slate-400 placeholder:font-sans"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleWorkPhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-9 px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{previewImageDataUrl ? 'Change Photo' : 'Upload Photo (Optional)'}</span>
              </button>
              {previewImageDataUrl && (
                <button
                  type="button"
                  onClick={() => setPreviewImageDataUrl('')}
                  className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>

            {previewImageDataUrl && (
              <div className="w-full max-w-[200px] aspect-[4/3] rounded-xl overflow-hidden border border-slate-200">
                <img
                  src={previewImageDataUrl}
                  alt="Portfolio work sample preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 min-h-[40px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{submitting ? 'Publishing...' : 'Publish Work Proof'}</span>
            </button>
          </div>

          {uploadError && (
            <p className="text-xs font-semibold text-rose-600">{uploadError}</p>
          )}
        </form>
      )}

      {/* User's Published Portfolio Proof Grid */}
      {myWorks.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {myWorks.map((work) => {
            const safeProof = isSafeHttpUrl(work.proofUrl) ? work.proofUrl : '';
            const safeSocial = isSafeHttpUrl(work.socialUrl) ? work.socialUrl : '';
            return (
              <article
                key={work.itemId}
                className="rounded-2xl overflow-hidden bg-[#F8FAFF] border border-slate-200/80 flex flex-col"
              >
                {work.previewImageDataUrl ? (
                  <div className="w-full aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img
                      src={work.previewImageDataUrl}
                      alt={work.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-full aspect-[16/8] bg-gradient-to-br from-[#EFF6FF] to-[#E2E8F0] px-4 py-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1E3A8A]">
                      {work.talentCategory}
                    </span>
                    {work.mediaType === 'video_link' ? (
                      <Film className="w-5 h-5 text-[#2563EB]" />
                    ) : work.mediaType === 'audio_link' ? (
                      <Music className="w-5 h-5 text-[#2563EB]" />
                    ) : (
                      <Briefcase className="w-5 h-5 text-[#2563EB]" />
                    )}
                  </div>
                )}

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-[#0F172A] leading-snug">
                      {work.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-semibold mt-0.5 tabular-nums">
                      {work.talentCategory} · {work.city} · {work.endorsements} vouches
                    </p>
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">
                      {work.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-[11px]">
                    {safeSocial ? (
                      <a
                        href={safeSocial}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                      >
                        <Globe className="w-3 h-3" />
                        <span>{work.socialHandle}</span>
                      </a>
                    ) : (
                      <span className="font-mono font-semibold text-slate-600">
                        {work.socialHandle}
                      </span>
                    )}

                    <div className="flex items-center gap-2.5">
                      {safeProof && (
                        <a
                          href={safeProof}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-slate-800 hover:text-[#2563EB] inline-flex items-center gap-1"
                        >
                          <Link2 className="w-3 h-3" />
                          <span>View Proof</span>
                        </a>
                      )}
                      <span className="inline-flex items-center gap-1 text-slate-500 font-semibold tabular-nums">
                        <ThumbsUp className="w-3 h-3" />
                        {work.endorsements}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#F8FAFF] border border-dashed border-[#BFD7FC] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0F172A]">
              No portfolio work proof published yet
            </p>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              Upload a photo, beat, reel, or project link with your tagged social handle so bookers in your city can verify your work.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {profile && !profile.primaryTalent && (
              <button
                type="button"
                onClick={onEditTalentProfile}
                className="px-3 py-2 min-h-[38px] rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Edit Talent &amp; Socials
              </button>
            )}
            <button
              type="button"
              onClick={openComposer}
              className="px-3.5 py-2 min-h-[38px] rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Post First Work</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
