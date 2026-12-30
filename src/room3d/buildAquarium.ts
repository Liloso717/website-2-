/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, seeded, tint } from '../squads/shapes';
import { createEpoxyFloorBacking, createEpoxyTigerWall } from './marble';

/**
 * The fish tank in the house, built into the wall and floor at the
 * staircase up to the roof (Mike: "Tank only at the staircase", "build in
 * the wall and floor", "fish can swim in the whole rectangle").
 *
 * One flat, wide, big rectangular tank on the left wall wrapped along the climb in an
 * L/diagonal: a low segment at the bottom-left (the foot of the steps),
 * rising diagonally with the stairs, then extending right along the top
 * past the head of the climb. The outline below is that one connected
 * volume — there are no other tanks, no room tanks and no water channels
 * anywhere else. Rooms see this tank through glass sections cut into the
 * walls and floors between them and the staircase (see buildArchitecture
 * and buildUgcStudio); the water itself never leaves the staircase.
 *
 * Built in, flush: the house wall design wraps the tank's outline as a
 * frame band proud of the glass on both faces, its base is sunk into the
 * loft floor with a glass floor section under and beside it (the showroom
 * below sees the fish through its ceiling), and its top is sunk into the
 * roof slab with a walk-on glass floor section over it (the rooftop and
 * hydration bar see the fish through the deck). Inside the tank, the bed
 * and lining are the house teal epoxy swirl pour matching the floors and
 * walls — with NO tiger print inside the tank.
 *
 * Fish swim the WHOLE rectangle: every fish steers between waypoints in
 * the low, diagonal and top segments across the full length, width and
 * height of the one interior volume, never confined to a section or shell.
 * The straw over the steps is a dry thin-glass canopy with polished glow edges — tunnel feel, no second water volume.
 *
 * Phone-light: reef and coral are one merged mesh, fish, bubbles and food
 * are one instanced mesh each, shared with nothing else, and they only
 * move while drawn and near. No extra render passes.
 */

/** The tank's wide footprint and full extent, in house metres. Mike widened
 * it on the left wall (0.46m -> 1.09m thick): its east face stands in
 * Biggs's room so the right side sees it from every angle, and its top
 * segment runs under the whole see-through rooftop floor (deck x0 1.5),
 * so the fish show through the ceiling glass from the roof too. */
export const AQUARIUM = { x0: 0.63, x1: 1.72, z0: -0.95, z1: 3.95, y0: 3.62, y1: 6.92 };

/**
 * The one tank's outline in the z-y plane (z along the house, y up):
 * low bottom-left segment, diagonal rising with the climb, long segment
 * extending right at the top. Bottom edge sits in the loft floor (3.62),
 * top edge in the roof slab (6.92).
 */
export const AQUARIUM_OUTLINE: [number, number][] = [
  [3.95, 3.62], // bottom-left, at the foot of the steps
  [3.95, 4.95], // top of the low segment
  [2.85, 4.95],
  [1.72, 6.92], // diagonal up with the climb to the roof slab
  [-0.95, 6.92], // extending right along the top
  [-0.95, 5.8],
  [0.62, 5.8],
  [1.87, 3.62], // diagonal back down to the floor
];

/** Is (z, y) inside the one tank, at least `margin` from every edge? */
export function insideAquarium(z: number, y: number, margin = 0): boolean {
  let inside = false;
  const pts = AQUARIUM_OUTLINE;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [zi, yi] = pts[i];
    const [zj, yj] = pts[j];
    if (yi > y !== yj > y && z < ((zj - zi) * (y - yi)) / (yj - yi) + zi) inside = !inside;
    if (margin > 0) {
      // Distance to this edge
      const dz = zj - zi;
      const dy = yj - yi;
      const t = Math.max(0, Math.min(1, ((z - zi) * dz + (y - yi) * dy) / (dz * dz + dy * dy)));
      if (Math.hypot(z - (zi + t * dz), y - (yi + t * dy)) < margin) return false;
    }
  }
  return inside;
}

/**
 * Mike extended the ONE tank: "the ceiling going up stairs and the right
 * wall where the live calendar and tour map was and carved in doorway".
 * Still one connected volume, in three carved-in runs off the staircase
 * tank: a sloped ceiling slab over the lower climb, a flat ceiling arm
 * east across Biggs's room to the right wall, a frame carved round the
 * Live Calendar and tour map on that wall (they stay exactly where AI
 * Studio put them, untouched and readable inside the frame opening — no
 * glass over them), then on over the closet wall to a frame carved round
 * the closet doorway beside the map, opening left completely clear.
 * Every run is frameless clear teal glass, no gold, no steel, no tiger
 * print inside; fish swim the whole connected tank, every run included.
 */
export interface TankBox {
  name: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}
export const TANK_RUNS: TankBox[] = [
  // Riser at the stair foot tying the ceiling slab into the main tank
  { name: 'tank riser at the stair foot', x0: 0.3, x1: 0.85, y0: 4.55, y1: 6.62, z0: 3.55, z1: 3.98 },
  // Flat ceiling arm east across the room, out of the main tank's top
  { name: 'tank ceiling arm to the right wall', x0: 1.55, x1: 2.75, y0: 6.42, y1: 6.9, z0: 0.65, z1: 3.65 },
  { name: 'tank ceiling run over the calendar wall', x0: 2.55, x1: 5.62, y0: 6.42, y1: 6.9, z0: 2.8, z1: 4.2 },
  // Frame carved round the Live Calendar + tour map: opening z 2.02..5.30,
  // y 3.86..5.98 holds their backing (z 2.03..5.29, y 3.89..5.91) exactly
  // as placed — the tank wraps them, never covers or moves them
  { name: 'tank frame over the live calendar and tour map', x0: 5.28, x1: 5.62, y0: 5.98, y1: 6.62, z0: 1.7, z1: 5.62 },
  { name: 'tank frame under the live calendar and tour map', x0: 5.28, x1: 5.62, y0: 3.3, y1: 3.86, z0: 1.7, z1: 5.62 },
  { name: 'tank frame beside the live calendar', x0: 5.28, x1: 5.62, y0: 3.3, y1: 6.2, z0: 1.7, z1: 2.02 },
  { name: 'tank frame beside the tour map', x0: 5.28, x1: 5.62, y0: 3.3, y1: 6.2, z0: 5.3, z1: 5.62 },
  // On over the closet wall to the doorway carved frame
  { name: 'tank ceiling over the closet wall', x0: 3.12, x1: 5.62, y0: 6.02, y1: 6.5, z0: 5.0, z1: 5.32 },
  { name: 'tank frame over the closet doorway', x0: 3.12, x1: 3.48, y0: 5.85, y1: 6.5, z0: 5.0, z1: 7.7 },
  { name: 'tank frame beside the closet doorway, near side', x0: 3.12, x1: 3.48, y0: 3.58, y1: 6.1, z0: 5.42, z1: 5.7 },
  { name: 'tank frame beside the closet doorway, far side', x0: 3.12, x1: 3.48, y0: 3.58, y1: 6.1, z0: 7.42, z1: 7.7 },
  // And on the floor too (Mike): the same one tank runs under the loft
  // floor across Biggs's room to the right-wall frame, fish underfoot
  // through the see-through epoxy floor (pattern unbroken over it, no
  // black borders), glass top just under the floor sheet so walk height
  // and nav are unchanged. Tied into the main tank through the glass
  // floor section at its foot, and into the frame's bottom rail.
  { name: 'tank under the floor at the stair foot', x0: 0.7, x1: 1.85, y0: 3.16, y1: 3.9, z0: 3.0, z1: 3.9 },
  { name: 'tank in the floor across Biggs room', x0: 1.6, x1: 5.62, y0: 3.16, y1: 3.55, z0: 2.6, z1: 4.4 },
  // Aquarium on the museum wall (Mike): big flat frameless tank built into
  // the museum's glass wall south of the library (library z ..4.55, slide
  // opening z 5.95..), clear of every exhibit, screen and the dive doorway.
  // Same look, lining, reef and fish as the staircase tank; its own school
  // swims it (no water channel crosses the loft to the staircase volume).
  { name: 'museum wall aquarium', x0: -3.68, x1: -3.3, y0: 3.72, y1: 6.42, z0: 4.68, z1: 5.88 },
];
/**
 * Tank walls flanking BOTH sides of the roof staircase as Biggs goes up
 * (Mike: "Going up stairs Biggs right and left", "make a wall on right
 * staircase where instead fishtank staircase look"), plus the tank filling
 * UNDER the staircase. Each side wall is a sloped glass water wall following
 * the stair slope from below the treads to balustrade height, replacing the
 * old stringer/handrail look; the under-stair volume fills beneath the
 * slope. All three overlap each other and the main tank (right wall) with
 * shared water, no gaps: fish swim left wall, under the stairs, right wall
 * and on into the main tank. Stair width between the inner faces
 * (x -0.56..0.56) is unchanged, so Biggs and the camera still pass.
 */
export const roofStairY = (z: number) => 3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6);
export const STAIR_TANK_WALLS = [
  { name: 'tank wall left of the stairs', x0: -0.8, x1: -0.56 },
  { name: 'tank wall right of the stairs', x0: 0.56, x1: 0.82 },
];
export const UNDER_STAIRS = { x0: -0.68, x1: 0.7, z0: 0.92, z1: 3.02, y0: 3.6 };
const stairWallBottom = (z: number) => roofStairY(z) - 0.35;
const stairWallTop = (z: number) => Math.min(roofStairY(z) + 1.02, 7.08);
/** The sloped ceiling slab over the climb, following the stair slope
 * overhead: bottom edge on the straw canopy top (stair + 2.12), 0.38
 * thick, over the lower/mid climb where it stays under the roof. */
export const STAIR_CEILING = { x0: -0.52, x1: 0.68, z0: 2.35, z1: 3.75, thick: 0.38 };
const stairCeilingBottom = (z: number) => Math.max(3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6), 3.6) + 2.12;

/** Is a point inside the ONE connected tank — main staircase volume, any
 * carved run, or the stair ceiling slab — at least `margin` from glass? */
export function insideTank(x: number, y: number, z: number, margin = 0): boolean {
  if (x >= AQUARIUM.x0 + margin && x <= AQUARIUM.x1 - margin && insideAquarium(z, y, margin)) return true;
  for (const b of TANK_RUNS) {
    if (x >= b.x0 + margin && x <= b.x1 - margin && y >= b.y0 + margin && y <= b.y1 - margin && z >= b.z0 + margin && z <= b.z1 - margin) return true;
  }
  for (const w of STAIR_TANK_WALLS) {
    if (x >= w.x0 + margin && x <= w.x1 - margin && z >= 0.92 + margin && z <= 3.02 - margin) {
      if (y >= stairWallBottom(z) + margin && y <= stairWallTop(z) - margin) return true;
    }
  }
  const u = UNDER_STAIRS;
  if (x >= u.x0 + margin && x <= u.x1 - margin && z >= u.z0 + margin && z <= u.z1 - margin) {
    if (y >= u.y0 + margin && y <= roofStairY(z) - 0.08 - margin) return true;
  }
  const c = STAIR_CEILING;
  if (x >= c.x0 + margin && x <= c.x1 - margin && z >= c.z0 + margin && z <= c.z1 - margin) {
    const bottom = stairCeilingBottom(z);
    if (y >= bottom + margin && y <= bottom + c.thick - margin) return true;
  }
  return false;
}

const FISH = 58; // 44 round the staircase tank + 14 in the museum wall aquarium
const BUBBLES = 60;
const FLAKES = 30;
/** How long a pinch of food lasts, in seconds */
const MEAL = 9;

export function buildAquarium(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'the one staircase fish tank, built into the wall and floor';
  // Nav solids for the tank are explicit in villaNav/cameraWalls (main
  // volume, riser, right-wall frame, doorway jambs). The merged reef and
  // ceiling/floor runs span the whole wrap — auto-blocking their AABBs
  // would seal the room and the doorway, so the group is nav-passable
  // and only the explicit solids block.
  group.userData.navPassable = true;
  const rand = seeded(717);
  const { x0, x1, y0, y1 } = AQUARIUM;
  const cx = (x0 + x1) / 2;

  // Luxury finish, frameless (Mike: no gold, no steel): clear polished
  // glass edges only, soft blue glow line, minimal tint so the fish and
  // reef stay crisp. Emissive/basic materials only — no new heavy lights.
  const polishedEdge = new THREE.MeshStandardMaterial({
    color: 0xbfe6f2,
    transparent: true,
    opacity: 0.38,
    roughness: 0.05,
    metalness: 0,
    depthWrite: false,
  });
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** A bar between two points, for the polished glass edge round the outline */
  const bar = (from: THREE.Vector3, to: THREE.Vector3, thick: number, mat: THREE.Material = polishedEdge) => {
    const dir = to.clone().sub(from);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, dir.length(), thick), mat);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // ---------- the wall it's built into, flush round the outline ----------
  // The house wall design (see-through teal epoxy, tiger print) wraps the
  // tank as a frame band following every edge, proud of the glass on both
  // faces, so the tank reads as built into the wall, not hung on it. The
  // bottom band sinks into the loft floor, the top band into the roof slab.
  const wall = createEpoxyTigerWall();
  const centroid = new THREE.Vector2(1.5, 5.27);
  AQUARIUM_OUTLINE.forEach(([az, ay], i) => {
    const [bz, by] = AQUARIUM_OUTLINE[(i + 1) % AQUARIUM_OUTLINE.length];
    const mid = new THREE.Vector2((az + bz) / 2, (ay + by) / 2);
    const edge = new THREE.Vector2(bz - az, by - ay);
    const outward = new THREE.Vector2(edge.y, -edge.x).normalize();
    if (outward.dot(mid.clone().sub(centroid)) < 0) outward.negate();
    const at = mid.clone().add(outward.multiplyScalar(0.13));
    const panel = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.12, edge.length() + 0.26, 0.28), wall);
    panel.position.set(cx, at.y, at.x);
    panel.rotation.x = Math.atan2(bz - az, by - ay);
    panel.castShadow = panel.receiveShadow = true;
    panel.name = 'staircase tank wall surround, built-in';
    group.add(panel);
    // Frameless: a polished clear-glass edge on both faces along every
    // outline edge, with a slim soft-blue glow line just outside it.
    // No metal trim, no mullions, no posts.
    [x0, x1].forEach((x) => {
      const edge = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.028);
      edge.name = 'staircase tank polished frameless glass edge';
      edge.renderOrder = 7;
      edge.castShadow = false;
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.85 });
    [x0 - 0.02, x1 + 0.02].forEach((x) => {
      const glow = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.012, glowMat);
      glow.name = 'staircase tank soft blue glow edge, frameless';
      glow.castShadow = false;
    });
  });
  // Polished glass corner edges tying the two faces together
  AQUARIUM_OUTLINE.forEach(([z, y]) => {
    const corner = bar(new THREE.Vector3(x0, y, z), new THREE.Vector3(x1, y, z), 0.026);
    corner.name = 'staircase tank polished glass corner, frameless';
    corner.renderOrder = 7;
    corner.castShadow = false;
  });

  // ---------- inside the tank: teal epoxy swirl, NO tiger print ----------
  // The bed and the lining round the inside edges are the house epoxy pour
  // itself (createEpoxyFloorBacking: the same swirl as the floors/walls,
  // sampled offset and lit) — that material has no tiger stripes in it, so
  // the inside of the tank matches the house design without the print.
  const pour = createEpoxyFloorBacking(true);
  const bed = box(x1 - x0 - 0.03, 0.09, 3.95 - 1.9, pour, cx, y0 + 0.045, (1.9 + 3.95) / 2);
  bed.name = 'tank bed, teal epoxy swirl, no tiger print';
  // Lining shelves up the diagonal and along the top segment's floor
  const diagBed = box(x1 - x0 - 0.03, 0.07, 2.6, pour, cx, 4.78, 1.28);
  diagBed.rotation.x = Math.atan2(0.62 - 1.87, 5.8 - 3.62);
  diagBed.name = 'tank diagonal lining, teal epoxy swirl, no tiger print';
  const topBed = box(x1 - x0 - 0.03, 0.08, 1.62, pour, cx, 5.84, -0.14);
  topBed.name = 'tank top lining, teal epoxy swirl, no tiger print';
  // Pale sand over the pour bed, like a reef floor
  const reef = new Joiner();
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.06, 0.035, 1.95), cx, y0 + 0.105, 2.95), tint(0xcbb98f));
  reef.add(place(new THREE.BoxGeometry(x1 - x0 - 0.06, 0.03, 1.5), cx, 5.9, -0.14), tint(0xcbb98f));

  // ---------- reef rockwork and coral through the whole volume ----------
  const rockTints = [0x3a2f3f, 0x2e3a4a, 0x4a3548, 0x27343e, 0x54404a, 0x31424a];
  const coralTints = [0xe8b13c, 0xf2a7bb, 0xd84a3a, 0x2fb3a3, 0x8b5fd6, 0xf2762e, 0xf0ead8, 0x3a7bd8, 0xe85d9e, 0x7ac74f];
  /** A random point inside the one tank, clear of the glass */
  const insidePoint = (margin: number) => {
    for (let tries = 0; tries < 60; tries++) {
      const z = AQUARIUM.z0 + rand() * (AQUARIUM.z1 - AQUARIUM.z0);
      const y = y0 + rand() * (y1 - y0);
      if (insideAquarium(z, y, margin)) return { z, y };
    }
    return { z: 2.9, y: 4.3 };
  };
  for (let i = 0; i < 130; i++) {
    const { z, y } = insidePoint(0.16);
    const r = 0.08 + rand() * 0.16;
    const rock = new THREE.IcosahedronGeometry(r, 0);
    rock.scale(0.55, 0.8 + rand() * 0.5, 1);
    rock.rotateY(rand() * Math.PI);
    reef.add(place(rock, cx + (rand() - 0.5) * (x1 - x0 - 0.35), y, z), tint(rockTints[i % rockTints.length], 0.8 + rand() * 0.45));
  }
  [-1, 1].forEach((side) => {
    const faceX = cx + side * ((x1 - x0) / 2 - 0.13);
    for (let i = 0; i < 52; i++) {
      const { z, y } = insidePoint(0.2);
      const color = tint(coralTints[Math.floor(rand() * coralTints.length)], 0.85 + rand() * 0.4);
      const kind = i % 5;
      if (kind === 0) {
        const fan = new THREE.CircleGeometry(0.12 + rand() * 0.11, 9);
        fan.scale(1, 1.25, 1);
        fan.rotateY(Math.PI / 2 + (rand() - 0.5) * 0.5);
        reef.add(place(fan, faceX, y, z), color);
      } else if (kind === 1) {
        for (let b = 0; b < 5; b++) {
          const branch = new THREE.CylinderGeometry(0.008, 0.016, 0.16 + rand() * 0.14, 5);
          branch.translate(0, 0.09, 0);
          branch.rotateZ(side * (0.5 + rand() * 0.6));
          branch.rotateY(rand() * Math.PI * 2);
          reef.add(place(branch, faceX, y, z), color);
        }
      } else if (kind === 2) {
        const plate = new THREE.CylinderGeometry(0.1 + rand() * 0.09, 0.07, 0.025, 10);
        plate.rotateZ(side * (0.7 + rand() * 0.5));
        reef.add(place(plate, faceX, y, z), color);
      } else if (kind === 3) {
        const mound = new THREE.SphereGeometry(0.075, 9, 7);
        mound.scale(0.6, 1, 1);
        reef.add(place(mound, faceX, y, z), color);
        for (let t = 0; t < 7; t++) {
          const tentacle = new THREE.ConeGeometry(0.011, 0.09, 5);
          tentacle.translate(0, 0.045, 0);
          tentacle.rotateZ(side * (1.1 + rand() * 0.5));
          tentacle.rotateY((t / 7) * Math.PI * 2);
          reef.add(place(tentacle, faceX, y, z), color);
        }
      } else {
        for (let t = 0; t < 3; t++) {
          const tube = new THREE.CylinderGeometry(0.02, 0.028, 0.14 + rand() * 0.16, 7, 1, true);
          tube.rotateZ((rand() - 0.5) * 0.35);
          reef.add(place(tube, faceX, y + (rand() - 0.5) * 0.08, z + (rand() - 0.5) * 0.1), color);
        }
      }
    }
  });
  const reefMesh = new THREE.Mesh(
    reef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  reefMesh.name = 'staircase tank reef and coral';
  group.add(reefMesh);

  // ---------- water and thin flat glass, both faces plus floor/top ----------
  const shape = new THREE.Shape(AQUARIUM_OUTLINE.map(([z, y]) => new THREE.Vector2(z, y)));
  const waterGeo = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 0.04, bevelEnabled: false });
  waterGeo.rotateY(-Math.PI / 2); // shape x -> world z, extrusion -> -x
  waterGeo.translate(x1 - 0.02, 0, 0);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2f9db4, transparent: true, opacity: 0.07, roughness: 0.12, depthWrite: false });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.name = 'staircase tank water, one volume';
  water.renderOrder = 4;
  water.raycast = () => {};
  group.add(water);
  // Clear frameless glass, tinted to match the teal epoxy floor/wall
  // design so the tank blends seamlessly into the wall and floor it's
  // built into — minimal tint, fish and reef stay crisp, no tiger print
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa9dde0,
    transparent: true,
    opacity: 0.05,
    roughness: 0.02,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  [x0 + 0.005, x1 - 0.005].forEach((x) => {
    const paneGeo = new THREE.ShapeGeometry(shape);
    paneGeo.rotateY(-Math.PI / 2);
    paneGeo.translate(x, 0, 0);
    const pane = new THREE.Mesh(paneGeo, glassMat);
    pane.name = 'staircase tank thin flat glass face';
    pane.renderOrder = 7;
    pane.raycast = () => {};
    group.add(pane);
  });
  // Glass in the floor under the low segment and in the roof over the top
  // segment, flush with the floor/roof glass sections cut round them in
  // buildArchitecture: the showroom sees up through the floor, the rooftop
  // sees down through the deck, same one tank.
  const floorGlass = box(x1 - x0, 0.03, 3.92 - 1.92, glassMat, cx, y0 - 0.005, (1.92 + 3.92) / 2);
  floorGlass.name = 'tank glass in the loft floor, over the showroom';
  floorGlass.renderOrder = 7;
  floorGlass.castShadow = floorGlass.receiveShadow = false;
  const roofGlass = box(x1 - x0, 0.03, 1.68 + 0.92, glassMat, cx, y1 + 0.005, (1.68 - 0.92) / 2);
  roofGlass.name = 'tank glass in the roof floor, under the rooftop';
  roofGlass.renderOrder = 7;
  roofGlass.castShadow = roofGlass.receiveShadow = false;
  // No mullions: the big faces are single clear frameless panes
  // Light bars along the low and top segments, blue spill both sides
  const lightBar = (z: number, y: number, long: number) => {
    const barMesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.3, 0.025, long), new THREE.MeshBasicMaterial({ color: 0xbfeaff }));
    barMesh.position.set(cx, y, z);
    group.add(barMesh);
  };
  lightBar(3.35, 4.9, 1.1);
  lightBar(0.35, y1 - 0.06, 2.4);
  const spill = new THREE.PointLight(0x2fa8d8, 3.2, 7, 1.7);
  spill.position.set(x0 - 0.4, 5.25, 1.6);
  group.add(spill);
  const spillEast = new THREE.PointLight(0x2fa8d8, 1.8, 5.5, 1.8);
  spillEast.position.set(x1 + 0.4, 5.25, 1.6);
  group.add(spillEast);

  // ---------- the carved runs: ceiling arm, right-wall frame, doorway ----------
  // Same one tank, same frameless clear teal glass and pour lining (no
  // tiger inside, no gold, no steel). Water volume per run, single-face
  // glass sheets on the room faces (never a transparent box), polished
  // edges and the soft blue glow line round each run. The calendar/tour
  // map frame opening and the closet doorway opening stay completely
  // clear — nothing is drawn over either.
  const glowMatRun = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.8 });
  const sheet = (w: number, h: number, x: number, y: number, z: number, rotY: number, rotX = 0) => {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    pane.position.set(x, y, z);
    pane.rotation.set(rotX, rotY, 0);
    pane.renderOrder = 7;
    pane.raycast = () => {};
    group.add(pane);
    return pane;
  };
  TANK_RUNS.forEach((b) => {
    const w = b.x1 - b.x0;
    const h = b.y1 - b.y0;
    const d = b.z1 - b.z0;
    const mx = (b.x0 + b.x1) / 2;
    const my = (b.y0 + b.y1) / 2;
    const mz = (b.z0 + b.z1) / 2;
    const vol = box(w - 0.02, h - 0.02, d - 0.02, waterMat, mx, my, mz);
    vol.name = `${b.name}, one tank water`;
    vol.renderOrder = 4;
    vol.castShadow = vol.receiveShadow = false;
    vol.raycast = () => {};
    // Pour lining on the floor of each run, teal swirl, no tiger print
    const lining = box(w - 0.03, 0.035, d - 0.03, pour, mx, b.y0 + 0.02, mz);
    lining.name = `${b.name} lining, teal epoxy swirl, no tiger print`;
    lining.castShadow = false;
    // Glass sheets on the room faces only: a face whose centre sits
    // inside another run (or the main tank) is a junction, not a wall —
    // no pane there, so sections join with no seam or break between them
    const joined = (x: number, y: number, z: number) =>
      TANK_RUNS.some((o) => o !== b && x > o.x0 - 0.01 && x < o.x1 + 0.01 && y > o.y0 - 0.01 && y < o.y1 + 0.01 && z > o.z0 - 0.01 && z < o.z1 + 0.01) ||
      insideTank(x, y, z, -0.01) && x >= AQUARIUM.x0 && x <= AQUARIUM.x1 && insideAquarium(z, y, -0.01);
    if (!joined(b.x0, my, mz)) sheet(d, h, b.x0 + 0.004, my, mz, -Math.PI / 2).name = `${b.name} glass`;
    if (!joined(b.x1, my, mz)) sheet(d, h, b.x1 - 0.004, my, mz, Math.PI / 2).name = `${b.name} glass`;
    if (!joined(mx, my, b.z0)) sheet(w, h, mx, my, b.z0 + 0.004, Math.PI).name = `${b.name} glass`;
    if (!joined(mx, my, b.z1)) sheet(w, h, mx, my, b.z1 - 0.004, 0).name = `${b.name} glass`;
    if (!joined(mx, b.y0, mz)) sheet(w, d, mx, b.y0 + 0.004, mz, 0, Math.PI / 2).name = `${b.name} glass underside`;
    if (!joined(mx, b.y1, mz)) sheet(w, d, mx, b.y1 - 0.004, mz, 0, -Math.PI / 2).name = `${b.name} glass top`;
    // Polished frameless edges + glow line round the room-facing rim
    const corners: THREE.Vector3[] = [];
    [b.x0, b.x1].forEach((x) => [b.y0, b.y1].forEach((y) => [b.z0, b.z1].forEach((z) => corners.push(new THREE.Vector3(x, y, z)))));
    const edgePairs: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    edgePairs.forEach(([a, c]) => {
      const mid = corners[a].clone().add(corners[c]).multiplyScalar(0.5);
      if (joined(mid.x, mid.y, mid.z)) return; // junction edge: no seam bar across the join
      const e = bar(corners[a], corners[c], 0.02);
      e.name = `${b.name} polished frameless glass edge`;
      e.renderOrder = 7;
      e.castShadow = false;
    });
    const glow = bar(new THREE.Vector3(b.x0 - 0.015, b.y0, b.z0), new THREE.Vector3(b.x0 - 0.015, b.y0, b.z1), 0.01, glowMatRun);
    glow.name = `${b.name} soft blue glow edge, frameless`;
    glow.castShadow = false;
  });
  // The sloped ceiling slab over the climb: water between two sloped
  // glass sheets following the stair slope overhead, polished edges.
  {
    const c = STAIR_CEILING;
    const segs = 12;
    const slabStrip = (yOff: number, mat: THREE.Material, name: string) => {
      const pos: number[] = [];
      const idx: number[] = [];
      for (let j = 0; j <= segs; j++) {
        const z = c.z0 + ((c.z1 - c.z0) * j) / segs;
        const y = stairCeilingBottom(z) + yOff;
        pos.push(c.x0, y, z, c.x1, y, z);
      }
      for (let j = 0; j < segs; j++) {
        const k = j * 2;
        idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.renderOrder = mat === waterMat ? 4 : 7;
      mesh.raycast = () => {};
      group.add(mesh);
    };
    slabStrip(0.01, glassMat, 'tank ceiling glass over the stairs, frameless');
    slabStrip(c.thick / 2, waterMat, 'tank ceiling water over the stairs, one tank');
    slabStrip(c.thick - 0.01, glassMat, 'tank ceiling glass over the stairs, frameless');
    [c.x0, c.x1].forEach((x) => {
      [0, c.thick].forEach((off) => {
        const e = bar(
          new THREE.Vector3(x, stairCeilingBottom(c.z0) + off, c.z0),
          new THREE.Vector3(x, stairCeilingBottom(c.z1) + off, c.z1),
          0.02
        );
        e.name = 'tank ceiling polished frameless glass edge over the stairs';
        e.renderOrder = 7;
        e.castShadow = false;
      });
    });
  }
  // A little reef in the new runs so they read as the same tank
  const runReef = new Joiner();
  TANK_RUNS.forEach((b, bi) => {
    const n = Math.max(3, Math.round((b.x1 - b.x0 + b.z1 - b.z0) * 4));
    for (let i = 0; i < n; i++) {
      const r = 0.045 + rand() * 0.07;
      const rock = new THREE.IcosahedronGeometry(r, 0);
      rock.scale(0.7, 0.8, 1);
      runReef.add(
        place(
          rock,
          b.x0 + 0.09 + rand() * Math.max(0.01, b.x1 - b.x0 - 0.18),
          b.y0 + 0.06 + rand() * Math.max(0.01, Math.min(0.3, b.y1 - b.y0 - 0.15)),
          b.z0 + 0.09 + rand() * Math.max(0.01, b.z1 - b.z0 - 0.18)
        ),
        tint(coralTints[(bi + i) % coralTints.length], 0.85 + rand() * 0.4)
      );
    }
  });
  const runReefMesh = new THREE.Mesh(
    runReef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  runReefMesh.name = 'tank ceiling, right-wall and doorway reef and coral';
  group.add(runReefMesh);

  // ---------- tank walls both sides of the stairs + under the stairs ----------
  // Sloped water prisms: shape in the z-y plane extruded across x, single
  // glass sheets on both faces (never a transparent box), polished
  // frameless edges, pour lining along the bottom, reef inside. No gold,
  // no steel, no tiger print inside — same finish as the rest of the tank.
  const prism = (outline: [number, number][], x0: number, x1: number, name: string) => {
    const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
    const volGeo = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 0.02, bevelEnabled: false });
    volGeo.rotateY(-Math.PI / 2);
    volGeo.translate(x1 - 0.01, 0, 0);
    const vol = new THREE.Mesh(volGeo, waterMat);
    vol.name = `${name}, one tank water`;
    vol.renderOrder = 4;
    vol.raycast = () => {};
    group.add(vol);
    [x0 + 0.004, x1 - 0.004].forEach((x) => {
      const paneGeo = new THREE.ShapeGeometry(shape);
      paneGeo.rotateY(-Math.PI / 2);
      paneGeo.translate(x, 0, 0);
      const pane = new THREE.Mesh(paneGeo, glassMat);
      pane.name = `${name} glass`;
      pane.renderOrder = 7;
      pane.raycast = () => {};
      group.add(pane);
    });
    outline.forEach(([az, ay], i) => {
      const [bz, by] = outline[(i + 1) % outline.length];
      [x0, x1].forEach((x) => {
        const e = bar(new THREE.Vector3(x, ay, az), new THREE.Vector3(x, by, bz), 0.02);
        e.name = `${name} polished frameless glass edge`;
        e.renderOrder = 7;
        e.castShadow = false;
      });
    });
    const glow = bar(
      new THREE.Vector3((x0 + x1) / 2, outline[1][1], outline[1][0]),
      new THREE.Vector3((x0 + x1) / 2, outline[2][1], outline[2][0]),
      0.012,
      glowMatRun
    );
    glow.name = `${name} soft blue glow edge, frameless`;
    glow.castShadow = false;
  };
  const wallOutline: [number, number][] = [
    [3.02, stairWallBottom(3.02)],
    [3.02, stairWallTop(3.02)],
    [1.55, stairWallTop(1.55)],
    [0.92, 7.08],
  ];
  STAIR_TANK_WALLS.forEach((w) => prism(wallOutline, w.x0, w.x1, w.name));
  prism(
    [
      [UNDER_STAIRS.z1, UNDER_STAIRS.y0],
      [UNDER_STAIRS.z1, roofStairY(UNDER_STAIRS.z1) - 0.08],
      [UNDER_STAIRS.z0, roofStairY(UNDER_STAIRS.z0) - 0.08],
      [UNDER_STAIRS.z0, UNDER_STAIRS.y0],
    ],
    UNDER_STAIRS.x0,
    UNDER_STAIRS.x1,
    'tank under the staircase'
  );
  // Pour lining on the loft floor under the stairs, teal swirl, no tiger
  const underLining = box(UNDER_STAIRS.x1 - UNDER_STAIRS.x0 - 0.03, 0.035, UNDER_STAIRS.z1 - UNDER_STAIRS.z0 - 0.03, pour, (UNDER_STAIRS.x0 + UNDER_STAIRS.x1) / 2, UNDER_STAIRS.y0 + 0.02, (UNDER_STAIRS.z0 + UNDER_STAIRS.z1) / 2);
  underLining.name = 'tank under the staircase lining, teal epoxy swirl, no tiger print';
  underLining.castShadow = false;
  // Reef in the side walls and under the stairs, same coral as the tank
  const stairReef = new Joiner();
  for (let i = 0; i < 70; i++) {
    const z = 1.05 + rand() * 1.85;
    const under = i % 2 === 0;
    const y = under
      ? UNDER_STAIRS.y0 + 0.08 + rand() * Math.max(0.05, roofStairY(z) - UNDER_STAIRS.y0 - 0.35)
      : stairWallBottom(z) + 0.1 + rand() * Math.max(0.05, stairWallTop(z) - stairWallBottom(z) - 0.25);
    const x = under
      ? UNDER_STAIRS.x0 + 0.1 + rand() * (UNDER_STAIRS.x1 - UNDER_STAIRS.x0 - 0.2)
      : STAIR_TANK_WALLS[i % 2].x0 + 0.07 + rand() * 0.12;
    const rock = new THREE.IcosahedronGeometry(0.04 + rand() * 0.06, 0);
    rock.scale(0.7, 0.85, 1);
    stairReef.add(place(rock, x, y, z), tint(coralTints[i % coralTints.length], 0.85 + rand() * 0.4));
  }
  const stairReefMesh = new THREE.Mesh(
    stairReef.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, emissive: 0x0d2f47, emissiveIntensity: 0.72 })
  );
  stairReefMesh.name = 'tank stair walls and under-stair reef and coral';
  group.add(stairReefMesh);

  // ---------- the dry glass straw over the climb ----------
  // Thin flat frameless glass sides and top following the slope, polished
  // glow edges at foot and head. Dry: no water, no fish — the one tank beside
  // it is the only water. Inner width clears both handrails.
  const TUN = { xWest: -0.52, xEast: 0.54, h: 2.0, zFoot: 3.18, zHead: 1.85 };
  const stairY = (z: number) => 3.6 + ((3.0 - z) / (3.0 - 0.95)) * (7.18 - 3.6);
  const topY = (z: number) => Math.max(stairY(z), 3.6) + 0.12 + TUN.h;
  const botY = (z: number) => Math.max(3.58, stairY(z) - 0.18);
  const quadStrip = (a: (z: number) => THREE.Vector3, b: (z: number) => THREE.Vector3) => {
    const segs = 14;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= segs; j++) {
      const z = TUN.zHead + ((TUN.zFoot - TUN.zHead) * j) / segs;
      const pa = a(z);
      const pb = b(z);
      pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    }
    for (let j = 0; j < segs; j++) {
      const k = j * 2;
      idx.push(k, k + 2, k + 1, k + 2, k + 3, k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, glassMat);
    mesh.name = 'dry glass straw canopy over the steps';
    mesh.renderOrder = 7;
    mesh.raycast = () => {};
    group.add(mesh);
  };
  [TUN.xWest, TUN.xEast].forEach((x) =>
    quadStrip(
      (z) => new THREE.Vector3(x, botY(z), z),
      (z) => new THREE.Vector3(x, topY(z), z)
    )
  );
  quadStrip(
    (z) => new THREE.Vector3(TUN.xWest, topY(z), z),
    (z) => new THREE.Vector3(TUN.xEast, topY(z), z)
  );
  const strawGlow = new THREE.MeshBasicMaterial({ color: 0x7fd4f2, transparent: true, opacity: 0.8 });
  [TUN.xWest, TUN.xEast].forEach((x) => {
    bar(new THREE.Vector3(x, topY(TUN.zFoot), TUN.zFoot), new THREE.Vector3(x, topY(TUN.zHead), TUN.zHead), 0.02, strawGlow).castShadow = false;
    bar(new THREE.Vector3(x, botY(TUN.zFoot), TUN.zFoot), new THREE.Vector3(x, botY(TUN.zHead), TUN.zHead), 0.02, strawGlow).castShadow = false;
  });
  [TUN.zFoot, TUN.zHead].forEach((z) => {
    [TUN.xWest, TUN.xEast].forEach((x) =>
      bar(new THREE.Vector3(x, botY(z), z), new THREE.Vector3(x, topY(z), z), 0.022, strawGlow).castShadow = false
    );
    bar(new THREE.Vector3(TUN.xWest, topY(z), z), new THREE.Vector3(TUN.xEast, topY(z), z), 0.022, strawGlow).castShadow = false;
  });

  // ---------- fish: one instanced mesh, the WHOLE rectangle ----------
  const fishBody = new Joiner();
  const bodyGeo = new THREE.SphereGeometry(0.045, 10, 8);
  bodyGeo.scale(0.45, 0.85, 1.9);
  fishBody.add(bodyGeo, tint(0xffffff));
  const tailGeo = new THREE.ConeGeometry(0.045, 0.07, 6);
  tailGeo.scale(0.18, 1, 1);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.translate(0, 0, -0.11);
  fishBody.add(tailGeo, tint(0xffffff, 0.82));
  const finGeo = new THREE.ConeGeometry(0.03, 0.05, 5);
  finGeo.scale(0.16, 1, 1);
  finGeo.translate(0, 0.055, -0.01);
  fishBody.add(finGeo, tint(0xffffff, 0.9));
  const fishMesh = new THREE.InstancedMesh(
    fishBody.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x16293a, emissiveIntensity: 0.85 }),
    FISH
  );
  fishMesh.name = 'staircase tank fish, whole rectangle';
  fishMesh.frustumCulled = false;
  const fishTints = [0xffd23c, 0x2a6fe8, 0xff7a1a, 0x9b4de8, 0x2fd4c4, 0xff6fa5, 0xf2f2f2, 0x3ce86a];
  // Waypoint zones round the whole connected tank in swim order: main
  // staircase volume, ceiling arm east, frame round the calendar/tour
  // map, over the closet wall, frame round the doorway, back along the
  // frame and ceiling, down the diagonal to the low segment, and up
  // again. Fish cycle through every zone, so each fish traverses the
  // ceiling, right wall and doorway runs, never confined to a section.
  // Zone = [x0, x1, y0, y1, z0, z1]
  const ZONES: [number, number, number, number, number, number][] = [
    [0.78, 1.57, 6.0, 6.72, -0.75, 1.45], // top segment, extending right
    [1.8, 2.45, 6.52, 6.82, 1.0, 3.4], // ceiling arm east
    [4.5, 5.45, 6.52, 6.82, 3.0, 4.05], // ceiling run, east end
    [5.37, 5.53, 6.08, 6.4, 4.55, 5.45], // frame over calendar/map, east end
    [5.37, 5.53, 5.15, 5.9, 5.37, 5.55], // frame beside the tour map, upper
    [4.75, 5.45, 6.12, 6.42, 5.07, 5.25], // ceiling over the closet wall, east
    [3.3, 4.05, 6.12, 6.42, 5.07, 5.25], // ceiling over the closet wall, west
    [3.2, 3.4, 5.95, 6.4, 6.85, 7.55], // frame over the doorway, far end
    [3.2, 3.4, 4.0, 5.35, 7.49, 7.63], // frame beside the doorway, far side
    [3.2, 3.4, 5.95, 6.4, 5.95, 6.8], // frame over the doorway, back
    [3.2, 3.4, 4.0, 5.35, 5.49, 5.63], // frame beside the doorway, near side
    [3.3, 4.05, 6.12, 6.42, 5.07, 5.25], // back over the closet wall
    [4.75, 5.45, 6.12, 6.42, 5.07, 5.25],
    [5.37, 5.53, 6.08, 6.4, 4.55, 5.45], // frame over calendar/map again
    [5.37, 5.53, 4.15, 5.6, 5.37, 5.55], // down beside the tour map
    [5.37, 5.53, 3.6, 3.78, 4.55, 5.45], // frame under calendar/map, east
    [4.55, 5.4, 3.25, 3.46, 3.0, 4.0], // down into the floor run, east end
    [3.0, 4.05, 3.25, 3.46, 3.0, 4.0], // underfoot across the room
    [1.85, 2.7, 3.25, 3.46, 3.0, 4.0], // floor run, west end by the stairs
    [3.0, 4.05, 3.25, 3.46, 3.0, 4.0], // back underfoot
    [4.55, 5.4, 3.25, 3.46, 3.0, 4.0], // floor run east end again
    [5.37, 5.53, 3.6, 3.78, 1.88, 2.65], // frame under calendar/map, west
    [5.37, 5.53, 4.15, 5.6, 1.77, 1.95], // up beside the live calendar
    [5.37, 5.53, 6.08, 6.4, 1.88, 2.65], // frame over calendar/map, west end
    [2.8, 3.7, 6.52, 6.82, 3.0, 4.05], // ceiling run back west
    [1.8, 2.45, 6.52, 6.82, 1.0, 3.4], // ceiling arm back
    [0.78, 1.57, 6.0, 6.72, -0.75, 1.45], // top segment again
    [0.78, 1.57, 3.85, 4.75, 2.55, 3.75], // low segment at the stair foot
    [0.62, 0.76, 3.95, 4.4, 2.55, 2.95], // right tank wall, low
    [0.62, 0.76, 5.15, 5.85, 1.95, 2.3], // right tank wall, mid climb
    [-0.35, 0.45, 5.5, 6.5, 1.08, 1.45], // under the stairs, head end
    [-0.4, 0.45, 3.95, 4.65, 2.05, 2.4], // under the stairs, mid
    [-0.74, -0.62, 5.15, 5.85, 1.95, 2.3], // left tank wall, mid climb
    [-0.74, -0.62, 3.95, 4.4, 2.55, 2.95], // left tank wall, low
    [-0.35, 0.45, 3.78, 4.15, 2.35, 2.75], // under the stairs, back toward the foot
    [0.62, 0.76, 3.95, 4.4, 2.55, 2.95], // right tank wall again
    [0.78, 1.57, 3.85, 4.75, 2.55, 3.75], // back into the low segment
    [0.38, 0.7, 5.9, 6.3, 3.62, 3.9], // riser into the stair ceiling
    [-0.35, 0.5, 5.85, 6.02, 2.95, 3.3], // ceiling slab over the climb
    [0.38, 0.7, 5.9, 6.3, 3.62, 3.9], // back down the riser
    [0.78, 1.57, 3.85, 4.75, 2.55, 3.75], // low segment again
    [0.78, 1.57, 4.6, 6.05, 1.15, 2.45], // diagonal up again
  ];
  // The museum wall aquarium's own school cycles its whole rectangle
  const MUSEUM_ZONES: [number, number, number, number, number, number][] = [
    [-3.58, -3.4, 5.6, 6.25, 4.85, 5.7],
    [-3.58, -3.4, 4.6, 5.5, 5.15, 5.75],
    [-3.58, -3.4, 3.9, 4.6, 4.85, 5.7],
    [-3.58, -3.4, 4.6, 5.5, 4.8, 5.35],
  ];
  const waypoint = (zone: number, zones: [number, number, number, number, number, number][] = ZONES) => {
    const [zx0, zx1, zy0, zy1, zz0, zz1] = zones[zone % zones.length];
    for (let tries = 0; tries < 40; tries++) {
      const p = new THREE.Vector3(
        zx0 + rand() * (zx1 - zx0),
        zy0 + rand() * (zy1 - zy0),
        zz0 + rand() * (zz1 - zz0)
      );
      if (insideTank(p.x, p.y, p.z, 0.05)) return p;
    }
    for (let a = 0; a <= 4; a++)
      for (let b = 0; b <= 4; b++)
        for (let c = 0; c <= 4; c++) {
          const p = new THREE.Vector3(zx0 + ((zx1 - zx0) * a) / 4, zy0 + ((zy1 - zy0) * b) / 4, zz0 + ((zz1 - zz0) * c) / 4);
          if (insideTank(p.x, p.y, p.z, 0.05)) return p;
        }
    return zones === MUSEUM_ZONES ? new THREE.Vector3(-3.49, 5.05, 5.28) : new THREE.Vector3(cx, 4.3, 2.9);
  };
  interface Fish {
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    target: THREE.Vector3;
    zone: number;
    zones: [number, number, number, number, number, number][];
    phase: number;
    size: number;
    speed: number;
  }
  const fish: Fish[] = Array.from({ length: FISH }, (_, i) => {
    fishMesh.setColorAt(i, new THREE.Color(fishTints[i % fishTints.length]));
    const zones = i < 44 ? ZONES : MUSEUM_ZONES;
    const zone = i % zones.length;
    const start = waypoint(zone, zones);
    return {
      pos: start,
      vel: new THREE.Vector3(0, 0, i % 2 ? 0.12 : -0.12),
      target: waypoint(zone + 1, zones),
      zone: zone + 1,
      zones,
      phase: rand() * Math.PI * 2,
      size: 0.75 + rand() * 0.9,
      speed: 0.22 + rand() * 0.2,
    };
  });
  if (fishMesh.instanceColor) fishMesh.instanceColor.needsUpdate = true;
  group.add(fishMesh);

  // Food flakes, dropped in the low segment when he's fed them
  const flakeMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.022, 0.006, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xffa83a }),
    FLAKES
  );
  flakeMesh.name = 'staircase tank fish food';
  flakeMesh.frustumCulled = false;
  const flakes = Array.from({ length: FLAKES }, () => ({ pos: new THREE.Vector3(), live: false }));
  group.add(flakeMesh);
  let fed = -Infinity;
  group.userData.feed = () => {
    fed = performance.now() / 1000;
    flakes.forEach((f) => {
      f.live = true;
      f.pos.set(cx + (rand() - 0.5) * (x1 - x0 - 0.3), 4.82 - rand() * 0.1, 3.3 + (rand() - 0.5) * 0.6);
    });
  };

  // ---------- bubbles rising through the whole tank ----------
  const bubbleMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.011, 7, 6),
    new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.55, depthWrite: false }),
    BUBBLES
  );
  bubbleMesh.name = 'staircase tank bubbles';
  bubbleMesh.frustumCulled = false;
  bubbleMesh.renderOrder = 5;
  const bubbleHome = () => {
    // Half in the main staircase volume, half spread through the carved
    // ceiling / right-wall / doorway runs
    if (rand() < 0.4) {
      const { z, y } = insidePoint(0.14);
      return { x: cx + (rand() - 0.5) * (x1 - x0 - 0.2), z, y };
    }
    if (rand() < 0.35) {
      const z = 1.1 + rand() * 1.8;
      return {
        x: UNDER_STAIRS.x0 + 0.1 + rand() * (UNDER_STAIRS.x1 - UNDER_STAIRS.x0 - 0.2),
        z,
        y: UNDER_STAIRS.y0 + 0.1 + rand() * Math.max(0.05, roofStairY(z) - UNDER_STAIRS.y0 - 0.4),
      };
    }
    const b = TANK_RUNS[Math.floor(rand() * TANK_RUNS.length)];
    return {
      x: b.x0 + 0.08 + rand() * Math.max(0.01, b.x1 - b.x0 - 0.16),
      z: b.z0 + 0.08 + rand() * Math.max(0.01, b.z1 - b.z0 - 0.16),
      y: b.y0 + 0.08 + rand() * Math.max(0.01, Math.min(0.4, b.y1 - b.y0 - 0.16)),
    };
  };
  const bubbles = Array.from({ length: BUBBLES }, () => ({
    ...bubbleHome(),
    speed: 0.22 + rand() * 0.3,
    wobble: rand() * Math.PI * 2,
  }));
  group.add(bubbleMesh);

  // Swim and rise only while drawn and near the house: throttled to
  // ~30fps, frozen when the camera is out in Nashville.
  const dummy = new THREE.Object3D();
  const steer = new THREE.Vector3();
  let last = 0;
  let lastT = performance.now() / 1000;
  const swim = (camera: THREE.PerspectiveCamera) => {
    const now = performance.now();
    if (now - last < 33) return;
    const t = now / 1000;
    const dt = Math.min(0.1, t - lastT);
    last = now;
    lastT = t;
    if (camera.position.distanceTo(new THREE.Vector3(cx, 5.27, 1.5)) > 19) return;
    const eating = t - fed < MEAL;
    flakes.forEach((f, i) => {
      if (!eating) f.live = false;
      if (f.live) f.pos.y = Math.max(y0 + 0.16, f.pos.y - 0.05 * dt);
      dummy.position.copy(f.pos);
      dummy.rotation.set(0, i + t, 0);
      dummy.scale.setScalar(f.live ? 1 : 0);
      dummy.updateMatrix();
      flakeMesh.setMatrixAt(i, dummy.matrix);
    });
    flakeMesh.instanceMatrix.needsUpdate = true;
    fish.forEach((f, i) => {
      const food = eating && f.zones === ZONES ? flakes[i % FLAKES] : undefined;
      const goal = food?.live ? food.pos : f.target;
      steer.copy(goal).sub(f.pos);
      const dist = steer.length();
      if (!food?.live && dist < 0.22) {
        f.zone = (f.zone + 1) % f.zones.length;
        f.target = waypoint(f.zone, f.zones);
      }
      if (food?.live && dist < 0.09) food.live = false;
      // Steer toward the goal across the whole volume; the tank outline is
      // the only bound, checked every tick so no fish leaves the rectangle
      steer.normalize().multiplyScalar(f.speed);
      f.vel.lerp(steer, Math.min(1, dt * 1.6));
      const next = f.pos.clone().addScaledVector(f.vel, dt);
      if (insideTank(next.x, next.y, next.z, 0.04)) {
        f.pos.copy(next);
      } else {
        // Slide along the glass: every axis that stays in the water moves,
        // else turn for a new waypoint. The bound is the whole connected
        // tank, every carved run included.
        let slid = false;
        if (insideTank(next.x, f.pos.y, f.pos.z, 0.04)) { f.pos.x = next.x; slid = true; }
        if (insideTank(f.pos.x, next.y, f.pos.z, 0.04)) { f.pos.y = next.y; slid = true; }
        if (insideTank(f.pos.x, f.pos.y, next.z, 0.04)) { f.pos.z = next.z; slid = true; }
        if (!slid) {
          // Retarget the same zone: skipping ahead would strand a fish
          // on the wrong side of a connector run
          f.target = waypoint(f.zone, f.zones);
          f.vel.multiplyScalar(-0.4);
        }
      }
      dummy.position.copy(f.pos);
      dummy.position.y += Math.sin(t * 1.6 + f.phase) * 0.02;
      dummy.lookAt(f.pos.clone().add(f.vel));
      dummy.rotateZ(Math.sin(t * 7 + f.phase) * 0.14);
      dummy.scale.setScalar(f.size);
      dummy.updateMatrix();
      fishMesh.setMatrixAt(i, dummy.matrix);
    });
    fishMesh.instanceMatrix.needsUpdate = true;
    bubbles.forEach((b, i) => {
      b.y += b.speed * dt;
      if (!insideTank(b.x, b.y, b.z, 0.06)) Object.assign(b, bubbleHome());
      dummy.position.set(b.x + Math.sin(t * 3 + b.wobble) * 0.012, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.7 + ((i * 37) % 10) / 14);
      dummy.updateMatrix();
      bubbleMesh.setMatrixAt(i, dummy.matrix);
    });
    bubbleMesh.instanceMatrix.needsUpdate = true;
  };
  fishMesh.onBeforeRender = (_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, camera: THREE.PerspectiveCamera) => swim(camera);
  // One still frame of fish spread through the whole tank, alive before the first tick
  swim(new THREE.PerspectiveCamera());
  return group;
}
