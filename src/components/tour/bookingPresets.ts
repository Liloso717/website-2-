import { RadioAdSlotAccent } from '../../types';
import type { BookMeGroupId, BookMePresetItem, VirtualPlacementCadence } from './types';

export const BOOK_ME_GROUPS: { id: BookMeGroupId; label: string; subtitle: string; code: string }[] = [
  {
    id: 'ads',
    label: 'Ad Slots & Advertisements',
    subtitle: 'Choose your ad placement (Radio, Main Page, Music, Visuals, Social or Custom), schedule & budget',
    code: '01',
  },
  {
    id: 'sponsorships',
    label: 'Sponsorships',
    subtitle: 'Choose where your brand is sponsored across the site, digital closet, events or custom spots',
    code: '02',
  },
  {
    id: 'partnerships',
    label: 'Partnerships',
    subtitle: 'Virtual Brand Ambassador (digital closet), IRL Brand Ambassador, co-branded drops & equity deals',
    code: '03',
  },
  {
    id: 'collabs',
    label: 'Collabs',
    subtitle: 'Brand collabs, music features, music videos & creator reels',
    code: '04',
  },
  {
    id: 'book-me',
    label: 'Book Me · Appearances & Sessions',
    subtitle: 'Concerts & shows, special occasions, tour stops, meet & greets, club walk-throughs, studio sessions, acting & speaking',
    code: '05',
  },
];

export const BOOK_ME_PRESETS: BookMePresetItem[] = [
  // 01. AD SLOTS & ADVERTISEMENTS
  {
    label: 'Flexible Ad Slots (Choose Your Placement)',
    value: 'Radio Ad Slots',
    detail: 'Pick where your ad runs (Radio On-Air, Main Page, Music, Visuals, Social or Custom), choose Hourly/Daily/Weekly & set your budget',
    group: 'ads',
    routeTo: 'radio-ads',
  },
  {
    label: 'Digital Billboards',
    value: 'Billboards',
    detail: 'Pick the exact city, highway, or LED billboard location',
    group: 'ads',
    routeTo: 'billboard',
  },
  {
    label: 'Commercial Spot',
    value: 'Commercial',
    detail: '15s Vertical Reels, 30s Broadcast Spots & 60s Brand Films',
    group: 'ads',
    routeTo: 'commercial',
  },
  {
    label: 'Pay Me to Post',
    value: 'Pay Me to Post',
    detail: 'Sponsored IG posts, stories & TikTok shoutouts',
    group: 'ads',
  },
  {
    label: 'Pay Me to Tweet',
    value: 'Pay Me to Tweet',
    detail: 'Sponsored X / Twitter posts, quote tweets, threads & promo shoutouts',
    group: 'ads',
  },
  {
    label: 'Promo & Endorsements',
    value: 'Promo / Advertising & Endorsements',
    detail: 'Paid music push, product & lifestyle endorsements',
    group: 'ads',
  },
  // 02. SPONSORSHIPS
  {
    label: 'Flexible Site & Brand Sponsorship',
    value: 'Site Sponsor · Main Page Top Frame',
    detail: 'Choose where your brand is featured (Top Frame, Music/Radio, Visuals, Calendar, Club, Digital Closet or Custom) & set your schedule',
    group: 'sponsorships',
    routeTo: 'sponsor',
  },
  {
    label: 'IRL Event Sponsorship',
    value: 'IRL Sponsors',
    detail: 'Sponsor live events, pop-ups, tour stops & venue branding',
    group: 'sponsorships',
  },
  // 03. PARTNERSHIPS
  {
    label: 'Virtual Brand Ambassador',
    value: 'Virtual Brand Ambassador',
    detail: 'Placement or sponsorship fee to feature your products in the avatar’s interactive digital closet',
    group: 'partnerships',
    routeTo: 'virtual-ambassador',
  },
  {
    label: 'IRL Brand Ambassador',
    value: 'IRL Brand Ambassador',
    detail: 'Sponsorship fee for real-world styling, live shows, pop-ups, shoots & social fitchecks',
    group: 'partnerships',
    routeTo: 'irl-ambassador',
  },
  {
    label: 'Co-Branded Merch / Capsule Partner',
    value: 'Co-Branded Merch / Capsule Partner',
    detail: 'Joint streetwear, accessories & limited-edition product drops',
    group: 'partnerships',
  },
  {
    label: 'Media, Radio & Label Partnership',
    value: 'Media / Radio / Label Partnership',
    detail: 'Distribution, playlist curation, studio & cross-media alliances',
    group: 'partnerships',
  },
  {
    label: 'Equity & Joint Venture Partnership',
    value: 'Equity / Joint Venture Partnership',
    detail: 'Long-term business ventures, hospitality & creative equity deals',
    group: 'partnerships',
  },
  // 04. COLLABS
  {
    label: 'Brand Collabs',
    value: 'Brand Collabs',
    detail: 'Capsule drops, sync licensing & creative brand collabs',
    group: 'collabs',
    routeTo: 'collab',
  },
  {
    label: 'Music Feature / Collab',
    value: 'Music Feature',
    detail: 'Direct studio verse, hook, single or album feature',
    group: 'collabs',
  },
  {
    label: 'Video / Music Video',
    value: 'Video / Music Video',
    detail: 'Music video cameo or full visual shoot',
    group: 'collabs',
  },
  {
    label: 'Reels / Shorts Collab',
    value: 'Reels / Shorts',
    detail: 'IG Reels, TikTok or YouTube Shorts collab',
    group: 'collabs',
  },
  // 05. BOOK ME — IRL & LIVE APPEARANCES
  {
    label: 'Concert / Show',
    value: 'Concert / Show',
    detail: 'Live concert, festival, club performance, headline set or showcase',
    group: 'book-me',
  },
  {
    label: 'Special Occasion',
    value: 'Special Occasion',
    detail: 'Birthdays, weddings, graduations, anniversaries, private parties & celebrations',
    group: 'book-me',
  },
  {
    label: 'City Stop for Tour',
    value: 'City Stop for Tour',
    detail: 'Request your city & favorite song for the next tour stop',
    group: 'book-me',
    routeTo: 'tickets',
  },
  {
    label: 'Meet & Greet',
    value: 'Meet & Greet',
    detail: 'VIP fan meet & greet, photos, autographs & backstage hangout',
    group: 'book-me',
  },
  {
    label: 'Pop-Up Shops',
    value: 'Pop-Up Shops',
    detail: 'Book a branded pop-up shop appearance, merch activation & live shopping event',
    group: 'book-me',
  },
  {
    label: 'Host IRL Meetup',
    value: 'Host IRL Meetup',
    detail: 'In-person fan meetup, Q&A & photos',
    group: 'book-me',
  },
  {
    label: 'Private Studio Listening',
    value: 'Private Studio Listening Experience',
    detail: 'Nashville studio playback & unreleased catalog preview',
    group: 'book-me',
  },
  {
    label: 'Walk Through',
    value: 'Walk Through',
    detail: 'Club, venue or VIP host appearance',
    group: 'book-me',
  },
  {
    label: 'Work Out With Me',
    value: 'Work Out With Me',
    detail: '1-on-1 or group gym training & studio hangout',
    group: 'book-me',
  },
  {
    label: 'Model / Actor Roles',
    value: 'Model / Actor Roles',
    detail: 'Editorial shoots, film, TV & campaign roles',
    group: 'book-me',
  },
  {
    label: 'Guest Speaker',
    value: 'Guest Speaker (Talk Shows / Podcasts)',
    detail: 'Talk shows, podcasts, interviews & panels',
    group: 'book-me',
  },
  {
    label: 'Consultations',
    value: 'Consultations',
    detail: '1-on-1 artist strategy, branding & rollout session',
    group: 'book-me',
  },
  {
    label: 'Reaction Videos',
    value: 'Reaction Videos',
    detail: 'Music, music video, trailer, or clip reaction video filmed & posted',
    group: 'book-me',
  },
  {
    label: 'Stream Cameo',
    value: 'Stream Cameo',
    detail: 'Twitch, Kick, YouTube or IG Live appearance',
    group: 'book-me',
  },
];

export const FLEX_AD_QUICK_DAYS = [1, 3, 5, 7, 14, 30] as const;

export const SPONSOR_BADGE_OPTIONS = ['SPONSOR', 'PARTNER', 'FEATURED', 'OFFICIAL'] as const;

export const RADIO_AD_ACCENTS: Record<
  RadioAdSlotAccent,
  { label: string; swatch: string; gradient: string; badgeBg: string }
> = {
  orange: {
    label: 'Signal Orange',
    swatch: 'linear-gradient(135deg, #F14C1A, #FF8E24)',
    gradient: 'from-[#3B170A] via-[#24110B] to-[#130C0A] border-[#FF8E24]/55',
    badgeBg: 'bg-[#F14C1A] text-white',
  },
  cobalt: {
    label: 'Radio Cobalt',
    swatch: 'linear-gradient(135deg, #1D4ED8, #38BDF8)',
    gradient: 'from-[#0E1F3E] via-[#101829] to-[#0B0F1A] border-[#38BDF8]/55',
    badgeBg: 'bg-[#2563EB] text-white',
  },
  gold: {
    label: 'Studio Gold',
    swatch: 'linear-gradient(135deg, #CA8A04, #FDE047)',
    gradient: 'from-[#332409] via-[#1E170A] to-[#120F0A] border-[#F3D98B]/55',
    badgeBg: 'bg-[#D97706] text-white',
  },
  emerald: {
    label: 'On-Air Green',
    swatch: 'linear-gradient(135deg, #059669, #34D399)',
    gradient: 'from-[#0A2C22] via-[#0B1E19] to-[#0A1311] border-[#34D399]/55',
    badgeBg: 'bg-[#059669] text-white',
  },
  rose: {
    label: 'Hot Rose',
    swatch: 'linear-gradient(135deg, #BE123C, #FB7185)',
    gradient: 'from-[#380E1B] via-[#210D14] to-[#130A0D] border-[#FB7185]/55',
    badgeBg: 'bg-[#E11D48] text-white',
  },
};

export const RADIO_PAYMENT_METHODS = ['Card', 'Apple Pay', 'Cash App', 'Invoice'] as const;

// Toggles a placement zone on/off, always keeping at least one selected
export function toggleZone<T extends string>(prev: T[], zone: T): T[] {
  if (!prev.includes(zone)) return [...prev, zone];
  return prev.length > 1 ? prev.filter((item) => item !== zone) : prev;
}

export const VIRTUAL_CADENCE_META: Record<
  VirtualPlacementCadence,
  { unitLabel: string; unitPlural: string; maxUnits: number; hint: string }
> = {
  'Custom Dates': { unitLabel: 'Day', unitPlural: 'Days', maxUnits: 365, hint: 'Exact day-to-day dates' },
  Daily: { unitLabel: 'Day', unitPlural: 'Days', maxUnits: 60, hint: 'Drop days & pop-ups' },
  Weekly: { unitLabel: 'Week', unitPlural: 'Weeks', maxUnits: 16, hint: 'Short campaign bursts' },
  Monthly: { unitLabel: 'Month', unitPlural: 'Months', maxUnits: 12, hint: 'Ongoing closet run' },
};
