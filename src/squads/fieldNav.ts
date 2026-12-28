/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FIELD, type Block } from './arena';

/** Finding a way round the field's cover, bumping into it, and seeing past it. */
export interface FieldNav {
  /** Corners to walk through, ending at the goal */
  path: (x0: number, z0: number, x1: number, z1: number) => [number, number][];
  /** Nothing solid between two spots */
  clear: (x0: number, z0: number, x1: number, z1: number, pad?: number) => boolean;
  /** Pushes a spot out of anything solid and back onto the field */
  settle: (p: { x: number; z: number }, radius: number) => void;
}

const COLS = FIELD.w;
const ROWS = FIELD.l;

export function createFieldNav(blocks: Block[]): FieldNav {
  const shut = new Uint8Array(COLS * ROWS);
  const cx = (c: number) => c - COLS / 2 + 0.5;
  const cz = (r: number) => r - ROWS / 2 + 0.5;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const x = cx(c);
      const z = cz(r);
      const edge = c === 0 || r === 0 || c === COLS - 1 || r === ROWS - 1;
      if (edge || blocks.some((b) => Math.abs(x - b.x) < b.hx + 0.42 && Math.abs(z - b.z) < b.hz + 0.42)) shut[r * COLS + c] = 1;
    }

  const clear = (x0: number, z0: number, x1: number, z1: number, pad = 0): boolean => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    for (const b of blocks) {
      // Slab test against the box
      let t0 = 0;
      let t1 = 1;
      let miss = false;
      for (const [o, d, mid, half] of [
        [x0, dx, b.x, b.hx + pad],
        [z0, dz, b.z, b.hz + pad],
      ]) {
        if (Math.abs(d) < 1e-6) {
          if (Math.abs(o - mid) > half) miss = true;
          continue;
        }
        const a = (mid - half - o) / d;
        const e = (mid + half - o) / d;
        t0 = Math.max(t0, Math.min(a, e));
        t1 = Math.min(t1, Math.max(a, e));
      }
      if (!miss && t0 < t1) return false;
    }
    return true;
  };

  const cell = (x: number, z: number) => {
    const c = Math.min(COLS - 1, Math.max(0, Math.floor(x + COLS / 2)));
    const r = Math.min(ROWS - 1, Math.max(0, Math.floor(z + ROWS / 2)));
    if (!shut[r * COLS + c]) return r * COLS + c;
    let best = r * COLS + c;
    let gap = 1e9;
    for (let rr = Math.max(0, r - 3); rr <= Math.min(ROWS - 1, r + 3); rr++)
      for (let cc = Math.max(0, c - 3); cc <= Math.min(COLS - 1, c + 3); cc++) {
        const d = (cx(cc) - x) ** 2 + (cz(rr) - z) ** 2;
        if (!shut[rr * COLS + cc] && d < gap) {
          gap = d;
          best = rr * COLS + cc;
        }
      }
    return best;
  };

  const cost = new Float32Array(COLS * ROWS);
  const from = new Int32Array(COLS * ROWS);
  const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];

  const path = (x0: number, z0: number, x1: number, z1: number): [number, number][] => {
    if (clear(x0, z0, x1, z1, 0.4)) return [[x1, z1]];
    const start = cell(x0, z0);
    const goal = cell(x1, z1);
    cost.fill(1e9);
    from.fill(-1);
    cost[start] = 0;
    const gc = goal % COLS;
    const gr = Math.floor(goal / COLS);
    const guess = (i: number) => Math.hypot((i % COLS) - gc, Math.floor(i / COLS) - gr);
    // A small binary heap of [score, cell]
    const heap: [number, number][] = [[guess(start), start]];
    const push = (item: [number, number]) => {
      let i = heap.push(item) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (heap[up][0] <= heap[i][0]) break;
        [heap[up], heap[i]] = [heap[i], heap[up]];
        i = up;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop() as [number, number];
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    while (heap.length) {
      const [score, at] = pop();
      if (at === goal) break;
      if (score > cost[at] + guess(at) + 1e-3) continue;
      const c = at % COLS;
      const r = Math.floor(at / COLS);
      for (const [dc, dr, w] of STEPS) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
        const next = nr * COLS + nc;
        if (shut[next] || (dc && dr && (shut[r * COLS + nc] || shut[nr * COLS + c]))) continue;
        const total = cost[at] + w;
        if (total < cost[next]) {
          cost[next] = total;
          from[next] = at;
          push([total + guess(next), next]);
        }
      }
    }
    const cells: [number, number][] = [[x1, z1]];
    for (let i = from[goal]; i >= 0 && i !== start; i = from[i]) cells.push([cx(i % COLS), cz(Math.floor(i / COLS))]);
    cells.reverse();
    // Cut the corners there's a straight line past
    const out: [number, number][] = [];
    let [px, pz] = [x0, z0];
    for (let i = 0; i < cells.length; ) {
      let far = i;
      for (let k = Math.min(cells.length - 1, i + 14); k > i; k--)
        if (clear(px, pz, cells[k][0], cells[k][1], 0.4)) {
          far = k;
          break;
        }
      out.push(cells[far]);
      [px, pz] = cells[far];
      i = far + 1;
    }
    return out;
  };

  const settle = (p: { x: number; z: number }, radius: number) => {
    for (const b of blocks) {
      const dx = p.x - b.x;
      const dz = p.z - b.z;
      if (b.r) {
        const d = Math.hypot(dx, dz);
        const need = b.r + radius;
        if (d < need) {
          const k = d > 1e-4 ? need / d : 1;
          p.x = b.x + (d > 1e-4 ? dx * k : need);
          p.z = b.z + dz * k;
        }
        continue;
      }
      const ox = b.hx + radius - Math.abs(dx);
      const oz = b.hz + radius - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) p.x += dx < 0 ? -ox : ox;
      else p.z += dz < 0 ? -oz : oz;
    }
    const mx = FIELD.w / 2 - 0.7;
    const mz = FIELD.l / 2 - 0.7;
    p.x = Math.min(mx, Math.max(-mx, p.x));
    p.z = Math.min(mz, Math.max(-mz, p.z));
  };

  return { path, clear, settle };
}
