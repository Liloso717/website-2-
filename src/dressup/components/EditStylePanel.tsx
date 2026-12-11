/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Ban, Check, X } from 'lucide-react';
import type { EquippedItem, SlotKey, WardrobeItem } from '../types/wardrobe';
import { getItemById, WARDROBE_ITEMS } from '../data/wardrobe';
import { getFitLayerUrl } from '../data/fitLayers';
import { getSourceFrame } from '../utils/chromaKey';
import { getModelBaseAngleCanvas, type AvatarModelBaseId } from '../utils/modelBaseExtractor';
import { ItemArtwork } from './ItemArtwork';
import { ColorSwatchGrid } from './ColorwayPicker';
import { collapseVariants, hasColorOptions } from '../utils/variants';

/**
 * "Edit Style" customizer: Upper / Lower / Bling tabs, one row per body slot,
 * an Off option, and on-body option pictures (the base model wearing each
 * piece, zoomed on that body part) for every item that has a fitted layer.
 */

type TabId = 'upper' | 'lower' | 'bling';

interface RowDef {
  slot: SlotKey;
  label: string;
  offLabel: string;
  /** Zoom area as fractions of the trimmed base figure: [x0, y0, x1, y1] */
  crop: [number, number, number, number];
}

const TABS: { id: TabId; label: string; rows: RowDef[] }[] = [
  {
    id: 'upper',
    label: 'Upper',
    rows: [
      { slot: 'hat', label: 'Hat', offLabel: 'Off', crop: [0.22, -0.04, 0.78, 0.2] },
      { slot: 'eyewear', label: 'Glasses', offLabel: 'Off', crop: [0.32, 0.03, 0.68, 0.17] },
      { slot: 'shirt', label: 'Shirt', offLabel: 'Off', crop: [0.12, 0.17, 0.88, 0.47] },
      { slot: 'outer', label: 'Jacket', offLabel: 'Off', crop: [0.08, 0.16, 0.92, 0.5] },
    ],
  },
  {
    id: 'lower',
    label: 'Lower',
    rows: [
      { slot: 'bottoms', label: 'Pants', offLabel: 'Base', crop: [0.2, 0.4, 0.8, 0.7] },
      { slot: 'belt', label: 'Belt', offLabel: 'Off', crop: [0.25, 0.4, 0.75, 0.5] },
      { slot: 'socks', label: 'Socks', offLabel: 'Off', crop: [0.18, 0.78, 0.82, 1] },
      { slot: 'shoes', label: 'Shoes', offLabel: 'Barefoot', crop: [0.14, 0.82, 0.86, 1] },
    ],
  },
  {
    id: 'bling',
    label: 'Bling',
    rows: [
      { slot: 'chain', label: 'Chain', offLabel: 'Off', crop: [0.25, 0.12, 0.75, 0.36] },
      { slot: 'wrist', label: 'Wrist', offLabel: 'Off', crop: [0.0, 0.4, 0.4, 0.6] },
      { slot: 'ring', label: 'Ring', offLabel: 'Off', crop: [0.0, 0.46, 0.4, 0.62] },
      { slot: 'face', label: 'Face', offLabel: 'Off', crop: [0.32, 0.03, 0.68, 0.17] },
    ],
  },
];

const THUMB_PX = 132;
const thumbCache = new Map<string, string>();

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Base model wearing one fitted layer, zoomed on the row's body area. */
async function renderOnBodyThumb(
  itemId: string | null,
  row: RowDef,
  baseId: AvatarModelBaseId
): Promise<string | null> {
  const key = `${baseId}:${row.slot}:${itemId ?? 'off'}`;
  const hit = thumbCache.get(key);
  if (hit) return hit;
  const base = await getModelBaseAngleCanvas('front', baseId);
  if (!base || !base.width) return null;
  const frame = getSourceFrame(base);
  const url = itemId ? getFitLayerUrl(itemId, baseId) : undefined;
  if (itemId && (!url || !frame)) return null;
  const layer = url ? await loadImg(url) : null;

  const W = base.width;
  const H = base.height;
  const [fx0, fy0, fx1, fy1] = row.crop;
  const cw = (fx1 - fx0) * W;
  const ch = (fy1 - fy0) * H;
  const side = Math.max(cw, ch);
  const cx = ((fx0 + fx1) / 2) * W;
  const cy = ((fy0 + fy1) / 2) * H;
  const sx = cx - side / 2;
  const sy = cy - side / 2;

  const out = document.createElement('canvas');
  out.width = out.height = THUMB_PX;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  const k = THUMB_PX / side;
  ctx.setTransform(k, 0, 0, k, -sx * k, -sy * k);
  ctx.drawImage(base, 0, 0);
  if (layer && frame) ctx.drawImage(layer, -frame.tx, -frame.ty, frame.fullW, frame.fullH);
  const dataUrl = out.toDataURL('image/webp', 0.85);
  thumbCache.set(key, dataUrl);
  return dataUrl;
}

const OptionThumb: React.FC<{
  item: WardrobeItem | null;
  row: RowDef;
  baseId: AvatarModelBaseId;
}> = ({ item, row, baseId }) => {
  const hasLayer = item ? !!getFitLayerUrl(item.id, baseId) : false;
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // Off shows the bare body area; pieces show the body wearing them when a fitted layer exists.
    if (item && !hasLayer) return;
    renderOnBodyThumb(item?.id ?? null, row, baseId).then((u) => alive && setSrc(u));
    return () => {
      alive = false;
    };
  }, [item, row, baseId, hasLayer]);

  if (src) return <img src={src} alt="" draggable={false} className="w-full h-full object-cover" />;
  if (!item)
    return <Ban className="w-6 h-6 text-[#6D5F4D]" strokeWidth={2.4} aria-hidden />;
  return <ItemArtwork itemId={item.id} className="w-full h-full object-contain p-1" />;
};

const TabIcon: React.FC<{ tab: TabId; active: boolean }> = ({ tab, active }) => {
  const on = active ? '#FFFFFF' : '#1E1B18';
  const off = active ? '#9FB0D8' : '#B8AA92';
  if (tab === 'bling')
    return (
      <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden>
        <path d="M12 2l2.6 6.4L21 9l-5 4.4L17.5 20 12 16.6 6.5 20 8 13.4 3 9l6.4-.6z" fill={on} />
      </svg>
    );
  const top = tab === 'upper' ? on : off;
  const bottom = tab === 'lower' ? on : off;
  return (
    <svg viewBox="0 0 20 40" className="h-7" aria-hidden>
      <circle cx="10" cy="5" r="4" fill={top} />
      <path d="M4 11h12l2 13h-3l-1-6v6H6v-6l-1 6H2z" fill={top} />
      <path d="M6 24h8l-.5 15h-2.5l-1-11-1 11H6.5z" fill={bottom} />
    </svg>
  );
};

export interface EditStylePanelProps {
  open: boolean;
  onClose: () => void;
  equippedItems: EquippedItem[];
  onEquipItem: (item: WardrobeItem) => void;
  modelBaseId?: AvatarModelBaseId;
  ownerName?: string;
}

export const EditStylePanel: React.FC<EditStylePanelProps> = ({
  open,
  onClose,
  equippedItems,
  onEquipItem,
  modelBaseId = 'base-1',
  ownerName = 'Mrbiggs717o',
}) => {
  const [tab, setTab] = useState<TabId>('upper');
  const bodyRef = useRef<HTMLDivElement>(null);

  const itemsBySlot = useMemo(() => {
    const m = new Map<SlotKey, WardrobeItem[]>();
    for (const it of WARDROBE_ITEMS) {
      if (it.availability === 'sold_out') continue;
      const list = m.get(it.slot) ?? [];
      list.push(it);
      m.set(it.slot, list);
    }
    // Pieces with a fitted layer first: those are the ones that dress the body properly.
    for (const [slot, list] of m) {
      m.set(
        slot,
        [...list].sort(
          (a, b) =>
            Number(!!getFitLayerUrl(b.id, modelBaseId)) - Number(!!getFitLayerUrl(a.id, modelBaseId))
        )
      );
    }
    return m;
  }, [modelBaseId]);

  const equippedBySlot = useMemo(() => {
    const m = new Map<SlotKey, WardrobeItem>();
    for (const eq of equippedItems) {
      const meta = getItemById(eq.itemId);
      if (meta && meta.slot !== 'free') m.set(meta.slot, meta);
    }
    return m;
  }, [equippedItems]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  const active = TABS.find((t) => t.id === tab)!;

  const pick = (row: RowDef, item: WardrobeItem | null) => {
    const current = equippedBySlot.get(row.slot) ?? null;
    if (item === null) {
      if (current) onEquipItem(current); // equipping the worn piece again takes it off
      return;
    }
    if (current?.id === item.id) return;
    onEquipItem(item);
  };

  if (typeof document === 'undefined') return null;
  // Portal to <body> so the sheet docks to the screen even inside transformed modals.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="edit-style"
          className="fixed inset-x-0 bottom-0 z-[80] flex justify-center pointer-events-none"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 360, damping: 34 }}
        >
          <section
            role="dialog"
            aria-label="Edit Style"
            className="pointer-events-auto w-full max-w-[560px] max-h-[62vh] flex flex-col rounded-t-[24px] bg-[#FBF6EC] border-2 border-b-0 border-[#1E1B18] shadow-[0_-6px_24px_rgba(30,27,24,0.25)]"
          >
            <div className="px-3.5 pt-2 pb-2 shrink-0">
              <div className="mx-auto mb-2 w-10 h-1.5 rounded-full bg-[#1E1B18]/20" aria-hidden />
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[18px] font-extrabold text-[#1B1815] truncate">
                  {ownerName} <span className="text-[#6D5F4D] font-bold">Edit Style</span>
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Edit Style"
                  className="sims4-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-2 flex gap-1.5 p-1 rounded-2xl bg-[#EDE3D0]" role="tablist">
                {TABS.map((t) => {
                  const on = t.id === tab;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      aria-label={t.label}
                      onClick={() => setTab(t.id)}
                      className={`flex-1 h-11 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                        on ? 'bg-[#0D2F8A] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18]' : ''
                      }`}
                    >
                      <TabIcon tab={t.id} active={on} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              ref={bodyRef}
              className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-[max(14px,env(safe-area-inset-bottom))]"
            >
              {active.rows.map((row) => {
                const options = collapseVariants(itemsBySlot.get(row.slot) ?? [], equippedItems);
                if (!options.length) return null;
                const current = equippedBySlot.get(row.slot) ?? null;
                const colorRow =
                  current && hasColorOptions(current) ? (
                    <div className="py-2.5 border-b-[1.5px] border-dashed border-[#1E1B18]/15">
                      <div className="font-mono-tabular text-[12px] font-extrabold text-[#1B1815] uppercase mb-2">
                        {current.variant?.groupName} color{' '}
                        <span className="text-[#0D2F8A]">( {current.variant?.label} )</span>
                      </div>
                      <ColorSwatchGrid item={current} equippedItems={equippedItems} onPick={onEquipItem} size={40} />
                    </div>
                  ) : null;
                return (
                  <React.Fragment key={row.slot}>
                  <div className="py-2.5 border-b-[1.5px] border-dashed border-[#1E1B18]/15 last:border-0">
                    <div className="font-mono-tabular text-[12px] font-extrabold text-[#1B1815] uppercase mb-2">
                      {row.label}{' '}
                      <span className="text-[#0D2F8A]">
                        ( {current ? current.variant?.groupName ?? current.name : row.offLabel} )
                      </span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1.5 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {[null, ...options].map((item) => {
                        const selected = item ? current?.id === item.id : !current;
                        return (
                          <button
                            key={item?.id ?? 'off'}
                            type="button"
                            onClick={() => pick(row, item)}
                            aria-pressed={selected}
                            aria-label={`${row.label}: ${item ? item.name : row.offLabel}`}
                            title={item ? item.name : row.offLabel}
                            className={`relative w-[64px] h-[64px] shrink-0 rounded-[14px] overflow-hidden flex items-center justify-center cursor-pointer active:translate-x-px active:translate-y-0.5 ${
                              selected ? 'sims4-active-cyan' : 'sims4-btn'
                            }`}
                          >
                            <OptionThumb item={item} row={row} baseId={modelBaseId} />
                            {selected && item && (
                              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#0D2F8A] text-[#8CF7BE] flex items-center justify-center">
                                <Check className="w-2.5 h-2.5" strokeWidth={3.5} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {colorRow}
                  </React.Fragment>
                );
              })}
            </div>
          </section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
