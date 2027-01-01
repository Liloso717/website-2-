/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { YARD_EDGE_Z, YARD_SOLID } from './buildBackyard';
import { BLANK_ROOM_SOLID } from './buildBlankRoom';
import { BACK_WAY, BOWL, TRAP_DOOR, CLOSET, DEEPER, DIVE, FRONT_DOOR, FRONT_POTS, GARAGE, HALL, HALL_DOORWAY, LANDING_DOORWAY, LANDING_WAY, ROOF, ROOF_POOL_TABLE, BAR, BILLBOARD, STAIRS, STAIRWELL, TALL_HALL, TRUCK } from './houseSize';

/**
 * Finds a way across a floor without walking through the furniture. Each floor is a small grid;
 * the path is searched on it, then straightened wherever there's a clear line.
 */
export type NavFloor = 'upstairs' | 'downstairs' | 'roof';
export interface NavPoint {
  x: number;
  z: number;
}

const CELL = 0.12;
/** Half of Biggs's width, comfortable clearance without artificially sealing wide walkways */
const BODY = 0.13;
const AREAS: Record<NavFloor, { x0: number; x1: number; z0: number; z1: number; y: number }> = {
  // The shop, plus the UGC studio and garage on the left and the backyard, reached by the strip of floor behind the stairs.
  // Out front is the driveway and forecourt only: no street round the house,
  // the garage car elevator takes him down to Nashville.
  downstairs: { x0: -12.3, x1: 7.0, z0: YARD_EDGE_Z, z1: 11.95, y: 0.06 },
  // The loft, plus the museum on the left, reached by the strip of floor behind the stairs or the doorway further on
  upstairs: { x0: -6.45, x1: 5.25, z0: -3.42, z1: 1.4 + DEEPER, y: 3.6 },
  // All of the roof, the deck and the gravel round it, a step short of the edge
  roof: { x0: -3.45, x1: 5.66, z0: -3.38, z1: 1.8 + DEEPER, y: ROOF.y },
};
/** Left of this is mostly wall and stairs, with the museum and the studio beyond */
const LOFT_X = 0.9;
/** Walls, glass and gaps in the floor: x0, x1, z0, z1 */
const SOLID: Record<NavFloor, [number, number, number, number][]> = {
  downstairs: [
    [-0.56, STAIRS.x + STAIRS.wide / 2 + 0.05, -0.3, STAIRS.foot], // stairs, up to where he can walk under them
    // Wall between the shop, and the studio and entry hall, with a doorway at the back and one further on
    [-0.80, -0.52, BACK_WAY.z1 + 0.04, HALL_DOORWAY.z0],
    [-0.80, -0.52, HALL_DOORWAY.z1, 1.85 + DEEPER],
    [-3.3, -0.7, HALL.z0 - 0.14, HALL.z0], // back wall of the entry hall
    [-2.87, -1.13, HALL.z0, HALL.z0 + 0.42], // ice statue footprint only — the hall corners beside it stay walkable
    [-3.31, -3.17, HALL.z0 - 0.1, HALL_DOORWAY.z0],
    [-3.31, -3.17, HALL_DOORWAY.z1, 1.3 + DEEPER],
    [-3.2, -2.68, HALL.z0, HALL.z0 + 0.6], // the hall's plant
    // Either side of the front door
    [-3.3, FRONT_DOOR.x - FRONT_DOOR.width / 2 + 0.02, FRONT_DOOR.z - 0.26, FRONT_DOOR.z + 0.06],
    [FRONT_DOOR.x + FRONT_DOOR.width / 2 - 0.02, -0.5, FRONT_DOOR.z - 0.26, FRONT_DOOR.z + 0.06],
    [-6.9, -3.2, 1.12 + DEEPER, 1.32 + DEEPER], // tall hall's windows
    [-0.86, 6.2, 1.66 + DEEPER, 1.92 + DEEPER], // shop windows
    [BOWL.x - BOWL.r, BOWL.x + BOWL.r, BOWL.z - BOWL.r, BOWL.z + BOWL.r], // giant bowl of cereal
    // Fun-slide posts and its launch lip: walked round, never through
    ...[[-3.84, 6.4], [-4.97, 6.34], [-6.05, 6.12], [-6.46, 5.33], [-4.08, 6.18], [-4.15, 5.42]].map(
      ([x, z]): [number, number, number, number] => [x - 0.17, x + 0.17, z - 0.17, z + 0.17]
    ),
    [DIVE.x - 0.58, DIVE.x + 0.58, 1.05, DIVE.z + 0.32], // museum-to-diveboard walkway support columns
    // The garage: its walls and posts, the truck, the bench and the tires. Past its back wall is only grass
    [-12.5, GARAGE.x1 + 0.2, -40, GARAGE.z0 + 0.02],
    [GARAGE.x0 - 0.3, -11.1, GARAGE.z1 - 0.12, GARAGE.z1 + 0.14],
    [-7.5, -6.6, GARAGE.z1 - 0.12, GARAGE.z1 + 0.14],
    ...[GARAGE.z0 + 0.12, TALL_HALL.z0 + 0.02, GARAGE.z1 - 0.12].map((z): [number, number, number, number] => [GARAGE.x1, GARAGE.x1 + 0.2, z - 0.12, z + 0.12]),
    [GARAGE.x0, GARAGE.x0 + 0.74, 0.02, 2.88],
    [GARAGE.x0, GARAGE.x0 + 1.05, GARAGE.z0, GARAGE.z0 + 1.05],
    [TRUCK.x + 1.4, TRUCK.x + 1.85, GARAGE.z0, GARAGE.z0 + 1.15],
    // Out front: planters, mailbox and signs. Cars are NOT static solids:
    // they move, so the scene checks their real footprints live — static
    // ghost boxes where they first parked were invisible walls.
    ...FRONT_POTS.x.map((x): [number, number, number, number] => [x - 0.24, x + 0.24, FRONT_POTS.z - 0.24, FRONT_POTS.z + 0.24]),
    [2.3, 2.7, 5.35 + DEEPER, 5.75 + DEEPER],
    [4.85, 6.1, 3.0 + DEEPER, 3.65 + DEEPER],
    [4.9, 7, 5.3 + DEEPER, 6.5 + DEEPER],
    ...YARD_SOLID, // back wall (blank room doorway open), and the cover in the yard
    ...BLANK_ROOM_SOLID, // blank room walls only — empty inside
    // Beyond the grounds is void, and the garage's west wall
    [-12.5, -11.72, -40, 7.38],
    [7.02, 7.4, -40, 11.7],
  ],
  upstairs: [
    [STAIRWELL.x0, STAIRWELL.x1, STAIRWELL.z0, STAIRWELL.z1], // stairwell
    [-0.80, -0.56, LANDING_WAY.z1, LANDING_DOORWAY.z0], // wall between loft and museum, with a doorway at the back and one further on
    [-0.80, -0.56, LANDING_DOORWAY.z1, 1.6 + DEEPER],
    [-3.52, -0.56, -0.38 + DEEPER, 1.6 + DEEPER], // balcony
    // Museum front windows & drop into the tall hall, with the open doorway & walkway corridor to the diveboard
    [-6.9, DIVE.x - 0.42, 0.94, 1.6 + DEEPER],
    [DIVE.x + 0.42, -3.42, 0.94, 1.6 + DEEPER],
    [DIVE.x - 0.42, DIVE.x + 0.42, DIVE.tip - 0.12, 1.6 + DEEPER],
    [-0.6, 0.62, ROOF.steps.head - 0.5, ROOF.steps.foot + 0.02], // steps up to the roof (dry, tank not attached)
    [0.68, 1.1, 0.9, 3.55], // aquarium east surround + arch tank tunnel east leg + entrance pillar + pillar tank north leg (gap from treads/handrail, entrance opening clear, tunnel canopy overhead, no solid over the steps)
    [0.68, 1.1, 4.55, 4.96], // pillar tank south leg — between the legs the curved arch tank over the museum doorway leaves a 1.0m arched passage (z 3.55..4.55) straight through to the landing doorway, fish overhead
    [5.58, 5.7, 1.66, 5.66], // clean wall behind live calendar and tour map (no tank round them)
    // The one big tank fills the divider wall above between the
    // doorways (z -2.5..3.1, floor to red top line), already solid
    // there; the arched top sits under the roof steps solid; the
    // pillar wall tank solids are the two leg boxes above, arch
    // passage between them. Doorways either side, the west corridor
    // and the arch passage to the museum stay open.
    [-3.5, -3.4, -3.7, -2.96], // divider between photos and videos
    [1.26, 2.84, -3.6, -3.2], // sideboard under the bio wall
    [CLOSET.x1 - 0.16, 5.7, CLOSET.mirrorZ - 0.55, CLOSET.mirrorZ + 0.55], // the closet's mirror
  ],
  roof: [
    [ROOF.hatch.x0, ROOF.hatch.x1, ROOF.hatch.z0, ROOF.hatch.z1], // the hatch, and the rail round it
    [TRAP_DOOR.x - TRAP_DOOR.half - 0.08, TRAP_DOOR.x + TRAP_DOOR.half + 0.08, TRAP_DOOR.z - TRAP_DOOR.half - 0.08, TRAP_DOOR.z + TRAP_DOOR.half + 0.08], // the trap door: sent paths go round it
    [ROOF.seat.x - 1.5, ROOF.seat.x + 1.62, ROOF.seat.z - 0.36, ROOF.seat.z + 0.58], // sofa
    [ROOF.seat.x + 0.58, ROOF.seat.x + 1.62, ROOF.seat.z - 1.55, ROOF.seat.z + 0.1], // and its long end
    [ROOF.seat.x - 1.02, ROOF.seat.x - 0.08, ROOF.seat.z - 1.82, ROOF.seat.z - 0.88], // fire table
    [ROOF.deck.x1 - 0.7, ROOF.deck.x1 - 0.1, ROOF.deck.z0 + 0.1, ROOF.deck.z0 + 0.7], // planters (NE, clear of VIP)
    [ROOF.deck.x1 - 0.7, ROOF.deck.x1 - 0.1, ROOF.deck.z1 - 0.72, ROOF.deck.z1 - 0.1],
    [ROOF.deck.x0 + 0.06, ROOF.deck.x0 + 0.14, ROOF.deck.z1 - 0.16, ROOF.deck.z1 - 0.08], // light post
    // The hydration bar: counter, shelves and stools
    [BAR.x - 0.36, 5.9, BAR.z - BAR.long / 2 - 0.1, BAR.z + BAR.long / 2 + 0.1],
    ...BAR.stools.map((z): [number, number, number, number] => [BAR.stoolX - 0.16, BAR.stoolX + 0.3, z - 0.18, z + 0.18]),
    [BAR.back - 0.25, 5.9, BAR.z - BAR.long / 2 - 0.65, BAR.z + BAR.long / 2 + 0.65],
    // Rooftop pool table, across from the hydration bar
    [ROOF_POOL_TABLE.x - ROOF_POOL_TABLE.w / 2, ROOF_POOL_TABLE.x + ROOF_POOL_TABLE.w / 2, ROOF_POOL_TABLE.z - ROOF_POOL_TABLE.d / 2, ROOF_POOL_TABLE.z + ROOF_POOL_TABLE.d / 2],
    // The billboard, at its angle
    ...[-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((along): [number, number, number, number] => {
      const x = BILLBOARD.x + Math.cos(BILLBOARD.turn) * along;
      const z = BILLBOARD.z - Math.sin(BILLBOARD.turn) * along;
      return [x - 0.4, x + 0.4, z - 0.5, z + 0.5];
    }),
  ],
};

export interface VillaNav {
  /** As far as he can go on a floor */
  bounds: (floor: NavFloor) => { x0: number; x1: number; z0: number; z1: number };
  contains: (floor: NavFloor, x: number, z: number) => boolean;
  /** Nothing in the way here */
  isOpen: (floor: NavFloor, x: number, z: number) => boolean;
  /** The closest spot he can stand on */
  nearest: (floor: NavFloor, x: number, z: number) => NavPoint;
  /** Corners to walk through, without the start. Empty when there's no way there without crossing a wall. */
  path: (floor: NavFloor, from: NavPoint, to: NavPoint) => NavPoint[];
}

function isNavPassable(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.navPassable) return true;
    cur = cur.parent;
  }
  return false;
}

export function createVillaNav(furniture: THREE.Object3D[]): VillaNav {
  const box = new THREE.Box3();
  const grids = {} as Record<NavFloor, { cols: number; rows: number; blocked: Uint8Array; part: Int32Array }>;

  (Object.keys(AREAS) as NavFloor[]).forEach((floor) => {
    const a = AREAS[floor];
    const cols = Math.floor((a.x1 - a.x0) / CELL) + 1;
    const rows = Math.floor((a.z1 - a.z0) / CELL) + 1;
    const blocked = new Uint8Array(cols * rows);
    const block = (x0: number, x1: number, z0: number, z1: number, pad = BODY) => {
      const r0 = Math.max(0, Math.floor((z0 - pad - a.z0) / CELL));
      const r1 = Math.min(rows - 1, Math.ceil((z1 + pad - a.z0) / CELL));
      const c0 = Math.max(0, Math.floor((x0 - pad - a.x0) / CELL));
      const c1 = Math.min(cols - 1, Math.ceil((x1 + pad - a.x0) / CELL));
      for (let r = r0; r <= r1; r++) {
        const z = a.z0 + r * CELL;
        if (z < z0 - pad || z > z1 + pad) continue;
        for (let c = c0; c <= c1; c++) {
          const x = a.x0 + c * CELL;
          if (x >= x0 - pad && x <= x1 + pad) blocked[r * cols + c] = 1;
        }
      }
    };
    SOLID[floor].forEach((solid) => block(...solid));
    furniture.forEach((root) => {
      if (root.userData?.navPassable) return;
      root.updateWorldMatrix(true, true);
      root.traverse((obj: any) => {
        if (!obj.isMesh || !obj.visible || isNavPassable(obj)) return;
        box.setFromObject(obj);
        // Only solid floor-standing furniture below shoulder height; ignore wall frames, tabletop items & high canopies
        if (box.max.y < a.y + 0.14 || box.min.y > a.y + 0.88) return;
        block(box.min.x, box.max.x, box.min.z, box.max.z);
      });
    });
    // Which connected patch of open floor each cell belongs to (4-way, the
    // same reach the search has: its diagonal steps need both side cells
    // open, so they never join two patches). A goal may only snap to a cell
    // in the patch he's standing in — snapping to the closest open cell
    // anywhere could land the other side of a wall, and the last straight
    // step to the goal then walked him through it.
    const part = new Int32Array(cols * rows).fill(-1);
    let parts = 0;
    for (let i = 0; i < blocked.length; i++) {
      if (blocked[i] || part[i] >= 0) continue;
      const queue = [i];
      part[i] = parts;
      while (queue.length) {
        const at = queue.pop()!;
        const c = at % cols;
        const next = [c > 0 ? at - 1 : -1, c < cols - 1 ? at + 1 : -1, at - cols, at + cols];
        for (let k = 0; k < 4; k++) {
          const j = next[k];
          if (j < 0 || j >= blocked.length || blocked[j] || part[j] >= 0) continue;
          part[j] = parts;
          queue.push(j);
        }
      }
      parts++;
    }
    grids[floor] = { cols, rows, blocked, part };
  });

  const toCell = (floor: NavFloor, x: number, z: number) => {
    const { cols, rows } = grids[floor];
    const a = AREAS[floor];
    const c = THREE.MathUtils.clamp(Math.round((x - a.x0) / CELL), 0, cols - 1);
    const r = THREE.MathUtils.clamp(Math.round((z - a.z0) / CELL), 0, rows - 1);
    return r * cols + c;
  };
  const toPoint = (floor: NavFloor, i: number): NavPoint => {
    const { cols } = grids[floor];
    const a = AREAS[floor];
    return { x: a.x0 + (i % cols) * CELL, z: a.z0 + Math.floor(i / cols) * CELL };
  };

  // Expanding-ring search round the target cell: the closest open cell
  // is almost always a step or two away, so this touches a handful of
  // cells instead of scanning the whole ~48k-cell floor (and allocating
  // a point object per cell) on every tap that lands in furniture.
  const nearestCellWhere = (floor: NavFloor, x: number, z: number, ok: (i: number) => boolean) => {
    const { cols, rows } = grids[floor];
    const a = AREAS[floor];
    const cc = THREE.MathUtils.clamp(Math.round((x - a.x0) / CELL), 0, cols - 1);
    const rr = THREE.MathUtils.clamp(Math.round((z - a.z0) / CELL), 0, rows - 1);
    let best = -1;
    let bestDist = Infinity;
    const maxRing = Math.max(cols, rows);
    for (let ring = 0; ring <= maxRing; ring++) {
      // Every cell in later rings is at least this far: stop once beaten
      if (best >= 0 && (ring - 1) * CELL > Math.sqrt(bestDist)) break;
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dc = -ring; dc <= ring; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
          const c = cc + dc;
          const r = rr + dr;
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const i = r * cols + c;
          if (!ok(i)) continue;
          const d = (a.x0 + c * CELL - x) ** 2 + (a.z0 + r * CELL - z) ** 2;
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
      }
    }
    return best;
  };

  const nearestCell = (floor: NavFloor, x: number, z: number) => {
    const { blocked } = grids[floor];
    const start = toCell(floor, x, z);
    if (!blocked[start]) return start;
    const best = nearestCellWhere(floor, x, z, (i) => !blocked[i]);
    return best >= 0 ? best : start;
  };

  /** The closest open cell in one connected patch, or -1 when the patch has none near */
  const nearestCellInPart = (floor: NavFloor, x: number, z: number, partId: number) => {
    const { blocked, part } = grids[floor];
    return nearestCellWhere(floor, x, z, (i) => !blocked[i] && part[i] === partId);
  };

  const clear = (floor: NavFloor, a: NavPoint, b: NavPoint) => {
    const dist = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(dist / (CELL * 0.4)));
    const { blocked } = grids[floor];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (blocked[toCell(floor, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)]) return false;
    }
    return true;
  };

  /** Shortest way over the grid, or null when the two spots aren't connected */
  const search = (floor: NavFloor, start: number, goal: number): number[] | null => {
    if (start === goal) return [start];
    const { cols, rows, blocked } = grids[floor];
    const cost = new Float32Array(cols * rows).fill(Infinity);
    const from = new Int32Array(cols * rows).fill(-1);
    const goalC = goal % cols;
    const goalR = Math.floor(goal / cols);
    const guess = (i: number) => Math.hypot((i % cols) - goalC, Math.floor(i / cols) - goalR);
    cost[start] = 0;
    const done = new Uint8Array(cols * rows);
    // Binary heap by f-score. The old open-Set was rescanned in full for
    // every cell popped — O(open^2) on a ~48k-cell floor, a visible hitch
    // between tapping a destination and Biggs setting off.
    const heapF: number[] = [guess(start)];
    const heapI: number[] = [start];
    const heapPush = (f: number, i: number) => {
      heapF.push(f);
      heapI.push(i);
      let at = heapF.length - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (heapF[parent] <= heapF[at]) break;
        [heapF[parent], heapF[at]] = [heapF[at], heapF[parent]];
        [heapI[parent], heapI[at]] = [heapI[at], heapI[parent]];
        at = parent;
      }
    };
    const heapPop = (): number => {
      const top = heapI[0];
      const lastF = heapF.pop()!;
      const lastI = heapI.pop()!;
      if (heapF.length) {
        heapF[0] = lastF;
        heapI[0] = lastI;
        let at = 0;
        for (;;) {
          const left = at * 2 + 1;
          const right = left + 1;
          let small = at;
          if (left < heapF.length && heapF[left] < heapF[small]) small = left;
          if (right < heapF.length && heapF[right] < heapF[small]) small = right;
          if (small === at) break;
          [heapF[small], heapF[at]] = [heapF[at], heapF[small]];
          [heapI[small], heapI[at]] = [heapI[at], heapI[small]];
          at = small;
        }
      }
      return top;
    };
    while (heapF.length) {
      const at = heapPop();
      if (done[at]) continue;
      done[at] = 1;
      if (at === goal) {
        const cells = [at];
        let cur = at;
        while (from[cur] >= 0) cells.unshift((cur = from[cur]));
        return cells;
      }
      const c = at % cols;
      const r = Math.floor(at / cols);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nc = c + dc;
          const nr = r + dr;
          if ((!dr && !dc) || nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
          const next = nr * cols + nc;
          // No squeezing diagonally between two corners
          if (blocked[next] || blocked[r * cols + nc] || blocked[nr * cols + c]) continue;
          const total = cost[at] + Math.hypot(dr, dc);
          if (total < cost[next]) {
            cost[next] = total;
            from[next] = at;
            heapPush(total + guess(next), next);
          }
        }
      }
    }
    return null;
  };

  return {
    bounds: (floor) => AREAS[floor],
    contains: (floor, x, z) => {
      const a = AREAS[floor];
      const inside = x >= a.x0 - 0.2 && x <= a.x1 + 0.2 && z >= a.z0 - 0.2 && z <= a.z1 + 0.15;
      if (!inside || x > LOFT_X) return inside;
      const spot = toPoint(floor, nearestCell(floor, x, z));
      return Math.hypot(spot.x - x, spot.z - z) < 0.45;
    },
    isOpen: (floor, x, z) => {
      const a = AREAS[floor];
      return x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1 && !grids[floor].blocked[toCell(floor, x, z)];
    },
    nearest: (floor, x, z) =>
      grids[floor].blocked[toCell(floor, x, z)] ? toPoint(floor, nearestCell(floor, x, z)) : { x, z },
    path: (floor, from, to) => {
      // Direct straight-line fast path whenever there is an unobstructed line of sight!
      if (clear(floor, from, to)) return [to];

      const { blocked, part } = grids[floor];
      // Where he stands. Inside a furniture footprint, the closest open cell
      // is a step out of it; further than that he's somewhere the grid says
      // he can't be, and snapping could put him the other side of a wall.
      let start = toCell(floor, from.x, from.z);
      const startBlocked = blocked[start] === 1;
      if (startBlocked) {
        start = nearestCell(floor, from.x, from.z);
        const spot = toPoint(floor, start);
        if (Math.hypot(spot.x - from.x, spot.z - from.z) > 1) return [];
      }
      // The goal snaps only inside his own patch of floor. An open goal in
      // another patch is a room he can't walk to from here: no route, and
      // the caller keeps him where he is instead of walking through walls.
      const goalCell = toCell(floor, to.x, to.z);
      let goal: number;
      if (!blocked[goalCell]) {
        if (part[goalCell] !== part[start]) return [];
        goal = goalCell;
      } else {
        goal = nearestCellInPart(floor, to.x, to.z, part[start]);
        if (goal < 0) return [];
      }
      const cells = search(floor, start, goal);
      if (!cells) return [];
      const points = cells.map((i) => toPoint(floor, i));
      // The first spot only matters when he had to step out of a footprint to it
      const steppedOut = startBlocked || Math.hypot(points[0].x - from.x, points[0].z - from.z) > CELL * 2;
      const out: NavPoint[] = steppedOut ? [points[0]] : [];
      let at = 0;
      while (at < points.length - 1) {
        let far = points.length - 1;
        while (far > at + 1 && !clear(floor, points[at], points[far])) far--;
        out.push(points[far]);
        at = far;
      }
      // The exact goal only when the last step to it is clear; a goal inside
      // furniture or a wall ends at the closest reachable cell instead of
      // crossing whatever is in between
      const last = out[out.length - 1] ?? points[0];
      if (Math.hypot(last.x - to.x, last.z - to.z) < CELL * 1.4 && clear(floor, last, to)) {
        out.pop();
        out.push(to);
      } else if (clear(floor, last, to)) {
        out.push(to);
      } else if (!out.length) {
        out.push(points[points.length - 1]);
      }
      return out;
    },
  };
}
