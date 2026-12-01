import { IPOD_COLOR_THEMES } from './ipodThemes';
import type { Dispatch, SetStateAction, RefObject } from 'react';

export interface ColorsScreenProps {
  activeRowRef: RefObject<HTMLButtonElement | null>;
  colorCursor: number;
  handleSelectColor: (colorId: string) => void;
  selectedColorId: string;
  setColorCursor: Dispatch<SetStateAction<number>>;
}

export function ColorsScreen({
  activeRowRef,
  colorCursor,
  handleSelectColor,
  selectedColorId,
  setColorCursor,
}: ColorsScreenProps) {
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
      {IPOD_COLOR_THEMES.map((color, idx) => {
        const isHighlighted = colorCursor === idx;
        const isActive = color.id === selectedColorId;
        return (
          <button
            key={color.id}
            ref={isHighlighted ? activeRowRef : null}
            type="button"
            onMouseEnter={() => setColorCursor(idx)}
            onClick={() => {
              handleSelectColor(color.id);
              setColorCursor(idx);
            }}
            className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-1.5 text-[10px] cursor-pointer border-0 ${
              isHighlighted
                ? 'text-white font-semibold'
                : 'text-[#1E293B] bg-transparent hover:bg-[#DCE6F2]'
            }`}
            style={
              isHighlighted
                ? {
                    background: 'linear-gradient(180deg, #5AA3FF 0%, #1E6CE0 100%)',
                  }
                : undefined
            }
          >
            <span className="flex items-center gap-2 truncate">
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-black/25"
                style={{ background: color.swatchBg }}
              />
              <span className="truncate">{color.name}</span>
            </span>
            {isActive && (
              <span
                className={`text-[9px] font-mono ${
                  isHighlighted ? 'text-white' : 'text-[#1E6CE0]'
                }`}
              >
                On
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
