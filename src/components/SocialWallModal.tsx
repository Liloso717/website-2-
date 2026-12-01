/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  Lightbulb,
  Lock,
  MessageSquare,
  MessagesSquare,
  Plus,
  StickyNote,
  Swords,
  Trophy,
  Users,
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
  SuggestionCategory,
  WallNote,
  WallPinType,
} from '../types';
import {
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
import { type WallSectionTab } from './social-wall/wallData';
import { formatRelativeTime, getMentionSuggestions } from './social-wall/wallText';
import { MemberAvatar } from './social-wall/MemberAvatar';
import { ChatSection } from './social-wall/ChatSection';
import { NotesSection } from './social-wall/NotesSection';
import { ForumSection } from './social-wall/ForumSection';
import { BattlesSection } from './social-wall/BattlesSection';
import { SuggestionsSection } from './social-wall/SuggestionsSection';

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
      : 'Feedback & Votes';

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
      : `${suggestions.length} listener ideas`;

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
                Group chat · Notes · Forum · Battles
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
        <ChatSection
          activeCustomGroup={activeCustomGroup}
          activeGroupId={activeGroupId}
          activeTapbackMsgId={activeTapbackMsgId}
          allKnownHandles={allKnownHandles}
          chatDraft={chatDraft}
          chatEndRef={chatEndRef}
          chatMentionSuggestions={chatMentionSuggestions}
          chatMessages={chatMessages}
          chatSubView={chatSubView}
          chatTapbacks={chatTapbacks}
          copiedInviteCode={copiedInviteCode}
          creatingGroup={creatingGroup}
          currentTrackTitle={currentTrackTitle}
          displayedMessages={displayedMessages}
          groupFormError={groupFormError}
          handleCopyGroupInviteCode={handleCopyGroupInviteCode}
          handleCreateCreatorGroup={handleCreateCreatorGroup}
          handleInviteMemberToActiveGroup={handleInviteMemberToActiveGroup}
          handleJoinByInviteCode={handleJoinByInviteCode}
          handleSendChat={handleSendChat}
          inviteHandleDraft={inviteHandleDraft}
          invitingMember={invitingMember}
          joinCodeDraft={joinCodeDraft}
          joinCodeStatus={joinCodeStatus}
          lastMyMessageId={lastMyMessageId}
          leaderboardProfiles={leaderboardProfiles}
          listenerProfile={listenerProfile}
          mentionNotifications={mentionNotifications}
          myNormalizedHandle={myNormalizedHandle}
          newGroupCategory={newGroupCategory}
          newGroupDescription={newGroupDescription}
          newGroupInvitesDraft={newGroupInvitesDraft}
          newGroupName={newGroupName}
          newGroupVisibility={newGroupVisibility}
          onMarkAllMentionsRead={onMarkAllMentionsRead}
          onMarkMentionRead={onMarkMentionRead}
          onNavigateModal={onNavigateModal}
          onTriggerHaptic={onTriggerHaptic}
          replyToAuthor={replyToAuthor}
          resolveAvatarUrl={resolveAvatarUrl}
          sendingChat={sendingChat}
          setActiveGroupId={setActiveGroupId}
          setActiveTapbackMsgId={setActiveTapbackMsgId}
          setChatDraft={setChatDraft}
          setChatSubView={setChatSubView}
          setGroupFormError={setGroupFormError}
          setInviteHandleDraft={setInviteHandleDraft}
          setJoinCodeDraft={setJoinCodeDraft}
          setJoinCodeStatus={setJoinCodeStatus}
          setNewGroupCategory={setNewGroupCategory}
          setNewGroupDescription={setNewGroupDescription}
          setNewGroupInvitesDraft={setNewGroupInvitesDraft}
          setNewGroupName={setNewGroupName}
          setNewGroupVisibility={setNewGroupVisibility}
          setReplyToAuthor={setReplyToAuthor}
          setShowCreateGroupForm={setShowCreateGroupForm}
          setShowInviteInput={setShowInviteInput}
          setShowJoinCodeBox={setShowJoinCodeBox}
          showCreateGroupForm={showCreateGroupForm}
          showInviteInput={showInviteInput}
          showJoinCodeBox={showJoinCodeBox}
          toggleChatTapback={toggleChatTapback}
          unreadMentionCount={unreadMentionCount}
          visibleCreatorGroups={visibleCreatorGroups}
        />
      )}

      {/* SECTION 2: WALL NOTES PINBOARD */}
      {sectionTab === 'notes' && (
        <NotesSection
          attachTrackTag={attachTrackTag}
          currentTrackTitle={currentTrackTitle}
          handlePinNote={handlePinNote}
          listenerProfile={listenerProfile}
          noteDraft={noteDraft}
          noteMediaUrl={noteMediaUrl}
          noteMentionSuggestions={noteMentionSuggestions}
          notePinType={notePinType}
          noteTone={noteTone}
          onNavigateModal={onNavigateModal}
          onTriggerHaptic={onTriggerHaptic}
          resolveAvatarUrl={resolveAvatarUrl}
          sendingNote={sendingNote}
          setAttachTrackTag={setAttachTrackTag}
          setNoteDraft={setNoteDraft}
          setNoteMediaUrl={setNoteMediaUrl}
          setNotePinType={setNotePinType}
          setNoteTone={setNoteTone}
          wallNotes={wallNotes}
        />
      )}

      {/* SECTION 3: PUBLIC FORUM */}
      {sectionTab === 'forum' && (
        <ForumSection
          creatingThread={creatingThread}
          filteredForumThreads={filteredForumThreads}
          forumFilter={forumFilter}
          forumSubView={forumSubView}
          forumThreads={forumThreads}
          handleCreateThread={handleCreateThread}
          handlePostReply={handlePostReply}
          handleUpvoteThread={handleUpvoteThread}
          listenerProfile={listenerProfile}
          newThreadBody={newThreadBody}
          newThreadCategory={newThreadCategory}
          newThreadTitle={newThreadTitle}
          onNavigateModal={onNavigateModal}
          onTriggerHaptic={onTriggerHaptic}
          replyDraft={replyDraft}
          replyMentionSuggestions={replyMentionSuggestions}
          resolveAvatarUrl={resolveAvatarUrl}
          selectedThread={selectedThread}
          sendingReply={sendingReply}
          setForumFilter={setForumFilter}
          setForumSubView={setForumSubView}
          setNewThreadBody={setNewThreadBody}
          setNewThreadCategory={setNewThreadCategory}
          setNewThreadTitle={setNewThreadTitle}
          setReplyDraft={setReplyDraft}
          setSelectedThreadId={setSelectedThreadId}
          setShowNewThreadForm={setShowNewThreadForm}
          showNewThreadForm={showNewThreadForm}
          threadBodyMentionSuggestions={threadBodyMentionSuggestions}
          threadReplies={threadReplies}
          upvotedIds={upvotedIds}
        />
      )}

      {/* SECTION 4: LIVE MUSIC BATTLES */}
      {sectionTab === 'battles' && (
        <BattlesSection
          musicBattles={musicBattles}
          onTriggerHaptic={onTriggerHaptic}
          onVoteBattle={onVoteBattle}
          setVotingBattleId={setVotingBattleId}
          votedBattleIds={votedBattleIds}
          votingBattleId={votingBattleId}
        />
      )}

      {/* SECTION 5: COMMUNITY SUGGESTIONS & FEEDBACK */}
      {sectionTab === 'suggestions' && (
        <SuggestionsSection
          filteredSuggestions={filteredSuggestions}
          handleCreateSuggestion={handleCreateSuggestion}
          handleUpvoteSuggestion={handleUpvoteSuggestion}
          listenerProfile={listenerProfile}
          onNavigateModal={onNavigateModal}
          onTriggerHaptic={onTriggerHaptic}
          setShowSuggestionForm={setShowSuggestionForm}
          setSugCategory={setSugCategory}
          setSugDetails={setSugDetails}
          setSugTitle={setSugTitle}
          setSuggestionFilter={setSuggestionFilter}
          setSuggestionSort={setSuggestionSort}
          showSuggestionForm={showSuggestionForm}
          submittingSuggestion={submittingSuggestion}
          sugCategory={sugCategory}
          sugDetails={sugDetails}
          sugTitle={sugTitle}
          suggestionFilter={suggestionFilter}
          suggestionSort={suggestionSort}
          upvotedSuggestionIds={upvotedSuggestionIds}
        />
      )}
    </div>
  );
}
