'use strict';
/* ===================== IRON MERIDIAN · the battle tank =====================
   One modelled tank (tankdata.js) in two pieces, hull and turret, so the gun still turns to its target. It runs on
   tracks on the ground; the gun slides back when it fires, the hull rocks, and a knocked-out one is left burnt black. */
const TANKM = { ready: false, hull: null, tur: null, mats: {}, ring: null };
function tankParts() {
  if (TANKM.ready) return; TANKM.ready = true;
  const D = TANK_DATA, raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  const q = raw(D.p, Int16Array), P = new Float32Array(q.length), n3 = raw(D.n, Int8Array), n4 = new Int8Array(n3.length / 3 * 4); for (let i = 0; i < q.length; i++) P[i] = q[i] / 32767 * 8; for (let i = 0, k = 0; i < n3.length; i += 3, k += 4) { n4[k] = n3[i]; n4[k + 1] = n3[i + 1]; n4[k + 2] = n3[i + 2]; }
  const pa = new T.BufferAttribute(P, 3), na = new T.InterleavedBufferAttribute(new T.InterleavedBuffer(n4, 4), 3, 0, true), ua = new T.BufferAttribute(raw(D.u, Uint16Array), 2, true);
  const mk = ix => { const g = new T.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', ua); g.setIndex(new T.BufferAttribute(raw(ix, Uint16Array), 1)); g.boundingSphere = new T.Sphere(new V3(0, 2, 0.6), 7.4); return g; };
  TANKM.hull = mk(D.h); TANKM.tur = mk(D.t);
  const tex = (src, srgb) => { const t = new T.Texture(); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src; return t; };
  const map = tex(D.map, true), nrm = tex(D.nrm), orm = tex(D.orm), paint = { 1: [1.6, 0.6, 0.2], 2: [0.72, 0.5, 1.25], 4: [1.15, 0.95, 0.6], 5: [0.8, 1.05, 0.62], x: [0.13, 0.115, 0.105] };
  for (const k in paint) { const m = new T.MeshStandardMaterial({ map, normalMap: nrm, roughnessMap: orm, metalnessMap: orm, roughness: k === 'x' ? 1.6 : 1.1, metalness: k === 'x' ? 0.2 : 0.3 }); m.color.setRGB(...paint[k]); m.normalScale.set(1, -1); TANKM.mats[k] = m; }
  TANKM.ring = xf(new T.CylinderGeometry(1.5, 1.6, 0.2, 26, 1, true), [0, 2.56, 0]); TANKM.ringM = std(0x16181a, 0.7, 0.5);
  TANKM.lamp = mergeGeos([-1, 1].map(s => xf(rbox(0.3, 0.09, 0.06, 0.02, 1), [s * 2.05, 1.95, 4.16]))); TANKM.eye = xf(rbox(0.5, 0.07, 0.05, 0.015, 1), [0.62, 3.33, 1.12], [-0.5, 0.3, 0]);
  TANK_DATA.p = TANK_DATA.n = TANK_DATA.u = TANK_DATA.h = TANK_DATA.t = TANK_DATA.map = TANK_DATA.nrm = TANK_DATA.orm = null;
}
function buildTankModel(team) {
  tankParts(); const r = new T.Group(), body = new T.Group(), tur = new T.Group(), M = TANKM.mats[team] || TANKM.mats[1], G = (MAT[team] || MAT[1]).glow; r.add(body); body.position.y = -0.7; body.add(tur); /* a tank's own height is counted 0.6 m up: the tracks stand on the ground */
  const hull = new T.Mesh(TANKM.hull, M), th = new T.Mesh(TANKM.tur, M); hull.castShadow = hull.receiveShadow = th.castShadow = th.receiveShadow = true; body.add(hull, new T.Mesh(TANKM.ring, TANKM.ringM), new T.Mesh(TANKM.lamp, G)); tur.add(th, new T.Mesh(TANKM.eye, G));
  return { root: r, body, tur, hull, gun: th };
}
function tankRecoil(t, dt) { /* the shot shoves it back; it settles */
  t.rc = Math.max(0, (t.rc || 0) - dt * 1.7); const k = t.rc * t.rc, a = t.tur.rotation.y; t.tur.position.set(-Math.sin(a) * 0.5 * k, 0, -Math.cos(a) * 0.5 * k); t.body.rotation.x = -Math.cos(a) * 0.045 * k; t.body.rotation.z = Math.sin(a) * 0.045 * k;
}
function tankWreck(t) { const X = TANKM.mats.x; t.hull.material = t.gun.material = X; t.body.children.forEach(o => { if (o.isMesh && o.geometry === TANKM.lamp) o.visible = false; }); t.tur.children[1].visible = false; t.tur.rotation.z = rand(-0.16, 0.16); t.tur.rotation.x = rand(0.04, 0.14); t.tur.position.set(rand(-0.4, 0.4), 0.15, rand(-0.5, 0)); }
