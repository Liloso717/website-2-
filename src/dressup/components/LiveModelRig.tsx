import React, { createContext, useEffect, useRef } from 'react';
import {
  createRigState,
  fallbackLandmarks,
  nudgeRig,
  pokeRig,
  RigLandmarks,
  RigPointer,
  RigState,
  stepRig,
  warpPoint,
} from '../utils/liveRig';
import { isMobileOrLowMemDevice, releaseCanvas } from '../utils/mobilePerf';

/**
 * Shared with the jewelry overlays so they ride the same moving mesh as the
 * model picture. `enabled` is false until the live picture is on screen.
 */
export interface LiveRigHandle {
  enabled: boolean;
  state: RigState;
  landmarks: RigLandmarks;
  /** Picture width / height. */
  aspect: number;
  /** Seconds since the last frame, for overlays that integrate their own springs. */
  lastDt: number;
  subscribe: (fn: (dt: number) => void) => () => void;
}

export function createLiveRigHandle(): LiveRigHandle {
  const listeners = new Set<(dt: number) => void>();
  const handle: LiveRigHandle & { _emit: (dt: number) => void } = {
    enabled: false,
    state: createRigState(),
    landmarks: fallbackLandmarks(),
    aspect: 0.6,
    lastDt: 1 / 60,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    _emit: (dt) => {
      for (const fn of listeners) fn(dt);
    },
  };
  return handle;
}

export const LiveRigContext = createContext<LiveRigHandle | null>(null);

const _pt = { u: 0, v: 0, angle: 0 };

/**
 * Where a point on an overlay box (percent coordinates) moves to this frame,
 * in picture heights, plus the tilt of the body there.
 * The overlay boxes are 3:5 boxes centered on the picture, as the stage
 * draws them.
 */
export function rigDisplaceBoxPoint(
  handle: LiveRigHandle,
  xPct: number,
  yPct: number,
  boxAspect = 0.6
): { dx: number; dy: number; angle: number } {
  const a = handle.aspect;
  const u = 0.5 + (xPct / 100 - 0.5) * (boxAspect / a);
  const v = yPct / 100;
  warpPoint(u, v, handle.landmarks, handle.state, a, _pt);
  return { dx: (_pt.u - u) * a, dy: _pt.v - v, angle: _pt.angle };
}

// Extra room around the picture so a leaning head is never cut off.
const MARGIN_X = 0.12;
const MARGIN_TOP = 0.06;
const MARGIN_BOTTOM = 0.02;
const GRID_X = 16;
const GRID_Y = 34;

const VERT = `
attribute vec2 aPos;
attribute vec2 aUv;
varying vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
void main() {
  gl_FragColor = texture2D(uTex, vUv);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

interface LiveModelRigProps {
  handle: LiveRigHandle;
  /** The flat model picture to bring to life. */
  sourceRef: React.MutableRefObject<HTMLCanvasElement | null>;
  /** Goes up each time the picture is redrawn. */
  version: number;
  landmarks: RigLandmarks | null;
  /** Goes up when a piece is put on or the pose changes. */
  settlePulse?: number;
  onActiveChange: (active: boolean) => void;
  className?: string;
}

/**
 * Draws the model picture on a soft WebGL mesh and moves it with springs:
 * breathing, a lean and head turn toward the finger, a bounce on tap.
 * Falls back (onActiveChange(false)) when WebGL is missing or lost, or when
 * the picture has an opaque background.
 */
export const LiveModelRig: React.FC<LiveModelRigProps> = ({
  handle,
  sourceRef,
  version,
  landmarks,
  settlePulse = 0,
  onActiveChange,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<{
    gl: WebGLRenderingContext;
    tex: WebGLTexture;
    posBuf: WebGLBuffer;
    pos: Float32Array;
    indexCount: number;
  } | null>(null);
  const pendingUploadRef = useRef(true);
  const activeRef = useRef(false);
  const onActiveRef = useRef(onActiveChange);
  onActiveRef.current = onActiveChange;

  const setActive = (next: boolean) => {
    handle.enabled = next;
    if (activeRef.current === next) return;
    activeRef.current = next;
    onActiveRef.current(next);
  };

  // New picture: upload it on the next frame.
  useEffect(() => {
    pendingUploadRef.current = true;
    if (landmarks) handle.landmarks = landmarks;
    if (landmarks && !landmarks.hasAlpha) setActive(false);
  }, [version, landmarks]);

  const lastPulseRef = useRef(settlePulse);
  useEffect(() => {
    if (settlePulse !== lastPulseRef.current) {
      lastPulseRef.current = settlePulse;
      nudgeRig(handle.state);
    }
  }, [settlePulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'low-power',
      }) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }
    if (!gl) {
      setActive(false);
      return;
    }

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) {
      setActive(false);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setActive(false);
      return;
    }
    gl.useProgram(prog);

    // Grid: fixed texture coordinates, positions rewritten every frame.
    const cols = GRID_X + 1;
    const rows = GRID_Y + 1;
    const uv = new Float32Array(cols * rows * 2);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const k = (j * cols + i) * 2;
        uv[k] = i / GRID_X;
        uv[k + 1] = j / GRID_Y;
      }
    }
    const idx = new Uint16Array(GRID_X * GRID_Y * 6);
    let n = 0;
    for (let j = 0; j < GRID_Y; j++) {
      for (let i = 0; i < GRID_X; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        idx[n++] = a;
        idx[n++] = c;
        idx[n++] = b;
        idx[n++] = b;
        idx[n++] = c;
        idx[n++] = d;
      }
    }

    const uvBuf = gl.createBuffer();
    const posBuf = gl.createBuffer();
    const idxBuf = gl.createBuffer();
    const tex = gl.createTexture();
    if (!uvBuf || !posBuf || !idxBuf || !tex) {
      setActive(false);
      return;
    }
    const aUv = gl.getAttribLocation(prog, 'aUv');
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
    const pos = new Float32Array(cols * rows * 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    glRef.current = { gl, tex, posBuf, pos, indexCount: idx.length };
    pendingUploadRef.current = true;

    let disposed = false;
    let lost = false;
    let rafId = 0;
    let timerId: number | null = null;
    let onScreen = true;
    let hasTexture = false;
    let last = performance.now();

    const pointer: RigPointer = { x: 0, y: 0, active: false };
    let lastPointerAt = -1e9;

    const maxDpr = isMobileOrLowMemDevice() ? 1.5 : 2;
    const resize = () => {
      const w = Math.max(1, canvas.clientWidth);
      const h = Math.max(1, canvas.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            onScreen = entries.some((e) => e.isIntersecting);
          })
        : null;
    io?.observe(canvas);

    // The picture's box is the canvas minus its margins.
    const figureRect = () => {
      const r = canvas.getBoundingClientRect();
      const totalW = 1 + MARGIN_X * 2;
      const totalH = 1 + MARGIN_TOP + MARGIN_BOTTOM;
      const w = r.width / totalW;
      const h = r.height / totalH;
      return {
        left: r.left + MARGIN_X * w,
        top: r.top + MARGIN_TOP * h,
        width: w,
        height: h,
      };
    };

    const readPointer = (clientX: number, clientY: number) => {
      const f = figureRect();
      if (f.width < 2 || f.height < 2) return null;
      const lm = handle.landmarks;
      const inZone =
        clientX > f.left - f.width * 0.9 &&
        clientX < f.left + f.width * 1.9 &&
        clientY > f.top - f.height * 0.15 &&
        clientY < f.top + f.height * 1.05;
      const onFigure =
        clientX > f.left &&
        clientX < f.left + f.width &&
        clientY > f.top + lm.headTop * f.height &&
        clientY < f.top + lm.feet * f.height;
      const cx = f.left + lm.cx * f.width;
      const cy = f.top + (lm.neck + (lm.waist - lm.neck) * 0.3) * f.height;
      return {
        x: (clientX - cx) / (f.width * 0.85),
        y: (clientY - cy) / (f.height * 0.45),
        inZone,
        onFigure,
      };
    };

    const onMove = (e: PointerEvent) => {
      const p = readPointer(e.clientX, e.clientY);
      if (!p || !p.inZone) return;
      pointer.x = p.x;
      pointer.y = p.y;
      lastPointerAt = performance.now();
    };
    const onDown = (e: PointerEvent) => {
      const p = readPointer(e.clientX, e.clientY);
      if (!p || !p.inZone) return;
      pointer.x = p.x;
      pointer.y = p.y;
      lastPointerAt = performance.now();
      if (p.onFigure) pokeRig(handle.state, p.x);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });

    const handleLost = (ev: Event) => {
      ev.preventDefault();
      lost = true;
      setActive(false);
    };
    canvas.addEventListener('webglcontextlost', handleLost);

    const upload = (): boolean => {
      const src = sourceRef.current;
      if (!src || src.width < 2 || src.height < 2) return false;
      try {
        gl!.bindTexture(gl!.TEXTURE_2D, tex);
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, src);
      } catch {
        return false;
      }
      handle.aspect = src.width / src.height;
      return true;
    };

    const frame = () => {
      if (disposed || lost) return;
      if (document.hidden || !onScreen) {
        last = performance.now();
        timerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(frame);
        }, 350);
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (pendingUploadRef.current) {
        if (upload()) {
          pendingUploadRef.current = false;
          hasTexture = true;
        }
      }
      const lm = handle.landmarks;
      if (!hasTexture || !lm.hasAlpha) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      pointer.active = now - lastPointerAt < 1400;
      stepRig(handle.state, pointer, dt);
      handle.lastDt = dt;

      const st = handle.state;
      const a = handle.aspect;
      const totalW = 1 + MARGIN_X * 2;
      const totalH = 1 + MARGIN_TOP + MARGIN_BOTTOM;
      const g = glRef.current!;
      const p = g.pos;
      let k = 0;
      for (let j = 0; j <= GRID_Y; j++) {
        const v = j / GRID_Y;
        for (let i = 0; i <= GRID_X; i++) {
          const u = i / GRID_X;
          warpPoint(u, v, lm, st, a, _pt);
          p[k++] = ((_pt.u + MARGIN_X) / totalW) * 2 - 1;
          p[k++] = 1 - ((_pt.v + MARGIN_TOP) / totalH) * 2;
        }
      }

      gl!.viewport(0, 0, canvas.width, canvas.height);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, g.posBuf);
      gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, p);
      gl!.drawElements(gl!.TRIANGLES, g.indexCount, gl!.UNSIGNED_SHORT, 0);

      setActive(true);
      (handle as LiveRigHandle & { _emit?: (dt: number) => void })._emit?.(dt);
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('webglcontextlost', handleLost);
      glRef.current = null;
      setActive(false);
      try {
        gl!.deleteTexture(tex);
        gl!.deleteBuffer(uvBuf);
        gl!.deleteBuffer(posBuf);
        gl!.deleteBuffer(idxBuf);
        gl!.deleteProgram(prog);
        gl!.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Context already gone
      }
      releaseCanvas(canvas);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: `${-MARGIN_X * 100}%`,
        width: `${(1 + MARGIN_X * 2) * 100}%`,
        top: `${-MARGIN_TOP * 100}%`,
        height: `${(1 + MARGIN_TOP + MARGIN_BOTTOM) * 100}%`,
        pointerEvents: 'none',
      }}
      className={className}
    />
  );
};
