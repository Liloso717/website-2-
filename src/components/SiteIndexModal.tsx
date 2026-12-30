/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Aperture,
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Disc3,
  Gamepad2,
  Gift,
  Info,
  Mail,
  Map as MapIcon,
  Megaphone,
  Search,
  Shirt,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type { ModalType } from '../types';
import { useModalA11y } from '../utils/useModalA11y';

interface SiteIndexItem {
  id: string;
  title: string;
  section: string;
  description: string;
  keywords: string[];
  targetModal: Exclude<ModalType, null>;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accent: string;
}

const SITE_INDEX_ITEMS: SiteIndexItem[] = [
  {
    id: 'biggs-3d-house',
    title: 'Biggs 3D House & Nashville',
    section: '3D House',
    description:
      'Walk the 2-story house, hit the garage and drive Nashville — man cave TV, museum, showroom & rooftop.',
    keywords: ['house', '3d', 'room', 'villa', 'nashville', 'drive', 'car', 'garage', 'man cave', 'museum', 'home'],
    targetModal: 'room',
    Icon: Building2,
    accent: '#0F766E',
  },
  {
    id: 'advertise',
    title: 'Advertise with Biggs',
    section: 'Ads & Sponsors',
    description:
      'Put your brand in the site sponsor frame, on radio, billboards and promo slots — pricing inside Book Me.',
    keywords: ['advertise', 'advertising', 'ad', 'ads', 'sponsor', 'sponsorship', 'billboard', 'promo', 'brand', 'radio ad'],
    targetModal: 'tour',
    Icon: Megaphone,
    accent: '#D97706',
  },
  {
    id: 'wclub-social',
    title: 'WClub Social',
    section: 'Social & Fits',
    description:
      'Mini social feed for For You drops, Dress-Up Game fits, IRL pics & videos, latest Deals/Collabs, Group Chat, and Member Profiles.',
    keywords: ['social', 'feed', 'for you', 'video', 'pic', 'fit', 'chat', 'irl', 'stories'],
    targetModal: 'media',
    Icon: Camera,
    accent: '#111111',
  },
  {
    id: 'talent-deals',
    title: 'Talent, Deals & UGC Marketplace',
    section: 'Social & Collabs',
    description:
      'One unified hub for creator UGC ad campaigns (CPM bidding, briefs & auto-payouts), open collab deals, social-verified talent by city, and escrow bookings.',
    keywords: ['talent', 'deals', 'collabs', 'marketplace', 'hire', 'creator', 'ugc', 'cpm', 'agentio', 'ads', 'split'],
    targetModal: 'talent',
    Icon: Briefcase,
    accent: '#0D9488',
  },
  {
    id: 'fitcheck-merch',
    title: 'Fitcheck Dress-Up & Merch',
    section: 'Style & Shop',
    description:
      'Style outfits in the Dress-Up Studio, shop official drops, save looks to your Lookbook, and share fits straight to WClub Social.',
    keywords: ['dress up', 'fitcheck', 'merch', 'shop', 'outfit', 'clothing', 'bag', 'style'],
    targetModal: 'shop',
    Icon: Shirt,
    accent: '#D97706',
  },
  {
    id: 'stream-music',
    title: 'Stream Music',
    section: 'Audio & Catalog',
    description:
      'Listen to 100+ official tracks across SoundCloud & Apple Music, rate songs, spin the discovery wheel, and publish your Top 10.',
    keywords: ['music', 'stream', 'songs', 'tracks', 'radio', 'soundcloud', 'apple', 'top 10'],
    targetModal: 'music',
    Icon: Disc3,
    accent: '#EA580C',
  },
  {
    id: 'book-me',
    title: 'Book Me & Services',
    section: 'Bookings',
    description:
      'Quick Booking plus all 28 official services — music features, live shows, brand collabs, ad slots, sponsorships, podcasts & shoots.',
    keywords: ['book', 'booking', 'feature', 'show', 'sponsor', 'ads', 'advertise', 'shoot', 'services'],
    targetModal: 'tour',
    Icon: Calendar,
    accent: '#2563EB',
  },
  {
    id: 'vip-club',
    title: 'The WClub Biggs VIP',
    section: 'Community Hub',
    description:
      'Main VIP hub linking Global Leaderboards, WClub Social (with blended Talent & Deals), and live Site & Music Analytics.',
    keywords: ['vip', 'club', 'leaderboard', 'analytics', 'score', 'rank', 'members'],
    targetModal: 'club',
    Icon: Trophy,
    accent: '#7C3AED',
  },
  {
    id: 'user-profile',
    title: 'User Profile (WClub Social)',
    section: 'Account',
    description:
      'Opens your unified Profile & 3-step onboarding directly inside WClub Social — edit Name, Age, Location, Bio, Talents, Score & posts in one spot.',
    keywords: ['profile', 'bio', 'age', 'location', 'talent', 'score', 'handle', 'account', 'onboarding'],
    targetModal: 'profile',
    Icon: User,
    accent: '#1D4ED8',
  },
  {
    id: 'lookbook',
    title: 'Photo & Visuals Lookbook',
    section: 'Archive',
    description:
      'Browse editorial photography and your saved Fitcheck outfits rendered live on the lookbook runway.',
    keywords: ['lookbook', 'photo', 'visuals', 'gallery', 'pictures'],
    targetModal: 'Lookbook',
    Icon: Aperture,
    accent: '#4F46E5',
  },
  {
    id: 'live-calendar',
    title: 'Live Calendar & Tour Map',
    section: 'Events & Live',
    description:
      'Watch Twitch live streams & recent VODs, check scheduled drops, and explore tour stops on the interactive map.',
    keywords: ['calendar', 'live', 'twitch', 'stream', 'events', 'tour', 'map', 'dates'],
    targetModal: 'calendar',
    Icon: Calendar,
    accent: '#0284C7',
  },
  {
    id: 'games-quests',
    title: 'Games & Quests',
    section: 'Play & Earn',
    description:
      'Play Star Struck and Iron Meridian, plus daily check-ins, trivia, and listener quests to grow your Score.',
    keywords: ['games', 'quests', 'trivia', 'points', 'xp', 'rewards', 'daily', 'star struck', 'iron meridian', 'play'],
    targetModal: 'games',
    Icon: Gamepad2,
    accent: '#059669',
  },
  {
    id: 'loyalty-rewards',
    title: 'Loyalty Rewards Program',
    section: 'Tiers & Perks',
    description:
      'Earn Club Points, level up from Bronze to Platinum Founder, claim daily check-ins, and redeem Virtual W’s, Ad-Free passes & IRL merch vouchers.',
    keywords: ['loyalty', 'rewards', 'points', 'tiers', 'vouchers', 'perks', 'vip', 'discounts'],
    targetModal: 'rewards',
    Icon: Gift,
    accent: '#B45309',
  },
  {
    id: 'artist-bio',
    title: 'Artist Bio & Contact',
    section: 'Info',
    description:
      'Read the full TheWclubbiggs story, press details, and direct official contact channels.',
    keywords: ['bio', 'about', 'contact', 'email', 'press', 'info'],
    targetModal: 'bio',
    Icon: Info,
    accent: '#52525B',
  },
];

interface SiteIndexModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (modal: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

export const SiteIndexModal: React.FC<SiteIndexModalProps> = ({
  open,
  onClose,
  onNavigate,
  onTriggerHaptic,
}) => {
  const [query, setQuery] = useState('');
  const surfaceRef = useModalA11y<HTMLDivElement>(open);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SITE_INDEX_ITEMS;
    return SITE_INDEX_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.includes(q))
    );
  }, [query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="TheWclubbiggs Site Map"
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn"
    >
      <div
        ref={surfaceRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl my-auto rounded-[28px] bg-white text-[#111111] shadow-[0_24px_64px_rgba(0,0,0,0.35)] border border-neutral-200 overflow-hidden focus:outline-none"
      >
        {/* Minimalist Site Map Header */}
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#111111] text-white flex items-center justify-center shrink-0">
              <MapIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                className="text-base sm:text-lg font-extrabold tracking-tight text-[#111111] leading-tight"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Site Map
              </h2>
              <p className="text-xs text-neutral-500 leading-snug">
                Every space on TheWclubbiggs® — tap any row to jump straight in
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(6);
              onClose();
            }}
            aria-label="Close Site Map"
            className="w-11 h-11 rounded-full bg-[#F4F4F6] hover:bg-neutral-200 text-[#111111] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instant Filter */}
        <div className="px-5 pt-3.5 pb-2.5 bg-white">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find anything (e.g. deals, video, dress up, profile, book me, music)..."
              aria-label="Filter site map"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-[#F5F5F7] text-base text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-1 focus:ring-[#111111]"
            />
          </div>
        </div>

        {/* Scannable Directory List */}
        <div className="max-h-[62dvh] overflow-y-auto px-3 pb-4 divide-y divide-neutral-100">
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#111111]">No matching sections</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="min-h-[44px] px-2 text-xs font-bold text-[#111111] underline cursor-pointer bg-transparent border-0"
              >
                Show full map
              </button>
            </div>
          ) : (
            filteredItems.map((item) => {
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(8);
                    onClose();
                    onNavigate(item.targetModal);
                  }}
                  className="w-full px-3 py-3.5 hover:bg-[#F7F7F8] rounded-2xl text-left flex items-start gap-3.5 cursor-pointer transition-colors group"
                >
                  {item.id === 'wclub-social' ? (
                    <span className="w-10 h-10 rounded-2xl bg-[#FAF3E1] border border-[#1E1B18]/20 flex items-center justify-center shrink-0 mt-0.5 p-1">
                      <img
                        src="/assets/aistudio/thewclubbiggs_logo.webp"
                        alt="WClub Social"
                        draggable={false}
                        className="w-full h-full object-contain select-none"
                      />
                    </span>
                  ) : (
                    <span
                      className="w-10 h-10 rounded-2xl text-white flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: item.accent }}
                    >
                      <Icon className="w-4 h-4" strokeWidth={2.2} />
                    </span>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="text-sm font-bold text-[#111111] group-hover:underline">
                        {item.title}
                      </span>
                      <span className="text-[13px] font-semibold text-neutral-400">
                        · {item.section}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 leading-relaxed break-words">
                      {item.description}
                    </p>
                  </div>

                  <ArrowUpRight className="w-4 h-4 text-neutral-400 group-hover:text-[#111111] shrink-0 mt-1 transition-colors" />
                </button>
              );
            })
          )}
        </div>

        {/* Quick Footer Tip */}
        <div className="px-5 py-3 bg-[#F7F7F8] border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-[13px] text-neutral-500">
          <span>
            Tip: Tap <strong className="text-[#111111]">Map</strong> in the header anytime to jump anywhere on the site.
          </span>
          <button
            type="button"
            onClick={() => {
              onTriggerHaptic(6);
              onClose();
              onNavigate('Get in touch');
            }}
            className="font-bold text-[#111111] inline-flex items-center gap-1 hover:underline cursor-pointer bg-transparent border-0 p-0"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Need help? Contact</span>
          </button>
        </div>
      </div>
    </div>
  );
};
