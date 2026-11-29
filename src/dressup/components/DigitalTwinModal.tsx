import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  RotateCcw,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { EquippedItem, SuitColorwayId } from '../types/wardrobe';
import {
  DigitalTwinConfig,
  TwinFitProfile,
} from '../utils/virtualTryOnEngine';
import { VirtualTryOnHeroCanvas } from './VirtualTryOnHeroCanvas';
import { soundEngine } from '../utils/sound';

interface DigitalTwinModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTwin: DigitalTwinConfig | null;
  onApplyTwin: (twin: DigitalTwinConfig | null) => void;
  equippedItems: EquippedItem[];
  colorwayId: SuitColorwayId;
}

const FIT_PROFILES: { id: TwinFitProfile; label: string }[] = [
  { id: 'slim', label: 'Slim' },
  { id: 'athletic', label: 'Athletic' },
  { id: 'relaxed', label: 'Relaxed' },
];

export const DigitalTwinModal: React.FC<DigitalTwinModalProps> = ({
  isOpen,
  onClose,
  activeTwin,
  onApplyTwin,
  equippedItems,
  colorwayId,
}) => {
  const [draftTwin, setDraftTwin] = useState<DigitalTwinConfig | null>(activeTwin);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDraftTwin(activeTwin);
    setUploadError(null);
  }, [isOpen, activeTwin]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const processPhotoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('Please choose a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Photo is too large (max 15 MB).');
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;

      // Downscale large camera photos cleanly to max 1080px height for snappy instant try-on
      const img = new Image();
      img.onload = () => {
        const maxH = 1080;
        const scale = Math.min(1, maxH / Math.max(1, img.naturalHeight));
        const w = Math.max(2, Math.round(img.naturalWidth * scale));
        const h = Math.max(2, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const optimizedUrl = c.toDataURL('image/jpeg', 0.9);
          setDraftTwin({
            id: `twin_${Date.now().toString(36)}`,
            name: draftTwin?.name || 'My Digital Twin',
            imageDataUrl: optimizedUrl,
            removeBg: draftTwin?.removeBg ?? true,
            fitProfile: draftTwin?.fitProfile ?? 'athletic',
          });
          soundEngine.playBling();
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processPhotoFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processPhotoFile(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Digital Twin Virtual Try-On"
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="sims4-panel w-full max-w-[780px] rounded-3xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <UserCheck className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-[#0F172A] truncate">
                Digital Twin Try-On
              </h2>
              <p className="text-xs text-slate-600 truncate">
                Upload your photo to tailor every piece directly onto your own Digital Twin — instant &amp; free.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="sims4-btn w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close Digital Twin studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body: Live Tailored Preview + Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 sm:p-5">
          {/* Left: Live Digital Twin Try-On Preview */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative rounded-2xl sims4-studio-bg p-3 min-h-[280px] sm:min-h-[340px] flex flex-col items-center justify-end overflow-hidden border-2 transition-all ${
              isDragging
                ? 'border-[#00D8FF] ring-4 ring-[#00D8FF]/25'
                : 'border-white/80'
            }`}
          >
            <div className="relative w-full h-[270px] sm:h-[310px] flex items-end justify-center pointer-events-none">
              <VirtualTryOnHeroCanvas
                equippedItems={equippedItems}
                colorwayId={colorwayId}
                digitalTwin={draftTwin}
                alt="Digital Twin virtual try-on preview"
              />
            </div>

            <div
              aria-hidden="true"
              className="w-[54%] h-3 rounded-full bg-slate-900/14 blur-md -mt-1"
            />
          </div>

          {/* Right: Upload & Fit Controls */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              {/* Upload / Camera Capture Actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="sims4-btn h-11 px-3 rounded-2xl inline-flex items-center justify-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#0284C7]" />
                  <span>Upload Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="sims4-btn h-11 px-3 rounded-2xl inline-flex items-center justify-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#0284C7]" />
                  <span>Take Photo</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {uploadError && (
                <p className="text-xs font-semibold text-rose-600">{uploadError}</p>
              )}

              <p className="text-[11px] text-slate-600 leading-relaxed">
                Tip: Stand straight facing the camera in a full-body photo (against a light wall for automatic cutout). Your photo stays strictly on your device.
              </p>

              {/* Twin Name Input */}
              <div>
                <label
                  htmlFor="twin-name-input"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1"
                >
                  Twin Label
                </label>
                <input
                  id="twin-name-input"
                  type="text"
                  maxLength={24}
                  disabled={!draftTwin}
                  value={draftTwin?.name ?? 'Mrbiggs717o'}
                  onChange={(e) => {
                    if (!draftTwin) return;
                    setDraftTwin({ ...draftTwin, name: e.target.value });
                  }}
                  placeholder="My Digital Twin"
                  className="w-full h-10 px-3 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-[#0F172A] focus:outline-none focus:border-[#0284C7] disabled:opacity-55"
                />
              </div>

              {/* Tailoring Fit Profile */}
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Tailoring Fit
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {FIT_PROFILES.map((fp) => {
                    const active =
                      (draftTwin?.fitProfile ?? 'athletic') === fp.id;
                    return (
                      <button
                        key={fp.id}
                        type="button"
                        disabled={!draftTwin}
                        onClick={() => {
                          if (!draftTwin) return;
                          soundEngine.playTick();
                          setDraftTwin({ ...draftTwin, fitProfile: fp.id });
                        }}
                        className={`h-9 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-45 ${
                          active
                            ? 'sims4-active-cyan text-[#0284C7]'
                            : 'sims4-btn text-slate-700'
                        }`}
                      >
                        {fp.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto Studio Background Cutout Toggle */}
              {draftTwin && (
                <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-white/75 border border-white cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-[#0F172A]">
                      Studio Cutout
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Auto-remove bright/white studio backdrop
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftTwin.removeBg}
                    onChange={(e) => {
                      soundEngine.playTick();
                      setDraftTwin({ ...draftTwin, removeBg: e.target.checked });
                    }}
                    className="w-4 h-4 accent-[#0284C7] cursor-pointer"
                  />
                </label>
              )}
            </div>

            {/* Footer CTAs */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/60">
              {draftTwin && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playRemove();
                    setDraftTwin(null);
                  }}
                  className="sims4-btn h-11 px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Use Mrbiggs</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playEquip();
                  onApplyTwin(draftTwin);
                  onClose();
                }}
                className="sims4-btn-confirm flex-1 h-11 px-5 rounded-full inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-display font-extrabold cursor-pointer whitespace-nowrap"
              >
                {draftTwin ? (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Apply Digital Twin</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Keep Mrbiggs717o</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
