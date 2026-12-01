import { ChevronRight } from 'lucide-react';
import type { Dispatch, SetStateAction, RefObject } from 'react';

export interface MainMenuScreenProps {
  activeRowRef: RefObject<HTMLButtonElement | null>;
  mainMenuCursor: number;
  mainMenuItems: ({ id: "nowPlaying"; label: string; meta: string; } | { id: "switchRadio"; label: string; meta: string; } | { id: "spinWheel"; label: string; meta: string; } | { id: "topAll"; label: string; meta: string; } | { id: "topSC"; label: string; meta: string; } | { id: "topAM"; label: string; meta: string; } | { id: "recent"; label: string; meta: string; } | { id: "songs"; label: string; meta: string; } | { id: "saved"; label: string; meta: string; } | { id: "albums"; label: string; meta: string; } | { id: "colors"; label: string; meta: string; } | { id: "clicker"; label: string; meta: string; })[];
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  openMainMenuItem: (id: "nowPlaying" | "switchRadio" | "spinWheel" | "topAll" | "topSC" | "topAM" | "recent" | "songs" | "saved" | "albums" | "colors" | "clicker") => void;
  setMainMenuCursor: Dispatch<SetStateAction<number>>;
}

export function MainMenuScreen({
  activeRowRef,
  mainMenuCursor,
  mainMenuItems,
  onTriggerHaptic,
  openMainMenuItem,
  setMainMenuCursor,
}: MainMenuScreenProps) {
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#CBD5E1]/70 text-left">
      {mainMenuItems.map((item, idx) => {
        const isHighlighted = mainMenuCursor === idx;
        return (
          <button
            key={item.id}
            ref={isHighlighted ? activeRowRef : null}
            type="button"
            onMouseEnter={() => setMainMenuCursor(idx)}
            onClick={() => {
              onTriggerHaptic(8);
              openMainMenuItem(item.id);
            }}
            className={`w-full px-2.5 py-[6.5px] flex items-center justify-between gap-1 text-[10px] font-semibold cursor-pointer border-0 ${
              isHighlighted
                ? 'text-white'
                : 'text-[#0F172A] bg-transparent hover:bg-[#DCE6F2]'
            }`}
            style={
              isHighlighted
                ? {
                    background: 'linear-gradient(180deg, #5AA3FF 0%, #1E6CE0 100%)',
                  }
                : undefined
            }
          >
            <span className="truncate flex items-center gap-1.5">
              <span>{item.label}</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              {item.meta && (
                <span
                  className={`text-[9px] font-mono tabular-nums ${
                    isHighlighted ? 'text-white/85' : 'text-[#64748B]'
                  }`}
                >
                  {item.meta}
                </span>
              )}
              <ChevronRight className="w-3 h-3" strokeWidth={2.5} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
