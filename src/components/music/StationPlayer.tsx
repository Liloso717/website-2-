/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';
import {
  addStationSlot,
  hasStationSlots,
  mountStationPlayer,
  PLAYER_TALL,
  playStation,
  stationSlot,
  stopStation,
  subscribeStation,
  useStation,
} from '../../services/stationPlayer';

/** A place for Spotify's player in an iPod or a radio, while a station's on */
export const StationSlot: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { station, needsTap, failed } = useStation();
  const ref = useRef<HTMLDivElement>(null);
  const on = Boolean(station);
  useLayoutEffect(() => (on && ref.current ? addStationSlot(ref.current) : undefined), [on]);
  if (!station) return null;
  return (
    <div className={className}>
      <div ref={ref} style={{ height: PLAYER_TALL }} />
      <p aria-live="polite" className={`px-1 text-center text-[13px] leading-snug font-semibold text-white ${needsTap && !failed ? 'pt-1.5' : ''}`}>
        {needsTap && !failed ? 'Tap play on Spotify to hear it' : ''}
      </p>
    </div>
  );
};

interface StationPlayerProps {
  inHouse: boolean;
  /** Something's open over the whole house, so it keeps out of the way until that's shut */
  covered: boolean;
}

/**
 * Spotify's own player for the station that's on. It stays in sight while the music plays, which is how Spotify lets
 * other sites use it: in the iPod or the radio if one's open, or else along the top.
 */
export const StationPlayer: React.FC<StationPlayerProps> = ({ inHouse, covered }) => {
  const { station, needsTap, failed } = useStation();
  const boxRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const on = Boolean(station) && !failed;

  useEffect(() => {
    if (!on || !hostRef.current) return;
    return mountStationPlayer(hostRef.current);
  }, [on]);

  // Goes along with the iPod or radio it's in
  useEffect(() => {
    if (!station) return;
    let frame = 0;
    const follow = () => {
      const box = boxRef.current;
      const slot = stationSlot();
      if (box) {
        box.dataset.inSlot = slot ? 'true' : 'false';
        box.style.left = slot ? `${slot.left}px` : '';
        box.style.top = slot ? `${slot.top}px` : '';
        box.style.width = slot ? `${slot.width}px` : '';
      }
      frame = hasStationSlots() ? requestAnimationFrame(follow) : 0;
    };
    const again = () => {
      if (!frame) follow();
    };
    follow();
    const stop = subscribeStation(again);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, [station]);

  if (!station) return null;
  return createPortal(
    <section
      ref={boxRef}
      aria-label="Radio station"
      data-in-slot="false"
      className={`group fixed z-[62] data-[in-slot=true]:z-[80] rounded-xl text-white data-[in-slot=false]:left-1/2 data-[in-slot=false]:-translate-x-1/2 data-[in-slot=false]:w-[min(96vw,372px)] data-[in-slot=false]:p-1.5 data-[in-slot=false]:bg-[#0C3A3D] data-[in-slot=false]:shadow-[0_10px_28px_rgba(0,0,0,0.38)] ${
        inHouse ? 'data-[in-slot=false]:top-[126px]' : 'data-[in-slot=false]:top-[58px]'
      } ${covered ? 'data-[in-slot=false]:opacity-0 data-[in-slot=false]:pointer-events-none' : ''}`}
    >
      <div className="flex items-stretch gap-1">
        {failed ? (
          <div className="flex-1 min-w-0 px-2 flex flex-wrap items-center gap-2 bg-[#0C3A3D] rounded-xl" style={{ minHeight: PLAYER_TALL }}>
            <p className="flex-1 min-w-[120px] text-sm leading-snug">Spotify didn't load.</p>
            <button type="button" onClick={() => playStation(station.id)} className="min-h-[44px] px-3 rounded-lg bg-white/15 text-sm font-bold cursor-pointer">
              Try again
            </button>
            <a
              href={`https://open.spotify.com/playlist/${station.playlist}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${station.name} on Spotify`}
              className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 inline-flex items-center justify-center"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ) : (
          <div ref={hostRef} className="flex-1 min-w-0 rounded-xl overflow-hidden bg-black/40" style={{ height: PLAYER_TALL }} />
        )}
        <button
          type="button"
          onClick={stopStation}
          aria-label={`Turn off ${station.name}`}
          className="w-10 shrink-0 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer group-data-[in-slot=true]:hidden"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {needsTap && !failed && <p className="pt-1.5 pb-0.5 text-center text-[13px] leading-snug font-semibold group-data-[in-slot=true]:hidden">Tap play on Spotify to hear it</p>}
    </section>,
    document.body
  );
};
