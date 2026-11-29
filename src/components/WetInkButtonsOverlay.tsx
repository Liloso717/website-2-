/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';

interface InkPalette {
  body: string;
  deep: string;
  web: string;
  specular: string;
  rimGlow: string;
}

const INK_PALETTES: Record<string, InkPalette> = {
  'toy-orange': {
    body: '#D85412',
    deep: '#6E1E04',
    web: 'rgba(186, 62, 10, 0.72)',
    specular: 'rgba(255, 214, 178, 0.72)',
    rimGlow: 'rgba(255, 156, 89, 0.35)',
  },
  'toy-teal': {
    body: '#0E7F7A',
    deep: '#053B39',
    web: 'rgba(12, 114, 110, 0.72)',
    specular: 'rgba(176, 250, 246, 0.72)',
    rimGlow: 'rgba(53, 200, 194, 0.35)',
  },
  'toy-navy': {
    body: '#183870',
    deep: '#081633',
    web: 'rgba(22, 52, 108, 0.74)',
    specular: 'rgba(190, 218, 255, 0.68)',
    rimGlow: 'rgba(93, 141, 224, 0.35)',
  },
  'toy-copper': {
    body: '#B35B2B',
    deep: '#542209',
    web: 'rgba(164, 78, 34, 0.72)',
    specular: 'rgba(255, 218, 190, 0.7)',
    rimGlow: 'rgba(230, 149, 102, 0.35)',
  },
  'toy-tan': {
    body: '#D4B284',
    deep: '#7E5E36',
    web: 'rgba(204, 168, 120, 0.74)',
    specular: 'rgba(255, 250, 240, 0.82)',
    rimGlow: 'rgba(243, 228, 205, 0.38)',
  },
  'toy-sand': {
    body: '#B99264',
    deep: '#664825',
    web: 'rgba(176, 134, 88, 0.74)',
    specular: 'rgba(255, 243, 224, 0.78)',
    rimGlow: 'rgba(226, 198, 162, 0.35)',
  },
  'toy-brown': {
    body: '#5D371D',
    deep: '#251206',
    web: 'rgba(84, 48, 24, 0.76)',
    specular: 'rgba(236, 194, 158, 0.66)',
    rimGlow: 'rgba(146, 98, 62, 0.34)',
  },
  'toy-black': {
    body: '#17181E',
    deep: '#060608',
    web: 'rgba(22, 23, 30, 0.8)',
    specular: 'rgba(220, 226, 240, 0.6)',
    rimGlow: 'rgba(255, 255, 255, 0.22)',
  },
};

function getButtonInkPalette(el: HTMLElement): InkPalette {
  for (const key of Object.keys(INK_PALETTES)) {
    if (el.classList.contains(key)) {
      return INK_PALETTES[key];
    }
  }
  return INK_PALETTES['toy-black'];
}

interface InkStrand {
  id: number;
  el: HTMLElement;
  palette: InkPalette;
  // Normalized anchor point along button bounding box (-0.5..0.5)
  anchorNx: number;
  anchorNy: number;
  // Staggered properties so strands thin and snap one at a time
  breakDist: number;
  baseWidth: number;
  orderIndex: number;
  sagFactor: number;
  tremorPhase: number;
  overstretchTime: number;
  // Current evaluated geometry (updated each frame for webbing)
  ax: number;
  ay: number;
  cx: number;
  cy: number;
  px: number;
  py: number;
  tension: number;
  waistRadius: number;
}

interface SnapWhip {
  palette: InkPalette;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  ctrlX: number;
  ctrlY: number;
  width: number;
  age: number;
  duration: number;
  followPointer: boolean;
  el?: HTMLElement;
  anchorNx?: number;
  anchorNy?: number;
}

interface InkDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  palette: InkPalette;
  age: number;
  maxAge: number;
  stretch: number;
}

interface ButtonSpring {
  el: HTMLElement;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  sx: number;
  sy: number;
  vsx: number;
  vsy: number;
  rot: number;
  vrot: number;
  targetTx: number;
  targetTy: number;
  targetSx: number;
  targetSy: number;
  targetRot: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getEdgeAnchorOnPill(
  rect: DOMRect,
  px: number,
  py: number,
  tangentOffsetPx: number
): { nx: number; ny: number; x: number; y: number } {
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const dx = px - cx;
  const dy = py - cy;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  // Tangent perpendicular to exit vector so strands spread along the rim
  const tanX = -dirY;
  const tanY = dirX;

  const targetX = px + tanX * tangentOffsetPx;
  const targetY = py + tanY * tangentOffsetPx;

  // Clamp onto the button's rounded pill perimeter
  const halfW = Math.max(4, rect.width * 0.5 - 2);
  const halfH = Math.max(4, rect.height * 0.5 - 2);
  const rx = clamp(targetX - cx, -halfW, halfW);
  const ry = clamp(targetY - cy, -halfH, halfH);

  // Project outward to nearest edge if inside
  const ax = Math.abs(rx) / halfW;
  const ay = Math.abs(ry) / halfH;
  let ex = rx;
  let ey = ry;
  if (ax < 0.98 && ay < 0.98) {
    if (ax > ay) {
      ex = Math.sign(rx || dirX || 1) * halfW;
    } else {
      ey = Math.sign(ry || dirY || 1) * halfH;
    }
  }

  return {
    nx: ex / rect.width,
    ny: ey / rect.height,
    x: cx + ex,
    y: cy + ey,
  };
}

function canWobbleButton(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.hasAttribute('data-no-ink-wobble')) return false;
  if (el.closest('[data-gooey-root]')) return false;
  return true;
}

export function WetInkButtonsOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [enabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    // Skip full-screen 2D canvas overlay on touch/mobile devices to save GPU memory & battery
    if (window.matchMedia?.('(pointer: coarse)').matches) return false;
    if (window.innerWidth < 1024 && (navigator.maxTouchPoints || 0) > 0) return false;
    const navConn = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
    if (navConn?.saveData) return false;
    return true;
  });

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();

    let nextStrandId = 1;
    let rafId = 0;
    let lastTime = performance.now();

    // Pointer kinematics + wet ink coat on cursor tip
    const pointer = {
      x: -999,
      y: -999,
      prevX: -999,
      prevY: -999,
      vx: 0,
      vy: 0,
      speed: 0,
      active: false,
      inkAmount: 0, // 0..1.6
      inkPalette: INK_PALETTES['toy-black'],
      pendantStretch: 0, // 0..1 growing teardrop beneath cursor
      dripCooldown: 0,
      wobblePhase: 0,
    };

    let hoveredBtn: HTMLElement | null = null;
    let hoveredBtnRect: DOMRect | null = null;
    const strands: InkStrand[] = [];
    const whips: SnapWhip[] = [];
    const droplets: InkDroplet[] = [];
    const springs = new Map<HTMLElement, ButtonSpring>();

    const getOrCreateSpring = (el: HTMLElement): ButtonSpring => {
      let s = springs.get(el);
      if (!s) {
        s = {
          el,
          tx: 0,
          ty: 0,
          vx: 0,
          vy: 0,
          sx: 0,
          sy: 0,
          vsx: 0,
          vsy: 0,
          rot: 0,
          vrot: 0,
          targetTx: 0,
          targetTy: 0,
          targetSx: 0,
          targetSy: 0,
          targetRot: 0,
        };
        springs.set(el, s);
      }
      return s;
    };

    const wakeLoop = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const spawnStrandsFromButton = (el: HTMLElement, exitX: number, exitY: number) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;

      // Remove any existing stale strands from the same button
      for (let i = strands.length - 1; i >= 0; i--) {
        if (strands[i].el === el) {
          strands.splice(i, 1);
        }
      }

      const palette = getButtonInkPalette(el);
      pointer.inkPalette = palette;
      pointer.inkAmount = Math.min(1.55, Math.max(pointer.inkAmount, 0.72));

      // Spread 5 distinct viscous strands along the button rim with staggered break thresholds
      const isCompact = rect.width < 52;
      const spreadScale = isCompact ? 0.55 : 1.0;
      const specs = [
        { offset: -22 * spreadScale, breakDist: 72, width: 3.0, sag: 0.16, order: 0 },
        { offset: -10 * spreadScale, breakDist: 112, width: 4.1, sag: 0.22, order: 1 },
        { offset: 0, breakDist: 176, width: 5.4, sag: 0.28, order: 2 },
        { offset: 11 * spreadScale, breakDist: 142, width: 4.4, sag: 0.24, order: 3 },
        { offset: 23 * spreadScale, breakDist: 88, width: 3.2, sag: 0.18, order: 4 },
      ];

      for (const spec of specs) {
        const jitter = (Math.random() - 0.5) * 8;
        const anchor = getEdgeAnchorOnPill(rect, exitX, exitY, spec.offset + jitter * 0.4);
        strands.push({
          id: nextStrandId++,
          el,
          palette,
          anchorNx: anchor.nx,
          anchorNy: anchor.ny,
          breakDist: spec.breakDist + (Math.random() - 0.5) * 14,
          baseWidth: spec.width,
          orderIndex: spec.order,
          sagFactor: spec.sag,
          tremorPhase: Math.random() * Math.PI * 2,
          overstretchTime: 0,
          ax: anchor.x,
          ay: anchor.y,
          cx: (anchor.x + exitX) * 0.5,
          cy: (anchor.y + exitY) * 0.5,
          px: exitX,
          py: exitY,
          tension: 0,
          waistRadius: spec.width,
        });
      }

      wakeLoop();
    };

    const snapStrand = (strand: InkStrand, remainingOnBtn: number) => {
      // Midpoint where the thinned waist breaks
      const midX = 0.25 * strand.ax + 0.5 * strand.cx + 0.25 * strand.px;
      const midY = 0.25 * strand.ay + 0.5 * strand.cy + 0.25 * strand.py;

      // 1. Button-side whip snapping back into the rim
      whips.push({
        palette: strand.palette,
        fromX: midX,
        fromY: midY,
        toX: strand.ax,
        toY: strand.ay,
        ctrlX: (midX + strand.ax) * 0.5,
        ctrlY: (midY + strand.ay) * 0.5 - 6,
        width: Math.max(1.8, strand.baseWidth * 0.72),
        age: 0,
        duration: 0.19,
        followPointer: false,
        el: strand.el,
        anchorNx: strand.anchorNx,
        anchorNy: strand.anchorNy,
      });

      // 2. Pointer-side whip snapping onto the cursor tip (loading it with wet ink)
      whips.push({
        palette: strand.palette,
        fromX: midX,
        fromY: midY,
        toX: pointer.x,
        toY: pointer.y,
        ctrlX: (midX + pointer.x) * 0.5,
        ctrlY: (midY + pointer.y) * 0.5 + 8,
        width: Math.max(1.6, strand.baseWidth * 0.65),
        age: 0,
        duration: 0.16,
        followPointer: true,
      });

      // 3. Micro wet ink mist / droplets popping off the snap point
      const dx = strand.px - strand.ax;
      const dy = strand.py - strand.ay;
      const len = Math.hypot(dx, dy) || 1;
      const dirX = dx / len;
      const dirY = dy / len;
      const dropCount = remainingOnBtn === 0 ? 4 : 2;
      for (let d = 0; d < dropCount; d++) {
        const spreadAngle = (Math.random() - 0.5) * 1.4;
        const cos = Math.cos(spreadAngle);
        const sin = Math.sin(spreadAngle);
        const speed = 36 + Math.random() * 75;
        const side = d % 2 === 0 ? 1 : -1;
        droplets.push({
          x: midX + (Math.random() - 0.5) * 4,
          y: midY + (Math.random() - 0.5) * 4,
          vx: (dirX * cos - dirY * sin) * speed * side * 0.55 + pointer.vx * 0.15,
          vy: (dirX * sin + dirY * cos) * speed * 0.4 - 30 - Math.random() * 45,
          r: 1.5 + Math.random() * (remainingOnBtn === 0 ? 2.4 : 1.7),
          palette: strand.palette,
          age: 0,
          maxAge: 0.55 + Math.random() * 0.45,
          stretch: 1,
        });
      }

      // 4. Boost wet ink load on pointer so it swells & drips right after each snap
      pointer.inkPalette = strand.palette;
      pointer.inkAmount = Math.min(1.6, pointer.inkAmount + (remainingOnBtn === 0 ? 0.42 : 0.24));
      pointer.pendantStretch = Math.min(0.95, pointer.pendantStretch + 0.28);

      // 5. Kick the button's liquid spring oscillator so it wobbles on EVERY snap!
      if (canWobbleButton(strand.el)) {
        const spring = getOrCreateSpring(strand.el);
        const isFinalSnap = remainingOnBtn === 0;
        const impulse = isFinalSnap ? 145 : 78;
        // Rebound opposite to pull direction
        spring.vx -= dirX * impulse;
        spring.vy -= dirY * impulse;
        // Volume-preserving liquid jello squash/stretch
        const horizBias = Math.abs(dirX) >= Math.abs(dirY) ? 1 : -1;
        const jelloKick = isFinalSnap ? 1.55 : 0.85;
        spring.vsx -= horizBias * jelloKick;
        spring.vsy += horizBias * jelloKick;
        spring.vrot += (dirX * (strand.anchorNy || 0.2) - dirY * (strand.anchorNx || 0.2)) * (isFinalSnap ? 52 : 28);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nowX = e.clientX;
      const nowY = e.clientY;
      if (pointer.active) {
        pointer.vx = (nowX - pointer.x) * 60;
        pointer.vy = (nowY - pointer.y) * 60;
        pointer.speed = Math.hypot(pointer.vx, pointer.vy);
      } else {
        pointer.prevX = nowX;
        pointer.prevY = nowY;
      }
      pointer.x = nowX;
      pointer.y = nowY;
      pointer.active = true;

      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.('.toy-btn') as HTMLElement | null;

      if (btn !== hoveredBtn) {
        if (hoveredBtn && hoveredBtn.isConnected) {
          // Pulled away from a wet ink button -> stretch out webbed strands!
          spawnStrandsFromButton(hoveredBtn, nowX, nowY);
        }
        hoveredBtn = btn;
        hoveredBtnRect = btn ? btn.getBoundingClientRect() : null;
        if (btn) {
          const palette = getButtonInkPalette(btn);
          pointer.inkPalette = palette;
          pointer.inkAmount = Math.min(1.4, Math.max(pointer.inkAmount, 0.58));
          // Subtle viscous entry dimple on the button
          if (canWobbleButton(btn)) {
            const spring = getOrCreateSpring(btn);
            spring.vsx += 0.38;
            spring.vsy -= 0.34;
          }
          wakeLoop();
        }
      } else if (btn) {
        // Gently coat pointer & lean button slightly toward pointer while hovering inside
        pointer.inkAmount = Math.min(1.25, Math.max(pointer.inkAmount, 0.65));
        pointer.inkPalette = getButtonInkPalette(btn);
        if (canWobbleButton(btn) && hoveredBtnRect) {
          const rect = hoveredBtnRect;
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const nx = clamp((nowX - cx) / Math.max(20, rect.width * 0.5), -1, 1);
          const ny = clamp((nowY - cy) / Math.max(14, rect.height * 0.5), -1, 1);
          const spring = getOrCreateSpring(btn);
          spring.targetTx = nx * 2.2;
          spring.targetTy = ny * 1.8;
          spring.targetSx = 0.025;
          spring.targetSy = -0.015;
          spring.targetRot = nx * ny * 1.2;
          wakeLoop();
        }
      }

      // Fast flick with a wet ink cursor flings a tiny droplet tangentially
      if (pointer.inkAmount > 0.45 && pointer.speed > 950 && Math.random() < 0.22) {
        droplets.push({
          x: nowX + (Math.random() - 0.5) * 3,
          y: nowY + (Math.random() - 0.5) * 3,
          vx: pointer.vx * 0.22 + (Math.random() - 0.5) * 35,
          vy: pointer.vy * 0.18 + (Math.random() - 0.5) * 35,
          r: 1.4 + Math.random() * 1.8,
          palette: pointer.inkPalette,
          age: 0,
          maxAge: 0.5 + Math.random() * 0.35,
          stretch: 1,
        });
        pointer.inkAmount = Math.max(0.15, pointer.inkAmount - 0.08);
        wakeLoop();
      }

      if (strands.length > 0 || pointer.inkAmount > 0.03) {
        wakeLoop();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.('.toy-btn') as HTMLElement | null;
      if (!btn) return;

      const palette = getButtonInkPalette(btn);
      if (canWobbleButton(btn)) {
        const spring = getOrCreateSpring(btn);
        // Juicy wet-ink squish on press
        spring.vsx += 1.05;
        spring.vsy -= 1.15;
        spring.vy += 45;
      }

      // Small tactile splash droplets around press point (great on both desktop & touch!)
      const dropCount = e.pointerType === 'touch' ? 5 : 3;
      for (let i = 0; i < dropCount; i++) {
        const angle = (Math.PI * 2 * i) / dropCount + Math.random() * 0.6;
        const spd = 40 + Math.random() * 65;
        droplets.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 30,
          r: 1.6 + Math.random() * 1.9,
          palette,
          age: 0,
          maxAge: 0.5 + Math.random() * 0.35,
          stretch: 1,
        });
      }

      if (e.pointerType !== 'touch') {
        pointer.inkPalette = palette;
        pointer.inkAmount = Math.min(1.5, pointer.inkAmount + 0.45);
      }
      wakeLoop();
    };

    const handleWindowLeave = () => {
      hoveredBtn = null;
      pointer.active = false;
    };

    // Draw a glossy filled catenoid wet-ink strand with flared meniscus ends & narrow waist
    const drawViscousStrand = (s: InkStrand) => {
      const { ax, ay, cx, cy, px, py, tension, baseWidth, palette } = s;
      const dx = px - ax;
      const dy = py - ay;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      // End radii flare smoothly where ink meets the button & pointer; middle necks down under tension
      const rStart = baseWidth * (1.28 - tension * 0.34);
      const rEnd = baseWidth * (0.95 - tension * 0.26);
      const rMid = Math.max(0.55, baseWidth * Math.pow(Math.max(0.05, 1 - tension * 0.92), 1.35));
      s.waistRadius = rMid;

      const s1x = ax + nx * rStart;
      const s1y = ay + ny * rStart;
      const s2x = ax - nx * rStart;
      const s2y = ay - ny * rStart;

      const m1x = cx + nx * rMid;
      const m1y = cy + ny * rMid;
      const m2x = cx - nx * rMid;
      const m2y = cy - ny * rMid;

      const e1x = px + nx * rEnd;
      const e1y = py + ny * rEnd;
      const e2x = px - nx * rEnd;
      const e2y = py - ny * rEnd;

      const grad = ctx.createLinearGradient(ax, ay, px, py);
      grad.addColorStop(0, palette.deep);
      grad.addColorStop(0.45, palette.body);
      grad.addColorStop(1, palette.deep);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(s1x, s1y);
      ctx.quadraticCurveTo(m1x, m1y, e1x, e1y);
      ctx.lineTo(e2x, e2y);
      ctx.quadraticCurveTo(m2x, m2y, s2x, s2y);
      ctx.closePath();

      ctx.fillStyle = grad;
      ctx.fill();

      // Glossy specular ridge along the upper-left curve of the stretched wet strand
      ctx.beginPath();
      ctx.moveTo(ax + nx * rStart * 0.38 - 0.8, ay + ny * rStart * 0.38 - 0.8);
      ctx.quadraticCurveTo(
        cx + nx * rMid * 0.4 - 0.8,
        cy + ny * rMid * 0.4 - 0.8,
        px + nx * rEnd * 0.35 - 0.8,
        py + ny * rEnd * 0.35 - 0.8
      );
      ctx.strokeStyle = palette.specular;
      ctx.lineWidth = Math.max(0.65, rMid * 0.48);
      ctx.lineCap = 'round';
      ctx.stroke();

      // Subtle anchor meniscus bead hugging the button rim
      ctx.beginPath();
      ctx.arc(ax, ay, rStart * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = palette.body;
      ctx.fill();
      ctx.restore();
    };

    // Draw concave liquid webbing membranes between neighboring intact strands
    const drawStrandWebbing = (group: InkStrand[]) => {
      if (group.length < 2) return;
      group.sort((a, b) => a.orderIndex - b.orderIndex);

      for (let i = 0; i < group.length - 1; i++) {
        const a = group[i];
        const b = group[i + 1];
        const avgTension = (a.tension + b.tension) * 0.5;
        if (avgTension > 0.96) continue;

        const webAlpha = clamp(1 - avgTension * 0.85, 0.14, 0.92);
        const reach = clamp(0.46 - avgTension * 0.24, 0.16, 0.44);

        // Point along strand A & B near the button rim
        const evalQuad = (s: InkStrand, t: number) => {
          const mt = 1 - t;
          return {
            x: mt * mt * s.ax + 2 * mt * t * s.cx + t * t * s.px,
            y: mt * mt * s.ay + 2 * mt * t * s.cy + t * t * s.py,
          };
        };

        const aRim = evalQuad(a, reach);
        const bRim = evalQuad(b, reach);
        const rimMidX = (a.ax + b.ax) * 0.5;
        const rimMidY = (a.ay + b.ay) * 0.5;
        const webDipX = (aRim.x + bRim.x) * 0.5 * 0.42 + rimMidX * 0.58;
        const webDipY = (aRim.y + bRim.y) * 0.5 * 0.42 + rimMidY * 0.58;

        ctx.save();
        ctx.globalAlpha = webAlpha;

        // 1. Button-rim concave liquid web membrane
        ctx.beginPath();
        ctx.moveTo(a.ax, a.ay);
        ctx.lineTo(aRim.x, aRim.y);
        ctx.quadraticCurveTo(webDipX, webDipY, bRim.x, bRim.y);
        ctx.lineTo(b.ax, b.ay);
        ctx.closePath();
        ctx.fillStyle = a.palette.web;
        ctx.fill();

        // Crisp specular meniscus edge on the concave arch
        ctx.beginPath();
        ctx.moveTo(aRim.x, aRim.y);
        ctx.quadraticCurveTo(webDipX, webDipY, bRim.x, bRim.y);
        ctx.strokeStyle = a.palette.specular;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        // 2. Pointer-side liquid web where strands converge into the dripping nib
        const pReach = 1 - reach * 0.85;
        const aPtr = evalQuad(a, pReach);
        const bPtr = evalQuad(b, pReach);
        const ptrDipX = (aPtr.x + bPtr.x) * 0.5 * 0.45 + pointer.x * 0.55;
        const ptrDipY = (aPtr.y + bPtr.y) * 0.5 * 0.45 + pointer.y * 0.55;

        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(aPtr.x, aPtr.y);
        ctx.quadraticCurveTo(ptrDipX, ptrDipY, bPtr.x, bPtr.y);
        ctx.lineTo(b.px, b.py);
        ctx.closePath();
        ctx.fillStyle = a.palette.web;
        ctx.fill();

        // 3. Delicate cross-web filament bridging the two strands mid-span
        if (avgTension < 0.78) {
          const bridgeT1 = 0.36 + (i % 2) * 0.14;
          const bridgeT2 = bridgeT1 + 0.12;
          const p1 = evalQuad(a, bridgeT1);
          const p2 = evalQuad(b, bridgeT2);
          const midX = (p1.x + p2.x) * 0.5;
          const midY = (p1.y + p2.y) * 0.5 + 4 * (1 - avgTension);

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.quadraticCurveTo(midX, midY, p2.x, p2.y);
          ctx.strokeStyle = a.palette.body;
          ctx.lineWidth = Math.max(0.6, (1 - avgTension) * 2.1);
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.restore();
      }
    };

    const drawDroplet = (
      x: number,
      y: number,
      r: number,
      palette: InkPalette,
      stretchY = 1,
      alpha = 1
    ) => {
      if (r <= 0.35 || alpha <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(1 / Math.sqrt(Math.max(1, stretchY)), Math.max(1, stretchY));

      // Teardrop silhouette when falling/stretching
      ctx.beginPath();
      if (stretchY > 1.15) {
        ctx.moveTo(0, -r * 1.45);
        ctx.bezierCurveTo(r * 0.65, -r * 0.5, r, r * 0.15, r, r * 0.35);
        ctx.arc(0, r * 0.35, r, 0, Math.PI, false);
        ctx.bezierCurveTo(-r, r * 0.15, -r * 0.65, -r * 0.5, 0, -r * 1.45);
      } else {
        ctx.arc(0, 0, r, 0, Math.PI * 2);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r * 1.2);
      grad.addColorStop(0, palette.body);
      grad.addColorStop(1, palette.deep);
      ctx.fillStyle = grad;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1.5;
      ctx.fill();

      // Razor-sharp wet specular catchlight
      ctx.shadowColor = 'transparent';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.24, Math.max(0.5, r * 0.28), Math.max(0.4, r * 0.18), -0.5, 0, Math.PI * 2);
      ctx.fillStyle = palette.specular;
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      rafId = 0;
      const dt = Math.min(0.04, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      // Decay pointer velocity smoothly when cursor stops
      pointer.vx *= Math.pow(0.001, dt);
      pointer.vy *= Math.pow(0.001, dt);
      pointer.speed = Math.hypot(pointer.vx, pointer.vy);
      pointer.wobblePhase += dt * 11;

      ctx.clearRect(0, 0, viewW, viewH);

      // 1. Update & evaluate active strands; snap them one at a time when past breakDist
      const strandsByBtn = new Map<HTMLElement, InkStrand[]>();
      for (let i = strands.length - 1; i >= 0; i--) {
        const s = strands[i];
        if (!s.el.isConnected || !pointer.active) {
          strands.splice(i, 1);
          continue;
        }

        const rect = s.el.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) {
          strands.splice(i, 1);
          continue;
        }

        const ax = rect.left + rect.width * (0.5 + s.anchorNx);
        const ay = rect.top + rect.height * (0.5 + s.anchorNy);
        const dx = pointer.x - ax;
        const dy = pointer.y - ay;
        const dist = Math.hypot(dx, dy);
        const tension = dist / s.breakDist;

        // If cursor returned inside the button, re-absorb strands gently
        const insideBtn =
          pointer.x >= rect.left + 2 &&
          pointer.x <= rect.right - 2 &&
          pointer.y >= rect.top + 2 &&
          pointer.y <= rect.bottom - 2;
        if (insideBtn && dist < 24) {
          strands.splice(i, 1);
          continue;
        }

        // Viscous creep: holding a nearly-breaking strand taut causes it to thin & snap
        if (tension > 0.82) {
          s.overstretchTime += dt;
        } else {
          s.overstretchTime = Math.max(0, s.overstretchTime - dt * 1.5);
        }

        const tremor =
          tension > 0.72
            ? Math.sin(now * 0.045 + s.tremorPhase) * (tension - 0.72) * 5.2
            : 0;
        const nx = dist > 1 ? -dy / dist : 0;
        const ny = dist > 1 ? dx / dist : 1;
        const sagPx = Math.min(28, dist * s.sagFactor * (1 - tension * 0.45));

        s.ax = ax;
        s.ay = ay;
        s.px = pointer.x;
        s.py = pointer.y;
        s.cx = (ax + pointer.x) * 0.5 + nx * tremor;
        s.cy = (ay + pointer.y) * 0.5 + sagPx + ny * tremor;
        s.tension = clamp(tension, 0, 1);

        // Snap trigger (one at a time due to staggered breakDist + creep)
        if (tension >= 1.0 || s.overstretchTime > 0.42) {
          strands.splice(i, 1);
          let remaining = 0;
          for (let j = 0; j < strands.length; j++) {
            if (strands[j].el === s.el) remaining++;
          }
          snapStrand(s, remaining);
          continue;
        }

        let grp = strandsByBtn.get(s.el);
        if (!grp) {
          grp = [];
          strandsByBtn.set(s.el, grp);
        }
        grp.push(s);
      }

      // Apply continuous elastic tug to buttons currently holding attached strands
      for (const [el, grp] of strandsByBtn.entries()) {
        if (canWobbleButton(el)) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const dx = pointer.x - cx;
          const dy = pointer.y - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const avgT = grp.reduce((acc, s) => acc + s.tension, 0) / grp.length;
          const pullStrength = Math.min(1, (grp.length / 5) * 0.75 + 0.25) * avgT;
          const dirX = dx / dist;
          const dirY = dy / dist;

          const spring = getOrCreateSpring(el);
          spring.targetTx = dirX * pullStrength * 5.5;
          spring.targetTy = dirY * pullStrength * 4.5;
          const horizBias = Math.abs(dirX) >= Math.abs(dirY) ? 1 : -1;
          spring.targetSx = horizBias * pullStrength * 0.055;
          spring.targetSy = -horizBias * pullStrength * 0.045;
          spring.targetRot = dirX * dirY * pullStrength * 2.8;
        }

        // Draw liquid webbing membranes FIRST, then glossy strands on top
        drawStrandWebbing(grp);
        for (const s of grp) {
          drawViscousStrand(s);
        }
      }

      // Reset spring rest target for buttons no longer hovered or tugged by strands
      for (const [el, spring] of springs.entries()) {
        if (el !== hoveredBtn && !strandsByBtn.has(el)) {
          spring.targetTx = 0;
          spring.targetTy = 0;
          spring.targetSx = 0;
          spring.targetSy = 0;
          spring.targetRot = 0;
        }
      }

      // 2. Update & draw snapping recoil whips
      for (let i = whips.length - 1; i >= 0; i--) {
        const w = whips[i];
        w.age += dt;
        const t = w.age / w.duration;
        if (t >= 1) {
          whips.splice(i, 1);
          continue;
        }

        let targetX = w.toX;
        let targetY = w.toY;
        if (w.followPointer && pointer.active) {
          targetX = pointer.x;
          targetY = pointer.y;
        } else if (w.el && w.el.isConnected && w.anchorNx !== undefined && w.anchorNy !== undefined) {
          const rect = w.el.getBoundingClientRect();
          targetX = rect.left + rect.width * (0.5 + w.anchorNx);
          targetY = rect.top + rect.height * (0.5 + w.anchorNy);
        }

        // Elastic whip tip retracts rapidly toward anchor/pointer with slight overshoot curl
        const ease = 1 - Math.pow(1 - t, 3);
        const tipX = w.fromX + (targetX - w.fromX) * ease;
        const tipY = w.fromY + (targetY - w.fromY) * ease + Math.sin(t * Math.PI) * 9;
        const ctrlX = (tipX + targetX) * 0.5;
        const ctrlY = (tipY + targetY) * 0.5 - Math.sin(t * Math.PI) * 7;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(targetX, targetY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.strokeStyle = w.palette.body;
        ctx.lineWidth = Math.max(1, w.width * (1 - t * 0.35));
        ctx.lineCap = 'round';
        ctx.stroke();

        // Retracting wet bead at the whipping tip
        drawDroplet(tipX, tipY, Math.max(1.2, w.width * 0.62 * (1 - t * 0.3)), w.palette, 1, 1 - t * 0.35);
        ctx.restore();
      }

      // 3. Update & render dripping wet ink on the pointer tip
      if (pointer.active && pointer.inkAmount > 0.025) {
        const hasStrands = strands.length > 0;
        const isHovering = Boolean(hoveredBtn);
        // Slowly deplete ink once away from buttons and strands
        if (!hasStrands && !isHovering) {
          pointer.inkAmount = Math.max(0, pointer.inkAmount - dt * 0.28);
        }

        const baseR = 2.6 + Math.min(1.5, pointer.inkAmount) * 3.4;

        // Gravity swells a heavy pendant drop directly underneath the pointer tip
        pointer.dripCooldown = Math.max(0, pointer.dripCooldown - dt);
        if (pointer.inkAmount > 0.24 && pointer.dripCooldown <= 0) {
          const swellRate = 0.85 + pointer.inkAmount * 0.95;
          pointer.pendantStretch += dt * swellRate;

          if (pointer.pendantStretch >= 1.0) {
            // Pinch off and release a falling gravity drip!
            const dropRadius = 2.0 + Math.min(2.6, pointer.inkAmount * 1.65);
            droplets.push({
              x: pointer.x + (Math.random() - 0.5) * 1.5,
              y: pointer.y + baseR + 9,
              vx: pointer.vx * 0.08 + (Math.random() - 0.5) * 8,
              vy: 26 + Math.max(0, pointer.vy * 0.1),
              r: dropRadius,
              palette: pointer.inkPalette,
              age: 0,
              maxAge: 1.45,
              stretch: 1.25,
            });
            pointer.pendantStretch = 0;
            pointer.inkAmount = Math.max(0, pointer.inkAmount - 0.16);
            pointer.dripCooldown = 0.22 + Math.random() * 0.28;
          }
        } else {
          pointer.pendantStretch = Math.max(0, pointer.pendantStretch - dt * 1.8);
        }

        // Draw clinging wet ink collar at pointer tip
        const sagOffset = Math.sin(pointer.wobblePhase) * 0.4;
        const tipX = pointer.x + clamp(-pointer.vx * 0.004, -3, 3);
        const tipY = pointer.y + 3 + clamp(-pointer.vy * 0.004, -2, 4);

        if (pointer.pendantStretch > 0.08) {
          // Stretching gravity teardrop neck hanging below the cursor
          const hangDist = baseR + pointer.pendantStretch * 12;
          const neckX = tipX + sagOffset;
          const neckY = tipY + hangDist;
          const neckW = Math.max(0.75, baseR * 0.55 * (1 - pointer.pendantStretch * 0.72));

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(tipX - baseR * 0.65, tipY);
          ctx.quadraticCurveTo(tipX - neckW, tipY + hangDist * 0.55, neckX - baseR * 0.42, neckY);
          ctx.lineTo(neckX + baseR * 0.42, neckY);
          ctx.quadraticCurveTo(tipX + neckW, tipY + hangDist * 0.55, tipX + baseR * 0.65, tipY);
          ctx.closePath();
          ctx.fillStyle = pointer.inkPalette.body;
          ctx.fill();
          ctx.restore();

          drawDroplet(
            neckX,
            neckY,
            1.7 + pointer.pendantStretch * 2.1,
            pointer.inkPalette,
            1 + pointer.pendantStretch * 0.45,
            0.96
          );
        }

        drawDroplet(
          tipX,
          tipY,
          baseR,
          pointer.inkPalette,
          1 + Math.min(0.32, pointer.pendantStretch * 0.28),
          clamp(pointer.inkAmount * 1.35, 0, 0.96)
        );
      }

      // 4. Update & draw falling gravity drips & snap droplets
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i];
        d.age += dt;
        if (d.age >= d.maxAge || d.y > viewH + 40) {
          droplets.splice(i, 1);
          continue;
        }
        d.vy += 980 * dt; // Gravity
        d.vx *= Math.pow(0.28, dt);
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.stretch = 1 + clamp(d.vy / 420, 0, 1.35);

        const lifeRatio = d.age / d.maxAge;
        const alpha = lifeRatio > 0.75 ? (1 - lifeRatio) / 0.25 : 0.96;
        drawDroplet(d.x, d.y, d.r, d.palette, d.stretch, alpha);
      }

      // 5. Integrate 2nd-order underdamped liquid springs on wobbling buttons
      const STIFFNESS = 270;
      const DAMPING = 11.2;
      for (const [el, s] of springs.entries()) {
        if (!el.isConnected) {
          springs.delete(el);
          continue;
        }

        const ax = (s.targetTx - s.tx) * STIFFNESS - s.vx * DAMPING;
        const ay = (s.targetTy - s.ty) * STIFFNESS - s.vy * DAMPING;
        const asx = (s.targetSx - s.sx) * STIFFNESS - s.vsx * DAMPING;
        const asy = (s.targetSy - s.sy) * STIFFNESS - s.vsy * DAMPING;
        const arot = (s.targetRot - s.rot) * STIFFNESS - s.vrot * DAMPING;

        s.vx += ax * dt;
        s.vy += ay * dt;
        s.vsx += asx * dt;
        s.vsy += asy * dt;
        s.vrot += arot * dt;

        s.tx += s.vx * dt;
        s.ty += s.vy * dt;
        s.sx += s.vsx * dt;
        s.sy += s.vsy * dt;
        s.rot += s.vrot * dt;

        const energy =
          Math.abs(s.tx) +
          Math.abs(s.ty) +
          Math.abs(s.vx) * 0.05 +
          Math.abs(s.vy) * 0.05 +
          Math.abs(s.sx) * 40 +
          Math.abs(s.sy) * 40 +
          Math.abs(s.vsx) * 4 +
          Math.abs(s.vsy) * 4 +
          Math.abs(s.rot) * 2 +
          Math.abs(s.vrot) * 0.1;

        const isIdleAtOrigin =
          s.targetTx === 0 &&
          s.targetTy === 0 &&
          s.targetSx === 0 &&
          s.targetSy === 0 &&
          s.targetRot === 0 &&
          energy < 0.12;

        if (isIdleAtOrigin) {
          el.style.transform = '';
          el.style.willChange = '';
          springs.delete(el);
        } else {
          const scaleX = clamp(1 + s.sx, 0.86, 1.18);
          const scaleY = clamp(1 + s.sy, 0.86, 1.18);
          const rotDeg = clamp(s.rot, -6, 6);
          el.style.willChange = 'transform';
          el.style.transform = `translate3d(${s.tx.toFixed(2)}px, ${s.ty.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)}) rotate(${rotDeg.toFixed(2)}deg)`;
        }
      }

      const keepRunning =
        strands.length > 0 ||
        whips.length > 0 ||
        droplets.length > 0 ||
        springs.size > 0 ||
        (pointer.active && pointer.inkAmount > 0.025);

      if (keepRunning && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        strands.length = 0;
        whips.length = 0;
        droplets.length = 0;
        ctx.clearRect(0, 0, viewW, viewH);
      }
    };

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('mouseleave', handleWindowLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('mouseleave', handleWindowLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      for (const el of springs.keys()) {
        if (el.isConnected) {
          el.style.transform = '';
          el.style.willChange = '';
        }
      }
      springs.clear();
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 9999 }}
    />
  );
}
