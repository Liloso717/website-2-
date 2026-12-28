'use strict';
/* ===================== IRON MERIDIAN · flight =====================
   How the hero flies. He has weight now: thrust builds speed, letting go lets him glide, and a turn is a banked curve that
   gets wider the faster he goes. Diving gains speed and climbing costs it. Walls turn him along their face instead of
   stopping him dead; a shallow pass over the ground skims it, a steep one lands. BOOST spools up and cracks the air at
   full speed. The pose follows the real path of flight: upright on a hover, flat out at speed, a fist ahead on boost.
   Loaded straight after powers.js, which owns take-off, the dive and the re-entry burn. */
const FLY = { v: new V3(), pv: new V3(), want: new V3(), roll: 0, spool: 0, k: 0, b: 0, lean: 0, yaw: 0, brake: 0, cam: 0, boomT: 0, kick: 0, axis: new V3(0, 1, 0), wake: 0, ring: null, ringT: 1, ringAt: new V3(), ringDir: new V3() };
const _fla = new V3(), _flb = new V3(), _flq = new T.Quaternion(), _fX = new V3(1, 0, 0), _fY = new V3(0, 1, 0), _fZ = new V3(0, 0, 1);
/* a flier's attitude: heading, how far he lies forward (0 upright, half a turn head-down), and the bank */
function flyQuat(out, yaw, lean, bank, k) { out.setFromAxisAngle(_fY, yaw).multiply(_flq.setFromAxisAngle(_fX, lean)).multiply(_flq.setFromAxisAngle(_fY, bank * k)); return out.multiply(_flq.setFromAxisAngle(_fZ, bank * (1 - k) * 0.45)); }
function flyBoom(e) { /* full speed: one ring of vapour standing across the path */
  if (!FLY.ring) { FLY.ring = new T.Mesh(new T.RingGeometry(0.72, 1, 40, 1), new T.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); FLY.ring.frustumCulled = false; scene.add(FLY.ring); }
  FLY.boomT = 5; FLY.kick = 1; FLY.ringT = 0; FLY.ringAt.copy(e.pos).setY(e.pos.y + 1); FLY.ringDir.copy(FLY.v).normalize(); FLY.ring.visible = true; snd('big', null, 0.35); shake(0.35);
}
function flyStep(dt, f, s) {
  const P = PLAYER, e = P.ent, M = MOB, v = FLY.v; dt = Math.min(dt, 0.06);
  if (POW.flyT === 0) { v.set(M.v.x, 0, M.v.z); FLY.roll = FLY.spool = FLY.k = FLY.b = FLY.lean = FLY.brake = 0; FLY.yaw = P.yaw + Math.PI; FLY.boomT = 0; } /* you leave the ground with the speed you ran at */
  POW.flyT += dt; M.lean = lerp(M.lean, 0, Math.min(1, dt * 6));
  if (keys.Space && POW.flyCd <= 0) { /* let go of the sky: you fall on the way you were going */
    keys.Space = false; POW.fly = false; POW.flyCd = 0.3; const h = Math.hypot(v.x, v.z), c = h > 24 ? 24 / h : 1; M.v.set(v.x * c, 0, v.z * c); P.vy = clamp(v.y, -14, 6); return;
  }
  const space = e.pos.y > BARRIER_Y, down = !!(keys.KeyX || keys.KeyC), dir = camDir(_pv), boost = !!(keys.ShiftLeft || keys.ShiftRight);
  FLY.spool = clamp(FLY.spool + (boost && f > 0.2 ? dt * 1.5 : -dt * 2.2), 0, 1); FLY.boomT -= dt;
  const slope = clamp(-dir.y * f, -0.8, 1), top = (space ? 78 : 48) * lerp(1, 2.6, smooth(0, 1, FLY.spool)) * (1 + 0.32 * slope); /* down gains, up costs */
  const rx = -Math.cos(P.yaw), rz = Math.sin(P.yaw), W = FLY.want.set(dir.x * f * top + rx * s * top * 0.7, dir.y * f * top - (down ? 26 : 0), dir.z * f * top + rz * s * top * 0.7);
  const want = W.length(); let sp = v.length(); FLY.pv.copy(v);
  if (want < 1.5) { const q = Math.max(0, Math.exp(-dt * 1.45) - (sp > 0.01 ? 4 * dt / sp : 1)); v.multiplyScalar(q); FLY.brake = lerp(FLY.brake, clamp(sp / 40, 0, 1), Math.min(1, dt * 5)); } /* hands off: glide, then hang still */
  else if (sp < 7 || v.angleTo(W) > 2.1) { _fla.subVectors(W, v); const l = _fla.length(), a = 105 * dt; v.addScaledVector(_fla, l > a ? a / l : 1); FLY.brake = lerp(FLY.brake, sp > 12 ? 1 : 0, Math.min(1, dt * 6)); } /* away from a hover, or braking to turn back */
  else { /* carve: turn the path of flight, wider when faster, and work the speed up or down */
    const ang = v.angleTo(W), t = ang > 1e-4 ? Math.min(1, clamp(210 / sp, 1.7, 5) * dt / ang) * Math.min(1, 0.35 + ang * 3) : 1;
    sp += clamp(want - sp, -48 * dt, (boost ? 78 : 62) * dt); _fla.copy(v).normalize(); _flb.copy(W).divideScalar(want); _flq.setFromUnitVectors(_fla, _flb); _flp.identity().slerp(_flq, t); v.copy(_fla.applyQuaternion(_flp)).multiplyScalar(sp); FLY.brake = lerp(FLY.brake, 0, Math.min(1, dt * 6));
  }
  sp = v.length();
  { /* the bank: from the sideways pull of the turn itself, so it always matches the curve */
    const h = Math.hypot(v.x, v.z), ax = (v.x - FLY.pv.x) / dt, az = (v.z - FLY.pv.z) / dt, lat = h > 8 ? (ax * -v.z + az * v.x) / h : 0; FLY.roll = lerp(FLY.roll, clamp(lat / 95 + s * 0.35, -1.15, 1.15), 1 - Math.exp(-dt * 5)); }
  if (!space && sp > 104 && FLY.boomT <= 0 && FLY.spool > 0.85) flyBoom(e); else if (sp > 90) FLY.boomT = Math.max(FLY.boomT, FLY.spool > 0.85 ? -1 : 0.2);
  let lift = 0; if (POW.climb > 0) { lift = 26 * Math.min(1, POW.climb); POW.climb -= dt; } /* the take-off kick */
  if (space) { if (Math.random() < dt * 8) FXA.spawn(e.pos.x + rand(-1, 1), e.pos.y + rand(-1, 1), e.pos.z + rand(-1, 1), 0, 0, 0, 1.1, 0.5, 0.1, 0.5, 1.4, 2.6, 0.2, 0.6, 1.6, 0.8, 0, 0); }
  else if (POW.reentry > 0 && sp > 20) { for (let i = 0; i < 2; i++) FXA.spawn(e.pos.x - v.x * 0.03 + rand(-1, 1), e.pos.y + 1 - v.y * 0.03 + rand(-1, 1), e.pos.z - v.z * 0.03 + rand(-1, 1), -v.x * 0.06, -v.y * 0.06 + 2, -v.z * 0.06, 0.4, 0.9, 0.3, 2.4, 1.1, 0.3, 1, 0.3, 0.1, 0.8, 0.4, 0); }
  /* move in short steps; a wall takes only the part of the speed that runs into it */
  const lim = bnd(e.pos.y), dx = v.x * dt, dy = (v.y + lift) * dt, dz = v.z * dt, n = Math.min(6, 1 + (Math.hypot(dx, dy, dz) / 3 | 0)); let x = e.pos.x, y = e.pos.y, z = e.pos.z, hit = 0; const wall = (a, b, c) => buildingAt(_v3.set(a, b, c));
  for (let i = 0; i < n; i++) {
    const nx = clamp(x + (hit & 1 ? 0 : dx / n), -lim, lim), ny = clamp(y + (hit & 2 ? 0 : dy / n), -5, 1244), nz = clamp(z + (hit & 4 ? 0 : dz / n), -lim, lim);
    if (!wall(nx, ny, nz)) { x = nx; y = ny; z = nz; continue; }
    if (wall(nx, y, z)) hit |= 1; else x = nx; if (wall(x, ny, z)) hit |= 2; else y = ny; if (wall(x, y, nz)) hit |= 4; else z = nz;
    if (!(hit & 7)) hit |= 5;
  }
  const fall = v.y + lift, touch = !!(hit & 2) && fall < -1; /* came down on a roof */
  if (hit) { const into = Math.hypot(hit & 1 ? v.x : 0, hit & 2 ? v.y : 0, hit & 4 ? v.z : 0); if (hit & 1) v.x = 0; if (hit & 2) v.y = 0; if (hit & 4) v.z = 0;
    if (into > 14 && !touch && TIME - (FLY.hitT || -9) > 0.35) { FLY.hitT = TIME; fxSparks(_v1.set(x, y + 1, z), 8, [1.4, 2.4, 4], 7); fxDust(_v1, 3, 2, 3); shake(Math.min(0.5, into * 0.006), e.pos); snd('clank', e.pos, 0.35); } }
  e.pos.set(x, y, z); pushOut(e.pos, 0.5); deckClamp(e.pos, true);
  let g = Math.max(surfY(e.pos.x, e.pos.z, e.pos.y), roofUnder(e.pos)); if (touch && e.pos.y - g > 3.3) g = e.pos.y; /* a ledge or a prop: stand where you touched */
  M.v.set(v.x, 0, v.z); const agl = touch ? 0 : e.pos.y - g, hs = Math.hypot(v.x, v.z); let landed = false;
  if (agl <= 0.35 && fall < -1) {
    if (hs > 18 && -fall < hs * 0.6 && !down) { e.pos.y = g + 0.45; v.y = 0; if (Math.random() < dt * 25) fxDust(_v1.set(e.pos.x, g, e.pos.z), 1, 2, 4); } /* a shallow pass skims */
    else { landed = true; const hard = -fall; e.pos.y = g; v.set(0, 0, 0); POW.fly = false; P.vy = 0; P.grounded = true; const c = hs > 15 ? 15 / hs : 1; M.v.set(M.v.x * c, 0, M.v.z * c); M.dip = Math.min(0.55, 0.12 + hard * 0.012);
      fxDust(_v1.set(e.pos.x, g, e.pos.z), hard > 30 ? 14 : 6, 3, hard > 30 ? 9 : 5); if (hard > 30) { shockRing(e.pos, 14, 0.5); shake(0.6, e.pos); } snd('stomp', null, hard > 30 ? 0.6 : 0.3); }
  } else if (agl < 0.45) { const up = 0.45 - agl; e.pos.y = g + 0.45; if (up > 0.3 && hs > 10) v.y = Math.max(v.y, Math.min(34, up / dt * 0.35)); } /* rising ground carries you up with it */
  if (!landed) { P.grounded = false; P.vy = 0; P.free = false; P.para = false; M.v.set(v.x, 0, v.z);
    if (agl < 7 && hs > 28 && (FLY.wake -= dt) <= 0) { FLY.wake = LOW_END ? 0.09 : 0.05; if (g < 0.4 && isWater(e.pos.x, e.pos.z)) { for (const q of [-1, 1]) FXS.spawn(e.pos.x + v.z / hs * q, 0.3, e.pos.z - v.x / hs * q, v.z / hs * q * 5, rand(3, 6), -v.x / hs * q * 5, 0.8, 0.7, 2.6, 0.85, 0.92, 0.96, 0.7, 0.8, 0.86, 0.55, 0.8, -9); } else fxDust(_v1.set(e.pos.x - v.x * 0.05, g, e.pos.z - v.z * 0.05), 1, 1.8, 3); } } /* the wash of a low pass */
  if (sp > 14 && Math.random() < dt * (18 + 30 * FLY.spool)) { const a = FLY.axis, q = rand(-0.2, 0.2); FXA.spawn(e.pos.x - a.x * 1.2 + q, e.pos.y + 1 - a.y * 1.2, e.pos.z - a.z * 1.2 + q, v.x * 0.2, v.y * 0.2, v.z * 0.2, 0.35, 0.22, 0.05, 0.4, 1.2, 2.0, 0.1, 0.35, 1, 0.8, 0, 0); } /* off the boots, never over him */
  POW.spd = sp; e.yaw = P.yaw + Math.PI; e.moveSpeed = hs; e.crouch = false;
}
const _flp = new T.Quaternion();
/* ---------- the pose ---------- */
function flyPose(e, dt) {
  const H = e.heroParts, D = POW.dive, v = D ? _fla.copy(D.dir).multiplyScalar(150) : FLY.v, sp = v.length(), hs = Math.hypot(v.x, v.z), look = e.yaw, ease = r => 1 - Math.exp(-dt * r);
  const ahead = D ? 1 : hs > 1 ? clamp((v.x * Math.sin(look) + v.z * Math.cos(look)) / hs + 0.35, 0, 1) : v.y > 0 ? 1 : 0.3;
  FLY.k = lerp(FLY.k, smooth(9, 40, sp) * ahead * (1 - FLY.brake * 0.75), ease(5)); FLY.b = lerp(FLY.b, D ? 1 : FLY.spool, ease(6)); const k = FLY.k, b = FLY.b * k, up = sp > 1 ? Math.asin(clamp(v.y / sp, -1, 1)) : 0;
  FLY.yaw += angDiff(FLY.yaw, hs > 4 ? look + angDiff(look, Math.atan2(v.x, v.z)) * k * 0.9 : look) * ease(11);
  FLY.lean = lerp(FLY.lean, lerp(0.08 + clamp((v.x * Math.sin(look) + v.z * Math.cos(look)) / 60, -0.35, 0.4) - FLY.brake * 0.4, (Math.PI / 2 - up) * 0.94, k), ease(9));
  const o = e.obj, bob = Math.sin(TIME * 1.8) * 0.1 * (1 - k); flyQuat(o.quaternion, FLY.yaw, FLY.lean, FLY.roll, k); FLY.axis.set(0, 1, 0).applyQuaternion(o.quaternion); o.position.set(e.pos.x - FLY.axis.x, e.pos.y + 1 - FLY.axis.y + bob, e.pos.z - FLY.axis.z); /* he turns about his belt, not his heels */
  if (!H) return; const L = H.legs, w = Math.sin(TIME * 7), w2 = Math.sin(TIME * 1.8 + 0.6), mix = (h, c, z) => lerp(lerp(h, c, k), z, b);
  H.body.position.y = 0; H.body.rotation.x = 0; H.head.rotation.x = -clamp(FLY.lean * 0.48, -0.2, 0.72) * k; H.head.rotation.y = lerp(H.head.rotation.y, -FLY.roll * 0.3, k);
  L[0].thigh.rotation.x = mix(-0.42 + w2 * 0.05, 0.1 + w * 0.025, 0.05); L[0].shin.rotation.x = mix(0.8 + w2 * 0.05, 0.16, 0.06); L[1].thigh.rotation.x = mix(0.04 - w2 * 0.05, 0.02 - w * 0.025, 0.05); L[1].shin.rotation.x = mix(0.3, 0.34, 0.08); L[0].thigh.rotation.z = L[1].thigh.rotation.z = 0;
  H.skirt.rotation.x = 0.04 + w * 0.02 * k; H.skirt.rotation.z = 0;
  for (let i = 0; i < 2; i++) { const A = H.arms[i], sd = Math.sign(A.sh.position.x) || (i ? 1 : -1), held = i === 1 && (e.aimBlast > 0 || POW.tk), fist = i === 0 || D; if (i === 0 && e.slashT > 0) continue;
    if (held) { A.sh.rotation.set(lerp(-1.45, -2.75, k), 0, 0); A.el.rotation.x = -0.1; continue; } /* reaching for what he holds, straight ahead */
    A.sh.rotation.set(mix(-0.18 + w2 * 0.06, 0.22, fist ? -2.95 : 0.3), 0, sd * mix(0.42 + w2 * 0.05, 0.3 + Math.abs(FLY.roll) * 0.25, fist ? 0.06 : 0.16)); A.el.rotation.x = mix(-0.4, -0.12, fist ? -0.06 : -0.1); A.hand.rotation.set(0, 0, 0); }
}
{
  const _anim = Soldier.prototype.animate;
  Soldier.prototype.animate = function (dt, speed) {
    if (!this.isPlayer || !(POW.fly || POW.dive) || this.mount) { if (this.isPlayer && this.heroParts) this.heroParts.flyK = 0; return _anim.call(this, dt, speed); }
    if (this.heroParts) this.heroParts.flyK = FLY.k;
    _anim.call(this, dt, lerp(Math.min(2.8, speed * 0.2), 1.1, FLY.k)); /* no running on air; the cape lies along the back and ripples */
    flyPose(this, dt);
  };
}
{ const _gt = godTick; godTick = function (dt) { _gt(dt);
  if (POW.reentry > 0) POW.reentry -= dt; /* burns out by itself, flying or not */
  const on = POW.fly || POW.dive; FLY.kick = Math.max(0, FLY.kick - dt * 1.6); FLY.cam = lerp(FLY.cam, on ? clamp((POW.spd || 0) / 48, 0, 2.2) * 0.9 : 0, 1 - Math.exp(-dt * 3)); if (!on) FLY.roll = lerp(FLY.roll, 0, 1 - Math.exp(-dt * 6));
  if (FLY.ringT < 1) { const r = FLY.ring, t = FLY.ringT = Math.min(1, FLY.ringT + dt * 1.7); r.position.copy(FLY.ringAt); r.quaternion.setFromUnitVectors(_fZ, FLY.ringDir); r.scale.setScalar(1.5 + 13 * Math.sqrt(t)); r.material.opacity = 0.5 * (1 - t) * (1 - t); if (t >= 1) r.visible = false; }
}; }
