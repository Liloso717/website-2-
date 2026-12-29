/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { releaseCanvas } from '../../dressup/utils/mobilePerf';
import { Joiner, place, tint } from '../../squads/shapes';
import { isCityDrivable, toState } from '../cityDrive';
import { BROADWAY, JEFFERSON, river } from './river';

/**
 * Nashville street-level architecture & street furniture:
 *  - Classic dark-iron streetlamps with arched gooseneck arms & glowing amber globes
 *  - Overhead traffic signal gantries (high clearance >= 6.5m) with animated R/A/G lenses
 *  - Crisp white zebra crosswalks & stop bars at Broadway, downtown, and Jefferson St intersections
 *  - Riverfront promenade benches, steel bollards, and stone planters on both banks
 *  - Lower Broadway & Jefferson St projecting neon marquee signs (8-sign 1024x512 atlas)
 *  - Warm lit ground-floor storefronts (Iron Meridian–inspired shopTex + emissive mask)
 *
 * All geometry sits in city coordinates inside buildSkyline's `land` group (y = STREET = -62):
 *   sceneX = -r (city right metres)
 *   sceneY = elevation above street (0 = road surface)
 *   sceneZ = o (city out metres)
 *
 * Total draw calls: 5 (furniture, lamp globes, animated traffic lenses, neon marquees, storefronts).
 */

export interface CityStreetscapeHandle {
  group: THREE.Group;
  update: (time: number, lamps: number) => void;
  dispose: () => void;
}

const X = (r: number) => -r;
const BLOCK = 78;
const GRID_R = BROADWAY.right; // -6
const GRID_O = 214;

const nearGridLine = (value: number, origin: number): number => {
  const k = Math.round((value - origin) / BLOCK);
  return Math.abs(value - (origin + k * BLOCK));
};

/** Returns true iff `(r, o)` is strictly outside all drivable streets, connectors, and bridges by `pad` metres */
function isRoadClear(r: number, o: number, pad = 0.8): boolean {
  const { x, z } = toState(r, o);
  return !isCityDrivable(x, z, -pad);
}

// ---------------------------------------------------------------------------
// Palette constants
// ---------------------------------------------------------------------------
const IRON_DARK = 0x1b222a;
const IRON_TRIM = 0x2a333e;
const STEEL_POLE = 0x262e38;
const SIGNAL_HOUSING = 0x161a20;
const SIGNAL_VISOR = 0x2a3038;
const STREET_BLADE = 0x185c3a;
const CROSSWALK_WHITE = 0xeceee8;
const BENCH_WOOD = 0x8b5632;
const PLANTER_STONE = 0xc9c1b0;
const PLANTER_SOIL = 0x3a2e22;
const SHRUB_LEAF_A = 0x3b6b32;
const SHRUB_LEAF_B = 0x4c7e3b;
const AWNING_COLORS = [0x6e1f2a, 0x1d4736, 0x1f2d47, 0x5c2c1f, 0x322645];
const CORNICE_DARK = 0x232930;
const MARQUEE_BOX = 0x12161e;

// ---------------------------------------------------------------------------
// 1. Broadway Neon Marquee Atlas (1024 x 512, 8 Nashville-flavored signs)
//    Left half  (x: 0..512):    4 horizontal marquees, each 512 x 128
//    Right half (x: 512..1024): 4 vertical blades,     each 128 x 512
// ---------------------------------------------------------------------------
interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
  vertical: boolean;
}

const MARQUEE_ATLAS: AtlasRect[] = [
  // 0..3: Horizontal marquees (512 x 128)
  { x: 0, y: 0, w: 512, h: 128, vertical: false },     // 0: LOWER BROADWAY
  { x: 0, y: 128, w: 512, h: 128, vertical: false },   // 1: MUSIC CITY LIVE
  { x: 0, y: 256, w: 512, h: 128, vertical: false },   // 2: NASHVILLE NIGHTS
  { x: 0, y: 384, w: 512, h: 128, vertical: false },   // 3: ROOFTOP LOUNGE
  // 4..7: Vertical blade marquees (128 x 512)
  { x: 512, y: 0, w: 128, h: 512, vertical: true },    // 4: HONKY TONK ROW
  { x: 640, y: 0, w: 128, h: 512, vertical: true },    // 5: W CLUB 717
  { x: 768, y: 0, w: 128, h: 512, vertical: true },    // 6: CUMBERLAND SOUND
  { x: 896, y: 0, w: 128, h: 512, vertical: true },    // 7: PRINTERS ALLEY
];

function paintNeonAtlas(light = false): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const scale = light ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (scale !== 1) ctx.scale(scale, scale);
    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, W, H);

    const drawBulbRow = (x0: number, y0: number, x1: number, y1: number, count: number, color: string, r = 3.1) => {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#fff9e6';
      for (let i = 0; i < count; i += 1) {
        const t = count > 1 ? i / (count - 1) : 0.5;
        const bx = x0 + (x1 - x0) * t;
        const by = y0 + (y1 - y0) * t;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawNeonText = (
      text: string,
      cx: number,
      cy: number,
      font: string,
      glowColor: string,
      coreColor: string,
      maxWidth: number
    ) => {
      ctx.save();
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      // Wide colored neon halo
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 22;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 6;
      ctx.strokeText(text, cx, cy, maxWidth);
      // Mid vibrant glow
      ctx.shadowBlur = 10;
      ctx.fillStyle = glowColor;
      ctx.fillText(text, cx, cy, maxWidth);
      // Hot inner neon filament
      ctx.shadowBlur = 3;
      ctx.fillStyle = coreColor;
      ctx.fillText(text, cx, cy, maxWidth);
      ctx.restore();
    };

    const drawFrame = (
      rect: AtlasRect,
      bgTop: string,
      bgBot: string,
      borderColor: string,
      accentColor: string
    ) => {
      const { x, y, w, h } = rect;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, w - 4, h - 4);
      ctx.clip();

      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, bgTop);
      grad.addColorStop(1, bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

      // Subtle brushed cabinet ribs
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      for (let ly = y + 6; ly < y + h - 4; ly += 8) {
        ctx.fillRect(x + 4, ly, w - 8, 2);
      }

      // Outer neon border tube
      ctx.shadowColor = borderColor;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 4.5;
      ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);

      // Crisp inner tube highlight
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
      ctx.globalAlpha = 1;

      // Secondary inner accent line
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 16, y + 16, w - 32, h - 32);

      ctx.restore();
    };

    const drawStar = (cx: number, cy: number, outerR: number, color: string) => {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fff9ee';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : outerR * 0.44;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // --- 0: LOWER BROADWAY (Magenta & Warm Gold) ---
    {
      const r = MARQUEE_ATLAS[0];
      drawFrame(r, '#1c0918', '#0d0610', '#ff2a85', '#ffd24a');
      drawBulbRow(r.x + 26, r.y + 13, r.x + r.w - 26, r.y + 13, 18, '#ffd24a', 2.6);
      drawBulbRow(r.x + 26, r.y + r.h - 13, r.x + r.w - 26, r.y + r.h - 13, 18, '#ffd24a', 2.6);
      drawNeonText('LOWER BROADWAY', r.x + r.w / 2, r.y + 56, '900 44px "Arial Black", Impact, sans-serif', '#ff2a85', '#ffeaf5', 450);
      drawNeonText('★  LIVE MUSIC ROW  ★', r.x + r.w / 2, r.y + 98, '800 18px Arial, sans-serif', '#ffd24a', '#fffbe6', 420);
    }

    // --- 1: MUSIC CITY LIVE (Electric Cyan & Electric Coral) ---
    {
      const r = MARQUEE_ATLAS[1];
      drawFrame(r, '#071722', '#0b0b18', '#1be7ff', '#ff5442');
      // Soundwave neon bars left & right
      ctx.save();
      ctx.shadowColor = '#ff5442';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ff8a7a';
      const heights = [18, 34, 48, 28, 16];
      for (let i = 0; i < heights.length; i += 1) {
        const bh = heights[i];
        ctx.fillRect(r.x + 26 + i * 9, r.y + 64 - bh / 2, 5, bh);
        ctx.fillRect(r.x + r.w - 31 - i * 9, r.y + 64 - bh / 2, 5, bh);
      }
      ctx.restore();
      drawNeonText('MUSIC CITY', r.x + r.w / 2, r.y + 49, '900 42px "Arial Black", Impact, sans-serif', '#1be7ff', '#ebfdff', 340);
      drawNeonText('L I V E', r.x + r.w / 2, r.y + 92, '900 32px "Arial Black", Arial, sans-serif', '#ff5442', '#fff0ec', 260);
    }

    // --- 2: NASHVILLE NIGHTS (Electric Violet & Hot Pink) ---
    {
      const r = MARQUEE_ATLAS[2];
      drawFrame(r, '#150826', '#0c0618', '#a855ff', '#ff3ea5');
      drawStar(r.x + 48, r.y + 64, 15, '#ffd24a');
      drawStar(r.x + r.w - 48, r.y + 64, 15, '#ffd24a');
      drawNeonText('NASHVILLE', r.x + r.w / 2, r.y + 48, '900 44px "Arial Black", Impact, sans-serif', '#c066ff', '#f7ecff', 370);
      drawNeonText('NIGHTS', r.x + r.w / 2, r.y + 92, '900 34px "Arial Black", Arial, sans-serif', '#ff3ea5', '#ffedf7', 310);
    }

    // --- 3: ROOFTOP LOUNGE (Emerald & Warm Gold) ---
    {
      const r = MARQUEE_ATLAS[3];
      drawFrame(r, '#071d18', '#081214', '#22f29b', '#ffc947');
      drawBulbRow(r.x + 28, r.y + 13, r.x + r.w - 28, r.y + 13, 16, '#ffc947', 2.4);
      drawNeonText('ROOFTOP LOUNGE', r.x + r.w / 2, r.y + 54, '900 41px "Arial Black", Impact, sans-serif', '#22f29b', '#e8fff5', 452);
      drawNeonText('SKYLINE STAGE  •  DRINKS', r.x + r.w / 2, r.y + 96, '800 18px Arial, sans-serif', '#ffc947', '#fff8e0', 430);
    }

    // --- 4: HONKY TONK ROW (Vertical Blade — Coral & Gold) ---
    {
      const r = MARQUEE_ATLAS[4];
      drawFrame(r, '#220b0c', '#10060a', '#ff4d3d', '#ffd24a');
      drawBulbRow(r.x + 13, r.y + 26, r.x + 13, r.y + r.h - 26, 20, '#ffd24a', 2.5);
      drawBulbRow(r.x + r.w - 13, r.y + 26, r.x + r.w - 13, r.y + r.h - 26, 20, '#ffd24a', 2.5);
      const cx = r.x + r.w / 2;
      drawStar(cx, r.y + 54, 16, '#ffd24a');
      drawNeonText('HONKY', cx, r.y + 132, '900 28px "Arial Black", Impact, sans-serif', '#ff4d3d', '#fff0ec', 92);
      drawNeonText('TONK', cx, r.y + 206, '900 32px "Arial Black", Impact, sans-serif', '#ffd24a', '#fffbe6', 92);
      drawNeonText('ROW', cx, r.y + 282, '900 36px "Arial Black", Impact, sans-serif', '#ff4d3d', '#fff0ec', 92);
      drawStar(cx, r.y + 356, 13, '#1be7ff');
      drawNeonText('LIVE', cx, r.y + 422, '900 28px "Arial Black", Arial, sans-serif', '#1be7ff', '#e8fdff', 88);
      drawNeonText('BANDS', cx, r.y + 464, '800 20px Arial, sans-serif', '#ffd24a', '#fffbe6', 88);
    }

    // --- 5: W CLUB 717 (Vertical Blade — Cyan, Gold & Magenta) ---
    {
      const r = MARQUEE_ATLAS[5];
      drawFrame(r, '#071a22', '#16091e', '#1be7ff', '#f4b93a');
      drawBulbRow(r.x + 13, r.y + 26, r.x + 13, r.y + r.h - 26, 20, '#1be7ff', 2.4);
      drawBulbRow(r.x + r.w - 13, r.y + 26, r.x + r.w - 13, r.y + r.h - 26, 20, '#1be7ff', 2.4);
      const cx = r.x + r.w / 2;
      drawNeonText('W', cx, r.y + 104, '900 84px "Arial Black", Impact, sans-serif', '#f4b93a', '#fffbe6', 92);
      // Glowing divider bars
      ctx.save();
      ctx.shadowColor = '#ff2f8a';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff6cb0';
      ctx.fillRect(r.x + 24, r.y + 168, r.w - 48, 5);
      ctx.fillRect(r.x + 24, r.y + 332, r.w - 48, 5);
      ctx.restore();
      drawNeonText('CLUB', cx, r.y + 250, '900 34px "Arial Black", Impact, sans-serif', '#1be7ff', '#ebfdff', 92);
      drawNeonText('717', cx, r.y + 408, '900 48px "Arial Black", Impact, sans-serif', '#ff2f8a', '#ffeaf5', 94);
      drawStar(cx, r.y + 468, 12, '#f4b93a');
    }

    // --- 6: CUMBERLAND SOUND (Vertical Blade — Emerald & Cyan) ---
    {
      const r = MARQUEE_ATLAS[6];
      drawFrame(r, '#061f1a', '#071422', '#26f7a4', '#30d5ff');
      const cx = r.x + r.w / 2;
      // Glowing acoustic wave rings at top
      ctx.save();
      ctx.strokeStyle = '#30d5ff';
      ctx.shadowColor = '#30d5ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      for (const rad of [14, 24, 34]) {
        ctx.beginPath();
        ctx.arc(cx, r.y + 74, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      drawNeonText('CUMBER', cx, r.y + 178, '900 24px "Arial Black", Impact, sans-serif', '#26f7a4', '#e8fff5', 94);
      drawNeonText('LAND', cx, r.y + 236, '900 32px "Arial Black", Impact, sans-serif', '#26f7a4', '#e8fff5', 94);
      drawNeonText('SOUND', cx, r.y + 324, '900 30px "Arial Black", Impact, sans-serif', '#30d5ff', '#ebfdff', 94);
      drawNeonText('STAGE', cx, r.y + 392, '800 24px Arial, sans-serif', '#ffd24a', '#fffbe6', 90);
      drawBulbRow(r.x + 26, r.y + 458, r.x + r.w - 26, r.y + 458, 5, '#26f7a4', 3.2);
    }

    // --- 7: PRINTERS ALLEY (Vertical Blade — Violet & Warm Amber) ---
    {
      const r = MARQUEE_ATLAS[7];
      drawFrame(r, '#190b24', '#160d09', '#b565ff', '#ffaa33');
      drawBulbRow(r.x + 13, r.y + 26, r.x + 13, r.y + r.h - 26, 20, '#ffaa33', 2.4);
      drawBulbRow(r.x + r.w - 13, r.y + 26, r.x + r.w - 13, r.y + r.h - 26, 20, '#ffaa33', 2.4);
      const cx = r.x + r.w / 2;
      drawStar(cx, r.y + 58, 15, '#ffaa33');
      drawNeonText('PRINTERS', cx, r.y + 162, '900 22px "Arial Black", Impact, sans-serif', '#ffaa33', '#fff7e6', 94);
      drawNeonText('ALLEY', cx, r.y + 246, '900 31px "Arial Black", Impact, sans-serif', '#c066ff', '#f7ecff', 94);
      drawNeonText('BLUES', cx, r.y + 346, '900 26px "Arial Black", Arial, sans-serif', '#1be7ff', '#e8fdff', 90);
      drawNeonText('& JAZZ', cx, r.y + 398, '900 24px "Arial Black", Arial, sans-serif', '#ffaa33', '#fff7e6', 90);
      drawStar(cx, r.y + 462, 13, '#c066ff');
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = light ? 4 : 8;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 2. Iron Meridian–inspired Lit Storefront Atlas (shopTex + emissive mask)
//    1024 x 512 diffuse + 512 x 256 emissive mask representing 4 historic bays
// ---------------------------------------------------------------------------
function paintStorefrontTextures(light = false): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const W = 1024;
  const H = 512;
  const scale = light ? 0.5 : 1;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = Math.round(W * scale);
  diffCanvas.height = Math.round(H * scale);
  const ctx = diffCanvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = Math.round((W / 2) * scale);
  emCanvas.height = Math.round((H / 2) * scale);
  const ectx = emCanvas.getContext('2d');

  if (ctx && ectx) {
    if (scale !== 1) {
      ctx.scale(scale, scale);
      ectx.scale(scale, scale);
    }
    // Base brick/masonry facade
    ctx.fillStyle = '#3b2822';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W / 2, H / 2);

    // Subtle brick texture across masonry zones
    for (let row = 0; row < 32; row += 1) {
      const by = row * 16;
      const offset = (row % 2) * 18;
      for (let col = -1; col < 30; col += 1) {
        const bx = col * 36 + offset;
        const shade = ((row * 17 + col * 31) & 7) * 4;
        ctx.fillStyle = `rgb(${78 + shade}, ${50 + Math.floor(shade * 0.7)}, ${42 + Math.floor(shade * 0.6)})`;
        ctx.fillRect(bx + 1, by + 1, 34, 14);
      }
    }

    // Upper cornice band (top 48px)
    const corniceGrad = ctx.createLinearGradient(0, 0, 0, 52);
    corniceGrad.addColorStop(0, '#2a2c32');
    corniceGrad.addColorStop(0.65, '#46423c');
    corniceGrad.addColorStop(1, '#1a1c20');
    ctx.fillStyle = corniceGrad;
    ctx.fillRect(0, 0, W, 50);

    // Lower limestone kickplate (bottom 76px)
    const dadoGrad = ctx.createLinearGradient(0, H - 76, 0, H);
    dadoGrad.addColorStop(0, '#5a554c');
    dadoGrad.addColorStop(0.2, '#47433c');
    dadoGrad.addColorStop(1, '#2b2824');
    ctx.fillStyle = dadoGrad;
    ctx.fillRect(0, H - 76, W, 76);

    const bays = [
      { awningA: '#7a1f2d', awningB: '#51121c', glowTop: '#ffdf9a', glowBot: '#c96f24', neon: '#ff3b8d', sign: 'LIVE' },
      { awningA: '#1d4d3a', awningB: '#123124', glowTop: '#ffe8b2', glowBot: '#b87630', neon: '#2be4ff', sign: 'OPEN' },
      { awningA: '#203152', awningB: '#141e33', glowTop: '#ffd898', glowBot: '#9e5224', neon: '#ffd24a', sign: 'MUSIC' },
      { awningA: '#6b3220', awningB: '#461e12', glowTop: '#ffe3a6', glowBot: '#c46422', neon: '#36f5a0', sign: 'BAR' },
    ];

    const bayW = W / 4; // 256px
    for (let i = 0; i < 4; i += 1) {
      const bx = i * bayW;
      const bay = bays[i];

      // Brick pilaster columns framing each bay
      ctx.fillStyle = '#2d201c';
      ctx.fillRect(bx, 50, 14, H - 50);
      ctx.fillRect(bx + bayW - 14, 50, 14, H - 50);

      // Painted transom frieze above awning
      ctx.fillStyle = '#1b1d24';
      ctx.fillRect(bx + 14, 50, bayW - 28, 48);

      // Transom glowing glass strip
      const tGrad = ctx.createLinearGradient(0, 56, 0, 92);
      tGrad.addColorStop(0, '#ffcb74');
      tGrad.addColorStop(1, '#c46c22');
      ctx.fillStyle = tGrad;
      ctx.fillRect(bx + 22, 58, bayW - 44, 30);
      ectx.fillStyle = '#d98a38';
      ectx.fillRect((bx + 22) / 2, 58 / 2, (bayW - 44) / 2, 30 / 2);

      // Transom mullions
      ctx.fillStyle = '#1d1f24';
      ectx.fillStyle = '#000000';
      for (let m = 1; m < 6; m += 1) {
        const mx = bx + 22 + ((bayW - 44) * m) / 6;
        ctx.fillRect(mx - 2, 58, 4, 30);
        ectx.fillRect((mx - 2) / 2, 58 / 2, 2, 30 / 2);
      }

      // Striped scalloped fabric awning (y = 98..162)
      const stripes = 8;
      const sw = (bayW - 20) / stripes;
      for (let s = 0; s < stripes; s += 1) {
        ctx.fillStyle = s % 2 === 0 ? bay.awningA : bay.awningB;
        ctx.fillRect(bx + 10 + s * sw, 98, sw + 0.5, 54);
        // Scallop trim
        ctx.beginPath();
        ctx.arc(bx + 10 + (s + 0.5) * sw, 152, sw * 0.48, 0, Math.PI);
        ctx.fill();
      }
      // Subtle awning cast shadow over upper glass
      ctx.fillStyle = 'rgba(10, 8, 12, 0.42)';
      ctx.fillRect(bx + 14, 156, bayW - 28, 22);

      // Large display window + recessed doorway layout
      const winX = bx + 20;
      const winY = 166;
      const winW = 148;
      const winH = 264;
      const doorX = bx + 174;
      const doorW = 62;

      // Warm lit interior window gradient
      const wGrad = ctx.createLinearGradient(0, winY, 0, winY + winH);
      wGrad.addColorStop(0, '#5a2e16');
      wGrad.addColorStop(0.28, bay.glowTop);
      wGrad.addColorStop(0.75, bay.glowBot);
      wGrad.addColorStop(1, '#3b1e10');
      ctx.fillStyle = wGrad;
      ctx.fillRect(winX, winY, winW, winH);

      const ewGrad = ectx.createLinearGradient(0, winY / 2, 0, (winY + winH) / 2);
      ewGrad.addColorStop(0, '#44200c');
      ewGrad.addColorStop(0.28, '#ffd482');
      ewGrad.addColorStop(0.78, '#c86c22');
      ewGrad.addColorStop(1, '#321406');
      ectx.fillStyle = ewGrad;
      ectx.fillRect(winX / 2, winY / 2, winW / 2, winH / 2);

      // Warm ceiling Edison pendant lamps inside window
      for (const px of [winX + 42, winX + 106]) {
        ctx.fillStyle = '#241812';
        ctx.fillRect(px - 1, winY, 2, 42);
        const bulbGrad = ctx.createRadialGradient(px, winY + 48, 2, px, winY + 48, 34);
        bulbGrad.addColorStop(0, '#fffdf0');
        bulbGrad.addColorStop(0.35, 'rgba(255, 220, 130, 0.85)');
        bulbGrad.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = bulbGrad;
        ctx.fillRect(px - 34, winY + 14, 68, 68);

        const eBulb = ectx.createRadialGradient(px / 2, (winY + 48) / 2, 1, px / 2, (winY + 48) / 2, 18);
        eBulb.addColorStop(0, '#ffffff');
        eBulb.addColorStop(0.45, 'rgba(255, 210, 110, 0.9)');
        eBulb.addColorStop(1, 'rgba(255, 150, 40, 0)');
        ectx.fillStyle = eBulb;
        ectx.fillRect((px - 34) / 2, (winY + 14) / 2, 34, 34);
      }

      // Subtle dark interior bar/display silhouette near bottom of window
      ctx.fillStyle = 'rgba(28, 14, 10, 0.58)';
      ctx.fillRect(winX + 6, winY + winH - 72, winW - 12, 72);
      ectx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ectx.fillRect((winX + 6) / 2, (winY + winH - 72) / 2, (winW - 12) / 2, 36);
      // Bar stools / guitar display silhouettes
      for (let k = 0; k < 4; k += 1) {
        const sx = winX + 18 + k * 34;
        ctx.fillStyle = 'rgba(22, 11, 8, 0.72)';
        ctx.fillRect(sx, winY + winH - 112, 16, 42);
        ectx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        ectx.fillRect(sx / 2, (winY + winH - 112) / 2, 8, 21);
      }

      // Tiny glowing neon window sign (LIVE / OPEN / MUSIC / BAR)
      ctx.save();
      ctx.font = '900 20px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = bay.neon;
      ctx.shadowBlur = 10;
      ctx.fillStyle = bay.neon;
      ctx.fillText(bay.sign, winX + winW / 2, winY + 106);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(bay.sign, winX + winW / 2, winY + 106);
      ctx.restore();

      ectx.save();
      ectx.font = '900 10px Arial, sans-serif';
      ectx.textAlign = 'center';
      ectx.textBaseline = 'middle';
      ectx.fillStyle = bay.neon;
      ectx.fillText(bay.sign, (winX + winW / 2) / 2, (winY + 106) / 2);
      ectx.restore();

      // Window frame & crisp dark bronze mullions
      ctx.strokeStyle = '#181a1f';
      ctx.lineWidth = 7;
      ctx.strokeRect(winX, winY, winW, winH);
      ctx.fillStyle = '#181a1f';
      ctx.fillRect(winX + winW / 2 - 3, winY, 6, winH);
      ctx.fillRect(winX, winY + 62, winW, 5);
      // Mask mullions out of emissive
      ectx.strokeStyle = '#000000';
      ectx.lineWidth = 4;
      ectx.strokeRect(winX / 2, winY / 2, winW / 2, winH / 2);
      ectx.fillStyle = '#000000';
      ectx.fillRect((winX + winW / 2 - 3) / 2, winY / 2, 3, winH / 2);
      ectx.fillRect(winX / 2, (winY + 62) / 2, winW / 2, 2.5);

      // Recessed double wood & glass entry doorway
      ctx.fillStyle = '#1b1412';
      ctx.fillRect(doorX, 166, doorW, H - 166);
      // Warm glass upper door pane
      ctx.fillStyle = '#f2b866';
      ctx.fillRect(doorX + 8, 178, doorW - 16, 162);
      ectx.fillStyle = '#e89d42';
      ectx.fillRect((doorX + 8) / 2, 178 / 2, (doorW - 16) / 2, 162 / 2);
      // Center door seam & brass push bar
      ctx.fillStyle = '#241a15';
      ctx.fillRect(doorX + doorW / 2 - 2, 172, 4, H - 172);
      ectx.fillStyle = '#000000';
      ectx.fillRect((doorX + doorW / 2 - 2) / 2, 172 / 2, 2, (H - 172) / 2);
      ctx.fillStyle = '#d4a84c';
      ctx.fillRect(doorX + 12, 316, doorW - 24, 5);
    }
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = light ? 4 : 8;
  map.needsUpdate = true;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  emissiveMap.anisotropy = light ? 2 : 4;
  emissiveMap.needsUpdate = true;

  return { map, emissiveMap };
}

// ---------------------------------------------------------------------------
// 3. Animated Traffic Signal Lens Shader (single draw call for all R/A/G lenses)
//    aMeta = vec3(colorIdx [0=red,1=amber,2=green], axis [0=NS,1=EW], phaseOffset)
// ---------------------------------------------------------------------------
const SIGNAL_VERTEX = /* glsl */ `
attribute vec3 aMeta;
varying vec3 vMeta;
void main() {
  vMeta = aMeta;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SIGNAL_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uLamps;
varying vec3 vMeta;
void main() {
  float cycle = mod(uTime + vMeta.z, 24.0);
  float isLit = 0.0;
  if (vMeta.y < 0.5) {
    // North-South (Broadway / Avenues)
    if (vMeta.x > 1.5) isLit = step(cycle, 10.0);
    else if (vMeta.x > 0.5) isLit = step(10.0, cycle) * step(cycle, 12.0);
    else isLit = step(12.0, cycle);
  } else {
    // East-West (Cross streets, with 0.5s all-red clearance)
    if (vMeta.x > 1.5) isLit = step(12.5, cycle) * step(cycle, 21.5);
    else if (vMeta.x > 0.5) isLit = step(21.5, cycle) * step(cycle, 23.5);
    else isLit = max(step(cycle, 12.5), step(23.5, cycle));
  }
  vec3 baseCol = vMeta.x > 1.5
    ? vec3(0.08, 0.96, 0.44)
    : (vMeta.x > 0.5 ? vec3(1.0, 0.72, 0.08) : vec3(1.0, 0.16, 0.12));
  float boost = mix(1.15, 2.15, uLamps);
  vec3 col = baseCol * mix(0.07, boost, isLit);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------------------
// Geometry builder helpers
// ---------------------------------------------------------------------------
function addBox(
  join: Joiner,
  w: number,
  h: number,
  d: number,
  r: number,
  y: number,
  o: number,
  hex: number,
  turn = 0
): void {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (turn) geo.rotateY(turn);
  join.add(place(geo, X(r), y, o), tint(hex));
}

function addCyl(
  join: Joiner,
  rTop: number,
  rBot: number,
  h: number,
  r: number,
  y: number,
  o: number,
  hex: number,
  seg = 8
): void {
  join.add(place(new THREE.CylinderGeometry(rTop, rBot, h, seg), X(r), y, o), tint(hex));
}

/**
 * Adds a classic Nashville dark-iron streetlamp pole at `(r, o)` with its arched
 * gooseneck arm reaching in city direction `(dirR, dirO)` (unit vector).
 * Pole base sits strictly on the sidewalk; globe hangs at y = 6.66m (bottom >= 6.42m).
 */
function addStreetlamp(
  furniture: Joiner,
  globes: Joiner,
  r: number,
  o: number,
  dirR: number,
  dirO: number,
  light: boolean
): void {
  if (!isRoadClear(r, o, 0.72)) return;
  const seg = light ? 5 : 6;
  // Cast-iron plinth & fluted base collar
  addCyl(furniture, 0.17, 0.24, 0.75, r, 0.375, o, IRON_DARK, seg);
  addCyl(furniture, 0.15, 0.17, 0.35, r, 0.92, o, IRON_TRIM, seg);
  // Tapered vertical shaft
  addCyl(furniture, 0.085, 0.13, 5.2, r, 3.6, o, IRON_DARK, seg);
  // Ornate top finial & collar
  addCyl(furniture, 0.125, 0.11, 0.18, r, 6.24, o, IRON_TRIM, seg);
  addCyl(furniture, 0.03, 0.085, 0.28, r, 6.47, o, IRON_DARK, seg);

  // Curved gooseneck arm reaching 1.22m toward the street (high at y = 6.2..7.0m)
  const armReach = 1.22;
  const x0 = X(r);
  const z0 = o;
  const dx = -dirR; // sceneX = -r
  const dz = dirO;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(x0, 6.08, z0),
    new THREE.Vector3(x0 + dx * 0.45, 6.72, z0 + dz * 0.45),
    new THREE.Vector3(x0 + dx * 0.96, 7.02, z0 + dz * 0.96),
    new THREE.Vector3(x0 + dx * armReach, 6.88, z0 + dz * armReach),
  ]);
  furniture.add(new THREE.TubeGeometry(curve, light ? 5 : 6, 0.045, 5, false), tint(IRON_DARK));

  // Decorative luminaire hood & glowing amber globe at arm tip
  const gx = x0 + dx * armReach;
  const gz = z0 + dz * armReach;
  furniture.add(place(new THREE.ConeGeometry(0.32, 0.2, seg), gx, 6.92, gz), tint(IRON_TRIM));
  globes.add(
    place(new THREE.SphereGeometry(0.22, light ? 5 : 6, light ? 4 : 5), gx, 6.66, gz),
    tint(0xffe9b5)
  );
}

/**
 * Adds a double-sided zebra crosswalk & stop bar centered at `(r, o)`.
 * `alongO = true` means traffic moves along `o` (stripes span across `r`),
 * `alongO = false` means traffic moves along `r` (stripes span across `o`).
 */
function addCrosswalk(furniture: Joiner, r: number, o: number, alongO: boolean, halfWidth = 7.6): void {
  const stripeCount = 7;
  const stripeLen = 2.6;
  const stripeW = 0.72;
  const span = halfWidth * 2 - 1.2;
  for (let i = 0; i < stripeCount; i += 1) {
    const t = stripeCount > 1 ? i / (stripeCount - 1) - 0.5 : 0;
    const offset = t * span;
    if (alongO) {
      addBox(furniture, stripeW, 0.02, stripeLen, r + offset, 0.04, o, CROSSWALK_WHITE);
    } else {
      addBox(furniture, stripeLen, 0.02, stripeW, r, 0.04, o + offset, CROSSWALK_WHITE);
    }
  }
}

interface SignalLensAccumulator {
  pos: number[];
  meta: number[];
}

function pushLensQuad(
  acc: SignalLensAccumulator,
  cx: number,
  cy: number,
  cz: number,
  halfSize: number,
  faceX: number,
  faceZ: number,
  colorIdx: number,
  axis: number,
  phaseOffset: number
): void {
  // Tangent horizontal vector perpendicular to (faceX, 0, faceZ)
  const tx = faceZ;
  const tz = -faceX;
  const p0 = [cx - tx * halfSize, cy - halfSize, cz - tz * halfSize];
  const p1 = [cx + tx * halfSize, cy - halfSize, cz + tz * halfSize];
  const p2 = [cx + tx * halfSize, cy + halfSize, cz + tz * halfSize];
  const p3 = [cx - tx * halfSize, cy + halfSize, cz - tz * halfSize];
  for (const p of [p0, p1, p2, p0, p2, p3]) {
    acc.pos.push(p[0], p[1], p[2]);
    acc.meta.push(colorIdx, axis, phaseOffset);
  }
}

/**
 * Adds a 3-aspect double-sided traffic signal housing at city `(r, o)` spanning
 * y = 6.52..7.52m (strictly >= 6.4m overhead clearance!).
 * `axis = 0`: faces N/S along `o` (controls Broadway/avenues).
 * `axis = 1`: faces E/W along `r` (controls cross streets).
 */
function addSignalHead(
  furniture: Joiner,
  lenses: SignalLensAccumulator,
  r: number,
  o: number,
  axis: 0 | 1,
  phaseOffset: number
): void {
  const cy = 7.02;
  const w = axis === 0 ? 0.42 : 0.34;
  const d = axis === 0 ? 0.34 : 0.42;
  addBox(furniture, w, 1.06, d, r, cy, o, SIGNAL_HOUSING);
  // Subtle visor hoods over the 3 lenses
  const cx = X(r);
  const lensYs = [cy + 0.32, cy, cy - 0.32]; // top = red (0), mid = amber (1), bot = green (2)
  for (const sign of [-1, 1]) {
    const faceX = axis === 1 ? sign : 0;
    const faceZ = axis === 0 ? sign : 0;
    const off = (axis === 0 ? d : w) * 0.5 + 0.018;
    for (let idx = 0; idx < 3; idx += 1) {
      const ly = lensYs[idx];
      pushLensQuad(lenses, cx + faceX * off, ly, o + faceZ * off, 0.115, faceX, faceZ, idx, axis, phaseOffset);
      // Small upper visor lip
      if (axis === 0) {
        addBox(furniture, 0.3, 0.04, 0.14, r, ly + 0.135, o + sign * (d * 0.5 + 0.07), SIGNAL_VISOR);
      } else {
        addBox(furniture, 0.14, 0.04, 0.3, r - sign * (w * 0.5 + 0.07), ly + 0.135, o, SIGNAL_VISOR);
      }
    }
  }
}

/**
 * Adds diagonal overhead traffic signal gantries + 4-way crosswalks at intersection `(r0, o0)`.
 * Both masts stand at `(r0 ± mastOff, o0 ± 10.0)` (>= 9.3m from both road centerlines),
 * with cantilever arms at y = 7.22m and lowest housing point at y = 6.49m (>= 6.4m!).
 */
function addIntersection(
  furniture: Joiner,
  lenses: SignalLensAccumulator,
  r0: number,
  o0: number,
  phaseOffset: number,
  crosswalkAll = true,
  mastOffR = 10.0
): void {
  // 4-way zebra crosswalks at ±10.2m from intersection center
  addCrosswalk(furniture, r0, o0 - 10.2, true);
  addCrosswalk(furniture, r0, o0 + 10.2, true);
  if (crosswalkAll) {
    addCrosswalk(furniture, r0 - 10.2, o0, false);
    addCrosswalk(furniture, r0 + 10.2, o0, false);
  }

  // Two diagonal steel gantries (SW and NE corners)
  for (const corner of [-1, 1] as const) {
    const mr = r0 + corner * mastOffR;
    const mo = o0 + corner * 10.0;
    if (!isRoadClear(mr, mo, 0.55)) continue;
    // Anchor plinth + steel mast
    addCyl(furniture, 0.25, 0.28, 0.45, mr, 0.225, mo, PLANTER_STONE, 6);
    addCyl(furniture, 0.15, 0.21, 7.35, mr, 3.85, mo, STEEL_POLE, 6);
    // Pedestrian signal box on mast at eye level
    addBox(furniture, 0.28, 0.42, 0.28, mr - corner * 0.22, 3.1, mo, SIGNAL_HOUSING);

    // Primary horizontal cantilever arm spanning over N-S street (y = 7.22m)
    const armLenR = Math.max(8.4, mastOffR - 1.6);
    const armMidR = mr - corner * (armLenR * 0.5);
    addBox(furniture, armLenR, 0.18, 0.18, armMidR, 7.22, mo, STEEL_POLE);
    // Green street-name blade mounted on the arm
    addBox(furniture, 2.2, 0.34, 0.06, mr - corner * 2.4, 7.52, mo, STREET_BLADE);
    // Two N-S signal heads over near lanes
    addSignalHead(furniture, lenses, mr - corner * (armLenR * 0.5), mo, 0, phaseOffset);
    addSignalHead(furniture, lenses, mr - corner * (armLenR * 0.9), mo, 0, phaseOffset);

    // Secondary horizontal arm spanning over E-W cross street (y = 7.22m)
    const armLenO = 6.8;
    const armMidO = mo - corner * (armLenO * 0.5);
    addBox(furniture, 0.18, 0.18, armLenO, mr, 7.22, armMidO, STEEL_POLE);
    addSignalHead(furniture, lenses, mr, mo - corner * 4.8, 1, phaseOffset);
  }
}

/**
 * Adds a riverfront cedar-and-iron park bench at city `(r, o)`.
 * `turn = 0` faces `+o`; `turn = Math.PI` faces `-o` (toward river from downtown).
 */
function addBench(furniture: Joiner, r: number, o: number, turn: number): void {
  if (!isRoadClear(r, o, 1.3)) return;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  // Helper offsets in bench local frame (lx along length, lz forward)
  const part = (w: number, h: number, d: number, lx: number, ly: number, lz: number, hex: number) => {
    const gr = r + lx * cos - lz * sin;
    const go = o + lx * sin + lz * cos;
    addBox(furniture, w, h, d, gr, ly, go, hex, -turn);
  };
  // Two iron legs + armrests
  for (const lx of [-0.82, 0.82]) {
    part(0.08, 0.44, 0.54, lx, 0.22, 0, IRON_DARK);
    part(0.08, 0.52, 0.08, lx, 0.68, -0.22, IRON_DARK);
    part(0.08, 0.06, 0.46, lx, 0.64, 0.02, IRON_TRIM);
  }
  // Seat & backrest cedar slats
  part(1.95, 0.08, 0.48, 0, 0.46, 0.03, BENCH_WOOD);
  part(1.95, 0.36, 0.07, 0, 0.78, -0.22, BENCH_WOOD);
}

/** Adds a carved stone riverfront planter with lush layered greenery */
function addPlanter(furniture: Joiner, r: number, o: number): void {
  if (!isRoadClear(r, o, 1.15)) return;
  addBox(furniture, 1.48, 0.14, 1.48, r, 0.07, o, PLANTER_STONE);
  addBox(furniture, 1.32, 0.62, 1.32, r, 0.45, o, PLANTER_STONE);
  addBox(furniture, 1.46, 0.12, 1.46, r, 0.8, o, PLANTER_STONE);
  addBox(furniture, 1.18, 0.08, 1.18, r, 0.84, o, PLANTER_SOIL);
  // Sculpted evergreen shrub
  furniture.add(place(new THREE.IcosahedronGeometry(0.56, 0), X(r), 1.24, o), tint(SHRUB_LEAF_A));
  furniture.add(place(new THREE.IcosahedronGeometry(0.38, 0), X(r) + 0.26, 1.12, o - 0.18), tint(SHRUB_LEAF_B));
  furniture.add(place(new THREE.IcosahedronGeometry(0.36, 0), X(r) - 0.24, 1.1, o + 0.2), tint(SHRUB_LEAF_B));
}

/** Adds a dark steel pedestrian safety bollard with a silver reflective collar */
function addBollard(furniture: Joiner, r: number, o: number): void {
  if (!isRoadClear(r, o, 0.45)) return;
  addCyl(furniture, 0.09, 0.1, 0.92, r, 0.46, o, IRON_DARK, 6);
  addCyl(furniture, 0.095, 0.095, 0.08, r, 0.78, o, 0xd8dce0, 6);
  addCyl(furniture, 0.07, 0.09, 0.06, r, 0.95, o, IRON_TRIM, 6);
}

// ---------------------------------------------------------------------------
// 4. Merged UV Quad Builders (Marquee Atlas & Storefront Ribbon)
// ---------------------------------------------------------------------------
interface QuadBuffer {
  pos: number[];
  nor: number[];
  uv: number[];
}

function pushQuad(
  buf: QuadBuffer,
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  n: [number, number, number],
  u0: number,
  v0: number,
  u1: number,
  v1: number
): void {
  const verts: [number, number, number][] = [p0, p1, p2, p0, p2, p3];
  const uvs: [number, number][] = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v0],
    [u1, v1],
    [u0, v1],
  ];
  for (let i = 0; i < 6; i += 1) {
    buf.pos.push(verts[i][0], verts[i][1], verts[i][2]);
    buf.nor.push(n[0], n[1], n[2]);
    buf.uv.push(uvs[i][0], uvs[i][1]);
  }
}

function buildQuadGeometry(buf: QuadBuffer): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  return geo;
}

/**
 * Mounts a double-sided projecting neon marquee cabinet perpendicular to a building wall
 * (readable looking up and down the street), plus its dark steel box & wall brackets in `furniture`.
 * `side = -1` (west side, wall at wallR < streetR), `side = +1` (east side, wall at wallR > streetR).
 */
function addProjectingMarquee(
  furniture: Joiner,
  marquees: QuadBuffer,
  atlasIdx: number,
  centerR: number,
  centerY: number,
  o: number,
  widthR: number,
  heightY: number,
  wallR: number
): void {
  const depthO = 0.28;
  // Dark metal backing box
  addBox(furniture, widthR + 0.14, heightY + 0.14, depthO, centerR, centerY, o, MARQUEE_BOX);

  // Two wrought-iron support brackets anchoring the cabinet back to the building wall
  const edgeTowardWall = centerR + Math.sign(wallR - centerR) * (widthR * 0.5);
  const bracketLen = Math.abs(wallR - edgeTowardWall);
  if (bracketLen > 0.08) {
    const midR = (edgeTowardWall + wallR) * 0.5;
    for (const dy of [-heightY * 0.34, heightY * 0.34]) {
      addBox(furniture, bracketLen + 0.1, 0.11, 0.11, midR, centerY + dy, o, IRON_DARK);
    }
  }

  // UV coordinates in 1024x512 atlas (Canvas y=0 is top => WebGL v=1)
  const rect = MARQUEE_ATLAS[atlasIdx];
  const u0 = (rect.x + 2) / 1024;
  const u1 = (rect.x + rect.w - 2) / 1024;
  const v0 = 1 - (rect.y + rect.h - 2) / 512;
  const v1 = 1 - (rect.y + 2) / 512;

  const xLeft = X(centerR + widthR * 0.5); // smaller sceneX
  const xRight = X(centerR - widthR * 0.5); // larger sceneX
  const y0 = centerY - heightY * 0.5;
  const y1 = centerY + heightY * 0.5;
  const zFront = o - depthO * 0.5 - 0.015; // faces -Z (toward river / approaching drivers)
  const zBack = o + depthO * 0.5 + 0.015;  // faces +Z (toward 5th Ave / departing drivers)

  // Front face (normal 0, 0, -1): viewer at -Z looking toward +Z sees left = +X (xRight), right = -X (xLeft)
  pushQuad(
    marquees,
    [xRight, y0, zFront],
    [xLeft, y0, zFront],
    [xLeft, y1, zFront],
    [xRight, y1, zFront],
    [0, 0, -1],
    u0,
    v0,
    u1,
    v1
  );
  // Back face (normal 0, 0, +1): viewer at +Z looking toward -Z sees left = -X (xLeft), right = +X (xRight)
  pushQuad(
    marquees,
    [xLeft, y0, zBack],
    [xRight, y0, zBack],
    [xRight, y1, zBack],
    [xLeft, y1, zBack],
    [0, 0, 1],
    u0,
    v0,
    u1,
    v1
  );
}

/**
 * Mounts a horizontal fascia marquee parallel to the building facade so drivers
 * read iconic signs broadside as they cruise along Broadway.
 */
function addFasciaMarquee(
  furniture: Joiner,
  marquees: QuadBuffer,
  atlasIdx: number,
  side: -1 | 1,
  wallR: number,
  centerY: number,
  centerO: number,
  lengthO: number,
  heightY: number
): void {
  const thick = 0.24;
  // Pull slightly proud of building face toward street centerline
  const boxR = wallR - side * (thick * 0.5 + 0.08);
  addBox(furniture, thick, heightY + 0.14, lengthO + 0.14, boxR, centerY, centerO, MARQUEE_BOX);

  const rect = MARQUEE_ATLAS[atlasIdx];
  const u0 = (rect.x + 2) / 1024;
  const u1 = (rect.x + rect.w - 2) / 1024;
  const v0 = 1 - (rect.y + rect.h - 2) / 512;
  const v1 = 1 - (rect.y + 2) / 512;

  const faceR = boxR - side * (thick * 0.5 + 0.015);
  const fx = X(faceR);
  const y0 = centerY - heightY * 0.5;
  const y1 = centerY + heightY * 0.5;
  const o0 = centerO - lengthO * 0.5;
  const o1 = centerO + lengthO * 0.5;

  if (side < 0) {
    // West side (sceneX > streetX), faces -X toward street: left = o0, right = o1
    pushQuad(marquees, [fx, y0, o0], [fx, y0, o1], [fx, y1, o1], [fx, y1, o0], [-1, 0, 0], u0, v0, u1, v1);
  } else {
    // East side (sceneX < streetX), faces +X toward street: left = o1, right = o0
    pushQuad(marquees, [fx, y0, o1], [fx, y0, o0], [fx, y1, o0], [fx, y1, o1], [1, 0, 0], u0, v0, u1, v1);
  }
}

/**
 * Adds a continuous ground-floor storefront facade ribbon along `o ∈ [oStart, oEnd]`
 * facing the street (`side = -1` west side facing +r/-X; `side = +1` east side facing -r/+X),
 * plus 3D cornice ledges & slim projecting canopy awnings in `furniture`.
 */
function addStorefrontStrip(
  furniture: Joiner,
  storefronts: QuadBuffer,
  side: -1 | 1,
  faceR: number,
  oStart: number,
  oEnd: number,
  height = 4.75,
  uvOffset = 0
): void {
  const len = oEnd - oStart;
  if (len < 4) return;
  const fx = X(faceR);
  const repeat = len / 20; // 4 storefront bays per 20m
  const u0 = uvOffset;
  const u1 = uvOffset + repeat;

  if (side < 0) {
    // West side: normal (-1, 0, 0)
    pushQuad(storefronts, [fx, 0, oStart], [fx, 0, oEnd], [fx, height, oEnd], [fx, height, oStart], [-1, 0, 0], u0, 0, u1, 1);
  } else {
    // East side: normal (+1, 0, 0)
    pushQuad(storefronts, [fx, 0, oEnd], [fx, 0, oStart], [fx, height, oStart], [fx, height, oEnd], [1, 0, 0], u0, 0, u1, 1);
  }

  // Subtle 3D architectural cornice ledge at top of storefront & slim projecting awnings
  const midO = (oStart + oEnd) * 0.5;
  addBox(furniture, 0.32, 0.24, len, faceR - side * 0.14, height - 0.08, midO, CORNICE_DARK);
  const awningCount = Math.max(1, Math.floor(len / 9.5));
  const bayLen = len / awningCount;
  for (let i = 0; i < awningCount; i += 1) {
    const ao = oStart + (i + 0.5) * bayLen;
    const tone = AWNING_COLORS[(Math.floor(oStart) + i + (side > 0 ? 2 : 0)) % AWNING_COLORS.length];
    addBox(furniture, 0.62, 0.22, bayLen - 1.2, faceR - side * 0.28, 3.62, ao, tone);
  }
}

// ---------------------------------------------------------------------------
// Main builder
// ---------------------------------------------------------------------------
export function buildCityStreetscape(light = false): CityStreetscapeHandle {
  const group = new THREE.Group();
  const furniture = new Joiner();
  const globes = new Joiner();
  const signalLenses: SignalLensAccumulator = { pos: [], meta: [] };
  const marquees: QuadBuffer = { pos: [], nor: [], uv: [] };
  const storefronts: QuadBuffer = { pos: [], nor: [], uv: [] };

  // =========================================================================
  // 1. BROADWAY (r = -6, o in [225, 630]): Streetlamps, Traffic Signals,
  //    Crosswalks, Neon Marquee Signs & Lit Ground-Floor Storefronts
  // =========================================================================
  const broadwayCrossings = [214, 292, 370, 448, 526, 604];
  broadwayCrossings.forEach((co, idx) => {
    addIntersection(furniture, signalLenses, GRID_R, co, idx * 4.5, true);
  });

  // Broadway streetlamps on both sides (r = -6 ± 9.55, strictly >= 9.3m from centerline)
  // Placed every ~24-26m inside each block, keeping west o in [220, 236.5] open for Walking Bridge landing
  const broadwayBlocks: [number, number][] = [
    [214, 292],
    [292, 370],
    [370, 448],
    [448, 526],
    [526, 604],
  ];
  for (const [b0, b1] of broadwayBlocks) {
    const offsets = light ? [20, 58] : [16, 39, 62];
    for (const off of offsets) {
      const o = b0 + off;
      if (o >= b1 - 12) continue;
      // East side (side = +1, r = +3.55, arm reaches -r toward Broadway)
      addStreetlamp(furniture, globes, GRID_R + 9.55, o, -1, 0, light);
      // West side (side = -1, r = -15.55, arm reaches +r toward Broadway)
      // Keep walking bridge connector landing at o = 228 ± 8 clear on west side
      if (!(o > 220 && o < 237)) {
        addStreetlamp(furniture, globes, GRID_R - 9.55, o, 1, 0, light);
      }
    }
  }
  // Extra pair north of 604
  addStreetlamp(furniture, globes, GRID_R + 9.55, 620, -1, 0, light);
  addStreetlamp(furniture, globes, GRID_R - 9.55, 620, 1, 0, light);

  // Lower Broadway Ground-Floor Lit Storefronts (flush proud of building facades, gaps at every cross street)
  // West side building face is at r = -18.0 -> storefront at r = -17.84 (-6 - 11.84)
  // East side building face is at r = +6.0  -> storefront at r = +5.84  (-6 + 11.84); Block 5 Fifth+Broad at r = +7.0 -> +6.84
  addStorefrontStrip(furniture, storefronts, -1, GRID_R - 11.84, 237, 279, 4.75, 0.0);
  addStorefrontStrip(furniture, storefronts, 1, GRID_R + 11.84, 230, 279, 4.75, 0.35);

  addStorefrontStrip(furniture, storefronts, -1, GRID_R - 11.84, 305, 357, 4.75, 0.25);
  addStorefrontStrip(furniture, storefronts, 1, GRID_R + 11.84, 305, 357, 4.75, 0.6);

  addStorefrontStrip(furniture, storefronts, -1, GRID_R - 11.84, 383, 435, 4.75, 0.5);
  addStorefrontStrip(furniture, storefronts, 1, GRID_R + 11.84, 383, 435, 4.75, 0.15);

  // Block 4: west full honky-tonks; east side leaves Ryman (463..501) unobstructed
  addStorefrontStrip(furniture, storefronts, -1, GRID_R - 11.84, 461, 513, 4.75, 0.1);
  addStorefrontStrip(furniture, storefronts, 1, GRID_R + 11.84, 502, 514, 4.75, 0.75);

  // Block 5: Fifth + Broadway podium on east side (r = +6.0); Bridgestone Arena stays open on west
  addStorefrontStrip(furniture, storefronts, 1, 5.84, 542, 588, 4.8, 0.4);

  // Lower Broadway Neon Marquee Signs (projecting vertical blades + projecting & fascia horizontal marquees)
  // Inner edges strictly >= 9.6m from Broadway centerline (r = -6), heights y = 5.8..11.4m
  interface MarqueePlacement {
    idx: number;
    side: -1 | 1;
    o: number;
    y: number;
    kind: 'vertical' | 'horiz-proj' | 'fascia';
    wallR?: number;
  }
  const broadwayMarquees: MarqueePlacement[] = [
    // Block 1 (o = 238..278) — welcoming gateway to Lower Broadway
    { idx: 0, side: 1, o: 242, y: 7.4, kind: 'horiz-proj' },    // LOWER BROADWAY
    { idx: 4, side: -1, o: 246, y: 8.6, kind: 'vertical' },     // HONKY TONK ROW
    { idx: 5, side: 1, o: 262, y: 8.8, kind: 'vertical' },      // W CLUB 717
    { idx: 1, side: -1, o: 270, y: 6.4, kind: 'fascia' },       // MUSIC CITY LIVE
    // Block 2 (o = 306..356) — core Honky Tonk Row
    { idx: 6, side: -1, o: 312, y: 8.7, kind: 'vertical' },     // CUMBERLAND SOUND
    { idx: 2, side: 1, o: 318, y: 7.5, kind: 'horiz-proj' },    // NASHVILLE NIGHTS
    { idx: 5, side: -1, o: 334, y: 8.9, kind: 'vertical' },     // W CLUB 717
    { idx: 3, side: 1, o: 338, y: 6.5, kind: 'fascia' },        // ROOFTOP LOUNGE
    { idx: 7, side: 1, o: 350, y: 8.5, kind: 'vertical' },      // PRINTERS ALLEY
    // Block 3 (o = 384..434) — bright mid-strip neon
    { idx: 4, side: 1, o: 390, y: 8.8, kind: 'vertical' },      // HONKY TONK ROW
    { idx: 1, side: -1, o: 396, y: 7.5, kind: 'horiz-proj' },   // MUSIC CITY LIVE
    { idx: 0, side: 1, o: 410, y: 6.5, kind: 'fascia' },        // LOWER BROADWAY
    { idx: 7, side: -1, o: 416, y: 8.6, kind: 'vertical' },     // PRINTERS ALLEY
    { idx: 3, side: 1, o: 428, y: 7.6, kind: 'horiz-proj' },    // ROOFTOP LOUNGE
    // Block 4 (o = 462..512) — west honky-tonks facing Ryman
    { idx: 2, side: -1, o: 468, y: 7.5, kind: 'horiz-proj' },   // NASHVILLE NIGHTS
    { idx: 5, side: -1, o: 486, y: 8.9, kind: 'vertical' },     // W CLUB 717
    { idx: 6, side: -1, o: 506, y: 8.6, kind: 'vertical' },     // CUMBERLAND SOUND
    // Block 5 (o = 540..582) — Fifth + Broadway corner
    { idx: 0, side: 1, o: 546, y: 7.6, kind: 'horiz-proj', wallR: 7.0 }, // LOWER BROADWAY
    { idx: 3, side: 1, o: 564, y: 6.6, kind: 'fascia', wallR: 7.0 },     // ROOFTOP LOUNGE
    { idx: 5, side: 1, o: 578, y: 8.8, kind: 'vertical', wallR: 7.0 },   // W CLUB 717
  ];

  for (const m of broadwayMarquees) {
    const wallR = m.wallR ?? GRID_R + m.side * 12.0;
    if (m.kind === 'vertical') {
      // 1.32m wide x 5.0m tall vertical blade centered 1.15m off the wall
      const cr = wallR - m.side * 1.12;
      addProjectingMarquee(furniture, marquees, m.idx, cr, m.y, m.o, 1.32, 5.0, wallR);
    } else if (m.kind === 'horiz-proj') {
      // 2.25m wide x 0.92m tall projecting horizontal marquee (inner edge >= 9.6m from centerline!)
      const cr = wallR - m.side * 1.22;
      addProjectingMarquee(furniture, marquees, m.idx, cr, m.y, m.o, 2.25, 0.92, wallR);
    } else {
      // 4.5m long x 1.25m tall fascia marquee parallel to building facade
      addFasciaMarquee(furniture, marquees, m.idx, m.side, wallR, m.y, m.o, 4.5, 1.25);
    }
  }

  // =========================================================================
  // 2. KEY DOWNTOWN AVENUES (r = -84, 72, 150) & CROSS-STREETS
  // =========================================================================
  const downtownAvenues = [-84, 72, 150];
  const downtownCrossings = [292, 370, 448, 526];
  downtownAvenues.forEach((ar, aIdx) => {
    downtownCrossings.forEach((co, cIdx) => {
      if (river(ar, co).shore < 16) return;
      addIntersection(furniture, signalLenses, ar, co, (aIdx * 3 + cIdx * 5) % 24, true);
    });

    const lampStep = light ? 39 : 26;
    for (let o = 246; o <= 576; o += lampStep) {
      if (nearGridLine(o, GRID_O) < 12.5) continue;
      if (river(ar, o).shore < 18) continue;
      // Avoid Riverfront Station, Music City Center station, and Printer's Alley mouth (r=150..228, o=331)
      for (const side of [-1, 1] as const) {
        const lr = ar + side * 9.55;
        if (Math.abs(lr - 33) < 19 && Math.abs(o - 274) < 9) continue;
        if (Math.abs(lr - 33) < 11 && Math.abs(o - 622) < 9) continue;
        if (ar === 150 && side > 0 && Math.abs(o - 331) < 10) continue;
        addStreetlamp(furniture, globes, lr, o, -side, 0, light);
      }
    }
  });

  // =========================================================================
  // 3. EAST BANK RIVERFRONT PROMENADE (o = 24, r in [-40, 180])
  //    & ELEVATOR EXIT PLAZA (r = 9.28, o in [-6, 24] WIDE OPEN!)
  // =========================================================================
  // Streetlamps along East Bank drive (o = 24 ± 8.4 -> 15.6 south, 32.4 north; >= 8.0m clearance)
  // Skip: grid avenue r = -6 ([-16, 4]), elevator exit (r in [1.5, 17.5]),
  //       walking bridge foot (r in [38, 66]), Performing Arts Center (r in [66, 142]),
  //       grid avenue r = 150 ([139, 161]).
  for (let r = -38; r <= 180; r += 22) {
    const onGridAve = Math.abs(r - GRID_R) < 10.5 || Math.abs(r - 150) < 10.5;
    if (onGridAve) continue;
    // South sidewalk (o = 15.6, arm reaches +o toward drive)
    const clearSouth = !(r > 1.0 && r < 18.0) && !(r > 38 && r < 142);
    if (clearSouth) {
      addStreetlamp(furniture, globes, r, 15.6, 0, 1, light);
    }
    // North riverfront sidewalk (o = 32.4, arm reaches -o toward drive)
    const clearNorth = !(r > 38 && r < 159);
    if (clearNorth && river(r, 32.4).shore > 12) {
      addStreetlamp(furniture, globes, r, 32.4, 0, -1, light);
    }
  }

  // Elevator Exit Plaza framing (r = 9.28, connector half-width 5m => drivable [4.28, 14.28])
  // Keep r = -6 grid avenue ([-14.5, 2.5]) and elevator lane ([4.28, 14.28]) completely open!
  // East edge (r = 15.8) gets lamps, bollards & planter; west island (r = 3.4) gets bollards & lamps.
  for (const bo of [-1.5, 4.0, 9.0, 13.5]) {
    addBollard(furniture, 3.4, bo);
    addBollard(furniture, 15.8, bo);
  }
  addStreetlamp(furniture, globes, 15.8, 1.8, -1, 0, light);
  addStreetlamp(furniture, globes, 15.8, 14.8, -1, 0, light);
  addPlanter(furniture, 17.4, 15.6);

  // East Bank Riverfront Promenade furniture (o = 34.2, strictly clear of drive, grid avenues, bridge & Arts Center)
  const eastPromenadeRs = [-34, -22, 10, 22, 32, 164, 176];
  for (const r of eastPromenadeRs) {
    if (river(r, 34.4).shore < 10) continue;
    addBench(furniture, r, 34.2, 0); // faces +o across the Cumberland River toward Broadway
    addPlanter(furniture, r + 5.2, 34.3);
    addBollard(furniture, r - 3.2, 32.6);
    addBollard(furniture, r + 3.2, 32.6);
  }

  // =========================================================================
  // 4. DOWNTOWN RIVERFRONT PROMENADE (o ≈ 201..203, overlooking Riverfront Park)
  //    First Ave centerline is o = 214 (road edge 205.5) => o = 202.2 is >= 11.8m clear.
  //    Skip Walking Bridge corridor (r in [-56, -40]) and Broadway (r in [-16, 4]).
  // =========================================================================
  const dtPromenadeRs = [-36, -24, 10, 24, 38, 52, 66, 80];
  for (const r of dtPromenadeRs) {
    if (river(r, 202).shore < 14) continue;
    addBench(furniture, r, 202.2, Math.PI); // faces -o looking down over Riverfront Park & river
    addPlanter(furniture, r + 6.2, 202.2);
    addBollard(furniture, r - 3.8, 203.4);
    addBollard(furniture, r + 3.8, 203.4);
  }

  // =========================================================================
  // 5. JEFFERSON STREET (r = 1008, o in [860, 1380])
  //    Streetlamps, Traffic Signals, Crosswalks, Signature Neon & Storefronts
  // =========================================================================
  const jeffersonCrossings = [916, 994, 1072, 1150, 1306];
  jeffersonCrossings.forEach((co, idx) => {
    // At o = 916 the Jefferson Bridge ramp is 10m half-width => place gantry masts at ±11.2m
    const mastOffR = co < 935 ? 11.2 : 10.0;
    addIntersection(furniture, signalLenses, JEFFERSON, co, (idx * 5 + 2) % 24, true, mastOffR);
  });

  const jeffStep = light ? 38 : 26;
  for (let o = 876; o <= 1368; o += jeffStep) {
    if (nearGridLine(o, GRID_O) < 12.5) continue;
    if (Math.abs(o - 1226) < 20) continue; // skip interstate overpass zone
    // Jefferson Bridge ramp extends to o ≈ 930 with 10m half-width; step lamps out to ±11.2m there
    const sideOff = o < 934 ? 11.2 : 9.55;
    addStreetlamp(furniture, globes, JEFFERSON - sideOff, o, 1, 0, light);
    addStreetlamp(furniture, globes, JEFFERSON + sideOff, o, -1, 0, light);
  }

  // Jefferson Street Ground-Floor Storefronts (buildings sit at JEFFERSON ± 13.0 -> facade at ±12.84)
  addStorefrontStrip(furniture, storefronts, -1, JEFFERSON - 12.84, 880, 902, 4.5, 0.2);
  addStorefrontStrip(furniture, storefronts, 1, JEFFERSON + 12.84, 880, 902, 4.5, 0.55);

  addStorefrontStrip(furniture, storefronts, -1, JEFFERSON - 12.84, 930, 980, 4.5, 0.0);
  addStorefrontStrip(furniture, storefronts, 1, JEFFERSON + 12.84, 930, 980, 4.5, 0.45);

  addStorefrontStrip(furniture, storefronts, -1, JEFFERSON - 12.84, 1008, 1058, 4.5, 0.35);
  addStorefrontStrip(furniture, storefronts, 1, JEFFERSON + 12.84, 1008, 1025, 4.5, 0.7);
  // Fisk campus occupies east side (1026..1196); west side has historic clubs & shops
  addStorefrontStrip(furniture, storefronts, -1, JEFFERSON - 12.84, 1086, 1136, 4.5, 0.1);
  addStorefrontStrip(furniture, storefronts, -1, JEFFERSON - 12.84, 1164, 1190, 4.5, 0.6);

  addStorefrontStrip(furniture, storefronts, -1, JEFFERSON - 12.84, 1262, 1292, 4.5, 0.25);
  addStorefrontStrip(furniture, storefronts, 1, JEFFERSON + 12.84, 1262, 1292, 4.5, 0.8);

  // Signature Neon Marquees on Jefferson Street (r = 1008 ± 11.2, strictly outside road!)
  addProjectingMarquee(furniture, marquees, 1, JEFFERSON - 11.2, 7.2, 948, 2.2, 0.9, JEFFERSON - 13.0);  // MUSIC CITY LIVE
  addProjectingMarquee(furniture, marquees, 6, JEFFERSON + 11.2, 8.2, 968, 1.3, 4.6, JEFFERSON + 13.0);  // CUMBERLAND SOUND
  addProjectingMarquee(furniture, marquees, 5, JEFFERSON - 11.2, 8.4, 1038, 1.3, 4.6, JEFFERSON - 13.0); // W CLUB 717
  addProjectingMarquee(furniture, marquees, 2, JEFFERSON - 11.2, 7.2, 1114, 2.2, 0.9, JEFFERSON - 13.0); // NASHVILLE NIGHTS

  // =========================================================================
  // Assemble the 5 Batched Meshes
  // =========================================================================
  // Draw Call 1: Static Street Furniture
  const furnitureGeo = furniture.build();
  const furnitureMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.28,
  });
  const furnitureMesh = new THREE.Mesh(furnitureGeo, furnitureMat);
  furnitureMesh.castShadow = false;
  furnitureMesh.receiveShadow = false;
  group.add(furnitureMesh);

  // Draw Call 2: Emissive Streetlamp Globes
  const globesGeo = globes.build();
  const globesMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0xfff2d6,
    emissive: new THREE.Color(0xffa634),
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.05,
  });
  const globesMesh = new THREE.Mesh(globesGeo, globesMat);
  group.add(globesMesh);

  // Draw Call 3: Animated Red / Amber / Green Traffic Signal Lenses
  const signalGeo = new THREE.BufferGeometry();
  signalGeo.setAttribute('position', new THREE.Float32BufferAttribute(signalLenses.pos, 3));
  signalGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(signalLenses.meta, 3));
  const signalUniforms = {
    uTime: { value: 0 },
    uLamps: { value: 0 },
  };
  const signalMat = new THREE.ShaderMaterial({
    uniforms: signalUniforms,
    vertexShader: SIGNAL_VERTEX,
    fragmentShader: SIGNAL_FRAGMENT,
  });
  const signalMesh = new THREE.Mesh(signalGeo, signalMat);
  group.add(signalMesh);

  // Draw Call 4: Broadway & Jefferson Neon Marquee Signs Atlas
  const neonTex = paintNeonAtlas(light);
  const marqueeGeo = buildQuadGeometry(marquees);
  const marqueeMat = new THREE.MeshStandardMaterial({
    map: neonTex,
    emissiveMap: neonTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.65,
    roughness: 0.35,
    metalness: 0.2,
  });
  const marqueeMesh = new THREE.Mesh(marqueeGeo, marqueeMat);
  group.add(marqueeMesh);

  // Draw Call 5: Lit Ground-Floor Storefronts
  const { map: shopTex, emissiveMap: shopEmissiveTex } = paintStorefrontTextures(light);
  const storefrontGeo = buildQuadGeometry(storefronts);
  const storefrontMat = new THREE.MeshStandardMaterial({
    map: shopTex,
    emissiveMap: shopEmissiveTex,
    emissive: new THREE.Color(0xffe2b0),
    emissiveIntensity: 0.25,
    roughness: 0.74,
    metalness: 0.08,
  });
  const storefrontMesh = new THREE.Mesh(storefrontGeo, storefrontMat);
  group.add(storefrontMesh);

  // Pre-allocated colors for zero-allocation update()
  const dayGlobeColor = new THREE.Color(0xffdfa8);
  const nightGlobeColor = new THREE.Color(0xff9c2a);

  const update = (time: number, lamps: number) => {
    const glow = Math.min(1, Math.max(0, lamps));
    // Animate traffic lights
    signalUniforms.uTime.value = time;
    signalUniforms.uLamps.value = glow;

    // Warm sodium/amber streetlamp globes ramp smoothly with dusk/night
    globesMat.emissive.copy(dayGlobeColor).lerp(nightGlobeColor, glow);
    globesMat.emissiveIntensity = 0.28 + glow * 2.95;

    // Broadway neon marquees glow brightly at night with a subtle organic neon shimmer
    const shimmer = 1 + 0.04 * Math.sin(time * 4.7) + 0.022 * Math.sin(time * 13.1);
    marqueeMat.emissiveIntensity = (0.6 + glow * 1.55) * shimmer;

    // Warm lit ground-floor storefronts brighten smoothly at sunset/night
    storefrontMat.emissiveIntensity = 0.22 + glow * 1.68;
  };

  const dispose = () => {
    furnitureGeo.dispose();
    furnitureMat.dispose();
    globesGeo.dispose();
    globesMat.dispose();
    signalGeo.dispose();
    signalMat.dispose();
    marqueeGeo.dispose();
    marqueeMat.dispose();
    const neonCanvas = neonTex.image as HTMLCanvasElement | undefined;
    neonTex.dispose();
    if (neonCanvas) releaseCanvas(neonCanvas);
    storefrontGeo.dispose();
    storefrontMat.dispose();
    const shopCanvas = shopTex.image as HTMLCanvasElement | undefined;
    shopTex.dispose();
    if (shopCanvas) releaseCanvas(shopCanvas);
    const shopEmCanvas = shopEmissiveTex.image as HTMLCanvasElement | undefined;
    shopEmissiveTex.dispose();
    if (shopEmCanvas) releaseCanvas(shopEmCanvas);
  };

  return { group, update, dispose };
}
