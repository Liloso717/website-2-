'use strict';
/* ===================== IRON MERIDIAN · fidelity pass: foliage wind and haptics =====================
   Foliage wind: every leafy, green surface in the tycoon scenery (tree crowns, hedges, grass blades, shrubs) sways in
   a gusting wind, done on the GPU in the vertex shader, so it costs nothing per frame on the CPU. Trunks, rocks,
   benches and paving are not green, so they stay still. Rain and storms (weather.js, microwx.js) blow it harder.
   Haptics: on phones that support vibration (Android browsers; iOS Safari does not allow it), hits you take,
   your own kills and big nearby explosions give a short buzz. */
(function () {
  const WIND = { t: { value: 0 }, amp: { value: 1 } };
  window.WIND = WIND;
  function patch(mat) {
    if (!mat || mat.userData.wind) return; mat.userData.wind = true;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.uniforms.wTime = WIND.t; sh.uniforms.wAmp = WIND.amp;
      sh.vertexShader = 'uniform float wTime; uniform float wAmp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_COLOR
  { float leaf = clamp((color.g - max(color.r, color.b)) * 9., 0., 1.);
    vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
    float ph = dot(wp.xz, vec2(.11, .07));
    float gust = .65 + .35 * sin(wTime * .35 + wp.x * .004);
    float sw = sin(wTime * 1.6 + ph) * .6 + sin(wTime * 2.9 + ph * 1.9) * .3 + sin(wTime * 5.3 + ph * 3.1) * .1;
    transformed.xz += vec2(.82, .57) * sw * leaf * gust * .16 * wAmp; }
#endif`);
    };
    mat.customProgramCacheKey = () => 'im-wind';
    mat.needsUpdate = true;
  }
  if (typeof SCN !== 'undefined') for (const t of SCN.tiles) patch(t.m.material);
  const _uw = updateWorld;
  updateWorld = function (dt) {
    _uw(dt);
    WIND.t.value += dt || 0.016;
    let storm = 0; /* stronger wind when it rains */
    try { if (typeof WEATHER !== 'undefined' && /rain|storm/.test(WEATHER.state)) storm = WEATHER.k || 1; if (typeof MWX !== 'undefined' && MWX.here && /rain|storm/.test(MWX.here.kind || '')) storm = Math.max(storm, MWX.hereK || 1); } catch (e) { /* no weather */ }
    WIND.amp.value += ((1 + Math.min(1.5, storm * 1.5)) - WIND.amp.value) * Math.min(1, (dt || 0.016) * 0.5);
  };

  /* haptics */
  const can = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  let last = 0;
  function buzz(ms) { if (!can || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return; const n = performance.now(); if (n - last < 90) return; last = n; try { navigator.vibrate(ms); } catch (e) { /* blocked */ } }
  window.buzz = buzz;
  if (can) {
    const _sh = shake;
    shake = function (amount, p) { _sh(amount, p); const d = p ? camera.position.distanceTo(p) : 0, k = amount / (1 + d * d / 9000); if (k > 0.35) buzz(Math.min(90, 20 + k * 40)); };
    if (typeof onPlayerKill === 'function') { const _k = onPlayerKill; onPlayerKill = function (v, type) { const r = _k.apply(this, arguments); buzz(25); return r; }; }
    let hp = null;
    setInterval(() => { const e = typeof PLAYER !== 'undefined' && PLAYER.ent; if (!e || !e.alive) { hp = null; return; } if (hp !== null && e.hp < hp - 2) buzz(Math.min(70, 15 + (hp - e.hp))); hp = e.hp; }, 100);
  }
})();
