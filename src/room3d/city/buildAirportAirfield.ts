/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { Joiner, place, tint } from '../../squads/shapes';
import type { CitySolid } from '../cityDrive';

/**
 * BNA airfield east of the terminal: apron with four planes parked nose-west
 * at their jet bridges, three taxiways and two parallel runways running
 * north-south, one more plane taxiing between the runways. Plain tails in
 * varied colours, no airline logos. Everything static joins into one mesh;
 * the runway / taxiway / flood / nav lights join into a second mesh whose
 * material `update(lamps)` drives for night. Two draw calls total.
 * City coordinates: [right, out] metres, scene x = -right, z = out,
 * y up from the street.
 */

export function buildAirportAirfield(): { group: THREE.Group; colliders: CitySolid[]; update: (lamps: number) => void } {
  const group = new THREE.Group();
  const colliders: CitySolid[] = [];
  const join = new Joiner();
  const glow = new Joiner();
  const X = (r: number) => -r;

  // Box sized [along r, up, along o], centred at [r, y, o]; turn is a city-plan angle
  const box = (w: number, h: number, d: number, r: number, y: number, o: number, color: number, turn = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (turn) geo.rotateY(turn);
    join.add(place(geo, X(r), y, o), tint(color));
  };
  const lampBox = (w: number, h: number, d: number, r: number, y: number, o: number, color: number) =>
    glow.add(place(new THREE.BoxGeometry(w, h, d), X(r), y, o), tint(color));
  const addGeo = (geo: THREE.BufferGeometry, r: number, y: number, o: number, color: number) =>
    join.add(place(geo, X(r), y, o), tint(color));
  // Cylinder lying along r; rad is the east (+r) end, radWest the west end
  const tubeR = (rad: number, len: number, r: number, y: number, o: number, color: number, seg = 14, radWest = rad) => {
    const geo = new THREE.CylinderGeometry(rad, radWest, len, seg);
    geo.rotateZ(Math.PI / 2);
    addGeo(geo, r, y, o, color);
  };
  const pole = (rad: number, h: number, r: number, o: number, color: number, seg = 10) =>
    addGeo(new THREE.CylinderGeometry(rad, rad, h, seg), r, h / 2, o, color);

  const GRASS = 0x4c6e3c;
  const GRASS_LIGHT = 0x557a44;
  const CONCRETE = 0xa9a9a2;
  const CONCRETE_DARK = 0x8f8f88;
  const ASPHALT = 0x33373b;
  const TAXI_ASPHALT = 0x3d4145;
  const PAINT_WHITE = 0xf2f3ee;
  const PAINT_YELLOW = 0xf2c94c;

  // ---------- base pad: mown grass under the whole airfield ----------
  // Centre [1215,-270], 430 x 780; west edge r=1000, east of the terminal drive
  box(430, 0.08, 780, 1215, 0, -270, GRASS);
  for (let i = 0; i < 8; i += 1) {
    if (i % 2) box(54, 0.015, 780, 1027 + i * 54, 0.048, -270, GRASS_LIGHT);
  }

  // ---------- apron ----------
  box(110, 0.12, 280, 1095, 0.06, -255, CONCRETE);
  for (let o = -395; o <= -115; o += 28) box(110, 0.02, 0.35, 1095, 0.125, o, CONCRETE_DARK);
  for (let r = 1067.5; r <= 1150; r += 27.5) box(0.35, 0.02, 280, r, 0.125, -255, CONCRETE_DARK);

  // ---------- runways: along o, centres r=1180 and r=1320 ----------
  const RUNWAYS = [1180, 1320];
  const RWY_O = -270;
  const RWY_LEN = 700;
  for (const r of RUNWAYS) {
    box(54, 0.1, RWY_LEN + 60, r, 0.05, RWY_O, CONCRETE_DARK); // shoulder / blast pads
    box(45, 0.14, RWY_LEN, r, 0.07, RWY_O, ASPHALT);
    for (const side of [-21, 21]) box(0.7, 0.04, RWY_LEN - 8, r + side, 0.155, RWY_O, PAINT_WHITE);
    for (let o = RWY_O - RWY_LEN / 2 + 29; o < RWY_O + RWY_LEN / 2 - 20; o += 30) {
      box(0.9, 0.04, 18, r, 0.155, o, PAINT_WHITE); // centreline dashes
    }
    for (const end of [-1, 1]) {
      const oEnd = RWY_O + end * (RWY_LEN / 2 - 12);
      for (let i = 0; i < 8; i += 1) {
        box(1.8, 0.045, 20, r - 18.9 + i * 5.4, 0.16, oEnd, PAINT_WHITE); // threshold bars
      }
      for (const inset of [55, 85, 115]) {
        for (const side of [-7, 7]) {
          box(2.5, 0.04, 12, r + side, 0.155, RWY_O + end * (RWY_LEN / 2 - inset), PAINT_WHITE);
        }
      }
    }
  }

  // ---------- taxiways: along r, apron to both runways ----------
  const TAXIWAYS = [-150, -255, -360];
  for (const o of TAXIWAYS) {
    box(235, 0.11, 22, 1227, 0.055, o, TAXI_ASPHALT);
    box(235, 0.03, 0.55, 1227, 0.125, o, PAINT_YELLOW); // centreline, hidden where a runway crosses
  }

  // ---------- planes ----------
  // dir -1 = nose west (parked at the gates), +1 = nose east (taxiing).
  // u runs along the fuselage from its centre, positive toward the nose.
  const plane = (cr: number, co: number, dir: number, tail: number, body: number) => {
    const at = (u: number) => cr + dir * u;
    const FY = 4.2; // fuselage centre height
    tubeR(2, 30, at(2.5), FY, co, body, 16); // fuselage
    const nose = new THREE.SphereGeometry(2, 12, 8);
    nose.scale(1.35, 0.98, 0.98);
    addGeo(nose, at(17.5), FY - 0.15, co, body);
    const tailCone = new THREE.ConeGeometry(1.85, 9, 14);
    tailCone.rotateZ((-dir * Math.PI) / 2);
    addGeo(tailCone, at(-16), FY + 0.55, co, body);
    // Cockpit glass, window band and a plain coloured cheatline both sides
    const glass = new THREE.BoxGeometry(3.4, 1.15, 2.7);
    glass.rotateZ(dir * 0.5);
    addGeo(glass, at(17.6), FY + 0.95, co, 0x16222e);
    for (const side of [-1, 1]) {
      box(27, 0.55, 0.08, at(3), FY + 0.72, co + side * 1.88, 0x22303c);
      box(27, 0.4, 0.08, at(3), FY - 0.85, co + side * 1.8, tail);
    }
    // Wing: centre section plus swept, slightly dihedral halves, coloured winglets
    box(6.5, 0.5, 6, at(2), 3.35, co, 0xc9ccd0);
    for (const side of [-1, 1]) {
      const wing = new THREE.BoxGeometry(6.5, 0.42, 18.5);
      wing.rotateX(-side * 0.07);
      wing.rotateY(dir * side * 0.16);
      addGeo(wing, at(2), 3.45, co + side * 9, 0xc9ccd0);
      box(2.6, 2, 0.3, at(-0.9), 4.9, co + side * 18.1, tail, dir * side * 0.16);
      // Engine under the wing, dark intake facing the nose
      tubeR(1.15, 4.6, at(5), 2.05, co + side * 8, 0xd8dbde, 14);
      tubeR(0.95, 0.3, at(7.35), 2.05, co + side * 8, 0x14181c, 14);
      box(2.6, 1.3, 0.35, at(4.2), 3.5, co + side * 8, 0xb9bcc0); // pylon
    }
    // Tail: plain coloured fin (no logos) and grey stabilisers
    const fin = new THREE.BoxGeometry(7.5, 7, 0.42);
    fin.rotateZ(-dir * 0.32);
    addGeo(fin, at(-15), 8.6, co, tail);
    box(3.2, 0.35, 13, at(-18), 5.5, co, 0xc9ccd0);
    box(0.5, 0.35, 0.5, at(1), FY + 2.1, co, 0xd43a2e); // beacon
    // Landing gear
    box(0.35, 2.6, 0.35, at(14), 1.5, co, 0x8f959c);
    for (const side of [-1, 1]) {
      const wheel = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10);
      wheel.rotateX(Math.PI / 2);
      addGeo(wheel, at(14), 0.55, co + side * 0.45, 0x14181c);
      box(0.4, 2.6, 0.4, at(0), 1.5, co + side * 3.4, 0x8f959c);
      for (const du of [-0.95, 0.95]) {
        const main = new THREE.CylinderGeometry(0.78, 0.78, 0.55, 10);
        main.rotateX(Math.PI / 2);
        addGeo(main, at(du), 0.78, co + side * 3.4, 0x14181c);
      }
    }
    // Nav lights ride in the night mesh: red one wingtip, green the other, white tail
    lampBox(0.55, 0.4, 0.55, at(-0.9), 4.4, co - 18.3, 0xff2a1e);
    lampBox(0.55, 0.4, 0.55, at(-0.9), 4.4, co + 18.3, 0x1eff5a);
    lampBox(0.45, 0.4, 0.45, at(-20.4), 5.1, co, 0xffffff);
    colliders.push({ r: cr, o: co, halfW: 21, halfD: 18 });
  };

  const GATES: { o: number; tail: number; body: number }[] = [
    { o: -180, tail: 0x0e7c86, body: 0xf2f3f0 },
    { o: -230, tail: 0xe85d1f, body: 0xe9edf2 },
    { o: -280, tail: 0x5b3a8e, body: 0xf2f3f0 },
    { o: -330, tail: 0x1d4e9e, body: 0xece7dc },
  ];
  for (const gate of GATES) {
    plane(1075, gate.o, -1, gate.tail, gate.body);
    // Gate lead-in line and stop bar on the apron
    box(52, 0.03, 0.5, 1070, 0.14, gate.o, PAINT_YELLOW);
    box(0.6, 0.03, 6, 1052, 0.14, gate.o, PAINT_YELLOW);
    // Jet bridge from the terminal east face (r=1028) to the forward door
    const bo = gate.o - 4;
    pole(2.1, 5.6, 1030, bo, 0xb8b2a6, 14); // rotunda
    box(31, 2.6, 2.5, 1044.5, 4.6, bo, 0xd9d4c8);
    box(31, 0.7, 2.56, 1044.5, 5.15, bo, 0x3a4a56); // window band
    box(31.4, 0.3, 2.9, 1044.5, 6.05, bo, 0x9aa0a4); // roof
    box(7, 2.7, 2.6, 1061, 4.55, gate.o - 2.2, 0xcfc9ba, -0.5); // cab angled to the fuselage
    box(0.7, 3.4, 0.7, 1052, 1.7, bo, 0x6e757c); // support leg
    box(2.6, 1, 1.6, 1052, 0.6, bo, 0x2a3138); // wheel bogie
    // Ground kit: pushback tug at the nose, baggage carts, safety cones
    box(3.2, 1.3, 1.9, 1049, 0.85, gate.o, 0xf2c94c);
    box(1.6, 1, 1.7, 1048.6, 1.95, gate.o, 0x22303c);
    for (let i = 0; i < 2; i += 1) {
      const cr = 1060 + i * 5.4;
      box(4.2, 1.5, 2, cr, 1.15, gate.o + 10, 0xe8e4da);
      box(4.4, 0.25, 2.2, cr, 2.05, gate.o + 10, 0x2a6ea5);
      for (const dr of [-1.5, 1.5]) pole(0.42, 0.5, cr + dr, gate.o + 10, 0x14181c, 8);
    }
    for (const [cr, co] of [[1052, gate.o], [1075, gate.o - 19.5], [1075, gate.o + 19.5]] as const) {
      addGeo(new THREE.ConeGeometry(0.42, 1, 8), cr, 0.62, co, 0xe85d1f);
    }
  }
  // One more plane taxiing east between the runways
  plane(1250, -360, 1, 0xb03a2e, 0xf2f3f0);

  // ---------- apron floodlight poles along the east edge ----------
  for (const o of [-140, -215, -290, -365]) {
    pole(0.35, 24, 1144, o, 0x565e66);
    box(0.4, 0.4, 4.6, 1144, 24.1, o, 0x565e66);
    for (const dO of [-1.7, 0, 1.7]) lampBox(1.1, 0.75, 0.9, 1143.4, 23.8, o + dO, 0xfff2d8);
  }
  // Windsock between apron and the near runway
  pole(0.16, 7, 1152, -95, 0xd8dde2, 8);
  const sock = new THREE.ConeGeometry(0.85, 3.6, 10);
  sock.rotateZ(-Math.PI / 2);
  addGeo(sock, 1154, 6.6, -95, 0xe85d1f);

  // ---------- night lights, all in the one glow mesh ----------
  for (const r of RUNWAYS) {
    for (let o = RWY_O - RWY_LEN / 2; o <= RWY_O + RWY_LEN / 2; o += 50) {
      const nearEnd = Math.abs(o - RWY_O) > RWY_LEN / 2 - 110;
      for (const side of [-24.5, 24.5]) {
        lampBox(0.55, 0.7, 0.55, r + side, 0.45, o, nearEnd ? 0xffb03a : 0xfff6e0);
      }
    }
    for (let i = 0; i < 6; i += 1) {
      lampBox(0.6, 0.7, 0.6, r - 20 + i * 8, 0.45, RWY_O - RWY_LEN / 2 - 2, 0x1eff5a); // green threshold
      lampBox(0.6, 0.7, 0.6, r - 20 + i * 8, 0.45, RWY_O + RWY_LEN / 2 + 2, 0xff2a1e); // red runway end
    }
  }
  for (const o of TAXIWAYS) {
    for (let r = 1162; r <= 1342; r += 36) {
      for (const side of [-12.5, 12.5]) lampBox(0.45, 0.6, 0.45, r, 0.4, o + side, 0x2a6bff);
    }
  }
  // PAPI boxes beside the near runway's south threshold
  for (let i = 0; i < 4; i += 1) lampBox(1.4, 0.8, 0.6, 1146, 0.5, -566 + i * 3.4, i < 2 ? 0xffffff : 0xff2a1e);

  const joined = new THREE.Mesh(
    join.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.08 })
  );
  joined.castShadow = joined.receiveShadow = true;
  group.add(joined);

  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35 });
  const lampsMesh = new THREE.Mesh(glow.build(), lampMat);
  group.add(lampsMesh);

  // Cheap: two material writes, no allocation. Fixtures stay faintly visible
  // by day (opacity floor) and burn bright at lamps = 1.
  const update = (lamps: number) => {
    const l = Math.min(1, Math.max(0, lamps));
    lampMat.opacity = 0.35 + 0.65 * l;
    lampMat.color.setScalar(0.55 + 0.9 * l);
  };
  update(0);

  return { group, colliders, update };
}
