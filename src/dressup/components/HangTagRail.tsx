import React, { useMemo, useRef, useState } from 'react';
import { ArrowBigUp, ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { WardrobeItem } from '../types/wardrobe';
import { ItemArtwork } from './ItemArtwork';
import { isMobileOrLowMemDevice } from '../utils/mobilePerf';
import type { PieceVoteTotalsMap } from '../../utils/pieceRankings';

interface HangTagRailProps {
  /** Ordered pieces to hang along the looping rail (active look pieces first) */
  items: WardrobeItem[];
  /** Item IDs currently equipped on the active/served look */
  equippedIds: Set<string>;
  /** Saved favorite item IDs */
  favoriteIds?: string[];
  onToggleFavorite?: (itemId: string) => void;
  pieceVoteTotals?: PieceVoteTotalsMap;
  votedPieceIds?: string[];
  pendingPieceVoteId?: string | null;
  onTogglePieceVote?: (itemId: string) => void;
  /** Continuous lockstep horizontal pixel offset driven by queue drag/scroll or hero spin */
  lockstepOffsetPx: number;
  /** Optional callback when the user directly drags or wheels the rail to scroll in lockstep */
  onRailScrollDelta?: (deltaPx: number) => void;
  /** Quick tap to equip/toggle piece */
  onEquipItem: (item: WardrobeItem) => void;
  /** Optional title tag on left end of rail */
  railLabel?: string;
  compact?: boolean;
}

const TAG_SLOT_WIDTH = 104;

/**
 * Brushed-chrome garment rail with physical die-cut hang-tags hanging on braided cord & eyelets.
 * - Loops infinitely in lockstep with queue scroll / hero spin
 * - Tags physically sway (pendulum rotateZ) proportional to rail velocity
 * - Press & HOLD any hang-tag to lift and inspect the piece up close
 * - Drag & drop any hang-tag straight onto the hero stage, or tap to equip
 */
export const HangTagRail: React.FC<HangTagRailProps> = ({
  items,
  equippedIds,
  favoriteIds = [],
  onToggleFavorite,
  pieceVoteTotals = {},
  votedPieceIds = [],
  pendingPieceVoteId = null,
  onTogglePieceVote,
  lockstepOffsetPx,
  onRailScrollDelta,
  onEquipItem,
  railLabel = 'LOOK RAIL',
  compact = false,
}) => {
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const votedPieceSet = useMemo(() => new Set(votedPieceIds), [votedPieceIds]);
  const [internalDragOffset, setInternalDragOffset] = useState(0);

  const railDragRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    moved: boolean;
    axisLocked: 'x' | 'y' | null;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);

  const safeItems = useMemo(() => (items.length > 0 ? items : []), [items]);
  const singleSetWidth = Math.max(TAG_SLOT_WIDTH, safeItems.length * TAG_SLOT_WIDTH);

  // Repeat 3 sets so the rail loops seamlessly with zero edge gaps at any scroll offset
  const tripledItems = useMemo(
    () => [...safeItems, ...safeItems, ...safeItems],
    [safeItems]
  );

  const combinedOffset = lockstepOffsetPx + internalDragOffset;

  // Wrapped modulo offset inside the middle copy [singleSetWidth .. 2 * singleSetWidth)
  const wrappedMod = ((combinedOffset % singleSetWidth) + singleSetWidth) % singleSetWidth;
  const translateX = -(singleSetWidth + wrappedMod);

  const nudgeRail = (direction: -1 | 1) => {
    const stepPx = direction * TAG_SLOT_WIDTH * 2;
    if (onRailScrollDelta) {
      onRailScrollDelta(stepPx);
    } else {
      setInternalDragOffset((prev) => prev + stepPx);
    }
  };

  const handleTagClick = (item: WardrobeItem) => {
    if (Date.now() < suppressClickUntilRef.current) {
      return;
    }
    onEquipItem(item);
  };

  const handleRailWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;
    if (onRailScrollDelta) {
      onRailScrollDelta(delta * 0.65);
    } else {
      setInternalDragOffset((prev) => prev + delta * 0.65);
    }
  };

  const handleRailPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // On desktop mouse, preserve native HTML5 drag-and-drop on hang-tag cards;
    // on touch/pen devices, distinguish vertical scroll vs horizontal rail swipe.
    if (
      e.pointerType === 'mouse' &&
      (e.target as HTMLElement).closest('[data-hang-tag="true"]')
    ) {
      return;
    }
    if ((e.target as HTMLElement).closest('button')) return;
    railDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      moved: false,
      axisLocked: null,
    };
  };

  const handleRailPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = railDragRef.current;
    if (!drag) return;
    const totalDx = Math.abs(e.clientX - drag.startX);
    const totalDy = Math.abs(e.clientY - drag.startY);

    if (drag.axisLocked === null) {
      if (totalDy > 6 && totalDy > totalDx) {
        suppressClickUntilRef.current = Date.now() + 350;
        railDragRef.current = null;
        return;
      }
      if (totalDx > 6 && totalDx >= totalDy) {
        drag.axisLocked = 'x';
        drag.moved = true;
        suppressClickUntilRef.current = Date.now() + 350;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on touch devices
        }
      } else {
        return;
      }
    }

    const dx = e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    if (onRailScrollDelta) {
      onRailScrollDelta(-dx);
    } else {
      setInternalDragOffset((prev) => prev - dx);
    }
  };

  const handleRailPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (railDragRef.current) {
      if (railDragRef.current.moved) {
        suppressClickUntilRef.current = Date.now() + 350;
      }
      railDragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  if (safeItems.length === 0) return null;

  return (
    <div
      onWheel={handleRailWheel}
      onPointerDown={handleRailPointerDown}
      onPointerMove={handleRailPointerMove}
      onPointerUp={handleRailPointerUp}
      onPointerCancel={handleRailPointerUp}
      className="relative w-full select-none touch-pan-y"
    >
      {/* Clean Minimal Brushed-Chrome Garment Rail Bar */}
      <div className="relative h-2.5 w-full rounded-full chrome-rail-bar z-10" />

      {/* Looping Hang-Tag Track */}
      <div
        className={`relative w-full overflow-hidden ${
          compact ? 'pt-1 pb-2' : 'pt-1.5 pb-2.5'
        }`}
      >
        {/* Soft Side Edge Vignettes + Effortless Prev/Next Scroll Buttons */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 z-20 bg-gradient-to-r from-[#f4eee0] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 z-20 bg-gradient-to-l from-[#f4eee0] to-transparent"
        />

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            nudgeRail(-1);
          }}
          aria-label="Scroll garment rail left"
          className="sims4-btn absolute left-1 top-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full flex items-center justify-center text-[#1B1815] hover:text-black cursor-pointer opacity-90 hover:opacity-100 transition-opacity"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            nudgeRail(1);
          }}
          aria-label="Scroll garment rail right"
          className="sims4-btn absolute right-1 top-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full flex items-center justify-center text-[#1B1815] hover:text-black cursor-pointer opacity-90 hover:opacity-100 transition-opacity"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div
          style={{
            transform: `translate3d(${translateX}px, 0, 0)`,
            willChange: 'transform',
          }}
          className="flex items-start"
        >
          {tripledItems.map((item, idx) => {
            const isEquipped = equippedIds.has(item.id);

            return (
              <div
                key={`${item.id}-${idx}`}
                style={{ width: TAG_SLOT_WIDTH }}
                className="shrink-0 flex flex-col items-center px-1.5"
              >
                {/* Metal Ring + String hanging down from Brass Rail */}
                <div className="w-2.5 h-2.5 -mt-1.5 rounded-full border-2 border-[#7C6643] bg-[#FAF3E1] z-10" />
                <div className="w-px h-2.5 bg-[#7C6643]/75" />

                {/* Die-Cut Hang-Tag Card */}
                <div
                  data-hang-tag="true"
                  draggable={!isMobileOrLowMemDevice()}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', item.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => handleTagClick(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEquipItem(item);
                    }
                  }}
                  className={`relative w-full rounded-2xl p-1.5 flex flex-col items-center cursor-grab active:cursor-grabbing ${
                    isEquipped
                      ? 'sims4-active-cyan'
                      : 'hang-tag-card'
                  }`}
                  title={`${item.name} ($${item.price.toLocaleString()}) — Drag onto hero or click to equip`}
                >
                  {/* Brass Grommet Hole at Top of Hang-Tag */}
                  <div
                    className={`w-2.5 h-2.5 rounded-full border-2 mb-1 ${
                      isEquipped
                        ? 'border-[#0D2F8A] bg-[#34C786]'
                        : 'border-[#B9AA8F] bg-[#F4EEE0]'
                    }`}
                  />

                  {/* Upvote Toggle on Hang-Tag */}
                  {onTogglePieceVote && (() => {
                    const voteCount = pieceVoteTotals[item.id] ?? 0;
                    const isUpvoted = votedPieceSet.has(item.id);
                    return (
                      <button
                        type="button"
                        disabled={pendingPieceVoteId === item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePieceVote(item.id);
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        aria-label={
                          isUpvoted
                            ? `Remove upvote from ${item.name} (${voteCount})`
                            : `Upvote ${item.name} (${voteCount})`
                        }
                        aria-pressed={isUpvoted}
                        title={isUpvoted ? `Upvoted (${voteCount})` : `Upvote (${voteCount})`}
                        className={`absolute top-1 left-1 z-10 h-5 px-1 rounded-full inline-flex items-center gap-0.5 text-[9.5px] font-mono-tabular font-black border transition-colors cursor-pointer ${
                          isUpvoted
                            ? 'bg-[#FFD23F] text-[#1B1815] border-[#1E1B18]'
                            : 'bg-white/90 text-[#4B4135] border-[#1E1B18]/15 hover:bg-[#FFD23F]/45 hover:text-[#1B1815]'
                        }`}
                      >
                        <ArrowBigUp
                          className={`w-2.5 h-2.5 ${isUpvoted ? 'fill-[#1B1815]' : ''}`}
                        />
                        {voteCount > 0 && <span>{voteCount}</span>}
                      </button>
                    );
                  })()}

                  {/* Favorite Heart Toggle on Hang-Tag */}
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label={
                        favoriteSet.has(item.id)
                          ? `Remove ${item.name} from favorites`
                          : `Save ${item.name} to favorites`
                      }
                      aria-pressed={favoriteSet.has(item.id)}
                      className={`absolute top-1 right-1 z-10 w-5 h-5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        favoriteSet.has(item.id)
                          ? 'text-rose-500 bg-rose-50'
                          : 'text-slate-400 hover:text-rose-500'
                      }`}
                    >
                      <Heart
                        className={`w-3 h-3 ${
                          favoriteSet.has(item.id) ? 'fill-rose-500 text-rose-500' : ''
                        }`}
                      />
                    </button>
                  )}

                  {/* Piece Artwork */}
                  <div className={`${compact ? 'w-11 h-11' : 'w-13 h-13'} flex items-center justify-center`}>
                    <ItemArtwork itemId={item.id} className="w-full h-full pointer-events-none" />
                  </div>

                  {/* Hang-Tag Typography + Micro Barcode */}
                  <div className="mt-1 w-full text-center">
                    <div className="text-[12px] font-bold text-[#1B1815] truncate leading-tight">
                      {item.name}
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-0.5 px-0.5">
                      <span className="text-[11px] font-mono-tabular font-semibold text-[#5E5242]">
                        ${item.price.toLocaleString()}
                      </span>
                      {isEquipped && (
                        <span className="w-2 h-2 rounded-full bg-[#34C786] ring-1 ring-[#0D2F8A]" />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
