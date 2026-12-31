/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import labelUrl from '../assets/images/some_smooth_label.webp';
import { softBox } from './softBox';

/** Things Biggs holds in one hand */
export type HandItem = 'drink' | 'remote' | 'mic' | 'card';

interface BottleLook {
  mat: THREE.MeshStandardMaterial;
  whole: THREE.BufferGeometry;
  body: THREE.BufferGeometry;
  cap: THREE.BufferGeometry;
}
let look: BottleLook | null = null;
const BOTTLE_H = 0.215;
const BOTTLE_R = BOTTLE_H * (550 / 1512 / 2);
// Its outline, read off the picture: how wide it is, going up from the base
const SHOULDERS: [number, number][] = [
  [0, 0], [0.86, 0.001], [0.97, 0.02], [1, 0.05], [0.985, 0.3], [0.99, 0.6], [1, 0.74], [0.95, 0.8], [0.8, 0.852], [0.68, 0.878],
];
const LID: [number, number][] = [[0.68, 0.895], [0.74, 0.897], [0.74, 0.985], [0.7, 1], [0, 1]];

const lathe = (outline: [number, number][]) => new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x * BOTTLE_R, y * BOTTLE_H)), 28);

/** The label is printed straight on from the front, and again from the back */
function labelled(outline: [number, number][]): THREE.BufferGeometry {
  const geo = lathe(outline);
  const at = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    const across = at.getX(i) / BOTTLE_R / 2;
    uv.setXY(i, 0.5 + (at.getZ(i) >= 0 ? across : -across) * 0.985, at.getY(i) / BOTTLE_H);
  }
  return geo;
}

function bottleLook(): BottleLook {
  if (look) return look;
  const mat = new THREE.MeshStandardMaterial({ color: 0xd81f6a, roughness: 0.22, metalness: 0.02, emissive: 0xffffff, emissiveIntensity: 0 });
  const made: BottleLook = { mat, whole: labelled([...SHOULDERS, ...LID]), body: labelled(SHOULDERS), cap: labelled([[0, 0.9], ...LID]) };
  look = made;
  new THREE.TextureLoader().load(labelUrl, (tex: THREE.Texture) => {
    if (look !== made) return tex.dispose();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mat.map = mat.emissiveMap = tex;
    mat.emissiveIntensity = 0.18;
    mat.color.set(0xffffff);
    mat.needsUpdate = true;
  });
  mat.addEventListener('dispose', () => {
    mat.map?.dispose();
    if (look !== made) return;
    look = null;
    [made.whole, made.body, made.cap].forEach((geo) => geo.dispose());
  });
  return made;
}

/** A bottle of Some Smooth, standing on its base, with the real label front and back. All of them share one picture. */
export function buildSmoothBottle(): THREE.Mesh {
  const { whole, mat } = bottleLook();
  const bottle = new THREE.Mesh(whole, mat);
  bottle.castShadow = true;
  return bottle;
}

/** How far the grip in the middle of the bottle is from its lip, and from the middle of its cap */
export const GRIP_TO_LIP = BOTTLE_H * (0.985 - 0.42);
export const GRIP_TO_CAP = BOTTLE_H * (0.945 - 0.42);

/** The one he drinks from: the cap comes off it. It's placed by the middle of the bottle, where his hand closes */
export function buildOpeningBottle(): { group: THREE.Group; cap: THREE.Mesh } {
  const { body, cap: lid, mat } = bottleLook();
  const group = new THREE.Group();
  const bottle = new THREE.Mesh(body, mat);
  const neck = new THREE.Mesh(
    lathe([[0.68, 0.878], [0.6, 0.888], [0.6, 0.925], [0.65, 0.93], [0.65, 0.94], [0.6, 0.945], [0.6, 0.983], [0.52, 0.985], [0.52, 0.93], [0, 0.93]]),
    new THREE.MeshStandardMaterial({ color: 0xe0568c, roughness: 0.18, metalness: 0.02, side: THREE.DoubleSide })
  );
  const cap = new THREE.Mesh(lid, mat);
  [bottle, neck, cap].forEach((mesh) => {
    mesh.castShadow = true;
    mesh.position.y = -BOTTLE_H * 0.42;
    group.add(mesh);
  });
  return { group, cap };
}

/** Each item's middle is where his hand closes on it */
export function buildHandProps(): { props: Record<HandItem, THREE.Group>; cap: THREE.Mesh; remoteButtons: THREE.MeshStandardMaterial[] } {
  const { group: drink, cap } = buildOpeningBottle();

  const black = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.42 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: 0.28, metalness: 0.8 });
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    to.add(mesh);
  };
  const button = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, emissive: color, emissiveIntensity: 0.35 });

  // His BIG SQUARE TV remote: chunky slab, real buttons that light when pressed
  const remote = new THREE.Group();
  part(softBox(0.165, 0.165, 0.038, 0.02, 2), black, 0, 0.02, 0, remote);
  part(softBox(0.15, 0.15, 0.006, 0.014, 1), silver, 0, 0.02, 0.018, remote);
  const remoteButtons: THREE.MeshStandardMaterial[] = [];
  const btnColors = [0xef4444, 0x17938e, 0xf4b93a];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const mat = button(row === 0 ? btnColors[col] : 0x2b333b);
      mat.emissiveIntensity = row === 0 ? 0.5 : 0.12;
      remoteButtons.push(mat);
      part(
        softBox(0.038, 0.02, 0.01, 0.005, 1),
        mat,
        -0.048 + col * 0.048,
        0.078 - row * 0.03,
        0.024,
        remote
      );
    }
  }

  const mic = new THREE.Group();
  part(new THREE.CylinderGeometry(0.0165, 0.0115, 0.16, 18), black, 0, -0.01, 0, mic);
  part(new THREE.CylinderGeometry(0.021, 0.018, 0.014, 18), silver, 0, 0.074, 0, mic);
  part(new THREE.SphereGeometry(0.027, 18, 14), silver, 0, 0.1, 0, mic);
  // Filled with whichever booking card he's carrying
  const card = new THREE.Group();

  return { props: { drink, remote, mic, card }, cap, remoteButtons };
}
