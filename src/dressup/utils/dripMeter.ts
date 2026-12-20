import {
  BackdropId,
  EquippedItem,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';

export interface ItemDripAura {
  dripScore: number; // 1..99 per-piece drip rating
  auraScore: number; // 1..99 per-piece aura rating
  auraTag: string;
}

export interface DripStats {
  score: number; // 0..100 master drip
  aura: number; // 0..100
  auraPoints: number; // cumulative aura points (e.g. +4,200)
  auraTitle: string;
  auraGlowCss: string;
  fit: number; // 0..100
  appeal: number; // 0..100
  tierIndex: number; // 0..4
  tierLabel: string;
  accentHex: string;
  barGradient: string;
  nextHint: string;
  filledSegments: number; // 1..10
}

const TIERS = [
  {
    min: 0,
    label: 'Studio Ready',
    accentHex: '#785233',
    barGradient: 'linear-gradient(90deg, #9C6B43 0%, #785233 100%)',
  },
  {
    min: 25,
    label: 'Mall Airbrush',
    accentHex: '#8C5931',
    barGradient: 'linear-gradient(90deg, #C99462 0%, #8C5931 100%)',
  },
  {
    min: 50,
    label: 'Gold Certified',
    accentHex: '#15803D',
    barGradient: 'linear-gradient(90deg, #4ADE80 0%, #15803D 100%)',
  },
  {
    min: 75,
    label: 'Platinum Certified',
    accentHex: '#B47B2B',
    barGradient: 'linear-gradient(90deg, #F59E0B 0%, #B47B2B 100%)',
  },
  {
    min: 93,
    label: 'W Club Legend',
    accentHex: '#D97706',
    barGradient: 'linear-gradient(90deg, #4ADE80 0%, #FACC15 55%, #D97706 100%)',
  },
];

/**
 * Computes individual Drip Score & Aura ratings for any wardrobe piece so
 * shoppers can filter, sort, and compare pieces inside the Dress Up drawer
 * and affiliate storefront.
 */
export function getItemDripAura(item: WardrobeItem): ItemDripAura {
  const priceScore = Math.min(36, Math.round(Math.log10(Math.max(20, item.price)) * 8.2));

  let categoryDrip = 44;
  let categoryAura = 42;
  let auraTag = 'Studio Luxe';

  switch (item.category) {
    case 'bling':
      categoryDrip = 58;
      categoryAura = 62;
      auraTag = 'Iced VVS';
      break;
    case 'tops':
    case 'bottoms':
    case 'socks':
    case 'shoes':
      categoryDrip = 55;
      categoryAura = 50;
      auraTag = 'Runway Tailored';
      break;
    case 'shades':
      categoryDrip = 50;
      categoryAura = 56;
      auraTag = 'Stunner Glare';
      break;
    case 'headwear':
      categoryDrip = 48;
      categoryAura = 52;
      auraTag = 'Crown Energy';
      break;
    case 'props':
      categoryDrip = 46;
      categoryAura = 54;
      auraTag = 'Y2K Flex';
      break;
  }

  // Signature hero pieces get an extra prestige boost
  const signatureBoost = [
    'croc-blazer',
    'croc-trousers',
    'tan-silk-shirt',
    'croc-loafers',
    'mrbiggs-bust-chain',
    'iced-gold-pendant',
    'iced-jesus-piece',
    'crystal-locs-medallion',
    'chrono-watch',
    'gold-diamond-watch',
    'iced-crown',
    'vvs-grillz',
    'chrome-wings',
  ].includes(item.id)
    ? 8
    : 0;

  const dripScore = Math.max(
    45,
    Math.min(99, categoryDrip + Math.round(priceScore * 0.9) + signatureBoost)
  );
  const auraScore = Math.max(
    45,
    Math.min(99, categoryAura + Math.round(priceScore * 0.85) + signatureBoost)
  );

  if (auraScore >= 94) auraTag = 'Untouchable';
  else if (auraScore >= 86) auraTag = 'Platinum Halo';
  else if (auraScore >= 76) auraTag = 'VVS Radiance';

  return { dripScore, auraScore, auraTag };
}

function resolveAuraProfile(aura: number, colorwayId: SuitColorwayId): {
  title: string;
  glowCss: string;
} {
  if (aura >= 92) {
    return {
      title: 'Untouchable Aura',
      glowCss:
        colorwayId === 'gold'
          ? 'radial-gradient(circle, rgba(250,204,21,0.34) 0%, rgba(56,189,248,0.18) 52%, transparent 74%)'
          : 'radial-gradient(circle, rgba(0,216,255,0.34) 0%, rgba(250,204,21,0.22) 50%, transparent 74%)',
    };
  }
  if (aura >= 75) {
    return {
      title: 'Platinum Halo',
      glowCss:
        'radial-gradient(circle, rgba(56,189,248,0.30) 0%, rgba(196,181,253,0.18) 55%, transparent 75%)',
    };
  }
  if (aura >= 55) {
    return {
      title: 'VVS Radiance',
      glowCss:
        'radial-gradient(circle, rgba(125,211,252,0.28) 0%, rgba(255,255,255,0.24) 55%, transparent 75%)',
    };
  }
  if (aura >= 38) {
    return {
      title: 'Chrome Mist',
      glowCss:
        'radial-gradient(circle, rgba(255,255,255,0.42) 0%, rgba(186,230,253,0.22) 58%, transparent 76%)',
    };
  }
  return {
    title: 'Clean Studio',
    glowCss:
      'radial-gradient(circle, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.12) 60%, transparent 76%)',
  };
}

export function calculateDripStats(
  equippedItems: EquippedItem[],
  colorwayId: SuitColorwayId,
  backdropId: BackdropId,
  totalPrice: number
): DripStats {
  const categories = new Set<string>();
  let blingCount = 0;
  let shadesCount = 0;
  let fitCount = 0;
  let propCount = 0;
  let pieceAuraSum = 0;

  for (const eq of equippedItems) {
    const meta = getItemById(eq.itemId);
    if (!meta) continue;
    categories.add(meta.category);
    const { auraScore } = getItemDripAura(meta);
    pieceAuraSum += auraScore * 12;

    if (
      meta.category === 'bling' ||
      meta.id === 'iced-crown' ||
      meta.id === 'vvs-grillz'
    ) {
      blingCount += 1;
    }
    if (meta.category === 'shades') shadesCount += 1;
    if (
      meta.category === 'tops' ||
      meta.category === 'bottoms' ||
      meta.category === 'socks' ||
      meta.category === 'shoes' ||
      meta.category === 'headwear'
    ) {
      fitCount += 1;
    }
    if (meta.category === 'props') propCount += 1;
  }

  const isCarBackdrop =
    backdropId === 'car-maybach-s680' || backdropId === 'car-teal-supercar';

  // Sub-meters matching the Drip Meter breakdown
  const aura = Math.min(
    100,
    Math.round(
      24 +
        blingCount * 22 +
        shadesCount * 18 +
        fitCount * 7 +
        (isCarBackdrop ? 22 : backdropId !== 'studio' ? 16 : 0) +
        Math.min(18, Math.max(0, Math.floor((totalPrice - 1450) / 3000) * 4))
    )
  );

  const fit = Math.min(
    100,
    Math.round(
      28 +
        fitCount * 22 +
        (colorwayId !== 'chocolate' ? 22 : 0) +
        categories.size * 8
    )
  );

  const appeal = Math.min(
    100,
    Math.round(
      26 +
        propCount * 18 +
        blingCount * 14 +
        categories.size * 10 +
        (colorwayId !== 'chocolate' ? 8 : 0) +
        (isCarBackdrop ? 14 : backdropId !== 'studio' ? 8 : 0)
    )
  );

  // Master Drip Score (weighted blend of coverage, bling, finish & value)
  let score = 18;
  score += Math.min(46, categories.size * 10);
  score += Math.min(10, Math.max(0, equippedItems.length - categories.size) * 4);
  const valueBoost = Math.min(12, Math.floor((totalPrice - 1450) / 2200) * 2);
  score += Math.max(0, valueBoost) + Math.min(4, blingCount * 2);
  if (colorwayId !== 'chocolate') score += 5;
  if (isCarBackdrop) score += 8;
  else if (backdropId !== 'studio') score += 5;

  score = Math.max(18, Math.min(100, Math.round(score)));

  let tierIndex = 0;
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (score >= TIERS[i].min) {
      tierIndex = i;
      break;
    }
  }

  const tier = TIERS[tierIndex];
  const auraProfile = resolveAuraProfile(aura, colorwayId);
  const auraPoints =
    500 +
    pieceAuraSum +
    (colorwayId !== 'chocolate' ? 350 : 0) +
    (isCarBackdrop ? 650 : backdropId !== 'studio' ? 250 : 0);

  let nextHint = 'MAXED OUT — ready for the Fit Check Storefront.';
  if (score < 93) {
    if (!categories.has('bling')) {
      nextHint = 'Equip iced chains or a watch to max out Aura.';
    } else if (!categories.has('shades')) {
      nextHint = 'Add Y2K rimless shades or VVS grillz.';
    } else if (!categories.has('headwear')) {
      nextHint = 'Top off the hero with a fedora, crown, or trucker.';
    } else if (
      !categories.has('tops') &&
      !categories.has('bottoms') &&
      !categories.has('shoes')
    ) {
      nextHint = 'Layer tailored tops, bottoms, or kicks for Fit.';
    } else if (!categories.has('props')) {
      nextHint = 'Drop a cash sack, flip phone, or boombox prop.';
    } else if (backdropId === 'studio') {
      nextHint = 'Pick a Car or Backdrop to hit W Club Legend.';
    } else {
      nextHint = 'Stack one more piece to hit 100% MAX.';
    }
  }

  return {
    score,
    aura,
    auraPoints,
    auraTitle: auraProfile.title,
    auraGlowCss: auraProfile.glowCss,
    fit,
    appeal,
    tierIndex,
    tierLabel: tier.label,
    accentHex: tier.accentHex,
    barGradient: tier.barGradient,
    nextHint,
    filledSegments: Math.max(1, Math.min(10, Math.round(score / 10))),
  };
}
