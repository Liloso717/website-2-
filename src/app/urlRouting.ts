import { ModalType } from '../types';
import type { ClubSubTab } from '../components/ListenerClubModal';

export const MODAL_TO_VIEW_SLUG: Record<Exclude<ModalType, null>, string> = {
  music: 'music',
  club: 'club',
  media: 'social',
  games: 'games',
  profile: 'profile',
  calendar: 'calendar',
  tour: 'book',
  'ad-slots': 'ad-slots',
  sponsorships: 'sponsorships',
  'brand collabs': 'collabs',
  Lookbook: 'lookbook',
  analytics: 'analytics',
  shop: 'shop',
  bio: 'bio',
  'Get in touch': 'contact',
  newsletter: 'newsletter',
  member: 'member',
  inbox: 'inbox',
  talent: 'talent',
  rewards: 'rewards',
  room: 'room',
};

export const VIEW_SLUG_TO_MODAL: Record<string, Exclude<ModalType, null>> = {
  music: 'music',
  stream: 'music',
  club: 'club',
  vip: 'club',
  social: 'club',
  'wclub-social': 'club',
  looks: 'club',
  wall: 'club',
  games: 'games',
  quests: 'games',
  tasks: 'games',
  trivia: 'games',
  top10: 'games',
  profile: 'profile',
  activity: 'profile',
  stats: 'profile',
  talent: 'talent',
  marketplace: 'talent',
  portfolio: 'talent',
  calendar: 'calendar',
  events: 'calendar',
  experiences: 'calendar',
  book: 'tour',
  tour: 'tour',
  'ad-slots': 'ad-slots',
  'radio-ads': 'ad-slots',
  ads: 'ad-slots',
  sponsorships: 'sponsorships',
  sponsors: 'sponsorships',
  sponsor: 'sponsorships',
  collabs: 'brand collabs',
  lookbook: 'Lookbook',
  visuals: 'Lookbook',
  photos: 'Lookbook',
  analytics: 'club',
  shop: 'shop',
  bag: 'shop',
  merch: 'shop',
  bio: 'bio',
  contact: 'Get in touch',
  newsletter: 'newsletter',
  member: 'member',
  inbox: 'inbox',
  admin: 'inbox',
  owner: 'inbox',
  rewards: 'rewards',
  loyalty: 'rewards',
  perks: 'rewards',
  room: 'room',
  house: 'room',
  villa: 'room',
  '3d-room': 'room',
  // Old Merch Showroom links open the villa, where merch is shopped now
  showroom: 'room',
};

export const VALID_CLUB_TABS = new Set<string>([
  'profile',
  'dailyActivity',
  'stats',
  'top10',
  'socialWall',
  'artistryAnalytics',
  'leaderboard',
  'rewards',
  'quests',
  'race',
  'cashin',
  'wrapped',
  'tasks',
  'trivia',
  'reviews',
  'achievements',
]);

export function parseModalFromUrl(
  search: string,
  hash: string
): { modal: ModalType; tab?: ClubSubTab } {
  try {
    const params = new URLSearchParams(search);
    const rawView = (params.get('view') || hash.replace(/^#/, '') || '').trim().toLowerCase();
    const rawTab = (params.get('tab') || '').trim();
    const modal = rawView ? VIEW_SLUG_TO_MODAL[rawView] || null : null;
    if (rawView === 'activity') {
      return { modal: 'profile', tab: 'dailyActivity' };
    }
    if (rawView === 'stats') {
      return { modal: 'profile', tab: 'stats' };
    }
    if (rawView === 'tasks') {
      return { modal: 'games', tab: 'tasks' };
    }
    if (rawView === 'quests') {
      return { modal: 'games', tab: 'race' };
    }
    if (rawView === 'trivia') {
      return { modal: 'games', tab: 'trivia' };
    }
    if (rawView === 'social' || rawView === 'wclub-social' || rawView === 'looks' || rawView === 'wall') {
      return { modal: 'club', tab: 'socialWall' };
    }
    if (rawView === 'analytics') {
      return { modal: 'club', tab: 'artistryAnalytics' };
    }
    if (rawView === 'top10') {
      return { modal: 'games', tab: 'top10' };
    }
    if (!modal && params.get('fit')) {
      return { modal: 'shop' };
    }
    const tab = rawTab && VALID_CLUB_TABS.has(rawTab) ? (rawTab as ClubSubTab) : undefined;
    return { modal, tab };
  } catch {
    return { modal: null };
  }
}
