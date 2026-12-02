/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Edit3,
  MapPin,
  Share2,
  Shirt,
  Sparkles,
} from 'lucide-react';
import type { ListenerProfile } from '../types';
import { shareFeatureLink } from '../utils/shareFeature';

export interface ProfileQuickFactsData {
  baseCity: string;
  turnaround: string;
  heightAndSizing: string;
  availability: string;
  startingRate: string;
  specialties: string;
}

function quickFactsKey(profileId: string): string {
  return `wclub_quick_facts_v1_${profileId}`;
}

export function loadProfileQuickFacts(profile: ListenerProfile): ProfileQuickFactsData {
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

interface ProfileQuickFactsCardProps {
  targetProfile: ListenerProfile;
  isOwner?: boolean;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  onShowToast?: (title: string, subtitle?: string) => void;
}

export const ProfileQuickFactsCard: React.FC<ProfileQuickFactsCardProps> = ({
  targetProfile,
  isOwner = false,
  onTriggerHaptic,
  onShowToast,
}) => {
  const [facts, setFacts] = useState<ProfileQuickFactsData>(() =>
    loadProfileQuickFacts(targetProfile)
  );
  const [editingFacts, setEditingFacts] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setFacts(loadProfileQuickFacts(targetProfile));
    setEditingFacts(false);
  }, [targetProfile.profileId]);

  const handleSaveFacts = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(quickFactsKey(targetProfile.profileId), JSON.stringify(facts));
    } catch {
      // Ignore storage quota errors
    }
    setEditingFacts(false);
    onTriggerHaptic(8);
    onShowToast?.('Quick Facts Updated', 'Your live social profile quick facts are saved.');
  };

  const handleShare = async () => {
    onTriggerHaptic(6);
    const res = await shareFeatureLink({
      feature: 'quick-facts',
      id: targetProfile.profileId,
      title: `${targetProfile.displayName} Quick Facts · Thewclubbiggs®`,
      text: `${targetProfile.displayName} (${targetProfile.handle}) · ${facts.baseCity} · ${facts.specialties} · ${facts.startingRate}`,
    });
    if (res.status !== 'failed') {
      setCopiedShare(true);
      onShowToast?.('Share Link Ready', `${targetProfile.displayName} Quick Facts`);
      window.setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  return (
    <section className="rounded-[20px] bg-white border border-slate-200/85 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10.5px] font-mono uppercase tracking-[0.14em] font-bold text-[#2563EB]">
            Profile Quick Facts
          </div>
          <h4 className="text-sm font-extrabold text-[#0F172A]">
            At-a-Glance Booking &amp; Profile Specs
          </h4>
        </div>
        <div className="flex items-center gap-1.5">
          {isOwner && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(4);
                setEditingFacts((prev) => !prev);
              }}
              className="h-8 px-2.5 rounded-xl bg-[#EEF3FC] hover:bg-blue-100 text-[#1D4ED8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editingFacts ? 'Cancel' : 'Edit Facts'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleShare()}
            className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedShare ? (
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
  );
};
