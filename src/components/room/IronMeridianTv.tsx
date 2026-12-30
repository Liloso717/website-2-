/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { setIronMeridianMuted } from './ironMeridianSilence';

/** Same-origin mirror of the game, so the house can guarantee it starts silent */
const MIRROR_URL = '/api/iron-meridian/index.html';

interface IronMeridianTvProps {
  url: string;
  onClose: () => void;
}

const size = () => ({ w: window.innerWidth, h: window.innerHeight });

/**
 * The man cave's TV, filling the screen with Iron Meridian on it. The game is made for a phone held sideways,
 * so on one held upright the whole TV lies on its side, which also works with rotation lock on.
 */
export const IronMeridianTv: React.FC<IronMeridianTvProps> = ({ url, onClose }) => {
  const [{ w, h }, setSize] = useState(size);
  const [ready, setReady] = useState(false);
  // No volume playing unless Mike turns it on himself, right here
  const [soundOn, setSoundOn] = useState(false);
  const soundOnRef = useRef(false);
  soundOnRef.current = soundOn;
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [mirrored, setMirrored] = useState(false);

  // Prefer the same-origin mirror (scriptable, so silence is enforceable);
  // fall back to the game page itself, which still gets no autoplay permission.
  useEffect(() => {
    let gone = false;
    fetch(MIRROR_URL, { method: 'HEAD' })
      .then((r) => {
        if (gone) return;
        setMirrored(r.ok);
        setSrc(r.ok ? MIRROR_URL : url);
      })
      .catch(() => {
        if (!gone) setSrc(url);
      });
    return () => {
      gone = true;
    };
  }, [url]);

  // Keep the game at Mike's chosen volume: muted until he taps Sound on.
  // Re-asserted on a tick so menu/deploy/rematch audio init can't sneak past.
  useEffect(() => {
    if (!src || !mirrored) return;
    const enforce = () => setIronMeridianMuted(iframeRef.current, !soundOnRef.current);
    enforce();
    const id = window.setInterval(enforce, 400);
    return () => window.clearInterval(id);
  }, [src, mirrored, soundOn]);
  useEffect(() => {
    const measure = () => setSize(size());
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const upright = h > w;

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Iron Meridian on Biggs's TV"
      className="absolute inset-0 z-[74] overflow-hidden bg-[#0A302D] select-none"
    >
      <div
        className="absolute top-0 left-0 flex flex-col bg-[#111317]"
        style={{
          width: upright ? h : w,
          height: upright ? w : h,
          transformOrigin: '0 0',
          transform: upright ? `translateX(${w}px) rotate(90deg)` : undefined,
          // Clear of the notch and the home bar, whichever ends of the TV they're at
          padding: upright
            ? '7px max(9px, env(safe-area-inset-bottom, 0px)) 0 max(9px, env(safe-area-inset-top, 0px))'
            : '7px max(9px, env(safe-area-inset-right, 0px)) 0 max(9px, env(safe-area-inset-left, 0px))',
        }}
      >
        <div className="relative flex-1 min-h-0 rounded-[6px] overflow-hidden bg-[#0A0B0C]">
          {!ready && (
            <p role="status" className="absolute inset-0 flex items-center justify-center font-display font-extrabold text-2xl text-[#FFB072]">
              Turning on Iron Meridian…
            </p>
          )}
          {src && (
            <iframe
              ref={iframeRef}
              src={src}
              title="Iron Meridian"
              onLoad={() => {
                setReady(true);
                if (mirrored) setIronMeridianMuted(iframeRef.current, !soundOnRef.current);
              }}
              // No autoplay permission: the game starts silent, always
              allow="fullscreen; gamepad; accelerometer; gyroscope"
              className="absolute inset-0 w-full h-full border-0"
            />
          )}
        </div>
        {/* The TV's bottom edge, where the way out is, clear of the game's own buttons */}
        <div className="h-11 shrink-0 flex items-center justify-between px-1">
          <span className="text-[13px] font-bold text-white/75">Biggs’s TV</span>
          <button
            type="button"
            aria-pressed={soundOn}
            onClick={() => setSoundOn((on) => !on)}
            className="h-11 px-4 rounded-full text-[14px] font-bold text-white flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            {soundOn ? 'Sound on' : 'Sound off'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-4 rounded-full text-[14px] font-bold text-white flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
            Turn off
          </button>
        </div>
      </div>
    </section>
  );
};
