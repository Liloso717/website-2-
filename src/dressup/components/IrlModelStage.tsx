import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  MapPin,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  getItemById,
  getItemPartnerListing,
} from '../data/wardrobe';
import { IRL_MODEL_LOOKS, IrlModelLook } from '../data/irlModels';
import { WardrobeItem } from '../types/wardrobe';
import { ItemArtwork } from './ItemArtwork';
import { SizeMeasurementsCard } from './SizeMeasurementsCard';

export interface IrlCheckoutSelection {
  look: IrlModelLook;
  itemIds: string[];
  /** Size picked per item before checkout, carried into the invoice */
  sizes?: Record<string, string>;
}

interface IrlModelStageProps {
  activeLookId: string;
  onSelectLookId: (lookId: string) => void;
  onSwitchToAvatar: () => void;
  onBuyIrlItems: (selection: IrlCheckoutSelection) => void;
  onTryLookOnAvatar: (itemIds: string[]) => void;
  onTickSound: () => void;
}

export const IrlModelStage: React.FC<IrlModelStageProps> = ({
  activeLookId,
  onSelectLookId,
  onSwitchToAvatar,
  onBuyIrlItems,
  onTryLookOnAvatar,
  onTickSound,
}) => {
  const activeLook = useMemo(
    () => IRL_MODEL_LOOKS.find((l) => l.id === activeLookId) ?? IRL_MODEL_LOOKS[0],
    [activeLookId]
  );

  const lookItems = useMemo(() => {
    return activeLook.hotspots
      .map((hotspot, index) => {
        const item = getItemById(hotspot.itemId);
        if (!item) return null;
        return {
          index: index + 1,
          hotspot,
          item,
          listing: getItemPartnerListing(item),
        };
      })
      .filter(
        (
          entry
        ): entry is {
          index: number;
          hotspot: IrlModelLook['hotspots'][number];
          item: WardrobeItem;
          listing: ReturnType<typeof getItemPartnerListing>;
        } => entry !== null
      );
  }, [activeLook]);

  const [focusedItemId, setFocusedItemId] = useState<string | null>(
    () => lookItems[0]?.item.id ?? null
  );
  const [selectedBagIds, setSelectedBagIds] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [showPins, setShowPins] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setFocusedItemId(lookItems[0]?.item.id ?? null);
    setSelectedBagIds([]);
    setImgFailed(false);
  }, [activeLook.id]);

  const fullFitTotal = useMemo(
    () => lookItems.reduce((sum, entry) => sum + entry.item.price, 0),
    [lookItems]
  );

  const selectedBagTotal = useMemo(
    () =>
      lookItems
        .filter((entry) => selectedBagIds.includes(entry.item.id))
        .reduce((sum, entry) => sum + entry.item.price, 0),
    [lookItems, selectedBagIds]
  );

  const handleToggleBagItem = (itemId: string) => {
    onTickSound();
    setSelectedBagIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleFocusHotspot = (itemId: string) => {
    onTickSound();
    setFocusedItemId(itemId);
    const el = cardRefs.current[itemId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const checkoutItemIds =
    selectedBagIds.length > 0
      ? selectedBagIds
      : lookItems.map((entry) => entry.item.id);

  const checkoutTotal =
    selectedBagIds.length > 0 ? selectedBagTotal : fullFitTotal;

  return (
    <div className="flex-1 md:min-h-0 flex flex-col md:flex-row gap-2.5 md:overflow-hidden">
      {/* LEFT: 100% UNOBSTRUCTED FULL-BODY IRL MODEL PHOTO STAGE */}
      <div
        className={`relative h-[400px] sm:h-[460px] shrink-0 md:h-auto md:flex-1 md:min-h-[420px] min-w-0 w-full rounded-2xl sm:rounded-3xl overflow-hidden border border-[#1B1815]/15 select-none flex items-center justify-center ${
          activeLook.isProductShowcase ? 'bg-white p-3' : 'bg-[#121110]'
        }`}
      >
        {!imgFailed ? (
          <img
            src={activeLook.photoSrc}
            alt={`${activeLook.title} — IRL Model`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#1D1A17] text-[#FAF3E1] p-6 text-center">
            <Camera className="w-7 h-7 opacity-70" />
            <div className="text-sm font-bold">{activeLook.title}</div>
            <p className="text-xs text-[#FAF3E1]/70 max-w-xs">
              Select any garment in the Shop IRL panel to purchase physical pieces.
            </p>
          </div>
        )}

        {/* Optional Garment Pins (Hidden by default so ZERO HUD covers the model) */}
        {showPins &&
          lookItems.map(({ index, hotspot, item }) => {
            const isFocused = focusedItemId === item.id;
            const isSelected = selectedBagIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleFocusHotspot(item.id)}
                aria-label={`Inspect ${item.name} ($${item.price})`}
                style={{
                  left: `${hotspot.xPct}%`,
                  top: `${hotspot.yPct}%`,
                }}
                className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full transition-transform duration-150 cursor-pointer ${
                  isFocused
                    ? 'scale-105 bg-white text-[#111111] pl-1.5 pr-2.5 py-1 shadow-[0_6px_18px_rgba(0,0,0,0.45)] ring-2 ring-[#111111]'
                    : 'bg-[#111111]/82 hover:bg-white hover:text-[#111111] text-white w-7 h-7 justify-center border border-white/80 shadow-[0_4px_12px_rgba(0,0,0,0.4)]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-extrabold tabular-nums inline-flex items-center justify-center shrink-0 ${
                    isSelected || isFocused
                      ? 'bg-[#111111] text-white'
                      : 'bg-transparent text-current'
                  }`}
                >
                  {isSelected ? <Check className="w-3 h-3" strokeWidth={3} /> : index}
                </span>
                {isFocused && (
                  <span className="text-[13px] font-bold whitespace-nowrap leading-none">
                    {hotspot.label} · ${item.price}
                  </span>
                )}
              </button>
            );
          })}
      </div>

      {/* RIGHT: SHOP THIS IRL LOOK PANEL (DIRECT IRL BUYING + PARTNER LINKS) */}
      <aside
        aria-label="Shop IRL Look"
        className="w-full md:w-[350px] lg:w-[392px] shrink-0 md:flex-none md:min-h-0 md:h-full rounded-2xl sm:rounded-3xl bg-[#FAF7F2] border border-[#1B1815]/14 flex flex-col overflow-hidden"
      >
        {/* Panel Header + IRL Look Switcher */}
        <div className="px-4 py-3 border-b border-[#1B1815]/10 bg-white space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display font-extrabold text-sm sm:text-[15px] text-[#111111] truncate">
                {activeLook.title}
              </h3>
              <p className="text-[13px] text-[#5C554C] truncate">
                {activeLook.location} · {lookItems.length} IRL pieces
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onTickSound();
                  setShowPins((prev) => !prev);
                }}
                aria-pressed={showPins}
                className={`h-8 px-2.5 rounded-lg border text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  showPins
                    ? 'bg-[#111111] border-[#111111] text-white'
                    : 'bg-[#FAF7F2] border-[#1B1815]/15 text-[#111111] hover:bg-[#EFE9DF]'
                }`}
              >
                <MapPin className="w-3 h-3" />
                <span>Tags</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onTickSound();
                  onTryLookOnAvatar(lookItems.map((entry) => entry.item.id));
                }}
                className="h-8 px-2.5 rounded-lg border border-[#1B1815]/15 bg-[#FAF7F2] hover:bg-[#EFE9DF] text-[13px] font-bold text-[#111111] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Avatar</span>
              </button>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Select IRL model look"
            className={`grid gap-1 p-1 rounded-xl bg-[#F2ECE2] ${
              IRL_MODEL_LOOKS.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
            }`}
          >
            {IRL_MODEL_LOOKS.map((look) => {
              const active = look.id === activeLook.id;
              return (
                <button
                  key={look.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    onTickSound();
                    onSelectLookId(look.id);
                  }}
                  className={`h-7 px-2 rounded-lg text-[13px] font-bold whitespace-nowrap truncate transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-white'
                      : 'text-[#4F4840] hover:text-[#111111]'
                  }`}
                >
                  {look.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable IRL Garment List */}
        <div className="flex-1 min-h-0 overflow-y-auto sims4-scroll divide-y divide-[#1B1815]/10">
          {lookItems.map(({ index, item, listing }) => {
            const isFocused = focusedItemId === item.id;
            const isInBag = selectedBagIds.includes(item.id);
            const chosenSize = selectedSizes[item.id] ?? listing.sizes[0] ?? 'OS';

            return (
              <div
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                onClick={() => setFocusedItemId(item.id)}
                className={`p-3.5 transition-colors cursor-pointer ${
                  isFocused ? 'bg-white' : 'bg-[#FAF7F2] hover:bg-white/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Numbered Studio Artwork Thumbnail */}
                  <div className="relative w-16 h-16 rounded-xl bg-[#F2ECE2] border border-[#1B1815]/10 p-1.5 flex items-center justify-center shrink-0">
                    <ItemArtwork itemId={item.id} className="w-full h-full" />
                    <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#111111] text-white text-[11px] font-extrabold tabular-nums flex items-center justify-center">
                      {index}
                    </span>
                  </div>

                  {/* Clean Metadata + Price */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#111111] leading-snug truncate">
                          {item.name}
                        </div>
                        <div className="text-[13px] text-[#665E54] truncate mt-0.5">
                          {listing.brand} · {listing.stockLabel}
                        </div>
                      </div>
                      <div className="font-mono text-[13px] font-bold text-[#111111] tabular-nums shrink-0">
                        ${item.price.toLocaleString()}
                      </div>
                    </div>

                    {/* Size Selector */}
                    {listing.sizes.length > 1 && (
                      <div
                        className="mt-2 flex items-center gap-1 flex-wrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {listing.sizes.slice(0, 5).map((size) => {
                          const activeSize = chosenSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              onClick={() => {
                                onTickSound();
                                setSelectedSizes((prev) => ({
                                  ...prev,
                                  [item.id]: size,
                                }));
                              }}
                              className={`h-6 min-w-[26px] px-1.5 rounded text-[12px] font-bold transition-colors cursor-pointer ${
                                activeSize
                                  ? 'bg-[#111111] text-white'
                                  : 'bg-[#ECE6DC] text-[#3F3A34] hover:bg-[#E1D9CC]'
                              }`}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Auto-Displayed Measurements for Selected Size */}
                    <SizeMeasurementsCard
                      item={item}
                      selectedSize={chosenSize}
                      theme="editorial"
                      compact
                      className="mt-2"
                    />

                    {/* Direct IRL Purchase Controls */}
                    <div
                      className="mt-2.5 flex items-center gap-1.5 flex-wrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onBuyIrlItems({
                            look: activeLook,
                            itemIds: [item.id],
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-[#111111] hover:bg-black text-white text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <ShoppingBag className="w-3 h-3 shrink-0" />
                        <span>Buy IRL</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleBagItem(item.id)}
                        className={`h-8 px-2.5 rounded-lg border text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                          isInBag
                            ? 'bg-[#E6F7EE] border-[#1F7A4D]/40 text-[#125132]'
                            : 'bg-white border-[#1B1815]/15 text-[#111111] hover:bg-[#F2ECE2]'
                        }`}
                      >
                        {isInBag ? (
                          <>
                            <Check className="w-3 h-3 shrink-0" />
                            <span>Selected</span>
                          </>
                        ) : (
                          <span>+ Bundle</span>
                        )}
                      </button>

                      {listing.fulfillmentType === 'partner-affiliate' && (
                        <a
                          href={listing.affiliateUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-2.5 rounded-lg text-[13px] font-semibold text-[#5C554C] hover:text-[#111111] inline-flex items-center gap-0.5 whitespace-nowrap transition-colors"
                        >
                          <span>{listing.retailer}</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Bottom IRL Checkout Bar */}
        <div className="p-3.5 border-t border-[#1B1815]/12 bg-white space-y-2 shrink-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5C554C]">
              {selectedBagIds.length > 0
                ? `${selectedBagIds.length} selected IRL ${
                    selectedBagIds.length === 1 ? 'piece' : 'pieces'
                  }`
                : `Full IRL fit (${lookItems.length} pieces)`}
            </span>
            <span className="font-mono font-bold text-sm text-[#111111] tabular-nums">
              ${checkoutTotal.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onBuyIrlItems({
                  look: activeLook,
                  itemIds: checkoutItemIds,
                })
              }
              className="flex-1 h-10 px-4 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>
                {selectedBagIds.length > 0
                  ? `Checkout IRL (${selectedBagIds.length})`
                  : activeLook.isProductShowcase
                  ? 'Buy Product IRL'
                  : 'Buy Full Fit IRL'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTickSound();
                onSwitchToAvatar();
              }}
              className="h-10 px-3 rounded-xl border border-[#1B1815]/15 bg-[#FAF7F2] hover:bg-[#EFE9DF] text-[#111111] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Avatar
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
