/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint } from '../../squads/shapes';
import type { CitySolid } from '../cityDrive';
import { signTexture } from './buildTransit';

/**
 * BNA landside: the terminal with its sweeping wave canopy over the west
 * departures drive, two open-deck parking garages, the surface lot between
 * them, and the control tower. Factual labels only, no airline logos.
 * Everything opaque is joined into one vertex-coloured mesh; the only other
 * draw calls are the sign planes. City coordinates: [right, out] metres,
 * scene x = -right, z = out, y up from the street. West is -right, i.e.
 * scene +x, so west-facing signs turn Math.PI / 2 (plane normal +x) and
 * read correctly from the approach.
 */

const X = (r: number) => -r;

// Palette: warm stone, teal glass and canopy accents, pale concrete decks
const STONE = 0xd8cfbc;
const STONE_DARK = 0xb3a78e;
const GLASS = 0x2e5a6b;
const GLASS_LIT = 0x7fb6c4;
const DARK = 0x1c262e;
const TEAL = 0x12808a;
const ROOF = 0xe8e4da;
const CONCRETE = 0xb9b4a8;
const CONCRETE_DARK = 0x8f8a7e;
const ASPHALT = 0x33373c;
const PAINT = 0xf4f6f8;
const STEEL = 0x39424c;
const CAR_COLORS = [0xc8ccd2, 0x8a929c, 0x2a3138, 0x7a2e2e, 0x2a4a7a, 0xe8e4da, 0x4a6a5a, 0xb08a3e];

export function buildAirportTerminal(): { group: THREE.Group; colliders: CitySolid[] } {
  const group = new THREE.Group();
  const colliders: CitySolid[] = [];
  const join = new Joiner();

  // Same numbers every visit, so parked cars never shuffle between loads
  let seed = 717;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const box = (w: number, h: number, d: number, r: number, y: number, o: number, color: number, turn = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (turn) geo.rotateY(turn);
    join.add(place(geo, X(r), y, o), tint(color));
  };
  /** Box tipped around the out axis (tiltZ, + tips the west/+x edge up) and/or the right axis (tiltX) */
  const tiltBox = (
    w: number, h: number, d: number, r: number, y: number, o: number, color: number,
    tiltZ = 0, tiltX = 0
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (tiltZ) geo.rotateZ(tiltZ);
    if (tiltX) geo.rotateX(tiltX);
    join.add(place(geo, X(r), y, o), tint(color));
  };
  const cyl = (
    radTop: number, radBottom: number, h: number, r: number, y: number, o: number, color: number, seg = 14
  ) => join.add(place(new THREE.CylinderGeometry(radTop, radBottom, h, seg), X(r), y, o), tint(color));

  /** West-facing sign plane; `post` drops a pole to the ground for freestanding signs */
  const sign = (
    lines: [string, string], w: number, r: number, y: number, o: number,
    bg?: string, fg?: string, post = false
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w * 0.3125),
      new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg), side: THREE.DoubleSide })
    );
    mesh.position.set(X(r), y, o);
    mesh.rotation.y = Math.PI / 2; // normal toward -right (west, scene +x)
    group.add(mesh);
    if (post) box(0.22, y, 0.22, r + 0.35, y / 2, o, STEEL);
  };

  /** Parked car silhouette: body + cabin, nose along right unless turned */
  const car = (r: number, y: number, o: number, turn = 0) => {
    const color = CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)];
    box(4.4, 0.85, 1.85, r, y + 0.62, o, color, turn);
    box(2.3, 0.72, 1.7, r, y + 1.32, o, DARK, turn);
  };

  // ---------- Terminal: centre [1010,-255], 36 (r) x 150 (o), ~18 tall ----------
  const T = { r: 1010, o: -255 };
  box(38, 0.5, 154, T.r, 0.25, T.o, CONCRETE_DARK); // plinth / kerb apron
  box(36, 15, 150, T.r, 7.5, T.o, STONE); // main hall
  box(37.5, 1.0, 152, T.r, 15.4, T.o, STONE_DARK); // roof slab under the canopy
  // Clerestory glass band high on the hall, all the way round the long sides
  box(0.4, 2.6, 146, T.r - 18.1, 13.4, T.o, GLASS_LIT);
  box(0.4, 2.6, 146, T.r + 18.1, 13.4, T.o, GLASS);
  // West glass front in two level bands: arrivals below, departures above
  box(0.4, 4.6, 146, T.r - 18.1, 2.8, T.o, GLASS); // arrivals glazing
  box(0.4, 4.8, 146, T.r - 18.1, 9.6, T.o, GLASS_LIT); // departures glazing
  box(0.5, 1.6, 146, T.r - 18.1, 6.1, T.o, STONE_DARK); // spandrel between levels
  // Airside glass strip on the east face, for the view from the apron
  box(0.4, 5.5, 146, T.r + 18.1, 8.6, T.o, GLASS);
  // Mullions and stone piers down the west front
  for (let o = T.o - 72; o <= T.o + 72; o += 6) box(0.3, 11.4, 0.3, T.r - 18.35, 6.2, o, STEEL);
  for (let o = T.o - 75; o <= T.o + 75; o += 30) box(0.9, 15, 1.6, T.r - 18.3, 7.5, o, STONE_DARK);
  for (let o = T.o - 72; o <= T.o + 72; o += 12) box(0.3, 5.5, 0.3, T.r + 18.35, 8.6, o, STEEL);
  // End caps: glass slots and teal accent fins
  for (const end of [-1, 1]) {
    box(26, 9, 0.4, T.r, 7, T.o + end * 75.1, GLASS);
    box(1.2, 16.5, 1.2, T.r - 17, 8.25, T.o + end * 75.4, TEAL);
    box(1.2, 16.5, 1.2, T.r + 17, 8.25, T.o + end * 75.4, TEAL);
  }
  // Entrance portals on the west front, dark recesses with lit lintels
  for (const o of [T.o - 56, T.o - 28, T.o, T.o + 28, T.o + 56]) {
    box(1.6, 4.4, 9, T.r - 18.6, 2.2, o, DARK);
    box(1.8, 0.5, 9.6, T.r - 18.6, 4.65, o, TEAL);
    box(1.6, 4.2, 9, T.r - 18.6, 9.4, o, DARK); // departures doors above
    box(1.8, 0.5, 9.6, T.r - 18.6, 11.75, o, TEAL);
  }
  // Arrivals canopy: flat segmented slab on slim columns, east of the drive
  for (let i = 0; i < 15; i += 1) {
    const o = T.o - 70 + i * 10;
    box(8.5, 0.45, 10.3, T.r - 22, 5.9, o, ROOF);
    box(0.7, 0.8, 10.3, T.r - 26.1, 5.75, o, TEAL); // teal fascia edge
  }
  for (let o = T.o - 67.5; o <= T.o + 67.5; o += 15) box(0.35, 5.9, 0.35, T.r - 25.4, 2.95, o, STEEL);

  // The sweeping roof: wave segments sloping down from over the hall to a
  // low west edge above the departures drive at r=975, on tall columns at
  // r=966 (west of the drive, clear of the Loop station at [965,-255])
  const waveY = (o: number) => 16.9 + Math.sin(((o - (T.o - 75)) / 150) * Math.PI * 3) * 1.15;
  for (let i = 0; i < 15; i += 1) {
    const o = T.o - 70 + i * 10;
    const slope = (waveY(o + 5) - waveY(o - 5)) / 10;
    tiltBox(74, 0.7, 10.4, T.r - 11, waveY(o), o, ROOF, -0.072, -Math.atan(slope));
    // Teal fascia following the wave along the low west edge
    tiltBox(1.1, 1.15, 10.4, T.r - 47.6, waveY(o) - 2.75, o, TEAL, 0, -Math.atan(slope));
  }
  for (let o = T.o - 67.5; o <= T.o + 67.5; o += 15) {
    const top = waveY(o) - 2.45;
    box(0.55, top, 0.55, T.r - 44, top / 2, o, STEEL);
    box(1.5, 0.5, 1.5, T.r - 44, top + 0.1, o, STEEL); // capital
  }
  // Rooftop plant boxes peeking east of the canopy
  for (const o of [T.o - 48, T.o - 12, T.o + 30, T.o + 58]) box(9, 2.2, 12, T.r + 12, 17, o, CONCRETE_DARK);

  sign(['BNA', 'Nashville International Airport'], 30, T.r - 50.5, 17.6, T.o, '#0e3a45');
  box(0.4, 4.5, 0.4, T.r - 49.6, 14.6, T.o - 9, STEEL); // sign struts to the canopy edge
  box(0.4, 4.5, 0.4, T.r - 49.6, 14.6, T.o + 9, STEEL);
  sign(['DEPARTURES', 'Ticketing · Check-in'], 17, T.r - 19.4, 12.6, T.o + 42, '#12808a');
  sign(['ARRIVALS', 'Baggage Claim'], 17, T.r - 19.4, 12.6, T.o - 42, '#0e3a45');
  colliders.push({ r: T.r, o: T.o, halfW: 18, halfD: 75 });

  // ---------- Parking garages: [905,-170] and [905,-340], 44 x 54 ----------
  const garage = (r: number, o: number) => {
    const levels = [0.3, 3.45, 6.6, 9.75, 12.9];
    box(46, 0.35, 56, r, 0.18, o, ASPHALT); // ground pad
    for (const y of levels) box(44, 0.45, 54, r, y, o, CONCRETE); // deck slabs
    // Perimeter columns, full height, and edge beams/parapets at every deck
    for (let po = o - 26; po <= o + 26; po += 8.7) {
      box(0.65, 13.2, 0.65, r - 21.6, 6.6, po, CONCRETE_DARK);
      box(0.65, 13.2, 0.65, r + 21.6, 6.6, po, CONCRETE_DARK);
    }
    for (let pr = r - 21; pr <= r + 21; pr += 10.5) {
      box(0.65, 13.2, 0.65, pr, 6.6, o - 26.6, CONCRETE_DARK);
      box(0.65, 13.2, 0.65, pr, 6.6, o + 26.6, CONCRETE_DARK);
    }
    for (const y of levels.slice(1)) {
      box(0.35, 1.0, 54, r - 21.9, y + 0.65, o, CONCRETE); // west parapet
      box(0.35, 1.0, 54, r + 21.9, y + 0.65, o, CONCRETE);
      box(44, 1.0, 0.35, r, y + 0.65, o - 26.9, CONCRETE);
      box(44, 1.0, 0.35, r, y + 0.65, o + 26.9, CONCRETE);
    }
    // Internal ramps between decks, alternating direction, visible through the open sides
    for (let i = 0; i < levels.length - 1; i += 1) {
      const dir = i % 2 ? 1 : -1;
      tiltBox(15, 0.4, 34, r + (i % 2 ? 11 : -11), (levels[i] + levels[i + 1]) / 2 + 0.2, o, CONCRETE_DARK,
        0, dir * Math.atan(3.15 / 34));
    }
    // Car silhouettes nose-in along both long edges of every deck
    for (const y of levels) {
      for (let po = o - 23; po <= o + 23; po += 3.1) {
        if (rand() < 0.55) car(r - 18.6, y + 0.23, po);
        if (rand() < 0.55) car(r + 18.6, y + 0.23, po + 1.2);
      }
    }
    // Stair/lift core at one corner, glass strip facing west
    const coreO = o + (o < T.o ? 22 : -22);
    box(8, 16.4, 9, r + 17, 8.2, coreO, STONE);
    box(0.4, 13, 3.4, r + 12.9, 7.5, coreO, GLASS_LIT);
    box(9, 0.7, 10, r + 17, 16.7, coreO, TEAL);
    // Solar canopy over half the top deck
    for (let i = 0; i < 4; i += 1) {
      const po = o - 19.5 + i * 13;
      tiltBox(30, 0.25, 11.5, r - 4, 16.3, po, GLASS, 0.1);
      box(0.4, 3.2, 0.4, r - 17, 14.7, po, STEEL);
      box(0.4, 3.9, 0.4, r + 9, 15.05, po, STEEL);
    }
    sign(['PARKING', 'Terminal Garage'], 21, r - 22.6, 10.6, o, '#0e3a45');
    colliders.push({ r, o, halfW: 22, halfD: 27 });
  };
  garage(905, -170);
  garage(905, -340);

  // ---------- Surface lot west of the garages, around [865,-255] ----------
  const L = { r: 865, o: -255 };
  box(60, 0.22, 88, L.r, 0.11, L.o, ASPHALT);
  box(62, 0.14, 90, L.r, 0.05, L.o, 0x4a6a3e); // grass margin under the asphalt edge
  // Four nose-in rows (two back-to-back pairs) with painted stall lines
  const rowR = [847.5, 852.5, 877.5, 882.5];
  for (const rr of rowR) {
    for (let o = L.o - 36; o <= L.o + 36; o += 3) {
      box(5, 0.05, 0.18, rr, 0.25, o, PAINT); // stall divider
      if (o < L.o + 36 && rand() < 0.42) car(rr, 0.22, o + 1.5);
    }
  }
  // Driving aisle centre lines and a west entrance throat
  for (let o = L.o - 40; o <= L.o + 40; o += 6) box(0.25, 0.05, 3, 865, 0.25, o, 0xf2c94c);
  box(10, 0.2, 12, L.r - 34, 0.1, L.o, ASPHALT);
  // Light poles, hedges with an entrance gap, and a pay booth
  for (const [pr, po] of [[840, -288], [840, -222], [865, -288], [865, -222], [890, -255]] as const) {
    box(0.22, 7.5, 0.22, pr, 3.75, po, STEEL);
    box(1.6, 0.25, 0.5, pr, 7.6, po, GLASS_LIT);
  }
  for (const po of [L.o - 30, L.o + 30]) box(1.2, 1.1, 26, L.r - 29.5, 0.55, po, 0x3e6034);
  box(1.2, 1.1, 84, L.r + 29.5, 0.55, L.o, 0x3e6034);
  box(3, 2.7, 3, L.r - 31, 1.35, L.o + 9, STONE);
  box(3.8, 0.35, 3.8, L.r - 31, 2.9, L.o + 9, TEAL);
  box(0.3, 1.2, 2.4, L.r - 32.6, 1.7, L.o + 9, GLASS_LIT);
  sign(['PARKING', 'Surface Lot'], 15, L.r - 33, 4.6, L.o - 9, '#0e3a45', undefined, true);

  // ---------- Control tower: [1085,-115], ~55 tall ----------
  const C = { r: 1085, o: -115 };
  box(20, 0.4, 20, C.r, 0.2, C.o, CONCRETE); // pad
  box(15, 5, 11, C.r + 4, 2.5, C.o + 7, STONE); // annex at the base
  box(16, 0.6, 12, C.r + 4, 5.3, C.o + 7, STONE_DARK);
  box(0.4, 2.2, 9, C.r - 3.6, 2.9, C.o + 7, GLASS);
  cyl(3.1, 5.2, 44, C.r, 22.4, C.o, CONCRETE, 12); // tapered shaft
  box(0.5, 38, 1.6, C.r - 4.1, 21, C.o, GLASS); // lift/stair glass strip, west face
  for (const y of [12, 24, 36]) cyl(4.35 - y * 0.028, 4.35 - y * 0.028, 0.7, C.r, y, C.o, TEAL, 12); // accent rings
  cyl(7.0, 7.0, 0.5, C.r, 44.9, C.o, CONCRETE_DARK, 16); // cab balcony deck
  cyl(6.4, 5.6, 4.6, C.r, 47.5, C.o, GLASS, 12); // glass cab
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    box(0.35, 4.6, 0.35, C.r - Math.cos(a) * 6.15, 47.5, C.o + Math.sin(a) * 6.15, STEEL);
  }
  cyl(7.3, 6.8, 0.9, C.r, 50.2, C.o, ROOF, 16); // cab roof
  cyl(0.12, 0.12, 5.4, C.r, 53.2, C.o, STEEL, 6); // antenna mast, tip ~55.9
  box(0.55, 0.55, 0.55, C.r, 56.1, C.o, 0xd43a2e); // beacon
  box(2.6, 1.4, 2.6, C.r + 3.4, 51.2, C.o - 2, CONCRETE_DARK); // roof plant
  sign(['BNA', 'Control Tower'], 9, C.r - 4.1, 3.1, C.o + 7, '#0e3a45');
  colliders.push({ r: C.r, o: C.o, halfW: 8, halfD: 8 });

  const joined = new THREE.Mesh(
    join.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.1 })
  );
  joined.castShadow = joined.receiveShadow = true;
  group.add(joined);

  return { group, colliders };
}
