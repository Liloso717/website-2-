/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { isMobileOrLowMemDevice, releaseCanvas } from '../../dressup/utils/mobilePerf';
import { Joiner, place, tint } from '../../squads/shapes';
import type { CitySolid } from '../cityDrive';
import type { Spot } from './river';

/**
 * Nashville transit, where it really is: the Music City Loop launch site at
 * Lot 16 on Rosa L. Parks Boulevard by the Capitol (the big hole, boring
 * machine and all), its station markers downtown and the dashed twin-tunnel
 * route under 8th Avenue South toward Murfreesboro Pike and BNA, the
 * Elizabeth Duff Transit Center with its bus bays, and the WeGo Star rail
 * line through Riverfront Station with a train that runs it. Factual labels
 * only, no company logos. Everything static is joined into one mesh; the
 * train is the only moving part. City coordinates: [right, out] metres,
 * scene x = -right, z = out, y up from the street.
 */

export interface TransitHandle {
  group: THREE.Group;
  colliders: CitySolid[];
  update: (time: number) => void;
}

const X = (r: number) => -r;

/** A two-line sign on a canvas; long names shrink to fit instead of running off the edge */
export function signTexture(lines: [string, string], bg = '#10151c', fg = '#f4f6f8'): THREE.CanvasTexture {
  const isMobile = isMobileOrLowMemDevice();
  const scale = isMobile ? 0.5 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(640 * scale);
  canvas.height = Math.round(200 * scale);
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 200);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 620, 180);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  const fit = (text: string, weight: number, size: number) => {
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    const wide = ctx.measureText(text).width;
    if (wide > 588) ctx.font = `${weight} ${Math.floor((size * 588) / wide)}px system-ui, sans-serif`;
  };
  fit(lines[0], 900, 58);
  ctx.fillText(lines[0], 320, 88);
  fit(lines[1], 700, 36);
  ctx.fillText(lines[1], 320, 150);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = isMobile ? 2 : 4;
  tex.addEventListener('dispose', () => releaseCanvas(canvas));
  return tex;
}

export function buildTransit(): TransitHandle {
  const group = new THREE.Group();
  const colliders: CitySolid[] = [];
  const join = new Joiner();
  const box = (w: number, h: number, d: number, r: number, y: number, o: number, color: number, turn = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (turn) geo.rotateY(turn);
    join.add(place(geo, X(r), y, o), tint(color));
  };
  const cyl = (rad: number, h: number, r: number, y: number, o: number, color: number, seg = 18) =>
    join.add(place(new THREE.CylinderGeometry(rad, rad, h, seg), X(r), y, o), tint(color));
  const sign = (lines: [string, string], w: number, r: number, y: number, o: number, turn = 0, bg?: string, fg?: string) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w * 0.3125),
      new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg), side: THREE.DoubleSide })
    );
    mesh.position.set(X(r), y, o);
    mesh.rotation.y = turn;
    group.add(mesh);
    box(0.18, y, 0.18, r, y / 2, o, 0x2a3138);
  };
  const cone = (r: number, o: number, fallen = false) => {
    const geo = new THREE.ConeGeometry(0.32, 0.8, 10);
    if (fallen) geo.rotateZ(Math.PI / 2 - 0.1);
    join.add(place(geo, X(r), fallen ? 0.32 : 0.4, o), tint(0xe85d1f));
  };
  const barrier = (r: number, o: number, turn = 0) => {
    for (let i = 0; i < 6; i += 1) {
      const along = (i - 2.5) * 1.05;
      box(1.0, 0.5, 0.14, r + Math.cos(turn) * along, 0.75, o + Math.sin(turn) * along, i % 2 ? 0x14181c : 0xf2c94c, -turn);
    }
    box(0.12, 0.8, 0.12, r - Math.cos(turn) * 2.9, 0.4, o - Math.sin(turn) * 2.9, 0x2a3138);
    box(0.12, 0.8, 0.12, r + Math.cos(turn) * 2.9, 0.4, o + Math.sin(turn) * 2.9, 0x2a3138);
  };

  // Construction fencing round a site: posts, mesh panels, no way in
  const fence = (r: number, o: number, halfW: number, halfD: number) => {
    const panel = (w: number, d: number, pr: number, po: number) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, 2.4, d),
        new THREE.MeshStandardMaterial({ color: 0x9aa4ac, transparent: true, opacity: 0.32, roughness: 0.6, metalness: 0.5 })
      );
      mesh.position.set(X(pr), 1.2, po);
      group.add(mesh);
    };
    panel(halfW * 2, 0.06, r, o - halfD);
    panel(halfW * 2, 0.06, r, o + halfD);
    panel(0.06, halfD * 2, r - halfW, o);
    panel(0.06, halfD * 2, r + halfW, o);
    for (let pr = r - halfW; pr <= r + halfW; pr += 8) {
      box(0.14, 2.6, 0.14, pr, 1.3, o - halfD, 0x39424c);
      box(0.14, 2.6, 0.14, pr, 1.3, o + halfD, 0x39424c);
    }
    for (let po = o - halfD; po <= o + halfD; po += 8) {
      box(0.14, 2.6, 0.14, r - halfW, 1.3, po, 0x39424c);
      box(0.14, 2.6, 0.14, r + halfW, 1.3, po, 0x39424c);
    }
  };

  // ---------- Music City Loop launch site: Lot 16, Rosa L. Parks Blvd ----------
  const LOT: Spot = [579, 721];
  box(58, 0.24, 50, LOT[0], 0.12, LOT[1], 0x8d877b); // graded pad
  // The hole: dark shaft, steel ring, spoil ring round it
  cyl(9.5, 0.5, LOT[0], 0.28, LOT[1], 0x0b0e11, 36);
  const ringGeo = new THREE.TorusGeometry(9.5, 0.55, 10, 44);
  ringGeo.rotateX(Math.PI / 2);
  join.add(place(ringGeo, X(LOT[0]), 0.55, LOT[1]), tint(0x39424c));
  const spoilGeo = new THREE.TorusGeometry(13.5, 1.7, 8, 36);
  spoilGeo.rotateX(Math.PI / 2);
  join.add(place(spoilGeo, X(LOT[0]), 0.4, LOT[1]), tint(0x6e5a44));
  // Boring machine nose-down in the hole, cutter head with teeth
  const tbm = new THREE.Group();
  const tbmBody = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, 17, 24),
    new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.4, metalness: 0.55 })
  );
  tbmBody.position.y = 4.5;
  tbm.add(tbmBody);
  const cutter = new THREE.Mesh(
    new THREE.CylinderGeometry(3.65, 3.65, 1.1, 24),
    new THREE.MeshStandardMaterial({ color: 0xb03a2e, roughness: 0.55, metalness: 0.4 })
  );
  cutter.position.y = -3.6;
  tbm.add(cutter);
  for (let i = 0; i < 12; i += 1) {
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.9, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.5, metalness: 0.6 })
    );
    const a = (i / 12) * Math.PI * 2;
    tooth.position.set(Math.cos(a) * 3.1, -4.3, Math.sin(a) * 3.1);
    tbm.add(tooth);
  }
  tbm.position.set(X(LOT[0]), 5.2, LOT[1]);
  tbm.rotation.z = 0.42;
  tbm.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = true; });
  group.add(tbm);
  // Gantry crane over the hole
  for (const [dr, d0] of [[-16, -14], [16, -14], [-16, 14], [16, 14]] as const) {
    box(0.7, 19, 0.7, LOT[0] + dr, 9.5, LOT[1] + d0, 0xc9a24b);
  }
  box(34, 1.1, 1.1, LOT[0], 19.2, LOT[1] - 14, 0xc9a24b);
  box(34, 1.1, 1.1, LOT[0], 19.2, LOT[1] + 14, 0xc9a24b);
  box(1.1, 1.1, 29, LOT[0], 19.9, LOT[1], 0xc9a24b);
  box(0.16, 9, 0.16, LOT[0] + 3, 14.5, LOT[1], 0x2a3138);
  box(2.4, 1.6, 2.4, LOT[0] + 3, 9.4, LOT[1], 0x8d877b);
  // Site cabins, barriers, cones, signs
  box(11, 3.1, 3.2, LOT[0] - 20, 1.55, LOT[1] + 18, 0xe8e4da);
  box(11, 3.1, 3.2, LOT[0] - 20, 1.55, LOT[1] + 13.4, 0x9fb4c0);
  barrier(LOT[0] - 14, LOT[1] - 22);
  barrier(LOT[0] + 14, LOT[1] - 22);
  barrier(LOT[0], LOT[1] - 22);
  cone(LOT[0] - 18, LOT[1] - 19);
  cone(LOT[0] + 19, LOT[1] - 18, true);
  cone(LOT[0] + 22, LOT[1] + 6);
  sign(['MUSIC CITY LOOP', 'Lot 16 · under construction'], 17, LOT[0], 5.4, LOT[1] - 24.5, Math.PI);
  sign(['TWIN TUNNELS TO BNA', 'mind the hole'], 13, LOT[0] + 20, 4.2, LOT[1] - 18, Math.PI - 0.4, '#f2c94c', '#14181c');
  fence(LOT[0], LOT[1], 28, 24);
  sign(['NO ENTRY', 'tunnel under construction'], 11, LOT[0] - 18, 3.6, LOT[1] - 24.6, Math.PI, '#f2c94c', '#14181c');
  colliders.push({ r: LOT[0], o: LOT[1], halfW: 28, halfD: 24 });

  // Second launch site: Lafayette Street by the Korean Veterans roundabout
  const LAF: Spot = [111, 643];
  box(38, 0.24, 32, LAF[0], 0.12, LAF[1], 0x8d877b);
  cyl(6.5, 0.5, LAF[0], 0.28, LAF[1], 0x0b0e11, 32);
  const lafRing = new THREE.TorusGeometry(6.5, 0.45, 10, 40);
  lafRing.rotateX(Math.PI / 2);
  join.add(place(lafRing, X(LAF[0]), 0.5, LAF[1]), tint(0x39424c));
  barrier(LAF[0] - 8, LAF[1] - 15);
  barrier(LAF[0] + 8, LAF[1] - 15);
  cone(LAF[0] + 11, LAF[1] - 12, true);
  sign(['MUSIC CITY LOOP', 'Lafayette St launch site'], 14, LAF[0], 4.6, LAF[1] - 16.5, Math.PI);
  fence(LAF[0], LAF[1], 19, 16);
  sign(['NO ENTRY', 'cars can\'t go in yet'], 10, LAF[0] + 12, 3.4, LAF[1] - 16.6, Math.PI, '#f2c94c', '#14181c');
  colliders.push({ r: LAF[0], o: LAF[1], halfW: 19, halfD: 16 });

  // ---------- station markers ----------
  const station = (name: string, sub: string, r: number, o: number) => {
    box(16, 0.3, 10, r, 0.15, o, 0xb8b2a6);
    box(13, 0.35, 7.5, r, 4.6, o, 0x2a3138);
    for (const [dr, d0] of [[-5.5, -3], [5.5, -3], [-5.5, 3], [5.5, 3]] as const) {
      box(0.35, 4.6, 0.35, r + dr, 2.3, o + d0, 0x39424c);
    }
    box(9, 2.6, 0.4, r, 1.6, o + 3.4, 0x9fd4e8);
    sign([name, sub], 12.5, r, 6.6, o - 4.4, Math.PI);
    colliders.push({ r, o, halfW: 8, halfD: 5 });
  };
  station('MUSIC CITY CENTER', 'Music City Loop station', 33, 622);
  station('JW MARRIOTT', 'Music City Loop station', -34, 646);
  station('CHURCH STREET', 'PRIME · Alcove · Paramount', 356, 352);
  station('NASHVILLE YARDS', '9th / 10th Ave station', -188, 468);
  station('WEST END', 'Centennial Park · Vanderbilt', -430, 780);
  // Airport end, out toward Donelson Pike
  station('BNA AIRPORT', 'terminal front door', 957, -255);

  // Dashed twin-tunnel route on the ground: Lot 16 -> downtown -> 8th Ave S ->
  // Murfreesboro Pike -> Donelson Pike -> BNA, plus the West End leg
  const tunnelRoute: Spot[] = [
    LOT, [540, 620], [380, 560], [180, 590], [33, 622], [-34, 646], [-84, 760],
    [60, 560], [300, 320], [560, 60], [800, -140], [957, -255],
  ];
  const westEnd: Spot[] = [[-6, 520], [-188, 468], [-300, 600], [-430, 780], [-560, 940]];
  const dashed = (route: Spot[], color: number) => {
    for (let i = 0; i < route.length - 1; i += 1) {
      const [ar, ao] = route[i];
      const [br, bo] = route[i + 1];
      const long = Math.hypot(br - ar, bo - ao);
      const steps = Math.floor(long / 14);
      for (let k = 0; k < steps; k += 2) {
        const t = (k + 0.5) / steps;
        const r = ar + (br - ar) * t;
        const o = ao + (bo - ao) * t;
        const turn = Math.atan2(bo - ao, br - ar);
        for (const side of [-2.2, 2.2]) {
          box(7, 0.14, 0.7, r - Math.sin(turn) * side, 0.1, o + Math.cos(turn) * side, color, turn);
        }
      }
    }
  };
  dashed(tunnelRoute, 0x2dd4bf);
  dashed(westEnd, 0xf2c94c);

  // ---------- Elizabeth Duff Transit Center (WeGo Central) ----------
  const BUS: Spot = [189, 415];
  box(52, 13, 34, BUS[0], 6.5, BUS[1], 0xb8b2a6);
  box(54, 1.2, 36, BUS[0], 13.6, BUS[1], 0x39424c);
  for (let i = 0; i < 9; i += 1) box(4.4, 8.5, 0.3, BUS[0] - 22 + i * 5.5, 5.2, BUS[1] - 17.1, 0x5f7d8c);
  box(54, 0.5, 15, BUS[0], 6.4, BUS[1] - 24.5, 0x2a3138); // bus canopy
  for (let i = 0; i < 7; i += 1) box(0.4, 6.4, 0.4, BUS[0] - 25 + i * 8.33, 3.2, BUS[1] - 31, 0x39424c);
  sign(['WeGo Central', 'Elizabeth Duff Transit Center'], 30, BUS[0], 16.8, BUS[1] - 17.6, Math.PI, '#0e5a6d');
  // A fascia sign over the bus canopy and a totem at the corner, so it
  // reads as the bus station from the street and from the house
  sign(['WeGo', 'BUS STATION'], 17, BUS[0], 9.3, BUS[1] - 32.4, Math.PI, '#0e5a6d');
  sign(['WeGo', 'Elizabeth Duff Transit Center'], 13, BUS[0] - 26, 7.6, BUS[1] - 33, Math.PI, '#0e5a6d');
  // Painted bus bays under the canopy, and a glass waiting shelter
  for (let i = 0; i < 5; i += 1) box(0.35, 0.06, 13, BUS[0] - 24 + i * 12, 0.05, BUS[1] - 24.5, 0xf4f6f8);
  box(16, 0.3, 3.4, BUS[0] + 14, 3.4, BUS[1] - 33.5, 0x2a3138);
  box(15.4, 2.6, 0.25, BUS[0] + 14, 1.7, BUS[1] - 32.0, 0x9fd4e8);
  for (const dr of [-7.4, 7.4]) box(0.3, 3.4, 0.3, BUS[0] + 14 + dr, 1.7, BUS[1] - 34.8, 0x39424c);
  const bus = (r: number, o: number, color: number) => {
    box(11.5, 2.9, 2.9, r, 1.85, o, color);
    box(10.6, 1.05, 3.0, r, 2.55, o, 0x22303c);
    box(11.6, 0.5, 3.0, r, 0.95, o, 0xf4f6f8);
    for (const dr of [-3.8, 3.8]) {
      cyl(0.55, 0.35, r + dr, 0.55, o - 1.45, 0x14181c, 12);
      cyl(0.55, 0.35, r + dr, 0.55, o + 1.45, 0x14181c, 12);
    }
  };
  bus(BUS[0] - 18, BUS[1] - 24.5, 0x2a6ea5);
  bus(BUS[0] - 2, BUS[1] - 24.5, 0xe8e4da);
  bus(BUS[0] + 14, BUS[1] - 24.5, 0x2a9d8f);
  bus(BUS[0] + 12, BUS[1] + 20.5, 0xe8e4da);
  colliders.push({ r: BUS[0], o: BUS[1], halfW: 27, halfD: 18 });

  // ---------- WeGo Star rail line ----------
  const rail: Spot[] = [
    [1010, -190], [760, -110], [520, -60], [340, -16], [215, 78], [120, 168],
    [33, 274], [-60, 360], [-190, 500], [-330, 650], [-520, 820], [-760, 1040],
  ];
  const railPoint = (t: number): { r: number; o: number; yaw: number } => {
    const lengths = rail.slice(1).map((p, i) => Math.hypot(p[0] - rail[i][0], p[1] - rail[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    let s = t * total;
    let i = 0;
    while (i < lengths.length - 1 && s > lengths[i]) { s -= lengths[i]; i += 1; }
    const [ar, ao] = rail[i];
    const [br, bo] = rail[i + 1];
    const k = lengths[i] ? s / lengths[i] : 0;
    return { r: ar + (br - ar) * k, o: ao + (bo - ao) * k, yaw: Math.atan2(-(br - ar), bo - ao) };
  };
  for (let i = 0; i < rail.length - 1; i += 1) {
    const [ar, ao] = rail[i];
    const [br, bo] = rail[i + 1];
    const long = Math.hypot(br - ar, bo - ao);
    const turn = Math.atan2(bo - ao, br - ar);
    const midR = (ar + br) / 2;
    const midO = (ao + bo) / 2;
    const overRiver = i === 4 || i === 5;
    const deckY = overRiver ? 7.5 : 0.32;
    box(long, overRiver ? 1.1 : 0.32, 4.6, midR, deckY - 0.16, midO, overRiver ? 0x5c5f60 : 0x4a4238, turn);
    for (const side of [-0.75, 0.75]) {
      box(long, 0.16, 0.14, midR - Math.sin(turn) * side, deckY + 0.12, midO + Math.cos(turn) * side, 0xb9c2c9, turn);
    }
    const ties = Math.floor(long / 3.2);
    for (let k = 0; k < ties; k += 1) {
      const t = (k + 0.5) / ties;
      box(0.5, 0.1, 2.5, ar + (br - ar) * t, deckY + 0.02, ao + (bo - ao) * t, 0x3a2f26, turn);
    }
    if (overRiver) {
      for (const side of [-2.1, 2.1]) {
        box(long, 0.35, 0.35, midR - Math.sin(turn) * side, deckY + 3.4, midO + Math.cos(turn) * side, 0x39424c, turn);
      }
      for (let k = 0; k <= 8; k += 1) {
        const t = k / 8;
        for (const side of [-2.1, 2.1]) {
          box(0.3, 3.6, 0.3, ar + (br - ar) * t - Math.sin(turn) * side, deckY + 1.7, ao + (bo - ao) * t + Math.cos(turn) * side, 0x39424c);
        }
      }
    }
  }
  // Riverfront Station
  const RS: Spot = [33, 274];
  box(34, 0.4, 9, RS[0], 0.55, RS[1], 0xb8b2a6);
  box(26, 0.4, 8, RS[0], 5.6, RS[1], 0x2a3138);
  for (const dr of [-11, -4, 4, 11]) box(0.4, 5.6, 0.4, RS[0] + dr, 2.8, RS[1], 0x39424c);
  sign(['RIVERFRONT STATION', 'WeGo Star'], 15, RS[0], 7.8, RS[1] - 4.6, Math.PI);
  colliders.push({ r: RS[0], o: RS[1], halfW: 17, halfD: 5 });
  // Grade crossings where the line meets the street grid (placed on the curb outside the lanes)
  for (const [r, o] of [[306, 24], [150, 24], [-6, 292], [-84, 448]] as Spot[]) {
    box(0.16, 3.4, 0.16, r + 10.5, 1.7, o + 10.5, 0x2a3138);
    const cross = box(1.7, 0.28, 0.08, r + 10.5, 3.3, o + 10.5, 0xf4f6f8);
    void cross;
    box(0.34, 0.34, 0.2, r + 10.1, 2.7, o + 10.5, 0xd43a2e);
    box(0.34, 0.34, 0.2, r + 10.9, 2.7, o + 10.5, 0xd43a2e);
  }

  const joined = new THREE.Mesh(
    join.build(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.08 })
  );
  joined.castShadow = joined.receiveShadow = true;
  group.add(joined);

  // The train: locomotive and three cars, running the line and back
  const train = new THREE.Group();
  const trainMat = new THREE.MeshStandardMaterial({ color: 0x5b3a8e, roughness: 0.45, metalness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.4, metalness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c2229, roughness: 0.7 });
  const carMesh = (len: number, mat: THREE.Material) => {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.4, len), mat);
    body.position.y = 2.35;
    body.castShadow = true;
    car.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.95, len * 0.92), darkMat);
    band.position.y = 3.05;
    car.add(band);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.8, len * 0.94), darkMat);
    skirt.position.y = 0.55;
    car.add(skirt);
    return car;
  };
  const loco = carMesh(17, trainMat);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.7, 3.4), silverMat);
  nose.position.set(0, 1.55, 10);
  loco.add(nose);
  train.add(loco);
  const coaches = [carMesh(15, silverMat), carMesh(15, silverMat), carMesh(15, trainMat)];
  coaches.forEach((c) => train.add(c));
  group.add(train);

  const update = (time: number) => {
    // A run every couple of minutes, easing at the ends and pausing at Riverfront
    const cycle = (time % 150) / 150;
    const ping = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
    const eased = ping * ping * (3 - 2 * ping);
    const placeCar = (car: THREE.Group, back: number) => {
      const p = railPoint(Math.min(0.995, Math.max(0.005, eased - back)));
      const overRiver = p.r < 230 && p.r > 20 && p.o > 60 && p.o < 250;
      car.position.set(X(p.r), overRiver ? 7.5 : 0.32, p.o);
      car.rotation.y = p.yaw + (cycle < 0.5 ? 0 : Math.PI);
    };
    placeCar(loco, 0);
    coaches.forEach((c, i) => placeCar(c, 0.016 * (i + 1)));
  };
  update(20);

  return { group, colliders, update };
}
