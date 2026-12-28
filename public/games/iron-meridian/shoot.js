'use strict';
/* ===================== IRON MERIDIAN · SHOOT: a hold-to-fire button =====================
   Hold SHOOT and the Hero fires force bolts from his gauntlets at the crosshair, about eight a second, on foot or in
   the air. Riding in the back of a squad truck, SHOOT works the roof gun instead. On a keyboard, hold G. (Left click
   is still the laser eyes; F is still the Force.) */
const SHOOT = { on: false, cd: 0, side: 1 };
const _shA = new V3(), _shB = new V3(), _shD = new V3();
function shootTick(dt) {
  const pe = PLAYER.ent; SHOOT.cd -= dt;
  const live = SHOOT.on && GAME.state === 'play' && pe && pe.alive && !pe.downed;
  if (pe && pe.mount && pe.mount.kind === 'transport') { mouse.b[0] = !!live; return; } /* the roof gun reads the mouse button */
  if (!live || SHOOT.cd > 0 || pe.mount || POW.tk) return;
  SHOOT.cd = 0.12; SHOOT.side = -SHOOT.side;
  camDir(_shD); const r = rayCast(camera.position, _shD, 900, pe, pe.team);
  _shB.copy(r.point);
  const yaw = Math.atan2(_shD.x, _shD.z); /* out of the leading gauntlet, alternating hands */
  _shA.set(pe.pos.x + Math.cos(yaw) * 0.45 * SHOOT.side + Math.sin(yaw) * 0.6, pe.pos.y + 1.35, pe.pos.z - Math.sin(yaw) * 0.45 * SHOOT.side + Math.cos(yaw) * 0.6);
  fireProj({ from: _shA, to: _shB, maxDist: 900, speed: 720, kind: 'bolt', team: pe.team, src: pe, dmg: 32, splash: 1.6, w: 0.2, len: 8, color: [1.4, 2.6, 4.2], fx: 0.5 });
  fxMuzzle(_shA, [1.4, 2.6, 4.2]);
}
{ const _up = updatePlayer; updatePlayer = function (dt) { _up(dt); shootTick(dt); }; }
addEventListener('keydown', e => { if (e.code === 'KeyG') SHOOT.on = true; });
addEventListener('keyup', e => { if (e.code === 'KeyG') { SHOOT.on = false; if (PLAYER.ent && PLAYER.ent.mount) mouse.b[0] = false; } });
addEventListener('blur', () => { SHOOT.on = false; });
{
  const st = document.createElement('style');
  st.textContent = `#tShoot{right:calc(108px + env(safe-area-inset-right,0px));bottom:calc(196px + env(safe-area-inset-bottom,0px));width:74px!important;height:74px!important;font-size:12px!important;border-color:rgba(255,93,61,.7)!important;background:rgba(40,10,6,.5)!important}
#tShoot.on{background:rgba(255,93,61,.4)!important}
@media (max-height:500px){#tShoot{width:62px!important;height:62px!important;right:calc(88px + env(safe-area-inset-right,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px))}}`;
  document.head.appendChild(st);
  const touch = document.getElementById('touch');
  if (touch) {
    const b = document.createElement('div'); b.className = 'tb'; b.id = 'tShoot'; b.textContent = 'SHOOT'; touch.appendChild(b);
    let id = null;
    b.addEventListener('touchstart', e => { e.preventDefault(); id = e.changedTouches[0].identifier; SHOOT.on = true; b.classList.add('on'); }, { passive: false });
    const end = e => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; SHOOT.on = false; b.classList.remove('on'); if (PLAYER.ent && PLAYER.ent.mount) mouse.b[0] = false; } };
    b.addEventListener('touchend', end); b.addEventListener('touchcancel', end);
  }
}
