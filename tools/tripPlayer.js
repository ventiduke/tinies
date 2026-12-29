// The scripted player of tools/trip.js. It also runs in the page, for moving pictures of a real trip.

import { free } from '../src/core/trip/bag.js';
import { floorOf } from '../src/core/trip/mountain.js';
import { evade } from './dodge.js';
import { fighter } from './fighter.js';
import { lead } from './orders.js';

const STEP = 1 / 60, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const face = (p, to) => { p.yaw = Math.atan2(to[0] - p.pos[0], to[2] - p.pos[2]); };
const nearest = (list, pos) => list.reduce((b, o) => (!b || d2(o.pos, pos) < d2(b.pos, pos) ? o : b), null);
/** Turns the camera so that a throw lands on a spot. */
function aim(sim, to) { const p = sim.player, d = Math.max(0.5, d2(p.pos, to)); face(p, to); p.pitch = -Math.atan2(sim.eye.height, d); p.yaw += Math.atan2(sim.eye.side, d); }
const WORTH = { heartstone: 9 };
/** Past the middle: the closest nest that far out (`near`: just the closest), or the closest land there that has not been looked at. It walks to `pos`. */
function fartherOut(sim, mode, reach, m) {
  const p = sim.player.pos, W = mode.world, tier = (c) => reach === 'near' || W.tierAt(...c.at).id === reach;
  const nest = nearest(mode.sites.filter((s) => !s.nest.dead && s.square !== 'middle' && tier(W.cell(...s.square.split(',').map(Number)))).map((s) => ({ nest: s.nest, pos: s.nest.pos })), p); if (nest) return nest;
  if (m.goal && !mode.wilds.squares.has(m.goal.key)) return m.goal;
  const c = nearest(W.around(p[0], p[2], 260).filter((q) => q.land && tier(q) && !mode.wilds.squares.has(q.key)).map((q) => ({ key: q.key, pos: [q.at[0], 0, q.at[1]] })), p);
  return (m.goal = c && { key: c.key, nest: { pos: c.pos, radius: 0 } });
}

/** What the player presses this step. `m` remembers. */
export function press(sim, mode, { style, nests, reach = 'near', combat = 0 }, m) {
  const F = mode.field, p = sim.player, db = sim.db, T = db.trip, now = sim.time;
  if (combat) { const own = fighter(sim, mode, m.fight ||= {}); if (own) { if (style === 'lead') lead(sim, mode, m, { slow: 0.35 }); return own; } }
  if (style === 'lead') { const out = evade(sim, F, { slow: 0.35 }); if (out) return out; }
  const near = nearest(F.foes.filter((f) => !f.asleep && !f.under), p.pos), d = near ? d2(near.pos, p.pos) - near.radius : 99;
  // Farther out, only the nests out there count: the ones broken on the way are extra.
  const there = reach === 'near' ? mode.goal.done : mode.sites.filter((s) => s.nest.dead && s.square !== 'middle' && mode.world.tierAt(...mode.world.cell(...s.square.split(',').map(Number)).at).id === reach).length;
  const done = there >= nests || p.rt.hp < p.rt.maxHp * 0.3 || mode.friends.groups.every((g) => !mode.friends.bodies(g).length);
  const target = (reach === 'near' && mode.sites.find((s) => !s.nest.dead && s.square === 'middle' && d2(s.nest.pos, p.pos) < 150)) || fartherOut(sim, mode, reach, m);
  p.pitch = sim.eye.pitch;
  // Cards from the pack: the same again if there is one, or else the one from the highest floor.
  for (const g of mode.friends.groups) if (g.hand) { const again = g.hand.indexOf(g.def.form), top = g.hand.map((id, i) => ({ i, f: id ? floorOf(db, g.species, id) : -1 })).sort((a, b) => b.f - a.f)[0]; mode.act.choose(g, g.def.form && again >= 0 ? again : top.i); }
  // Take what lies about when it is quiet.
  if (d > 7 || done) {
    const c = mode.near(); if (c && !c.ring && now > (m.grab || 0)) { m.grab = now + 0.3; if (!mode.act.gather() && style === 'lead' && c.find?.id === 'heartstone') { const i = mode.bag.items.findIndex((it) => it.kind === 'thing' && !WORTH[it.id]); if (i >= 0) mode.act.toss(i); } }
    if (mode.hunt.opening && d > 5) return {}; // it stays with a chest until that is open
    const star = mode.hunt.star, chests = [...mode.hunt.chests.filter((c) => !c.open && d2(c.pos, p.pos) < 22), ...(star && nests > 3 && !(star.falls > 0) && !done && /* only who is greedy runs after a star */ d2(star.pos, p.pos) < 70 ? [star] : [])];
    const free1 = free(T, mode.bag) > 0 ? 12 : 0, want = [...F.finds.filter((x) => !x.taken && (x.id === 'heartstone' || d2(x.pos, p.pos) < free1)), ...(free(T, mode.bag) >= T.sack.creature ? mode.sites.filter((s) => s.captive?.captive === 'free').map((s) => s.captive) : []), ...chests];
    const go = nearest(want.filter((x) => x === star || d2(x.pos, p.pos) < 22), p.pos);
    if (go && (m.wait = (m.wait || 0) + STEP) < 14) { face(p, go.pos); return { forward: 1 }; }
  } else m.wait = 0;
  if (style === 'lead') {
    if (d < 15) lead(sim, mode, m, { slow: 0.35 });
    // A basket of food when somebody is in a bad way.
    const meal = mode.throwCd <= 0 && mode.friends.groups.some((g) => g.out || mode.friends.health(g) < 0.4) ? mode.bag.items.findIndex((it) => T.throwOf[it.id]?.food) : -1; if (meal >= 0) mode.act.toss(meal);
    // Mix whatever goes together while it is quiet, and drink in a real fight.
    if (now > (m.mix || 0)) { m.mix = now + 2; const B = mode.brews, b = [...B.known].find((id) => sim.db.recipes.brew[id] && !B.whyNot(id)); if (b) mode.act.mix(b); }
    if (d < 11 && mode.throwCd <= 0 && !mode.brews.drunk && F.foes.filter((f) => d2(f.pos, p.pos) < 12).length >= 3) { const i = mode.bag.items.findIndex((it) => T.throwOf[it.id]?.drink); if (i >= 0) mode.act.toss(i); }
    // Throw at a crowd, or something that reacts with what is on it already.
    if (d < 13 && mode.throwCd <= 0 && now > (m.toss || 0)) {
      const crowd = F.foes.filter((f) => d2(f.pos, p.pos) < 14 && d2(f.pos, p.pos) > 3.6).map((f) => ({ f, n: F.foes.filter((o) => d2(o.pos, f.pos) < 2.4).length + (f.def.heavy ? 3 : 0) })).sort((a, b) => b.n - a.n)[0];
      const items = mode.bag.items.map((it, i) => ({ it, i })).filter(({ it }) => it.kind === 'thing' && T.throwOf[it.id] && !T.throwOf[it.id].food && !T.throwOf[it.id].drink);
      const fits = crowd && items.find(({ it }) => { const t = T.throwOf[it.id]; return T.reactions.some((r) => (r.by === t.status || (t.smash && r.by === 'smash')) && crowd.f.status[r.on]?.k >= 0.55); });
      const spares = (it) => { const t = T.throwOf[it.id], c = F.caught(crowd.f.pos, t.radius + 0.4, t.status); return !c || (!c.me && !c.units.length); }; // it does not throw at its own
      const one = fits && spares(fits.it) ? fits : crowd ? items.find(({ it }) => spares(it)) : null, pick = one && (one === fits || crowd.n >= 4) ? one : null;
      if (pick) { const keep = [p.yaw, p.pitch]; aim(sim, crowd.f.pos); mode.act.toss(pick.i); m.toss = now + (fits ? 0.6 : 2.5); [p.yaw, p.pitch] = keep; }
    }
  }
  if (d < 12) { face(p, near.pos); mode.act.attack(); }
  if (d < (mode.item === 'oak' || mode.item === 'sickle' ? 1.6 : 6) && near.kind !== 'nest') return { forward: -1 };
  const slamMe = F.foes.find((f) => f.move?.kind === 'slam' && d2(f.pos, p.pos) < 4.2); if (slamMe) { face(p, slamMe.pos); return { forward: -1, sprint: true }; }
  const morsel = nearest(F.morsels, p.pos); if (morsel && d2(morsel.pos, p.pos) < (style === 'lead' && mode.friends.groups.some((g) => mode.friends.health(g) < 0.6) ? 26 : 9) && d > 4) { face(p, morsel.pos); return { forward: 1 }; }
  if (done || !target) { // home: the ring if it is open and nearer, or the gate
    const ring = [T.ring.at[0], 0, T.ring.at[1]], gate = mode.wilds.home();
    if (mode.ringOpen && d2(p.pos, ring) < d2(p.pos, gate)) { if (d2(p.pos, ring) < 1.5) { if (!mode.waking) mode.act.gather(); return {}; } face(p, ring); return { forward: 1, sprint: d > 5 }; }
    if (!sim.wild.leftGate) return { forward: 1 };
    face(p, gate); return { forward: 1, sprint: true };
  }
  if (d < 8 && near.kind !== 'nest') return {};
  face(p, target.nest.pos); const far = d2(target.nest.pos, p.pos) - target.nest.radius;
  return { forward: far > (mode.item === 'oak' || mode.item === 'sickle' ? 2 : 8) ? 1 : 0 };
}
