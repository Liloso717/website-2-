/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface MirrorSpec {
  /** Flat glass whose front faces its own +z. Its material is replaced */
  mesh: THREE.Mesh;
  /** The glass in the mesh's own space */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z: number;
}

interface MirrorsOptions {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  isMobile: boolean;
  /** Puts away what shouldn't be seen in a mirror, like floating icons, and returns how to put it all back */
  tidy: () => () => void;
}

export interface MirrorsHandle {
  update: (camera: any, dt: number, lively: boolean, quality?: number) => void;
  /** Gives back the memory, for when the room isn't on screen */
  release: () => void;
  dispose: () => void;
}

const VERTEX = /* glsl */ `
uniform mat4 seenFrom;
varying vec4 vSeen;
varying vec2 vPlace;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vPlace = position.xy;
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vSeen = seenFrom * world;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D picture;
uniform float ready;
varying vec4 vSeen;
varying vec2 vPlace;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  // Plain silver glass with a soft streak, until there's something to show or from far away.
  // Bright enough to read as a mirror surface at night and in weak-GPU light mode
  // (where the reflection pass never runs) — never an invisible/black hole.
  float streak = smoothstep(0.25, 0.0, abs(fract((vPlace.x + vPlace.y * 0.6) * 0.8) - 0.5));
  vec3 plain = vec3(0.62, 0.68, 0.72) + streak * 0.09;
  // Night lift: a real reflection of a dim room still reads, not a black rectangle
  vec3 seen = texture2DProj(picture, vSeen).rgb * vec3(1.03, 1.06, 1.05) + vec3(0.035, 0.04, 0.045);
  vec3 col = mix(plain, seen, ready);

  // Subtle Fresnel glass grazing sheen + crisp architectural bevel edge
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  float fresnel = pow(1.0 - clamp(abs(dot(normalize(vWorldNormal), viewDir)), 0.0, 1.0), 3.0);
  col += vec3(0.11, 0.14, 0.16) * fresnel;

  float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float bevel = smoothstep(0.024, 0.011, edgeDist) * smoothstep(0.0, 0.008, edgeDist);
  float innerSeam = smoothstep(0.011, 0.004, edgeDist);
  col = mix(col, col * 1.14 + vec3(0.06, 0.07, 0.08), bevel * 0.65);
  col *= (1.0 - innerSeam * 0.22);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Real mirrors: the room is drawn again from behind the glass, and only the part that's in it. One mirror
 * is redrawn at a time, and only while it's in view and big enough to see something in.
 */
export function createMirrors(specs: MirrorSpec[], { renderer, scene, isMobile, tidy }: MirrorsOptions): MirrorsHandle {
  // Lean 320px target on phones prevents tiled-GPU VRAM spikes while keeping reflections crisp
  const tall = isMobile ? 320 : 640;
  const floats = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
  const view = new THREE.PerspectiveCamera();
  view.matrixAutoUpdate = false;
  const plane = new THREE.Plane();
  const normal = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const from = new THREE.Vector3();
  const flip = new THREE.Matrix4();
  const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1);
  const crop = new THREE.Matrix4();
  const clip = new THREE.Vector4();
  const corner = new THREE.Vector4();
  const m4 = new THREE.Matrix4();
  // From the -1..1 of the screen to the 0..1 of a picture
  const toPicture = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  const mirrors = specs.map(({ mesh, x0, x1, y0, y1, z }) => {
    const uniforms = { picture: { value: null as THREE.Texture | null }, ready: { value: 0 }, seenFrom: { value: new THREE.Matrix4() } };
    const old = mesh.material as THREE.Material;
    mesh.material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      // Glass sits only millimetres proud of its frame; pull it toward the
      // camera in depth so it never z-fights away at distance/grazing angles
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    mesh.visible = true;
    old.dispose();
    mesh.updateWorldMatrix(true, false);
    const wide = Math.min(tall, Math.round((tall * (x1 - x0)) / (y1 - y0) / 16) * 16);
    return {
      mesh,
      uniforms,
      wide: Math.max(160, wide),
      middle: new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, z),
      corners: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new THREE.Vector3(x, y, z).applyMatrix4(mesh.matrixWorld)),
      target: null as THREE.WebGLRenderTarget | null,
      targetVerified: false,
      age: -1.5, // first reflection waits ~1.5s: boot frames compile shaders instead
      unseen: 0,
    };
  });
  type Mirror = (typeof mirrors)[number];

  // Render-target fallback ladder. Desktop uses HalfFloat + MSAA + mipmaps when supported.
  // Mobile starts directly at UnsignedByte without MSAA/mipmaps to prevent HalfFloat+MSAA
  // framebuffer OOM and WebGL context loss on iOS WebKit and low-RAM mobile GPUs.
  let targetLevel = isMobile ? 2 : floats ? 0 : 1;
  const makeTarget = (wide: number) => {
    const target = new THREE.WebGLRenderTarget(wide, tall, {
      type: targetLevel === 0 ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: targetLevel < 2 ? (isMobile ? 0 : 4) : 0,
    });
    target.texture.generateMipmaps = targetLevel < 2;
    target.texture.minFilter = targetLevel < 2 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    target.texture.magFilter = THREE.LinearFilter;
    return target;
  };

  const forget = (mirror: Mirror) => {
    mirror.target?.dispose();
    mirror.target = null;
    mirror.targetVerified = false;
    mirror.uniforms.picture.value = null;
    mirror.uniforms.ready.value = 0;
    mirror.age = 9;
  };

  /** The part of the screen this glass covers, in -1..1. Null if it's out of view or seen from behind */
  const covers = (mirror: Mirror, camera: any): [number, number, number, number] | null => {
    // Hidden with its room/roof in cutaway view: never spend a render pass on it
    for (let at: THREE.Object3D | null = mirror.mesh; at; at = at.parent) if (!at.visible) return null;
    normal.set(0, 0, 1).transformDirection(mirror.mesh.matrixWorld);
    centre.copy(mirror.middle).applyMatrix4(mirror.mesh.matrixWorld);
    if (camera.isOrthographicCamera) camera.getWorldDirection(from).negate();
    else from.setFromMatrixPosition(camera.matrixWorld).sub(centre);
    if (from.dot(normal) < 0.02) return null;
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let [ax, ay, bx, by] = [9, 9, -9, -9];
    for (const point of mirror.corners) {
      corner.set(point.x, point.y, point.z, 1).applyMatrix4(m4);
      // Right up against the glass, or part of it behind him: use the whole screen
      if (corner.w < 0.05) return [-1, -1, 1, 1];
      ax = Math.min(ax, corner.x / corner.w);
      bx = Math.max(bx, corner.x / corner.w);
      ay = Math.min(ay, corner.y / corner.w);
      by = Math.max(by, corner.y / corner.w);
    }
    ax = Math.max(-1, ax);
    ay = Math.max(-1, ay);
    bx = Math.min(1, bx);
    by = Math.min(1, by);
    return bx - ax > 0.02 && by - ay > 0.02 ? [ax, ay, bx, by] : null;
  };

  const draw = (mirror: Mirror, camera: any, [ax, ay, bx, by]: [number, number, number, number]) => {
    // On mobile, keep at most one live mirror render target allocated at a time to protect WebGL VRAM
    if (isMobile && !mirror.target) {
      for (const other of mirrors) {
        if (other !== mirror && other.target) forget(other);
      }
    }
    if (!mirror.target) mirror.target = makeTarget(mirror.wide);
    // The same camera, reflected in the glass. Flipped left to right as well, so shapes don't turn inside out
    plane.setFromNormalAndCoplanarPoint(normal, centre);
    const { x: nx, y: ny, z: nz } = plane.normal;
    const d = plane.constant;
    flip.set(
      1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * nz, -2 * nx * d,
      -2 * ny * nx, 1 - 2 * ny * ny, -2 * ny * nz, -2 * ny * d,
      -2 * nz * nx, -2 * nz * ny, 1 - 2 * nz * nz, -2 * nz * d,
      0, 0, 0, 1
    );
    view.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(mirrorX);
    view.matrixWorldInverse.copy(view.matrixWorld).invert();
    view.matrix.copy(view.matrixWorld);
    // Just the part of the screen with the glass in it, so every pixel of the picture is used
    [ax, bx] = [-bx, -ax]; // the flip above swaps left and right
    const sx = 2 / (bx - ax);
    const sy = 2 / (by - ay);
    crop.set(sx, 0, 0, (-(ax + bx) * sx) / 2, 0, sy, 0, (-(ay + by) * sy) / 2, 0, 0, 1, 0, 0, 0, 0, 1);
    // A picture shifted to one side of the screen is shifted to the other one in here
    const p = view.projectionMatrix.copy(camera.projectionMatrix).premultiply(mirrorX).multiply(mirrorX);
    p.premultiply(crop);
    // Nothing between the camera and the glass gets in the way (Lengyel's slanted near plane)
    plane.applyMatrix4(view.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant - 0.004);
    m4.copy(p).invert();
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(m4);
    const e = p.elements;
    const k = 2 / clip.dot(corner);
    e[2] = clip.x * k - e[3];
    e[6] = clip.y * k - e[7];
    e[10] = clip.z * k - e[11];
    e[14] = clip.w * k - e[15];
    view.projectionMatrixInverse.copy(p).invert();

    const putBack = tidy();
    mirror.mesh.visible = false;
    const shadows = renderer.shadowMap.autoUpdate;
    const shadowNeeds = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = false;
    try {
      if (renderer.getContext().isContextLost()) return;
      // Bind and prove the framebuffer is complete once per allocated target;
      // avoids per-frame GPU pipeline flushes from repeated checkFramebufferStatus calls.
      if (!mirror.targetVerified) {
        const gl = renderer.getContext();
        for (;;) {
          renderer.setRenderTarget(mirror.target);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
            mirror.targetVerified = true;
            break;
          }
          if (targetLevel >= 2) {
            forget(mirror); // plain silver glass shows instead of black
            return;
          }
          targetLevel += 1;
          for (const other of mirrors) if (other !== mirror && other.target) forget(other);
          mirror.target?.dispose();
          mirror.target = makeTarget(mirror.wide);
          mirror.targetVerified = false;
        }
      } else {
        renderer.setRenderTarget(mirror.target);
      }
      renderer.clear();
      renderer.render(scene, view);
      mirror.uniforms.seenFrom.value.copy(toPicture).multiply(p).multiply(view.matrixWorldInverse);
      mirror.uniforms.picture.value = mirror.target.texture;
      mirror.uniforms.ready.value = 1;
      mirror.age = 0;
    } catch {
      forget(mirror);
    } finally {
      if (!renderer.getContext().isContextLost()) {
        renderer.setRenderTarget(null);
      }
      renderer.shadowMap.autoUpdate = shadows;
      renderer.shadowMap.needsUpdate = shadowNeeds;
      mirror.mesh.visible = true;
      putBack();
    }
  };

  return {
    update: (camera, dt, lively, quality = 0) => {
      if (renderer.getContext().isContextLost()) return;
      camera.updateMatrixWorld();
      let due: { mirror: Mirror; box: [number, number, number, number]; late: number } | null = null;
      // Low enough that a mirror across the room still shows Biggs, not plain
      // silver — the old 0.18 phone gate meant most views never reflected
      const minSize = isMobile ? 0.08 : 0.06;
      for (const mirror of mirrors) {
        mirror.age += dt;
        const box = covers(mirror, camera);
        const size = box ? Math.max(box[2] - box[0], box[3] - box[1]) / 2 : 0;
        if (!box || size < minSize) {
          mirror.unseen += dt;
          if (mirror.target && mirror.unseen > (isMobile ? 2 : 4)) forget(mirror);
          continue;
        }
        mirror.unseen = 0;
        // Under real strain a small mirror's projective picture already
        // tracks the camera; skip its second scene draw entirely.
        if (isMobile && quality >= 2 && size < 0.18) continue;
        // Redraw cadence: a big lively mirror at ~3fps on a phone read
        // as steppy, Biggs jumping pose to pose in the glass. ~4.5fps
        // when it's big and he's moving is the compromise that keeps
        // the extra scene draw from heating the phone; still scenes
        // stay slow, since the projective picture already tracks the
        // camera between redraws.
        // When the adaptive sharpness has already stepped down, the phone
        // is struggling: mirror redraws (a second scene draw) space out too.
        // The projective picture tracks the camera between redraws.
        const strain = isMobile ? (quality >= 3 ? 3 : quality >= 2 ? 2.2 : quality >= 1 ? 1.6 : 1) : 1;
        const every = isMobile
          ? (!lively
            ? 0.6
            : size > 0.35
            ? 0.22
            : size > 0.18
            ? 0.38
            : 0.6) * strain // small in frame: slow redraw, projective picture tracks camera
          : !lively
          ? 0.3
          : size > 0.35
          ? 0.09
          : 0.14;
        const late = mirror.age / every;
        if (late >= 1 && (!due || late > due.late)) due = { mirror, box, late };
      }
      if (!due) return;
      covers(due.mirror, camera); // leaves its plane ready
      draw(due.mirror, camera, due.box);
    },
    release: () => mirrors.forEach(forget),
    dispose: () => mirrors.forEach(forget),
  };
}
