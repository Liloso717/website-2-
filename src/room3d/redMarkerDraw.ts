/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export type MarkerThickness = 'fine' | 'bold';
export type DrawCamera = THREE.PerspectiveCamera | THREE.OrthographicCamera;

const THICKNESS_RADIUS: Record<MarkerThickness, number> = {
  fine: 0.013,
  bold: 0.024,
};

interface MarkerStroke {
  points: THREE.Vector3[];
  radius: number;
  mesh: THREE.Mesh;
  dot: THREE.Mesh;
}

export interface RedMarkerController {
  group: THREE.Group;
  setThickness: (thickness: MarkerThickness) => void;
  getThickness: () => MarkerThickness;
  beginStroke: (
    ndc: THREE.Vector2,
    camera: DrawCamera,
    targets: THREE.Object3D[],
    fallbackAnchor: THREE.Vector3
  ) => THREE.Vector3 | null;
  extendStroke: (
    ndc: THREE.Vector2,
    camera: DrawCamera,
    targets: THREE.Object3D[]
  ) => THREE.Vector3 | null;
  endStroke: () => void;
  isDrawing: () => boolean;
  undo: () => number;
  clear: () => number;
  getStrokeCount: () => number;
  dispose: () => void;
}

/**
 * True 3D red permanent-marker annotation layer for the Villa.
 * Strokes hug surfaces (fish tank glass, divider walls, stairs, floors) when
 * dragged across geometry and seamlessly continue on a camera-facing working
 * plane when crossing open space so lines never jump to the background sky.
 */
export function createRedMarkerSystem(): RedMarkerController {
  const group = new THREE.Group();
  group.name = 'Red Marker Annotations';

  // Pure unlit vivid crimson that stays readable in dark gallery, night, or daylight
  const inkMat = new THREE.MeshBasicMaterial({
    color: 0xff1e2d,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const dotGeo = new THREE.SphereGeometry(1, 10, 8);
  const strokes: MarkerStroke[] = [];
  let active: MarkerStroke | null = null;
  let thickness: MarkerThickness = 'bold';

  // Reusable scratch objects (zero GC allocations while dragging)
  const raycaster = new THREE.Raycaster();
  const strokePlane = new THREE.Plane();
  const camDir = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const hitPos = new THREE.Vector3();
  const planeHit = new THREE.Vector3();
  const toCam = new THREE.Vector3();

  const SURFACE_LIFT = 0.022;
  const MIN_STEP_SQ = 0.022 * 0.022;
  const MAX_SURFACE_JUMP_SQ = 0.95 * 0.95;
  const MAX_POINTS_PER_STROKE = 260;

  const shouldIgnoreHit = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return true;
      if (cur === group || cur.userData?.ignoreMarkerRaycast) return true;
      cur = cur.parent;
    }
    return false;
  };

  const sampleSurface = (
    ndc: THREE.Vector2,
    camera: DrawCamera,
    targets: THREE.Object3D[],
    out: THREE.Vector3
  ): boolean => {
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(targets, true);
    for (let i = 0; i < hits.length; i += 1) {
      const hit = hits[i];
      if (!hit.object || (hit.object as THREE.Sprite).isSprite) continue;
      if (shouldIgnoreHit(hit.object)) continue;
      if (hit.distance < 0.08 || hit.distance > 48) continue;
      out.copy(hit.point);
      // Nudge slightly toward the camera so red ink never z-fights with walls or tank glass
      if ((camera as THREE.OrthographicCamera).isOrthographicCamera) {
        camera.getWorldDirection(toCam).negate();
      } else {
        camera.getWorldPosition(camPos);
        toCam.subVectors(camPos, out).normalize();
      }
      out.addScaledVector(toCam, SURFACE_LIFT);
      return true;
    }
    return false;
  };

  const rebuildTube = (stroke: MarkerStroke) => {
    if (stroke.points.length < 2) {
      stroke.mesh.visible = false;
      return;
    }
    const curve = new THREE.CatmullRomCurve3(stroke.points, false, 'centripetal', 0.45);
    const segments = Math.min(360, Math.max(8, stroke.points.length * 3));
    const nextGeo = new THREE.TubeGeometry(curve, segments, stroke.radius, 7, false);
    stroke.mesh.geometry.dispose();
    stroke.mesh.geometry = nextGeo;
    stroke.mesh.visible = true;
  };

  const disposeStroke = (stroke: MarkerStroke) => {
    group.remove(stroke.mesh);
    group.remove(stroke.dot);
    stroke.mesh.geometry.dispose();
  };

  const beginStroke = (
    ndc: THREE.Vector2,
    camera: DrawCamera,
    targets: THREE.Object3D[],
    fallbackAnchor: THREE.Vector3
  ): THREE.Vector3 | null => {
    camera.getWorldDirection(camDir);
    let start: THREE.Vector3 | null = null;
    if (sampleSurface(ndc, camera, targets, hitPos)) {
      start = hitPos.clone();
    } else {
      raycaster.setFromCamera(ndc, camera);
      strokePlane.setFromNormalAndCoplanarPoint(camDir, fallbackAnchor);
      if (raycaster.ray.intersectPlane(strokePlane, planeHit)) {
        start = planeHit.clone();
      }
    }
    if (!start) return null;

    // Anchor a camera-facing plane at the stroke origin for smooth air/edge crossings
    strokePlane.setFromNormalAndCoplanarPoint(camDir, start);

    const radius = THICKNESS_RADIUS[thickness];
    const dot = new THREE.Mesh(dotGeo, inkMat);
    dot.scale.setScalar(radius * 1.15);
    dot.position.copy(start);
    dot.renderOrder = 7;
    dot.raycast = () => {};
    group.add(dot);

    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), inkMat);
    mesh.visible = false;
    mesh.renderOrder = 7;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    group.add(mesh);

    active = {
      points: [start],
      radius,
      mesh,
      dot,
    };
    strokes.push(active);
    return start;
  };

  const extendStroke = (
    ndc: THREE.Vector2,
    camera: DrawCamera,
    targets: THREE.Object3D[]
  ): THREE.Vector3 | null => {
    if (!active || active.points.length >= MAX_POINTS_PER_STROKE) return null;
    const prev = active.points[active.points.length - 1];
    let next: THREE.Vector3 | null = null;

    if (sampleSurface(ndc, camera, targets, hitPos) && hitPos.distanceToSquared(prev) <= MAX_SURFACE_JUMP_SQ) {
      const snapped = hitPos.clone();
      next = snapped;
      // Keep the fallback plane updated to follow curved/angled surfaces smoothly
      camera.getWorldDirection(camDir);
      strokePlane.setFromNormalAndCoplanarPoint(camDir, snapped);
    } else {
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(strokePlane, planeHit)) {
        next = planeHit.clone();
      }
    }

    if (!next || next.distanceToSquared(prev) < MIN_STEP_SQ) return null;
    active.points.push(next);
    rebuildTube(active);
    return next;
  };

  const endStroke = () => {
    if (!active) return;
    if (active.points.length >= 2) {
      rebuildTube(active);
    }
    active = null;
  };

  return {
    group,
    setThickness: (next) => {
      thickness = next;
    },
    getThickness: () => thickness,
    beginStroke,
    extendStroke,
    endStroke,
    isDrawing: () => active !== null,
    undo: () => {
      active = null;
      const last = strokes.pop();
      if (last) disposeStroke(last);
      return strokes.length;
    },
    clear: () => {
      active = null;
      while (strokes.length > 0) {
        const s = strokes.pop()!;
        disposeStroke(s);
      }
      return 0;
    },
    getStrokeCount: () => strokes.length,
    dispose: () => {
      active = null;
      while (strokes.length > 0) {
        const s = strokes.pop()!;
        disposeStroke(s);
      }
      dotGeo.dispose();
      inkMat.dispose();
    },
  };
}
