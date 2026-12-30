/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import logoUrl from '../assets/images/wclub_storefront_logo.webp';

/** Height of the sign in metres. */
const SIGN_HEIGHT = 1.45;
const DEPTH = 0.07;
const LAYERS = 7;

/**
 * The W Club Biggs logo as a die-cut sign for the shopfront. Thin copies of the logo's
 * outline are stacked behind the face, which gives the cut-out shape real thickness.
 */
export function buildStorefrontSign(): THREE.Group {
  const sign = new THREE.Group();
  sign.name = 'storefront sign';
  // Hidden until the logo arrives, so no blank panel shows on the building
  sign.visible = false;

  const face = new THREE.MeshStandardMaterial({
    roughness: 0.45,
    emissive: 0xffffff,
    // Lit from within a little, so it still reads at night
    emissiveIntensity: 0.6,
    alphaTest: 0.5,
  });
  const edge = new THREE.MeshStandardMaterial({
    color: 0x0c3a3d,
    roughness: 0.5,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
  });
  const steel = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.4, metalness: 0.6 });

  let signDisposed = false;
  face.addEventListener('dispose', () => {
    signDisposed = true;
  });

  new THREE.TextureLoader().load(logoUrl, (tex: THREE.Texture) => {
    if (signDisposed) {
      tex.dispose();
      return;
    }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const width = (SIGN_HEIGHT * tex.image.width) / tex.image.height;
    const plane = new THREE.PlaneGeometry(width, SIGN_HEIGHT);

    face.map = tex;
    face.emissiveMap = tex;
    // Only the outline is wanted here; the near-black tint hides the picture itself
    edge.map = tex;
    face.needsUpdate = true;
    edge.needsUpdate = true;

    for (let i = 0; i < LAYERS; i++) {
      const slice = new THREE.Mesh(plane, edge);
      slice.position.z = (i / LAYERS) * DEPTH;
      slice.castShadow = i === 0;
      sign.add(slice);
    }
    const front = new THREE.Mesh(plane, face);
    front.position.z = DEPTH;
    sign.add(front);

    // Brackets back to the concrete ledge
    [-0.3, 0.3].forEach((x) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), steel);
      bracket.position.set(x, 0, -0.06);
      sign.add(bracket);
    });
    sign.visible = true;
    face.addEventListener('dispose', () => tex.dispose());
  });

  return sign;
}

/** The logo picture, loaded once however many coated copies of it there are */
let coated: { mat: THREE.MeshPhysicalMaterial; ready: boolean; waiting: THREE.Mesh[] } | undefined;

/**
 * The W Club Biggs logo coated flat into a surface, like it's sealed under
 * epoxy: clearcoat gloss over the picture, a little light of its own so it
 * still reads after dark. `wide` is how wide it is in metres; the picture is
 * near enough square. Hidden until the logo arrives, like the shopfront sign.
 */
export function buildCoatedLogo(wide: number): THREE.Mesh {
  if (!coated) {
    const mat = new THREE.MeshPhysicalMaterial({
      roughness: 0.12,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
      emissive: 0xffffff,
      emissiveIntensity: 0.35,
      alphaTest: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const entry = { mat, ready: false, waiting: [] as THREE.Mesh[] };
    coated = entry;
    let entryDisposed = false;
    mat.addEventListener('dispose', () => {
      entryDisposed = true;
      if (coated === entry) coated = undefined;
    });
    new THREE.TextureLoader().load(logoUrl, (tex: THREE.Texture) => {
      if (entryDisposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      mat.map = tex;
      mat.emissiveMap = tex;
      mat.needsUpdate = true;
      entry.ready = true;
      entry.waiting.forEach((mesh) => (mesh.visible = true));
      entry.waiting = [];
      mat.addEventListener('dispose', () => tex.dispose());
    });
  }
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * (1024 / 1023)), coated.mat);
  logo.name = 'coated W Club Biggs logo';
  logo.visible = coated.ready;
  if (!coated.ready) coated.waiting.push(logo);
  return logo;
}
