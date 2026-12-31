/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, seeded, tint, type Tint } from '../squads/shapes';
import { ATTIC } from './houseSize';
import { softBox } from './softBox';

export interface AtticHandle {
  /** Floor, furniture, ladders, secret panel — stays in cutaway */
  group: THREE.Group;
  /** Pitched shell, gables and beams — goes with the roof in cutaway */
  overhead: THREE.Group;
  /** Secret bookshelf panel in the closet corner (tappable) */
  entrance: THREE.Group;
  /** Secret passage door + corridor under the deck to the VIP flip couch (tappable) */
  passage: THREE.Group;
  /** Cozy perch in the attic (tappable) */
  seat: THREE.Group;
  obstacles: THREE.Object3D[];
  glowMaterials: THREE.MeshStandardMaterial[];
  /** Slide the secret panel / passage door, 0 shut .. 1 open */
  setOpen: (entrance: number, passage: number) => void;
}

/**
 * The secret attic over the walk-in closet, between Biggs's room and the
 * rooftop. Cozy storage under a pitched shell: beams, crates, memorabilia,
 * a round window, string lights. In by the secret bookshelf panel and
 * ladder in the closet corner (code pad — VIP members get the code), out
 * by the ladder and hatch onto the south edge of the rooftop deck.
 * Phone-light: two vertex-colour materials, no new point lights.
 */
export function buildAttic(): AtticHandle {
  const group = new THREE.Group();
  group.name = 'Secret attic';
  group.userData.navPassable = true; // attic nav solids are hand-listed in villaNav
  const overhead = new THREE.Group();
  overhead.name = 'Secret attic shell';
  overhead.userData.navPassable = true;
  const obstacles: THREE.Object3D[] = [];
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.04 });
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xcfe8ee,
    transparent: true,
    opacity: 0.32,
    roughness: 0.08,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    emissive: 0xffc978,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });

  const ink = tint(0x1b1f26);
  const walnut = tint(0x6a452b);
  const darkWood = tint(0x4a2f1d);
  const oak = tint(0x9a6b3f);
  const cream = tint(0xefe7d8);
  const teal = tint(0x12646a);
  const deepTeal = tint(0x0c3a3d);
  const red = tint(0xa31621);
  const brass = tint(0xd2a84c);
  const orange = tint(0xe2622a);
  const bulb = tint(0xfff0cf, 1.3);
  const roofTint = tint(0x24333a);
  const wallTint = tint(0xe8ddca);

  type Box = (w: number, h: number, d: number, x: number, y: number, z: number, color: Tint, round?: number, turn?: number) => void;
  const piece = (
    draw: (box: Box, join: Joiner) => void,
    { mat = paint as THREE.Material, to = group as THREE.Object3D } = {}
  ) => {
    const join = new Joiner();
    draw(
      (w, h, d, x, y, z, color, round = 0.012, turn = 0) =>
        join.add(place(softBox(w, h, d, Math.min(round, w / 3, h / 3, d / 3), 1), x, y, z, turn), color),
      join
    );
    const mesh = new THREE.Mesh(join.build(), mat);
    mesh.castShadow = mesh.receiveShadow = mat === paint;
    mesh.userData.navPassable = true;
    to.add(mesh);
    return mesh;
  };

  const { x0, x1, z0, z1, floor: F, eave, apex, entrance: EN, passage: PS } = ATTIC;
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;
  const rand = seeded(717);

  // ---------- Floor: planks round the entrance hatch (SW corner) ----------
  piece((box) => {
    // Main slab east of the hatch + strip north of it
    box(x1 - 3.82, 0.09, z1 - z0, (3.82 + x1) / 2, F - 0.045, midZ, oak, 0.004);
    box(3.82 - x0, 0.09, 6.92 - z0, (x0 + 3.82) / 2, F - 0.045, (z0 + 6.92) / 2, oak, 0.004);
    // Plank seams
    for (let x = x0 + 0.24; x < x1; x += 0.24) box(0.018, 0.012, z1 - z0 - 0.06, x, F + 0.004, midZ, darkWood, 0.002);
    // Hatch frame round the ladder hole
    box(0.06, 0.05, 0.72, 3.82, F + 0.02, EN.z, walnut, 0.004);
    box(0.6, 0.05, 0.06, 3.52, F + 0.02, 6.92, walnut, 0.004);
  });
  // Rug down the middle walk lane
  piece((box) => {
    box(1.15, 0.025, 1.7, 4.55, F + 0.014, 6.55, red, 0.01);
    box(0.95, 0.028, 1.5, 4.55, F + 0.016, 6.55, deepTeal, 0.01);
  });

  // ---------- Shell: eave walls, gables, pitched roof, beams ----------
  piece(
    (box) => {
      // Eave walls west/east up to the roof spring
      box(0.08, eave - F, z1 - z0, x0 + 0.02, (F + eave) / 2, midZ, wallTint, 0.004);
      box(0.08, eave - F, z1 - z0, x1 - 0.02, (F + eave) / 2, midZ, wallTint, 0.004);
      // Gable walls north/south up to the eave (triangles above, below)
      box(x1 - x0, eave - F, 0.08, midX, (F + eave) / 2, z0 + 0.02, wallTint, 0.004);
      box(x1 - x0, eave - F, 0.08, midX, (F + eave) / 2, z1 - 0.02, wallTint, 0.004);
    },
    { to: overhead }
  );
  // Gable triangles
  {
    const shape = new THREE.Shape();
    shape.moveTo(x0, eave);
    shape.lineTo(x1, eave);
    shape.lineTo(midX, apex);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const mat = new THREE.MeshStandardMaterial({ color: 0xe8ddca, roughness: 0.85, side: THREE.DoubleSide });
    [z0 + 0.02, z1 - 0.02].forEach((z) => {
      const tri = new THREE.Mesh(geo, mat);
      tri.position.z = z;
      tri.castShadow = tri.receiveShadow = true;
      tri.userData.navPassable = true;
      overhead.add(tri);
    });
  }
  // Pitched roof planes + ridge + rafters + collar ties
  {
    const halfSpan = (x1 - x0) / 2 + 0.14;
    const rise = apex - eave + 0.06;
    const slope = Math.hypot(halfSpan, rise);
    const angle = Math.atan2(rise, halfSpan);
    piece(
      (box, join) => {
        [-1, 1].forEach((side) => {
          join.add(
            place(new THREE.BoxGeometry(slope, 0.07, z1 - z0 + 0.24).rotateZ(-side * angle), midX + (side * halfSpan) / 2, (eave + apex) / 2 + 0.05, midZ),
            roofTint
          );
        });
        box(0.12, 0.14, z1 - z0 + 0.1, midX, apex + 0.02, midZ, darkWood, 0.01); // ridge beam
        for (let z = z0 + 0.28; z < z1; z += 0.58) {
          box(x1 - x0 - 0.1, 0.09, 0.07, midX, eave + 0.62, z, walnut, 0.008); // collar ties
          [-1, 1].forEach((side) =>
            join.add(
              place(new THREE.BoxGeometry(slope - 0.12, 0.07, 0.06).rotateZ(-side * angle), midX + (side * halfSpan) / 2, (eave + apex) / 2 - 0.03, z),
              walnut
            )
          );
        }
      },
      { to: overhead }
    );
  }
  // Round window in the south gable + small window north (to the deck)
  {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 28), paint);
    ring.position.set(midX, 7.62, z1 + 0.01);
    ring.userData.navPassable = true;
    overhead.add(ring);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.34, 28), glass);
    pane.position.set(midX, 7.62, z1 - 0.01);
    pane.renderOrder = 2;
    pane.userData.navPassable = true;
    overhead.add(pane);
    piece(
      (box) => {
        box(0.035, 0.68, 0.03, midX, 7.62, z1 + 0.01, walnut, 0.004);
        box(0.68, 0.035, 0.03, midX, 7.62, z1 + 0.01, walnut, 0.004);
        // North dormer window frame (above the exit hatch)
        box(0.62, 0.72, 0.05, midX, 7.55, z0 - 0.01, walnut, 0.008);
      },
      { to: overhead }
    );
    const northPane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), glass);
    northPane.position.set(midX, 7.55, z0 - 0.045);
    northPane.rotation.y = Math.PI;
    northPane.renderOrder = 2;
    northPane.userData.navPassable = true;
    overhead.add(northPane);
  }
  // String lights along the ridge
  piece(
    (box, join) => {
      for (let i = 0; i <= 10; i++) {
        const z = z0 + 0.22 + i * ((z1 - z0 - 0.44) / 10);
        const sag = Math.sin((i / 10) * Math.PI * 3) * 0.05;
        join.add(place(new THREE.SphereGeometry(0.032, 10, 8), midX, apex - 0.34 - Math.abs(sag), z), bulb);
      }
      box(0.015, 0.015, z1 - z0 - 0.4, midX, apex - 0.27, midZ, ink, 0.002);
    },
    { mat: shine, to: overhead }
  );
  // Warm glow strip under the ridge (lighting-remote attic zone fades it)
  {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, z1 - z0 - 0.5), glowMat);
    strip.position.set(midX, apex - 0.22, midZ);
    strip.name = 'attic room light fixture';
    strip.raycast = () => {};
    strip.userData.navPassable = true;
    overhead.add(strip);
  }

  // ---------- Storage + memorabilia along the east wall ----------
  piece((box, join) => {
    const crate = (x: number, y: number, z: number, s: number, color: Tint, turn = 0) => {
      box(s, s * 0.72, s, x, y + s * 0.36, z, color, 0.012, turn);
      box(s + 0.03, 0.045, s + 0.03, x, y + s * 0.74, z, walnut, 0.006, turn);
      box(s * 0.5, 0.09, 0.012, x, y + s * 0.42, z - s / 2 - 0.008, cream, 0.002, turn);
    };
    crate(5.22, F, 7.28, 0.62, oak, 0.06);
    crate(5.24, F + 0.47, 7.3, 0.5, teal, -0.08);
    crate(5.26, F, 6.58, 0.56, walnut, -0.04);
    crate(4.95, F, 5.72, 0.52, oak, 0.1);
    // Trunk with brass bands, south-east
    box(0.86, 0.44, 0.5, 5.05, F + 0.22, 7.32, darkWood, 0.02);
    [-0.26, 0.26].forEach((dx) => box(0.07, 0.47, 0.53, 5.05 + dx, F + 0.22, 7.32, brass, 0.006));
    box(0.14, 0.12, 0.04, 5.05, F + 0.3, 7.05, brass, 0.006);
    // Memorabilia shelf on the east wall: trophies, records, framed poster
    box(0.3, 0.04, 1.5, 5.42, F + 1.02, 6.35, walnut, 0.006);
    box(0.3, 0.04, 1.5, 5.42, F + 1.48, 6.35, walnut, 0.006);
    [5.85, 6.2, 6.55, 6.9].forEach((z, i) => {
      join.add(place(new THREE.CylinderGeometry(0.055, 0.075, 0.16, 12), 5.42, F + 1.12, z), i % 2 ? brass : orange);
      join.add(place(new THREE.SphereGeometry(0.045, 10, 8), 5.42, F + 1.24, z), brass);
    });
    [5.95, 6.3, 6.65].forEach((z) => {
      join.add(place(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 24).rotateZ(Math.PI / 2), 5.5, F + 1.68, z), ink);
      join.add(place(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 16).rotateZ(Math.PI / 2), 5.49, F + 1.68, z), red);
    });
    // Poster + gold star plaque on the south wall
    box(0.72, 0.95, 0.03, 3.95, F + 1.05, z1 - 0.09, ink, 0.006);
    box(0.62, 0.85, 0.035, 3.95, F + 1.05, z1 - 0.095, teal, 0.004);
    join.add(place(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 5).rotateX(Math.PI / 2), 4.85, F + 1.28, z1 - 0.09), brass);
    // Rolled posters + guitar case leaning in the north-east corner
    for (let i = 0; i < 3; i++)
      join.add(place(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 10).rotateZ(0.16), 5.34 - i * 0.11, F + 0.5, 5.62), i ? cream : orange);
    box(0.34, 1.05, 0.14, 5.3, F + 0.52, 6.02, ink, 0.03);
    void rand;
  });

  // ---------- Cozy perch: beanbag + cushion, north-west ----------
  const seat = new THREE.Group();
  seat.name = 'Attic perch';
  seat.userData.navPassable = true;
  piece(
    (box, join) => {
      join.add(place(new THREE.SphereGeometry(0.42, 18, 12).scale(1, 0.62, 1), 3.72, F + 0.24, 6.38), red);
      box(0.52, 0.16, 0.52, 3.72, F + 0.42, 6.33, cream, 0.05, 0.3);
      box(0.4, 0.34, 0.4, 3.58, F + 0.17, 6.92, walnut, 0.015); // side crate table
      join.add(place(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 12), 3.58, F + 0.41, 6.92), brass); // lamp base
    },
    { to: seat }
  );
  {
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.16, 14, 1, true), glowMat);
    shade.position.set(3.58, F + 0.56, 6.92);
    shade.userData.navPassable = true;
    seat.add(shade);
  }
  group.add(seat);

  // ---------- Secret entrance: bookshelf panel + ladder (closet corner) ----------
  const entrance = new THREE.Group();
  entrance.name = 'Secret attic entrance';
  entrance.userData.navPassable = true;
  const panel = new THREE.Group();
  panel.userData.noJoin = true; // slides open
  panel.position.set(3.36, 3.6, EN.z);
  piece(
    (box) => {
      box(0.07, 2.14, 0.78, 0, 1.07, 0, walnut, 0.008); // panel slab
      [0.42, 1.02, 1.62].forEach((y) => box(0.16, 0.035, 0.7, 0.07, y, 0, oak, 0.004)); // shelves
      const bookColors = [red, teal, brass, orange, deepTeal, cream];
      [0.42, 1.02, 1.62].forEach((y, row) => {
        let z = -0.3;
        for (let i = 0; i < 6; i++) {
          const w = 0.055 + ((i * 7 + row * 3) % 3) * 0.016;
          box(0.11, 0.34, w, 0.07, y + 0.19, z + w / 2, bookColors[(i + row) % bookColors.length], 0.004);
          z += w + 0.018;
        }
      });
      box(0.03, 0.2, 0.035, 0.06, 1.02, 0.33, brass, 0.004); // hidden pull
    },
    { to: panel }
  );
  entrance.add(panel);
  // Ladder behind the panel, closet floor to attic floor
  piece(
    (box) => {
      [EN.z - 0.24, EN.z + 0.24].forEach((z) => box(0.055, F - 3.6 + 0.5, 0.055, EN.x, (3.6 + F + 0.5) / 2, z, walnut, 0.006));
      for (let y = 3.92; y < F + 0.3; y += 0.3) box(0.045, 0.045, 0.48, EN.x, y, EN.z, oak, 0.006);
      // Code pad beside the panel (glowing keys)
      box(0.05, 0.34, 0.24, 3.38, 4.78, EN.z - 0.52, ink, 0.008);
    },
    { to: entrance }
  );
  piece(
    (box) => {
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 3; c++) box(0.02, 0.045, 0.045, 3.42, 4.9 - r * 0.075, EN.z - 0.59 + c * 0.07, bulb, 0.002);
    },
    { mat: shine, to: entrance }
  );
  group.add(entrance);

  // ---------- Secret passage: door + corridor under the deck to the VIP flip couch ----------
  const passage = new THREE.Group();
  passage.name = 'Attic secret passage';
  passage.userData.navPassable = true;
  const door = new THREE.Group();
  door.userData.noJoin = true; // slides open
  door.position.set(PS.x, F, z0 + 0.06);
  piece(
    (box) => {
      box(0.72, 1.72, 0.07, 0, 0.86, 0, walnut, 0.01);
      box(0.56, 1.5, 0.085, 0, 0.86, 0, deepTeal, 0.008);
      box(0.05, 0.22, 0.05, 0.27, 0.9, 0.06, brass, 0.006);
    },
    { to: door }
  );
  passage.add(door);
  piece(
    (box, join) => {
      const len = PS.z1 - PS.z0;
      const midP = (PS.z0 + PS.z1) / 2;
      // Corridor floor (soffit over Biggs's room), walls up to the deck, beams + string lights
      box(0.86, 0.09, len, PS.x, PS.floor - 0.045, midP, oak, 0.004);
      box(0.07, 7.18 - PS.floor, len, PS.x - 0.43, (PS.floor + 7.18) / 2, midP, wallTint, 0.004);
      box(0.07, 7.18 - PS.floor, len, PS.x + 0.43, (PS.floor + 7.18) / 2, midP, wallTint, 0.004);
      for (let z = PS.z0 + 0.5; z < PS.z1; z += 1.05) box(0.86, 0.08, 0.09, PS.x, 7.08, z, walnut, 0.006);
      for (let i = 0; i <= 14; i++) {
        const z = PS.z0 + 0.3 + i * ((len - 0.6) / 14);
        join.add(place(new THREE.SphereGeometry(0.03, 10, 8), PS.x, 6.98 - Math.abs(Math.sin(i * 1.7)) * 0.06, z), bulb);
      }
      // Steps up from corridor floor to attic floor at the south end
      box(0.72, 0.12, 0.34, PS.x, PS.floor + 0.06, PS.z1 - 0.55, walnut, 0.006);
      box(0.72, 0.12, 0.34, PS.x, PS.floor + 0.24, PS.z1 - 0.24, walnut, 0.006);
      // Shaft ladder under the VIP flip couch at the north end
      [PS.x - 0.24, PS.x + 0.24].forEach((x) => box(0.055, 7.62 - PS.floor, 0.055, x, (PS.floor + 7.62) / 2, PS.z0, walnut, 0.006));
      for (let y = PS.floor + 0.3; y < 7.55; y += 0.3) box(0.48, 0.045, 0.045, PS.x, y, PS.z0, oak, 0.006);
      // Dark shaft mouth in the deck under the couch
      box(0.84, 0.04, 0.72, PS.x, 7.16, PS.z0, ink, 0.004);
    },
    { to: passage }
  );
  group.add(passage);

  const setOpen = (entrance01: number, passage01: number) => {
    panel.position.z = EN.z - THREE.MathUtils.clamp(entrance01, 0, 1) * 0.82;
    door.position.x = PS.x + THREE.MathUtils.clamp(passage01, 0, 1) * 0.78;
  };
  setOpen(0, 0);

  return { group, overhead, entrance, passage, seat, obstacles, glowMaterials: [glowMat], setOpen };
}
