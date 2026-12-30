/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Share2, X } from 'lucide-react';
import { playIpodSound } from '../../utils/ipodSounds';

interface StudioCameraProps {
  /** Takes the picture. Null if it didn't work. */
  onShoot: () => Promise<Blob | null>;
  /** Biggs gets off the prop. Left out, it's just the shutter */
  onLeave?: () => void;
  leaveLabel?: string;
  onPhotoOpenChange: (open: boolean) => void;
  onToast: (message: string) => void;
}

interface Shot {
  url: string;
  file: File;
}

/** The shutter that comes up while Biggs is on a studio prop, and the photo it takes. */
export function StudioCamera({ onShoot, onLeave, leaveLabel = 'Hop off', onPhotoOpenChange, onToast }: StudioCameraProps) {
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(0);
  const saveRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!shot) return;
    saveRef.current?.focus({ preventScroll: true });
    return () => URL.revokeObjectURL(shot.url);
  }, [shot]);
  // Whatever closes this also gives the house its keys back
  useEffect(() => () => onPhotoOpenChange(false), []);

  const close = () => {
    setShot(null);
    onPhotoOpenChange(false);
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!shot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      closeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shot]);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    setFlash((n) => n + 1);
    playIpodSound('select');
    try {
      const blob = await onShoot();
      if (!blob) throw new Error('No picture');
      setShot({
        url: URL.createObjectURL(blob),
        file: new File([blob], `wclub-studio-${Date.now()}.jpg`, { type: 'image/jpeg' }),
      });
      onPhotoOpenChange(true);
    } catch {
      onToast("That one didn't come out. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const canShare = Boolean(shot && navigator.canShare?.({ files: [shot.file] }));
  const save = async () => {
    if (!shot) return;
    if (canShare) {
      // On a phone this is the sheet with Save Image and every app to post to
      try {
        await navigator.share({ files: [shot.file] });
      } catch {
        // Closed without picking anything
      }
      return;
    }
    const link = document.createElement('a');
    link.href = shot.url;
    link.download = shot.file.name;
    link.click();
    onToast('Photo saved');
  };

  const shutter = (
    <button
      type="button"
      onClick={() => void shoot()}
      disabled={busy}
      aria-label="Take a photo"
      className={`${
        onLeave ? 'w-[58px] h-[58px] border-4' : 'w-12 h-12 border-[3px]'
      } rounded-full border-white bg-[#EE6B20] active:scale-95 disabled:opacity-60 flex items-center justify-center text-white transition-transform cursor-pointer`}
    >
      <Camera className={onLeave ? 'w-6 h-6' : 'w-5 h-5'} />
    </button>
  );

  return (
    <>
      {flash > 0 && <div key={flash} aria-hidden="true" className="studio-flash fixed inset-0 z-40 bg-white pointer-events-none" />}
      {onLeave ? (
        <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-[#0C3A3D]/95 border border-[#F4D482]/60 p-1.5 pr-2 shadow-[0_10px_28px_rgba(0,0,0,0.35)]">
          {shutter}
          <span className="text-white text-sm font-bold whitespace-nowrap">Take a photo</span>
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[44px] px-4 rounded-full bg-white/12 hover:bg-white/20 text-white text-sm font-bold whitespace-nowrap cursor-pointer"
          >
            {leaveLabel}
          </button>
        </div>
      ) : (
        shutter
      )}

      {shot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Your photo"
          data-villa-submodal="true"
          onClick={close}
          className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex flex-col items-center justify-center gap-4 p-4"
        >
          <img
            src={shot.url}
            alt={onLeave ? 'Biggs in TheWclubbiggs VIP' : 'Biggs in his fit'}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[72dvh] max-w-full rounded-2xl border-4 border-white shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
          />
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              ref={saveRef}
              type="button"
              onClick={() => void save()}
              className="min-h-[48px] px-5 rounded-full bg-[#F4D482] hover:bg-[#ffe29a] text-[#1B1815] text-sm font-extrabold flex items-center gap-2 cursor-pointer"
            >
              {canShare ? <Share2 className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              {canShare ? 'Save or post' : 'Save photo'}
            </button>
            <button
              type="button"
              onClick={close}
              className="min-h-[48px] px-5 rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
