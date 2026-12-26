/**
 * Mobile / constrained-device detection and HTMLCanvasElement backing-store
 * release helpers to prevent iOS Safari / mobile WebKit Jetsam OOM crashes.
 */

let cachedMobileLowMem: boolean | null = null;

export function isMobileOrLowMemDevice(): boolean {
  if (cachedMobileLowMem !== null) return cachedMobileLowMem;
  if (typeof window === 'undefined') return false;

  try {
    const coarse =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(max-width: 768px)').matches);
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const mobileUa = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
    const devMem = (navigator as unknown as { deviceMemory?: number })
      .deviceMemory;
    const lowMem = typeof devMem === 'number' && devMem <= 4;

    cachedMobileLowMem = Boolean(coarse || mobileUa || lowMem);
    return cachedMobileLowMem;
  } catch {
    return false;
  }
}

/**
 * Explicitly shrinks an HTMLCanvasElement to 0x0 so iOS Safari / WebKit
 * immediately frees its GPU/CPU pixel backing store rather than holding
 * onto megabytes of dead buffers until GC or Jetsam termination.
 */
export function releaseCanvas(
  canvas: HTMLCanvasElement | null | undefined
): void {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    // Ignore detached or immutable canvas errors
  }
}

/**
 * Safari < 14 safe MediaQueryList listener helper.
 */
export function safeAddMediaQueryListener(
  mq: MediaQueryList,
  listener: (ev: MediaQueryListEvent) => void
): () => void {
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }
  const legacy = mq as unknown as {
    addListener?: (cb: (ev: MediaQueryListEvent) => void) => void;
    removeListener?: (cb: (ev: MediaQueryListEvent) => void) => void;
  };
  if (typeof legacy.addListener === 'function') {
    legacy.addListener(listener);
    return () => legacy.removeListener?.(listener);
  }
  return () => {};
}

let cachedSoftwareWebGL: boolean | null = null;

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) once per page
 * load without calling WEBGL_lose_context.loseContext(), which can trip
 * Chromium's "Web page caused context loss and was blocked" origin lock.
 */
export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareWebGL !== null) return cachedSoftwareWebGL;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedSoftwareWebGL = false;
    return false;
  }
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      cachedSoftwareWebGL = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    probe.width = 0;
    probe.height = 0;
    cachedSoftwareWebGL =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareWebGL;
  } catch {
    cachedSoftwareWebGL = true;
    return true;
  }
}

