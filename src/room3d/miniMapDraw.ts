/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Drawing the Nashville mini map / GPS screen on a 2D canvas. Shared by the
 * HUD mini map and the centre screen in each car's interior, so both show
 * the same streets, river, bridges, route and cars. City coordinates
 * ([right, out]) in; heading-up like a newer car's nav screen.
 */

import { CITY_BLOCK, CITY_BRIDGES, CITY_CONNECTORS, CITY_GRID_O, CITY_GRID_R, CITY_REGIONS, toCity } from './cityDrive';
import { CITY_PLACES } from './city/places';
import { RIVER_LINE, type Spot } from './city/river';
import type { NavRoute } from './cityNav';

export interface MiniMapCar {
  name: string;
  x: number;
  z: number;
  y: number;
}

export interface MiniMapView {
  /** Player vehicle state position */
  x: number;
  z: number;
  y: number;
  yaw: number;
  route: NavRoute | null;
  cars: MiniMapCar[];
  night: boolean;
  /** Metres from centre to edge; smaller is more zoomed in */
  span?: number;
  /** Place names on the landmarks (expanded map / GPS screen) */
  labels?: boolean;
}

const CAR_COLORS: Record<string, string> = {
  'Lifted Dually': '#a3b18a',
  'Maybach Two-Tone': '#e8b07d',
  'Turquoise Supercar': '#22d3ee',
};

export function drawMiniMap(ctx: CanvasRenderingContext2D, w: number, h: number, view: MiniMapView) {
  const night = view.night;
  ctx.fillStyle = night ? '#0b1220' : '#dfe8d8';
  ctx.fillRect(0, 0, w, h);

  if (view.y > -10) {
    drawGrounds(ctx, w, h, view);
    return;
  }

  const centre = toCity(view.x, view.z);
  const span = view.span ?? 420;
  const scale = Math.min(w, h) / 2 / span;
  // Heading up: forward in city coords is (-sin yaw, cos yaw)
  const fwd: Spot = [-Math.sin(view.yaw), Math.cos(view.yaw)];
  const headingAngle = Math.atan2(fwd[1], fwd[0]); // in (right, out) space
  const project = (p: Spot): [number, number] => {
    const dr = p[0] - centre[0];
    const d0 = p[1] - centre[1];
    // Rotate so heading points up; north (+out) starts up
    const along = dr * fwd[0] + d0 * fwd[1];
    const side = dr * fwd[1] - d0 * fwd[0];
    return [w / 2 + side * scale, h / 2 - along * scale];
  };
  const line = (pts: Spot[], style: string, width: number) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => {
      const [px, py] = project(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };

  // Land blocks
  ctx.fillStyle = night ? '#131e30' : '#e9efdf';
  for (const g of CITY_REGIONS) {
    const corners: Spot[] = [
      [g.r0, g.o0],
      [g.r1, g.o0],
      [g.r1, g.o1],
      [g.r0, g.o1],
    ];
    ctx.beginPath();
    corners.forEach((p, i) => {
      const [px, py] = project(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  }

  // The Cumberland
  line(RIVER_LINE, night ? '#164e63' : '#7dd3fc', Math.max(6, 130 * scale));

  // Street grid
  const street = night ? '#3b4a63' : '#ffffff';
  const streetEdge = night ? '#2a3850' : '#cbd5c0';
  const rMin = centre[0] - span * 1.6;
  const rMax = centre[0] + span * 1.6;
  const oMin = centre[1] - span * 1.6;
  const oMax = centre[1] + span * 1.6;
  for (let r = CITY_GRID_R + Math.floor((rMin - CITY_GRID_R) / CITY_BLOCK) * CITY_BLOCK; r <= rMax; r += CITY_BLOCK) {
    line([[r, oMin], [r, oMax]], streetEdge, Math.max(2, 17 * scale));
    line([[r, oMin], [r, oMax]], street, Math.max(1.2, 13 * scale));
  }
  for (let o = CITY_GRID_O + Math.floor((oMin - CITY_GRID_O) / CITY_BLOCK) * CITY_BLOCK; o <= oMax; o += CITY_BLOCK) {
    line([[rMin, o], [rMax, o]], streetEdge, Math.max(2, 17 * scale));
    line([[rMin, o], [rMax, o]], street, Math.max(1.2, 13 * scale));
  }
  // Bridges and connectors over the top
  for (const seg of [...CITY_CONNECTORS, ...CITY_BRIDGES]) {
    line([seg.a, seg.b], streetEdge, Math.max(2, seg.half * 2 * scale));
    line([seg.a, seg.b], night ? '#54678a' : '#f8fafc', Math.max(1.2, (seg.half * 2 - 3) * scale));
  }
  // Broadway and Jefferson, named like a real nav
  line([[-6, 196], [-6, 700]], night ? '#7c5a2e' : '#fbbf24', Math.max(1.6, 9 * scale));
  line([[1008, 526], [1008, 1500]], night ? '#7c5a2e' : '#fbbf24', Math.max(1.6, 9 * scale));

  // Landmarks
  ctx.textAlign = 'center';
  for (const place of CITY_PLACES) {
    if (place.id === 'downtown') continue;
    const at: Spot = [place.to[0], place.to[2]];
    const [px, py] = project(at);
    if (px < -30 || px > w + 30 || py < -30 || py > h + 30) continue;
    ctx.fillStyle = night ? '#f4d482' : '#92600a';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
    if (view.labels) {
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillStyle = night ? 'rgba(255,255,255,0.92)' : 'rgba(20,35,25,0.9)';
      ctx.fillText(place.name, px, py - 7);
    }
  }
  // Home: the garage elevator mouth
  const [hx, hy] = project([9.28, 24]);
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.arc(hx, hy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? '#06281f' : '#ffffff';
  ctx.font = '900 8px system-ui, sans-serif';
  ctx.fillText('H', hx, hy + 3);

  // Route
  if (view.route && view.route.points.length > 1) {
    line(view.route.points, '#0e7490', 7);
    line(view.route.points, '#22d3ee', 4);
    const dest = view.route.destination.at;
    const [dx, dy] = project(dest);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(dx, dy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // The other cars, so a parked one is never "missing"
  for (const car of view.cars) {
    if (car.y > -10) continue;
    const [px, py] = project(toCity(car.x, car.z));
    if (Math.hypot(px - w / 2, py - h / 2) < 9) continue;
    ctx.fillStyle = CAR_COLORS[car.name] ?? '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawPlayerArrow(ctx, w / 2, h / 2);
  drawNorth(ctx, w, headingAngle, night);
}

function drawPlayerArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0c3a3d';
  ctx.strokeStyle = '#f4d482';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7.5, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7.5, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawNorth(ctx: CanvasRenderingContext2D, w: number, headingAngle: number, night: boolean) {
  // North is +out; with heading up, north sits at angle (heading - 90°) from up
  const a = headingAngle - Math.PI / 2;
  const cx = w - 20;
  const cy = 20;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = night ? 'rgba(10,18,32,0.72)' : 'rgba(255,255,255,0.82)';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(a);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(4, 2);
  ctx.lineTo(-4, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#ffffff' : '#14332a';
  ctx.font = '900 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, 11);
  ctx.restore();
}

/** Up at the house: grounds, garage, platform and bays, north-up */
function drawGrounds(ctx: CanvasRenderingContext2D, w: number, h: number, view: MiniMapView) {
  const night = view.night;
  // State coords: x east-ish, z out front. Fit the grounds.
  const x0 = -13.5;
  const x1 = 8;
  const z0 = -4.5;
  const z1 = 13.5;
  const scale = Math.min(w / (x1 - x0), h / (z1 - z0));
  const ox = (w - (x1 - x0) * scale) / 2;
  const oy = (h - (z1 - z0) * scale) / 2;
  const px = (x: number) => ox + (x - x0) * scale;
  const py = (z: number) => oy + (z1 - z) * scale;
  const rect = (ax: number, az: number, bx: number, bz: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.fillRect(px(ax), py(bz), (bx - ax) * scale, (bz - az) * scale);
  };
  rect(x0, z0, x1, z1, night ? '#12241c' : '#b7d3a8'); // lawn
  rect(-12.4, 7.4, 7.1, 12.7, night ? '#2a3138' : '#9aa0a3'); // forecourt
  rect(-6.95, -3.75, 6.3, 7.95, night ? '#3a2f28' : '#d8c3a5'); // house
  rect(-11.8, -0.5, -6.76, 7.21, night ? '#24313d' : '#c7d2dc'); // garage
  // Elevator platform
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(px(-11.18), py(6.25), 3.8 * scale, 5.8 * scale);
  ctx.fillStyle = night ? '#ffffff' : '#0c3a3d';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ELEVATOR', px(-9.28), py(3.35));
  ctx.fillText('HOUSE', px(0), py(2));
  // Bays
  ctx.strokeStyle = night ? 'rgba(244,212,130,0.8)' : 'rgba(146,96,10,0.8)';
  ctx.lineWidth = 1.6;
  for (const bay of [
    [-10.65, 11.1],
    [-6.12, 10.32],
    [0.6, 10.75],
  ]) {
    ctx.strokeRect(px(bay[0] - 0.95), py(bay[1] + 1.8), 1.9 * scale, 3.6 * scale);
  }
  for (const car of view.cars) {
    if (car.y < -10) continue;
    ctx.fillStyle = CAR_COLORS[car.name] ?? '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.z), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Player arrow, rotated to heading (north-up map: forward is (sin, cos) in x,z)
  ctx.save();
  ctx.translate(px(view.x), py(view.z));
  ctx.rotate(view.yaw);
  ctx.fillStyle = '#0c3a3d';
  ctx.strokeStyle = '#f4d482';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(7.5, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7.5, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawNorth(ctx, w, Math.PI / 2, night);
}
