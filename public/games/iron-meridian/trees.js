'use strict';
/* ===================== IRON MERIDIAN · trees that look like trees =====================
   Crowns, pines, bushes, grass and crops are cards of painted leaves instead of solid lumps. All of them share one small
   picture (drawn here at load) and are baked into the scenery tiles (tycoon.js), so a tile still costs two draw calls.
   And they come down: a truck, tank or walker that drives into a tree knocks it over, and so does a big blast. */
const FOL = { list: [], grid: new Map(), fall: [], mat: null, t: 0, C: 12 };
{
  let sd = 77; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, c = document.createElement('canvas'), S = 512, h = S / 2; c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
  const leaf = (x, y, l, w, a, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v * 0.96 | 0},${v | 0},${v * 0.8 | 0})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill(); g.strokeStyle = `rgba(0,0,0,.16)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); };
  const clip = (qx, qy, f) => { g.save(); g.beginPath(); g.rect(qx * h + 3, qy * h + 3, h - 6, h - 6); g.clip(); g.translate(qx * h, qy * h); f(); g.restore(); };
  /* 0,0 a spray of broad leaves, dark behind and light in front, ragged at the rim */
  clip(0, 0, () => { for (let i = 0; i < 260; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * (92 + 22 * Math.sin(a * 5 + 1)), k = i / 260; leaf(h / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 13 + R() * 8, 8 + R() * 5, a + (R() - 0.5) * 2, 95 + k * 120 + R() * 40); } });
  /* 1,0 a pine bough: a stem from left to right with needles, broad at the trunk, narrow at the tip */
  clip(1, 0, () => { g.strokeStyle = 'rgb(120,92,70)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(h - 14, h / 2); g.stroke(); for (let i = 0; i < 620; i++) { const u = R(), x = u * (h - 22), len = (1 - u * 0.75) * 92 * (0.5 + R() * 0.5) * (0.75 + 0.25 * Math.sin(u * 34)), s = R() < 0.5 ? -1 : 1, v = 105 + R() * 125; g.strokeStyle = `rgb(${v * 0.9 | 0},${v | 0},${v * 0.88 | 0})`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + len * 0.62, h / 2 + s * len); g.stroke(); } });
  /* 0,1 a tuft of grass, standing on its bottom edge */
  clip(0, 1, () => { for (let i = 0; i < 46; i++) { const x0 = h / 2 + (R() - 0.5) * 130, dx = (x0 - h / 2) * 0.7 + (R() - 0.5) * 60, top = 20 + R() * 120, w = 5 + R() * 4, v = 120 + R() * 125; g.fillStyle = `rgb(${v | 0},${v | 0},${v * 0.72 | 0})`; g.beginPath(); g.moveTo(x0 - w, h); g.quadraticCurveTo(x0 - w * 0.4 + dx * 0.3, h * 0.6, x0 + dx, top); g.quadraticCurveTo(x0 + w * 0.8 + dx * 0.3, h * 0.6, x0 + w, h); g.fill(); } });
  /* 1,1 ripe stalks for the fields */
  clip(1, 1, () => { for (let i = 0; i < 30; i++) { const x0 = 18 + R() * (h - 36), dx = (R() - 0.5) * 34, top = 26 + R() * 70, v = 150 + R() * 95; g.strokeStyle = `rgb(${v | 0},${v | 0},${v * 0.7 | 0})`; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(x0, h * 0.55, x0 + dx, top); g.stroke(); for (let k = 0; k < 6; k++) leaf(x0 + dx * (1 - k * 0.1), top + k * 8, 10, 6, -1.57 + (k % 2 ? 0.6 : -0.6), v + 8); } });
  const im = g.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = 140; d[i + 1] = 150; d[i + 2] = 118; } /* clear parts keep a leaf colour, so edges never go dark */
  const t = new T.DataTexture(new Uint8Array(d.buffer.slice(0)), S, S); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; FOL.tex = t;
}
FOL.mat = std(0xffffff, 0.92, 0, { vertexColors: true, side: T.DoubleSide, map: FOL.tex, alphaTest: 0.36 });
const folAcc = () => ({ P: [], Nn: [], C: [], U: [], I: [] });
/* one card: centre, half-axes u and v (v points up the picture), which picture, the crown's heart (the light wraps round it), colour, brightness low and high */
function folCard(A, x, y, z, ux, uy, uz, vx, vy, vz, q, ox, oy, oz, r, g, b, lo = 1, hi = 1) {
  const n = A.P.length / 3, u0 = (q & 1) * 0.5 + 0.008, v0 = (q >> 1) * 0.5 + 0.008, e = 0.484;
  for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + ux * s + vx * t, py = y + uy * s + vy * t, pz = z + uz * s + vz * t; let nx = px - ox, ny = py - oy, nz = pz - oz; const l = Math.hypot(nx, ny, nz) || 1, k = t < 0 ? lo : hi; A.P.push(px, py, pz); A.Nn.push(nx / l, ny / l, nz / l); A.C.push(r * k, g * k, b * k); A.U.push(u0 + (s + 1) / 2 * e, v0 + (1 - t) / 2 * e); }
  A.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
}
function folCrown(A, x, y, z, r, c, rnd) { /* a broadleaf crown: sprays all round an uneven ball, darker underneath */
  const N = 12, ph = rnd() * 6; for (let i = 0; i < N; i++) { const f = 1 - (i + 0.5) / N * 1.75, q = Math.sqrt(Math.max(0, 1 - f * f)), a = ph + i * 2.4, d = r * (0.5 + rnd() * 0.2), X = x + Math.cos(a) * q * d, Y = y + f * d * 0.85, Z = z + Math.sin(a) * q * d, s = r * (0.5 + rnd() * 0.16), k = 0.78 + (f + 1) * 0.17 + rnd() * 0.1;
    for (let j = 0; j < 2; j++) { const w = a + 1.57 + j * 1.35 + rnd() * 0.5, tl = (rnd() - 0.5) * 0.9; folCard(A, X, Y, Z, Math.cos(w) * s, 0, Math.sin(w) * s, -Math.sin(w) * Math.sin(tl) * s, Math.cos(tl) * s, Math.cos(w) * Math.sin(tl) * s, 0, x, y - r * 0.35, z, c.r * k, c.g * k, c.b * k, 0.72, 1.12); } }
}
function folPine(A, x, y, z, r, hgt, c, rnd) { /* boughs in whorls up the trunk, shorter and lighter toward the top */
  const W = 9; for (let w = 0; w < W; w++) { const t = w / W, R = r * Math.pow(1 - t, 0.85) + r * 0.12, Y = y + hgt * t, n = w < 5 ? 7 : 5, ph = rnd() * 6, k = 0.72 + t * 0.5;
    for (let i = 0; i < n; i++) { const a = ph + i / n * 6.283 + (rnd() - 0.5) * 0.3, ca = Math.cos(a), sa = Math.sin(a), dr = 0.3 + rnd() * 0.25, L = R * 0.5, roll = (i % 2 ? 0.6 : -0.6), wd = R * 0.5 * (1.05 + t * 0.2); folCard(A, x + ca * L, Y - dr * L * 0.6 + hgt * 0.06, z + sa * L, ca * L, -dr * L, sa * L, -sa * wd * Math.cos(roll), Math.sin(roll) * wd, ca * wd * Math.cos(roll), 1, x, Y - r * 0.9, z, c.r * k, c.g * k, c.b * k, 0.95, 1.05); } }
  for (let j = 0; j < 2; j++) { const a = j * 1.57, s = r * 0.2; folCard(A, x, y + hgt * 0.99, z, 0, hgt * 0.13, 0, Math.cos(a) * s, 0, Math.sin(a) * s, 1, x, y + hgt * 0.6, z, c.r * 1.25, c.g * 1.25, c.b * 1.25); }
}
function folBush(A, x, y, z, r, c, rnd) { for (let j = 0; j < 4; j++) { const a = j * 0.785 + rnd() * 0.4, ox = (rnd() - 0.5) * r * 0.7, oz = (rnd() - 0.5) * r * 0.7, s = r * (0.8 + rnd() * 0.25); folCard(A, x + ox, y + s * 0.62, z + oz, Math.cos(a) * s, 0, Math.sin(a) * s, 0, s * 0.78, 0, 0, x, y - r * 0.6, z, c.r, c.g, c.b, 0.65, 1.1); } }
function folTuft(A, x, y, z, w, hgt, c, a, pic = 2) { for (let j = 0; j < 2; j++) { const q = a + j * 1.57; folCard(A, x, y + hgt * 0.5 - 0.03, z, Math.cos(q) * w, 0, Math.sin(q) * w, 0, hgt * 0.5, 0, pic, x, y - 3, z, c.r, c.g, c.b, 0.6, 1.1); } }
function folGeo(A) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(A.Nn, 3)); g.setAttribute('color', new T.Float32BufferAttribute(A.C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(A.U, 2)); g.setIndex(A.I); g.computeBoundingSphere(); return g; }

/* ---------- knocking them down ---------- */
const folKey = (x, z) => Math.floor(x / FOL.C) * 4096 + Math.floor(z / FOL.C);
function folAdd(e) { FOL.list.push(e); const k = folKey(e.x, e.z); let c = FOL.grid.get(k); if (!c) FOL.grid.set(k, c = []); c.push(e); }
function folNear(x, z, r, f) { const n = Math.ceil(r / FOL.C), cx = Math.floor(x / FOL.C), cz = Math.floor(z / FOL.C); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const c = FOL.grid.get((cx + i) * 4096 + cz + j); if (c) for (const e of c) if (!e.down && Math.hypot(e.x - x, e.z - z) < r + 0.3) f(e); } }
function folFell(e, dx, dz) { /* it goes over the way it was pushed */
  if (e.down || FOL.fall.length > 14) return; const l = Math.hypot(dx, dz) || 1; e.down = true; e.dx = dx / l; e.dz = dz / l; e.t = 0; e.keep = e.seg.map(s => s.g.attributes.position.array.slice(s.a * 3, (s.a + s.n) * 3)); FOL.fall.push(e);
  snd('stomp', _v1.set(e.x, e.y, e.z), 0.35); for (let i = 0; i < (LOW_END ? 5 : 10); i++) FXS.spawn(e.x + rand(-1.5, 1.5), e.y + rand(2, e.h), e.z + rand(-1.5, 1.5), rand(-2, 2) + e.dx * 3, rand(0, 2), rand(-2, 2) + e.dz * 3, rand(1, 2), 0.16, 0.12, 0.2, 0.34, 0.1, 0.2, 0.3, 0.1, 0.95, 0.8, -3);
}
function folPose(e, an) { const c = Math.cos(an), s = Math.sin(an); e.seg.forEach((q, i) => { const P = q.g.attributes.position, A = P.array, K = e.keep[i]; for (let k = 0, o = q.a * 3; k < K.length; k += 3, o += 3) { const x = K[k] - e.x, y = K[k + 1] - e.y, z = K[k + 2] - e.z, u = x * e.dx + z * e.dz, nu = u * c + y * s, ny = (y * c - u * s) * (1 - 0.55 * an / 1.5); A[o] = e.x + x + (nu - u) * e.dx; A[o + 1] = e.y + Math.max(ny, 0.04); A[o + 2] = e.z + z + (nu - u) * e.dz; } P.addUpdateRange(q.a * 3, K.length); P.needsUpdate = true; }); }
function folTick(dt) {
  for (let i = FOL.fall.length - 1; i >= 0; i--) { const e = FOL.fall[i]; e.t = Math.min(1, e.t + dt * 1.9); folPose(e, 1.5 * e.t * e.t); if (e.t >= 1) { FOL.fall.splice(i, 1); fxDust(_v1.set(e.x + e.dx * e.h * 0.6, e.y, e.z + e.dz * e.h * 0.6), 4, 2, 4); } }
  if ((FOL.t -= dt) > 0) return; FOL.t = 0.1;
  for (const v of ENTS) { if (!v.alive || !(v.kind === 'transport' || v.kind === 'tank' || v.kind === 'walker' || v.kind === 'speeder' || v.kind === 'titan')) continue; const first = !v._folP, q = v._folP || (v._folP = v.pos.clone()), dx = v.pos.x - q.x, dz = v.pos.z - q.z; if (!first && dx * dx + dz * dz < 0.02) continue; q.copy(v.pos); /* standing in one when it arrives counts too */
    folNear(v.pos.x + dx, v.pos.z + dz, Math.min(6, (v.wid ? v.wid * 0.5 + 0.6 : v.radius * 0.6) + 0.6), e => { if (Math.abs(v.pos.y - e.y) < 5) { folFell(e, dx + (e.x - v.pos.x) * 0.15, dz + (e.z - v.pos.z) * 0.15); if (v.speed) v.speed *= 0.95; } }); }
}
{ const _ed = explodeDamage; explodeDamage = function (p, r, ...a) { if (r >= 5 && FOL.fall.length < 10) folNear(p.x, p.z, Math.min(r * 0.85, 26), e => { if (Math.abs(p.y - e.y) < r + 4) folFell(e, e.x - p.x, e.z - p.z); }); return _ed(p, r, ...a); };
  const _uw = updateWorld; updateWorld = function (dt) { _uw(dt); folTick(dt); }; }
/* the hillside pines wear the same boughs */
if (TREE_CROWNS) { const A = folAcc(); let s = 5; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; folPine(A, 0, 2.6, 0, 2.7, 8.2, { r: 1, g: 1, b: 1 }, R); const g = folGeo(A); g.deleteAttribute('color'); TREE_CROWNS.geometry.dispose(); TREE_CROWNS.geometry = g; Object.assign(TREE_CROWNS.material, { map: FOL.tex, alphaTest: 0.36, side: T.DoubleSide }); TREE_CROWNS.material.needsUpdate = true; }
/* and the fields: standing stalks, not little tents */
{ const A = folAcc(), w = { r: 1, g: 1, b: 1 }; [[0, 0, 1.35, 1.35], [0.95, 0.5, 1.2, 1.2], [-0.7, 0.85, 1.25, 1.25], [0.25, -0.95, 1.15, 1.1]].forEach((p, i) => folTuft(A, p[0], 0, p[1], p[2] * 0.62, p[3], w, i * 0.7, 3)); const g = folGeo(A); g.deleteAttribute('color'); for (const b of AGRI.belts) b.m.geometry = g; Object.assign(CROP_M, { map: FOL.tex, alphaTest: 0.36, flatShading: false }); CROP_M.needsUpdate = true; }
