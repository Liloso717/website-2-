import { Lightbulb, Plus, ThumbsUp } from 'lucide-react';
import { type CommunitySuggestion, type ListenerProfile, SuggestionCategory } from '../../types';
import { SUGGESTION_CATEGORIES } from './wallData';
import { formatRelativeTime } from './wallText';
import type { Dispatch, SetStateAction, FormEvent } from 'react';

export interface SuggestionsSectionProps {
  filteredSuggestions: CommunitySuggestion[];
  handleCreateSuggestion: (e: FormEvent) => Promise<void>;
  handleUpvoteSuggestion: (suggestionId: string) => Promise<void>;
  listenerProfile: ListenerProfile | null;
  onNavigateModal: (modalName: "media" | "profile" | "games" | "club" | "analytics" | "calendar" | "Lookbook" | "shop" | "music" | "ad-slots" | "sponsorships" | "brand collabs" | "tour" | "bio" | "Get in touch" | "newsletter" | "member" | "inbox" | "talent") => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  setShowSuggestionForm: Dispatch<SetStateAction<boolean>>;
  setSugCategory: Dispatch<SetStateAction<SuggestionCategory>>;
  setSugDetails: Dispatch<SetStateAction<string>>;
  setSugTitle: Dispatch<SetStateAction<string>>;
  setSuggestionFilter: Dispatch<SetStateAction<SuggestionCategory | "All">>;
  setSuggestionSort: Dispatch<SetStateAction<"top" | "newest">>;
  showSuggestionForm: boolean;
  submittingSuggestion: boolean;
  sugCategory: SuggestionCategory;
  sugDetails: string;
  sugTitle: string;
  suggestionFilter: SuggestionCategory | "All";
  suggestionSort: "top" | "newest";
  upvotedSuggestionIds: string[];
}

export function SuggestionsSection({
  filteredSuggestions,
  handleCreateSuggestion,
  handleUpvoteSuggestion,
  listenerProfile,
  onNavigateModal,
  onTriggerHaptic,
  setShowSuggestionForm,
  setSugCategory,
  setSugDetails,
  setSugTitle,
  setSuggestionFilter,
  setSuggestionSort,
  showSuggestionForm,
  submittingSuggestion,
  sugCategory,
  sugDetails,
  sugTitle,
  suggestionFilter,
  suggestionSort,
  upvotedSuggestionIds,
}: SuggestionsSectionProps) {
  return (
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
  );
}
