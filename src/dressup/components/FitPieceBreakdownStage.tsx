import React, { useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { ArrowBigUp, Check, Layers, Plus, Sparkles } from 'lucide-react';
import {
  EquippedItem,
  ModelPoseId,
  PresetLook,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import { getItemById, PRESET_LOOKS } from '../data/wardrobe';
import { AvatarModelBaseId } from '../utils/modelBaseExtractor';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { ItemArtwork } from './ItemArtwork';
import type { PieceVoteTotalsMap } from '../../utils/pieceRankings';

interface FitPieceBreakdownStageProps {
  modelBaseId: AvatarModelBaseId;
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
  poseId: ModelPoseId;
  digitalTwin?: DigitalTwinConfig | null;
  pieceVoteTotals?: PieceVoteTotalsMap;
  votedPieceIds?: string[];
  pendingPieceVoteId?: string | null;
  onTogglePieceVote?: (itemId: string) => void;
  onTogglePiece: (item: WardrobeItem) => void;
  onEquipFullSet?: (preset: PresetLook) => void;
  onExitBreakdown: () => void;
}

interface BreakdownSlotEntry {
  item: WardrobeItem;
  calloutLabel: string;
  isEquipped: boolean;
}

const BASE3_LEFT_IDS = [
  'navy-ny-cap',
  'iced-gold-pendant',
  'gold-diamond-watch',
] as const;

const BASE3_RIGHT_IDS = [
  'grey-zip-sweatshirt',
  'green-plaid-shorts',
  'white-af1-sneakers',
] as const;

const BASE2_LEFT_IDS = ['amber-wrap-shades', 'mrbiggs-bust-chain'] as const;
const BASE2_RIGHT_IDS = [
  'stripe-halfzip',
  'plaid-shorts',
  'white-hightops',
] as const;

const BASE4_LEFT_IDS = [
  'tiger-615-cap',
  'amber-wrap-shades',
  'iced-gold-pendant',
  'gold-diamond-watch',
] as const;

const BASE4_RIGHT_IDS = [
  'tiger-jersey-white-blue-red',
  'tiger-615-pants',
  'tiger-615-sneakers',
] as const;

const BASE5_LEFT_IDS = [
  'amber-wrap-shades',
  'iced-gold-pendant',
  'gold-diamond-watch',
] as const;

const BASE5_RIGHT_NAVY_IDS = [
  'titan-615-jersey-white',
  'biggs-flame-pants-navy',
] as const;

const BASE5_RIGHT_SKY_IDS = [
  'titan-615-jersey-white',
  'biggs-flame-pants-sky',
] as const;

const CALLOUT_LABELS: Record<string, string> = {
  'navy-ny-cap': 'NAVY CAP',
  'iced-gold-pendant': 'CUSTOM GOLD PENDANT',
  'gold-diamond-watch': 'GOLD DIAMOND WATCH',
  'grey-zip-sweatshirt': 'GREY ZIP SWEATSHIRT',
  'green-plaid-shorts': 'PLAID SHORTS',
  'white-af1-sneakers': 'WHITE SNEAKERS',
  'tiger-615-cap': '615 TIGER SNAPBACK',
  'tiger-jersey-white-blue-red': '615 TIGER JERSEY',
  'tiger-615-pants': '615 TIGER TRACK PANTS',
  'tiger-615-sneakers': '615 TIGER SNEAKERS',
  'titan-615-jersey-white': 'WHITE TITAN UP 615 JERSEY',
  'biggs-flame-pants-royal': '717 FLAME PANTS · ROYAL',
  'biggs-flame-pants-navy': '717 FLAME PANTS · NAVY',
  'biggs-flame-pants-sky': '717 FLAME PANTS · SKY BLUE',
};

const LEFT_SLOTS = new Set(['hat', 'eyewear', 'face', 'chain', 'wrist', 'ring', 'belt']);

function formatShortPrice(price: number): string {
  if (price >= 1000) {
    const k = price / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `$${price}`;
}

export const FitPieceBreakdownStage: React.FC<FitPieceBreakdownStageProps> = ({
  modelBaseId,
  equippedItems,
  colorwayId,
  poseId,
  digitalTwin = null,
  pieceVoteTotals = {},
  votedPieceIds = [],
  pendingPieceVoteId = null,
  onTogglePieceVote,
  onTogglePiece,
  onEquipFullSet,
  onExitBreakdown,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onExitBreakdown();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExitBreakdown]);

  const equippedIds = useMemo(
    () => new Set(equippedItems.map((eq) => eq.itemId)),
    [equippedItems]
  );
  const votedPieceSet = useMemo(() => new Set(votedPieceIds), [votedPieceIds]);

  const { leftPieces, rightPieces, breakdownTitle, matchingPreset } = useMemo(() => {
    const toEntry = (id: string): BreakdownSlotEntry | null => {
      const item = getItemById(id);
      if (!item) return null;
      return {
        item,
        calloutLabel: CALLOUT_LABELS[id] ?? item.name.toUpperCase(),
        isEquipped: equippedIds.has(id),
      };
    };

    // If user has custom equipped items, break down the live equipped fit cleanly left vs right
    const equippedMetas = equippedItems
      .map((eq) => getItemById(eq.itemId))
      .filter((m): m is WardrobeItem => Boolean(m));

    if (equippedMetas.length > 0 && modelBaseId !== 'base-3') {
      const left: BreakdownSlotEntry[] = [];
      const right: BreakdownSlotEntry[] = [];
      const seen = new Set<string>();
      for (const item of equippedMetas) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        const entry: BreakdownSlotEntry = {
          item,
          calloutLabel: CALLOUT_LABELS[item.id] ?? item.name.toUpperCase(),
          isEquipped: true,
        };
        if (LEFT_SLOTS.has(item.slot)) {
          left.push(entry);
        } else {
          right.push(entry);
        }
      }
      // Rebalance if one side is empty
      while (left.length === 0 && right.length > 1) {
        const moved = right.shift();
        if (moved) left.push(moved);
      }
      while (right.length === 0 && left.length > 1) {
        const moved = left.pop();
        if (moved) right.push(moved);
      }
      return {
        leftPieces: left.slice(0, 4),
        rightPieces: right.slice(0, 4),
        breakdownTitle: 'Current Fit Breakdown',
        matchingPreset: null as PresetLook | null,
      };
    }

    if (modelBaseId === 'base-4') {
      const left = BASE4_LEFT_IDS.map(toEntry).filter(
        (e): e is BreakdownSlotEntry => e !== null
      );
      const right = BASE4_RIGHT_IDS.map(toEntry).filter(
        (e): e is BreakdownSlotEntry => e !== null
      );
      const preset =
        PRESET_LOOKS.find((p) => p.id === 'tiger-615-full-fit') ?? null;
      return {
        leftPieces: left,
        rightPieces: right,
        breakdownTitle: 'Base #4 TSU 615 Breakdown',
        matchingPreset: preset,
      };
    }

    if (modelBaseId === 'base-5' || modelBaseId === 'base-5-sky') {
      const left = BASE5_LEFT_IDS.map(toEntry).filter(
        (e): e is BreakdownSlotEntry => e !== null
      );
      const rightIds =
        modelBaseId === 'base-5-sky'
          ? BASE5_RIGHT_SKY_IDS
          : BASE5_RIGHT_NAVY_IDS;
      const right = rightIds
        .map(toEntry)
        .filter((e): e is BreakdownSlotEntry => e !== null);
      const preset =
        PRESET_LOOKS.find((p) => p.id === 'titan-white-flame-fit') ?? null;
      return {
        leftPieces: left,
        rightPieces: right,
        breakdownTitle:
          modelBaseId === 'base-5-sky'
            ? 'Base #5 Sky Blue Flame Breakdown'
            : 'Base #5 Navy Flame Breakdown',
        matchingPreset: preset,
      };
    }

    if (modelBaseId === 'base-2' || modelBaseId === 'base-2-amber') {
      const left = BASE2_LEFT_IDS.map(toEntry).filter(
        (e): e is BreakdownSlotEntry => e !== null
      );
      const right = BASE2_RIGHT_IDS.map(toEntry).filter(
        (e): e is BreakdownSlotEntry => e !== null
      );
      const preset =
        PRESET_LOOKS.find((p) => p.id === 'street-stripe-fit') ?? null;
      return {
        leftPieces: left,
        rightPieces: right,
        breakdownTitle: 'Base #2 Piece Breakdown',
        matchingPreset: preset,
      };
    }

    // Default & Base #3: signature 6-piece Iced Medallion Breakdown matching IMG_4085
    const left = BASE3_LEFT_IDS.map(toEntry).filter(
      (e): e is BreakdownSlotEntry => e !== null
    );
    const right = BASE3_RIGHT_IDS.map(toEntry).filter(
      (e): e is BreakdownSlotEntry => e !== null
    );
    const preset =
      PRESET_LOOKS.find((p) => p.id === 'iced-medallion-fit') ?? null;
    return {
      leftPieces: left,
      rightPieces: right,
      breakdownTitle:
        modelBaseId === 'base-3'
          ? 'Base #3 Piece Breakdown'
          : 'Iced Medallion Piece Breakdown',
      matchingPreset: preset,
    };
  }, [equippedItems, equippedIds, modelBaseId]);

  const allPieces = useMemo(
    () => [...leftPieces, ...rightPieces],
    [leftPieces, rightPieces]
  );

  const allPresetEquipped = Boolean(
    matchingPreset && matchingPreset.itemIds.every((id) => equippedIds.has(id))
  );

  const renderCalloutPiece = (
    entry: BreakdownSlotEntry,
    side: 'left' | 'right'
  ) => {
    const isLeft = side === 'left';
    const voteCount = pieceVoteTotals[entry.item.id] ?? 0;
    const isUpvoted = votedPieceSet.has(entry.item.id);
    return (
      <div
        key={entry.item.id}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onTogglePiece(entry.item);
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTogglePiece(entry.item);
          }
        }}
        title={
          entry.isEquipped
            ? `Remove ${entry.item.name}`
            : `Try on ${entry.item.name}`
        }
        className={`group w-full flex items-center gap-1.5 md:gap-2 rounded-2xl px-1.5 py-1 transition-all cursor-pointer text-left ${
          isLeft ? 'flex-row justify-end' : 'flex-row-reverse justify-end'
        } ${
          entry.isEquipped
            ? 'bg-white/95 ring-1 ring-[#111111]/25 shadow-sm'
            : 'hover:bg-white/75'
        }`}
      >
        {/* Piece flat-lay cutout */}
        <div className="relative w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 lg:w-24 lg:h-24 shrink-0 flex items-center justify-center">
          <ItemArtwork
            itemId={entry.item.id}
            className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
          />
          <span
            className={`absolute -top-0.5 ${
              isLeft ? '-left-0.5' : '-right-0.5'
            } w-4 h-4 rounded-full flex items-center justify-center border transition-colors ${
              entry.isEquipped
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white/90 text-[#111111] border-[#1B1815]/20 opacity-0 group-hover:opacity-100'
            }`}
          >
            {entry.isEquipped ? (
              <Check className="w-2.5 h-2.5" strokeWidth={3} />
            ) : (
              <Plus className="w-2.5 h-2.5" strokeWidth={3} />
            )}
          </span>
        </div>

        {/* Hairline callout dot + leader line */}
        <div
          aria-hidden="true"
          className={`hidden md:flex items-center shrink-0 ${
            isLeft ? 'flex-row' : 'flex-row-reverse'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#111111]" />
          <span className="w-5 lg:w-7 h-[1.5px] bg-[#111111]/75" />
        </div>

        {/* Editorial uppercase label + price + upvote */}
        <div
          className={`min-w-0 flex flex-col ${
            isLeft ? 'items-start text-left' : 'items-end text-right'
          }`}
        >
          <span className="text-[10px] sm:text-[11px] lg:text-xs font-black tracking-[0.04em] leading-tight text-[#111111] uppercase">
            {entry.calloutLabel}
          </span>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-[#6B6258] tabular-nums">
              {formatShortPrice(entry.item.price)}
            </span>
            {onTogglePieceVote && (
              <button
                type="button"
                disabled={pendingPieceVoteId === entry.item.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePieceVote(entry.item.id);
                }}
                aria-label={
                  isUpvoted
                    ? `Remove upvote from ${entry.item.name} (${voteCount})`
                    : `Upvote ${entry.item.name} (${voteCount})`
                }
                aria-pressed={isUpvoted}
                className={`h-5 px-1.5 rounded-full inline-flex items-center gap-0.5 text-[10px] font-mono-tabular font-black border transition-colors cursor-pointer ${
                  isUpvoted
                    ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18]'
                    : 'bg-white text-[#4B4135] border-[#1E1B18]/20 hover:bg-[#FFD23F]/45 hover:text-[#1B1815]'
                }`}
              >
                <ArrowBigUp className={`w-3 h-3 ${isUpvoted ? 'fill-[#1B1815]' : ''}`} />
                <span>{voteCount}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <motion.div
      key={`breakdown-${modelBaseId}`}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative w-full h-full flex flex-col overflow-hidden select-none bg-[#FFFFFF]/95"
    >
      {/* DESKTOP / TABLET: Editorial 3-Column Breakdown (Left Pieces — Center Model — Right Pieces) */}
      <div className="hidden sm:grid flex-1 min-h-0 w-full grid-cols-[minmax(0,1.05fr)_minmax(150px,0.9fr)_minmax(0,1.05fr)] items-center gap-1 md:gap-2 px-2 md:px-4 py-2 overflow-hidden">
        <div className="h-full flex flex-col justify-evenly gap-1 min-w-0">
          {leftPieces.map((entry) => renderCalloutPiece(entry, 'left'))}
        </div>

        <div className="relative h-full w-full flex items-center justify-center min-h-0">
          <VirtualTryOnHeroCanvas
            equippedItems={equippedItems}
            colorwayId={colorwayId}
            angle="front"
            poseId={poseId}
            digitalTwin={digitalTwin}
            modelBaseId={modelBaseId}
            className="w-full h-full"
          />
        </div>

        <div className="h-full flex flex-col justify-evenly gap-1 min-w-0">
          {rightPieces.map((entry) => renderCalloutPiece(entry, 'right'))}
        </div>
      </div>

      {/* MOBILE: Center Model Top + Clean 2-Column Interactive Piece Grid Below (Zero Overlap) */}
      <div className="sm:hidden flex-1 min-h-0 flex flex-col overflow-hidden px-2 pt-1.5 pb-1 gap-1.5">
        <div className="relative h-[46%] min-h-[150px] w-full flex items-center justify-center shrink-0">
          <VirtualTryOnHeroCanvas
            equippedItems={equippedItems}
            colorwayId={colorwayId}
            angle="front"
            poseId={poseId}
            digitalTwin={digitalTwin}
            modelBaseId={modelBaseId}
            className="w-full h-full"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-2 gap-1.5 pb-1">
          {allPieces.map((entry) => {
            const voteCount = pieceVoteTotals[entry.item.id] ?? 0;
            const isUpvoted = votedPieceSet.has(entry.item.id);
            return (
              <div
                key={entry.item.id}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePiece(entry.item);
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onTogglePiece(entry.item);
                  }
                }}
                className={`flex items-center gap-2 p-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  entry.isEquipped
                    ? 'bg-[#111111]/5 border-[#111111]/40'
                    : 'bg-white border-[#1B1815]/12 hover:border-[#1B1815]/30'
                }`}
              >
                <div className="w-11 h-11 shrink-0 flex items-center justify-center">
                  <ItemArtwork
                    itemId={entry.item.id}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-black tracking-wide leading-tight text-[#111111] uppercase line-clamp-2">
                    {entry.calloutLabel}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] font-bold text-[#6B6258] tabular-nums">
                    <span className="truncate">
                      {formatShortPrice(entry.item.price)}
                      {entry.isEquipped ? ' · On' : ''}
                    </span>
                    {onTogglePieceVote && (
                      <button
                        type="button"
                        disabled={pendingPieceVoteId === entry.item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePieceVote(entry.item.id);
                        }}
                        aria-label={
                          isUpvoted
                            ? `Remove upvote from ${entry.item.name} (${voteCount})`
                            : `Upvote ${entry.item.name} (${voteCount})`
                        }
                        aria-pressed={isUpvoted}
                        className={`h-5 px-1.5 rounded-full inline-flex items-center gap-0.5 text-[10px] font-mono-tabular font-black border shrink-0 transition-colors cursor-pointer ${
                          isUpvoted
                            ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18]'
                            : 'bg-white text-[#4B4135] border-[#1E1B18]/20'
                        }`}
                      >
                        <ArrowBigUp className={`w-2.5 h-2.5 ${isUpvoted ? 'fill-[#1B1815]' : ''}`} />
                        <span>{voteCount}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Slim Bottom Summary Strip Strictly Below Breakdown (Zero Model Overlap) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-20 w-full shrink-0 border-t border-[#1B1815]/10 bg-white/95 px-2.5 py-1.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Layers className="w-3.5 h-3.5 text-[#111111] shrink-0" />
          <span className="text-[11px] font-extrabold text-[#111111] truncate">
            {breakdownTitle}
          </span>
          <span className="text-[11px] font-bold text-[#6B6258] whitespace-nowrap shrink-0">
            · {allPieces.length} pieces
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {matchingPreset && onEquipFullSet && !allPresetEquipped && (
            <button
              type="button"
              onClick={() => onEquipFullSet(matchingPreset)}
              className="h-7 px-2.5 rounded-full bg-[#111111] hover:bg-[#2A2622] text-white text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>Wear All {matchingPreset.itemIds.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExitBreakdown}
            className="h-7 px-2.5 rounded-full bg-[#1B1815]/8 hover:bg-[#1B1815]/14 text-[#111111] text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            360° View
          </button>
        </div>
      </div>
    </motion.div>
  );
};
