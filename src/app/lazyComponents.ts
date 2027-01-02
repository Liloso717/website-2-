import { lazyWithRetry } from '../utils/lazyWithRetry';

export const ClassicIpodPlayer = lazyWithRetry(() =>
  import('../components/ClassicIpodPlayer').then((m) => ({
    default: m.ClassicIpodPlayer,
  }))
);

export const FeedbackFloatingDialog = lazyWithRetry(() =>
  import('../components/FeedbackFloatingDialog').then((m) => ({
    default: m.FeedbackFloatingDialog,
  }))
);

export const PublicProfileCardModal = lazyWithRetry(() =>
  import('../components/PublicProfileCardModal').then((m) => ({
    default: m.PublicProfileCardModal,
  }))
);

export const SocialWallModal = lazyWithRetry(() =>
  import('../components/SocialWallModal').then((m) => ({ default: m.SocialWallModal }))
);

export const ListenerClubModal = lazyWithRetry(() =>
  import('../components/ListenerClubModal').then((m) => ({ default: m.ListenerClubModal }))
);

export const ArtistBioZine = lazyWithRetry(() =>
  import('../components/ArtistBioZine').then((m) => ({ default: m.ArtistBioZine }))
);

export const LookbookModal = lazyWithRetry(() =>
  import('../components/LookbookModal').then((m) => ({ default: m.LookbookModal }))
);

export const MusicPlayerModal = lazyWithRetry(() =>
  import('../components/MusicPlayerModal').then((m) => ({ default: m.MusicPlayerModal }))
);

export const TourModal = lazyWithRetry(() =>
  import('../components/TourModal').then((m) => ({ default: m.TourModal }))
);

export const CollabsModal = lazyWithRetry(() =>
  import('../components/CollabsModal').then((m) => ({ default: m.CollabsModal }))
);

export const ContactModal = lazyWithRetry(() =>
  import('../components/ContactModal').then((m) => ({ default: m.ContactModal }))
);

export const AdminInboxModal = lazyWithRetry(() =>
  import('../components/AdminInboxModal').then((m) => ({ default: m.AdminInboxModal }))
);

export const CalendarConfirmDialog = lazyWithRetry(() =>
  import('../components/CalendarConfirmDialog').then((m) => ({
    default: m.CalendarConfirmDialog,
  }))
);

export const MerchShopModal = lazyWithRetry(() =>
  import('../components/MerchShopModal').then((m) => ({
    default: m.MerchShopModal,
  }))
);

export const SiteAnalyticsModal = lazyWithRetry(() =>
  import('../components/SiteAnalyticsModal').then((m) => ({
    default: m.SiteAnalyticsModal,
  }))
);

export const TalentMarketplaceModal = lazyWithRetry(() =>
  import('../components/TalentMarketplaceModal').then((m) => ({
    default: m.TalentMarketplaceModal,
  }))
);

export const LiveCalendarModal = lazyWithRetry(() =>
  import('../components/LiveCalendarModal').then((m) => ({
    default: m.LiveCalendarModal,
  }))
);

export const MemberHubModal = lazyWithRetry(() =>
  import('../components/MemberHubModal').then((m) => ({
    default: m.MemberHubModal,
  }))
);

export const SiteSearchModal = lazyWithRetry(() =>
  import('../components/SiteSearchModal').then((m) => ({
    default: m.SiteSearchModal,
  }))
);

export const FanBookingChatWidget = lazyWithRetry(() =>
  import('../components/FanBookingChatWidget').then((m) => ({
    default: m.FanBookingChatWidget,
  }))
);

export const SiteIndexModal = lazyWithRetry(() =>
  import('../components/SiteIndexModal').then((m) => ({
    default: m.SiteIndexModal,
  }))
);

export const LoyaltyRewardsModal = lazyWithRetry(() =>
  import('../components/LoyaltyRewardsModal').then((m) => ({
    default: m.LoyaltyRewardsModal,
  }))
);

let biggsRoomPromise: Promise<{ default: typeof import('../components/BiggsRoom3DModal').BiggsRoom3DModal }> | null = null;
const loadBiggsRoom = () => {
  if (!biggsRoomPromise) {
    biggsRoomPromise = import('../components/BiggsRoom3DModal')
      .then((m) => ({
        default: m.BiggsRoom3DModal,
      }))
      .catch((err) => {
        biggsRoomPromise = null;
        throw err;
      });
  }
  return biggsRoomPromise;
};
export const BiggsRoom3DModal = lazyWithRetry(loadBiggsRoom);
/** Intent prefetch: start chunk+three download/parse on idle, press, or hover, before click. */
export const preloadBiggsRoom = () => {
  void loadBiggsRoom().catch(() => {});
};
