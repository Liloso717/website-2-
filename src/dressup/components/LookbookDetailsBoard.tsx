import React from 'react';
import { Check, Plus } from 'lucide-react';
import {
  BackdropId,
  EquippedItem,
  ModelPoseId,
  SuitColorwayId,
  WardrobeItem,
} from '../types/wardrobe';
import {
  BACKDROPS,
  getBackdropById,
  getColorwayById,
  getItemById,
  getItemPartnerListing,
} from '../data/wardrobe';
import { DripStats } from '../utils/dripMeter';
import { ItemArtwork } from './ItemArtwork';
import { LookbookFigureThumb } from './LookbookFigureThumb';

interface LookbookDetailsBoardProps {
  lookName: string;
  seasonCode: string;
  creator: string;
  editorialNote: string;
  pageNumber?: number;
  colorwayId: SuitColorwayId;
  backdropId: BackdropId;
  poseId: ModelPoseId;
  equippedItems: EquippedItem[];
  totalValue: number;
  drip: DripStats;
  lockerSet: Set<string>;
  onToggleLockerItem: (itemId: string) => void;
  onTryItem: (item: WardrobeItem) => void;
  onSelectPreviewBackdrop: (backdropId: BackdropId) => void;
  onStyleLook: () => void;
}

const SOME_SMOOTH_IMG =
  '/assets/aistudio/694DAA63-5396-46BF-9C5D-4037AA1AA627_ed88099f.webp';
const TEAL_CAR_IMG = '/assets/aistudio/IMG_4102_c7b19ce2.jpeg';
const MAYBACH_IMG =
  '/assets/aistudio/3AC3B5CB-D374-4D3B-9A4D-A03E7100AFC8_9f7fd380.webp';

/**
 * Editorial Magazine Page — Lookbook Detail Sheet styled like a printed
 * luxury fashion publication page with Playfair Display serif headlines,
 * drop-cap notes, 1px hairline rules, numbered figure plates, and print credits.
 */
export const LookbookDetailsBoard: React.FC<LookbookDetailsBoardProps> = ({
  lookName,
  seasonCode,
  creator,
  editorialNote,
  pageNumber = 1,
  colorwayId,
  backdropId,
  poseId,
  equippedItems,
  totalValue,
  drip,
  lockerSet,
  onToggleLockerItem,
  onTryItem,
  onSelectPreviewBackdrop,
  onStyleLook,
}) => {
  const colorway = getColorwayById(colorwayId);
  const backdrop = getBackdropById(backdropId);
  const carBackdrops = BACKDROPS.filter((b) => b.isCar);
  const pageFolio = String(pageNumber).padStart(2, '0');

  const items: WardrobeItem[] = equippedItems
    .map((eq) => getItemById(eq.itemId))
    .filter((x): x is WardrobeItem => Boolean(x));

  const apparelItem =
    items.find(
      (i) => i.slot === 'bottoms' || i.slot === 'outer' || i.slot === 'shirt'
    ) ??
    items[0] ??
    null;

  const pendantOrChainItem =
    items.find(
      (i) =>
        i.id !== apparelItem?.id &&
        (i.slot === 'chain' || i.category === 'bling' || i.slot === 'hat')
    ) ??
    items.find((i) => i.id !== apparelItem?.id) ??
    null;

  const footwearItem =
    items.find(
      (i) =>
        i.id !== apparelItem?.id &&
        i.id !== pendantOrChainItem?.id &&
        (i.slot === 'shoes' || i.slot === 'socks' || i.slot === 'bottoms')
    ) ??
    items.find(
      (i) => i.id !== apparelItem?.id && i.id !== pendantOrChainItem?.id
    ) ??
    null;

  const watchOrAccentItem =
    items.find(
      (i) =>
        i.id !== apparelItem?.id &&
        i.id !== pendantOrChainItem?.id &&
        i.id !== footwearItem?.id &&
        (i.slot === 'wrist' ||
          i.slot === 'ring' ||
          i.slot === 'eyewear' ||
          i.category === 'bling')
    ) ??
    items.find(
      (i) =>
        i.id !== apparelItem?.id &&
        i.id !== pendantOrChainItem?.id &&
        i.id !== footwearItem?.id
    ) ??
    getItemById('gold-diamond-watch') ??
    null;

  const someSmoothItem = getItemById('wcb-some-smooth') ?? null;

  const activeCarSideImg =
    backdrop.id === 'car-teal-supercar' ? TEAL_CAR_IMG : MAYBACH_IMG;
  const activeCarMacroImg =
    backdrop.id === 'car-maybach-s680' ? MAYBACH_IMG : TEAL_CAR_IMG;

  const renderEditorialFigure = (
    item: WardrobeItem | null,
    figNum: string,
    fallbackCaption: string,
    aspectClass: string,
    surfaceClass = 'bg-[#F4F2ED]'
  ) => {
    if (!item) {
      return (
        <figure className="flex flex-col">
          <div
            className={`relative ${aspectClass} ${surfaceClass} flex items-center justify-center p-4`}
          >
            <span className="font-editorial-serif italic text-xs text-stone-400">
              {fallbackCaption}
            </span>
          </div>
          <figcaption className="mt-1.5 font-editorial-serif italic text-[11px] text-stone-500">
            {figNum} — {fallbackCaption}
          </figcaption>
        </figure>
      );
    }

    const inLocker = lockerSet.has(item.id);
    const partner = getItemPartnerListing(item);

    return (
      <figure className="group flex flex-col">
        <div
          className={`relative ${aspectClass} ${surfaceClass} overflow-hidden flex items-center justify-center p-3`}
        >
          <button
            type="button"
            onClick={() => onTryItem(item)}
            title={`Try on ${item.name}`}
            className="w-full h-full flex items-center justify-center cursor-pointer"
          >
            <ItemArtwork
              itemId={item.id}
              className="max-h-full max-w-[88%] object-contain transition-transform duration-300 ease-out group-hover:scale-[1.04] drop-shadow-[0_8px_14px_rgba(28,25,23,0.12)]"
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleLockerItem(item.id)}
            title={inLocker ? 'Remove from Saved Locker' : 'Save to Locker'}
            aria-label={
              inLocker
                ? `Remove ${item.name} from Locker`
                : `Save ${item.name} to Locker`
            }
            className={`absolute top-2 right-2 w-6 h-6 flex items-center justify-center border transition-colors cursor-pointer ${
              inLocker
                ? 'bg-[#0A0A0A] border-[#0A0A0A] text-white'
                : 'bg-white/90 border-stone-300 hover:border-[#0A0A0A] text-[#0A0A0A]'
            }`}
          >
            {inLocker ? (
              <Check className="w-3 h-3" strokeWidth={2.5} />
            ) : (
              <Plus className="w-3 h-3" strokeWidth={2} />
            )}
          </button>
        </div>

        <figcaption className="mt-1.5 flex items-baseline justify-between gap-2 text-[11px] leading-snug">
          <span className="text-stone-700 truncate">
            <span className="font-editorial-serif italic text-stone-500 mr-1">
              {figNum}
            </span>
            <span className="font-semibold text-[#0A0A0A]">{item.name}</span>
            <span className="text-stone-400"> · {partner.brand}</span>
          </span>
          <span className="font-mono-tabular tabular-nums text-[10.5px] text-stone-600 shrink-0">
            ${item.price.toLocaleString()}
          </span>
        </figcaption>
      </figure>
    );
  };

  return (
    <article
      aria-label={`${lookName} editorial magazine detail page`}
      className="flex-1 min-h-0 overflow-y-auto editorial-scroll bg-[#FDFCFA] text-[#0A0A0A] px-2 sm:px-3 pb-4"
    >
      {/* ================================================================= */}
      {/* MAGAZINE RUNNING FOLIO & DOUBLE PRINT RULE                        */}
      {/* ================================================================= */}
      <header className="pt-1 pb-3.5 border-b border-stone-300">
        <div className="flex items-center justify-between gap-2 py-1.5 border-t-[1.5px] border-b border-[#0A0A0A] text-[10px] tracking-[0.18em] text-stone-700">
          <span className="font-semibold uppercase whitespace-nowrap">
            The W Club Biggs
          </span>
          <span className="font-editorial-serif italic tracking-normal text-[11.5px] text-stone-600 truncate">
            Editorial Lookbook · {seasonCode}
          </span>
          <span className="font-mono-tabular tabular-nums uppercase whitespace-nowrap">
            No. {pageFolio}
          </span>
        </div>

        {/* Magazine Headline + Primary Action */}
        <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-stone-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Look {pageFolio}</span>
              <span aria-hidden="true">·</span>
              <span>Styled by {creator}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {equippedItems.length}{' '}
                {equippedItems.length === 1 ? 'Piece' : 'Pieces'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular tabular-nums text-[#0A0A0A] font-semibold">
                ${totalValue.toLocaleString()}
              </span>
            </div>

            <h2 className="mt-1 font-editorial-serif font-medium text-[26px] sm:text-[32px] leading-[1.06] tracking-[-0.02em] text-[#0A0A0A] text-balance">
              {lookName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onStyleLook}
            className="h-9 px-4 bg-[#0A0A0A] hover:bg-stone-800 text-white text-[11.5px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Style This Look
          </button>
        </div>

        {/* Classic Magazine Drop-Cap Fashion Note */}
        <p className="mt-3 text-[12.5px] leading-[1.7] text-stone-700 max-w-prose first-letter:font-editorial-serif first-letter:text-[36px] first-letter:font-medium first-letter:float-left first-letter:mr-2 first-letter:mt-0.5 first-letter:leading-[0.82] first-letter:text-[#0A0A0A]">
          {editorialNote} Anchored in the {colorway.name} colorway with{' '}
          {backdrop.isCar
            ? `the ${backdrop.name} staged directly behind the silhouette`
            : `${backdrop.name.toLowerCase()} studio illumination`}
          , balancing archival proportions and collector-grade finishing.
        </p>
      </header>

      {/* ================================================================= */}
      {/* SPREAD TIER 1: THREE-PLATE EDITORIAL CONTACT SHEET                */}
      {/* ================================================================= */}
      <section
        aria-label="Primary studio plates"
        className="grid grid-cols-12 gap-3 py-4 border-b border-stone-300"
      >
        {/* Fig. 01 — Full Silhouette Collector Plate */}
        <figure className="col-span-5 flex flex-col">
          <div className="relative h-32 sm:h-36 w-full bg-[#F3F1EC] flex items-end justify-center pt-2 overflow-hidden">
            <LookbookFigureThumb
              equippedItems={equippedItems}
              colorwayId={colorwayId}
              poseId={poseId}
              alt={lookName}
              className="h-[95%]"
            />
          </div>
          <figcaption className="mt-1.5 font-editorial-serif italic text-[11px] text-stone-600 leading-snug">
            Fig. 01 — Full silhouette, {colorway.name} edition.
          </figcaption>
        </figure>

        {/* Fig. 02 — Car Fender & Wheel Detail Macro */}
        <figure className="col-span-4 flex flex-col">
          <button
            type="button"
            onClick={() =>
              onSelectPreviewBackdrop(
                backdrop.id === 'car-teal-supercar'
                  ? 'car-maybach-s680'
                  : 'car-teal-supercar'
              )
            }
            title="Switch featured studio vehicle"
            className="group relative h-32 sm:h-36 w-full bg-[#F5F5F4] overflow-hidden cursor-pointer block"
          >
            <img
              src={activeCarMacroImg}
              alt="Studio vehicle fender and wheel macro detail"
              referrerPolicy="no-referrer"
              draggable={false}
              style={{
                objectPosition:
                  activeCarMacroImg === TEAL_CAR_IMG ? '62% 62%' : '76% 62%',
              }}
              className="w-full h-full object-cover scale-[1.34] transition-transform duration-500 ease-out group-hover:scale-[1.4]"
            />
          </button>
          <figcaption className="mt-1.5 font-editorial-serif italic text-[11px] text-stone-600 leading-snug">
            Fig. 02 —{' '}
            {activeCarMacroImg === TEAL_CAR_IMG
              ? 'Aqua Y2K wheel study.'
              : 'Maybach bronze rim study.'}
          </figcaption>
        </figure>

        {/* Fig. 03 — Still-Life Object / Some Smooth Merch Plate */}
        <figure className="col-span-3 flex flex-col">
          <div className="group relative h-32 sm:h-36 w-full bg-[#F4F2ED] flex items-center justify-center p-2 overflow-hidden">
            <button
              type="button"
              onClick={() => someSmoothItem && onTryItem(someSmoothItem)}
              title="Inspect Some Smooth wellness drink"
              className="w-full h-full flex items-center justify-center cursor-pointer"
            >
              <img
                src={SOME_SMOOTH_IMG}
                alt="Some Smooth 16 fl oz wellness drink"
                referrerPolicy="no-referrer"
                draggable={false}
                className="max-h-full w-auto object-contain transition-transform duration-300 ease-out group-hover:scale-[1.05]"
              />
            </button>
            {someSmoothItem && (
              <button
                type="button"
                onClick={() => onToggleLockerItem(someSmoothItem.id)}
                title={
                  lockerSet.has(someSmoothItem.id)
                    ? 'Remove Some Smooth from Locker'
                    : 'Save Some Smooth to Locker'
                }
                aria-label="Toggle Some Smooth in Saved Locker"
                className={`absolute top-1.5 right-1.5 w-5 h-5 flex items-center justify-center border transition-colors cursor-pointer ${
                  lockerSet.has(someSmoothItem.id)
                    ? 'bg-[#0A0A0A] border-[#0A0A0A] text-white'
                    : 'bg-white/90 border-stone-300 hover:border-[#0A0A0A] text-[#0A0A0A]'
                }`}
              >
                {lockerSet.has(someSmoothItem.id) ? (
                  <Check className="w-2.5 h-2.5" strokeWidth={2.6} />
                ) : (
                  <Plus className="w-2.5 h-2.5" strokeWidth={2} />
                )}
              </button>
            )}
          </div>
          <figcaption className="mt-1.5 font-editorial-serif italic text-[11px] text-stone-600 leading-snug truncate">
            Fig. 03 — Some Smooth.
          </figcaption>
        </figure>
      </section>

      {/* ================================================================= */}
      {/* SPREAD TIER 2: ASYMMETRIC MAGAZINE COLUMNS (GARMENTS | GARAGE)    */}
      {/* ================================================================= */}
      <section
        aria-label="Garment studies and vehicle staging"
        className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-4 border-b border-stone-300"
      >
        {/* Left Editorial Column: Garment & Footwear Plates */}
        <div className="sm:col-span-5 flex flex-col gap-4 sm:pr-4 sm:border-r sm:border-stone-300">
          <div className="grid grid-cols-2 gap-3">
            {renderEditorialFigure(
              apparelItem,
              'Fig. 04',
              'Primary garment',
              'aspect-[4/5]',
              'bg-[#F4F2ED]'
            )}
            {renderEditorialFigure(
              pendantOrChainItem,
              'Fig. 05',
              'Signature detail',
              'aspect-[4/5]',
              'bg-[#EFECE6]'
            )}
          </div>

          {renderEditorialFigure(
            footwearItem,
            'Fig. 06',
            'Footwear study',
            'aspect-[16/9]',
            'bg-gradient-to-b from-[#F5F4F0] to-[#ECEAE3]'
          )}
        </div>

        {/* Right Editorial Column: Full Garage Profile + Accession Specs + Watch */}
        <div className="sm:col-span-7 flex flex-col justify-between gap-4">
          {/* Full Uncropped Vehicle Profile Study */}
          <figure className="flex flex-col">
            <div className="flex items-baseline justify-between gap-2 pb-1.5 mb-2 border-b border-stone-200">
              <span className="text-[10.5px] uppercase tracking-[0.16em] text-stone-500">
                Vehicle Staging
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                {carBackdrops.map((car) => {
                  const active = backdrop.id === car.id;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() =>
                        onSelectPreviewBackdrop(active ? 'studio' : car.id)
                      }
                      className={`transition-colors cursor-pointer whitespace-nowrap pb-0.5 ${
                        active
                          ? 'text-[#0A0A0A] font-semibold border-b border-[#0A0A0A]'
                          : 'text-stone-400 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {car.id === 'car-maybach-s680'
                        ? 'Maybach S 680'
                        : 'Aqua Y2K'}
                    </button>
                  );
                })}
                {backdrop.isCar && (
                  <button
                    type="button"
                    onClick={() => onSelectPreviewBackdrop('studio')}
                    className="text-stone-400 hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap pb-0.5"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="relative w-full aspect-[16/7] bg-gradient-to-b from-[#F2F3F5] via-white to-[#FAF9F7] flex items-center justify-center overflow-hidden">
              <img
                src={activeCarSideImg}
                alt={backdrop.isCar ? backdrop.name : 'Maybach S 680 Bronze'}
                referrerPolicy="no-referrer"
                draggable={false}
                style={
                  activeCarSideImg === TEAL_CAR_IMG
                    ? { transform: 'translateX(-12%) scale(1.18)' }
                    : undefined
                }
                className="w-full h-full object-contain"
              />
            </div>

            <figcaption className="mt-1.5 flex items-baseline justify-between gap-2 text-[11px]">
              <span className="font-editorial-serif italic text-stone-600 truncate">
                Fig. 07 —{' '}
                {backdrop.isCar
                  ? `${backdrop.name}, parked behind model.`
                  : 'Select a vehicle above to stage behind the look.'}
              </span>
              <span className="text-[10px] uppercase tracking-[0.14em] text-stone-500 shrink-0">
                {backdrop.isCar ? 'Active Set' : 'Studio'}
              </span>
            </figcaption>
          </figure>

          {/* Bottom Right Sub-Grid: Archival Specification List + Horology Study */}
          <div className="grid grid-cols-12 gap-3.5 pt-3 border-t border-stone-200 items-stretch">
            {/* Archival Definition List */}
            <div className="col-span-5 flex flex-col justify-between">
              <h3 className="text-[10.5px] uppercase tracking-[0.16em] text-stone-500 mb-2">
                Archive Notes
              </h3>

              <dl className="divide-y divide-stone-200 border-t border-b border-stone-200 text-[11px]">
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <dt className="text-stone-500">Finish</dt>
                  <dd className="flex items-center gap-1.5 font-medium text-[#0A0A0A] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${colorway.swatch}, ${colorway.swatchAccent})`,
                      }}
                    />
                    <span className="truncate">{colorway.name}</span>
                  </dd>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <dt className="text-stone-500">Drip Index</dt>
                  <dd className="font-mono-tabular tabular-nums font-semibold text-[#0A0A0A]">
                    {drip.score} / 100
                  </dd>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <dt className="text-stone-500">Aura</dt>
                  <dd className="font-mono-tabular tabular-nums font-semibold text-[#14532D]">
                    +{drip.auraPoints.toLocaleString()}
                  </dd>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <dt className="text-stone-500">Edition</dt>
                  <dd className="font-medium text-[#0A0A0A] truncate">
                    {drip.tierLabel}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Horology / Accent Plate */}
            <div className="col-span-7">
              {renderEditorialFigure(
                watchOrAccentItem,
                'Fig. 08',
                'Horology & accent',
                'aspect-[4/3]',
                'bg-[#F4F2ED]'
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* PRINT CREDITS LEDGER: FULL WARDROBE INDEX                         */}
      {/* ================================================================= */}
      {items.length > 0 && (
        <section aria-label="Wardrobe credits" className="pt-4">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#0A0A0A]">
            <h3 className="font-editorial-serif text-[15px] font-medium text-[#0A0A0A]">
              In This Look — Credits &amp; Valuations
            </h3>
            <span className="font-mono-tabular tabular-nums text-[11px] text-stone-500">
              Total ${totalValue.toLocaleString()}
            </span>
          </div>

          <ol className="divide-y divide-stone-200">
            {items.map((item, idx) => {
              const inLocker = lockerSet.has(item.id);
              const partner = getItemPartnerListing(item);
              return (
                <li
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-2.5 text-[11.5px]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-tabular tabular-nums text-[10.5px] text-stone-400 w-5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <button
                      type="button"
                      onClick={() => onTryItem(item)}
                      className="w-8 h-8 bg-[#F4F2ED] flex items-center justify-center p-1 shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                      title={`Try on ${item.name}`}
                    >
                      <ItemArtwork
                        itemId={item.id}
                        className="max-w-full max-h-full object-contain"
                      />
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onTryItem(item)}
                        className="font-semibold text-[#0A0A0A] hover:underline truncate block text-left cursor-pointer"
                      >
                        {item.name}
                      </button>
                      <div className="text-[10.5px] text-stone-500 truncate">
                        {partner.brand} · {item.category}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-tabular tabular-nums font-medium text-[#0A0A0A]">
                      ${item.price.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleLockerItem(item.id)}
                      className={`text-[10.5px] uppercase tracking-[0.1em] pb-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                        inLocker
                          ? 'text-[#14532D] font-semibold border-b border-[#14532D]'
                          : 'text-stone-500 hover:text-[#0A0A0A] border-b border-transparent hover:border-[#0A0A0A]'
                      }`}
                    >
                      {inLocker ? 'Saved' : '+ Locker'}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Bottom Magazine Print Folio */}
      <footer className="mt-5 pt-2 border-t border-stone-300 flex items-center justify-between text-[10px] text-stone-400">
        <span className="font-editorial-serif italic text-stone-500">
          TheWclubbiggs® Print Archive · Nashville
        </span>
        <span className="font-mono-tabular tabular-nums">p. {pageFolio}</span>
      </footer>
    </article>
  );
};
