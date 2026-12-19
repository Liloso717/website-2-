import { BackdropId, SuitColorwayId } from '../types/wardrobe';
import { BACKDROPS, SUIT_COLORWAYS, WARDROBE_ITEMS } from '../data/wardrobe';
import type { AvatarModelBaseId } from '../utils/modelBaseExtractor';

export interface ShareableFitData {
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  itemIds: string[];
  modelBaseId?: AvatarModelBaseId;
  name?: string;
  autoShop?: boolean;
}

const VALID_COLORWAYS = new Set<string>(SUIT_COLORWAYS.map((c) => c.id));
const VALID_BACKDROPS = new Set<string>(BACKDROPS.map((b) => b.id));
const VALID_ITEMS = new Set<string>(WARDROBE_ITEMS.map((i) => i.id));
const VALID_MODEL_BASES = new Set<string>([
  'base-1',
  'base-1-shades',
  'base-2',
  'base-2-amber',
  'base-3',
  'base-4',
  'base-5',
  'base-5-sky',
]);

/**
 * Encodes an exact styled outfit (suit colorway, studio backdrop, model base,
 * equipped pieces, and optional look name) into a clean shareable URL (?fit=...).
 */
export function encodeFitToUrl(data: ShareableFitData): string {
  const payload: Record<string, string> = {
    c: data.colorwayId,
    b: data.backdropId,
  };
  if (data.modelBaseId && VALID_MODEL_BASES.has(data.modelBaseId)) {
    payload.m = data.modelBaseId;
  }
  if (data.itemIds.length > 0) {
    payload.i = data.itemIds.slice(0, 12).join('.');
  }
  if (data.name && data.name.trim()) {
    payload.n = data.name.trim().slice(0, 32);
  }
  if (data.autoShop) {
    payload.s = '1';
  }

  const encoded = Object.entries(payload)
    .map(([k, v]) => `${k}:${encodeURIComponent(v)}`)
    .join(',');

  if (typeof window === 'undefined') {
    return `?view=shop&fit=${encoded}`;
  }

  const url = new URL(window.location.href);
  url.searchParams.set('view', 'shop');
  url.searchParams.set('fit', encoded);
  return url.toString();
}

/**
 * Safely parses a ?fit=... query string into validated wardrobe state.
 * Returns null if no fit parameter exists or if payload is malformed.
 */
export function decodeFitFromSearch(search: string): ShareableFitData | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('fit');
    if (!raw) return null;

    let colorwayId: SuitColorwayId = 'chocolate';
    let backdropId: BackdropId = 'studio';
    let modelBaseId: AvatarModelBaseId | undefined;
    let itemIds: string[] = [];
    let name: string | undefined;
    let autoShop = false;

    for (const part of raw.split(',')) {
      const sepIdx = part.indexOf(':');
      if (sepIdx <= 0) continue;
      const key = part.slice(0, sepIdx);
      const val = decodeURIComponent(part.slice(sepIdx + 1));

      if (key === 'c' && VALID_COLORWAYS.has(val)) {
        colorwayId = val as SuitColorwayId;
      } else if (key === 'b' && VALID_BACKDROPS.has(val)) {
        backdropId = val as BackdropId;
      } else if (key === 'm' && VALID_MODEL_BASES.has(val)) {
        modelBaseId = val as AvatarModelBaseId;
      } else if (key === 'i' && val) {
        itemIds = val
          .split('.')
          .filter((id) => VALID_ITEMS.has(id))
          .slice(0, 12);
      } else if (key === 'n' && val.trim()) {
        name = val.trim().slice(0, 32);
      } else if (key === 's' && val === '1') {
        autoShop = true;
      }
    }

    return { colorwayId, backdropId, modelBaseId, itemIds, name, autoShop };
  } catch {
    return null;
  }
}
