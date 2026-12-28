/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import {
  CONTINENT_POLYGONS,
  COUNTRY_BORDER_STENCILS,
  placeName,
  STATE_BORDER_STENCILS,
  STICKY_PALETTES,
  tourStops,
  type StickyNotePin,
} from '../components/worldMapData';
import { Joiner, place, tint } from '../squads/shapes';
import { GLOBE } from './houseSize';
import { BODY, drawnSurface, siteFonts } from './wallPictures';

export interface TourGlobeHandle {
  group: THREE.Group;
  /** What he walks round: narrower than the ring, which is up at his chest */
  footprint: THREE.Object3D;
  /** The parts that turn, which must not be joined with the rest of the house */
  moving: THREE.Object3D[];
  setPins: (pins: StickyNotePin[]) => void;
  /** Turns that place round to the front and flies its flag. Null takes the flag down */
  show: (id: string | null) => void;
  /** Pushed round by a finger, in radians */
  spin: (across: number, down: number) => void;
  /** The pin nearest that spot on the page, or null. `far` is how close it has to be, in pixels */
  pick: (camera: THREE.PerspectiveCamera, x: number, y: number, width: number, height: number, far: number) => string | null;
  /** `inUse` stops it turning by itself */
  update: (dt: number, inUse: boolean) => void;
}

const FLOOR = 3.6;
const MOST_PINS = 40;
const FRONT = new THREE.Vector3(0, 0, -1);

/** Where a place is on the ball before it's turned */
const onBall = (lon: number, lat: number, r: number, out: THREE.Vector3) => {
  const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return out.set(Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)).multiplyScalar(r);
};

/**
 * The tour globe: a big one on a walnut stand in the loft's front window. It has a pin in every city on the tour map,
 * and Biggs turns it to whichever one is picked. Its front is the side facing into the room (-Z).
 */
export function buildTourGlobe(): TourGlobeHandle {
  const group = new THREE.Group();
  const { x, z, y, r } = GLOBE;

  // ---------- the stand ----------
  const solid = new Joiner();
  const shiny = new Joiner();
  const walnut = tint(0x6a452b);
  const brass = tint(0xd8ab4c);
  const ring = y - FLOOR;
  solid.add(place(new THREE.TorusGeometry(r + 0.1, 0.035, 12, 72).rotateX(Math.PI / 2).scale(1, 0.7, 1), 0, ring, 0), walnut);
  solid.add(place(new THREE.CylinderGeometry(0.3, 0.36, 0.05, 48), 0, 0.03, 0), walnut);
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const leg = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx * (r + 0.1), ring, cz * (r + 0.1)),
      new THREE.Vector3(cx * (r + 0.13), ring * 0.62, cz * (r + 0.13)),
      new THREE.Vector3(cx * 0.3, ring * 0.24, cz * 0.3),
      new THREE.Vector3(cx * 0.24, 0.04, cz * 0.24),
    ]);
    solid.add(new THREE.TubeGeometry(leg, 22, 0.026, 10), walnut);
  }
  // The brass arm that holds it top and bottom, round the side
  shiny.add(new THREE.TorusGeometry(r + 0.045, 0.014, 10, 64, Math.PI).rotateZ(Math.PI / 2).translate(0, ring, 0), brass);
  [-1, 1].forEach((end) => shiny.add(place(new THREE.SphereGeometry(0.03, 16, 12), 0, ring + end * (r + 0.04), 0), brass));
  shiny.add(place(new THREE.TorusGeometry(0.31, 0.012, 8, 56).rotateX(Math.PI / 2), 0, 0.058, 0), brass);
  const wood = new THREE.Mesh(solid.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05 }));
  const metal = new THREE.Mesh(shiny.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.85 }));
  [wood, metal].forEach((mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });
  group.position.set(x, FLOOR, z);
  group.userData.navPassable = true;
  const footprint = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9));
  footprint.position.set(x, FLOOR + 0.5, z);

  // ---------- the ball ----------
  const skin = drawnSurface(2048, 1024);
  const at = (lon: number, lat: number): [number, number] => [((lon + 180) / 360) * 2048, ((90 - lat) / 180) * 1024];
  const trace = (ctx: CanvasRenderingContext2D, line: [number, number][]) => {
    ctx.beginPath();
    line.forEach(([lon, lat], i) => (i ? ctx.lineTo(...at(lon, lat)) : ctx.moveTo(...at(lon, lat))));
  };
  skin.paint((ctx, w, h) => {
    ctx.scale(w / 2048, h / 1024);
    const sea = ctx.createLinearGradient(0, 0, 0, 1024);
    sea.addColorStop(0, '#0f5c63');
    sea.addColorStop(0.5, '#17858a');
    sea.addColorStop(1, '#0f5c63');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, 2048, 1024);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    for (let lon = -180; lon < 180; lon += 15) trace(ctx, [[lon, 90], [lon, -90]]), ctx.stroke();
    for (let lat = -75; lat < 90; lat += 15) trace(ctx, [[-180, lat], [180, lat]]), ctx.stroke();
    ctx.lineJoin = ctx.lineCap = 'round';
    CONTINENT_POLYGONS.forEach(({ ring: edge }) => {
      trace(ctx, edge);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(9,54,58,0.6)';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.fillStyle = '#f3e6c8';
      ctx.fill();
      ctx.strokeStyle = '#b98d3c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(122,84,40,0.6)';
    ctx.lineWidth = 2.2;
    COUNTRY_BORDER_STENCILS.forEach((line) => (trace(ctx, line), ctx.stroke()));
    ctx.strokeStyle = 'rgba(122,84,40,0.38)';
    ctx.lineWidth = 1.5;
    STATE_BORDER_STENCILS.forEach((line) => (trace(ctx, line), ctx.stroke()));
  });
  const paint = new THREE.MeshStandardMaterial({ map: skin.material.map, roughness: 0.42, emissive: 0xffffff, emissiveMap: skin.material.map, emissiveIntensity: 0.34 });
  paint.addEventListener('dispose', () => skin.material.dispose());
  /** Leans towards or away from whoever's at the front, and turns inside that */
  const lean = new THREE.Group();
  lean.position.y = ring;
  const ball = new THREE.Group();
  lean.add(ball);
  group.add(lean);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 48), paint);
  sphere.castShadow = true;
  ball.add(sphere);

  // ---------- the pins ----------
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.12 }), MOST_PINS);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xf0ede4, roughness: 0.3, metalness: 0.6 }), MOST_PINS);
  [heads, stems].forEach((mesh) => {
    mesh.count = 0;
    mesh.frustumCulled = false;
    ball.add(mesh);
  });
  const flag = drawnSurface(768, 176, true);
  const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52 * (176 / 768)), flag.material);
  flagMesh.renderOrder = 4;
  flagMesh.visible = false;
  group.add(flagMesh);

  let pins: StickyNotePin[] = [];
  let shown: string | null = null;
  const spot = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  const standPins = () => {
    pins.forEach((pin, i) => {
      const on = pin.id === shown;
      const tall = on ? 0.09 : 0.036;
      onBall(pin.lon, pin.lat, 1, spot);
      turn.setFromUnitVectors(up, spot);
      matrix.compose(spot.clone().multiplyScalar(r), turn, size.set(1, tall, 1));
      stems.setMatrixAt(i, matrix);
      const k = on ? 0.021 : 0.013;
      matrix.compose(spot.multiplyScalar(r + tall), turn, size.set(k, k, k));
      heads.setMatrixAt(i, matrix);
      heads.setColorAt(i, color.set(on ? 0xff5a1f : STICKY_PALETTES[pin.tone].borderHex));
    });
    heads.count = stems.count = pins.length;
    [heads, stems].forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  };
  const paintFlag = () => {
    const pin = pins.find((p) => p.id === shown);
    flagMesh.visible = Boolean(pin);
    if (!pin) return;
    flag.paint((ctx) => {
      ctx.clearRect(0, 0, 768, 176);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let px = 74;
      ctx.font = `800 ${px}px ${BODY}`;
      const name = placeName(pin);
      px = Math.min(px, (px * 640) / ctx.measureText(name).width);
      ctx.font = `800 ${px}px ${BODY}`;
      const wide = Math.min(752, ctx.measureText(name).width + 84);
      ctx.fillStyle = '#0c3a3d';
      ctx.beginPath();
      ctx.roundRect(384 - wide / 2, 22, wide, 118, 30);
      ctx.fill();
      ctx.strokeStyle = '#f4d482';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, 384, 83);
    });
  };
  void siteFonts().then(paintFlag);

  // ---------- turning it ----------
  let yaw = 2.6; // the Americas
  let tip = -0.45;
  let drift = 0;
  let toYaw: number | null = null;
  let toTip = 0;
  const toward = new THREE.Vector3();
  const world = new THREE.Vector3();
  const set = () => {
    lean.rotation.x = tip;
    ball.rotation.y = yaw;
  };
  set();

  return {
    group,
    footprint,
    moving: [lean, flagMesh],
    setPins: (next) => {
      pins = tourStops(next).slice(0, MOST_PINS);
      if (shown && !pins.some((pin) => pin.id === shown)) shown = null;
      standPins();
      paintFlag();
    },
    show: (id) => {
      shown = id;
      standPins();
      paintFlag();
      const pin = pins.find((p) => p.id === id);
      if (!pin) return;
      onBall(pin.lon, pin.lat, 1, toward);
      const want = Math.PI - Math.atan2(toward.x, toward.z);
      toYaw = yaw + Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      toTip = THREE.MathUtils.clamp((-pin.lat * Math.PI) / 180, -1, 1) * 0.86;
      drift = 0;
    },
    spin: (across, down) => {
      toYaw = null;
      yaw += across;
      drift = THREE.MathUtils.clamp(across * 22, -5, 5);
      tip = THREE.MathUtils.clamp(tip - down, -1.05, 1.05);
      set();
    },
    pick: (camera, px, py, width, height, far) => {
      let best: string | null = null;
      let near = far;
      lean.updateWorldMatrix(true, true);
      camera.getWorldPosition(world);
      const eye = lean.worldToLocal(world.clone()).normalize();
      pins.forEach((pin) => {
        onBall(pin.lon, pin.lat, 1, spot).applyQuaternion(ball.quaternion);
        if (spot.dot(eye) < 0.22) return; // round the back
        const p = lean.localToWorld(spot.multiplyScalar(r + 0.03)).project(camera);
        const gap = Math.hypot((p.x * 0.5 + 0.5) * width - px, (0.5 - p.y * 0.5) * height - py);
        if (gap < near) {
          near = gap;
          best = pin.id;
        }
      });
      return best;
    },
    update: (dt, inUse) => {
      if (toYaw !== null) {
        const ease = 1 - Math.exp(-4.2 * dt);
        yaw += (toYaw - yaw) * ease;
        tip += (toTip - tip) * ease;
        if (Math.abs(toYaw - yaw) < 0.001) toYaw = null;
      } else if (Math.abs(drift) > 0.01) {
        yaw += drift * dt;
        drift *= Math.exp(-1.7 * dt);
      } else if (!inUse) {
        yaw += dt * 0.09;
      } else if (!flagMesh.visible) return;
      set();
      if (!flagMesh.visible) return;
      const pin = pins.find((p) => p.id === shown);
      if (!pin) return;
      onBall(pin.lon, pin.lat, r + 0.17, spot).applyQuaternion(ball.quaternion).applyQuaternion(lean.quaternion);
      flagMesh.position.copy(spot);
      flagMesh.position.y += ring + 0.13; // over the pin, not on it
      // Turned to the front, and out of sight when its city's round the back
      flagMesh.rotation.y = Math.PI;
      (flag.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.smoothstep(spot.normalize().dot(FRONT), 0.15, 0.45);
    },
  };
}
