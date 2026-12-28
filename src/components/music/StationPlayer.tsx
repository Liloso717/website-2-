/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';
import { mountStationPlayer, playStation, stopStation, useStation } from '../../services/stationPlayer';

/**
 * Spotify's own player for the station that's on. It stays in sight while the music plays, which is how Spotify lets
 * other sites use it, and it goes when the station's turned off.
 */
export const StationPlayer: React.FC<{ inHouse: boolean }> = ({ inHouse }) => {
  const { station, needsTap, failed, underIpod } = useStation();
  const hostRef = useRef<HTMLDivElement>(null);
  const on = Boolean(station) && !failed;

  useEffect(() => {
    if (!on || !hostRef.current) return;
    return mountStationPlayer(hostRef.current);
  }, [on]);

  if (!station) return null;
  return createPortal(
    <section
      aria-label="Radio station"
      className={`fixed z-[62] left-1/2 -translate-x-1/2 w-[min(94vw,360px)] rounded-2xl bg-[#0C3A3D] text-white shadow-[0_12px_32px_rgba(0,0,0,0.4)] overflow-hidden ${
        underIpod ? 'bottom-[64px]' : inHouse ? 'top-[118px]' : 'top-[84px]'
      }`}
    >
      <header className={`flex items-center gap-2 pl-3.5 pr-1 min-h-[44px] ${underIpod ? 'hidden' : ''}`}>
        <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: station.color }} />
        <p className="min-w-0 flex-1 text-sm font-bold leading-tight truncate">{station.name}</p>
        <button
          type="button"
          onClick={stopStation}
          aria-label="Turn the station off"
          className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </header>
      {failed ? (
        <div className="px-3.5 pb-3 flex items-center gap-2">
          <p className="flex-1 text-sm leading-snug text-white/85">Spotify didn't load.</p>
          <button type="button" onClick={() => playStation(station.id)} className="min-h-[44px] px-3 rounded-lg bg-white/15 text-sm font-bold cursor-pointer">
            Try again
          </button>
          <a
            href={`https://open.spotify.com/playlist/${station.playlist}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3 rounded-lg bg-white/15 text-sm font-bold inline-flex items-center gap-1.5"
          >
            Open Spotify
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      ) : (
        <>
          <div ref={hostRef} className={`h-[80px] mx-1.5 rounded-xl overflow-hidden bg-black/30 ${underIpod ? 'mt-1.5' : ''}`} />
          <p aria-live="polite" className={`px-3.5 text-[13px] leading-snug text-white/85 ${underIpod ? 'py-1.5' : 'py-2'}`}>
            {needsTap ? 'Tap play on the player to hear it.' : 'Sign in to Spotify there for full songs.'}
          </p>
        </>
      )}
    </section>,
    document.body
  );
};
