/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  AtSign,
  Award,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Disc3,
  Flame,
  Globe,
  Heart,
  KeyRound,
  Lightbulb,
  Link2,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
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
  ReactionKey,
  SOCIAL_WALL_POSTS,
  SuggestionCategory,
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

type WallSectionTab = 'chat' | 'notes' | 'forum' | 'battles' | 'mentions' | 'suggestions' | 'feed';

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
      ? 'w-6 h-6 text-[9px]'
      : size === 'md'
      ? 'w-10 h-10 text-xs'
      : 'w-7 h-7 text-[10px]';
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
}: SocialWallModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [sectionTab, setSectionTab] = useState<'menu' | WallSectionTab>(() => {
    if (initialSectionTab === 'mentions') return 'chat';
    if (initialSectionTab) return initialSectionTab;
    return 'menu';
  });
  const [chatSubView, setChatSubView] = useState<'room' | 'announcements' | 'mentions'>(
    initialSectionTab === 'mentions' ? 'mentions' : 'room'
  );
  const [forumSubView, setForumSubView] = useState<'discussions' | 'announcements'>('discussions');

  const navigateWallSubView = (next: 'menu' | WallSectionTab) => {
    setSectionTab(next);
    onTriggerHaptic(8);
    const scrollParent = containerRef.current?.closest('.editorial-modal-surface');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (initialSectionTab === 'mentions') {
      setSectionTab('chat');
      setChatSubView('mentions');
    } else if (initialSectionTab) {
      setSectionTab(initialSectionTab);
    }
  }, [initialSectionTab, initialSectionTabKey]);

  // Live Community Chat & Creator Group Chats state
  const [chatMessages, setChatMessages] = useState<CommunityChatMessage[]>([]);
  const [creatorGroups, setCreatorGroups] = useState<CreatorGroupChat[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>('main');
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
  const [showJoinCodeBox, setShowJoinCodeBox] = useState(false);
  const [joinCodeDraft, setJoinCodeDraft] = useState('');
  const [joinCodeStatus, setJoinCodeStatus] = useState<string | null>(null);
  const [showInviteInput, setShowInviteInput] = useState(false);
  const [inviteHandleDraft, setInviteHandleDraft] = useState('');
  const [invitingMember, setInvitingMember] = useState(false);
  const [copiedInviteCode, setCopiedInviteCode] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  const [replyToAuthor, setReplyToAuthor] = useState<string>('');
  const [sendingChat, setSendingChat] = useState(false);
  const [chatTapbacks, setChatTapbacks] = useState<Record<string, string>>({});
  const [activeTapbackMsgId, setActiveTapbackMsgId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Wall Notes & Pin-to-Wall state
  const [wallNotes, setWallNotes] = useState<WallNote[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteTone, setNoteTone] = useState<ToyTone>('teal');
  const [notePinType, setNotePinType] = useState<WallPinType>('note');
  const [noteMediaUrl, setNoteMediaUrl] = useState('');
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
    if (sectionTab === 'chat' && chatSubView === 'room' && displayedMessages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [displayedMessages.length, sectionTab, chatSubView, activeGroupId]);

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
      pushMember('host-biggs', 'mrbiggs717o', '/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg', 'navy');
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

  const filteredPosts = useMemo(() => {
    return SOCIAL_WALL_POSTS.filter((post) => post.platform === 'x');
  }, []);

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
      setChatSubView('room');
      onTriggerHaptic([10, 22, 12]);
      await onAwardEngagementPoints?.('create_group_chat', 'Created Creator Group Chat', 50);
    } catch {
      setGroupFormError('Could not create group right now. Try again in a moment.');
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleJoinByInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = joinCodeDraft.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanedCode.length < 4) {
      setJoinCodeStatus('Enter a valid invite code.');
      return;
    }
    const matched = creatorGroups.find(
      (g) => g.visibility === 'private' && g.inviteCode?.toUpperCase() === cleanedCode
    );
    if (!matched) {
      setJoinCodeStatus('No private group found with that code.');
      onTriggerHaptic([8, 20, 8]);
      return;
    }
    const nextUnlocked = Array.from(new Set([...unlockedPrivateIds, matched.roomId]));
    setUnlockedPrivateIds(nextUnlocked);
    saveUnlockedPrivateGroupIds(nextUnlocked);
    if (myNormalizedHandle && !(matched.memberHandles || []).includes(myNormalizedHandle)) {
      await addMembersToCreatorGroupChat(matched, [myNormalizedHandle]).catch(() => {});
    }
    setJoinCodeDraft('');
    setJoinCodeStatus(null);
    setShowJoinCodeBox(false);
    setActiveGroupId(matched.roomId);
    setChatSubView('room');
    onTriggerHaptic([10, 22, 12]);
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

  const sectionTitle =
    sectionTab === 'chat'
      ? chatSubView === 'room'
        ? activeCustomGroup
          ? activeCustomGroup.name
          : 'The W Club Group'
        : chatSubView === 'announcements'
        ? 'Announcements'
        : '@Mentions'
      : sectionTab === 'notes'
      ? 'Wall Notes'
      : sectionTab === 'forum'
      ? 'Public Forum'
      : sectionTab === 'battles'
      ? 'Music Battles'
      : sectionTab === 'suggestions'
      ? 'Feedback & Votes'
      : 'Tweets';

  const sectionSubtitle =
    sectionTab === 'chat'
      ? activeCustomGroup && chatSubView === 'room'
        ? `${activeCustomGroup.visibility === 'private' ? 'Private' : 'Public'} · ${activeCustomGroup.memberCount} member${activeCustomGroup.memberCount === 1 ? '' : 's'} · by ${activeCustomGroup.creatorHandle}`
        : `${chatMessages.length} messages · ${visibleCreatorGroups.length} creator group${visibleCreatorGroups.length === 1 ? '' : 's'}`
      : sectionTab === 'notes'
      ? `${wallNotes.length} pinned community notes`
      : sectionTab === 'forum'
      ? `${forumThreads.length} discussion threads`
      : sectionTab === 'battles'
      ? `${musicBattles.length} active track matchups`
      : sectionTab === 'suggestions'
      ? `${suggestions.length} listener ideas`
      : `${filteredPosts.length} tweets · @biggs717o`;

  return (
    <div
      ref={containerRef}
      className="lg-social-shell rounded-[28px] p-3.5 sm:p-5 space-y-4 animate-fadeIn overflow-visible"
    >
      {/* SOCIAL WALL INBOX & LIQUID GLASS ROOM DECK */}
      {sectionTab === 'menu' ? (
        <div className="space-y-4 animate-fadeIn">
          {/* iOS Messages Top Title Row */}
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="min-w-0">
              <h3
                className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Messages &amp; Social Wall
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Group chat · Notes · Forum · Battles · Tweets
              </p>
            </div>

            {!embeddedInVip && (
              <button
                type="button"
                onClick={() => {
                  onNavigateModal('club');
                  onTriggerHaptic(8);
                }}
                className="lg-pill lg-obsidian pl-2 pr-4 py-2 min-h-[44px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap shrink-0"
              >
                <span className="lg-icon-lens w-6 h-6">
                  <Trophy className="w-3.5 h-3.5 text-amber-300" strokeWidth={2.2} />
                </span>
                <span>VIP Club</span>
              </button>
            )}
          </div>

          {/* Pinned iMessage Group Chat Preview Row */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              setChatSubView('room');
              navigateWallSubView('chat');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setChatSubView('room');
                navigateWallSubView('chat');
              }
            }}
            className="w-full rounded-[24px] bg-white/92 hover:bg-white border border-white shadow-[0_8px_24px_-10px_rgba(15,23,42,0.14)] p-3.5 sm:p-4 transition-all cursor-pointer flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {/* Unread blue iMessage dot when mentions exist */}
              {unreadMentionCount > 0 && (
                <span
                  className="w-2.5 h-2.5 rounded-full bg-[#007AFF] shrink-0"
                  aria-label={`${unreadMentionCount} unread mentions`}
                />
              )}

              {/* Stacked Group Chat Avatars */}
              <div className="flex -space-x-2.5 shrink-0">
                {groupStackMembers.slice(0, 3).map((member) => (
                  <MemberAvatar
                    key={member.id}
                    name={member.name}
                    avatarDataUrl={member.avatarDataUrl}
                    tone={member.tone}
                    size="sm"
                  />
                ))}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                    The W Club Group Chat
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                    {latestChatMsg ? formatRelativeTime(latestChatMsg.createdAt) : 'Live'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {unreadMentionCount > 0
                    ? `${unreadMentionCount} new @mention${unreadMentionCount === 1 ? '' : 's'} · ${
                        latestChatMsg ? `${latestChatMsg.authorName}: ${latestChatMsg.content}` : `${chatMessages.length} msgs`
                      }`
                    : latestChatMsg
                      ? `${latestChatMsg.authorName}: ${latestChatMsg.content}`
                      : 'Tap to drop a message, check @mentions, or join the live Space'}
                </p>
              </div>
            </div>

            <span className="lg-pill lg-cyan pl-2 pr-3.5 py-2 min-h-[40px] text-xs font-semibold gap-2 whitespace-nowrap shrink-0 hidden sm:inline-flex">
              <span className="lg-icon-lens w-6 h-6">
                <MessageSquare className="w-3.5 h-3.5 text-cyan-200" strokeWidth={2.2} />
              </span>
              <span>Open Chat</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 sm:hidden" />
          </div>

          {/* Creator Public & Private Group Chats Strip */}
          <div className="rounded-[24px] bg-white/88 border border-white p-3.5 sm:p-4 shadow-[0_8px_24px_-10px_rgba(15,23,42,0.1)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Users className="w-4 h-4 text-[#007AFF] shrink-0" strokeWidth={2.3} />
                  <span>Creator Group Chats</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  {publicGroupCount} public · {privateGroupCount} private unlocked · Form your own room
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setChatSubView('room');
                  setShowCreateGroupForm(true);
                  setShowJoinCodeBox(false);
                  navigateWallSubView('chat');
                }}
                className="lg-pill lg-obsidian pl-2.5 pr-3.5 py-1.5 min-h-[36px] text-xs font-semibold cursor-pointer gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-cyan-300" strokeWidth={2.5} />
                <span>New Group</span>
              </button>
            </div>

            {visibleCreatorGroups.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {visibleCreatorGroups.slice(0, 8).map((group) => (
                  <button
                    key={group.roomId}
                    type="button"
                    onClick={() => {
                      setActiveGroupId(group.roomId);
                      setChatSubView('room');
                      setShowCreateGroupForm(false);
                      navigateWallSubView('chat');
                    }}
                    className="px-3 py-1.5 min-h-[36px] rounded-2xl bg-[#F2F5FB] hover:bg-[#E7EFFD] border border-slate-200/80 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    {group.visibility === 'private' ? (
                      <Lock className="w-3 h-3 text-violet-600 shrink-0" strokeWidth={2.4} />
                    ) : (
                      <Globe className="w-3 h-3 text-[#007AFF] shrink-0" strokeWidth={2.4} />
                    )}
                    <span className="max-w-[140px] truncate">{group.name}</span>
                    <span className="text-[10px] text-slate-400 tabular-nums">
                      {group.memberCount}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Liquid Glass UI Kit Room Buttons (2-Column Showcase Grid) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  id: 'notes' as WallSectionTab,
                  title: 'Wall Notes',
                  subtitle: `${wallNotes.length} pinned notes & clips`,
                  glassClass: 'lg-sunset',
                  isLight: false,
                  Icon: StickyNote,
                  iconColor: 'text-amber-200',
                },
                {
                  id: 'forum' as WallSectionTab,
                  title: 'Public Forum',
                  subtitle: `${forumThreads.length} threads · announcements`,
                  glassClass: 'lg-obsidian',
                  isLight: false,
                  Icon: MessagesSquare,
                  iconColor: 'text-indigo-200',
                },
                {
                  id: 'battles' as WallSectionTab,
                  title: 'Music Battles',
                  subtitle: `${musicBattles.length} head-to-head matchups`,
                  glassClass: 'lg-emerald',
                  isLight: false,
                  Icon: Swords,
                  iconColor: 'text-emerald-200',
                },
                {
                  id: 'suggestions' as WallSectionTab,
                  title: 'Feedback & Votes',
                  subtitle: `${suggestions.length} listener roadmap ideas`,
                  glassClass: 'lg-violet',
                  isLight: false,
                  Icon: Lightbulb,
                  iconColor: 'text-violet-200',
                },
                {
                  id: 'feed' as WallSectionTab,
                  title: 'Tweets',
                  subtitle: '@biggs717o · Latest tweets on X',
                  glassClass: 'lg-silver',
                  isLight: true,
                  Icon: Sparkles,
                  iconColor: 'text-[#007AFF]',
                },
              ] as const
            ).map(({ id, title, subtitle, glassClass, isLight, Icon, iconColor }, idx, arr) => (
              <button
                key={id}
                type="button"
                onClick={() => navigateWallSubView(id)}
                className={`lg-pill ${glassClass} !justify-between w-full px-3.5 py-3 min-h-[64px] text-left cursor-pointer gap-3 ${
                  arr.length % 2 === 1 && idx === arr.length - 1 ? 'sm:col-span-2' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`${
                      isLight ? 'lg-icon-lens-light' : 'lg-icon-lens'
                    } w-9 h-9`}
                  >
                    <Icon className={`w-4 h-4 ${iconColor}`} strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold leading-tight truncate ${
                        isLight ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {title}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 tabular-nums truncate ${
                        isLight ? 'text-slate-500' : 'text-white/75'
                      }`}
                    >
                      {subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className={`${
                    isLight ? 'lg-icon-lens-light text-slate-600' : 'lg-icon-lens text-white/85'
                  } w-7 h-7`}
                >
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.4} />
                </span>
              </button>
            ))}
          </div>

          {/* Quiet Unboxed Club Points Tip */}
          <div className="px-2 pt-1 text-[11px] text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 tabular-nums text-center">
            <span className="font-semibold text-slate-700">Club Points</span>
            <span aria-hidden="true">·</span>
            <span>Chat +25</span>
            <span aria-hidden="true">·</span>
            <span>Wall Pin +60</span>
            <span aria-hidden="true">·</span>
            <span>Forum +75</span>
            <span aria-hidden="true">·</span>
            <span>Reply +35</span>
            <span aria-hidden="true">·</span>
            <span>Vote +20</span>
          </div>
        </div>
      ) : (
        /* iMessage Translucent Navigation Top Bar with Liquid Glass Back Button */
        <div className="rounded-[22px] bg-white/88 border border-white px-3 py-2 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.14)] flex items-center justify-between gap-2 animate-fadeIn">
          <button
            type="button"
            onClick={() => navigateWallSubView('menu')}
            className="lg-pill lg-silver pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-1 whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-4 h-4 text-[#007AFF]" strokeWidth={2.5} />
            <span className="text-[#007AFF]">Messages</span>
          </button>

          <div className="min-w-0 text-center flex-1 px-1">
            <div className="text-sm font-bold text-slate-900 truncate leading-tight">
              {sectionTitle}
            </div>
            <div className="text-[11px] text-slate-500 truncate tabular-nums">
              {sectionSubtitle}
            </div>
          </div>

          {/* Right Group Avatar Stack (iMessage group indicator) */}
          <div className="flex -space-x-2 shrink-0">
            {groupStackMembers.slice(0, 3).map((member) => (
              <MemberAvatar
                key={member.id}
                name={member.name}
                avatarDataUrl={member.avatarDataUrl}
                tone={member.tone}
                size="xs"
              />
            ))}
          </div>
        </div>
      )}

      {/* SECTION 1: LIVE GROUP CHAT (iMessage Vibes + Voice Morph + Liquid Glass Buttons) */}
      {sectionTab === 'chat' && (
        <div className="rounded-[24px] bg-white/92 border border-white p-3.5 sm:p-4 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.14)] space-y-3.5 overflow-visible">
          {/* Liquid Glass Segmented Room Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/75">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setChatSubView('room');
                  onTriggerHaptic(6);
                }}
                className={`lg-pill pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap ${
                  chatSubView === 'room' ? 'lg-cyan' : 'lg-silver'
                }`}
              >
                <span
                  className={`${
                    chatSubView === 'room' ? 'lg-icon-lens' : 'lg-icon-lens-light'
                  } w-6 h-6`}
                >
                  <MessageSquare
                    className={`w-3.5 h-3.5 ${
                      chatSubView === 'room' ? 'text-cyan-200' : 'text-[#007AFF]'
                    }`}
                    strokeWidth={2.2}
                  />
                </span>
                <span>Group Chat ({chatMessages.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setChatSubView('announcements');
                  onTriggerHaptic(6);
                }}
                className={`lg-pill pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap ${
                  chatSubView === 'announcements' ? 'lg-sunset' : 'lg-silver'
                }`}
              >
                <span
                  className={`${
                    chatSubView === 'announcements' ? 'lg-icon-lens' : 'lg-icon-lens-light'
                  } w-6 h-6`}
                >
                  <Megaphone
                    className={`w-3.5 h-3.5 ${
                      chatSubView === 'announcements' ? 'text-amber-200' : 'text-slate-600'
                    }`}
                    strokeWidth={2.2}
                  />
                </span>
                <span>Announcements ({OFFICIAL_ANNOUNCEMENTS.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setChatSubView('mentions');
                  onTriggerHaptic(6);
                }}
                className={`lg-pill pl-2 pr-3.5 py-1.5 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap ${
                  chatSubView === 'mentions'
                    ? 'lg-violet'
                    : unreadMentionCount > 0
                    ? 'lg-sunset'
                    : 'lg-silver'
                }`}
              >
                <span
                  className={`${
                    chatSubView === 'mentions' || unreadMentionCount > 0
                      ? 'lg-icon-lens'
                      : 'lg-icon-lens-light'
                  } w-6 h-6`}
                >
                  <AtSign
                    className={`w-3.5 h-3.5 ${
                      chatSubView === 'mentions' || unreadMentionCount > 0
                        ? 'text-white'
                        : 'text-slate-600'
                    }`}
                    strokeWidth={2.2}
                  />
                </span>
                <span>
                  Mentions
                  {unreadMentionCount > 0
                    ? ` (${unreadMentionCount} new)`
                    : ` (${mentionNotifications.length})`}
                </span>
              </button>
            </div>
          </div>

          {chatSubView === 'announcements' ? (
            <div className="space-y-3 animate-fadeIn">
              {OFFICIAL_ANNOUNCEMENTS.map((ann) => (
                <article
                  key={ann.id}
                  className="rounded-[20px] border border-slate-200/80 bg-[#F5F7FB] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-semibold text-[#007AFF]">{ann.category}</span>
                    <span>{ann.dateLabel}</span>
                  </div>
                  <h4
                    className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug"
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
                        className={`lg-pill ${ann.ctaVariant || 'lg-obsidian'} px-4 py-2 min-h-[38px] text-xs font-semibold cursor-pointer gap-1.5 whitespace-nowrap`}
                      >
                        <span>{ann.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : chatSubView === 'mentions' ? (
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
                    className="lg-pill lg-emerald pl-2.5 pr-4 py-2 min-h-[40px] text-xs font-semibold cursor-pointer gap-2 whitespace-nowrap"
                  >
                    <span className="lg-icon-lens w-5 h-5">
                      <Check className="w-3 h-3 text-emerald-200" strokeWidth={2.6} />
                    </span>
                    <span>Mark All Read ({unreadMentionCount})</span>
                  </button>
                </div>
              )}

              {!listenerProfile ? (
                <div className="p-4 rounded-2xl bg-slate-100 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Create your User Profile so others can @mention your handle in Group Chat.
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateModal('profile')}
                    className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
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
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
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
                            setChatSubView('room');
                            if (!notif.isRead && onMarkMentionRead) {
                              onMarkMentionRead(notif.id);
                            }
                            onTriggerHaptic(6);
                          }}
                          className="lg-pill lg-cyan px-3 py-1.5 min-h-[34px] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Reply in Chat
                        </button>
                        {!notif.isRead && onMarkMentionRead && (
                          <button
                            type="button"
                            onClick={() => onMarkMentionRead(notif.id)}
                            className="lg-pill lg-silver px-3 py-1 min-h-[32px] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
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
          ) : (
            <>
              {/* Creator Group Chats Switcher Rail (Main Room + Public & Private Creator Groups) */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGroupId('main');
                      setShowInviteInput(false);
                      onTriggerHaptic(6);
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all border ${
                      activeGroupId === 'main'
                        ? 'bg-[#007AFF] text-white border-[#007AFF] shadow-xs'
                        : 'bg-[#F2F5FB] text-slate-700 border-slate-200/80 hover:bg-slate-200/70'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={2.2} />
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
                        className={`px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all border ${
                          isSelected
                            ? isPriv
                              ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                              : 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {isPriv ? (
                          <Lock className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                        ) : (
                          <Globe className="w-3 h-3 shrink-0" strokeWidth={2.4} />
                        )}
                        <span className="max-w-[140px] truncate">{group.name}</span>
                        <span
                          className={`text-[10px] tabular-nums ${
                            isSelected ? 'text-white/75' : 'text-slate-400'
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
                      setShowJoinCodeBox(false);
                      setGroupFormError(null);
                      onTriggerHaptic(8);
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all border ${
                      showCreateGroupForm
                        ? 'bg-[#007AFF] text-white border-[#007AFF]'
                        : 'bg-[#EEF6FF] text-[#0066DD] border-[#007AFF]/25 hover:bg-[#E0EFFF]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2.6} />
                    <span>New Group</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowJoinCodeBox((prev) => !prev);
                      setShowCreateGroupForm(false);
                      setJoinCodeStatus(null);
                      onTriggerHaptic(6);
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-all border ${
                      showJoinCodeBox
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-[#F5F3FF] text-violet-700 border-violet-200 hover:bg-violet-100'
                    }`}
                  >
                    <KeyRound className="w-3 h-3" strokeWidth={2.4} />
                    <span>Join Code</span>
                  </button>
                </div>

                {/* Join Private Group by Invite Code Bar */}
                {showJoinCodeBox && (
                  <form
                    onSubmit={handleJoinByInviteCode}
                    className="rounded-[20px] bg-[#F7F5FF] border border-violet-200/80 p-3 space-y-2 animate-fadeIn"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-violet-950 inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-violet-600" />
                        <span>Unlock a Private Creator Group</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowJoinCodeBox(false)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="Close join code bar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={16}
                        value={joinCodeDraft}
                        onChange={(e) => {
                          setJoinCodeDraft(e.target.value.toUpperCase());
                          setJoinCodeStatus(null);
                        }}
                        placeholder="Enter 6-letter code (e.g. WCL717)"
                        className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-white border border-violet-200 text-xs font-mono tracking-widest uppercase text-slate-900 placeholder:text-slate-400 placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-violet-500"
                      />
                      <button
                        type="submit"
                        className="px-3.5 h-9 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                      >
                        Unlock
                      </button>
                    </div>
                    {joinCodeStatus && (
                      <p className="text-[11px] font-medium text-rose-600">{joinCodeStatus}</p>
                    )}
                  </form>
                )}

                {/* Create Public or Private Creator Group Chat Form */}
                {showCreateGroupForm && (
                  <form
                    onSubmit={handleCreateCreatorGroup}
                    className="rounded-[22px] bg-[#F5F7FC] border border-slate-200/90 p-3.5 sm:p-4 space-y-3 animate-fadeIn"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          Form a Creator Group Chat
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Launch an open public room or an invite-only private circle.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowCreateGroupForm(false)}
                        className="w-7 h-7 rounded-full bg-white border border-slate-200 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                        aria-label="Close create group form"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {!listenerProfile ? (
                      <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                        <span>Create your User Profile first to host a group chat.</span>
                        <button
                          type="button"
                          onClick={() => onNavigateModal('profile')}
                          className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
                        >
                          Open User Profile
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Public vs Private Toggle */}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setNewGroupVisibility('public');
                              onTriggerHaptic(6);
                            }}
                            className={`rounded-2xl p-2.5 text-left border transition-all cursor-pointer ${
                              newGroupVisibility === 'public'
                                ? 'bg-white border-[#007AFF] ring-2 ring-[#007AFF]/15'
                                : 'bg-white/60 border-slate-200/80 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                              <Globe className="w-3.5 h-3.5 text-[#007AFF]" />
                              <span>Public Group</span>
                            </div>
                            <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                              Anyone in The W Club can discover &amp; join live.
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setNewGroupVisibility('private');
                              onTriggerHaptic(6);
                            }}
                            className={`rounded-2xl p-2.5 text-left border transition-all cursor-pointer ${
                              newGroupVisibility === 'private'
                                ? 'bg-white border-violet-600 ring-2 ring-violet-600/15'
                                : 'bg-white/60 border-slate-200/80 hover:bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                              <Lock className="w-3.5 h-3.5 text-violet-600" />
                              <span>Private Group</span>
                            </div>
                            <p className="text-[10.5px] text-slate-500 mt-0.5 leading-snug">
                              Only invited @handles &amp; secret code holders can enter.
                            </p>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                            className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                          />
                          <input
                            type="text"
                            maxLength={200}
                            value={newGroupDescription}
                            onChange={(e) => setNewGroupDescription(e.target.value)}
                            placeholder="Short topic or vibe (optional)"
                            className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                          />
                        </div>

                        {/* Category Selector */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {GROUP_CHAT_CATEGORIES.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setNewGroupCategory(cat);
                                onTriggerHaptic(5);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors border ${
                                newGroupCategory === cat
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>

                        {/* Optional @handles Invite Field */}
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={newGroupInvitesDraft}
                            onChange={(e) => setNewGroupInvitesDraft(e.target.value)}
                            placeholder={
                              newGroupVisibility === 'private'
                                ? 'Invite creators by @handle (e.g. @mrbiggs717o, @producer)'
                                : 'Tag starting members by @handle (optional)'
                            }
                            className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                          />
                          {allKnownHandles.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="text-[10px] font-medium text-slate-400">
                                Quick add:
                              </span>
                              {allKnownHandles
                                .filter((h) => normalizeGroupHandle(h) !== myNormalizedHandle)
                                .slice(0, 5)
                                .map((h) => {
                                  const norm = normalizeGroupHandle(h);
                                  const alreadyAdded = newGroupInvitesDraft
                                    .toLowerCase()
                                    .includes(norm);
                                  return (
                                    <button
                                      key={h}
                                      type="button"
                                      onClick={() => {
                                        if (!alreadyAdded) {
                                          setNewGroupInvitesDraft((prev) =>
                                            prev.trim() ? `${prev.trim()}, ${norm}` : norm
                                          );
                                          onTriggerHaptic(5);
                                        }
                                      }}
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer border ${
                                        alreadyAdded
                                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                      }`}
                                    >
                                      {alreadyAdded ? `✓ ${norm}` : `+ ${norm}`}
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </div>

                        {groupFormError && (
                          <p className="text-[11px] font-medium text-rose-600">{groupFormError}</p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span className="text-[11px] text-slate-500">
                            {newGroupVisibility === 'private'
                              ? 'Generates a 6-letter private invite code automatically.'
                              : 'Visible immediately to all club creators.'}
                          </span>
                          <button
                            type="submit"
                            disabled={creatingGroup || newGroupName.trim().length < 2}
                            className={`px-4 py-2 min-h-[38px] rounded-full text-xs font-bold text-white cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 transition-all ${
                              newGroupVisibility === 'private'
                                ? 'bg-violet-600 hover:bg-violet-700'
                                : 'bg-[#007AFF] hover:bg-[#0066DD]'
                            }`}
                          >
                            {creatingGroup
                              ? 'Creating...'
                              : newGroupVisibility === 'private'
                              ? 'Create Private Group'
                              : 'Create Public Group'}
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}
              </div>

              {/* Active Room Stage Header: Voice Chat Morph for Main Room OR Creator Group Banner */}
              {activeCustomGroup ? (
                <div
                  className={`rounded-[20px] p-3.5 border space-y-2.5 ${
                    activeCustomGroup.visibility === 'private'
                      ? 'bg-[#F8F5FF] border-violet-200/80'
                      : 'bg-[#F3F8FF] border-blue-200/80'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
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
                        <span className="text-[11px] font-semibold text-slate-600">
                          {activeCustomGroup.category}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {activeCustomGroup.memberCount}{' '}
                          {activeCustomGroup.memberCount === 1 ? 'member' : 'members'}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 mt-1 truncate">
                        {activeCustomGroup.name}
                      </h4>
                      {activeCustomGroup.description && (
                        <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                          {activeCustomGroup.description}
                        </p>
                      )}
                      <div className="text-[11px] text-slate-500 mt-1">
                        Hosted by{' '}
                        <strong className="text-slate-700">
                          {activeCustomGroup.creatorName}
                        </strong>{' '}
                        ({activeCustomGroup.creatorHandle})
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {activeCustomGroup.visibility === 'private' &&
                        activeCustomGroup.inviteCode && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyGroupInviteCode(activeCustomGroup.inviteCode!)
                            }
                            className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-[11px] font-mono font-bold text-violet-800 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            title="Copy private group invite code"
                          >
                            {copiedInviteCode ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 text-violet-600" />
                                <span>Code: {activeCustomGroup.inviteCode}</span>
                              </>
                            )}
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
                            className="px-2.5 py-1.5 min-h-[34px] rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-800 inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-[#007AFF]" />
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
                              addMembersToCreatorGroupChat(activeCustomGroup, [
                                myNormalizedHandle,
                              ]).catch(() => {});
                              onTriggerHaptic([8, 16]);
                            }}
                            className="px-3 py-1.5 min-h-[34px] rounded-xl bg-[#007AFF] hover:bg-[#0066DD] text-white text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            Join Group
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Quick Invite @handle Bar */}
                  {showInviteInput && (
                    <form
                      onSubmit={handleInviteMemberToActiveGroup}
                      className="flex items-center gap-2 pt-2 border-t border-slate-200/70 animate-fadeIn"
                    >
                      <input
                        type="text"
                        value={inviteHandleDraft}
                        onChange={(e) => setInviteHandleDraft(e.target.value)}
                        placeholder="Add @handle(s) to this group..."
                        className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF]"
                      />
                      <button
                        type="submit"
                        disabled={invitingMember || !inviteHandleDraft.trim()}
                        className="px-3 h-8 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
                      >
                        {invitingMember ? 'Adding...' : 'Add Member'}
                      </button>
                    </form>
                  )}

                  {/* Member Handles Preview */}
                  {activeCustomGroup.memberHandles && activeCustomGroup.memberHandles.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5 text-[10.5px] text-slate-500">
                      <span className="font-semibold text-slate-600">Members:</span>
                      {activeCustomGroup.memberHandles.slice(0, 8).map((h) => (
                        <span
                          key={h}
                          className="px-2 py-0.5 rounded-full bg-white/85 border border-slate-200/70 text-slate-700 font-medium"
                        >
                          {h}
                        </span>
                      ))}
                      {activeCustomGroup.memberHandles.length > 8 && (
                        <span className="text-slate-400">
                          +{activeCustomGroup.memberHandles.length - 8} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Shared-Surface Voice Chat Morph Stage (unclipped) */
                <div className="overflow-visible relative z-20">
                  <VoiceChatMorphCard
                    listenerProfile={listenerProfile}
                    leaderboardProfiles={leaderboardProfiles}
                    chatMessages={chatMessages}
                    currentTrackTitle={currentTrackTitle}
                    onTriggerHaptic={onTriggerHaptic}
                  />
                </div>
              )}

              {/* iMessage Group Chat Stream */}
              <div className="h-[320px] sm:h-[370px] overflow-y-auto rounded-[24px] bg-white border border-slate-200/80 px-3 sm:px-4 py-3.5 space-y-2 shadow-inner">
                <div className="text-center pb-1.5">
                  <span className="text-[11px] font-medium text-slate-400">
                    {activeCustomGroup
                      ? `${activeCustomGroup.visibility === 'private' ? 'Private' : 'Public'} Group · ${activeCustomGroup.name}`
                      : 'iMessage · Today'}
                  </span>
                </div>

                {displayedMessages.length === 0 ? (
                  <div className="h-[230px] flex flex-col items-center justify-center text-center px-4 text-slate-500 space-y-2.5">
                    <span className="w-11 h-11 rounded-full bg-[#007AFF]/10 text-[#007AFF] inline-flex items-center justify-center">
                      {activeCustomGroup?.visibility === 'private' ? (
                        <Lock className="w-5 h-5 text-violet-600" strokeWidth={2.2} />
                      ) : (
                        <MessageSquare className="w-5 h-5" strokeWidth={2.2} />
                      )}
                    </span>
                    <div className="text-sm font-semibold text-slate-900">
                      {activeCustomGroup
                        ? `Welcome to ${activeCustomGroup.name}`
                        : 'Start the group chat'}
                    </div>
                    <p className="text-xs max-w-xs text-slate-500">
                      {activeCustomGroup
                        ? activeCustomGroup.visibility === 'private'
                          ? 'Drop the first message or share the private invite code above to bring creators in.'
                          : 'Kick off the conversation in this public creator group chat.'
                        : 'Send a message below to talk live with listeners or drop a track request for mrbiggs717o.'}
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
                          isSameSenderAsPrev ? 'mt-0.5' : 'mt-2.5'
                        }`}
                      >
                        {/* Group Chat Sender Label (shown once per message cluster for received messages) */}
                        {!isMine && !isSameSenderAsPrev && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 ml-9 mb-1">
                            <span className="font-semibold text-slate-600">{msg.authorName}</span>
                            <span>{msg.authorHandle}</span>
                            {msg.streakDays > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-orange-500 font-medium tabular-nums">
                                  {msg.streakDays}d
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatRelativeTime(msg.createdAt)}</span>
                          </div>
                        )}

                        <div
                          className={`flex items-end gap-2 max-w-[88%] sm:max-w-[78%] ${
                            isMine ? 'flex-row-reverse' : 'flex-row'
                          }`}
                        >
                          {/* Bottom-aligned circular avatar on received messages (authentic iMessage group chat) */}
                          {!isMine && (
                            <div className="w-7 shrink-0">
                              <MemberAvatar
                                name={msg.authorName}
                                avatarDataUrl={avatarUrl}
                                tone={msg.avatarTone || 'navy'}
                                size="sm"
                              />
                            </div>
                          )}

                          <div className="relative group/bubble min-w-0">
                            {/* Floating Tapback Picker */}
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

                            {/* Reply Quote Snippet */}
                            {msg.replyToName && (
                              <div
                                className={`text-[10px] mb-1 px-2.5 py-0.5 rounded-full inline-block ${
                                  isMine
                                    ? 'bg-blue-50 text-[#007AFF] font-medium'
                                    : 'bg-slate-100 text-slate-500 font-medium'
                                }`}
                              >
                                Replied to {msg.replyToName}
                              </div>
                            )}

                            {/* Authentic iMessage Bubble */}
                            <div
                              onClick={() =>
                                setActiveTapbackMsgId((curr) =>
                                  curr === msg.id ? null : msg.id
                                )
                              }
                              className={`relative px-3.5 py-2 text-[13px] leading-snug break-words cursor-pointer transition-transform active:scale-[0.985] ${
                                isMine
                                  ? 'bg-gradient-to-b from-[#1A8BFF] to-[#007AFF] text-white rounded-[20px] rounded-br-[5px] shadow-[0_2px_8px_rgba(0,122,255,0.28)]'
                                  : 'bg-[#E9E9EB] text-[#111318] rounded-[20px] rounded-bl-[5px]'
                              }`}
                            >
                              <p>{renderTextWithMentions(msg.content, isMine)}</p>

                              {/* Corner iMessage Tapback Badge */}
                              {tapback && (
                                <span
                                  className={`absolute -top-2.5 ${
                                    isMine ? '-left-2' : '-right-2'
                                  } w-6 h-6 rounded-full flex items-center justify-center text-xs shadow-sm border-2 border-white ${
                                    isMine ? 'bg-[#E9E9EB]' : 'bg-[#007AFF]'
                                  }`}
                                >
                                  {tapback}
                                </span>
                              )}
                            </div>

                            {/* Subtle Inline Actions (Reply & React) */}
                            <div
                              className={`mt-1 flex items-center gap-2.5 text-[10px] font-medium text-slate-400 ${
                                isMine ? 'justify-end pr-1' : 'justify-start pl-1'
                              }`}
                            >
                              {isMine && (
                                <span className="tabular-nums">
                                  {formatRelativeTime(msg.createdAt)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveTapbackMsgId((curr) =>
                                    curr === msg.id ? null : msg.id
                                  )
                                }
                                className="inline-flex items-center gap-1 hover:text-[#007AFF] cursor-pointer transition-colors"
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
                                  className="inline-flex items-center gap-1 hover:text-[#007AFF] cursor-pointer transition-colors"
                                >
                                  <Reply className="w-3 h-3" />
                                  <span>Reply</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Delivered receipt on latest sent bubble */}
                        {isMine && msg.id === lastMyMessageId && (
                          <span className="text-[10px] font-medium text-slate-400 pr-1 mt-0.5">
                            Delivered
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* iMessage + Liquid Glass Bottom Composer */}
              {listenerProfile ? (
                <form onSubmit={handleSendChat} className="space-y-2">
                  {replyToAuthor && (
                    <div className="flex items-center justify-between text-xs px-3 py-1.5 rounded-2xl bg-[#EEF6FF] text-[#0066DD] border border-[#007AFF]/20">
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
                    <div className="flex flex-wrap items-center gap-1.5 px-1">
                      <span className="text-[11px] text-slate-500 font-medium">Tag:</span>
                      {chatMentionSuggestions.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setChatDraft((prev) => applyMentionSuggestion(prev, h))}
                          className="lg-pill lg-silver px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          {h}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="lg-imessage-bar rounded-full pl-4 pr-1.5 py-1.5 flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={500}
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder={
                        activeCustomGroup
                          ? `Message ${activeCustomGroup.name}...`
                          : `iMessage as ${listenerProfile.displayName}...`
                      }
                      className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none min-w-0"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat || !chatDraft.trim()}
                      aria-label="Send message"
                      className="lg-pill lg-blue-send w-9 h-9 min-h-[36px] min-w-[36px] cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      <ArrowUp className="w-4 h-4 text-white" strokeWidth={2.8} />
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-3.5 rounded-2xl bg-[#F2F5FB] border border-slate-200/80 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span>Create a User Profile to join the live group chat.</span>
                  <button
                    type="button"
                    onClick={() => onNavigateModal('profile')}
                    className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
                  >
                    Open User Profile
                  </button>
                </div>
              )}
            </>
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
                    <span className="text-[11px] text-slate-500">Tag:</span>
                    {noteMentionSuggestions.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setNoteDraft((prev) => applyMentionSuggestion(prev, h))}
                        className="lg-pill lg-silver px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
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
                  onClick={() => onNavigateModal('profile')}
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
                          <div className={`text-[10px] truncate ${style.sub}`}>
                            {item.authorHandle} · {formatRelativeTime(item.createdAt)}
                          </div>
                        </div>
                      </div>
                      {item.pinType && item.pinType !== 'note' && (
                        <span
                          className={`text-[10px] font-semibold capitalize shrink-0 ${style.sub}`}
                        >
                          {item.pinType.replace('_', ' ')}
                        </span>
                      )}
                    </div>

                    <p className={`text-[13px] leading-relaxed font-medium break-words ${style.ink}`}>
                      {renderTextWithMentions(item.note, isDarkBubble)}
                    </p>

                    {item.mediaUrl && (
                      <a
                        href={item.mediaUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`text-[11px] underline inline-flex items-center gap-1 truncate ${style.sub} hover:opacity-100`}
                      >
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.mediaUrl}</span>
                      </a>
                    )}

                    {item.trackTag && (
                      <div className={`text-[11px] inline-flex items-center gap-1.5 truncate ${style.sub}`}>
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
                            <div className="text-[10px] text-slate-400 mb-0.5 px-1">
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
                        <span className="text-[11px] text-slate-500">Tag:</span>
                        {replyMentionSuggestions.map((h) => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => setReplyDraft((prev) => applyMentionSuggestion(prev, h))}
                            className="lg-pill lg-silver px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer"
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
                      onClick={() => onNavigateModal('profile')}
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

                {forumSubView === 'announcements' ? (
                  <div className="space-y-3 animate-fadeIn">
                    {OFFICIAL_ANNOUNCEMENTS.map((ann) => (
                      <article
                        key={ann.id}
                        className="rounded-[20px] border border-slate-200/80 bg-[#F5F7FB] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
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
                              onClick={() => onNavigateModal('profile')}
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
                                <span className="text-[11px] text-slate-500">Tag:</span>
                                {threadBodyMentionSuggestions.map((h) => (
                                  <button
                                    key={h}
                                    type="button"
                                    onClick={() =>
                                      setNewThreadBody((prev) => applyMentionSuggestion(prev, h))
                                    }
                                    className="lg-pill lg-silver px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer"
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
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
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

      {/* SECTION 4: LIVE MUSIC BATTLES */}
      {sectionTab === 'battles' && (
        <div className="space-y-3.5">
          <div className="rounded-[24px] bg-white/92 border border-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                className="text-base font-bold text-slate-900"
                style={{ fontFamily: 'var(--font-heading)' }}
              >
                Head-to-Head Catalog Clash
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Vote on matchups · +75 Pts &amp; +150 Club Pts
              </p>
            </div>
            <span className="text-xs font-semibold text-[#007AFF] tabular-nums">
              {votedBattleIds.length} votes cast
            </span>
          </div>

          <div className="space-y-3">
            {musicBattles.map((battle) => {
              const totalVotes = Math.max(1, battle.votesA + battle.votesB);
              const pctA = Math.round((battle.votesA / totalVotes) * 100);
              const pctB = 100 - pctA;
              const alreadyVoted = votedBattleIds.includes(battle.battleId);
              return (
                <div
                  key={battle.battleId}
                  className="rounded-[24px] bg-white/92 border border-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900">{battle.title}</h4>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {battle.votesA + battle.votesB} total votes
                    </span>
                  </div>

                  {/* Vote Share Bar */}
                  <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-rose-500 transition-all duration-300"
                      style={{ width: `${pctA}%` }}
                    />
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-[#007AFF] transition-all duration-300"
                      style={{ width: `${pctB}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={alreadyVoted || votingBattleId === battle.battleId}
                      onClick={async () => {
                        if (!onVoteBattle || alreadyVoted) return;
                        setVotingBattleId(battle.battleId);
                        try {
                          await onVoteBattle(battle.battleId, 'A');
                          onTriggerHaptic([8, 18]);
                        } finally {
                          setVotingBattleId(null);
                        }
                      }}
                      className={`lg-pill !justify-between w-full px-4 py-3 min-h-[54px] text-left cursor-pointer disabled:opacity-80 gap-2 ${
                        alreadyVoted ? 'lg-silver' : 'lg-sunset'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] opacity-75">Corner A</div>
                        <div className="text-xs font-bold truncate">{battle.trackATitle}</div>
                      </div>
                      <span className="text-xs font-bold tabular-nums shrink-0">
                        {pctA}% ({battle.votesA})
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={alreadyVoted || votingBattleId === battle.battleId}
                      onClick={async () => {
                        if (!onVoteBattle || alreadyVoted) return;
                        setVotingBattleId(battle.battleId);
                        try {
                          await onVoteBattle(battle.battleId, 'B');
                          onTriggerHaptic([8, 18]);
                        } finally {
                          setVotingBattleId(null);
                        }
                      }}
                      className={`lg-pill !justify-between w-full px-4 py-3 min-h-[54px] text-left cursor-pointer disabled:opacity-80 gap-2 ${
                        alreadyVoted ? 'lg-silver' : 'lg-cyan'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] opacity-75">Corner B</div>
                        <div className="text-xs font-bold truncate">{battle.trackBTitle}</div>
                      </div>
                      <span className="text-xs font-bold tabular-nums shrink-0">
                        {pctB}% ({battle.votesB})
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 5: COMMUNITY SUGGESTIONS & FEEDBACK */}
      {sectionTab === 'suggestions' && (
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
                      onClick={() => onNavigateModal('profile')}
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
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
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

      {/* SECTION 6: TWEETS FEED (X / @biggs717o) */}
      {sectionTab === 'feed' && (
        <div className="space-y-4">
          <div className="rounded-[24px] bg-white/92 border border-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/aistudio/HUyqsQnXwAEdS4F_a06d8460.jpeg"
                alt="@biggs717o Tweets"
                className="w-11 h-11 rounded-full object-cover ring-2 ring-white shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#007AFF]">
                  Tweets on X
                </div>
                <h3
                  className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate"
                  style={{ fontFamily: 'var(--font-heading)' }}
                >
                  @biggs717o
                </h3>
              </div>
            </div>

            <a
              href="https://x.com/biggs717o?s=21"
              target="_blank"
              rel="noreferrer"
              onClick={() => onTriggerHaptic(8)}
              className="lg-pill lg-obsidian !justify-between px-3.5 py-2 min-h-[42px] gap-2 shrink-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="lg-icon-lens w-6 h-6 text-[10px] font-bold">X</span>
                <span className="text-xs font-semibold whitespace-nowrap">Follow @biggs717o</span>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-80" />
            </a>
          </div>

          {/* TWEETS GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredPosts.map((post) => {
              const activeReactionKey = reactions[post.id];
              const ActiveReactionIcon = REACTION_OPTIONS.find(
                (r) => r.key === activeReactionKey
              )?.Icon;

              const bubbleBgClass =
                post.bubbleStyle === 'blue'
                  ? 'bg-gradient-to-b from-[#1A8BFF] to-[#007AFF] text-white'
                  : post.bubbleStyle === 'green'
                  ? 'bg-gradient-to-b from-[#34C759] to-[#24B24B] text-white'
                  : 'bg-[#E9E9EB] text-[#111318]';

              const followGlassClass =
                post.platform === 'x'
                  ? 'lg-obsidian'
                  : post.platform === 'instagram'
                  ? 'lg-sunset'
                  : post.platform === 'tiktok'
                  ? 'lg-cyan'
                  : 'lg-emerald';

              return (
                <article
                  key={post.id}
                  className="group relative rounded-[24px] bg-white/92 border border-white p-4 flex flex-col justify-between gap-3 shadow-xs transition-transform duration-200 hover:-translate-y-0.5 text-slate-900"
                >
                  {/* Sender Row + Liquid Glass Follow Button */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={post.avatar}
                          alt={post.author}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-xs"
                        />
                        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-900 text-white text-[8px] font-bold flex items-center justify-center ring-2 ring-white">
                          {post.platformCode}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-xs font-bold text-slate-900 truncate">
                          <span className="truncate">{post.author}</span>
                          <span className="w-3.5 h-3.5 rounded-full bg-[#007AFF] inline-flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 text-white" strokeWidth={2.8} />
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {post.handle} · {post.timestamp}
                        </div>
                      </div>
                    </div>

                    <a
                      href={post.followUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => onTriggerHaptic(8)}
                      className={`lg-pill ${followGlassClass} pl-3 pr-2.5 py-1.5 min-h-[36px] text-[11px] font-semibold shrink-0 gap-1 whitespace-nowrap`}
                    >
                      <span>{post.followLabel}</span>
                      <ArrowUpRight className="w-3 h-3" strokeWidth={2.4} />
                    </a>
                  </div>

                  {/* Clean Unboxed Metadata */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                    <span className="font-medium text-slate-700">{post.editionTag}</span>
                    <span>{post.platformName}</span>
                  </div>

                  {/* Authentic iMessage Bubble with Corner Tapback */}
                  <div
                    className={`relative rounded-[20px] rounded-bl-[5px] px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs ${bubbleBgClass}`}
                  >
                    <p>{post.caption}</p>
                    {ActiveReactionIcon && (
                      <span className="absolute -top-2.5 -right-2 w-6 h-6 rounded-full bg-white text-[#007AFF] border border-slate-200 flex items-center justify-center shadow animate-fadeIn">
                        <ActiveReactionIcon className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>

                  {/* Media Preview */}
                  {post.mediaUrl && (
                    <a
                      href={post.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="relative aspect-video w-full rounded-2xl bg-slate-100 overflow-hidden block group/media"
                    >
                      <img
                        src={post.mediaUrl}
                        alt={post.caption}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover/media:scale-105 transition-transform duration-500"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                      {post.mediaOverlayTag && (
                        <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                          {post.mediaOverlayTag}
                        </div>
                      )}
                      <div className="pointer-events-none absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/95 text-slate-900 text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow flex items-center gap-1">
                        <span>Open {post.platformName}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </div>
                    </a>
                  )}

                  {/* Footer: Metrics, Tapback Bar & Liquid Glass Actions */}
                  <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3 text-rose-500" />
                          {post.metrics.likes}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="w-3 h-3 text-slate-400" />
                          {post.metrics.comments}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Share2 className="w-3 h-3 text-slate-400" />
                          {post.metrics.sharesOrViews}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">{post.deliveryStatus}</span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {REACTION_OPTIONS.map(({ key, label, Icon }) => {
                          const isActive = activeReactionKey === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                onToggleReaction(post.id, key);
                                onTriggerHaptic(8);
                              }}
                              title={label}
                              aria-label={label}
                              className={`lg-pill w-8 h-8 cursor-pointer ${
                                isActive ? 'lg-blue-send scale-105' : 'lg-silver'
                              }`}
                            >
                              <Icon
                                className={`w-3.5 h-3.5 ${
                                  isActive ? 'text-white' : 'text-slate-600'
                                }`}
                                strokeWidth={2.2}
                              />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSectionTab('notes');
                            setNotePinType(
                              post.platform === 'tiktok' || post.platform === 'youtube'
                                ? 'clip'
                                : 'note'
                            );
                            setNoteDraft(post.caption.slice(0, 200));
                            setNoteMediaUrl(post.postUrl);
                            onTriggerHaptic(8);
                          }}
                          className="lg-pill lg-silver px-3 py-1.5 min-h-[34px] text-[11px] font-semibold cursor-pointer gap-1 whitespace-nowrap"
                          title="Pin this moment to the Visitor Wall"
                        >
                          <Pin className="w-3 h-3 text-[#007AFF]" />
                          <span>Pin</span>
                        </button>

                        {post.inSiteAction && (
                          <button
                            type="button"
                            onClick={() => {
                              onNavigateModal(post.inSiteAction!.modalTarget);
                              onTriggerHaptic(8);
                            }}
                            className="lg-pill lg-obsidian pl-3 pr-2 py-1.5 min-h-[34px] text-[11px] font-semibold cursor-pointer gap-1.5 whitespace-nowrap"
                          >
                            <span>{post.inSiteAction.label}</span>
                            <span className="lg-icon-lens w-5 h-5">
                              <ChevronRight className="w-3 h-3 text-white" strokeWidth={2.4} />
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
