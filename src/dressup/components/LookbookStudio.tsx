import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Link2,
  Minus,
  Plus,
  Search,
  Share2,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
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
  WARDROBE_ITEMS,
} from '../data/wardrobe';
import { SavedCustomLook } from '../data/lookbook';
import { encodeFitToUrl } from '../utils/fitShareLink';
import { calculateDripStats } from '../utils/dripMeter';
import { isPaintedOnModel } from '../utils/merchOnModel';
import { AnimatePresence, motion } from 'motion/react';
import { ItemArtwork } from './ItemArtwork';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import type { AvatarModelBaseId } from '../utils/modelBaseExtractor';
import { LookbookFigureThumb } from './LookbookFigureThumb';
import { CarStageBackdrop } from './CarStageBackdrop';
import { FloatingJadeEmerald } from './FloatingJadeEmerald';
import { LookbookDetailsBoard } from './LookbookDetailsBoard';
import {
  AtelierCrestMark,
  CouturePatternWatermark,
  EditorialStitchDivider,
  TailorHangerIllustration,
} from './AtelierIllustrations';
import { StudioTooltip } from './StudioTooltip';
import { useHaptics } from '../hooks/useHaptics';
import {
  getStorefrontBagCount,
  PersistedStorefrontBagItem,
  readStorefrontBag,
  removeStorefrontBagItem,
  STOREFRONT_BAG_UPDATED_EVENT,
  updateStorefrontBagItemQty,
} from '../utils/storefrontBag';
import { getProductPhotoUrl, registerLiveShopItemIds } from '../data/productArt';
import {
  findShopVariant,
  shopProductToWardrobeItem,
  useShopProducts,
} from '../../services/shopifyShop';
import { ShopCheckoutButton } from './ShopCheckoutButton';

interface LookbookStudioProps {
  initialTab?: 'voting' | 'closet' | 'locker';
  savedLooks: SavedCustomLook[];
  votedIds: string[];
  lockerItemIds: string[];
  currentColorwayId: SuitColorwayId;
  currentBackdropId: BackdropId;
  currentEquippedItems: EquippedItem[];
  modelBaseId?: AvatarModelBaseId;
  onSaveCurrentLook: (name: string, publishToVoting: boolean) => void;
  onDeleteSavedLook: (lookId: string) => void;
  onTogglePublishLook: (lookId: string) => void;
  onToggleVote: (entryId: string) => void;
  onToggleLockerItem: (itemId: string) => void;
  onAddItemsToLocker: (itemIds: string[]) => void;
  onClearLocker: () => void;
  onTryLockerItem: (item: WardrobeItem) => void;
  onEquipLockerBag: () => void;
  onCheckoutLockerBag?: () => void;
  onSaveLockerAsOutfit?: (name: string) => void;
  onOpenFitCheck?: () => void;
  onLoadLookToDressUp: (look: {
    colorwayId: SuitColorwayId;
    backdropId: BackdropId;
    modelBaseId?: AvatarModelBaseId;
    itemIds: string[];
    poseId?: ModelPoseId;
    name?: string;
  }) => void;
  onShareLookToSocial: (look: {
    colorwayId: SuitColorwayId;
    backdropId: BackdropId;
    itemIds: string[];
    poseId?: ModelPoseId;
    name?: string;
  }) => void;
  onTickSound: () => void;
}

interface UnifiedLookbookItem {
  id: string;
  name: string;
  creator: string;
  seasonCode: string;
  editorialNote: string;
  poseId: ModelPoseId;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  modelBaseId?: AvatarModelBaseId;
  itemIds: string[];
  equippedItems: EquippedItem[];
  totalVotes: number;
  isSavedCloset?: boolean;
  publishedToVoting?: boolean;
  isUserSubmitted?: boolean;
}

function buildFallbackBagWardrobeItem(entry: PersistedStorefrontBagItem): WardrobeItem {
  return shopProductToWardrobeItem({
    itemId: entry.itemId,
    title: entry.name,
    variants: [
      {
        id: entry.key,
        size: entry.size || 'One Size',
        price: entry.price,
        currency: 'USD',
        available: entry.availability !== 'sold_out',
      },
    ],
  });
}

function buildEquippedList(
  itemIds: string[],
  resolveMeta: (id: string) => WardrobeItem | undefined = getItemById
): EquippedItem[] {
  return itemIds
    .map((id, idx) => {
      const meta = resolveMeta(id);
      if (!meta) return null;
      return {
        instanceId: `lb_${id}_${idx}`,
        itemId: id,
        x: meta.heroAnchor.x,
        y: meta.heroAnchor.y,
        scale: meta.heroAnchor.scale,
        rotation: meta.heroAnchor.rotation ?? 0,
        flipped: false,
        zIndex: idx + 1,
      };
    })
    .filter((x): x is EquippedItem => x !== null);
}

function computeLookValuation(
  colorwayId: SuitColorwayId,
  backdropId: BackdropId,
  itemIds: string[]
) {
  const cw = getColorwayById(colorwayId);
  const bp = getBackdropById(backdropId);
  const itemsSum = itemIds.reduce(
    (sum, id) => sum + (getItemById(id)?.price ?? 0),
    0
  );
  const total =
    (itemIds.length > 0 ? itemsSum : BASE_FIGURE_PRICE) + cw.price + bp.price;
  const equipped = buildEquippedList(itemIds);
  const drip = calculateDripStats(equipped, colorwayId, backdropId, total);
  return { total, drip, cw, bp, equipped };
}

export const LookbookStudio: React.FC<LookbookStudioProps> = ({
  initialTab,
  savedLooks,
  votedIds,
  lockerItemIds,
  currentColorwayId,
  currentBackdropId,
  currentEquippedItems,
  modelBaseId = 'base-1',
  onSaveCurrentLook,
  onDeleteSavedLook,
  onTogglePublishLook,
  onToggleVote,
  onToggleLockerItem,
  onAddItemsToLocker,
  onClearLocker,
  onTryLockerItem,
  onEquipLockerBag,
  onCheckoutLockerBag,
  onSaveLockerAsOutfit,
  onOpenFitCheck,
  onLoadLookToDressUp,
  onShareLookToSocial,
  onTickSound,
}) => {
  const haptics = useHaptics();
  const [activeTab, setActiveTab] = useState<'closet' | 'details' | 'locker'>(() =>
    initialTab === 'locker' ? 'locker' : 'closet'
  );
  const [selectedId, setSelectedId] = useState<string>('');
  const [previewBackdropOverride, setPreviewBackdropOverride] =
    useState<BackdropId | null>(null);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPublish, setQuickPublish] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lockerSearch, setLockerSearch] = useState('');
  const [showLockerPicker, setShowLockerPicker] = useState(false);
  const [lockerSavedToast, setLockerSavedToast] = useState(false);
  const [storefrontBagItems, setStorefrontBagItems] = useState<PersistedStorefrontBagItem[]>(() =>
    readStorefrontBag()
  );
  const shopProducts = useShopProducts();

  useEffect(() => {
    const syncStorefrontBag = () => setStorefrontBagItems(readStorefrontBag());
    syncStorefrontBag();
    window.addEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncStorefrontBag);
    window.addEventListener('storage', syncStorefrontBag);
    return () => {
      window.removeEventListener(STOREFRONT_BAG_UPDATED_EVENT, syncStorefrontBag);
      window.removeEventListener('storage', syncStorefrontBag);
    };
  }, []);

  const storefrontBagCount = useMemo(
    () => getStorefrontBagCount(storefrontBagItems),
    [storefrontBagItems]
  );

  const storefrontBagItemIdSet = useMemo(
    () => new Set(storefrontBagItems.map((entry) => entry.itemId)),
    [storefrontBagItems]
  );

  const getStorefrontEntryUnitPrice = useCallback(
    (entry: PersistedStorefrontBagItem) => {
      const liveVariant = findShopVariant(shopProducts, entry.itemId, entry.size);
      return liveVariant ? liveVariant.price : entry.price;
    },
    [shopProducts]
  );

  const storefrontBagSubtotal = useMemo(
    () =>
      storefrontBagItems.reduce(
        (sum, entry) => sum + getStorefrontEntryUnitPrice(entry) * entry.qty,
        0
      ),
    [storefrontBagItems, getStorefrontEntryUnitPrice]
  );

  const storefrontCheckoutLines = useMemo(
    () =>
      storefrontBagItems
        .filter((entry) => Boolean(findShopVariant(shopProducts, entry.itemId, entry.size)))
        .map((entry) => ({
          itemId: entry.itemId,
          size: entry.size,
          qty: entry.qty,
        })),
    [storefrontBagItems, shopProducts]
  );

  useEffect(() => {
    setPreviewBackdropOverride(null);
  }, [selectedId]);

  useEffect(() => {
    if (initialTab === 'locker') {
      setActiveTab('locker');
    } else if (initialTab) {
      setActiveTab('closet');
    }
  }, [initialTab]);

  const [bagHiddenItemIds, setBagHiddenItemIds] = useState<string[]>([]);
  const [bagPreferredSlotItem, setBagPreferredSlotItem] = useState<Record<string, string>>({});

  const votedSet = useMemo(() => new Set(votedIds), [votedIds]);
  const lockerSet = useMemo(() => new Set(lockerItemIds), [lockerItemIds]);

  const lockerItems = useMemo(
    () =>
      lockerItemIds
        .map((id) => getItemById(id))
        .filter((item): item is WardrobeItem => Boolean(item)),
    [lockerItemIds]
  );

  // Ensure any dynamic Shopify product IDs already in the bag are registered for cutouts/photos
  useEffect(() => {
    const dynamicIds = storefrontBagItems
      .map((entry) => entry.itemId)
      .filter((id) => !getItemById(id));
    if (dynamicIds.length > 0) {
      registerLiveShopItemIds(dynamicIds);
    }
  }, [storefrontBagItems]);

  // Unified wearable resolver: checks static WARDROBE_ITEMS, live Shopify catalog, and bag-item fallback
  // so 100% of items in the Bag always have a working Try On button and render on the model.
  const dynamicWardrobeById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const sp of shopProducts) {
      if (!getItemById(sp.itemId)) {
        map.set(sp.itemId, shopProductToWardrobeItem(sp));
      }
    }
    for (const entry of storefrontBagItems) {
      if (!getItemById(entry.itemId) && !map.has(entry.itemId)) {
        map.set(entry.itemId, buildFallbackBagWardrobeItem(entry));
      }
    }
    return map;
  }, [shopProducts, storefrontBagItems]);

  const resolveWardrobeMeta = useCallback(
    (itemId: string): WardrobeItem | undefined =>
      getItemById(itemId) ?? dynamicWardrobeById.get(itemId),
    [dynamicWardrobeById]
  );

  // Combine all wearable items from Official Merch Bag + Saved Locker (deduplicated)
  const allBagWearableIds = useMemo(() => {
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const entry of storefrontBagItems) {
      if (!seen.has(entry.itemId) && resolveWardrobeMeta(entry.itemId)) {
        seen.add(entry.itemId);
        ids.push(entry.itemId);
      }
    }
    for (const id of lockerItemIds) {
      if (!seen.has(id) && resolveWardrobeMeta(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    return ids;
  }, [storefrontBagItems, lockerItemIds, resolveWardrobeMeta]);

  const bagHiddenSet = useMemo(() => new Set(bagHiddenItemIds), [bagHiddenItemIds]);

  // Resolve active items worn on the Bag model: show everything in the bag by default,
  // picking the preferred (or newest) item when multiple bag items share the same body slot/variant group.
  const activeBagModelItemIds = useMemo(() => {
    const visibleIds = allBagWearableIds.filter((id) => !bagHiddenSet.has(id));
    const slotWinner = new Map<string, string>();

    for (const id of visibleIds) {
      const meta = resolveWardrobeMeta(id);
      if (!meta) continue;
      const conflictKey =
        meta.slot && meta.slot !== 'free'
          ? `slot:${meta.slot}`
          : meta.variant?.group
            ? `group:${meta.variant.group}`
            : null;
      if (!conflictKey) continue;
      const preferred = bagPreferredSlotItem[conflictKey];
      if (preferred && visibleIds.includes(preferred)) {
        slotWinner.set(conflictKey, preferred);
      } else if (!slotWinner.has(conflictKey)) {
        slotWinner.set(conflictKey, id);
      }
    }

    return visibleIds.filter((id) => {
      const meta = resolveWardrobeMeta(id);
      if (!meta) return false;
      const conflictKey =
        meta.slot && meta.slot !== 'free'
          ? `slot:${meta.slot}`
          : meta.variant?.group
            ? `group:${meta.variant.group}`
            : null;
      if (!conflictKey) return true;
      return slotWinner.get(conflictKey) === id;
    });
  }, [allBagWearableIds, bagHiddenSet, bagPreferredSlotItem, resolveWardrobeMeta]);

  const activeBagModelSet = useMemo(
    () => new Set(activeBagModelItemIds),
    [activeBagModelItemIds]
  );

  const bagModelEquippedItems = useMemo(
    () => buildEquippedList(activeBagModelItemIds, resolveWardrobeMeta),
    [activeBagModelItemIds, resolveWardrobeMeta]
  );

  const bagModelBehindAccessories = useMemo(
    () =>
      bagModelEquippedItems.filter((eq) => {
        if (isPaintedOnModel(eq.itemId, bagModelEquippedItems)) return false;
        const meta = resolveWardrobeMeta(eq.itemId);
        return meta?.zLayer === 'behind';
      }),
    [bagModelEquippedItems, resolveWardrobeMeta]
  );

  const bagModelFrontAccessories = useMemo(
    () =>
      bagModelEquippedItems.filter((eq) => {
        if (isPaintedOnModel(eq.itemId, bagModelEquippedItems)) return false;
        const meta = resolveWardrobeMeta(eq.itemId);
        return meta?.zLayer !== 'behind';
      }),
    [bagModelEquippedItems, resolveWardrobeMeta]
  );

  const handleToggleBagItemOnModel = useCallback(
    (item: WardrobeItem) => {
      onTickSound();
      haptics.triggerEquip();
      const conflictKey =
        item.slot && item.slot !== 'free'
          ? `slot:${item.slot}`
          : item.variant?.group
            ? `group:${item.variant.group}`
            : null;

      if (activeBagModelSet.has(item.id)) {
        // Toggle off preview so user can inspect model without this piece
        setBagHiddenItemIds((prev) =>
          prev.includes(item.id) ? prev : [...prev, item.id]
        );
      } else {
        // Put directly on the model right here (no page navigation)
        setBagHiddenItemIds((prev) => prev.filter((id) => id !== item.id));
        if (conflictKey) {
          setBagPreferredSlotItem((prev) => ({ ...prev, [conflictKey]: item.id }));
        }
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          heroSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      }
    },
    [activeBagModelSet, haptics, onTickSound]
  );

  const handleShowAllBagOnModel = useCallback(() => {
    onTickSound();
    haptics.triggerEquip();
    setBagHiddenItemIds([]);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      heroSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, [haptics, onTickSound]);

  const lockerTotalValue = useMemo(
    () => lockerItems.reduce((sum, item) => sum + (item.price ?? 0), 0),
    [lockerItems]
  );

  const combinedBagTotalValue = useMemo(() => {
    const extraLockerValue = lockerItems
      .filter((item) => !storefrontBagItemIdSet.has(item.id))
      .reduce((sum, item) => sum + (item.price ?? 0), 0);
    return storefrontBagSubtotal + extraLockerValue;
  }, [lockerItems, storefrontBagItemIdSet, storefrontBagSubtotal]);

  const unifiedBagCount = useMemo(() => {
    const extraLockerCount = lockerItems.filter(
      (item) => !storefrontBagItemIdSet.has(item.id)
    ).length;
    return storefrontBagCount + extraLockerCount;
  }, [storefrontBagCount, lockerItems, storefrontBagItemIdSet]);

  const filteredCatalogForLocker = useMemo(() => {
    const q = lockerSearch.trim().toLowerCase();
    if (!q) return WARDROBE_ITEMS;
    return WARDROBE_ITEMS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q))
    );
  }, [lockerSearch]);

  // Lookbook outfits come exclusively from Fit Check saved outfits + Saved Pieces
  const lookbookEntries: UnifiedLookbookItem[] = useMemo(() => {
    const entries: UnifiedLookbookItem[] = savedLooks.map((look, idx) => ({
      id: look.id,
      name: look.name,
      creator: look.sourceAuthorHandle || 'Fit Check',
      seasonCode: `FIT ${String(idx + 1).padStart(2, '0')}`,
      editorialNote: look.sourceSocialLookId
        ? `Saved from WClub Social${look.sourceAuthorHandle ? ` (${look.sourceAuthorHandle})` : ''} on ${look.createdAt} with ${look.itemIds.length} styled piece${look.itemIds.length === 1 ? '' : 's'}.`
        : `Saved from Fit Check (${look.createdAt}) in ${
            getColorwayById(look.colorwayId).name
          } with ${look.itemIds.length} styled pieces.`,
      poseId: 'relaxed-stand' as ModelPoseId,
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      modelBaseId: look.modelBaseId,
      itemIds: look.itemIds,
      equippedItems: buildEquippedList(look.itemIds),
      totalVotes: 1 + (votedSet.has(look.id) ? 1 : 0),
      isSavedCloset: true,
      publishedToVoting: look.publishedToVoting,
      isUserSubmitted: true,
    }));

    // Auto-compose an outfit directly from Saved Locker / Saved Fit Check pieces
    if (lockerItemIds.length > 0) {
      entries.push({
        id: '__saved_pieces_outfit__',
        name: 'Saved Pieces Outfit',
        creator: 'Saved Locker',
        seasonCode: 'PIECES',
        editorialNote: `Auto-styled Lookbook outfit built from your ${lockerItemIds.length} saved piece${
          lockerItemIds.length === 1 ? '' : 's'
        } in Saved Locker.`,
        poseId: 'relaxed-stand' as ModelPoseId,
        colorwayId: currentColorwayId,
        backdropId: currentBackdropId,
        itemIds: lockerItemIds,
        equippedItems: buildEquippedList(lockerItemIds),
        totalVotes: 1 + (votedSet.has('__saved_pieces_outfit__') ? 1 : 0),
        isSavedCloset: false,
        isUserSubmitted: true,
      });
    }

    // Include active Fit Check look as a live preview if equipped items exist
    const currentIds = currentEquippedItems.map((e) => e.itemId);
    if (currentIds.length > 0) {
      entries.push({
        id: '__active_fitcheck__',
        name: 'Current Fit Check',
        creator: 'Live Stage',
        seasonCode: 'LIVE',
        editorialNote: `Currently styled on your Fit Check stage (${currentIds.length} piece${
          currentIds.length === 1 ? '' : 's'
        }) — tap Save Fit to archive it permanently.`,
        poseId: 'relaxed-stand' as ModelPoseId,
        colorwayId: currentColorwayId,
        backdropId: currentBackdropId,
        itemIds: currentIds,
        equippedItems: buildEquippedList(currentIds),
        totalVotes: 1,
        isSavedCloset: false,
        isUserSubmitted: true,
      });
    }

    return entries;
  }, [savedLooks, lockerItemIds, currentEquippedItems, currentColorwayId, currentBackdropId, votedSet]);

  const activeList = lookbookEntries;

  // Keep selected look valid whenever switching tabs or deleting a saved look
  useEffect(() => {
    if (activeList.length === 0) {
      if (selectedId) setSelectedId('');
      return;
    }
    if (!activeList.some((item) => item.id === selectedId)) {
      setSelectedId(activeList[0].id);
    }
  }, [activeList, selectedId]);

  const selectedLook = useMemo(() => {
    return activeList.find((item) => item.id === selectedId) ?? activeList[0] ?? null;
  }, [activeList, selectedId]);

  const effectiveSelectedBackdropId: BackdropId =
    previewBackdropOverride ?? selectedLook?.backdropId ?? 'studio';

  const selectedValuation = useMemo(() => {
    if (!selectedLook) return null;
    return computeLookValuation(
      selectedLook.colorwayId,
      effectiveSelectedBackdropId,
      selectedLook.itemIds
    );
  }, [selectedLook, effectiveSelectedBackdropId]);

  const selectedIndex = selectedLook
    ? Math.max(
        0,
        activeList.findIndex((i) => i.id === selectedLook.id)
      )
    : 0;

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const gridSectionRef = useRef<HTMLElement | null>(null);
  const thumbRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const heroSwipeRef = useRef<{ x: number; y: number } | null>(null);

  const stepLook = useCallback(
    (delta: -1 | 1) => {
      if (activeList.length <= 1) return;
      onTickSound();
      haptics.triggerTap();
      setSlideDir(delta);
      const nextIndex =
        (selectedIndex + delta + activeList.length) % activeList.length;
      const nextLook = activeList[nextIndex];
      if (!nextLook) return;
      setSelectedId(nextLook.id);
      window.requestAnimationFrame(() => {
        thumbRefs.current[nextLook.id]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest',
        });
      });
    },
    [activeList, selectedIndex, onTickSound, haptics]
  );

  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  // Keyboard ArrowLeft / ArrowRight navigation across Lookbook spreads
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLook(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLook(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepLook]);

  const handleSelectContactLook = (lookId: string) => {
    onTickSound();
    haptics.triggerTap();
    const nextIdx = activeList.findIndex((item) => item.id === lookId);
    if (nextIdx >= 0) {
      setSlideDir(nextIdx >= selectedIndex ? 1 : -1);
    }
    setSelectedId(lookId);
    // On mobile/tablet stacked spread, smoothly bring the updated giant hero back into view
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      heroSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  const handleHeroTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    heroSwipeRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleHeroTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!heroSwipeRef.current) return;
    const touch = e.changedTouches[0];
    if (!touch) {
      heroSwipeRef.current = null;
      return;
    }
    const dx = touch.clientX - heroSwipeRef.current.x;
    const dy = touch.clientY - heroSwipeRef.current.y;
    heroSwipeRef.current = null;
    // Trigger look step only on deliberate horizontal swipes so vertical scrolling stays natural
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepLook(dx < 0 ? 1 : -1);
    }
  };

  const handleCopyFitLink = async (
    id: string,
    look: {
      colorwayId: SuitColorwayId;
      backdropId: BackdropId;
      itemIds: string[];
      name?: string;
    }
  ) => {
    const url = encodeFitToUrl(look);
    try {
      await navigator.clipboard.writeText(url);
      onTickSound();
      haptics.triggerTap();
      setCopiedId(id);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
        copiedTimerRef.current = null;
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleQuickSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cw = getColorwayById(currentColorwayId);
    const cleaned = quickName.trim() || `${cw.name} Custom Fit`;
    onSaveCurrentLook(cleaned, quickPublish);
    setQuickName('');
    setShowSaveBar(false);
    setActiveTab('closet');
  };

  const currentSuit = getColorwayById(currentColorwayId);

  const selectedPieceNames = useMemo(() => {
    if (!selectedLook) return [];
    return selectedLook.itemIds
      .map((id) => getItemById(id)?.name)
      .filter((n): n is string => Boolean(n));
  }, [selectedLook]);

  const selectedExtraAccessories = useMemo(() => {
    if (!selectedLook) return [];
    return selectedLook.equippedItems.filter((eq) => !isPaintedOnModel(eq.itemId, selectedLook.equippedItems));
  }, [selectedLook]);

  const allSelectedPiecesInLocker = useMemo(() => {
    if (!selectedLook || selectedLook.itemIds.length === 0) return false;
    return selectedLook.itemIds.every((id) => lockerSet.has(id));
  }, [selectedLook, lockerSet]);

  const handleSaveLookToLocker = () => {
    if (!selectedLook) return;
    onAddItemsToLocker(selectedLook.itemIds);
    setLockerSavedToast(true);
    window.setTimeout(() => setLockerSavedToast(false), 1800);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:overflow-hidden">
      {/* Gallery Black Matte Frame around the 2-Page Luxury Editorial Magazine Spread */}
      <div className="flex-1 min-h-0 w-full bg-[#0A0A0C] p-1.5 sm:p-3 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.28)] flex flex-col lg:overflow-hidden">
        <div className="relative flex-1 min-h-0 bg-white grid grid-cols-1 lg:grid-cols-2 lg:overflow-hidden">
          {/* Subtle Center Book-Spine Gutter Shadow on Desktop 2-Page Spread */}
          <div
            aria-hidden="true"
            className="hidden lg:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 z-20 bg-gradient-to-r from-transparent via-black/[0.075] to-transparent"
          />

          {/* ================================================================= */}
          {/* LEFT PAGE: GIANT FULL-BLEED HERO OF SELECTED OUTFIT CHOICE        */}
          {/* ================================================================= */}
          <section
            ref={heroSectionRef}
            onTouchStart={handleHeroTouchStart}
            onTouchEnd={handleHeroTouchEnd}
            aria-label="Selected Lookbook Hero"
            className="relative bg-white flex flex-col justify-between min-h-[460px] sm:min-h-[540px] lg:min-h-0 overflow-hidden border-b lg:border-b-0 border-neutral-200 scroll-mt-2"
          >
            {/* Whisper-Subtle Couture Margin Pattern Drafting Lines */}
            <div className="pointer-events-none absolute inset-0 text-black z-0">
              <CouturePatternWatermark />
            </div>

            {/* Top Editorial Masthead Row */}
            <div className="relative z-20 flex items-center justify-between px-4 sm:px-6 pt-3.5 sm:pt-5">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <AtelierCrestMark className="w-5 h-5 sm:w-6 sm:h-6 text-[#0A0A0A] shrink-0" />
                <div className="flex items-baseline gap-3 min-w-0">
                  <span className="font-display font-black text-lg sm:text-2xl tracking-tight text-[#0A0A0A] uppercase">
                    TheWclubbiggs
                  </span>
                  <span className="font-mono-tabular text-[12px] font-bold tracking-[0.2em] uppercase text-neutral-500 hidden sm:inline">
                    AW26
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Mobile quick-jump down to the 12-look contact sheet */}
                <button
                  type="button"
                  onClick={() => {
                    onTickSound();
                    haptics.triggerTap();
                    gridSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }}
                  className="lg:hidden h-7 px-2 border border-neutral-300 hover:border-black bg-white text-[12px] font-mono-tabular font-bold uppercase tracking-wider text-neutral-800 inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>All {activeList.length}</span>
                  <ArrowDown className="w-3 h-3" />
                </button>

                {selectedLook &&
                  (selectedLook.isSavedCloset ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onTogglePublishLook(selectedLook.id)}
                        className={`h-7 px-2.5 text-[12px] font-mono-tabular font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                          selectedLook.publishedToVoting
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                        }`}
                      >
                        {selectedLook.publishedToVoting ? 'In Archive' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedLook(selectedLook.id)}
                        aria-label={`Delete ${selectedLook.name}`}
                        className="w-7 h-7 border border-neutral-300 hover:border-rose-600 text-neutral-500 hover:text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <StudioTooltip
                      label={
                        votedSet.has(selectedLook.id)
                          ? 'Remove Vote'
                          : 'Upvote This Look'
                      }
                      hint="Boost this fit up the AW26 Lookbook archive"
                      placement="bottom"
                    >
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        type="button"
                        onClick={() => {
                          haptics.triggerTap();
                          onToggleVote(selectedLook.id);
                        }}
                        aria-pressed={votedSet.has(selectedLook.id)}
                        className={`h-7 px-2.5 inline-flex items-center gap-1 text-[12px] font-mono-tabular font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                          votedSet.has(selectedLook.id)
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-neutral-900 border-neutral-300 hover:border-black'
                        }`}
                      >
                        <Flame
                          className={`w-3 h-3 ${
                            votedSet.has(selectedLook.id)
                              ? 'fill-white text-white'
                              : 'text-neutral-700'
                          }`}
                        />
                        <span>{selectedLook.totalVotes}</span>
                      </motion.button>
                    </StudioTooltip>
                  ))}
              </div>
            </div>

            {/* Subtle Edge Prev/Next Arrows for Effortless Look Flipping */}
            {activeTab !== 'locker' && activeList.length > 1 && (
              <>
                <StudioTooltip
                  label="Previous Look"
                  shortcut="←"
                  placement="top"
                  className="absolute left-2 sm:left-3 top-[46%] -translate-y-1/2 z-30"
                >
                  <motion.button
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    type="button"
                    onClick={() => stepLook(-1)}
                    aria-label="Previous look"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/85 hover:bg-black text-neutral-800 hover:text-white border border-neutral-200 hover:border-black flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </motion.button>
                </StudioTooltip>
                <StudioTooltip
                  label="Next Look"
                  shortcut="→"
                  placement="top"
                  className="absolute right-2 sm:right-3 top-[46%] -translate-y-1/2 z-30"
                >
                  <motion.button
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    type="button"
                    onClick={() => stepLook(1)}
                    aria-label="Next look"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/85 hover:bg-black text-neutral-800 hover:text-white border border-neutral-200 hover:border-black flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.button>
                </StudioTooltip>
              </>
            )}

            {/* Giant Unobstructed Editorial Hero Figure (Or Live Bag Fit Preview on Model) */}
            <div className="relative flex-1 min-h-0 flex items-end justify-center px-2 pt-1 pb-20 sm:pb-24">
              {activeTab === 'locker' ? (
                allBagWearableIds.length > 0 || storefrontBagItems.length > 0 ? (
                  <div className="relative h-full w-full flex items-end justify-center">
                    <div className="relative h-[96%] aspect-[3/5] max-w-full flex items-end justify-center">
                      <VirtualTryOnHeroCanvas
                        equippedItems={bagModelEquippedItems}
                        colorwayId={currentColorwayId}
                        modelBaseId={modelBaseId}
                        angle="front"
                        poseId="relaxed-stand"
                        alt="Live Bag Fit Preview on Model"
                        className="h-full w-full"
                        overlayBehind={
                          <>
                            {bagModelBehindAccessories.map((eq) => {
                              const meta = resolveWardrobeMeta(eq.itemId);
                              if (!meta) return null;
                              return (
                                <div
                                  key={eq.instanceId}
                                  style={{
                                    left: `${eq.x}%`,
                                    top: `${eq.y}%`,
                                    width: `${meta.baseWidthPct}%`,
                                    zIndex: 4,
                                    transform: `translate(-50%, -50%) scale(${eq.scale}) rotate(${
                                      eq.rotation
                                    }deg) scaleX(${eq.flipped ? -1 : 1})`,
                                  }}
                                  className="absolute pointer-events-none"
                                >
                                  <ItemArtwork
                                    itemId={eq.itemId}
                                    onBody
                                    className="w-full h-auto block"
                                  />
                                </div>
                              );
                            })}
                          </>
                        }
                        overlayFront={
                          <>
                            {bagModelFrontAccessories.map((eq) => {
                              const meta = resolveWardrobeMeta(eq.itemId);
                              if (!meta) return null;
                              return (
                                <div
                                  key={eq.instanceId}
                                  style={{
                                    left: `${eq.x}%`,
                                    top: `${eq.y}%`,
                                    width: `${meta.baseWidthPct}%`,
                                    zIndex: 18 + eq.zIndex,
                                    transform: `translate(-50%, -50%) scale(${eq.scale}) rotate(${
                                      eq.rotation
                                    }deg) scaleX(${eq.flipped ? -1 : 1})`,
                                  }}
                                  className="absolute pointer-events-none"
                                >
                                  <ItemArtwork
                                    itemId={eq.itemId}
                                    onBody
                                    className="w-full h-auto block"
                                  />
                                </div>
                              );
                            })}
                          </>
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="my-auto text-center px-6 max-w-xs flex flex-col items-center">
                    <div className="w-16 h-16 rounded-2xl border border-neutral-200 bg-neutral-50 flex items-center justify-center mb-3">
                      <ShoppingBag className="w-7 h-7 text-neutral-800" strokeWidth={1.7} />
                    </div>
                    <p className="font-display font-bold text-sm text-neutral-900">
                      Your bag is empty
                    </p>
                    <p className="text-[13px] text-neutral-500 mt-1 leading-relaxed">
                      Add merch from the Rack or pick pieces on the right to preview them live on the model right here.
                    </p>
                    {currentEquippedItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddItemsToLocker(currentEquippedItems.map((e) => e.itemId))
                        }
                        className="mt-3 h-9 px-4 bg-black hover:bg-neutral-800 text-white text-[13px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Pack Current Fit ({currentEquippedItems.length})</span>
                      </button>
                    )}
                  </div>
                )
              ) : selectedLook ? (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedLook.id}
                    initial={{ opacity: 0, x: slideDir * 24, scale: 0.985 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -slideDir * 20, scale: 0.988 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.85 }}
                    className="relative h-full w-full flex flex-col items-center justify-end pt-1"
                  >
                    {(() => {
                      const lookBackdrop = getBackdropById(effectiveSelectedBackdropId);
                      return lookBackdrop.isCar && lookBackdrop.imageSrc ? (
                        <CarStageBackdrop
                          backdrop={lookBackdrop}
                          compact
                          className="z-[1]"
                        />
                      ) : null;
                    })()}
                    <FloatingJadeEmerald
                      size="sm"
                      className="relative z-[26] shrink-0 mb-1"
                    />
                    <div className="relative z-10 flex-1 min-h-0 aspect-[3/5] max-w-full flex items-end justify-center">
                      <VirtualTryOnHeroCanvas
                        equippedItems={selectedLook.equippedItems}
                        colorwayId={selectedLook.colorwayId}
                        modelBaseId={selectedLook.modelBaseId ?? modelBaseId}
                        angle="front"
                        poseId={selectedLook.poseId}
                        alt={selectedLook.name}
                        className="h-full w-full"
                      />
                      {selectedExtraAccessories.map((eq) => {
                        const meta = getItemById(eq.itemId);
                        if (!meta) return null;
                        return (
                          <div
                            key={eq.instanceId}
                            style={{
                              left: `${eq.x}%`,
                              top: `${eq.y}%`,
                              width: `${meta.baseWidthPct}%`,
                              zIndex:
                                meta.zLayer === 'behind' ? 4 : 18 + eq.zIndex,
                              transform: `translate(-50%, -50%) scale(${eq.scale}) rotate(${
                                eq.rotation
                              }deg) scaleX(${eq.flipped ? -1 : 1})`,
                            }}
                            className="absolute pointer-events-none"
                          >
                            <ItemArtwork
                              itemId={eq.itemId}
                              onBody
                              className="w-full h-auto block"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="my-auto text-center px-6 max-w-xs flex flex-col items-center">
                  <TailorHangerIllustration className="w-20 h-20 text-neutral-800 mb-2" />
                  <p className="font-display font-bold text-sm text-neutral-900">
                    No Lookbook outfits yet
                  </p>
                  <p className="text-[13px] text-neutral-500 mt-1 leading-relaxed">
                    Your Lookbook builds automatically from outfits you save in Fit Check and pieces packed in your Saved Locker.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                    {onOpenFitCheck && (
                      <button
                        type="button"
                        onClick={onOpenFitCheck}
                        className="h-9 px-3.5 bg-black hover:bg-neutral-800 text-white text-[13px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>Style in Fit Check</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onTickSound();
                        setActiveTab('locker');
                      }}
                      className="h-9 px-3.5 border border-black bg-white hover:bg-neutral-100 text-black text-[13px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Pick Pieces</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Editorial Caption, Valuation & Clean Action Bar */}
            {activeTab === 'locker' ? (
              <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white/95 to-transparent pt-8 pb-3 sm:pb-4 px-4 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[12px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-500">
                      <span>IN YOUR BAG</span>
                      <span>·</span>
                      <span>
                        {unifiedBagCount} {unifiedBagCount === 1 ? 'ITEM' : 'ITEMS'}
                      </span>
                      {activeBagModelItemIds.length > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-700">
                            ON MODEL ({activeBagModelItemIds.length})
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0A0A0A] leading-tight truncate mt-0.5">
                      Bag Fit Preview{' '}
                      <span className="font-mono-tabular text-xs sm:text-sm font-bold text-neutral-600 ml-1">
                        $
                        {combinedBagTotalValue.toLocaleString(undefined, {
                          minimumFractionDigits: combinedBagTotalValue % 1 !== 0 ? 2 : 0,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {bagHiddenItemIds.length > 0 && allBagWearableIds.length > 0 && (
                      <button
                        type="button"
                        onClick={handleShowAllBagOnModel}
                        className="h-8 px-3 bg-black hover:bg-neutral-800 text-white text-[13px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Wear All</span>
                      </button>
                    )}
                    {lockerItems.length > 0 && (
                      <>
                        {onSaveLockerAsOutfit && (
                          <button
                            type="button"
                            onClick={() => {
                              onSaveLockerAsOutfit(`Saved Pieces Fit (${lockerItems.length})`);
                              setActiveTab('closet');
                            }}
                            className="h-8 px-3 border border-black bg-white hover:bg-neutral-100 text-black text-[13px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Save Outfit</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onClearLocker}
                          className="h-8 px-2.5 border border-neutral-300 hover:border-black bg-white text-[13px] font-bold uppercase tracking-wider text-neutral-700 hover:text-black inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : selectedLook && selectedValuation && (
              <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white/95 to-transparent pt-8 pb-3 sm:pb-4 px-4 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[12px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-500">
                      <span>{selectedLook.seasonCode}</span>
                      <span>·</span>
                      <span>{selectedLook.creator}</span>
                      <span>·</span>
                      <span>
                        DRIP {selectedValuation.drip.score} / AURA{' '}
                        {selectedValuation.drip.aura}
                      </span>
                    </div>
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0A0A0A] leading-tight truncate mt-0.5">
                      {selectedLook.name}{' '}
                      <span className="font-mono-tabular text-xs sm:text-sm font-bold text-neutral-600 ml-1">
                        ${selectedValuation.total.toLocaleString()}
                      </span>
                    </h2>
                  </div>

                  {/* Minimal High-Fashion Action Row */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onTickSound();
                        haptics.triggerTap();
                        setActiveTab((prev) =>
                          prev === 'details' ? 'closet' : 'details'
                        );
                        gridSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                        });
                      }}
                      className={`h-8 px-2.5 border text-[12px] font-mono-tabular font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        activeTab === 'details'
                          ? 'bg-black text-emerald-300 border-black'
                          : 'border-neutral-300 hover:border-black bg-white text-black'
                      }`}
                    >
                      <span>Details</span>
                    </button>

                    <StudioTooltip
                      label="Style in Studio"
                      hint="Load this outfit & pose into Dress Up"
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          haptics.triggerEquip();
                          onLoadLookToDressUp({
                            ...selectedLook,
                            backdropId: effectiveSelectedBackdropId,
                          });
                        }}
                        className="h-8 px-3 border border-black bg-white hover:bg-neutral-100 text-[13px] font-bold uppercase tracking-wider text-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>Style</span>
                      </button>
                    </StudioTooltip>

                    <StudioTooltip
                      label={
                        allSelectedPiecesInLocker
                          ? 'Open Saved Locker'
                          : 'Pack Pieces into Saved Locker'
                      }
                      hint="Add this look's individual items into your Saved Locker bag"
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (allSelectedPiecesInLocker) {
                            onTickSound();
                            setActiveTab('locker');
                          } else {
                            handleSaveLookToLocker();
                          }
                        }}
                        className="h-8 px-3 bg-black hover:bg-neutral-800 text-white text-[13px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {lockerSavedToast || allSelectedPiecesInLocker ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {lockerSavedToast
                            ? 'Saved!'
                            : allSelectedPiecesInLocker
                              ? 'In Locker'
                              : 'Save to Locker'}
                        </span>
                      </button>
                    </StudioTooltip>

                    <StudioTooltip
                      label={
                        copiedId === selectedLook.id
                          ? 'Remix Link Copied!'
                          : 'Copy Remix Link'
                      }
                      hint="Share a direct URL that loads this exact look"
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyFitLink(selectedLook.id, selectedLook)
                        }
                        aria-label="Copy shareable fit link"
                        className="w-8 h-8 border border-neutral-300 hover:border-black text-neutral-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        {copiedId === selectedLook.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </StudioTooltip>

                    <StudioTooltip
                      label="Export Look Card"
                      hint="Download 9:16, 4:5, or 1:1 social card"
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() => onShareLookToSocial(selectedLook)}
                        aria-label="Export look"
                        className="w-8 h-8 border border-neutral-300 hover:border-black text-neutral-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </StudioTooltip>
                  </div>
                </div>

                {/* Page Folio Left */}
                <div className="mt-2 flex items-center justify-between text-[12px] font-mono-tabular text-neutral-400">
                  <span>
                    {String(selectedIndex + 1).padStart(2, '0')} /{' '}
                    {String(activeList.length).padStart(2, '0')}
                  </span>
                  <span className="italic font-serif text-neutral-500">
                    TheWclubbiggs
                  </span>
                  <span className="w-8" aria-hidden="true" />
                </div>
              </div>
            )}
          </section>

          {/* ================================================================= */}
          {/* RIGHT PAGE: 4x3 STANDING CONTACT-SHEET OF OTHER OUTFIT OPTIONS    */}
          {/* ================================================================= */}
          <section
            ref={gridSectionRef}
            aria-label="Lookbook Options Contact Sheet"
            className="relative bg-white flex flex-col justify-between px-4 sm:px-7 pt-4 sm:pt-5 pb-4 lg:min-h-0 lg:overflow-hidden scroll-mt-2"
          >
            {/* Top Editorial Running Header (Fit Check Outfits / Saved Locker Switcher + Action) */}
            <div className="flex items-center justify-between gap-2 shrink-0 pb-2.5">
              <div
                role="tablist"
                aria-label="Lookbook sections"
                className="flex flex-wrap items-center justify-center gap-4 mx-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'closet'}
                  onClick={() => {
                    onTickSound();
                    setActiveTab('closet');
                  }}
                  className={`pb-0.5 text-[12px] sm:text-[13px] font-mono-tabular font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'closet'
                      ? 'text-black border-b-[1.5px] border-black'
                      : 'text-neutral-400 hover:text-black'
                  }`}
                >
                  Outfits ({lookbookEntries.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'details'}
                  onClick={() => {
                    onTickSound();
                    setActiveTab('details');
                  }}
                  className={`pb-0.5 text-[12px] sm:text-[13px] font-mono-tabular font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === 'details'
                      ? 'text-black border-b-[1.5px] border-black'
                      : 'text-neutral-400 hover:text-black'
                  }`}
                >
                  Look Details
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'locker'}
                  onClick={() => {
                    onTickSound();
                    setActiveTab('locker');
                  }}
                  className={`pb-0.5 text-[12px] sm:text-[13px] font-mono-tabular font-bold uppercase tracking-[0.14em] whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    activeTab === 'locker'
                      ? 'text-black border-b-[1.5px] border-black'
                      : 'text-neutral-400 hover:text-black'
                  }`}
                >
                  <ShoppingBag className="w-3 h-3" />
                  <span>Bag ({unifiedBagCount})</span>
                </button>
              </div>

              {activeTab === 'locker' ? (
                <button
                  type="button"
                  onClick={() => {
                    onTickSound();
                    haptics.triggerTap();
                    setShowLockerPicker((prev) => !prev);
                  }}
                  className="shrink-0 inline-flex items-center gap-1 text-[12px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-800 hover:text-black cursor-pointer"
                >
                  {showLockerPicker ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">
                    {showLockerPicker ? 'Done' : 'Add Items'}
                  </span>
                </button>
              ) : (
                !(activeTab === 'closet' && savedLooks.length === 0) && (
                  <StudioTooltip
                    label="Save Current Studio Fit"
                    hint="Archive your Dress Up outfit into Saved Closet"
                    placement="bottom"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onTickSound();
                        haptics.triggerTap();
                        setShowSaveBar((prev) => !prev);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 text-[12px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-700 hover:text-black cursor-pointer"
                    >
                      {showSaveBar ? (
                        <X className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden sm:inline">Save Fit</span>
                    </button>
                  </StudioTooltip>
                )
              )}
            </div>

            {activeTab === 'details' && selectedLook && selectedValuation ? (
              <LookbookDetailsBoard
                lookName={selectedLook.name}
                seasonCode={selectedLook.seasonCode}
                creator={selectedLook.creator}
                editorialNote={selectedLook.editorialNote}
                pageNumber={selectedIndex + 1}
                colorwayId={selectedLook.colorwayId}
                backdropId={effectiveSelectedBackdropId}
                poseId={selectedLook.poseId}
                equippedItems={selectedLook.equippedItems}
                totalValue={selectedValuation.total}
                drip={selectedValuation.drip}
                lockerSet={lockerSet}
                onToggleLockerItem={onToggleLockerItem}
                onTryItem={(item) => {
                  haptics.triggerEquip();
                  onTryLockerItem(item);
                }}
                onSelectPreviewBackdrop={(id) => {
                  onTickSound();
                  haptics.triggerTap();
                  setPreviewBackdropOverride(id);
                }}
                onStyleLook={() => {
                  haptics.triggerEquip();
                  onLoadLookToDressUp({
                    ...selectedLook,
                    backdropId: effectiveSelectedBackdropId,
                  });
                }}
              />
            ) : activeTab === 'locker' ? (
              /* ============================================================= */
              /* UNIFIED BAG — OFFICIAL MERCH BAG + SAVED LOCKER PIECES        */
              /* ============================================================= */
              <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto editorial-scroll pr-0.5">
                {/* Official Merch Bag (items added from 3D Rack / Merch Store) */}
                {storefrontBagItems.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[12px] font-mono-tabular uppercase tracking-[0.14em] text-[#1B1815]">
                      <span className="font-bold">Official Merch Bag ({storefrontBagCount})</span>
                      <span className="font-extrabold">${storefrontBagSubtotal.toFixed(2)}</span>
                    </div>

                    <div className="divide-y divide-neutral-200/80 border border-neutral-200 rounded-xl overflow-hidden bg-white">
                      {storefrontBagItems.map((entry) => {
                        const unitPrice = getStorefrontEntryUnitPrice(entry);
                        const liveProduct = shopProducts.find((p) => p.itemId === entry.itemId);
                        const photoUrl = liveProduct?.imageUrl ?? getProductPhotoUrl(entry.itemId);
                        const wardrobeItem =
                          resolveWardrobeMeta(entry.itemId) ?? buildFallbackBagWardrobeItem(entry);
                        const isOnModel = activeBagModelSet.has(wardrobeItem.id);
                        return (
                          <div
                            key={entry.key}
                            className={`p-2.5 flex items-center gap-3 transition-colors ${
                              isOnModel ? 'bg-[#FAF7F0]/90' : 'hover:bg-neutral-50/80'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleBagItemOnModel(wardrobeItem)}
                              title={
                                isOnModel
                                  ? 'Wearing on model — tap to hide'
                                  : 'Tap to preview on model'
                              }
                              className="w-12 h-12 rounded-lg bg-[#FAF7F0] border border-neutral-200/80 flex items-center justify-center p-1 shrink-0 overflow-hidden cursor-pointer"
                            >
                              {photoUrl ? (
                                <img
                                  src={photoUrl}
                                  alt={entry.name}
                                  className="max-w-full max-h-full object-contain"
                                />
                              ) : (
                                <ItemArtwork
                                  itemId={entry.itemId}
                                  className="max-w-full max-h-full object-contain"
                                />
                              )}
                            </button>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#0A0A0A] truncate">
                                {entry.name}
                              </div>
                              <div className="text-[12px] font-mono-tabular text-neutral-600 mt-0.5">
                                Size {entry.size} · ${(unitPrice * entry.qty).toFixed(2)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-pressed={isOnModel}
                                onClick={() => handleToggleBagItemOnModel(wardrobeItem)}
                                className={`inline-flex items-center gap-1 h-7 px-2 border text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                                  isOnModel
                                    ? 'border-[#1B1815] bg-[#1B1815] text-white hover:bg-neutral-800'
                                    : 'border-[#1B1815] bg-white hover:bg-[#1B1815] hover:text-white text-[#1B1815]'
                                }`}
                              >
                                {isOnModel && <Check className="w-3 h-3 text-emerald-400" />}
                                <span>{isOnModel ? 'On Model' : 'Try On'}</span>
                              </button>
                              <div className="inline-flex items-center border border-neutral-200 rounded-md overflow-hidden bg-white">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onTickSound();
                                    setStorefrontBagItems(updateStorefrontBagItemQty(entry.key, -1));
                                  }}
                                  aria-label={`Decrease quantity for ${entry.name}`}
                                  className="w-6 h-7 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="min-w-[20px] text-center text-[11px] font-mono-tabular font-bold text-[#0A0A0A]">
                                  {entry.qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onTickSound();
                                    setStorefrontBagItems(updateStorefrontBagItemQty(entry.key, 1));
                                  }}
                                  aria-label={`Increase quantity for ${entry.name}`}
                                  className="w-6 h-7 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  onTickSound();
                                  setStorefrontBagItems(removeStorefrontBagItem(entry.key));
                                }}
                                aria-label={`Remove ${entry.name} size ${entry.size} from bag`}
                                className="w-7 h-7 border border-neutral-200 hover:border-rose-500 hover:text-rose-600 text-neutral-500 flex items-center justify-center rounded-md cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {storefrontCheckoutLines.length > 0 && (
                      <ShopCheckoutButton
                        products={shopProducts}
                        lines={storefrontCheckoutLines}
                        onStart={onTickSound}
                      />
                    )}
                  </div>
                )}

                {/* Saved Locker Bag Items List */}
                {lockerItems.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[12px] font-mono-tabular uppercase tracking-[0.14em] text-neutral-500">
                      <span>Saved Locker ({lockerItems.length})</span>
                      <span>Total ${lockerTotalValue.toLocaleString()}</span>
                    </div>

                    {onCheckoutLockerBag && (
                      <button
                        type="button"
                        onClick={() => {
                          onTickSound();
                          haptics.triggerBuy();
                          onCheckoutLockerBag();
                        }}
                        className="w-full h-10 px-4 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-xs font-mono-tabular font-extrabold uppercase tracking-[0.14em] flex items-center justify-between cursor-pointer transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <ShoppingBag className="w-3.5 h-3.5 text-[#8CF7BE]" />
                          <span>Checkout Saved Locker ({lockerItems.length})</span>
                        </span>
                        <span>${lockerTotalValue.toLocaleString()}</span>
                      </button>
                    )}

                    <div className="divide-y divide-neutral-200/80 border border-neutral-200 rounded-xl overflow-hidden bg-white">
                      {lockerItems.map((item) => {
                        const isOnModel = activeBagModelSet.has(item.id);
                        return (
                          <div
                            key={item.id}
                            className={`p-2.5 flex items-center gap-3 transition-colors ${
                              isOnModel ? 'bg-neutral-50/90' : 'hover:bg-neutral-50/70'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleBagItemOnModel(item)}
                              title={isOnModel ? 'Wearing on model — tap to hide' : 'Tap to preview on model'}
                              className="w-12 h-12 rounded-lg bg-neutral-100 border border-neutral-200/70 flex items-center justify-center p-1.5 shrink-0 cursor-pointer"
                            >
                              <ItemArtwork
                                itemId={item.id}
                                className="max-w-full max-h-full object-contain"
                              />
                            </button>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#0A0A0A] truncate">
                                {item.name}
                              </div>
                              <div className="text-[12px] font-mono-tabular text-neutral-500 uppercase tracking-wider mt-0.5">
                                {item.category} · ${item.price.toLocaleString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                aria-pressed={isOnModel}
                                onClick={() => handleToggleBagItemOnModel(item)}
                                className={`h-8 px-2.5 border text-[12px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isOnModel
                                    ? 'border-black bg-black text-white hover:bg-neutral-800'
                                    : 'border-black bg-white hover:bg-black hover:text-white text-black'
                                }`}
                              >
                                {isOnModel && <Check className="w-3 h-3 text-emerald-400" />}
                                <span>{isOnModel ? 'On Model' : 'Try On'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleLockerItem(item.id)}
                                aria-label={`Remove ${item.name} from Saved Locker`}
                                className="w-8 h-8 border border-neutral-200 hover:border-rose-500 hover:text-rose-600 text-neutral-500 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Browse & Pack Individual Pieces Into Saved Locker */}
                {(showLockerPicker || (lockerItems.length === 0 && storefrontBagItems.length === 0)) && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-600">
                        Add Pieces To Saved Locker ({WARDROBE_ITEMS.length})
                      </span>
                      {(lockerItems.length > 0 || storefrontBagItems.length > 0) && (
                        <button
                          type="button"
                          onClick={() => setShowLockerPicker(false)}
                          className="text-[12px] font-mono-tabular uppercase font-bold text-neutral-500 hover:text-black cursor-pointer"
                        >
                          Hide Catalog
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={lockerSearch}
                        onChange={(e) => setLockerSearch(e.target.value)}
                        placeholder="Search hoodies, shades, chains, caps, fits..."
                        aria-label="Search pieces to add to Saved Locker"
                        className="w-full h-9 pl-8 pr-8 border border-neutral-300 focus:border-black bg-white text-xs text-black placeholder:text-neutral-400 focus:outline-none"
                      />
                      {lockerSearch && (
                        <button
                          type="button"
                          onClick={() => setLockerSearch('')}
                          aria-label="Clear locker search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pb-2">
                      {filteredCatalogForLocker.slice(0, 24).map((item) => {
                        const inBag = lockerSet.has(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onToggleLockerItem(item.id)}
                            className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                              inBag
                                ? 'border-black bg-neutral-950 text-white'
                                : 'border-neutral-200 hover:border-black bg-neutral-50/70 hover:bg-white text-black'
                            }`}
                          >
                            <div className="w-full aspect-square rounded-lg bg-white flex items-center justify-center p-2 relative overflow-hidden">
                              <ItemArtwork
                                itemId={item.id}
                                className="max-w-full max-h-full object-contain"
                              />
                              <span
                                className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center ${
                                  inBag
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-black/80 text-white'
                                }`}
                              >
                                {inBag ? (
                                  <Check className="w-3 h-3" strokeWidth={2.8} />
                                ) : (
                                  <Plus className="w-3 h-3" strokeWidth={2.8} />
                                )}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold truncate leading-tight">
                                {item.name}
                              </div>
                              <div
                                className={`text-[12px] font-mono-tabular mt-0.5 ${
                                  inBag ? 'text-white/70' : 'text-neutral-500'
                                }`}
                              >
                                ${item.price.toLocaleString()}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {lockerItems.length > 0 && !showLockerPicker && (
                  <button
                    type="button"
                    onClick={() => {
                      onTickSound();
                      setShowLockerPicker(true);
                    }}
                    className="mt-1 h-10 w-full border border-dashed border-neutral-300 hover:border-black bg-neutral-50/60 hover:bg-white text-[13px] font-mono-tabular font-bold uppercase tracking-wider text-neutral-700 hover:text-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add More Individual Pieces</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Optional Minimal Inline Save Current Outfit Form */}
                {(showSaveBar || (activeTab === 'closet' && savedLooks.length === 0)) && (
                  <form
                    onSubmit={handleQuickSave}
                    className="mb-2.5 px-3 py-2 border border-neutral-200 bg-neutral-50/70 flex flex-wrap items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      maxLength={32}
                      value={quickName}
                      onChange={(e) => setQuickName(e.target.value)}
                      placeholder={`Name your ${currentSuit.name} fit (${currentEquippedItems.length} pcs)...`}
                      aria-label="Name current outfit to save"
                      className="flex-1 min-w-[140px] h-7 px-2 bg-white border border-neutral-300 text-[13px] font-medium text-black placeholder:text-neutral-400 focus:outline-none focus:border-black"
                    />
                    <label className="inline-flex items-center gap-1 text-[12px] font-mono-tabular uppercase text-neutral-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={quickPublish}
                        onChange={(e) => setQuickPublish(e.target.checked)}
                        className="w-3 h-3 accent-black cursor-pointer"
                      />
                      <span>Archive</span>
                    </label>
                    <button
                      type="submit"
                      className="h-7 px-3 bg-black text-white text-[12px] font-mono-tabular font-bold uppercase tracking-wider cursor-pointer hover:bg-neutral-800"
                    >
                      Save
                    </button>
                  </form>
                )}

                {/* Center 4-Column x 3-Row Pure White Standing Figure Contact Sheet */}
                <div className="relative flex-1 lg:min-h-0 flex items-center">
                  {activeList.length === 0 ? (
                    <div className="w-full text-center py-8">
                      <p className="text-xs font-mono-tabular uppercase tracking-widest text-neutral-400">
                        No saved looks yet
                      </p>
                    </div>
                  ) : (
                    <div className="w-full lg:h-full lg:overflow-y-auto editorial-scroll grid grid-cols-3 sm:grid-cols-4 auto-rows-[minmax(130px,1fr)] gap-x-2 gap-y-3 py-1 lg:pr-2.5">
                      {activeList.map((entry, idx) => {
                        const isSelected = selectedLook?.id === entry.id;
                        return (
                          <button
                            key={entry.id}
                            ref={(el) => {
                              thumbRefs.current[entry.id] = el;
                            }}
                            type="button"
                            onClick={() => handleSelectContactLook(entry.id)}
                            aria-pressed={isSelected}
                            title={`${entry.name} (${entry.creator})`}
                            className={`group relative flex flex-col items-center justify-end pt-1 pb-1.5 cursor-pointer transition-all rounded-lg ${
                              isSelected
                                ? 'opacity-100 bg-neutral-100/75 ring-1 ring-black/15'
                                : 'opacity-80 hover:opacity-100 hover:bg-neutral-50'
                            }`}
                          >
                            <div
                              className={`relative w-full flex-1 min-h-[108px] flex items-end justify-center transition-transform duration-200 ${
                                isSelected
                                  ? 'scale-[1.06]'
                                  : 'group-hover:scale-[1.04]'
                              }`}
                            >
                              <LookbookFigureThumb
                                equippedItems={entry.equippedItems}
                                colorwayId={entry.colorwayId}
                                modelBaseId={entry.modelBaseId ?? modelBaseId}
                                angle="front"
                                poseId={entry.poseId}
                                alt={entry.name}
                              />
                            </div>

                            {/* Ultra-Minimal Editorial Hairline Selection Indicator */}
                            <div className="mt-1 flex flex-col items-center justify-center">
                              <span
                                className={`font-mono-tabular text-[11px] tracking-[0.14em] transition-colors ${
                                  isSelected
                                    ? 'font-bold text-black'
                                    : 'text-neutral-400 group-hover:text-neutral-700'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {isSelected ? (
                                <motion.span
                                  layoutId="lookbook-active-ink"
                                  transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                                  className="w-4 h-[1.5px] bg-black mt-0.5 rounded-full"
                                />
                              ) : (
                                <span className="w-4 h-[1.5px] mt-0.5" aria-hidden="true" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Iconic Minimal Vertical Editorial Symbol on Far-Right Margin */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:flex flex-col items-center justify-center gap-1 pl-1 text-black select-none shrink-0"
                  >
                    <span className="text-[13px] font-black leading-none tracking-tighter">
                      ×
                    </span>
                    <span className="text-[13px] font-black leading-none tracking-tighter">
                      ×
                    </span>
                    <span className="text-[13px] font-black leading-none tracking-tighter">
                      ×
                    </span>
                  </div>
                </div>

                {/* Bottom Centered Luxury Editorial Designer Note, Quick Locker Piece Chips & Folio Footer */}
                <div className="shrink-0 pt-2.5">
                  <div className="flex justify-center mb-1.5 text-neutral-700">
                    <EditorialStitchDivider className="w-36 h-3.5" />
                  </div>

                  {selectedLook && (
                    <div className="space-y-1.5">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.p
                          key={selectedLook.id}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          className="max-w-[460px] mx-auto text-center text-[12px] sm:text-[13px] leading-relaxed text-neutral-800"
                        >
                          {selectedLook.editorialNote}
                          {selectedPieceNames.length > 0 && (
                            <span className="text-neutral-500">
                              {' '}
                              — Tap any piece below to pack into Saved Locker.
                            </span>
                          )}
                        </motion.p>
                      </AnimatePresence>

                      {selectedLook.itemIds.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {selectedLook.itemIds.map((id) => {
                            const piece = getItemById(id);
                            if (!piece) return null;
                            const inLocker = lockerSet.has(id);
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => onToggleLockerItem(id)}
                                className={`px-2 py-0.5 text-[12px] font-mono-tabular font-semibold inline-flex items-center gap-1 border cursor-pointer transition-colors ${
                                  inLocker
                                    ? 'bg-black text-white border-black'
                                    : 'bg-white hover:bg-neutral-100 text-neutral-700 border-neutral-300'
                                }`}
                              >
                                {inLocker ? (
                                  <Check className="w-2.5 h-2.5 text-emerald-400" />
                                ) : (
                                  <Plus className="w-2.5 h-2.5" />
                                )}
                                <span className="max-w-[120px] truncate">{piece.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-between text-[12px] font-mono-tabular text-neutral-400">
                    <span className="w-4" aria-hidden="true" />
                    <span className="italic font-serif text-neutral-600">
                      TheWclubbiggs Archive
                    </span>
                    <span className="font-bold text-neutral-700">
                      {String(activeList.length).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
