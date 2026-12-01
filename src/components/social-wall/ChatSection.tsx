import {
  ArrowRight,
  ArrowUp,
  AtSign,
  Bell,
  Check,
  Copy,
  Globe,
  KeyRound,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  Reply,
  SmilePlus,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CommunityChatMessage,
  CreatorGroupChat,
  GroupChatCategory,
  GroupChatVisibility,
  ListenerProfile,
  MentionNotification,
} from '../../types';
import { addMembersToCreatorGroupChat, normalizeGroupHandle } from '../../services/community';
import { VoiceChatMorphCard } from '../VoiceChatMorphCard';
import { OFFICIAL_ANNOUNCEMENTS, GROUP_CHAT_CATEGORIES, CHAT_TAPBACKS } from './wallData';
import { formatRelativeTime, renderTextWithMentions, applyMentionSuggestion } from './wallText';
import { MemberAvatar } from './MemberAvatar';
import type { Dispatch, SetStateAction, RefObject, FormEvent } from 'react';

export interface ChatSectionProps {
  activeCustomGroup: CreatorGroupChat | null;
  activeGroupId: string;
  activeTapbackMsgId: string | null;
  allKnownHandles: string[];
  chatDraft: string;
  chatEndRef: RefObject<HTMLDivElement | null>;
  chatMentionSuggestions: string[];
  chatMessages: CommunityChatMessage[];
  chatSubView: "room" | "announcements" | "mentions";
  chatTapbacks: Record<string, string>;
  copiedInviteCode: boolean;
  creatingGroup: boolean;
  currentTrackTitle: string;
  displayedMessages: CommunityChatMessage[];
  groupFormError: string | null;
  handleCopyGroupInviteCode: (code: string) => void;
  handleCreateCreatorGroup: (e: FormEvent) => Promise<void>;
  handleInviteMemberToActiveGroup: (e: FormEvent) => Promise<void>;
  handleJoinByInviteCode: (e: FormEvent) => Promise<void>;
  handleSendChat: (e: FormEvent) => Promise<void>;
  inviteHandleDraft: string;
  invitingMember: boolean;
  joinCodeDraft: string;
  joinCodeStatus: string | null;
  lastMyMessageId: string | null;
  leaderboardProfiles: ListenerProfile[];
  listenerProfile: ListenerProfile | null;
  mentionNotifications: MentionNotification[];
  myNormalizedHandle: string;
  newGroupCategory: GroupChatCategory;
  newGroupDescription: string;
  newGroupInvitesDraft: string;
  newGroupName: string;
  newGroupVisibility: GroupChatVisibility;
  onMarkAllMentionsRead: ((ids: string[]) => Promise<void>) | undefined;
  onMarkMentionRead: ((id: string) => Promise<void>) | undefined;
  onNavigateModal: (modalName: "media" | "profile" | "games" | "club" | "analytics" | "calendar" | "Lookbook" | "shop" | "music" | "ad-slots" | "sponsorships" | "brand collabs" | "tour" | "bio" | "Get in touch" | "newsletter" | "member" | "inbox" | "talent") => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  replyToAuthor: string;
  resolveAvatarUrl: (profileId?: string | undefined, handle?: string | undefined) => string | undefined;
  sendingChat: boolean;
  setActiveGroupId: Dispatch<SetStateAction<string>>;
  setActiveTapbackMsgId: Dispatch<SetStateAction<string | null>>;
  setChatDraft: Dispatch<SetStateAction<string>>;
  setChatSubView: Dispatch<SetStateAction<"room" | "announcements" | "mentions">>;
  setGroupFormError: Dispatch<SetStateAction<string | null>>;
  setInviteHandleDraft: Dispatch<SetStateAction<string>>;
  setJoinCodeDraft: Dispatch<SetStateAction<string>>;
  setJoinCodeStatus: Dispatch<SetStateAction<string | null>>;
  setNewGroupCategory: Dispatch<SetStateAction<GroupChatCategory>>;
  setNewGroupDescription: Dispatch<SetStateAction<string>>;
  setNewGroupInvitesDraft: Dispatch<SetStateAction<string>>;
  setNewGroupName: Dispatch<SetStateAction<string>>;
  setNewGroupVisibility: Dispatch<SetStateAction<GroupChatVisibility>>;
  setReplyToAuthor: Dispatch<SetStateAction<string>>;
  setShowCreateGroupForm: Dispatch<SetStateAction<boolean>>;
  setShowInviteInput: Dispatch<SetStateAction<boolean>>;
  setShowJoinCodeBox: Dispatch<SetStateAction<boolean>>;
  showCreateGroupForm: boolean;
  showInviteInput: boolean;
  showJoinCodeBox: boolean;
  toggleChatTapback: (msgId: string, emoji: string) => void;
  unreadMentionCount: number;
  visibleCreatorGroups: CreatorGroupChat[];
}

export function ChatSection({
  activeCustomGroup,
  activeGroupId,
  activeTapbackMsgId,
  allKnownHandles,
  chatDraft,
  chatEndRef,
  chatMentionSuggestions,
  chatMessages,
  chatSubView,
  chatTapbacks,
  copiedInviteCode,
  creatingGroup,
  currentTrackTitle,
  displayedMessages,
  groupFormError,
  handleCopyGroupInviteCode,
  handleCreateCreatorGroup,
  handleInviteMemberToActiveGroup,
  handleJoinByInviteCode,
  handleSendChat,
  inviteHandleDraft,
  invitingMember,
  joinCodeDraft,
  joinCodeStatus,
  lastMyMessageId,
  leaderboardProfiles,
  listenerProfile,
  mentionNotifications,
  myNormalizedHandle,
  newGroupCategory,
  newGroupDescription,
  newGroupInvitesDraft,
  newGroupName,
  newGroupVisibility,
  onMarkAllMentionsRead,
  onMarkMentionRead,
  onNavigateModal,
  onTriggerHaptic,
  replyToAuthor,
  resolveAvatarUrl,
  sendingChat,
  setActiveGroupId,
  setActiveTapbackMsgId,
  setChatDraft,
  setChatSubView,
  setGroupFormError,
  setInviteHandleDraft,
  setJoinCodeDraft,
  setJoinCodeStatus,
  setNewGroupCategory,
  setNewGroupDescription,
  setNewGroupInvitesDraft,
  setNewGroupName,
  setNewGroupVisibility,
  setReplyToAuthor,
  setShowCreateGroupForm,
  setShowInviteInput,
  setShowJoinCodeBox,
  showCreateGroupForm,
  showInviteInput,
  showJoinCodeBox,
  toggleChatTapback,
  unreadMentionCount,
  visibleCreatorGroups,
}: ChatSectionProps) {
  return (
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
  );
}
