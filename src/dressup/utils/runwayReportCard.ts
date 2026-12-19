import {
  BackdropId,
  EquippedItem,
  ModelPoseId,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import {
  BASE_FIGURE_PRICE,
  getBackdropById,
  getColorwayById,
  getItemById,
} from '../data/wardrobe';
import { calculateDripStats, DripStats } from './dripMeter';

export interface StyleSynergy {
  id: string;
  name: string;
  bonus: number;
  accentHex: string;
}

export interface JudgeVerdict {
  id: string;
  name: string;
  role: string;
  avatarBg: string;
  initials: string;
  score: number; // 1.0 .. 10.0
  comment: string;
}

export interface RunwayReportCard {
  fitTitle: string;
  totalScore: number; // 0 .. 100
  stars: 1 | 2 | 3 | 4 | 5;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  verdictLabel: string;
  isHighScore: boolean;
  synergies: StyleSynergy[];
  judges: JudgeVerdict[];
  breakdown: {
    silhouettePoints: number;
    dripPoints: number;
    auraPoints: number;
    polishPoints: number;
  };
  pieceCount: number;
  dripScore: number;
  auraScore: number;
}

function detectSynergies(
  items: WardrobeItem[],
  colorwayId: SuitColorwayId,
  backdropId: BackdropId,
  poseId: ModelPoseId
): StyleSynergy[] {
  const synergies: StyleSynergy[] = [];
  const ids = new Set(items.map((i) => i.id));
  const hasSlot = (slot: WardrobeItem['slot']) => items.some((i) => i.slot === slot);
  const hasCat = (cat: WardrobeItem['category']) => items.some((i) => i.category === cat);

  const tigerCount = items.filter(
    (i) => i.id.startsWith('tiger-615-') || i.id.startsWith('tiger-jersey-')
  ).length;
  if (tigerCount >= 2) {
    synergies.push({
      id: 'tsu-615',
      name: 'TSU 615 Tiger Pack',
      bonus: tigerCount >= 3 ? 8 : 5,
      accentHex: '#2563EB',
    });
  }

  const hasTitan = ids.has('titan-615-jersey') || ids.has('titan-615-jersey-white');
  const hasBiggsBottom =
    ids.has('biggs-flame-pants-royal') ||
    ids.has('biggs-flame-pants-navy') ||
    ids.has('biggs-flame-pants-sky') ||
    ids.has('biggs-cream-shorts');
  if (hasTitan && hasBiggsBottom) {
    synergies.push({
      id: 'titan-up',
      name: 'Titan Up 615 Combo',
      bonus: 6,
      accentHex: '#0EA5E9',
    });
  }

  const crocIds = ['croc-blazer', 'croc-trousers', 'croc-loafers', 'croc-fedora', 'tan-silk-shirt'];
  const crocCount = crocIds.filter((id) => ids.has(id)).length;
  if (crocCount >= 2) {
    synergies.push({
      id: 'croc-suite',
      name: 'Mrbiggs Atelier',
      bonus: crocCount >= 3 ? 8 : 5,
      accentHex: '#92400E',
    });
  }

  if (
    hasSlot('hat') &&
    (hasSlot('shirt') || hasSlot('outer')) &&
    hasSlot('bottoms') &&
    hasSlot('shoes')
  ) {
    synergies.push({
      id: 'head-to-toe',
      name: 'Head-to-Toe Fitted',
      bonus: 7,
      accentHex: '#15803D',
    });
  }

  const blingCount = items.filter(
    (i) => i.category === 'bling' || i.id === 'iced-crown' || i.id === 'vvs-grillz'
  ).length;
  if (blingCount >= 2) {
    synergies.push({
      id: 'iced-out',
      name: 'VVS Iced Out',
      bonus: 6,
      accentHex: '#D97706',
    });
  }

  const backdrop = getBackdropById(backdropId);
  if (backdrop.isCar && (hasCat('bling') || hasCat('shades'))) {
    synergies.push({
      id: 'vip-whip',
      name: 'VIP Whip Flex',
      bonus: 6,
      accentHex: '#0F766E',
    });
  }

  if (poseId !== 'default' && backdropId !== 'studio' && items.length >= 3) {
    synergies.push({
      id: 'cover-ready',
      name: 'Cover Shoot Lock',
      bonus: 5,
      accentHex: '#E11D48',
    });
  }

  if (
    (backdropId === 'chrome-grid' || colorwayId === 'platinum') &&
    items.some((i) =>
      ['shutter-shades', 'chrome-trucker', 'chrome-wings', 'chrome-flip', 'tag-y2k'].includes(i.id)
    )
  ) {
    synergies.push({
      id: 'y2k-cyber',
      name: 'Y2K Chrome Mode',
      bonus: 6,
      accentHex: '#6366F1',
    });
  }

  return synergies;
}

/**
 * Evaluates the user's current Dress-Up outfit and builds a 3-judge Runway Report Card.
 */
export function evaluateRunwayReportCard(params: {
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  poseId: ModelPoseId;
  dripStats: DripStats;
  editionTitle: string;
}): RunwayReportCard {
  const { equippedItems, colorwayId, backdropId, poseId, dripStats, editionTitle } = params;
  const items = equippedItems
    .map((eq) => getItemById(eq.itemId))
    .filter((i): i is WardrobeItem => Boolean(i));

  const categories = new Set(items.map((i) => i.category));
  const hasBling = items.some(
    (i) => i.category === 'bling' || i.id === 'iced-crown' || i.id === 'vvs-grillz'
  );
  const hasShadesOrHat = items.some(
    (i) => i.category === 'shades' || i.category === 'headwear'
  );
  const hasStageOrPose = backdropId !== 'studio' || poseId !== 'default' || colorwayId !== 'chocolate';

  const synergies = detectSynergies(items, colorwayId, backdropId, poseId);

  // 1. Silhouette & Pieces (max 32)
  const silhouettePoints = Math.min(
    32,
    Math.round(6 + categories.size * 5.5 + Math.min(4, items.length) * 2.5)
  );

  // 2. Drip & Tailoring (max 28)
  const dripPoints = Math.min(28, Math.round((dripStats.score / 100) * 28));

  // 3. Aura & Accessories (max 24)
  const auraPoints = Math.min(24, Math.round((dripStats.aura / 100) * 24));

  // 4. Stage, Pose & Synergies (max 16)
  const synergyRaw = synergies.reduce((s, syn) => s + syn.bonus, 0);
  const polishPoints = Math.min(
    16,
    (poseId !== 'default' ? 4 : 0) +
      (backdropId !== 'studio' ? 4 : 0) +
      (colorwayId !== 'chocolate' ? 2 : 0) +
      Math.min(8, synergyRaw)
  );

  const totalScore = Math.max(
    18,
    Math.min(100, silhouettePoints + dripPoints + auraPoints + polishPoints)
  );

  const stars: 1 | 2 | 3 | 4 | 5 =
    totalScore >= 90
      ? 5
      : totalScore >= 78
      ? 4
      : totalScore >= 62
      ? 3
      : totalScore >= 44
      ? 2
      : 1;

  const grade: RunwayReportCard['grade'] =
    totalScore >= 94
      ? 'S+'
      : totalScore >= 86
      ? 'S'
      : totalScore >= 74
      ? 'A'
      : totalScore >= 58
      ? 'B'
      : 'C';

  const verdictLabel =
    grade === 'S+'
      ? 'W Club Icon'
      : grade === 'S'
      ? 'Runway Ready'
      : grade === 'A'
      ? 'Certified Heat'
      : grade === 'B'
      ? 'Clean Look'
      : 'Needs Layers';

  const colorway = getColorwayById(colorwayId);
  const backdrop = getBackdropById(backdropId);

  const biggsScore = Number(
    Math.min(
      10,
      Math.max(4.5, (dripStats.score / 100) * 6.4 + Math.min(2.2, items.length * 0.55) + (synergies.length > 0 ? 1.4 : 0.4))
    ).toFixed(1)
  );
  const velvetScore = Number(
    Math.min(
      10,
      Math.max(
        4.5,
        (categories.size / 5) * 4.6 +
          (poseId !== 'default' ? 1.8 : 0.6) +
          (backdropId !== 'studio' ? 1.8 : 0.7) +
          (colorwayId !== 'chocolate' ? 1.2 : 0.6) +
          (items.length >= 3 ? 1.0 : 0.3)
      )
    ).toFixed(1)
  );
  const djScore = Number(
    Math.min(
      10,
      Math.max(
        4.5,
        (dripStats.aura / 100) * 6.5 +
          (hasBling ? 1.5 : 0.4) +
          (hasShadesOrHat ? 1.2 : 0.3) +
          (backdrop.isCar ? 1.0 : 0.4)
      )
    ).toFixed(1)
  );

  const judges: JudgeVerdict[] = [
    {
      id: 'mr-biggs',
      name: 'Mr. Biggs',
      role: 'Drip & Fit',
      avatarBg: '#1B1815',
      initials: 'MB',
      score: biggsScore,
      comment:
        synergies.length > 0
          ? `That ${synergies[0].name} pairing is dialed in. Sharp tailoring.`
          : biggsScore >= 8.5
          ? `Clean ${colorway.name.toLowerCase()} silhouette with balanced proportions.`
          : 'Stack a couple more pieces across Fits & Footwear to push Drip higher.',
    },
    {
      id: 'velvet-v',
      name: 'Velvet V',
      role: 'Style Vision',
      avatarBg: '#0D2F8A',
      initials: 'VV',
      score: velvetScore,
      comment:
        poseId !== 'default' && backdropId !== 'studio'
          ? `${backdrop.name} set with that stance reads straight off an editorial cover.`
          : hasStageOrPose
          ? 'Strong creative direction—lock in a custom pose or car stage to level it up.'
          : 'Try pairing your fit with a Pose or Stage backdrop for full runway presence.',
    },
    {
      id: 'dj-615',
      name: 'DJ 615',
      role: 'Aura & Hype',
      avatarBg: '#15803D',
      initials: '615',
      score: djScore,
      comment:
        djScore >= 9.0
          ? `Aura at ${dripStats.aura}! Cameras could barely handle the glare.`
          : djScore >= 7.5
          ? 'Big energy on the turntable—one more iced piece makes it untouchable.'
          : 'Turn the hype up with VVS bling, stunner shades, or a flex prop.',
    },
  ];

  return {
    fitTitle: editionTitle,
    totalScore,
    stars,
    grade,
    verdictLabel,
    isHighScore: stars >= 3,
    synergies,
    judges,
    breakdown: {
      silhouettePoints,
      dripPoints,
      auraPoints,
      polishPoints,
    },
    pieceCount: items.length,
    dripScore: dripStats.score,
    auraScore: dripStats.aura,
  };
}

const BEST_REPORT_STORAGE_KEY = 'wcb_best_runway_report_v1';

export interface BestRunwayReportSummary {
  score: number;
  grade: RunwayReportCard['grade'];
  fitTitle: string;
  updatedAt: string;
}

export function loadBestRunwayReportCard(): BestRunwayReportSummary | null {
  try {
    const raw = window.localStorage.getItem(BEST_REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BestRunwayReportSummary>;
    if (typeof parsed.score !== 'number' || !parsed.grade) return null;
    return {
      score: parsed.score,
      grade: parsed.grade,
      fitTitle: typeof parsed.fitTitle === 'string' ? parsed.fitTitle : 'Fit',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveBestRunwayReportCard(card: RunwayReportCard): void {
  try {
    const existing = loadBestRunwayReportCard();
    if (existing && existing.score > card.totalScore) return;
    const summary: BestRunwayReportSummary = {
      score: card.totalScore,
      grade: card.grade,
      fitTitle: card.fitTitle,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(BEST_REPORT_STORAGE_KEY, JSON.stringify(summary));
  } catch {
    // Ignore storage quota errors
  }
}

export interface WardrobeGpaLookInput {
  id: string;
  name: string;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  itemIds: string[];
}

export interface WardrobeGpaSummary {
  gpa: number; // 0.00 .. 4.00
  gpaFormatted: string;
  letterGrade: RunwayReportCard['grade'];
  honorStanding: string;
  averageScore: number;
  bestScore: number;
  bestLookName: string;
  savedOutfitsCount: number;
  gradedOutfitsCount: number;
  uniquePiecesCount: number;
  isLiveOnly: boolean;
}

export function scoreToGpa(score: number): number {
  const clamped = Math.max(0, Math.min(100, score));
  let raw: number;
  if (clamped >= 94) {
    raw = 4.0;
  } else if (clamped >= 86) {
    raw = 3.7 + ((clamped - 86) / 8) * 0.29;
  } else if (clamped >= 74) {
    raw = 3.2 + ((clamped - 74) / 12) * 0.49;
  } else if (clamped >= 58) {
    raw = 2.5 + ((clamped - 58) / 16) * 0.69;
  } else {
    raw = 1.4 + (clamped / 58) * 1.09;
  }
  return Number(Math.min(4.0, Math.max(0, raw)).toFixed(2));
}

function gradeFromScore(score: number): RunwayReportCard['grade'] {
  if (score >= 94) return 'S+';
  if (score >= 86) return 'S';
  if (score >= 74) return 'A';
  if (score >= 58) return 'B';
  return 'C';
}

function standingFromGpa(gpa: number): string {
  if (gpa >= 3.85) return "Dean's List";
  if (gpa >= 3.5) return 'Honor Roll';
  if (gpa >= 3.0) return 'Varsity Fit';
  if (gpa >= 2.4) return 'Rising Closet';
  return 'Freshman Rack';
}

/**
 * Computes the user's Total Wardrobe GPA across all saved outfits (or falls back
 * to the active fit until their first look is saved) plus unique wardrobe pieces.
 */
export function evaluateWardrobeGpa(params: {
  savedLooks: WardrobeGpaLookInput[];
  lockerItemIds: string[];
  equippedItemIds: string[];
  currentFitReport: RunwayReportCard;
}): WardrobeGpaSummary {
  const { savedLooks, lockerItemIds, equippedItemIds, currentFitReport } = params;

  const uniquePieceIds = new Set<string>();
  for (const id of lockerItemIds) uniquePieceIds.add(id);
  for (const id of equippedItemIds) uniquePieceIds.add(id);
  for (const look of savedLooks) {
    for (const id of look.itemIds) uniquePieceIds.add(id);
  }

  const gradedCards: Array<{ name: string; score: number; gpa: number }> = [];

  for (const look of savedLooks) {
    const equipped: EquippedItem[] = look.itemIds
      .map((itemId, idx) => {
        const meta = getItemById(itemId);
        if (!meta) return null;
        return {
          instanceId: `${look.id}_${idx}`,
          itemId,
          x: meta.heroAnchor.x,
          y: meta.heroAnchor.y,
          scale: meta.heroAnchor.scale,
          rotation: meta.heroAnchor.rotation ?? 0,
          flipped: false,
          zIndex: idx + 1,
        };
      })
      .filter((x): x is EquippedItem => x !== null);

    const colorway = getColorwayById(look.colorwayId);
    const backdrop = getBackdropById(look.backdropId);
    const itemsPrice = equipped.reduce(
      (sum, eq) => sum + (getItemById(eq.itemId)?.price ?? 0),
      0
    );
    const lookTotalPrice = BASE_FIGURE_PRICE + colorway.price + backdrop.price + itemsPrice;
    const lookDrip = calculateDripStats(
      equipped,
      look.colorwayId,
      look.backdropId,
      lookTotalPrice
    );
    const report = evaluateRunwayReportCard({
      equippedItems: equipped,
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      poseId: 'default',
      dripStats: lookDrip,
      editionTitle: look.name,
    });
    gradedCards.push({
      name: look.name,
      score: report.totalScore,
      gpa: scoreToGpa(report.totalScore),
    });
  }

  const isLiveOnly = gradedCards.length === 0;
  const sourceCards = isLiveOnly
    ? [
        {
          name: currentFitReport.fitTitle,
          score: currentFitReport.totalScore,
          gpa: scoreToGpa(currentFitReport.totalScore),
        },
      ]
    : gradedCards;

  const avgGpa = Number(
    (sourceCards.reduce((sum, c) => sum + c.gpa, 0) / sourceCards.length).toFixed(2)
  );
  const averageScore = Math.round(
    sourceCards.reduce((sum, c) => sum + c.score, 0) / sourceCards.length
  );
  const best = sourceCards.reduce((top, cur) => (cur.score > top.score ? cur : top), sourceCards[0]);

  return {
    gpa: avgGpa,
    gpaFormatted: avgGpa.toFixed(2),
    letterGrade: gradeFromScore(averageScore),
    honorStanding: standingFromGpa(avgGpa),
    averageScore,
    bestScore: best.score,
    bestLookName: best.name,
    savedOutfitsCount: savedLooks.length,
    gradedOutfitsCount: sourceCards.length,
    uniquePiecesCount: uniquePieceIds.size,
    isLiveOnly,
  };
}
