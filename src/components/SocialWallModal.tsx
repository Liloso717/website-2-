/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  startOfferGroupNegotiation,
  subscribeMyDirectThreads,
  type CollabOffer,
  type DirectThread,
} from '../services/collabDeals';
import { CollabStatusBadge, DirectThreadView, useLatestCollabOffers } from './CollabOffersBoard';
import { DressUpActivityFeed } from './DressUpActivityFeed';
import {
  countUnreadDressUpActivity,
  DRESSUP_ACTIVITY_STORAGE_KEY,
  DRESSUP_ACTIVITY_UPDATED_EVENT,
} from '../dressup/career/careerNotifications';
import { WClubSocialLooksGrid } from './WClubSocialLooksGrid';
import { CrayonTileButton, type CrayonTileColor } from '../dressup/components/CrayonTileButton';
import { isHttpsUrl } from '../config/advertise';
import { ensureGuestAuth } from '../firebase';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  AtSign,
  Award,
  BarChart3,
  Bell,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Disc3,
  Flame,
  Globe,
  Heart,
  Lightbulb,
  Link2,
  Lock,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Minus,
  Pin,
  Plus,
  Reply,
  Share2,
  SmilePlus,
  Sparkles,
  StickyNote,
  Swords,
  ThumbsUp,
  Trophy,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CommunityChatMessage,
  CommunitySuggestion,
  CreatorGroupChat,
  ForumCategory,
  ForumReply,
  ForumThread,
  GroupChatCategory,
  GroupChatVisibility,
  ListenerProfile,
  MentionNotification,
  MentionSourceType,
  ModalType,
  MusicBattle,
  PlatformFilter,
  ProfileReview,
  ReactionKey,
  SuggestionCategory,
  UgcBooking,
  WallNote,
  WallPinType,
} from '../types';
import {
  TOY_TONE_OPTIONS,
  addMembersToCreatorGroupChat,
  createCommunitySuggestion,
  createCreatorGroupChat,
  createForumThread,
  dispatchMentionNotifications,
  extractMentionHandles,
  loadUnlockedPrivateGroupIds,
  loadUpvotedSuggestionIds,
  loadUpvotedThreadIds,
  normalizeGroupHandle,
  postCommunityChatMessage,
  postForumReply,
  postGroupChatMessage,
  postWallNote,
  saveUnlockedPrivateGroupIds,
  saveUpvotedSuggestionIds,
  saveUpvotedThreadIds,
  subscribeCommunityChat,
  subscribeCommunitySuggestions,
  subscribeCreatorGroupChats,
  subscribeForumReplies,
  subscribeForumThreads,
  subscribeGroupChatMessages,
  subscribeWallNotes,
  upvoteCommunitySuggestion,
  upvoteForumThread,
} from '../services/community';
import type { ToyTone } from './ToyIconPlate';
import { VoiceChatMorphCard } from './VoiceChatMorphCard';
import { VipSocialFeedPanel } from './VipSocialFeedPanel';
import { useFollowedProfiles } from '../utils/followStorage';

interface SocialWallModalProps {
  activePlatformFilter: PlatformFilter;
  onSelectPlatformFilter: (filter: PlatformFilter) => void;
  reactions: Record<string, ReactionKey | ''>;
  onToggleReaction: (msgId: string, reaction: ReactionKey) => void;
  onNavigateModal: (modalName: Exclude<ModalType, null>) => void;
  onTriggerHaptic: (pattern?: number | number[]) => void;
  listenerProfile: ListenerProfile | null;
  liveListenSeconds: number;
  liveTracksPlayed: number;
  currentTrackTitle: string;
  onSaveProfile: (input: {
    displayName: string;
    handle: string;
    avatarTone: ToyTone;
    avatarDataUrl?: string;
    tagline: string;
    city: string;
    socialHandle: string;
  }) => Promise<void>;
  onRecordCommunityAction: (
    taskId: 'post_chat' | 'leave_note' | 'forum_topic'
  ) => Promise<void>;
  onAwardEngagementPoints?: (actionKey: string, label: string, points: number) => Promise<void>;
  onRecordSuggestionCreated: () => Promise<void>;
  leaderboardHandles?: string[];
  leaderboardProfiles?: ListenerProfile[];
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  onSelectProfile?: (profile: ListenerProfile) => void;
  mentionNotifications?: MentionNotification[];
  unreadMentionCount?: number;
  musicBattles?: MusicBattle[];
  votedBattleIds?: string[];
  onVoteBattle?: (battleId: string, side: 'A' | 'B') => Promise<void>;
  onMarkMentionRead?: (id: string) => Promise<void>;
  onMarkAllMentionsRead?: (ids: string[]) => Promise<void>;
  onMentionDispatched?: (count: number) => void;
  initialSectionTab?: WallSectionTab;
  initialSectionTabKey?: number;
  embeddedInVip?: boolean;
  talentMarketSlot?: React.ReactNode;
  renderTalentMarket?: (dealsBoardSlot: React.ReactNode) => React.ReactNode;
  leaderboardSlot?: React.ReactNode;
  analyticsSlot?: React.ReactNode;
  profileSlot?: React.ReactNode;
  leaderboardCount?: number;
  totalSiteVisits?: number;
  activeHereNow?: number;
}

interface OfficialAnnouncement {
  id: string;
  category: string;
  title: string;
  body: string;
  dateLabel: string;
  ctaLabel?: string;
  ctaModal?: Exclude<ModalType, null>;
  ctaVariant?: 'lg-cyan' | 'lg-sunset' | 'lg-obsidian' | 'lg-emerald';
}

const OFFICIAL_ANNOUNCEMENTS: OfficialAnnouncement[] = [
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

export type WallSectionTab =
  | 'chat'
  | 'profile'
  | 'deals'
  | 'leaderboard'
  | 'analytics'
  | 'notes'
  | 'forum'
  | 'battles'
  | 'mentions'
  | 'suggestions';

const FORUM_CATEGORIES: ForumCategory[] = [
  'Music & Stems',
  'Lookbook & Fit',
  'Tour Meetups',
  'General',
];

const SUGGESTION_CATEGORIES: SuggestionCategory[] = [
  'Music & Beats',
  'Website & 3D',
  'Merch & Lookbook',
  'Tour & Events',
];

const GROUP_CHAT_CATEGORIES: GroupChatCategory[] = [
  'Music & Beats',
  'Collabs',
  'Visuals & Style',
  'VIP Circle',
  'General',
];

const REACTION_OPTIONS: {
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

const CHAT_TAPBACKS = ['❤️', '🔥', '👍', '😂'] as const;

const AVATAR_GRADIENT_BY_TONE: Record<string, string> = {
  teal: 'from-cyan-500 to-blue-600',
  navy: 'from-blue-600 to-indigo-700',
  orange: 'from-orange-500 to-rose-500',
  copper: 'from-amber-500 to-orange-600',
  black: 'from-slate-700 to-slate-900',
  brown: 'from-indigo-500 to-purple-600',
  tan: 'from-sky-500 to-blue-600',
  sand: 'from-emerald-500 to-teal-600',
};

const NOTE_CARD_ACCENTS: Record<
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

function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function renderTextWithMentions(text: string, onBlueOrDark = false) {
  const parts = text.split(/(@[a-zA-Z0-9._-]+)/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z0-9._-]+$/.test(part)) {
      return (
        <span
          key={idx}
          className={`font-semibold px-1 rounded-md ${
            onBlueOrDark
              ? 'bg-white/22 text-white underline decoration-white/60 underline-offset-2'
              : 'bg-[#007AFF]/12 text-[#0066DD]'
          }`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function getMentionSuggestions(draft: string, allHandles: string[]): string[] {
  const match = draft.match(/@([a-zA-Z0-9._-]{0,20})$/);
  if (!match) return [];
  const q = match[1].toLowerCase();
  const base = Array.from(new Set(['@biggs717o', '@thewclubbiggs', ...allHandles]));
  return base.filter((h) => h.toLowerCase().includes(q)).slice(0, 6);
}

function applyMentionSuggestion(draft: string, chosenHandle: string): string {
  const normalized = chosenHandle.startsWith('@') ? chosenHandle : `@${chosenHandle}`;
  return draft.replace(/@([a-zA-Z0-9._-]{0,20})$/, `${normalized} `);
}

function MemberAvatar({
  name,
  avatarDataUrl,
  tone = 'navy',
  size = 'sm',
}: {
  name: string;
  avatarDataUrl?: string;
  tone?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const dim =
    size === 'xs'
      ? 'w-6 h-6 text-[11px]'
      : size === 'md'
      ? 'w-10 h-10 text-xs'
      : 'w-7 h-7 text-[12px]';
  const grad = AVATAR_GRADIENT_BY_TONE[tone] || 'from-blue-500 to-indigo-600';

  if (avatarDataUrl) {
    return (
      <img
        src={avatarDataUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`${dim} rounded-full object-cover ring-2 ring-white shadow-xs shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${dim} rounded-full bg-gradient-to-br ${grad} text-white font-bold inline-flex items-center justify-center ring-2 ring-white shadow-xs shrink-0 select-none`}
    >
      {getInitials(name)}
    </span>
  );
}

export function SocialWallModal({
  activePlatformFilter: _activePlatformFilter,
  onSelectPlatformFilter: _onSelectPlatformFilter,
  reactions,
  onToggleReaction,
  onNavigateModal,
  onTriggerHaptic,
  listenerProfile,
  currentTrackTitle,
  onRecordCommunityAction,
  onAwardEngagementPoints,
  onRecordSuggestionCreated,
  leaderboardHandles = [],
  leaderboardProfiles = [],
  profileReviews = [],
  ugcBookings = [],
  onSelectProfile,
  mentionNotifications = [],
  unreadMentionCount = 0,
  musicBattles = [],
  votedBattleIds = [],
  onVoteBattle,
  onMarkMentionRead,
  onMarkAllMentionsRead,
  onMentionDispatched,
  initialSectionTab,
  initialSectionTabKey,
  embeddedInVip = false,
  talentMarketSlot,
  renderTalentMarket,
  leaderboardSlot,
  analyticsSlot,
  profileSlot,
  leaderboardCount = 0,
  totalSiteVisits = 0,
  activeHereNow = 1,
}: SocialWallModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { followedIds } = useFollowedProfiles();
  const [sectionTab, setSectionTab] = useState<WallSectionTab>(() => {
    if (
      initialSectionTab === 'mentions' ||
      initialSectionTab === 'deals' ||
      initialSectionTab === 'profile'
    ) {
      return 'chat';
    }
    if (initialSectionTab) return initialSectionTab;
    return 'chat';
  });
  const [chatSubView, setChatSubView] = useState<
    'looks' | 'room' | 'feed' | 'deals' | 'following' | 'followers' | 'profile' | 'announcements' | 'mentions'
  >(
    initialSectionTab === 'profile'
      ? 'profile'
      : initialSectionTab === 'mentions'
      ? 'mentions'
      : initialSectionTab === 'deals'
      ? 'deals'
      : 'looks'
  );
  const [ownProfileResetNonce, setOwnProfileResetNonce] = useState<number>(0);
  const [feedTab, setFeedTab] = useState<'for-you'>('for-you');
  const [forumSubView, setForumSubView] = useState<'discussions' | 'ideas' | 'announcements'>('discussions');
  const [showAppMenu, setShowAppMenu] = useState(false);
  const [fitComposerOpen, setFitComposerOpen] = useState(false);
  const [unreadDressUpCount, setUnreadDressUpCount] = useState<number>(() =>
    countUnreadDressUpActivity()
  );

  useEffect(() => {
    const syncUnread = () => setUnreadDressUpCount(countUnreadDressUpActivity());
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === DRESSUP_ACTIVITY_STORAGE_KEY) syncUnread();
    };
    window.addEventListener(DRESSUP_ACTIVITY_UPDATED_EVENT, syncUnread);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(DRESSUP_ACTIVITY_UPDATED_EVENT, syncUnread);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const totalUnreadAlerts = unreadMentionCount + unreadDressUpCount;

  const openSocialProfileTab = () => {
    setSectionTab('chat');
    setChatSubView('profile');
    setShowAppMenu(false);
    setOwnProfileResetNonce((n) => n + 1);
    onTriggerHaptic(6);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateWallSubView = (next: WallSectionTab) => {
    if (next === 'profile') {
      openSocialProfileTab();
      return;
    }
    if (next === 'suggestions') {
      // Votes now live inside the Forum (mini-Reddit)
      setForumSubView('ideas');
      next = 'forum';
    }
    setSectionTab(next);
    setShowAppMenu(false);
    onTriggerHaptic(8);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Music Battles & duplicate Wall Notes tab redirect cleanly to the For You feed
  useEffect(() => {
    if (
      sectionTab === 'battles' ||
      sectionTab === 'notes' ||
      (sectionTab === 'analytics' && !analyticsSlot)
    ) {
      setSectionTab('chat');
      setChatSubView('feed');
    }
  }, [sectionTab]);

  // Any route to the old Votes tab opens Forum > Votes
  useEffect(() => {
    if (sectionTab === 'suggestions') {
      setForumSubView('ideas');
      setSectionTab('forum');
    }
  }, [sectionTab]);

  useEffect(() => {
    if (initialSectionTab === 'profile') {
      setSectionTab('chat');
      setChatSubView('profile');
      setShowAppMenu(false);
      setOwnProfileResetNonce((n) => n + 1);
    } else if (initialSectionTab === 'mentions') {
      setSectionTab('chat');
      setChatSubView('mentions');
    } else if (initialSectionTab === 'deals') {
      setSectionTab('chat');
      setChatSubView('deals');
    } else if (initialSectionTab) {
      setSectionTab(initialSectionTab);
      if (initialSectionTab === 'chat') {
        setChatSubView('feed');
      }
    }
  }, [initialSectionTab, initialSectionTabKey]);

  // Live Community Chat & Creator Group Chats state
  const [chatMessages, setChatMessages] = useState<CommunityChatMessage[]>([]);
  const [creatorGroups, setCreatorGroups] = useState<CreatorGroupChat[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>('main');
  // Private 1:1 threads live in the same Messages area as group chats
  const [myAuthUid, setMyAuthUid] = useState<string | null>(null);
  const [dmThreads, setDmThreads] = useState<DirectThread[]>([]);
  const [activeDmThread, setActiveDmThread] = useState<DirectThread | null>(null);
  const railOffers = useLatestCollabOffers(3);
  const [customGroupMessages, setCustomGroupMessages] = useState<CommunityChatMessage[]>([]);
  const [unlockedPrivateIds, setUnlockedPrivateIds] = useState<string[]>(() =>
    loadUnlockedPrivateGroupIds()
  );
  const [showCreateGroupForm, setShowCreateGroupForm] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDescription, setNewGroupDescription] = useState('');
  const [newGroupVisibility, setNewGroupVisibility] = useState<GroupChatVisibility>('public');
  const [newGroupCategory, setNewGroupCategory] = useState<GroupChatCategory>('Music & Beats');
  const [newGroupInvitesDraft, setNewGroupInvitesDraft] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupFormError, setGroupFormError] = useState<string | null>(null);
  const [showInviteInput, setShowInviteInput] = useState(false);
  const [inviteHandleDraft, setInviteHandleDraft] = useState('');
  const [invitingMember, setInvitingMember] = useState(false);
  const [copiedInviteCode, setCopiedInviteCode] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [replyToAuthor, setReplyToAuthor] = useState<string>('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatTapbacks, setChatTapbacks] = useState<Record<string, string>>({});
  const [activeTapbackMsgId, setActiveTapbackMsgId] = useState<string | null>(null);
  const [groupChatMinimized, setGroupChatMinimized] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('wclub_group_chat_minimized') === '1';
    } catch {
      return false;
    }
  });
  const setGroupChatMinimizedPersisted = (next: boolean) => {
    setGroupChatMinimized(next);
    try {
      window.localStorage.setItem('wclub_group_chat_minimized', next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  };
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Wall Notes & Pin-to-Wall state
  const [wallNotes, setWallNotes] = useState<WallNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteTone, setNoteTone] = useState<ToyTone>('teal');
  const [notePinType, setNotePinType] = useState<WallPinType>('note');
  const [noteMediaUrl, setNoteMediaUrl] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [attachTrackTag, setAttachTrackTag] = useState(true);
  const [sendingNote, setSendingNote] = useState(false);
  const [votingBattleId, setVotingBattleId] = useState<string | null>(null);

  // Public Forum state
  const [forumThreads, setForumThreads] = useState<ForumThread[]>([]);
  const [forumFilter, setForumFilter] = useState<'All' | ForumCategory>('All');
  const [showNewThreadForm, setShowNewThreadForm] = useState(false);
  const [newThreadCategory, setNewThreadCategory] = useState<ForumCategory>('Music & Stems');
  const [newThreadTitle, setNewThreadTitle] = useState('');
  const [newThreadBody, setNewThreadBody] = useState('');
  const [creatingThread, setCreatingThread] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [threadReplies, setThreadReplies] = useState<ForumReply[]>([]);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [upvotedIds, setUpvotedIds] = useState<string[]>(() => loadUpvotedThreadIds());

  // Community Suggestions & Feedback state
  const [suggestions, setSuggestions] = useState<CommunitySuggestion[]>([]);
  const [suggestionFilter, setSuggestionFilter] = useState<'All' | SuggestionCategory>('All');
  const [suggestionSort, setSuggestionSort] = useState<'top' | 'newest'>('top');
  const [showSuggestionForm, setShowSuggestionForm] = useState(false);
  const [sugCategory, setSugCategory] = useState<SuggestionCategory>('Music & Beats');
  const [sugTitle, setSugTitle] = useState('');
  const [sugDetails, setSugDetails] = useState('');
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);
  const [upvotedSuggestionIds, setUpvotedSuggestionIds] = useState<string[]>(() =>
    loadUpvotedSuggestionIds()
  );

  useEffect(() => {
    const unsubChat = subscribeCommunityChat(setChatMessages);
    const unsubGroups = subscribeCreatorGroupChats(setCreatorGroups);
    const unsubNotes = subscribeWallNotes(setWallNotes);
    const unsubForum = subscribeForumThreads(setForumThreads);
    const unsubSuggestions = subscribeCommunitySuggestions(setSuggestions);
    return () => {
      unsubChat();
      unsubGroups();
      unsubNotes();
      unsubForum();
      unsubSuggestions();
    };
  }, []);

  useEffect(() => {
    if (activeGroupId === 'main') {
      setCustomGroupMessages([]);
      return;
    }
    const unsubRoom = subscribeGroupChatMessages(activeGroupId, setCustomGroupMessages);
    return () => unsubRoom();
  }, [activeGroupId]);

  useEffect(() => {
    if (!selectedThreadId) {
      setThreadReplies([]);
      return;
    }
    const unsubReplies = subscribeForumReplies(selectedThreadId, setThreadReplies);
    return () => unsubReplies();
  }, [selectedThreadId]);

  const myNormalizedHandle = useMemo(
    () => (listenerProfile?.handle ? normalizeGroupHandle(listenerProfile.handle) : ''),
    [listenerProfile?.handle]
  );

  const visibleCreatorGroups = useMemo(() => {
    return creatorGroups.filter((room) => {
      if (room.visibility === 'public') return true;
      if (listenerProfile && room.creatorProfileId === listenerProfile.profileId) return true;
      if (myNormalizedHandle && (room.memberHandles || []).includes(myNormalizedHandle)) return true;
      if (unlockedPrivateIds.includes(room.roomId)) return true;
      return false;
    });
  }, [creatorGroups, listenerProfile, myNormalizedHandle, unlockedPrivateIds]);

  const publicGroupCount = useMemo(
    () => visibleCreatorGroups.filter((g) => g.visibility === 'public').length,
    [visibleCreatorGroups]
  );
  const privateGroupCount = useMemo(
    () => visibleCreatorGroups.filter((g) => g.visibility === 'private').length,
    [visibleCreatorGroups]
  );

  const activeCustomGroup = useMemo(
    () =>
      activeGroupId === 'main'
        ? null
        : visibleCreatorGroups.find((g) => g.roomId === activeGroupId) || null,
    [activeGroupId, visibleCreatorGroups]
  );

  const displayedMessages = activeCustomGroup ? customGroupMessages : chatMessages;

  useEffect(() => {
    if (
      !groupChatMinimized &&
      sectionTab === 'chat' &&
      chatSubView === 'feed' &&
      displayedMessages.length > 0
    ) {
      const container = chatEndRef.current?.parentElement;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [displayedMessages.length, sectionTab, chatSubView, activeGroupId, groupChatMinimized]);

  // Fast avatar lookup across leaderboardProfiles + current listenerProfile
  const avatarLookup = useMemo(() => {
    const byId = new Map<string, string>();
    const byHandle = new Map<string, string>();
    const register = (p: ListenerProfile | null | undefined) => {
      if (!p || !p.avatarDataUrl) return;
      if (p.profileId) byId.set(p.profileId, p.avatarDataUrl);
      if (p.handle) {
        const clean = p.handle.replace(/^@/, '').toLowerCase();
        byHandle.set(clean, p.avatarDataUrl);
      }
    };
    leaderboardProfiles.forEach(register);
    register(listenerProfile);
    return { byId, byHandle };
  }, [leaderboardProfiles, listenerProfile]);

  const resolveAvatarUrl = (profileId?: string, handle?: string): string | undefined => {
    if (profileId && avatarLookup.byId.has(profileId)) {
      return avatarLookup.byId.get(profileId);
    }
    if (handle) {
      const clean = handle.replace(/^@/, '').toLowerCase();
      if (avatarLookup.byHandle.has(clean)) {
        return avatarLookup.byHandle.get(clean);
      }
    }
    return undefined;
  };

  // Group chat member stack for iMessage group header & inbox preview
  const groupStackMembers = useMemo(() => {
    const seen = new Set<string>();
    const list: { id: string; name: string; avatarDataUrl?: string; tone: string }[] = [];

    const pushMember = (id: string, name: string, avatarDataUrl?: string, tone = 'navy') => {
      if (!name || seen.has(id)) return;
      seen.add(id);
      list.push({ id, name, avatarDataUrl, tone });
    };

    if (listenerProfile) {
      pushMember(
        listenerProfile.profileId,
        listenerProfile.displayName,
        listenerProfile.avatarDataUrl,
        listenerProfile.avatarTone || 'teal'
      );
    }
    leaderboardProfiles.forEach((p) => {
      pushMember(p.profileId, p.displayName, p.avatarDataUrl, p.avatarTone || 'navy');
    });
    for (let i = chatMessages.length - 1; i >= 0 && list.length < 6; i -= 1) {
      const m = chatMessages[i];
      pushMember(
        m.profileId || m.authorHandle,
        m.authorName,
        resolveAvatarUrl(m.profileId, m.authorHandle),
        m.avatarTone || 'teal'
      );
    }
    if (list.length === 0) {
      pushMember('host-biggs', 'mrbiggs717o', '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.webp', 'navy');
    }
    return list.slice(0, 4);
  }, [listenerProfile, leaderboardProfiles, chatMessages, avatarLookup]);

  const latestChatMsg = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1] : null;
  const lastMyMessageId = useMemo(() => {
    if (!listenerProfile) return null;
    for (let i = displayedMessages.length - 1; i >= 0; i -= 1) {
      if (displayedMessages[i].profileId === listenerProfile.profileId) {
        return displayedMessages[i].id;
      }
    }
    return null;
  }, [displayedMessages, listenerProfile]);

  const filteredForumThreads = useMemo(() => {
    if (forumFilter === 'All') return forumThreads;
    return forumThreads.filter((t) => t.category === forumFilter);
  }, [forumThreads, forumFilter]);

  const selectedThread = useMemo(
    () => forumThreads.find((t) => t.id === selectedThreadId) || null,
    [forumThreads, selectedThreadId]
  );

  const filteredSuggestions = useMemo(() => {
    const base =
      suggestionFilter === 'All'
        ? suggestions
        : suggestions.filter((s) => s.category === suggestionFilter);
    const copy = [...base];
    copy.sort((a, b) => {
      if (suggestionSort === 'newest') {
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }
      return b.upvotes - a.upvotes || Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
    return copy;
  }, [suggestions, suggestionFilter, suggestionSort]);

  const allKnownHandles = useMemo(() => {
    const fromChat = chatMessages.map((m) => m.authorHandle).filter(Boolean);
    const fromNotes = wallNotes.map((n) => n.authorHandle).filter(Boolean);
    return Array.from(new Set([...leaderboardHandles, ...fromChat, ...fromNotes]));
  }, [leaderboardHandles, chatMessages, wallNotes]);

  const chatMentionSuggestions = useMemo(
    () => getMentionSuggestions(chatDraft, allKnownHandles),
    [chatDraft, allKnownHandles]
  );
  const noteMentionSuggestions = useMemo(
    () => getMentionSuggestions(noteDraft, allKnownHandles),
    [noteDraft, allKnownHandles]
  );
  const threadBodyMentionSuggestions = useMemo(
    () => getMentionSuggestions(newThreadBody, allKnownHandles),
    [newThreadBody, allKnownHandles]
  );
  const replyMentionSuggestions = useMemo(
    () => getMentionSuggestions(replyDraft, allKnownHandles),
    [replyDraft, allKnownHandles]
  );

  const dispatchMentionsForText = async (sourceType: MentionSourceType, text: string) => {
    if (!listenerProfile) return;
    const handles = extractMentionHandles(text);
    if (handles.length === 0) return;
    try {
      await dispatchMentionNotifications({
        fromProfile: listenerProfile,
        sourceType,
        text,
      });
      onMentionDispatched?.(handles.length);
    } catch {}
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || !chatDraft.trim() || sendingChat) return;
    const text = chatDraft;
    setSendingChat(true);
    try {
      if (activeCustomGroup) {
        if (myNormalizedHandle && !(activeCustomGroup.memberHandles || []).includes(myNormalizedHandle)) {
          addMembersToCreatorGroupChat(activeCustomGroup, [myNormalizedHandle]).catch(() => {});
        }
        await postGroupChatMessage({
          roomId: activeCustomGroup.roomId,
          profile: listenerProfile,
          content: text,
          replyToName: replyToAuthor || undefined,
        });
      } else {
        await postCommunityChatMessage({
          profile: listenerProfile,
          content: text,
          replyToName: replyToAuthor || undefined,
        });
      }
      setChatDraft('');
      setReplyToAuthor('');
      await dispatchMentionsForText('chat', text);
      await onRecordCommunityAction('post_chat');
      await onAwardEngagementPoints?.('post_chat', 'Live Chat Message', 25);
      onTriggerHaptic([8, 18]);
    } finally {
      setSendingChat(false);
    }
  };

  const handleCreateCreatorGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || creatingGroup) return;
    const cleanName = newGroupName.trim();
    if (cleanName.length < 2) {
      setGroupFormError('Enter a group name (at least 2 characters).');
      return;
    }
    setGroupFormError(null);
    setCreatingGroup(true);
    try {
      const invited = newGroupInvitesDraft
        .split(/[\s,]+/)
        .map((t) => normalizeGroupHandle(t))
        .filter(Boolean);
      const created = await createCreatorGroupChat({
        profile: listenerProfile,
        name: cleanName,
        description: newGroupDescription.trim() || undefined,
        visibility: newGroupVisibility,
        category: newGroupCategory,
        invitedHandles: invited,
      });
      if (created.visibility === 'private') {
        const nextUnlocked = Array.from(new Set([...unlockedPrivateIds, created.roomId]));
        setUnlockedPrivateIds(nextUnlocked);
        saveUnlockedPrivateGroupIds(nextUnlocked);
      }
      if (invited.length > 0) {
        await dispatchMentionsForText(
          'chat',
          `${invited.join(' ')} invited you to ${created.visibility === 'private' ? 'private' : 'public'} group "${created.name}"`
        );
      }
      setNewGroupName('');
      setNewGroupDescription('');
      setNewGroupInvitesDraft('');
      setShowCreateGroupForm(false);
      setActiveGroupId(created.roomId);
      setChatSubView('feed');
      onTriggerHaptic([10, 22, 12]);
      await onAwardEngagementPoints?.('create_group_chat', 'Created Creator Group Chat', 50);
    } catch {
      setGroupFormError('Could not create group right now. Try again in a moment.');
    } finally {
      setCreatingGroup(false);
    }
  };

  // Collab Offers → private group chat to negotiate, with the offer's author invited
  const handleStartOfferGroupNegotiation = async (offer: CollabOffer) => {
    if (!listenerProfile) return;
    const created = await startOfferGroupNegotiation({ profile: listenerProfile, offer });
    const nextUnlocked = Array.from(new Set([...unlockedPrivateIds, created.roomId]));
    setUnlockedPrivateIds(nextUnlocked);
    saveUnlockedPrivateGroupIds(nextUnlocked);
    await dispatchMentionsForText(
      'chat',
      `${offer.authorHandle} invited you to private deal chat "${created.name}"${
        created.inviteCode ? ` · code ${created.inviteCode}` : ''
      }`
    ).catch(() => {});
    setActiveDmThread(null);
    setActiveGroupId(created.roomId);
    setGroupChatMinimizedPersisted(false);
    setChatSubView('feed');
    onTriggerHaptic([10, 22, 12]);
  };

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let cancelled = false;
    ensureGuestAuth().then((uid) => {
      if (cancelled || !uid) return;
      setMyAuthUid(uid);
      unsub = subscribeMyDirectThreads(uid, setDmThreads);
    });
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  const dmOther = (t: DirectThread) => {
    const i = t.participantUids[0] === myAuthUid ? 1 : 0;
    return { name: t.participantNames[i] || 'Creator', handle: t.participantHandles[i] || '' };
  };

  const openDirectThreadInMessages = (thread: DirectThread) => {
    setActiveDmThread(thread);
    setSectionTab('chat');
    setChatSubView('room');
    onTriggerHaptic(8);
  };

  const handleInviteMemberToActiveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomGroup || !listenerProfile || invitingMember) return;
    const handles = inviteHandleDraft
      .split(/[\s,]+/)
      .map((h) => normalizeGroupHandle(h))
      .filter(Boolean);
    if (handles.length === 0) return;
    setInvitingMember(true);
    try {
      await addMembersToCreatorGroupChat(activeCustomGroup, handles);
      await dispatchMentionsForText(
        'chat',
        `${handles.join(' ')} invited to group "${activeCustomGroup.name}"`
      );
      setInviteHandleDraft('');
      setShowInviteInput(false);
      onTriggerHaptic([8, 18]);
    } finally {
      setInvitingMember(false);
    }
  };

  const handleCopyGroupInviteCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedInviteCode(true);
    onTriggerHaptic(8);
    window.setTimeout(() => setCopiedInviteCode(false), 1800);
  };

  const handlePinNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || !noteDraft.trim() || sendingNote) return;
    const text = noteDraft;
    setNoteError(null);
    setSendingNote(true);
    try {
      await postWallNote({
        profile: listenerProfile,
        noteTone,
        note: text,
        trackTag: attachTrackTag ? currentTrackTitle : undefined,
        pinType: notePinType,
        mediaUrl: noteMediaUrl.trim() || undefined,
      });
      setNoteDraft('');
      setNoteMediaUrl('');
      setNotePinType('note');
      await dispatchMentionsForText('note', text);
      await onRecordCommunityAction('leave_note');
      await onAwardEngagementPoints?.('post_ugc', 'Posted UGC on Social Wall', 60);
      onTriggerHaptic([8, 18]);
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Could not pin that note right now.');
    } finally {
      setSendingNote(false);
    }
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || !newThreadTitle.trim() || !newThreadBody.trim() || creatingThread) {
      return;
    }
    const text = newThreadBody;
    setCreatingThread(true);
    try {
      const createdId = await createForumThread({
        profile: listenerProfile,
        category: newThreadCategory,
        title: newThreadTitle,
        body: text,
      });
      setNewThreadTitle('');
      setNewThreadBody('');
      setShowNewThreadForm(false);
      setSelectedThreadId(createdId);
      await dispatchMentionsForText('forum_thread', text);
      await onRecordCommunityAction('forum_topic');
      await onAwardEngagementPoints?.('forum_thread', 'Posted Forum Topic (UGC)', 75);
      onTriggerHaptic([10, 20]);
    } finally {
      setCreatingThread(false);
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || !selectedThread || !replyDraft.trim() || sendingReply) return;
    const text = replyDraft;
    setSendingReply(true);
    try {
      await postForumReply({
        threadId: selectedThread.id,
        profile: listenerProfile,
        body: text,
      });
      setReplyDraft('');
      await dispatchMentionsForText('forum_reply', text);
      await onRecordCommunityAction('forum_topic');
      await onAwardEngagementPoints?.('forum_reply', 'Forum Reply Bonus', 35);
      onTriggerHaptic([8, 16]);
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpvoteThread = async (threadId: string) => {
    if (upvotedIds.includes(threadId)) return;
    const next = [...upvotedIds, threadId];
    setUpvotedIds(next);
    saveUpvotedThreadIds(next);
    onTriggerHaptic(8);
    await upvoteForumThread(threadId);
    await onAwardEngagementPoints?.('upvote_thread', 'Forum Upvote Bonus', 20);
  };

  const handleCreateSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerProfile || !sugTitle.trim() || !sugDetails.trim() || submittingSuggestion) {
      return;
    }
    setSubmittingSuggestion(true);
    try {
      await createCommunitySuggestion({
        profile: listenerProfile,
        category: sugCategory,
        title: sugTitle,
        details: sugDetails,
      });
      setSugTitle('');
      setSugDetails('');
      setShowSuggestionForm(false);
      await onRecordSuggestionCreated();
      onTriggerHaptic([10, 22]);
    } finally {
      setSubmittingSuggestion(false);
    }
  };

  const handleUpvoteSuggestion = async (suggestionId: string) => {
    if (upvotedSuggestionIds.includes(suggestionId)) return;
    const next = [...upvotedSuggestionIds, suggestionId];
    setUpvotedSuggestionIds(next);
    saveUpvotedSuggestionIds(next);
    onTriggerHaptic(8);
    await upvoteCommunitySuggestion(suggestionId);
    await onAwardEngagementPoints?.('upvote_suggestion', 'Suggestion Upvote Bonus', 20);
  };

  const toggleChatTapback = (msgId: string, emoji: string) => {
    setChatTapbacks((prev) => ({
      ...prev,
      [msgId]: prev[msgId] === emoji ? '' : emoji,
    }));
    setActiveTapbackMsgId(null);
    onTriggerHaptic(6);
  };

  const isSocialFeedMode =
    (sectionTab === 'chat' && (chatSubView === 'looks' || chatSubView === 'feed' || chatSubView === 'deals')) ||
    sectionTab === 'notes' ||
    sectionTab === 'forum' ||
    sectionTab === 'suggestions';
  const isSocialProfileMode =
    sectionTab === 'chat' &&
    (chatSubView === 'profile' || chatSubView === 'following' || chatSubView === 'followers');
  const isMessagesMode =
    sectionTab === 'chat' &&
    (chatSubView === 'room' || chatSubView === 'announcements' || chatSubView === 'mentions');

  const sectionTitle =
    sectionTab === 'chat'
      ? chatSubView === 'looks'
        ? 'WClub Social · Fits'
        : chatSubView === 'deals'
        ? 'Talent & Deals'
        : chatSubView === 'feed'
        ? 'WClub Social'
        : isSocialProfileMode
        ? listenerProfile?.handle || 'VIP Profile'
        : chatSubView === 'room'
        ? activeDmThread
          ? dmOther(activeDmThread).name
          : 'Private Messages'
        : chatSubView === 'announcements'
        ? 'Updates'
        : 'Activity'
      : sectionTab === 'leaderboard'
      ? 'Leaderboards'
      : sectionTab === 'analytics'
      ? 'Analytics'
      : sectionTab === 'notes'
      ? 'Wall Notes'
      : sectionTab === 'forum'
      ? 'Forum & Votes'
      : 'Feedback & Votes';

  const isHomeFeedActive =
    sectionTab === 'chat' && (chatSubView === 'looks' || chatSubView === 'feed' || chatSubView === 'deals');

  // ---------------------------------------------------------------------------
  // Twitter-style navigation (left sidebar on wide screens, drawer on phones)
  // ---------------------------------------------------------------------------
  const socialNavItems: Array<{
    id: string;
    label: string;
    meta: string;
    active: boolean;
    Icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
  }> = [
        {
          id: 'deals',
          label: 'Talent, Deals & UGC',
          meta: 'UGC ads · deals · talent',
          active: sectionTab === 'chat' && chatSubView === 'deals',
          Icon: Briefcase,
          onClick: () => {
            setSectionTab('chat');
            setChatSubView('deals');
            setShowAppMenu(false);
            onTriggerHaptic(5);
          },
        },
        {
          id: 'room',
          label: 'Messages',
          meta: dmThreads.length
            ? `${dmThreads.length} private ${dmThreads.length === 1 ? 'chat' : 'chats'}`
            : 'Private 1:1 messages',
          active: sectionTab === 'chat' && chatSubView === 'room',
          Icon: MessageSquare,
          onClick: () => {
            setSectionTab('chat');
            setChatSubView('room');
            setShowAppMenu(false);
            onTriggerHaptic(5);
          },
        },
        ...(leaderboardSlot
          ? [
              {
                id: 'leaderboard',
                label: 'Leaderboards',
                meta: `${leaderboardCount || leaderboardProfiles.length} ranked`,
                active: sectionTab === 'leaderboard',
                Icon: Trophy,
                onClick: () => navigateWallSubView('leaderboard'),
              },
            ]
          : []),
        ...(analyticsSlot
          ? [
              {
                id: 'analytics',
                label: 'Analytics',
                meta: `${totalSiteVisits.toLocaleString()} visits`,
                active: sectionTab === 'analytics',
                Icon: BarChart3,
                onClick: () => navigateWallSubView('analytics'),
              },
            ]
          : []),
        {
          id: 'forum',
          label: 'Forum & Votes',
          meta: `${forumThreads.length + suggestions.length} posts`,
          active: sectionTab === 'forum',
          Icon: MessagesSquare,
          onClick: () => navigateWallSubView('forum'),
        },
  ];

  const NAV_TONE_STYLES: Record<'yellow' | 'mint' | 'cobalt', { active: string; dot: string }> = {
    yellow: {
      active: 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18] shadow-[3px_3px_0_#1E1B18]',
      dot: 'bg-[#FFD23F]',
    },
    mint: {
      active: 'bg-[#34C786] text-[#151916] border-[#1E1B18] shadow-[3px_3px_0_#1E1B18]',
      dot: 'bg-[#34C786]',
    },
    cobalt: {
      active: 'bg-[#5EA2FF] text-[#14171F] border-[#1E1B18] shadow-[3px_3px_0_#1E1B18]',
      dot: 'bg-[#5EA2FF]',
    },
  };
  const NAV_TONE_CYCLE: Array<'yellow' | 'mint' | 'cobalt'> = ['yellow', 'mint', 'cobalt'];

  const renderSocialNav = () => (
    <nav aria-label="WClub Social sections" className="flex flex-col gap-1.5">
      {socialNavItems.map(({ id, label, meta, active, Icon, onClick }, idx) => {
        const tone = NAV_TONE_STYLES[NAV_TONE_CYCLE[idx % NAV_TONE_CYCLE.length]];
        return (
          <button
            key={id}
            type="button"
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            className={`w-full px-3 py-2.5 rounded-[10px] border-2 text-left flex items-center gap-3 cursor-pointer transition-all ${
              active
                ? `${tone.active} -translate-y-[1px]`
                : 'border-transparent hover:border-[#1E1B18]/25 hover:bg-[#FFFDF7] text-[#1B1815]'
            }`}
          >
            <span
              className={`w-8 h-8 rounded-[8px] border-[1.5px] border-[#1E1B18] flex items-center justify-center shrink-0 ${
                active ? 'bg-[#FFFDF7]/90 text-[#1B1815]' : `${tone.dot} text-[#1B1815]`
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
            </span>
            <span className="min-w-0">
              <span className="block text-[14.5px] font-extrabold leading-tight truncate">{label}</span>
              <span
                className={`block text-xs truncate tabular-nums font-medium ${
                  active ? 'text-[#1B1815]/80' : 'text-[#5C5346]'
                }`}
              >
                {meta}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );

  const openDealsView = () => {
    setSectionTab('chat');
    setChatSubView('deals');
    setShowAppMenu(false);
    onTriggerHaptic(5);
  };

  const activeDealsCount = ugcBookings.filter((b) => b.status !== 'completed').length;

  const myUgcStats = (() => {
    const pid = listenerProfile?.profileId;
    if (!pid) return { active: 0, completed: 0, earnedUsd: 0, reviews: 0 };
    const mine = ugcBookings.filter((b) => b.creatorProfileId === pid || b.ownerProfileId === pid);
    const completed = mine.filter((b) => b.status === 'completed');
    return {
      active: mine.length - completed.length,
      completed: completed.length,
      earnedUsd: completed
        .filter((b) => b.creatorProfileId === pid)
        .reduce((sum, b) => sum + (Number(b.creatorNetUsd) || 0), 0),
      reviews: profileReviews.filter((r) => r.targetProfileId === pid).length,
    };
  })();

  const renderGroupChatPanel = () => (
    <section
      aria-label="Live Group Chat"
      className={`rounded-[16px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_3px_0_rgba(30,27,24,0.12)] ${
        groupChatMinimized ? 'px-3 py-2.5' : 'p-3 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <MessageSquare className="w-4 h-4 text-[#1B1815] shrink-0" strokeWidth={2.4} />
          <h4 className="text-[14px] font-extrabold text-[#1B1815] truncate">
            {activeCustomGroup ? activeCustomGroup.name : 'Group Chat'}
          </h4>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-[#5C5346] tabular-nums whitespace-nowrap">
            {displayedMessages.length} msgs
          </span>
          <button
            type="button"
            onClick={() => {
              setGroupChatMinimizedPersisted(!groupChatMinimized);
              onTriggerHaptic(6);
            }}
            aria-expanded={!groupChatMinimized}
            aria-label={groupChatMinimized ? 'Expand Group Chat' : 'Minimize Group Chat'}
            title={groupChatMinimized ? 'Expand Group Chat' : 'Minimize Group Chat'}
            className={`px-2 py-1 min-h-[28px] rounded-[8px] border-[1.5px] border-[#1E1B18] shadow-[1.5px_1.5px_0_#1E1B18] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 active:translate-y-[1px] transition-all ${
              groupChatMinimized
                ? 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                : 'bg-[#FFFDF7] hover:bg-[#FFD23F]/45 text-[#1B1815]'
            }`}
          >
            {groupChatMinimized ? (
              <>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />
                <span>Expand</span>
              </>
            ) : (
              <>
                <Minus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />
                <span>Minimize</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!groupChatMinimized && (
        <>
          {/* Creator Group Chats Switcher Rail */}
          <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveGroupId('main');
              setShowInviteInput(false);
              onTriggerHaptic(6);
            }}
            className={`px-2.5 py-1 min-h-[32px] rounded-[9px] text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
              activeGroupId === 'main'
                ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
            }`}
          >
            <MessageSquare className="w-3 h-3" strokeWidth={2.2} />
            <span>The W Club</span>
          </button>

          {visibleCreatorGroups.map((group) => {
            const isSelected = activeGroupId === group.roomId;
            const isPriv = group.visibility === 'private';
            return (
              <button
                key={group.roomId}
                type="button"
                onClick={() => {
                  setActiveGroupId(group.roomId);
                  setShowInviteInput(false);
                  setShowCreateGroupForm(false);
                  onTriggerHaptic(6);
                }}
                className={`px-2.5 py-1 min-h-[32px] rounded-[9px] text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                  isSelected
                    ? isPriv
                      ? 'bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                      : 'bg-[#5EA2FF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                    : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                }`}
              >
                {isPriv ? (
                  <Lock className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                ) : (
                  <Globe className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                )}
                <span className="max-w-[110px] truncate">{group.name}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    isSelected ? 'text-[#1B1815]/75' : 'text-[#5C5346]'
                  }`}
                >
                  {group.memberCount}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setShowCreateGroupForm((prev) => !prev);
              setGroupFormError(null);
              onTriggerHaptic(8);
            }}
            className={`px-2.5 py-1 min-h-[32px] rounded-[9px] text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] ${
              showCreateGroupForm
                ? 'bg-[#5EA2FF] text-[#14171F]'
                : 'bg-[#5EA2FF]/85 hover:bg-[#5EA2FF] text-[#14171F]'
            }`}
          >
            <Plus className="w-3 h-3" strokeWidth={2.6} />
            <span>New Group</span>
          </button>
        </div>

        {/* Create Public or Private Creator Group Chat Form */}
        {showCreateGroupForm && (
          <form
            onSubmit={handleCreateCreatorGroup}
            className="rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18] shadow-[3px_3px_0_#1E1B18] p-3 space-y-2.5 animate-fadeIn"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-[#1B1815]">
                New Group Chat
              </div>
              <button
                type="button"
                onClick={() => setShowCreateGroupForm(false)}
                className="w-7 h-7 rounded-lg bg-[#FAF3E1] hover:bg-[#FFD23F] border border-[#1E1B18] inline-flex items-center justify-center text-[#1B1815] cursor-pointer shrink-0 transition-colors"
                aria-label="Close create group form"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {!listenerProfile ? (
              <div className="p-2.5 rounded-xl bg-[#FAF3E1] border border-[#1E1B18]/20 text-xs text-[#1B1815] space-y-2">
                <p>Create your User Profile first to host a group chat.</p>
                <button
                  type="button"
                  onClick={openSocialProfileTab}
                  className="px-3 py-1.5 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] font-extrabold cursor-pointer transition-all"
                >
                  Open User Profile
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNewGroupVisibility('public');
                      onTriggerHaptic(6);
                    }}
                    className={`rounded-xl p-2 text-left border transition-all cursor-pointer ${
                      newGroupVisibility === 'public'
                        ? 'bg-[#EEF6FF] border-[#007AFF] font-bold'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1 text-[11.5px] font-bold text-slate-900">
                      <Globe className="w-3 h-3 text-[#007AFF]" />
                      <span>Public</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewGroupVisibility('private');
                      onTriggerHaptic(6);
                    }}
                    className={`rounded-xl p-2 text-left border transition-all cursor-pointer ${
                      newGroupVisibility === 'private'
                        ? 'bg-[#F5F0FF] border-violet-600 font-bold'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1 text-[11.5px] font-bold text-slate-900">
                      <Lock className="w-3 h-3 text-violet-600" />
                      <span>Private</span>
                    </div>
                  </button>
                </div>

                <input
                  type="text"
                  maxLength={60}
                  required
                  value={newGroupName}
                  onChange={(e) => {
                    setNewGroupName(e.target.value);
                    setGroupFormError(null);
                  }}
                  placeholder="Group name (e.g. Nashville Producers)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={newGroupDescription}
                  onChange={(e) => setNewGroupDescription(e.target.value)}
                  placeholder="Short topic or vibe (optional)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                />

                <div className="flex items-center gap-1 flex-wrap">
                  {GROUP_CHAT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setNewGroupCategory(cat);
                        onTriggerHaptic(5);
                      }}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors border ${
                        newGroupCategory === cat
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={newGroupInvitesDraft}
                  onChange={(e) => setNewGroupInvitesDraft(e.target.value)}
                  placeholder={
                    newGroupVisibility === 'private'
                      ? 'Invite by @handle (optional)'
                      : 'Tag starting members by @handle (optional)'
                  }
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                />

                {groupFormError && (
                  <p className="text-xs font-medium text-rose-600">{groupFormError}</p>
                )}

                <button
                  type="submit"
                  disabled={creatingGroup || newGroupName.trim().length < 2}
                  className={`w-full py-2 min-h-[36px] rounded-[10px] text-xs font-extrabold border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] cursor-pointer disabled:opacity-45 transition-all ${
                    newGroupVisibility === 'private'
                      ? 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                      : 'bg-[#34C786] hover:bg-[#23B574] text-[#151916]'
                  }`}
                >
                  {creatingGroup
                    ? 'Creating...'
                    : newGroupVisibility === 'private'
                    ? 'Create Private Group'
                    : 'Create Public Group'}
                </button>
              </>
            )}
          </form>
        )}
      </div>

      {/* Active Custom Group Banner */}
      {activeCustomGroup && (
        <div
          className={`rounded-xl p-2.5 border space-y-2 ${
            activeCustomGroup.visibility === 'private'
              ? 'bg-[#F8F5FF] border-violet-200/80'
              : 'bg-[#F3F8FF] border-blue-200/80'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-bold uppercase ${
                    activeCustomGroup.visibility === 'private'
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#007AFF] text-white'
                  }`}
                >
                  {activeCustomGroup.visibility === 'private' ? (
                    <Lock className="w-2.5 h-2.5" />
                  ) : (
                    <Globe className="w-2.5 h-2.5" />
                  )}
                  <span>{activeCustomGroup.visibility}</span>
                </span>
                <span className="text-slate-500 tabular-nums">
                  {activeCustomGroup.memberCount}{' '}
                  {activeCustomGroup.memberCount === 1 ? 'member' : 'members'}
                </span>
              </div>
              {activeCustomGroup.description && (
                <p className="text-xs text-slate-600 mt-1 leading-snug">
                  {activeCustomGroup.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 shrink-0">
              {activeCustomGroup.visibility === 'private' && activeCustomGroup.inviteCode && (
                <button
                  type="button"
                  onClick={() => handleCopyGroupInviteCode(activeCustomGroup.inviteCode!)}
                  className="px-2 py-1 rounded-lg bg-white hover:bg-violet-50 border border-violet-200 text-[11px] font-mono font-bold text-violet-800 inline-flex items-center gap-1 cursor-pointer"
                  title="Copy private group invite code"
                >
                  {copiedInviteCode ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 text-violet-600" />
                  )}
                  <span>{copiedInviteCode ? 'Copied' : activeCustomGroup.inviteCode}</span>
                </button>
              )}

              {listenerProfile &&
                (activeCustomGroup.creatorProfileId === listenerProfile.profileId ||
                  activeCustomGroup.visibility === 'public') && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowInviteInput((prev) => !prev);
                      onTriggerHaptic(6);
                    }}
                    className="px-2 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3 h-3 text-[#007AFF]" />
                    <span>Invite</span>
                  </button>
                )}

              {listenerProfile &&
                activeCustomGroup.visibility === 'public' &&
                myNormalizedHandle &&
                !(activeCustomGroup.memberHandles || []).includes(myNormalizedHandle) && (
                  <button
                    type="button"
                    onClick={() => {
                      addMembersToCreatorGroupChat(activeCustomGroup, [myNormalizedHandle]).catch(
                        () => {}
                      );
                      onTriggerHaptic([8, 16]);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#007AFF] hover:bg-[#0066DD] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Join
                  </button>
                )}
            </div>
          </div>

          {showInviteInput && (
            <form
              onSubmit={handleInviteMemberToActiveGroup}
              className="flex items-center gap-1.5 pt-1.5 border-t border-slate-200/70 animate-fadeIn"
            >
              <input
                type="text"
                value={inviteHandleDraft}
                onChange={(e) => setInviteHandleDraft(e.target.value)}
                placeholder="Add @handle..."
                className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
              />
              <button
                type="submit"
                disabled={invitingMember || !inviteHandleDraft.trim()}
                className="px-2.5 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-45 shrink-0"
              >
                {invitingMember ? '...' : 'Add'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* iMessage Group Chat Stream */}
      <div className="h-[260px] @6xl:h-[300px] overflow-y-auto rounded-[18px] bg-white border border-slate-200/90 px-3 py-3 space-y-2 shadow-inner">
        <div className="text-center pb-1">
          <span className="text-[11.5px] font-medium text-slate-400">
            {activeCustomGroup
              ? `${activeCustomGroup.visibility === 'private' ? 'Private' : 'Public'} Group · ${activeCustomGroup.name}`
              : 'Group Chat · Today'}
          </span>
        </div>

        {displayedMessages.length === 0 ? (
          <div className="h-[180px] flex flex-col items-center justify-center text-center px-3 text-slate-500 space-y-2">
            <span className="w-10 h-10 rounded-full bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center">
              {activeCustomGroup?.visibility === 'private' ? (
                <Lock className="w-4 h-4 text-violet-600" strokeWidth={2.2} />
              ) : (
                <MessageSquare className="w-4 h-4" strokeWidth={2.2} />
              )}
            </span>
            <div className="text-xs font-semibold text-slate-900">
              {activeCustomGroup ? `Welcome to ${activeCustomGroup.name}` : 'Start the group chat'}
            </div>
            <p className="text-[11.5px] max-w-[220px] text-slate-500">
              {activeCustomGroup
                ? 'Drop the first message to kick off this group.'
                : 'Send a message below to talk live with listeners or drop a track request.'}
            </p>
          </div>
        ) : (
          displayedMessages.map((msg, idx) => {
            const isMine = listenerProfile?.profileId === msg.profileId;
            const prevMsg = idx > 0 ? displayedMessages[idx - 1] : null;
            const isSameSenderAsPrev =
              prevMsg !== null &&
              prevMsg.profileId === msg.profileId &&
              prevMsg.authorName === msg.authorName;
            const avatarUrl = resolveAvatarUrl(msg.profileId, msg.authorHandle);
            const tapback = chatTapbacks[msg.id];
            const showTapbackPicker = activeTapbackMsgId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} ${
                  isSameSenderAsPrev ? 'mt-0.5' : 'mt-2'
                }`}
              >
                {!isMine && !isSameSenderAsPrev && (
                  <div className="flex items-center gap-1 text-[11.5px] text-slate-400 ml-8 mb-0.5 max-w-full truncate">
                    <span className="font-semibold text-slate-600 truncate">{msg.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums shrink-0">{formatRelativeTime(msg.createdAt)}</span>
                  </div>
                )}

                <div
                  className={`flex items-end gap-1.5 max-w-[90%] ${
                    isMine ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  {!isMine && (
                    <div className="w-6 shrink-0">
                      <MemberAvatar
                        name={msg.authorName}
                        avatarDataUrl={avatarUrl}
                        tone={msg.avatarTone || 'navy'}
                        size="sm"
                      />
                    </div>
                  )}

                  <div className="relative group/bubble min-w-0">
                    {showTapbackPicker && (
                      <div
                        className={`absolute -top-11 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-slate-200 shadow-lg animate-fadeIn ${
                          isMine ? 'right-0' : 'left-0'
                        }`}
                      >
                        {CHAT_TAPBACKS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => toggleChatTapback(msg.id, emoji)}
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-sm cursor-pointer transition-transform hover:scale-115 ${
                              tapback === emoji ? 'bg-[#007AFF]/15' : 'hover:bg-slate-100'
                            }`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.replyToName && (
                      <div
                        className={`text-[11px] mb-1 px-2 py-0.5 rounded-full inline-block ${
                          isMine
                            ? 'bg-blue-50 text-[#007AFF] font-medium'
                            : 'bg-slate-100 text-slate-500 font-medium'
                        }`}
                      >
                        Replied to {msg.replyToName}
                      </div>
                    )}

                    <div
                      onClick={() =>
                        setActiveTapbackMsgId((curr) => (curr === msg.id ? null : msg.id))
                      }
                      className={`relative px-3 py-1.5 text-[12.5px] leading-snug break-words cursor-pointer transition-transform active:scale-[0.985] ${
                        isMine
                          ? 'bg-gradient-to-b from-[#1A8BFF] to-[#007AFF] text-white rounded-[18px] rounded-br-[5px] shadow-[0_2px_8px_rgba(0,122,255,0.28)]'
                          : 'bg-[#E9E9EB] text-[#111318] rounded-[18px] rounded-bl-[5px]'
                      }`}
                    >
                      <p>{renderTextWithMentions(msg.content, isMine)}</p>

                      {tapback && (
                        <span
                          className={`absolute -top-2.5 ${
                            isMine ? '-left-2' : '-right-2'
                          } w-5 h-5 rounded-full flex items-center justify-center text-[11px] shadow-sm border-2 border-white ${
                            isMine ? 'bg-[#E9E9EB]' : 'bg-[#007AFF]'
                          }`}
                        >
                          {tapback}
                        </span>
                      )}
                    </div>

                    <div
                      className={`mt-0.5 flex items-center gap-2 text-[11px] font-medium text-slate-400 ${
                        isMine ? 'justify-end pr-1' : 'justify-start pl-1'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveTapbackMsgId((curr) => (curr === msg.id ? null : msg.id))
                        }
                        className="inline-flex items-center gap-0.5 hover:text-[#007AFF] cursor-pointer transition-colors"
                      >
                        <SmilePlus className="w-3 h-3" />
                        <span>React</span>
                      </button>
                      {!isMine && listenerProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            const h = msg.authorHandle.startsWith('@')
                              ? msg.authorHandle
                              : `@${msg.authorHandle}`;
                            setReplyToAuthor(`${msg.authorName} (${h})`);
                            if (!chatDraft.toLowerCase().includes(h.toLowerCase())) {
                              setChatDraft((prev) => `${h} ${prev}`);
                            }
                            onTriggerHaptic(6);
                          }}
                          className="inline-flex items-center gap-0.5 hover:text-[#007AFF] cursor-pointer transition-colors"
                        >
                          <Reply className="w-3 h-3" />
                          <span>Reply</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isMine && msg.id === lastMyMessageId && (
                  <span className="text-[11px] font-medium text-slate-400 pr-1 mt-0.5">
                    Delivered
                  </span>
                )}
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* iMessage Bottom Composer */}
      {listenerProfile ? (
        <form onSubmit={handleSendChat} className="space-y-1.5">
          {replyToAuthor && (
            <div className="flex items-center justify-between text-[11.5px] px-2.5 py-1 rounded-xl bg-[#EEF6FF] text-[#0066DD] border border-[#007AFF]/20">
              <span className="truncate">Replying to {replyToAuthor}</span>
              <button
                type="button"
                onClick={() => setReplyToAuthor('')}
                className="font-semibold hover:underline cursor-pointer ml-2 shrink-0"
              >
                Cancel
              </button>
            </div>
          )}

          {chatMentionSuggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 px-0.5">
              {chatMentionSuggestions.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setChatDraft((prev) => applyMentionSuggestion(prev, h))}
                  className="lg-pill lg-silver px-2 py-0.5 text-[11.5px] font-semibold cursor-pointer"
                >
                  {h}
                </button>
              ))}
            </div>
          )}

          <div className="lg-imessage-bar rounded-full pl-3.5 pr-1 py-1 flex items-center gap-1.5">
            <input
              type="text"
              maxLength={500}
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder={
                activeCustomGroup
                  ? `Message ${activeCustomGroup.name}...`
                  : `Message as ${listenerProfile.displayName}...`
              }
              className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatDraft.trim()}
              aria-label="Send message"
              className="lg-pill lg-blue-send w-8 h-8 min-h-[32px] min-w-[32px] cursor-pointer disabled:opacity-40 shrink-0"
            >
              <ArrowUp className="w-3.5 h-3.5 text-white" strokeWidth={2.8} />
            </button>
          </div>
        </form>
      ) : (
        <div className="p-2.5 rounded-xl bg-[#FFFDF7] border border-[#1E1B18]/15 text-xs text-slate-700 flex items-center justify-between gap-2">
          <span>Create a profile to chat.</span>
          <button
            type="button"
            onClick={openSocialProfileTab}
            className="px-2.5 py-1 rounded-lg bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
          >
            Profile
          </button>
        </div>
      )}
        </>
      )}
    </section>
  );

  const renderSocialRail = () => (
    <section
      aria-label="Talent, Deals & UGC"
      className="rounded-[16px] bg-[#FAF3E1] border-2 border-[#1E1B18]/25 shadow-[3px_3px_0_rgba(30,27,24,0.12)] p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-[15px] font-extrabold text-[#1B1815]">Talent, Deals &amp; UGC</h4>
        <span className="text-xs text-[#5C5346] font-bold tabular-nums">{activeDealsCount} active</span>
      </div>

      {/* Your UGC Analytics */}
      {listenerProfile ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: 'Active deals', value: String(myUgcStats.active) },
              { label: 'Completed', value: String(myUgcStats.completed) },
              { label: 'Earned', value: `$${Math.round(myUgcStats.earnedUsd).toLocaleString()}` },
              { label: 'Reviews', value: String(myUgcStats.reviews) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-[10px] bg-[#FFFDF7] border-[1.5px] border-[#1E1B18]/20 px-2.5 py-1.5"
              >
                <div className="text-base font-extrabold tabular-nums text-[#1B1815] leading-tight">
                  {stat.value}
                </div>
                <div className="text-[11px] text-[#5C5346] font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAppMenu(false);
              openSocialProfileTab();
            }}
            className="text-xs font-extrabold text-[#0D2F8A] hover:underline cursor-pointer"
          >
            Full UGC analytics →
          </button>
        </div>
      ) : (
        <p className="text-xs text-[#5C5346]">
          Create your profile to track your deals and earnings.
        </p>
      )}

      {/* Live Offers + Marketplace Action */}
      <div className="pt-2.5 border-t border-[#1E1B18]/15 space-y-2">
        {railOffers.length === 0 ? (
          <p className="text-xs text-[#5C5346]">
            Review UGC deals, post a collab offer, or browse verified creators.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {railOffers.map((offer) => (
              <li key={offer.offerId}>
                <button
                  type="button"
                  onClick={openDealsView}
                  className="w-full text-left rounded-[10px] bg-[#FFFDF7] border-[1.5px] border-[#1E1B18]/20 hover:border-[#1E1B18] px-3 py-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1B1815] truncate">{offer.title}</span>
                    <CollabStatusBadge status={offer.status} />
                  </div>
                  <div className="text-xs text-[#5C5346] truncate">
                    {offer.authorHandle}
                    {offer.budgetLabel ? ` · ${offer.budgetLabel}` : ''}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <CrayonTileButton
          tileColor="cobalt"
          compact
          onClick={openDealsView}
          className="w-full"
        >
          Open Talent, Deals &amp; UGC
        </CrayonTileButton>
      </div>
    </section>
  );

  return (
    <div
      ref={containerRef}
      className="wclub-social-root @container relative rounded-2xl sm:rounded-[26px] topographic-paper-bg border-2 border-[#1E1B18]/20 text-[#1B1815] animate-fadeIn overflow-x-clip"
    >
      <div className="flex items-start">
      {/* WIDE: left sidebar with every Social section */}
      <aside className="hidden @3xl:block w-52 @5xl:w-60 shrink-0 self-stretch border-r-2 border-[#1E1B18]/15 bg-[#FAF3E1]/85 p-2.5 @5xl:p-3">
        <div className="sticky top-3 space-y-3">
          <div className="px-2.5 pt-1 flex items-center gap-2">
            <img
              src="/assets/aistudio/thewclubbiggs_logo.webp"
              alt="WClub Social"
              draggable={false}
              className="w-8 h-8 object-contain shrink-0 select-none drop-shadow-[0_1px_1px_rgba(27,24,21,0.2)]"
            />
            <span className="text-lg font-extrabold text-[#1B1815] tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              WClub Social
            </span>
          </div>
          {renderSocialNav()}
        </div>
      </aside>

      <div className="flex-1 min-w-0">
      {/* DRESS-UP STYLE TOP BAR: [Menu]   [★ Starburst]   [Bell] */}
      <header className="sticky top-0 z-20 bg-[#FAF3E1]/95 backdrop-blur-md border-b border-[#1E1B18]/15 px-3 sm:px-4 pt-2.5 sm:pt-3.5 pb-2 sm:pb-2.5 flex items-center justify-between gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(5);
            setShowAppMenu((prev) => !prev);
          }}
          aria-label="Open WClub Social channels"
          aria-expanded={showAppMenu}
          className={`@3xl:invisible w-11 h-11 rounded-[10px] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex items-center justify-center cursor-pointer transition-transform active:translate-y-[1px] shrink-0 ${
            showAppMenu
              ? 'bg-[#FFD23F] text-[#1B1815]'
              : 'bg-[#FFFDF7] hover:bg-[#FFD23F]/45 text-[#1B1815]'
          }`}
        >
          {showAppMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(5);
            setShowAppMenu(false);
            setSectionTab('chat');
            setChatSubView('feed');
          }}
          aria-label="WClub Social Home"
          className="flex flex-col items-center justify-center bg-transparent border-0 p-0.5 cursor-pointer group"
        >
          <img
            src="/assets/aistudio/thewclubbiggs_logo.webp"
            alt="WClub Social"
            draggable={false}
            className="w-10 h-10 object-contain select-none transition-transform duration-200 group-hover:scale-105 drop-shadow-[0_1px_1px_rgba(27,24,21,0.22)]"
          />
          {!isHomeFeedActive && (
            <span className="text-[12px] font-extrabold text-[#5C5346] leading-none mt-0.5">
              {sectionTitle.replace('Social Feed · ', '')}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onTriggerHaptic(5);
            setShowAppMenu(false);
            setSectionTab('chat');
            setChatSubView(chatSubView === 'mentions' ? 'announcements' : 'mentions');
          }}
          aria-label="Activity and Notifications"
          className={`relative w-11 h-11 rounded-[10px] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] flex items-center justify-center cursor-pointer transition-transform active:translate-y-[1px] shrink-0 ${
            sectionTab === 'chat' &&
            (chatSubView === 'mentions' || chatSubView === 'announcements')
              ? 'bg-[#5EA2FF] text-[#14171F]'
              : 'bg-[#FFFDF7] hover:bg-[#5EA2FF]/35 text-[#1B1815]'
          }`}
        >
          <Bell className="w-[19px] h-[19px]" fill="currentColor" />
          {totalUnreadAlerts > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#FFD23F] border-[1.5px] border-[#1E1B18] text-[#1B1815] text-[11px] font-extrabold flex items-center justify-center tabular-nums">
              {totalUnreadAlerts}
            </span>
          )}
        </button>
      </header>

      {/* DRESS-UP YELLOW · GREEN · BLUE 3-TAB BAR: FITS · FOR YOU · PROFILE */}
      <div
        role="tablist"
        aria-label="WClub Social tabs"
        className="grid grid-cols-3 gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1]/90"
      >
        {(
          [
            {
              id: 'looks',
              label: 'Fits',
              tileColor: 'yellow' as CrayonTileColor,
              active: sectionTab === 'chat' && chatSubView === 'looks',
              onClick: () => {
                setSectionTab('chat');
                setChatSubView('looks');
                setShowAppMenu(false);
                onTriggerHaptic(5);
              },
            },
            {
              id: 'for-you',
              label: 'For You',
              tileColor: 'mint' as CrayonTileColor,
              active: sectionTab === 'chat' && chatSubView === 'feed',
              onClick: () => {
                setSectionTab('chat');
                setChatSubView('feed');
                setFeedTab('for-you');
                setShowAppMenu(false);
                onTriggerHaptic(5);
              },
            },
            {
              id: 'profile',
              label: 'Profile',
              tileColor: 'cobalt' as CrayonTileColor,
              active: sectionTab === 'chat' && isSocialProfileMode,
              onClick: () => {
                openSocialProfileTab();
              },
            },
          ] as const
        ).map(({ id, label, tileColor, active, onClick }) => (
          <CrayonTileButton
            key={id}
            role="tab"
            aria-selected={active}
            tileColor={tileColor}
            active={active}
            compact
            onClick={onClick}
            className={`w-full ${active ? 'opacity-100' : 'opacity-80 hover:opacity-100'}`}
          >
            <span>{label}</span>
          </CrayonTileButton>
        ))}
      </div>

      {/* CLEAN SLIDE-DOWN CHANNELS DRAWER (All Mini-Ecosystem Rooms Integrated Inside WClub Social) */}
      {/* PHONE: Twitter-style slide-out drawer with every Social section + analytics & marketplace */}
      {showAppMenu && (
        <div
          className="wclub-social-drawer @3xl:hidden fixed inset-0 z-50 flex animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-label="WClub Social menu"
        >
          <div className="wclub-social-drawer-panel w-[86%] max-w-[340px] h-full topographic-paper-bg border-r-2 border-[#1E1B18] shadow-2xl overflow-y-auto p-3.5 pb-10 space-y-4">
            <div className="flex items-center justify-between px-1 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src="/assets/aistudio/thewclubbiggs_logo.webp"
                  alt="WClub Social"
                  draggable={false}
                  className="w-8 h-8 object-contain shrink-0 select-none drop-shadow-[0_1px_1px_rgba(27,24,21,0.2)]"
                />
                <span className="text-base font-extrabold text-[#1B1815] truncate">WClub Social</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAppMenu(false)}
                aria-label="Close menu"
                className="w-10 h-10 rounded-[10px] border-2 border-[#1E1B18] bg-[#FAF3E1] hover:bg-[#FFD23F] flex items-center justify-center shrink-0 cursor-pointer shadow-[2px_2px_0_#1E1B18]"
              >
                <X className="w-5 h-5 text-[#1B1815]" />
              </button>
            </div>
            {renderSocialNav()}
            {renderSocialRail()}
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setShowAppMenu(false)}
            className="wclub-social-drawer-backdrop flex-1 bg-black/45 backdrop-blur-[2px] cursor-default"
          />
        </div>
      )}

      {/* SUB-TABS WHEN IN MESSAGES / NOTIFICATIONS (YELLOW · BLUE · GREEN) */}
      {isMessagesMode && (
        <div className="px-3 sm:px-4 py-2.5 border-b-2 border-[#1E1B18]/12 bg-[#FAF3E1]/80 flex flex-wrap items-center gap-2">
          <CrayonTileButton
            tileColor="yellow"
            compact
            active={chatSubView === 'room'}
            onClick={() => {
              setChatSubView('room');
              onTriggerHaptic(5);
            }}
            className={chatSubView === 'room' ? '' : 'opacity-80 hover:opacity-100'}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Messages{dmThreads.length ? ` (${dmThreads.length})` : ''}</span>
          </CrayonTileButton>

          <CrayonTileButton
            tileColor="cobalt"
            compact
            active={chatSubView === 'announcements'}
            onClick={() => {
              setChatSubView('announcements');
              onTriggerHaptic(5);
            }}
            className={chatSubView === 'announcements' ? '' : 'opacity-80 hover:opacity-100'}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>Updates ({OFFICIAL_ANNOUNCEMENTS.length})</span>
          </CrayonTileButton>

          <CrayonTileButton
            tileColor="mint"
            compact
            active={chatSubView === 'mentions'}
            onClick={() => {
              setChatSubView('mentions');
              onTriggerHaptic(5);
            }}
            className={chatSubView === 'mentions' ? '' : 'opacity-80 hover:opacity-100'}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              Activity
              {totalUnreadAlerts > 0
                ? ` (${totalUnreadAlerts})`
                : mentionNotifications.length > 0
                ? ` (${mentionNotifications.length})`
                : ''}
            </span>
          </CrayonTileButton>
        </div>
      )}

      {/* SECTION 1: WCLUB SOCIAL 3D LOOKS GRID, FEED, DEALS, PROFILE & GROUP CHAT */}
      {sectionTab === 'chat' && (
        <div
          className={
            chatSubView === 'looks' ||
            chatSubView === 'feed' ||
            chatSubView === 'deals' ||
            chatSubView === 'following' ||
            chatSubView === 'followers' ||
            chatSubView === 'profile'
              ? 'overflow-visible'
              : 'p-3.5 sm:p-4 space-y-3.5 pb-20 overflow-visible'
          }
        >
          {chatSubView === 'looks' ? (
            <WClubSocialLooksGrid
              listenerProfile={listenerProfile}
              onNavigateModal={onNavigateModal}
              onTriggerHaptic={onTriggerHaptic}
              onRecordCommunityAction={onRecordCommunityAction}
            />
          ) : chatSubView === 'feed' ||
          chatSubView === 'deals' ||
          chatSubView === 'following' ||
          chatSubView === 'followers' ||
          chatSubView === 'profile' ? (
            <>
              {chatSubView === 'feed' && (
                <div className="p-3.5 sm:p-4 space-y-3 border-b-2 border-[#1E1B18]/15 bg-[#FAF3E1]/55 overflow-visible">
                  {/* Shared-Surface Spaces Voice Chat Morph Stage (unclipped) */}
                  <div className="overflow-visible relative z-20">
                    <VoiceChatMorphCard
                      listenerProfile={listenerProfile}
                      leaderboardProfiles={leaderboardProfiles}
                      chatMessages={chatMessages}
                      currentTrackTitle={currentTrackTitle}
                      onTriggerHaptic={onTriggerHaptic}
                    />
                  </div>

                  {/* Mobile / narrow fallback for Group Chat (moves to right sidebar aside on @5xl+) */}
                  <div className="@5xl:hidden">{renderGroupChatPanel()}</div>
                </div>
              )}

              <VipSocialFeedPanel
                mode={chatSubView}
                feedView={feedTab}
                onChangeMode={(next) => {
                  setChatSubView(next);
                  onTriggerHaptic(6);
                }}
                wallNotes={wallNotes}
                listenerProfile={listenerProfile}
                allProfiles={leaderboardProfiles}
                profileReviews={profileReviews}
                ugcBookings={ugcBookings}
                currentTrackTitle={currentTrackTitle}
                composerOpen={fitComposerOpen}
                onOpenComposer={() => setFitComposerOpen(true)}
                onCloseComposer={() => setFitComposerOpen(false)}
                onSelectProfile={onSelectProfile}
                onNavigateModal={onNavigateModal}
                onTriggerHaptic={onTriggerHaptic}
                onRecordCommunityAction={onRecordCommunityAction}
                talentMarketSlot={talentMarketSlot}
                renderTalentMarket={renderTalentMarket}
                userProfileSlot={profileSlot}
                ownProfileResetKey={ownProfileResetNonce}
                onStartOfferGroupNegotiation={handleStartOfferGroupNegotiation}
                onOpenDirectThread={openDirectThreadInMessages}
              />
            </>
          ) : chatSubView === 'announcements' ? (
            <div className="space-y-3 animate-fadeIn">
              {OFFICIAL_ANNOUNCEMENTS.map((ann, idx) => {
                const ctaColor =
                  idx % 3 === 0
                    ? 'bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815]'
                    : idx % 3 === 1
                    ? 'bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F]'
                    : 'bg-[#34C786] hover:bg-[#23B574] text-[#151916]';
                return (
                  <article
                    key={ann.id}
                    className="rounded-2xl border-2 border-[#1E1B18]/20 bg-[#FFFDF7] shadow-[2px_3px_0_rgba(30,27,24,0.1)] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#5C5346]">
                      <span className="font-extrabold text-[#1B1815]">{ann.category}</span>
                      <span>{ann.dateLabel}</span>
                    </div>
                    <h4
                      className="text-sm sm:text-[15px] font-extrabold text-[#1B1815] leading-snug"
                      style={{ fontFamily: 'var(--font-heading)' }}
                    >
                      {ann.title}
                    </h4>
                    <p className="text-xs text-[#5C5346] leading-relaxed">{ann.body}</p>
                    {ann.ctaLabel && ann.ctaModal && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (ann.ctaModal === 'profile') {
                              openSocialProfileTab();
                            } else {
                              onNavigateModal(ann.ctaModal!);
                              onTriggerHaptic(8);
                            }
                          }}
                          className={`${ctaColor} border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] rounded-[10px] px-4 py-2 min-h-[38px] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap active:translate-y-[1px] transition-all`}
                        >
                          <span>{ann.ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : chatSubView === 'mentions' ? (
            <DressUpActivityFeed
              unreadMentionCount={unreadMentionCount}
              totalMentionCount={mentionNotifications.length}
              onOpenDressUp={() => onNavigateModal('shop')}
              onTriggerHaptic={onTriggerHaptic}
              mentionsContent={
                <div className="space-y-3 animate-fadeIn">
                  {unreadMentionCount > 0 && onMarkAllMentionsRead && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          onMarkAllMentionsRead(
                            mentionNotifications.filter((n) => !n.isRead).map((n) => n.id)
                          )
                        }
                        className="rounded-[10px] bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] px-3.5 py-2 min-h-[38px] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap active:translate-y-[1px] transition-all"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                        <span>Mark All Read ({unreadMentionCount})</span>
                      </button>
                    </div>
                  )}

                  {!listenerProfile ? (
                    <div className="p-4 rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20 text-xs text-[#1B1815] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Create your User Profile so others can @mention your handle in Group Chat.
                      </span>
                      <button
                        type="button"
                        onClick={openSocialProfileTab}
                        className="px-3.5 py-1.5 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] font-extrabold cursor-pointer shrink-0 transition-all"
                      >
                        Open User Profile
                      </button>
                    </div>
                  ) : mentionNotifications.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-[#F5F7FB] text-center space-y-2 text-slate-500">
                      <Bell className="w-6 h-6 mx-auto text-slate-400" />
                      <div className="text-sm font-semibold text-slate-900">No @mentions yet</div>
                      <p className="text-xs max-w-xs mx-auto">
                        When someone tags {listenerProfile.handle} in Group Chat, Wall Notes, or the
                        Forum, it lands right here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-0.5">
                      {mentionNotifications.map((notif) => (
                        <div
                          key={notif.id}
                          className={`rounded-[20px] border p-3.5 flex items-start justify-between gap-3 ${
                            notif.isRead
                              ? 'bg-[#F6F8FC] border-slate-200/80 text-slate-700'
                              : 'bg-[#EEF6FF] border-[#007AFF]/35 text-slate-900'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <MemberAvatar
                              name={notif.fromName}
                              avatarDataUrl={resolveAvatarUrl(undefined, notif.fromHandle)}
                              tone={notif.fromAvatarTone || 'navy'}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500">
                                <strong className="text-slate-900">{notif.fromName}</strong>
                                <span>{notif.fromHandle}</span>
                                <span aria-hidden="true">·</span>
                                <span>{notif.sourceType.replace('_', ' ')}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatRelativeTime(notif.createdAt)}</span>
                              </div>
                              <p className="text-xs mt-1 leading-relaxed text-slate-800">
                                {notif.snippet}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const h = notif.fromHandle.startsWith('@')
                                  ? notif.fromHandle
                                  : `@${notif.fromHandle}`;
                                setReplyToAuthor(`${notif.fromName} (${h})`);
                                setChatDraft((prev) =>
                                  prev.toLowerCase().includes(h.toLowerCase()) ? prev : `${h} ${prev}`
                                );
                                setGroupChatMinimizedPersisted(false);
                                setChatSubView('feed');
                                if (!notif.isRead && onMarkMentionRead) {
                                  onMarkMentionRead(notif.id);
                                }
                                onTriggerHaptic(6);
                              }}
                              className="rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] px-3 py-1.5 min-h-[34px] text-xs font-extrabold cursor-pointer whitespace-nowrap active:translate-y-[1px] transition-all"
                            >
                              Reply in Chat
                            </button>
                            {!notif.isRead && onMarkMentionRead && (
                              <button
                                type="button"
                                onClick={() => onMarkMentionRead(notif.id)}
                                className="rounded-lg bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] px-3 py-1 min-h-[32px] text-xs font-extrabold cursor-pointer whitespace-nowrap active:translate-y-[1px] transition-all"
                              >
                                Mark Read
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              }
            />
          ) : (
            <div className="space-y-3 animate-fadeIn">
              {/* Private 1:1 Direct Messages Only */}
              {!listenerProfile ? (
                <div className="p-5 rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20 text-xs text-[#1B1815] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-[#1B1815]">Private Messages</div>
                    <p className="text-xs text-[#5C5346] mt-0.5">
                      Create your User Profile to send and receive private 1:1 messages.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openSocialProfileTab}
                    className="px-3.5 py-2 rounded-lg bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] font-extrabold cursor-pointer shrink-0 transition-all"
                  >
                    Open User Profile
                  </button>
                </div>
              ) : dmThreads.length === 0 ? (
                <div className="p-7 rounded-2xl bg-[#FAF3E1] border-2 border-[#1E1B18]/20 text-center space-y-3">
                  <span className="w-11 h-11 rounded-xl bg-[#34C786] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-[#151916] inline-flex items-center justify-center">
                    <Lock className="w-5 h-5" strokeWidth={2.4} />
                  </span>
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-[#1B1815]">
                      No private messages yet
                    </div>
                    <p className="text-xs text-[#5C5346] max-w-xs mx-auto">
                      Start a private 1:1 thread from any creator profile or Talent &amp; Deals offer. Group chat and Spaces now live on the For You tab.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <CrayonTileButton
                      tileColor="cobalt"
                      compact
                      onClick={() => {
                        setChatSubView('deals');
                        onTriggerHaptic(5);
                      }}
                    >
                      <span>Browse Talent &amp; Deals</span>
                    </CrayonTileButton>
                    <CrayonTileButton
                      tileColor="mint"
                      compact
                      onClick={() => {
                        setChatSubView('feed');
                        setFeedTab('for-you');
                        onTriggerHaptic(5);
                      }}
                    >
                      <span>Go to For You</span>
                    </CrayonTileButton>
                  </div>
                </div>
              ) : (
                <>
                  {/* Private 1:1 Threads Switcher Rail */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dmThreads.map((t) => {
                      const o = dmOther(t);
                      const currentThread = activeDmThread || dmThreads[0];
                      const isSelected = currentThread?.threadId === t.threadId;
                      return (
                        <button
                          key={t.threadId}
                          type="button"
                          onClick={() => {
                            setActiveDmThread(t);
                            onTriggerHaptic(6);
                          }}
                          className={`px-3 py-1.5 min-h-[36px] rounded-[10px] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                            isSelected
                              ? 'bg-[#34C786] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18]'
                              : 'bg-[#FFFDF7] text-[#5C5346] border border-[#1E1B18]/20 hover:border-[#1E1B18] hover:text-[#1B1815]'
                          }`}
                          aria-label={`Private chat with ${o.name}`}
                        >
                          <AtSign className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                          <span className="max-w-[140px] truncate">{o.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const currentThread = activeDmThread || dmThreads[0];
                    if (!currentThread) return null;
                    return (
                      <DirectThreadView
                        thread={currentThread}
                        me={listenerProfile}
                        other={dmOther(currentThread)}
                        onTriggerHaptic={onTriggerHaptic}
                      />
                    );
                  })()}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: WALL NOTES PINBOARD */}
      {sectionTab === 'notes' && (
        <div className="space-y-4">
          <form
            onSubmit={handlePinNote}
            className="rounded-[24px] bg-white/92 border border-white p-4 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.14)] space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  className="text-base font-bold text-slate-900"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  Pin a Note to the Wall
                </h3>
                <p className="text-xs text-slate-500">
                  Shoutouts, clip drops &amp; track moments · +60 Club Points
                </p>
              </div>

              {/* Bubble Color Swatches */}
              <div className="flex items-center gap-1.5">
                {TOY_TONE_OPTIONS.map((opt) => {
                  const accent = NOTE_CARD_ACCENTS[opt.tone];
                  return (
                    <button
                      key={opt.tone}
                      type="button"
                      title={`${opt.label} bubble`}
                      onClick={() => {
                        setNoteTone(opt.tone);
                        onTriggerHaptic(6);
                      }}
                      className={`w-6 h-6 rounded-full bg-gradient-to-br ${accent.swatch} border border-white shadow-sm cursor-pointer flex items-center justify-center transition-transform ${
                        noteTone === opt.tone
                          ? 'ring-2 ring-[#007AFF] ring-offset-1 scale-110'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {noteTone === opt.tone && (
                        <Check
                          className={`w-3 h-3 ${
                            opt.tone === 'tan' || opt.tone === 'sand'
                              ? 'text-slate-900'
                              : 'text-white'
                          }`}
                          strokeWidth={2.8}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {listenerProfile ? (
              <>
                {/* Liquid Glass Pin Category Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'note', label: 'Wall Note' },
                      { id: 'clip', label: 'TikTok / YT Clip' },
                      { id: 'battle', label: 'Battle Moment' },
                      { id: 'fan_art', label: 'Fan Art' },
                    ] as const
                  ).map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => {
                        setNotePinType(pt.id);
                        onTriggerHaptic(6);
                      }}
                      className={`lg-pill px-3.5 py-1.5 min-h-[38px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        notePinType === pt.id ? 'lg-sunset' : 'lg-silver'
                      }`}
                    >
                      {pt.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  maxLength={280}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Write a note, shoutout, clip caption, or @handle mention..."
                  className="w-full rounded-2xl border border-slate-200 bg-[#F7F9FC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF] focus:bg-white resize-none transition-colors"
                />

                {noteMentionSuggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] text-slate-500">Tag:</span>
                    {noteMentionSuggestions.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setNoteDraft((prev) => applyMentionSuggestion(prev, h))}
                        className="lg-pill lg-silver px-2.5 py-1 text-[13px] font-semibold cursor-pointer"
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                )}

                <input
                  type="url"
                  maxLength={300}
                  value={noteMediaUrl}
                  onChange={(e) => setNoteMediaUrl(e.target.value)}
                  placeholder="Optional TikTok / YouTube / X link (https://...)"
                  className="w-full rounded-full border border-slate-200 bg-[#F7F9FC] px-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF] focus:bg-white transition-colors"
                />
                {noteError && (
                  <p role="alert" className="text-xs font-semibold text-rose-700">{noteError}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {/* Authentic Liquid Glass Switch from IMG_3664.jpeg */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={attachTrackTag}
                    onClick={() => {
                      setAttachTrackTag((prev) => !prev);
                      onTriggerHaptic(6);
                    }}
                    className="inline-flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer min-h-[36px]"
                  >
                    <span className="lg-switch-track" data-checked={attachTrackTag ? 'true' : 'false'}>
                      <span className="lg-switch-thumb" />
                    </span>
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Disc3 className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
                      <span className="truncate max-w-[200px]">
                        Tag: {currentTrackTitle}
                      </span>
                    </span>
                  </button>

                  <button
                    type="submit"
                    disabled={sendingNote || !noteDraft.trim()}
                    className="lg-pill lg-obsidian pl-2.5 pr-4 py-2 min-h-[42px] text-xs font-semibold cursor-pointer disabled:opacity-45 gap-2 whitespace-nowrap"
                  >
                    <span className="lg-icon-lens w-6 h-6">
                      <StickyNote className="w-3.5 h-3.5 text-amber-200" strokeWidth={2.2} />
                    </span>
                    <span>{sendingNote ? 'Pinning...' : 'Pin to Wall'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="p-3.5 rounded-2xl bg-[#F2F5FB] text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                <span>Create a User Profile to pin notes on the wall.</span>
                <button
                  type="button"
                  onClick={openSocialProfileTab}
                  className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
                >
                  Open User Profile
                </button>
              </div>
            )}
          </form>

          {wallNotes.length === 0 ? (
            <div className="rounded-[24px] bg-white/90 border border-white p-8 text-center text-xs text-slate-500">
              No wall notes yet — pin the first one above.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {wallNotes.map((item) => {
                const style = NOTE_CARD_ACCENTS[item.noteTone] || NOTE_CARD_ACCENTS.teal;
                const isDarkBubble = item.noteTone !== 'tan' && item.noteTone !== 'sand';
                return (
                  <div
                    key={item.id}
                    className={`rounded-[22px] rounded-bl-[6px] border p-4 shadow-sm flex flex-col justify-between gap-2.5 text-left ${style.surface}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <MemberAvatar
                          name={item.authorName}
                          avatarDataUrl={resolveAvatarUrl(item.profileId, item.authorHandle)}
                          tone="blue"
                          size="xs"
                        />
                        <div className="min-w-0">
                          <div className={`text-xs font-bold truncate ${style.ink}`}>
                            {item.authorName}
                          </div>
                          <div className={`text-[12px] truncate ${style.sub}`}>
                            {item.authorHandle} · {formatRelativeTime(item.createdAt)} ·{' '}
                            {item.isBrandedContent
                              ? item.brandPartnerName
                                ? `Branded Content (${item.brandPartnerName})`
                                : 'Branded Content'
                              : 'Not branded'}
                          </div>
                        </div>
                      </div>
                      {item.pinType && item.pinType !== 'note' && (
                        <span
                          className={`text-[12px] font-semibold capitalize shrink-0 ${style.sub}`}
                        >
                          {item.pinType.replace('_', ' ')}
                        </span>
                      )}
                    </div>

                    <p className={`text-[13px] leading-relaxed font-medium break-words ${style.ink}`}>
                      {renderTextWithMentions(item.note, isDarkBubble)}
                    </p>

                    {item.mediaUrl && isHttpsUrl(item.mediaUrl) && (
                      <a
                        href={item.mediaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`text-[13px] underline inline-flex items-center gap-1 truncate ${style.sub} hover:opacity-100`}
                      >
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.mediaUrl}</span>
                      </a>
                    )}

                    {item.trackTag && (
                      <div className={`text-[13px] inline-flex items-center gap-1.5 truncate ${style.sub}`}>
                        <Disc3 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.trackTag}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: PUBLIC FORUM */}
      {sectionTab === 'forum' && (
        <div className="space-y-3.5">
          {selectedThread ? (
            <div className="rounded-[24px] bg-white/92 border border-white p-4 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.14)] space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/75">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedThreadId(null);
                    onTriggerHaptic(6);
                  }}
                  className="lg-pill lg-silver pl-2 pr-3.5 py-1.5 min-h-[38px] text-xs font-semibold cursor-pointer gap-1 whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4 text-[#007AFF]" strokeWidth={2.5} />
                  <span className="text-[#007AFF]">Forum</span>
                </button>
                <span className="text-xs font-semibold text-slate-500">
                  {selectedThread.category}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <MemberAvatar
                    name={selectedThread.authorName}
                    avatarDataUrl={resolveAvatarUrl(
                      selectedThread.profileId,
                      selectedThread.authorHandle
                    )}
                    tone={selectedThread.avatarTone || 'navy'}
                    size="sm"
                  />
                  <div className="text-xs text-slate-500">
                    <strong className="text-slate-900">{selectedThread.authorName}</strong>{' '}
                    {selectedThread.authorHandle} · {formatRelativeTime(selectedThread.createdAt)}
                  </div>
                </div>
                <h3
                  className="text-lg font-bold text-slate-900 leading-snug"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  {selectedThread.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {selectedThread.body}
                </p>
              </div>

              {/* Replies rendered as clean iMessage thread stream */}
              <div className="pt-3 border-t border-slate-200/75 space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">
                  Replies ({threadReplies.length})
                </div>

                {threadReplies.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-[#F5F7FB] text-xs text-slate-500 text-center">
                    No replies yet — start the conversation below.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                    {threadReplies.map((rep) => {
                      const isMyReply = listenerProfile?.profileId === rep.profileId;
                      return (
                        <div
                          key={rep.id}
                          className={`flex items-end gap-2 ${
                            isMyReply ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          {!isMyReply && (
                            <MemberAvatar
                              name={rep.authorName}
                              avatarDataUrl={resolveAvatarUrl(rep.profileId, rep.authorHandle)}
                              tone={rep.avatarTone || 'navy'}
                              size="xs"
                            />
                          )}
                          <div className={`max-w-[85%] ${isMyReply ? 'text-right' : 'text-left'}`}>
                            <div className="text-[12px] text-slate-400 mb-0.5 px-1">
                              <span className="font-semibold text-slate-600">{rep.authorName}</span>{' '}
                              · {formatRelativeTime(rep.createdAt)}
                            </div>
                            <div
                              className={`rounded-[18px] px-3.5 py-2 text-xs leading-relaxed inline-block text-left ${
                                isMyReply
                                  ? 'bg-[#007AFF] text-white rounded-br-[5px]'
                                  : 'bg-[#E9E9EB] text-[#111318] rounded-bl-[5px]'
                              }`}
                            >
                              {renderTextWithMentions(rep.body, isMyReply)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {listenerProfile ? (
                  <form onSubmit={handlePostReply} className="space-y-1.5 pt-1">
                    {replyMentionSuggestions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] text-slate-500">Tag:</span>
                        {replyMentionSuggestions.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => setReplyDraft((prev) => applyMentionSuggestion(prev, h))}
                            className="lg-pill lg-silver px-2.5 py-0.5 text-[13px] font-semibold cursor-pointer"
                          >
                            {h}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="lg-imessage-bar rounded-full pl-4 pr-1.5 py-1.5 flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={600}
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Write a reply (type @handle to tag)..."
                        className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none min-w-0"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyDraft.trim()}
                        aria-label="Send reply"
                        className="lg-pill lg-blue-send w-9 h-9 min-h-[36px] min-w-[36px] cursor-pointer disabled:opacity-40 shrink-0"
                      >
                        <ArrowUp className="w-4 h-4 text-white" strokeWidth={2.8} />
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-3 rounded-2xl bg-[#F2F5FB] text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <span>Create a User Profile to post replies.</span>
                    <button
                      type="button"
                      onClick={openSocialProfileTab}
                      className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
                    >
                      Open User Profile
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-[24px] bg-white/92 border border-white p-4 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.14)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/75">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForumSubView('discussions');
                        onTriggerHaptic(6);
                      }}
                      className={`lg-pill pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap ${
                        forumSubView === 'discussions' ? 'lg-obsidian' : 'lg-silver'
                      }`}
                    >
                      <span
                        className={`${
                          forumSubView === 'discussions' ? 'lg-icon-lens' : 'lg-icon-lens-light'
                        } w-6 h-6`}
                      >
                        <MessagesSquare
                          className={`w-3.5 h-3.5 ${
                            forumSubView === 'discussions' ? 'text-indigo-200' : 'text-slate-600'
                          }`}
                          strokeWidth={2.2}
                        />
                      </span>
                      <span>Discussions ({forumThreads.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setForumSubView('ideas');
                        setShowNewThreadForm(false);
                        onTriggerHaptic(6);
                      }}
                      className={`lg-pill pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap ${
                        forumSubView === 'ideas' ? 'lg-obsidian' : 'lg-silver'
                      }`}
                    >
                      <span
                        className={`${
                          forumSubView === 'ideas' ? 'lg-icon-lens' : 'lg-icon-lens-light'
                        } w-6 h-6`}
                      >
                        <Lightbulb
                          className={`w-3.5 h-3.5 ${
                            forumSubView === 'ideas' ? 'text-amber-200' : 'text-slate-600'
                          }`}
                          strokeWidth={2.2}
                        />
                      </span>
                      <span>Votes ({suggestions.length})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setForumSubView('announcements');
                        setShowNewThreadForm(false);
                        onTriggerHaptic(6);
                      }}
                      className={`lg-pill pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap ${
                        forumSubView === 'announcements' ? 'lg-sunset' : 'lg-silver'
                      }`}
                    >
                      <span
                        className={`${
                          forumSubView === 'announcements' ? 'lg-icon-lens' : 'lg-icon-lens-light'
                        } w-6 h-6`}
                      >
                        <Megaphone
                          className={`w-3.5 h-3.5 ${
                            forumSubView === 'announcements' ? 'text-amber-200' : 'text-slate-600'
                          }`}
                          strokeWidth={2.2}
                        />
                      </span>
                      <span>Announcements ({OFFICIAL_ANNOUNCEMENTS.length})</span>
                    </button>
                  </div>

                  {forumSubView === 'discussions' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewThreadForm((prev) => !prev);
                        onTriggerHaptic(8);
                      }}
                      className="lg-pill lg-cyan pl-2 pr-4 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap"
                    >
                      <span className="lg-icon-lens w-6 h-6">
                        <Plus className="w-3.5 h-3.5 text-cyan-200" strokeWidth={2.6} />
                      </span>
                      <span>{showNewThreadForm ? 'Close' : 'New Topic'}</span>
                    </button>
                  )}
                </div>

                {forumSubView === 'ideas' ? null : forumSubView === 'announcements' ? (
                  <div className="space-y-3 animate-fadeIn">
                    {OFFICIAL_ANNOUNCEMENTS.map((ann) => (
                      <article
                        key={ann.id}
                        className="rounded-[20px] border border-slate-200/80 bg-[#F5F7FB] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-500">
                          <span className="font-semibold text-[#007AFF]">{ann.category}</span>
                          <span>{ann.dateLabel}</span>
                        </div>
                        <h4
                          className="text-sm font-bold text-slate-900"
                          style={{ fontFamily: 'var(--font-heading)' }}
                        >
                          {ann.title}
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed">{ann.body}</p>
                        {ann.ctaLabel && ann.ctaModal && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateModal(ann.ctaModal!);
                                onTriggerHaptic(8);
                              }}
                              className={`lg-pill ${ann.ctaVariant || 'lg-obsidian'} px-4 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer gap-1.5`}
                            >
                              <span>{ann.ctaLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Liquid Glass Category Filters */}
                    <div className="flex flex-wrap items-center gap-2">
                      {(['All', ...FORUM_CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setForumFilter(cat);
                            onTriggerHaptic(6);
                          }}
                          className={`lg-pill px-3.5 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            forumFilter === cat ? 'lg-obsidian' : 'lg-silver'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    {showNewThreadForm && (
                      <form
                        onSubmit={handleCreateThread}
                        className="rounded-[20px] bg-[#F5F7FB] border border-slate-200/80 p-4 space-y-2.5 animate-fadeIn"
                      >
                        {!listenerProfile ? (
                          <div className="text-xs text-slate-700 font-medium flex flex-wrap items-center justify-between gap-2">
                            <span>Create a User Profile to start a forum topic.</span>
                            <button
                              type="button"
                              onClick={openSocialProfileTab}
                              className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
                            >
                              Open User Profile
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <select
                                value={newThreadCategory}
                                onChange={(e) =>
                                  setNewThreadCategory(e.target.value as ForumCategory)
                                }
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 font-semibold"
                              >
                                {FORUM_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                              <input
                                required
                                type="text"
                                maxLength={120}
                                value={newThreadTitle}
                                onChange={(e) => setNewThreadTitle(e.target.value)}
                                placeholder="Topic title..."
                                className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#007AFF]"
                              />
                            </div>
                            <textarea
                              required
                              rows={3}
                              maxLength={1200}
                              value={newThreadBody}
                              onChange={(e) => setNewThreadBody(e.target.value)}
                              placeholder="Share thoughts, track breakdowns, or tag listeners with @handle..."
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 resize-none focus:outline-none focus:border-[#007AFF]"
                            />
                            {threadBodyMentionSuggestions.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[13px] text-slate-500">Tag:</span>
                                {threadBodyMentionSuggestions.map((h) => (
                                  <button
                                    key={h}
                                    type="button"
                                    onClick={() =>
                                      setNewThreadBody((prev) => applyMentionSuggestion(prev, h))
                                    }
                                    className="lg-pill lg-silver px-2.5 py-0.5 text-[13px] font-semibold cursor-pointer"
                                  >
                                    {h}
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="flex justify-end">
                              <button
                                type="submit"
                                disabled={
                                  creatingThread || !newThreadTitle.trim() || !newThreadBody.trim()
                                }
                                className="lg-pill lg-sunset pl-2.5 pr-4 py-2 min-h-[40px] text-xs font-semibold cursor-pointer disabled:opacity-45 gap-2 whitespace-nowrap"
                              >
                                <span className="lg-icon-lens w-6 h-6">
                                  <MessagesSquare className="w-3.5 h-3.5 text-amber-200" />
                                </span>
                                <span>{creatingThread ? 'Publishing...' : 'Publish Topic'}</span>
                              </button>
                            </div>
                          </>
                        )}
                      </form>
                    )}
                  </>
                )}
              </div>

              {/* Votes: ideas & upcoming drops, upvoted like a mini-Reddit */}
              {forumSubView === 'ideas' && (
              <div className="space-y-3.5">
                <div className="rounded-[24px] bg-white/92 border border-white p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3
                        className="text-base font-bold text-slate-900"
                        style={{ fontFamily: 'var(--font-heading)' }}
                      >
                        Vote on Ideas &amp; Upcoming Drops
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">+90 Pts per submitted idea</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowSuggestionForm((prev) => !prev);
                        onTriggerHaptic(8);
                      }}
                      className="lg-pill lg-sunset pl-2 pr-4 py-2 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap"
                    >
                      <span className="lg-icon-lens w-6 h-6">
                        <Plus className="w-3.5 h-3.5 text-amber-200" strokeWidth={2.6} />
                      </span>
                      <span>{showSuggestionForm ? 'Close' : 'Submit Idea'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['All', ...SUGGESTION_CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setSuggestionFilter(cat);
                            onTriggerHaptic(6);
                          }}
                          className={`lg-pill px-3 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            suggestionFilter === cat ? 'lg-obsidian' : 'lg-silver'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSuggestionSort('top');
                          onTriggerHaptic(6);
                        }}
                        className={`lg-pill px-3 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          suggestionSort === 'top' ? 'lg-cyan' : 'lg-silver'
                        }`}
                      >
                        Top
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSuggestionSort('newest');
                          onTriggerHaptic(6);
                        }}
                        className={`lg-pill px-3 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          suggestionSort === 'newest' ? 'lg-violet' : 'lg-silver'
                        }`}
                      >
                        Newest
                      </button>
                    </div>
                  </div>

                  {showSuggestionForm && (
                    <form
                      onSubmit={handleCreateSuggestion}
                      className="rounded-[20px] bg-[#F5F7FB] border border-slate-200/80 p-4 space-y-2.5 animate-fadeIn"
                    >
                      {!listenerProfile ? (
                        <div className="text-xs text-slate-700 font-medium flex flex-wrap items-center justify-between gap-2">
                          <span>Create a User Profile to submit feedback.</span>
                          <button
                            type="button"
                            onClick={openSocialProfileTab}
                            className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
                          >
                            Open User Profile
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <select
                              value={sugCategory}
                              onChange={(e) => setSugCategory(e.target.value as SuggestionCategory)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 font-semibold"
                            >
                              {SUGGESTION_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <input
                              required
                              type="text"
                              maxLength={120}
                              value={sugTitle}
                              onChange={(e) => setSugTitle(e.target.value)}
                              placeholder="Short suggestion headline..."
                              className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#007AFF]"
                            />
                          </div>
                          <textarea
                            required
                            rows={3}
                            maxLength={800}
                            value={sugDetails}
                            onChange={(e) => setSugDetails(e.target.value)}
                            placeholder="Describe your track request, 3D Lookbook idea, or tour city..."
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 resize-none focus:outline-none focus:border-[#007AFF]"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-slate-500">
                              Awards +1 W · +90 Pts
                            </span>
                            <button
                              type="submit"
                              disabled={submittingSuggestion || !sugTitle.trim() || !sugDetails.trim()}
                              className="lg-pill lg-emerald pl-2.5 pr-4 py-2 min-h-[40px] text-xs font-semibold cursor-pointer disabled:opacity-45 gap-2 whitespace-nowrap"
                            >
                              <span className="lg-icon-lens w-6 h-6">
                                <Lightbulb className="w-3.5 h-3.5 text-emerald-200" />
                              </span>
                              <span>{submittingSuggestion ? 'Posting...' : 'Post Feedback'}</span>
                            </button>
                          </div>
                        </>
                      )}
                    </form>
                  )}
                </div>

                {filteredSuggestions.length === 0 ? (
                  <div className="rounded-[24px] bg-white/90 border border-white p-8 text-center text-xs text-slate-500 space-y-1.5">
                    <div className="text-sm font-semibold text-slate-900">No suggestions yet</div>
                    <p>Tap Submit Idea above to suggest new tracks, features, or tour stops.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredSuggestions.map((item) => {
                      const isUpvoted = upvotedSuggestionIds.includes(item.id);
                      const statusColor =
                        item.status === 'Shipped'
                          ? 'text-emerald-600'
                          : item.status === 'Under Review'
                          ? 'text-[#007AFF]'
                          : item.status === 'Planned'
                          ? 'text-amber-600'
                          : 'text-slate-500';

                      return (
                        <article
                          key={item.id}
                          className="rounded-[22px] bg-white/92 border border-white hover:border-blue-200 p-4 shadow-xs flex items-start justify-between gap-3 transition-colors"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500">
                              <span className="font-semibold text-slate-700">{item.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${statusColor}`}>{item.status}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.authorName}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatRelativeTime(item.createdAt)}</span>
                            </div>

                            <h4 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                              {item.title}
                            </h4>
                            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                              {item.details}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleUpvoteSuggestion(item.id)}
                            disabled={isUpvoted}
                            className={`lg-pill px-3.5 py-2 min-h-[44px] text-xs font-semibold tabular-nums cursor-pointer shrink-0 gap-1.5 ${
                              isUpvoted ? 'lg-emerald' : 'lg-silver'
                            }`}
                            title={isUpvoted ? 'Upvoted' : 'Upvote suggestion'}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" strokeWidth={2.3} />
                            <span>{item.upvotes}</span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
              )}

              {forumSubView === 'discussions' &&
                (filteredForumThreads.length === 0 ? (
                  <div className="rounded-[24px] bg-white/90 border border-white p-8 text-center text-xs text-slate-500">
                    No forum threads in this category yet. Tap <strong>New Topic</strong> above to
                    start one.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredForumThreads.map((thread) => {
                      const isUpvoted = upvotedIds.includes(thread.id);
                      return (
                        <article
                          key={thread.id}
                          className="rounded-[22px] bg-white/92 border border-white hover:border-blue-200 p-4 shadow-xs space-y-2.5 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500">
                                <span className="font-semibold text-[#007AFF]">
                                  {thread.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-slate-800">
                                  {thread.authorName}
                                </span>
                                <span>{thread.authorHandle}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatRelativeTime(thread.lastActivityAt)}</span>
                              </div>
                              <h4
                                onClick={() => setSelectedThreadId(thread.id)}
                                className="text-sm sm:text-base font-bold text-slate-900 hover:text-[#007AFF] cursor-pointer leading-snug"
                              >
                                {thread.title}
                              </h4>
                              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                {thread.body}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleUpvoteThread(thread.id)}
                              disabled={isUpvoted}
                              className={`lg-pill px-3 py-2 min-h-[44px] text-xs font-semibold tabular-nums cursor-pointer shrink-0 gap-1 ${
                                isUpvoted ? 'lg-sunset' : 'lg-silver'
                              }`}
                              title="Upvote topic"
                            >
                              <ArrowUp className="w-3.5 h-3.5" strokeWidth={2.5} />
                              <span>{thread.upvotes}</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                            <span className="text-xs text-slate-500 inline-flex items-center gap-1.5 tabular-nums">
                              <MessageCircle className="w-3.5 h-3.5 text-slate-400" />
                              {thread.replyCount} {thread.replyCount === 1 ? 'reply' : 'replies'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedThreadId(thread.id);
                                onTriggerHaptic(8);
                              }}
                              className="lg-pill lg-obsidian pl-3.5 pr-2 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap"
                            >
                              <span>Open Thread</span>
                              <span className="lg-icon-lens w-5 h-5">
                                <ChevronRight className="w-3 h-3 text-white" strokeWidth={2.5} />
                              </span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ))}
            </>
          )}
        </div>
      )}

      {/* EMBEDDED LEADERBOARDS INSIDE WCLUB SOCIAL MINI-ECOSYSTEM */}
      {sectionTab === 'leaderboard' && leaderboardSlot && (
        <div className="p-3 sm:p-4 pb-20 animate-fadeIn">
          {leaderboardSlot}
        </div>
      )}

      {/* EMBEDDED ARTIST MUSIC & SITE ANALYTICS INSIDE WCLUB SOCIAL MINI-ECOSYSTEM */}
      {sectionTab === 'analytics' && analyticsSlot && (
        <div className="p-3 sm:p-4 pb-10 animate-fadeIn">
          <div className="rounded-3xl bg-[#111216] text-white p-3.5 sm:p-5 border border-slate-200/70 shadow-lg">
            {analyticsSlot}
          </div>
        </div>
      )}
      </div>

      {/* WIDE: right sidebar with live Group Chat, analytics & UGC marketplace */}
      <aside className="hidden @5xl:block w-80 @6xl:w-[348px] shrink-0 self-stretch border-l border-neutral-100 p-3">
        <div className="sticky top-3 space-y-3">
          {renderGroupChatPanel()}
          {renderSocialRail()}
        </div>
      </aside>
      </div>
    </div>
  );
}
