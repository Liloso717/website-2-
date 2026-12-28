/* WEAPON WHEEL · one pad replaces the seven power pads, so the screen stays clear.
   Phone: the WHEEL pad shows the equipped power. Tap it to use that power (Laser: hold to burn).
          Hold or drag from the pad and the wheel opens; slide your thumb toward a power and let go to equip it.
   Keyboard: hold Q, move the mouse toward a power, let go to use it. Keys 1–7 still work as before.
   The keyboard ability bar is hidden in the minimal HUD, since the wheel covers it. */
(function () {
  const ICON = { T: '&#127744;', H: '&#9775;', U: '&#9732;', L: '&#9889;', A: '&#9992;', E: '&#9673;', M: '&#9733;' };
  const COL = { T: '#7cd4ff', H: '#9fb8ff', U: '#ffb070', L: '#ffe066', A: '#9be37a', E: '#ff8a6a', M: '#ff9a4a' };
  const W = { items: [], eq: 0, open: false, sel: -1, el: null, segs: [], mid: null, pad: null, key: false, mx: 0, my: 0 };
  window.WHEEL = W;

  const st = document.createElement('style');
  st.textContent = `
#touch #tP1,#touch #tP2,#touch #tP3,#touch #tP4,#touch #tP5,#touch #tP6,#touch #tP7{display:none!important}
body.mui #abil{display:none!important}
#wheel{position:fixed;left:50%;top:50%;z-index:30;width:min(76vmin,340px);height:min(76vmin,340px);transform:translate(-50%,-50%) scale(.86);opacity:0;pointer-events:none;transition:opacity .12s,transform .16s cubic-bezier(.16,1,.3,1)}
#wheel.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
#wheel .ring{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(8,9,11,.82) 28%,rgba(236,230,217,.14) 29%,rgba(8,9,11,.78) 30%,rgba(8,9,11,.78) 70%,rgba(8,9,11,.35) 71%);border:1px solid rgba(236,230,217,.18)}
#wheel .sg{position:absolute;width:76px;height:64px;margin:-32px 0 0 -38px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border-radius:12px;color:var(--ink);font:700 10px/1.1 var(--display);letter-spacing:.1em;text-transform:uppercase;text-align:center;transition:background .1s,transform .1s}
#wheel .sg b{font:400 24px/1 system-ui,sans-serif}
#wheel .sg small{font:700 10px var(--mono);color:var(--dim);height:10px}
#wheel .sg.cd{opacity:.45}
#wheel .sg.eq{box-shadow:inset 0 0 0 1px rgba(236,230,217,.35)}
#wheel .sg.sel{background:rgba(255,181,71,.24);transform:scale(1.14);box-shadow:inset 0 0 0 2px var(--amber)}
#wheel .mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:38%;text-align:center;color:var(--ink);font:800 15px/1.1 var(--display);letter-spacing:.08em;text-transform:uppercase}
#wheel .mid small{display:block;margin-top:4px;font:600 9px/1.3 var(--body);letter-spacing:.14em;color:var(--dim)}
#tWheel{right:calc(26px + env(safe-area-inset-right,0px));bottom:calc(124px + env(safe-area-inset-bottom,0px));width:76px!important;height:76px!important;font-size:9px!important;letter-spacing:.06em;text-transform:uppercase;border-color:rgba(255,181,71,.55)!important;background:rgba(14,18,26,.55)!important;flex-direction:column}
#tWheel b{display:block;font:400 24px/1 system-ui,sans-serif;margin-bottom:1px}
#tWheel.cd{opacity:.5} #tWheel.cd::after{content:attr(data-cd) 's';position:absolute;top:-15px;left:0;right:0;font:700 10px var(--mono);color:var(--dim);text-align:center}
#tWheel::before{content:"";position:absolute;inset:-5px;border-radius:50%;border:1px dashed rgba(255,181,71,.35)}
@media (max-height:500px){#tWheel{width:62px!important;height:62px!important;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(96px + env(safe-area-inset-bottom,0px))}#tWheel b{font-size:19px}}
#touch #tZoom{right:calc(112px + env(safe-area-inset-right,0px))!important;bottom:calc(112px + env(safe-area-inset-bottom,0px))!important}
@media (max-height:500px){#touch #tZoom{right:calc(86px + env(safe-area-inset-right,0px))!important;bottom:calc(90px + env(safe-area-inset-bottom,0px))!important}}
@media (pointer:coarse){#wheel .mid small.kb{display:none}}
@media (pointer:fine){#wheel .mid small.tc{display:none}}`;
  document.head.appendChild(st);

  function build() {
    if (typeof KIT === 'undefined') return false;
    W.items = KIT.map(([slot, name, k]) => ({ slot, name, code: 'Digit' + k, laser: slot === 'E' }));
    const el = document.createElement('div'); el.id = 'wheel';
    el.innerHTML = '<div class="ring"></div><div class="mid"></div>';
    document.body.appendChild(el); W.el = el; W.mid = el.querySelector('.mid');
    const n = W.items.length;
    W.items.forEach((it, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n, s = document.createElement('div');
      s.className = 'sg'; s.style.left = (50 + Math.cos(a) * 36) + '%'; s.style.top = (50 + Math.sin(a) * 36) + '%';
      s.innerHTML = `<b style="color:${COL[it.slot] || '#fff'}">${ICON[it.slot] || '&#9679;'}</b>${it.name}<small></small>`;
      el.appendChild(s); W.segs.push(s);
    });
    const touch = document.getElementById('touch');
    if (touch) { const p = document.createElement('div'); p.className = 'tb pw'; p.id = 'tWheel'; touch.appendChild(p); W.pad = p; padWire(p); }
    paint(); setInterval(paint, 200);
    return true;
  }
  const cd = it => (typeof GOD !== 'undefined' && GOD.cd[it.slot]) || 0;
  function paint() {
    const n = W.items.length; if (!n) return;
    W.segs.forEach((s, i) => { const c = cd(W.items[i]); s.classList.toggle('cd', c > 0.05 && !W.items[i].laser); s.classList.toggle('sel', i === W.sel); s.classList.toggle('eq', i === W.eq); s.lastChild.textContent = c > 0.05 && !W.items[i].laser ? Math.ceil(c) + 's' : ''; });
    const it = W.items[W.sel >= 0 ? W.sel : W.eq];
    W.mid.innerHTML = `${it.name}<small class="tc">${W.sel >= 0 ? 'let go to equip' : 'slide to a power'}</small><small class="kb">${W.sel >= 0 ? 'let go to use' : 'move the mouse to a power'}</small>`;
    if (W.pad) { const e = W.items[W.eq], c = cd(e); W.pad.innerHTML = `<b style="color:${COL[e.slot] || '#fff'}">${ICON[e.slot] || '&#9679;'}</b>${e.laser ? 'HOLD' : e.name.split(' ')[0]}`;
      W.pad.classList.toggle('cd', c > 0.05 && !e.laser); W.pad.dataset.cd = c > 0.05 ? Math.ceil(c) : '';
      W.pad.classList.toggle('on', !!(e.laser && typeof LZ !== 'undefined' && LZ.on)); }
  }
  function show(on) { W.open = on; W.el.classList.toggle('on', on); if (!on) W.sel = -1; paint(); }
  function pick(dx, dy, dead) { /* the segment the drag points at, or none inside the dead zone */
    if (Math.hypot(dx, dy) < dead) return -1; const n = W.items.length;
    let a = Math.atan2(dy, dx) + Math.PI / 2; a = (a % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    return Math.round(a / (2 * Math.PI / n)) % n;
  }
  function fire(it) { /* replays the power's key, so the wheel shares the keyboard's code path */
    dispatchEvent(new KeyboardEvent('keydown', { code: it.code })); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', { code: it.code })), 140);
  }

  function padWire(p) {
    let id = null, sx = 0, sy = 0, t0 = 0, timer = 0, lz = false;
    p.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; id = t.identifier; sx = t.clientX; sy = t.clientY; t0 = performance.now();
      const it = W.items[W.eq]; lz = it.laser && typeof LZ !== 'undefined'; if (lz) LZ.hold.touch = true;
      clearTimeout(timer); if (!lz) timer = setTimeout(() => { if (id !== null) show(true); }, 260); }, { passive: false });
    p.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier !== id) continue;
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (!W.open && Math.hypot(dx, dy) > 18) { if (lz) { LZ.hold.touch = false; lz = false; } clearTimeout(timer); show(true); }
      if (W.open) { const s = pick(dx, dy, 22); if (s !== W.sel) { W.sel = s; paint(); } } } }, { passive: false });
    const end = e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier !== id) continue; id = null; clearTimeout(timer);
      if (lz) { LZ.hold.touch = false; lz = false; }
      if (W.open) { if (W.sel >= 0) W.eq = W.sel; show(false); }
      else if (performance.now() - t0 < 260 && !W.items[W.eq].laser) fire(W.items[W.eq]); } };
    p.addEventListener('touchend', end, { passive: false }); p.addEventListener('touchcancel', end, { passive: false });
  }

  /* keyboard: hold Q, point with the mouse, let go */
  const playing = () => typeof GAME !== 'undefined' && GAME.state === 'play';
  addEventListener('keydown', e => { if (e.code !== 'KeyQ' || e.repeat || !W.el || !playing()) return; W.key = true; W.mx = W.my = 0; show(true); });
  addEventListener('keyup', e => { if (e.code !== 'KeyQ' || !W.key) return; W.key = false;
    const it = W.sel >= 0 ? W.items[W.sel] : null; if (it) W.eq = W.sel; show(false);
    if (it && !it.laser) fire(it); });
  addEventListener('mousemove', e => { if (!W.key || !W.open) return; /* the camera holds still while you choose */
    e.stopImmediatePropagation(); W.mx += e.movementX || 0; W.my += e.movementY || 0;
    const r = Math.hypot(W.mx, W.my); if (r > 140) { W.mx *= 140 / r; W.my *= 140 / r; }
    const s = pick(W.mx, W.my, 30); if (s !== W.sel) { W.sel = s; paint(); } }, true);
  addEventListener('blur', () => { if (W.key) { W.key = false; show(false); } });

  if (!build()) addEventListener('load', build);
})();
