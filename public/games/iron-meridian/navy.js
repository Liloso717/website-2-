'use strict';
/* ===================== IRON MERIDIAN · detailed destroyers ===================== */
function textTex(w, h, draw) { const t = canvasTex(w, h, draw); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t; }
const foamTex = canvasTex(128, 128, (g, w, h) => { const id = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = vnoise(x * 0.12, y * 0.12) * 0.6 + vnoise(x * 0.4, y * 0.4) * 0.3 + Math.random() * 0.1; const k = (y * w + x) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255; id.data[k + 3] = clamp((n - 0.35) * 2.2, 0, 1) * 255; } g.putImageData(id, 0, 0); });
foamTex.colorSpace = T.NoColorSpace;
const helideckTex = textTex(256, 256, (g) => { g.fillStyle = '#3a3c3e'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e8e2c8'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 96, 0, 7); g.stroke(); g.fillStyle = '#e8e2c8'; g.font = '700 120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', 128, 134); g.strokeStyle = '#d8b030'; g.lineWidth = 4; g.strokeRect(10, 10, 236, 236); });
const deckTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3d4044'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = 'rgba(220,200,90,.6)'; g.fillRect(w / 2 - 2, 0, 4, h); });
function hullNumberTex(text) { return textTex(256, 96, (g) => { g.clearRect(0, 0, 256, 96); g.fillStyle = '#e8e6df'; g.font = '800 64px "Saira Extra Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 52); }); }
function flagTex(team) { return textTex(128, 80, (g) => { g.fillStyle = team === 1 ? '#b04a08' : '#3a1478'; g.fillRect(0, 0, 128, 80); g.fillStyle = team === 1 ? '#ffb066' : '#c39bff'; if (team === 1) { g.beginPath(); g.arc(64, 40, 22, 0, 7); g.fill(); g.fillStyle = '#b04a08'; g.beginPath(); g.arc(70, 40, 18, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(64, 10); g.lineTo(90, 66); g.lineTo(38, 66); g.closePath(); g.fill(); } g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 0, 128, 6); }); }
const FLAGS = [];
function makeFlag(team, w = 3.2, h = 2) {
  const g = new T.PlaneGeometry(w, h, 10, 5).translate(w / 2, -h / 2, 0); const base = g.attributes.position.array.slice();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: flagTex(team), side: T.DoubleSide, roughness: 0.85 })); m.castShadow = true; FLAGS.push({ m, base, w, ph: Math.random() * 6 }); return m;
}
let FLAG_F = 0;
function updateFlags(dt) {
  /* phones: only flags within ~220 m wave, half of them each frame, and the lighting is not recomputed (on a flag that
     size it is invisible, and it was four full normal rebuilds a frame) */
  const low = typeof LOW_END !== 'undefined' && LOW_END, R2 = low ? 48400 : 250000; FLAG_F++;
  for (let fi = 0; fi < FLAGS.length; fi++) {
    const f = FLAGS[fi];
    if (low && ((fi + FLAG_F) & 1)) continue;
    if (!f.m.parent || f.m.parent.visible === false) continue; f.m.getWorldPosition(_v1); if (_v1.distanceToSquared(camera.position) > R2) continue;
    const p = f.m.geometry.attributes.position, b = f.base;
    for (let i = 0; i < p.count; i++) { const x = b[i * 3], k = x / f.w; p.setZ(i, Math.sin(TIME * 6 + f.ph - x * 2.2) * 0.35 * k + Math.sin(TIME * 2.3 + b[i * 3 + 1]) * 0.08 * k); }
    p.needsUpdate = true; if (!low) f.m.geometry.computeVertexNormals();
  }
}

function buildNavalModel(team, hullNo) { /* the ship is one modelled destroyer (rigs2.js) with a gun turret cut free, a second one aft, and everything that moves added on top */
  const R = shipParts(), S = R.S, oy = R.oy, r = new T.Group(), M = MAT[team] || MAT[1], skin = R.mats[team] || R.mats[1], dark = (SMAT[team] || SMAT[1]).dark, skins = [], put = (g, p) => { const m = new T.Mesh(g, skin); m.castShadow = m.receiveShadow = true; m.scale.setScalar(S); p.add(m); skins.push(m); return m; };
  put(R.g.h, r).position.y = oy;
  const hd = new T.Mesh(R.pad, R.padM); hd.position.set(0, 0.1 * S + oy + 0.12, -0.41 * S); r.add(hd);
  const numT = hullNumberTex(hullNo); for (const side of [-1, 1]) { const p = new T.Mesh(R.num, new T.MeshBasicMaterial({ map: numT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); p.position.set(side * (0.0935 * S + 0.12), 0.078 * S + oy, -0.2 * S); p.rotation.y = side * Math.PI / 2; r.add(p); }
  const turrets = []; for (const [y, z, ry] of [[0.109, 0.245, 0], [0.157, -0.262, Math.PI]]) { const t = new T.Group(); t.position.set(0, y * S + oy, z * S); t.rotation.y = ry; r.add(t); const base = new T.Mesh(R.base, dark); t.add(base); put(R.g.t, t).position.set(0, -0.109 * S, -0.245 * S); turrets.push(t); }
  const radars = []; for (const [w, y, z] of [[5, 0.349, -0.012], [3.2, 0.243, -0.196]]) { const m = new T.Mesh(rbox(w, w * 0.2, 0.3, 0.12, 1), dark); m.position.set(0, y * S + oy + 0.6, z * S); r.add(m); radars.push(m); }
  const lamp = (x, y, z, c) => { const m = new T.Mesh(R.bulb, c); m.position.set(x * S, y * S + oy, z * S); r.add(m); }; lamp(-0.1, 0.36, -0.005, R.red); lamp(0.1, 0.36, -0.005, R.green); lamp(0, 0.468, -0.033, R.white);
  const f1 = makeFlag(team, 3.4, 2.1); f1.position.set(0.1, 0.45 * S + oy, -0.036 * S); f1.rotation.y = Math.PI / 2; r.add(f1);
  const staff = new T.Mesh(R.staff, dark); staff.position.set(0, 0.1 * S + oy + 2.5, -0.492 * S); r.add(staff); const f2 = makeFlag(team, 2.6, 1.6); f2.position.set(0.1, 0.1 * S + oy + 4.9, -0.492 * S); f2.rotation.y = Math.PI / 2; r.add(f2);
  const crew = [], cm = std(team === 1 ? 0x9a4a14 : 0x3d2470, 0.8, 0), hm = std(team === 1 ? 0xd8dcd8 : 0x3a3a3a, 0.5, 0.3); /* hands on the open decks, bow and stern */
  for (let i = 0; i < 8; i++) { const c = new T.Group(); c.add(new T.Mesh(R.man, cm), new T.Mesh(R.head, hm)); const bow = i < 2, z = bow ? rand(34, 37) : rand(-43, -30), w = bow ? 2.2 : 7, y = (bow ? 0.119 : 0.1) * S + oy; c.position.set(rand(-w, w), y, z); c.userData = { z, a: -w, b: w, s: rand(0.3, 1), ph: Math.random() * 6, dy: y }; r.add(c); crew.push(c); }
  return { obj: r, turrets, radars, crew, skins, funnel: new V3(0, 0.25 * S + oy, -0.125 * S) };
}

/* ---------- foam wake ribbons ---------- */
const wakeMat = new T.ShaderMaterial({
  uniforms: { tex: { value: foamTex }, time: { value: 0 }, fogColor: { value: FOG }, fogD: { value: FOG_D } }, transparent: true, depthWrite: false, fog: false,
  vertexShader: `attribute float aA; varying float vA; varying vec2 vUv; varying float vF; uniform float fogD; void main(){ vA=aA; vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); float d=-mv.z; vF=1.-exp(-fogD*fogD*d*d); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D tex; uniform float time; uniform vec3 fogColor; varying float vA; varying vec2 vUv; varying float vF; void main(){ float f=texture2D(tex,vUv*vec2(1.,.25)+vec2(0.,time*.02)).a; float e=1.-pow(abs(vUv.x*2.-1.)+1e-5,1.5); float a=f*vA*e; gl_FragColor=vec4(mix(vec3(.85,.9,.92),fogColor,vF),a*.85); ${OUT} }`
});
class Wake {
  constructor() { this.N = 70; this.pts = []; const g = new T.BufferGeometry(); this.pos = new Float32Array(this.N * 2 * 3); this.a = new Float32Array(this.N * 2); const uv = new Float32Array(this.N * 2 * 2); const idx = [];
    for (let i = 0; i < this.N; i++) { uv[i * 4] = 0; uv[i * 4 + 1] = i; uv[i * 4 + 2] = 1; uv[i * 4 + 3] = i; if (i < this.N - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('aA', new T.BufferAttribute(this.a, 1)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, wakeMat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh); this.g = g; }
  update(p, yaw, speed, fade) {
    const last = this.pts[0]; if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 3) { this.pts.unshift({ x: p.x, z: p.z, yaw, t: TIME }); if (this.pts.length > this.N) this.pts.pop(); }
    for (let i = 0; i < this.N; i++) { const q = this.pts[Math.min(i, this.pts.length - 1)] || { x: p.x, z: p.z, yaw }; const age = i / this.N; const w = 5 + age * 30; const cx = Math.cos(q.yaw), sx = -Math.sin(q.yaw);
      this.pos.set([q.x - cx * w, 0.12, q.z - sx * w, q.x + cx * w, 0.12, q.z + sx * w], i * 6); const a = (1 - age) * Math.min(1, speed / 5) * fade * (i < this.pts.length ? 1 : 0); this.a[i * 2] = this.a[i * 2 + 1] = a; }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.aA.needsUpdate = true;
  }
  dispose() { scene.remove(this.mesh); }
}
