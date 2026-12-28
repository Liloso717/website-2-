'use strict';
/* ===================== IRON MERIDIAN · the troop truck and the fighter jet =====================
   Two modelled vehicles (vehdata.js). The truck runs on six wheels that roll and steer; its bed is open, with a bench down
   each side where the squad sits facing each other. Trucks of 5 to 16 seats use it, scaled to fit; the small runabouts and
   the 30-seat landing craft keep their own shapes. The jet carries its missiles under the wings and burns at three nozzles. */
const RIG = { ready: false, truck: null, jet: null, tm: {}, jm: {}, seats: {}, ride: 1.25 };
const RIG_S = { 5: 7.6, 6: 7.8, 8: 8.6, 12: 9.6, 16: 10.8 }, JET_S = 11.8;
const rigRaw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
const rigTex = (src, srgb) => { const t = new T.Texture(); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src; return t; };
const rigLoad = (D, keys, r) => { const q = rigRaw(D.p, Int16Array), P = new Float32Array(q.length), n3 = rigRaw(D.n, Int8Array), n4 = new Int8Array(n3.length / 3 * 4), o = {}; for (let i = 0; i < q.length; i++) P[i] = q[i] / 32767 * (D.R || 0.6); for (let i = 0, k = 0; i < n3.length; i += 3, k += 4) { n4[k] = n3[i]; n4[k + 1] = n3[i + 1]; n4[k + 2] = n3[i + 2]; }
    const pa = new T.BufferAttribute(P, 3), na = new T.InterleavedBufferAttribute(new T.InterleavedBuffer(n4, 4), 3, 0, true), ua = new T.BufferAttribute(rigRaw(D.u, Uint16Array), 2, true);
    for (const k of keys) { const g = new T.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', ua); g.setIndex(new T.BufferAttribute(rigRaw(D[k], Uint16Array), 1)); g.boundingSphere = new T.Sphere(new V3(0, D.R > 1 ? 0.5 : 0.15, 0), r); o[k] = g; } return o; };
const rigMats = (D, paint, out, side) => { const map = rigTex(D.map, true), nrm = rigTex(D.nrm), orm = rigTex(D.orm); for (const k in paint) { const m = new T.MeshStandardMaterial({ map, normalMap: nrm, roughnessMap: orm, metalnessMap: orm, roughness: k === 'x' ? 1.6 : 1.1, metalness: k === 'x' ? 0.2 : 0.3, side }); m.color.setRGB(...paint[k]); m.normalScale.set(1, -1); m.userData.mover = true; out[k] = m; } };
function rigParts() {
  if (RIG.ready) return; RIG.ready = true;
  const R = RIG.truck = rigLoad(VEH_DATA.truck, ['h', 'a', 'b', 'c'], 0.66); rigMats(VEH_DATA.truck, { 1: [1.9, 0.68, 0.2], 2: [0.86, 0.6, 1.45], 4: [1.35, 1.12, 0.72], 5: [0.95, 1.2, 0.72], x: [0.16, 0.14, 0.13] }, RIG.tm, T.DoubleSide);
  RIG.jet = rigLoad(VEH_DATA.jet, ['h'], 0.75); rigMats(VEH_DATA.jet, { 1: [1.55, 0.66, 0.26], 2: [0.88, 0.66, 1.4], 4: [1.3, 1.08, 0.74], 5: [0.8, 1.05, 0.66], x: [0.15, 0.135, 0.13] }, RIG.jm, T.FrontSide);
  /* the bed, fitted out: floor, inner walls, a rail round the top, two benches, three hoops and a bulkhead behind the cab */
  const p = g => g.index ? g.toNonIndexed() : g, box = (w, h, d, x, y, z, k) => [p(xf(new T.BoxGeometry(w, h, d), [x, y, z])), k], bed = [box(0.272, 0.008, 0.55, 0, 0.152, -0.195, 0.2), box(0.272, 0.16, 0.006, 0, 0.234, 0.082, 0.3), box(0.272, 0.16, 0.006, 0, 0.234, -0.468, 0.3)];
  for (const s of [-1, 1]) { bed.push(box(0.005, 0.16, 0.55, s * 0.136, 0.234, -0.195, 0.27), box(0.052, 0.012, 0.51, s * 0.108, 0.216, -0.2, 0.42), box(0.006, 0.045, 0.51, s * 0.13, 0.264, -0.2, 0.42)); for (const z of [0.03, -0.2, -0.43]) bed.push(box(0.04, 0.056, 0.01, s * 0.108, 0.182, z, 0.16)); }
  for (const z of [0.06, -0.2, -0.46]) bed.push([p(tube([[-0.158, 0.31, z], [-0.157, 0.4, z], [-0.125, 0.436, z], [0, 0.443, z], [0.125, 0.436, z], [0.157, 0.4, z], [0.158, 0.31, z]], 0.0045, 22, 6)), 0.2]);
  for (const x of [-0.13, 0, 0.13]) bed.push(box(0.005, 0.005, 0.52, x, x ? 0.434 : 0.441, -0.2, 0.2));
  RIG.bed = tintedMerge(bed); RIG.bedM = std(0xa9b394, 0.8, 0.2, { vertexColors: true });
  RIG.rail = mergeGeos([[0.03, 0.012, 0.6, -0.15, 0.316, -0.195], [0.03, 0.012, 0.6, 0.15, 0.316, -0.195], [0.34, 0.014, 0.016, 0, 0.316, 0.097], [0.34, 0.014, 0.016, 0, 0.316, -0.488]].map(b => box(...b, 1)[0]));
  RIG.lamps = mergeGeos([-1, 1].map(s => p(xf(new T.CircleGeometry(0.013, 12), [s * 0.108, 0.208, 0.478])))); RIG.lampM = basic(new T.Color(2.4, 2.2, 1.7)); RIG.tail = mergeGeos([-1, 1].map(s => box(0.05, 0.012, 0.004, s * 0.115, 0.182, -0.5, 1)[0])); RIG.tailM = basic(new T.Color(1.8, 0.12, 0.08));
  RIG.railM = { 1: std(0x8a3a06, 0.7, 0.1), 2: std(0x351466, 0.7, 0.1), 4: std(0x7a5718, 0.7, 0.1), 5: std(0x2f5a1f, 0.7, 0.1) };
  /* under the jet's wings */
  const mis = []; for (const x of [-0.31, -0.225, 0.225, 0.31]) { const z = -0.1 - (Math.abs(x) - 0.225) * 0.5; mis.push([p(xf(new T.CylinderGeometry(0.009, 0.009, 0.15, 10), [x, -0.036, z], [Math.PI / 2, 0, 0])), 0.8], [p(xf(new T.ConeGeometry(0.009, 0.03, 10), [x, -0.036, z + 0.09], [Math.PI / 2, 0, 0])), 0.22], box(0.006, 0.022, 0.07, x, -0.02, z, 0.3), box(0.04, 0.002, 0.022, x, -0.036, z - 0.062, 0.3), box(0.002, 0.04, 0.022, x, -0.036, z - 0.062, 0.3)); }
  RIG.mis = tintedMerge(mis); RIG.misM = std(0xffffff, 0.45, 0.3, { vertexColors: true });
  RIG.flame = mergeGeos([[-0.08, 0.03, -0.482], [0, 0.026, -0.445], [0.08, 0.03, -0.482]].map(f => p(new T.ConeGeometry(f[1], 1, 12, 1, true).rotateX(-Math.PI / 2).translate(f[0], 0, -0.5))));
  RIG.tips = mergeGeos([-1, 1].map(s => box(0.008, 0.008, 0.05, s * 0.463, -0.004, -0.15, 1)[0]));
  for (const k of ['truck', 'jet']) VEH_DATA[k] = null;
}
const rigged = cap => !!RIG_S[cap];
function buildTruckModel(cap, team) {
  rigParts(); const S = RIG_S[cap], R = RIG.truck, M = RIG.tm[team] || RIG.tm[1], r = new T.Group(), body = new T.Group(), hull = new T.Group(); r.add(body); body.add(hull); body.scale.setScalar(S); body.position.y = -RIG.ride;
  const m = (g, mat, sh) => { const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = !!sh; return o; }, shell = m(R.h, M, true); hull.add(shell, m(RIG.bed, RIG.bedM, true), m(RIG.rail, RIG.railM[team] || RIG.railM[1]), m(RIG.lamps, RIG.lampM), m(RIG.tail, RIG.tailM));
  const axles = ['a', 'b', 'c'].map((k, i) => { const [y, z] = VEH_DATA.axles[i], g = new T.Group(), w = m(R[k], M, true); g.position.set(0, y, z); g.rotation.order = 'YXZ'; w.position.set(0, -y, -z); g.add(w); body.add(g); return g; });
  if (!RIG.seats[cap]) { const a = RIG.seats[cap] = [new V3(0.062 * S, 0.2 * S - RIG.ride, 0.245 * S)], n = Math.ceil((cap - 1) / 2); for (let i = 0; i < cap - 1; i++) { const row = i >> 1; a.push(new V3((i % 2 ? -1 : 1) * 0.104 * S, 0.222 * S - 0.05 - RIG.ride, (lerp(0.03, -0.43, n > 1 ? row / (n - 1) : 0.5)) * S)); } }
  return { root: r, body, hull, shell, axles, S, seats: RIG.seats[cap], len: S, wid: 0.366 * S, hh: 1.5 };
}
/* the wheels turn with the ground, the front pair steers, and the body rocks on its springs */
function rigRoll(t, dt) {
  const R = t.rig, A = R.axles, spin = t.speed * dt / (0.09 * R.S), sp = Math.abs(t.speed), acc = clamp((t.speed - (t.rigV || 0)) / Math.max(dt, 0.001), -40, 40); t.rigV = t.speed;
  for (const a of A) a.rotation.x = (a.rotation.x + spin) % 6.2832; A[0].rotation.y = lerp(A[0].rotation.y, (t.steerS || 0) * 0.16, Math.min(1, dt * 8));
  t.rigP = lerp(t.rigP || 0, clamp(-acc * 0.0022, -0.05, 0.05), Math.min(1, dt * 4)); const k = Math.min(1, sp / 25), w = TIME * 9 + (t.seed || 0); R.hull.rotation.x = t.rigP + Math.sin(w) * 0.006 * k; R.hull.rotation.z = -(t.steerS || 0) * Math.min(1, sp / 30) * 0.045 + Math.sin(w * 0.73) * 0.007 * k; R.hull.position.y = Math.sin(w * 1.31) * 0.0022 * k;
  R.body.position.y = -RIG.ride - (t.air ? 0 : Math.sin(TIME * 3 + (t.seed || 0)) * 0.08); /* the old hover bob, taken back out */
}
function rigWreck(t) { t.rig.shell.material = RIG.tm.x; for (const a of t.rig.axles) a.children[0].material = RIG.tm.x; t.rig.hull.children.slice(3).forEach(o => { o.visible = false; }); }
function buildJetModel(team) {
  rigParts(); const r = new T.Group(), g = new T.Group(); g.scale.setScalar(JET_S); r.add(g); const M = MAT[team] || MAT[1];
  const shell = new T.Mesh(RIG.jet.h, RIG.jm[team] || RIG.jm[1]), mis = new T.Mesh(RIG.mis, RIG.misM), flame = new T.Mesh(RIG.flame, M.add); shell.castShadow = shell.receiveShadow = mis.castShadow = true; flame.scale.z = 0.35; flame.position.z = -0.47;
  /* the cones are drawn from their own mouth so they can stretch with the throttle */
  g.add(shell, mis, flame, new T.Mesh(RIG.tips, M.glow)); return { root: r, shell, flame };
}
function jetBurn(j) { const k = clamp((j.speed - 60) / 80, 0.2, 1.4); j.jetF.scale.z = (0.2 + k * 0.3) * rand(0.88, 1.12); }
