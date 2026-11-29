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
  // STAGE 1: Placed & Processed
  {
    id: 'ord-0123',
    ticketNo: '0123',
    title: 'Rose Rimless Shield',
    subtitle: 'Y2K tinted wrap + velvet durag',
    lotCode: 'STAGE 01',
    price: 2950,
    logisticsStage: 'placed_processed',
    customerName: 'R. Sterling',
    orderDate: 'Nov 27, 2026',
    sizeSpec: 'OS · Polarized',
    shippingDestination: 'Houston, TX 77002',
    shippingCarrier: 'USPS Priority Express',
    trackingCode: 'US-903-WCB-0123',
    shippingStatus: 'Order placed · Packing',
    eta: 'Ships Tomorrow',
    stampTilt: -0.07,
    itemIds: ['tan-silk-shirt', 'rose-shield', 'velvet-durag', 'pink-flip'],
    colorwayId: 'emerald',
    backdropId: 'airbrush',
    careNote: 'Lens mist polish · hard case',
    signatureText: 'R. Sterling',
  },
  {
    id: 'ord-0119',
    ticketNo: '0119',
    title: 'Chinchilla Fur Stole',
    subtitle: 'Full-length silver-tipped wrap',
    lotCode: 'STAGE 01',
    price: 7600,
    logisticsStage: 'placed_processed',
    customerName: 'K. Vance Stylist',
    orderDate: 'Nov 27, 2026',
    sizeSpec: 'OS · Full Drape',
    shippingDestination: 'Chicago, IL 60611',
    shippingCarrier: 'FedEx 2Day Cold',
    trackingCode: 'FX-519-WCB-0119',
    shippingStatus: 'Processed · Label created',
    eta: 'Est. Nov 30',
    stampTilt: 0.06,
    itemIds: ['croc-blazer', 'fur-stole', 'rose-shield', 'monogram-bag'],
    colorwayId: 'chocolate',
    backdropId: 'airbrush',
    careNote: 'Cold vault storage · air comb',
    signatureText: 'K. Vance',
  },
  {
    id: 'ord-0112',
    ticketNo: '0112',
    title: 'Liquid Chrome Wings',
    subtitle: 'Sculpted Y2K chrome harness',
    lotCode: 'STAGE 01',
    price: 8900,
    logisticsStage: 'placed_processed',
    customerName: 'D. Mercer Studio',
    orderDate: 'Nov 27, 2026',
    sizeSpec: 'L · Custom Rig',
    shippingDestination: 'Los Angeles, CA 90028',
    shippingCarrier: 'DHL Express Air',
    trackingCode: 'DH-441-WCB-0112',
    shippingStatus: 'Processed · Final polish',
    eta: 'Ships Tonight',
    stampTilt: -0.08,
    itemIds: ['chrome-wings', 'ice-rimless', 'iced-cross'],
    colorwayId: 'onyx',
    backdropId: 'chrome-grid',
    careNote: 'Microfiber buff · zero starch',
    signatureText: 'D. Mercer',
  },

  // STAGE 2: Shipped & In Transit
  {
    id: 'ord-0127',
    ticketNo: '0127',
    title: 'Webstepper 00 Crest',
    subtitle: 'Custom Wclubbiggs chain plaque',
    lotCode: 'STAGE 02',
    price: 11200,
    logisticsStage: 'shipped_transit',
    customerName: 'Mrbiggs 717o',
    orderDate: 'Nov 25, 2026',
    sizeSpec: 'XL · Signature Run',
    shippingDestination: 'Beverly Hills, CA 90210',
    shippingCarrier: 'UPS Next Day Air',
    trackingCode: '1Z-331-WCB-0127',
    shippingStatus: 'In Transit · LAX Air Hub',
    eta: 'Arrives Tomorrow',
    stampTilt: 0.07,
    itemIds: ['croc-blazer', 'tan-silk-shirt', 'webstepper-crest', 'bling-fitted'],
    colorwayId: 'chocolate',
    backdropId: 'magazine',
    careNote: 'Anti-tarnish garment bag',
    signatureText: 'Mrbiggs 717o',
  },
  {
    id: 'ord-0108',
    ticketNo: '0108',
    title: 'VVS Dollar Spinner',
    subtitle: 'Heavy Cuban + spinning medallion',
    lotCode: 'STAGE 02',
    price: 12400,
    logisticsStage: 'shipped_transit',
    customerName: 'Biggs Vault VIP',
    orderDate: 'Nov 26, 2026',
    sizeSpec: '24" Chain · 18K',
    shippingDestination: 'Miami, FL 33131',
    shippingCarrier: 'FedEx Priority Vault',
    trackingCode: 'FX-882-WCB-0108',
    shippingStatus: 'Shipped · Memphis Sort',
    eta: 'Arrives Nov 28',
    stampTilt: -0.07,
    itemIds: ['tan-silk-shirt', 'croc-trousers', 'dollar-spinner', 'mrbiggs-bust-chain'],
    colorwayId: 'platinum',
    backdropId: 'spotlight',
    careNote: 'Ultrasonic shine · velvet pouch',
    signatureText: 'Biggs Vault',
  },
  {
    id: 'ord-0139',
    ticketNo: '0139',
    title: 'Chrome Y2K Boombox',
    subtitle: 'Twin woofer deck + chrome flip',
    lotCode: 'STAGE 02',
    price: 5400,
    logisticsStage: 'shipped_transit',
    customerName: 'T. Brooks Audio',
    orderDate: 'Nov 25, 2026',
    sizeSpec: 'Deck + Trucker Cap',
    shippingDestination: 'London, UK W1F 8HT',
    shippingCarrier: 'DHL Worldwide Express',
    trackingCode: 'DH-778-WCB-0139',
    shippingStatus: 'In Transit · Heathrow Air',
    eta: 'Arrives Nov 29',
    stampTilt: 0.06,
    itemIds: ['boombox', 'chrome-trucker', 'chrome-flip'],
    colorwayId: 'onyx',
    backdropId: 'magazine',
    careNote: 'Chrome wipe · bass check passed',
    signatureText: 'T. Brooks',
  },

  // STAGE 3: Out for Delivery & Delivered
  {
    id: 'ord-0135',
    ticketNo: '0135',
    title: 'Bankroll Cash Sack',
    subtitle: 'Mrbiggs $100 bands + VIP sash',
    lotCode: 'STAGE 03',
    price: 10000,
    logisticsStage: 'delivery_delivered',
    customerName: 'Wclub Touring',
    orderDate: 'Nov 26, 2026',
    sizeSpec: 'Stage Prop Kit',
    shippingDestination: 'Detroit, MI 48226',
    shippingCarrier: 'UPS 2nd Day Air',
    trackingCode: '1Z-209-WCB-0135',
    shippingStatus: 'Out for Delivery · Stop #3',
    eta: 'Today by 6:00 PM',
    stampTilt: -0.08,
    itemIds: ['cash-sack', 'cash-band', 'vip-sash'],
    colorwayId: 'emerald',
    backdropId: 'studio',
    careNote: 'Crisp mint bills · banded tight',
    signatureText: 'Wclub Touring',
  },
  {
    id: 'ord-0131',
    ticketNo: '0131',
    title: 'Bussdown Ice Watch',
    subtitle: 'Pavé bezel + knuckle ring set',
    lotCode: 'STAGE 03',
    price: 19800,
    logisticsStage: 'delivery_delivered',
    customerName: 'J. Morales',
    orderDate: 'Nov 20, 2026',
    sizeSpec: '41mm · Ring 10',
    shippingDestination: 'Las Vegas, NV 89109',
    shippingCarrier: 'FedEx Priority Vault',
    trackingCode: 'FX-612-WCB-0131',
    shippingStatus: 'Delivered · Vault Drop',
    eta: 'Delivered Nov 22',
    stampTilt: 0.08,
    itemIds: ['croc-blazer', 'chrono-watch', 'bussdown-watch', 'shutter-shades'],
    colorwayId: 'platinum',
    backdropId: 'chrome-grid',
    careNote: 'Serialized 1/1 · museum sealed',
    signatureText: 'J. Morales',
  },
  {
    id: 'ord-0115',
    ticketNo: '0115',
    title: 'Iced King Crown',
    subtitle: 'Velvet dome + pavé gold points',
    lotCode: 'STAGE 03',
    price: 16500,
    logisticsStage: 'delivery_delivered',
    customerName: 'TheWclub Archive',
    orderDate: 'Nov 22, 2026',
    sizeSpec: '7 5/8 · Crown Fit',
    shippingDestination: 'New York, NY 10013',
    shippingCarrier: 'UPS Next Day Air',
    trackingCode: '1Z-772-WCB-0115',
    shippingStatus: 'Delivered · White Glove',
    eta: 'Delivered Nov 24',
    stampTilt: -0.07,
    itemIds: ['croc-blazer', 'croc-trousers', 'iced-crown', 'fur-stole'],
    colorwayId: 'maroon',
    backdropId: 'spotlight',
    careNote: 'Vault crate · white glove only',
    signatureText: 'Wclub Archive',
  },
  {
    id: 'ord-0104',
    ticketNo: '0104',
    title: 'Croco Executive',
    subtitle: 'Embossed leather 2pc + amber shades',
    lotCode: 'STAGE 03',
    price: 4850,
    logisticsStage: 'delivery_delivered',
    customerName: 'Mrbiggs 717o',
    orderDate: 'Nov 24, 2026',
    sizeSpec: 'XL · Tailored Fit',
    shippingDestination: 'Atlanta, GA 30308',
    shippingCarrier: 'UPS Next Day Air',
    trackingCode: '1Z-994-WCB-0104',
    shippingStatus: 'Out for Delivery · Stop #1',
    eta: 'Today by 4:30 PM',
    stampTilt: 0.07,
    itemIds: ['croc-blazer', 'tan-silk-shirt', 'croc-trousers', 'croc-loafers', 'amber-rimless'],
    colorwayId: 'chocolate',
    backdropId: 'studio',
    careNote: 'Low steam · suede brush only',
    signatureText: 'Mrbiggs 717o',
  },
]);
