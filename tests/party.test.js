// Several players in one wild (src/core/party/): what one of them does the others see, everybody keeps their own sack and
// friends, and nobody's fall or leaving stops the rest.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createParty } from '../tools/party.js';
import { press } from '../tools/tripPlayer.js';
import * as C from '../src/core/trip/camp.js';
import { createParty as createNet, codeOf } from '../src/net/party.js';
import { createWorld } from '../src/net/world.js';
import { cut, join, memoryLines } from '../src/net/lines.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import { loadDb } from './helpers.js';

const db = loadDb(), d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Two players at the gate, a moment after they have come. */
const two = (more = {}) => { const party = createParty(db, { seed: 5, ...more }), a = party.join('a'), b = party.join('b'); party.run(1); party.world.mode.raidIn = 1e9; return { party, a, b, W: party.world, WF: party.world.mode.field }; };
/** Everybody's own friends out of the way, and no foes but one. */
const alone = (w, kind = 'scamp', at = [0, 0, -40]) => { for (const x of [w.a, w.b]) { x.F.units.length = 0; } w.party.run(0.3); w.WF.foes.length = 0; for (const s of w.W.mode.sites) s.nest.dead = true; const f = w.WF.addFoe(kind, at, { asleep: false }); w.party.run(0.4); return f; };
const KIND = db.modes.foes.find((f) => !f.still && !f.big && !f.moves && f.hp > 60)?.id || db.modes.foes.find((f) => !f.still && !f.big).id;

test('both see the same foes, finds, food and nests, in the same places', () => {
  const { a, b, W, WF, party } = two(); party.run(2);
  assert.ok(a.F.foes.length > 10 && a.F.finds.length > 10 && a.F.morsels.length > 10); assert.deepEqual(a.mode.sites.map((s) => s.id), W.mode.sites.map((s) => s.id));
  for (const w of [a, b]) for (const f of w.F.foes) { const o = WF.foes.find((q) => q.id === f.id); assert.ok(o, `${f.kind} is there`); assert.ok(d2(f.pos, o.pos) < 0.8, `${f.kind} is where it ought to be`); }
  const near = (w) => w.F.finds.filter((f) => d2(f.pos, [0, 0, -49]) < 90).map((f) => f.net).sort(); assert.deepEqual(near(a), near(b));
});

test('they see each other and each other\'s friends', () => {
  const { a, b, party } = two(); party.run(1.5, (w) => (w === a ? { forward: 1 } : {})); party.run(0.8);
  const seen = b.link.mates.get('a'); assert.ok(d2(seen.pos, a.sim.player.pos) < 1, 'it is where a went'); assert.equal(seen.units.size, a.F.units.length);
  assert.equal(b.link.agents()[0].speciesId, a.F.units[0].agent.speciesId); assert.ok(b.sim.agents.some((c) => c.mate === 'a'), 'and they are drawn');
  assert.equal(b.F.units.length, b.link.agents().length, 'they are not friends of b'); assert.ok(!b.F.units.some((u) => u.agent.mate));
});

test('a foe that one hurts is hurt for the other, and whoever fells it is told', () => {
  const w = two(), f = alone(w, KIND), { a, b, party, WF } = w, mine = a.F.foes.find((o) => o.id === f.id), max = f.max;
  a.F.hurtFoe(mine, 10, { from: a.sim.player.pos, who: a.F.staffName }); assert.ok(mine.hp < max, 'at once for a'); party.run(0.4);
  const theirs = b.F.foes.find((o) => o.id === f.id); assert.ok(f.hp < max && Math.abs(theirs.hp - f.hp) < 0.2 && Math.abs(mine.hp - f.hp) < 0.2);
  a.F.hurtFoe(mine, 9999, { who: a.F.staffName }); assert.ok(!mine.dead, 'it only falls when the world says so'); party.run(0.4);
  assert.ok(f.dead && !a.F.foes.includes(mine) && !b.F.foes.some((o) => o.id === f.id)); assert.deepEqual([a.F.felled, b.F.felled, WF.felled], [1, 0, 1]);
});

test('what an ability does to a foe straight away reaches the others: a stun, a push, ice, changing sides', () => {
  const w = two(), f = alone(w, KIND), { a, b, party } = w, mine = a.F.foes.find((o) => o.id === f.id), theirs = b.F.foes.find((o) => o.id === f.id);
  mine.stun = 3; mine.status.frozen = { k: 1, t: 4, who: 'a' }; party.run(0.4); assert.ok(f.stun > 2 && theirs.stun > 2 && theirs.status.frozen?.k > 0.8);
  const was = f.pos.slice(); mine.vel = [9, 0, 0]; party.run(0.5); assert.ok(f.pos[0] - was[0] > 0.5, 'pushed'); assert.ok(d2(mine.pos, f.pos) < 0.6);
  mine.turned = { left: 5, damage: 3, who: 'a' }; party.run(0.4); assert.ok(f.turned && theirs.turned);
});

test('areas on the ground and throws: both have them, and they work once', () => {
  const w = two(), f = alone(w, KIND), { a, b, party, W } = w; f.stun = 30; a.F.addPatch({ status: 'burning', radius: 3, seconds: 5, who: 'a' }, f.pos); party.run(1.5);
  assert.deepEqual([W.sim.zones.length, a.sim.zones.length, b.sim.zones.length], [1, 1, 1]); assert.ok(f.status.burning.k > 0.2); party.run(5); assert.deepEqual([W.sim.zones.length, a.sim.zones.length, b.sim.zones.length], [0, 0, 0]);
});

test('what one picks up is gone for the other, and what one lays down is there for both', () => {
  const { a, b, party } = two(), f = a.F.finds.find((x) => !db.trip.forage[x.id]), n = f.n; a.sim.player.pos = [f.pos[0], 0, f.pos[2]]; a.mode.pick(f); party.run(0.4);
  assert.ok(!b.F.finds.some((x) => x.net === f.net)); const i = a.mode.bag.items.findIndex((it) => it.id === f.id); a.mode.act.drop(i); party.run(0.4);
  const there = b.F.finds.find((x) => x.id === f.id && d2(x.pos, a.sim.player.pos) < 3); assert.ok(there); assert.equal(there.n, n); assert.ok(!b.mode.bag.items.length, 'the sack is everybody\'s own');
});

test('a foe goes for whoever is close, and hurts only them; a dodge counts where it was made', () => {
  const w = two(), { a, b, party } = w; a.sim.player.pos = [30, 0, -80]; b.sim.player.pos = [-20, 0, -80]; const f = alone(w, KIND, [-20, 0, -76]); f.hunt = true;
  const full = b.sim.player.rt.hp; party.run(4); assert.equal(f.target?.mate, 'b'); assert.ok(b.sim.player.rt.hp < full, 'b is hurt'); assert.equal(a.sim.player.rt.hp, a.sim.player.rt.maxHp);
  const hp = b.sim.player.rt.hp; party.run(2, (x) => { x.sim.player.safe = 1; return {}; }); assert.equal(b.sim.player.rt.hp, hp, 'out of the way');
});

test('a nest is freed for both, and only one can take its captive along', () => {
  const { a, b, party, W } = two(), s = W.mode.sites.find((q) => q.captive), mine = a.mode.sites.find((q) => q.id === s.id); a.sim.player.pos = [s.nest.pos[0] + 2, 0, s.nest.pos[2]]; b.sim.player.pos = [s.nest.pos[0] - 3, 0, s.nest.pos[2]]; W.mode.field.foes = W.mode.field.foes.filter((f) => f === s.nest); party.run(0.3);
  a.F.hurtFoe(mine.nest, 1e6, { who: a.F.staffName }); party.run(0.6); assert.equal(s.captive.captive, 'free'); for (const w of [a, b]) { assert.equal(w.mode.goal.done, 1); assert.equal(w.mode.sites.find((q) => q.id === s.id).captive.captive, 'free'); }
  a.sim.player.pos = s.captive.pos.slice(); a.mode.act.gather(); party.run(0.4); assert.equal(a.mode.freed.length, 1); assert.equal(b.mode.sites.find((q) => q.id === s.id).captive.captive, 'taken');
});

test('the way home wakes for all of them, whoever touches it', () => {
  const { a, b, party, W } = two(), ring = db.trip.ring; a.sim.player.pos = [ring.at[0], 0, ring.at[1]]; b.sim.player.pos = [ring.at[0] + 1, 0, ring.at[1]]; for (const w of [a, b]) w.sim.player.rt.hp = w.sim.player.rt.maxHp = 1e6; a.mode.ringOpen = true;
  a.F.finds.length = 0; assert.ok(a.mode.act.gather()); party.run(0.5); assert.ok(W.mode.waking && b.mode.waking); assert.ok(b.mode.waking.t > 0);
  W.mode.waking.t = ring.seconds; party.run(0.6); assert.deepEqual([a.mode.state, b.mode.state], ['home', 'home']);
});

test('one falls or goes home, the others stay out, and somebody can come later', () => {
  const { a, b, party, W } = two(); party.run(1); a.mode.finish(false); party.run(0.5); assert.ok(a.gone); assert.deepEqual([...W.mates.keys()], ['b']); assert.equal(b.link.mates.size, 0); assert.equal(b.mode.state, 'play');
  const clock = W.mode.clock; party.run(1); assert.ok(W.mode.clock > clock, 'the world goes on'); const c = party.join('c'); party.run(1); assert.ok(c.F.foes.length > 5); assert.equal(b.link.mates.get('c').id, 'c'); assert.ok(Math.abs(c.mode.clock - W.mode.clock) < 0.6);
  assert.ok(!W.mode.field.foes.some((f) => f.target?.mate === 'a')); assert.equal(a.sim.emit === a.link.act, false);
});

test('in somebody else\'s land the own map, gates and home stay as they were; what was found comes along', () => {
  const own = C.createCamp(db); own.wild.seen = ['3,3']; own.wild.pins = [{ kind: 'go', at: [1, 2] }]; const gates = [...own.wild.gates], party = createParty(db, { seed: 5 }), a = party.join('a'), b = party.join('b', own); party.run(2);
  b.mode.woke.push('9,9'); b.mode.bag.items.push({ kind: 'thing', id: 'heartstone', n: 1 }); b.mode.finish(true); const had = own.stores.heartstone || 0, r = C.endTrip(db, own, b.sim); assert.ok(r); assert.deepEqual([own.wild.seen, own.wild.pins.length, own.wild.gates], [['3,3'], 1, gates]); assert.equal(own.stores.heartstone, had + 1);
  a.mode.woke.push('9,9'); a.mode.finish(true); C.endTrip(db, party.camp, a.sim); assert.ok(party.camp.wild.gates.includes('9,9'), 'the land is theirs'); assert.ok(party.camp.wild.seen.length);
});

test('two scripted players come home together from a nest or two', () => {
  const party = createParty(db, { seed: 2 }); party.join('a'); party.join('b'); while (party.now < 200 && party.players.some((w) => !w.gone)) party.step((w) => press(w.sim, w.mode, { style: 'lead', nests: 1, reach: 'near' }, w.m));
  assert.deepEqual(party.players.map((w) => w.mode.state), ['home', 'home']); assert.ok(party.world.mode.goal.done >= 1); assert.ok(party.sent / party.now < 90 * 1024, 'and not much was sent');
});

test('combat mode is earned in somebody else\'s land too, and who falls there gives time back to whoever felled them', () => {
  const party = createParty(db, { seed: 2 }), a = party.join('a'), b = party.join('b'); party.run(1); const near = () => b.mode.field.foes.filter((f) => !f.dead && !f.def.big && f.kind !== 'nest'), S = b.mode.combat.spirit, p = b.sim.player;
  for (const k of ['shard', 'shard']) party.world.mode.field.addFoe(k, [p.pos[0] + 3, 0, p.pos[2]], { hunt: true }); party.run(0.5); const f = near().sort((x, y) => Math.hypot(x.pos[0] - p.pos[0], x.pos[2] - p.pos[2]) - Math.hypot(y.pos[0] - p.pos[0], y.pos[2] - p.pos[2]))[0]; assert.ok(f);
  b.mode.field.hurtFoe(f, 3, { who: b.mode.abilities.staff.strike.name }); assert.ok(S.k > 0); assert.equal(a.mode.combat.spirit.k, 0); b.mode.combat.toggle(true, true); S.k = 0.4; b.mode.field.hurtFoe(f, 9999, { who: b.mode.abilities.staff.strike.name }); party.run(0.4); assert.ok(f.dead); assert.ok(S.given > 0, `${S.given}`);
});

// ---- Who is in a party, and how they reach each other (src/net/) ------------------------------------------------------------
/** A few games on lines inside this program. `run` moves the shared world and every player on. */
function games(n = 2) {
  const lines = memoryLines(), worlds = [], world = (d, kit, seed, post) => { const w = createWorld(d, kit, seed, (m) => post(JSON.parse(JSON.stringify(m)))); worlds.push(w); return { send: (m) => w.receive(JSON.parse(JSON.stringify(m))), stop() {} }; };
  const all = Array.from({ length: n }, (_, i) => { const camp = C.createCamp(db, 100 + i), g = { camp, name: `Player ${i + 1}`, sim: null, lost: null }; g.party = createNet(db, { lines, world, who: () => ({ name: g.name, look: null, staff: camp.staff }), land: (time) => C.sharedKit(db, camp, time), onGo: (trip) => g.go(trip), onLost: () => { g.lost = true; } });
    g.go = (trip) => { g.sim = createSim(db, { seed: 7 + i, journal: createJournal() }); g.mode = C.beginTrip(db, camp, g.sim, { time: trip.time, shared: g.party.join() }); }; return g; });
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { for (const w of worlds) w.run(1 / 60); for (const g of all) if (g.sim?.mode && g.mode.state === 'play') { g.sim.step(1 / 60, {}); g.sim.drainEvents(); } } };
  return { all, run, worlds };
}
const still = () => new Promise((ok) => { setTimeout(ok, 5); });

test('a code brings them together, and whoever goes out takes everybody along', async () => {
  const { all: [a, b, c], run, worlds } = games(3); await a.party.open(); assert.match(a.party.code, /^[A-Z]{5}$/); await b.party.enter(a.party.code.toLowerCase().split('').join(' ')); await still();
  assert.deepEqual(b.party.members.map((m) => m.name), ['Player 1', 'Player 2']); assert.equal(b.party.me, 'p1'); assert.equal(a.party.members.length, 2);
  b.party.start('night'); assert.ok(a.sim && b.sim, 'both are out'); assert.equal(b.mode.world.seed, a.mode.world.seed, 'in the land of whoever invited'); assert.equal(a.mode.kit.time, 'night'); run(1.5);
  assert.deepEqual([...b.mode.party.mates.values()].map((m) => m.name), ['Player 1']); assert.ok(b.mode.field.foes.length > 5 && a.mode.kit.away !== true && b.mode.kit.away); assert.ok(b.party.members.every((m) => m.out));
  await c.party.enter(a.party.code); assert.ok(!c.sim && c.party.trip, 'they are out already'); c.party.start('day'); run(1); assert.equal(c.mode.kit.time, 'night'); assert.equal(c.mode.party.mates.size, 2);
  for (const g of [a, b, c]) { g.mode.finish(true); g.party.back(); } run(0.1); assert.ok(worlds[0].over); assert.ok(!b.party.trip && !b.party.members.some((m) => m.out)); a.party.start('day'); assert.equal(worlds.length, 2, 'and out again'); a.party.leave(); b.party.leave(); c.party.leave();
});

test('no such party, a full one, another version, and somebody who hangs up', async () => {
  const { all, run } = games(5), [a, b, c, d, e] = all; await b.party.enter('ABC'); assert.equal(b.party.why, 'code'); await b.party.enter('ABCDE'); assert.deepEqual([b.party.state, b.party.why], ['off', 'nobody']);
  await a.party.open(); for (const g of [b, c, d, e]) await g.party.enter(a.party.code); assert.deepEqual([d.party.state, e.party.state, e.party.why], ['on', 'off', 'full']); assert.deepEqual(a.party.members.map((m) => m.n), [0, 1, 2, 3]);
  c.party.leave(); assert.deepEqual(a.party.members.map((m) => m.name), ['Player 1', 'Player 2', 'Player 4']); await e.party.enter(a.party.code); assert.equal(e.party.members.find((m) => m.id === e.party.me).n, 2, 'the free place');
  a.party.start('day'); run(0.5); a.party.leave(); assert.ok(b.lost && b.party.why === 'gone' && b.party.state === 'off'); assert.ok(!c.lost); assert.equal(db.party.version, 1); db.party.version = 2; // the others have an older page
  const late = codeOf(db, 'x y z'); assert.equal(late, 'XYZ'); db.party.version = 1;
});

test('a name is only a name, a long message comes in pieces, and nonsense stops nothing', async () => {
  const { all: [a, b], run, worlds } = games(2); b.name = '  <b>Somebody with a very long name</b> '; await a.party.open(); await b.party.enter(a.party.code); assert.equal(a.party.members[1].name, 'bSomebody with a'); b.name = ''; b.party.changed(); assert.equal(a.party.members[1].name.length > 0, true);
  const text = JSON.stringify(Array.from({ length: 9000 }, (_, i) => i)); let whole = null; const read = join((t) => { whole = t; }), parts = cut(text); assert.ok(parts.length > 2); parts.forEach(read); assert.equal(whole, text);
  a.party.start('day'); run(0.3); const said = console.error; console.error = () => {}; try { worlds[0].receive(['w', 'p1', { do: [['hurt', 1], ['nothing'], ['nudge', 5, null], ['find', 'x']], s: 7 }]); worlds[0].receive(['w', 'p9', null]); worlds[0].receive(['w', 'p1', null]); } finally { console.error = said; } run(0.5); assert.equal(a.mode.state, 'play'); assert.equal(worlds[0].over, false); a.party.leave(); b.party.leave();
});
