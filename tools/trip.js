// Plays trips with a scripted player, one after the other, spending what it brings home in between.
// It shows how long a trip takes, what comes home, how often one goes wrong, and whether throwing
// and leading well is worth it.
//
//   node tools/trip.js [games=6] [trips=5] [style=lead|lazy] [nests=2] [time=day|night|both]
//
// `nests` is how many it breaks before it turns for home. More is greedier.

import { loadDb } from '../tests/helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { free } from '../src/core/trip/bag.js';

const STEP = 1 / 60, d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const face = (p, to) => { p.yaw = Math.atan2(to[0] - p.pos[0], to[2] - p.pos[2]); };
const nearest = (list, pos) => list.reduce((b, o) => (!b || d2(o.pos, pos) < d2(b.pos, pos) ? o : b), null);
/** Turns the camera so that a throw lands on a spot. */
function aim(sim, to) { const p = sim.player, d = Math.max(0.5, d2(p.pos, to)); face(p, to); p.pitch = -Math.atan2(sim.eye.height, d); p.yaw += Math.atan2(sim.eye.side, d); }
const WORTH = { heartstone: 9 };

/** What the player presses this step. `m` remembers. */
export function press(sim, mode, { style, nests }, m) {
  const F = mode.field, p = sim.player, db = sim.db, T = db.trip, now = sim.time;
  const near = nearest(F.foes, p.pos), d = near ? d2(near.pos, p.pos) - near.radius : 99;
  const done = mode.goal.done >= nests || p.rt.hp < p.rt.maxHp * 0.3 || mode.friends.groups.every((g) => !mode.friends.bodies(g).length);
  const target = mode.sites.filter((s) => !s.nest.dead).sort((a, b) => T.sites.findIndex((s) => s.id === a.id) - T.sites.findIndex((s) => s.id === b.id))[0];
  p.pitch = sim.eye.pitch;
  // Take what lies about when it is quiet.
  if (d > 7 || done) {
    const c = mode.near(); if (c && !c.ring && now > (m.grab || 0)) { m.grab = now + 0.3; if (!mode.act.gather() && style === 'lead' && c.find?.id === 'heartstone') { const i = mode.bag.items.findIndex((it) => it.kind === 'thing' && !WORTH[it.id]); if (i >= 0) mode.act.toss(i); } }
    const free1 = free(T, mode.bag) > 0 ? 12 : 0, want = [...F.finds.filter((x) => !x.taken && (x.id === 'heartstone' || d2(x.pos, p.pos) < free1)), ...(free(T, mode.bag) >= T.sack.creature ? mode.sites.filter((s) => s.captive?.captive === 'free').map((s) => s.captive) : [])];
    const go = nearest(want.filter((x) => d2(x.pos, p.pos) < 22), p.pos);
    if (go && (m.wait = (m.wait || 0) + STEP) < 14) { face(p, go.pos); return { forward: 1 }; }
  } else m.wait = 0;
  if (style === 'lead') {
    const slam = F.foes.some((f) => f.move?.kind === 'slam' && F.units.some((u) => d2(u.pos, f.pos) < 4)), howl = F.foes.some((f) => f.move?.kind === 'howl');
    if (howl) mode.act.command('brave');
    if (slam && F.order.id !== 'spread') mode.act.command('spread');
    else if (d < 12 && !slam) {
      const rank = { howler: 0, spitter: 1, brute: 2, nest: 3, shard: 4 }, top = F.foes.filter((f) => d2(f.pos, p.pos) < 14).sort((a, b) => rank[a.kind] - rank[b.kind])[0];
      if (top && F.mark !== top) { if (mode.act.command('attack')) m.want = top; } else if (top) mode.act.command('wind');
    }
    if (m.want && F.order.id === 'attack' && !m.want.dead) F.mark = m.want;
    // Throw at a crowd, or something that reacts with what is on it already.
    if (d < 13 && mode.throwCd <= 0 && now > (m.toss || 0)) {
      const crowd = F.foes.filter((f) => d2(f.pos, p.pos) < 14 && d2(f.pos, p.pos) > 2).map((f) => ({ f, n: F.foes.filter((o) => d2(o.pos, f.pos) < 2.4).length + (f.def.heavy ? 3 : 0) })).sort((a, b) => b.n - a.n)[0];
      const items = mode.bag.items.map((it, i) => ({ it, i })).filter(({ it }) => it.kind === 'thing' && T.throwOf[it.id]);
      const fits = crowd && items.find(({ it }) => { const t = T.throwOf[it.id]; return T.reactions.some((r) => (r.by === t.status || (t.smash && r.by === 'smash')) && crowd.f.status[r.on]?.k >= 0.55); });
      const pick = fits || (crowd?.n >= 5 ? items[0] : null);
      if (pick) { const keep = [p.yaw, p.pitch]; aim(sim, crowd.f.pos); mode.act.toss(pick.i); m.toss = now + (fits ? 0.6 : 2.5); [p.yaw, p.pitch] = keep; }
    }
  }
  if (d < 12) { face(p, near.pos); mode.act.attack(); }
  if (d < (mode.item === 'oak' || mode.item === 'sickle' ? 1.6 : 6) && near.kind !== 'nest') return { forward: -1 };
  const slamMe = F.foes.find((f) => f.move?.kind === 'slam' && d2(f.pos, p.pos) < 4.2); if (slamMe) { face(p, slamMe.pos); return { forward: -1, sprint: true }; }
  const morsel = nearest(F.morsels, p.pos); if (morsel && d2(morsel.pos, p.pos) < 9 && d > 4) { face(p, morsel.pos); return { forward: 1 }; }
  if (done || !target) { // home: the ring if it is open and nearer, or the gate
    const ring = [T.ring.at[0], 0, T.ring.at[1]], gate = db.world.gate;
    if (mode.ringOpen && d2(p.pos, ring) < d2(p.pos, gate)) { if (d2(p.pos, ring) < 1.5) { if (!mode.waking) mode.act.gather(); return {}; } face(p, ring); return { forward: 1, sprint: d > 5 }; }
    if (!sim.wild.leftGate) return { forward: 1 };
    face(p, gate); return { forward: 1, sprint: true };
  }
  if (d < 8 && near.kind !== 'nest') return {};
  const hurt = mode.friends.groups.some((g) => g.back.length > mode.friends.bodies(g).length) && d > 9; if (hurt) return {};
  face(p, target.nest.pos); const far = d2(target.nest.pos, p.pos) - target.nest.radius;
  return { forward: far > (mode.item === 'oak' || mode.item === 'sickle' ? 2 : 8) ? 1 : 0 };
}

export function playTrip(db, camp, { seed = 1, style = 'lead', nests = 2, time = 'day', journal = createJournal(), limit = 700 } = {}) {
  const sim = createSim(db, { seed, journal }), mode = C.beginTrip(db, camp, sim, { time }), m = {};
  while (mode.state === 'play' && sim.time < limit) { const k = press(sim, mode, { style, nests }, m); sim.step(STEP, { ...k, yaw: sim.player.yaw, pitch: sim.player.pitch }); sim.drainEvents(); }
  if (mode.state === 'play') { mode.finish(false); mode.result.late = true; }
  mode.result.hp = Math.round(sim.player.rt.hp); mode.result.stage = mode.stage; mode.result.lost = mode.field.lost;
  return C.endTrip(db, camp, sim);
}
/** Spends what there is, roughly as a sensible player would. */
export function spend(db, camp) {
  const news = [];
  if (C.strengthen(db, camp, camp.staff)) news.push(`${camp.staff} leads ${C.power(camp)}`);
  for (const a of camp.animals) for (const f of C.formsOf(db, a.species)) if (camp.animals.length > 1 && C.power(camp) > 1 && C.evolveTo(db, camp, a.id, f.id)) news.push(f.name);
  if (C.widenSack(db, camp)) news.push('sack');
  const l = C.power(camp) > 1 && C.feedHearth(db, camp); if (l) news.push(`hearth ${l.level}`);
  const want = camp.animals.filter((a) => !a.tired).sort((a, b) => (b.form ? 1 : 0) - (a.form ? 1 : 0) || a.trips - b.trips), team = [];
  for (const a of want) if (team.length < C.power(camp) && !team.some((b) => b.species === a.species)) team.push(a);
  if (team.length) camp.party = team.map((a) => a.id);
  for (const id of ['marshWater', 'ash', 'stoneDust', 'shadeMoss']) if ((camp.stores[id] || 0) > 3) C.pack(db, camp, id, 1);
  return news;
}

if (process.argv[1]?.endsWith('trip.js') && process.argv[1].includes('tools')) {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), games = Number(arg.games) || 6, trips = Number(arg.trips) || 5, nests = Number(arg.nests) || 2;
  for (const style of arg.style ? [arg.style] : ['lead', 'lazy']) {
    const rows = Array.from({ length: trips }, () => []);
    for (let g = 0; g < games; g++) {
      const db = loadDb(), camp = C.createCamp(db), journal = createJournal(); if (arg.staff) { camp.staffs[arg.staff] = 1; C.takeStaff(camp, arg.staff); }
      for (let t = 0; t < trips; t++) {
        const time = arg.time === 'both' ? (t % 2 ? 'night' : 'day') : arg.time || 'day', r = playTrip(db, camp, { seed: g * 100 + t + 1, style, nests: Math.min(5, nests + (arg.more ? t : 0)), time, journal });
        r.news = spend(db, camp); r.party = camp.party.length; rows[t].push(r);
        if (arg.log) console.log(`  ${style} g${g} t${t + 1} ${time} ${r.outcome}${r.late ? ' (late)' : ''} ${Math.round(r.seconds)}s nests ${r.nests} hp ${r.hp} stage ${r.stage} levels ${r.levels.map((l) => l.level)} lost ${r.lost} react ${r.reactions} bag ${JSON.stringify(r.bag.things)} ${r.bag.creatures} | ${r.news.join(', ')}`);
      }
    }
    const avg = (l) => Math.round((l.reduce((n, x) => n + x, 0) / Math.max(1, l.length)) * 10) / 10;
    rows.forEach((list, i) => console.log(`${style} trip ${i + 1}: home ${list.filter((r) => r.outcome === 'home').length}/${list.length}, ${avg(list.map((r) => r.seconds))}s, nests ${avg(list.map((r) => r.nests))}, health ${avg(list.map((r) => r.hp))}, level ${avg(list.flatMap((r) => r.levels.map((l) => l.level)))}, danger ${avg(list.map((r) => r.stage))}, reactions ${avg(list.map((r) => r.reactions))}, hearts ${avg(list.map((r) => r.bag.things.heartstone || 0))}, creatures ${avg(list.map((r) => r.bag.creatures.length))}, friends next ${avg(list.map((r) => r.party))}`));
  }
}
