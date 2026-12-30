/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Force-mute (or explicitly unmute) the real Iron Meridian inside its same-origin
 * mirror iframe. Mike's rule: no volume playing on Iron Meridian unless he turns
 * it on himself.
 *
 * Layers, so no single hole lets sound out:
 * - The iframe never gets the `autoplay` permission (set at the iframe element).
 * - A guard is installed in the game page: while muted, AudioContext.resume()
 *   is a no-op, so the game's own audioInit() (fired by its menu/deploy/touch
 *   handlers) can create a context but can never start it.
 * - Every call re-asserts the state: master gain 0 + context suspended +
 *   any media elements muted, so a rematch/menu return can't sneak sound back.
 * Unmuting only happens through here, from Mike tapping the Sound button.
 */
export function setIronMeridianMuted(frame: HTMLIFrameElement | null, muted: boolean): void {
  const win = frame?.contentWindow as (Window & { eval: (code: string) => unknown }) | null;
  if (!win) return;
  try {
    win.eval(
      '(()=>{try{' +
        'if(!window.__wclubAudioGuard){window.__wclubAudioGuard=1;window.__wclubMuted=true;' +
        'const AC=window.AudioContext||window.webkitAudioContext;' +
        'if(AC&&AC.prototype&&AC.prototype.resume){const resume=AC.prototype.resume;' +
        'AC.prototype.resume=function(){if(window.__wclubMuted)return Promise.resolve();' +
        'return resume.call(this)};}}' +
        `window.__wclubMuted=${muted ? 'true' : 'false'};` +
        "try{if(typeof AU!=='undefined'&&AU.ctx){" +
        'if(window.__wclubMuted){if(AU.master)AU.master.gain.value=0;AU.ctx.suspend();}' +
        'else{if(AU.master)AU.master.gain.value=0.55;AU.ctx.resume();}}}catch(e){}' +
        "document.querySelectorAll('audio,video').forEach(m=>{" +
        'm.muted=window.__wclubMuted;if(window.__wclubMuted)m.volume=0;});' +
        '}catch(e){}})()'
    );
  } catch {
    // Cross-origin fallback frame: not scriptable. It also has no autoplay
    // permission and no pointer events (demo) / starts at its menu (playable),
    // so nothing can start audio by itself there either.
  }
}
