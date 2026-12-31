/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowBigUp, Building2, Eye, Lightbulb, PenTool, User, type LucideIcon } from 'lucide-react';
import type { VillaView } from '../../room3d/types';

interface VillaHudDockProps {
  view: VillaView;
  isDarkSky: boolean;
  glassSurface: string;
  pillIdle: string;
  pillActive: string;
  onSelectView: (view: VillaView) => void;
  /** House lighting remote — house only, hidden in the car / Nashville */
  showLighting: boolean;
  lightingOpen: boolean;
  onToggleLighting: () => void;
  /** Biggs's 3D red marker — house only, for sketching reference marks */
  showMarker: boolean;
  markerOpen: boolean;
  onToggleMarker: () => void;
}

const VIEWS: { id: VillaView; label: string; title: string; icon: LucideIcon }[] = [
  { id: 'behind', label: 'Behind', title: 'Behind Biggs (1)', icon: ArrowBigUp },
  { id: 'facing', label: 'Facing', title: 'Facing Biggs (2)', icon: User },
  { id: 'eyes', label: 'His eyes', title: 'Through his eyes (3)', icon: Eye },
  { id: 'house', label: 'House', title: 'The house from outside (4)', icon: Building2 },
];

/** Four fixed cameras, plus the house lighting remote and red marker. */
export const VillaHudDock = React.memo(function VillaHudDock({
  view,
  isDarkSky,
  glassSurface,
  pillIdle,
  pillActive,
  onSelectView,
  showLighting,
  lightingOpen,
  onToggleLighting,
  showMarker,
  markerOpen,
  onToggleMarker,
}: VillaHudDockProps) {
  return (
    <>
      <div
        className={`pointer-events-auto flex items-center gap-0.5 border rounded-full p-0.5 sm:p-1 shadow-[0_8px_26px_rgba(0,0,0,0.18)] max-w-full ${glassSurface}`}
      >
        <div role="radiogroup" aria-label="Camera" className="flex items-center gap-0.5">
          {VIEWS.map(({ id, label, title, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                title={title}
                onClick={() => onSelectView(id)}
                className={`min-h-[38px] sm:min-h-[44px] min-w-[48px] sm:min-w-[56px] px-1.5 sm:px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  active ? 'bg-emerald-600 text-white' : pillIdle
                }`}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                {label}
              </button>
            );
          })}
        </div>
        <span className={`w-px h-5 sm:h-6 mx-0.5 shrink-0 ${isDarkSky ? 'bg-white/15' : 'bg-slate-900/12'}`} />
        {showLighting && (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={lightingOpen}
            title="Lights by room"
            onClick={onToggleLighting}
            className={`min-h-[44px] min-w-[52px] sm:min-w-[56px] px-1.5 sm:px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold whitespace-nowrap cursor-pointer transition-colors ${
              lightingOpen ? pillActive : pillIdle
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Lights
          </button>
        )}
        {showMarker && (
          <button
            type="button"
            aria-pressed={markerOpen}
            title="Biggs's red marker"
            onClick={onToggleMarker}
            className={`min-h-[44px] min-w-[52px] sm:min-w-[56px] px-1.5 sm:px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold whitespace-nowrap cursor-pointer transition-colors ${
              markerOpen ? 'bg-red-600 text-white' : pillIdle
            }`}
          >
            <PenTool className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Marker
          </button>
        )}
      </div>
    </>
  );
});
