// What combat mode looks like (core/trip/combat/): the light of the blows, the guard, the ring of the training ground.
// How the staff itself moves is in game/modes/staff.js. It reads the state and never changes it.

import { high } from '../heights.js';

const TAU = Math.PI * 2, clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k);
const GUARD = '#a8ecff', GOLD = '#ffe08a';

export function createCombatView(db, { D, floor, bursts, jolt, shows, rand }) {
  const arcs = [], R = (a, b) => a + rand() * (b - a); let flash = 9;
  const at = (p, up) => [p[0], p[1] + up, p[2]], color = (id) => db.modes.item[id]?.color || '#ffffff';
  /** A bright band that sweeps round the player: from which angle to which, how high, how wide. */
  const arc = (more) => arcs.push({ t: 0, life: 0.2, from: -1.2, to: 1.2, r: 2.4, up: 0.85, dip: 0, wide: 0.2, wait: 0, color: '#ffffff', ...more });
  const sparks = (p, n, c, fast = 4) => bursts.spray(n, 'spark', p, fast, fast * 0.7, () => ({ from: 0.035, to: 0.008, life: R(0.25, 0.5), pull: 9, floor: true, color: c }));

  /** What the light of each staff is made of. */
  const LIGHT = { oak: { tint: '#ffe6b0', second: '#e0a050' }, sickle: { tint: '#eaf8ff', second: '#8fc8e8' } };
  const cut = (id, e) => shows.play(id, e.pos, { yaw: e.yaw, size: e.range / 1.5, up: 1 - 0.7 * (e.range / 1.5), ...LIGHT[e.item] });
  const LAND = {
    left: (e) => cut('broadcut', e) || arc({ p: e.pos, yaw: e.yaw, from: 1.25, to: -1.25, r: e.range }), right: (e) => cut('backcut', e) || arc({ p: e.pos, yaw: e.yaw, r: e.range, up: 1, dip: 0.3 }),
    spin(e) { if (!shows.play('spinslash', e.pos, { size: e.range / 1.8, up: -0.1, ...LIGHT.oak })) for (const [r, up, wait] of [[1, 0.9, 0], [0.78, 0.6, 0.04]]) arc({ p: e.pos, yaw: e.yaw, from: -1, to: 5.6, r: e.range * r, up, life: 0.34, wide: 0.34, wait, color: '#ffd9a0' }); bursts.hoop(e.pos, e.range, '#ffd9a0', 0.35); bursts.dust(e.pos, 14, 1.4); jolt(e.hits ? 0.55 : 0.2); },
    slam(e) { if (!shows.play('groundslam', e.pos, { size: e.range / 2.6 })) bursts.dust(e.pos, 22, 1.8); bursts.hoop(e.pos, e.range, '#a8ffcc', 0.45); bursts.hoop(e.pos, e.range * 0.6, '#ffffff', 0.3); if (e.hits) shows.play('heal', e.pos, { size: 1, tint: '#9cf0b0' }); jolt(0.7); },
    lunge(e) { sparks(at(e.pos, 0.9), 9, color(e.item), 5); jolt(0.35); },
    cuts(e) { const s = (cuts = -cuts), up = R(0.6, 1.2); if (!cut('quickcut', e)) arc({ p: e.pos, yaw: e.yaw, from: -1.1 * s, to: 1.1 * s, r: e.range * R(0.85, 1.05), up, dip: R(-0.7, 0.7), life: 0.15, wide: 0.15, color: '#f2fbff' }); if (e.hits) { sparks(at([e.pos[0] + Math.sin(e.yaw) * 1.4, e.pos[1], e.pos[2] + Math.cos(e.yaw) * 1.4], up), 5, '#e8f8ff'); jolt(0.12); } },
    wheel(e) { if (!shows.play('spinslash', e.pos, { size: e.range / 1.8, up: -0.1, speed: 1.5 })) arc({ p: e.pos, yaw: e.yaw, from: -1, to: 5.4, r: e.range, up: 0.7, life: 0.24, wide: 0.24, color: '#f2fbff' }); bursts.hoop(e.pos, e.range, '#d9e2e8', 0.3); jolt(e.hits ? 0.35 : 0.1); },
  };
  let cuts = 1;
  const SHOT = { sling: ['#fff0c0', '#ffe08a', 0.06], torch: ['#ffd27a', '#ff7a2a', 0.09], sniper: ['#ffffff', '#8fe8ff', 0.12] };
  /** Arrows in the air, and the weak spots of whoever is near enough. Heights here are in the world. */
  function ranged(sim, R, t) {
    const F = sim.mode.field, me = sim.player.pos, low = (q) => [q[0], q[1] - high(q[0], q[2]), q[2]];
    for (const a of R.arrows) { const [hot, c, w] = SHOT[a.look] || SHOT.sling, v = Math.hypot(...a.vel) || 1, tail = a.pos.map((x, i) => x - (a.vel[i] / v) * Math.min(a.look === 'sniper' ? 7 : 1.7, Math.hypot(a.pos[0] - a.from[0], a.pos[2] - a.from[2]))), p = low(a.pos), q = low(tail); D.streak('spark', q, p, w * 2, c, 0.8); D.streak('spark', q, p, w * 0.8, hot, 1); if (a.look === 'torch') D.sprite('flame', p[0], p[1], p[2], 0.14, 0.2, '#ffb04a', { age: t, seed: a.id % 9 }); else D.glow(...p, 0.3, c, 0.7); }
    const far = R.eye.back === 0 ? 70 : 34;
    for (const f of F.foes) { const d = Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]); if (f.dead || f.under || f.turned || f.far || d > far || (f.asleep && f.def.hides)) continue; const s = R.spotOf(f), seen = !s.back || ((f.pos[0] - me[0]) * Math.sin(f.yaw) + (f.pos[2] - me[2]) * Math.cos(f.yaw)) / (d || 1) > 0.25; if (!seen) continue; const on = R.sight?.f === f && R.sight.crit, q = low(s.at), k = s.r * (on ? 1.25 : 0.85 + 0.12 * Math.sin(t * 5 + f.seed)); D.glow(...q, k * 1.9, on ? '#ffffff' : '#ffd84a', on ? 0.75 : 0.42); D.sprite('flash', ...q, k * 0.8, k * 0.8, on ? '#ffffff' : '#ffe27a', { fade: on ? 1 : 0.65 }); }
  }

  return {
    sync(sim, t, dt) {
      const mode = sim.mode?.id === 'trip' ? sim.mode : null; flash += dt; if (!mode) { arcs.length = 0; return; }
      for (let i = arcs.length - 1; i >= 0; i--) {
        const a = arcs[i]; if ((a.wait -= dt) > 0) continue; a.t += dt; const k = a.t / a.life; if (k >= 1.35) { arcs.splice(i, 1); continue; }
        const head = ease(clamp(k)), tail = ease(clamp(k - 0.45)), n = 14, P = (f) => { const y = a.yaw - (a.from + (a.to - a.from) * f); return [a.p[0] + Math.sin(y) * a.r, a.p[1] + a.up + a.dip * (f - 0.5), a.p[2] + Math.cos(y) * a.r]; };
        for (let j = 0; j < n; j++) { const f0 = tail + (head - tail) * (j / n), f1 = tail + (head - tail) * ((j + 1) / n), s = (j + 1) / n; if (f1 - f0 < 1e-4) break; D.streak('spark', P(f0), P(f1), a.wide * s, a.color, s * (1.35 - k)); if (j > n - 5) D.streak('spark', P(f0), P(f1), a.wide * 0.35 * s, '#ffffff', s * (1.2 - k)); }
      }
      const C = mode.combat, p = sim.player, M = C?.on && C.type === 'melee' ? C.way : null;
      if (M) {
        const [x, y, z] = p.pos, g = M.guard;
        if (g.up) { // a pane of light in front, thinner the less it can still take
          const k = g.left / C.rule.guard.most, hot = flash < 0.25, c = hot ? '#ffffff' : k < 0.35 ? '#ff9a7a' : GUARD;
          for (let i = -3; i <= 3; i++) { const a = g.yaw + i * 0.27, u = [x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95], h = 0.72 - Math.abs(i) * 0.09; D.streak('spark', [u[0], y + 0.85 - h, u[1]], [u[0], y + 0.85 + h, u[1]], 0.13, c, (hot ? 1 : 0.35 + 0.4 * k) * (1 - Math.abs(i) * 0.12)); }
          D.glow(x + Math.sin(g.yaw) * 0.7, y + 0.9, z + Math.cos(g.yaw) * 0.7, 1.1, c, hot ? 0.6 : 0.22);
        }
        if (M.open > 0 || M.count === 2) D.glow(x, y + 1, z, 1, M.open > 0 ? '#ffffff' : GOLD, 0.22 + 0.1 * Math.sin(t * 14)); // the next one is the heavy one
        if (M.blow?.def.through) { const s = p.vel, l = Math.hypot(s[0], s[2]) || 1; for (let i = 0; i < 4; i++) { const w = (i - 1.5) * 0.28; D.streak('spark', [x - (s[0] / l) * 1.8 + (s[2] / l) * w, y + 0.6 + (i % 2) * 0.4, z - (s[2] / l) * 1.8 - (s[0] / l) * w], [x + (s[2] / l) * w, y + 0.6 + (i % 2) * 0.4, z - (s[0] / l) * w], 0.12, color(C.def.id), 0.8); } }
        if (M.blow?.falls) D.streak('spark', [x, y + 2.6, z], [x, y + 0.6, z], 0.5, color(C.def.id), 0.5);
      }
      const R = C?.on && C.type === 'ranged' ? C.way : null; if (R) ranged(sim, R, t);
      const A = mode.arena; if (A) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, x = A.at[0] + Math.sin(a) * (A.radius + 0.4), z = A.at[1] + Math.cos(a) * (A.radius + 0.4), near = clamp(1 - Math.hypot(x - p.pos[0], z - p.pos[2]) / 9); if (i % 4 === 0) D.draw('chunk', x, 0.14, z, [0.34, 0.6, 0.34], '#b9b2a4', [0, a, 0]); if (near > 0) floor.mark('ring', x, z, 0.5, '#8fe8ff', { strength: 0.5 * near }); }
    },
    onEvent(e, sim) {
      if (e.type !== 'field') return; const p = e.pos, me = sim.player.pos;
      if (e.what === 'blowLands') LAND[e.id]?.(e);
      else if (e.what === 'combat' && e.on) { bursts.hoop([me[0], 0, me[2]], 1.6, GOLD, 0.4); bursts.twinkle(at(me, 1), GOLD); }
      else if (e.what === 'guarded') { const q = [p[0] + Math.sin(e.yaw) * 0.9, p[1] + 0.9, p[2] + Math.cos(e.yaw) * 0.9]; flash = 0; sparks(q, e.perfect ? 26 : 9, e.perfect ? '#fff2b0' : GUARD, e.perfect ? 6 : 3.5); if (e.perfect) { shows.play('parry', [q[0], p[1], q[2]], { up: 0.9 }); bursts.hoop([p[0], 0, p[2]], 2.4, '#fff2b0', 0.35); bursts.strong(q); } jolt(e.perfect ? 0.45 : 0.18); }
      else if (e.what === 'guardBroken') { sparks(at(p, 0.9), 24, '#ff9a7a', 5); bursts.hoop([p[0], 0, p[2]], 1.8, '#ff9a7a', 0.4); jolt(0.6); }
      else if (e.what === 'arrowHit') { const c = SHOT[e.look]?.[1] || '#ffffff'; sparks(p, e.crit ? 16 : 5, e.crit ? '#ffe27a' : c, e.crit ? 5.5 : 3); if (e.crit) { bursts.strong(p); shows.play('hit', [p[0], 0, p[2]], { up: p[1] - 0.6, size: 1, tint: '#ffe27a' }); jolt(0.16); } }
      else if (e.what === 'arrowStop') { sparks(p, 3, '#e8dcc0', 1.8); if (e.look === 'sniper') bursts.dust(p, 4, 0.5); }
      else if (e.what === 'arrowBurst') { if (!shows.play('explosion', [p[0], 0, p[2]], { size: (e.radius / 2.8) * 0.9, up: Math.max(0, p[1] - 0.4) })) bursts.spray(8, 'blast', p, 2, 1, () => ({ from: 0.2, to: 0.6, life: 0.4 })); jolt(0.12); }
      else if (e.what === 'altReady') { bursts.hoop([me[0], 0, me[2]], 1.5, '#ffffff', 0.35); bursts.twinkle(at(me, 1.2), '#ffe27a'); }
      else if (e.what === 'alt' && e.on && e.id === 'storm') { bursts.hoop([me[0], 0, me[2]], 2.2, '#ff8a2e', 0.4); shows.play('firering', [me[0], 0, me[2]], { size: 0.5 }); }
      else if (e.what === 'loose') jolt(e.alt && e.item === 'sling' ? 0.5 : e.full ? 0.12 : 0.04);
      else if (e.what === 'trainingUp') { shows.play('heal', p, { size: 1.1 }); bursts.hoop([p[0], 0, p[2]], 2.2, '#a8ffcc', 0.6); }
      else if (e.what === 'steps') { bursts.dust(p, 9, 1); bursts.hoop([p[0], 0, p[2]], 0.6 + e.size * 0.5, '#e8dcc0', 0.35); }
    },
  };
}
