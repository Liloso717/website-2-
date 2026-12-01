import { VipLeaderboardSort } from '../VipLeaderboardStudio';

export type ClubSubTab =
  | 'profile'
  | 'dailyActivity'
  | 'stats'
  | 'leaderboard'
  | 'socialWall'
  | 'artistryAnalytics'
  | 'cashin'
  | 'wrapped'
  | 'top10'
  | 'race'
  | 'trivia'
  | 'achievements'
  | 'tasks';

export type VipSubView =
  | 'menu'
  | 'analytics'
  | 'social'
  | 'leaderboard';

export type ProfileSectionKey =
  | 'wrapped'
  | 'achievements'
  | 'stats';

export type GamesSectionKey =
  | 'tasks'
  | 'race'
  | 'trivia'
  | 'top10';

export type LeaderboardSort = VipLeaderboardSort;
