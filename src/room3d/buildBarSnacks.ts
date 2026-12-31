/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { BAR, ROOF } from './houseSize';

const GUMMIES = '/assets/villa/biggs-gummies.webp?v=1';
const CRACKER = '/assets/villa/biggs-cracker.webp?v=1';

/** A bag of Biggs Gummies and a plate of Biggs cheese crackers, out on the hydration bar beside the Some Smooth. */
export function buildBarSnacks(): THREE.Group {
  const group = new THREE.Group();
  const loader = new THREE.TextureLoader();
  const picture = (url: string) => {
    const map = loader.load(url);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
    mat.addEventListener('dispose', () => map.dispose());
    return mat;
  };
  const TOP = ROOF.y + BAR.top;
  const facing = -Math.PI / 2;

  // The bag, stood up and facing the deck. Sizes follow the picture: 0.7 wide for 1 high
  const HIGH = 0.34;
  const bag = new THREE.Mesh(new THREE.PlaneGeometry(HIGH * 0.74, HIGH), picture(GUMMIES));
  bag.position.set(BAR.x + 0.04, TOP + HIGH / 2, BAR.z - 0.08);
  bag.rotation.y = facing;
  group.add(bag);

  // The plate, with crackers laid on it and one stood up so it reads from the deck
  const plateX = BAR.x - 0.2;
  const plateZ = BAR.z + 0.14;
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.11, 0.016, 28),
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.3 })
  );
  plate.position.set(plateX, TOP + 0.008, plateZ);
  group.add(plate);

  const cracker = picture(CRACKER);
  const shape = new THREE.PlaneGeometry(0.098, 0.14);
  const lay = (dx: number, up: number, dz: number, turn: number, tilt: number) => {
    const one = new THREE.Mesh(shape, cracker);
    one.position.set(plateX + dx, TOP + up, plateZ + dz);
    one.rotation.order = 'YXZ';
    one.rotation.set(tilt, facing + turn, 0);
    group.add(one);
  };
  const flat = -Math.PI / 2;
  lay(-0.025, 0.02, -0.05, 0.5, flat);
  lay(-0.03, 0.024, 0.045, -0.45, flat);
  lay(0.035, 0.084, 0, 0, -0.3);
  return group;
}
