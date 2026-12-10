import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Link2,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BackdropOption,
  EquippedItem,
  ModelPoseId,
  SuitColorway,
  WardrobeItem,
} from '../types/wardrobe';
import { getItemById } from '../data/wardrobe';
import {
  RenderedSocialCard,
  renderSocialCard,
  SOCIAL_FORMATS,
  SocialAspectFormat,
} from '../utils/exportCard';
import { soundEngine } from '../utils/sound';
import { AvatarModelBaseId, ModelAngle } from '../utils/modelBaseExtractor';
import { DigitalTwinConfig } from '../utils/virtualTryOnEngine';
import { savePendingSocialFit } from '../../utils/socialFitBridge';

interface SocialShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPiece: WardrobeItem | null;
  characterMedia: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | null;
  colorway: SuitColorway;
  backdrop: BackdropOption;
  equippedItems: EquippedItem[];
  totalPrice: number;
  editionTitle: string;
  dripScore: number;
  dripTier: string;
  fitShareUrl: string;
  digitalTwin?: DigitalTwinConfig | null;
  figurineOverrideDataUrl?: string | null;
  angle?: ModelAngle;
  poseId?: ModelPoseId;
  modelBaseId?: AvatarModelBaseId;
  onPostToWClubSocial?: () => void;
}

export const SocialShareModal: React.FC<SocialShareModalProps> = ({
  isOpen,
  onClose,
  initialPiece,
  characterMedia,
  colorway,
  backdrop,
  equippedItems,
  totalPrice,
  editionTitle,
  dripScore,
  dripTier,
  fitShareUrl,
  digitalTwin = null,
  figurineOverrideDataUrl = null,
  angle = 'front',
  poseId = 'default',
  modelBaseId = 'base-1',
  onPostToWClubSocial,
}) => {
  const [format, setFormat] = useState<SocialAspectFormat>('story');
  const [shareMode, setShareMode] = useState<'outfit' | 'piece'>('outfit');
  const [selectedPiece, setSelectedPiece] = useState<WardrobeItem | null>(null);
  const [card, setCard] = useState<RenderedSocialCard | null>(null);
  const [rendering, setRendering] = useState(false);
  const [captionText, setCaptionText] = useState('');
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Build deduplicated selectable pieces (any equipped pieces + initialPiece if opened from Wardrobe)
  const shareablePieces = useMemo<WardrobeItem[]>(() => {
    const map = new Map<string, WardrobeItem>();
    if (initialPiece) {
      map.set(initialPiece.id, initialPiece);
    }
    for (const eq of equippedItems) {
      const meta = getItemById(eq.itemId);
      if (meta && !map.has(meta.id)) {
        map.set(meta.id, meta);
      }
    }
    return Array.from(map.values());
  }, [initialPiece, equippedItems]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialPiece) {
      setShareMode('piece');
      setSelectedPiece(initialPiece);
    } else {
      setShareMode('outfit');
      setSelectedPiece(shareablePieces[0] ?? null);
    }
    setStatusMessage(null);
    setCopiedCaption(false);
    setCopiedImage(false);
  }, [isOpen, initialPiece, shareablePieces]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setRendering(true);
    const activePiece =
      shareMode === 'piece'
        ? selectedPiece ?? shareablePieces[0] ?? null
        : null;

    renderSocialCard({
      format,
      mode: activePiece ? 'piece' : 'outfit',
      focusPiece: activePiece,
      characterMedia,
      colorway,
      backdrop,
      equippedItems,
      totalPrice,
      editionTitle,
      dripScore,
      dripTier,
      digitalTwin,
      figurineOverrideDataUrl,
      angle,
      poseId,
    }).then((result) => {
      if (cancelled) return;
      setCard(result);
      if (result) {
        setCaptionText(result.caption);
      }
      setRendering(false);
    });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    format,
    shareMode,
    selectedPiece,
    shareablePieces,
    characterMedia,
    colorway,
    backdrop,
    equippedItems,
    totalPrice,
    editionTitle,
    dripScore,
    dripTier,
    digitalTwin,
    figurineOverrideDataUrl,
    angle,
    poseId,
  ]);

  if (!isOpen) return null;

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const handleDownloadPng = () => {
    if (!card) return;
    soundEngine.playShutter();
    const link = document.createElement('a');
    link.download = card.filename;
    link.href = card.dataUrl;
    link.click();
    flashStatus('Social PNG downloaded');
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      soundEngine.playTick();
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      flashStatus('Select caption text to copy');
    }
  };

  const handleCopyImage = async () => {
    if (!card?.blob) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': card.blob }),
        ]);
        soundEngine.playTick();
        setCopiedImage(true);
        window.setTimeout(() => setCopiedImage(false), 2000);
        return;
      }
    } catch {
      // Fall back to PNG download if clipboard image write is blocked
    }
    handleDownloadPng();
  };

  const handleCopyFitLink = async () => {
    try {
      await navigator.clipboard.writeText(fitShareUrl);
      soundEngine.playTick();
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      flashStatus('Unable to copy link');
    }
  };

  const handleNativeShare = async () => {
    if (!card) return;
    soundEngine.playTick();

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        if (card.blob) {
          const file = new File([card.blob], card.filename, {
            type: 'image/png',
          });
          if (
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              files: [file],
              title: 'TheWclubbiggs Fit Check',
              text: captionText,
              url: fitShareUrl,
            });
            flashStatus('Shared to social');
            return;
          }
        }
        await navigator.share({
          title: 'TheWclubbiggs Fit Check',
          text: captionText,
          url: fitShareUrl,
        });
        flashStatus('Shared fit link & caption');
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // Fallback when native Web Share isn't available: download PNG + copy caption
    handleDownloadPng();
    try {
      await navigator.clipboard.writeText(captionText);
      flashStatus('PNG saved & caption copied for posting');
    } catch {
      flashStatus('Social PNG saved for posting');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export to Social"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[115] bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="sims4-panel w-full max-w-[820px] max-h-[92dvh] rounded-3xl overflow-hidden flex flex-col shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#07226B] text-[#7CF5B5] flex items-center justify-center shrink-0">
              <Share2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0F172A] leading-tight truncate">
                Export to Social
              </h2>
              <p className="text-[13px] text-slate-600 truncate">
                Download or share high-res cards for Instagram, TikTok & X
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="sims4-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close Export to Social"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Live Card Preview + Export Controls */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_320px] gap-5 items-start">
          {/* Left: Live Rendered Social Card Preview */}
          <div className="w-full rounded-2xl bg-[#DCE9FA]/75 border border-white p-3.5 flex flex-col items-center justify-center min-h-[280px] sm:min-h-[380px]">
            {card ? (
              <img
                src={card.dataUrl}
                alt="Social share card preview"
                className={`max-h-[420px] max-w-full rounded-2xl shadow-[0_14px_34px_rgba(7,34,107,0.22)] border border-white/80 object-contain transition-opacity ${
                  rendering ? 'opacity-65' : 'opacity-100'
                }`}
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-500 text-xs font-semibold">
                <Sparkles className="w-5 h-5 animate-pulse text-[#0284C7]" />
                <span>Rendering social card…</span>
              </div>
            )}
          </div>

          {/* Right: Target (Outfit vs Piece), Format, Caption & Share Actions */}
          <div className="flex flex-col gap-3.5 min-w-0">
            {/* Share What: Full Outfit vs Individual Piece */}
            <div>
              <div className="text-[13px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Share Subject
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playTick();
                    setShareMode('outfit');
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    shareMode === 'outfit'
                      ? 'sims4-active-cyan text-[#0284C7]'
                      : 'sims4-btn text-slate-700'
                  }`}
                >
                  Full Outfit
                </button>
                <button
                  type="button"
                  disabled={shareablePieces.length === 0}
                  onClick={() => {
                    soundEngine.playTick();
                    setShareMode('piece');
                    if (!selectedPiece && shareablePieces[0]) {
                      setSelectedPiece(shareablePieces[0]);
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 ${
                    shareMode === 'piece'
                      ? 'sims4-active-cyan text-[#0284C7]'
                      : 'sims4-btn text-slate-700'
                  }`}
                >
                  Single Piece
                </button>
              </div>

              {shareMode === 'piece' && shareablePieces.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {shareablePieces.map((piece) => {
                    const active = selectedPiece?.id === piece.id;
                    return (
                      <button
                        key={piece.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playTick();
                          setSelectedPiece(piece);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#07226B] text-[#7CF5B5]'
                            : 'bg-white/80 text-slate-700 border border-slate-200 hover:bg-white'
                        }`}
                      >
                        {piece.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Social Aspect Ratio Format Picker */}
            <div>
              <div className="text-[13px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Social Format
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SOCIAL_FORMATS.map((fmt) => {
                  const active = format === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playTick();
                        setFormat(fmt.id);
                      }}
                      className={`px-2 py-2 rounded-xl text-center transition-all cursor-pointer ${
                        active
                          ? 'sims4-active-cyan text-[#0284C7]'
                          : 'sims4-btn text-slate-700'
                      }`}
                    >
                      <div className="text-xs font-extrabold leading-tight">
                        {fmt.ratioLabel}
                      </div>
                      <div className="text-[12px] font-semibold opacity-80 truncate mt-0.5">
                        {fmt.label.split(' ')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ready-to-Post Social Caption */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="social-caption-input"
                  className="text-[13px] font-bold uppercase tracking-wider text-slate-500"
                >
                  Social Caption
                </label>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex items-center gap-1 text-[13px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                >
                  {copiedCaption ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                id="social-caption-input"
                rows={3}
                value={captionText}
                onChange={(e) => setCaptionText(e.target.value)}
                className="w-full rounded-xl bg-white/90 border border-slate-200 px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#00C8FF] resize-none"
              />
            </div>

            {/* Direct Shareable Remix Fit Link */}
            <div className="rounded-xl bg-white/85 border border-slate-200 px-2.5 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-bold uppercase tracking-wider text-slate-500">
                  Direct Fit Remix Link
                </div>
                <div className="text-[13px] font-mono-tabular text-[#07226B] truncate">
                  {fitShareUrl}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyFitLink}
                className="sims4-btn h-8 px-2.5 rounded-lg inline-flex items-center gap-1 text-[13px] font-bold text-[#07226B] shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3 h-3" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>

            {/* Primary Social Export Actions */}
            <div className="flex flex-col gap-2 pt-0.5">
              {onPostToWClubSocial && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playBling();
                    savePendingSocialFit({
                      kind: 'game',
                      name: editionTitle || 'Fitcheck Look',
                      colorwayId: colorway.id,
                      backdropId: backdrop.id,
                      modelBaseId,
                      poseId,
                      itemIds: equippedItems.map((e) => e.itemId),
                      caption: captionText.trim(),
                    });
                    onPostToWClubSocial();
                  }}
                  className="w-full h-11 rounded-full bg-[#111111] hover:bg-black text-white inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-extrabold cursor-pointer transition-colors shadow-md"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Post Fit to WClub Social</span>
                </button>
              )}

              <button
                type="button"
                disabled={!card || rendering}
                onClick={handleNativeShare}
                className="sims4-btn-confirm w-full h-11 rounded-full inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-display font-extrabold cursor-pointer disabled:opacity-50"
              >
                <Share2 className="w-4 h-4 stroke-[2.5]" />
                <span>Share Card Externally</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleDownloadPng}
                  className="sims4-btn h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0F172A] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save PNG</span>
                </button>

                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleCopyImage}
                  className="sims4-btn h-10 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0F172A] cursor-pointer disabled:opacity-50"
                >
                  {copiedImage ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied PNG</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Copy Image</span>
                    </>
                  )}
                </button>
              </div>

              {statusMessage && (
                <p className="text-center text-[13px] font-bold text-[#07226B]">
                  {statusMessage}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
