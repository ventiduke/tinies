// Does a plan beat spamming? Two scripted players with the same sack fight the same enemies.
//   spam: a sack in any old order, and throws whatever is ready, the moment it is ready
//   plan: throws what would react with what the target carries now, else sets that up, and keeps
//         an eye on wind-ups (steps aside)
//
//   node tools/duel.js [fights=30] [pack=starter|fire|ice] [key=value ...]     key=value overrides tuning
//
// Run the three packs at the same time in three windows: each takes a few seconds.

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { createRng } from '../src/core/rng.js';
import { hand } from '../src/core/sack.js';
import { activeStatuses, reactionCheck, makeHit } from '../src/core/combat.js';

const STEP = 1 / 60;
const args = process.argv.slice(2);
const FIGHTS = Number(args.find((a) => !a.includes('='))) || 30;
const PACKS = {
  starter: ['puddleSlug', 'sparkMoth', 'emberMite', 'puddleSlug', 'emberMite', 'sparkMoth'],
  fire: ['slickBeetle', 'emberMite', 'gnasherGrub', 'emberMite', 'slickBeetle', 'gnasherGrub'],
  ice: ['frostSnail', 'pebbleback', 'puddleSlug', 'sparkMoth', 'frostSnail'],
};
const FOES = { bristleback: ['bristleback'], puddlers: ['puddler', 'puddler'], nibblers: ['nibblerSwarm'], mixed: ['bristleback', 'puddler', 'nibblerSwarm'] };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

function aimAt(sim, to) {
  const p = sim.player;
  p.yaw = Math.atan2(to[0] - p.pos[0], to[2] - p.pos[2]);
  let best = null;
  for (let pitch = -0.4; pitch <= 0.5; pitch += 0.1) for (let c = 0.5; c <= 1.001; c += 0.1) {
    p.pitch = pitch; const d = dist(sim.throwLanding(c), to);
    if (!best || d < best.d) best = { d, pitch, c };
  }
  p.pitch = best.pitch;
  return best.c;
}
const worth = (r) => { const P = r?.params || {}; return r ? (P.chain?.damage || 0) * 1.5 + (P.blast?.damage || 0) + (P.bonusDamage || 0) + (P.cloud ? 25 : 0) : 0; };
const reacts = (db, statuses, hit) => statuses.length && reactionCheck(db, statuses, hit)?.reaction;

function choose(db, sim, foe, policy, memo) {
  const slots = hand(db, sim.sack), ready = slots.map((it, i) => ({ it, i })).filter((x) => x.it);
  if (!ready.length) return -1;
  if (policy === 'spam') return ready[0].i;
  const on = activeStatuses(foe.rt);
  const primed = Math.max(0, ...on.map((s) => s.strength));
  const now = foe.rt.reactionCd <= 0 && ready.map((x) => ({ ...x, v: worth(reacts(db, on, makeHit(db, x.it.card))) })).filter((x) => x.v).sort((a, b) => b.v - a.v)[0];
  if (now && (primed > 0.75 || sim.time > memo.hold + 1)) return now.i;
  if (now && sim.time < memo.hold + 1) return -1;
  // Set up: something whose status another one in the hand would set off.
  const all = slots.filter(Boolean);
  const up = ready.find((x) => x.it.card.hitStatus && all.some((o) => o !== x.it && reacts(db, [{ id: x.it.card.hitStatus, strength: 0.8 }], makeHit(db, o.card))));
  if (sim.time < memo.hold) return -1;
  if (up) { memo.hold = sim.time + 1.6; return up.i; }
  return ready[0].i;
}

const FROM = {}; // what hurts your own creatures
function fight(pack, foes, policy, seed) {
  const db = loadDb();
  for (const a of args.filter((x) => x.includes('=') && !x.startsWith('pack='))) { const [k, v] = a.split('='), keys = k.split('.'); let o = db.tuning; for (const q of keys.slice(0, -1)) o = o[q]; o[keys.at(-1)] = Number(v); }
  const sim = createSim(db, { seed });
  const order = pack.slice();
  if (policy === 'spam') { const mix = createRng(seed); for (let i = order.length - 1; i > 0; i--) { const j = mix.int(0, i); [order[i], order[j]] = [order[j], order[i]]; } }
  for (const id of order.reverse()) if (!sim.pack(id)) throw new Error(`${id} does not fit`);
  const list = foes.map((id, i) => sim.spawn(id, { pos: [(i - (foes.length - 1) / 2) * 3, 0, 11] }));
  const memo = { hold: 0 }, m = { win: false, t: 0, thrown: 0, lost: 0, hurt: 0, reactions: 0, byReaction: 0, total: 0, moves: 0 };
  for (let t = 0; t < 90; t += STEP) {
    const p = sim.player, alive = list.filter((a) => a.state === 'active' && !a.rt.dead).sort((a, b) => dist(a.pos, p.pos) - dist(b.pos, p.pos));
    m.t = t;
    if (!alive.length) { m.win = true; break; }
    if (p.state !== 'active') break;
    const foe = alive[0], d = dist(foe.pos, p.pos);
    const input = { yaw: Math.atan2(foe.pos[0] - p.pos[0], foe.pos[2] - p.pos[2]), pitch: 0, forward: d < 7 ? -1 : d > 10 ? 1 : 0, strafe: 0 };
    if (policy === 'plan' && alive.some((a) => a.move?.phase === 'windup' && dist(a.pos, p.pos) < 10)) input.strafe = 1;
    if (sim.sack.deployCd <= 0) {
      const slot = choose(db, sim, foe, policy, memo);
      if (slot >= 0) { const c = aimAt(sim, foe.pos); input.yaw = p.yaw; input.pitch = p.pitch; if (sim.deployOne(slot, c)) m.thrown++; }
    }
    p.yaw = input.yaw; if (p.attackCd <= 0) { const keep = p.pitch; p.pitch = Math.atan2(foe.pos[1] + foe.radius - 1.3, Math.max(0.5, d)); sim.playerAttack(); p.pitch = keep; }
    sim.step(STEP, input);
    for (const e of sim.drainEvents()) {
      if (e.type === 'reaction') m.reactions++;
      if (e.type === 'move' && e.phase === 'go') m.moves++;
      if (e.type === 'death' && e.faction === 'player' && e.id) m.lost++;
      if (e.type === 'hit') {
        const at = list.find((a) => a.id === e.targetId), n = (e.damage || 0) + (e.absorbed || 0);
        if (e.targetId === 0) m.hurt += n;
        else if (!at) { const k = `${e.sourceName || 'patch'}: ${e.label || e.kind}`; FROM[k] = (FROM[k] || 0) + n; }
        if (at) { m.total += n; if (db.reactions.some((r) => r.name === e.label)) m.byReaction += n; }
      }
    }
  }
  return m;
}

const avg = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length;
console.log('pack     foes         policy  won  seconds  thrown  lost  you hurt  reactions  damage by reactions');
const only = args.find((a) => a.startsWith('pack='))?.slice(5);
for (const [pn, pack] of Object.entries(PACKS).filter(([k]) => !only || k === only)) for (const [fn, foes] of Object.entries(FOES)) for (const policy of ['spam', 'plan']) {
  const r = Array.from({ length: FIGHTS }, (_, i) => fight(pack, foes, policy, 100 + i));
  console.log(`${pn.padEnd(8)} ${fn.padEnd(12)} ${policy.padEnd(6)} ${String(Math.round(avg(r, (x) => +x.win) * 100)).padStart(3)}%  ${avg(r, (x) => x.t).toFixed(1).padStart(6)}  ${avg(r, (x) => x.thrown).toFixed(1).padStart(6)}  ${avg(r, (x) => x.lost).toFixed(1).padStart(4)}  ${avg(r, (x) => x.hurt).toFixed(0).padStart(8)}  ${avg(r, (x) => x.reactions).toFixed(1).padStart(9)}  ${Math.round(avg(r, (x) => x.byReaction / Math.max(1, x.total)) * 100)}%`);
}
const all = Object.values(FROM).reduce((a, b) => a + b, 0);
console.log('\nWhat hurt your creatures:');
for (const [k, n] of Object.entries(FROM).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`  ${String(Math.round((n / all) * 100)).padStart(3)}%  ${k}`);
