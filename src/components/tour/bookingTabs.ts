import { BOOK_ME_GROUPS, BOOK_ME_PRESETS } from './bookingPresets';
import type { BookMeGroupId } from './types';

// The Book Me folder's tabs. Shared by the Book Me page and Biggs's folder in the 3D villa,
// so names, colours, order and counts always match.

export interface LiquidTabStyle {
  label: string;
  gradient: string;
  glow: string;
  causticColor: string;
  borderColor: string;
  bubbles: Array<{ cx: number; cy: number; r: number; o: number }>;
}

export const LIQUID_TAB_STYLES: Record<BookMeGroupId, LiquidTabStyle> = {
  sponsorships: {
    label: 'Sponsors',
    gradient:
      'linear-gradient(112deg, rgba(226, 152, 24, 0.94) 0%, rgba(244, 184, 52, 0.92) 38%, rgba(202, 126, 12, 0.95) 74%, rgba(242, 178, 48, 0.94) 100%)',
    glow: '0 8px 24px rgba(217, 146, 16, 0.35)',
    causticColor: '#FFF2B2',
    borderColor: 'rgba(255, 242, 196, 0.72)',
    bubbles: [
      { cx: 560, cy: 36, r: 9.5, o: 0.55 },
      { cx: 582, cy: 19, r: 4.5, o: 0.62 },
      { cx: 536, cy: 20, r: 2.8, o: 0.48 },
      { cx: 572, cy: 50, r: 3.4, o: 0.45 },
      { cx: 615, cy: 42, r: 2.4, o: 0.5 },
    ],
  },
  collabs: {
    label: 'Collabs',
    gradient:
      'linear-gradient(112deg, rgba(24, 108, 224, 0.94) 0%, rgba(44, 142, 248, 0.92) 36%, rgba(14, 84, 196, 0.95) 72%, rgba(54, 154, 255, 0.92) 100%)',
    glow: '0 8px 24px rgba(24, 118, 242, 0.38)',
    causticColor: '#BAE6FD',
    borderColor: 'rgba(196, 232, 255, 0.72)',
    bubbles: [
      { cx: 430, cy: 22, r: 4.2, o: 0.52 },
      { cx: 510, cy: 17, r: 2.5, o: 0.58 },
      { cx: 612, cy: 40, r: 3.6, o: 0.45 },
      { cx: 642, cy: 24, r: 6.2, o: 0.42 },
      { cx: 472, cy: 44, r: 2.1, o: 0.44 },
    ],
  },
  ads: {
    label: 'Ad Slots',
    gradient:
      'linear-gradient(112deg, rgba(214, 62, 20, 0.94) 0%, rgba(242, 92, 38, 0.92) 38%, rgba(186, 40, 12, 0.95) 74%, rgba(235, 86, 36, 0.93) 100%)',
    glow: '0 8px 24px rgba(218, 56, 18, 0.36)',
    causticColor: '#FED7AA',
    borderColor: 'rgba(255, 212, 188, 0.72)',
    bubbles: [
      { cx: 650, cy: 28, r: 7.4, o: 0.48 },
      { cx: 545, cy: 18, r: 2.8, o: 0.52 },
      { cx: 365, cy: 36, r: 2.2, o: 0.4 },
      { cx: 620, cy: 46, r: 3.1, o: 0.42 },
    ],
  },
  partnerships: {
    label: 'Partners',
    gradient:
      'linear-gradient(112deg, rgba(124, 42, 206, 0.94) 0%, rgba(154, 64, 238, 0.92) 38%, rgba(92, 22, 174, 0.95) 72%, rgba(146, 56, 232, 0.93) 100%)',
    glow: '0 8px 24px rgba(124, 40, 212, 0.38)',
    causticColor: '#F3E8FF',
    borderColor: 'rgba(232, 208, 255, 0.72)',
    bubbles: [
      { cx: 546, cy: 24, r: 5.2, o: 0.56 },
      { cx: 598, cy: 40, r: 3.0, o: 0.45 },
      { cx: 484, cy: 19, r: 2.4, o: 0.48 },
      { cx: 645, cy: 20, r: 3.8, o: 0.44 },
    ],
  },
  'book-me': {
    label: 'Book Me',
    gradient:
      'linear-gradient(112deg, rgba(24, 152, 70, 0.94) 0%, rgba(46, 188, 96, 0.92) 40%, rgba(16, 122, 56, 0.95) 74%, rgba(56, 202, 108, 0.93) 100%)',
    glow: '0 8px 24px rgba(24, 158, 72, 0.36)',
    causticColor: '#DCFCE7',
    borderColor: 'rgba(196, 252, 216, 0.72)',
    bubbles: [
      { cx: 518, cy: 36, r: 6.4, o: 0.42 },
      { cx: 562, cy: 20, r: 3.2, o: 0.52 },
      { cx: 432, cy: 24, r: 2.6, o: 0.44 },
      { cx: 626, cy: 38, r: 3.4, o: 0.4 },
    ],
  },
};

// Fixed visual order matching the liquid glass index stack (01 Sponsors -> 05 Book Me)
const ORDERED_GROUP_IDS: BookMeGroupId[] = [
  'sponsorships',
  'collabs',
  'ads',
  'partnerships',
  'book-me',
];

export const SORTED_FOLDER_SECTIONS = ORDERED_GROUP_IDS.map((id, idx) => {
  const group = BOOK_ME_GROUPS.find((g) => g.id === id) || BOOK_ME_GROUPS[0];
  return {
    group,
    count: BOOK_ME_PRESETS.filter((p) => p.group === id).length,
    idx,
  };
});
