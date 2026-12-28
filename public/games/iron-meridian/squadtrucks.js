'use strict';
/* ===================== IRON MERIDIAN · squad trucks: each squad rides to the fight together =====================
   The company is three squads of eight: Alpha, Bravo and Charlie. Each squad has its own 12-seat, self-driving truck. The two old motor-pool trucks are retired.
   · When a squad's spot (where squadnav.js sends it: the objective, or you) is more than 110 m from the squad, the
     truck pulls up, the squad piles in, and it drives them there, dropping them 30 m short.
   · Close in, the truck parks a little behind its squad and waits.
   · You can ride along: walk up to any squad truck and tap RIDE (or press E). You ride in the back. Tap OFF, JUMP, FLY or E to get out; the squad climbs out with you.
   · A truck that is destroyed is replaced at the squad 30 s later. */
const SQT = { cars: {}, dead: {}, t: 0, far: 110, drop: 30 };
MOTOR.cars.length = 0; MOTOR.caps.length = 0; MOTOR.dead.length = 0; /* the squad trucks replace the motor pool */

function sqtCenter(ft) {
  let n = 0, x = 0, z = 0; for (const s of ft.m) if (s.alive && !s.downed && !s.mount) { x += s.pos.x; z += s.pos.z; n++; }
  return n ? { x: x / n, z: z / n, n } : null;
}
function sqtSpawn(ft) {
  const c = sqtCenter(ft) || { x: ft.anchor.x, z: ft.anchor.z }, back = 22, y = ft.yaw;
  const q = landNear(c.x - Math.sin(y) * back + (ft.off[0] || 0), c.z - Math.cos(y) * back, 30); pushOut(q, 5);
  const t = spawnTransport(12, 1, q, y + Math.PI); t.sqt = ft; t.name = `${ft.id} truck`; t.state = 'park'; t.stT = 0;
  const dmg = t.damage.bind(t); t.damage = (a, src, ty, ...r) => ty === 'crash' ? 0 : dmg(a, src, ty, ...r); /* bumps don't wreck it; enemy fire still does */
  SQT.cars[ft.id] = t; return t;
}
const sqtAboard = (t, s) => t.riders.indexOf(s) > 0;
/* hover trucks glide over cover (sandbags, crates, barriers): only real buildings stop them */
const sqtSolid = v => { const b = buildingAt(v); return b && !b.cover ? b : null; };
function sqtDriveCall(t, thr, steer, dt) {
  const ba = buildingAt; buildingAt = sqtSolid._raw || (sqtSolid._raw = v => { const b = ba(v); return b && !b.cover ? b : null; });
  try { t.drive(dt, thr, steer, false); } finally { buildingAt = ba; }
}
/* the first clear heading for a truck, as near the one it wants as possible: no building, no deep water, no cliff */
function sqtClear(t, want, wide) {
  const h0 = H(t.pos.x, t.pos.z);
  for (const o of wide ? [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, 3.14] : [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
    const a = want + o; let ok = true, hp = h0;
    for (const r of [3, 6, 12, 18]) { const x = t.pos.x + Math.sin(a) * r, z = t.pos.z + Math.cos(a) * r, h = H(x, z);
      if (sqtSolid(_v1.set(x, t.pos.y + 1, z)) || h < -1.5 || Math.abs(h - hp) > 4) { ok = false; break; } hp = h; }
    if (ok) return a;
  }
  return null;
}
/* drive toward a point, steering round buildings; a wedged truck pivots onto a clear heading (it hovers, so it can) */
function sqtGo(t, dt, x, z, slow) {
  if (sqtSolid(_v1.set(t.pos.x, t.pos.y + 0.5, t.pos.z))) pushOut(t.pos, t.radius + 1); /* overlapping a building: every step would be a crash, so step out first */
  const dx = x - t.pos.x, dz = z - t.pos.z, d = Math.hypot(dx, dz);
  if (d < 6) return t.drive(dt, 0, 0, false), d;
  let want = Math.atan2(dx, dz);
  if ((t.lookT = (t.lookT || 0) - dt) <= 0) { t.lookT = 0.5; const a = sqtClear(t, want); t.head = a === null ? want : a; }
  want = t.head === undefined ? want : t.head;
  t.driven = true; t.spdMul = TR_SPD[t.cap]; /* about 40 m/s flat out, no boost: a truck full of your squad drives like it */
  const blocked = sqtSolid(_v1.set(t.pos.x + Math.sin(t.yaw) * 14, t.pos.y + 1, t.pos.z + Math.cos(t.yaw) * 14)), turn = Math.abs(angDiff(t.yaw, want));
  const thr = slow ? 0.35 : blocked ? (t.speed > 12 ? -0.6 : 0.3) : turn > 1 ? 0.3 : d > 60 ? 1 : 0.55;
  sqtDriveCall(t, thr, clamp(angDiff(t.yaw, want) * 2, -1, 1), dt);
  if ((t.chk = (t.chk || 0) + dt) > 1.5) {
    const m = t.lastP ? Math.hypot(t.pos.x - t.lastP.x, t.pos.z - t.lastP.z) : 9; t.lastP = (t.lastP || new V3()).copy(t.pos); t.chk = 0;
    if (m < 3 && d > 10) {
      t.wedge = (t.wedge || 0) + 1; const a = sqtClear(t, Math.atan2(dx, dz), t.wedge >= 2);
      if (a !== null) { t.yaw = a; t.head = a; t.speed = 12; t.lookT = 1.5; }
      if (t.wedge >= 4) t.giveUp = true; /* boxed in: the squad gets out and walks */
    } else t.wedge = 0;
  }
  return d;
}
function sqtDrive(t, dt) {
  const ft = t.sqt, pe = PLAYER.ent, ride = pe && pe.mount === t;
  const c = sqtCenter(ft), A = ft.anchor;
  t.stT += dt;
  if (t.state === 'park') {
    if (t.stT > 1) for (let i = 0; i < t.riders.length; i++) { const r = t.riders[i]; if (r && r.cmd) t.unseat(i); } /* nobody sits in a parked truck */
    if (c) { const y = ft.yaw, px = c.x - Math.sin(y) * 20 + (ft.off[0] || 0) * 0.6, pz = c.z - Math.cos(y) * 20; const d = Math.hypot(px - t.pos.x, pz - t.pos.z); if (d > 14) sqtGo(t, dt, px, pz, d < 40); else t.drive(dt, 0, 0, false); }
    else t.drive(dt, 0, 0, false);
    const far = c && Math.hypot(A.x - c.x, A.z - c.z) > SQT.far, fighting = ft.m.some(s => s.target && s.target.alive && s.target.pos && s.target.pos.distanceTo(s.pos) < 70);
    if ((far && !fighting && t.stT > 4) || (ride && c && Math.hypot(A.x - t.pos.x, A.z - t.pos.z) > SQT.far * 0.6)) { /* mount up */
      t.state = 'board'; t.stT = 0; t.pickup = TIME + 16;
      for (const s of ft.m) if (s.alive && !s.downed && !s.mount && !s.boardTarget) { s.boardTarget = t; s.boardT = 16; }
    }
    return;
  }
  if (t.state === 'board') {
    t.drive(dt, 0, 0, false); t.pickup = TIME + 2;
    const left = ft.m.filter(s => s.alive && !s.downed && !s.mount && s.boardTarget === t).length;
    if (left === 0 || t.stT > 15) { for (const s of ft.m) if (s.boardTarget === t) s.boardTarget = null; t.state = 'go'; t.stT = 0; t.pickup = 0; t.giveUp = false; t.wedge = 0;
      if (ft.m.some(s => sqtAboard(t, s)) && t.pos.distanceTo(camera.position) < 200) comms(`${ft.id} Lead`, ride ? 'Everyone in. Hang on, Commander!' : `${ft.id} mounted up, moving out.`, 'b'); }
    return;
  }
  if (t.state === 'go') {
    const d = sqtGo(t, dt, A.x, A.z, false);
    if (d < SQT.drop || t.stT > 90 || t.giveUp || (!ft.m.some(s => sqtAboard(t, s)) && !ride)) { t.state = 'unload'; t.stT = 0; t.giveUp = false; t.wedge = 0; }
    return;
  }
  if (t.state === 'unload') {
    t.drive(dt, 0, 0, false);
    if (t.stT > 0.6 && !t.dropped) { t.dropped = true; for (let i = 1; i < t.riders.length; i++) { const r = t.riders[i]; if (r && r.cmd) t.unseat(i); } }
    if (t.stT > 3) { t.dropped = false; t.state = 'park'; t.stT = 0; }
  }
}
/* riding in a squad truck is not leading a convoy: the convoy system would load every squad into every truck */
{ const _cl = convoyLeader; convoyLeader = function () { const L = _cl(); return L && L.sqt ? null : L; }; }
{ /* the squad trucks run their own driver logic */
  const _u = Transport.prototype.update;
  Transport.prototype.update = function (dt) {
    if (this.sqt && this.alive) {
      for (let i = 0; i < this.cap; i++) { const s = this.riders[i]; if (s && (!s.alive || s.mount !== this)) this.riders[i] = null; }
      if (this.riders[0] && this.riders[0].isPlayer) return; /* never happens: you ride in the back */
      return sqtDrive(this, dt);
    }
    return _u.call(this, dt);
  };
}
function updateSquadTrucks(dt) {
  if (GAME.state === 'menu' || (SQT.t -= dt) > 0) return; SQT.t = 1;
  for (const ft of CMD.teams) {
    const t = SQT.cars[ft.id];
    if (!t || !t.alive || t.remove) { SQT.dead[ft.id] = (SQT.dead[ft.id] || 0) + 1; if (SQT.dead[ft.id] > (t ? 30 : 2) && ft.m.length) { SQT.dead[ft.id] = 0; sqtSpawn(ft); } continue; }
  }
}
{ const _uw = updateWorld; updateWorld = function (dt) { _uw(dt); updateSquadTrucks(dt); }; }

/* ---------- riding along ---------- */
function sqtNear(pe) {
  let best = null, bd = 1e9;
  for (const id in SQT.cars) { const t = SQT.cars[id]; if (!t || !t.alive) continue; const d = t.pos.distanceTo(pe.pos); if (d < t.radius + 5 && d < bd) { bd = d; best = t; } }
  return best;
}
function sqtToggle() {
  const pe = PLAYER.ent; if (GAME.state !== 'play' || !pe || !pe.alive || PLAYER.role !== 'trooper') return;
  const m = pe.mount;
  if (m && m.sqt) { m.dismount(pe); PLAYER.camInit = false; snd('ui', null, 0.3); return; }
  if (m || POW.fly || POW.tk) return;
  const t = sqtNear(pe); if (!t) return;
  const i = t.riders.indexOf(null, 1); if (i < 0) { comms(`${t.sqt.id} Lead`, 'Truck is full, Commander.', 'b'); return; }
  t.seat(pe, i); PLAYER.yaw = t.yaw + Math.PI; PLAYER.camInit = false; PLAYER.vy = 0; snd('ui', null, 0.4);
  comms('You', `Riding with ${t.sqt.id}.`, 'b');
}
window.addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat) sqtToggle(); });
{
  const st = document.createElement('style');
  st.textContent = `#tRide{display:none;right:calc(372px + env(safe-area-inset-right,0px));bottom:calc(24px + env(safe-area-inset-bottom,0px));font-size:9px!important;border-color:rgba(255,181,71,.55)!important}
@media (max-height:500px){#tRide{right:calc(310px + env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px))}}
#tRide.on{display:grid}`;
  document.head.appendChild(st);
  const touch = document.getElementById('touch');
  if (touch) { const p = document.createElement('div'); p.className = 'tb sm'; p.id = 'tRide'; p.textContent = 'RIDE'; touch.appendChild(p);
    p.addEventListener('touchstart', e => { e.preventDefault(); sqtToggle(); }, { passive: false });
    setInterval(() => { const pe = PLAYER.ent; const on = GAME.state === 'play' && pe && pe.alive && PLAYER.role === 'trooper' && ((pe.mount && pe.mount.sqt) || (!pe.mount && !POW.fly && sqtNear(pe)));
      p.classList.toggle('on', !!on); const t = on && pe.mount && pe.mount.sqt ? 'OFF' : 'RIDE'; if (p.textContent !== t) p.textContent = t; }, 200); }
  /* jump or fly while riding: climb out first */
  const _up = updatePlayer;
  updatePlayer = function (dt) {
    const pe = PLAYER.ent;
    if (pe && pe.mount && pe.mount.sqt && (keys.Space || (typeof JUMP !== 'undefined' && JUMP.req > 0))) { keys.Space = false; if (typeof JUMP !== 'undefined') JUMP.req = 0; sqtToggle(); }
    _up(dt);
  };
  /* hint line */
  const _mh = mountHint;
  mountHint = function (pe) {
    const m = pe && pe.mount; if (m && m.sqt) return `${m.name} · ${m.riders.filter(Boolean).length}/${m.cap} aboard · ${{ park: 'parked', board: 'mounting up', go: 'driving to the fight', unload: 'dismounting' }[m.state] || ''} · OFF / E to get out`;
    if (pe && !m && PLAYER.role === 'trooper' && !POW.fly && sqtNear(pe)) return `${sqtNear(pe).name} · RIDE / E to ride along`;
    return _mh(pe);
  };
}
