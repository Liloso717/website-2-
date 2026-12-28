/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { YARD_EDGE_Z, YARD_SOLID } from './buildBackyard';

/**
 * Finds a way across a floor without walking through the furniture. Each floor is a small grid;
 * the path is searched on it, then straightened wherever there's a clear line.
 */
export type NavFloor = 'upstairs' | 'downstairs';
export interface NavPoint {
  x: number;
  z: number;
}

const CELL = 0.12;
/** Half of Biggs's width, comfortable clearance without artificially sealing wide walkways */
const BODY = 0.13;
const AREAS: Record<NavFloor, { x0: number; x1: number; z0: number; z1: number; y: number }> = {
  // The shop, plus the UGC studio on the left and the backyard, reached by the strip of floor behind the stairs
  downstairs: { x0: -6.45, x1: 5.25, z0: YARD_EDGE_Z, z1: 1.4, y: 0.06 },
  // The loft, plus the museum on the left, reached by the strip of floor behind the stairs
  upstairs: { x0: -6.45, x1: 5.25, z0: -3.42, z1: 1.4, y: 3.6 },
};
/** Left of this is mostly wall and stairs, with the museum and the studio beyond */
const LOFT_X = 0.9;
/** Walls, glass and gaps in the floor: x0, x1, z0, z1 */
const SOLID: Record<NavFloor, [number, number, number, number][]> = {
  downstairs: [
    [-0.52, 0.56, -1.25, 1.55], // stairs, up to where he can walk under them
    [-0.80, -0.52, -2.72, 1.55], // wall between shop and studio, with wide rear doorway
    [-3.3, -0.52, -0.04, 1.55], // front door recess
    [-6.9, -3.2, 1.12, 1.55], // studio front glass
    ...YARD_SOLID, // back wall, and the cover in the yard
  ],
  upstairs: [
    [-0.35, 0.72, -2.82, 1.55], // stairwell, leaving a wide open aisle beside the loft sofa
    [-0.78, -0.56, -2.78, 1.55], // wall between loft and museum, with wide rear doorway
    [-3.52, -0.56, -0.32, 1.55], // balcony
    [-6.9, -3.5, 1.0, 1.55], // museum front glass
    [-3.5, -3.4, -3.7, -2.96], // divider between photos and videos
    [1.26, 2.84, -3.6, -3.2], // sideboard under the bio wall
  ],
};

export interface VillaNav {
  contains: (floor: NavFloor, x: number, z: number) => boolean;
  /** Nothing in the way here */
  isOpen: (floor: NavFloor, x: number, z: number) => boolean;
  /** The closest spot he can stand on */
  nearest: (floor: NavFloor, x: number, z: number) => NavPoint;
  /** Corners to walk through, without the start. The last one is the goal itself. */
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
  const grids = {} as Record<NavFloor, { cols: number; rows: number; blocked: Uint8Array }>;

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
    grids[floor] = { cols, rows, blocked };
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

  const nearestCell = (floor: NavFloor, x: number, z: number) => {
    const { blocked } = grids[floor];
    const start = toCell(floor, x, z);
    if (!blocked[start]) return start;
    let best = start;
    let bestDist = Infinity;
    for (let i = 0; i < blocked.length; i++) {
      if (blocked[i]) continue;
      const p = toPoint(floor, i);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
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
    const open = new Set<number>([start]);
    const goalC = goal % cols;
    const goalR = Math.floor(goal / cols);
    const guess = (i: number) => Math.hypot((i % cols) - goalC, Math.floor(i / cols) - goalR);
    cost[start] = 0;
    while (open.size) {
      let at = -1;
      let low = Infinity;
      open.forEach((i) => {
        const f = cost[i] + guess(i);
        if (f < low) {
          low = f;
          at = i;
        }
      });
      if (at === goal) {
        const cells = [at];
        while (from[at] >= 0) cells.unshift((at = from[at]));
        return cells;
      }
      open.delete(at);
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
            open.add(next);
          }
        }
      }
    }
    return null;
  };

  /** Of all the spots with a way to `goal`, the closest to `from` */
  const connected = (floor: NavFloor, goal: number, from: NavPoint): number => {
    const { cols, rows, blocked } = grids[floor];
    const seen = new Uint8Array(cols * rows);
    const queue = [goal];
    seen[goal] = 1;
    let best = goal;
    let bestDist = Infinity;
    while (queue.length) {
      const at = queue.pop()!;
      const p = toPoint(floor, at);
      const d = (p.x - from.x) ** 2 + (p.z - from.z) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = at;
      }
      const c = at % cols;
      const next = [c > 0 ? at - 1 : -1, c < cols - 1 ? at + 1 : -1, at - cols, at + cols];
      for (let k = 0; k < 4; k++) {
        const i = next[k];
        if (i < 0 || i >= cols * rows || seen[i] || blocked[i]) continue;
        seen[i] = 1;
        queue.push(i);
      }
    }
    return best;
  };

  return {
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

      const goal = nearestCell(floor, to.x, to.z);
      let cells = search(floor, nearestCell(floor, from.x, from.z), goal);
      if (!cells) {
        // Boxed in by furniture. Squeeze past to the closest spot that does lead there
        const start = connected(floor, goal, from);
        cells = search(floor, start, goal);
        if (!cells) return [to];
      }
      const points = cells.map((i) => toPoint(floor, i));
      // The first spot only matters when he had to squeeze over to it
      const squeezed = Math.hypot(points[0].x - from.x, points[0].z - from.z) > CELL * 2;
      const out: NavPoint[] = squeezed ? [points[0]] : [];
      let at = 0;
      while (at < points.length - 1) {
        let far = points.length - 1;
        while (far > at + 1 && !clear(floor, points[at], points[far])) far--;
        out.push(points[far]);
        at = far;
      }
      // Trim redundant final point right next to exact destination
      if (out.length > 0 && Math.hypot(out[out.length - 1].x - to.x, out[out.length - 1].z - to.z) < CELL * 1.4) {
        out.pop();
      }
      out.push(to);
      return out;
    },
  };
}
