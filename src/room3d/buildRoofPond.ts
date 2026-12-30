import * as THREE from 'three';
import { ROOF, ROOF_POND } from './houseSize';
import { createEpoxyTigerFloor } from './marble';

/**
 * The walk-on glass window in the roof deck. It is just a glass floor
 * section now — Mike: "Tank only at the staircase", so the one fish tank
 * is the staircase tank built into the wall and floor, and there is no
 * second tank up here. Through this glass he sees Biggs's room below;
 * the fish are seen from the roof through the glass floor section over
 * the staircase tank's top segment.
 */
export function buildRoofPond(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'rooftop glass floor window';
  const { x0, x1, z0, z1 } = ROOF_POND;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  const Y = ROOF.y;

  const box = (bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  // A face each way at the old pane's top (deck height) and bottom, never
  // one transparent box: its far face blended through the near one
  const paneMat = createEpoxyTigerFloor();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paneMat);
  pane.rotation.x = -Math.PI / 2;
  pane.position.set(cx, Y, cz);
  pane.name = 'rooftop glass floor';
  pane.renderOrder = 5;
  const paneUnder = new THREE.Mesh(new THREE.PlaneGeometry(w, d), paneMat);
  paneUnder.rotation.x = Math.PI / 2;
  paneUnder.position.set(cx, Y - 0.05, cz);
  paneUnder.renderOrder = 5;
  group.add(pane, paneUnder);
  const frame = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.4, metalness: 0.6 });
  [z0 + 0.045, z1 - 0.045].forEach((z) => box(w, 0.052, 0.09, frame, cx, Y - 0.025, z));
  [x0 + 0.045, x1 - 0.045].forEach((x) => box(0.09, 0.052, d, frame, x, Y - 0.025, cz));
  return group;
}
