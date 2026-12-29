/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { DEEPER } from './houseSize';
import { CITY_STREET_Y, ELEVATOR } from './cityDrive';

/**
 * The car elevator in the garage floor: a lit platform with safety rails that
 * rise, a glass-and-steel shaft down through the tower under the house, and a
 * tunnel mouth at Nashville street level where it comes out. The tunnel wears
 * a parody portal — "THE BORING BIGGS TUNNEL" — original text only, no
 * logos or likenesses. Cheap boxes and rings throughout; the platform and
 * gates are the only moving parts.
 */

export interface CarElevatorHandle {
  group: THREE.Group;
  /** Platform height: 0 in the garage, CITY_STREET_Y in Nashville */
  setPlatformY: (y: number) => void;
  /** Safety rails and gates: 0 down/open, 1 up/closed */
  setRails: (amount: number) => void;
  /** Floor indicator: true shows Nashville, false shows the garage */
  setIndicator: (nashville: boolean, moving: boolean) => void;
}

const PX = ELEVATOR.x;
const PZ = ELEVATOR.z - DEEPER; // scene z of the platform centre
const PW = ELEVATOR.halfW * 2;
const PD = ELEVATOR.halfD * 2;

function signTexture(lines: [string, string], bg = '#10151c', fg = '#f4d482'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 172);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(lines[0], 256, 84);
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(lines[1], 256, 142);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildCarElevator(): CarElevatorHandle {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.45, metalness: 0.7 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x171c21, roughness: 0.6, metalness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a24b, roughness: 0.35, metalness: 0.8 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9a958a, roughness: 0.95 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.96 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x9fd4e8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
  });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffdf9e, emissiveIntensity: 1.6 });
  const stripMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x2dd4bf, emissiveIntensity: 1.1 });

  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };

  // ---------- the shaft: corner columns, glass, rings, all the way down ----------
  const shaft = new THREE.Group();
  group.add(shaft);
  const top = 0.4;
  const bottom = CITY_STREET_Y;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(0.22, top - bottom, 0.22, steel, PX + sx * (ELEVATOR.halfW + 0.18), (top + bottom) / 2, PZ + sz * (ELEVATOR.halfD + 0.18), shaft);
    }
  }
  // Glass on the two long sides so the descent shows Nashville; the ends are where cars roll on and off
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(PD + 0.4, top - bottom), glass);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(PX + sx * (ELEVATOR.halfW + 0.18), (top + bottom) / 2, PZ);
    pane.renderOrder = 3;
    shaft.add(pane);
  }
  // Rings every ten metres, with a lit strip so the ride reads in the dark
  for (let y = -10; y > bottom; y -= 10) {
    box(PW + 0.6, 0.18, 0.18, darkSteel, PX, y, PZ - ELEVATOR.halfD - 0.18, shaft);
    box(PW + 0.6, 0.18, 0.18, darkSteel, PX, y, PZ + ELEVATOR.halfD + 0.18, shaft);
    box(0.06, 0.06, PD + 0.4, stripMat, PX - ELEVATOR.halfW - 0.05, y - 0.16, PZ, shaft);
    box(0.06, 0.06, PD + 0.4, stripMat, PX + ELEVATOR.halfW + 0.05, y - 0.16, PZ, shaft);
  }

  // ---------- the platform, its rails and gates ----------
  const platform = new THREE.Group();
  group.add(platform);
  box(PW, 0.16, PD, darkSteel, PX, -0.08, PZ, platform);
  // Gold outline and centre dashes, like a marked parking bay
  for (const sx of [-1, 1]) box(0.09, 0.03, PD - 0.2, gold, PX + sx * (ELEVATOR.halfW - 0.14), 0.015, PZ, platform);
  for (const sz of [-1, 1]) box(PW - 0.2, 0.03, 0.09, gold, PX, 0.015, PZ + sz * (ELEVATOR.halfD - 0.14), platform);
  for (let i = -2; i <= 2; i += 1) box(0.09, 0.025, 0.55, stripMat, PX, 0.012, PZ + i * 1.05, platform);
  // Corner posts the rails slide on
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(0.12, 1.15, 0.12, steel, PX + sx * (ELEVATOR.halfW - 0.06), 0.57, PZ + sz * (ELEVATOR.halfD - 0.06), platform);
      box(0.16, 0.1, 0.16, lampMat, PX + sx * (ELEVATOR.halfW - 0.06), 1.18, PZ + sz * (ELEVATOR.halfD - 0.06), platform);
    }
  }
  const rails = new THREE.Group();
  platform.add(rails);
  // Side rails (two bars each) and end gates with warning stripes
  for (const sx of [-1, 1]) {
    for (const h of [0.55, 1.0]) box(0.06, 0.06, PD - 0.12, steel, PX + sx * (ELEVATOR.halfW - 0.06), h, PZ, rails);
  }
  const stripeA = new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.7 });
  const stripeB = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.7 });
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 8; i += 1) {
      const seg = box(PW / 8 - 0.02, 0.34, 0.05, i % 2 ? stripeB : stripeA, PX - ELEVATOR.halfW + (i + 0.5) * (PW / 8), 0.62, PZ + sz * (ELEVATOR.halfD - 0.06), rails);
      seg.rotation.z = 0.0;
    }
    box(PW - 0.12, 0.06, 0.06, steel, PX, 1.0, PZ + sz * (ELEVATOR.halfD - 0.06), rails);
  }

  // ---------- floor indicator over the garage end ----------
  const indicatorMats = {
    garage: new THREE.MeshBasicMaterial({ map: signTexture(['GARAGE', 'car elevator ↓ Nashville']) }),
    nashville: new THREE.MeshBasicMaterial({ map: signTexture(['NASHVILLE', 'car elevator ↑ garage']) }),
    moving: new THREE.MeshBasicMaterial({ map: signTexture(['···', 'mind the gap']) }),
  };
  const indicator = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.98), indicatorMats.garage);
  indicator.position.set(PX, 3.4, PZ - ELEVATOR.halfD - 0.55);
  group.add(indicator);
  box(2.75, 1.12, 0.08, darkSteel, PX, 3.4, PZ - ELEVATOR.halfD - 0.62);

  // ---------- Nashville end: tunnel, parody portal, apron to the riverfront ----------
  const city = new THREE.Group();
  group.add(city);
  const mouthZ = 12.6; // north face of the tower, city out-coordinate
  // Tunnel walls and roof from the shaft to the mouth
  for (const sx of [-1, 1]) {
    box(0.3, 4.6, mouthZ - PZ + 1, concrete, PX + sx * (ELEVATOR.halfW + 0.55), CITY_STREET_Y + 2.3, (PZ + mouthZ) / 2, city);
  }
  box(PW + 1.4, 0.35, mouthZ - PZ + 1, concrete, PX, CITY_STREET_Y + 4.75, (PZ + mouthZ) / 2, city);
  // Light strips down the tunnel roof
  for (let z = PZ + 1.5; z < mouthZ; z += 2.4) {
    box(PW - 0.6, 0.05, 0.18, lampMat, PX, CITY_STREET_Y + 4.55, z, city);
  }
  // The portal: a big ring round the mouth, warning stripes, parody sign
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.34, 10, 40), steel);
  ring.position.set(PX, CITY_STREET_Y + 2.6, mouthZ + 0.25);
  ring.castShadow = true;
  city.add(ring);
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.09, 8, 40), stripMat);
  ringGlow.position.set(PX, CITY_STREET_Y + 2.6, mouthZ + 0.62);
  city.add(ringGlow);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const seg = box(0.62, 0.3, 0.1, i % 2 ? stripeB : stripeA, PX + Math.cos(a) * 3.62, CITY_STREET_Y + 2.6 + Math.sin(a) * 3.62, mouthZ + 0.3, city);
    seg.rotation.z = a + Math.PI / 2;
  }
  const portalSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 2.85),
    new THREE.MeshBasicMaterial({ map: signTexture(['BIGGS GARAGE ELEVATOR', 'Nashville · mind the cone']) })
  );
  portalSign.position.set(PX, CITY_STREET_Y + 7.6, mouthZ + 0.35);
  city.add(portalSign);
  box(7.9, 3.15, 0.18, darkSteel, PX, CITY_STREET_Y + 7.6, mouthZ + 0.2, city);
  const smallSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 1.28),
    new THREE.MeshBasicMaterial({ map: signTexture(['GARAGE ↑', 'mind the cone'], '#f2c94c', '#14181c') })
  );
  smallSign.position.set(PX + 5.4, CITY_STREET_Y + 1.7, mouthZ + 1.2);
  smallSign.rotation.y = -0.35;
  city.add(smallSign);
  box(0.09, 1.7, 0.09, steel, PX + 5.4, CITY_STREET_Y + 0.85, mouthZ + 1.28, city);
  // Traffic cones, because every great tunnel has one knocked over
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xe85d1f, roughness: 0.8 });
  const cone = (x: number, z: number, fallen: boolean) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 12), coneMat);
    c.position.set(x, CITY_STREET_Y + (fallen ? 0.24 : 0.31), z);
    if (fallen) c.rotation.z = Math.PI / 2 - 0.12;
    c.castShadow = true;
    city.add(c);
    box(0.44, 0.05, 0.44, coneMat, x, CITY_STREET_Y + 0.025, z, city);
  };
  cone(PX - 3.4, mouthZ + 2.2, false);
  cone(PX + 3.1, mouthZ + 3.4, true);
  cone(PX - 2.9, mouthZ + 6.5, false);

  // Apron road from the mouth north to the riverfront drive, plus Riverfront Drive and East Bank connectors
  const road = (w: number, d: number, x: number, z: number) => {
    const mesh = box(w, 0.06, d, asphalt, x, CITY_STREET_Y + 0.03, z, city);
    mesh.castShadow = false;
    return mesh;
  };
  // Apron from shaft/mouth to Riverfront Drive's south curb (z = 17)
  road(8.4, 17 - PZ, PX, (PZ + 17) / 2);
  // Riverfront Drive: r = -91..186 -> x = 91..-186, full 14m drivable width (z = 17..31)
  road(277, 14, -47.5, 24);
  // West East Bank avenue connector (r = -84 -> x = 84) linking Riverfront Drive to the street grid (o = -20)
  road(14, 41, 84, -3.5);
  // East avenue connector (r = 150 -> x = -150) linking Riverfront Drive north and south onto the grid
  road(14, 41, -150, -3.5);
  road(14, 31, -150, 46.5);

  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: 0.8 });
  for (let z = mouthZ + 2; z < 16.5; z += 3) box(0.14, 0.02, 1.3, dashMat, PX, CITY_STREET_Y + 0.075, z, city);
  for (let x = -180; x <= 78; x += 6) box(1.8, 0.02, 0.14, dashMat, x, CITY_STREET_Y + 0.075, 24, city);
  for (let z = -18; z <= 14; z += 6) {
    box(0.14, 0.02, 1.8, dashMat, 84, CITY_STREET_Y + 0.075, z, city);
    box(0.14, 0.02, 1.8, dashMat, -150, CITY_STREET_Y + 0.075, z, city);
  }
  for (let z = 35; z <= 56; z += 6) box(0.14, 0.02, 1.8, dashMat, -150, CITY_STREET_Y + 0.075, z, city);

  // Streetlights along the apron and Riverfront Drive south curb (outside the 14m roadway)
  const lightPost = (x: number, z: number) => {
    box(0.12, 5.4, 0.12, steel, x, CITY_STREET_Y + 2.7, z, city);
    box(0.5, 0.14, 0.24, lampMat, x, CITY_STREET_Y + 5.45, z, city);
  };
  lightPost(PX - 4.8, mouthZ + 3.2);
  lightPost(PX + 4.8, mouthZ + 3.2);
  for (const x of [-174, -126, -86, -46, 12, 52]) lightPost(x, 15.8);

  return {
    group,
    setPlatformY: (y) => {
      platform.position.y = y;
    },
    setRails: (amount) => {
      // Rails sink into the platform when open, rise to full height for the ride
      rails.position.y = -0.95 * (1 - amount);
      rails.visible = amount > 0.02;
    },
    setIndicator: (nashville, moving) => {
      indicator.material = moving ? indicatorMats.moving : nashville ? indicatorMats.nashville : indicatorMats.garage;
    },
  };
}
