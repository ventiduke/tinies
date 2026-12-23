// Plays the test modes with a scripted player, to see how long they take and whether leading well
// beats doing the simplest thing.
//
//   node tools/modes.js [mode=swarm] [games=10] [style=lead|lazy]

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { startMode } from '../src/core/modes/index.js';

const STEP = 1 / 60, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const face = (p, to) => { p.yaw = Math.atan2(to[0] - p.pos[0], to[2] - p.pos[2]); };
function aim(sim, to) { const p = sim.player; face(p, to); p.pitch = -Math.atan2(sim.eye.height, Math.max(0.5, d2(p.pos, to))); p.yaw += Math.atan2(sim.eye.side, d2(p.pos, to)); return 1; let best = null; for (let pitch = -0.5; pitch <= 0.5; pitch += 0.08) for (const c of [0.5, 0.7, 0.85, 1]) { p.pitch = pitch; const d = d2(sim.throwLanding(c), to); if (!best || d < best.d) best = { d, pitch, c }; } p.pitch = best.pitch; return best.c; }
const nearest = (list, pos) => list.reduce((b, o) => (!b || d2(o.pos, pos) < d2(b.pos, pos) ? o : b), null);

/** Each returns what the player presses this step. */
export const PLAYERS = {
  swarm(sim, mode, style, m) {
    const F = mode.field, p = sim.player, near = nearest(F.foes, p.pos), nest = F.foes.filter((f) => f.kind === 'nest')[0], d = near ? d2(near.pos, p.pos) : 99;
    const S = mode.sack;
    if (S) {
      if (d < 15 && sim.time > (m.next || 0)) { m.next = sim.time + 0.7; let i = S.pockets.findIndex((q, k) => k !== m.last && q.ready >= 2); if (i < 0) i = S.pockets.findIndex((q) => q.ready > 0); if (i >= 0) { m.last = i; mode.act.choose(i); mode.act.throw(aim(sim, near.pos)); } }
      if (style === 'lead') { const f = F.finds.filter((x) => !x.taken && d2(x.pos, p.pos) < 14)[0]; if (f && d > 11) { mode.act.gather(); face(p, f.pos); return { forward: 1 }; } }
    } else { if (d < 3.2) face(p, near.pos); if (d < 12) mode.act.attack(); if (mode.growth.ready) { if (style === 'lead' ? mode.growth.steps % 2 : true) mode.act.split(); else mode.act.grow(); } }
    if (style === 'lead') {
      const slam = F.foes.some((f) => f.move?.kind === 'slam' && F.units.some((u) => d2(u.pos, f.pos) < 4)), howl = F.foes.some((f) => f.move?.kind === 'howl');
      if (howl) mode.act.command('brave');
      if (slam && F.order.id !== 'spread') mode.act.command('spread');
      else if (d < 12 && !slam) { const top = F.foes.filter((f) => d2(f.pos, p.pos) < 14).sort((a, b) => ({ howler: 0, spitter: 1, brute: 2, nest: 3, shard: 4 })[a.kind] - ({ howler: 0, spitter: 1, brute: 2, nest: 3, shard: 4 })[b.kind])[0]; if (top && F.mark !== top && sim.time > (m.cmd || 0)) { m.cmd = sim.time + 2.5; F.sight = top; if (mode.act.command('attack')) m.want = top; } mode.act.command('wind'); }
      if (m.want && F.order.id === 'attack' && !m.want.dead) F.mark = m.want;
    }
    const morsel = nearest(F.morsels, p.pos);
    if (d < 6) { face(p, near.pos); return { forward: -1 }; }
    if (morsel && d2(morsel.pos, p.pos) < 9 && d > 7) { face(p, morsel.pos); return { forward: 1 }; }
    const out = F.units.length + (S ? S.pockets.reduce((n, q) => n + q.ready, 0) : 99);
    if (!nest || out < 9 || (S && d < 13)) return {};
    face(p, nest.pos); return { forward: d2(nest.pos, p.pos) > (S ? 10 : 8) ? 1 : 0 };
  },
  line(sim, mode, style, m) {
    const F = mode.field, p = sim.player, near = nearest(F.foes, p.pos);
    if (!near) { const s = nearest(F.strays, p.pos); if (s) { face(p, s.pos); return { forward: 1 }; } return {}; }
    mode.act.lunge();
    const slam = F.foes.find((f) => f.move && f.def.move.radius && d2(f.pos, p.pos) < f.def.move.radius + 0.6);
    if (slam && style === 'lead') { face(p, slam.pos); p.yaw += Math.PI; return { forward: 1, sprint: true }; }
    if (style === 'lazy') { face(p, near.pos); return { forward: d2(near.pos, p.pos) < 5 ? -1 : 0 }; }
    // Walk a circle round the nearest foe.
    const dx = p.pos[0] - near.pos[0], dz = p.pos[2] - near.pos[2], d = Math.hypot(dx, dz) || 1, r = 1.9 + near.radius, k = Math.max(-1, Math.min(1, (d - r) / 1.5));
    const tx = dz / d, tz = -dx / d; p.yaw = Math.atan2(tx - (dx / d) * k, tz - (dz / d) * k);
    return { forward: 1, sprint: true };
  },
  card(sim, mode, style) {
    const p = sim.player, foe = nearest(sim.agents.filter((a) => a.faction === 'wild'), p.pos); if (!foe) return {};
    const ready = sim.sack.hand[0];
    face(p, foe.pos);
    if (ready && (style === 'lazy' || (ready.heat || 0) >= 0.95 || sim.agents.filter((a) => a.faction === 'player').length === 0)) { mode.act.throw(aim(sim, foe.pos)); face(p, foe.pos); }
    mode.act.attack();
    if (foe.move?.phase || d2(foe.pos, p.pos) < 5) return { strafe: 1, forward: -0.6 };
    return {};
  },
  rounds(sim, mode, style, m) {
    const R = mode.rounds, p = sim.player; if (R.phase !== 'plan') return {};
    const foes = sim.agents.filter((a) => a.faction === 'wild'), foe = foes[0]; if (!foe) { mode.act.go(); return {}; }
    if (m.round !== R.round) { m.round = R.round; m.walk = style === 'lead' ? 50 : 0; }
    const mv = R.intents.find((i) => i.what === 'move');
    if (mv && m.walk > 0) { m.walk -= 1; p.yaw = Math.atan2(mv.dir[0], mv.dir[1]); return { strafe: 1 }; }
    const c = aim(sim, foe.pos);
    // Leading: what soaks or sticks goes first, what sets it off last.
    if (style === 'lead') { const last = (x) => x.card.hitStatuses.some((s) => s === 'charged' || s === 'burning'); R.hand.sort((a, b) => last(a) - last(b)); const setUp = R.hand.findIndex((x) => !last(x)), off = R.hand.findIndex(last); if (setUp >= 0 && off >= 0) { const o = R.hand[off]; mode.act.place(setUp, c); mode.act.place(R.hand.indexOf(o), c); } }
    for (let i = 0; i < R.hand.length;) if (!mode.act.place(i, c)) i += 1;
    mode.act.go(); return {};
  },
};
PLAYERS.friend = PLAYERS.swarm;

export function playMode(id, { style = 'lead', seed = 1, limit = 900, picks = [] } = {}) {
  const db = loadDb(), sim = createSim(db, { seed }), mode = startMode(sim, id, { picks }), memo = {};
  while (mode.state === 'play' && sim.time < limit) { const press = PLAYERS[id](sim, mode, style, memo); sim.step(STEP, { ...press, yaw: sim.player.yaw, pitch: sim.player.pitch }); sim.drainEvents(); }
  return { state: mode.state, seconds: Math.round(mode.time), hp: Math.round(sim.player.rt.hp), goal: `${mode.goal.done}/${mode.goal.all}`, sim, mode };
}

if (process.argv[1]?.endsWith('modes.js') && process.argv[1].includes('tools')) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), ids = arg.mode ? [arg.mode] : Object.keys(PLAYERS), games = Number(arg.games) || 6;
  for (const id of ids) for (const style of arg.style ? [arg.style] : ['lead', 'lazy']) {
    const res = Array.from({ length: games }, (_, i) => playMode(id, { style, seed: i + 1 })), won = res.filter((r) => r.state === 'won'), F = res.map((r) => r.mode.field).filter(Boolean), avg = (l) => Math.round(l.reduce((n, x) => n + x, 0) / Math.max(1, l.length));
    console.log(`${id} ${style}: won ${won.length}/${games}, ${avg(res.map((r) => r.seconds))}s, health ${avg(res.map((r) => r.hp))}, goals ${res.map((r) => r.goal).join(' ')}${F.length ? `, felled ${avg(F.map((f) => f.felled))}, lost ${avg(F.map((f) => f.lost))}, reactions ${avg(F.map((f) => f.react))}, food ${avg(F.map((f) => f.eaten))}` : ''}`);
  }
}
