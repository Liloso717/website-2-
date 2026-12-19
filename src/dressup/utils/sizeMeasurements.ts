/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { WardrobeItem } from '../types/wardrobe';

export type MeasurementUnit = 'in' | 'cm';

export interface MeasurementPoint {
  label: string;
  value: string;
}

export interface GarmentMeasurementResult {
  sizeLabel: string;
  fitTag: string;
  recommendedFor?: string;
  points: MeasurementPoint[];
  /** True when the spec uses native units (e.g. ml, mm, fl oz) unaffected by IN/CM toggle */
  unitAgnostic?: boolean;
}

const UNIT_STORAGE_KEY = 'biggs_dressup_measurement_unit_v1';
export const MEASUREMENT_UNIT_EVENT = 'biggs-measurement-unit-change';

export function getStoredMeasurementUnit(): MeasurementUnit {
  if (typeof window === 'undefined') return 'in';
  try {
    const saved = window.localStorage.getItem(UNIT_STORAGE_KEY);
    return saved === 'cm' ? 'cm' : 'in';
  } catch {
    return 'in';
  }
}

export function setStoredMeasurementUnit(unit: MeasurementUnit): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UNIT_STORAGE_KEY, unit);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent<MeasurementUnit>(MEASUREMENT_UNIT_EVENT, { detail: unit }));
}

function fmtLen(inches: number, unit: MeasurementUnit): string {
  if (unit === 'cm') {
    const cm = inches * 2.54;
    const rounded = Math.round(cm * 2) / 2;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} cm`;
  }
  const rounded = Math.round(inches * 4) / 4;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}"`;
}

function fmtRange(minIn: number, maxIn: number, unit: MeasurementUnit): string {
  if (unit === 'cm') {
    return `${Math.round(minIn * 2.54)}–${Math.round(maxIn * 2.54)} cm`;
  }
  return `${minIn}–${maxIn}"`;
}

interface TopSpec {
  chest: number;
  length: number;
  shoulder: number;
  sleeve: number;
  heightWeight: string;
}

const TOP_SPECS: Record<string, TopSpec> = {
  XS: { chest: 38, length: 26.5, shoulder: 17.5, sleeve: 23.5, heightWeight: "5'5\"–5'7\" · 125–145 lbs" },
  S: { chest: 41, length: 27.5, shoulder: 18.5, sleeve: 24.5, heightWeight: "5'6\"–5'9\" · 135–155 lbs" },
  M: { chest: 44, length: 28.5, shoulder: 19.8, sleeve: 25.2, heightWeight: "5'8\"–5'11\" · 155–175 lbs" },
  L: { chest: 47, length: 29.5, shoulder: 21.0, sleeve: 26.0, heightWeight: "5'10\"–6'1\" · 175–200 lbs" },
  XL: { chest: 50, length: 30.5, shoulder: 22.2, sleeve: 26.8, heightWeight: "6'0\"–6'3\" · 200–225 lbs" },
  '2XL': { chest: 53, length: 31.5, shoulder: 23.4, sleeve: 27.5, heightWeight: "6'1\"–6'5\" · 225–255 lbs" },
};

interface BottomSpec {
  waist: number;
  inseam: number;
  rise: number;
  legOpening: number;
  fitRange: string;
}

const NUMERIC_PANT_SPECS: Record<string, BottomSpec> = {
  '28': { waist: 29, inseam: 30, rise: 11.0, legOpening: 7.5, fitRange: 'Natural waist 28–29"' },
  '30': { waist: 31, inseam: 30.5, rise: 11.5, legOpening: 8.0, fitRange: 'Natural waist 30–31"' },
  '32': { waist: 33, inseam: 31.5, rise: 12.0, legOpening: 8.4, fitRange: 'Natural waist 32–33"' },
  '34': { waist: 35, inseam: 32.0, rise: 12.5, legOpening: 8.8, fitRange: 'Natural waist 34–35"' },
  '36': { waist: 37, inseam: 32.5, rise: 13.0, legOpening: 9.2, fitRange: 'Natural waist 36–37"' },
  '38': { waist: 39, inseam: 33.0, rise: 13.5, legOpening: 9.6, fitRange: 'Natural waist 38–39"' },
};

const LETTER_PANT_MAP: Record<string, string> = {
  XS: '28',
  S: '30',
  M: '32',
  L: '34',
  XL: '36',
  '2XL': '38',
};

interface ShortSpec {
  waistMin: number;
  waistMax: number;
  inseam: number;
  outseam: number;
  legOpening: number;
}

const SHORT_SPECS: Record<string, ShortSpec> = {
  S: { waistMin: 28, waistMax: 31, inseam: 6.5, outseam: 17.5, legOpening: 11.5 },
  M: { waistMin: 31, waistMax: 34, inseam: 7.0, outseam: 18.2, legOpening: 12.2 },
  L: { waistMin: 34, waistMax: 37, inseam: 7.5, outseam: 19.0, legOpening: 13.0 },
  XL: { waistMin: 37, waistMax: 40, inseam: 8.0, outseam: 19.8, legOpening: 13.8 },
  '2XL': { waistMin: 40, waistMax: 44, inseam: 8.5, outseam: 20.5, legOpening: 14.5 },
};

const SHOE_SPECS: Record<string, { eu: string; footIn: number; uk: string }> = {
  '7': { eu: '40', uk: '6', footIn: 9.8 },
  '8': { eu: '41', uk: '7', footIn: 10.2 },
  '9': { eu: '42.5', uk: '8', footIn: 10.6 },
  '10': { eu: '44', uk: '9', footIn: 11.0 },
  '11': { eu: '45', uk: '10', footIn: 11.4 },
  '12': { eu: '46', uk: '11', footIn: 11.8 },
  '13': { eu: '47.5', uk: '12', footIn: 12.2 },
};

const HAT_SPECS: Record<string, { crownIn: number; cm: number; fit: string }> = {
  '7 1/4': { crownIn: 22.6, cm: 57.7, fit: 'Standard M fitted' },
  '7 3/8': { crownIn: 23.1, cm: 58.7, fit: 'Standard M/L fitted' },
  '7 1/2': { crownIn: 23.5, cm: 59.6, fit: 'Standard L fitted' },
  '7 5/8': { crownIn: 23.9, cm: 60.6, fit: 'Standard XL fitted' },
  S: { crownIn: 21.8, cm: 55.5, fit: 'Snug crown' },
  M: { crownIn: 22.5, cm: 57.0, fit: 'Medium crown (57 cm)' },
  L: { crownIn: 23.2, cm: 59.0, fit: 'Large crown (59 cm)' },
  XL: { crownIn: 24.0, cm: 61.0, fit: 'Roomy crown (61 cm)' },
  OS: { crownIn: 22.8, cm: 58.0, fit: 'Adjustable 55–61 cm' },
};

const RING_SPECS: Record<string, { diameterMm: number; circMm: number }> = {
  '8': { diameterMm: 18.1, circMm: 57.0 },
  '9': { diameterMm: 19.0, circMm: 59.5 },
  '10': { diameterMm: 19.8, circMm: 62.1 },
  '11': { diameterMm: 20.6, circMm: 64.6 },
  '12': { diameterMm: 21.4, circMm: 67.2 },
};

/**
 * Automatically computes garment/accessory measurements for the selected size.
 */
export function getGarmentSizeMeasurements(
  item: WardrobeItem,
  rawSize: string,
  unit: MeasurementUnit = 'in'
): GarmentMeasurementResult {
  const size = (rawSize || 'OS').trim();
  const idLower = item.id.toLowerCase();
  const nameLower = item.name.toLowerCase();

  // 1. Wellness / Fragrance / Physical Music Media
  if (item.merchCategory === 'wellness' || idLower.includes('some-smooth')) {
    return {
      sizeLabel: size,
      fitTag: 'Single-serve bottle spec',
      points: [
        { label: 'Volume', value: '16 fl oz (473 mL)' },
        { label: 'Height', value: fmtLen(7.8, unit) },
        { label: 'Diameter', value: fmtLen(2.8, unit) },
      ],
    };
  }

  if (item.merchCategory === 'cologne' || idLower.includes('cologne')) {
    const is100 = size.toLowerCase().includes('100');
    return {
      sizeLabel: size,
      fitTag: is100 ? 'Full-size flacon · ~1,000 sprays' : 'Travel-friendly · ~500 sprays',
      points: [
        { label: 'Volume', value: is100 ? '100 mL (3.4 oz)' : '50 mL (1.7 oz)' },
        { label: 'Bottle Height', value: fmtLen(is100 ? 4.9 : 3.9, unit) },
        { label: 'Concentration', value: 'Extrait de Parfum' },
      ],
    };
  }

  if (item.merchCategory === 'music-media' || idLower.includes('vinyl') || idLower.includes('cassette') || idLower.includes('cd')) {
    if (idLower.includes('vinyl')) {
      return {
        sizeLabel: size,
        fitTag: size.toLowerCase().includes('signed') ? 'Hand-signed gatefold sleeve' : '180g audiophile pressing',
        points: [
          { label: 'Disc', value: fmtLen(12, unit) },
          { label: 'Jacket', value: `${fmtLen(12.3, unit)} × ${fmtLen(12.3, unit)}` },
          { label: 'Weight', value: '180g Heavyweight' },
        ],
      };
    }
    if (idLower.includes('cassette')) {
      return {
        sizeLabel: size,
        fitTag: 'Standard Norelco jewel case',
        points: [
          { label: 'Case Width', value: fmtLen(4.3, unit) },
          { label: 'Case Height', value: fmtLen(2.7, unit) },
          { label: 'Edition', value: size },
        ],
      };
    }
    return {
      sizeLabel: size,
      fitTag: 'Standard collector jewel case',
      points: [
        { label: 'Case', value: `${fmtLen(5.6, unit)} × ${fmtLen(4.9, unit)}` },
        { label: 'Disc', value: fmtLen(4.7, unit) },
        { label: 'Edition', value: size },
      ],
    };
  }

  // 2. Shoes & Footwear
  if (item.category === 'shoes' || item.slot === 'shoes') {
    const spec = SHOE_SPECS[size] ?? SHOE_SPECS['10'];
    const isBoot = nameLower.includes('boot') || nameLower.includes('loafer');
    return {
      sizeLabel: `US ${size}`,
      fitTag: isBoot ? 'True to size · Structured toe box' : 'True to size · Standard D width',
      recommendedFor: `Foot length ~${fmtLen(spec.footIn - 0.35, unit)} (leaves toe room)`,
      points: [
        { label: 'US / UK', value: `${size} / ${spec.uk}` },
        { label: 'EU', value: spec.eu },
        { label: 'Insole', value: fmtLen(spec.footIn, unit) },
        { label: 'Width', value: 'Standard (D)' },
      ],
    };
  }

  // 3. Socks
  if (item.category === 'socks' || item.slot === 'socks') {
    const isLarge = size.toUpperCase() === 'L' || size.toUpperCase() === 'XL';
    return {
      sizeLabel: size,
      fitTag: 'Cushioned ribbed arch support',
      recommendedFor: isLarge ? 'Fits US Men 9–13' : 'Fits US Men 6–9 / Women 7–10',
      points: [
        { label: 'Shoe Fit', value: isLarge ? 'US 9–13' : 'US 6–9' },
        { label: 'Cuff Height', value: fmtLen(isLarge ? 7.5 : 6.8, unit) },
        { label: 'Stretch', value: '4-Way Ribbed' },
      ],
    };
  }

  // 4. Underwear / Briefs
  if (item.merchCategory === 'underwear' || idLower.includes('brief')) {
    const shortSpec = SHORT_SPECS[size.toUpperCase()] ?? SHORT_SPECS.M;
    return {
      sizeLabel: size,
      fitTag: 'Contoured modal stretch · True to size',
      points: [
        { label: 'Waist', value: fmtRange(shortSpec.waistMin, shortSpec.waistMax, unit) },
        { label: 'Inseam', value: fmtLen(4.5, unit) },
        { label: 'Waistband', value: fmtLen(1.5, unit) },
      ],
    };
  }

  // 5. Shorts
  if (
    item.merchCategory === 'shorts' ||
    nameLower.includes('short') ||
    idLower.includes('short')
  ) {
    const spec = SHORT_SPECS[size.toUpperCase()] ?? SHORT_SPECS.M;
    return {
      sizeLabel: size,
      fitTag: 'Above-knee relaxed cut · Drawcord waist',
      recommendedFor: `Fits waist ${fmtRange(spec.waistMin, spec.waistMax, unit)}`,
      points: [
        { label: 'Waist', value: fmtRange(spec.waistMin, spec.waistMax, unit) },
        { label: 'Inseam', value: fmtLen(spec.inseam, unit) },
        { label: 'Outseam', value: fmtLen(spec.outseam, unit) },
        { label: 'Leg Opening', value: fmtLen(spec.legOpening, unit) },
      ],
    };
  }

  // 6. Pants / Jeans / Trousers / Track Pants
  if (item.category === 'bottoms' || item.slot === 'bottoms') {
    const mappedKey = NUMERIC_PANT_SPECS[size]
      ? size
      : LETTER_PANT_MAP[size.toUpperCase()] ?? '32';
    const spec = NUMERIC_PANT_SPECS[mappedKey] ?? NUMERIC_PANT_SPECS['32'];
    const isRelaxed =
      nameLower.includes('flame') ||
      nameLower.includes('track') ||
      nameLower.includes('bootcut') ||
      nameLower.includes('denim');
    const legOpen = isRelaxed ? spec.legOpening + 0.8 : spec.legOpening;
    return {
      sizeLabel: size,
      fitTag: isRelaxed
        ? 'Relaxed straight drape · True to waist'
        : 'Tailored straight leg · True to waist',
      recommendedFor: spec.fitRange,
      points: [
        { label: 'Waist', value: fmtLen(spec.waist, unit) },
        { label: 'Inseam', value: fmtLen(spec.inseam, unit) },
        { label: 'Front Rise', value: fmtLen(spec.rise, unit) },
        { label: 'Leg Opening', value: fmtLen(legOpen, unit) },
      ],
    };
  }

  // 7. Belts
  if (item.slot === 'belt' || nameLower.includes('belt')) {
    const waistNum = Number.parseInt(size, 10) || 32;
    return {
      sizeLabel: `Size ${waistNum}`,
      fitTag: 'Order 2" above pant waist for center hole',
      points: [
        { label: 'Waist Fit', value: fmtRange(waistNum - 1, waistNum + 2, unit) },
        { label: 'Total Length', value: fmtLen(waistNum + 6, unit) },
        { label: 'Strap Width', value: fmtLen(1.5, unit) },
      ],
    };
  }

  // 8. Outerwear & Tops (Blazers, Hoodies, Zip Sweatshirts, Jerseys, Tees, Shirts)
  if (item.category === 'tops' || item.slot === 'outer' || item.slot === 'shirt') {
    const spec = TOP_SPECS[size.toUpperCase()] ?? TOP_SPECS.L;
    const isOuter =
      item.slot === 'outer' ||
      nameLower.includes('blazer') ||
      nameLower.includes('jacket') ||
      nameLower.includes('bomber') ||
      nameLower.includes('hoodie') ||
      nameLower.includes('zip');
    const isShortSleeve =
      nameLower.includes('tee') ||
      nameLower.includes('jersey') ||
      item.merchCategory === 'tee-shirts';

    const chest = isOuter ? spec.chest + 2.0 : spec.chest;
    const length = isOuter ? spec.length + 0.5 : spec.length;
    const shoulder = isOuter ? spec.shoulder + 0.8 : spec.shoulder;
    const sleeve = isShortSleeve ? Math.round((spec.sleeve - 15.2) * 2) / 2 : spec.sleeve + (isOuter ? 0.5 : 0);

    const fitTag = isOuter
      ? 'Relaxed layering cut · True to size'
      : isShortSleeve
      ? 'Boxy streetwear drape · True to size'
      : 'Clean tailored drape · True to size';

    return {
      sizeLabel: size,
      fitTag,
      recommendedFor: `Best for ${spec.heightWeight}`,
      points: [
        { label: 'Chest', value: fmtLen(chest, unit) },
        { label: 'Length', value: fmtLen(length, unit) },
        { label: 'Shoulder', value: fmtLen(shoulder, unit) },
        { label: isShortSleeve ? 'Sleeve (Short)' : 'Sleeve', value: fmtLen(sleeve, unit) },
      ],
    };
  }

  // 9. Headwear (Fitteds, Fedoras, Buckets, Truckers, Bandanas, Durags)
  if (item.category === 'headwear' || item.slot === 'hat') {
    const spec = HAT_SPECS[size] ?? HAT_SPECS[size.toUpperCase()] ?? HAT_SPECS.OS;
    const isBrimmed = nameLower.includes('fedora') || nameLower.includes('cap') || nameLower.includes('fitted') || nameLower.includes('trucker') || nameLower.includes('bucket');
    return {
      sizeLabel: size,
      fitTag: spec.fit,
      points: [
        {
          label: 'Crown',
          value: unit === 'cm' ? `${spec.cm} cm` : `${spec.crownIn}"`,
        },
        ...(isBrimmed
          ? [{ label: 'Brim', value: fmtLen(nameLower.includes('bucket') ? 2.2 : 2.75, unit) }]
          : [{ label: 'Wrap Fit', value: 'Universal Stretch' }]),
        { label: 'Depth', value: fmtLen(4.5, unit) },
      ],
    };
  }

  // 10. Eyewear / Shades
  if (item.category === 'shades' || item.slot === 'eyewear') {
    const isShield = nameLower.includes('shield') || nameLower.includes('wrap');
    return {
      sizeLabel: size,
      fitTag: 'Universal bridge · Medium–Wide face fit',
      unitAgnostic: true,
      points: [
        { label: 'Lens Width', value: isShield ? '62 mm' : '54 mm' },
        { label: 'Bridge', value: isShield ? '16 mm' : '18 mm' },
        { label: 'Temple', value: '145 mm' },
      ],
    };
  }

  // 11. Chains
  if (item.slot === 'chain' || nameLower.includes('chain') || nameLower.includes('pendant')) {
    const lenIn = Number.parseInt(size, 10) || 22;
    const dropLabel = lenIn <= 20 ? 'High collarbone' : lenIn <= 22 ? 'Mid-chest drop' : 'Lower chest statement';
    return {
      sizeLabel: `${lenIn}"`,
      fitTag: `${dropLabel} · Box clasp lock`,
      points: [
        { label: 'Length', value: fmtLen(lenIn, unit) },
        { label: 'Link Width', value: '12 mm' },
        { label: 'Drop', value: dropLabel },
      ],
    };
  }

  // 12. Watches
  if (item.slot === 'wrist' || nameLower.includes('watch')) {
    return {
      sizeLabel: size || '41mm',
      fitTag: 'Adjustable links · Micro-clasp fit',
      unitAgnostic: true,
      points: [
        { label: 'Case', value: size || '41 mm' },
        { label: 'Lug-to-Lug', value: '48.5 mm' },
        { label: 'Wrist Fit', value: '6.2–8.2"' },
      ],
    };
  }

  // 13. Rings
  if (item.slot === 'ring' || nameLower.includes('ring')) {
    const spec = RING_SPECS[size] ?? RING_SPECS['10'];
    return {
      sizeLabel: `Ring ${size}`,
      fitTag: 'Comfort-fit inner band · True to US ring size',
      unitAgnostic: true,
      points: [
        { label: 'Inner Dia.', value: `${spec.diameterMm} mm` },
        { label: 'Circumference', value: `${spec.circMm} mm` },
        { label: 'Face Width', value: '12 mm' },
      ],
    };
  }

  // 14. Scarves & Stoles
  if (item.merchCategory === 'scarves' || nameLower.includes('scarf') || nameLower.includes('stole')) {
    return {
      sizeLabel: size,
      fitTag: 'Full-drape wrap · One size fits all',
      points: [
        { label: 'Length', value: fmtLen(72, unit) },
        { label: 'Width', value: fmtLen(12, unit) },
      ],
    };
  }

  // 15. Bags / Crossbody
  if (item.slot === 'bag' || nameLower.includes('bag')) {
    return {
      sizeLabel: size,
      fitTag: 'Fits phone, wallet & essentials',
      points: [
        { label: 'Width', value: fmtLen(9.5, unit) },
        { label: 'Height', value: fmtLen(6.5, unit) },
        { label: 'Depth', value: fmtLen(2.8, unit) },
      ],
    };
  }

  // Default universal spec
  return {
    sizeLabel: size,
    fitTag: 'Standard studio fit · Verified spec',
    points: [
      { label: 'Fit', value: size === 'OS' ? 'One Size Fits Most' : size },
      { label: 'Spec', value: 'True to Size' },
    ],
  };
}
