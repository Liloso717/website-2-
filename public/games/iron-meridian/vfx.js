'use strict';
/* ===================== IRON MERIDIAN · vfx: what the powers look like, and how things come apart =====================
   · LIGHTNING   · vfxBolt: a real fork, broken at every scale, with branches, re-striking while it lasts
   · FUNNELS     · vfxFunnel / vfxWall / vfxDeck: turning cloud with body, for the tornado and the hurricane
   · ORBIT       · vfxOrbit: what a storm has picked up, going round in it
   · BLASTS      · vfxDome (the pressure wave), vfxMushroom (the comet's cloud), vfxHot (glowing ground)
   · SCAR MARKS  · burnMark: soot, a torn black heart and embers on whatever surface was hit (drawn in remaster.js)
   · COLLAPSE    · towers blow out floor by floor, lean, drop slabs of their own face and leave a heap of broken floors
   Pools of fixed size throughout: nothing here allocates while you play. */
const VFX = { low: typeof LOW_END !== 'undefined' && LOW_END, t: { value: 0 }, bolts: [], domes: [], jobs: [], orb: null, burnI: 0 };
const VFX_NOISE = `float vh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
FXA.mat.uniforms.maxPx.value = FXS.mat.uniforms.maxPx.value = VFX.low ? 360 : 440;

/* ---------- lightning ---------- */
{
  const SEG = 84, corner = [[-1, 0], [1, 0], [1, 1], [-1, 1]];
  const mk = () => {
    const g = new T.BufferGeometry(), a = new Float32Array(SEG * 12), b = new Float32Array(SEG * 12), e = new Float32Array(SEG * 12), ix = [];
    for (let i = 0; i < SEG; i++) { for (let k = 0; k < 4; k++) { e[(i * 4 + k) * 3] = corner[k][0]; e[(i * 4 + k) * 3 + 1] = corner[k][1]; } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    g.setAttribute('position', new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('b', new T.BufferAttribute(b, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('e', new T.BufferAttribute(e, 3).setUsage(T.DynamicDrawUsage)); g.setIndex(ix);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { w: { value: 1 }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
      vertexShader: `attribute vec3 b,e; uniform float w; varying float vS,vA; void main(){ vec3 A=(modelViewMatrix*vec4(position,1.)).xyz,B=(modelViewMatrix*vec4(b,1.)).xyz; vec3 d=normalize(B-A+vec3(1e-5)), p=mix(A,B,e.y); float hw=max(w*e.z,-p.z*.0035); vec3 n=normalize(cross(d,normalize(p))); p+=d*(e.y*2.-1.)*hw*.3+n*e.x*hw; vS=e.x; vA=e.z; gl_Position=projectionMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float k; varying float vS,vA; void main(){ float v=min(abs(vS),1.); vec3 c=vec3(5.,6.,8.)*smoothstep(.2,.02,v)+vec3(.5,.95,2.4)*pow(1.-v,2.6)*.9; gl_FragColor=vec4(c*k*mix(.35,1.,vA),1.); }` }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 10; scene.add(m); return { m, a: new V3(), b: new V3(), t: 0, life: 1, br: 0, re: 0, w: 1 };
  };
  for (let i = 0; i < 6; i++) VFX.bolts.push(mk());
  const X = new Float32Array(33 * 3);
  const path = (ax, ay, az, bx, by, bz, lv, j) => { /* halve it again and again, throwing each midpoint a little less far than the last */
    const n = 1 << lv; X[0] = ax; X[1] = ay; X[2] = az; X[n * 3] = bx; X[n * 3 + 1] = by; X[n * 3 + 2] = bz; let d = Math.hypot(bx - ax, by - ay, bz - az) * j;
    for (let s = n; s > 1; s >>= 1, d *= 0.54) for (let i = 0; i < n; i += s) { const p = i * 3, q = (i + s) * 3, m = (i + s / 2) * 3; X[m] = (X[p] + X[q]) / 2 + rand(-d, d); X[m + 1] = (X[p + 1] + X[q + 1]) / 2 + rand(-d, d) * 0.35; X[m + 2] = (X[p + 2] + X[q + 2]) / 2 + rand(-d, d); } return n; };
  VFX.strike = B => {
    const g = B.m.geometry, P = g.attributes.position.array, Q = g.attributes.b.array, E = g.attributes.e.array; let o = 0;
    const put = (n, w0, w1) => { for (let i = 0; i < n && o < SEG; i++, o++) for (let k = 0; k < 4; k++) { const v = (o * 4 + k) * 3; for (let c = 0; c < 3; c++) { P[v + c] = X[i * 3 + c]; Q[v + c] = X[i * 3 + 3 + c]; } E[v + 2] = lerp(w0, w1, i / n); } };
    path(B.a.x, B.a.y, B.a.z, B.b.x, B.b.y, B.b.z, 5, 0.085); const main = X.slice(0, 99); put(31, 1, 1);
    { const x = main[93], y = main[94], z = main[95], n = path(x, y, z, B.b.x, B.b.y, B.b.z, 4, 0.13); put(n, 1, 1); } /* the last stretch is the one you stand next to: break it finer */
    const L = B.a.distanceTo(B.b), dx = (B.b.x - B.a.x) / L, dy = (B.b.y - B.a.y) / L, dz = (B.b.z - B.a.z) / L;
    for (let q = 0; q < B.br; q++) { const s = q === 0 ? 30 : 6 + (Math.random() * 24 | 0), l = L * (q === 0 ? rand(0.03, 0.06) : rand(0.08, 0.2)); const x = main[s * 3], y = main[s * 3 + 1], z = main[s * 3 + 2]; const n = path(x, y, z, x + (dx * 0.8 + rand(-0.9, 0.9)) * l, y + (dy * 0.8 + rand(-0.3, 0.3)) * l, z + (dz * 0.8 + rand(-0.9, 0.9)) * l, 3, 0.12); put(n, 0.5, 0.06); }
    g.setDrawRange(0, o * 6); for (const k of ['position', 'b', 'e']) g.attributes[k].needsUpdate = true;
  };
}
function vfxBolt(a, b, w = 2, life = 0.4, branches = 3) {
  const B = VFX.bolts.find(q => !q.m.visible) || VFX.bolts.reduce((x, y) => x.t / x.life > y.t / y.life ? x : y); if (a.distanceToSquared(b) < 0.01) return;
  B.a.copy(a); B.b.copy(b); B.t = 0; B.life = life; B.br = VFX.low ? Math.ceil(branches * 0.7) : branches; B.re = 0.05; B.w = w; B.m.material.uniforms.w.value = w * 0.5; B.m.material.uniforms.k.value = 1.2; B.m.visible = true; VFX.strike(B);
}
/* the old straight beam was also every other bolt of weather lightning in the game: the thin blue ones fork now */
{ const _b = beam; beam = function (a, b, w, life, color) { if (color === 0x9fd0ff || color === 0xbfd8ff || color === 0xcfe0ff) { vfxBolt(a, b, w * 3 + 1, Math.max(life, 0.3), 3); return BEAMS[0]; } return _b(a, b, w, life, color); }; }

/* ---------- turning cloud ---------- */
function vfxCloudMat(color, kind) {
  const col = { value: color || new T.Color(0.5, 0.55, 0.66) }, op = { value: 0.3 };
  const m = new T.ShaderMaterial({ uniforms: { col, op, t: VFX.t, sunW: { value: SUN_DIR }, night: skyU.night, fogColor: { value: FOG }, fogD: FXS.mat.uniforms.fogD }, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, defines: { KIND: kind },
    vertexShader: `uniform float t; varying vec3 vP,vN,vW; varying float vY,vF,vK; void main(){ vec3 p=position; float y=clamp(uv.y,0.,1.); vK=length(modelMatrix[0].xyz);
      #if KIND == 0
      float b=y*y; p.x+=(sin(t*.9+y*3.4)*5.+sin(t*2.1+y*7.)*1.6)*b; p.z+=(cos(t*.7+y*2.9)*5.+cos(t*1.7+y*6.)*1.6)*b; /* the rope sways, held at the ground */
      #endif
      vP=position; vY=y; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vF=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 col,sunW,fogColor; uniform float op,t,night,fogD; varying vec3 vP,vN,vW; varying float vY,vF,vK; ${VFX_NOISE}
      void main(){ float an=atan(vP.z,vP.x), rr=length(vP.xz), a, n;
      #if KIND == 2
        float R=rr/78., sw=an-log(R+.06)*2.6; vec2 u=vec2(cos(sw),sin(sw)); n=vn(vec3(u*2.4,R*5.-t*.12))*.6+vn(vec3(u*6.,R*13.+t*.1))*.4; float arm=.5+.5*cos(sw*3.);
        a=smoothstep(.26,.66,n*.75+arm*.32)*smoothstep(.05,.14,R)*smoothstep(1.,.62,R); a=max(a,smoothstep(.24,.1,abs(R-.17))*n*1.3*step(.05,R));
      #else
        float sp=t*(KIND==0?4.6:1.15)/max(vK,.5)+vY*(KIND==0?7.:3.4), F=KIND==0?1.9:4.2; vec3 q=vec3(cos(an+sp)*F,vY*(KIND==0?5.:4.)-t*.5,sin(an+sp)*F);
        n=vn(q)*.55+vn(q*vec3(2.3,3.4,2.3)+7.)*.3+vn(q*vec3(5.,8.,5.)+3.)*.15; a=smoothstep(KIND==0?.16:.2,KIND==0?.5:.62,n);
        a*=KIND==0?smoothstep(1.,.8,vY):smoothstep(0.,.1,vY)*smoothstep(1.,.75,vY);
      #endif
      vec3 N=normalize(vN), V=normalize(cameraPosition-vW); float lit=clamp(dot(N*sign(dot(N,V)),sunW)*.5+.55,0.,1.);
      vec3 c=col*(.32+.95*lit)*(.45+n*1.05)*mix(1.,.4,night); float f=1.-exp(-fogD*fogD*vF*vF); a*=clamp(op*(KIND==0?3.2:2.5),0.,1.)*smoothstep(1.,9.,vF);
      if(a<.004) discard; gl_FragColor=vec4(mix(c,fogColor,f),a); }` });
  m.color = col.value; Object.defineProperty(m, 'opacity', { get: () => op.value, set: v => { op.value = v; } }); return m;
}
const VFX_FUNNEL = (() => { const p = []; for (let i = 0; i <= 26; i++) { const y = i / 26; p.push(new T.Vector2(1.7 + 12.5 * Math.pow(y, 2.1) + 2.2 * Math.exp(-y * 16), y * 52 - 26)); } return new T.LatheGeometry(p, 30); })();
const VFX_WALL = (() => { const p = []; for (let i = 0; i <= 14; i++) { const y = i / 14; p.push(new T.Vector2(30 + 17 * y * y + 3 * Math.exp(-y * 9), y * 74)); } return new T.LatheGeometry(p, 48); })();
/* lathe puts v along the profile only on uv.y: that is the height the shader reads */
function vfxFunnel(color, mat) {
  const M = mat || vfxCloudMat(color ? color.clone() : null, 0), m = new T.Mesh(VFX_FUNNEL, M); m.frustumCulled = false; m.renderOrder = 6; m.castShadow = false;
  for (const s of VFX.low ? [0.6] : [0.55, 1.35]) { const c = new T.Mesh(VFX_FUNNEL, M); c.scale.set(s, 1, s); c.frustumCulled = false; c.renderOrder = s < 1 ? 5 : 7; m.add(c); } return m;
}
function vfxWall() { const m = new T.Mesh(VFX_WALL, vfxCloudMat(null, 1)); m.frustumCulled = false; m.renderOrder = 6; return m; }
function vfxDeck() { const g = new T.RingGeometry(4, 78, 56, 7).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)) / 78; p.setY(i, 9 * (1 - r) * (1 - r) - 5 * r); } g.computeVertexNormals(); const m = new T.Mesh(g, vfxCloudMat(new T.Color(0.5, 0.52, 0.58), 2)); m.frustumCulled = false; m.renderOrder = 7; return m; }

/* ---------- what the storm carries ---------- */
{
  const N = VFX.low ? 44 : 80, im = new T.InstancedMesh(DEB2.im.geometry, std(0xffffff, 0.9, 0.08, { flatShading: true, map: grainTex }), N); im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.count = 0; im.frustumCulled = false; im.castShadow = !VFX.low; scene.add(im);
  const S = Array.from({ length: N }, (_, i) => { const c = pick([[0.36, 0.28, 0.2], [0.55, 0.53, 0.5], [0.42, 0.32, 0.2], [0.24, 0.25, 0.27], [0.3, 0.34, 0.2]]); im.instanceColor.setXYZ(i, ...c); const pl = Math.random() < 0.4; return { a: rand(0, 6.28), h: Math.random(), r: rand(0.75, 1.5), v: rand(0.7, 1.3), s: rand(0.18, 0.75), sx: pl ? 2.4 : 1, sy: pl ? 0.18 : 0.8, u: rand(0, 6), w: rand(2, 7) }; });
  VFX.orb = { im, S, N, own: null };
}
function vfxOrbit(W, p, R, H0, k, amt) {
  const O = VFX.orb; if (O.own && O.own !== W) return; O.own = W; const n = Math.round(O.N * amt * clamp(k * 1.5, 0, 1)); O.im.count = n;
  for (let i = 0; i < n; i++) { const q = O.S[i], h = (q.h + TIME * 0.09 * q.v) % 1, r = (R * 0.45 + R * 1.35 * h * h) * q.r + 1.5, a = q.a + TIME * (4.4 * q.v) / (0.55 + r / 11), f = Math.min(1, h * 9, (1 - h) * 6) * k;
    _de.set(TIME * q.w + q.u, a, TIME * q.w * 0.6); _dq.setFromEuler(_de); _dm.compose(_dp.set(p.x + Math.cos(a) * r, p.y + 0.6 + h * H0, p.z + Math.sin(a) * r), _dq, _ds.set(q.s * q.sx * f, q.s * q.sy * f, q.s * f)); O.im.setMatrixAt(i, _dm); }
  O.im.instanceMatrix.needsUpdate = true;
}
function vfxOrbitEnd(W) { const O = VFX.orb; if (O.own !== W) return; O.own = null; const n = O.im.count; O.im.count = 0; for (let i = 0; i < n; i += 3) { O.im.getMatrixAt(i, _dm); _dp.setFromMatrixPosition(_dm); debrisBurst(_dp, 1, 9, 0.7, pick(['dirt', 'wood', 'concrete']), { up: -0.3 }); } } /* it lets go of everything */

/* ---------- the pressure wave, glowing ground, burn marks ---------- */
{
  const g = new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { c: { value: new T.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
    vertexShader: 'varying vec3 vN,vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(position); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 vN,vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(c*(pow(f,5.)*.9+pow(f,18.)*1.2)*k,1.); }' })); m.visible = false; m.frustumCulled = false; m.renderOrder = 9; m.userData = { t: 0, life: 1, r: 1 }; scene.add(m); VFX.domes.push(m); }
  const tx = canvasTex(64, 64, (g2, w, h) => { const id = g2.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / 32 - 1, v = y / 32 - 1, r = Math.hypot(u, v), n = vnoise(x * 0.16 + 3, y * 0.16) * 0.6 + vnoise(x * 0.4, y * 0.4 + 8) * 0.4, k = clamp((1 - r) * 1.7, 0, 1) * smooth(0.25, 0.7, n + (1 - r) * 0.35), i = (y * w + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = k * 255; id.data[i + 3] = 255; } g2.putImageData(id, 0, 0); });
  const N = VFX.low ? 28 : 48, im = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tx, transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), N);
  im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.frustumCulled = false; im.renderOrder = 2; im.visible = false; for (let i = 0; i < N; i++) im.setMatrixAt(i, _dm.makeScale(0, 0, 0)); scene.add(im);
  VFX.hot = { im, N, i: 0, t: new Float32Array(N), life: new Float32Array(N).fill(1), live: 0 };
}
function vfxDome(p, r, life = 0.5, color = 0xffc890) { const m = VFX.domes.find(q => !q.visible) || VFX.domes[0]; m.position.copy(p); m.material.uniforms.c.value.setHex(color); m.userData.t = 0; m.userData.life = life; m.userData.r = r; m.scale.setScalar(0.1); m.visible = true; }
function vfxHot(p, r, life = 3) { /* rock and tarmac left glowing */
  if (p.y - groundY(p.x, p.z) > 1.5 || H(p.x, p.z) < 0.2) return; const O = VFX.hot, i = O.i; O.i = (i + 1) % O.N; _v3.set(H(p.x - 1, p.z) - H(p.x + 1, p.z), 2, H(p.x, p.z - 1) - H(p.x, p.z + 1)).normalize();
  _dq.setFromUnitVectors(UP, _v3); _dm.compose(_dp.set(p.x, groundY(p.x, p.z) + 0.16, p.z), _dq, _ds.set(r, 1, r)); O.im.setMatrixAt(i, _dm); O.im.instanceMatrix.needsUpdate = true; O.t[i] = O.life[i] = life; O.im.visible = true;
}
function burnMark(p, r, heat = 2) { /* near an old mark it grows that one; otherwise it takes the slot you would miss least */
  const S = SCAR.S, c = camera.position; if (p.distanceToSquared(c) > 160000) return; let best = 0, bs = -1;
  for (let i = 0; i < S.length; i++) { const b = S[i], d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z); if (b.w > 0 && d < Math.max(b.w, r) * 0.6) { b.w = Math.min(Math.max(b.w * 1.04, r), Math.max(b.w, 14)); SCAR.H[i] = Math.max(SCAR.H[i], Math.min(1, heat / 3)); return; }
    const sc = b.w <= 0 ? 1e9 : Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) / (4 + b.w); if (sc > bs) { bs = sc; best = i; } }
  S[best].set(p.x, p.y, p.z, r); SCAR.H[best] = Math.min(1, heat / 3);
}
/* ---------- the comet's cloud: a stem that climbs and a cap that rolls out from it ---------- */
function vfxMushroom(p, k) { VFX.jobs.push({ t: 0, dur: 3.4, p: p.clone(), k }); }
function vfxJob(J, dt) {
  const p = J.p, k = J.k, h = 88 * k * (1 - Math.exp(-J.t * 0.85)), hot = J.t < 1.5, n = nfx(J.t < 0.5 ? 9 : hot ? 5 : 3);
  const c0 = hot ? [4.6, 1.6, 0.34] : [0.12, 0.105, 0.09];
  for (let i = 0; i < n; i++) { /* the cap: thrown out, over and back under */
    const a = Math.random() * 6.283, r = (6 + 15 * Math.min(1, J.t)) * k * rand(0.3, 1); FXS.spawn(p.x + Math.cos(a) * r, p.y + h + rand(-3, 6) * k, p.z + Math.sin(a) * r, Math.cos(a) * rand(6, 13) * k, rand(4, 13) * k, Math.sin(a) * rand(6, 13) * k, rand(3.4, 6), 12 * k, 32 * k, c0[0], c0[1], c0[2], 0.2, 0.175, 0.15, 0.92, 0.7, -0.6); }
  for (let i = 0; i < nfx(4); i++) { const a = Math.random() * 6.283, y = Math.random(); FXS.spawn(p.x + Math.cos(a) * 5 * k, p.y + h * y * 0.9, p.z + Math.sin(a) * 5 * k, Math.cos(a) * 2, rand(9, 18) * k, Math.sin(a) * 2, rand(2.4, 4.4), 7 * k, 15 * k, hot && y > 0.4 ? 3.8 : 0.15, hot && y > 0.4 ? 1.35 : 0.125, hot && y > 0.4 ? 0.28 : 0.1, 0.22, 0.19, 0.16, 0.9, 0.5, 0.5); }
}
/* every blast: a wave you can see, ground that stays hot, soot on the wall beside it */
{ const _fe = fxExplosion; fxExplosion = function (p, scale = 1, opts) {
  _fe(p, scale, opts); if (scale < 0.75 || camera.position.distanceToSquared(p) > 160000) return; const g = p.y - groundY(p.x, p.z);
  if (scale >= 2) vfxDome(p, scale * 7, 0.28 + scale * 0.05, 0xffd2a0);
  if (g < 3 + scale) vfxHot(p, scale * 1.5, 2.5 + scale);
  for (const b of bldNear(p.x, p.z, scale * 2.5 + 1, _vfB)) if (b.alive && p.y < b.top + 2 && p.y > b.gy - 2) { const x = clamp(p.x, b.x0, b.x1), z = clamp(p.z, b.z0, b.z1); if (Math.hypot(x - p.x, z - p.z) < scale * 2.5 + 1) { const ix = p.x >= b.x1 - 0.5 ? -1.4 : p.x <= b.x0 + 0.5 ? 1.4 : 0, iz = p.z >= b.z1 - 0.5 ? -1.4 : p.z <= b.z0 + 0.5 ? 1.4 : 0; /* windows sit back from the slab edge: reach in to them */ burnMark(_vfP.set(x + ix, Math.max(p.y, b.gy + 1), z + iz), 2.6 + scale * 2.2, 2 + scale); break; } }
}; }
const _vfB = [], _vfP = new V3();

/* ---------- slabs: the big flat pieces of a tower's own face ---------- */
{
  const N = VFX.low ? 44 : 84, geo = new T.BoxGeometry(1, 1, 0.12, 4, 3, 1), p = geo.attributes.position; /* torn along the edges */
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); if (Math.abs(x) > 0.49) p.setX(i, x * (0.72 + vnoise(y * 5 + 3, x * 3) * 0.6)); if (Math.abs(y) > 0.49) p.setY(i, y * (0.72 + vnoise(x * 5 + 8, y * 3) * 0.6)); } geo.computeVertexNormals();
  const im = new T.InstancedMesh(geo, std(0x9aa0a6, 0.75, 0.15, { map: facadeTex }), N); im.count = 0; im.frustumCulled = false; im.castShadow = !VFX.low; scene.add(im);
  VFX.slab = { im, N, i: 0, P: Array.from({ length: N }, () => ({ on: false, p: new V3(), v: new V3(), r: new T.Euler(), w: new V3(), s: new V3(), t: 0, rest: 0 })) };
}
function vfxSlab(x, y, z, vx, vy, vz, w, h) { const O = VFX.slab, q = O.P[O.i]; O.i = (O.i + 1) % O.N; q.on = true; q.p.set(x, y, z); q.v.set(vx, vy, vz); q.r.set(0, Math.atan2(vx, vz), 0); q.w.set(rand(-2.4, 2.4), rand(-1, 1), rand(-2, 2)); q.s.set(w, h, Math.max(w, h)); q.t = q.rest = 0; }
function vfxSlabs(dt) {
  const O = VFX.slab; let top = 0;
  for (let i = 0; i < O.N; i++) { const q = O.P[i]; if (!q.on) { if (O.im.count > i) O.im.setMatrixAt(i, _dm.makeScale(0, 0, 0)); continue; } top = i + 1; q.t += dt; let f = 1;
    if (q.rest) { q.rest += dt; f = 1 - Math.max(0, q.rest - (VFX.low ? 6 : 12)) / 1.2; if (f <= 0) { q.on = false; O.im.setMatrixAt(i, _dm.makeScale(0, 0, 0)); continue; } }
    else { q.v.y -= 19 * dt; q.p.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt; const g = groundY(q.p.x, q.p.z);
      if (q.p.y < g + 0.4) { if (q.v.y < -9 && q.s.x > 2) { fxDust(_vfP.set(q.p.x, g, q.p.z), VFX.low ? 2 : 4, q.s.x * 0.9, 6); debrisBurst(_vfP, 2, 8, 0.6, 'concrete'); }
        if (q.v.y < -14 && !q.b) { q.b = 1; q.v.set(q.v.x * 0.45, -q.v.y * 0.2, q.v.z * 0.45); q.p.y = g + 0.45; } else { q.b = 0; q.rest = 0.001; q.p.y = g + 0.25; q.r.x = Math.PI / 2 + rand(-0.22, 0.22); q.r.y = 0; } } }
    _dq.setFromEuler(q.r); O.im.setMatrixAt(i, _dm.compose(q.p, _dq, _ds.set(q.s.x * f, q.s.y * f, q.s.z * f))); }
  if (top || O.im.count) { O.im.count = top; O.im.instanceMatrix.needsUpdate = true; }
}
/* ---------- a tower coming down ---------- */
const VFX_HEAP = [0, 1].map(() => { /* a mound of broken floors and beams, one unit wide: it takes the place of the smooth lump */
  const L = [xf(new T.CylinderGeometry(0.35, 1, 0.75, 9), [0, -0.1, 0])];
  for (let i = 0; i < 44; i++) { const r = Math.sqrt(Math.random()) * 1.02, a = Math.random() * 6.283, y = (1 - r * r) * 0.72 + rand(-0.1, 0.12), beamy = i % 5 === 0; L.push(xf(new T.BoxGeometry(beamy ? 0.07 : rand(0.24, 0.5), beamy ? 0.12 : rand(0.07, 0.16), beamy ? rand(0.6, 1) : rand(0.2, 0.44)), [Math.cos(a) * r, y, Math.sin(a) * r], [rand(-0.65, 0.65), rand(0, 6.28), rand(-0.65, 0.65)])); }
  return mergeGeos(L); });
rubbleMat.color.setHex(0x6e6963); rubbleMat.flatShading = true; rubbleMat.defines = Object.assign(rubbleMat.defines || {}, { SURF: 2 }); rubbleMat.needsUpdate = true;
{
  const BP = Building.prototype, _c = BP.collapse, _u = BP.update, _r = BP.toRubble, near = b => { const c = camera.position; return (b.x - c.x) ** 2 + (b.z - c.z) ** 2 < 250000; };
  const face = (b, y, out, w, h) => { const s = Math.random() * 4 | 0, u = rand(-0.42, 0.42), nx = s === 0 ? 1 : s === 1 ? -1 : 0, nz = s === 2 ? 1 : s === 3 ? -1 : 0; vfxSlab(b.x + (nx ? nx * b.w * 0.52 : u * b.w), y, b.z + (nz ? nz * b.d * 0.52 : u * b.d), nx * out + rand(-2, 2), rand(-1, 5), nz * out + rand(-2, 2), w, h); };
  BP.collapse = function (src) { const r = _c.call(this, src);
    for (const e of EMIT) if (!e.follow && e.p.y > this.gy + 6 && e.p.x > this.x0 - 2 && e.p.x < this.x1 + 2 && e.p.z > this.z0 - 2 && e.p.z < this.z1 + 2) e.life = Math.min(e.life, e.t + 0.8); /* the fire on its face goes with it, not on burning in the air */
    if (!this.cover && near(this)) { this.sq = 0; const n = clamp(Math.round(this.h / 5), 5, VFX.low ? 12 : 24), s = clamp(this.w * 0.24, 1.6, 6); for (let i = 0; i < n; i++) face(this, this.gy + this.h * rand(0.15, 0.95), rand(4, 13), s * rand(0.6, 1.2), s * rand(0.5, 0.9)); } return r; };
  BP.update = function (dt) {
    const r = _u.call(this, dt); if (this.alive || !(this.fallT > 0) || this.cover || this.mode !== 'sink' || this.rubble) return r;
    const dur = 5 + this.h / 40, t = Math.min(1, this.fallT / dur), hold = Math.min(1, this.fallT / 0.9), e = t * t * (0.55 + 0.45 * t);
    /* first the charge of it running down the floors, a shudder, then it goes: straight down at first and then leaning */
    const sh = (1 - t) * 0.12 * hold; this.mesh.position.set(this.x + rand(-sh, sh) + this.fallDir.x * this.w * 0.22 * e, this.gy - this.h * 0.96 * e, this.z + rand(-sh, sh) + this.fallDir.z * this.d * 0.22 * e);
    this.mesh.rotation.x = this.fallDir.z * 0.24 * t * t; this.mesh.rotation.z = -this.fallDir.x * 0.24 * t * t;
    if (!near(this)) return r; const m = this.mesh.position.y, W = this.w, big = clamp(W / 9, 0.7, 3);
    for (; this.sq < 7 && this.fallT > this.sq * 0.13; this.sq++) { const y = this.gy + this.h * (0.92 - this.sq * 0.12); if (y > this.gy + 1) for (const sx of [-1, 1]) { const ax = this.sq % 2, p = _vfP.set(this.x + (ax ? sx * W * 0.5 : rand(-0.3, 0.3) * W), y, this.z + (ax ? rand(-0.3, 0.3) * this.d : sx * this.d * 0.5)); /* the squibs */
      for (let i = 0; i < nfx(4); i++) FXS.spawn(p.x, p.y, p.z, (ax ? sx * rand(8, 20) : rand(-3, 3)), rand(-1, 3), (ax ? rand(-3, 3) : sx * rand(8, 20)), rand(1.1, 2.4), 1.6 * big, 6 * big, i ? 0.5 : 5, i ? 0.47 : 2.3, i ? 0.43 : 0.6, 0.55, 0.52, 0.48, 0.85, 1.5, -1.5); } }
    if (t > 0.08) { /* the dust it stands in: rolling out along the street and boiling up the walls */
      for (let i = 0; i < nfx(5); i++) { const a = Math.random() * 6.283, v = rand(9, 19) * (0.5 + t), R = W * 0.55; FXS.spawn(this.x + Math.cos(a) * R, this.gy + 1 + rand(0, 3), this.z + Math.sin(a) * R, Math.cos(a) * v, rand(0.4, 3), Math.sin(a) * v, rand(3.4, 6.5), 4 * big, 13 * big, 0.5, 0.46, 0.4, 0.56, 0.52, 0.47, 0.9, 0.75, 0.25); }
      for (let i = 0; i < nfx(2); i++) FXS.spawn(this.x + rand(-W, W) * 0.55, this.gy + rand(1, 5), this.z + rand(-this.d, this.d) * 0.55, rand(-3, 3), rand(6, 15), rand(-3, 3), rand(3, 5.5), 5 * big, 14 * big, 0.44, 0.41, 0.37, 0.54, 0.51, 0.47, 0.88, 0.7, 0.1);
      if (Math.random() < dt * (VFX.low ? 4 : 8)) { const y = rand(this.gy + 3, Math.max(this.gy + 5, m + this.h)), s = clamp(W * 0.2, 1.4, 5); face(this, y, rand(2, 9), s * rand(0.6, 1.2), s * rand(0.5, 0.9)); }
    } return r; };
  BP.toRubble = function () { const had = this.rubble; const r = _r.call(this); if (!had && this.rubble && !this.cover) { this.rubble.geometry = VFX_HEAP[Math.random() * 2 | 0]; this.rubble.scale.y = clamp(this.h * 0.11, 2.5, 9); this.rubble.position.y = this.gy + 0.8;
    if (near(this)) { const big = clamp(this.w / 9, 0.7, 3); burnMark(_vfP.set(this.x, this.gy + 1, this.z), this.w * 0.95, 2); for (let i = 0; i < nfx(26); i++) { const a = i / nfx(26) * 6.283, v = rand(12, 24); FXS.spawn(this.x + Math.cos(a) * this.w * 0.5, this.gy + 1.5, this.z + Math.sin(a) * this.d * 0.5, Math.cos(a) * v, rand(1, 5), Math.sin(a) * v, rand(4, 8), 4 * big, 16 * big, 0.5, 0.46, 0.41, 0.56, 0.53, 0.48, 0.9, 0.7, 0.2); } } } return r; };
}
/* ---------- the clock ---------- */
{ const _uf = updateFX; updateFX = function (dt) {
  _uf(dt); VFX.t.value += dt;
  for (const B of VFX.bolts) { if (!B.m.visible) continue; B.t += dt; const k = B.t / B.life; if (k >= 1) { B.m.visible = false; continue; } if ((B.re -= dt) <= 0) { B.re = rand(0.04, 0.09); if (k < 0.7) VFX.strike(B); } B.m.material.uniforms.k.value = (1 - k * k) * (Math.random() < 0.25 ? 0.35 : 1.15); }
  for (const m of VFX.domes) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / u.life; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(u.r * (1 - (1 - k) ** 3)); m.material.uniforms.k.value = (1 - k) * (1 - k); }
  for (let i = VFX.jobs.length - 1; i >= 0; i--) { const J = VFX.jobs[i]; J.t += dt; if (J.t > J.dur) VFX.jobs.splice(i, 1); else vfxJob(J, dt); }
  const O = VFX.hot; if (O.im.visible) { let live = 0; for (let i = 0; i < O.N; i++) { if (O.t[i] <= 0) continue; O.t[i] -= dt; live++; const k = Math.max(0, O.t[i] / O.life[i]), h = k * k; O.im.instanceColor.setXYZ(i, 3.4 * h + 0.5 * k, 1.1 * h * k, 0.22 * h * h); } O.im.instanceColor.needsUpdate = true; if (!live) O.im.visible = false; }
  for (let i = 0; i < 10; i++) if (SCAR.H[i] > 0) SCAR.H[i] = Math.max(0, SCAR.H[i] - dt * 0.09);
  vfxSlabs(dt);
}; }
