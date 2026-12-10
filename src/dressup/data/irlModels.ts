export interface IrlHotspot {
  itemId: string;
  /** Horizontal anchor in percentage of photo width (0-100) */
  xPct: number;
  /** Vertical anchor in percentage of photo height (0-100) */
  yPct: number;
  label: string;
}

export interface IrlModelLook {
  id: string;
  title: string;
  shortLabel: string;
  location: string;
  photoSrc: string;
  objectPosition?: string;
  isProductShowcase?: boolean;
  caption: string;
  hotspots: IrlHotspot[];
}

export const IRL_MODEL_LOOKS: IrlModelLook[] = [
  {
    id: 'broadway-nashville-night',
    title: 'Broadway Night Fit',
    shortLabel: 'Broadway',
    location: 'Lower Broadway · Nashville',
    photoSrc: '/assets/aistudio/Untitled-7_859a93b1.jpeg',
    objectPosition: 'center 24%',
    caption: 'Real street fit worn on Broadway — tap any piece on the model or list to buy IRL.',
    hotspots: [
      { itemId: 'irl-broadway-bandana', xPct: 44, yPct: 31, label: 'Bandana' },
      { itemId: 'irl-stone-zip-hoodie', xPct: 30, yPct: 46, label: 'Zip Hoodie' },
      { itemId: 'irl-waffle-knit-top', xPct: 44, yPct: 46, label: 'Waffle Knit' },
      { itemId: 'irl-leather-belt', xPct: 46, yPct: 58, label: 'Leather Belt' },
      { itemId: 'irl-lightwash-denim', xPct: 43, yPct: 73, label: 'Bootcut Jeans' },
      { itemId: 'irl-suede-boots', xPct: 51, yPct: 89, label: 'Suede Boots' },
    ],
  },
  {
    id: 'some-smooth-wellness',
    title: 'Some Smooth · Wellness Drink',
    shortLabel: 'Some Smooth',
    location: 'TheWclubbiggs · Health & Wellness',
    photoSrc: '/assets/aistudio/694DAA63-5396-46BF-9C5D-4037AA1AA627_ed88099f.webp',
    objectPosition: 'center center',
    isProductShowcase: true,
    caption:
      'Some Smooth 16 fl oz (473 mL) health & wellness supplement drink — real fruit, vegetables, electrolytes, low in sugar & high protein. Ships IRL.',
    hotspots: [
      { itemId: 'wcb-some-smooth', xPct: 50, yPct: 54, label: 'Some Smooth' },
    ],
  },
];
