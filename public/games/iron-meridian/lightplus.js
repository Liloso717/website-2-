'use strict';
/* ===================== IRON MERIDIAN · light, part two =====================
   1 · LIGHT THROUGH THINGS (subsurface scattering). Leaves and grass glow yellow-green when the sun is behind them;
       skin lets a little red light bleed round the shadow line, and ears light up from behind.
   2 · GROUND MIST. Thin haze lies in low ground in patches and brightens toward the sun. Part of the fog shader.
   3 · WATER REFLECTIONS. The sea mirrors the land, buildings, ships and you, from a small second picture drawn from
       under the water. Only drawn near water, at a third of the resolution, every other frame on phones, and it is the
       first thing dropped when frames get long.
   (Corner shading on phones is in post.js: the 'performance' preset now has ambient occlusion.) */

/* ---------- 1 · light through leaves and skin ---------- */
{
  const C = T.ShaderChunk;
  C.lights_fragment_end += `
#if NUM_DIR_LIGHTS > 0 && defined( STANDARD )
  #if defined( SURF ) || defined( LEAF )
  #if defined( LEAF )
    #define LEAFK 2.8
  #else
    #define LEAFK .8
  #endif
  { float lg=max(diffuseColor.r,diffuseColor.b), leaf=smoothstep(1.12,1.5,diffuseColor.g/max(lg,.002));
    if(leaf>.01){ vec3 L=directionalLights[0].direction; float thru=pow(clamp(dot(geometryViewDir,-normalize(L+geometryNormal*.35)),0.,1.),3.)*1.5+clamp(-dot(geometryNormal,L),0.,1.)*.4;
      reflectedLight.directDiffuse+=directionalLights[0].color*RECIPROCAL_PI*diffuseColor.rgb*vec3(2.1,1.6,.3)*thru*leaf*LEAFK; } }
  #endif
  #ifdef SKIN
  { float sk=smoothstep(1.35,1.9,diffuseColor.r/max(diffuseColor.b,.002)); vec3 L=directionalLights[0].direction; float nl=dot(geometryNormal,L);
    float wrap=clamp((nl+.5)/1.5,0.,1.)-clamp(nl,0.,1.), edge=pow(1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.),2.), back=pow(clamp(dot(geometryViewDir,-L),0.,1.),3.)*edge;
    reflectedLight.directDiffuse+=directionalLights[0].color*RECIPROCAL_PI*diffuseColor.rgb*(vec3(.8,.34,.2)*wrap*.5+vec3(1.6,.4,.2)*back*1.6)*sk; }
  #endif
#endif`;

/* ---------- 2 · ground mist ---------- */
  C.fog_fragment = C.fog_fragment.replace('  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `
  #if defined( FOG_EXP2 ) && defined( STANDARD )
  { /* how much mist the line of sight passes through: thick at sea level, gone about 30 m up */
    float y0=max(cameraPosition.y-9.,0.), y1=max(vFogY-9.,0.), dy=y1-y0, thick=abs(dy)>.05?(exp(-y0/13.)-exp(-y1/13.))*13./dy:exp(-y0/13.);
    vec3 mw=cameraPosition-vViewPosition*mat3(viewMatrix); float patchy=.6+.4*sin(mw.x*.019+sin(mw.z*.013)*2.)*sin(mw.z*.023+sin(mw.x*.011)*2.);
    float mist=(1.-exp(-max(fogDepth-6.,0.)*.013*thick*patchy))*.72; vec3 mc=fogColor*1.12;
    #if NUM_DIR_LIGHTS > 0
      float mie=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.,1.),5.); mc+=directionalLights[0].color*(.05+.18*mie); mist=min(mist*(1.+mie*.6),.9);
    #endif
    gl_FragColor.rgb=mix(gl_FragColor.rgb,mc,mist); }
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );`);
}

/* ---------- which materials are leaf and skin ---------- */
const LIGHTPLUS = { leaf: 0, skin: 0, seen: new Set() };
function lightplusMark() {
  const def = (m, k) => { if (!m || !m.isMeshStandardMaterial || (m.defines && m.defines[k] !== undefined)) return; m.defines = m.defines || {}; m.defines[k] = ''; m.needsUpdate = true; LIGHTPLUS[k === 'LEAF' ? 'leaf' : 'skin']++; };
  if (TREE_CROWNS) def(TREE_CROWNS.material, 'LEAF'); for (const t of SCN.tiles) def(t.m.material, 'LEAF');
  if (typeof ENT_M !== 'undefined' && ENT_M.skin) def(ENT_M.skin, 'SKIN');
  const pe = PLAYER.ent; if (pe && pe.obj) pe.obj.traverse(o => { if (o.material && o.material.map && o.material.map === TEX.skin.map) def(o.material, 'SKIN'); });
}

/* ---------- 3 · water reflections ---------- */
const REFL = { rt: null, k: 0, n: 0, near: 0, t: 0, cam: new T.PerspectiveCamera(), calls: 0, LAYER: 5, every: LOW_END ? 2 : 1 };
{
  const L = REFL.LAYER, U = waterU; REFL.cam.layers.set(L);
  U.tRef = { value: null }; U.refM = { value: new T.Matrix4() }; U.refK = { value: 0 };
  const m = water.material; let fs = m.fragmentShader; const swap = (a, b) => { if (!fs.includes(a)) throw new Error('water shader changed: ' + a.slice(0, 40)); fs = fs.replace(a, b); };
  swap('uniform sampler2D hmTex;', 'uniform sampler2D hmTex,tRef; uniform mat4 refM; uniform float refK;');
  swap('col=mix(col,skyCol,fr*.7)', `vec3 mir=skyCol; float mk=fr*.7;
    if(refK>.01){ vec4 q=refM*vec4(vW,1.); vec2 ru=q.xy/q.w*.5+.5+n.xz*vec2(.05,.09)*(1.-smoothstep(200.,900.,length(vW-camPos))*.6);
      vec2 in2=smoothstep(vec2(0.),vec2(.04),ru)*smoothstep(vec2(0.),vec2(.04),1.-ru); float ok=in2.x*in2.y*refK*step(0.,q.w);
      mir=mix(skyCol,min(texture2D(tRef,clamp(ru,.002,.998)).rgb,vec3(6.)),ok); mk=mix(mk,.05+.8*fr,ok); }
    col=mix(col,mir,mk)`);
  m.fragmentShader = fs; m.needsUpdate = true;

  /* only what matters in a mirror: sky, ground, buildings and other big fixed things, ships, and you */
  const tag = o => o.traverse(c => { if (c.isMesh || c.isLight) c.layers.enable(L); });
  REFL.tag = () => {
    REFL.n = 0; sky.layers.enable(L); clouds.layers.enable(L); terrain.layers.enable(L);
    const ent = new Set(); for (const e of ENTS) if (e.obj) ent.add(e.obj);
    (function walk(o) { if (ent.has(o) || o === water) return; if (o.isLight) o.layers.enable(L);
      else if (o.isMesh && !o.isInstancedMesh && o.geometry && o.material && !o.material.transparent) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (r > 9 && r < 4000) { o.layers.enable(L); REFL.n++; } }
      for (const c of o.children) walk(c); })(scene);
    if (TREE_CROWNS) TREE_CROWNS.layers.enable(L);
  };
  const plane = new T.Plane(), n = new V3(), view = new V3(), tgt = new V3(), look = new V3(), q4 = new T.Vector4(), cp = new T.Vector4(), rot = new T.Matrix4(), dir = new V3();
  /* is there sea in front of the camera? looked up twice a second, a few points ahead */
  function seaAhead() {
    const c = camera.position; if (c.y - water.position.y > 130) return 0; camera.getWorldDirection(dir); const a = Math.atan2(dir.x, dir.z); let hit = 0;
    for (const o of [-0.5, 0, 0.5]) for (const r of [15, 45, 110, 220]) if (H(c.x + Math.sin(a + o) * r, c.z + Math.cos(a + o) * r) < water.position.y - 0.4) hit++;
    return hit > 0 ? 1 : 0;
  }
  function draw() {
    const v = renderer.getDrawingBufferSize(new T.Vector2()), w = Math.max(64, Math.round(v.x / 3)), h = Math.max(32, Math.round(v.y / 3));
    if (!REFL.rt || REFL.rt.width !== w || REFL.rt.height !== h) { if (REFL.rt) REFL.rt.dispose(); REFL.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType }); U.tRef.value = REFL.rt.texture; }
    const y = water.position.y, c = REFL.cam; n.set(0, 1, 0);
    /* the camera's twin below the surface */
    camera.updateMatrixWorld(); view.copy(camera.position); view.y = 2 * y - view.y;
    rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(camera.position); tgt.copy(look); tgt.y = 2 * y - tgt.y;
    c.position.copy(view); c.up.set(0, 1, 0).applyMatrix4(rot); c.up.y *= -1; c.up.negate(); c.lookAt(tgt); c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    U.refM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    /* clip away everything under water (oblique near plane) */
    plane.setFromNormalAndCoplanarPoint(n, tgt.set(0, y - 0.15, 0)).applyMatrix4(c.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const P = c.projectionMatrix; q4.x = (Math.sign(cp.x) + P.elements[8]) / P.elements[0]; q4.y = (Math.sign(cp.y) + P.elements[9]) / P.elements[5]; q4.z = -1; q4.w = (1 + P.elements[10]) / P.elements[14];
    cp.multiplyScalar(2 / cp.dot(q4)); P.elements[2] = cp.x; P.elements[6] = cp.y; P.elements[10] = cp.z + 1; P.elements[14] = cp.w; c.projectionMatrixInverse.copy(P).invert();
    const sh = renderer.shadowMap.autoUpdate, sp = sky.position.clone(); renderer.shadowMap.autoUpdate = false; sky.position.copy(view); water.visible = false;
    renderer.setRenderTarget(REFL.rt); renderer.render(scene, c); REFL.calls = renderer.info.render.calls;
    renderer.setRenderTarget(null); water.visible = true; sky.position.copy(sp); sky.updateMatrixWorld(); renderer.shadowMap.autoUpdate = sh;
  }
  let frameN = 0, shipT = 0, broken = false; const _r = POST.render;
  POST.render = function (dt) {
    frameN++; dt = dt || 0.016;
    if (!broken && REFL.ready) {
      if ((REFL.t -= dt) <= 0) { REFL.t = 0.5; REFL.near = seaAhead(); }
      const fast = !REMASTER.lite && !(LOW_END && PERF.pr < 0.86 && PERF.ema > 18), want = REFL.near && fast ? 1 : 0;
      REFL.k += (want - REFL.k) * Math.min(1, dt * 2.5); U.refK.value = REFL.k < 0.02 ? 0 : REFL.k;
      if (want && frameN % REFL.every === 0 || want && !REFL.rt) {
        if ((shipT -= dt * REFL.every) <= 0) { shipT = 2; for (const e of ENTS) if (e.obj && (e.isPlayer || e === PLAYER.ent || /ship|boat|carrier|destroyer|navy/.test(e.kind || ''))) tag(e.obj); }
        try { draw(); } catch (e) { broken = true; U.refK.value = 0; water.visible = true; console.warn('reflections off', e); }
      }
    }
    _r.call(POST, dt);
  };
}
/* once the world has settled, sort everything out (remaster.js marks its surfaces at the same moment) */
{ let t = 0, done = false; const _uw = updateWorld; updateWorld = function (dt) { _uw(dt); t += dt; if (!done && t > 1.8) { done = true; REFL.tag(); REFL.ready = true; lightplusMark(); } else if (done && t > 6) { t = 2; lightplusMark(); } }; }
