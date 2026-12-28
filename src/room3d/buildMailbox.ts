/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { quads } from './quads';
import { softBox } from './softBox';
import { BODY, drawnSurface, HEADING, siteFonts } from './wallPictures';

interface MailboxMaterials {
  metal: THREE.Material;
  gold: THREE.Material;
  concrete: THREE.Material;
}

export interface MailboxHandle {
  group: THREE.Group;
  /** Drops the door, raises the flag and slides a letter out. It shuts again by itself. */
  open: () => void;
  isMoving: () => boolean;
  update: (dt: number) => void;
}

const WIDTH = 0.34;
const DEPTH = 0.56;
const SIDE = 0.2;
const POST = 0.86;
/** Long enough to see it open before the newsletter comes up */
const STAYS_OPEN = 2.6;

/** The mailbox at the curb: a round-topped box in the club's teal, for signing up to the newsletter. */
export function buildMailbox({ metal, gold, concrete }: MailboxMaterials): MailboxHandle {
  const group = new THREE.Group();
  const teal = new THREE.MeshStandardMaterial({ color: 0x17757a, roughness: 0.32, metalness: 0.25 });
  const inside = new THREE.MeshStandardMaterial({ color: 0x0a2426, roughness: 0.9 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xfbf6e9, roughness: 0.8, emissive: 0xfbf6e9, emissiveIntensity: 0.12 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd9412b, roughness: 0.45 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };

  // Post
  add(softBox(0.34, 0.07, 0.34, 0.015, 1), concrete, 0, 0.035, 0);
  add(softBox(0.09, POST, 0.09, 0.012, 1), metal, 0, POST / 2, 0);
  add(softBox(0.2, 0.03, 0.42, 0.008, 1), metal, 0, POST + 0.015, 0);

  // Box: straight sides under a half-round roof, open at the front
  const arch = (w: number, side: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, side);
    shape.absarc(0, side, w / 2, 0, Math.PI, false);
    shape.lineTo(-w / 2, 0);
    return shape;
  };
  const body = new THREE.Group();
  body.position.y = POST + 0.03;
  group.add(body);
  const shell = arch(WIDTH, SIDE);
  const hollow = new THREE.Shape();
  hollow.moveTo(-WIDTH / 2 + 0.015, 0.015);
  hollow.lineTo(WIDTH / 2 - 0.015, 0.015);
  hollow.lineTo(WIDTH / 2 - 0.015, SIDE);
  hollow.absarc(0, SIDE, WIDTH / 2 - 0.015, 0, Math.PI, false);
  hollow.lineTo(-WIDTH / 2 + 0.015, 0.015);
  shell.holes.push(hollow);
  add(new THREE.ExtrudeGeometry(shell, { depth: DEPTH, bevelEnabled: false, curveSegments: 24 }), teal, 0, 0, -DEPTH / 2, body);
  add(new THREE.ShapeGeometry(arch(WIDTH - 0.01, SIDE), 24), inside, 0, 0.002, -DEPTH / 2 + 0.03, body).castShadow = false;
  const backPlate = add(new THREE.ShapeGeometry(arch(WIDTH, SIDE), 24), teal, 0, 0, -DEPTH / 2, body);
  backPlate.rotation.y = Math.PI;

  // Door, hinged along the bottom, with the name on it
  const door = new THREE.Group();
  door.position.set(0, 0.004, DEPTH / 2 + 0.002);
  body.add(door);
  add(new THREE.ExtrudeGeometry(arch(WIDTH + 0.012, SIDE), { depth: 0.016, bevelEnabled: false, curveSegments: 24 }), teal, 0, 0, 0, door);
  add(softBox(0.06, 0.022, 0.026, 0.006, 1), gold, 0, SIDE + 0.105, 0.028, door);
  const words = drawnSurface(512, 320, true);
  const paint = () =>
    words.paint((ctx) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f4d482';
      ctx.font = `800 92px ${HEADING}`;
      ctx.fillText('W Club', 256, 88, 480);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 112px ${HEADING}`;
      ctx.fillText('Mail', 256, 214, 480);
    });
  paint();
  void siteFonts().then(paint);
  const onSide = (x: number, turn: number) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0.12, 0);
  const doorWords = quads(words.material, [{ width: 0.29, height: 0.181, at: new THREE.Matrix4().setPosition(0, 0.135, 0.0175) }]);
  door.add(doorWords);
  body.add(
    quads(words.material, [
      { width: 0.32, height: 0.2, at: onSide(WIDTH / 2 + 0.002, Math.PI / 2) },
      { width: 0.32, height: 0.2, at: onSide(-WIDTH / 2 - 0.002, -Math.PI / 2) },
    ])
  );

  // Letter, waiting inside
  const letter = new THREE.Group();
  body.add(letter);
  add(softBox(0.24, 0.15, 0.008, 0.003, 1), paper, 0, 0, 0, letter);
  const flap = add(new THREE.ConeGeometry(0.012, 0.004, 20), red, 0.088, 0.043, 0.006, letter);
  flap.rotation.x = Math.PI / 2;
  flap.scale.set(1.5, 1, 1.5);
  const front = drawnSurface(480, 300, true);
  const paintLetter = () =>
    front.paint((ctx) => {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0c3a3d';
      ctx.font = `800 50px ${HEADING}`;
      ctx.fillText('Thewclubbiggs', 34, 120, 412);
      ctx.fillText('Newsletter', 34, 178, 412);
      ctx.fillStyle = '#7a3a14';
      ctx.font = `600 27px ${BODY}`;
      ctx.fillText('New tracks, tour dates and drops', 34, 244, 412);
    });
  paintLetter();
  void siteFonts().then(paintLetter);
  letter.add(quads(front.material, [{ width: 0.232, height: 0.145, at: new THREE.Matrix4().makeTranslation(0, 0, 0.0048) }]));

  // Flag on his right-hand side
  const flag = new THREE.Group();
  flag.position.set(WIDTH / 2 + 0.018, 0.12, 0.1);
  body.add(flag);
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14), gold, 0, 0, 0, flag).rotation.z = Math.PI / 2;
  add(softBox(0.01, 0.2, 0.022, 0.003, 1), red, 0.004, 0.1, 0, flag);
  add(softBox(0.01, 0.075, 0.12, 0.003, 1), red, 0.004, 0.18, -0.045, flag);

  let openFor = 0;
  let amount = 0;
  const pose = () => {
    const eased = amount * amount * (3 - 2 * amount);
    door.rotation.x = eased * 1.75;
    flag.rotation.x = (1 - eased) * -1.5;
    letter.position.set(0, 0.105 + eased * 0.012, THREE.MathUtils.lerp(-0.12, DEPTH / 2 + 0.05, eased));
    letter.rotation.x = -0.2 * eased;
  };
  pose();

  return {
    group,
    open: () => {
      openFor = STAYS_OPEN;
    },
    isMoving: () => openFor > 0 || amount > 0,
    update: (dt) => {
      if (openFor <= 0 && amount <= 0) return;
      openFor = Math.max(0, openFor - dt);
      amount = THREE.MathUtils.clamp(amount + (openFor > 0 ? dt * 2.4 : -dt * 1.8), 0, 1);
      pose();
    },
  };
}
