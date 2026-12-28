'use strict';
/* ===================== IRON MERIDIAN · Biggs =====================
   The hero's body: one modelled, skinned figure (herodata.js) on eighteen bones. The bones carry the names and resting
   places the old jointed figure had (skirt, head, locs, legs, arms), so every move, power and finisher drives it
   unchanged. New here: the dreads swing by region, the coat tails go with the legs, and the flares trail the shins.
   The blade and the cape are still their own pieces, added in buildHeroModel (models.js), which calls this. */
const BIGGS = { geo: null, mat: null };
function biggsBody(body) {
  const D = BIGGS_DATA;
  if (!BIGGS.geo) {
    const raw = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
    const q = raw(D.p, Int16Array), P = new Float32Array(q.length), n3 = raw(D.n, Int8Array), n4 = new Int8Array(n3.length / 3 * 4); for (let i = 0; i < q.length; i++) P[i] = q[i] / 32767 * 2;
    for (let i = 0, k = 0; i < n3.length; i += 3, k += 4) { n4[k] = n3[i]; n4[k + 1] = n3[i + 1]; n4[k + 2] = n3[i + 2]; }
    const g = BIGGS.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(n4, 4), 3, 0, true));
    g.setAttribute('uv', new T.BufferAttribute(raw(D.u, Uint16Array), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(raw(D.b, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(raw(D.w, Uint8Array), 4, true));
    g.setIndex(new T.BufferAttribute(raw(D.i, Uint16Array), 1)); g.boundingSphere = new T.Sphere(new V3(0, 0.95, 0), 1.5);
    const tex = (src, srgb) => { const t = new T.Texture(); t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = src; return t; };
    const orm = tex(D.orm), m = BIGGS.mat = new T.MeshStandardMaterial({ map: tex(D.map, true), normalMap: tex(D.nrm), roughnessMap: orm, metalnessMap: orm, roughness: 1.35, metalness: 0.7 }); m.normalScale.set(1, -1); m.envMapIntensity = 0.8;
    rimLight(m, RIM_WARM, 0.12);
    D.p = D.n = D.u = D.b = D.w = D.i = D.map = D.nrm = D.orm = null; /* the text is not needed twice */
  }
  const b = {}, list = []; for (const [name, par, x, y, z] of D.bones) { const o = b[name] = new T.Bone(); o.name = name; o.position.set(x, y, z); (par && par !== 'base' ? b[par] : body).add(o); list.push(o); }
  const mesh = new T.SkinnedMesh(BIGGS.geo, BIGGS.mat); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = BIGGS.geo.boundingSphere; mesh.userData.lodKeep = true; body.add(mesh);
  let r = body; while (r.parent) r = r.parent; r.updateMatrixWorld(true); mesh.bind(new T.Skeleton(list));
  const locs = [b.locL, b.locR, b.locB]; locs.forEach((g, i) => g.userData.ph = i * 2);
  return { mesh, skirt: b.skirt, head: b.head, locs, legs: [{ thigh: b.thR, shin: b.shR, flare: b.flR, v: 0, a: null }, { thigh: b.thL, shin: b.shL, flare: b.flL, v: 0, a: null }], arms: [0, 1].map(i => ({ sh: b['a' + i], el: b['e' + i], hand: b['h' + i] })) };
}
/* heavy cloth: each flare is a damped pendulum hung from its shin */
function biggsFlares(H, dt) {
  const h = Math.min(dt, 0.05); if (!(h > 0)) return;
  for (const L of H.legs) { if (!L.flare) continue; const a = L.thigh.rotation.x + L.shin.rotation.x; if (L.a === null) { L.a = a; continue; } const w = clamp((a - L.a) / h, -14, 14); L.a = a;
    const x = L.flare.rotation.x; L.v += (-w * 9 - x * 130 - L.v * 11) * h; L.flare.rotation.x = clamp(x + L.v * h, -0.42, 0.42); }
}
