// The training ground: a flat round place where a fight can be tried again and again. It is a trip without a way
// home, without danger and without finds, so everything works as it does out there, and nothing of it is kept.
// Numbers are in data/combat.json, "training".

import { spellsOf } from './combat/casting.js';
import { baseOf } from './abilities.js';

const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** What the player set, made whole: every field there and allowed. */
export function trainingSet(db, set = {}) {
  const R = db.combat.training, U = R.usual, out = { ...U, ...set }, B = db.builds.staff;
  if (!B[out.staff]) out.staff = U.staff; out.level = Math.max(1, Math.min(B[out.staff].costs.length + 1, Math.round(out.level) || 1)); if (out.level < 2 && out.staff !== baseOf(db, out.staff)) out.level = 2; /* the second path begins there */ if (!B[out.staff].ways?.some((w) => w.id === out.way)) out.way = null; if (out.time !== 'night') out.time = 'day';
  for (const k of ['friend', 'immune', 'respawn', 'again', 'still', 'free']) out[k] = !!out[k];
  out.spells = spellsOf(db, out.staff, out.level, out.spells); if (!out.spells.length) out.spells = null;
  out.who = Object.fromEntries(R.foes.map((f) => [f.id, Math.max(0, Math.min(f.most, Math.round(out.who?.[f.id]) || 0))]).filter(([, n]) => n)); return out;
}

/** `kit.arena` is what trainingSet() gives. */
export function createTraining(sim, mode, F) {
  const db = sim.db, R = db.combat.training, set = mode.kit.arena, p = sim.player, hits = []; let wait = 0, turn = 0;
  const A = {
    set, at: R.at, radius: R.radius, falls: 0, felled: 0, dealt: 0,
    /** Harm to foes in each second, over the last few. */
    get rate() { const from = (F.time || 0) - R.meter; return hits.reduce((n, h) => n + (h.t >= from ? h.n : 0), 0) / R.meter; },
    /** Somebody new steps in, not too close to the player. */
    call(kind, n = 1) {
      for (let i = 0; i < n; i++) {
        let at = null; for (let k = 0; k < 12; k++) { const a = (turn += 2.4), r = R.spread[0] + ((k * 0.37 + i * 0.29) % 1) * (R.spread[1] - R.spread[0]), q = [R.at[0] + Math.sin(a) * r, 0, R.at[1] + Math.cos(a) * r]; if (!at || flat(q, p.pos) > 5) at = q; if (flat(at, p.pos) > 5) break; }
        const f = F.addFoe(kind, at, { training: true, fresh: db.modes.foe[kind].still ? 0 : 0.5 }); f.asleep = false; f.hunt = !f.def.still || !!f.def.moves; f.yaw = Math.atan2(p.pos[0] - at[0], p.pos[2] - at[2]); if (db.modes.foe[kind].size > 0.6) F.say('steps', { pos: at.slice(), size: f.def.size });
      }
    },
    /** Everybody away, and the chosen ones again. */
    fresh() { for (const f of F.foes) f.dead = true; F.foes = []; F.shots.length = 0; sim.zones.length = 0; hits.length = 0; wait = 0; for (const [kind, n] of Object.entries(set.who)) A.call(kind, n); },
    fell(f) { A.felled += 1; void f; },
    /** The player is down: on their feet again in a moment, if that is how it was set. */
    up() {
      A.falls += 1; mode.combat.turning = null; if (!set.respawn) return false;
      p.state = 'active'; p.rt.dead = false; p.rt.hp = p.rt.maxHp; p.rt.stun = 0; p.dash = null; p.vel = [0, 0, 0]; p.safe = R.safe; for (const id in F.on) delete F.on[id]; mode.combat.way?.leave();
      const at = [0, 1, 2, 3].map((i) => [R.at[0] + Math.sin(i * 1.571) * (R.radius - 3), 0, R.at[1] + Math.cos(i * 1.571) * (R.radius - 3)]).sort((a, b) => near(b) - near(a))[0]; p.pos = at; F.say('trainingUp', { pos: at.slice() }); return true;
    },
    step(dt) {
      F.still = set.still; if (set.immune) { p.rt.hp = p.rt.maxHp; for (const id in F.on) delete F.on[id]; F.web = 0; }
      while (hits.length && hits[0].t < (F.time || 0) - R.meter) hits.shift();
      const inside = (o, room) => { const x = o.pos[0] - R.at[0], z = o.pos[2] - R.at[1], d = Math.hypot(x, z), most = R.radius - room; if (d > most) { o.pos[0] = R.at[0] + (x / d) * most; o.pos[2] = R.at[1] + (z / d) * most; } };
      inside(p, p.radius); for (const f of F.foes) { inside(f, f.radius); f.home = [R.at[0], 0, R.at[1]]; f.leaves = false; f.weary = 0; if (f.def.mends && F.time - (f.seen || 0) > R.heal) f.hp = f.max; }
      if (F.foes.some((f) => !f.dead)) wait = 0; else if (set.again && Object.keys(set.who).length && (wait += dt) > R.again) A.fresh();
    },
  };
  const near = (at) => Math.min(99, ...F.foes.filter((f) => !f.dead).map((f) => flat(f.pos, at)));
  const dealt = F.onDealt; F.onDealt = (f, n, who, quiet) => { dealt?.(f, n, who, quiet); A.dealt += n; hits.push({ t: F.time || 0, n }); };
  return A;
}
