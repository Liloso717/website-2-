import React, { useEffect, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  Flame,
  Link2,
  Share2,
  ShoppingBag,
  X,
} from 'lucide-react';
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
  onShopFit?: () => void;
  onShareToSocial?: () => void;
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
  onShopFit,
  onShareToSocial,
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
      className="fixed inset-0 z-[115] bg-[#1B1815]/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[430px] rounded-2xl bg-[#FAF3E1] text-[#1B1815] border-2 border-[#1E1B18] shadow-[5px_7px_0_#1E1B18] p-5">
        <div className="flex items-center justify-between gap-2 mb-3.5 pb-3 border-b-2 border-[#1E1B18]/12">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFD23F] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] flex items-center justify-center">
              <BookmarkCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-base text-[#1B1815] leading-tight">
                {savedNow ? 'Saved to Closet!' : 'Save Custom Fit'}
              </h2>
              <p className="text-[12.5px] font-semibold text-[#5C5346]">
                {equippedItems.length}{' '}
                {equippedItems.length === 1 ? 'piece' : 'pieces'} · $
                {totalPrice.toLocaleString()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#FFFDF7] hover:bg-[#FFD23F] border-2 border-[#1E1B18] text-[#1B1815] flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close save dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {savedNow ? (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-[#3F3830] leading-relaxed">
              <strong className="text-[#1B1815]">{lookName}</strong> is saved in
              your closet
              {publishToVoting
                ? ' and live on the Fit Check Voting leaderboard.'
                : '.'}
            </p>

            <div className="flex flex-col gap-2">
              {onShopFit && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTick();
                    onShopFit();
                  }}
                  className="w-full h-10 px-4 rounded-xl bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer transition-all active:translate-y-[1px]"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Shop These Pieces · ${totalPrice.toLocaleString()}</span>
                </button>
              )}

              {onShareToSocial && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTick();
                    onShareToSocial();
                  }}
                  className="w-full h-10 px-4 rounded-xl bg-[#5EA2FF] hover:bg-[#428FFF] text-[#14171F] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer transition-all active:translate-y-[1px]"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Post Fit to WClub Social</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="h-10 px-3 rounded-xl bg-[#FFFDF7] hover:bg-[#F4E8CC] text-[#1B1815] border-2 border-[#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLookbook();
                  }}
                  className="h-10 px-3 rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] inline-flex items-center justify-center gap-1.5 text-xs font-extrabold cursor-pointer"
                >
                  <span>Open Lookbook</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="save-look-name"
                className="block text-[11.5px] font-extrabold uppercase tracking-wider text-[#5C5346] mb-1"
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
                className="w-full h-10 px-3.5 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/25 text-xs font-bold text-[#1B1815] focus:outline-none focus:border-[#1E1B18]"
                autoFocus
              />
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FFFDF7] border-2 border-[#1E1B18]/18 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={publishToVoting}
                onChange={(e) => setPublishToVoting(e.target.checked)}
                className="w-4 h-4 accent-[#1E1B18] rounded cursor-pointer"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-xs font-extrabold text-[#1B1815]">
                  <Flame className="w-3.5 h-3.5 text-amber-600" />
                  <span>Submit to Fit Check Voting</span>
                </div>
                <p className="text-[11.5px] text-[#5C5346]">
                  Show this look on the community leaderboard so others can vote or remix it
                </p>
              </div>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl bg-[#FFFDF7] hover:bg-[#F4E8CC] border-2 border-[#1E1B18]/30 text-xs font-extrabold text-[#1B1815] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] text-xs font-extrabold cursor-pointer transition-all active:translate-y-[1px]"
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
