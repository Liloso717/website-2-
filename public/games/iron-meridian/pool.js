'use strict';
/* ===================== IRON MERIDIAN · the squad war: Orange against Purple ===================== */
// No civilians and nobody to rescue: two sides, and the only thing that counts is putting the other squads down.
//  · TAKEDOWN · a soldier put down for good is a point for the other side. A vehicle only counts, for three, when you wreck it.
//  · WIN      · first side to POOL.WIN points, or the last one with soldiers standing, or whoever leads when the clock
//               runs out.
//  · PUSH     · every so often a side masses on a district: a beacon goes up, both sides are told, and they converge.
//  · DOWNED   · a downed teammate gets back up if you stay beside them for a moment.
const POOL = { WIN: 100, pts: { 1: 0, 2: 0 }, raid: null, focusT: 8, hudT: 0, el: null, over: false, autoT: 0, autoKey: null };
/* the beacon is built once and parked out of sight: a push only moves and recolours it */
POOL.raidM = (() => { const m = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 120, 14, 1, true).translate(0, 60, 0), basic(new T.Color(0.4, 1.6, 3.4), { transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide })); m.castShadow = false; m.visible = false; scene.add(m); return m; })();
function poolReset() { POOL.pts[1] = POOL.pts[2] = 0; POOL.raid = null; POOL.over = false; POOL.raidM.visible = false; }
/* ---------- the count ---------- */
{
  const _pk = Ent.prototype.killed;
  Ent.prototype.killed = function (src, type) {
    const r = _pk.call(this, src, type);
    if (!this._scored && (this.team === 1 || this.team === 2) && this.kind !== 'capital' && this.kind !== 'shieldgen' && (GAME.state === 'play' || GAME.state === 'dead' || GAME.state === 'spectate') && !POOL.over && WARS.over <= 0) {
      const t = 3 - this.team, mine = src && (src.isPlayer || src === PLAYER.ent), n = this.kind === 'soldier' ? 1 : mine && t === 1 ? 3 : 0; if (!n) return r;
      this._scored = !this.isPlayer; POOL.pts[t] += n; POOL.hudT = 0;
      if (n > 1) poolChip(`${TEAM[t].name} +${n} · ${this.kind === 'tank' ? 'tank' : 'machine'} destroyed`, t === 1 ? 'b' : 'r');
    }
    return r;
  };
}
/* ---------- raids: one button, a beacon, both sides warned ---------- */
function raidCall(cp, team, by) {
  if (!cp || POOL.raid) return false;
  const R = POOL.raid = { cp, team, t: 15, phase: 'fill', n: team === 1 ? 1 : 3, by: by || null };
  if (team === 1) POOL.raidM.material.color.setRGB(3.4, 1.3, 0.2); else POOL.raidM.material.color.setRGB(1.6, 0.5, 3.4);
  POOL.raidM.position.copy(cp.pos); POOL.raidM.visible = true; R.m = POOL.raidM;
  const kind = team === 1 ? (cp.owner === 2 ? 'Assault' : 'Push') : (cp.owner === 1 ? 'Breach' : 'Ambush');
  R.kind = kind;
  if (by && by.isPlayer) { comms('You', `${kind} on ${cp.name}! All squads, on me!`, 'b'); for (const ft of CMD.teams) ft.mode = 'follow'; }
  banner(`${kind} · ${cp.name}`, team === 1 ? 'Orange squads are massing. Join them' : 'Purple squads are massing. Get there', TEAM_CSS[team]);
  comms(team === 1 ? 'Orange net' : null, `${TEAM[team].name} squads are going for ${cp.name}.`, team === 1 ? 'b' : 'cmd');
  snd('big', null, 0.5);
  return true;
}
function raidTick(dt) {
  const R = POOL.raid; if (!R) return;
  R.t -= dt; R.m.material.opacity = 0.16 + Math.sin(TIME * 4) * 0.08;
  if (R.phase === 'fill') {
    let n = 0; for (const e of ENTS) if (e.alive && e.kind === 'soldier' && e.team === R.team && e.pos.distanceToSquared(R.cp.pos) < 40000) n++;
    R.n = Math.min(8, n);
    if (R.t <= 0) { R.phase = 'live'; R.t = 90; focusOn(R.cp, `${R.kind} on ${R.cp.name} — ${TEAM[R.team].short} are going in.`); snd('big', null, 0.7); }
  } else if (R.t <= 0) { POOL.raidM.visible = false; POOL.raid = null; }
}
/* ---------- where the fight belongs: somewhere worth taking, not always the same place ---------- */
function focusPick() {
  let best = CPS[0], bs = -1; const cur = THEATRE.cur && THEATRE.cur.cp;
  for (const c of CPS) { const s = rand(0, 1) + (c.contested ? 0.6 : 0) + (c.owner === 2 ? 0.45 : c.owner === 1 ? 0.15 : 0.3) - (c === cur ? 0.7 : 0); if (s > bs) { bs = s; best = c; } }
  return best;
}
/* ---------- a downed teammate: stay beside them, on foot, and they get back up ---------- */
function poolAuto(dt) {
  const pe = PLAYER.ent;
  if (GAME.state !== 'play' || !pe || !pe.alive || pe.kind !== 'soldier' || pe.mount || (typeof POW !== 'undefined' && POW.fly)) { POOL.autoT = 0; POOL.autoKey = null; return; }
  const f = ENTS.find(x => x.downed && x.team === 1 && x.pos.distanceTo(pe.pos) < 2.8); if (!f) { POOL.autoT = 0; POOL.autoKey = null; return; }
  if (f !== POOL.autoKey) { POOL.autoKey = f; POOL.autoT = 0; }
  if ((POOL.autoT += dt) < 1.2) return;
  POOL.autoT = 0; POOL.autoKey = null; if (f.reviver) f.reviver.revTgt = null; f.revive(pe);
}
/* ---------- HUD ---------- */
function poolChip(text, cls) {
  if (!POOL.el) return; const f = POOL.el.querySelector('.pfeed'); if (!f) return;
  const d = document.createElement('div'); d.className = 'pc ' + (cls || ''); d.textContent = text; f.insertBefore(d, f.firstChild);
  while (f.children.length > 3) f.lastChild.remove(); setTimeout(() => d.remove(), 4200);
}
const catLine = () => '';
function poolHud() {
  if (!POOL.el) { POOL.el = document.createElement('div'); POOL.el.id = 'pool'; POOL.el.innerHTML = '<div class="pbar"><u class="pe"></u><u class="pl"></u><i></i></div><div class="pn"><b class="e"></b><span class="mid"></span><b class="l"></b></div><div class="pfeed"></div>'; document.body.appendChild(POOL.el); }
  const el = POOL.el, a = POOL.pts[1], b = POOL.pts[2];
  el.style.display = GAME.state === 'play' || GAME.state === 'spectate' ? '' : 'none';
  el.querySelector('.pe').style.width = Math.min(50, a / POOL.WIN * 50) + '%'; el.querySelector('.pl').style.width = Math.min(50, b / POOL.WIN * 50) + '%';
  setText(el.querySelector('.e'), `Orange ${a}`); setText(el.querySelector('.l'), `${b} Purple`); setText(el.querySelector('.mid'), `first to ${POOL.WIN}`);
}
/* ---------- per frame ---------- */
function updatePool(dt) {
  if (GAME.state === 'end' || GAME.state === 'showcase') return;
  if (!POOL.over && WARS.over <= 0 && GAME.state !== 'menu') {
    const a = POOL.pts[1], b = POOL.pts[2];
    if (a >= POOL.WIN || b >= POOL.WIN) { POOL.over = true; endWar(a >= b ? 1 : 2, `${Math.max(a, b)} to ${Math.min(a, b)}`); }
    else if (WARS.t <= 1 && a !== b) { POOL.over = true; endWar(a > b ? 1 : 2, `Time. ${Math.max(a, b)} to ${Math.min(a, b)}`); }
  }
  poolAuto(dt); raidTick(dt);
  if ((POOL.focusT -= dt) <= 0) { POOL.focusT = 45; if (!POOL.raid) { const c = focusPick(); if (THEATRE.cur && THEATRE.cur.cp !== c) raidCall(c, Math.random() < 0.5 ? 2 : 1, null); } }
  if ((POOL.hudT -= dt) <= 0) { POOL.hudT = 0.3; poolHud(); }
}
{ const _pw = newWar; newWar = function () { _pw.apply(this, arguments); poolReset(); focusOn(focusPick(), 'A new war. Orange against Purple.'); }; }
