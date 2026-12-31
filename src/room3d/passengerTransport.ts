/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

/**
 * Biggs doesn't drive. He rides: a chauffeur for his own cars, Ubers, and
 * Nashville buses (WeGo-style). This module is the light visual kit for
 * those rides — one chauffeur figure, one Uber sedan, one bus, and the
 * bus-stop list. All of it is a handful of boxes; the ride logic lives in
 * createVillaScene and follows the existing GPS route polyline.
 */

export interface BusStop {
  id: string;
  name: string;
  /** NAV_DESTINATIONS id whose street edge is this stop */
  destId: string;
}

/** Stops on the routes Biggs actually rides, at their GPS street edges. */
export const BUS_STOPS: BusStop[] = [
  { id: 'riverfront', name: 'Riverfront / Broadway', destId: 'bridge' },
  { id: 'wego-central', name: 'WeGo Central', destId: 'bus-station' },
  { id: 'broadway-5th', name: 'Broadway & 5th', destId: 'fifth' },
  { id: 'gulch', name: 'The Gulch', destId: 'the-gulch' },
  { id: 'centennial', name: 'Centennial Park', destId: 'centennial-park' },
  { id: 'jefferson', name: 'Jefferson St', destId: 'jefferson' },
  { id: 'buchanan', name: 'Buchanan St', destId: 'locker-room' },
  { id: 'east-bank', name: 'East Bank', destId: 'east-bank' },
];

/** Uber fare: base + per-km, rounded to the dollar. */
export const uberFare = (metres: number) => Math.max(7, Math.round(4.5 + (metres / 1000) * 1.9));
/** Bus fare is the flat WeGo-style fare. */
export const BUS_FARE = 2;

const mat = (color: number, roughness = 0.6) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.08 });
const box = (parent: THREE.Group, w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};
const wheel = (parent: THREE.Group, x: number, z: number, r = 0.34) => {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, 0.24, 14).rotateZ(Math.PI / 2),
    mat(0x14161a, 0.9)
  );
  mesh.position.set(x, r, z);
  parent.add(mesh);
};

/** A suited chauffeur, seated, hands to the wheel. Local +z is car-forward. */
export function buildChauffeur(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'chauffeur';
  const suit = 0x1b1e26;
  const skin = 0x8a5a3b;
  box(g, 0.34, 0.52, 0.22, suit, 0, 0.42, 0); // torso
  box(g, 0.13, 0.3, 0.05, 0xf2ead8, 0, 0.46, 0.12); // shirt front
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), mat(skin, 0.7));
  head.position.set(0, 0.82, 0.01);
  g.add(head);
  box(g, 0.3, 0.07, 0.3, 0x101216, 0, 0.93, 0.01); // chauffeur cap
  box(g, 0.3, 0.03, 0.16, 0x101216, 0, 0.9, 0.2); // cap brim
  for (const s of [-1, 1]) {
    const arm = box(g, 0.09, 0.09, 0.46, suit, s * 0.2, 0.52, 0.24); // arms to wheel
    arm.rotation.x = -0.25;
    box(g, 0.12, 0.12, 0.5, suit, s * 0.11, 0.12, 0.26); // thighs
    box(g, 0.11, 0.42, 0.11, suit, s * 0.11, -0.12, 0.48); // shins
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });
  return g;
}

/** Uber sedan: black, roof sign, driver up front. Local +z forward, ground at y=0. */
export function buildUberCar(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'uber';
  box(g, 1.78, 0.52, 4.6, 0x15171c, 0, 0.55, 0);
  box(g, 1.62, 0.5, 2.3, 0x1d2129, 0, 1.02, -0.15);
  box(g, 1.5, 0.34, 2.0, 0x2b3a44, 0, 1.04, -0.15); // glass band
  box(g, 0.52, 0.16, 0.3, 0xffffff, 0, 1.38, -0.15); // roof sign
  box(g, 1.5, 0.14, 0.06, 0xfff2cc, 0, 0.62, 2.31); // headlights
  box(g, 1.5, 0.12, 0.06, 0xb02020, 0, 0.66, -2.31); // taillights
  for (const sx of [-0.82, 0.82]) for (const sz of [-1.5, 1.5]) wheel(g, sx, sz);
  const driver = buildChauffeur();
  driver.position.set(0.4, 0.55, 0.55);
  driver.scale.setScalar(0.92);
  g.add(driver);
  return g;
}

/** Nashville bus, WeGo-style teal/white. Local +z forward, ground at y=0. */
export function buildBus(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'nashville-bus';
  box(g, 2.55, 2.5, 10.5, 0xe8e4da, 0, 1.75, 0);
  box(g, 2.57, 0.7, 10.5, 0x0e7d8c, 0, 0.85, 0); // teal skirt band
  box(g, 2.57, 0.85, 9.6, 0x24333d, 0, 2.35, -0.2); // window band
  box(g, 2.3, 1.1, 0.08, 0x24333d, 0, 2.1, 5.26); // windshield
  box(g, 1.7, 0.34, 0.08, 0xffb020, 0, 2.95, 5.26); // route sign
  box(g, 2.2, 0.16, 0.08, 0xfff2cc, 0, 0.75, 5.26);
  box(g, 2.2, 0.16, 0.08, 0xb02020, 0, 0.9, -5.26);
  for (const sx of [-1.15, 1.15]) for (const sz of [-3.4, 3.4]) wheel(g, sx, sz, 0.48);
  const driver = buildChauffeur();
  driver.position.set(0.75, 1.15, 4.35);
  g.add(driver);
  return g;
}

/** Bus stop sign + shelter bench, placed at a stop's street edge. */
export function buildBusStopSign(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bus-stop';
  box(g, 0.09, 3.1, 0.09, 0x3a4149, 0, 1.55, 0);
  box(g, 0.85, 0.62, 0.06, 0x0e7d8c, 0, 2.85, 0);
  box(g, 0.7, 0.2, 0.07, 0xffffff, 0, 2.95, 0);
  box(g, 2.2, 0.09, 0.55, 0x5a4632, 0, 0.55, 0.45); // bench
  box(g, 2.4, 0.07, 0.9, 0x2a3138, 0, 2.45, 0.45); // shelter roof
  for (const sx of [-1.05, 1.05]) box(g, 0.07, 2.45, 0.07, 0x3a4149, sx, 1.22, 0.8);
  return g;
}
