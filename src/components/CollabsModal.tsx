/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Copy,
  Monitor,
  Clapperboard,
  Sparkles,
  MapPin,
  Clock,
  Wand2,
} from 'lucide-react';
import { ToyIconPlate } from './ToyIconPlate';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';

interface CollabsModalProps {
  collabForm: {
    name: string;
    email: string;
    company: string;
    projectType: string;
    budget: string;
    message: string;
  };
  setCollabForm: React.Dispatch<
    React.SetStateAction<{
      name: string;
      email: string;
      company: string;
      projectType: string;
      budget: string;
      message: string;
    }>
  >;
  collabSubmitted: boolean;
  setCollabSubmitted: React.Dispatch<React.SetStateAction<boolean>>;
  submittingCollab: boolean;
  onSubmitCollab: (e: React.FormEvent) => void;
  onCopyEmail: (e?: React.MouseEvent) => void;
  initialTab?: StudioTab;
  hideModeSwitcher?: boolean;
  hideBillboardTab?: boolean;
}

export type StudioTab = 'billboard' | 'commercial' | 'collab';

const COMMERCIAL_LENGTHS = ['15s Vertical Reel', '30s Broadcast Spot', '60s Brand Film'] as const;

export function CollabsModal({
  collabForm,
  setCollabForm,
  collabSubmitted,
  setCollabSubmitted,
  submittingCollab,
  onSubmitCollab,
  onCopyEmail,
  initialTab = 'billboard',
  hideModeSwitcher = false,
  hideBillboardTab = false,
}: CollabsModalProps) {
  const [studioTab, setStudioTab] = useState<StudioTab>(initialTab);

  useEffect(() => {
    setStudioTab(initialTab);
  }, [initialTab]);

  // Interactive Billboard & Commercial Builder State (Client chooses their own billboard location)
  const [billboardLocation, setBillboardLocation] = useState('');
  const [billboardFormat, setBillboardFormat] = useState('');
  const [billboardBudgetRun, setBillboardBudgetRun] = useState('');
  const [billboardHeadline, setBillboardHeadline] = useState('YOUR BRAND × MRBIGGS717O');
  const [billboardTagline, setBillboardTagline] = useState('STREAM THE CATALOG · THEWCLUBBIGGS®');
  const [billboardPalette, setBillboardPalette] = useState<'gold' | 'teal' | 'orange'>('gold');
  const [commercialLength, setCommercialLength] = useState<(typeof COMMERCIAL_LENGTHS)[number]>('30s Broadcast Spot');
  const [commercialVoiceover, setCommercialVoiceover] = useState(
    'Custom mrbiggs717o beat + 3D vinyl hero cameo + TikTok/IG cutdowns'
  );
  const [appliedToast, setAppliedToast] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<CrumpleReceiptData | null>(null);

  const displayBillboardLocation =
    billboardLocation.trim() || 'Your Chosen Billboard Location';
  const displayBillboardFormat =
    billboardFormat.trim() || 'Digital LED / Custom Format';

  const paletteClasses =
    billboardPalette === 'teal'
      ? 'from-[#072B2A] via-[#0B1D2C] to-[#120F0C] border-[#35C8C2]/60 text-[#35C8C2]'
      : billboardPalette === 'orange'
      ? 'from-[#3A1606] via-[#1C0E08] to-[#120F0C] border-[#FF9C59]/60 text-[#FF9C59]'
      : 'from-[#2D1D0D] via-[#18120B] to-[#0B1D2C] border-[#D4AF37]/65 text-[#F3E5AB]';

  const handleLoadBriefIntoForm = () => {
    if (studioTab === 'billboard') {
      const locationText = billboardLocation.trim() || 'TBD (Client will specify exact location)';
      const formatText = billboardFormat.trim() || 'Digital LED / Standard Billboard';
      const runText = billboardBudgetRun.trim() || 'Open / Negotiable';
      setCollabForm((prev) => ({
        ...prev,
        projectType: 'Digital Billboard Placement',
        message: `[BILLBOARD SPEC] Client-Chosen Location: ${locationText}\nBoard Format / Size: ${formatText}\nRun Length / Budget: ${runText}\nHeadline: "${billboardHeadline}"\nSubline: "${billboardTagline}"\nColor Direction: ${billboardPalette.toUpperCase()}\nPlease confirm creative specs and licensing.`,
      }));
    } else if (studioTab === 'commercial') {
      setCollabForm((prev) => ({
        ...prev,
        projectType: 'Custom Commercial Production',
        message: `[COMMERCIAL SPEC] Format: ${commercialLength}\nHook / Concept: "${billboardHeadline}"\nDeliverables: ${commercialVoiceover}\nLooking to produce an official mrbiggs717o commercial spot & social campaign.`,
      }));
    } else {
      setCollabForm((prev) => ({
        ...prev,
        projectType: 'Brand Collab',
      }));
    }
    setAppliedToast(true);
    setTimeout(() => setAppliedToast(false), 2200);
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#FF9C59] font-bold">
          {hideBillboardTab
            ? 'Brand Collabs · Commercials Studio'
            : 'Billboards · Commercials · Brand Collabs Studio'}
        </span>
        <h2
          className="text-2xl sm:text-3xl font-medium mt-1 mb-2"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {hideBillboardTab
            ? 'Brand Collabs & Custom Commercials'
            : 'Build Billboards, Make Your Own Commercial & Collab'}
        </h2>
        <p className="text-white/75 text-xs sm:text-sm leading-relaxed">
          {hideBillboardTab
            ? 'Pitch capsule drops, sync licensing, music partnerships, or a custom commercial spot featuring Thewclubbiggs® / mrbiggs717o.'
            : 'Preview a custom digital billboard or commercial spot featuring Thewclubbiggs® / mrbiggs717o, then send your production brief directly to our creative studio.'}
        </p>
      </div>

      {/* Studio Mode Switcher */}
      {!hideModeSwitcher && (
      <div className="flex flex-wrap items-center gap-2">
        {!hideBillboardTab && (
          <button
            type="button"
            onClick={() => setStudioTab('billboard')}
            className={`toy-btn pl-2 pr-3.5 py-2 min-h-[40px] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
              studioTab === 'billboard' ? 'toy-orange' : 'toy-tan'
            }`}
          >
            <ToyIconPlate tone="black" size="xs">
              <Monitor className="w-3 h-3 text-[#FF9C59]" strokeWidth={2.4} />
            </ToyIconPlate>
            <span>Digital Billboards</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setStudioTab('commercial')}
          className={`toy-btn pl-2 pr-3.5 py-2 min-h-[40px] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            studioTab === 'commercial' ? 'toy-teal' : 'toy-tan'
          }`}
        >
          <ToyIconPlate tone="black" size="xs">
            <Clapperboard className="w-3 h-3 text-[#35C8C2]" strokeWidth={2.4} />
          </ToyIconPlate>
          <span>Make Your Own Commercial</span>
        </button>

        <button
          type="button"
          onClick={() => setStudioTab('collab')}
          className={`toy-btn pl-2 pr-3.5 py-2 min-h-[40px] rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
            studioTab === 'collab' ? 'toy-copper' : 'toy-tan'
          }`}
        >
          <ToyIconPlate tone="black" size="xs">
            <Briefcase className="w-3 h-3 text-[#F3E4CD]" strokeWidth={2.4} />
          </ToyIconPlate>
          <span>Brand &amp; Music Collabs</span>
        </button>
      </div>
      )}

      {/* Interactive Live Mockup Canvas for Billboards & Commercials */}
      {(studioTab === 'billboard' || studioTab === 'commercial') && (
        <div className="rounded-2xl border border-white/15 bg-black/65 p-4 space-y-4">
          {/* Live Visual Preview Frame */}
          <div
            className={`relative rounded-2xl border-2 bg-gradient-to-br ${paletteClasses} p-5 sm:p-6 overflow-hidden shadow-2xl`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-white/75 mb-3">
              <span className="inline-flex items-center gap-1.5">
                {studioTab === 'billboard' ? (
                  <>
                    <MapPin className="w-3 h-3 text-[#FF9C59]" />
                    <span>{displayBillboardLocation} · {displayBillboardFormat}</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3 text-[#35C8C2]" />
                    <span>Commercial Storyboard · {commercialLength}</span>
                  </>
                )}
              </span>
              <span className="font-bold text-white/90 tabular-nums">
                {studioTab === 'billboard'
                  ? billboardBudgetRun.trim() || 'Client-Chosen Location'
                  : '4K Master + Social Cuts'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-white/25 bg-black shrink-0 shadow-lg">
                <img
                  src="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg"
                  alt="Thewclubbiggs Billboard Visual"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-white/65">
                  THEWCLUBBIGGS® STUDIO PREVIEW
                </div>
                <div
                  className="text-xl sm:text-2xl font-bold text-white leading-tight break-words"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {billboardHeadline || 'YOUR BRAND × MRBIGGS717O'}
                </div>
                <div className="text-xs text-white/80 leading-snug break-words">
                  {studioTab === 'billboard' ? billboardTagline : commercialVoiceover}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Builder Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {studioTab === 'billboard' ? (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1">
                    Where Do You Want the Billboard? (Your Location) *
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={billboardLocation}
                    onChange={(e) => setBillboardLocation(e.target.value)}
                    placeholder="City, highway, intersection, venue, or country..."
                    className="w-full bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF9C59]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1">
                    Billboard Type / Size (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={billboardFormat}
                    onChange={(e) => setBillboardFormat(e.target.value)}
                    placeholder="e.g. Digital LED, Highway Bulletin, LED Truck..."
                    className="w-full bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF9C59]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1">
                    Target Dates / Run Length (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={billboardBudgetRun}
                    onChange={(e) => setBillboardBudgetRun(e.target.value)}
                    placeholder="Target dates or run length"
                    className="w-full bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF9C59]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1">
                  Commercial Format &amp; Cutdown
                </label>
                <div className="space-y-1.5">
                  {COMMERCIAL_LENGTHS.map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setCommercialLength(len)}
                      className={`w-full px-3 py-2 rounded-xl border text-left text-xs cursor-pointer transition-colors ${
                        commercialLength === len
                          ? 'bg-[#0A6A66]/35 border-[#35C8C2] text-white font-bold'
                          : 'bg-black/50 border-white/15 text-white/75 hover:border-white/30'
                      }`}
                    >
                      {len}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1">
                  {studioTab === 'billboard' ? 'Billboard Headline' : 'Commercial Hook / Title'}
                </label>
                <input
                  type="text"
                  maxLength={70}
                  value={billboardHeadline}
                  onChange={(e) => setBillboardHeadline(e.target.value)}
                  className="w-full bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9C59]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-wider text-white/60 mb-1">
                  {studioTab === 'billboard' ? 'Subline / Callout' : 'Audio, 3D Cameo & Script Idea'}
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={studioTab === 'billboard' ? billboardTagline : commercialVoiceover}
                  onChange={(e) =>
                    studioTab === 'billboard'
                      ? setBillboardTagline(e.target.value)
                      : setCommercialVoiceover(e.target.value)
                  }
                  className="w-full bg-black/75 border border-white/20 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF9C59]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {(['gold', 'orange', 'teal'] as const).map((pal) => (
                    <button
                      key={pal}
                      type="button"
                      onClick={() => setBillboardPalette(pal)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-mono uppercase font-bold cursor-pointer border ${
                        billboardPalette === pal
                          ? 'bg-white text-black border-white'
                          : 'bg-white/10 text-white/75 border-white/20'
                      }`}
                    >
                      {pal}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleLoadBriefIntoForm}
                  className="toy-btn toy-teal pl-2 pr-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Wand2 className="w-3.5 h-3.5 text-white" />
                  <span>{appliedToast ? 'Spec Added to Brief!' : 'Use This Spec Below'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submission Form */}
      {collabSubmitted ? (
        <div className="animate-fadeIn">
          <CrumpleReceipt
            receipt={
              submittedReceipt || {
                receiptNumber: `INV-${Date.now().toString().slice(-6)}`,
                title: 'STUDIO CAMPAIGN INVOICE',
                category: collabForm.projectType || 'Brand & Studio Brief',
                customerName: collabForm.name || 'Studio Client',
                customerEmail: collabForm.email || undefined,
                dateLabel: new Date().toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                }),
                items: [
                  {
                    label: collabForm.projectType || 'Studio Brief',
                    detail: collabForm.company || 'The W Club Biggs Studio',
                    amount: collabForm.budget || 'Quote',
                  },
                ],
                totalLabel: 'INVOICE ESTIMATE',
                totalAmount: collabForm.budget || 'Quote',
                statusLabel: 'Studio Invoice Logged · Desk Notified',
              }
            }
            actionLabel="Submit Another Brief"
            onAction={() => {
              setCollabSubmitted(false);
              setSubmittedReceipt(null);
            }}
          />
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            const rawBudget = collabForm.budget.trim();
            const formattedBudget = rawBudget
              ? /^\d/.test(rawBudget)
                ? `$${rawBudget}`
                : rawBudget
              : 'Open / Quote';
            setSubmittedReceipt({
              receiptNumber: `INV-${Date.now().toString().slice(-6)}`,
              title: 'STUDIO CAMPAIGN INVOICE',
              category: collabForm.projectType || 'Studio Brief',
              customerName: collabForm.name.trim() || 'Studio Client',
              customerEmail: collabForm.email.trim() || undefined,
              dateLabel: new Date().toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
              items: [
                {
                  label: collabForm.projectType || 'Studio Production',
                  detail: collabForm.company.trim() || 'Independent',
                  amount: formattedBudget,
                },
              ],
              totalLabel: 'CAMPAIGN BUDGET',
              totalAmount: formattedBudget,
              statusLabel: 'Studio Invoice Logged · Desk Notified',
              notes: collabForm.message.trim().slice(0, 120) || undefined,
            });
            onSubmitCollab(e);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                Your Name *
              </label>
              <input
                required
                type="text"
                value={collabForm.name}
                onChange={(e) => setCollabForm({ ...collabForm, name: e.target.value })}
                placeholder="e.g. Jordan / Creative Director"
                className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-white"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                Email *
              </label>
              <input
                required
                type="email"
                value={collabForm.email}
                onChange={(e) => setCollabForm({ ...collabForm, email: e.target.value })}
                placeholder="contact@brand.com"
                className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                Brand / Label / Agency
              </label>
              <input
                type="text"
                value={collabForm.company}
                onChange={(e) => setCollabForm({ ...collabForm, company: e.target.value })}
                placeholder="Company or artist name"
                className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-white"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
                Campaign / Project Type
              </label>
              <select
                value={collabForm.projectType}
                onChange={(e) => setCollabForm({ ...collabForm, projectType: e.target.value })}
                className="w-full bg-black border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-white"
              >
                <option value="Digital Billboard Placement">Digital Billboard Placement</option>
                <option value="Custom Commercial Production">Custom Commercial Spot (15s / 30s / 60s)</option>
                <option value="Brand Collab">Streetwear / Fashion Capsule Collab</option>
                <option value="Motion Design (4K/1080p)">Motion Designer Commission (4K 3D)</option>
                <option value="Music Placement">Music / Soundtrack Sync Placement</option>
                <option value="3D Avatar & Media">3D Avatar &amp; Media Licensing</option>
              </select>
            </div>
          </div>

          <div className="rounded-xl bg-black/45 border border-white/12 px-3.5 py-3">
            <label
              htmlFor="studio-budget-line"
              className="block text-[11px] uppercase tracking-wider text-white/65 mb-1"
            >
              Budget
            </label>
            <div className="flex items-end gap-2">
              <span
                aria-hidden="true"
                className="text-base font-bold text-white pb-1.5 select-none"
              >
                $
              </span>
              <input
                id="studio-budget-line"
                type="text"
                maxLength={80}
                value={collabForm.budget}
                onChange={(e) => setCollabForm({ ...collabForm, budget: e.target.value })}
                aria-label="Enter your budget"
                className="w-full bg-transparent border-0 border-b-2 border-dotted border-white/65 focus:border-[#FF9C59] py-1.5 text-base font-semibold text-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-white/60 mb-1">
              Campaign Brief &amp; Timeline *
            </label>
            <textarea
              required
              rows={3}
              value={collabForm.message}
              onChange={(e) => setCollabForm({ ...collabForm, message: e.target.value })}
              placeholder="Share billboard city, commercial script concept, collab deliverables, and target launch date..."
              className="w-full bg-black/60 border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-white resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submittingCollab}
            className="toy-btn toy-orange w-full py-2.5 px-4 min-h-[44px] rounded-full font-bold text-sm cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <ToyIconPlate tone="black" size="sm">
              <Sparkles className="w-3.5 h-3.5 text-[#FF9C59]" strokeWidth={2.4} />
            </ToyIconPlate>
            <span>
              {submittingCollab ? 'Submitting to Studio Desk...' : 'Submit Billboard / Commercial / Collab Brief'}
            </span>
          </button>
        </form>
      )}

      <div className="pt-2 border-t border-white/10 flex flex-wrap justify-between items-center gap-2 text-xs text-white/65">
        <span>Direct Studio Desk: biggs717o@gmail.com</span>
        <button
          type="button"
          onClick={onCopyEmail}
          className="toy-btn toy-tan pl-2 pr-3 py-1 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <ToyIconPlate tone="black" size="xs">
            <Copy className="w-3 h-3 text-[#F3E4CD]" strokeWidth={2.3} />
          </ToyIconPlate>
          <span>Copy Address</span>
        </button>
      </div>
    </div>
  );
}
