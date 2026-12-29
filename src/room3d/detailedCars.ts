/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * The detailed driveway cars are modelled in scripts/house/build_cars.py and packed into
 * outside.glb merged by finish with everything else outside — there is no car node to move.
 * That used to mean driving one swapped the whole detailed outside for the simple shapes,
 * simple car included. Instead, when outside.glb arrives, the cars' triangles are lifted
 * out of it here and hung under each car group, so the exact detailed car (paint, chrome,
 * glass, curtains, detailed wheels) travels wherever it is driven, and the rest of the
 * detailed outside stays put. The simple car underneath remains only as the tap target
 * and as the fallback until the file loads (or if it never does).
 *
 * A car's triangles are the ones whose centre falls in its footprint at its home spot:
 * nothing else outside sits in either footprint (checked against the packed file), so the
 * split is exact, triangle for triangle. Wheels are split out at their axles so they can
 * steer and spin; the arch lip and dark wheel well stay with the body.
 */

export interface DetailedDriveCar {
  name: string;
  group: THREE.Group;
  /** Where the car starts, in the outside file's coordinates — captured before it can be driven off */
  home: { x: number; y: number; z: number; yaw: number };
  /** Called once the detailed car is on, with its four wheel groups (front pair first) */
  onReady?: (wheels: THREE.Group[]) => void;
}

interface Axle {
  z: number;
  radius: number;
  /** How far the wheel centre sits from the car's middle */
  x: number;
  halfWidth: number;
}

interface CarShape {
  halfWidth: number;
  halfLength: number;
  top: number;
  axles: [Axle, Axle];
}

// Measured from build_cars.py at the scale each car is packed at (sedan 0.62, supercar 0.66),
// in the car's own metres: nose towards +z, wheels resting at y 0.
const SHAPES: Record<string, CarShape> = {
  'Maybach Two-Tone': {
    halfWidth: 0.78,
    halfLength: 1.74,
    top: 1.04,
    axles: [
      { z: 1.2245, radius: 0.2393, x: 0.5022, halfWidth: 0.0775 },
      { z: -1.0106, radius: 0.2393, x: 0.5022, halfWidth: 0.0775 },
    ],
  },
  'Turquoise Supercar': {
    halfWidth: 0.8,
    halfLength: 1.72,
    top: 0.84,
    axles: [
      { z: 0.8778, radius: 0.2099, x: 0.5547, halfWidth: 0.0842 },
      { z: -0.8778, radius: 0.2211, x: 0.5394, halfWidth: 0.1089 },
    ],
  },
};

/** Finishes a detailed wheel is made of: tyre, rim, and the dark behind it. Paint is the arch, body. */
const WHEEL_FINISHES = new Set(['matte', 'metal', 'satin']);

interface PlacedCar {
  car: DetailedDriveCar;
  shape: CarShape;
  home: { x: number; y: number; z: number; yaw: number };
  body: THREE.Group;
  wheels: THREE.Group[];
}

/** An attribute value as the shader sees it: the getters undo interleaving and normalising */
function plainValue(attr: THREE.BufferAttribute, index: number, component: number): number {
  return [attr.getX, attr.getY, attr.getZ, attr.getW][component].call(attr, index) as number;
}

/**
 * The triangles of `geometry` listed in `tris`, as their own geometry. With `place`, positions
 * and normals are moved by it (into a car's own coordinates); other attributes ride along
 * untouched, in their stored form, so colours and shading are exactly as packed.
 */
function subset(
  geometry: THREE.BufferGeometry,
  tris: number[],
  place?: { point: (p: THREE.Vector3) => void; normal: (n: THREE.Vector3) => void }
): THREE.BufferGeometry {
  const index = geometry.index as THREE.BufferAttribute;
  const remap = new Map<number, number>();
  const order: number[] = [];
  const corners = new Uint32Array(tris.length * 3);
  tris.forEach((tri, i) => {
    for (let k = 0; k < 3; k += 1) {
      const old = index.getX(tri * 3 + k) as number;
      let next = remap.get(old);
      if (next === undefined) {
        next = order.length;
        remap.set(old, next);
        order.push(old);
      }
      corners[i * 3 + k] = next;
    }
  });

  const out = new THREE.BufferGeometry();
  const v = new THREE.Vector3();
  Object.entries(geometry.attributes as Record<string, THREE.BufferAttribute>).forEach(([name, attr]) => {
    const size = attr.itemSize as number;
    if (place && (name === 'position' || name === 'normal')) {
      const values = new Float32Array(order.length * size);
      order.forEach((old, i) => {
        v.set(plainValue(attr, old, 0), plainValue(attr, old, 1), size > 2 ? plainValue(attr, old, 2) : 0);
        if (name === 'position') place.point(v);
        else place.normal(v);
        v.toArray(values, i * size);
      });
      out.setAttribute(name, new THREE.BufferAttribute(values, size));
    } else {
      // Colours and the like ride along at full precision: the getters hand back the
      // shader's own values, so a normalised attribute becomes plain floats, unchanged.
      const Typed = attr.normalized
        ? Float32Array
        : (attr.array.constructor as new (length: number) => typeof attr.array);
      const values = new Typed(order.length * size);
      order.forEach((old, i) => {
        for (let k = 0; k < size; k += 1) {
          (values as unknown as number[])[i * size + k] = plainValue(attr, old, k);
        }
      });
      out.setAttribute(name, new THREE.BufferAttribute(values as never, size));
    }
  });
  out.setIndex(new THREE.BufferAttribute(corners, 1));
  out.computeBoundingSphere();
  return out;
}

/**
 * Lifts the detailed cars out of the loaded outside scene and onto their car groups.
 * Returns every extracted mesh (so the caller can dress their materials like the rest of
 * the file) — or null if there was nothing to lift. The outside scene keeps everything
 * that is not a car, unchanged.
 */
export function extractDetailedCars(
  scene: THREE.Object3D,
  cars: DetailedDriveCar[]
): { meshes: THREE.Mesh[]; groups: THREE.Group[]; lifted: Set<THREE.Object3D> } | null {
  const placed: PlacedCar[] = cars.flatMap((car) => {
    const shape = SHAPES[car.name];
    if (!shape) return [];
    return [
      {
        car,
        shape,
        home: car.home,
        body: new THREE.Group(),
        wheels: [],
      },
    ];
  });
  if (!placed.length) return null;

  scene.updateMatrixWorld(true);
  const finishMeshes: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) finishMeshes.push(o as THREE.Mesh);
  });

  const meshes: THREE.Mesh[] = [];
  const centre = new THREE.Vector3();
  const corner = new THREE.Vector3();

  finishMeshes.forEach((mesh) => {
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const index = geometry.index as THREE.BufferAttribute | null;
    if (!position || !index) return;
    const finish = (mesh.material as THREE.Material).name;

    // Triangle lists per bucket: `${car}|body`, `${car}|wheel${n}`, and what stays outside
    const buckets = new Map<string, number[]>();
    const stays: number[] = [];
    const triCount = (index.count as number) / 3;
    for (let tri = 0; tri < triCount; tri += 1) {
      centre.set(0, 0, 0);
      for (let k = 0; k < 3; k += 1) {
        const at = index.getX(tri * 3 + k) as number;
        corner
          .set(plainValue(position, at, 0), plainValue(position, at, 1), plainValue(position, at, 2))
          .applyMatrix4(mesh.matrixWorld);
        centre.add(corner);
      }
      centre.multiplyScalar(1 / 3);

      let bucket: string | null = null;
      placed.forEach((p, ci) => {
        if (bucket) return;
        const dx = centre.x - p.home.x;
        const dz = centre.z - p.home.z;
        const cos = Math.cos(p.home.yaw);
        const sin = Math.sin(p.home.yaw);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const ly = centre.y - p.home.y;
        if (Math.abs(lx) > p.shape.halfWidth || Math.abs(lz) > p.shape.halfLength || ly < -0.06 || ly > p.shape.top) return;
        bucket = `${ci}|body`;
        if (!WHEEL_FINISHES.has(finish)) return;
        p.shape.axles.forEach((axle, ai) => {
          if (bucket !== `${ci}|body`) return;
          const radial = Math.hypot(centre.y - (p.home.y + axle.radius), lz - axle.z);
          const side = Math.abs(lx);
          if (radial <= axle.radius + 0.008 && side >= axle.x - axle.halfWidth - 0.01 && side <= axle.x + axle.halfWidth + 0.03) {
            bucket = `${ci}|wheel${ai * 2 + (lx < 0 ? 0 : 1)}`;
          }
        });
      });
      if (bucket) buckets.set(bucket, [...(buckets.get(bucket) ?? []), tri]);
      else stays.push(tri);
    }
    if (!buckets.size) return;

    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    buckets.forEach((tris, key) => {
      const [ciText, part] = key.split('|');
      const p = placed[Number(ciText)];
      const cos = Math.cos(p.home.yaw);
      const sin = Math.sin(p.home.yaw);
      const pivot = new THREE.Vector3();
      let holder = p.body;
      if (part.startsWith('wheel')) {
        const wheelAt = Number(part.slice('wheel'.length));
        const axle = p.shape.axles[Math.floor(wheelAt / 2)];
        pivot.set((wheelAt % 2 === 0 ? -1 : 1) * axle.x, axle.radius, axle.z);
        holder = p.wheels[wheelAt] ?? new THREE.Group();
        if (!p.wheels[wheelAt]) {
          holder.position.copy(pivot);
          holder.userData.wheel = { front: wheelAt < 2, radius: axle.radius };
          holder.userData.noJoin = true;
          p.wheels[wheelAt] = holder;
        }
      }
      const lifted = new THREE.Mesh(
        subset(geometry, tris, {
          point: (v) => {
            v.applyMatrix4(mesh.matrixWorld);
            const dx = v.x - p.home.x;
            const dz = v.z - p.home.z;
            v.set(dx * cos - dz * sin - pivot.x, v.y - p.home.y - pivot.y, dx * sin + dz * cos - pivot.z);
          },
          normal: (v) => {
            v.applyMatrix3(normalMatrix).normalize();
            const nx = v.x * cos - v.z * sin;
            const nz = v.x * sin + v.z * cos;
            v.set(nx, v.y, nz).normalize();
          },
        }),
        mesh.material
      );
      holder.add(lifted);
      meshes.push(lifted);
    });

    // What is left of this finish stays outside, exactly as packed
    if (stays.length) {
      const kept = subset(geometry, stays);
      mesh.geometry = kept;
    } else {
      mesh.removeFromParent();
    }
    geometry.dispose();
  });

  const groups: THREE.Group[] = [];
  const lifted = new Set<THREE.Object3D>();
  placed.forEach((p) => {
    // Only a car whose detailed body really came out counts as lifted; the
    // others keep their simple shape rather than vanishing. Wheels that did
    // come out still go on the car either way — their triangles are already
    // out of the outside file, so dropping them would leave it wheel-less.
    const wheels = p.wheels.filter(Boolean);
    if (!p.body.children.length && !wheels.length) return;
    if (p.body.children.length) {
      lifted.add(p.car.group as THREE.Object3D);
      p.body.name = `${p.car.name} detailed`;
      p.car.group.add(p.body);
      groups.push(p.body);
    }
    wheels.forEach((wheel) => p.car.group.add(wheel));
    groups.push(...wheels);
    // onReady hides the simple wheels, so only call it with a full set —
    // a partial set would leave the car missing wheels instead of doubled
    if (wheels.length === 4) p.car.onReady?.(wheels);
  });
  return groups.length ? { meshes, groups, lifted } : null;
}
