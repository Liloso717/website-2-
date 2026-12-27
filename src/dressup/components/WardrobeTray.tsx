import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowBigUp,
  Check,
  ChevronDown,
  Flame,
  Heart,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BackdropId,
  CategoryId,
  EquippedItem,
  MerchFilterCategory,
  ModelPoseId,
  PresetLook,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import {
  BACKDROPS,
  CATEGORIES,
  getItemById,
  getItemPartnerListing,
  PRESET_LOOKS,
  WARDROBE_ITEMS,
} from '../data/wardrobe';
import { MODEL_POSES } from '../data/poses';
import { IrlModelLook } from '../data/irlModels';
import { AnimatePresence, motion } from 'motion/react';
import { DripStats, getItemDripAura } from '../utils/dripMeter';
import { useHaptics } from '../hooks/useHaptics';
import { ItemArtwork } from './ItemArtwork';
import {
  shouldSuppressPieceClick,
  startPieceDrag,
  startPresetDrag,
} from '../utils/pieceDrag';
import { collapseVariants, getVariantSiblings, hasColorOptions, swatchBackground } from '../utils/variants';
import { isOfficialMerchItem, isRealIrlProduct } from '../data/productArt';
import { getWearableMerch } from '../../room3d/biggsMerch';
import { shopProductToWardrobeItem, useShopCatalog } from '../../services/shopifyShop';
import { ColorwayPicker } from './ColorwayPicker';
import { TailorHangerIllustration } from './AtelierIllustrations';
import {
  getItemWCost,
  getItemWTier,
} from '../utils/virtualWallet';
import { shareFeatureLink } from '../../utils/shareFeature';
import type { PieceVoteTotalsMap } from '../../utils/pieceRankings';

type ClothingTypeFilter = MerchFilterCategory;

type PriceRangeFilter = 'all' | 'under-500' | '500-2k' | '2k-10k' | '10k-plus';
type SortOption = 'featured' | 'votes-desc' | 'drip-desc' | 'aura-desc' | 'price-asc' | 'price-desc';

const CLOTHING_TYPE_OPTIONS: { id: ClothingTypeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cologne', label: 'Cologne' },
  { id: 'watches', label: 'Watches' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'socks', label: 'Socks' },
  { id: 'underwear', label: 'Underwear' },
  { id: 'scarves', label: 'Scarves' },
  { id: 'hats', label: 'Hats' },
  { id: 'jackets', label: 'Jackets' },
  { id: 'long-sleeve-shirts', label: 'Long Sleeve Shirts' },
  { id: 'tee-shirts', label: 'Tee Shirts' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'pants', label: 'Pants' },
  { id: 'tattoos', label: 'Tattoos & Ink' },
  { id: 'bundles', label: 'Bundles / Outfits / Sets' },
  { id: 'basketball-shoes', label: 'Basketball Shoes' },
  { id: 'music-media', label: 'Vinyl · Tape · CD' },
  { id: 'wellness', label: 'Health & Wellness' },
];

const WS_PRICE_RANGE_OPTIONS: { id: PriceRangeFilter; label: string }[] = [
  { id: 'all', label: "Any W's" },
  { id: 'under-500', label: "Small ≤60 W's" },
  { id: '500-2k', label: "Mid 61–500 W's" },
  { id: '2k-10k', label: "High 900+ W's" },
  { id: '10k-plus', label: "Grail 5K+ W's" },
];

const USD_PRICE_RANGE_OPTIONS: { id: PriceRangeFilter; label: string }[] = [
  { id: 'all', label: 'Any $' },
  { id: 'under-500', label: '< $100' },
  { id: '500-2k', label: '$100–$500' },
  { id: '2k-10k', label: '$500–$2K' },
  { id: '10k-plus', label: '$2K+' },
];

function matchesClothingType(item: WardrobeItem, filter: ClothingTypeFilter): boolean {
  if (filter === 'all') return true;
  if (item.merchCategory) {
    if (filter === 'shoes' && item.merchCategory === 'basketball-shoes') return true;
    return item.merchCategory === filter;
  }
  const lowerName = item.name.toLowerCase();
  switch (filter) {
    case 'cologne':
      return lowerName.includes('cologne') || lowerName.includes('fragrance');
    case 'watches':
      return item.slot === 'wrist' && lowerName.includes('watch');
    case 'glasses':
      return item.category === 'shades' && item.slot === 'eyewear';
    case 'shoes':
      return item.slot === 'shoes';
    case 'basketball-shoes':
      return item.slot === 'shoes' && (lowerName.includes('basketball') || lowerName.includes('hoop'));
    case 'socks':
      return item.slot === 'socks' || lowerName.includes('sock');
    case 'underwear':
      return lowerName.includes('underwear') || lowerName.includes('brief');
    case 'scarves':
      return lowerName.includes('scarf') || lowerName.includes('stole');
    case 'hats':
      return item.slot === 'hat' || item.category === 'headwear';
    case 'jackets':
      return item.slot === 'outer' && (lowerName.includes('blazer') || lowerName.includes('jacket') || lowerName.includes('bomber') || lowerName.includes('vest') || lowerName.includes('stole'));
    case 'long-sleeve-shirts':
      return item.slot === 'shirt' && !lowerName.includes('tee');
    case 'tee-shirts':
      return item.slot === 'shirt' && lowerName.includes('tee');
    case 'shorts':
      return item.slot === 'bottoms' && lowerName.includes('short');
    case 'pants':
      return item.slot === 'bottoms' && !lowerName.includes('short') && !lowerName.includes('underwear');
    case 'tattoos':
      return item.slot.startsWith('tattoo-') || lowerName.includes('ink') || lowerName.includes('tattoo');
    case 'wellness':
      return (
        lowerName.includes('smooth') ||
        lowerName.includes('wellness') ||
        lowerName.includes('drink') ||
        lowerName.includes('supplement')
      );
    case 'bundles':
      return false;
    default:
      return true;
  }
}

function matchesPriceRange(
  value: number,
  filter: PriceRangeFilter,
  pricingMode: 'ws' | 'usd'
): boolean {
  if (pricingMode === 'usd') {
    switch (filter) {
      case 'under-500':
        return value < 100;
      case '500-2k':
        return value >= 100 && value <= 500;
      case '2k-10k':
        return value > 500 && value <= 2000;
      case '10k-plus':
        return value > 2000;
      case 'all':
      default:
        return true;
    }
  }
  switch (filter) {
    case 'under-500':
      return value <= 60;
    case '500-2k':
      return value > 60 && value <= 500;
    case '2k-10k':
      return value > 500 && value < 5000;
    case '10k-plus':
      return value >= 5000;
    case 'all':
    default:
      return true;
  }
}

/** What the shop sells for Biggs in 3D */
const SHOP_CATEGORIES: CategoryId[] = ['tops', 'bottoms', 'headwear', 'poses'];

interface WardrobeTrayProps {
  activeCategory: CategoryId;
  onSelectCategory: (cat: CategoryId) => void;
  activePoseId: ModelPoseId;
  onSelectPose: (poseId: ModelPoseId) => void;
  equippedItems: EquippedItem[];
  onEquipItem: (item: WardrobeItem) => void;
  favoriteIds: string[];
  onToggleFavorite: (itemId: string) => void;
  activeColorway: SuitColorwayId;
  onSelectColorway: (id: SuitColorwayId) => void;
  activeBackdrop: BackdropId;
  onSelectBackdrop: (id: BackdropId) => void;
  onApplyPreset: (preset: PresetLook) => void;
  onSharePiece?: (item: WardrobeItem) => void;
  dripStats?: DripStats;
  totalPrice?: number;
  onAdvertiseBrand?: () => void;
  availableWs?: number;
  avatarFitWCost?: number;
  ownedAvatarItemIds?: string[];
  pricingMode?: 'ws' | 'usd';
  activeIrlLook?: IrlModelLook | null;
  lockerItemIds?: string[];
  /** Opens the Edit Style customizer (rows of options per body slot) */
  onOpenEditStyle?: () => void;
  pieceVoteTotals?: PieceVoteTotalsMap;
  votedPieceIds?: string[];
  pendingPieceVoteId?: string | null;
  onTogglePieceVote?: (itemId: string) => void;
  /** Biggs in 3D: only the live Shopify pieces that have a 3D shape */
  shopMerchOnly?: boolean;
}

const CategoryIcon: React.FC<{ id: CategoryId; active?: boolean }> = ({ id, active }) => {
  switch (id) {
    case 'favorites':
      return (
        <Heart
          className={`w-4 h-4 sm:w-[18px] sm:h-[18px] transition-colors ${
            active ? 'fill-rose-500 text-rose-500' : 'text-rose-500/85'
          }`}
        />
      );
    case 'poses':
      return (
        <svg
          viewBox="0 0 28 28"
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="14" cy="5.5" r="2.6" fill="currentColor" stroke="none" />
          <path d="M14 9.5V17.5" />
          <path d="M7.5 11.5L11 13.5L14 11.5L17.5 13.5L21 10" />
          <path d="M14 17.5L10.5 24.5" />
          <path d="M14 17.5L17.5 24.5" />
        </svg>
      );
    case 'headwear':
      return (
        <svg viewBox="0 0 36 28" className="w-6 h-4" fill="currentColor" aria-hidden="true">
          <path d="M9 17C10 9 13 5 18 5C23 5 26 9 27 17H9Z" />
          <ellipse cx="18" cy="18.5" rx="16" ry="3.5" />
          <rect x="9.5" y="13.5" width="17" height="2.2" fill="#FFFFFF" opacity="0.7" />
        </svg>
      );
    case 'shades':
      return (
        <svg viewBox="0 0 36 20" className="w-6 h-3.5" fill="currentColor" aria-hidden="true">
          <path d="M2 5H16V11C16 14 13 16 9 16C5 16 2 14 2 10V5Z" />
          <path d="M20 5H34V10C34 14 31 16 27 16C23 16 20 14 20 11V5Z" />
          <path d="M15.5 7.5H20.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'bling':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <path d="M7 5C7 17 11 26 16 26C21 26 25 17 25 5" strokeLinecap="round" strokeDasharray="3.5 3.5" />
          <circle cx="16" cy="25.5" r="3" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tops':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M11 5L4.5 9L2.5 16L7.5 17.5L9.5 13V27H22.5V13L24.5 17.5L29.5 16L27.5 9L21 5C19.8 7.4 18 8.6 16 8.6C14 8.6 12.2 7.4 11 5Z" />
        </svg>
      );
    case 'bottoms':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M8 4H24L26 28H18.5L16.5 14.5H15.5L13.5 28H6L8 4Z" />
          <rect x="8.2" y="7.5" width="15.6" height="1.8" fill="#FFFFFF" opacity="0.55" />
        </svg>
      );
    case 'socks':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M12 4H21V16.8L25.4 20.6C27.2 22.1 27.1 25 25.1 26.5C23.5 27.7 21.3 28.2 19 27.8L13.2 26.5C11.1 26 9.8 24.1 10.1 21.9L12 15.2V4Z" />
          <rect x="12" y="7.2" width="9" height="1.8" fill="#FFFFFF" opacity="0.65" />
          <rect x="12" y="10.2" width="9" height="1.6" fill="#FFFFFF" opacity="0.45" />
        </svg>
      );
    case 'shoes':
      return (
        <svg viewBox="0 0 36 28" className="w-6 h-4" fill="currentColor" aria-hidden="true">
          <path d="M6 6H14.5L16.2 11.2C18.2 12.8 21.6 14 25.5 14.6C29.4 15.2 32 16.9 32 19.8V21.5H4V10.5C4 8 4.8 6 6 6Z" />
          <rect x="3.5" y="22.8" width="29" height="2.7" rx="1.35" />
          <path d="M15.5 11.5L18.5 10.5M17.5 13.6L20.5 12.6" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
        </svg>
      );
    case 'props':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M11 11V9C11 6.2 13.2 4 16 4C18.8 4 21 6.2 21 9V11H25C26.1 11 27 11.9 27 13V25C27 26.6 25.6 28 24 28H8C6.4 28 5 26.6 5 25V13C5 11.9 5.9 11 7 11H11ZM13.5 11H18.5V9C18.5 7.6 17.4 6.5 16 6.5C14.6 6.5 13.5 7.6 13.5 9V11Z" />
        </svg>
      );
    case 'cars':
      return (
        <svg
          viewBox="0 0 36 24"
          className="w-6 h-4"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M5 13L8.8 7.5C9.7 6.2 11.2 5.5 12.8 5.5H22.2C23.8 5.5 25.3 6.2 26.2 7.5L30 12.2L32.8 13.1C33.8 13.4 34.5 14.3 34.5 15.4V17.5C34.5 18.3 33.8 19 33 19H30.3A3.8 3.8 0 0 1 23 19H13A3.8 3.8 0 0 1 5.7 19H3C2.2 19 1.5 18.3 1.5 17.5V15.5C1.5 14.2 2.4 13.2 3.7 13L5 13ZM12.6 8C11.7 8 10.9 8.4 10.4 9.1L8.5 11.8H26.4L24.5 9.1C24 8.4 23.2 8 22.3 8H12.6ZM9.3 15.8A2.1 2.1 0 1 0 9.3 20A2.1 2.1 0 1 0 9.3 15.8ZM26.7 15.8A2.1 2.1 0 1 0 26.7 20A2.1 2.1 0 1 0 26.7 15.8Z" />
        </svg>
      );
    case 'stage':
    default:
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M16 3L18.8 11.2L27 14L18.8 16.8L16 25L13.2 16.8L5 14L13.2 11.2L16 3Z" />
          <circle cx="25" cy="24" r="3" />
        </svg>
      );
  }
};

/**
 * Crisp minimalist vector figure silhouette preview for each static Y2K pose card.
 */
const PoseSilhouettePreview: React.FC<{ poseId: ModelPoseId; active?: boolean }> = ({
  poseId,
  active,
}) => {
  const stroke = active ? '#0D2F8A' : '#1B1815';
  const accent = active ? '#34C786' : '#7C6643';

  switch (poseId) {
    case 'default':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="28" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16V37" />
          <path d="M28 19L20 26L20 39" />
          <path d="M28 19L36 26L36 39" />
          <path d="M28 37L23 58" />
          <path d="M28 37L33 58" />
        </svg>
      );
    case 'relaxed-stand':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="28" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16V37" />
          <path d="M28 19L19 25L18 39" />
          <path d="M28 19L37 25L38 39" />
          <path d="M28 37L24 58" />
          <path d="M28 37L33 58" />
        </svg>
      );
    case 'bboy-cross':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="28" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16V37" />
          <path d="M28 19L17 26L33 27" />
          <path d="M28 19L39 26L23 28" stroke={accent} />
          <path d="M28 37L20 58" />
          <path d="M28 37L36 58" />
        </svg>
      );
    case 'hip-pop':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="29" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16L29 37" />
          <path d="M28 19L15 26L24 35" />
          <path d="M28 19L41 26L33 35" />
          <path d="M29 37L22 58" />
          <path d="M29 37L36 47L33 58" />
        </svg>
      );
    case 'chain-flex':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="27" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16V37" />
          <path d="M28 19L16 26L23 35" />
          <path d="M28 19L39 25L30 23" stroke={accent} />
          <path d="M28 37L22 58" />
          <path d="M28 37L35 58" />
        </svg>
      );
    case 'shades-adjust':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="29" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16V37" />
          <path d="M28 19L16 17L24 11" stroke={accent} />
          <path d="M28 19L37 26L38 39" />
          <path d="M28 37L22 58" />
          <path d="M28 37L35 58" />
        </svg>
      );
    case 'hype-throw':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="28" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M28 16V37" />
          <path d="M28 19L15 22L12 10" stroke={accent} />
          <path d="M28 19L41 22L44 10" stroke={accent} />
          <path d="M28 37L19 58" />
          <path d="M28 37L37 58" />
        </svg>
      );
    case 'cover-three-quarter':
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="30" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M29 16L27 37" />
          <path d="M29 19L22 28L23 39" />
          <path d="M29 19L35 28L34 39" />
          <path d="M27 37L24 58" />
          <path d="M27 37L32 58" />
          <path d="M40 16A10 10 0 0 1 43 27" stroke={accent} strokeWidth="2.2" />
        </svg>
      );
    case 'lookback-drip':
    default:
      return (
        <svg viewBox="0 0 56 64" className="w-11 h-12" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="26" cy="10" r="4.5" fill={stroke} stroke="none" />
          <path d="M27 16L29 37" />
          <path d="M18 20H36" />
          <path d="M29 37L24 58" />
          <path d="M29 37L34 58" />
          <path d="M16 15A10 10 0 0 0 13 26" stroke={accent} strokeWidth="2.2" />
        </svg>
      );
  }
};

export const WardrobeTray: React.FC<WardrobeTrayProps> = ({
  activeCategory,
  onSelectCategory,
  activePoseId,
  onSelectPose,
  equippedItems,
  onEquipItem,
  favoriteIds,
  onToggleFavorite,
  activeColorway: _activeColorway,
  onSelectColorway: _onSelectColorway,
  activeBackdrop,
  onSelectBackdrop,
  onApplyPreset,
  onSharePiece,
  dripStats,
  totalPrice,
  onAdvertiseBrand: _onAdvertiseBrand,
  availableWs = 0,
  avatarFitWCost = 0,
  ownedAvatarItemIds = [],
  pricingMode = 'ws',
  activeIrlLook = null,
  lockerItemIds = [],
  onOpenEditStyle,
  pieceVoteTotals = {},
  votedPieceIds = [],
  pendingPieceVoteId = null,
  onTogglePieceVote,
  shopMerchOnly: wantsShopMerch = false,
}) => {
  const isUsdMode = pricingMode === 'usd';
  const priceRangeOptions = isUsdMode ? USD_PRICE_RANGE_OPTIONS : WS_PRICE_RANGE_OPTIONS;
  const haptics = useHaptics();
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const [showPresets, setShowPresets] = useState(false);
  const [colorPickerItem, setColorPickerItem] = useState<WardrobeItem | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [clothingTypeFilter, setClothingTypeFilter] =
    useState<ClothingTypeFilter>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [priceFilter, setPriceFilter] = useState<PriceRangeFilter>('all');
  const [minDripFilter, setMinDripFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Always scroll back to top when switching categories so newly selected pieces appear immediately
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [activeCategory]);

  const { products: shopProducts } = useShopCatalog();
  const shopMerch = useMemo(
    () =>
      shopProducts
        .filter((p) => getWearableMerch(p) !== null)
        .map((p) => {
          const item = getItemById(p.itemId) ?? shopProductToWardrobeItem(p);
          // The bandana is worn as a headband in 3D
          return getWearableMerch(p)?.part === 'head' ? { ...item, category: 'headwear' as const, slot: 'hat' as const } : item;
        }),
    [shopProducts]
  );
  // If the shop can't be reached, the usual closet is better than an empty one
  const shopMerchOnly = wantsShopMerch && shopMerch.length > 0;
  useEffect(() => {
    if (shopMerchOnly && !SHOP_CATEGORIES.includes(activeCategory)) onSelectCategory('tops');
  }, [shopMerchOnly, activeCategory, onSelectCategory]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const votedPieceSet = useMemo(() => new Set(votedPieceIds), [votedPieceIds]);
  const lockerSet = useMemo(() => new Set(lockerItemIds), [lockerItemIds]);
  const ownedSet = useMemo(
    () => new Set(ownedAvatarItemIds),
    [ownedAvatarItemIds]
  );
  const categoryLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of CATEGORIES) {
      map[c.id] = c.label.toLowerCase();
    }
    return map;
  }, []);

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    for (const item of WARDROBE_ITEMS) {
      set.add(getItemPartnerListing(item).brand);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, []);

  const activeFilterCount =
    (clothingTypeFilter !== 'all' ? 1 : 0) +
    (brandFilter !== 'all' ? 1 : 0) +
    (priceFilter !== 'all' ? 1 : 0) +
    (minDripFilter > 0 ? 1 : 0) +
    (sortBy !== 'featured' ? 1 : 0);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;
  const hasActiveClothingFilters = activeFilterCount > 0;
  const isCatalogFilteredView = isSearching || hasActiveClothingFilters;

  const resetAllFilters = () => {
    setClothingTypeFilter('all');
    setBrandFilter('all');
    setPriceFilter('all');
    setMinDripFilter(0);
    setSortBy('featured');
    setSearchQuery('');
  };

  const itemsInCategory = useMemo(() => {
    let list: WardrobeItem[];

    if (isCatalogFilteredView) {
      list =
        activeCategory === 'favorites' && !isSearching
          ? WARDROBE_ITEMS.filter((item) => favoriteSet.has(item.id))
          : [...WARDROBE_ITEMS];
    } else if (activeCategory === 'favorites') {
      list = WARDROBE_ITEMS.filter((item) => favoriteSet.has(item.id));
    } else {
      list = WARDROBE_ITEMS.filter((item) => item.category === activeCategory);
    }

    if (shopMerchOnly) {
      list = isCatalogFilteredView ? [...shopMerch] : shopMerch.filter((item) => item.category === activeCategory);
    }

    // IRL model: only real products (official Printful merch + Some Smooth)
    if (isUsdMode) {
      list = list.filter((item) => isRealIrlProduct(item.id));
    }

    if (isSearching) {
      list = list.filter((item) => {
        const catLabel = categoryLabelMap[item.category] ?? '';
        const partner = getItemPartnerListing(item);
        return (
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery) ||
          catLabel.includes(normalizedQuery) ||
          item.slot.toLowerCase().includes(normalizedQuery) ||
          item.tagline.toLowerCase().includes(normalizedQuery) ||
          partner.brand.toLowerCase().includes(normalizedQuery) ||
          partner.retailer.toLowerCase().includes(normalizedQuery)
        );
      });
    }

    if (clothingTypeFilter !== 'all') {
      list = list.filter((item) => matchesClothingType(item, clothingTypeFilter));
    }
    if (brandFilter !== 'all') {
      list = list.filter(
        (item) => getItemPartnerListing(item).brand === brandFilter
      );
    }
    if (priceFilter !== 'all') {
      list = list.filter((item) =>
        matchesPriceRange(
          isUsdMode ? item.price : getItemWCost(item),
          priceFilter,
          pricingMode
        )
      );
    }
    if (minDripFilter > 0) {
      list = list.filter((item) => {
        const { dripScore, auraScore } = getItemDripAura(item);
        return Math.max(dripScore, auraScore) >= minDripFilter;
      });
    }

    if (sortBy !== 'featured') {
      list = [...list].sort((a, b) => {
        if (sortBy === 'votes-desc') {
          const diff = (pieceVoteTotals[b.id] ?? 0) - (pieceVoteTotals[a.id] ?? 0);
          if (diff !== 0) return diff;
          return getItemDripAura(b).dripScore - getItemDripAura(a).dripScore;
        }
        if (sortBy === 'price-asc') {
          return isUsdMode
            ? a.price - b.price
            : getItemWCost(a) - getItemWCost(b);
        }
        if (sortBy === 'price-desc') {
          return isUsdMode
            ? b.price - a.price
            : getItemWCost(b) - getItemWCost(a);
        }
        const aStats = getItemDripAura(a);
        const bStats = getItemDripAura(b);
        if (sortBy === 'drip-desc') return bStats.dripScore - aStats.dripScore;
        return bStats.auraScore - aStats.auraScore;
      });
    } else if (isUsdMode) {
      const lookOrder = new Map<string, number>();
      if (activeIrlLook) {
        activeIrlLook.hotspots.forEach((h, idx) => lookOrder.set(h.itemId, idx));
      }
      list = [...list].sort((a, b) => {
        const aLook = lookOrder.has(a.id) ? lookOrder.get(a.id)! : 999;
        const bLook = lookOrder.has(b.id) ? lookOrder.get(b.id)! : 999;
        if (aLook !== bLook) return aLook - bLook;
        const aIsIrl = a.id.startsWith('irl-') ? 0 : 1;
        const bIsIrl = b.id.startsWith('irl-') ? 0 : 1;
        return aIsIrl - bIsIrl;
      });
    }

    // Official Printful merch first, everything else below (stable order)
    if (sortBy === 'featured') {
      list = [
        ...list.filter((item) => isOfficialMerchItem(item.id)),
        ...list.filter((item) => !isOfficialMerchItem(item.id)),
      ];
    }

    return collapseVariants(list, equippedItems);
  }, [
    equippedItems,
    isCatalogFilteredView,
    isSearching,
    normalizedQuery,
    activeCategory,
    favoriteSet,
    categoryLabelMap,
    clothingTypeFilter,
    brandFilter,
    priceFilter,
    minDripFilter,
    sortBy,
    isUsdMode,
    pricingMode,
    activeIrlLook,
    pieceVoteTotals,
    shopMerchOnly,
    shopMerch,
  ]);

  const activeIrlLookItems = useMemo(() => {
    if (!isUsdMode || !activeIrlLook) return [];
    const items = activeIrlLook.hotspots
      .map((h) => getItemById(h.itemId))
      .filter((x): x is WardrobeItem => Boolean(x));
    if (!items.some((i) => i.id === 'wcb-some-smooth')) {
      const someSmooth = getItemById('wcb-some-smooth');
      if (someSmooth) items.push(someSmooth);
    }
    return items;
  }, [isUsdMode, activeIrlLook]);

  const activeIrlLookIdSet = useMemo(
    () => new Set(activeIrlLookItems.map((i) => i.id)),
    [activeIrlLookItems]
  );

  const activeCategoryLabel =
    CATEGORIES.find((c) => c.id === activeCategory)?.label ?? 'Wardrobe';

  const countEquipped = (itemId: string) =>
    equippedItems.filter((eq) => eq.itemId === itemId).length;

  const handleTrayButtonCapture = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    // Equip item cards handle their own distinct Equip light-pulse via onEquipItem
    if (target.closest('[data-haptic-equip="true"]')) return;
    if (target.closest('button, [role="button"]')) {
      haptics.triggerTap();
    }
  };

  return (
    <section
      aria-label="Fits & Pieces Sidebar"
      onClickCapture={handleTrayButtonCapture}
      className="w-full h-full min-h-0 overflow-hidden sims4-panel rounded-2xl sm:rounded-3xl flex flex-col"
    >
      {/* Docked Sidebar Header */}
      <div className="px-2 sm:px-3 pt-2 sm:pt-2.5 pb-1.5 shrink-0">
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <h2 className="font-display text-[13px] sm:text-base md:text-lg tracking-tight text-[#1B1815] truncate">
              <span className="sm:hidden font-extrabold">Closet</span>
              <span className="hidden sm:inline">
                <span className="font-extrabold">Fits &amp; Pieces</span>
              </span>
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowMobileSearch((prev) => !prev);
                setShowPresets(false);
              }}
              aria-label="Toggle wardrobe search"
              aria-expanded={showMobileSearch || isSearching}
              className={`md:hidden sims4-btn w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                showMobileSearch || isSearching ? 'sims4-active-cyan text-[#0D2F8A]' : ''
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowFilters((prev) => !prev);
                setShowPresets(false);
              }}
              aria-label="Toggle clothing filters"
              aria-expanded={showFilters}
              className={`md:hidden relative sims4-btn w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                showFilters || hasActiveClothingFilters ? 'sims4-active-cyan text-[#0D2F8A]' : ''
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-[#0D2F8A] text-[#8CF7BE] text-[10px] font-mono-tabular font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPresets((prev) => !prev);
                setShowFilters(false);
              }}
              className={`sims4-btn w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 rounded-full flex items-center justify-center shrink-0 transition-transform cursor-pointer ${
                showPresets ? 'sims4-active-cyan text-[#0D2F8A]' : ''
              }`}
              title="Starter outfits"
              aria-label="Toggle starter outfits"
              aria-expanded={showPresets}
            >
              <ChevronDown
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-200 ${
                  showPresets ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Search Input + Clothing Filters Toggle Button (Always visible on md+ desktop; toggled on mobile) */}
        <div
          className={`${
            showMobileSearch || isSearching ? 'flex' : 'hidden md:flex'
          } items-center gap-1.5 mb-1.5 sm:mb-2`}
        >
          <div className="relative flex-1 min-w-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#7C6643]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pieces, brands..."
              aria-label="Search wardrobe pieces by name, brand, or category"
              className="w-full h-8 sm:h-9 pl-8 pr-7 rounded-xl bg-[#FFFDF7] border border-[#1E1B18]/25 text-[13px] sm:text-[13px] font-medium text-[#1B1815] placeholder:text-[#8A7B64] shadow-[inset_0_1px_2px_rgba(30,27,24,0.06)] focus:outline-none focus:ring-2 focus:ring-[#0D2F8A] transition-all"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#E7DEC8] hover:bg-[#D9CCB0] text-[#1B1815] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            aria-expanded={showFilters}
            aria-label="Toggle clothing filters"
            title="Filter by clothing type, brand, price, drip & aura"
            className={`hidden md:inline-flex relative h-8 sm:h-9 px-2.5 rounded-xl items-center gap-1.5 text-[13px] font-bold shrink-0 transition-all cursor-pointer ${
              showFilters || hasActiveClothingFilters
                ? 'sims4-active-cyan text-[#0D2F8A]'
                : 'sims4-btn text-[#1B1815]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#0D2F8A] text-[#8CF7BE] text-[10.5px] font-mono-tabular font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {onOpenEditStyle && (
          <button
            type="button"
            onClick={onOpenEditStyle}
            className="w-full mb-1.5 h-9 rounded-xl border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] bg-[repeating-linear-gradient(135deg,#3FCF8E_0_6px,#34C786_6px_12px)] text-[13px] sm:text-[14px] font-extrabold text-[#1B1815] inline-flex items-center justify-center gap-1.5 cursor-pointer active:translate-x-px active:translate-y-0.5 active:shadow-[1px_1px_0_#1E1B18]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Edit Style
          </button>
        )}

        {/* 12 Rounded Category Icon Buttons (4x3 touch-friendly on mobile right panel, 6x2 on sm+) */}
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1">
          {CATEGORIES.filter((cat) => !shopMerchOnly || SHOP_CATEGORIES.includes(cat.id)).map((cat) => {
            const isActive = !isCatalogFilteredView && cat.id === activeCategory;
            const isFavTab = cat.id === 'favorites';
            const isPoseTab = cat.id === 'poses';
            const isCarsTab = cat.id === 'cars';
            const hasActiveCar = BACKDROPS.some(
              (bp) => bp.isCar && bp.id === activeBackdrop
            );
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  if (isCatalogFilteredView) resetAllFilters();
                  setShowPresets(false);
                  setShowFilters(false);
                  setShowMobileSearch(false);
                  onSelectCategory(cat.id);
                  if (scrollAreaRef.current) {
                    scrollAreaRef.current.scrollTop = 0;
                  }
                }}
                title={
                  isFavTab && favoriteIds.length > 0
                    ? `${cat.label} (${favoriteIds.length})`
                    : cat.label
                }
                aria-label={
                  isFavTab && favoriteIds.length > 0
                    ? `${cat.label}, ${favoriteIds.length} saved`
                    : cat.label
                }
                aria-pressed={isActive}
                className={`relative h-8 sm:h-9 md:h-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  isActive
                    ? 'sims4-active-cyan text-[#0D2F8A]'
                    : 'sims4-btn text-[#4B4135] hover:text-[#1B1815]'
                }`}
              >
                <CategoryIcon id={cat.id} active={isActive} />
                {isFavTab && favoriteIds.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-[#FF6B57] text-white text-[10px] font-mono-tabular font-bold flex items-center justify-center shadow-xs">
                    {favoriteIds.length}
                  </span>
                )}
                {isPoseTab && activePoseId !== 'default' && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#34C786] ring-2 ring-[#FFFDF7]"
                  />
                )}
                {isCarsTab && hasActiveCar && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#34C786] ring-2 ring-[#FFFDF7]"
                  />
                )}
              </button>
            );
          })}
        </div>

      </div>

      {/* Independent Full-Height Scrollable Sidebar Region (Model stays locked on left) */}
      <div
        ref={scrollAreaRef}
        className="px-1.5 sm:px-3 pb-3 pt-1 flex-1 min-h-0 overflow-y-auto overscroll-y-contain sims4-scroll"
      >
        {/* Collapsible Starter Fits Quick Drawer */}
        <AnimatePresence initial={false}>
          {showPresets && (
            <motion.div
              key="presets-drawer"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="mb-2.5 p-1.5 sm:p-2 rounded-2xl bg-white/80 border border-white grid grid-cols-1 sm:grid-cols-2 gap-1.5"
            >
              {PRESET_LOOKS.map((preset) => (
                <div
                  key={preset.id}
                  onPointerDown={(e) => startPresetDrag(e, preset.id, preset.name)}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  className="sims4-btn px-2.5 py-2 rounded-xl text-left flex flex-col justify-between gap-1 cursor-grab active:cursor-grabbing"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (shouldSuppressPieceClick()) return;
                      onApplyPreset(preset);
                      setShowPresets(false);
                    }}
                    className="text-left cursor-grab active:cursor-grabbing w-full"
                  >
                    {preset.sponsored && (
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#0D2F8A] truncate">
                        Sponsored
                      </div>
                    )}
                    <div className="text-xs font-bold text-[#0F172A] truncate">
                      {preset.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {preset.subtitle}
                    </div>
                  </button>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        void shareFeatureLink({
                          feature: 'sponsored-outfit',
                          id: preset.id,
                          title: `${preset.name} · Thewclubbiggs® Fitcheck`,
                          text: `Check out the ${preset.name} outfit in Thewclubbiggs® Fitcheck!`,
                        });
                      }}
                      className="text-[11px] font-bold text-[#0D2F8A] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Share2 className="w-2.5 h-2.5" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsible Clothing, Brand, Price, Drip & Aura Filter Panel */}
        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div
              key="filters-drawer"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="mb-2.5 p-2.5 rounded-2xl bg-[#FFFDF7] border border-[#1E1B18]/20 space-y-2 shadow-[0_4px_14px_rgba(30,27,24,0.06)]"
            >
            {/* Filter by Category (15 Merch Categories) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#6D5F4D]">
                  Filter by Category ({CLOTHING_TYPE_OPTIONS.length - 1})
                </span>
                {hasActiveClothingFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-[12px] font-bold text-[#0D2F8A] hover:underline cursor-pointer"
                  >
                    Reset all
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 pb-0.5">
                {CLOTHING_TYPE_OPTIONS.map((opt) => {
                  const active = clothingTypeFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setClothingTypeFilter(opt.id)}
                      className={`px-2 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0D2F8A] text-[#8CF7BE]'
                          : 'bg-[#F4EEE0] text-[#4B4135] hover:bg-[#E7DEC8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Advanced Brand, Sort, Price & Drip/Aura Filters */}
            <div className="grid grid-cols-2 gap-1.5">
                  <label className="block">
                    <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#6D5F4D] mb-0.5">
                      Brand
                    </span>
                    <select
                      value={brandFilter}
                      onChange={(e) => setBrandFilter(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg bg-[#FAF3E1] border border-[#1E1B18]/20 text-[13px] font-semibold text-[#1B1815] focus:outline-none focus:ring-2 focus:ring-[#0D2F8A]"
                    >
                      <option value="all">All Brands ({availableBrands.length})</option>
                      {availableBrands.map((brand) => (
                        <option key={brand} value={brand}>
                          {brand}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#6D5F4D] mb-0.5">
                      Sort By
                    </span>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="w-full h-8 px-2 rounded-lg bg-[#FAF3E1] border border-[#1E1B18]/20 text-[13px] font-semibold text-[#1B1815] focus:outline-none focus:ring-2 focus:ring-[#0D2F8A]"
                    >
                      <option value="featured">Featured</option>
                      <option value="votes-desc">Most Upvoted</option>
                      <option value="drip-desc">Highest Drip Score</option>
                      <option value="aura-desc">Highest Aura</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </select>
                  </label>
                </div>

                {/* Price Tier & Min Drip/Aura Row */}
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    {priceRangeOptions.map((opt) => {
                      const active = priceFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPriceFilter(opt.id)}
                          className={`px-2 py-1 rounded-lg text-[12px] font-mono-tabular font-bold whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#34C786] text-[#061D5C] border border-[#0D2F8A]'
                              : 'bg-[#F4EEE0] text-[#4B4135] hover:bg-[#E7DEC8]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setMinDripFilter((prev) => (prev === 0 ? 80 : prev === 80 ? 90 : 0))
                    }
                    className={`px-2 py-1 rounded-lg text-[12px] font-mono-tabular font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      minDripFilter > 0
                        ? 'bg-[#FFD23F] text-[#1B1815] border border-[#1E1B18]'
                        : 'bg-[#F4EEE0] text-[#4B4135] hover:bg-[#E7DEC8]'
                    }`}
                  >
                    {minDripFilter > 0 ? `Drip/Aura ${minDripFilter}+` : 'Any Aura'}
                  </button>
                </div>
          </motion.div>
        )}
        </AnimatePresence>

        {/* Pose Library Tab OR Stage Customizer OR Partner Brand Item Grid */}
        {!isCatalogFilteredView && activeCategory === 'poses' ? (
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
              <div>
                <h3 className="text-xs font-extrabold text-[#1B1815] tracking-tight">
                  Pose Library
                </h3>
                <p className="text-[12px] text-[#6D5F4D]">
                  Y2K editorial poses · keeps your outfit
                </p>
              </div>
              {activePoseId !== 'default' && (
                <button
                  type="button"
                  onClick={() => onSelectPose('default')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFDF7] border border-[#1E1B18]/25 text-[12px] font-bold text-[#0D2F8A] hover:bg-white cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 pb-1">
              {MODEL_POSES.map((pose) => {
                const isSelected = pose.id === activePoseId;
                return (
                  <button
                    key={pose.id}
                    type="button"
                    onClick={() => onSelectPose(pose.id)}
                    aria-pressed={isSelected}
                    className={`group relative flex flex-col items-center justify-between p-2 sm:p-2.5 rounded-2xl text-center transition-all duration-150 cursor-pointer ${
                      isSelected ? 'sims4-active-cyan' : 'sims4-btn'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#0D2F8A] text-[#8CF7BE] flex items-center justify-center shadow-xs">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}

                    <span className="self-start text-[11px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                      {pose.eraTag}
                    </span>

                    <div className="my-1 flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
                      <PoseSilhouettePreview poseId={pose.id} active={isSelected} />
                    </div>

                    <div className="w-full">
                      <div className="text-[13px] font-extrabold text-[#0F172A] truncate leading-tight">
                        {pose.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {pose.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : !isCatalogFilteredView && activeCategory === 'cars' ? (
          <div className="space-y-2.5 pb-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div>
                <h3 className="text-xs font-extrabold text-[#0F172A]">
                  Cars Collection
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pick a car to park behind your dress-up model
                </p>
              </div>
              {BACKDROPS.some((b) => b.isCar && b.id === activeBackdrop) && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.triggerTap();
                    onSelectBackdrop('studio');
                  }}
                  className="h-7 px-2.5 rounded-full sims4-btn text-[11px] font-bold text-[#0D2F8A] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Remove Car
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {BACKDROPS.filter((bp) => bp.isCar).map((car) => {
                const isSelected = car.id === activeBackdrop;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => {
                      haptics.triggerEquip();
                      onSelectBackdrop(isSelected ? 'studio' : car.id);
                    }}
                    aria-pressed={isSelected}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl text-left transition-all cursor-pointer ${
                      isSelected ? 'sims4-active-cyan' : 'sims4-btn'
                    }`}
                  >
                    <div className="relative w-full aspect-[16/9] bg-white overflow-hidden border-b border-slate-200/80">
                      {car.imageSrc && (
                        <img
                          src={car.imageSrc}
                          alt={car.name}
                          draggable={false}
                          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                      {isSelected ? (
                        <span className="absolute top-2 right-2 h-6 px-2 rounded-full bg-[#0D2F8A] text-[#8CF7BE] text-[10.5px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1 shadow-sm">
                          <Check className="w-3 h-3 stroke-[3]" />
                          In Background
                        </span>
                      ) : (
                        <span className="absolute top-2 right-2 h-5 px-2 rounded-full bg-white/90 text-[#1B1815] text-[10px] font-bold uppercase tracking-wider border border-[#1E1B18]/15">
                          +650 Aura
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-extrabold text-[#0F172A] truncate leading-tight">
                          {car.name}
                        </div>
                        {car.subtitle && (
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {car.subtitle}
                          </div>
                        )}
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-extrabold px-2 py-0.5 rounded-lg ${
                          isSelected
                            ? 'bg-[#0D2F8A] text-[#8CF7BE]'
                            : 'bg-[#F3EDE0] text-[#4B4135]'
                        }`}
                      >
                        {isSelected ? 'Active' : 'Park'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : !isCatalogFilteredView && activeCategory === 'stage' ? (
          <div className="space-y-3 pb-1">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#0F172A]">Studio Backdrop</h3>
                <span className="text-[13px] text-slate-500">Scene lighting</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {BACKDROPS.filter((bp) => !bp.isCar).map((bp) => {
                  const active = bp.id === activeBackdrop;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => onSelectBackdrop(bp.id)}
                      className={`flex items-center gap-2 sm:gap-2.5 p-2 sm:p-2.5 min-h-[46px] sm:min-h-[50px] rounded-2xl text-left transition-all cursor-pointer ${
                        active ? 'sims4-active-cyan' : 'sims4-btn'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl shrink-0 border border-slate-300/70 ${bp.previewClass}`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {bp.name}
                        </div>
                        <div className="text-[13px] text-slate-500 truncate">
                          {bp.editionLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#0F172A]">Cars Collection</h3>
                <button
                  type="button"
                  onClick={() => onSelectCategory('cars')}
                  className="text-[12px] font-bold text-[#0D2F8A] hover:underline cursor-pointer"
                >
                  Open Garage
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {BACKDROPS.filter((bp) => bp.isCar).map((car) => {
                  const active = car.id === activeBackdrop;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => onSelectBackdrop(active ? 'studio' : car.id)}
                      className={`flex items-center gap-2 p-2 min-h-[48px] rounded-2xl text-left transition-all cursor-pointer ${
                        active ? 'sims4-active-cyan' : 'sims4-btn'
                      }`}
                    >
                      {car.imageSrc && (
                        <img
                          src={car.imageSrc}
                          alt={car.name}
                          className="w-11 h-7 rounded-lg object-cover shrink-0 border border-slate-300/70 bg-white"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {car.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {active ? 'In Background' : 'Park behind model'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Modern Sims 4 Frosted White Partner-Brand Item Grid */
          <div>
            {isCatalogFilteredView && clothingTypeFilter !== 'bundles' && (
              <div className="flex items-center justify-between mb-1.5 px-0.5 text-[13px] font-semibold text-slate-500">
                <span>
                  {itemsInCategory.length}{' '}
                  {itemsInCategory.length === 1 ? 'piece' : 'pieces'} matched
                </span>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[#0D2F8A] font-bold hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}

            {/* IRL Model Real Clothes Strip when IRL Model mode is active */}
            {!isCatalogFilteredView &&
              isUsdMode &&
              activeIrlLook &&
              activeIrlLookItems.length > 0 && (
                <div className="mb-2.5 p-2 rounded-2xl bg-[#FFFDF7] border border-[#1E1B18]/18 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <img
                        src={activeIrlLook.photoSrc}
                        alt={activeIrlLook.title}
                        referrerPolicy="no-referrer"
                        style={{
                          objectPosition: activeIrlLook.objectPosition ?? 'center 22%',
                        }}
                        className="w-6 h-8 rounded object-cover border border-[#1E1B18]/15 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-extrabold text-[#111111] truncate leading-tight">
                          Real Clothes · {activeIrlLook.title}
                        </div>
                        <div className="text-[11px] text-[#6D5F4D] truncate leading-tight">
                          {activeIrlLookItems.length} IRL pieces worn by model
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono-tabular font-extrabold text-[#E85A1B] shrink-0">
                      $
                      {activeIrlLookItems
                        .reduce((s, i) => s + i.price, 0)
                        .toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-1.5">
                    {activeIrlLookItems.map((irlItem) => {
                      const isSomeSmooth = irlItem.id === 'wcb-some-smooth';
                      const isInBag =
                        isSomeSmooth &&
                        (lockerSet.has(irlItem.id) || countEquipped(irlItem.id) > 0);
                      const irlVotes = pieceVoteTotals[irlItem.id] ?? 0;
                      const isIrlUpvoted = votedPieceSet.has(irlItem.id);
                      const isIrlPending = pendingPieceVoteId === irlItem.id;
                      return (
                        <div
                          key={irlItem.id}
                          role="button"
                          tabIndex={0}
                          onPointerDown={(e) =>
                            startPieceDrag(e, irlItem.id, {
                              sidebarPull: false,
                              label: irlItem.name,
                            })
                          }
                          onContextMenu={(e) => e.preventDefault()}
                          onClick={() => {
                            if (shouldSuppressPieceClick()) return;
                            onEquipItem(irlItem);
                          }}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onEquipItem(irlItem);
                            }
                          }}
                          style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                          className={`relative w-full p-1.5 rounded-xl border text-left transition-colors cursor-grab active:cursor-grabbing ${
                            isInBag
                              ? 'bg-[#E6FFF1] hover:bg-[#D5FCE6] border-[#0D7A5F]/45'
                              : 'bg-[#FAF3E1]/75 hover:bg-white border-[#1E1B18]/15'
                          }`}
                        >
                          {onTogglePieceVote && (
                            <button
                              type="button"
                              disabled={isIrlPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePieceVote(irlItem.id);
                              }}
                              onPointerDown={(e) => e.stopPropagation()}
                              aria-label={
                                isIrlUpvoted
                                  ? `Remove upvote for ${irlItem.name} (${irlVotes})`
                                  : `Upvote ${irlItem.name} (${irlVotes})`
                              }
                              aria-pressed={isIrlUpvoted}
                              title={isIrlUpvoted ? 'Upvoted — tap to undo' : 'Upvote piece'}
                              className={`absolute top-1 right-1 z-10 h-5 px-1 rounded-full inline-flex items-center gap-0.5 text-[10px] font-mono-tabular font-black border transition-all cursor-pointer ${
                                isIrlUpvoted
                                  ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18] shadow-[1px_1px_0_#1E1B18]'
                                  : 'bg-white/90 text-[#4B4135] border-[#1E1B18]/20 hover:bg-[#FFD23F]/40 hover:text-[#1B1815]'
                              }`}
                            >
                              <ArrowBigUp
                                className={`w-3 h-3 ${isIrlUpvoted ? 'fill-[#1B1815]' : ''}`}
                              />
                              {irlVotes > 0 && <span>{irlVotes}</span>}
                            </button>
                          )}
                          <div data-drag-art className="h-11 w-full flex items-center justify-center mb-1">
                            <ItemArtwork
                              itemId={irlItem.id}
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                          <div className="text-[11px] font-bold text-[#1B1815] truncate leading-tight">
                            {irlItem.name}
                          </div>
                          <div
                            className={`text-[11px] font-mono-tabular font-extrabold ${
                              isInBag ? 'text-[#0B6E4F]' : 'text-[#111111]'
                            }`}
                          >
                            {isSomeSmooth
                              ? isInBag
                                ? `In Bag · $${irlItem.price}`
                                : `+ Bag · $${irlItem.price}`
                              : `$${irlItem.price.toLocaleString()} IRL`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            {!isCatalogFilteredView && (
              <div className="flex items-center justify-between gap-1 mb-1.5 px-0.5">
                <span className="text-[12px] sm:text-[13px] font-extrabold text-[#1B1815] tracking-tight truncate">
                  {isUsdMode ? `${activeCategoryLabel} · IRL` : activeCategoryLabel}
                  <span className="ml-1 font-mono-tabular font-semibold text-[#6D5F4D]">
                    ({itemsInCategory.length})
                  </span>
                </span>
                <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#6D5F4D] whitespace-nowrap shrink-0">
                  {isUsdMode ? 'Drag or tap' : 'Tap to wear'}
                </span>
              </div>
            )}

            {clothingTypeFilter === 'bundles' ? (
              <div className="space-y-2 pb-2">
                <div className="flex items-center justify-between px-0.5 text-[12px] sm:text-[13px] font-semibold text-slate-600">
                  <span>Outfits / Sets ({PRESET_LOOKS.length})</span>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-[#0D2F8A] font-bold hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 sm:gap-2">
                  {PRESET_LOOKS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onPointerDown={(e) => startPresetDrag(e, preset.id, preset.name)}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={() => {
                        if (shouldSuppressPieceClick()) return;
                        onApplyPreset(preset);
                        setShowFilters(false);
                      }}
                      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                      className="sims4-btn px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-2xl text-left cursor-grab active:cursor-grabbing flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#1B1815] truncate">
                          {preset.name}
                        </div>
                        <div className="text-[11px] sm:text-[12px] text-[#5E5242] truncate">
                          {preset.subtitle} · {preset.itemIds.length} pcs
                        </div>
                      </div>
                      <span className="text-[11px] sm:text-[12px] font-extrabold text-[#0D2F8A] shrink-0 whitespace-nowrap">
                        Wear
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : isUsdMode && itemsInCategory.length === 0 ? (
              <div className="min-h-[140px] flex flex-col items-center justify-center text-center px-4 py-5 rounded-2xl bg-[#FFFDF7] border border-[#1E1B18]/15">
                <TailorHangerIllustration className="w-16 h-16 text-[#1B1815] mb-1" />
                <p className="text-xs font-bold text-[#1B1815]">
                  Nothing to buy IRL in this section
                </p>
                <p className="text-[11px] text-[#5E5242] mt-0.5 max-w-[240px]">
                  The IRL model wears real products only: official W Club merch (Tops &amp; Bottoms) and Some Smooth (Props).
                </p>
              </div>
            ) : isCatalogFilteredView && itemsInCategory.length === 0 ? (
              <div className="min-h-[140px] flex flex-col items-center justify-center text-center px-4 py-5 rounded-2xl bg-[#FFFDF7] border border-[#1E1B18]/15">
                <TailorHangerIllustration className="w-16 h-16 text-[#1B1815] mb-1" />
                <p className="text-xs font-bold text-[#1B1815]">
                  No pieces match your current filters
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-2 px-3 py-1 rounded-full bg-[#FAF3E1] text-[13px] font-bold text-[#0D2F8A] border border-[#0D2F8A]/35 cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : !isCatalogFilteredView && activeCategory === 'favorites' && itemsInCategory.length === 0 ? (
              <div className="min-h-[140px] flex flex-col items-center justify-center text-center px-4 py-5 rounded-2xl bg-white/55 border border-white/80">
                <TailorHangerIllustration className="w-16 h-16 text-rose-500 mb-1" />
                <p className="text-xs font-bold text-[#0F172A]">No favorites saved yet</p>
                <p className="text-[12px] text-[#5E5242] mt-0.5">
                  Tap the heart on any garment to save it here
                </p>
              </div>
            ) : (
              <div
                key={`${activeCategory}-${isCatalogFilteredView ? 'filtered' : 'tab'}`}
                className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-1.5 sm:gap-2 pb-2"
              >
                {itemsInCategory.map((item) => {
                  const qty = countEquipped(item.id);
                  const isEquipped = qty > 0;
                  const isFavorite = favoriteSet.has(item.id);
                  const isSoldOut = item.availability === 'sold_out';
                  const isPreOrder = item.availability === 'pre_order';
                  const partner = getItemPartnerListing(item);
                  const { dripScore, auraScore } = getItemDripAura(item);

                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={isSoldOut ? -1 : 0}
                      aria-disabled={isSoldOut}
                      data-haptic-equip="true"
                      onPointerDown={(e) => {
                        if (isSoldOut) return;
                        startPieceDrag(e, item.id, { label: item.name });
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={() => {
                        if (isSoldOut || shouldSuppressPieceClick()) return;
                        if (hasColorOptions(item)) {
                          // One card per piece: tap wears it (if no color is on yet) and opens its colors.
                          const anyWorn = getVariantSiblings(item).some((v) => countEquipped(v.id) > 0);
                          if (!anyWorn) onEquipItem(item);
                          setColorPickerItem(item);
                          return;
                        }
                        onEquipItem(item);
                      }}
                      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                      onKeyDown={(e) => {
                        if (isSoldOut || e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEquipItem(item);
                        }
                      }}
                      className={`group relative flex flex-col items-center justify-between aspect-[1/1.22] sm:aspect-[1/1.28] p-1 sm:p-2 rounded-xl sm:rounded-2xl text-center transition-all duration-150 ${
                        isSoldOut
                          ? 'sims4-btn opacity-75 cursor-not-allowed'
                          : isEquipped
                          ? 'sims4-active-cyan cursor-grab active:cursor-grabbing'
                          : 'sims4-btn cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      {/* Favorite Heart Toggle Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.id);
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        aria-label={
                          isFavorite
                            ? `Remove ${item.name} from favorites`
                            : `Save ${item.name} to favorites`
                        }
                        aria-pressed={isFavorite}
                        title={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
                        className={`absolute top-1 left-1 sm:top-1.5 sm:left-1.5 z-10 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                          isFavorite
                            ? 'bg-rose-500/12 text-rose-500 scale-105'
                            : 'bg-white/75 text-slate-400 hover:text-rose-500 hover:bg-white'
                        }`}
                      >
                        <Heart
                          className={`w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform active:scale-90 ${
                            isFavorite ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                      </button>

                      {/* Community Piece Upvote Button (Synced live with Ranked Pieces) */}
                      {onTogglePieceVote && (() => {
                        const voteCount = pieceVoteTotals[item.id] ?? 0;
                        const isUpvoted = votedPieceSet.has(item.id);
                        const isVotePending = pendingPieceVoteId === item.id;
                        return (
                          <button
                            type="button"
                            disabled={isVotePending}
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePieceVote(item.id);
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                            aria-label={
                              isUpvoted
                                ? `Remove upvote from ${item.name} (${voteCount} upvotes)`
                                : `Upvote ${item.name} (${voteCount} upvotes)`
                            }
                            aria-pressed={isUpvoted}
                            title={
                              isUpvoted
                                ? `Upvoted (${voteCount}) — tap to remove`
                                : `Upvote piece (${voteCount})`
                            }
                            className={`absolute top-1 left-6 sm:top-1.5 sm:left-8 z-10 h-5 sm:h-6 px-1 sm:px-1.5 rounded-full inline-flex items-center gap-0.5 text-[9.5px] sm:text-[11px] font-mono-tabular font-black border transition-all cursor-pointer active:scale-95 ${
                              isUpvoted
                                ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18] shadow-[1px_1px_0_#1E1B18]'
                                : 'bg-white/88 text-[#4B4135] border-[#1E1B18]/18 hover:bg-[#FFD23F]/45 hover:text-[#1B1815]'
                            }`}
                          >
                            <ArrowBigUp
                              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                                isUpvoted ? 'fill-[#1B1815]' : ''
                              }`}
                            />
                            <span>{voteCount}</span>
                          </button>
                        );
                      })()}

                      {/* Quick Export-to-Social Piece Button (shown on sm+ sidebar for clean mobile drag targets) */}
                      {onSharePiece && !isSoldOut && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSharePiece(item);
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          aria-label={`Export ${item.name} to social`}
                          title={`Share ${item.name} to social`}
                          className={`hidden sm:flex absolute right-1.5 z-10 w-6 h-6 rounded-full bg-[#FFFDF7]/90 text-[#5E5242] hover:text-[#0D2F8A] hover:bg-white items-center justify-center transition-all cursor-pointer opacity-80 group-hover:opacity-100 ${
                            isEquipped ? 'top-7' : 'top-1.5'
                          }`}
                        >
                          <Share2 className="w-3 h-3" />
                        </button>
                      )}

                      {isEquipped && (
                        <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#0D2F8A] text-[#8CF7BE] flex items-center justify-center text-[10px] sm:text-[11px] font-mono-tabular font-bold shadow-xs">
                          {qty > 1 ? qty : <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />}
                        </span>
                      )}

                      <div data-drag-art className="relative flex-1 w-full flex items-center justify-center p-0.5 sm:p-1 transition-transform duration-150 group-hover:scale-105 min-h-0">
                        <ItemArtwork
                          itemId={item.id}
                          className={`max-w-full max-h-full object-contain ${
                            isSoldOut ? 'grayscale opacity-50' : ''
                          }`}
                        />
                        {isSoldOut && (
                          <span className="absolute inset-x-1 top-1/2 -translate-y-1/2 py-0.5 rounded bg-red-600 text-white text-[10px] sm:text-[11px] font-black uppercase tracking-wider shadow">
                            Sold Out
                          </span>
                        )}
                        {isOfficialMerchItem(item.id) && !isSoldOut && (
                          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 px-1.5 py-px rounded-full bg-[#0D2F8A] text-[#8CF7BE] text-[9px] sm:text-[10px] font-black uppercase tracking-wide whitespace-nowrap shadow-sm">
                            <span className="sm:hidden">Merch</span>
                            <span className="hidden sm:inline">Official Merch</span>
                          </span>
                        )}
                      </div>

                      <div className="w-full pt-0.5 space-y-0.5">
                        <div className="hidden sm:block text-[11px] font-extrabold uppercase tracking-wider text-[#0D2F8A] truncate leading-tight">
                          {isUsdMode && activeIrlLookIdSet.has(item.id)
                            ? 'On IRL Model · '
                            : isPreOrder
                            ? 'Pre-Order · '
                            : ''}
                          {partner.brand}
                        </div>
                        <div className="text-[10.5px] sm:text-[12px] font-bold text-[#1B1815] truncate leading-tight">
                          {item.variant?.groupName ?? item.name}
                        </div>
                        {hasColorOptions(item) && (
                          <div className="flex items-center gap-1 leading-tight">
                            <span className="flex -space-x-1" aria-hidden>
                              {getVariantSiblings(item)
                                .slice(0, 4)
                                .map((v) => (
                                  <span
                                    key={v.id}
                                    className="w-2.5 h-2.5 rounded-full border border-[#1E1B18]/40"
                                    style={{ background: swatchBackground(v.variant?.colors ?? []) }}
                                  />
                                ))}
                            </span>
                            <span className="text-[10px] sm:text-[11px] font-bold text-[#0D2F8A] truncate">
                              {getVariantSiblings(item).length} colors
                            </span>
                          </div>
                        )}
                        {item.tagline && (
                          <div className="hidden sm:block text-[11px] text-[#6D5F4D] truncate leading-tight">
                            {item.tagline}
                          </div>
                        )}
                        {(() => {
                          if (isUsdMode) {
                            const isSomeSmooth = item.id === 'wcb-some-smooth';
                            const isSomeSmoothInBag =
                              isSomeSmooth && (lockerSet.has(item.id) || isEquipped);
                            return (
                              <div className="flex items-center justify-center sm:justify-between gap-1 text-[10px] sm:text-[11px] font-mono-tabular">
                                <span className="font-extrabold text-[#111111] truncate">
                                  ${item.price.toLocaleString()}
                                </span>
                                <span
                                  className={`hidden sm:inline truncate ${
                                    isSoldOut
                                      ? 'text-red-600 font-bold'
                                      : isPreOrder
                                      ? 'text-amber-700 font-bold'
                                      : isSomeSmoothInBag
                                      ? 'text-[#0B6E4F] font-extrabold'
                                      : isSomeSmooth
                                      ? 'text-[#0D2F8A] font-bold'
                                      : 'text-[#6D5F4D]'
                                  }`}
                                  title={`Drip Score ${dripScore} · Aura ${auraScore}`}
                                >
                                  {isSoldOut
                                    ? 'Sold Out'
                                    : isPreOrder
                                    ? 'Pre-Order'
                                    : isSomeSmoothInBag
                                    ? 'In Bag'
                                    : isSomeSmooth
                                    ? '+ Bag'
                                    : `D${dripScore}·A${auraScore}`}
                                </span>
                              </div>
                            );
                          }
                          const wCost = getItemWCost(item);
                          const wTier = getItemWTier(item);
                          const isOwned = ownedSet.has(item.id);
                          return (
                            <div className="flex items-center justify-center sm:justify-between gap-1 text-[10px] sm:text-[11px] font-mono-tabular">
                              <span
                                className={`font-extrabold truncate ${
                                  isOwned
                                    ? 'text-emerald-700'
                                    : wTier === 'high'
                                    ? 'text-amber-700'
                                    : wTier === 'small'
                                    ? 'text-teal-700'
                                    : 'text-[#0D2F8A]'
                                }`}
                                title={
                                  isOwned
                                    ? 'Owned in Avatar Closet'
                                    : wTier === 'high'
                                    ? `High-priced virtual grail (${wCost.toLocaleString()} W's)`
                                    : wTier === 'small'
                                    ? `Small-cost virtual item (${wCost.toLocaleString()} W's)`
                                    : `Virtual item (${wCost.toLocaleString()} W's)`
                                }
                              >
                                {isOwned ? 'Owned' : `${wCost.toLocaleString()} W's`}
                              </span>
                              <span
                                className={`hidden sm:inline truncate ${
                                  isSoldOut
                                    ? 'text-red-600 font-bold'
                                    : isPreOrder
                                    ? 'text-amber-700 font-bold'
                                    : wTier === 'high'
                                    ? 'text-amber-700 font-bold'
                                    : 'text-[#6D5F4D]'
                                }`}
                                title={`Drip Score ${dripScore} · Aura ${auraScore}`}
                              >
                                {isSoldOut
                                  ? 'Sold Out'
                                  : isPreOrder
                                  ? 'Pre-Order'
                                  : wTier === 'high'
                                  ? 'Grail'
                                  : `D${dripScore}·A${auraScore}`}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <ColorwayPicker
        item={colorPickerItem}
        equippedItems={equippedItems}
        onPick={(v) => onEquipItem(v)}
        onTakeOff={(v) => onEquipItem(v)}
        onClose={() => setColorPickerItem(null)}
      />
    </section>
  );
};
