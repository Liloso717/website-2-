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
  showSearchInput?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (q: string) => void;
  maxItems?: number;
  emptyMessage?: string;
}

export const WhoToFollowList: React.FC<WhoToFollowListProps> = ({
  profiles,
  currentProfileId,
  profileReviews = [],
  ugcBookings = [],
  onSelectProfile,
  title = 'Who to Follow',
  showSearchInput = false,
  searchQuery = '',
  onSearchQueryChange,
  maxItems = 12,
  emptyMessage = 'No handles matched your search yet.',
}) => {
  const { followedIds, toggleFollow } = useFollowedProfiles();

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
    <div className="rounded-[22px] bg-[#121214] text-white border border-white/10 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.28)]">
      {/* Header */}
      <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-white/8">
        <div>
          <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/90">
            {title}
          </div>
          <div className="text-[11px] text-white/50 mt-0.5">
            Name · Score · Primary &amp; Secondary Talent
          </div>
        </div>
        <span className="text-[11px] font-semibold text-white/55 tabular-nums shrink-0">
          {visibleProfiles.length} {visibleProfiles.length === 1 ? 'creator' : 'creators'}
        </span>
      </div>

      {/* Optional inline handle search input */}
      {showSearchInput && onSearchQueryChange && (
        <div className="px-3.5 py-2.5 border-b border-white/8 bg-[#18181B]">
          <div className="flex items-center gap-2 rounded-xl bg-[#111113] border border-white/10 focus-within:border-white/30 px-3 py-2">
            <Search className="w-4 h-4 text-white/45 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search @handles, names, or talents..."
              className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Clean vertical avatar rows matching reference screenshot */}
      {visibleProfiles.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-white/55">{emptyMessage}</div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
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
                className="px-3.5 sm:px-4 py-3 flex items-center gap-3.5 hover:bg-white/[0.04] transition-colors"
              >
                {/* Clickable Identity Area (opens profile + feed) */}
                <button
                  type="button"
                  onClick={() => onSelectProfile?.(member)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer bg-transparent border-0 p-0"
                >
                  {/* Circular Portrait Avatar + Subtle Online/Open Status Dot */}
                  <div className="relative shrink-0">
                    <div
                      className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center text-white text-sm font-extrabold uppercase border border-white/15"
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
                    {member.availableForHire && (
                      <span
                        title="Available for collabs & bookings"
                        className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#121214]"
                      />
                    )}
                  </div>

                  {/* Name, Score, Primary Talent, Secondary Talent */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-[15px] font-bold text-white truncate">
                        {member.displayName}
                      </span>
                      {formattedHandle && (
                        <span className="text-xs font-medium text-white/45 truncate">
                          {formattedHandle}
                        </span>
                      )}
                    </div>

                    {/* Score Row (matches ♪ score style) + Primary & Secondary Talent */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-white/80 tabular-nums shrink-0">
                        <Music2 className="w-3.5 h-3.5 text-white/60" strokeWidth={2.4} />
                        <span>{stats.score}</span>
                      </span>
                      <span aria-hidden="true" className="text-white/25">
                        ·
                      </span>
                      <span className="text-white/90 font-semibold truncate max-w-[140px]">
                        {primary}
                      </span>
                      {secondary && (
                        <>
                          <span aria-hidden="true" className="text-white/25">
                            ·
                          </span>
                          <span className="text-white/65 font-medium truncate max-w-[140px]">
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
                  className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
                    isFollowing
                      ? 'bg-white/10 hover:bg-white/16 text-white/90 border border-white/15'
                      : 'bg-white hover:bg-white/90 text-[#121214]'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                      <span>Following</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5" strokeWidth={2.4} />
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
