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
    const copy = new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength);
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

let cachedGpuProbe: { isSoftware: boolean; isWeak: boolean } | null = null;
let webglContextBlocked = false;

export function isWebGLContextBlocked(): boolean {
  return webglContextBlocked;
}

export function setWebGLContextBlocked(blocked: boolean): void {
  webglContextBlocked = blocked;
}

export function recordGpuCapabilitiesFromContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext
): { isSoftware: boolean; isWeak: boolean } {
  if (cachedGpuProbe !== null) return cachedGpuProbe;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const maxTex = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0);
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    const isWeak =
      isSoftware ||
      /Intel.*HD Graphics (3000|4000|5000|5100|5200|5300|5500|6000|6100|6200|6300)|Intel.*Iris.*(5100|6100)|GeForce (GT|GTX) (6[0-9]0M?|7[0-4]0M?)|Radeon HD (5|6)[0-9]{3}|Radeon R5/i.test(
        gpu
      ) ||
      (maxTex > 0 && maxTex <= 8192);
    cachedGpuProbe = { isSoftware, isWeak };
    return cachedGpuProbe;
  } catch {
    cachedGpuProbe = { isSoftware: false, isWeak: false };
    return cachedGpuProbe;
  }
}

/**
 * Probes WebGL renderer capabilities at most ONCE per page load (skipping mobile
 * hardware GPUs so iOS Safari never wastes one of its limited WebGL contexts on
 * a throwaway probe) without calling WEBGL_lose_context.loseContext().
 */
function probeGpuCapabilities(): { isSoftware: boolean; isWeak: boolean } {
  if (cachedGpuProbe !== null) return cachedGpuProbe;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedGpuProbe = { isSoftware: false, isWeak: false };
    return cachedGpuProbe;
  }
  if (webglContextBlocked) {
    return { isSoftware: true, isWeak: true };
  }
  try {
    // Phones & tablets run native mobile GPUs — never burn a WebGL context probing them
    if (isIOSDevice() || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')) {
      cachedGpuProbe = { isSoftware: false, isWeak: false };
      return cachedGpuProbe;
    }
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    let creationError = '';
    const onError = (e: Event) => {
      e.preventDefault();
      creationError = (e as { statusMessage?: string }).statusMessage || 'blocked';
    };
    probe.addEventListener('webglcontextcreationerror', onError, false);
    const gl = (probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      probe.getContext('webgl', { failIfMajorPerformanceCaveat: false })) as WebGLRenderingContext | null;
    probe.removeEventListener('webglcontextcreationerror', onError, false);
    if (!gl) {
      if (/blocked|context loss/i.test(creationError)) {
        webglContextBlocked = true;
      }
      probe.width = 0;
      probe.height = 0;
      cachedGpuProbe = { isSoftware: true, isWeak: true };
      return cachedGpuProbe;
    }
    const result = recordGpuCapabilitiesFromContext(gl);
    probe.width = 0;
    probe.height = 0;
    return result;
  } catch {
    cachedGpuProbe = { isSoftware: true, isWeak: true };
    return cachedGpuProbe;
  }
}

/** Old/weak GPUs (2012-era iMacs etc.) that freeze on the full house. Phones unaffected. */
export function detectWeakGpu(): boolean {
  return probeGpuCapabilities().isWeak;
}

/**
 * Detects software WebGL renderers (SwiftShader, llvmpipe, WARP) once per page load.
 */
export function detectSoftwareWebGL(): boolean {
  return probeGpuCapabilities().isSoftware;
}

