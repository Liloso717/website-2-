export type CategoryId =
  | 'favorites'
  | 'poses'
  | 'headwear'
  | 'shades'
  | 'bling'
  | 'tops'
  | 'bottoms'
  | 'socks'
  | 'shoes'
  | 'props'
  | 'cars'
  | 'stage';

export type ModelPoseId =
  | 'default'
  | 'relaxed-stand'
  | 'bboy-cross'
  | 'hip-pop'
  | 'chain-flex'
  | 'shades-adjust'
  | 'hype-throw'
  | 'cover-three-quarter'
  | 'lookback-drip';

export type StageViewMode = 'hero' | 'spin360' | 'profile2d';

export type SuitColorwayId =
  | 'chocolate'
  | 'onyx'
  | 'maroon'
  | 'platinum'
  | 'emerald'
  | 'gold';

export type BackdropId =
  | 'studio'
  | 'chrome-grid'
  | 'magazine'
  | 'airbrush'
  | 'spotlight'
  | 'car-maybach-s680'
  | 'car-teal-supercar';

export type SlotKey =
  | 'hat'
  | 'eyewear'
  | 'face'
  | 'chain'
  | 'wrist'
  | 'ring'
  | 'shirt'
  | 'outer'
  | 'bottoms'
  | 'socks'
  | 'shoes'
  | 'belt'
  | 'bag'
  | 'wings'
  | 'tattoo-chest'
  | 'tattoo-sleeve'
  | 'tattoo-neck'
  | 'tattoo-hand'
  | 'free';

export interface AnchorPoint {
  x: number; // percentage 0..100 from stage left
  y: number; // percentage 0..100 from stage top
  scale: number;
  rotation?: number;
}

export type MerchFilterCategory =
  | 'all'
  | 'cologne'
  | 'watches'
  | 'glasses'
  | 'shoes'
  | 'socks'
  | 'underwear'
  | 'scarves'
  | 'hats'
  | 'jackets'
  | 'long-sleeve-shirts'
  | 'tee-shirts'
  | 'shorts'
  | 'pants'
  | 'tattoos'
  | 'bundles'
  | 'basketball-shoes'
  | 'music-media'
  | 'wellness';

export type WardrobeAvailability = 'in_stock' | 'pre_order' | 'sold_out';

export interface WardrobeItem {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'stage' | 'favorites' | 'poses' | 'cars'>;
  slot: SlotKey;
  merchCategory?: Exclude<MerchFilterCategory, 'all' | 'bundles'>;
  availability?: WardrobeAvailability;
  price: number;
  zLayer: 'behind' | 'front';
  /** Default coordinates for the full-body front-facing hero model */
  heroAnchor: AnchorPoint;
  /** Default coordinates when character faces front in 360° video mode */
  frontAnchor: AnchorPoint;
  /** Default coordinates for the 2D side-profile illustration */
  profileAnchor: AnchorPoint;
  /** Default rendered width as percentage of stage width */
  baseWidthPct: number;
  tagline: string;
  /** Partner brand & phygital affiliate storefront metadata */
  brand?: string;
  retailer?: string;
  affiliateUrl?: string;
  commissionPct?: number;
  fulfillmentType?: 'partner-affiliate' | 'phygital-direct';
  /** Same piece in another color: shown as one card with a color picker */
  variant?: ItemVariant;
}

export interface ItemVariant {
  /** Shared id for every color of this piece, e.g. 'tiger-jersey' */
  group: string;
  /** Name shown on the single card, e.g. '615 Tiger Jersey' */
  groupName: string;
  /** This color's name, e.g. 'Red/White/Blue' */
  label: string;
  /** Swatch colors (hex), main color first */
  colors: string[];
}

export interface EquippedItem {
  instanceId: string;
  itemId: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  scale: number;
  rotation: number;
  flipped: boolean;
  zIndex: number;
}

export interface SuitColorway {
  id: SuitColorwayId;
  name: string;
  price: number;
  swatch: string;
  swatchAccent: string;
  cssFilter: string;
}

export interface BackdropOption {
  id: BackdropId;
  name: string;
  price: number;
  previewClass: string;
  stageClass: string;
  editionLabel: string;
  isCar?: boolean;
  imageSrc?: string;
  subtitle?: string;
  mobileObjectPosition?: string;
}

export interface PresetLook {
  id: string;
  name: string;
  subtitle: string;
  colorway: SuitColorwayId;
  backdrop: BackdropId;
  itemIds: string[];
  sponsored?: boolean;
  sponsorBrand?: string;
  sponsorBadge?: string;
}
