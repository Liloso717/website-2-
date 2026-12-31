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

import { CITY_BLOCK, CITY_BRIDGES, CITY_CONNECTORS, CITY_GRID_O, CITY_GRID_R, CITY_REGIONS, CITY_SUPERBLOCKS, toCity } from './cityDrive';
import { CITY_PLACES } from './city/places';
import { HIGHWAY_RAMPS, HIGHWAY_ROUTES } from './city/highwayData';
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
  'Maybach Two-Tone': '#e8b07d',
  'Turquoise Supercar': '#22d3ee',
};

type Project = (p: Spot) => [number, number];
type Line = (pts: Spot[], style: string, width: number) => void;

const polylineLength = (pts: [number, number, number][]) => {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
};

const pointAtFraction = (pts: [number, number, number][], frac: number): Spot => {
  const target = polylineLength(pts) * frac;
  let run = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (run + seg >= target && seg > 0) {
      const t = (target - run) / seg;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    run += seg;
  }
  const last = pts[pts.length - 1];
  return [last[0], last[1]];
};

/**
 * The interstates over the street grid: blue casing + fill, thicker than any
 * street, ramps thinner. Drawn before the route line on both maps so the
 * cyan GPS line stays readable where it runs along the deck.
 */
function drawHighwayLines(line: Line, scale: number, ui: number, night: boolean) {
  const casing = night ? '#0a1f44' : '#1e3a8a';
  const fill = night ? '#2563eb' : '#3b82f6';
  for (const ramp of HIGHWAY_RAMPS) {
    const pts = ramp.points.map((p) => [p[0], p[1]] as Spot);
    const width = Math.max(1.8 * ui, ramp.half * 2 * scale);
    line(pts, casing, width + 1.6 * ui);
    line(pts, fill, width);
  }
  for (const route of HIGHWAY_ROUTES) {
    const pts = route.points.map((p) => [p[0], p[1]] as Spot);
    const width = Math.max(3.4 * ui, route.half * 2 * scale);
    line(pts, casing, width + 2.2 * ui);
    line(pts, fill, width);
    // Centre dashes once zoomed in enough for them to read as lanes
    if (scale > 0.02) line(pts, night ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.75)', Math.max(0.8 * ui, 1.1 * scale));
  }
}

/** Interstate shields along each route, and a dot (plus label) at every exit */
function drawHighwayShields(
  ctx: CanvasRenderingContext2D,
  project: Project,
  w: number,
  h: number,
  ui: number,
  opts?: { exitLabel?: (text: string, px: number, py: number) => void }
) {
  const placed: [number, number][] = [];
  const clear = (px: number, py: number, minDist: number) =>
    px >= -20 && px <= w + 20 && py >= -20 && py <= h + 20 &&
    placed.every(([x, y]) => Math.hypot(x - px, y - py) >= minDist);
  for (const route of HIGHWAY_ROUTES) {
    const count = Math.max(1, Math.min(5, Math.round(polylineLength(route.points) / 650)));
    for (let i = 0; i < count; i += 1) {
      const at = pointAtFraction(route.points, (i + 0.5) / count);
      const [px, py] = project(at);
      if (!clear(px, py, 78 * ui)) continue;
      placed.push([px, py]);
      const shield = route.shields[i % route.shields.length] ?? route.label;
      const sw = Math.max(30 * ui, shield.length * 7.4 * ui);
      const sh = 19 * ui;
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6 * ui;
      ctx.beginPath();
      ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 4 * ui);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-sw / 2, -sh / 2, sw, 5.5 * ui, [4 * ui, 4 * ui, 0, 0]);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${10.5 * ui}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shield, 0, 2.6 * ui);
      ctx.restore();
    }
  }
  for (const ramp of HIGHWAY_RAMPS) {
    // The exit itself is the ramp's high end, up on the deck
    const ends = [ramp.points[0], ramp.points[ramp.points.length - 1]];
    const top = ends[0][2] >= ends[1][2] ? ends[0] : ends[1];
    const [px, py] = project([top[0], top[1]]);
    if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4 * ui;
    ctx.beginPath();
    ctx.arc(px, py, 3.4 * ui, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (opts?.exitLabel && ramp.exit != null && String(ramp.exit) !== '') {
      opts.exitLabel(`Exit ${String(ramp.exit).replace(/^Exit /i, '')} · ${ramp.name}`, px, py - 10 * ui);
    }
  }
}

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
  // Mask out interior grid lines inside stadium/campus superblocks
  ctx.fillStyle = night ? '#162823' : '#cde0c2';
  for (const b of CITY_SUPERBLOCKS) {
    const corners: Spot[] = [[b.r0, b.o0], [b.r1, b.o0], [b.r1, b.o1], [b.r0, b.o1]];
    ctx.beginPath();
    corners.forEach((p, i) => {
      const [px, py] = project(p);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
  }
  // Bridges and connectors over the top
  for (const seg of [...CITY_CONNECTORS, ...CITY_BRIDGES]) {
    line([seg.a, seg.b], streetEdge, Math.max(2, seg.half * 2 * scale));
    line([seg.a, seg.b], night ? '#54678a' : '#f8fafc', Math.max(1.2, (seg.half * 2 - 3) * scale));
  }
  // Broadway and Jefferson, named like a real nav
  line([[-6, 196], [-6, 700]], night ? '#7c5a2e' : '#fbbf24', Math.max(1.6, 9 * scale));
  line([[1008, 526], [1008, 1500]], night ? '#7c5a2e' : '#fbbf24', Math.max(1.6, 9 * scale));
  drawHighwayLines(line, scale, 1, night);
  drawHighwayShields(ctx, project, w, h, 1);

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

  // Route: the line ends at the street by the place; the pin marks the
  // place itself, joined by a dashed walk-the-last-bit connector
  if (view.route && view.route.points.length > 1) {
    line(view.route.points, '#0e7490', 7);
    line(view.route.points, '#22d3ee', 4);
    const dest = view.route.destination.pin ?? view.route.destination.at;
    const end = view.route.points[view.route.points.length - 1];
    if (Math.hypot(dest[0] - end[0], dest[1] - end[1]) > 25) {
      const [ex, ey] = project(end);
      const [px2, py2] = project(dest);
      ctx.strokeStyle = 'rgba(239,68,68,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(px2, py2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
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

function drawPlayerArrow(ctx: CanvasRenderingContext2D, cx: number, cy: number, size = 1, rotate = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotate);
  ctx.scale(size, size);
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

function drawNorth(ctx: CanvasRenderingContext2D, w: number, headingAngle: number, night: boolean, at?: [number, number], size = 1) {
  // North is +out; with heading up, north sits at angle (heading - 90°) from up
  const a = headingAngle - Math.PI / 2;
  const cx = at ? at[0] : w - 20;
  const cy = at ? at[1] : 20;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size, size);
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
  const z0 = -7.2; // includes the blank room annex behind the showroom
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
  rect(0.83, -6.67, 5.97, -3.76, night ? '#3a2f28' : '#d8c3a5'); // blank room annex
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
    [-5.9, 10.82],
    [-2.2, 10.82],
  ]) {
    ctx.strokeRect(px(bay[0] - 1.8), py(bay[1] + 0.95), 3.6 * scale, 1.9 * scale);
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

/* ------------------------------------------------------------------ */
/* Free-roam map: north-up, pan/pinch, tap anywhere to drop a pin.     */
/* Same city coordinates ([right, out]); north (+out) is always up     */
/* and east (+right) is always right, so a tap converts straight back  */
/* to a city spot with freeRoamUnproject.                              */
/* ------------------------------------------------------------------ */

export interface FreeRoamView {
  /** City coordinates at the centre of the map */
  centre: Spot;
  /** Metres from the centre to the top/bottom edge; smaller is more zoomed in */
  span: number;
}

export interface FreeRoamMapView extends FreeRoamView {
  /** Player vehicle state position (same shape the mini map takes) */
  player: { x: number; z: number; y: number; yaw: number };
  route: NavRoute | null;
  cars: MiniMapCar[];
  /** Dropped pin, in city coordinates, or null */
  waypoint?: Spot | null;
  night: boolean;
  /** Place names on the landmarks (default on for the free-roam map) */
  labels?: boolean;
}

/**
 * Everything drivable, plus the BNA airfield pad east of the terminal drive
 * (buildAirportAirfield: pad r 1000..1430, o -660..120, runways at r 1180 and
 * 1320) so the whole airport is on the opening map, not just its roads.
 * Computed from the street regions, connectors, bridges and landmark places.
 */
export const FREE_ROAM_BOUNDS = (() => {
  let r0 = Infinity;
  let r1 = -Infinity;
  let o0 = Infinity;
  let o1 = -Infinity;
  const eat = (r: number, o: number) => {
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
    o0 = Math.min(o0, o);
    o1 = Math.max(o1, o);
  };
  for (const g of CITY_REGIONS) {
    eat(g.r0, g.o0);
    eat(g.r1, g.o1);
  }
  for (const seg of [...CITY_CONNECTORS, ...CITY_BRIDGES]) {
    eat(seg.a[0], seg.a[1]);
    eat(seg.b[0], seg.b[1]);
  }
  for (const place of CITY_PLACES) eat(place.to[0], place.to[2]);
  for (const route of HIGHWAY_ROUTES) for (const p of route.points) eat(p[0], p[1]);
  for (const ramp of HIGHWAY_RAMPS) for (const p of ramp.points) eat(p[0], p[1]);
  eat(9.28, 24); // house / garage elevator tunnel mouth
  eat(1000, -660); // BNA airfield pad corners
  eat(1430, 120);
  return { r0, r1, o0, o1 };
})();

/** The opening view: all of drivable Nashville, for a typical phone portrait */
export const FREE_ROAM_HOME: FreeRoamView = {
  centre: [(FREE_ROAM_BOUNDS.r0 + FREE_ROAM_BOUNDS.r1) / 2, (FREE_ROAM_BOUNDS.o0 + FREE_ROAM_BOUNDS.o1) / 2],
  span: Math.max(FREE_ROAM_BOUNDS.o1 - FREE_ROAM_BOUNDS.o0, FREE_ROAM_BOUNDS.r1 - FREE_ROAM_BOUNDS.r0) / 2 + 60,
};

/** FREE_ROAM_HOME fitted to a canvas of w×h (same units the draw call gets), so nothing is cropped */
export function freeRoamFit(w: number, h: number): FreeRoamView {
  const halfR = (FREE_ROAM_BOUNDS.r1 - FREE_ROAM_BOUNDS.r0) / 2;
  const halfO = (FREE_ROAM_BOUNDS.o1 - FREE_ROAM_BOUNDS.o0) / 2;
  const aspect = h > 0 ? w / h : 1;
  return {
    centre: [...FREE_ROAM_HOME.centre] as Spot,
    // span is centre-to-top-edge; sideways reach is span × aspect
    span: Math.max(halfO, halfR / Math.max(0.2, aspect)) * 1.04,
  };
}

/** City spot -> canvas pixels for a north-up free-roam view */
export function freeRoamProject(view: FreeRoamView, w: number, h: number, p: Spot): [number, number] {
  const scale = h / 2 / view.span;
  return [w / 2 + (p[0] - view.centre[0]) * scale, h / 2 - (p[1] - view.centre[1]) * scale];
}

/** Canvas pixels -> city spot; this is how a tap becomes a waypoint */
export function freeRoamUnproject(view: FreeRoamView, w: number, h: number, px: number, py: number): Spot {
  const scale = h / 2 / view.span;
  return [view.centre[0] + (px - w / 2) / scale, view.centre[1] - (py - h / 2) / scale];
}

/** Label priority when names would collide (downtown is dense; the far-apart names win first) */
const LABEL_PRIORITY = [
  'bna', 'tennessee-state', 'fisk', 'locker-room', 'jefferson', 'bicentennial-mall', 'sounds',
  'old-stadium', 'new-stadium', 'capitol', 'campus', 'music-city-loop',
  'east-bank', 'interstate-loop', 'broadway', 'amphitheater', 'bridge', 'courthouse', 'batman',
  'arena', 'fifth', 'library', 'church', 'bus-station', 'wego-star',
  'centennial-park', 'nashville-yards', 'the-gulch', 'war-memorial', 'farmers-market', 'music-city-center', 'symphony', 'municipal-auditorium',
];

/** Big soft area names, only while zoomed out far enough to read them as areas */
const AREA_LABELS: { name: string; at: Spot }[] = [
  { name: 'DOWNTOWN', at: [190, 500] },
  { name: 'THE GULCH', at: [-150, 820] },
  { name: 'EAST BANK', at: [470, -60] },
  { name: 'GERMANTOWN', at: [360, 860] },
  { name: 'NORTH NASHVILLE', at: [1080, 1240] },
];

export function drawFreeRoamMap(ctx: CanvasRenderingContext2D, w: number, h: number, view: FreeRoamMapView) {
  const night = view.night;
  const span = view.span;
  const scale = h / 2 / span; // canvas px per metre
  // UI sizes in canvas px, so text/pins stay phone-sized at any backing-store
  // resolution (the component draws at up to 2× the CSS size)
  const ui = Math.max(0.85, Math.min(2.4, Math.min(w, h) / 350));
  const project = (p: Spot): [number, number] => freeRoamProject(view, w, h, p);
  const onScreen = (px: number, py: number, pad = 40 * ui) =>
    px >= -pad && px <= w + pad && py >= -pad && py <= h + pad;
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
  const rect = (r0: number, o0: number, r1: number, o1: number, fill: string) => {
    const [x0, y1] = project([r0, o0]);
    const [x1, y0] = project([r1, o1]);
    ctx.fillStyle = fill;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
  const ellipse = (at: Spot, rx: number, ry: number, fill: string) => {
    const [px, py] = project(at);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(px, py, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.fillStyle = night ? '#0b1220' : '#dfe8d8';
  ctx.fillRect(0, 0, w, h);

  // Visible city-coord window, for culling the street grid
  const halfR = span * (w / h);
  const vis = {
    r0: view.centre[0] - halfR,
    r1: view.centre[0] + halfR,
    o0: view.centre[1] - span,
    o1: view.centre[1] + span,
  };

  // Land blocks (the drivable regions), then the green bits a map should show
  for (const g of CITY_REGIONS) {
    rect(g.r0, g.o0, g.r1, g.o1, night ? '#131e30' : '#e9efdf');
    const [x0, y1] = project([g.r0, g.o0]);
    const [x1, y0] = project([g.r1, g.o1]);
    ctx.strokeStyle = night ? 'rgba(120,150,200,0.16)' : 'rgba(90,120,80,0.22)';
    ctx.lineWidth = 1 * ui;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
  const green = night ? '#17301f' : '#b7d3a8';
  rect(1000, -660, 1430, 120, green); // BNA airfield pad
  rect(674, 686, 726, 914, green); // Bicentennial Mall lawn
  rect(416, 636, 508, 728, green); // First Horizon Park pitch
  ellipse([312, -22], 102, 71, night ? '#1c2f52' : '#c7d2dc'); // Titans' old stadium
  ellipse([306, -282], 108, 82, night ? '#24365c' : '#d3dde6'); // Titans' new stadium
  // BNA apron + runways (buildAirportAirfield geometry)
  rect(1040, -395, 1150, -115, night ? '#2a3138' : '#c9c9c2');
  for (const r of [1180, 1320]) {
    rect(r - 22.5, -620, r + 22.5, 80, night ? '#23282e' : '#8f969c');
    line([[r, -600], [r, 60]], night ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.8)', Math.max(1, 1.6 * ui));
  }

  // Street grid, clipped to the regions. At whole-city zoom only every fourth
  // street draws, so the map stays cheap and readable; zooming in fills it in.
  const stepBlocks = span > 620 ? 4 : span > 300 ? 2 : 1;
  const step = CITY_BLOCK * stepBlocks;
  const street = night ? '#3b4a63' : '#ffffff';
  const streetEdge = night ? '#2a3850' : '#cbd5c0';
  const gridWidth = stepBlocks === 1 ? Math.max(1.2 * ui, 13 * scale) : Math.max(1 * ui, 2.4 * ui);
  for (const g of CITY_REGIONS) {
    const oLo = Math.max(g.o0, vis.o0);
    const oHi = Math.min(g.o1, vis.o1);
    const rLo = Math.max(g.r0, vis.r0);
    const rHi = Math.min(g.r1, vis.r1);
    if (oLo > oHi || rLo > rHi) continue;
    for (
      let r = CITY_GRID_R + Math.ceil((Math.max(g.r0, vis.r0) - CITY_GRID_R) / step) * step;
      r <= Math.min(g.r1, vis.r1);
      r += step
    ) {
      line([[r, oLo], [r, oHi]], streetEdge, gridWidth + 1.4 * ui);
      line([[r, oLo], [r, oHi]], street, gridWidth);
    }
    for (
      let o = CITY_GRID_O + Math.ceil((Math.max(g.o0, vis.o0) - CITY_GRID_O) / step) * step;
      o <= Math.min(g.o1, vis.o1);
      o += step
    ) {
      line([[rLo, o], [rHi, o]], streetEdge, gridWidth + 1.4 * ui);
      line([[rLo, o], [rHi, o]], street, gridWidth);
    }
  }

  // Mask interior grid lines inside superblocks (stadiums, Capitol, campuses)
  const campusGreen = night ? '#17301f' : '#c5dbb8';
  for (const b of CITY_SUPERBLOCKS) {
    rect(b.r0, b.o0, b.r1, b.o1, campusGreen);
  }
  rect(674, 686, 726, 908, green); // Bicentennial Mall lawn
  rect(416, 636, 508, 728, green); // First Horizon Park pitch
  rect(-548, 382, -372, 592, green); // Centennial Park
  ellipse([-395, 502], 16, 30, night ? '#164e63' : '#7dd3fc'); // Lake Watauga
  rect(-503, 486, -433, 518, night ? '#8a8272' : '#e9e2d0'); // The Parthenon
  rect(-280, 456, -140, 596, night ? '#1c2f3a' : '#d8e2da'); // Nashville Yards plaza
  rect(545, 531, 613, 599, night ? '#3a3f36' : '#ddd6c2'); // War Memorial by the Capitol
  rect(-100, 381, -56, 437, night ? '#3a3f36' : '#ddd6c2'); // Schermerhorn Symphony Center
  rect(-241, 545, -161, 655, night ? '#24402e' : '#a8c8a0'); // Music City Center green roof
  ellipse([345, 409], 30, 30, night ? '#3a3f4a' : '#d8d2c2'); // Municipal Auditorium drum
  rect(545, 765, 613, 833, night ? '#24402e' : '#b7d3a8'); // Farmers' Market sheds
  rect(1249, 1176, 1312, 1212, night ? '#2a2f36' : '#c9c9c2'); // The Locker Room lot on Buchanan
  rect(1278, 1178, 1304, 1210, night ? '#3a2430' : '#8a6a72'); // the club building
  ellipse([312, -22], 102, 71, night ? '#1c2f52' : '#c7d2dc'); // Titans' old stadium
  ellipse([306, -304], 108, 82, night ? '#24365c' : '#d3dde6'); // Titans' new stadium

  // The Cumberland over the grid (streets don't run through the water)…
  line(RIVER_LINE, night ? '#164e63' : '#7dd3fc', Math.max(5 * ui, 130 * scale));
  // …then bridges and connectors over the river (airport roads included)
  for (const seg of [...CITY_CONNECTORS, ...CITY_BRIDGES]) {
    const width = Math.max(1.6 * ui, seg.half * 2 * scale);
    line([seg.a, seg.b], streetEdge, width + 1.2 * ui);
    line([seg.a, seg.b], night ? '#54678a' : '#f8fafc', width);
  }
  // Broadway and Jefferson, named like a real nav
  line([[-6, 196], [-6, 700]], night ? '#7c5a2e' : '#fbbf24', Math.max(1.8 * ui, 9 * scale));
  line([[1008, 526], [1008, 1500]], night ? '#7c5a2e' : '#fbbf24', Math.max(1.8 * ui, 9 * scale));
  drawHighwayLines(line, scale, ui, night);

  // Labels, decluttered: a name that would sit on an earlier (more important)
  // name is skipped at this zoom and comes back as Mike zooms in.
  const placed: { x: number; y: number; halfW: number; halfH: number }[] = [];
  const label = (
    text: string,
    px: number,
    py: number,
    font: string,
    fill: string,
    opts?: { rotate?: number; force?: boolean; backdrop?: boolean }
  ): boolean => {
    ctx.font = font;
    const halfW = ctx.measureText(text).width / 2 + 3 * ui;
    const halfH = 8 * ui;
    if (!opts?.force && placed.some((b) => Math.abs(b.x - px) < b.halfW + halfW && Math.abs(b.y - py) < b.halfH + halfH)) {
      return false;
    }
    // Backdrop (area) names don't reserve space: place labels draw over them
    // with their halo, the way a real map layers a neighbourhood name
    if (!opts?.backdrop) {
      placed.push({ x: px, y: py, halfW: opts?.rotate ? halfH : halfW, halfH: opts?.rotate ? halfW : halfH });
    }
    ctx.save();
    ctx.translate(px, py);
    if (opts?.rotate) ctx.rotate(opts.rotate);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = night ? 'rgba(8,14,26,0.85)' : 'rgba(240,246,235,0.9)';
    ctx.lineWidth = 3 * ui;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return true;
  };

  if (view.labels !== false) {
    if (span > 480) {
      for (const area of AREA_LABELS) {
        const [px, py] = project(area.at);
        if (!onScreen(px, py, 90 * ui)) continue;
        label(area.name, px, py, `800 ${13 * ui}px system-ui, sans-serif`, night ? 'rgba(190,210,240,0.55)' : 'rgba(60,85,60,0.5)', { backdrop: true });
      }
    }
    const byId = new Map(CITY_PLACES.map((p) => [p.id, p]));
    const ordered = [
      ...LABEL_PRIORITY.map((id) => byId.get(id)).filter((p) => p !== undefined),
      ...CITY_PLACES.filter((p) => p.id !== 'downtown' && !LABEL_PRIORITY.includes(p.id)),
    ];
    for (const place of ordered) {
      const at: Spot = [place.to[0], place.to[2]];
      const [px, py] = project(at);
      if (!onScreen(px, py)) continue;
      ctx.fillStyle = night ? '#f4d482' : '#92600a';
      ctx.strokeStyle = night ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.2 * ui;
      ctx.beginPath();
      ctx.arc(px, py, 3.2 * ui, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Above the dot, or below it when a neighbour's name is already there
      // (First Horizon Park and Bicentennial Mall sit side by side)
      const font = `700 ${11 * ui}px system-ui, sans-serif`;
      const fill = night ? 'rgba(255,255,255,0.94)' : 'rgba(20,35,25,0.92)';
      if (!label(place.name, px, py - 11 * ui, font, fill)) {
        label(place.name, px, py + 13 * ui, font, fill);
      }
    }
    // Street names along the two avenues Mike drives most
    const streetFont = `800 ${10.5 * ui}px system-ui, sans-serif`;
    const streetFill = night ? '#f4d482' : '#92600a';
    const [bx, by] = project([-6, 430]);
    if (onScreen(bx, by, 70 * ui)) label('Broadway', bx - 10 * ui, by, streetFont, streetFill, { rotate: -Math.PI / 2 });
    const [jx, jy] = project([1008, 1180]);
    if (onScreen(jx, jy, 70 * ui)) label('Jefferson St', jx + 11 * ui, jy, streetFont, streetFill, { rotate: -Math.PI / 2 });
    const [ux, uy] = project([1242, 1110]);
    if (onScreen(ux, uy, 70 * ui)) label('Buchanan St', ux + 11 * ui, uy, streetFont, streetFill, { rotate: -Math.PI / 2 });
    const [mx, my] = project([845, -142]);
    if (onScreen(mx, my, 80 * ui)) {
      // Murfreesboro Pike runs down-right toward the airport
      label('Murfreesboro Pike', mx, my - 10 * ui, streetFont, streetFill, { rotate: Math.atan2(77, 106) });
    }
  }

  // Shields + exit dots over the place labels; exit names once zoomed in
  drawHighwayShields(ctx, project, w, h, ui, {
    exitLabel:
      view.labels !== false && span < 900
        ? (text, px, py) =>
            label(text, px, py, `800 ${10.5 * ui}px system-ui, sans-serif`, night ? '#86efac' : '#166534')
        : undefined,
  });

  // Home: the garage elevator mouth / tunnel
  const [hx, hy] = project([9.28, 24]);
  if (onScreen(hx, hy)) {
    ctx.fillStyle = '#2dd4bf';
    ctx.strokeStyle = night ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.6 * ui;
    ctx.beginPath();
    ctx.arc(hx, hy, 9 * ui, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = night ? '#06281f' : '#ffffff';
    ctx.font = `900 ${10 * ui}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', hx, hy + 0.5 * ui);
    if (view.labels !== false) {
      label('House', hx, hy + 19 * ui, `800 ${11 * ui}px system-ui, sans-serif`, night ? '#5eead4' : '#0f766e', { force: true });
    }
  }

  // Route line + destination dot
  if (view.route && view.route.points.length > 1) {
    line(view.route.points, '#0e7490', 6.5 * ui);
    line(view.route.points, '#22d3ee', 3.8 * ui);
    const dest = view.route.destination.pin ?? view.route.destination.at;
    const end = view.route.points[view.route.points.length - 1];
    if (Math.hypot(dest[0] - end[0], dest[1] - end[1]) > 25) {
      const [ex, ey] = project(end);
      const [px2, py2] = project(dest);
      ctx.strokeStyle = 'rgba(239,68,68,0.75)';
      ctx.lineWidth = 2 * ui;
      ctx.setLineDash([4 * ui, 4 * ui]);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(px2, py2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const nearPin = view.waypoint && Math.hypot(dest[0] - view.waypoint[0], dest[1] - view.waypoint[1]) < 60;
    if (!nearPin) {
      const [dx, dy] = project(dest);
      if (onScreen(dx, dy)) {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * ui;
        ctx.beginPath();
        ctx.arc(dx, dy, 7 * ui, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(dx, dy, 2.8 * ui, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // The dropped pin
  if (view.waypoint) {
    const [px, py] = project(view.waypoint);
    if (onScreen(px, py, 60 * ui)) {
      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5 * ui, 8 * ui, 3 * ui, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * ui;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-11 * ui, -13 * ui, -11 * ui, -21 * ui);
      ctx.arc(0, -21 * ui, 11 * ui, Math.PI, 0);
      ctx.quadraticCurveTo(11 * ui, -13 * ui, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -21 * ui, 4.6 * ui, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (view.labels !== false) {
        label('Waypoint', px, py - 42 * ui, `800 ${11 * ui}px system-ui, sans-serif`, '#dc2626', { force: true });
      }
    }
  }

  // The other cars, so a parked one is never "missing"
  for (const car of view.cars) {
    if (car.y > -10) continue;
    const [px, py] = project(toCity(car.x, car.z));
    if (!onScreen(px, py, 20 * ui)) continue;
    ctx.fillStyle = CAR_COLORS[car.name] ?? '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4 * ui;
    ctx.beginPath();
    ctx.arc(px, py, 5 * ui, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (span <= 520 && view.labels !== false) {
      const short = car.name.replace('Lifted ', '').replace(' Two-Tone', '').replace('Turquoise ', '');
      label(short, px, py + 14 * ui, `700 ${10 * ui}px system-ui, sans-serif`, night ? 'rgba(255,255,255,0.9)' : 'rgba(20,35,25,0.9)');
    }
  }

  // Player: at the house he's at the tunnel mouth, in the city where he is.
  // North-up, so the arrow turns with his heading (forward is (-sin, cos)
  // in city coords, which is a -yaw rotation from straight up).
  const playerAt: Spot = view.player.y > -10 ? [9.28, 24] : toCity(view.player.x, view.player.z);
  const [ppx, ppy] = project(playerAt);
  if (onScreen(ppx, ppy, 30 * ui)) {
    ctx.fillStyle = night ? 'rgba(34,211,238,0.22)' : 'rgba(14,116,144,0.2)';
    ctx.beginPath();
    ctx.arc(ppx, ppy, 17 * ui, 0, Math.PI * 2);
    ctx.fill();
    drawPlayerArrow(ctx, ppx, ppy, 1.25 * ui, -view.player.yaw);
  }

  drawNorth(ctx, w, Math.PI / 2, night, [24 * ui, 24 * ui], ui);

  // Scale bar, bottom-right, a round number of metres
  const targetPx = 72 * ui;
  const nice = [50, 100, 200, 500, 1000].find((m) => m * scale >= targetPx) ?? 1000;
  const barW = nice * scale;
  const barX = w - 14 * ui - barW;
  const barY = h - 16 * ui;
  ctx.fillStyle = night ? 'rgba(10,18,32,0.72)' : 'rgba(255,255,255,0.82)';
  ctx.fillRect(barX - 6 * ui, barY - 17 * ui, barW + 12 * ui, 25 * ui);
  ctx.fillStyle = night ? '#ffffff' : '#14332a';
  ctx.fillRect(barX, barY, barW / 2, 4 * ui);
  ctx.strokeStyle = night ? '#ffffff' : '#14332a';
  ctx.lineWidth = 1.2 * ui;
  ctx.strokeRect(barX, barY, barW, 4 * ui);
  ctx.font = `700 ${10 * ui}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(nice >= 1000 ? '1 km' : `${nice} m`, barX + barW / 2, barY - 3 * ui);
}
