import React, { useEffect, useState } from 'react';
import { BookmarkCheck, Flame, Link2, Check, X } from 'lucide-react';
import { SuitColorway, EquippedItem } from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import { soundEngine } from '../utils/sound';

interface SaveLookModalProps {
  isOpen: boolean;
  onClose: () => void;
  colorway: SuitColorway;
  equippedItems: EquippedItem[];
  totalPrice: number;
  fitShareUrl: string;
  onSaveLook: (name: string, publishToVoting: boolean) => void;
  onOpenLookbook: () => void;
}

export const SaveLookModal: React.FC<SaveLookModalProps> = ({
  isOpen,
  onClose,
  colorway,
  equippedItems,
  totalPrice,
  fitShareUrl,
  onSaveLook,
  onOpenLookbook,
}) => {
  const [lookName, setLookName] = useState('');
  const [publishToVoting, setPublishToVoting] = useState(true);
  const [savedNow, setSavedNow] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const firstPiece = equippedItems[0]
      ? getItemById(equippedItems[0].itemId)?.name
      : null;
    setLookName(
      firstPiece ? `${colorway.name} ${firstPiece}` : `${colorway.name} Signature Fit`
    );
    setPublishToVoting(true);
    setSavedNow(false);
    setCopiedLink(false);
  }, [isOpen, colorway.name, equippedItems]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookName.trim() || `${colorway.name} Custom Fit`;
    onSaveLook(cleaned, publishToVoting);
    setSavedNow(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fitShareUrl);
      soundEngine.playTick();
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Save look to closet"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[115] bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="sims4-panel w-full max-w-[420px] rounded-3xl p-5 shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-[#07226B] text-[#7CF5B5] flex items-center justify-center">
              <BookmarkCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-base text-[#0F172A] leading-tight">
                {savedNow ? 'Saved to Closet!' : 'Save Custom Fit'}
              </h2>
              <p className="text-[11px] text-slate-600">
                {colorway.name} Suit · {equippedItems.length}{' '}
                {equippedItems.length === 1 ? 'piece' : 'pieces'} · $
                {totalPrice.toLocaleString()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="sims4-btn w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
            aria-label="Close save dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {savedNow ? (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-slate-700 leading-relaxed">
              <strong className="text-[#0F172A]">{lookName}</strong> is saved in
              your closet
              {publishToVoting
                ? ' and live on the Fit Check Voting leaderboard.'
                : '.'}
            </p>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="sims4-btn w-full h-10 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#07226B] cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Shareable Fit Link Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    <span>Copy Shareable Fit Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLookbook();
                }}
                className="sims4-btn-confirm w-full h-10 px-4 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-display font-extrabold cursor-pointer"
              >
                <span>Open Lookbook & Closet</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="save-look-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
              >
                Outfit Name
              </label>
              <input
                id="save-look-name"
                type="text"
                maxLength={32}
                value={lookName}
                onChange={(e) => setLookName(e.target.value)}
                placeholder="e.g. Red Carpet Royalty"
                className="w-full h-10 px-3.5 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00C8FF]"
                autoFocus
              />
            </div>

            <label className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-white/75 border border-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={publishToVoting}
                onChange={(e) => setPublishToVoting(e.target.checked)}
                className="w-4 h-4 accent-[#07226B] rounded cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-xs font-bold text-[#0F172A]">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  <span>Submit to Fit Check Voting</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Show this look on the community leaderboard so others can vote or remix it
                </p>
              </div>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="sims4-btn h-10 px-4 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="sims4-btn-confirm h-10 px-5 rounded-full text-xs font-display font-extrabold cursor-pointer"
              >
                Save to Closet
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
