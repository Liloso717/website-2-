'use strict';
/* ===================== IRON MERIDIAN · weather you can stand in =====================
   The clouds are in core.js, the cells and their curtains in microwx.js, wet ground and settled snow in remaster.js.
   This file is what ties them together:
   · FALL      · rain as streaks, snow as drifting flakes, grit in a dust storm: placed and moved on the graphics chip,
                 so the phone's processor does nothing per drop
   · RINGS     · drops landing round your feet
   · GROUND    · it takes time to get wet and longer to dry; snow settles while it falls and melts after
   · SKY       · it goes dark under a storm, lightning lights the cloud from inside, a rainbow when the sun comes back */
const FALL = (() => {
  const low = typeof LOW_END !== 'undefined' && LOW_END, N = low ? 2400 : 4200, g = new T.InstancedBufferGeometry(), s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
  const u = { cam: { value: camera.position }, off: { value: new V3() }, vel: { value: new V3(3, -34, 0) }, kind: { value: 0 }, op: { value: 0 }, time: { value: 0 }, col: { value: new T.Color(0.7, 0.78, 0.9) }, night: skyU.night };
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false,
    vertexShader: `attribute vec4 seed; uniform vec3 cam,off,vel; uniform float kind,time; varying vec2 vU; varying float vA;
      void main(){ vec3 B=vec3(34.,26.,34.), p=(seed.xyz-.5)*B+off*(.8+seed.w*.4); if(kind>.5&&kind<1.5) p+=vec3(sin(time*1.3+seed.x*40.),0.,cos(time*1.1+seed.y*40.))*1.1; /* flakes wander */
        p=mod(p-cam+B*.5,B)-B*.5; vec3 w=cam+p; vec4 a=viewMatrix*vec4(w,1.); float d=length(p); vU=position.xy;
        if(kind<.5||kind>1.5){ vec3 v=vel*(.8+seed.w*.4); float L=kind<.5?.05:.035; vec4 b=viewMatrix*vec4(w-v*L*position.y,1.); vec3 dir=normalize((viewMatrix*vec4(v,0.)).xyz), n=normalize(cross(dir,normalize(a.xyz))); a=b; a.xyz+=n*position.x*max(kind<.5?.012:.016,d*.0021); }
        else a.xy+=(position.xy-vec2(0.,.5))*vec2(1.,2.)*(.034+.045*seed.w);
        vA=smoothstep(.6,2.,d)*(1.-smoothstep(12.,17.,d)); gl_Position=projectionMatrix*a; }`,
    fragmentShader: `uniform vec3 col; uniform float op,kind,night; varying vec2 vU; varying float vA; void main(){ float a; if(kind>.5&&kind<1.5){ vec2 q=vec2(vU.x,vU.y*2.-1.); a=smoothstep(1.,.25,length(q)); } else a=(1.-abs(vU.x))*smoothstep(0.,.25,vU.y)*smoothstep(1.,.5,vU.y)*.85; a*=op*vA; if(a<.004) discard; gl_FragColor=vec4(col*mix(1.,.3,night),a); }` }));
  m.frustumCulled = false; m.renderOrder = 8; m.visible = false; scene.add(m); return { m, u, N, g, low, off: u.off.value, k: 0, snow: 0 };
})();
/* rings where drops land */
const DRIPS = (() => {
  const N = FALL.low ? 60 : 130, t = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3.5; g.beginPath(); g.arc(32, 32, 26, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 14, 0, 7); g.stroke(); });
  const im = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), N);
  im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); im.frustumCulled = false; im.visible = false; im.renderOrder = 3; scene.add(im); return { im, N, p: Array.from({ length: N }, () => ({ t: Math.random(), l: 0.4, x: 0, y: 0, z: 0 })) };
})();
const _wxM = new T.Matrix4(), _wxC = new T.Color();
function wxFall(dt, k, snow, wind) { /* called by weather.js every frame with how hard it is falling where you are */
  FALL.k = k; FALL.snow = snow; const u = FALL.u, here = MWX.here, grit = here && here.K.grit ? here.k : 0, kk = Math.max(k, grit * 0.8), on = kk > 0.03 && camera.position.y < 560;
  FALL.m.visible = on; DRIPS.im.visible = on && !snow && k > 0.1 && !grit; if (!on) return;
  const kind = k > 0.03 && k >= grit * 0.5 ? (snow ? 1 : 0) : 2, gust = Math.sin(TIME * 0.6) * 0.5 + Math.sin(TIME * 1.7) * 0.25; u.kind.value = kind; u.time.value = TIME;
  if (kind === 1) u.vel.value.set(wind * 0.9 + gust, -2.3, 0.6 + gust * 0.6); else if (kind === 2) u.vel.value.set(26 + gust * 8, -1.5 + gust, 9); else u.vel.value.set(wind + gust * 2.2, -33, 1.5 + gust);
  FALL.off.addScaledVector(u.vel.value, dt); for (const a of ['x', 'y', 'z']) if (Math.abs(FALL.off[a]) > 4600) FALL.off[a] %= 34 * 26;
  u.op.value = kind === 1 ? Math.min(1, kk * 1.6) : kind === 2 ? kk * 0.7 : Math.min(0.9, kk * 1.3); if (kind === 1) u.col.value.setRGB(1.25, 1.3, 1.4); else if (kind === 2) u.col.value.setRGB(0.62, 0.48, 0.3); else u.col.value.setRGB(0.95, 1.08, 1.28);
  FALL.g.instanceCount = Math.round(FALL.N * Math.min(1, kk * 1.25));
  if (DRIPS.im.visible) { const c = camera.position, D = DRIPS, b = 0.9 * k * (1 - 0.6 * skyU.night.value);
    for (let i = 0; i < D.N; i++) { const q = D.p[i]; q.t += dt / q.l; if (q.t >= 1) { const a = Math.random() * 6.283, r = 2 + Math.sqrt(Math.random()) * 17; q.t = 0; q.l = rand(0.25, 0.5); q.x = c.x + Math.cos(a) * r; q.z = c.z + Math.sin(a) * r; const g = H(q.x, q.z); q.y = Math.max(g < 0 ? 0.25 : groundY(q.x, q.z), g) + 0.05; q.s = rand(0.12, 0.3); }
      const s = q.s * (0.25 + q.t * 0.9) || 0; D.im.setMatrixAt(i, _wxM.makeScale(s, 1, s).setPosition(q.x, q.y, q.z)); const f = b * (1 - q.t); D.im.instanceColor.setXYZ(i, f, f, f); }
    D.im.instanceMatrix.needsUpdate = true; D.im.instanceColor.needsUpdate = true; }
}
/* ---------- the ground, the cloud and the light ---------- */
const SKYW = { flash: 0, bow: 0, was: 0, dark: 0, c: new T.Color() };
clouds.material.defines.STEPS = FALL.low ? 10 : 14; clouds.material.needsUpdate = true;
{ const _vb = vfxBolt; vfxBolt = function (a, b, w, life, n) { _vb(a, b, w, life, n); if (a.y - b.y > 150) { cloudU.flash.value.set(a.x, a.z, 0, 1); SKYW.flash = 1; } }; } /* a strike lights its cloud from the inside */
function skyTick(dt) {
  const S = WXG.S, C = WXG.C, k = FALL.k, here = MWX.here, wetK = !FALL.snow ? k : 0, snowK = FALL.snow ? k : 0;
  if (here && here.k > 0.1) { const j = S.x < 0.05 && S.y < 0.05 ? 1 : Math.min(1, dt * 0.5); C.x += (here.x - C.x) * j; C.y += (here.z - C.y) * j; C.z += (here.r - C.z) * j; } else if (NATURE.ev && k > 0.3) { C.x = 0; C.y = 0; C.z = 1500; } /* a disaster falls on the whole island */
  S.x += wetK > 0.1 ? Math.min(dt * 0.14, Math.max(0, Math.min(1, wetK * 1.4) - S.x)) : -Math.min(S.x, dt * 0.018); S.y += snowK > 0.1 ? Math.min(dt * 0.055, Math.max(0, Math.min(1, snowK * 1.45) - S.y)) : -Math.min(S.y, dt * 0.022); S.z = TIME % 3600;
  for (let i = 0; i < 3; i++) { const c = MWX.cells[i], v = cloudU.cell.value[i]; v.set(c.x, c.z, c.r, c.K.cloud && !c.K.grit ? c.k * (c.K.bolt ? 1 : 0.82) : 0); }
  SKYW.flash = Math.max(0, SKYW.flash - dt * 3.2); cloudU.flash.value.w = SKYW.flash * (Math.random() < 0.3 ? 0.4 : 1) * 1.6;
  /* the rainbow: rain just gone by, sun out, not too high */
  const sunny = clamp((SUN_DIR.y - 0.03) * 8, 0, 1) * clamp((0.68 - SUN_DIR.y) * 5, 0, 1) * (1 - skyU.night.value), bw = S.x > 0.25 && k < 0.35 ? sunny * clamp(S.x * 1.6, 0, 1) * (1 - k * 2.4) : 0; SKYW.bow += (Math.max(0, bw) - SKYW.bow) * Math.min(1, dt * 0.35); skyU.bow.value = SKYW.bow; cloudU.dark.value = Math.max(cloudU.dark.value, SKYW.dark * (FALL.snow ? 0.55 : 0.95));
}
{ const _um = updateMicroWx; updateMicroWx = function (dt) { _um(dt); skyTick(dt); }; }
{ const _usm = updateSkyMood; updateSkyMood = function (dt) { /* last word on the light: a storm overhead takes the blue out of the day */
  _usm(dt); const here = MWX.here, f = FALL.k, st = clamp(Math.max(f * 1.1, here && here.K.cloud && !here.K.grit ? here.k * 0.85 : 0, NATURE.dark), 0, 1), gr = here && here.K.grit ? here.k : 0; SKYW.dark += (st - SKYW.dark) * Math.min(1, dt * 0.8); const s = SKYW.dark, n = skyU.night.value, d = 1 - n, c = SKYW.c, sn = FALL.snow ? 1 : 0;
  skyU.storm.value = s; for (const m of shafts) m.visible = s < 0.5; if (s > 0.01) { const a = sn ? 0.62 : 0.36;
    skyU.horizon.value.lerp(c.setRGB(a, a * 1.1, a * 1.2), s * 0.85 * d); skyU.zenith.value.lerp(c.setRGB(a * 0.42, a * 0.48, a * 0.56), s * 0.9 * d); FOG.lerp(c.setRGB(a * 0.95, a * 1.05, a * 1.14), s * 0.75 * d);
    sun.intensity *= 1 - s * (sn ? 0.45 : 0.62); sun.color.lerp(c.setRGB(0.75, 0.84, 1), s * 0.6 * d); hemi.color.lerp(c.setRGB(0.62, 0.7, 0.8), s * 0.6 * d); hemi.intensity *= 1 + (sn ? 0.25 : 0.05) * s; skyU.sunCol.value.multiplyScalar(1 - 0.85 * s); }
  if (gr > 0.05) { FOG.lerp(c.setRGB(0.55, 0.4, 0.24), gr * 0.7 * d); skyU.horizon.value.lerp(c.setRGB(0.6, 0.44, 0.27), gr * 0.75 * d); skyU.zenith.value.lerp(c.setRGB(0.42, 0.34, 0.25), gr * 0.5 * d); sun.color.lerp(c.setRGB(1, 0.62, 0.3), gr * 0.6); }
  const fl = SKYW.flash * s; if (fl > 0.02) { hemi.intensity += fl * 1.1; hemi.color.lerp(c.setRGB(0.75, 0.82, 1), fl * 0.7); skyU.horizon.value.addScalar(fl * 0.12); } /* and lightning gives it back for a moment */
  WXG.S.w = (1 - s) * d * clamp(SUN_DIR.y * 4, 0, 1); scene.fog.color.copy(FOG); if (scene.background && scene.background.isColor) scene.background.copy(FOG); }; }
