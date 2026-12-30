/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { softBox } from './softBox';

/**
 * The valet: one visible person who fetches and parks the cars, so a car
 * never drives itself with nobody in it. Cheap articulated figure (vest,
 * cap, gold trim) with walk/stand/sit poses, plus his post sign by the
 * garage door. Origin at the feet, facing +z like Biggs.
 */

export type ValetPose = 'stand' | 'walk' | 'sit';

export interface ValetHandle {
  group: THREE.Group;
  /** The VALET post sign; place it once at his post */
  post: THREE.Group;
  setPose: (pose: ValetPose, t: number, speed01?: number) => void;
}

export function buildValet(): ValetHandle {
  const skin = new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.65 });
  const vest = new THREE.MeshStandardMaterial({ color: 0x0c3a3d, roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.35, metalness: 0.6 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.8 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.85 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });

  const group = new THREE.Group();
  group.name = 'Valet';
  const part = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const hips = new THREE.Group();
  hips.position.y = 0.8;
  group.add(hips);
  part(hips, softBox(0.34, 0.2, 0.22, 0.05), pants, 0, 0, 0);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  hips.add(torso);
  part(torso, softBox(0.4, 0.52, 0.24, 0.07), vest, 0, 0.26, 0);
  part(torso, softBox(0.42, 0.07, 0.26, 0.02), gold, 0, 0.05, 0); // gold waistband
  part(torso, softBox(0.1, 0.4, 0.02, 0.01), shirt, 0, 0.3, 0.125); // shirt front
  part(torso, softBox(0.05, 0.05, 0.02, 0.01), gold, 0, 0.38, 0.14); // badge

  const head = new THREE.Group();
  head.position.y = 0.58;
  torso.add(head);
  const skull = part(head, new THREE.SphereGeometry(0.145, 16, 12), skin, 0, 0.13, 0);
  skull.scale.set(0.92, 1.05, 0.96);
  // Cap: crown + brim, teal with gold band
  const crown = part(head, new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), vest, 0, 0.17, -0.01);
  crown.scale.set(0.95, 0.8, 1);
  part(head, softBox(0.2, 0.025, 0.14, 0.01), vest, 0, 0.19, 0.17);
  part(head, new THREE.CylinderGeometry(0.15, 0.155, 0.035, 16), gold, 0, 0.185, -0.01);

  const makeArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.46, 0);
    torso.add(shoulder);
    part(shoulder, softBox(0.11, 0.34, 0.12, 0.04), shirt, 0, -0.15, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    part(elbow, softBox(0.095, 0.3, 0.1, 0.035), skin, 0, -0.13, 0);
    part(elbow, new THREE.SphereGeometry(0.055, 10, 8), skin, 0, -0.3, 0.01);
    return { shoulder, elbow };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.06, 0);
    hips.add(hip);
    part(hip, softBox(0.15, 0.4, 0.17, 0.05), pants, 0, -0.19, 0);
    const knee = new THREE.Group();
    knee.position.y = -0.38;
    hip.add(knee);
    part(knee, softBox(0.125, 0.36, 0.14, 0.04), pants, 0, -0.17, 0);
    part(knee, softBox(0.13, 0.07, 0.26, 0.02), shoe, 0, -0.36, 0.05);
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Post sign: gold pole, teal board, VALET in gold letters
  const post = new THREE.Group();
  post.name = 'ValetPost';
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 10), gold);
  pole.position.y = 0.62;
  pole.castShadow = true;
  post.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.06, 14), vest);
  base.position.y = 0.03;
  post.add(base);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c3a3d';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#d8b15a';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = '#f4d482';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VALET', 128, 66);
  }
  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 4;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.32, 0.04),
    [
      vest,
      vest,
      vest,
      vest,
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5, emissive: 0x33270d }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5, emissive: 0x33270d }),
    ]
  );
  board.position.y = 1.32;
  board.castShadow = true;
  post.add(board);

  let poseT = 0;
  const setPose = (pose: ValetPose, t: number, speed01 = 1) => {
    poseT = t;
    if (pose === 'sit') {
      hips.position.y = 0.52;
      torso.rotation.x = 0.14;
      head.rotation.x = -0.06;
      legL.hip.rotation.x = -1.38;
      legR.hip.rotation.x = -1.38;
      legL.knee.rotation.x = 1.32;
      legR.knee.rotation.x = 1.32;
      armL.shoulder.rotation.x = -0.92;
      armR.shoulder.rotation.x = -0.92;
      armL.shoulder.rotation.z = 0.22;
      armR.shoulder.rotation.z = -0.22;
      armL.elbow.rotation.x = -0.35;
      armR.elbow.rotation.x = -0.35;
      return;
    }
    hips.position.y = 0.8;
    torso.rotation.x = pose === 'walk' ? 0.07 : 0.02;
    head.rotation.x = 0;
    const swing = pose === 'walk' ? Math.sin(t * 9.5) * 0.62 * speed01 : 0;
    const bob = pose === 'walk' ? Math.abs(Math.sin(t * 9.5)) * 0.045 * speed01 : Math.sin(t * 1.7) * 0.008;
    hips.position.y += bob;
    legL.hip.rotation.x = swing;
    legR.hip.rotation.x = -swing;
    legL.knee.rotation.x = pose === 'walk' ? Math.max(0, -Math.sin(t * 9.5 - 0.7)) * 0.85 * speed01 : 0.03;
    legR.knee.rotation.x = pose === 'walk' ? Math.max(0, Math.sin(t * 9.5 - 0.7)) * 0.85 * speed01 : 0.03;
    armL.shoulder.rotation.x = -swing * 0.75;
    armR.shoulder.rotation.x = swing * 0.75;
    armL.shoulder.rotation.z = 0.1;
    armR.shoulder.rotation.z = -0.1;
    armL.elbow.rotation.x = pose === 'walk' ? -0.45 : -0.16;
    armR.elbow.rotation.x = pose === 'walk' ? -0.45 : -0.16;
    void poseT;
  };
  setPose('stand', 0);
  return { group, post, setPose };
}
