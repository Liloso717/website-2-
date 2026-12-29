/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Iron Meridian spectate: an AI-vs-AI battle that plays itself on the man
 * cave TV, like a sports broadcast left on in the background. Visual only —
 * it never makes a sound. Lightweight 2D sim drawn to the TV's canvas
 * texture at a modest frame rate; pauses whenever the house is closed.
 */

export interface SpectateUnit {
  team: 0 | 1;
  x: number;
  y: number;
  hp: number;
  alive: boolean;
  respawn: number;
  shootIn: number;
  flash: number;
  lane: number;
}

export interface SpectateState {
  units: SpectateUnit[];
  tracers: { x0: number; y0: number; x1: number; y1: number; life: number; team: 0 | 1 }[];
  score: [number, number];
  round: number;
  clock: number;
  banner: string;
  bannerT: number;
  time: number;
}

const TEAM_COLORS = ['#F97316', '#A855F7'] as const;
const TEAM_NAMES = ['ORANGE', 'PURPLE'] as const;
const PER_TEAM = 5;
const ROUND_SECONDS = 75;
const WIN_SCORE = 12;

function spawn(team: 0 | 1, i: number): SpectateUnit {
  return {
    team,
    x: team === 0 ? 0.08 + (i % 2) * 0.05 : 0.92 - (i % 2) * 0.05,
    y: 0.3 + i * 0.13,
    hp: 100,
    alive: true,
    respawn: 0,
    shootIn: 0.4 + Math.random() * 1.2,
    flash: 0,
    lane: 0.26 + i * 0.13,
  };
}

export function createSpectateBattle() {
  const state: SpectateState = {
    units: [],
    tracers: [],
    score: [0, 0],
    round: 1,
    clock: ROUND_SECONDS,
    banner: 'ROUND 1',
    bannerT: 2.2,
    time: 0,
  };
  const resetRound = (banner: string) => {
    state.units = [
      ...Array.from({ length: PER_TEAM }, (_, i) => spawn(0, i)),
      ...Array.from({ length: PER_TEAM }, (_, i) => spawn(1, i)),
    ];
    state.tracers = [];
    state.clock = ROUND_SECONDS;
    state.banner = banner;
    state.bannerT = 2.2;
  };
  resetRound('ROUND 1');

  const step = (dt: number) => {
    state.time += dt;
    if (state.bannerT > 0) state.bannerT -= dt;
    state.clock -= dt;
    if (state.clock <= 0 || state.score[0] >= WIN_SCORE || state.score[1] >= WIN_SCORE) {
      const winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
      state.round += 1;
      state.score = [0, 0];
      resetRound(winner === null ? `ROUND ${state.round}` : `${TEAM_NAMES[winner]} TAKES IT · ROUND ${state.round}`);
      return;
    }
    for (const t of state.tracers) t.life -= dt;
    state.tracers = state.tracers.filter((t) => t.life > 0);
    for (const u of state.units) {
      u.flash = Math.max(0, u.flash - dt * 6);
      if (!u.alive) {
        u.respawn -= dt;
        if (u.respawn <= 0) Object.assign(u, spawn(u.team, state.units.indexOf(u) % PER_TEAM));
        continue;
      }
      const foes = state.units.filter((f) => f.team !== u.team && f.alive);
      if (!foes.length) continue;
      const target = foes.reduce((best, f) =>
        Math.hypot(f.x - u.x, f.y - u.y) < Math.hypot(best.x - u.x, best.y - u.y) ? f : best
      );
      const dx = target.x - u.x;
      const dy = target.y - u.y;
      const dist = Math.hypot(dx, dy);
      // Advance to firing range, strafe along the lane, keep some spacing
      const want = 0.34;
      const dir = dist > want ? 1 : dist < want - 0.12 ? -0.6 : 0;
      u.x += (dx / (dist || 1)) * dir * 0.055 * dt;
      u.y += ((u.lane + Math.sin(state.time * 0.7 + u.lane * 9) * 0.035 - u.y) * 0.8 + (dy / (dist || 1)) * dir * 0.02) * dt;
      u.x = Math.max(0.04, Math.min(0.96, u.x));
      u.y = Math.max(0.18, Math.min(0.88, u.y));
      u.shootIn -= dt;
      if (u.shootIn <= 0 && dist < 0.55) {
        u.shootIn = 0.55 + Math.random() * 0.9;
        const hit = Math.random() < 0.62;
        const tx = target.x + (hit ? 0 : (Math.random() - 0.5) * 0.09);
        const ty = target.y + (hit ? 0 : (Math.random() - 0.5) * 0.09);
        state.tracers.push({ x0: u.x, y0: u.y, x1: tx, y1: ty, life: 0.09, team: u.team });
        if (hit) {
          target.hp -= 9 + Math.random() * 16;
          target.flash = 1;
          if (target.hp <= 0 && target.alive) {
            target.alive = false;
            target.respawn = 2.6;
            state.score[u.team] += 1;
          }
        }
      }
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    // Arena: dusk battlefield with a meridian line down the middle
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#141B2E');
    sky.addColorStop(0.62, '#27314D');
    sky.addColorStop(1, '#0D1119');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 26; i++) {
      ctx.fillRect(((i * 173) % 100) / 100 * w, ((i * 89) % 40) / 100 * h, 2, 2);
    }
    // Ground + cover blocks
    ctx.fillStyle = '#1B2436';
    ctx.fillRect(0, h * 0.9, w, h * 0.1);
    ctx.fillStyle = '#2E3B57';
    const blocks: [number, number, number][] = [[0.22, 0.52, 0.07], [0.46, 0.34, 0.08], [0.7, 0.58, 0.07], [0.34, 0.76, 0.06], [0.6, 0.78, 0.06]];
    for (const [bx, by, bw] of blocks) ctx.fillRect(bx * w, by * h, bw * w, h * 0.045);
    ctx.strokeStyle = 'rgba(244,212,130,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.14);
    ctx.lineTo(w / 2, h * 0.9);
    ctx.stroke();
    ctx.setLineDash([]);

    // Tracers under the fighters
    for (const t of state.tracers) {
      ctx.strokeStyle = t.team === 0 ? 'rgba(251,146,60,0.9)' : 'rgba(192,132,252,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x0 * w, t.y0 * h);
      ctx.lineTo(t.x1 * w, t.y1 * h);
      ctx.stroke();
    }

    // Fighters: little soldiers with team colours and health bars
    for (const u of state.units) {
      const x = u.x * w;
      const y = u.y * h;
      const s = h * 0.052;
      ctx.save();
      ctx.translate(x, y);
      if (!u.alive) {
        ctx.rotate(u.team === 0 ? -Math.PI / 2.2 : Math.PI / 2.2);
        ctx.globalAlpha = 0.45;
      }
      const bob = u.alive ? Math.sin(state.time * 7 + u.lane * 20) * s * 0.06 : 0;
      ctx.translate(0, bob);
      ctx.fillStyle = u.flash > 0.4 ? '#FFFFFF' : TEAM_COLORS[u.team];
      // legs, body, head, gun toward the other side
      ctx.fillRect(-s * 0.32, s * 0.28, s * 0.24, s * 0.62);
      ctx.fillRect(s * 0.1, s * 0.28, s * 0.24, s * 0.62);
      ctx.fillRect(-s * 0.42, -s * 0.55, s * 0.84, s * 0.9);
      ctx.fillStyle = '#E8B98A';
      ctx.beginPath();
      ctx.arc(0, -s * 0.82, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = TEAM_COLORS[u.team];
      ctx.fillRect(-s * 0.38, -s * 1.12, s * 0.76, s * 0.3);
      ctx.fillStyle = '#11151D';
      const gunDir = u.team === 0 ? 1 : -1;
      ctx.fillRect(gunDir > 0 ? s * 0.3 : -s * 1.15, -s * 0.34, s * 0.85, s * 0.16);
      ctx.restore();
      if (u.alive) {
        const bw = s * 1.7;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(x - bw / 2, y - s * 1.55, bw, 4);
        ctx.fillStyle = u.hp > 35 ? '#4ADE80' : '#F87171';
        ctx.fillRect(x - bw / 2, y - s * 1.55, (bw * Math.max(0, u.hp)) / 100, 4);
      }
    }

    // Broadcast overlay: score bug, SPECTATE tag, round banner
    ctx.fillStyle = 'rgba(5,10,16,0.82)';
    ctx.fillRect(0, 0, w, h * 0.115);
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(h * 0.052)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAM_COLORS[0];
    ctx.fillText(`ORANGE ${state.score[0]}`, w * 0.03, h * 0.058);
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAM_COLORS[1];
    ctx.fillText(`${state.score[1]} PURPLE`, w * 0.97, h * 0.058);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4D482';
    ctx.font = `900 ${Math.round(h * 0.046)}px system-ui, sans-serif`;
    ctx.fillText('IRON MERIDIAN', w / 2, h * 0.04);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(h * 0.034)}px system-ui, sans-serif`;
    const mins = Math.max(0, Math.floor(state.clock / 60));
    const secs = Math.max(0, Math.floor(state.clock % 60));
    ctx.fillText(`ROUND ${state.round} · ${mins}:${String(secs).padStart(2, '0')}`, w / 2, h * 0.085);
    // SPECTATE bug, bottom right like a broadcast
    ctx.fillStyle = 'rgba(225,29,46,0.92)';
    const bugW = w * 0.17;
    ctx.fillRect(w - bugW - 10, h - h * 0.085 - 8, bugW, h * 0.085);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(h * 0.04)}px system-ui, sans-serif`;
    ctx.fillText('● SPECTATE', w - bugW / 2 - 10, h - h * 0.042 - 8);
    if (state.bannerT > 0) {
      ctx.fillStyle = `rgba(5,10,16,${Math.min(0.55, state.bannerT * 0.4)})`;
      ctx.fillRect(0, h * 0.4, w, h * 0.17);
      ctx.fillStyle = '#F4D482';
      ctx.font = `900 ${Math.round(h * 0.085)}px system-ui, sans-serif`;
      ctx.fillText(state.banner, w / 2, h * 0.485);
    }
  };

  return { state, step, draw };
}
