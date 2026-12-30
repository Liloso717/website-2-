/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowBigUp, Building2, Compass, Eye, Lightbulb, PenTool, User, type LucideIcon } from 'lucide-react';
import type { VillaPlace, VillaView } from '../../room3d/types';

interface VillaHudDockProps {
  view: VillaView;
  /** The room Biggs is in */
  place: VillaPlace;
  placesOpen: boolean;
  isDarkSky: boolean;
  glassSurface: string;
  pillIdle: string;
  pillActive: string;
  onSelectView: (view: VillaView) => void;
  onTogglePlaces: () => void;
  onGoTo: (place: VillaPlace) => void;
  /** Out over Nashville, as if through the telescope on the roof */
  onSeeCity: () => void;
  /** Shows the Bitcoin billboard outside */
  onTipBitcoin: () => void;
  /** Easy teleport destinations */
  onTeleport: () => void;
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

const PLACES: { id: VillaPlace; label: string }[] = [
  { id: 'shop', label: 'Showroom' },
  { id: 'studio', label: 'TheWclubbiggs VIP' },
  { id: 'garage', label: 'Garage' },
  { id: 'loft', label: 'Loft' },
  { id: 'vip', label: 'VIP Lounge' },
  { id: 'calendar', label: 'Live calendar' },
  { id: 'map', label: 'Tour map' },
  { id: 'closet', label: 'Walk-in closet' },
  { id: 'museum', label: 'Museum' },
  { id: 'yard', label: 'River & runway' },
  { id: 'roof', label: 'Rooftop bar' },
  { id: 'ledge', label: 'Roof ledge' },
  { id: 'front', label: 'Front door' },
];

/** Four fixed cameras, and the rooms Biggs can walk to. */
export const VillaHudDock = React.memo(function VillaHudDock({
  view,
  place,
  placesOpen,
  isDarkSky,
  glassSurface,
  pillIdle,
  pillActive,
  onSelectView,
  onTogglePlaces,
  onGoTo,
  onSeeCity,
  onTipBitcoin,
  onTeleport,
  showLighting,
  lightingOpen,
  onToggleLighting,
  showMarker,
  markerOpen,
  onToggleMarker,
}: VillaHudDockProps) {
  return (
    <>
      {placesOpen && (
        <div
          role="menu"
          aria-label="Where should Biggs go?"
          className={`pointer-events-auto flex flex-wrap justify-center gap-1.5 max-w-[360px] rounded-[24px] border p-2 shadow-[0_14px_40px_rgba(0,0,0,0.28)] ${glassSurface}`}
        >
          {PLACES.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              aria-current={place === id || undefined}
              onClick={() => onGoTo(id)}
              className={`min-h-[44px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                place === id ? pillActive : pillIdle
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={onSeeCity}
            className={`min-h-[44px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap cursor-pointer transition-colors ${pillIdle}`}
          >
            Nashville
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onTeleport}
            className="min-h-[44px] px-4 rounded-full text-[13px] font-extrabold whitespace-nowrap cursor-pointer transition-colors bg-[#D8B15A] text-[#0C3A3D]"
          >
            ⚡ Teleport
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onTipBitcoin}
            className={`min-h-[44px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap cursor-pointer transition-colors ${pillIdle}`}
          >
            Bitcoin billboard
          </button>
        </div>
      )}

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
            className={`min-h-[38px] sm:min-h-[44px] min-w-[46px] sm:min-w-[54px] px-1.5 sm:px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold whitespace-nowrap cursor-pointer transition-colors ${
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
            className={`min-h-[38px] sm:min-h-[44px] min-w-[46px] sm:min-w-[54px] px-1.5 sm:px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold whitespace-nowrap cursor-pointer transition-colors ${
              markerOpen ? 'bg-red-600 text-white' : pillIdle
            }`}
          >
            <PenTool className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Marker
          </button>
        )}
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={placesOpen}
          title="Send Biggs to a room"
          onClick={onTogglePlaces}
          className={`min-h-[38px] sm:min-h-[44px] min-w-[48px] sm:min-w-[56px] px-1.5 sm:px-2 rounded-full flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none font-bold whitespace-nowrap cursor-pointer transition-colors ${
            placesOpen ? pillActive : pillIdle
          }`}
        >
          <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          Go to
        </button>
      </div>
    </>
  );
});
