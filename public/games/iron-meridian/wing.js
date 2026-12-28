'use strict';
/* ===================== IRON MERIDIAN · the wing: six flying crew =====================
   The moment you take off, six armoured fliers streak in from behind and form up on you: two off each wing, two below.
   They wear the trooper's body (soldier.js) in their own colours, with a winged jet pack. They hold formation on the way
   you are flying, not on where you look, bank with your turns, and stay out of each other's way.
   While you are in the air they fight for you:
   · each one picks an enemy within 240 m of you (aircraft and armour first, then troops) and fires bursts of bolts;
   · every few seconds one of them sends a homing missile into a vehicle or an aircraft;
   · one at a time peels off for an attack run at its target, pulls up and rolls back into place;
   · they keep their own targets apart, so up to six enemies are under fire at once.
   They cannot be shot down. Land and they peel off into the sky; take off again and they are back.
   Their kills count as yours. */
const WING = { taken: new Set(), on: false, msgT: -99, mates: [], fwd: new V3(0, 0, 1), rgt: new V3(), tgt: new V3(), tmp: new V3(), tmp2: new V3(), last: new V3(), pv: new V3(), run: null, runT: 6, S: 1.12 };
{
  const defs = [
    { name: 'Vane', rgb: [0.1, 0.52, 1], glow: [0.6, 1.6, 3.4], slot: [-5, 0.7, -1.5] },
    { name: 'Kestrel', rgb: [1, 0.6, 0.08], glow: [3.2, 2.0, 0.6], slot: [5, 0.7, -1.5] },
    { name: 'Ember', rgb: [1, 0.12, 0.08], glow: [3.4, 0.9, 0.6], slot: [-2.6, -3.4, 2.5] },
    { name: 'Talon', rgb: [0.12, 0.85, 0.3], glow: [0.7, 3.2, 1.1], slot: [-9.5, 2, -5] },
    { name: 'Nova', rgb: [0.55, 0.2, 1], glow: [2.2, 1.0, 3.6], slot: [9.5, 2, -5] },
    { name: 'Rook', rgb: [0.95, 0.97, 1], glow: [2.6, 2.8, 3.2], slot: [2.8, -4.6, 0] },
  ];
  /* the pack: a core, two engines, swept wings with a missile pod under each. Lying flat in flight, the wings are level */
  const flat = (pts, d) => { const h = new T.Shape(); pts.forEach((p, i) => i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1])); return new T.ExtrudeGeometry(h, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 }); }, plain = g => g.index ? g.toNonIndexed() : g;
  const dark = [], tint = [], cones = [], Z = -0.36;
  dark.push([plain(xf(rbox(0.34, 0.5, 0.17, 0.05), [0, 1.3, Z])), 0.2], [plain(xf(rbox(0.2, 0.3, 0.06, 0.02, 2), [0, 1.34, Z - 0.1])), 0.09]);
  tint.push(plain(xf(rbox(0.07, 0.36, 0.03, 0.01, 1), [0, 1.3, Z - 0.135])));
  for (const q of [-1, 1]) {
    dark.push([plain(xf(new T.CylinderGeometry(0.075, 0.085, 0.4, 14), [q * 0.21, 1.2, Z - 0.02])), 0.26], [plain(xf(new T.CylinderGeometry(0.06, 0.098, 0.14, 14, 1, true), [q * 0.21, 0.94, Z - 0.02])), 0.1], [plain(xf(new T.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [q * 0.21, 1.4, Z - 0.02])), 0.1]);
    dark.push([flat([[q * 0.16, 1.5], [q * 1.02, 1.16], [q * 1.02, 1.03], [q * 0.16, 1.1]], 0.022).translate(0, 0, Z - 0.01), 0.24]);
    tint.push(flat([[q * 0.8, 1.26], [q * 1.04, 1.165], [q * 1.04, 1.02], [q * 0.8, 1.055]], 0.032).translate(0, 0, Z - 0.015), plain(xf(rbox(0.02, 0.2, 0.16, 0.006, 1), [q * 1.04, 1.07, Z - 0.05])));
    dark.push([plain(xf(new T.CylinderGeometry(0.036, 0.036, 0.46, 10), [q * 0.62, 1.2, Z + 0.07])), 0.14]); tint.push(plain(xf(new T.ConeGeometry(0.036, 0.1, 10), [q * 0.62, 1.48, Z + 0.07])));
    cones.push(new T.ConeGeometry(0.075, 1, 10, 1, true).rotateX(Math.PI).translate(q * 0.21, -0.5, 0), new T.ConeGeometry(0.04, 0.6, 8, 1, true).rotateX(Math.PI).translate(q * 0.21, -0.3, 0));
  }
  const pack = tintedMerge(dark), trim = mergeGeos(tint), flame = mergeGeos(cones), packM = std(0xffffff, 0.4, 0.6, { vertexColors: true });
  const glowM = new T.SpriteMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  defs.forEach((d, i) => {
    const key = 'wing' + i, g = new T.Group(); TROOPER.coat[key] = [[0.5, 0.54, 0.6], d.rgb, d.rgb]; SMAT[key] = { glow: basic(new T.Color(d.glow[0], d.glow[1], d.glow[2])) };
    const m = buildTrooperModel(key, false), S = WING.S, c = new T.Color(d.rgb[0], d.rgb[1], d.rgb[2]); m.root.position.y = -S; m.root.scale.setScalar(S); g.add(m.root); /* the group turns about his belt */
    const pk = new T.Mesh(pack, packM), tr = new T.Mesh(trim, new T.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.25, emissive: c, emissiveIntensity: 0.12 })); pk.castShadow = true; m.body.add(pk, tr);
    const fl = new T.Mesh(flame, new T.MeshBasicMaterial({ color: new T.Color(d.glow[0] * 0.5, d.glow[1] * 0.5, d.glow[2] * 0.5), transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); fl.position.set(0, 0.88, Z - 0.02); m.body.add(fl);
    const jm = glowM.clone(); jm.color = new T.Color(d.glow[0] * 0.4, d.glow[1] * 0.4, d.glow[2] * 0.4); const jet = new T.Sprite(jm); jet.position.set(0, 0.8, Z); m.body.add(jet);
    g.visible = false; g.traverse(o => { o.frustumCulled = false; }); scene.add(g);
    WING.mates.push({ ...d, i, g, legs: m.legs, gun: m.gun, flame: fl, jet, pos: new V3(), vel: new V3(), acc: new V3(), here: false, leave: 0, tgt: null, pickT: 0, burst: 0, shotT: 0, coolT: rand(0.3, 1), misT: 3 + i * 2.2, bank: 0, k: 0, lean: 0, yaw: 0, spin: 0, side: 1, fdir: new V3(0, 0, 1) });
  });
}
const _wingL = new V3();
function wingThreats(pe, R) {
  const L = [];
  for (const e of ENTS) {
    if (!e.alive || e.downed || !e.hitR || !isHostile(e.team) || e.remove) continue;
    const d = e.pos.distanceTo(pe.pos); if (d > R) continue;
    const big = isAir(e) || e.kind === 'tank' || e.kind === 'walker' || e.kind === 'naval' || e.kind === 'monster' || e.kind === 'shiftframe' || e.kind === 'speeder';
    L.push({ e, s: d - (big ? 90 : 0) - (e.target === pe ? 60 : 0) });
  }
  return L.sort((a, b) => a.s - b.s);
}
function wingArrive(pe) {
  camDir(WING.fwd); WING.fwd.y = 0; if (WING.fwd.lengthSq() < 1e-4) WING.fwd.set(0, 0, 1); WING.fwd.normalize(); WING.last.copy(pe.pos); WING.pv.set(0, 0, 0); WING.run = null; WING.runT = 6;
  for (const m of WING.mates) { /* streak in from behind and below */
    m.pos.copy(pe.pos).addScaledVector(WING.fwd, -90 - m.i * 15).add(WING.tmp.set(m.slot[0] * 3, -12 + m.slot[1], 0));
    m.pos.y = Math.max(m.pos.y, surfY(m.pos.x, m.pos.z, m.pos.y) + 4);
    m.vel.copy(WING.fwd).multiplyScalar(90); m.yaw = Math.atan2(WING.fwd.x, WING.fwd.z); m.k = 1; m.here = true; m.leave = 0; m.g.visible = true; m.tgt = null; m.pickT = 0;
  }
  if (TIME - WING.msgT > 25) { WING.msgT = TIME; comms('WING', 'Vane, Kestrel, Ember, Talon, Nova and Rook on your wing. We have your back.', 'b'); }
  snd('ui', null, 0.3);
}
function wingFire(m, pe) { /* like a trooper's rifle: roll the hit, the bolt shows it */
  const t = m.tgt.e; t.aim(WING.tgt); m.side = -m.side; const from = WING.tmp2.set(m.side * 0.62, 0.6, -0.3).applyQuaternion(m.g.quaternion).add(m.pos); /* from the wing, left and right in turn */
  const d = from.distanceTo(WING.tgt), soft = t.kind === 'soldier';
  if ((m.losT = (m.losT || 0) - 1) <= 0) { m.losT = 4; m.los = losClear(from, WING.tgt.clone()); } /* every few shots: no firing through a mountain */
  if (!m.los) { m.pickT = 0; return; }
  const hit = Math.random() < (soft ? 0.62 : 0.8) - d / 1200;
  if (!hit) WING.tgt.add(randDir(_wingL).multiplyScalar(1 + d * 0.025));
  fireProj({ from, to: WING.tgt, speed: 520, kind: 'bullet', team: 1, w: 0.11, len: 5, color: m.glow, checkEnts: false });
  if (hit) { t.damage(soft ? 34 : 70, pe, 'bolt'); if (!soft && Math.random() < 0.3) fxSparks(WING.tgt, 3, m.glow, 8); }
  fxMuzzle(from, m.glow);
  if (camera.position.distanceTo(from) < 120 && Math.random() < 0.5) snd('laser', from, 0.18);
}
function wingMissile(m, pe) {
  const t = m.tgt.e; t.aim(WING.tgt); const from = WING.tmp2.set(m.side * 0.62, 0.3, -0.3).applyQuaternion(m.g.quaternion).add(m.pos);
  fireProj({ from, to: WING.tgt, vel: WING.tmp.copy(m.fdir).multiplyScalar(60).add(_wingL.set(0, 12, 0)), speed: 140, kind: 'missile', team: 1, src: pe, dmg: 320, splash: 6, w: 0.3, len: 2, color: m.glow, homing: 2.4, target: t, maxDist: 600, fx: 1.5 });
  snd('missile', from, 0.4);
}
function wingTick(dt) {
  const pe = PLAYER.ent, flying = GAME.state === 'play' && pe && pe.alive && (POW.fly || (typeof RIDE !== 'undefined' && RIDE.on)) && !pe.mount && PLAYER.role === 'trooper'; /* riding a walker or an aircraft counts as up in the air */
  if (flying && !WING.on) { WING.on = true; wingArrive(pe); }
  else if (!flying && WING.on) { WING.on = false; for (const m of WING.mates) m.leave = 2.5; }
  if (!WING.mates.some(m => m.here)) return;
  const P = pe && pe.alive ? pe.pos : camera.position, h = Math.min(dt, 0.06);
  /* the formation points the way you are flying and swings round smoothly; on a hover it drifts round to your view */
  WING.tmp.subVectors(P, WING.last).divideScalar(Math.max(dt, 0.001)); WING.last.copy(P); if (WING.tmp.lengthSq() < 90000) WING.pv.lerp(WING.tmp, 1 - Math.exp(-h * 9));
  const ph = Math.hypot(WING.pv.x, WING.pv.z); if (ph > 12) WING.tmp.set(WING.pv.x / ph, 0, WING.pv.z / ph); else { camDir(WING.tmp); WING.tmp.y = 0; WING.tmp.normalize(); }
  { const a = Math.atan2(WING.fwd.x, WING.fwd.z), n = a + clamp(angDiff(a, Math.atan2(WING.tmp.x, WING.tmp.z)) * (ph > 12 ? 4 : 1.2), -2.6, 2.6) * h; WING.fwd.set(Math.sin(n), 0, Math.cos(n)); }
  WING.rgt.set(-WING.fwd.z, 0, WING.fwd.x); const roll = FLY.roll, tight = clamp(ph / 60, 0, 1);
  /* attack runs, one at a time */
  if (WING.run) { const R = WING.run, m = R.m; R.t -= dt; if (R.t <= 0 || !m.here || m.leave > 0 || !WING.on || (!R.out && (!m.tgt || !m.tgt.e.alive))) { WING.run = null; WING.runT = rand(3.5, 6); if (m.here) m.spin = 1; } }
  else if (WING.on && (WING.runT -= dt) <= 0) { const m = pick(WING.mates); WING.runT = 1; if (m.here && m.leave <= 0 && m.tgt && m.tgt.e.alive) { const d = m.tgt.e.pos.distanceTo(P); if (d > 25 && d < 170) WING.run = { m, t: 6, out: false }; } }
  /* who to shoot: a shared list, handed out so each takes a different enemy */
  let threats = null;
  const taken = WING.taken; taken.clear(); for (const m of WING.mates) if (m.tgt) taken.add(m.tgt.e);
  for (const m of WING.mates) {
    if (!m.here) continue;
    const run = WING.run && WING.run.m === m ? WING.run : null, want = WING.tmp; let cap = WING.pv.length() + 75;
    /* where to be */
    if (m.leave > 0) { m.leave -= dt; if (m.leave <= 0) { m.here = false; m.g.visible = false; continue; } want.copy(m.vel).setY(0).normalize().addScaledVector(WING.rgt, Math.sign(m.slot[0]) * 0.5).multiplyScalar(85); want.y = 42; }
    else if (run) { /* down at the target, then up and away over it */
      m.tgt && m.tgt.e.alive && m.tgt.e.aim(WING.tgt); want.subVectors(WING.tgt, m.pos); want.y += 9; const d = want.length(); if (!run.out && d < 24) { run.out = true; run.t = 1.1; }
      if (run.out) { want.copy(m.vel).setY(0).normalize().multiplyScalar(70); want.y = 48; } else want.multiplyScalar(88 / d); cap = 100;
    } else { /* a place off your shoulder: matches your speed, closes the gap, tilts with your bank, opens up when you are fast */
      const sx = m.slot[0] * (1 + tight * 0.25); WING.tgt.copy(P).addScaledVector(WING.rgt, sx).addScaledVector(WING.fwd, m.slot[2]).add(WING.tmp2.set(0, 1 + m.slot[1] - sx * roll * 0.45 + Math.sin(TIME * (0.9 + m.i * 0.13) + m.i * 2) * 0.45, 0));
      want.subVectors(WING.tgt, m.pos); const d = want.length(); if (d > 400) { m.pos.copy(WING.tgt).addScaledVector(WING.fwd, -60); m.vel.copy(WING.fwd).multiplyScalar(80); want.set(0, 0, 0); } /* lost you (a dive, a teleport): catch up */
      want.multiplyScalar(1.9 + m.i * 0.1).add(WING.pv);
      for (const o of WING.mates) if (o !== m && o.here) { const ox = m.pos.x - o.pos.x, oy = m.pos.y - o.pos.y, oz = m.pos.z - o.pos.z, q = Math.hypot(ox, oy, oz); if (q < 3.2 && q > 0.01) { const w = (3.2 - q) * 7 / q; want.x += ox * w; want.y += oy * w; want.z += oz * w; } }
    }
    if (want.lengthSq() > cap * cap) want.setLength(cap);
    /* a wall or a hillside ahead: go over it */
    WING.tmp2.copy(m.pos).addScaledVector(m.vel, 0.55); if (m.pos.y < 230 && (buildingAt(WING.tmp2) || buildingAt(m.pos))) want.y = Math.max(want.y, 45); { const ga = surfY(WING.tmp2.x, WING.tmp2.z, m.pos.y + 20); if (WING.tmp2.y < ga + 3) want.y = Math.max(want.y, (ga + 4 - m.pos.y) * 2.5); }
    /* thrust is limited, so they swing wide and settle instead of sliding on rails */
    const ax = want.x - m.vel.x, ay = want.y - m.vel.y, az = want.z - m.vel.z, al = Math.hypot(ax, ay, az), lim = Math.min(1, (run ? 95 : 150 + WING.pv.length()) * h / (al || 1), ) * Math.min(1, 0.25 + al * 0.05), px = m.vel.x, pz = m.vel.z;
    m.vel.x += ax * lim; m.vel.y += ay * lim; m.vel.z += az * lim; m.pos.addScaledVector(m.vel, dt);
    const g = surfY(m.pos.x, m.pos.z, m.pos.y); if (m.pos.y < g + 2.2) { m.pos.y = g + 2.2; if (m.vel.y < 0) m.vel.y = 0; }
    /* which way to face: along the flight when moving, at the target when firing, otherwise with you */
    const sp = m.vel.length(), hs = Math.hypot(m.vel.x, m.vel.z);
    if (m.tgt && m.tgt.e.alive && sp < 30 && m.leave <= 0) m.tgt.e.aim(WING.tmp2), WING.tmp2.sub(m.pos).normalize(), m.fdir.lerp(WING.tmp2, 1 - Math.exp(-dt * 6));
    else if (sp > 6) m.fdir.lerp(WING.tmp2.copy(m.vel).divideScalar(sp), 1 - Math.exp(-dt * 6));
    else m.fdir.lerp(WING.fwd, 1 - Math.exp(-dt * 3));
    if (m.fdir.lengthSq() < 1e-3) m.fdir.copy(WING.fwd); m.fdir.normalize();
    /* the attitude: upright on a hover, laid out along the path at speed, banked by the pull of the turn */
    const lat = hs > 6 ? ((m.vel.x - px) * -m.vel.z + (m.vel.z - pz) * m.vel.x) / hs / Math.max(h, 0.001) : 0, E = r => 1 - Math.exp(-dt * r); m.bank = lerp(m.bank, clamp(lat / 70, -1.1, 1.1), E(4)); m.spin = Math.max(0, m.spin - dt * 1.15);
    m.k = lerp(m.k, smooth(12, 42, sp), E(4)); m.yaw += angDiff(m.yaw, Math.atan2(m.fdir.x, m.fdir.z)) * E(8); m.lean = lerp(m.lean, lerp(0.1 + clamp(hs / 60, 0, 0.35), (Math.PI / 2 - Math.asin(clamp(m.vel.y / (sp || 1), -1, 1))) * 0.9, m.k), E(7));
    flyQuat(m.g.quaternion, m.yaw, m.lean, m.bank + smooth(0, 1, m.spin) * Math.PI * 2, Math.max(m.k, m.spin > 0 ? 1 : 0)); m.g.position.copy(m.pos);
    { const L = m.legs, w = Math.sin(TIME * 2 + m.i) * 0.06, k = m.k; L[0].th.rotation.x = lerp(-0.4 + w, 0.1 + w * 0.4, k); L[0].sh.rotation.x = lerp(0.75, 0.2, k); L[1].th.rotation.x = lerp(0.05 - w, 0.02, k); L[1].sh.rotation.x = lerp(0.35, 0.36, k);
      const a = -1.42 * k, c = Math.cos(a), n = Math.sin(a); m.gun.rotation.x = a; m.gun.position.set(0, 1.33 - (1.33 * c - 0.35 * n), 0.35 - (1.33 * n + 0.35 * c)); } /* in the cruise the rifle swings up to point ahead */
    const thrust = clamp(0.35 + sp / 80 + al * 0.012, 0.4, 1.7); m.flame.scale.set(1, thrust * rand(0.85, 1.1), 1); m.jet.scale.setScalar(0.55 + thrust * 0.45);
    if (sp > 45 && Math.random() < (LOW_END ? 0.2 : 0.5)) { const q = WING.tmp2.set(0, -1.6, -0.35).applyQuaternion(m.g.quaternion); FXA.spawn(m.pos.x + q.x, m.pos.y + q.y, m.pos.z + q.z, m.vel.x * 0.2, m.vel.y * 0.2, m.vel.z * 0.2, 0.3, 0.28, 0.06, m.glow[0] * 0.5, m.glow[1] * 0.5, m.glow[2] * 0.5, m.glow[0] * 0.15, m.glow[1] * 0.15, m.glow[2] * 0.15, 0.8, 0, 0); }
    if (m.leave > 0 || !pe || !pe.alive) continue;
    /* targets */
    if ((m.pickT -= dt) <= 0 || !m.tgt || !m.tgt.e.alive || m.tgt.e.downed || m.tgt.e.pos.distanceTo(P) > 280) {
      m.pickT = 1.2; threats = threats || wingThreats(pe, 240);
      taken.delete(m.tgt && m.tgt.e); m.tgt = threats.find(o => !taken.has(o.e)) || threats[0] || null; if (m.tgt) taken.add(m.tgt.e);
    }
    if (!m.tgt) continue;
    /* bursts of bolts, and now and then a missile into something armoured */
    if (m.burst > 0) { if ((m.shotT -= dt) <= 0) { m.shotT = 0.11; m.burst--; wingFire(m, pe); if (!m.burst) m.coolT = rand(0.7, 1.3); } }
    else if ((m.coolT -= dt) <= 0) m.burst = 5;
    if ((m.misT -= dt) <= 0) { m.misT = rand(5, 7); if (m.tgt.e.kind !== 'soldier') wingMissile(m, pe); }
  }
}
{ const _gt = godTick; godTick = function (dt) { _gt(dt); wingTick(dt); }; }
