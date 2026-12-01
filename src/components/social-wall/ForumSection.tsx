import {
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Plus,
} from 'lucide-react';
import {
  ForumCategory,
  type ForumReply,
  type ForumThread,
  type ListenerProfile,
} from '../../types';
import { OFFICIAL_ANNOUNCEMENTS, FORUM_CATEGORIES } from './wallData';
import { formatRelativeTime, renderTextWithMentions, applyMentionSuggestion } from './wallText';
import { MemberAvatar } from './MemberAvatar';
import type { Dispatch, SetStateAction, FormEvent } from 'react';

export interface ForumSectionProps {
  creatingThread: boolean;
  filteredForumThreads: ForumThread[];
  forumFilter: ForumCategory | "All";
  forumSubView: "discussions" | "announcements";
  forumThreads: ForumThread[];
  handleCreateThread: (e: FormEvent) => Promise<void>;
  handlePostReply: (e: FormEvent) => Promise<void>;
  handleUpvoteThread: (threadId: string) => Promise<void>;
  listenerProfile: ListenerProfile | null;
  newThreadBody: string;
  newThreadCategory: ForumCategory;
  newThreadTitle: string;
  onNavigateModal: (modalName: "media" | "profile" | "games" | "club" | "analytics" | "calendar" | "Lookbook" | "shop" | "music" | "ad-slots" | "sponsorships" | "brand collabs" | "tour" | "bio" | "Get in touch" | "newsletter" | "member" | "inbox" | "talent") => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  replyDraft: string;
  replyMentionSuggestions: string[];
  resolveAvatarUrl: (profileId?: string | undefined, handle?: string | undefined) => string | undefined;
  selectedThread: ForumThread | null;
  sendingReply: boolean;
  setForumFilter: Dispatch<SetStateAction<ForumCategory | "All">>;
  setForumSubView: Dispatch<SetStateAction<"discussions" | "announcements">>;
  setNewThreadBody: Dispatch<SetStateAction<string>>;
  setNewThreadCategory: Dispatch<SetStateAction<ForumCategory>>;
  setNewThreadTitle: Dispatch<SetStateAction<string>>;
  setReplyDraft: Dispatch<SetStateAction<string>>;
  setSelectedThreadId: Dispatch<SetStateAction<string | null>>;
  setShowNewThreadForm: Dispatch<SetStateAction<boolean>>;
  showNewThreadForm: boolean;
  threadBodyMentionSuggestions: string[];
  threadReplies: ForumReply[];
  upvotedIds: string[];
}

export function ForumSection({
  creatingThread,
  filteredForumThreads,
  forumFilter,
  forumSubView,
  forumThreads,
  handleCreateThread,
  handlePostReply,
  handleUpvoteThread,
  listenerProfile,
  newThreadBody,
  newThreadCategory,
  newThreadTitle,
  onNavigateModal,
  onTriggerHaptic,
  replyDraft,
  replyMentionSuggestions,
  resolveAvatarUrl,
  selectedThread,
  sendingReply,
  setForumFilter,
  setForumSubView,
  setNewThreadBody,
  setNewThreadCategory,
  setNewThreadTitle,
  setReplyDraft,
  setSelectedThreadId,
  setShowNewThreadForm,
  showNewThreadForm,
  threadBodyMentionSuggestions,
  threadReplies,
  upvotedIds,
}: ForumSectionProps) {
  return (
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
  );
}
