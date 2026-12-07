import React from 'react';
import { Check, Music2, Search, UserPlus } from 'lucide-react';
import type { ListenerProfile, ProfileReview, UgcBooking } from '../types';
import { computeProfileCoreMetrics } from '../utils/coreMetrics';
import { useFollowedProfiles } from '../utils/followStorage';
import { TONE_SWATCH_GRADIENTS } from './profileToneStyles';

export interface WhoToFollowListProps {
  profiles: ListenerProfile[];
  currentProfileId?: string | null;
  profileReviews?: ProfileReview[];
  ugcBookings?: UgcBooking[];
  onSelectProfile?: (profile: ListenerProfile) => void;
  title?: string;
  subtitle?: string;
  showSearchInput?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  maxItems?: number;
  emptyMessage?: string;
  theme?: 'dark' | 'light';
}

export const WhoToFollowList: React.FC<WhoToFollowListProps> = ({
  profiles,
  currentProfileId,
  profileReviews = [],
  ugcBookings = [],
  onSelectProfile,
  title = 'Who to Follow',
  subtitle,
  showSearchInput = false,
  searchQuery = '',
  onSearchQueryChange,
  maxItems = 12,
  emptyMessage = 'No handles matched your search yet.',
  theme = 'dark',
}) => {
  const { followedIds, toggleFollow } = useFollowedProfiles();
  const isLight = theme === 'light';

  const normalized = searchQuery.trim().toLowerCase().replace(/^@+/, '');

  const visibleProfiles = profiles
    .filter((member) => {
      if (currentProfileId && member.profileId === currentProfileId) return false;
      if (!normalized) return true;
      const handle = (member.handle || '').toLowerCase().replace(/^@+/, '');
      const name = (member.displayName || '').toLowerCase();
      const talents = `${member.primaryTalent || ''} ${member.secondaryTalent || ''} ${member.city || ''}`.toLowerCase();
      return handle.includes(normalized) || name.includes(normalized) || talents.includes(normalized);
    })
    .slice(0, maxItems);

  return (
    <div
      className={
        isLight
          ? 'bg-white text-[#111111] overflow-hidden'
          : 'rounded-[22px] bg-[#121214] text-white border border-white/10 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.28)]'
      }
    >
      {/* Header */}
      <div
        className={
          isLight
            ? 'px-4 py-3 flex items-center justify-between gap-2 border-b border-neutral-100'
            : 'px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-white/8'
        }
      >
        <div className="min-w-0">
          <div
            className={
              isLight
                ? 'text-sm font-bold text-[#111111] truncate'
                : 'text-xs font-extrabold uppercase tracking-[0.14em] text-white/90'
            }
          >
            {title}
          </div>
          {(subtitle || !isLight) && (
            <div
              className={
                isLight
                  ? 'text-xs text-neutral-500 mt-0.5 truncate'
                  : 'text-[13px] text-white/50 mt-0.5'
              }
            >
              {subtitle || 'Name · Score · Primary & Secondary Talent'}
            </div>
          )}
        </div>
        <span
          className={
            isLight
              ? 'text-xs font-medium text-neutral-500 tabular-nums shrink-0'
              : 'text-[13px] font-semibold text-white/55 tabular-nums shrink-0'
          }
        >
          {visibleProfiles.length} {visibleProfiles.length === 1 ? 'member' : 'members'}
        </span>
      </div>

      {/* Optional inline handle search input */}
      {showSearchInput && onSearchQueryChange && (
        <div
          className={
            isLight
              ? 'px-4 py-2.5 border-b border-neutral-100 bg-neutral-50/70'
              : 'px-3.5 py-2.5 border-b border-white/8 bg-[#18181B]'
          }
        >
          <div
            className={
              isLight
                ? 'flex items-center gap-2 rounded-xl bg-white border border-neutral-200/90 focus-within:border-[#111111] px-3 py-2 transition-colors'
                : 'flex items-center gap-2 rounded-xl bg-[#111113] border border-white/10 focus-within:border-white/30 px-3 py-2'
            }
          >
            <Search
              className={`w-4 h-4 shrink-0 ${isLight ? 'text-neutral-400' : 'text-white/45'}`}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search @handles, names, or talents..."
              className={`w-full bg-transparent text-sm focus:outline-none ${
                isLight
                  ? 'text-[#111111] placeholder:text-neutral-400'
                  : 'text-white placeholder:text-white/40'
              }`}
            />
          </div>
        </div>
      )}

      {/* Clean vertical avatar rows */}
      {visibleProfiles.length === 0 ? (
        <div
          className={`px-4 py-10 text-center text-xs ${
            isLight ? 'text-neutral-500' : 'text-white/55'
          }`}
        >
          {emptyMessage}
        </div>
      ) : (
        <div className={isLight ? 'divide-y divide-neutral-100' : 'divide-y divide-white/[0.06]'}>
          {visibleProfiles.map((member) => {
            const formattedHandle = member.handle
              ? member.handle.startsWith('@')
                ? member.handle
                : `@${member.handle}`
              : '';
            const stats = computeProfileCoreMetrics({
              profile: member,
              profileReviews,
              bookings: ugcBookings,
            });
            const isFollowing = followedIds.includes(member.profileId);
            const primary = member.primaryTalent?.trim() || 'Creator';
            const secondary = member.secondaryTalent?.trim() || '';

            return (
              <div
                key={member.profileId}
                className={`px-4 py-3 flex items-center gap-3 transition-colors ${
                  isLight ? 'hover:bg-neutral-50/80' : 'hover:bg-white/[0.04]'
                }`}
              >
                {/* Clickable Identity Area (opens profile + feed) */}
                <button
                  type="button"
                  onClick={() => onSelectProfile?.(member)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer bg-transparent border-0 p-0"
                >
                  {/* Circular Portrait Avatar */}
                  <div className="relative shrink-0">
                    <div
                      className={`w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-white text-sm font-bold uppercase ${
                        isLight ? 'border border-neutral-200/80' : 'border border-white/15'
                      }`}
                      style={
                        member.avatarDataUrl
                          ? undefined
                          : {
                              background:
                                TONE_SWATCH_GRADIENTS[member.avatarTone] ||
                                TONE_SWATCH_GRADIENTS.navy,
                            }
                      }
                    >
                      {member.avatarDataUrl ? (
                        <img
                          src={member.avatarDataUrl}
                          alt={member.displayName}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        member.displayName.slice(0, 2)
                      )}
                    </div>
                    {!isLight && member.availableForHire && (
                      <span
                        title="Available for collabs & bookings"
                        className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#121214]"
                      />
                    )}
                  </div>

                  {/* Name, Handle, Score & Talent */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span
                        className={`text-[14px] font-bold truncate ${
                          isLight ? 'text-[#111111]' : 'text-white'
                        }`}
                      >
                        {member.displayName}
                      </span>
                      {formattedHandle && (
                        <span
                          className={`text-xs font-medium truncate ${
                            isLight ? 'text-neutral-400' : 'text-white/45'
                          }`}
                        >
                          {formattedHandle}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold tabular-nums shrink-0 ${
                          isLight ? 'text-neutral-600' : 'text-white/80'
                        }`}
                      >
                        {!isLight && (
                          <Music2 className="w-3.5 h-3.5 text-white/60" strokeWidth={2.4} />
                        )}
                        <span>{isLight ? `Score ${stats.score}` : stats.score}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={isLight ? 'text-neutral-300' : 'text-white/25'}
                      >
                        ·
                      </span>
                      <span
                        className={`font-medium truncate max-w-[140px] ${
                          isLight ? 'text-neutral-600' : 'text-white/90 font-semibold'
                        }`}
                      >
                        {primary}
                      </span>
                      {secondary && (
                        <>
                          <span
                            aria-hidden="true"
                            className={isLight ? 'text-neutral-300' : 'text-white/25'}
                          >
                            ·
                          </span>
                          <span
                            className={`truncate max-w-[140px] ${
                              isLight ? 'text-neutral-400' : 'text-white/65 font-medium'
                            }`}
                          >
                            {secondary}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                {/* Follow / Following Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFollow(member.profileId);
                  }}
                  className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
                    isLight
                      ? isFollowing
                        ? 'bg-neutral-100 hover:bg-neutral-200/80 text-[#111111] border border-neutral-200/80'
                        : 'bg-[#111111] hover:bg-black text-white'
                      : isFollowing
                        ? 'bg-white/10 hover:bg-white/16 text-white/90 border border-white/15'
                        : 'bg-white hover:bg-white/90 text-[#121214]'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" strokeWidth={2.3} />
                      <span>Follow</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
