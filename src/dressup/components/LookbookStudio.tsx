import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Link2,
  Plus,
  Share2,
  Shirt,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  BackdropId,
  EquippedItem,
  ModelPoseId,
  SuitColorwayId,
} from '../types/wardrobe';
import {
  BASE_FIGURE_PRICE,
  getBackdropById,
  getColorwayById,
  getItemById,
} from '../data/wardrobe';
import {
  LookbookEntry,
  SavedCustomLook,
  SEEDED_LOOKBOOK_ENTRIES,
} from '../data/lookbook';
import { encodeFitToUrl } from '../utils/fitShareLink';
import { calculateDripStats } from '../utils/dripMeter';
import { isFlatLayPiece } from '../utils/flatLayExtractor';
import { AnimatePresence, motion } from 'motion/react';
import { ItemArtwork } from './ItemArtwork';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { LookbookFigureThumb } from './LookbookFigureThumb';
import {
  AtelierCrestMark,
  CouturePatternWatermark,
  EditorialStitchDivider,
  TailorHangerIllustration,
} from './AtelierIllustrations';
import { StudioTooltip } from './StudioTooltip';
import { useHaptics } from '../hooks/useHaptics';

interface LookbookStudioProps {
  savedLooks: SavedCustomLook[];
  votedIds: string[];
  currentColorwayId: SuitColorwayId;
  currentBackdropId: BackdropId;
  currentEquippedItems: EquippedItem[];
  onSaveCurrentLook: (name: string, publishToVoting: boolean) => void;
  onDeleteSavedLook: (lookId: string) => void;
  onTogglePublishLook: (lookId: string) => void;
  onToggleVote: (entryId: string) => void;
  onLoadLookToDressUp: (look: {
    colorwayId: SuitColorwayId;
    backdropId: BackdropId;
    itemIds: string[];
    poseId?: ModelPoseId;
    name?: string;
  }) => void;
  onBuyLook: (look: {
    colorwayId: SuitColorwayId;
    backdropId: BackdropId;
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
  itemIds: string[];
  equippedItems: EquippedItem[];
  totalVotes: number;
  isSavedCloset?: boolean;
  publishedToVoting?: boolean;
  isUserSubmitted?: boolean;
}

function buildEquippedList(itemIds: string[]): EquippedItem[] {
  return itemIds
    .map((id, idx) => {
      const meta = getItemById(id);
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
  savedLooks,
  votedIds,
  currentColorwayId,
  currentBackdropId,
  currentEquippedItems,
  onSaveCurrentLook,
  onDeleteSavedLook,
  onTogglePublishLook,
  onToggleVote,
  onLoadLookToDressUp,
  onBuyLook,
  onShareLookToSocial,
  onTickSound,
}) => {
  const haptics = useHaptics();
  const [activeTab, setActiveTab] = useState<'voting' | 'closet'>('voting');
  const [selectedId, setSelectedId] = useState<string>(
    SEEDED_LOOKBOOK_ENTRIES[0].id
  );
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPublish, setQuickPublish] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const votedSet = useMemo(() => new Set(votedIds), [votedIds]);

  const rankedVotingEntries: UnifiedLookbookItem[] = useMemo(() => {
    const userPublished: LookbookEntry[] = savedLooks
      .filter((look) => look.publishedToVoting)
      .map((look) => ({
        id: look.id,
        name: look.name,
        creator: '@you',
        editorialNote: `Custom studio look curated in ${
          getColorwayById(look.colorwayId).name
        } tailoring with ${look.itemIds.length} styled archive pieces.`,
        poseId: 'relaxed-stand' as ModelPoseId,
        colorwayId: look.colorwayId,
        backdropId: look.backdropId,
        itemIds: look.itemIds,
        baseVotes: 1,
        createdAt: look.createdAt,
        isUserSubmitted: true,
      }));

    return [...userPublished, ...SEEDED_LOOKBOOK_ENTRIES]
      .map((entry, idx) => ({
        id: entry.id,
        name: entry.name,
        creator: entry.creator,
        seasonCode:
          entry.seasonCode || `LOOK ${String(idx + 1).padStart(2, '0')}`,
        editorialNote:
          entry.editorialNote ||
          `Curated ${
            getColorwayById(entry.colorwayId).name
          } editorial look styled for TheWclubbiggs Autumn / Winter 26 Archive.`,
        poseId: (entry.poseId ?? 'relaxed-stand') as ModelPoseId,
        colorwayId: entry.colorwayId,
        backdropId: entry.backdropId,
        itemIds: entry.itemIds,
        equippedItems: buildEquippedList(entry.itemIds),
        totalVotes: entry.baseVotes + (votedSet.has(entry.id) ? 1 : 0),
        isUserSubmitted: entry.isUserSubmitted,
      }))
      .sort((a, b) => b.totalVotes - a.totalVotes);
  }, [savedLooks, votedSet]);

  const closetEntries: UnifiedLookbookItem[] = useMemo(() => {
    return savedLooks.map((look, idx) => ({
      id: look.id,
      name: look.name,
      creator: '@you',
      seasonCode: `MY LOOK ${String(idx + 1).padStart(2, '0')}`,
      editorialNote: `Personal closet archive saved ${look.createdAt}. Styled in ${
        getColorwayById(look.colorwayId).name
      } with ${look.itemIds.length} curated pieces ready to remix or shop IRL.`,
      poseId: 'relaxed-stand' as ModelPoseId,
      colorwayId: look.colorwayId,
      backdropId: look.backdropId,
      itemIds: look.itemIds,
      equippedItems: buildEquippedList(look.itemIds),
      totalVotes: 1 + (votedSet.has(look.id) ? 1 : 0),
      isSavedCloset: true,
      publishedToVoting: look.publishedToVoting,
      isUserSubmitted: true,
    }));
  }, [savedLooks, votedSet]);

  const activeList = activeTab === 'voting' ? rankedVotingEntries : closetEntries;

  // Keep selected look valid whenever switching tabs or deleting a saved look
  useEffect(() => {
    if (activeList.length === 0) return;
    if (!activeList.some((item) => item.id === selectedId)) {
      setSelectedId(activeList[0].id);
    }
  }, [activeList, selectedId]);

  const selectedLook = useMemo(() => {
    return activeList.find((item) => item.id === selectedId) ?? activeList[0] ?? null;
  }, [activeList, selectedId]);

  const selectedValuation = useMemo(() => {
    if (!selectedLook) return null;
    return computeLookValuation(
      selectedLook.colorwayId,
      selectedLook.backdropId,
      selectedLook.itemIds
    );
  }, [selectedLook]);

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
    return selectedLook.equippedItems.filter((eq) => !isFlatLayPiece(eq.itemId));
  }, [selectedLook]);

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
                  <span className="font-mono-tabular text-[10px] font-bold tracking-[0.2em] uppercase text-neutral-500 hidden sm:inline">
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
                  className="lg:hidden h-7 px-2 border border-neutral-300 hover:border-black bg-white text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-neutral-800 inline-flex items-center gap-1 cursor-pointer transition-colors"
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
                        className={`h-7 px-2.5 text-[10px] font-mono-tabular font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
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
                        className={`h-7 px-2.5 inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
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
            {activeList.length > 1 && (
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

            {/* Giant Unobstructed Editorial Hero Figure with Fluid Lookbook Page-Turn Glide */}
            <div className="relative flex-1 min-h-0 flex items-end justify-center px-2 pt-1 pb-20 sm:pb-24">
              {selectedLook ? (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={selectedLook.id}
                    initial={{ opacity: 0, x: slideDir * 24, scale: 0.985 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -slideDir * 20, scale: 0.988 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 32, mass: 0.85 }}
                    className="relative h-full w-full flex items-end justify-center"
                  >
                    <div className="relative h-[96%] aspect-[3/5] max-w-full flex items-end justify-center">
                      <VirtualTryOnHeroCanvas
                        equippedItems={selectedLook.equippedItems}
                        colorwayId={selectedLook.colorwayId}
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
                  <TailorHangerIllustration className="w-24 h-24 text-neutral-800 mb-2" />
                  <p className="font-display font-bold text-sm text-neutral-900">
                    Your Saved Closet is empty
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-1">
                    Tap Save Fit on the right page to archive your current styled outfit here.
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Editorial Caption, Valuation & Clean Action Bar */}
            {selectedLook && selectedValuation && (
              <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white/95 to-transparent pt-8 pb-3 sm:pb-4 px-4 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-500">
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
                    <StudioTooltip
                      label="Style in Studio"
                      hint="Load this outfit & pose into Dress Up"
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          haptics.triggerEquip();
                          onLoadLookToDressUp(selectedLook);
                        }}
                        className="h-8 px-3 border border-black bg-white hover:bg-neutral-100 text-[11px] font-bold uppercase tracking-wider text-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>Style</span>
                      </button>
                    </StudioTooltip>

                    <StudioTooltip
                      label="Shop This Look IRL"
                      hint="Open partner affiliate storefront & checkout"
                      placement="top"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          haptics.triggerBuy();
                          onBuyLook(selectedLook);
                        }}
                        className="h-8 px-3 bg-black hover:bg-neutral-800 text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Shop</span>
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
                <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tabular text-neutral-400">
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
            {/* Top Editorial Running Header (Centered Season/Tab Switcher + Right Save Action) */}
            <div className="flex items-center justify-between gap-2 shrink-0 pb-2.5">
              <div
                role="tablist"
                aria-label="Lookbook sections"
                className="flex items-center gap-4 mx-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'voting'}
                  onClick={() => {
                    onTickSound();
                    setActiveTab('voting');
                  }}
                  className={`pb-0.5 text-[10px] sm:text-[11px] font-mono-tabular font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                    activeTab === 'voting'
                      ? 'text-black border-b-[1.5px] border-black'
                      : 'text-neutral-400 hover:text-black'
                  }`}
                >
                  Autumn / Winter 26 ({rankedVotingEntries.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'closet'}
                  onClick={() => {
                    onTickSound();
                    setActiveTab('closet');
                  }}
                  className={`pb-0.5 text-[10px] sm:text-[11px] font-mono-tabular font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                    activeTab === 'closet'
                      ? 'text-black border-b-[1.5px] border-black'
                      : 'text-neutral-400 hover:text-black'
                  }`}
                >
                  Saved Closet ({savedLooks.length})
                </button>
              </div>

              {!(activeTab === 'closet' && savedLooks.length === 0) && (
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
                    className="shrink-0 inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-neutral-700 hover:text-black cursor-pointer"
                  >
                    {showSaveBar ? (
                      <X className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">Save Fit</span>
                  </button>
                </StudioTooltip>
              )}
            </div>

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
                  className="flex-1 min-w-[140px] h-7 px-2 bg-white border border-neutral-300 text-[11px] font-medium text-black placeholder:text-neutral-400 focus:outline-none focus:border-black"
                />
                <label className="inline-flex items-center gap-1 text-[10px] font-mono-tabular uppercase text-neutral-700 cursor-pointer select-none">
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
                  className="h-7 px-3 bg-black text-white text-[10px] font-mono-tabular font-bold uppercase tracking-wider cursor-pointer hover:bg-neutral-800"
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
                            angle="front"
                            poseId={entry.poseId}
                            alt={entry.name}
                          />
                        </div>

                        {/* Ultra-Minimal Editorial Hairline Selection Indicator */}
                        <div className="mt-1 flex flex-col items-center justify-center">
                          <span
                            className={`font-mono-tabular text-[9px] tracking-[0.14em] transition-colors ${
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
                <span className="text-[11px] font-black leading-none tracking-tighter">
                  ×
                </span>
                <span className="text-[11px] font-black leading-none tracking-tighter">
                  ×
                </span>
                <span className="text-[11px] font-black leading-none tracking-tighter">
                  ×
                </span>
              </div>
            </div>

            {/* Bottom Centered Luxury Editorial Designer Note, Stitch Motif & Folio Footer */}
            <div className="shrink-0 pt-2.5">
              <div className="flex justify-center mb-1.5 text-neutral-700">
                <EditorialStitchDivider className="w-36 h-3.5" />
              </div>

              {selectedLook && (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={selectedLook.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="max-w-[460px] mx-auto text-center text-[10px] sm:text-[11px] leading-relaxed text-neutral-800"
                  >
                    {selectedLook.editorialNote}
                    {selectedPieceNames.length > 0 && (
                      <span className="text-neutral-500">
                        {' '}
                        — Featuring {selectedPieceNames.slice(0, 4).join(', ')}.
                      </span>
                    )}
                  </motion.p>
                </AnimatePresence>
              )}

              <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono-tabular text-neutral-400">
                <span className="w-4" aria-hidden="true" />
                <span className="italic font-serif text-neutral-600">
                  TheWclubbiggs Archive
                </span>
                <span className="font-bold text-neutral-700">
                  {String(activeList.length).padStart(2, '0')}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
