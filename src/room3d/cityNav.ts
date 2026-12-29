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
import type { Spot } from './city/river';

export interface NavDestination {
  id: string;
  name: string;
  /** City coordinates of the place itself (may sit inside a building) */
  at: Spot;
}

/** Where the GPS can take you: the telescope places, plus home */
export const NAV_DESTINATIONS: NavDestination[] = [
  { id: 'home', name: 'Back to the house', at: [9.28, 24] },
  ...CITY_PLACES.filter((p) => p.id !== 'downtown').map((p) => ({
    id: p.id,
    name: p.name,
    at: [p.to[0], p.to[2]] as Spot,
  })),
];

export interface NavRoute {
  destination: NavDestination;
  /** City-coordinate polyline from the car to the destination */
  points: Spot[];
  /** Total metres along the polyline */
  length: number;
}

export interface NavProgress {
  /** Metres still to drive along the route */
  remaining: number;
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
  [618]: 'Rosa L. Parks Blvd',
  [1008]: 'Jefferson Street',
};
const CROSS_NAMES: Record<number, string> = {
  [370]: 'Church Street',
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

interface Graph {
  nodes: Spot[];
  edges: Map<number, { to: number; w: number }[]>;
  /** Connected-component id per node, so a tapped waypoint can be snapped to a street the car can actually reach */
  comp: Int32Array;
  /** Whether a car can actually be on this node (the hand-placed Jefferson link node sits off the deck) */
  drivable: Uint8Array;
}

let graph: Graph | null = null;

function buildGraph(): Graph {
  const nodes: Spot[] = [];
  const edges = new Map<number, { to: number; w: number }[]>();
  const index = new Map<string, number>();
  const nodeAt = (r: number, o: number): number => {
    const key = `${Math.round(r)},${Math.round(o)}`;
    const hit = index.get(key);
    if (hit !== undefined) return hit;
    const id = nodes.length;
    nodes.push([r, o]);
    index.set(key, id);
    edges.set(id, []);
    return id;
  };
  const link = (a: number, b: number) => {
    if (a === b) return;
    const w = dist(nodes[a], nodes[b]);
    if (!edges.get(a)!.some((e) => e.to === b)) edges.get(a)!.push({ to: b, w });
    if (!edges.get(b)!.some((e) => e.to === a)) edges.get(b)!.push({ to: a, w });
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

  return { nodes, edges, comp, drivable: drivableFlags };
}

function nearestNode(
  g: Graph,
  at: Spot,
  opts?: { onlyComp?: number; drivableOnly?: boolean }
): number {
  let best = -1;
  let bestD = Infinity;
  g.nodes.forEach((n, i) => {
    if (opts?.onlyComp !== undefined && g.comp[i] !== opts.onlyComp) return;
    if (opts?.drivableOnly && !g.drivable[i]) return;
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
  const node = graph.nodes[nearestNode(graph, at, { drivableOnly: true })];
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
  const start = nearestNode(g, from);
  const goal = nearestNode(g, at, { onlyComp: g.comp[start], drivableOnly: true });
  const snapped = g.nodes[goal];
  return planRouteInternal(
    fromState,
    { id: 'waypoint', name: 'Waypoint', at: [snapped[0], snapped[1]] },
    goal
  );
}

function planRouteInternal(
  fromState: { x: number; z: number; y: number },
  destination: NavDestination,
  goalNode?: number
): NavRoute {
  graph = graph ?? buildGraph();
  const g = graph;
  const from: Spot = fromState.y < -10 ? toCity(fromState.x, fromState.z) : [9.28, 24];
  const start = nearestNode(g, from);
  const goal = goalNode ?? nearestNode(g, destination.at);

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
  for (;;) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < states; i += 1) {
      if (!done[i] && distTo[i] < best) {
        best = distTo[i];
        u = i;
      }
    }
    if (u < 0) break;
    done[u] = 1;
    const node = Math.floor(u / 9);
    const inDir = u % 9;
    if (node === goal) {
      goalState = u;
      break;
    }
    for (const e of g.edges.get(node) ?? []) {
      const outDir = dirBucket(g.nodes[node], g.nodes[e.to]);
      const turn = inDir !== 8 && outDir !== inDir ? 45 : 0;
      const v = e.to * 9 + outDir;
      const nd = distTo[u] + e.w + turn;
      if (nd < distTo[v]) {
        distTo[v] = nd;
        cameFrom[v] = u;
      }
    }
  }

  const path: Spot[] = [];
  if (goalState >= 0) {
    let cur = goalState;
    while (cur >= 0) {
      path.unshift(g.nodes[Math.floor(cur / 9)]);
      if (cur === startState) break;
      cur = cameFrom[cur];
    }
  }
  const points: Spot[] = [from, ...path, destination.at].filter(
    (p, i, arr) => i === 0 || dist(p, arr[i - 1]) > 4
  );
  // Straighten: drop points that don't change direction, so turn prompts
  // only fire at real corners
  const slim: Spot[] = [];
  for (const p of points) {
    slim.push(p);
    while (slim.length >= 3) {
      const a = slim[slim.length - 3];
      const b = slim[slim.length - 2];
      const c = slim[slim.length - 1];
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      const scale = dist(a, b) * dist(b, c);
      if (scale > 0 && Math.abs(cross) / scale < 0.08) slim.splice(slim.length - 2, 1);
      else break;
    }
  }
  let length = 0;
  for (let i = 1; i < slim.length; i += 1) length += dist(slim[i - 1], slim[i]);
  return { destination, points: slim, length };
}

const fmtDist = (m: number) => (m >= 950 ? `${(m / 1609).toFixed(1)} mi` : `${Math.max(10, Math.round(m / 10) * 10)} m`);

/** Where the car is along its route, and what to tell the driver next */
export function routeProgress(route: NavRoute, fromState: { x: number; z: number; y: number }): NavProgress {
  const at: Spot = fromState.y < -10 ? toCity(fromState.x, fromState.z) : [9.28, 24];
  const pts = route.points;
  let bestSeg = 0;
  let bestT = 0;
  let bestD = Infinity;
  let travelled = 0;
  let travelledAtBest = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = dist(a, b);
    const t = len > 0 ? Math.min(1, Math.max(0, ((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / (len * len))) : 0;
    const proj: Spot = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const d = dist(at, proj);
    if (d < bestD) {
      bestD = d;
      bestSeg = i - 1;
      bestT = t;
      travelledAtBest = travelled + len * t;
    }
    travelled += len;
  }
  if (pts.length < 2) {
    return {
      remaining: 0,
      offRoute: dist(at, route.destination.at),
      instruction: `Arrive at ${route.destination.name}`,
      instructionIn: 0,
      turn: 0,
      arrived: true,
    };
  }
  const remaining = Math.max(0, route.length - travelledAtBest);
  const toDest = dist(at, route.destination.at);
  const arrived = remaining < 45 || toDest < 30;

  // The next real corner ahead
  let instruction = `Arrive at ${route.destination.name}`;
  let instructionIn = remaining;
  let turn: -1 | 0 | 1 = 0;
  let run = 0;
  for (let i = bestSeg + 1; i < pts.length - 1; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const segLen = dist(a, b);
    const fromHere = i === bestSeg + 1 ? segLen * (1 - bestT) : segLen;
    run += fromHere;
    const v1: Spot = [b[0] - a[0], b[1] - a[1]];
    const v2: Spot = [c[0] - b[0], c[1] - b[1]];
    const cross = v1[0] * v2[1] - v1[1] * v2[0];
    const dot = v1[0] * v2[0] + v1[1] * v2[1];
    const angle = Math.atan2(cross, dot);
    if (Math.abs(angle) < 0.42) continue;
    // City coords: right is east, out is north. Turning toward +right while
    // heading +out is a right turn, which is cross < 0 in (right, out) space.
    turn = angle < 0 ? 1 : -1;
    const name = streetName(b, c);
    instruction = `${turn === 1 ? 'Turn right' : 'Turn left'}${name ? ` on ${name}` : ''}`;
    instructionIn = run;
    break;
  }
  if (!arrived && instructionIn > 60 && turn === 0) {
    const name = streetName(pts[bestSeg], pts[bestSeg + 1] ?? pts[bestSeg]);
    instruction = name ? `Stay on ${name}` : `Head to ${route.destination.name}`;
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
  return { remaining, offRoute: bestD, instruction, instructionIn, turn, arrived };
}

export { fmtDist as formatNavDistance };

/** The elevator platform in city coordinates, for map drawing */
export const ELEVATOR_CITY: Spot = [-ELEVATOR.x, ELEVATOR.z - 6];
