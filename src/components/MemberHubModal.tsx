/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Film,
  Lock,
  LogOut,
  Play,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { MemberEnrollment } from '../types';
import {
  clearLocalMemberProfile,
  enrollOfficialMember,
} from '../services/community';
import { CrumpleReceipt, CrumpleReceiptData } from './CrumpleReceipt';

export interface MemberHubModalProps {
  memberProfile: MemberEnrollment | null;
  firebaseUser: FirebaseUser | null;
  freeProfileHandle?: string;
  onMemberEnrolled: (member: MemberEnrollment) => void;
  onMemberSignOut: () => void;
  onSignInWithGoogle: () => Promise<void>;
  onOpenFreeProfile: () => void;
  onOpenVisuals: () => void;
}

const MEMBER_COURSES = [
  {
    id: 'course-indie-blueprint',
    title: 'Independent Artist Rollout Blueprint',
    lessons: '6 Modules · 1h 45m',
    summary: 'How to package singles, 3D web hubs, YT Shorts promo hooks & fan retention without a label.',
    tag: 'Course 01',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'course-vocal-presence',
    title: 'Studio Recording, Cadence & Hooks',
    lessons: '5 Modules · 1h 20m',
    summary: 'Punch-in workflow, melodic rap layering, ad-lib spacing, and mixing reference tracks fast.',
    tag: 'Course 02',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'course-brand-booking',
    title: 'Securing Paid Brand Collabs & Bookings',
    lessons: '4 Modules · 55m',
    summary: 'Pricing consultations, endorsements, commercial spots, paid promo posts & live appearances.',
    tag: 'Course 03',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
];

const MEMBER_MUSIC_VIDEOS = [
  {
    id: 'mv-vault-1',
    title: 'Just Heat — Uncut Official Visual',
    meta: '4K Director Cut · Nashville Night Shoot',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'mv-vault-2',
    title: 'Biggs Studio Performance Session (Full Cut)',
    meta: 'Live One-Take · Unreleased Camera Angle',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'mv-vault-3',
    title: 'Backstage to Main Stage — Visual Reel',
    meta: 'Members Early Access Premiere',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
];

const MEMBER_EXCLUSIVE_IRL = [
  {
    id: 'irl-1',
    title: 'Behind the Scenes · Late Night Studio Lock-In Vlog',
    meta: '24 min · Raw Unedited Studio Footage',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'irl-2',
    title: 'Behind the Scenes · Health & Fitness Training Day + Recovery',
    meta: '18 min · Full Workout, Nutrition & Mindset',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
  {
    id: 'irl-3',
    title: 'Behind the Scenes · Nashville Pop-Up & Meet the Crew',
    meta: '15 min · Members-Only Behind the Scenes',
    url: 'https://www.youtube.com/@Thewclubbiggs',
  },
];

export function MemberHubModal({
  memberProfile,
  firebaseUser,
  freeProfileHandle,
  onMemberEnrolled,
  onMemberSignOut,
  onSignInWithGoogle,
  onOpenFreeProfile,
  onOpenVisuals,
}: MemberHubModalProps) {
  const [activeVaultTab, setActiveVaultTab] = useState<'courses' | 'music_videos' | 'irl_vids'>('courses');
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [email, setEmail] = useState(firebaseUser?.email || '');
  const [handle, setHandle] = useState(freeProfileHandle ? `@${freeProfileHandle}` : '');
  const [tier, setTier] = useState<'All-Access Member' | 'VIP Studio Member'>('All-Access Member');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memberReceipt, setMemberReceipt] = useState<CrumpleReceiptData | null>(null);

  const isMember = Boolean(memberProfile && memberProfile.status === 'active');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim() || !email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter your name and a valid email address to activate membership.');
      return;
    }
    setSubmitting(true);
    try {
      const enrolled = await enrollOfficialMember({
        fullName: fullName.trim(),
        email: email.trim(),
        handle: handle.trim() || fullName.trim().toLowerCase().replace(/[^a-z0-9]+/g, ''),
        tier,
        uid: firebaseUser?.uid,
      });
      onMemberEnrolled(enrolled);
      setMemberReceipt({
        receiptNumber: `MEM-${Date.now().toString().slice(-6)}`,
        category: 'MEMBER PASS INVOICE',
        title: tier,
        customerName: enrolled.fullName,
        customerEmail: enrolled.email,
        dateLabel: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        statusLabel: 'MEMBERSHIP ACTIVE',
        items: [
          {
            label: tier,
            detail: 'Courses · 4K Videos · Exclusive IRL Vids',
            amount: tier === 'VIP Studio Member' ? 'VIP Tier' : 'All-Access',
          },
          {
            label: 'Member Handle',
            detail: `@${enrolled.handle}`,
            amount: 'VERIFIED',
          },
        ],
        totalLabel: 'Pass Status',
        totalAmount: 'UNLOCKED',
        notes: 'Welcome to the Official Member Pass Vault. Click receipt to crumple & toss.',
      });
    } catch {
      setErrorMsg('Could not complete member sign up right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Clear Comparison: Free Profile vs Official Member */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.08] p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-black/45">
                Free Account
              </span>
              <span className="text-[11px] font-bold text-[#34C759]">Free</span>
            </div>
            <h4 className="text-[16px] font-black text-[#111318] mt-1">Free Profile</h4>
            <ul className="mt-2.5 space-y-1.5 text-[12px] text-black/70">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759] shrink-0" />
                <span>Stream music & customize iPod</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759] shrink-0" />
                <span>Build Top 10 & give Report Cards</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759] shrink-0" />
                <span>Community chat & Top 100 leaderboard</span>
              </li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onOpenFreeProfile}
            className="mt-3.5 w-full h-9 rounded-xl bg-white hover:bg-black/5 border border-black/10 text-[12px] font-bold text-[#111318] cursor-pointer transition-colors"
          >
            {freeProfileHandle ? `Open Free Profile (@${freeProfileHandle})` : 'Set Up Free Profile'}
          </button>
        </div>

        <div className="rounded-2xl bg-[#111318] text-white border border-amber-400/40 p-4 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-32 h-32 rounded-full bg-amber-400/20 blur-2xl pointer-events-none" />
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-amber-300">
                <Crown className="w-3.5 h-3.5" />
                <span>Official Membership</span>
              </span>
              {isMember ? (
                <span className="text-[11px] font-extrabold text-[#34C759]">ACTIVE</span>
              ) : (
                <span className="text-[11px] font-bold text-amber-300">All-Access</span>
              )}
            </div>
            <h4 className="text-[16px] font-black mt-1">Member Pass Vault</h4>
            <ul className="mt-2.5 space-y-1.5 text-[12px] text-white/85">
              <li className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Full access to Artist & Creator Courses</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Uncut Official Music Videos & Early Premieres</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Membership to Exclusive Behind-the-Scenes Vids</span>
              </li>
            </ul>
          </div>
          {isMember && memberProfile && (
            <div className="relative z-10 mt-3.5 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12px] font-extrabold text-white truncate">
                  {memberProfile.fullName} (@{memberProfile.handle})
                </div>
                <div className="text-[10.5px] text-amber-300 font-semibold">{memberProfile.tier}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearLocalMemberProfile();
                  onMemberSignOut();
                }}
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer border-0"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Interactive 3D Crumple Receipt after activating Member Pass */}
      {memberReceipt && (
        <CrumpleReceipt
          receipt={memberReceipt}
          actionLabel="Dismiss Receipt"
          onAction={() => setMemberReceipt(null)}
        />
      )}

      {/* Enrollment Form (when not yet an Official Member) */}
      {!isMember && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-black/10 p-4 sm:p-5 space-y-3.5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-[16px] font-black text-[#111318]">
                Member Sign Up
              </h4>
              <p className="text-[12px] text-black/55">
                Separate from Free Profile — unlock Courses, Music Videos & Exclusive IRL Vids instantly.
              </p>
            </div>
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => void onSignInWithGoogle()}
                className="h-9 px-3.5 rounded-xl bg-[#F5F5F7] hover:bg-black/10 border border-black/10 text-[12px] font-bold text-[#111318] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>Autofill with Google</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-black/60 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-black/10 text-[13px] font-medium text-[#111318] focus:outline-none focus:border-[#0071E3]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-black/60 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-black/10 text-[13px] font-medium text-[#111318] focus:outline-none focus:border-[#0071E3]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-black/60 mb-1">Member Handle</label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourhandle"
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-black/10 text-[13px] font-medium text-[#111318] focus:outline-none focus:border-[#0071E3]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-black/60 mb-1">Membership Tier</label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as 'All-Access Member' | 'VIP Studio Member')}
                className="w-full h-10 px-3 rounded-xl bg-[#F8F9FB] border border-black/10 text-[13px] font-semibold text-[#111318] focus:outline-none focus:border-[#0071E3]"
              >
                <option value="All-Access Member">All-Access Member (Courses + Videos + IRL)</option>
                <option value="VIP Studio Member">VIP Studio Member (All-Access + Priority Drops)</option>
              </select>
            </div>
          </div>

          {errorMsg && (
            <div className="text-[12px] font-semibold text-[#D70015] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-[#111318] hover:bg-black disabled:opacity-60 text-white text-[13px] font-extrabold tracking-tight inline-flex items-center justify-center gap-2 cursor-pointer border-0 transition-colors"
          >
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <span>{submitting ? 'Activating Membership...' : 'Complete Member Sign Up & Unlock Vault'}</span>
          </button>
        </form>
      )}

      {/* Member Vault Preview / Unlocked Area */}
      <div className="rounded-2xl bg-[#F8F9FB] border border-black/[0.08] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'courses', label: 'Courses', icon: BookOpen },
                { id: 'music_videos', label: 'Music Videos', icon: Film },
                { id: 'irl_vids', label: 'Exclusive IRL Vids', icon: Video },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeVaultTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveVaultTab(tab.id)}
                  className={`h-8 px-3 rounded-lg text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                    active
                      ? 'bg-[#111318] text-white border-[#111318]'
                      : 'bg-white text-black/70 border-black/10 hover:text-black'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onOpenVisuals}
            className="text-[11.5px] font-bold text-[#0071E3] hover:underline bg-transparent border-0 cursor-pointer"
          >
            Open Photo &amp; Visuals →
          </button>
        </div>

        {/* Courses */}
        {activeVaultTab === 'courses' && (
          <div className="grid grid-cols-1 gap-2.5">
            {MEMBER_COURSES.map((course) => (
              <div
                key={course.id}
                className="p-3.5 rounded-xl bg-white border border-black/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0071E3]">
                      {course.tag}
                    </span>
                    <span className="text-[11px] text-black/45 font-semibold">{course.lessons}</span>
                  </div>
                  <div className="text-[14px] font-extrabold text-[#111318]">{course.title}</div>
                  <p className="text-[12px] text-black/60 leading-snug">{course.summary}</p>
                </div>
                {isMember ? (
                  <a
                    href={course.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 h-9 px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0062C8] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 no-underline"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start Course</span>
                  </a>
                ) : (
                  <span className="shrink-0 h-9 px-3 rounded-xl bg-black/[0.05] text-black/50 text-[11.5px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Members Only</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Music Videos */}
        {activeVaultTab === 'music_videos' && (
          <div className="grid grid-cols-1 gap-2.5">
            {MEMBER_MUSIC_VIDEOS.map((vid) => (
              <div
                key={vid.id}
                className="p-3.5 rounded-xl bg-white border border-black/[0.07] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[13.5px] font-extrabold text-[#111318]">{vid.title}</div>
                  <div className="text-[11.5px] text-black/55 mt-0.5">{vid.meta}</div>
                </div>
                {isMember ? (
                  <a
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 h-9 px-3.5 rounded-xl bg-[#111318] text-white text-[12px] font-bold inline-flex items-center gap-1.5 no-underline"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Watch</span>
                  </a>
                ) : (
                  <span className="shrink-0 h-9 px-3 rounded-xl bg-black/[0.05] text-black/50 text-[11.5px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Members Only</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Exclusive IRL Vids */}
        {activeVaultTab === 'irl_vids' && (
          <div className="grid grid-cols-1 gap-2.5">
            {MEMBER_EXCLUSIVE_IRL.map((vid) => (
              <div
                key={vid.id}
                className="p-3.5 rounded-xl bg-white border border-black/[0.07] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[13.5px] font-extrabold text-[#111318]">{vid.title}</div>
                  <div className="text-[11.5px] text-black/55 mt-0.5">{vid.meta}</div>
                </div>
                {isMember ? (
                  <a
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 h-9 px-3.5 rounded-xl bg-[#111318] text-white text-[12px] font-bold inline-flex items-center gap-1.5 no-underline"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Watch IRL</span>
                  </a>
                ) : (
                  <span className="shrink-0 h-9 px-3 rounded-xl bg-black/[0.05] text-black/50 text-[11.5px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Members Only</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
