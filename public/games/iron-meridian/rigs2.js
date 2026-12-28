'use strict';
/* ===================== IRON MERIDIAN · gunship, dropship, speeder, walker, destroyer =====================
   Five modelled machines (vehdata2.js), each unpacked the first time one is needed. What moves is a separate piece: the
   gunship's two lift fans, the walker's hips, knees and feet, the destroyer's turrets (put together in navy.js). */
const RIG2 = {}, RIG_TINT = { 1: [1.35, 0.46, 0.12], 2: [0.55, 0.36, 0.95], 4: [1.12, 0.92, 0.6], 5: [0.86, 1.18, 0.68], x: [0.15, 0.135, 0.125] };
function rig2(k, keys, r, tint) { let R = RIG2[k]; if (R) return R; const D = VEH_DATA[k]; R = RIG2[k] = { g: rigLoad(D, keys, r), mats: {} }; rigMats(D, { ...RIG_TINT, ...tint }, R.mats, T.FrontSide); for (const q in R.mats) if (q !== 'x') { R.mats[q].metalness = 0.14; R.mats[q].roughness = 1.25; } VEH_DATA[k] = null; return R; }
function rigBurn(skins, k) { const x = RIG2[k] && RIG2[k].mats.x; if (x && skins) for (const m of skins) m.material = x; }
const rigPart = g => g.index ? g.toNonIndexed() : g;
const rigMesh = (g, m, p, s) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (s) o.scale.setScalar(s); p.add(o); return o; };

/* ---------- gunship: hangs on two ducted fans that tip forward as it flies ---------- */
const GUN_S = 17;
function buildGunshipModel(team) {
  const R = rig2('gun', ['h'], 0.72); if (!R.duct) {
    const c = (r0, r1, h, x, y, z, k, seg = 12) => [rigPart(new T.CylinderGeometry(r0, r1, h, seg).rotateX(Math.PI / 2).translate(x, y, z)), k], bx = (w, h, d, x, y, z, k) => [rigPart(new T.BoxGeometry(w, h, d).translate(x, y, z)), k], pods = [];
    for (const s of [-1, 1]) for (const [x, y, r] of [[0.2, -0.088, 0.03], [0.29, -0.05, 0.024]]) { pods.push(c(r, r, 0.15, s * x, y, -0.02, 0.2, 14), c(r * 0.55, r, 0.02, s * x, y, -0.105, 0.24, 14), c(r * 0.94, r * 0.94, 0.004, s * x, y, 0.056, 0.05, 14), bx(0.009, 0.045, 0.07, s * x, y + r + 0.012, -0.04, 0.34)); for (let i = 0; i < 7; i++) { const a = i * 1.0472, q = i < 6 ? r * 0.6 : 0; pods.push(c(r * 0.23, r * 0.23, 0.012, s * x + Math.cos(a) * q, y + Math.sin(a) * q, 0.056, 0.4, 7)); } }
    for (const s of [-1, 1]) pods.push(bx(0.05, 0.02, 0.05, s * 0.39, -0.006, -0.055, 0.3)); R.pods = tintedMerge(pods);
    const D = 0.115, duct = [[rigPart(new T.LatheGeometry([[D, -0.03], [D + 0.016, -0.02], [D + 0.02, 0.012], [D + 0.012, 0.034], [D + 0.002, 0.036], [D - 0.005, 0.02], [D - 0.004, -0.01], [D, -0.03]].map(p => new T.Vector2(p[0], p[1])), 32)), 0.17], [rigPart(new T.SphereGeometry(0.024, 14, 10).scale(1, 1.2, 1)), 0.3]];
    for (let i = 0; i < 4; i++) duct.push([rigPart(new T.BoxGeometry(D, 0.018, 0.006).translate(D / 2, -0.018, 0).rotateY(i * 1.5708 + 0.785)), 0.3]); R.duct = tintedMerge(duct);
    const bl = []; for (let i = 0; i < 7; i++) bl.push([rigPart(new T.BoxGeometry(D - 0.014, 0.003, 0.021).rotateX(0.5).translate(D / 2 + 0.002, 0.012, 0).rotateY(i * 0.8976)), 0.16]); R.blades = tintedMerge(bl);
    R.disc = new T.CircleGeometry(D - 0.006, 28).rotateX(-Math.PI / 2).translate(0, 0.014, 0); R.discM = new T.MeshBasicMaterial({ color: 0x10151a, transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide }); R.steel = std(0xffffff, 0.7, 0.25, { vertexColors: true }); R.ring = new T.TorusGeometry(D + 0.0185, 0.0035, 5, 32).rotateX(Math.PI / 2).translate(0, 0.012, 0);
  }
  const root = new T.Group(), M = R.mats[team] || R.mats[1], skins = [rigMesh(R.g.h, M, root, GUN_S)], fans = []; rigMesh(R.pods, R.steel, root, GUN_S);
  for (const s of [-1, 1]) { const f = new T.Group(); f.position.set(s * 0.498 * GUN_S, -0.004 * GUN_S, -0.055 * GUN_S); f.scale.setScalar(GUN_S); root.add(f); rigMesh(R.duct, R.steel, f); f.add(new T.Mesh(R.ring, (MAT[team] || MAT[1]).glow), new T.Mesh(R.disc, R.discM)); const b = rigMesh(R.blades, R.steel, f); b.castShadow = false; fans.push({ f, b, s }); }
  return { root, skins, fans };
}
function gunFans(g, dt, v) { for (const q of g.fans) { q.b.rotation.y += q.s * dt * 34; q.f.rotation.x = lerp(q.f.rotation.x, clamp(v * 0.022, -0.35, 0.6), Math.min(1, dt * 2)); q.f.rotation.z = lerp(q.f.rotation.z, -g.bank * 0.5, Math.min(1, dt * 2)); } }

/* ---------- dropship: four jets astern, four lift jets under the belly ---------- */
const DROP_S = 17;
function buildDropshipModel(team) {
  const R = rig2('drop', ['h'], 0.68); if (!R.flame) {
    R.flame = mergeGeos([[-0.31, 0.035, -0.275, 0.034], [0.31, 0.035, -0.275, 0.034], [-0.07, 0.08, -0.4, 0.027], [0.07, 0.08, -0.4, 0.027]].map(f => rigPart(new T.ConeGeometry(f[3], 1, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5).translate(f[0], f[1], 0)))); R.fz = -0.3;
    R.lift = mergeGeos([-1, 1].flatMap(s => [-0.17, 0.2].map(z => rigPart(new T.CircleGeometry(0.024, 14).rotateX(Math.PI / 2).translate(s * 0.075, -0.143, z))))); }
  const root = new T.Group(), g = new T.Group(), M = MAT[team] || MAT[1]; g.position.y = 0.7; g.scale.setScalar(DROP_S); root.add(g);
  const skins = [rigMesh(R.g.h, R.mats[team] || R.mats[1], g)], flame = new T.Mesh(R.flame, M.add); flame.position.z = R.fz; flame.scale.z = 0.1; g.add(flame, new T.Mesh(R.lift, M.glow)); return { root, skins, flame };
}

/* ---------- speeder: a trooper at the stick ---------- */
const SPD_S = 6.9;
function buildSpeederModel(team) {
  const R = rig2('spd', ['h'], 0.65); if (!R.post) { R.post = rigPart(new T.CylinderGeometry(0.008, 0.013, 0.06, 8).translate(0, 0.262, -0.29)); R.burn = mergeGeos([-1, 1].map(s => rigPart(new T.CircleGeometry(0.026, 14).rotateY(Math.PI).scale(0.8, 1.5, 1).translate(s * 0.326, 0.165, -0.492)))); R.fl = new T.ConeGeometry(0.17, 3, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1.5).scale(0.9, 1.6, 1); }
  const root = new T.Group(), body = new T.Group(), hull = new T.Group(); root.add(body); body.add(hull); hull.position.y = -0.8; hull.scale.setScalar(SPD_S); const M = MAT[team] || MAT[1], skins = [rigMesh(R.g.h, R.mats[team] || R.mats[1], hull), rigMesh(R.post, R.mats[team] || R.mats[1], hull)]; hull.add(new T.Mesh(R.burn, M.glow));
  const flames = [-1, 1].map(s => { const f = new T.Mesh(R.fl, addMat(team === 1 ? 0xff9a40 : 0xa050ff, 0.75)); f.position.set(s * 0.326 * SPD_S, 0.165 * SPD_S - 0.8, -0.49 * SPD_S); body.add(f); return f; });
  const p = buildTrooperModel(team, false); p.root.position.set(0.072 * SPD_S, -0.27, -0.135 * SPD_S); p.body.position.y = -0.55; for (const [i, z] of [[0, 0.16], [1, -0.16]]) { p.legs[i].th.rotation.set(-1.35, 0, z); p.legs[i].sh.rotation.x = 1.1; } body.add(p.root);
  return { root, body, flames, skins };
}

/* ---------- walker: torso on a turntable, two legs of three pieces ---------- */
const WALK_S = 21.5;
function buildWalkerModel(team) {
  const R = rig2('walk', ['h', 'l1', 'l2', 'l3', 'r1', 'r2', 'r3'], 0.95); if (!R.ball) { R.ball = new T.SphereGeometry(1, 14, 10); R.dark = std(0x17191b, 0.6, 0.5); R.eye = mergeGeos([-1, 1].map(s => rigPart(new T.CircleGeometry(0.012, 12).translate(s * 0.037, 0.653, 0.2755)))); }
  const S = WALK_S, root = new T.Group(), torso = new T.Group(), M = R.mats[team] || R.mats[1], skins = [], legs = []; torso.position.y = 17; root.add(torso);
  const put = (g, p, x, y, z) => { const m = rigMesh(g, M, p, S); m.position.set(-x * S, -y * S, -z * S); skins.push(m); return m; }, ball = (p, r) => rigMesh(R.ball, R.dark, p, r * S);
  put(R.g.h, torso, 0, 17 / S, 0); const eye = new T.Mesh(R.eye, (MAT[team] || MAT[1]).glow); eye.scale.setScalar(S); eye.position.y = -17; torso.add(eye);
  for (const s of [-1, 1]) { const k = s < 0 ? 'l' : 'r', H3 = [s * 0.17, 0.6, -0.07], K = [s * 0.262, 0.385, 0.015], A = [s * 0.335, 0.093, -0.01], hip = new T.Group(), knee = new T.Group(), ankle = new T.Group();
    hip.position.set(H3[0] * S, H3[1] * S, H3[2] * S); knee.position.set((K[0] - H3[0]) * S, (K[1] - H3[1]) * S, (K[2] - H3[2]) * S); ankle.position.set((A[0] - K[0]) * S, (A[1] - K[1]) * S, (A[2] - K[2]) * S); root.add(hip); hip.add(knee); knee.add(ankle);
    put(R.g[k + '1'], hip, ...H3); put(R.g[k + '2'], knee, ...K); put(R.g[k + '3'], ankle, ...A); ball(hip, 0.045); ball(knee, 0.036); ball(ankle, 0.028); legs.push({ hip, knee, ankle, foot: ankle, off: s > 0 ? 0 : Math.PI, last: 0 }); }
  return { root, torso, legs, skins };
}

/* ---------- destroyer: the pieces navy.js puts together ---------- */
function shipParts() {
  const R = rig2('ship', ['h', 't'], 0.6, { 1: [1.25, 0.74, 0.46], 2: [0.8, 0.68, 1.12], 4: [1.12, 1.02, 0.84], 5: [0.92, 1.06, 0.86] }); if (!R.S) { R.S = 90; R.oy = -4.7;
    R.pad = new T.PlaneGeometry(11, 11).rotateX(-Math.PI / 2); R.padM = new T.MeshStandardMaterial({ map: helideckTex, roughness: 0.8 }); R.num = new T.PlaneGeometry(5, 1.9); R.base = new T.CylinderGeometry(3, 3.3, 1.1, 20); R.bulb = new T.SphereGeometry(0.24, 8, 6); R.staff = new T.CylinderGeometry(0.07, 0.07, 5, 6); R.red = basic(new T.Color(4, 0.2, 0.15)); R.green = basic(new T.Color(0.2, 4, 0.6)); R.white = basic(new T.Color(4, 4, 3.6));
    R.man = mergeGeos([xf(rbox(0.5, 0.9, 0.35, 0.12, 1), [0, 1.15, 0]), xf(new T.CylinderGeometry(0.1, 0.1, 0.7, 6), [0.12, 0.35, 0]), xf(new T.CylinderGeometry(0.1, 0.1, 0.7, 6), [-0.12, 0.35, 0])]); R.head = new T.SphereGeometry(0.17, 10, 8).translate(0, 1.8, 0); }
  return R;
}
