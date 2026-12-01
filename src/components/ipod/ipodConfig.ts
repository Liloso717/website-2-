
export function quickFmTrackToFreq(trackIndex: number, totalTracks: number): { ch: number; freq: number } {
  const ch =
    totalTracks > 1
      ? Math.round((((trackIndex % totalTracks) + totalTracks) % totalTracks) / (totalTracks - 1) * 99)
      : 0;
  return { ch, freq: +(88.1 + Math.max(0, Math.min(99, ch)) * 0.2).toFixed(1) };
}

export type IpodScreen =
  | 'nowPlaying'
  | 'mainMenu'
  | 'topSongs'
  | 'recent'
  | 'saved'
  | 'songs'
  | 'spinWheel'
  | 'colors';

export type PlayerWidgetMode = 'ipod' | 'radio';

export type IpodSpinMode = 'random' | 'artist' | 'hot' | 'vip';

export const IPOD_WHEEL_WEDGES = [
  { label: 'RAP', color: '#E8531E' },
  { label: '00', color: '#1F7BF5' },
  { label: 'CLUB', color: '#14A383' },
  { label: 'POP', color: '#7C3AED' },
  { label: 'LATE', color: '#E59A0B' },
  { label: 'VIP', color: '#0284C7' },
  { label: 'HEAT', color: '#E11D48' },
  { label: 'FAN', color: '#059669' },
] as const;

export const IPOD_SLICE_DEG = 360 / IPOD_WHEEL_WEDGES.length;

export function getIpodWheelWedge(deg: number): number {
  const normalized = ((deg % 360) + 360) % 360;
  const pointerAngle = (360 - normalized) % 360;
  return Math.floor(pointerAngle / IPOD_SLICE_DEG) % IPOD_WHEEL_WEDGES.length;
}

export type IpodPlatformFilter = 'all' | 'sc' | 'am';

export type IpodSortMode = 'order' | 'popular' | 'recent' | 'alpha' | 'likes';

export type IpodTopRankMode = 'hot' | 'plays' | 'likes';

export type IpodRecentMode = 'drops' | 'played';

export const IPOD_SORT_ORDER: IpodSortMode[] = ['order', 'popular', 'recent', 'alpha', 'likes'];

export const IPOD_SORT_LABELS: Record<IpodSortMode, string> = {
  order: '#',
  popular: 'Top',
  recent: 'Recent',
  alpha: 'A–Z',
  likes: 'Likes',
};

export const IPOD_TOP_RANK_ORDER: IpodTopRankMode[] = ['hot', 'plays', 'likes'];

export const IPOD_TOP_RANK_LABELS: Record<IpodTopRankMode, string> = {
  hot: 'Hot',
  plays: 'Plays',
  likes: 'Likes',
};

export const IPOD_COLOR_STORAGE_KEY = 'thewclubbiggs_ipod_color_v1';

export const IPOD_WIDGET_MODE_STORAGE_KEY = 'thewclubbiggs_player_widget_mode_v1';

export const IPOD_DECK_POS_STORAGE_KEY = 'thewclubbiggs_ipod_deck_pos_v1';

export const IPOD_MINI_POS_STORAGE_KEY = 'thewclubbiggs_ipod_mini_pos_v1';

export const IPOD_RECENT_PLAYED_STORAGE_KEY = 'thewclubbiggs_ipod_recent_played_v1';
