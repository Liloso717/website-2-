/**
 * Mobile / constrained-device detection and HTMLCanvasElement backing-store
 * release helpers to prevent iOS Safari / mobile WebKit Jetsam OOM crashes.
 */

let cachedMobileLowMem: boolean | null = null;
let cachedIsIOS: boolean | null = null;

export function isIOSDevice(): boolean {
  if (cachedIsIOS !== null) return cachedIsIOS;
  if (typeof navigator === 'undefined') return false;
  try {
    const ua = navigator.userAgent || '';
    const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
    const isIPadOSDesktop =
      /Macintosh/i.test(ua) &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1;
    cachedIsIOS = Boolean(isAppleMobile || isIPadOSDesktop);
    return cachedIsIOS;
  } catch {
    return false;
  }
}

export function isMobileOrLowMemDevice(): boolean {
  if (cachedMobileLowMem !== null) return cachedMobileLowMem;
  if (typeof window === 'undefined') return false;

  try {
    const coarse =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(max-width: 768px)').matches);
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const mobileUa = /iPhone|iPad|iPod|Android|Mobile/i.test(ua) || isIOSDevice();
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
 * Extracts raw RGBA pixels from a 2D canvas into a plain Uint8Array and
 * immediately releases the HTMLCanvasElement backing store (0x0).
 * Keeps WebKit's strict per-process 2D canvas IOSurface budget near zero on iPhone.
 */
export function extractCanvasRgbaAndRelease(
  canvas: HTMLCanvasElement
): { data: Uint8Array; width: number; height: number } | null {
  const width = canvas.width;
  const height = canvas.height;
  if (width <= 0 || height <= 0) {
    releaseCanvas(canvas);
    return null;
  }
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
    if (!ctx) {
      releaseCanvas(canvas);
      return null;
    }
    const img = ctx.getImageData(0, 0, width, height);
    const copy = new Uint8Array(img.data.buffer.slice(0));
    releaseCanvas(canvas);
    return { data: copy, width, height };
  } catch {
    releaseCanvas(canvas);
    return null;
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
let cachedWeakGpu: boolean | null = null;

/** Old/weak GPUs (2012-era iMacs etc.) that freeze on the full house. Phones unaffected. */
export function detectWeakGpu(): boolean {
  if (cachedWeakGpu !== null) return cachedWeakGpu;
  if (typeof window === 'undefined' || typeof document === 'undefined') { cachedWeakGpu=false; return false; }
  try {
    if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent||'')) { cachedWeakGpu=false; return false; }
    const probe=document.createElement('canvas'); probe.width=1; probe.height=1;
    const gl=(probe.getContext('webgl2')||probe.getContext('webgl')) as WebGLRenderingContext|null;
    if(!gl){cachedWeakGpu=true;return true;}
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');
    const maxTex=Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)||0);
    probe.width=0; probe.height=0;
    cachedWeakGpu=/SwiftShader|llvmpipe|softpipe|Software|Basic Render|Intel.*HD Graphics (3000|4000|5000|5100|5200|5300|5500|6000|6100|6200|6300)|Intel.*Iris.*(5100|6100)|GeForce (GT|GTX) (6[0-9]0M?|7[0-4]0M?)|Radeon HD (5|6)[0-9]{3}|Radeon R5/i.test(gpu) || (maxTex>0 && maxTex<=8192);
    return cachedWeakGpu;
  } catch { cachedWeakGpu=true; return true; }
}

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

