import type { VipLeaderboardSort } from '../VipLeaderboardStudio';
import type { ListenerProfile, UgcBooking } from '../../types';
import { VipLeaderboardStudio } from '../VipLeaderboardStudio';
import type { MarketplaceProfileStats } from '../../utils/coreMetrics';
import type { Dispatch, SetStateAction } from 'react';

export interface LeaderboardSectionProps {
  leaderboardLoading: boolean;
  marketplaceStatsByProfile: Record<string, MarketplaceProfileStats>;
  onNavigateModal: (modal: "media" | "profile" | "games" | "club" | "analytics" | "calendar" | "Lookbook" | "shop" | "music" | "ad-slots" | "sponsorships" | "brand collabs" | "tour" | "bio" | "Get in touch" | "newsletter" | "member" | "inbox" | "talent") => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  profile: ListenerProfile | null;
  scoreByProfile: Record<string, number>;
  setInspectedProfileId: Dispatch<SetStateAction<string | null>>;
  setSortBy: Dispatch<SetStateAction<VipLeaderboardSort>>;
  sortBy: VipLeaderboardSort;
  sortedLeaderboard: ListenerProfile[];
  ugcBookings: UgcBooking[];
  userRank: number | null;
}

export function LeaderboardSection({
  leaderboardLoading,
  marketplaceStatsByProfile,
  onNavigateModal,
  onTriggerHaptic,
  profile,
  scoreByProfile,
  setInspectedProfileId,
  setSortBy,
  sortBy,
  sortedLeaderboard,
  ugcBookings,
  userRank,
}: LeaderboardSectionProps) {
  return (
    <VipLeaderboardStudio
      profile={profile}
      sortedLeaderboard={sortedLeaderboard}
      leaderboardLoading={leaderboardLoading}
      sortBy={sortBy}
      userRank={userRank}
      ugcBookings={ugcBookings}
      marketplaceStatsByProfile={marketplaceStatsByProfile}
      scoreByProfile={scoreByProfile}
      onSelectSort={setSortBy}
      onInspectProfile={setInspectedProfileId}
      onOpenMarketplace={() => onNavigateModal('talent')}
      onTriggerHaptic={onTriggerHaptic}
    />
  );
}
