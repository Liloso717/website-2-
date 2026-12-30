/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ExternalLink, ImagePlus, Megaphone, Trash2 } from 'lucide-react';
import { VILLA_AD_SPACES, type VillaAd, type VillaAdSpace } from '../room3d/adSpaces';
import {
  cleanAdLink,
  isVillaAdOver,
  putUpVillaAd,
  takeDownVillaAd,
  VILLA_AD_IMAGE_MAX_CHARS,
  watchVillaAds,
} from '../services/villaAds';
import {
  AD_DEFAULT_HOURS,
  AD_DURATION_OPTIONS,
  AD_TAKEOVER_TIER_USD,
  AD_TIERS,
  formatAdHours,
  type AdTierUsd,
} from '../config/advertise';

/** Fits a picture to an ad space, filling it, and small enough to save. Null if it can't be read. */
async function fitArtwork(file: File, space: VillaAdSpace): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = space.width;
    canvas.height = space.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, space.width, space.height);
    const scale = Math.max(space.width / img.width, space.height / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, (space.width - w) / 2, (space.height - h) / 2, w, h);
    for (const quality of [0.86, 0.76, 0.64, 0.5, 0.36]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= VILLA_AD_IMAGE_MAX_CHARS) return data;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const field =
  'w-full min-h-[44px] rounded-xl bg-black/30 border border-white/15 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#F7DF94]';

const AdSpaceCard: React.FC<{ space: VillaAdSpace; ad?: VillaAd }> = ({ space, ad }) => {
  const [open, setOpen] = useState(false);
  const [brandName, setBrandName] = useState('');
  const [tagline, setTagline] = useState('');
  const [link, setLink] = useState('');
  const [tierUsd, setTierUsd] = useState<AdTierUsd>(500);
  const [durationHours, setDurationHours] = useState<number>(AD_DEFAULT_HOURS);
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState('');

  const edit = () => {
    setBrandName(ad?.brandName ?? '');
    setTagline(ad?.tagline ?? '');
    setLink(ad?.websiteUrl ?? '');
    setTierUsd(ad?.tierUsd && AD_TIERS.includes(ad.tierUsd) ? ad.tierUsd : 500);
    setDurationHours(ad?.durationHours && ad.durationHours <= 2 ? ad.durationHours : AD_DEFAULT_HOURS);
    setImage(ad?.imageDataUrl ?? '');
    setProblem('');
    setOpen(true);
  };

  /** Saving is refused until the new database rules are published, so say that rather than fail quietly */
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem('');
    try {
      await work();
      setOpen(false);
      setSure(false);
    } catch (error) {
      setProblem(
        (error as { code?: string })?.code === 'permission-denied'
          ? 'Not allowed yet. Publish the updated Firestore rules, and sign in with the owner account.'
          : 'That didn’t save. Check your connection and try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const websiteUrl = cleanAdLink(link);
    if (link.trim() && !websiteUrl) {
      setProblem('That link doesn’t look right. Try something like yourbrand.com.');
      return;
    }
    const clampedHours = Math.min(2, Math.max(0.5, durationHours));
    const expiresAt = new Date(Date.now() + clampedHours * 60 * 60 * 1000).toISOString().slice(0, 40);
    void run(() =>
      putUpVillaAd({
        spaceId: space.id,
        brandName: brandName.trim(),
        tagline: tagline.trim() || undefined,
        websiteUrl,
        imageDataUrl: image || undefined,
        tierUsd,
        exclusiveTakeover: tierUsd === AD_TAKEOVER_TIER_USD,
        durationHours: clampedHours,
        startsAt: new Date().toISOString().slice(0, 40),
        expiresAt,
      })
    );
  };

  const over = ad ? isVillaAdOver(ad) : false;

  return (
    <div className="rounded-2xl border border-white/12 bg-white/[0.035] p-3.5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">{space.label}</p>
          {ad ? (
            <p className="text-xs text-slate-300 break-words">
              {ad.brandName}
              {ad.tierUsd ? ` · $${ad.tierUsd.toLocaleString()}${ad.exclusiveTakeover ? ' Exclusive Takeover' : ''}` : ''}
              {ad.expiresAt
                ? over
                  ? ' · 2hr window ended, no longer showing'
                  : ` · ${formatAdHours(ad.durationHours ?? 2)} run`
                : ad.endsOn
                  ? over
                    ? ` · ended ${ad.endsOn}, no longer showing`
                    : ` · up until ${ad.endsOn}`
                  : ' · no expiry set — not showing (put it up again to set a 2 hr window)'}
            </p>
          ) : (
            <p className="text-xs text-slate-400">Open. It shows a “Your brand here” ad.</p>
          )}
          {ad?.websiteUrl && /^https?:\/\//i.test(ad.websiteUrl) && (
            <a href={ad.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] text-sky-300 hover:underline break-all">
              <span>{ad.websiteUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          )}
        </div>
        {!open && (
          <div className="flex gap-2">
            <button type="button" onClick={edit} className="min-h-[44px] px-4 rounded-full bg-[#F7DF94] text-[#14110B] text-[13px] font-bold cursor-pointer">
              {ad ? 'Change ad' : 'Put up an ad'}
            </button>
            {ad && (
              <button
                type="button"
                disabled={busy}
                onClick={() => (sure ? void run(() => takeDownVillaAd(space.id)) : setSure(true))}
                className={`min-h-[44px] px-4 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  sure ? 'bg-rose-500 text-white' : 'bg-white/[0.06] text-slate-300 border border-white/10'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{sure ? 'Yes, take it down' : 'Take down'}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {open && (
        <form onSubmit={save} className="space-y-2.5">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-300">Ad Tier ($500 min · $3,000 blocks all competing ads)</span>
            <div className="grid grid-cols-3 gap-1.5">
              {AD_TIERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierUsd(tier)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    tierUsd === tier
                      ? 'bg-[#F7DF94] text-[#14110B] border-[#F7DF94]'
                      : 'bg-black/30 text-slate-200 border-white/15 hover:bg-white/10'
                  }`}
                >
                  {tier === AD_TAKEOVER_TIER_USD ? '$3,000 Takeover' : `$${tier.toLocaleString()}`}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-300">Duration (2 hr max)</span>
            <div className="grid grid-cols-3 gap-1.5">
              {AD_DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.hours}
                  type="button"
                  onClick={() => setDurationHours(opt.hours)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    durationHours === opt.hours
                      ? 'bg-white text-[#14110B] border-white'
                      : 'bg-black/30 text-slate-200 border-white/15 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">Brand name</span>
            <input required maxLength={60} value={brandName} onChange={(e) => setBrandName(e.target.value)} className={field} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">Tagline (optional)</span>
            <input maxLength={110} value={tagline} onChange={(e) => setTagline(e.target.value)} className={field} />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-300">Website (optional)</span>
            <input inputMode="url" maxLength={240} value={link} onChange={(e) => setLink(e.target.value)} placeholder="yourbrand.com" className={field} />
          </label>
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300">
              Artwork (optional). Best size {space.width} × {space.height}.
            </span>
            {image && (
              <img
                src={image}
                alt="How the artwork will be cropped"
                className="rounded-lg border border-white/15 max-h-56 max-w-full"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <label className="min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 text-[13px] font-semibold text-white inline-flex items-center gap-2 cursor-pointer focus-within:border-[#F7DF94]">
                <ImagePlus className="w-4 h-4" />
                <span>{image ? 'Change picture' : 'Add a picture'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setProblem('');
                    void fitArtwork(file, space).then((data) =>
                      data ? setImage(data) : setProblem('That picture couldn’t be used. Try a JPG or PNG.')
                    );
                  }}
                />
              </label>
              {image && (
                <button type="button" onClick={() => setImage('')} className="min-h-[44px] px-4 rounded-xl text-[13px] font-semibold text-slate-300 cursor-pointer">
                  Remove picture
                </button>
              )}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={busy || !brandName.trim()} className="min-h-[44px] px-5 rounded-full bg-[#F7DF94] text-[#14110B] text-[13px] font-bold cursor-pointer disabled:opacity-60">
              {busy ? 'Putting it up...' : 'Put it up'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] px-4 rounded-full text-[13px] font-semibold text-slate-300 cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}
      {problem && (
        <p role="alert" className="text-xs text-rose-300">
          {problem}
        </p>
      )}
    </div>
  );
};

/** Where the owner puts sponsors' ads up on the villa's billboard and signs, and takes them down. */
export const VillaAdSpacesAdmin: React.FC = () => {
  const [ads, setAds] = useState<VillaAd[]>([]);
  useEffect(() => watchVillaAds(setAds), []);

  return (
    <section className="space-y-2.5">
      <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-[#F7DF94] font-semibold flex items-center gap-1.5">
        <Megaphone className="w-3.5 h-3.5" />
        <span>3D Villa Billboard & Signs</span>
      </h3>
      <p className="text-xs text-slate-400">
        Requests land in Bookings. Nothing shows in the villa until you put it up here.
      </p>
      {VILLA_AD_SPACES.map((space) => (
        <AdSpaceCard key={space.id} space={space} ad={ads.find((a) => a.spaceId === space.id)} />
      ))}
    </section>
  );
};
