/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { setIronMeridianMuted } from './ironMeridianSilence';

/** The real game, mirrored through this site's server so the house can start its spectate mode */
const DEMO_URL = '/api/iron-meridian/index.html';
/** The game itself, if the mirror isn't reachable (static hosting): real battle, menu and all */
const DIRECT_URL = 'https://liloso717.github.io/Liloso717-diff/';

interface IronMeridianDemoProps {
  /** Ref to the 640×360 element the scene lines up behind the man cave TV screen */
  projectedScreenRef: React.Ref<HTMLDivElement>;
  /** The real battle is up and spectating (or, on the fallback, at least loaded) */
  onReadyChange: (ready: boolean) => void;
}

/**
 * The REAL Iron Meridian, loaded up and auto-playing its own AI-vs-AI spectate battle
 * (the game's battle director) on the man cave TV — no fake sim. It sits behind the
 * 3D scene at 640×360 like the shop TV player, and the scene makes the cave screen a
 * window onto it. Silent always: spectate is started without the game's audio init,
 * and any audio context is suspended. Capped at 30fps and 0.6 dynamic resolution so
 * the house stays smooth on a phone; the picture is the game's own.
 */
export const IronMeridianDemo: React.FC<IronMeridianDemoProps> = ({
  projectedScreenRef,
  onReadyChange,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [mirrored, setMirrored] = useState(false);
  const readyRef = useRef(false);

  // Prefer the same-origin mirror (scriptable); fall back to the game page itself
  useEffect(() => {
    let gone = false;
    fetch(DEMO_URL, { method: 'HEAD' })
      .then((r) => {
        if (gone) return;
        setMirrored(r.ok);
        setSrc(r.ok ? DEMO_URL : DIRECT_URL);
      })
      .catch(() => {
        if (!gone) setSrc(DIRECT_URL);
      });
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (!src) return;
    readyRef.current = false;
    onReadyChange(false);
    let gone = false;
    let timer = 0;

    const startSpectate = () => {
      const frame = iframeRef.current;
      const win = frame?.contentWindow;
      const doc = frame?.contentDocument;
      if (!win || !doc) return false;
      try {
        // Broadcast-clean: no HUD, touch controls, ticker or menus over the battle.
        // The letterbox + caption stay — that's the game's own spectate look.
        if (!doc.getElementById('wclub-demo-style')) {
          const style = doc.createElement('style');
          style.id = 'wclub-demo-style';
          style.textContent =
            '#hud,#top,#comms,#feed,#mini,#touch,#unstick,#dirTicker,#bootSkip{display:none!important}';
          doc.head.appendChild(style);
        }
        // Silence first, guaranteed: install the mute guard before spectate starts.
        // No autoplay permission on the iframe, the bWatch2 handler never
        // initialises audio, and the guard blocks resume() + zeroes the master
        // gain even if some other handler ever creates an audio context.
        setIronMeridianMuted(frame, true);
        // "Spectate" on the deploy screen: same spectate state as the menu button,
        // but that handler never initialises audio, so the demo stays silent.
        const watch = doc.getElementById('bWatch2') as HTMLButtonElement | null;
        if (!watch) return false;
        watch.click();
        if (doc.documentElement.dataset.wclubDemo) return true;
        doc.documentElement.dataset.wclubDemo = '1';
        // Phone discipline: 30fps cap + dynamic resolution capped at 0.6, audio suspended.
        (win as Window & { eval: (code: string) => unknown }).eval(
          '(()=>{try{const raf=window.requestAnimationFrame.bind(window);let last=0;' +
            'window.requestAnimationFrame=cb=>raf(t=>{if(t-last>=33){last=t;cb(t)}' +
            'else window.requestAnimationFrame(cb)});}catch(e){}' +
            'try{const s=POST.scale.bind(POST);POST.scale=m=>s(Math.min(m,0.6));' +
            'POST.scale(0.6);PERF.pr=0.6;}catch(e){}' +
            'try{if(AU.ctx)AU.ctx.suspend();}catch(e){}})()'
        );
        return true;
      } catch {
        return false;
      }
    };

    const poll = () => {
      if (gone) return;
      const frame = iframeRef.current;
      // Re-assert silence on every watch tick: rematch/menu returns included
      if (mirrored) setIronMeridianMuted(frame, true);
      const doc = frame?.contentDocument;
      if (mirrored && doc && doc.readyState === 'complete') {
        const menu = doc.getElementById('menu');
        const booted = !doc.getElementById('boot');
        if (menu && !menu.classList.contains('hidden')) startSpectate();
        if (booted && menu?.classList.contains('hidden')) {
          if (!readyRef.current) {
            readyRef.current = true;
            onReadyChange(true);
          }
          // Spectating. Keep a slow watch so if a match ever ends and a menu
          // comes back, the demo puts itself back into spectate.
          timer = window.setTimeout(poll, 1000);
          return;
        }
      }
      timer = window.setTimeout(poll, 500);
    };
    timer = window.setTimeout(poll, 500);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      onReadyChange(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, mirrored]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <div
        ref={projectedScreenRef}
        style={{ transformOrigin: '0 0', transform: 'scale(0.3)' }}
        className="fixed top-0 left-0 w-[640px] h-[360px] overflow-hidden pointer-events-none bg-black"
      >
        {src && (
          <iframe
            ref={iframeRef}
            src={src}
            title="Iron Meridian spectate battle"
            tabIndex={-1}
            // No autoplay permission: the demo must never make a sound
            allow="fullscreen; gamepad"
            className="absolute inset-0 w-full h-full border-0 pointer-events-none"
            onLoad={() => {
              if (!mirrored && !readyRef.current) {
                readyRef.current = true;
                onReadyChange(true);
              }
            }}
          />
        )}
        {/* Broadcast bug over the real battle */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded bg-black/55 px-2 py-1">
          <span className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-[11px] font-extrabold tracking-[0.18em] text-white">SPECTATE</span>
        </div>
      </div>
    </div>
  );
};
