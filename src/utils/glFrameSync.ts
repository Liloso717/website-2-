/**
 * Shared GPU frame pacing for the Three.js scenes.
 *
 * After a frame is drawn, waits for the GPU to finish (WebGL2 fenceSync) and
 * then schedules the next frame ~80ms later, so software-rendered devices keep
 * the main thread responsive. Falls back to a plain 80ms timer on WebGL1.
 */
export function createAfterDraw(
  glCtx: WebGLRenderingContext | WebGL2RenderingContext,
  isDisposed: () => boolean,
  setTimer: (id: number) => void
): (cb: () => void) => void {
  const gl2 =
    typeof WebGL2RenderingContext !== 'undefined' && glCtx instanceof WebGL2RenderingContext
      ? glCtx
      : null;

  return function afterDraw(cb: () => void) {
    if (isDisposed()) return;
    if (gl2) {
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl2.flush();
        const poll = () => {
          if (isDisposed()) {
            gl2.deleteSync(sync);
            return;
          }
          const state = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
          if (state === gl2.UNSIGNALED) {
            setTimer(window.setTimeout(poll, 5));
          } else {
            gl2.deleteSync(sync);
            setTimer(window.setTimeout(cb, 80));
          }
        };
        setTimer(window.setTimeout(poll, 5));
        return;
      }
    }
    setTimer(window.setTimeout(cb, 80));
  };
}
