'use strict';
/* ===================== IRON MERIDIAN · the trooper =====================
   One modelled soldier (soldierdata.js) replaces the one built from boxes. It bends on real bones: legs[i].th and .sh are
   bones with the same names and turns as the old groups, so walking, crouching, swimming, riding and falling all drive
   it unchanged. Every army wears the same body in its own paint, with the helmet and shoulder plates in army colours.
   Three draws a soldier (body, rifle, visor) where the old one took about twenty. Loaded straight after factions.js. */
const TROOPER = { live: [], near: null, far: null, n: 0, FAR: 30 };
{
  const D = SOLDIER_DATA, raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  const qp = raw(D.p, Int16Array), P = new Float32Array(qp.length), paint = raw(D.t, Uint8Array); for (let i = 0; i < qp.length; i++) P[i] = qp[i] / 32767 * 2;
  const A = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(raw(D.n, Int8Array), 3, true), uv: new T.BufferAttribute(raw(D.u, Uint16Array), 2, true), skinIndex: new T.BufferAttribute(raw(D.b, Uint8Array), 4), skinWeight: new T.BufferAttribute(raw(D.w, Uint8Array), 4, true) };
  { /* normals are padded to four bytes: three-byte strides are slow on phones */ const a = A.normal.array, o = new Int8Array(a.length / 3 * 4); for (let i = 0, k = 0; i < a.length; i += 3, k += 4) { o[k] = a[i]; o[k + 1] = a[i + 1]; o[k + 2] = a[i + 2]; } A.normal = new T.InterleavedBufferAttribute(new T.InterleavedBuffer(o, 4), 3, 0, true); }
  const near = new T.BufferAttribute(raw(D.i, Uint16Array), 1), far = new T.BufferAttribute(raw(D.l, Uint16Array), 1), ball = new T.Sphere(new V3(0, 0.95, 0.15), 1.25);
  const tex = (src, srgb) => { const t = new T.Texture(); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src; return t; };
  const map = tex(D.map, true), nrm = tex(D.nrm), orm = tex(D.orm);
  /* paint: armour, helmet, shoulders. Multiplied over the photo-real wear, so dark cloth and rubber stay dark */
  const COAT = { 1: [[1.0, 0.52, 0.26], [1.0, 0.25, 0.0], [1.0, 0.23, 0.0]], 2: [[0.62, 0.48, 0.95], [0.5, 0.16, 1.0], [0.48, 0.15, 1.0]], 4: [[0.72, 0.6, 0.42], [1.0, 0.55, 0.05], [1.0, 0.55, 0.05]], 5: [[0.55, 0.66, 0.44], [0.2, 0.8, 0.3], [0.2, 0.8, 0.3]] };
  const mat = new T.MeshStandardMaterial({ map, normalMap: nrm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 0.45, vertexColors: true }); mat.normalScale.set(1, -1);
  TROOPER.coat = COAT;
  const GEO = {};
  function geos(team) {
    if (GEO[team]) return GEO[team]; const c = COAT[team] || COAT[1], col = new Uint8Array(paint.length * 4); for (let i = 0; i < paint.length; i++) for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.min(255, c[paint[i]][k] * 250);
    const ca = new T.InterleavedBufferAttribute(new T.InterleavedBuffer(col, 4), 3, 0, true), mk = ix => { const g = new T.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setAttribute('color', ca); g.setIndex(ix); g.boundingSphere = ball; return g; };
    return (GEO[team] = { near: mk(near), far: mk(far) });
  }
  /* the rifle: one tinted mesh, drawn to fit the hands */
  const gx = 0.12, gy = 1.33, gz = 0.1, G = 0.13, K = 0.055, parts = [], put = (g, k) => parts.push([g.index ? g.toNonIndexed() : g, k]);
  put(xf(rbox(0.055, 0.1, 0.42, 0.014), [gx, gy, gz + 0.33]), G); put(xf(rbox(0.05, 0.03, 0.46, 0.008, 1), [gx, gy + 0.06, gz + 0.36]), K); put(xf(rbox(0.058, 0.062, 0.4, 0.012, 2), [gx, gy + 0.005, gz + 0.57]), K);
  for (let i = 0; i < 6; i++) put(xf(rbox(0.062, 0.03, 0.03, 0.006, 1), [gx, gy + 0.008, gz + 0.44 + i * 0.056]), G);
  put(xf(new T.CylinderGeometry(0.015, 0.015, 0.24, 10), [gx, gy + 0.012, gz + 0.86], [Math.PI / 2, 0, 0]), G * 1.3); put(xf(new T.CylinderGeometry(0.025, 0.023, 0.09, 10), [gx, gy + 0.012, gz + 0.97], [Math.PI / 2, 0, 0]), K);
  put(xf(rbox(0.036, 0.17, 0.062, 0.01, 2), [gx, gy - 0.12, gz + 0.34], [0.25, 0, 0]), K); put(xf(rbox(0.034, 0.11, 0.045, 0.01, 2), [gx, gy - 0.09, gz + 0.235], [-0.3, 0, 0]), K);
  put(xf(rbox(0.04, 0.05, 0.2, 0.012, 2), [gx, gy + 0.005, gz + 0.07]), G); put(xf(rbox(0.045, 0.13, 0.05, 0.014, 2), [gx, gy - 0.025, gz - 0.01]), K);
  put(xf(new T.CylinderGeometry(0.024, 0.024, 0.15, 12), [gx, gy + 0.11, gz + 0.33], [Math.PI / 2, 0, 0]), K); put(xf(new T.CylinderGeometry(0.03, 0.026, 0.04, 12), [gx, gy + 0.11, gz + 0.42], [Math.PI / 2, 0, 0]), G); put(xf(rbox(0.02, 0.05, 0.06, 0.006, 1), [gx, gy + 0.08, gz + 0.33]), G);
  const rifle = tintedMerge(parts), launcher = tintedMerge([...parts, [xf(new T.CylinderGeometry(0.075, 0.075, 1.05, 14), [-0.245, 1.605, -0.15], [Math.PI / 2 - 0.07, 0, 0]), 0.2], [xf(new T.CylinderGeometry(0.085, 0.085, 0.08, 14), [-0.245, 1.64, 0.35], [Math.PI / 2 - 0.07, 0, 0]), K], [xf(new T.CylinderGeometry(0.085, 0.085, 0.08, 14), [-0.245, 1.57, -0.65], [Math.PI / 2 - 0.07, 0, 0]), K]]);
  const gunMat = std(0xffffff, 0.42, 0.55, { vertexColors: true }), glow = mergeGeos([xf(rbox(0.13, 0.009, 0.008, 0.003, 1), [0, 1.708, 0.176]), xf(new T.CircleGeometry(0.018, 10), [gx, gy + 0.11, gz + 0.442])]);
  buildTrooperModel = function (team, heavy) {
    const root = new T.Group(), body = new T.Group(), g = geos(team), mesh = new T.SkinnedMesh(g.near, mat); root.add(body);
    const base = new T.Bone(), bones = [base], legs = []; body.add(base);
    for (const [hx, hy, hz, kx, ky, kz] of D.joints) { const th = new T.Bone(), sh = new T.Bone(); th.position.set(hx, hy, hz); sh.position.set(kx - hx, ky - hy, kz - hz); body.add(th); th.add(sh); bones.push(th, sh); legs.push({ th, sh }); }
    mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = ball; mesh.userData.lodKeep = true; body.add(mesh); root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones));
    const gun = new T.Mesh(heavy ? launcher : rifle, gunMat); gun.castShadow = true; body.add(gun); body.add(new T.Mesh(glow, (SMAT[team] || SMAT[1]).glow));
    TROOPER.live.push({ root, mesh, g, off: 0 }); TROOPER.n++; return { root, body, legs, gun };
  };
  /* far soldiers wear the light copy; the bones of the fallen are handed back */
  let t = 0; const _v = new V3(), _uw = updateWorld;
  updateWorld = function (dt) {
    _uw(dt); if ((t -= dt) > 0) return; t = 0.25;
    for (let i = TROOPER.live.length - 1; i >= 0; i--) { const q = TROOPER.live[i]; if (!q.root.parent) { if (++q.off > 40) { q.mesh.skeleton.dispose(); TROOPER.live.splice(i, 1); } continue; } q.off = 0;
      const d = _v.setFromMatrixPosition(q.root.matrixWorld).distanceTo(camera.position), F = TROOPER.FAR; q.mesh.geometry = d > (q.mesh.geometry === q.g.far ? F - 3 : F) ? q.g.far : q.g.near; }
  };
}
