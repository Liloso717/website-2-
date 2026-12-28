/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { DEEPER, FRONT_DOOR } from './houseSize';
import { isMobileOrLowMemDevice } from '../dressup/utils/mobilePerf';
import bedroomArtUrl from '../assets/images/villa_bedroom_art_900.webp';
import bedroomPosterUrl from '../assets/images/villa_bedroom_poster_1000.webp';
import sealRugUrl from '../assets/images/villa_seal_rug_900.webp';
import sealStoneUrl from '../assets/images/villa_seal_stone_1024.webp';

/** Loads a picture, hands it over once ready, and frees it with the material that uses it. */
function withPicture(url: string, material: THREE.Material, apply: (tex: THREE.Texture) => void) {
  let disposed = false;
  material.addEventListener('dispose', () => {
    disposed = true;
  });
  new THREE.TextureLoader().load(url, (tex: THREE.Texture) => {
    if (disposed) {
      tex.dispose();
      return;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = isMobileOrLowMemDevice() ? 4 : 8;
    apply(tex);
    material.needsUpdate = true;
    material.addEventListener('dispose', () => tex.dispose());
  });
}

/** The two framed prints side by side above the loft bed. Their left edge is at x 0. */
function buildBedroomArt(): THREE.Group {
  const wall = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.34, metalness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xdcb65e, roughness: 0.24, metalness: 0.88 });
  const tall = 0.96;
  let x = 0;
  [
    { url: bedroomArtUrl, wide: tall },
    { url: bedroomPosterUrl, wide: tall * 0.782 },
  ].forEach(({ url, wide }) => {
    const print = framedPrint(url, wide, tall, black, gold);
    print.position.x = x + wide / 2 + 0.05;
    x += wide + 0.18;
    wall.add(print);
  });
  return wall;
}

function framedPrint(url: string, wide: number, tall: number, black: THREE.Material, gold: THREE.Material): THREE.Group {
  const art = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.1, tall + 0.1, 0.06), black);
  frame.castShadow = true;
  const goldFillet = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.034, tall + 0.034, 0.064), gold);
  const print = new THREE.MeshPhysicalMaterial({
    color: 0xd8d4cc,
    roughness: 0.42,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  });
  withPicture(url, print, (tex) => {
    print.color.set(0xffffff);
    print.map = tex;
    print.emissive.set(0xffffff);
    print.emissiveMap = tex;
    print.emissiveIntensity = 0.16;
  });
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), print);
  canvas.position.z = 0.034;
  art.add(frame, goldFillet, canvas);
  return art;
}

/** Round woven mat with the seal, for the showroom floor. */
function buildSealMat(diameter: number): THREE.Group {
  const mat = new THREE.Group();
  const border = new THREE.MeshStandardMaterial({ color: 0x004b26, roughness: 0.95 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(diameter / 2, diameter / 2, 0.012, 56), border);
  base.receiveShadow = true;
  const weave = new THREE.MeshStandardMaterial({ color: 0xf3eee0, roughness: 0.95 });
  withPicture(sealRugUrl, weave, (tex) => {
    weave.color.set(0xffffff);
    weave.map = tex;
  });
  const top = new THREE.Mesh(new THREE.CircleGeometry(diameter / 2, 56), weave);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.008;
  top.receiveShadow = true;
  mat.add(base, top);
  return mat;
}

/**
 * The seal set into the driveway. It multiplies over the cobbles, so the ink stains the
 * stone and every joint still shows through, instead of looking like a sticker.
 */
function buildDrivewaySeal(diameter: number): THREE.Mesh {
  const ink = new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
  });
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(diameter, diameter), ink);
  seal.rotation.x = -Math.PI / 2;
  withPicture(sealStoneUrl, ink, (tex) => {
    ink.map = tex;
  });
  return seal;
}

/** Everything branded that hangs on a wall or lies on the ground around the villa. */
export function buildBrandDecor(): THREE.Group {
  const decor = new THREE.Group();

  const art = buildBedroomArt();
  art.position.set(3.64, 5.22, -3.58);

  const mat = buildSealMat(2.5);
  mat.position.set(2.75, 0.067, -0.1);

  // In the middle of the walkway, read as you come up to the front door
  const seal = new THREE.Group();
  seal.add(buildDrivewaySeal(2.7));
  seal.position.set(FRONT_DOOR.x, 0.076, 5.15 + DEEPER);

  decor.add(art, mat, seal);
  return decor;
}
