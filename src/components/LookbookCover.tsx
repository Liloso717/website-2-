/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X } from 'lucide-react';
import coverLarge from '../assets/images/lookbook_cover_fw_2048.webp';
import coverSmall from '../assets/images/lookbook_cover_fw_768.webp';

interface LookbookCoverProps {
  onOpenInside: () => void;
  onClose: () => void;
}

/** Front cover of the villa's lookbook magazine. Tapping it opens the pages. */
export function LookbookCover({ onOpenInside, onClose }: LookbookCoverProps) {
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="TheWclubbiggs lookbook, Fall/Winter cover"
      className="relative z-10 w-full max-w-5xl max-h-full my-auto px-3 flex flex-col items-center gap-4"
    >
      <button
        type="button"
        autoFocus
        onClick={onOpenInside}
        aria-label="Open the lookbook"
        className="block max-w-full cursor-pointer rounded-[3px] border-l-[5px] border-[#0C3A3D] bg-[#d9d7d3] shadow-[0_24px_60px_rgba(0,0,0,0.6)] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#FFD23F]"
      >
        <img
          src={coverLarge}
          srcSet={`${coverSmall} 768w, ${coverLarge} 2048w`}
          sizes="(min-width: 1024px) 1000px, 96vw"
          width={2048}
          height={1536}
          alt="TheWclubbiggs lookbook cover, Fall/Winter edition: three looks, a teal tiger fur jacket, a black long sleeve and a cream long sleeve"
          draggable={false}
          className="block w-auto h-auto max-w-full max-h-[74dvh]"
        />
      </button>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenInside}
          className="min-h-12 px-6 rounded-full bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] text-[15px] font-extrabold cursor-pointer"
        >
          Open the lookbook
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to the villa"
          className="w-12 h-12 rounded-full bg-[#1B1815] text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </section>
  );
}
