/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

interface Corners {
  tl: THREE.Vector3;
  tr: THREE.Vector3;
  bl: THREE.Vector3;
  br: THREE.Vector3;
  center: THREE.Vector3;
}

/** How finely a screen is checked, across and down */
const ACROSS = 9;
const DOWN = 10;

/**
 * The live TV picture is a web player laid over the villa, so it can't go behind anything by itself. This tells
 * when something in the house is in front of a screen, using the boxes around the things in `root`. Clear glass
 * doesn't count. Things under `shell` stop counting while the walls and roof are hidden. `late` is part of the
 * shell too, but only appears once its picture has loaded.
 */
export function createScreenBlockers(
  root: THREE.Object3D,
  screens: THREE.Object3D[],
  shell: THREE.Object3D[],
  late: THREE.Object3D | undefined,
  quads: Corners[]
) {
  const found: number[] = [];
  const isShell: boolean[] = [];
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);

  const look = (obj: any, inShell: boolean) => {
    if (screens.includes(obj) || obj === late) return;
    const under = inShell || shell.includes(obj);
    // Pictures lie flat on something that's counted already, and one box round a whole set of them is mostly air
    if (obj.isMesh && !obj.userData.pictures) {
      const mat = [obj.material].flat()[0];
      const clear = !mat || mat.transmission > 0 || mat.depthWrite === false || (mat.transparent && mat.opacity < 0.6);
      if (!clear) {
        box.setFromObject(obj);
        // A box that takes in a whole screen is a room or a set of things, not something in the way
        if (!box.isEmpty() && !quads.some((q) => box.containsPoint(q.center))) {
          found.push(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);
          isShell.push(under);
        }
      }
    }
    obj.children.forEach((child: any) => look(child, under));
  };
  look(root, false);
  const boxes = new Float32Array(found);
  let lateBox: THREE.Box3 | null = null;

  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();

  /** Whether the line from `from` to `to` goes through a box. Starting inside one doesn't count. */
  const crosses = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean => {
    const { x, y, z } = from;
    if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) return false;
    let enter = 0;
    let leave = 0.995; // stop just short of the screen
    const slab = (start: number, end: number, lo: number, hi: number) => {
      const d = end - start;
      if (Math.abs(d) < 1e-7) return start >= lo && start <= hi;
      const a = (lo - start) / d;
      const b = (hi - start) / d;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
      return enter <= leave;
    };
    return slab(x, to.x, x0, x1) && slab(y, to.y, y0, y1) && slab(z, to.z, z0, z1);
  };

  /** The view of one spot on the screen: `u` across from the left, `v` down from the top */
  const aim = (camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, quad: Corners, u: number, v: number) => {
    left.lerpVectors(quad.tl, quad.bl, v);
    right.lerpVectors(quad.tr, quad.br, v);
    to.lerpVectors(left, right, u);
    // Straight back from there to where the view begins, which also skips what the view cuts away
    from.copy(to).project(camera);
    from.z = -1;
    from.unproject(camera);
  };
  const reach = new THREE.Box3();
  let near: number[] = [];
  const hidden = () => {
    for (let k = 0; k < near.length; k += 6) {
      if (crosses(near[k], near[k + 1], near[k + 2], near[k + 3], near[k + 4], near[k + 5])) return true;
    }
    return false;
  };

  /**
   * How much of the screen's top is covered, from 0 to under half, as when the ceiling dips in front of it.
   * Null when anything else is in the way. `person` is where someone's feet are who could be standing there.
   */
  return (
    camera: THREE.PerspectiveCamera | THREE.OrthographicCamera,
    quad: Corners,
    shellHidden: boolean,
    person: THREE.Vector3
  ): number | null => {
    // Most of the house is nowhere near the line of sight
    reach.makeEmpty();
    [0, 1].forEach((u) =>
      [0, 1].forEach((v) => {
        aim(camera, quad, u, v);
        reach.expandByPoint(from);
        reach.expandByPoint(to);
      })
    );
    near = [];
    const consider = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      const { min, max } = reach;
      if (x0 > max.x || x1 < min.x || y0 > max.y || y1 < min.y || z0 > max.z || z1 < min.z) return;
      near.push(x0, y0, z0, x1, y1, z1);
    };
    consider(person.x - 0.28, person.y, person.z - 0.28, person.x + 0.28, person.y + 1.85, person.z + 0.28);
    if (!lateBox && late?.visible) lateBox = new THREE.Box3().setFromObject(late);
    if (lateBox && !shellHidden) {
      consider(lateBox.min.x, lateBox.min.y, lateBox.min.z, lateBox.max.x, lateBox.max.y, lateBox.max.z);
    }
    for (let k = 0; k < isShell.length; k++) {
      if (shellHidden && isShell[k]) continue;
      const b = k * 6;
      consider(boxes[b], boxes[b + 1], boxes[b + 2], boxes[b + 3], boxes[b + 4], boxes[b + 5]);
    }

    let covered = 0; // rows from the top
    for (let j = 0; j < DOWN; j++) {
      let rowHidden = false;
      for (let i = 0; i < ACROSS && !rowHidden; i++) {
        aim(camera, quad, 0.02 + (0.96 * i) / (ACROSS - 1), (j + 0.5) / DOWN);
        rowHidden = hidden();
      }
      if (!rowHidden) continue;
      if (j !== covered || j >= DOWN * 0.45) return null;
      covered = j + 1;
    }
    if (!covered) return 0;
    // Close in on where the cover ends
    let above = (covered - 0.5) / DOWN;
    let below = (covered + 0.5) / DOWN;
    for (let step = 0; step < 4; step++) {
      const middle = (above + below) / 2;
      aim(camera, quad, 0.5, middle);
      if (hidden()) above = middle;
      else below = middle;
    }
    return below;
  };
}
