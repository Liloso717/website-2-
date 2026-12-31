/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  isWebGLContextBlocked,
  recordGpuCapabilitiesFromContext,
  releaseCanvas,
  setWebGLContextBlocked,
} from '../dressup/utils/mobilePerf';

export interface SafeWebGLOptions {
  canvas?: HTMLCanvasElement;
  alpha?: boolean;
  antialias?: boolean;
  depth?: boolean;
  stencil?: boolean;
  premultipliedAlpha?: boolean;
  preserveDrawingBuffer?: boolean;
  powerPreference?: WebGLPowerPreference;
}

/**
 * Safely acquires a WebGL2/WebGL1 context BEFORE instantiating THREE.WebGLRenderer.
 * Prevents Three.js from logging uncaught console errors when the browser temporarily
 * blocks WebGL after a context loss ("Web page caused context loss and was blocked"),
 * and populates the shared GPU probe cache without wasting extra probe contexts.
 */
export function createSafeWebGLRenderer(options: SafeWebGLOptions = {}): THREE.WebGLRenderer | null {
  if (typeof document === 'undefined' || isWebGLContextBlocked()) return null;

  const tryAcquire = (antialias: boolean, powerPreference: WebGLPowerPreference) => {
    const canvas = options.canvas ?? document.createElement('canvas');
    let creationError = '';
    const onCreationError = (e: Event) => {
      e.preventDefault();
      creationError = (e as { statusMessage?: string }).statusMessage || 'blocked';
    };
    canvas.addEventListener('webglcontextcreationerror', onCreationError, false);

    const attrs: WebGLContextAttributes = {
      alpha: options.alpha ?? false,
      antialias,
      depth: options.depth ?? true,
      stencil: options.stencil ?? true,
      premultipliedAlpha: options.premultipliedAlpha ?? true,
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
      powerPreference,
      failIfMajorPerformanceCaveat: false,
    };

    let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
    try {
      gl =
        (canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null) ||
        (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null);
    } catch {
      gl = null;
    } finally {
      canvas.removeEventListener('webglcontextcreationerror', onCreationError, false);
    }

    if (!gl || gl.isContextLost()) {
      const blocked = /blocked|context loss/i.test(creationError);
      if (blocked) setWebGLContextBlocked(true);
      if (!options.canvas) releaseCanvas(canvas);
      return { gl: null, canvas: null, blocked };
    }

    return { gl, canvas, blocked: false };
  };

  const wantAA = options.antialias ?? false;
  const wantPower = options.powerPreference ?? 'default';

  let acquired = tryAcquire(wantAA, wantPower);
  if (!acquired.gl && !acquired.blocked && (wantAA || wantPower !== 'default')) {
    acquired = tryAcquire(wantAA, 'default');
  }

  if (!acquired.gl || !acquired.canvas) return null;

  recordGpuCapabilitiesFromContext(acquired.gl);

  try {
    return new THREE.WebGLRenderer({
      canvas: acquired.canvas,
      context: acquired.gl,
      alpha: options.alpha ?? false,
      antialias: wantAA,
      depth: options.depth ?? true,
      stencil: options.stencil ?? true,
      premultipliedAlpha: options.premultipliedAlpha ?? true,
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
      powerPreference: wantPower,
    });
  } catch {
    if (!options.canvas) releaseCanvas(acquired.canvas);
    return null;
  }
}
