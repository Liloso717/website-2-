import { MERCH_BODY_SHAPES } from '../data/productArt';
import React from 'react';
import { motion } from 'motion/react';
import { EquippedItem, SlotKey, WardrobeItem } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import { IrlModelLook } from '../data/irlModels';
import { ItemArtwork } from './ItemArtwork';

interface IrlBodyAnchor {
  x: number;
  y: number;
  widthPct: number;
  zIndex: number;
  rotation?: number;
}

/**
 * Calibrated body anchors for the Broadway Night Fit IRL model photo
 * (aspect ratio 2:3, model centered around x=44.5%, head y=30-37%,
 * torso y=41-58%, hips/jeans y=58-87%, boots y=87-92%).
 */
function getIrlModelAnchor(
  item: WardrobeItem,
  freeIndex: number
): IrlBodyAnchor {
  if (item.id === 'wcb-some-smooth') {
    return { x: 59.5, y: 49.5, widthPct: 11.5, zIndex: 31, rotation: -10 };
  }
  const lower = item.name.toLowerCase();

  // Official Printful merch worn as virtual pieces
  const merchShape = MERCH_BODY_SHAPES[item.id];
  if (merchShape === 'waistband') {
    return { x: 44.5, y: 56.8, widthPct: 19, zIndex: 20 };
  }
  if (merchShape === 'neck-triangle') {
    return { x: 44.5, y: 39.8, widthPct: 15, zIndex: 26 };
  }

  if (item.merchCategory === 'socks' || lower.includes('sock')) {
    return { x: 45, y: 83.5, widthPct: 16, zIndex: 14 };
  }
  if (item.merchCategory === 'underwear' || lower.includes('brief')) {
    return { x: 44.5, y: 61, widthPct: 18, zIndex: 13 };
  }
  if (item.merchCategory === 'scarves' || lower.includes('scarf') || lower.includes('stole')) {
    return { x: 44.5, y: 40.5, widthPct: 22, zIndex: 26 };
  }
  if (item.merchCategory === 'shorts' || (item.slot === 'bottoms' && lower.includes('short'))) {
    return { x: 44.5, y: 66.5, widthPct: 24, zIndex: 16 };
  }

  const slotMap: Record<SlotKey, IrlBodyAnchor> = {
    wings: { x: 44, y: 46, widthPct: 58, zIndex: 6 },
    'tattoo-chest': { x: 44.5, y: 44, widthPct: 22, zIndex: 12 },
    'tattoo-sleeve': { x: 34, y: 48, widthPct: 12, zIndex: 12 },
    'tattoo-neck': { x: 44.5, y: 38.5, widthPct: 10, zIndex: 13 },
    'tattoo-hand': { x: 56.5, y: 53, widthPct: 10, zIndex: 13 },
    socks: { x: 45, y: 83.5, widthPct: 16, zIndex: 14 },
    bottoms: { x: 44, y: 73, widthPct: 26, zIndex: 15 },
    shoes: { x: 47, y: 88.5, widthPct: 23, zIndex: 17 },
    shirt: { x: 44, y: 48, widthPct: 27, zIndex: 19 },
    belt: { x: 44.5, y: 58, widthPct: 18, zIndex: 21 },
    outer: { x: 43.5, y: 49, widthPct: 37, zIndex: 23 },
    chain: { x: 44.5, y: 42.5, widthPct: 16, zIndex: 25 },
    face: { x: 44.5, y: 36.2, widthPct: 10, zIndex: 27 },
    eyewear: { x: 44.5, y: 33.7, widthPct: 11.5, zIndex: 28 },
    hat: { x: 44.5, y: 29.8, widthPct: 17.5, zIndex: 30 },
    wrist: { x: 31.5, y: 43.5, widthPct: 9.5, zIndex: 29, rotation: -12 },
    ring: { x: 58, y: 48.5, widthPct: 7.5, zIndex: 29 },
    bag: { x: 60, y: 58, widthPct: 19, zIndex: 27 },
    free: {
      x: freeIndex % 2 === 0 ? 73 : 20,
      y: 44 + (freeIndex % 3) * 16,
      widthPct: 20,
      zIndex: 31,
    },
  };

  return slotMap[item.slot] ?? slotMap.free;
}

interface IrlModelDressedPhotoProps {
  look: IrlModelLook;
  equippedItems: EquippedItem[];
  className?: string;
  compact?: boolean;
  inBag?: boolean;
  onProductShowcaseClick?: (look: IrlModelLook) => void;
}

/**
 * Renders the IRL model photo inside a locked 2:3 coordinate frame with any
 * selected Wardrobe clothing & accessories layered directly onto the model's body.
 */
export const IrlModelDressedPhoto: React.FC<IrlModelDressedPhotoProps> = ({
  look,
  equippedItems,
  className = '',
  compact = false,
  inBag = false,
  onProductShowcaseClick,
}) => {
  let freeCounter = 0;
  const isClickableShowcase = Boolean(look.isProductShowcase && onProductShowcaseClick);
  const showcaseItem = look.isProductShowcase
    ? getItemById(look.hotspots[0]?.itemId ?? '')
    : undefined;

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center overflow-hidden select-none ${
        look.isProductShowcase ? 'bg-[#FAF7F2]' : 'bg-[#121110]'
      } ${className}`}
    >
      {/* Locked 2:3 aspect frame so every garment coordinate aligns pixel-for-pixel on mobile & desktop */}
      <div
        role={isClickableShowcase ? 'button' : undefined}
        tabIndex={isClickableShowcase ? 0 : undefined}
        aria-label={
          isClickableShowcase
            ? `Add ${showcaseItem?.name ?? look.title} ($${showcaseItem?.price ?? 8}) to bag for checkout`
            : undefined
        }
        onClick={
          isClickableShowcase
            ? (e) => {
                e.stopPropagation();
                onProductShowcaseClick?.(look);
              }
            : undefined
        }
        onKeyDown={
          isClickableShowcase
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onProductShowcaseClick?.(look);
                }
              }
            : undefined
        }
        className={`relative h-full max-w-full aspect-[2/3] overflow-hidden ${
          look.isProductShowcase
            ? `bg-white flex flex-col items-center justify-between gap-1.5 p-2 sm:p-3 ${
                isClickableShowcase ? 'cursor-pointer group' : ''
              }`
            : ''
        }`}
      >
        <div
          className={
            look.isProductShowcase
              ? 'flex-1 min-h-0 w-full flex items-center justify-center'
              : 'w-full h-full'
          }
        >
          <img
            src={look.photoSrc}
            alt={`${look.title} — IRL Model`}
            referrerPolicy="no-referrer"
            draggable={false}
            className={`w-full h-full select-none block transition-transform duration-200 ${
              look.isProductShowcase
                ? 'object-contain group-hover:scale-[1.02]'
                : 'object-cover'
            }`}
          />
        </div>

        {isClickableShowcase && !compact && (
          <div className="pointer-events-none shrink-0 flex justify-center">
            <span className="px-3 py-1 rounded-full bg-[#111111]/92 text-white text-[11px] sm:text-xs font-extrabold tracking-tight shadow-sm flex items-center gap-1.5 font-mono-tabular">
              <span>
                {inBag ? 'In Bag · Checkout' : 'Tap to Add to Bag'}
              </span>
              {showcaseItem && (
                <span className="text-[#8CF7BE]">
                  ${showcaseItem.price.toLocaleString()}
                </span>
              )}
            </span>
          </div>
        )}

        {/* Live Equipped Clothing & Accessories Layered on the IRL Model */}
        {!look.isProductShowcase &&
          equippedItems.map((eq) => {
          const meta = getItemById(eq.itemId);
          if (!meta) return null;
          const idx = meta.slot === 'free' ? freeCounter++ : 0;
          const anchor = getIrlModelAnchor(meta, idx);
          const rot = (anchor.rotation ?? 0) + (eq.rotation ?? 0);

          return (
            <motion.div
              key={eq.instanceId}
              initial={compact ? false : { opacity: 0, scale: 0.72 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              style={{
                left: `${anchor.x}%`,
                top: `${anchor.y}%`,
                width: `${anchor.widthPct}%`,
                zIndex: anchor.zIndex,
                transform: `translate(-50%, -50%) rotate(${rot}deg) scaleX(${
                  eq.flipped ? -1 : 1
                })`,
              }}
              className="pointer-events-none absolute"
            >
              <ItemArtwork
                itemId={eq.itemId}
                onBody
                className="w-full h-auto block drop-shadow-[0_6px_14px_rgba(0,0,0,0.52)]"
              />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
