'use strict';
/* ===================== IRON MERIDIAN · jump, and riding the convoy =====================
   JUMP (the button left of BOOST, or the J key): a hero's leap, nearly 4 m straight up, carrying whatever speed you
   have. High enough to land on a parked truck's height of wall, or a low ledge. */
const JUMP = { req: 0, V: 13, cd: 0, coy: 0 }; /* coy: coyote time, a short grace after stepping off an edge */
window.addEventListener('keydown', e => { if (e.code === 'KeyJ' && !e.repeat) JUMP.req = 0.2; });
{
  const el = document.getElementById('tJump');
  if (el) el.addEventListener('touchstart', e => { e.preventDefault(); JUMP.req = 0.25; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 160); }, { passive: false });
  const _up = updatePlayer;
  updatePlayer = function (dt) {
    const P = PLAYER, pe = P.ent; JUMP.cd -= dt;
    if (JUMP.req > 0) { JUMP.req -= dt;
      if (JUMP.cd <= 0 && GAME.state === 'play' && pe && pe.alive && pe.kind === 'soldier' && !pe.mount && (P.grounded || JUMP.coy > 0) && !P.pod && !POW.fly && !MOB.mantle) {
        JUMP.req = 0; JUMP.coy = 0; JUMP.cd = 0.35; P.vy = JUMP.V; P.grounded = false; pe.pos.y += 0.05; if (MOB.slide > 0) MOB.slide = 0;
        fxDust(pe.pos, 4, 1.5, 3); snd('stomp', null, 0.25);
      } }
    _up(dt);
    if (PLAYER.grounded) JUMP.coy = 0.14; else JUMP.coy -= dt; /* still jumpable for 0.14 s after running off a ledge */
  };
}
