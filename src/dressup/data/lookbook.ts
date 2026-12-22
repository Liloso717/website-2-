import { BackdropId, ModelPoseId, SuitColorwayId } from '../types/wardrobe';
import type { AvatarModelBaseId } from '../utils/modelBaseExtractor';

export const CLOSET_LOOKS_STORAGE_KEY = 'webstepper_saved_looks_v1';
export const CLOSET_LOOKS_UPDATED_EVENT = 'wcb-closet-looks-updated';
export const OPEN_CLOSET_DRAWER_EVENT = 'wcb-open-closet-drawer';
const PENDING_OPEN_CLOSET_KEY = 'wcb_pending_open_closet_v1';
const MAX_SAVED_CLOSET_LOOKS = 48;

export interface SavedCustomLook {
  id: string;
  name: string;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  modelBaseId?: AvatarModelBaseId;
  itemIds: string[];
  createdAt: string;
  publishedToVoting: boolean;
  sourceSocialLookId?: string;
  sourceAuthorHandle?: string;
}

export function loadSavedClosetLooks(): SavedCustomLook[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CLOSET_LOOKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCustomLook[]) : [];
  } catch {
    return [];
  }
}

export function toggleSocialLookInCloset(look: {
  lookId: string;
  title: string;
  authorHandle?: string;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  modelBaseId?: AvatarModelBaseId;
  itemIds: string[];
}): { saved: boolean; looks: SavedCustomLook[] } {
  if (typeof window === 'undefined') return { saved: false, looks: [] };
  const current = loadSavedClosetLooks();
  const matchId = `social-${look.lookId}`;
  const exists = current.some(
    (entry) => entry.sourceSocialLookId === look.lookId || entry.id === matchId
  );

  let next: SavedCustomLook[];
  if (exists) {
    next = current.filter(
      (entry) => entry.sourceSocialLookId !== look.lookId && entry.id !== matchId
    );
  } else {
    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
    const created: SavedCustomLook = {
      id: matchId,
      name: look.title.trim() || 'Saved Social Fit',
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      modelBaseId: look.modelBaseId,
      itemIds: [...look.itemIds],
      createdAt: todayLabel,
      publishedToVoting: false,
      sourceSocialLookId: look.lookId,
      sourceAuthorHandle: look.authorHandle,
    };
    next = [created, ...current].slice(0, MAX_SAVED_CLOSET_LOOKS);
  }

  try {
    window.localStorage.setItem(CLOSET_LOOKS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CLOSET_LOOKS_UPDATED_EVENT));
  } catch {
    // Ignore storage write errors
  }

  return { saved: !exists, looks: next };
}

export function requestOpenClosetDrawer(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_OPEN_CLOSET_KEY, '1');
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(OPEN_CLOSET_DRAWER_EVENT));
}

export function consumeOpenClosetRequest(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const val = window.sessionStorage.getItem(PENDING_OPEN_CLOSET_KEY);
    if (val === '1') {
      window.sessionStorage.removeItem(PENDING_OPEN_CLOSET_KEY);
      return true;
    }
  } catch {
    // Ignore storage errors
  }
  return false;
}

export interface LookbookEntry {
  id: string;
  name: string;
  creator: string;
  seasonCode?: string;
  editorialNote?: string;
  poseId?: ModelPoseId;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  itemIds: string[];
  baseVotes: number;
  createdAt: string;
  isUserSubmitted?: boolean;
}

export const SEEDED_LOOKBOOK_ENTRIES: LookbookEntry[] = [
  {
    id: 'lb-01',
    name: 'Espresso Croc Executive',
    creator: '@mrbiggs717o',
    seasonCode: 'LOOK 01',
    editorialNote:
      'Embossed espresso crocodile tailoring layered over open-collar champagne silk, anchored by burnished loafers and an iced two-tone bust Cuban.',
    poseId: 'relaxed-stand',
    colorwayId: 'chocolate',
    backdropId: 'studio',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'croc-fedora',
      'wayfarer-shades',
      'mrbiggs-bust-chain',
    ],
    baseVotes: 184,
    createdAt: 'Nov 28, 2026',
  },
  {
    id: 'lb-02',
    name: 'Platinum Penthouse',
    creator: '@kendra.vvs',
    seasonCode: 'LOOK 02',
    editorialNote:
      'High-contrast platinum tailoring crowned with 18K pavé royalty, silver-tipped chinchilla drape, and ice-blue rimless lenses.',
    poseId: 'hip-pop',
    colorwayId: 'platinum',
    backdropId: 'chrome-grid',
    itemIds: [
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'fur-stole',
      'iced-crown',
      'ice-rimless',
      'iced-cross',
    ],
    baseVotes: 162,
    createdAt: 'Nov 27, 2026',
  },
  {
    id: 'lb-03',
    name: 'Onyx Liquid Chrome',
    creator: '@devon.atl',
    seasonCode: 'LOOK 03',
    editorialNote:
      'Sculpted Y2K chrome wings paired with matte obsidian eyewear, layered Cuban hardware, and full pavé wrist presence.',
    poseId: 'shades-adjust',
    colorwayId: 'onyx',
    backdropId: 'chrome-grid',
    itemIds: [
      'croc-blazer',
      'croc-trousers',
      'croc-loafers',
      'chrome-wings',
      'shutter-shades',
      'chrono-watch',
      'cuban-stack',
    ],
    baseVotes: 149,
    createdAt: 'Nov 27, 2026',
  },
  {
    id: 'lb-04',
    name: 'Emerald Vault Flex',
    creator: '@marcus717',
    seasonCode: 'LOOK 04',
    editorialNote:
      'Deep emerald suiting styled with amber sunset rimless shades, spinning VVS dollar medallion, and heavy bankroll accessories.',
    poseId: 'chain-flex',
    colorwayId: 'emerald',
    backdropId: 'spotlight',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'bling-fitted',
      'amber-rimless',
      'dollar-spinner',
    ],
    baseVotes: 137,
    createdAt: 'Nov 26, 2026',
  },
  {
    id: 'lb-05',
    name: 'Velvet Carpet Royalty',
    creator: '@talia.studio',
    seasonCode: 'LOOK 05',
    editorialNote:
      'Burgundy satin wrap and rose-tinted wraparound shields elevate classic open-collar silk into an unmistakable red-carpet silhouette.',
    poseId: 'cover-three-quarter',
    colorwayId: 'maroon',
    backdropId: 'magazine',
    itemIds: [
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'velvet-durag',
      'rose-shield',
      'webstepper-crest',
      'signet-ring',
    ],
    baseVotes: 124,
    createdAt: 'Nov 26, 2026',
  },
  {
    id: 'lb-06',
    name: '2003 Stunner Archive',
    creator: '@dre.wclub',
    seasonCode: 'LOOK 06',
    editorialNote:
      'Early-2000s plush Kangol bucket energy balanced against structured crocodile trousers, studded buckle hardware, and diamond bust chain.',
    poseId: 'bboy-cross',
    colorwayId: 'chocolate',
    backdropId: 'airbrush',
    itemIds: [
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'fuzzy-bucket',
      'amber-rimless',
      'mrbiggs-bust-chain',
      'studded-belt',
    ],
    baseVotes: 118,
    createdAt: 'Nov 25, 2026',
  },
  {
    id: 'lb-07',
    name: '24K Tour Headliner',
    creator: '@biggs.atelier',
    seasonCode: 'LOOK 07',
    editorialNote:
      'Full gold-era stage uniform combining sculpted leather outerwear, iced chalice prop, and high-visibility tour sash detailing.',
    poseId: 'hype-throw',
    colorwayId: 'gold',
    backdropId: 'spotlight',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'croc-fedora',
      'bussdown-watch',
      'vip-sash',
    ],
    baseVotes: 109,
    createdAt: 'Nov 25, 2026',
  },
  {
    id: 'lb-08',
    name: 'Minimalist Sand Silk',
    creator: '@soho.archive',
    seasonCode: 'LOOK 08',
    editorialNote:
      'Stripped-back warm-weather proportions highlighting fluid champagne silk, clean caramel trousers, obsidian frames, and brushed platinum.',
    poseId: 'relaxed-stand',
    colorwayId: 'chocolate',
    backdropId: 'studio',
    itemIds: [
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'wayfarer-shades',
      'chrono-watch',
      'signet-ring',
    ],
    baseVotes: 98,
    createdAt: 'Nov 24, 2026',
  },
  {
    id: 'lb-09',
    name: 'Chrome Mesh Street',
    creator: '@y2k.vault',
    seasonCode: 'LOOK 09',
    editorialNote:
      'Liquid-silver star trucker cap and glacier rimless eyewear sharpen an open-blazer street silhouette with twin-woofer audio nostalgia.',
    poseId: 'shades-adjust',
    colorwayId: 'onyx',
    backdropId: 'magazine',
    itemIds: [
      'croc-blazer',
      'croc-trousers',
      'croc-loafers',
      'chrome-trucker',
      'ice-rimless',
      'iced-cross',
      'boombox',
    ],
    baseVotes: 91,
    createdAt: 'Nov 24, 2026',
  },
  {
    id: 'lb-10',
    name: 'Chinchilla Gala Coat',
    creator: '@paris.runway',
    seasonCode: 'LOOK 10',
    editorialNote:
      'Full-drape silver-tipped fur stole layered over structured croc leather with monogram weekender luggage and iced chronograph.',
    poseId: 'hip-pop',
    colorwayId: 'maroon',
    backdropId: 'studio',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'fur-stole',
      'wayfarer-shades',
      'monogram-bag',
    ],
    baseVotes: 84,
    createdAt: 'Nov 23, 2026',
  },
  {
    id: 'lb-11',
    name: 'VVS Sovereign Crown',
    creator: '@vault.vip',
    seasonCode: 'LOOK 11',
    editorialNote:
      'Unapologetic museum-grade jewelry layering pairing solid 18K crown, custom bust Cuban, and pavé timepiece over crisp tailoring.',
    poseId: 'chain-flex',
    colorwayId: 'platinum',
    backdropId: 'spotlight',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'iced-crown',
      'mrbiggs-bust-chain',
      'bussdown-watch',
    ],
    baseVotes: 76,
    createdAt: 'Nov 22, 2026',
  },
  {
    id: 'lb-12',
    name: 'Atlanta Bankroll Run',
    creator: '@atl.club',
    seasonCode: 'LOOK 12',
    editorialNote:
      'Signature Southern luxury uniform matching crocodile leather outerwear, rose-tint shield frames, and crisp banded bankroll props.',
    poseId: 'cover-three-quarter',
    colorwayId: 'emerald',
    backdropId: 'airbrush',
    itemIds: [
      'croc-blazer',
      'tan-silk-shirt',
      'croc-trousers',
      'croc-loafers',
      'croc-fedora',
      'rose-shield',
      'cash-sack',
    ],
    baseVotes: 68,
    createdAt: 'Nov 21, 2026',
  },
];
