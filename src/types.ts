/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ToyTone } from './components/ToyIconPlate';

export type ModalType =
  | 'media'
  | 'profile'
  | 'games'
  | 'club'
  | 'analytics'
  | 'calendar'
  | 'Lookbook'
  | 'shop'
  | 'music'
  | 'ad-slots'
  | 'sponsorships'
  | 'brand collabs'
  | 'tour'
  | 'bio'
  | 'Get in touch'
  | 'newsletter'
  | 'member'
  | 'inbox'
  | 'talent'
  | 'rewards'
  | 'room'
  | null;

export type PlatformFilter = 'all' | 'x' | 'instagram' | 'tiktok' | 'youtube';

export type ReactionKey = 'like' | 'fire' | 'highlight' | 'verified' | 'crown';

export type ForumCategory = 'Music & Stems' | 'Lookbook & Fit' | 'Tour Meetups' | 'General';

export type SuggestionCategory =
  | 'Music & Beats'
  | 'Website & 3D'
  | 'Merch & Lookbook'
  | 'Tour & Events';

export type SuggestionStatus = 'Open' | 'Under Review' | 'Planned' | 'Shipped';

export interface StoredDailyActivityRecord {
  listenSeconds: number;
  tracksPlayed: number;
  streakDay: number;
}

export interface ListenerProfile {
  profileId: string;
  handle: string;
  displayName: string;
  avatarTone: ToyTone;
  avatarDataUrl?: string;
  tagline?: string;
  totalListenSeconds: number;
  tracksPlayed: number;
  topTrackTitle?: string;
  topArtist?: string;
  topGenre?: string;
  streakDays: number;
  lastActiveDay: string;
  winsCount: number;
  completedTaskIds: string[];
  unlockedAchievementIds?: string[];
  quizPoints?: number;
  reviewsCount?: number;
  suggestionsCount?: number;
  clubPoints?: number;
  pointsSpent?: number;
  completedQuestIds?: string[];
  redeemedRewardIds?: string[];
  city?: string;
  age?: string | number;
  socialHandle?: string;
  wheelSpins?: number;
  battlesVoted?: number;
  top10SharedCount?: number;
  top10TrackIds?: string[];
  dailyActivityMap?: Record<string, StoredDailyActivityRecord>;
  talentHeadline?: string;
  primaryTalent?: string;
  secondaryTalent?: string;
  skills?: string[];
  availableForHire?: boolean;
  rateLabel?: string;
  preferredSplitPct?: number;
  socialLinks?: ProfileSocialLinks;
  completedBookingsCount?: number;
  marketplaceValueGenerated?: number;
  referralCode?: string;
  referredBy?: string;
  referralCount?: number;
  profileCouponClaimed?: boolean;
  fitcheckGpa?: number;
  fitcheckStreak?: number;
  fitcheckTotalDays?: number;
  fitcheckLastDate?: string;
  dailyFitcheckLog?: Record<
    string,
    {
      date: string;
      grade: 'S+' | 'S' | 'A' | 'B' | 'C';
      score: number;
      gpa: number;
      fitTitle?: string;
      pieceCount?: number;
      updatedAt: string;
    }
  >;
  xpScore: number;
  createdAt: string;
  updatedAt: string;
}

export const TALENT_CATEGORIES = [
  'Producer / Beatmaker',
  'Audio Engineer',
  'Videographer / Director',
  'Photographer',
  'Stylist & Fashion',
  'Graphic & 3D Designer',
  'DJ / Event Host',
  'Vocalist / Songwriter',
  'Event Promoter',
  'Social & Brand Strategist',
  'Dancer / Choreographer',
  'Other Creative',
] as const;

export type TalentSocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'x'
  | 'youtube'
  | 'soundcloud'
  | 'website';

export type TalentMediaType = 'photo' | 'video_link' | 'audio_link' | 'project_link';

export interface ProfileSocialLinks {
  instagram?: string;
  tiktok?: string;
  x?: string;
  youtube?: string;
  website?: string;
}

export interface TalentPortfolioItem {
  itemId: string;
  profileId: string;
  creatorName: string;
  creatorHandle: string;
  avatarTone: ToyTone;
  avatarDataUrl?: string;
  city: string;
  talentCategory: string;
  skills: string[];
  title: string;
  description: string;
  mediaType: TalentMediaType;
  previewImageDataUrl?: string;
  proofUrl?: string;
  socialPlatform: TalentSocialPlatform;
  socialHandle: string;
  socialUrl?: string;
  rateLabel?: string;
  availableForHire: boolean;
  endorsements: number;
  createdAt: string;
}

export interface ProfileReview {
  reviewId: string;
  targetProfileId: string;
  targetName: string;
  targetHandle: string;
  reviewerProfileId: string;
  reviewerName: string;
  reviewerHandle: string;
  reviewerAvatarTone: ToyTone;
  reviewerAvatarDataUrl?: string;
  rating: number;
  comment: string;
  helpfulCount: number;
  createdAt: string;
}

export const POPULAR_TALENT_CITIES = [
  'Nashville, TN',
  'Atlanta, GA',
  'Los Angeles, CA',
  'New York, NY',
  'Houston, TX',
  'Miami, FL',
  'Chicago, IL',
  'Dallas, TX',
  'Toronto, ON',
  'London, UK',
] as const;

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  tierLabel: string;
  tone: ToyTone;
  plateTone: ToyTone;
  xpBonus: number;
}

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  fact: string;
  xpValue: number;
}

export interface FlashCardItem {
  id: string;
  category: string;
  frontPrompt: string;
  backAnswer: string;
  xpValue: number;
  tone: ToyTone;
}

export interface CommunitySuggestion {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  avatarTone: ToyTone;
  category: SuggestionCategory;
  title: string;
  details: string;
  status: SuggestionStatus;
  upvotes: number;
  createdAt: string;
}

export interface ListenerReview {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  avatarTone: ToyTone;
  targetLabel: string;
  rating: number;
  headline: string;
  comment: string;
  helpfulCount: number;
  rewardXp: number;
  createdAt: string;
}

export type MentionSourceType = 'chat' | 'note' | 'forum_thread' | 'forum_reply';

export interface MentionNotification {
  id: string;
  targetHandle: string;
  fromProfileId: string;
  fromName: string;
  fromHandle: string;
  fromAvatarTone: ToyTone;
  sourceType: MentionSourceType;
  snippet: string;
  isRead: boolean;
  createdAt: string;
}

export interface DailyActivityEntry {
  dateKey: string;
  label: string;
  listenMinutes: number;
  listenSeconds: number;
  tracksPlayed: number;
  streakDay: number;
  isToday: boolean;
}

export interface ActivePresenceRecord {
  sessionId: string;
  handle?: string;
  activeView?: string;
  lastSeenMs: number;
  updatedAt: string;
}

export interface ClubQuestDefinition {
  id: string;
  category: 'Points Race' | 'Listening' | 'Community' | 'Trivia & Reviews';
  title: string;
  description: string;
  target: number;
  unitLabel: string;
  xpReward: number;
  pointsReward: number;
  tone: ToyTone;
}

export interface ListenerTaskDefinition {
  id: string;
  title: string;
  description: string;
  winReward: number;
  xpReward: number;
  tone: ToyTone;
  plateTone: ToyTone;
  actionLabel?: string;
  actionModal?: Exclude<ModalType, null>;
}

export interface CommunityChatMessage {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  avatarTone: ToyTone;
  streakDays: number;
  winsCount: number;
  content: string;
  replyToName?: string;
  createdAt: string;
}

export type GroupChatVisibility = 'public' | 'private';

export type GroupChatCategory =
  | 'Music & Beats'
  | 'Collabs'
  | 'Visuals & Style'
  | 'VIP Circle'
  | 'General';

export interface CreatorGroupChat {
  roomId: string;
  name: string;
  description?: string;
  visibility: GroupChatVisibility;
  category: GroupChatCategory;
  creatorProfileId: string;
  creatorName: string;
  creatorHandle: string;
  creatorAvatarTone: ToyTone;
  ownerUid?: string;
  memberHandles: string[];
  /** Uid-bound members; private rooms are readable only by these + owner. */
  memberUids?: string[];
  memberCount: number;
  inviteCode?: string;
  lastMessagePreview?: string;
  lastMessageAt: string;
  createdAt: string;
}

export interface WheelSpinResult {
  mode: 'random' | 'artist' | 'genre' | 'exclusive';
  trackId: string;
  trackIndex: number;
  title: string;
  artist: string;
  genre: string;
  artwork: string;
}

export type VisitGranularity = 'daily' | 'weekly' | 'monthly';

export interface DailySiteVisitPoint {
  dateKey: string;
  label: string;
  totalVisits: number;
  newVisits: number;
  returningVisits: number;
  clubExplorers: number;
  updatedAt?: string;
}

export interface MusicBattle {
  battleId: string;
  title: string;
  trackAId: string;
  trackATitle: string;
  trackBId: string;
  trackBTitle: string;
  votesA: number;
  votesB: number;
  updatedAt: string;
}

export interface Top10Ranking {
  listId: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  city?: string;
  title: string;
  trackIds: string[];
  avgRating?: number;
  likes: number;
  createdAt: string;
}

export interface TourCityRequest {
  requestId: string;
  city: string;
  stateOrCountry?: string;
  songTitle: string;
  fanName?: string;
  fanHandle?: string;
  createdAt: string;
}

/**
 * Private contact left with a tour city vote, so Mike can tell that fan if a
 * show lands in their city. Stored in `tour_city_contacts` — never in the
 * public `tour_city_requests` docs, and only readable by the owner/admin.
 */
export interface TourCityContact {
  contactId: string;
  /** The public vote this contact belongs to */
  requestId: string;
  city: string;
  stateOrCountry?: string;
  /** Email address or phone number, as the fan typed it */
  contact: string;
  createdAt: string;
}

export type SiteSponsorAccent = 'gold' | 'cobalt' | 'orange' | 'emerald' | 'rose' | 'obsidian';

export type SiteSponsorTier =
  | '$500 Tier'
  | '$1,500 Tier'
  | '$3,000 Takeover'
  | '1-Day Frame'
  | '7-Day Frame'
  | '30-Day Frame'
  | 'Season Partner';

export interface SiteSponsor {
  sponsorId: string;
  brandName: string;
  tagline: string;
  websiteUrl?: string;
  badgeText?: string;
  accentTone: SiteSponsorAccent;
  logoDataUrl?: string;
  slotTier: SiteSponsorTier;
  tierUsd?: 500 | 1500 | 3000;
  /** Budget offered (USD, $500 floor); tierUsd is derived from it. */
  rateUsd?: number;
  exclusiveTakeover?: boolean;
  durationHours?: number;
  startsAt?: string;
  expiresAt?: string;
  startsAtMs?: number;
  expiresAtMs?: number;
  /** False = pending payment/approval; only the owner activates a sponsor. */
  active: boolean;
  createdAt: string;
}

export type RadioAdSlotPlan = 'Hourly' | 'Daily' | 'Weekly';

export type RadioAdSlotAccent = 'orange' | 'cobalt' | 'gold' | 'emerald' | 'rose';

export interface RadioAdSlot {
  slotId: string;
  stationOrBrand: string;
  adCopy: string;
  websiteUrl?: string;
  slotPlan: RadioAdSlotPlan;
  durationUnits: number;
  rateUsd: number;
  /** Actual run window length in hours, capped at 2 (plan/units are the request). */
  durationHours?: number;
  startsAt: string;
  expiresAt: string;
  startsAtMs?: number;
  expiresAtMs?: number;
  accentTone: RadioAdSlotAccent;
  exclusiveTakeover?: boolean;
  /** False = pending payment/approval; only the owner activates a slot. */
  active: boolean;
  createdAt: string;
}

export type TipPaymentMethod = 'Apple Pay' | 'Cash App' | 'Card' | 'Venmo' | 'PayPal';

export interface ArtistTip {
  tipId: string;
  supporterName: string;
  supporterHandle?: string;
  amountUsd: number;
  note?: string;
  paymentMethod: TipPaymentMethod;
  createdAt: string;
}

export type VipAccountType = 'creator' | 'brand';
export type VipBillingCycle = 'monthly' | 'yearly';

export interface MemberEnrollment {
  memberId: string;
  uid?: string;
  fullName: string;
  email: string;
  handle: string;
  tier: 'All-Access Member' | 'VIP Studio Member' | 'Creator VIP' | 'Brand VIP Club';
  accountType?: VipAccountType;
  billingCycle?: VipBillingCycle;
  priceUsd?: number;
  status: 'active' | 'pending';
  createdAt: string;
}

export type VoiceRoomRole = 'speaker' | 'listener';

export interface VoiceRoomParticipant {
  participantId: string;
  profileId?: string;
  displayName: string;
  handle: string;
  avatarDataUrl?: string;
  avatarTone: ToyTone;
  role: VoiceRoomRole;
  muted: boolean;
  isSpeaking?: boolean;
  speakingLevel?: number;
  speakingUpdatedAtMs?: number;
  handRaised: boolean;
  handRaisedAtMs?: number;
  reaction?: string;
  reactionAtMs?: number;
  joinedAt: string;
  lastSeenMs: number;
}

export type SongRatingMap = Record<string, number>;

export interface GuessSongChallenge {
  id: string;
  trackId: string;
  trackIndex: number;
  clue: string;
  genre: string;
  artist: string;
  audioPreviewUrl?: string;
  correctTitle: string;
  options: string[];
  xpValue: number;
}

export interface EventTicketRequest {
  tourId: string;
  eventTitle: string;
  city?: string;
  fullName: string;
  email: string;
  phone?: string;
  ticketTier: string;
  quantity: number;
  notes?: string;
}

export type WallPinType = 'note' | 'clip' | 'battle' | 'fan_art';

export type WallAuthorRole = 'creator' | 'brand';

export interface WallNote {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  noteTone: ToyTone;
  note: string;
  trackTag?: string;
  pinType?: WallPinType;
  mediaUrl?: string;
  taggedHandles?: string[];
  authorRole?: WallAuthorRole;
  isBrandedContent?: boolean;
  brandPartnerName?: string;
  createdAt: string;
}

export interface ForumThread {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  avatarTone: ToyTone;
  category: ForumCategory;
  title: string;
  body: string;
  upvotes: number;
  replyCount: number;
  createdAt: string;
  lastActivityAt: string;
}

export interface ForumReply {
  id: string;
  profileId: string;
  authorName: string;
  authorHandle: string;
  avatarTone: ToyTone;
  body: string;
  createdAt: string;
}

export interface PendingBooking {
  summary: string;
  description: string;
  location: string;
  startDateTime: string;
  endDateTime: string;
  displayDate: string;
  displayTime: string;
  attendeeEmail?: string;
  type: 'tour' | 'meeting';
}

export interface SocialWallPost {
  id: string;
  platform: 'x' | 'instagram' | 'tiktok' | 'youtube';
  platformName: string;
  platformCode: 'X' | 'IG' | 'TT' | 'YT';
  author: string;
  handle: string;
  avatar: string;
  timestamp: string;
  deliveryStatus: string;
  bubbleStyle: 'blue' | 'obsidian' | 'green' | 'cognac';
  editionTag: string;
  caption: string;
  mediaUrl?: string;
  mediaOverlayTag?: string;
  metrics: {
    likes: string;
    comments: string;
    sharesOrViews: string;
  };
  followUrl: string;
  followLabel: string;
  postUrl: string;
  inSiteAction?: {
    label: string;
    modalTarget: Exclude<ModalType, null>;
  };
}

export const INSTAGRAM_PROFILE_URL =
  'https://www.instagram.com/biggs717og?lqvp=MXQwc3R3Y3hmbjRyYQ%3D%3D&utm_source=qr';

export const SOCIAL_WALL_POSTS: SocialWallPost[] = [
  {
    id: 'wall-x-1',
    platform: 'x',
    platformName: 'X / Twitter',
    platformCode: 'X',
    author: 'mrbiggs717o',
    handle: '@biggs717o',
    avatar: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    timestamp: 'Just now',
    deliveryStatus: 'Delivered · Pinned',
    bubbleStyle: 'blue',
    editionTag: 'CULTURAL IMPRINT · EDITION 01',
    caption:
      'Welcome to Thewclubbiggs® universe. Stream all 120 studio tracks in the background while scrubbing the 360° hero sculpture and exploring the Lookbook.',
    mediaUrl: '/assets/aistudio/hero_poster.jpg',
    mediaOverlayTag: 'X PINNED DISPATCH · @BIGGS717O',
    metrics: {
      likes: '3.4K',
      comments: '142',
      sharesOrViews: '618 Reposts',
    },
    followUrl: 'https://x.com/biggs717o?s=21',
    followLabel: 'Follow @biggs717o',
    postUrl: 'https://x.com/biggs717o?s=21',
    inSiteAction: {
      label: 'Open Lookbook',
      modalTarget: 'Lookbook',
    },
  },
  {
    id: 'wall-ig-1',
    platform: 'instagram',
    platformName: 'Instagram',
    platformCode: 'IG',
    author: 'mrbiggs717o',
    handle: '@biggs717og',
    avatar: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    timestamp: '18m ago',
    deliveryStatus: 'Read 4:18 PM',
    bubbleStyle: 'cognac',
    editionTag: 'SIGNATURE LOOKBOOK · SERIES 01',
    caption:
      'Bespoke tailoring in motion. Custom brown monogram leather suit, signature wide-brim fedora, gold grillz, and VVS diamond link craftsmanship. Connect on IG @biggs717og for visual previews.',
    mediaUrl: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    mediaOverlayTag: 'IG LOOKBOOK · SERIES 001',
    metrics: {
      likes: '9,840',
      comments: '428',
      sharesOrViews: '1.9K Saves',
    },
    followUrl: INSTAGRAM_PROFILE_URL,
    followLabel: 'Follow @biggs717og',
    postUrl: INSTAGRAM_PROFILE_URL,
    inSiteAction: {
      label: 'Explore Lookbook',
      modalTarget: 'Lookbook',
    },
  },
  {
    id: 'wall-tt-1',
    platform: 'tiktok',
    platformName: 'TikTok',
    platformCode: 'TT',
    author: 'Thewclubbiggs®',
    handle: '@thewclubbiggs',
    avatar: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    timestamp: '42m ago',
    deliveryStatus: 'Delivered · Featured',
    bubbleStyle: 'blue',
    editionTag: 'KINETIC 3D TURNTABLE · 60FPS',
    caption:
      '185.4K+ views on the 360° spatial turnaround reel. Velocity-driven physics and tactile scrubbing while the 120-track catalog plays nonstop. Follow @thewclubbiggs on TikTok.',
    mediaUrl: '/assets/aistudio/hero_poster.jpg',
    mediaOverlayTag: 'ORIGINAL SOUND · 185.4K VIEWS',
    metrics: {
      likes: '24.8K',
      comments: '1.2K',
      sharesOrViews: '185.4K Views',
    },
    followUrl: 'https://www.tiktok.com/@thewclubbiggs',
    followLabel: 'Follow @thewclubbiggs',
    postUrl: 'https://www.tiktok.com/@thewclubbiggs',
    inSiteAction: {
      label: '120-Track Player',
      modalTarget: 'music',
    },
  },
  {
    id: 'wall-yt-1',
    platform: 'youtube',
    platformName: 'YouTube',
    platformCode: 'YT',
    author: 'Thewclubbiggs®',
    handle: '@thewclubbiggs',
    avatar: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    timestamp: '1h ago',
    deliveryStatus: 'Read 4:20 PM',
    bubbleStyle: 'obsidian',
    editionTag: '4K CINEMA MASTER · ANAMORPHIC',
    caption:
      'Official 4K turntable and visual monograph premiere. Volumetric xenon key-lights, chiaroscuro shadows, and full spatial sound design. Subscribe to @thewclubbiggs on YouTube.',
    mediaUrl: '/assets/aistudio/hero_poster.jpg',
    mediaOverlayTag: '4K UHD PREMIERE · @THEWCLUBBIGGS',
    metrics: {
      likes: '6.2K',
      comments: '512',
      sharesOrViews: '94.1K Views',
    },
    followUrl: 'https://youtube.com/@thewclubbiggs?si=g_VNxPy7q3gSN3sS',
    followLabel: 'Subscribe YouTube',
    postUrl: 'https://youtube.com/@thewclubbiggs?si=g_VNxPy7q3gSN3sS',
    inSiteAction: {
      label: 'Commission 4K Visuals',
      modalTarget: 'brand collabs',
    },
  },
  {
    id: 'wall-x-2',
    platform: 'x',
    platformName: 'X / Twitter',
    platformCode: 'X',
    author: 'mrbiggs717o',
    handle: '@biggs717o',
    avatar: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    timestamp: '2h ago',
    deliveryStatus: 'Delivered',
    bubbleStyle: 'obsidian',
    editionTag: 'SONIC CATALOG · 120 TRACKS',
    caption:
      'Tailored brown monogram suit, signature fedora, diamond chains, and 120 tracks loaded in the player. Every song streams seamlessly while you rotate the 3D model or browse the Lookbook.',
    metrics: {
      likes: '1.9K',
      comments: '89',
      sharesOrViews: '310 Reposts',
    },
    followUrl: 'https://x.com/biggs717o?s=21',
    followLabel: 'Follow @biggs717o',
    postUrl: 'https://x.com/biggs717o?s=21',
    inSiteAction: {
      label: 'Stream 120 Tracks',
      modalTarget: 'music',
    },
  },
  {
    id: 'wall-ig-2',
    platform: 'instagram',
    platformName: 'Instagram',
    platformCode: 'IG',
    author: 'mrbiggs717o',
    handle: '@biggs717og',
    avatar: '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp',
    timestamp: '4h ago',
    deliveryStatus: 'Read · Lookbook',
    bubbleStyle: 'green',
    editionTag: 'COLLECTOR EDITION · CLUB CREST',
    caption:
      'The official Thewclubbiggs® 24K gold emblem and collector medallion series. Bridging urban luxury, fine tailoring, and contemporary sound. Follow @biggs717og on Instagram.',
    mediaUrl: '/assets/aistudio/hero_poster.jpg',
    mediaOverlayTag: '@BIGGS717OG · PORTRAIT',
    metrics: {
      likes: '7,410',
      comments: '319',
      sharesOrViews: '1.4K Shares',
    },
    followUrl: INSTAGRAM_PROFILE_URL,
    followLabel: 'Follow @biggs717og',
    postUrl: INSTAGRAM_PROFILE_URL,
    inSiteAction: {
      label: 'Book Tour or Event',
      modalTarget: 'tour',
    },
  },
];

export const BIZ_CONTACT = {
  legalName: 'The W Club Biggs LLC',
  email: 'biggs717o@gmail.com',
  city: 'Nashville, TN',
};

export function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mm = Math.floor(totalSec / 60);
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function formatListenDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${remSec}s`;
  }
  return `${remSec}s`;
}

export function buildSafeISODateTime(
  dateStr: string,
  timeStr: string,
  durationMinutes: number
): { startISO: string; endISO: string } {
  const cleanDate = (dateStr || new Date().toISOString().split('T')[0]).trim();
  const rawTime = (timeStr || '14:00').trim();
  const timeParts = rawTime.split(':');
  const hh = (timeParts[0] || '14').padStart(2, '0');
  const mm = (timeParts[1] || '00').padStart(2, '0');
  const parsed = new Date(`${cleanDate}T${hh}:${mm}:00`);
  const validStart = Number.isNaN(parsed.getTime()) ? new Date(Date.now() + 86400000) : parsed;
  const validEnd = new Date(validStart.getTime() + durationMinutes * 60 * 1000);
  return {
    startISO: validStart.toISOString(),
    endISO: validEnd.toISOString(),
  };
}

export interface AdminBookingRecord {
  id: string;
  tourId: string;
  eventTitle: string;
  city?: string;
  fullName: string;
  email: string;
  phone?: string;
  ticketTier: string;
  quantity: number;
  notes?: string;
  createdAt: string;
}

export interface AdminInquiryRecord {
  id: string;
  name: string;
  email: string;
  company?: string;
  projectType?: string;
  message: string;
  createdAt: string;
}

export type BookingAvailabilityStatus = 'open' | 'pending' | 'booked' | 'blocked';

export interface BookingAvailabilitySlot {
  dateKey: string; // YYYY-MM-DD
  status: BookingAvailabilityStatus;
  requestCount: number;
  cityLabel?: string;
  publicNote?: string;
  /** Booking doc that last moved this date to pending (rules proof). */
  lastBookingId?: string;
  updatedAt: string;
}

export type UgcBookingRole = 'brand_to_creator' | 'creator_to_creator';
export type UgcPricingModel = 'firm' | 'percentage_split';
export type UgcBookingStatus = 'in_the_works' | 'completed';

export interface UgcBooking {
  bookingId: string;
  bookingRole: UgcBookingRole;
  ownerName: string;
  ownerHandle: string;
  ownerProfileId?: string;
  creatorProfileId: string;
  creatorName: string;
  creatorHandle: string;
  participants: string[];
  campaignTitle: string;
  campaignDetails: string;
  deliverables: string;
  eventDate: string;
  pricingModel: UgcPricingModel;
  firmPriceUsd: number;
  splitPercentage: number;
  estimatedValueUsd: number;
  platformFeeUsd: number;
  agencyFeeUsd: number;
  creatorNetUsd: number;
  isVipBrand: boolean;
  status: UgcBookingStatus;
  ownerUid?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export type UgcTransferType = 'pay' | 'request';
export type UgcTransferStatus = 'pending' | 'completed' | 'declined' | 'cancelled';

export interface UgcTransfer {
  transferId: string;
  transferType: UgcTransferType;
  amountUsd: number;
  note?: string;
  fromProfileId: string;
  fromName: string;
  fromHandle: string;
  toProfileId: string;
  toName: string;
  toHandle: string;
  status: UgcTransferStatus;
  ownerUid: string;
  createdAt: string;
  updatedAt: string;
  settledAt?: string;
}

export type UgcAdChannel = 'youtube' | 'instagram' | 'tiktok' | 'multi';
export type UgcAdFormat =
  | 'midroll_60s'
  | 'partnership_reel'
  | 'ugc_3pack'
  | 'story_sequence';
export type UgcUsageRights =
  | 'organic_only'
  | 'paid_30d'
  | 'paid_90d'
  | 'perpetual_whitelisting';
export type UgcCampaignGoal =
  | 'conversions'
  | 'awareness'
  | 'merch_drop'
  | 'app_installs';
export type UgcAdOfferStatus =
  | 'offer_sent'
  | 'countered'
  | 'accepted'
  | 'draft_submitted'
  | 'revision_requested'
  | 'approved_live'
  | 'paid_out'
  | 'declined';
export type UgcPayoutStatus = 'escrow_pending' | 'escrow_funded' | 'auto_released';

export interface UgcAdOffer {
  offerId: string;
  brandName: string;
  brandHandle: string;
  brandProfileId?: string;
  creatorProfileId: string;
  creatorName: string;
  creatorHandle: string;
  campaignTitle: string;
  campaignGoal: UgcCampaignGoal;
  channel: UgcAdChannel;
  adFormat: UgcAdFormat;
  usageRights: UgcUsageRights;
  briefSummary: string;
  talkingPoints: string[];
  checkedTalkingPoints: string[];
  offerBidUsd: number;
  counterBidUsd?: number;
  counterNote?: string;
  expectedViews: number;
  impliedCpmUsd: number;
  platformFeeUsd: number;
  creatorNetUsd: number;
  launchDate: string;
  status: UgcAdOfferStatus;
  draftUrl?: string;
  draftNote?: string;
  revisionNote?: string;
  livePostUrl?: string;
  actualViews?: number;
  attributedConversions?: number;
  attributedRevenueUsd?: number;
  payoutStatus: UgcPayoutStatus;
  ownerUid?: string;
  createdAt: string;
  updatedAt: string;
  paidOutAt?: string;
}

export interface UgcCreatorRateCard {
  profileId: string;
  creatorName: string;
  creatorHandle: string;
  primaryChannel: UgcAdChannel;
  avgViewsPerPost: number;
  engagementRatePct: number;
  baseRateUsd: number;
  targetCpmUsd: number;
  whitelistingAddOnUsd: number;
  turnaroundHours: number;
  categories: string[];
  verifiedChannelUrl?: string;
  autoAcceptFloorUsd?: number;
  openForOffers: boolean;
  ownerUid?: string;
  updatedAt: string;
}

export const MERCH_FILTER_CATEGORIES = [
  'Cologne',
  'Watches',
  'Glasses',
  'Shoes',
  'Socks',
  'Underwear',
  'Scarves',
  'Hats',
  'Jackets',
  'Long Sleeve Shirts',
  'Tee Shirts',
  'Shorts',
  'Pants',
  'Bundles / Outfits / Sets',
  'Basketball Shoes',
] as const;

export type MerchCatalogCategory = (typeof MERCH_FILTER_CATEGORIES)[number];
export type MerchProductStatus = 'available' | 'in_stock' | 'pre_order' | 'sold_out';

export interface MerchCatalogProduct {
  id: string;
  name: string;
  category: MerchCatalogCategory;
  priceUsd: number;
  status: MerchProductStatus;
  popUpShop?: 'Book Me' | 'X' | 'Main' | 'core';
  description?: string;
  editionNote?: string;
  imageUrl: string;
  sizes: string[];
  shopCollection?: 'main' | 'book_me' | 'x_popup';
}



