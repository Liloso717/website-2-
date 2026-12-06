import { BackdropId, SuitColorwayId } from '../types/wardrobe';

export type LogisticsStage =
  | 'placed_processed'
  | 'shipped_transit'
  | 'delivery_delivered';

export interface LogisticsStageMeta {
  id: LogisticsStage;
  stepIndex: number;
  label: string;
  shortLabel: string;
  stampText: string;
  groupOrder: number;
}

export const LOGISTICS_PIPELINE: LogisticsStageMeta[] = [
  {
    id: 'placed_processed',
    stepIndex: 0,
    label: 'Placed & Processed',
    shortLabel: 'Placed & Processed',
    stampText: 'placed & processed',
    groupOrder: 0,
  },
  {
    id: 'shipped_transit',
    stepIndex: 1,
    label: 'Shipped & In Transit',
    shortLabel: 'Shipped & Transit',
    stampText: 'shipped & in transit',
    groupOrder: 1,
  },
  {
    id: 'delivery_delivered',
    stepIndex: 2,
    label: 'Out for Delivery & Delivered',
    shortLabel: 'Out / Delivered',
    stampText: 'out & delivered',
    groupOrder: 2,
  },
];

export const LOGISTICS_STAGE_MAP: Record<LogisticsStage, LogisticsStageMeta> =
  LOGISTICS_PIPELINE.reduce(
    (acc, stage) => {
      acc[stage.id] = stage;
      return acc;
    },
    {} as Record<LogisticsStage, LogisticsStageMeta>
  );

export function normalizeLogisticsStage(raw?: string): LogisticsStage {
  if (
    raw === 'placed_processed' ||
    raw === 'shipped_transit' ||
    raw === 'delivery_delivered'
  ) {
    return raw;
  }
  if (raw === 'order_placed' || raw === 'processing' || raw === 'quality_check') {
    return 'placed_processed';
  }
  if (raw === 'in_transit') {
    return 'shipped_transit';
  }
  if (raw === 'out_for_delivery' || raw === 'delivered') {
    return 'delivery_delivered';
  }
  return 'placed_processed';
}

export function getLogisticsStageMeta(stage: LogisticsStage): LogisticsStageMeta {
  return (
    LOGISTICS_STAGE_MAP[normalizeLogisticsStage(stage)] ??
    LOGISTICS_STAGE_MAP.placed_processed
  );
}

/**
 * Groups and sorts order tickets strictly by the 3 logistics stages:
 * 1. Placed & Processed
 * 2. Shipped & In Transit
 * 3. Out for Delivery & Delivered
 */
export function sortOrdersByLogisticsStage(
  orders: RackOrderCard[]
): RackOrderCard[] {
  return [...orders].sort((a, b) => {
    const stageDiff =
      getLogisticsStageMeta(a.logisticsStage).groupOrder -
      getLogisticsStageMeta(b.logisticsStage).groupOrder;
    if (stageDiff !== 0) return stageDiff;
    return Number(b.ticketNo) - Number(a.ticketNo);
  });
}

export interface RackOrderCard {
  id: string;
  ticketNo: string;
  title: string;
  subtitle: string;
  lotCode: string;
  price: number;
  /** Current stage in the 3-stage site order logistics pipeline */
  logisticsStage: LogisticsStage;
  /** Key order & customer details */
  customerName: string;
  orderDate: string;
  sizeSpec: string;
  /** Shipping & fulfillment details */
  shippingDestination: string;
  shippingCarrier: string;
  trackingCode: string;
  shippingStatus: string;
  eta: string;
  /** Natural organic hand-stamp tilt in radians */
  stampTilt: number;
  /** Linked 3D wardrobe items when loaded into Dress Up Fit Check */
  itemIds: string[];
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  careNote: string;
  /** Optional thermal receipt number and buyer signature captured at checkout */
  receiptNo?: string;
  signatureText?: string;
  signatureDataUrl?: string;
}

export const INITIAL_RACK_ORDERS: RackOrderCard[] = sortOrdersByLogisticsStage([
  // STAGE 1: Placed & Processed (Real IRL Clothes)
  {
    id: 'ord-0123',
    ticketNo: '0123',
    title: 'Washed Stone Zip Hoodie Set',
    subtitle: '480gsm Zip Hoodie + Waffle Knit Crew',
    lotCode: 'STAGE 01',
    price: 401,
    logisticsStage: 'placed_processed',
    customerName: 'R. Sterling',
    orderDate: 'Nov 27, 2026',
    sizeSpec: 'L · 480gsm Fleece',
    shippingDestination: 'Houston, TX 77002',
    shippingCarrier: 'USPS Priority Express',
    trackingCode: 'US-903-WCB-0123',
    shippingStatus: 'Order placed · Packing',
    eta: 'Ships Tomorrow',
    stampTilt: -0.07,
    itemIds: ['irl-stone-zip-hoodie', 'irl-waffle-knit-top', 'irl-lightwash-denim'],
    colorwayId: 'platinum',
    backdropId: 'studio',
    careNote: 'Cold wash inside out · hang dry',
    signatureText: 'R. Sterling',
  },
  {
    id: 'ord-0119',
    ticketNo: '0119',
    title: 'Broadway Full Street Fit',
    subtitle: 'Zip Hoodie + Bootcut Denim + Suede Boots',
    lotCode: 'STAGE 01',
    price: 679,
    logisticsStage: 'placed_processed',
    customerName: 'K. Vance Stylist',
    orderDate: 'Nov 27, 2026',
    sizeSpec: 'L / 34x32 · Boots 11',
    shippingDestination: 'Nashville, TN 37203',
    shippingCarrier: 'FedEx 2Day Air',
    trackingCode: 'FX-519-WCB-0119',
    shippingStatus: 'Processed · Label created',
    eta: 'Est. Nov 30',
    stampTilt: 0.06,
    itemIds: [
      'irl-stone-zip-hoodie',
      'irl-waffle-knit-top',
      'irl-lightwash-denim',
      'irl-suede-boots',
      'irl-broadway-bandana',
    ],
    colorwayId: 'chocolate',
    backdropId: 'studio',
    careNote: 'Suede brush boots · flat dry knit',
    signatureText: 'K. Vance',
  },
  {
    id: 'ord-0112',
    ticketNo: '0112',
    title: 'Heavyweight Tee & Shorts',
    subtitle: '300gsm Boxy Tee + Studio Mesh Shorts',
    lotCode: 'STAGE 01',
    price: 158,
    logisticsStage: 'placed_processed',
    customerName: 'D. Mercer Studio',
    orderDate: 'Nov 27, 2026',
    sizeSpec: 'XL · Relaxed Cut',
    shippingDestination: 'Los Angeles, CA 90028',
    shippingCarrier: 'UPS Ground Select',
    trackingCode: '1Z-441-WCB-0112',
    shippingStatus: 'Processed · Steam pressed',
    eta: 'Ships Tonight',
    stampTilt: -0.08,
    itemIds: ['wcb-heavy-tee', 'wcb-mesh-shorts', 'wcb-ribbed-socks'],
    colorwayId: 'onyx',
    backdropId: 'studio',
    careNote: 'Cold gentle wash · steam pressed',
    signatureText: 'D. Mercer',
  },

  // STAGE 2: Shipped & In Transit (Real IRL Clothes)
  {
    id: 'ord-0127',
    ticketNo: '0127',
    title: 'Espresso Croc Blazer Suit',
    subtitle: 'Embossed Leather Blazer + Sand Silk Shirt',
    lotCode: 'STAGE 02',
    price: 6300,
    logisticsStage: 'shipped_transit',
    customerName: 'Mrbiggs 717o',
    orderDate: 'Nov 25, 2026',
    sizeSpec: 'XL · Tailored Fit',
    shippingDestination: 'Beverly Hills, CA 90210',
    shippingCarrier: 'UPS Next Day Air',
    trackingCode: '1Z-331-WCB-0127',
    shippingStatus: 'In Transit · LAX Air Hub',
    eta: 'Arrives Tomorrow',
    stampTilt: 0.07,
    itemIds: ['croc-blazer', 'tan-silk-shirt', 'croc-trousers', 'croc-loafers'],
    colorwayId: 'chocolate',
    backdropId: 'magazine',
    careNote: 'Breathable garment bag · low steam',
    signatureText: 'Mrbiggs 717o',
  },
  {
    id: 'ord-0108',
    ticketNo: '0108',
    title: 'Light-Wash Bootcut Denim',
    subtitle: '14oz Faded Jeans + Chestnut Leather Belt',
    lotCode: 'STAGE 02',
    price: 321,
    logisticsStage: 'shipped_transit',
    customerName: 'Biggs Vault VIP',
    orderDate: 'Nov 26, 2026',
    sizeSpec: '34x32 · Full-Grain Belt',
    shippingDestination: 'Miami, FL 33131',
    shippingCarrier: 'FedEx Priority Air',
    trackingCode: 'FX-882-WCB-0108',
    shippingStatus: 'Shipped · Memphis Sort',
    eta: 'Arrives Nov 28',
    stampTilt: -0.07,
    itemIds: ['irl-waffle-knit-top', 'irl-lightwash-denim', 'irl-leather-belt'],
    colorwayId: 'platinum',
    backdropId: 'studio',
    careNote: 'Selvedge fold · cold hang dry',
    signatureText: 'Biggs Vault',
  },
  {
    id: 'ord-0139',
    ticketNo: '0139',
    title: 'Imprint Long Sleeve & Hoops',
    subtitle: 'Heavy Knit Long Sleeve + W717 High-Tops',
    lotCode: 'STAGE 02',
    price: 405,
    logisticsStage: 'shipped_transit',
    customerName: 'T. Brooks Wardrobe',
    orderDate: 'Nov 25, 2026',
    sizeSpec: 'L · US 10.5 Court',
    shippingDestination: 'London, UK W1F 8HT',
    shippingCarrier: 'DHL Worldwide Express',
    trackingCode: 'DH-778-WCB-0139',
    shippingStatus: 'In Transit · Heathrow Air',
    eta: 'Arrives Nov 29',
    stampTilt: 0.06,
    itemIds: ['wcb-long-sleeve', 'wcb-mesh-shorts', 'wcb-hoop-shoes'],
    colorwayId: 'onyx',
    backdropId: 'magazine',
    careNote: 'Tissue-packed suede · garment poly',
    signatureText: 'T. Brooks',
  },

  // STAGE 3: Out for Delivery & Delivered (Real IRL Clothes)
  {
    id: 'ord-0135',
    ticketNo: '0135',
    title: 'Archive Leather Bomber',
    subtitle: 'Full-Grain Bomber + 300gsm Heavy Tee',
    lotCode: 'STAGE 03',
    price: 703,
    logisticsStage: 'delivery_delivered',
    customerName: 'Wclub Touring',
    orderDate: 'Nov 26, 2026',
    sizeSpec: 'XL · 1-of-50 Leather',
    shippingDestination: 'Detroit, MI 48226',
    shippingCarrier: 'UPS 2nd Day Air',
    trackingCode: '1Z-209-WCB-0135',
    shippingStatus: 'Out for Delivery · Stop #3',
    eta: 'Today by 6:00 PM',
    stampTilt: -0.08,
    itemIds: ['wcb-archive-bomber', 'wcb-heavy-tee', 'irl-lightwash-denim'],
    colorwayId: 'onyx',
    backdropId: 'studio',
    careNote: 'Cedar hanger · breathable cover',
    signatureText: 'Wclub Touring',
  },
  {
    id: 'ord-0131',
    ticketNo: '0131',
    title: 'Cashmere Scarf & Silk Set',
    subtitle: 'Espresso Cashmere Scarf + Sand Silk Shirt',
    lotCode: 'STAGE 03',
    price: 2465,
    logisticsStage: 'delivery_delivered',
    customerName: 'J. Morales',
    orderDate: 'Nov 20, 2026',
    sizeSpec: 'M · Pure Cashmere',
    shippingDestination: 'Las Vegas, NV 89109',
    shippingCarrier: 'FedEx Priority Air',
    trackingCode: 'FX-612-WCB-0131',
    shippingStatus: 'Delivered · Front Concierge',
    eta: 'Delivered Nov 22',
    stampTilt: 0.08,
    itemIds: ['wcb-cashmere-scarf', 'tan-silk-shirt', 'croc-trousers'],
    colorwayId: 'chocolate',
    backdropId: 'studio',
    careNote: 'Dry clean only · acid-free tissue',
    signatureText: 'J. Morales',
  },
  {
    id: 'ord-0115',
    ticketNo: '0115',
    title: 'Weathered Suede Work Boots',
    subtitle: 'Pull-On Suede Boots + Ribbed Crew Socks',
    lotCode: 'STAGE 03',
    price: 436,
    logisticsStage: 'delivery_delivered',
    customerName: 'TheWclub Archive',
    orderDate: 'Nov 22, 2026',
    sizeSpec: 'US 11 · Rugged Lug',
    shippingDestination: 'New York, NY 10013',
    shippingCarrier: 'UPS Next Day Air',
    trackingCode: '1Z-772-WCB-0115',
    shippingStatus: 'Delivered · Signed',
    eta: 'Delivered Nov 24',
    stampTilt: -0.07,
    itemIds: ['irl-suede-boots', 'wcb-ribbed-socks', 'irl-lightwash-denim'],
    colorwayId: 'chocolate',
    backdropId: 'studio',
    careNote: 'Cedar boot trees · cotton dust bags',
    signatureText: 'Wclub Archive',
  },
  {
    id: 'ord-0104',
    ticketNo: '0104',
    title: 'Sand Silk & Croc Loafers',
    subtitle: 'Champagne Silk Shirt + Alligator Oxfords',
    lotCode: 'STAGE 03',
    price: 3450,
    logisticsStage: 'delivery_delivered',
    customerName: 'Mrbiggs 717o',
    orderDate: 'Nov 24, 2026',
    sizeSpec: 'L · Shoes US 10.5',
    shippingDestination: 'Atlanta, GA 30308',
    shippingCarrier: 'UPS Next Day Air',
    trackingCode: '1Z-994-WCB-0104',
    shippingStatus: 'Out for Delivery · Stop #1',
    eta: 'Today by 4:30 PM',
    stampTilt: 0.07,
    itemIds: ['tan-silk-shirt', 'croc-trousers', 'croc-loafers'],
    colorwayId: 'chocolate',
    backdropId: 'studio',
    careNote: 'Low silk steam · shoe horns packed',
    signatureText: 'Mrbiggs 717o',
  },
]);
