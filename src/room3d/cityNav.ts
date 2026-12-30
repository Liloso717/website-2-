/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * GPS routing over the drivable Nashville street network: the 78m street
 * grid the ground shader draws, plus the bridges and connectors from
 * cityDrive. Pure numbers in city coordinates ([right, out] metres), no
 * three.js, so routes can be tested headlessly.
 */

import {
  CITY_BLOCK,
  CITY_STREET_Y,
  CITY_BRIDGES,
  CITY_CONNECTORS,
  CITY_GRID_O,
  CITY_GRID_R,
  CITY_REGIONS,
  ELEVATOR,
  isCityDrivable,
  toCity,
  toState,
} from './cityDrive';
import { CITY_PLACES } from './city/places';
import { HIGHWAY_RAMPS, HIGHWAY_ROUTES } from './city/highwayData';
import type { Spot } from './city/river';

export interface NavDestination {
  id: string;
  name: string;
  /**
   * Street-edge endpoint the route actually drives to: on a drivable
   * street by the place, never its middle. The polyline ends here (or at
   * the goal street node), so the final leg never cuts through a
   * building, lawn or plaza to reach the landmark centre.
   */
  at: Spot;
  /** City coordinates of the place itself, for the map pin only */
  pin: Spot;
}

/** Where the GPS can take you: the telescope places, plus home */
/**
 * Every destination's street-edge endpoint. Places already on a street
 * (Broadway, Jefferson, Printer's Alley) keep their own spot; the rest
 * end on the street in front of them, the way a real GPS drops you at
 * the kerb. Verified drivable headlessly for every entry.
 */
const NAV_STREET_EDGE: Record<string, Spot> = {
  broadway: [-6, 350], // Broadway itself
  songteller: [72, 370], // Church Street by the hotel
  'printers-alley': [189, 331], // the alley mouth off Church
  fifth: [-6, 526], // Broadway at 5th
  courthouse: [228, 292], // 2nd Ave by Public Square
  batman: [72, 370], // Church Street under the tower
  arena: [-84, 526], // 5th Ave S beside the arena (West End frontage is not drivable)
  'nashville-yards': [-210, 448], // street at the plaza entrance
  'centennial-park': [-366, 526], // 25th Ave S at the park entrance
  church: [228, 370], // Church Street
  library: [306, 370], // Church Street by the library
  amphitheater: [-84, 214], // riverfront street by the amphitheater lawn
  bridge: [-6, 214], // bottom of Broadway, at the walking bridge landing
  'music-city-loop': [618, 682], // Rosa L. Parks Blvd by Lot 16
  'interstate-loop': [306, 292], // 2nd Ave under the loop's east side
  'bus-station': [228, 448], // 4th Ave in front of WeGo Central
  'wego-star': [72, 292], // 2nd Ave by Riverfront Station
  'old-stadium': [150, 24], // riverfront drive at the east-bank avenue
  'new-stadium': [306, -176], // east-bank street south of the new stadium
  'east-bank': [118, 24], // riverfront drive in front of the East Bank
  campus: [618, 214], // east-bank avenue toward the Oracle campus
  sounds: [462, 604], // street south of First Horizon Park
  capitol: [618, 604], // Rosa L. Parks Blvd below Capitol Hill
  'bicentennial-mall': [618, 760], // Rosa L. Parks Blvd beside the mall
  jefferson: [1008, 980], // Jefferson Street itself
  fisk: [1008, 1040], // Jefferson Street at the Fisk gate
  'locker-room': [1242, 1194], // Buchanan Street in front of the club
  'tennessee-state': [1008, 1384], // Jefferson Street at TSU
  'war-memorial': [579, 604], // 6th Ave in front of Legislative Plaza
  symphony: [-78, 448], // 4th Ave by the Symphony Center
  'music-city-center': [-162, 600], // Korean Veterans Blvd in front of the center
  'municipal-auditorium': [384, 448], // 4th Ave in front of the marquee
  'farmers-market': [618, 799], // Rosa L. Parks Blvd in front of the market
  bna: [982, -282], // terminal drive in front of BNA
};

export const NAV_DESTINATIONS: NavDestination[] = [
  { id: 'home', name: 'Back to the house', at: [9.28, 24], pin: [9.28, 24] },
  ...CITY_PLACES.filter((p) => p.id !== 'downtown').map((p) => ({
    id: p.id,
    name: p.name,
    // A place with no street-edge entry yet routes to its centre's
    // nearest street node only — the planner never appends a final leg
    // through a building (see planRouteInternal), and the pin still
    // marks the place itself.
    at: NAV_STREET_EDGE[p.id] ?? ([p.to[0], p.to[2]] as Spot),
    pin: [p.to[0], p.to[2]] as Spot,
  })),
];

/**
 * Easy teleport spots: a safe place to land on foot (path, plaza or
 * sidewalk, facing the landmark) and, when he's in a car, the street spot
 * the car lands on instead. City coordinates. Home is special-cased in
 * the scene: on foot it's inside the house, in a car it's the garage bay.
 */
export interface TeleportDestination {
  id: string;
  name: string;
  walk: Spot;
  face: Spot;
  car: Spot;
  carFace: Spot;
}

export const TELEPORT_DESTINATIONS: TeleportDestination[] = [
  { id: 'home', name: '🏠 Home', walk: [9.28, 24], face: [9.28, 60], car: [9.28, 24], carFace: [9.28, 60] },
  { id: 'centennial-park', name: 'Centennial Park', walk: [-421, 502], face: [-468, 502], car: [-455, 604], carFace: [-455, 520] },
  { id: 'nashville-yards', name: 'Nashville Yards', walk: [-196, 512], face: [-205, 565], car: [-210, 448], carFace: [-210, 540] },
  { id: 'broadway', name: 'Lower Broadway', walk: [4, 300], face: [-6, 430], car: [-6, 292], carFace: [-6, 430] },
  { id: 'songteller', name: "Dolly's SongTeller", walk: [72, 352], face: [48, 342], car: [72, 370], carFace: [-6, 370] },
  { id: 'capitol', name: 'State Capitol', walk: [618, 604], face: [696, 604], car: [618, 604], carFace: [696, 604] },
  { id: 'bicentennial-mall', name: 'Bicentennial Mall', walk: [700, 682], face: [700, 810], car: [700, 682], carFace: [618, 682] },
  { id: 'sounds', name: 'Sounds Stadium', walk: [462, 604], face: [462, 682], car: [462, 604], carFace: [540, 604] },
  { id: 'east-bank', name: 'East Bank Stadium', walk: [150, 24], face: [322, -28], car: [118, 24], carFace: [220, 24] },
  { id: 'bus-station', name: 'WeGo Central', walk: [228, 430], face: [189, 415], car: [228, 448], carFace: [228, 370] },
  { id: 'fisk', name: 'Fisk University', walk: [1008, 1062], face: [1080, 1082], car: [1008, 1040], carFace: [1008, 1140] },
  { id: 'locker-room', name: 'The Locker Room', walk: [1265, 1194], face: [1291, 1194], car: [1242, 1194], carFace: [1242, 1280] },
  { id: 'war-memorial', name: 'War Memorial', walk: [579, 610], face: [579, 565], car: [579, 604], carFace: [500, 604] },
  { id: 'symphony', name: 'Symphony Center', walk: [-78, 452], face: [-78, 409], car: [-84, 448], carFace: [-160, 448] },
  { id: 'music-city-center', name: 'Music City Center', walk: [-165, 600], face: [-201, 600], car: [-162, 600], carFace: [-162, 690] },
  { id: 'municipal-auditorium', name: 'Municipal Auditorium', walk: [345, 444], face: [345, 409], car: [345, 448], carFace: [430, 448] },
  { id: 'farmers-market', name: "Farmers' Market", walk: [622, 799], face: [579, 799], car: [618, 799], carFace: [618, 890] },
  { id: 'bna', name: 'BNA Airport', walk: [976, -255], face: [1015, -255], car: [982, -282], carFace: [982, -190] },
];

export interface NavRoute {
  destination: NavDestination;
  /** City-coordinate polyline from the car to the destination */
  points: Spot[];
  /** Total metres along the polyline */
  length: number;
  /**
   * What each segment runs on, parallel to `points` segments
   * (labels[i] describes points[i] -> points[i + 1]); null on plain streets.
   * Optional so HUD/dash route reconstructions without it still work —
   * routeProgress falls back to matching segments against the highway
   * centrelines geometrically.
   */
  labels?: (NavSegmentLabel | null)[];
}

/** A route segment that runs on an interstate or one of its ramps */
export interface NavSegmentLabel {
  kind: 'highway' | 'ramp';
  /** Highway route id, or ramp id */
  id: string;
  /** Interstate shields carried, e.g. ['I-40'] (the loop carries three) */
  shields?: string[];
  /** Exit number as signed, for ramps */
  exit?: string;
  /** Ramp destination name, e.g. 'Donelson Pike / BNA Airport' */
  name?: string;
}

export interface NavProgress {
  /** Metres still to drive along the route */
  remaining: number;
  /** Metres along the route the car is matched to; pass back as prevTravelled next tick */
  travelled: number;
  /** Metres from the car to the nearest point on the route */
  offRoute: number;
  /** The next instruction, e.g. "Turn left on Church Street" */
  instruction: string;
  /** Metres to that turn (or to arrival) */
  instructionIn: number;
  /** Turn arrow for the HUD: -1 left, 0 straight/arrive, 1 right */
  turn: -1 | 0 | 1;
  arrived: boolean;
}

const dist = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Street names for the grid lines we know; the rest stay unnamed */
const AVENUE_NAMES: Record<number, string> = {
  [-6]: 'Broadway',
  [-366]: '25th Ave S',
  [-288]: '10th Ave N',
  [618]: 'Rosa L. Parks Blvd',
  [1008]: 'Jefferson Street',
  [1242]: 'Buchanan Street',
};
const CROSS_NAMES: Record<number, string> = {
  [292]: '2nd Ave',
  [370]: 'Church Street',
  [448]: '4th Ave',
  [604]: 'West End Ave',
};

function streetName(a: Spot, b: Spot): string | null {
  const dr = Math.abs(b[0] - a[0]);
  const d0 = Math.abs(b[1] - a[1]);
  // Murfreesboro Pike runs diagonal off the grid toward the airport
  const midR = (a[0] + b[0]) / 2;
  const midO = (a[1] + b[1]) / 2;
  if (dr > 20 && d0 > 20 && midR > 760 && midR < 950 && midO > -230 && midO < -80) return 'Murfreesboro Pike';
  // The airport loop, spurs and terminal drive (axis-aligned, so before the grid names)
  if (Math.min(a[0], b[0]) >= 930 && Math.max(a[1], b[1]) < -120) return 'Airport Drive';
  if (dr < 1 && d0 > 1) return AVENUE_NAMES[Math.round(a[0])] ?? null;
  if (d0 < 1 && dr > 1) return CROSS_NAMES[Math.round(a[1])] ?? null;
  // The elevator tunnel / riverfront connector
  if (Math.abs(a[0] - 9.28) < 1 && Math.abs(b[0] - 9.28) < 1) return 'the garage elevator';
  if (Math.abs(a[1] - 24) < 1 && Math.abs(b[1] - 24) < 1) return 'Riverfront Drive';
  return null;
}

const sameLabel = (a: NavSegmentLabel | null, b: NavSegmentLabel | null) =>
  a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);

/** 'I-40 East', 'I-65 North', or 'the Downtown Loop' for the multi-shield loop */
function highwayName(label: NavSegmentLabel, heading: Spot): string {
  const shields = label.shields ?? [];
  if (shields.length !== 1 || /loop/i.test(label.id)) return 'the Downtown Loop';
  const shield = shields[0];
  // SR-155 is Briley Parkway, not an interstate: name it like the signs do
  if (shield === 'SR-155' || label.id === 'briley') {
    return `Briley Parkway ${heading[0] >= 0 ? 'East' : 'West'}`;
  }
  const num = Number(shield.replace(/[^0-9]/g, ''));
  // Even interstates sign East/West, odd ones North/South
  const cardinal =
    num % 2 === 0 ? (heading[0] >= 0 ? 'East' : 'West') : heading[1] >= 0 ? 'North' : 'South';
  return `${shield} ${cardinal}`;
}

/**
 * Geometric segment labelling, for routes built without labels (the HUD
 * reconstruction): the nearest highway/ramp centreline to the segment's
 * midpoint, only when the segment actually runs along it.
 */
function geometricLabel(a: Spot, b: Spot): NavSegmentLabel | null {
  const mid: Spot = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const segLen = dist(a, b);
  if (segLen < 8) return null;
  const heading: Spot = [(b[0] - a[0]) / segLen, (b[1] - a[1]) / segLen];
  let best: NavSegmentLabel | null = null;
  let bestD = Infinity;
  const scan = (
    pts: [number, number, number][],
    half: number,
    label: NavSegmentLabel,
    slack: number
  ) => {
    for (let i = 1; i < pts.length; i += 1) {
      const p = pts[i - 1];
      const q = pts[i];
      const dr = q[0] - p[0];
      const d0 = q[1] - p[1];
      const len = Math.hypot(dr, d0);
      if (len < 1) continue;
      // Must run along the centreline, not cross it (a street under the deck)
      if (Math.abs((dr / len) * heading[0] + (d0 / len) * heading[1]) < 0.72) continue;
      const t = Math.min(1, Math.max(0, ((mid[0] - p[0]) * dr + (mid[1] - p[1]) * d0) / (len * len)));
      const d = Math.hypot(mid[0] - (p[0] + dr * t), mid[1] - (p[1] + d0 * t));
      if (d < half + slack && d < bestD) {
        bestD = d;
        best = label;
      }
    }
  };
  for (const route of HIGHWAY_ROUTES) {
    scan(route.points, route.half, { kind: 'highway', id: route.id, shields: route.shields }, 7);
  }
  for (const ramp of HIGHWAY_RAMPS) {
    scan(
      ramp.points,
      ramp.half,
      { kind: 'ramp', id: ramp.id, exit: ramp.exit != null ? String(ramp.exit) : undefined, name: ramp.name },
      4
    );
  }
  return best;
}

interface Graph {
  nodes: Spot[];
  /** Height above street per node, so deck nodes never tie to the street below */
  nodeY: number[];
  /** Highway/ramp each node sits on, if any */
  nodeLabel: (NavSegmentLabel | null)[];
  /** w is weighted metres (length / speed factor); f is that speed factor */
  edges: Map<number, { to: number; w: number; f: number }[]>;
  /** Connected-component id per node, so a tapped waypoint can be snapped to a street the car can actually reach */
  comp: Int32Array;
  /** Whether a car can actually be on this node (the hand-placed Jefferson link node sits off the deck) */
  drivable: Uint8Array;
}

let graph: Graph | null = null;

function buildGraph(): Graph {
  const nodes: Spot[] = [];
  const nodeY: number[] = [];
  const nodeLabel: (NavSegmentLabel | null)[] = [];
  const edges = new Map<number, { to: number; w: number; f: number }[]>();
  const index = new Map<string, number>();
  // Nodes are layered by height: a deck node directly over a street
  // intersection is a different node, so the graph can never step off the
  // viaduct onto the street below (or climb up from it) except via a ramp.
  const nodeAt = (r: number, o: number, y = 0, label: NavSegmentLabel | null = null): number => {
    const key = `${Math.round(r)},${Math.round(o)},${y > 3 ? 1 : 0}`;
    const hit = index.get(key);
    if (hit !== undefined) {
      if (!nodeLabel[hit] && label) {
        nodeLabel[hit] = label;
        nodeY[hit] = y;
      }
      return hit;
    }
    const id = nodes.length;
    nodes.push([r, o]);
    nodeY.push(y);
    nodeLabel.push(label);
    index.set(key, id);
    edges.set(id, []);
    return id;
  };
  // Edge weight is length / speed factor, so Dijkstra prefers the interstate
  // when it's genuinely faster: highway 3.2, ramp 1.6, street 1.
  const link = (a: number, b: number, factor = 1) => {
    if (a === b) return;
    const w = dist(nodes[a], nodes[b]) / factor;
    const put = (from: number, to: number) => {
      const list = edges.get(from)!;
      const old = list.find((e) => e.to === to);
      if (!old) list.push({ to, w, f: factor });
      else if (w < old.w) {
        old.w = w;
        old.f = factor;
      }
    };
    put(a, b);
    put(b, a);
  };
  const drivable = (r: number, o: number) => {
    const s = toState(r, o);
    return isCityDrivable(s.x, s.z, 2);
  };

  // Grid intersections, linked to their neighbours along each street where
  // the whole block between them is drivable (keeps routes out of the river)
  const gridIds = new Map<string, number>();
  for (const g of CITY_REGIONS) {
    const k0 = Math.ceil((g.r0 - CITY_GRID_R) / CITY_BLOCK);
    const k1 = Math.floor((g.r1 - CITY_GRID_R) / CITY_BLOCK);
    const m0 = Math.ceil((g.o0 - CITY_GRID_O) / CITY_BLOCK);
    const m1 = Math.floor((g.o1 - CITY_GRID_O) / CITY_BLOCK);
    for (let k = k0; k <= k1; k += 1) {
      for (let m = m0; m <= m1; m += 1) {
        const r = CITY_GRID_R + k * CITY_BLOCK;
        const o = CITY_GRID_O + m * CITY_BLOCK;
        if (!drivable(r, o)) continue;
        gridIds.set(`${k},${m}`, nodeAt(r, o));
      }
    }
  }
  for (const [key, id] of gridIds) {
    const [k, m] = key.split(',').map(Number);
    for (const [dk, dm] of [[1, 0], [0, 1]] as const) {
      const other = gridIds.get(`${k + dk},${m + dm}`);
      if (other === undefined) continue;
      const a = nodes[id];
      const b = nodes[other];
      const mid: Spot = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const q1: Spot = [a[0] + (b[0] - a[0]) / 4, a[1] + (b[1] - a[1]) / 4];
      const q3: Spot = [a[0] + ((b[0] - a[0]) * 3) / 4, a[1] + ((b[1] - a[1]) * 3) / 4];
      if (drivable(mid[0], mid[1]) && drivable(q1[0], q1[1]) && drivable(q3[0], q3[1])) link(id, other);
    }
  }

  // Bridges and connectors, sampled along their length, tied into the grid
  // at whichever intersections they pass near
  const gridList = [...gridIds.values()];
  for (const seg of [...CITY_BRIDGES, ...CITY_CONNECTORS]) {
    const length = dist(seg.a, seg.b);
    const steps = Math.max(1, Math.round(length / 39));
    let prev: number | null = null;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const r = seg.a[0] + (seg.b[0] - seg.a[0]) * t;
      const o = seg.a[1] + (seg.b[1] - seg.a[1]) * t;
      const id = nodeAt(r, o);
      if (prev !== null) link(prev, id);
      prev = id;
      // Tie into nearby grid streets (bridge landings, connector mouths)
      for (const gid of gridList) {
        const d = dist(nodes[gid], [r, o]);
        if (d < 60) {
          const mid: Spot = [(nodes[gid][0] + r) / 2, (nodes[gid][1] + o) / 2];
          if (drivable(mid[0], mid[1])) link(id, gid);
        }
      }
    }
  }

  // Jefferson Street meets the cross street at its bridge's south landing;
  // the grid regions stop short of the corner, so name the node by hand
  link(nodeAt(1008, 526), nodeAt(930, 526));
  link(nodeAt(1008, 526), nodeAt(1008, 542));

  // Tie together anything that passes close: bridge landings crossing the
  // riverfront, connector mouths meeting grid streets, and so on. Without
  // this the elevator/riverfront component never reaches downtown.
  const cell = 95;
  const buckets = new Map<string, number[]>();
  nodes.forEach((n, i) => {
    const key = `${Math.floor(n[0] / cell)},${Math.floor(n[1] / cell)}`;
    buckets.set(key, [...(buckets.get(key) ?? []), i]);
  });
  nodes.forEach((n, i) => {
    const cx = Math.floor(n[0] / cell);
    const cy = Math.floor(n[1] / cell);
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      for (let y = cy - 1; y <= cy + 1; y += 1) {
        for (const j of buckets.get(`${x},${y}`) ?? []) {
          if (j <= i) continue;
          const d = dist(n, nodes[j]);
          if (d > 95) continue;
          const clear = [0.25, 0.5, 0.75].every((t) =>
            drivable(n[0] + (nodes[j][0] - n[0]) * t, n[1] + (nodes[j][1] - n[1]) * t)
          );
          if (clear || d < 18) link(i, j);
        }
      }
    }
  });

  // Interstates and their ramps, sampled along their centrelines like the
  // bridges. Ties are height-gated: routes join each other (loop/legs/I-440
  // junctions, turnaround loops) only where they meet at the same height,
  // ramps join the deck at the top and the street grid at the foot, and the
  // ground-level I-440 joins streets it crosses at grade. An elevated route
  // crossing a street or another leg above/below it gets no tie.
  const streetNodeCount = nodes.length;
  const samplePolyline = (pts: [number, number, number][]): [number, number, number][] => {
    const out: [number, number, number][] = [];
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.ceil(len / 39));
      for (let k = 0; k < steps; k += 1) {
        const t = k / steps;
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      }
    }
    if (pts.length) out.push(pts[pts.length - 1]);
    return out;
  };
  const routeNodeIds: number[][] = [];
  for (const route of HIGHWAY_ROUTES) {
    const label: NavSegmentLabel = { kind: 'highway', id: route.id, shields: route.shields };
    const ids: number[] = [];
    let prev: number | null = null;
    for (const [r, o, y] of samplePolyline(route.points)) {
      const id = nodeAt(r, o, y, label);
      if (prev !== null) link(prev, id, 3.2);
      prev = id;
      ids.push(id);
    }
    routeNodeIds.push(ids);
  }
  const rampNodeIds: number[][] = [];
  for (const ramp of HIGHWAY_RAMPS) {
    const label: NavSegmentLabel = {
      kind: 'ramp',
      id: ramp.id,
      exit: ramp.exit != null && String(ramp.exit) !== '' ? String(ramp.exit) : undefined,
      name: ramp.name,
    };
    const ids: number[] = [];
    let prev: number | null = null;
    for (const [r, o, y] of samplePolyline(ramp.points)) {
      const id = nodeAt(r, o, y, label);
      if (prev !== null) link(prev, id, 1.6);
      prev = id;
      ids.push(id);
    }
    rampNodeIds.push(ids);
  }
  const allRouteNodes = [...new Set(routeNodeIds.flat())];
  // Spatial bucket over route nodes for the junction/ramp ties below
  const routeBuckets = new Map<string, number[]>();
  for (const id of allRouteNodes) {
    const key = `${Math.floor(nodes[id][0] / 30)},${Math.floor(nodes[id][1] / 30)}`;
    routeBuckets.set(key, [...(routeBuckets.get(key) ?? []), id]);
  }
  const routeNodesNear = (at: Spot, radius: number): number[] => {
    const out: number[] = [];
    const cx = Math.floor(at[0] / 30);
    const cy = Math.floor(at[1] / 30);
    const span = Math.ceil(radius / 30);
    for (let x = cx - span; x <= cx + span; x += 1) {
      for (let y = cy - span; y <= cy + span; y += 1) {
        for (const id of routeBuckets.get(`${x},${y}`) ?? []) {
          if (dist(nodes[id], at) <= radius) out.push(id);
        }
      }
    }
    return out;
  };
  // Route junctions: loop meets legs, legs meet I-440, turnaround loops and
  // the loop's own closure — same height only, so a leg crossing over the
  // loop (or I-440 passing under it) never becomes a phantom interchange.
  for (const id of allRouteNodes) {
    for (const other of routeNodesNear(nodes[id], 25)) {
      if (other <= id) continue;
      if (Math.abs(nodeY[id] - nodeY[other]) < 2) link(id, other, 3.2);
    }
  }
  const streetBuckets = new Map<string, number[]>();
  for (let gid = 0; gid < streetNodeCount; gid += 1) {
    const key = `${Math.floor(nodes[gid][0] / 60)},${Math.floor(nodes[gid][1] / 60)}`;
    streetBuckets.set(key, [...(streetBuckets.get(key) ?? []), gid]);
  }
  const streetNodesNear = (at: Spot, radius: number): number[] => {
    const out: number[] = [];
    const cx = Math.floor(at[0] / 60);
    const cy = Math.floor(at[1] / 60);
    const span = Math.ceil(radius / 60);
    for (let x = cx - span; x <= cx + span; x += 1) {
      for (let y = cy - span; y <= cy + span; y += 1) {
        for (const gid of streetBuckets.get(`${x},${y}`) ?? []) {
          if (dist(nodes[gid], at) <= radius) out.push(gid);
        }
      }
    }
    return out;
  };
  // Ramp tops merge onto the deck; ramp feet land on the street grid
  for (const ids of rampNodeIds) {
    for (const id of ids) {
      for (const other of routeNodesNear(nodes[id], 25)) {
        if (Math.abs(nodeY[id] - nodeY[other]) < 2) link(id, other, 1.6);
      }
      if (nodeY[id] < 1.6) {
        for (const gid of streetNodesNear(nodes[id], 60)) {
          const clear = [0.25, 0.5, 0.75].every((t) =>
            drivable(
              nodes[id][0] + (nodes[gid][0] - nodes[id][0]) * t,
              nodes[id][1] + (nodes[gid][1] - nodes[id][1]) * t
            )
          );
          if (clear) link(id, gid, 1);
        }
      }
    }
  }
  // Endpoint fallbacks: a leg/ramp that ends a merge-lane short of the
  // centreline it joins still connects (same height only, as above)
  const tieEndpoint = (id: number, radius: number, factor: number) => {
    let best = -1;
    let bestD = Infinity;
    for (const other of routeNodesNear(nodes[id], radius)) {
      if (other === id || Math.abs(nodeY[id] - nodeY[other]) >= 2.5) continue;
      const d = dist(nodes[id], nodes[other]);
      if (d < bestD) {
        bestD = d;
        best = other;
      }
    }
    if (best >= 0) link(id, best, factor);
  };
  for (const ids of routeNodeIds) {
    if (ids.length) {
      tieEndpoint(ids[0], 45, 3.2);
      tieEndpoint(ids[ids.length - 1], 45, 3.2);
    }
  }
  for (const ids of rampNodeIds) {
    if (!ids.length) continue;
    const top = nodeY[ids[0]] >= nodeY[ids[ids.length - 1]] ? ids[0] : ids[ids.length - 1];
    tieEndpoint(top, 45, 1.6);
  }
  // Ground-level highway (I-440) meets crossing streets at grade
  for (const id of allRouteNodes) {
    if (nodeY[id] >= 2) continue;
    for (const gid of streetNodesNear(nodes[id], 25)) {
      const mid: Spot = [(nodes[gid][0] + nodes[id][0]) / 2, (nodes[gid][1] + nodes[id][1]) / 2];
      if (drivable(mid[0], mid[1])) link(id, gid, 1);
    }
  }

  // Connected components: a handful of grid intersections sit cut off by the
  // river or a region edge, and a route to one of those would never arrive
  const comp = new Int32Array(nodes.length).fill(-1);
  let compCount = 0;
  nodes.forEach((_, i) => {
    if (comp[i] >= 0) return;
    const stack = [i];
    comp[i] = compCount;
    while (stack.length) {
      const u = stack.pop()!;
      for (const e of edges.get(u) ?? []) {
        if (comp[e.to] < 0) {
          comp[e.to] = compCount;
          stack.push(e.to);
        }
      }
    }
    compCount += 1;
  });

  const drivableFlags = new Uint8Array(nodes.length);
  nodes.forEach((n, i) => {
    drivableFlags[i] = drivable(n[0], n[1]) ? 1 : 0;
  });

  return { nodes, nodeY, nodeLabel, edges, comp, drivable: drivableFlags };
}

function nearestNode(
  g: Graph,
  at: Spot,
  opts?: { onlyComp?: number; drivableOnly?: boolean; layer?: 'street' | 'deck' }
): number {
  let best = -1;
  let bestD = Infinity;
  g.nodes.forEach((n, i) => {
    if (opts?.onlyComp !== undefined && g.comp[i] !== opts.onlyComp) return;
    if (opts?.drivableOnly && !g.drivable[i]) return;
    if (opts?.layer === 'deck' && g.nodeY[i] <= 3) return;
    if (opts?.layer === 'street' && g.nodeY[i] > 3) return;
    const d = dist(n, at);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best >= 0 ? best : nearestNode(g, at);
}

/**
 * The nearest point on a drivable street to a tapped map spot, in city
 * coordinates: a street-graph node (grid intersection, bridge or connector),
 * never inside a building or out on the river. Snapping a free-roam pin to
 * this is what the route then drives to.
 */
export function nearestStreetPoint(at: Spot): Spot {
  graph = graph ?? buildGraph();
  const node = graph.nodes[nearestNode(graph, at, { drivableOnly: true, layer: 'street' })];
  return [node[0], node[1]];
}

/**
 * A route from a vehicle state position to a destination, over streets a car
 * can actually drive. From the house grounds the route starts at the
 * elevator mouth in Nashville — ride down first, then follow the line.
 */
export function planRoute(fromState: { x: number; z: number; y: number }, destination: NavDestination): NavRoute {
  return planRouteInternal(fromState, destination);
}

/**
 * A route to anywhere Mike taps on the free-roam map. The pin is snapped to
 * the nearest drivable street node the car can actually reach (same connected
 * component as the car), and that snapped street point — not the raw tap,
 * which may sit in a building or the river — is the route's final point and
 * the destination's `at`. Destination id is 'waypoint', name 'Waypoint', so
 * routeProgress/HUD wording works unchanged.
 */
export function planRouteToPoint(fromState: { x: number; z: number; y: number }, at: Spot): NavRoute {
  graph = graph ?? buildGraph();
  const g = graph;
  const from: Spot = fromState.y < -10 ? toCity(fromState.x, fromState.z) : [9.28, 24];
  const start = startNode(g, fromState, from);
  // A pin tapped on the interstate itself snaps onto the deck (the route
  // still reaches it via a ramp — the graph has no other way up); a pin near
  // a street under the viaduct stays on that street unless the deck is
  // clearly the closer match.
  const streetGoal = nearestNode(g, at, { onlyComp: g.comp[start], drivableOnly: true, layer: 'street' });
  const deckGoal = nearestNode(g, at, { onlyComp: g.comp[start], drivableOnly: true, layer: 'deck' });
  const goal =
    dist(g.nodes[deckGoal], at) < dist(g.nodes[streetGoal], at) - 18 ? deckGoal : streetGoal;
  const snapped = g.nodes[goal];
  return planRouteInternal(
    fromState,
    { id: 'waypoint', name: 'Waypoint', at: [snapped[0], snapped[1]], pin: [snapped[0], snapped[1]] },
    goal
  );
}

/**
 * The graph node the car is actually on: deck nodes when it's up on the
 * interstate (or a ramp), street nodes otherwise — never the street passing
 * underneath the viaduct. Falls back to any node when the preferred layer
 * has nothing nearby (e.g. up on a river bridge, which is street-layer).
 */
function startNode(g: Graph, fromState: { y: number }, from: Spot): number {
  if (fromState.y >= -10) return nearestNode(g, from, { layer: 'street' });
  const layer = fromState.y - CITY_STREET_Y > 3 ? 'deck' : 'street';
  const preferred = nearestNode(g, from, { layer });
  return dist(g.nodes[preferred], from) <= 130 ? preferred : nearestNode(g, from);
}

function planRouteInternal(
  fromState: { x: number; z: number; y: number },
  destination: NavDestination,
  goalNode?: number
): NavRoute {
  graph = graph ?? buildGraph();
  const g = graph;
  const from: Spot = fromState.y < -10 ? toCity(fromState.x, fromState.z) : [9.28, 24];
  const start = startNode(g, fromState, from);
  // Named destinations are street-level places, even when the loop passes over them
  const goal =
    goalNode ??
    (() => {
      const street = nearestNode(g, destination.at, { layer: 'street' });
      return dist(g.nodes[street], destination.at) <= 220 ? street : nearestNode(g, destination.at);
    })();

  // Dijkstra with a turn penalty, so routes run down one street instead of
  // zigzagging block by block (state = node + direction you arrived from)
  const dirBucket = (a: Spot, b: Spot) =>
    ((Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) % 8) + 8) % 8;
  const states = g.nodes.length * 9;
  const distTo = new Float64Array(states).fill(Infinity);
  const cameFrom = new Int32Array(states).fill(-1);
  const done = new Uint8Array(states);
  const startState = start * 9 + 8;
  distTo[startState] = 0;
  let goalState = -1;
  // Binary heap over states, so a reroute on a phone never hitches
  const heap: number[] = [startState];
  const heapPush = (v: number) => {
    heap.push(v);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (distTo[heap[parent]] <= distTo[heap[i]]) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const heapPop = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && distTo[heap[l]] < distTo[heap[m]]) m = l;
        if (r < heap.length && distTo[heap[r]] < distTo[heap[m]]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  while (heap.length) {
    const u = heapPop();
    if (done[u]) continue;
    done[u] = 1;
    const node = Math.floor(u / 9);
    const inDir = u % 9;
    if (node === goal) {
      goalState = u;
      break;
    }
    for (const e of g.edges.get(node) ?? []) {
      const outDir = dirBucket(g.nodes[node], g.nodes[e.to]);
      // Turn penalty in weighted metres: a real street corner (90°) costs
      // the full 45, a gentle interstate curve (one 45° bucket) barely
      // counts, and anything on a fast edge is scaled down by its speed
      // factor so merging/exiting never outweighs the highway's advantage.
      let turn = 0;
      if (inDir !== 8 && outDir !== inDir) {
        const diff = Math.min(Math.abs(outDir - inDir), 8 - Math.abs(outDir - inDir));
        turn = [0, 8, 45, 70, 90][diff] / e.f;
      }
      const v = e.to * 9 + outDir;
      const nd = distTo[u] + e.w + turn;
      if (nd < distTo[v]) {
        distTo[v] = nd;
        cameFrom[v] = u;
        heapPush(v);
      }
    }
  }

  const pathIds: number[] = [];
  if (goalState >= 0) {
    let cur = goalState;
    while (cur >= 0) {
      pathIds.unshift(Math.floor(cur / 9));
      if (cur === startState) break;
      cur = cameFrom[cur];
    }
  }
  // Segment label for a graph step: the ramp wins over the highway it merges
  // into, the highway wins over the street, and between two highways the one
  // being entered wins — so label transitions land exactly on merges/exits.
  const stepLabel = (a: number, b: number): NavSegmentLabel | null => {
    const la = g.nodeLabel[a];
    const lb = g.nodeLabel[b];
    if (sameLabel(la, lb)) return la;
    if (la?.kind === 'ramp' || lb?.kind === 'ramp') return la?.kind === 'ramp' && lb?.kind !== 'ramp' ? la : lb;
    return lb ?? la;
  };
  interface RoutePoint {
    p: Spot;
    /** Label of the segment arriving at this point */
    label: NavSegmentLabel | null;
  }
  const raw: RoutePoint[] = [{ p: from, label: null }];
  pathIds.forEach((id, i) => {
    raw.push({ p: g.nodes[id], label: i === 0 ? g.nodeLabel[id] : stepLabel(pathIds[i - 1], id) });
  });
  // Final leg: only onto the street-edge endpoint, and only when the
  // whole leg stays on drivable street. Otherwise the polyline ends at
  // the goal street node and the pin (destination.pin) marks the place
  // itself — the line never cuts through a building or lawn to it.
  const endNode = pathIds.length ? g.nodes[pathIds[pathIds.length - 1]] : from;
  const finalLegClear = (() => {
    const len = dist(endNode, destination.at);
    if (len <= 4) return false; // already there; the node is the end
    const steps = Math.max(2, Math.ceil(len / 5));
    for (let s = 1; s <= steps; s += 1) {
      const r = endNode[0] + ((destination.at[0] - endNode[0]) * s) / steps;
      const o = endNode[1] + ((destination.at[1] - endNode[1]) * s) / steps;
      const st = toState(r, o);
      if (!isCityDrivable(st.x, st.z, 1)) return false;
    }
    return true;
  })();
  if (finalLegClear) {
    raw.push({ p: destination.at, label: pathIds.length ? g.nodeLabel[pathIds[pathIds.length - 1]] : null });
  }
  const points: RoutePoint[] = [];
  for (const rp of raw) {
    const last = points[points.length - 1];
    if (!last || dist(rp.p, last.p) > 4) points.push(rp);
    else if (!last.label && rp.label) last.label = rp.label;
  }
  // Straighten: drop points that don't change direction, so turn prompts
  // only fire at real corners — but never across a label change, so merges
  // and exits keep their exact spot on the line
  const slim: RoutePoint[] = [];
  for (const rp of points) {
    slim.push(rp);
    while (slim.length >= 3) {
      const a = slim[slim.length - 3];
      const b = slim[slim.length - 2];
      const c = slim[slim.length - 1];
      if (!sameLabel(b.label, c.label)) break;
      const cross = (b.p[0] - a.p[0]) * (c.p[1] - b.p[1]) - (b.p[1] - a.p[1]) * (c.p[0] - b.p[0]);
      const scale = dist(a.p, b.p) * dist(b.p, c.p);
      if (scale > 0 && Math.abs(cross) / scale < 0.08) slim.splice(slim.length - 2, 1);
      else break;
    }
  }
  let length = 0;
  for (let i = 1; i < slim.length; i += 1) length += dist(slim[i - 1].p, slim[i].p);
  return {
    destination,
    points: slim.map((rp) => rp.p),
    length,
    labels: slim.slice(1).map((rp) => rp.label),
  };
}

const fmtDist = (m: number) => (m >= 950 ? `${(m / 1609).toFixed(1)} mi` : `${Math.max(10, Math.round(m / 10) * 10)} m`);

/**
 * Where the car is along its route, and what to tell the driver next.
 * `prevTravelled` is last tick's matched distance on THIS route: matching
 * prefers the leg the car was already on, so a parallel return leg, the
 * other carriageway or a route that crosses itself cannot snap progress
 * hundreds of metres ahead (remaining/instruction jumping) just because
 * that later leg is a few metres closer. Omit it for a fresh/rerouted
 * route, where the earliest leg wins near-ties for the same reason.
 */
export function routeProgress(
  route: NavRoute,
  fromState: { x: number; z: number; y: number },
  prevTravelled?: number
): NavProgress {
  const at: Spot = fromState.y < -10 ? toCity(fromState.x, fromState.z) : [9.28, 24];
  const pts = route.points;
  interface Candidate {
    seg: number;
    t: number;
    d: number;
    travelled: number;
  }
  const candidates: Candidate[] = [];
  let travelled = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = dist(a, b);
    const t = len > 0 ? Math.min(1, Math.max(0, ((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / (len * len))) : 0;
    const proj: Spot = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    candidates.push({ seg: i - 1, t, d: dist(at, proj), travelled: travelled + len * t });
    travelled += len;
  }
  if (pts.length < 2 || !candidates.length) {
    return {
      remaining: 0,
      travelled: 0,
      offRoute: dist(at, route.destination.pin ?? route.destination.at),
      instruction: `Arrive at ${route.destination.name}`,
      instructionIn: 0,
      turn: 0,
      arrived: true,
    };
  }
  // Global nearest, earliest leg winning near-ties (within 6m): a later
  // leg that is only marginally closer does not steal the match.
  let best = candidates[0];
  for (const c of candidates) {
    if (c.d < best.d - 6) best = c;
  }
  if (prevTravelled !== undefined && Number.isFinite(prevTravelled)) {
    // Continuity window around last tick: generous for a 0.5s tick at
    // highway speed plus reversing, far short of a whole parallel leg.
    const near = candidates.filter(
      (c) => c.travelled >= prevTravelled - 60 && c.travelled <= prevTravelled + 260
    );
    if (near.length) {
      const windowBest = near.reduce((m, c) => (c.d < m.d ? c : m), near[0]);
      // Stay on the current leg unless it is genuinely far away while
      // another leg is right under the car (he cut across to it).
      if (windowBest.d <= Math.max(45, best.d + 20)) best = windowBest;
    }
  }
  const bestSeg = best.seg;
  const bestT = best.t;
  const bestD = best.d;
  const travelledAtBest = best.travelled;
  const remaining = Math.max(0, route.length - travelledAtBest);
  const toDest = dist(at, route.destination.pin ?? route.destination.at);
  const arrived = remaining < 45 || toDest < 30;

  // Segment labels: from the planner when present, else matched against the
  // interstate centrelines (HUD-reconstructed routes carry no labels)
  const segLabel = (i: number): NavSegmentLabel | null =>
    i < 0 || i >= pts.length - 1
      ? null
      : route.labels && i < route.labels.length
        ? route.labels[i]
        : geometricLabel(pts[i], pts[i + 1]);
  const headingOf = (i: number): Spot => [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]];

  // Wording for crossing from segment i-1 onto segment i (a merge, an exit,
  // or a plain corner), or null to keep scanning ahead
  const boundaryInstruction = (i: number): { text: string; turn: -1 | 0 | 1 } | null => {
    const prev = segLabel(i - 1);
    const next = segLabel(i);
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const v1: Spot = [b[0] - a[0], b[1] - a[1]];
    const v2: Spot = [c[0] - b[0], c[1] - b[1]];
    const cross = v1[0] * v2[1] - v1[1] * v2[0];
    const dot = v1[0] * v2[0] + v1[1] * v2[1];
    const angle = Math.atan2(cross, dot);
    // City coords: right is east, out is north. Turning toward +right while
    // heading +out is a right turn, which is cross < 0 in (right, out) space.
    const turnSide: -1 | 0 | 1 = Math.abs(angle) < 0.15 ? 0 : angle < 0 ? 1 : -1;

    if (!sameLabel(prev, next)) {
      if (prev?.kind === 'highway' && next?.kind === 'ramp') {
        const text = next.exit
          ? `Exit ${String(next.exit).replace(/^Exit /i, '')}${next.name ? ` ${next.name}` : ''}`
          : `Take the exit ramp${next.name ? ` to ${next.name}` : ''}`;
        return { text, turn: turnSide === 0 ? 1 : turnSide };
      }
      if (next?.kind === 'highway' && prev?.kind !== 'highway') {
        return { text: `Take ${highwayName(next, headingOf(i))}`, turn: turnSide };
      }
      if (prev?.kind === 'highway' && next?.kind === 'highway') {
        return { text: `Merge onto ${highwayName(next, headingOf(i))}`, turn: turnSide };
      }
      if (!prev && next?.kind === 'ramp') {
        // Name the interstate the ramp leads to, like a real sign
        for (let j = i + 1; j < Math.min(i + 10, pts.length - 1); j += 1) {
          const ahead = segLabel(j);
          if (!ahead) break;
          if (ahead?.kind === 'highway') {
            return { text: `Take the ramp to ${highwayName(ahead, headingOf(j))}`, turn: turnSide };
          }
        }
        const text = next.exit
          ? `Take Exit ${String(next.exit).replace(/^Exit /i, '')}${next.name ? ` ${next.name}` : ''}`
          : `Take the ramp${next.name ? ` to ${next.name}` : ''}`;
        return { text, turn: turnSide };
      }
      if (prev?.kind === 'ramp' && !next) {
        const name = streetName(b, c);
        if (Math.abs(angle) >= 0.42) {
          const side = angle < 0 ? 1 : -1;
          return { text: `${side === 1 ? 'Turn right' : 'Turn left'}${name ? ` on ${name}` : ''}`, turn: side };
        }
        return name ? { text: `Continue on ${name}`, turn: 0 } : null;
      }
      if (prev?.kind === 'highway' && !next) {
        // Straight off the ground-level interstate onto a street
        const name = streetName(b, c);
        if (Math.abs(angle) >= 0.42) {
          const side = angle < 0 ? 1 : -1;
          return { text: `${side === 1 ? 'Turn right' : 'Turn left'}${name ? ` on ${name}` : ''}`, turn: side };
        }
        return { text: `Continue${name ? ` on ${name}` : ''}`, turn: 0 };
      }
      return null;
    }
    // Same road: only a real street corner prompts. Interstate and ramp
    // curves are just the road bending, never a "turn".
    if (prev || Math.abs(angle) < 0.42) return null;
    const side = angle < 0 ? 1 : -1;
    const name = streetName(b, c);
    return { text: `${side === 1 ? 'Turn right' : 'Turn left'}${name ? ` on ${name}` : ''}`, turn: side };
  };

  // The next instruction ahead: merge/exit/corner, whichever comes first
  let instruction = `Arrive at ${route.destination.name}`;
  let instructionIn = remaining;
  let turn: -1 | 0 | 1 = 0;
  let run = 0;
  for (let i = bestSeg + 1; i < pts.length - 1; i += 1) {
    const segLen = dist(pts[i - 1], pts[i]);
    run += i === bestSeg + 1 ? segLen * (1 - bestT) : segLen;
    const found = boundaryInstruction(i);
    if (found) {
      instruction = found.text;
      instructionIn = run;
      turn = found.turn;
      break;
    }
  }
  const currentLabel = segLabel(bestSeg);
  if (!arrived && currentLabel?.kind === 'highway' && instructionIn > 800) {
    // A long interstate stretch: reassure first, exit wording when it's near
    instruction = `Stay on ${highwayName(currentLabel, headingOf(bestSeg))}`;
    turn = 0;
  } else if (!arrived && instructionIn > 60 && turn === 0 && !currentLabel) {
    const name = streetName(pts[bestSeg], pts[bestSeg + 1] ?? pts[bestSeg]);
    instruction = name ? `Stay on ${name}` : `Head to ${route.destination.name}`;
  } else if (!arrived && currentLabel?.kind === 'ramp' && instructionIn > 60 && turn === 0) {
    instruction = 'Stay on the ramp';
  }
  if (arrived) {
    instruction = `Arrive at ${route.destination.name}`;
    instructionIn = remaining;
    turn = 0;
  }
  if (fromState.y >= -10 && !arrived) {
    instruction = 'Ride the garage elevator down';
    instructionIn = remaining;
    turn = 0;
  }
  return { remaining, travelled: travelledAtBest, offRoute: bestD, instruction, instructionIn, turn, arrived };
}

export { fmtDist as formatNavDistance };

/** The elevator platform in city coordinates, for map drawing */
export const ELEVATOR_CITY: Spot = [-ELEVATOR.x, ELEVATOR.z - 6];
