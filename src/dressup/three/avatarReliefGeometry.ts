import * as THREE from 'three';

export interface AvatarReliefData {
  width: number;
  height: number;
  /** Normalized volumetric height [0..1] per pixel (row-major, top-to-bottom) */
  heightField: Float32Array;
  /** RGBA DataTexture: RGB = tangent-space normal, A = specular/sheen mask */
  normalSpecTexture: THREE.DataTexture;
  /** Normalized V coordinate [0..1] (0 = bottom, 1 = top) of the lowest opaque foot pixel */
  bottomUv: number;
  /** Normalized V coordinate [0..1] of the highest opaque head pixel */
  topUv: number;
  /** Fraction of canvas height occupied by the opaque avatar */
  contentHeightRatio: number;
}

const MAX_RELIEF_HEIGHT = 224;

/**
 * Generates a per-scanline distance-field 3D volumetric heightmap and
 * tangent-space normal/specular DataTexture from the composited 2D fit canvas.
 *
 * Each contiguous opaque horizontal span per scanline (head, torso, separate
 * arms/legs) receives its own cylindrical cross-section so limbs read with
 * sculpted 3D volume instead of a flat card.
 */
export function buildAvatarReliefFromCanvas(
  sourceCanvas: HTMLCanvasElement
): AvatarReliefData {
  const srcW = Math.max(1, sourceCanvas.width);
  const srcH = Math.max(1, sourceCanvas.height);

  const scale = Math.min(1, MAX_RELIEF_HEIGHT / srcH);
  const w = Math.max(24, Math.round(srcW * scale));
  const h = Math.max(32, Math.round(srcH * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });

  const total = w * h;
  const alphaMask = new Uint8Array(total);
  const lumaField = new Float32Array(total);
  const satField = new Float32Array(total);

  let topRow = h - 1;
  let bottomRow = 0;
  let foundOpaque = false;

  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(sourceCanvas, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h).data;

    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOffset + x;
        const p = idx * 4;
        const a = img[p + 3];
        alphaMask[idx] = a;
        if (a > 24) {
          foundOpaque = true;
          if (y < topRow) topRow = y;
          if (y > bottomRow) bottomRow = y;
        }
        const r = img[p] / 255;
        const g = img[p + 1] / 255;
        const b = img[p + 2] / 255;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        lumaField[idx] = 0.299 * r + 0.587 * g + 0.114 * b;
        satField[idx] = maxC > 0.001 ? (maxC - minC) / maxC : 0;
      }
    }
  }

  work.width = 0;
  work.height = 0;

  // 1. Per-scanline horizontal cylindrical profile across each contiguous opaque run
  const rawH = new Float32Array(total);
  const horizDist = new Float32Array(total);

  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    let x = 0;
    while (x < w) {
      while (x < w && alphaMask[rowOffset + x] <= 24) x++;
      if (x >= w) break;
      const start = x;
      while (x < w && alphaMask[rowOffset + x] > 24) x++;
      const end = x - 1;
      const span = Math.max(1, end - start + 1);
      const halfSpan = span * 0.5;
      const center = start + halfSpan;
      // Wider body regions (torso/head) swell thicker than thin extremities
      const widthWeight = Math.min(1.0, Math.sqrt(span / (w * 0.34)));

      for (let sx = start; sx <= end; sx++) {
        const u = Math.min(1, Math.abs(sx - center) / Math.max(0.5, halfSpan));
        const dome = Math.sqrt(Math.max(0, 1 - u * u));
        const idx = rowOffset + sx;
        const alphaFade = Math.min(1, (alphaMask[idx] - 24) / 160);
        horizDist[idx] = dome * widthWeight * alphaFade;
      }
    }
  }

  // 2. Vertical edge taper so crown of head, shoulders, and soles round off cleanly
  const vertDist = new Float32Array(total);
  for (let x = 0; x < w; x++) {
    let dist = 0;
    for (let y = 0; y < h; y++) {
      const idx = y * w + x;
      if (alphaMask[idx] > 24) {
        dist = Math.min(16, dist + 1);
      } else {
        dist = 0;
      }
      vertDist[idx] = dist;
    }
    dist = 0;
    for (let y = h - 1; y >= 0; y--) {
      const idx = y * w + x;
      if (alphaMask[idx] > 24) {
        dist = Math.min(16, dist + 1);
      } else {
        dist = 0;
      }
      const minD = Math.min(vertDist[idx], dist);
      vertDist[idx] = Math.min(1, Math.sqrt(minD / 12));
    }
  }

  // 3. Combine cylindrical volume + vertical rounding + subtle fabric/jewelry micro-relief
  for (let i = 0; i < total; i++) {
    if (alphaMask[i] <= 24) {
      rawH[i] = 0;
      continue;
    }
    const baseVolume = horizDist[i] * (0.28 + 0.72 * vertDist[i]);
    const microFold = (lumaField[i] - 0.45) * 0.12;
    rawH[i] = Math.max(0, Math.min(1, baseVolume + microFold * baseVolume));
  }

  // 4. Two-pass separable box blur for smooth sculpted heightfield (fast O(N))
  const tmpH = new Float32Array(total);
  const smoothH = new Float32Array(total);
  const blurRadius = 2;

  const blurPass = (src: Float32Array, dst: Float32Array) => {
    // Horizontal
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let count = 0;
        for (let k = -blurRadius; k <= blurRadius; k++) {
          const nx = x + k;
          if (nx >= 0 && nx < w) {
            sum += src[rowOffset + nx];
            count++;
          }
        }
        tmpH[rowOffset + x] = sum / count;
      }
    }
    // Vertical
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let count = 0;
        for (let k = -blurRadius; k <= blurRadius; k++) {
          const ny = y + k;
          if (ny >= 0 && ny < h) {
            sum += tmpH[ny * w + x];
            count++;
          }
        }
        dst[rowOffset + x] = sum / count;
      }
    }
  };

  blurPass(rawH, smoothH);
  blurPass(smoothH, rawH);

  // Re-mask height cleanly at transparent boundaries while preserving smooth rim
  for (let i = 0; i < total; i++) {
    if (alphaMask[i] <= 12) {
      rawH[i] = 0;
    }
  }

  // 5. Compute tangent-space normals (RGB) + specular sheen mask (A)
  const normalData = new Uint8Array(total * 4);
  const normalStrength = 3.2;

  for (let y = 0; y < h; y++) {
    const yUp = Math.max(0, y - 1);
    const yDn = Math.min(h - 1, y + 1);
    const rowOffset = y * w;

    for (let x = 0; x < w; x++) {
      const xLt = Math.max(0, x - 1);
      const xRt = Math.min(w - 1, x + 1);
      const idx = rowOffset + x;

      // dH/dU (+X right), dH/dV (+Y up -> row yUp minus row yDn)
      const dHdU = (rawH[rowOffset + xRt] - rawH[rowOffset + xLt]) * 0.5;
      const dHdV = (rawH[yUp * w + x] - rawH[yDn * w + x]) * 0.5;

      // Micro-detail normal contribution from garment luminance gradients
      const dLdU = (lumaField[rowOffset + xRt] - lumaField[rowOffset + xLt]) * 0.16;
      const dLdV = (lumaField[yUp * w + x] - lumaField[yDn * w + x]) * 0.16;

      let nx = -(dHdU * normalStrength + dLdU);
      let ny = -(dHdV * normalStrength + dLdV);
      let nz = 1.0;

      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      // Specular sheen mask: bright metallic highlights (chains, grillz, crisp sneakers)
      // and rich fabric creases catch higher specular response
      const luma = lumaField[idx];
      const sat = satField[idx];
      const metalHint = Math.max(0, (luma - 0.58) * 1.9) * (1.0 - sat * 0.35);
      const fabricSheen = 0.18 + rawH[idx] * 0.24;
      const spec = Math.max(0, Math.min(1, fabricSheen + metalHint * 0.65));

      const p = idx * 4;
      normalData[p] = Math.round((nx * 0.5 + 0.5) * 255);
      normalData[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalData[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalData[p + 3] = Math.round(spec * 255);
    }
  }

  const normalSpecTexture = new THREE.DataTexture(
    normalData,
    w,
    h,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  normalSpecTexture.colorSpace = THREE.NoColorSpace;
  normalSpecTexture.flipY = true;
  normalSpecTexture.wrapS = THREE.ClampToEdgeWrapping;
  normalSpecTexture.wrapT = THREE.ClampToEdgeWrapping;
  normalSpecTexture.minFilter = THREE.LinearFilter;
  normalSpecTexture.magFilter = THREE.LinearFilter;
  normalSpecTexture.generateMipmaps = false;
  normalSpecTexture.needsUpdate = true;

  const bottomUv = foundOpaque ? Math.max(0, 1 - (bottomRow + 1) / h) : 0.02;
  const topUv = foundOpaque ? Math.min(1, 1 - topRow / h) : 0.98;
  const contentHeightRatio = Math.max(0.25, topUv - bottomUv);

  return {
    width: w,
    height: h,
    heightField: rawH,
    normalSpecTexture,
    bottomUv,
    topUv,
    contentHeightRatio,
  };
}

/**
 * Physically displaces a subdivided PlaneGeometry in Z-space using the
 * volumetric relief heightfield so the avatar silhouette exhibits true 3D
 * sculptural thickness and camera-angle parallax.
 */
export function applyAvatarReliefToGeometry(
  geometry: THREE.PlaneGeometry,
  relief: AvatarReliefData,
  depthScale: number
): void {
  const posAttr = geometry.attributes?.position;
  const uvAttr = geometry.attributes?.uv;
  if (!posAttr || !uvAttr) return;

  const { width, height, heightField } = relief;
  const maxX = width - 1;
  const maxY = height - 1;
  const count = posAttr.count;

  for (let i = 0; i < count; i++) {
    const u = Math.max(0, Math.min(1, uvAttr.getX(i)));
    const v = Math.max(0, Math.min(1, uvAttr.getY(i)));

    const fx = u * maxX;
    const fy = (1 - v) * maxY;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(maxX, x0 + 1);
    const y1 = Math.min(maxY, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;

    const h00 = heightField[y0 * width + x0];
    const h10 = heightField[y0 * width + x1];
    const h01 = heightField[y1 * width + x0];
    const h11 = heightField[y1 * width + x1];

    const hTop = h00 + (h10 - h00) * tx;
    const hBot = h01 + (h11 - h01) * tx;
    const hVal = hTop + (hBot - hTop) * ty;

    posAttr.setZ(i, hVal * depthScale);
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
}

const AVATAR_RELIEF_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldTangent;
  varying vec3 vWorldBitangent;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;

    mat3 normalMat = mat3(modelMatrix);
    vec3 N = normalize(normalMat * normal);
    vec3 T = normalize(normalMat * vec3(1.0, 0.0, 0.0));
    T = normalize(T - N * dot(N, T));
    vec3 B = normalize(cross(N, T));

    vWorldNormal = N;
    vWorldTangent = T;
    vWorldBitangent = B;

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const AVATAR_RELIEF_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAlbedoMap;
  uniform sampler2D uNormalSpecMap;
  uniform vec3 uKeyLightDir;
  uniform vec3 uKeyLightColor;
  uniform float uKeyLightIntensity;
  uniform vec3 uRimLightDir;
  uniform vec3 uRimLightColor;
  uniform float uRimLightIntensity;
  uniform vec3 uAmbientColor;
  uniform float uAmbientIntensity;
  uniform float uStudioLightActive;
  uniform float uRimFalloff;
  uniform float uFootAoStrength;
  uniform float uBottomUv;
  uniform float uIsBackShell;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldTangent;
  varying vec3 vWorldBitangent;

  void main() {
    vec4 albedoSample = texture2D(uAlbedoMap, vUv);
    if (albedoSample.a < 0.05) discard;

    // Premultiply-safe clean anti-aliased edge opacity
    float alpha = smoothstep(0.06, 0.28, albedoSample.a);
    vec3 baseColor = albedoSample.rgb;

    vec4 nsSample = texture2D(uNormalSpecMap, vUv);
    vec3 tsNormal = normalize(nsSample.rgb * 2.0 - 1.0);
    float specMask = nsSample.a;

    vec3 N = normalize(
      vWorldTangent * tsNormal.x +
      vWorldBitangent * tsNormal.y +
      vWorldNormal * tsNormal.z
    );
    if (uIsBackShell > 0.5) {
      N = -N;
    }

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 Lkey = normalize(uKeyLightDir);
    vec3 Lrim = normalize(uRimLightDir);

    // ACESFilmic-calibrated Half-Lambert key diffuse so fabric colors stay rich & accurate
    float ndlKey = dot(N, Lkey);
    float halfLambert = pow(clamp(ndlKey * 0.5 + 0.5, 0.0, 1.0), 1.32);

    // Soft studio ambient fill + key light sculpting
    vec3 ambientTerm = uAmbientColor * uAmbientIntensity;
    vec3 keyDiffuse = uKeyLightColor * (halfLambert * uKeyLightIntensity);

    // Blinn-Phong specular sheen on chains, grillz, glossy leather & highlights
    vec3 Hkey = normalize(Lkey + V);
    float specPower = mix(24.0, 62.0, specMask);
    float specHighlight = pow(max(dot(N, Hkey), 0.0), specPower) * specMask * (0.26 + uStudioLightActive * 0.28);
    vec3 keySpec = uKeyLightColor * specHighlight * uKeyLightIntensity;

    // Crisp Fresnel rim light modulated by Rim Studio Light direction & gel
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndv, uRimFalloff) * smoothstep(0.02, 0.35, 1.0 - ndv);
    float rimFacing = clamp(dot(N, Lrim) * 0.5 + 0.55, 0.0, 1.0);
    vec3 rimGlow = uRimLightColor * fresnel * rimFacing * uRimLightIntensity * (0.58 + specMask * 0.42);

    // Subtle grounded ambient occlusion near the sneaker soles (zero floating sticker halo)
    float footBand = smoothstep(uBottomUv + 0.055, uBottomUv, vUv.y);
    float footAo = 1.0 - footBand * uFootAoStrength;

    vec3 litColor = baseColor * (ambientTerm + keyDiffuse) * footAo + keySpec + rimGlow;

    // Shaded back-shell gives solid 3D sculptural thickness during 360° orbit
    if (uIsBackShell > 0.5) {
      litColor = baseColor * (ambientTerm * 0.38 + vec3(0.06)) + rimGlow * 0.6;
    }

    gl_FragColor = vec4(litColor, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface AvatarReliefMaterialOptions {
  albedoMap: THREE.Texture;
  normalSpecMap: THREE.DataTexture;
  isBackShell?: boolean;
}

export function createAvatarPBRReliefMaterial({
  albedoMap,
  normalSpecMap,
  isBackShell = false,
}: AvatarReliefMaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAlbedoMap: { value: albedoMap },
      uNormalSpecMap: { value: normalSpecMap },
      uKeyLightDir: { value: new THREE.Vector3(0.45, 0.58, 0.72).normalize() },
      uKeyLightColor: { value: new THREE.Color('#FFF7EA') },
      uKeyLightIntensity: { value: 0.54 },
      uRimLightDir: { value: new THREE.Vector3(-0.68, 0.35, -0.35).normalize() },
      uRimLightColor: { value: new THREE.Color('#D8ECFF') },
      uRimLightIntensity: { value: 0.34 },
      uAmbientColor: { value: new THREE.Color('#F8FAFC') },
      uAmbientIntensity: { value: 0.64 },
      uStudioLightActive: { value: 0.0 },
      uRimFalloff: { value: 2.95 },
      uFootAoStrength: { value: 0.16 },
      uBottomUv: { value: 0.02 },
      uIsBackShell: { value: isBackShell ? 1.0 : 0.0 },
    },
    vertexShader: AVATAR_RELIEF_VERTEX_SHADER,
    fragmentShader: AVATAR_RELIEF_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: !isBackShell,
    side: isBackShell ? THREE.BackSide : THREE.FrontSide,
  });
}
