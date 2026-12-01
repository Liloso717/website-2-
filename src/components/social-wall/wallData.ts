import React from 'react';
import {
  Award,
  Crown,
  Flame,
  Heart,
  Sparkles,
} from 'lucide-react';
import {
  ForumCategory,
  GroupChatCategory,
  ModalType,
  ReactionKey,
  SuggestionCategory,
} from '../../types';
import type { ToyTone } from '../ToyIconPlate';

export interface OfficialAnnouncement {
  id: string;
  category: string;
  title: string;
  body: string;
  dateLabel: string;
  ctaLabel?: string;
  ctaModal?: Exclude<ModalType, null>;
  ctaVariant?: 'lg-cyan' | 'lg-sunset' | 'lg-obsidian' | 'lg-emerald';
}

export const OFFICIAL_ANNOUNCEMENTS: OfficialAnnouncement[] = [
  {
    id: 'ann-llc-bookings',
    category: 'Official Business',
    title: 'The W Club Biggs LLC — Bookings, Features & Billboards Open',
    body: 'Official inquiries for music features, talk shows/podcasts, actor roles, walk throughs, commercials, and billboards are open through The W Club Biggs LLC (Nashville, TN). Use Book Me or email biggs717o@gmail.com.',
    dateLabel: 'Pinned · The W Club Biggs LLC',
    ctaLabel: 'Open Book Me',
    ctaModal: 'tour',
    ctaVariant: 'lg-sunset',
  },
  {
    id: 'ann-twitch-live',
    category: 'Live Streams',
    title: 'Twitch Live Broadcasts & Recent VODs (biggs717o)',
    body: 'Check the Live Calendar anytime to see when mrbiggs717o is live on Twitch plus watch recent past stream replays directly — no placeholder schedules.',
    dateLabel: 'Pinned · Live Calendar',
    ctaLabel: 'Open Live Calendar',
    ctaModal: 'calendar',
    ctaVariant: 'lg-violet' as 'lg-obsidian',
  },
  {
    id: 'ann-catalog-stream',
    category: 'Catalog Drop',
    title: 'Full Apple Music & SoundCloud Discography Streaming Now',
    body: 'Stream 300+ official tracks in the Stream Music player, rate songs, spin the discovery wheel, and publish your Top 10 ranking directly to the community.',
    dateLabel: 'Pinned · Music Hub',
    ctaLabel: 'Stream Music',
    ctaModal: 'music',
    ctaVariant: 'lg-cyan',
  },
  {
    id: 'ann-vip-avatars',
    category: 'VIP Update',
    title: 'Custom Profile Pictures & The WClub Biggs VIP Sub-Menus Live',
    body: 'Upload your own profile photo from the Profile button at the top right, climb the Global Leaderboard, and join the live VIP community.',
    dateLabel: 'Pinned · VIP Club',
    ctaLabel: 'Edit My Profile',
    ctaModal: 'profile',
    ctaVariant: 'lg-emerald',
  },
];

export type WallSectionTab = 'chat' | 'notes' | 'forum' | 'battles' | 'mentions' | 'suggestions';

export const FORUM_CATEGORIES: ForumCategory[] = [
  'Music & Stems',
  'Lookbook & Fit',
  'Tour Meetups',
  'General',
];

export const SUGGESTION_CATEGORIES: SuggestionCategory[] = [
  'Music & Beats',
  'Website & 3D',
  'Merch & Lookbook',
  'Tour & Events',
];

export const GROUP_CHAT_CATEGORIES: GroupChatCategory[] = [
  'Music & Beats',
  'Collabs',
  'Visuals & Style',
  'VIP Circle',
  'General',
];

export const REACTION_OPTIONS: {
  key: ReactionKey;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { key: 'like', label: 'Like', Icon: Heart },
  { key: 'fire', label: 'Fire', Icon: Flame },
  { key: 'highlight', label: 'Highlight', Icon: Sparkles },
  { key: 'verified', label: '100', Icon: Award },
  { key: 'crown', label: 'Crown', Icon: Crown },
];

export const CHAT_TAPBACKS = ['❤️', '🔥', '👍', '😂'] as const;

export const AVATAR_GRADIENT_BY_TONE: Record<string, string> = {
  teal: 'from-cyan-500 to-blue-600',
  navy: 'from-blue-600 to-indigo-700',
  orange: 'from-orange-500 to-rose-500',
  copper: 'from-amber-500 to-orange-600',
  black: 'from-slate-700 to-slate-900',
  brown: 'from-indigo-500 to-purple-600',
  tan: 'from-sky-500 to-blue-600',
  sand: 'from-emerald-500 to-teal-600',
};

export const NOTE_CARD_ACCENTS: Record<
  ToyTone,
  { surface: string; ink: string; sub: string; swatch: string }
> = {
  teal: {
    surface: 'bg-gradient-to-br from-[#007AFF] to-[#005CE6] text-white border-blue-400/50',
    ink: 'text-white',
    sub: 'text-blue-100',
    swatch: 'from-cyan-400 to-blue-600',
  },
  navy: {
    surface: 'bg-gradient-to-br from-[#1C274C] to-[#0F172A] text-white border-indigo-400/35',
    ink: 'text-white',
    sub: 'text-slate-300',
    swatch: 'from-blue-600 to-indigo-900',
  },
  orange: {
    surface: 'bg-gradient-to-br from-[#FF6B35] to-[#D94656] text-white border-orange-300/50',
    ink: 'text-white',
    sub: 'text-orange-100',
    swatch: 'from-orange-400 to-rose-600',
  },
  copper: {
    surface: 'bg-gradient-to-br from-[#34C759] to-[#1FA445] text-white border-emerald-300/50',
    ink: 'text-white',
    sub: 'text-emerald-100',
    swatch: 'from-emerald-400 to-green-600',
  },
  black: {
    surface: 'bg-gradient-to-br from-[#181B24] to-[#0B0D13] text-white border-slate-600/50',
    ink: 'text-white',
    sub: 'text-slate-400',
    swatch: 'from-slate-600 to-slate-950',
  },
  brown: {
    surface: 'bg-gradient-to-br from-[#5856D6] to-[#4338CA] text-white border-violet-300/45',
    ink: 'text-white',
    sub: 'text-indigo-100',
    swatch: 'from-violet-500 to-indigo-700',
  },
  tan: {
    surface: 'bg-[#E9E9EB] text-[#111318] border-slate-300/70',
    ink: 'text-[#111318]',
    sub: 'text-slate-500',
    swatch: 'from-slate-200 to-slate-400',
  },
  sand: {
    surface: 'bg-white text-[#111318] border-slate-200/90',
    ink: 'text-[#111318]',
    sub: 'text-slate-500',
    swatch: 'from-white to-slate-300',
  },
};
