// Trips and home: friends level by themselves, finds are thrown or brought home, a fall costs the
// sack, and what comes home pays for more friends and new forms.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal, reactionTier } from '../src/core/journal.js';
import * as B from '../src/core/trip/bag.js';
import * as C from '../src/core/trip/camp.js';
import { bodyAt, friendDef, foodFor } from '../src/core/trip/friends.js';
import { enterCamp, refreshCamp, nearStation, campSolids, stallPos } from '../src/core/trip/yard.js';
import { inside } from '../src/core/solids.js';
import { playTrip } from '../tools/trip.js';
import { loadDb } from './helpers.js';

const db = loadDb(), T = db.trip, STEP = 1 / 60;
const out = ({ time = 'day', seed = 4, setup = () => {} } = {}) => {
  const camp = C.createCamp(db), journal = createJournal(); setup(camp);
  const sim = createSim(db, { seed, journal }), mode = C.beginTrip(db, camp, sim, { time });
  return { camp, journal, sim, mode, F: mode.field, run: (s, input = {}) => { for (let t = 0; t < s; t += STEP) sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch, ...input }); } };
};
const quiet = (w) => { w.F.foes.length = 0; w.mode.raidIn = 1e9; return w; };

test('the sack: stacks share a place, a creature needs two, a heartstone has its own', () => {
  const bag = B.createBag(4);
  assert.equal(B.put(T, bag, 'ash', 4), 4); assert.equal(B.used(T, bag), 2);
  assert.equal(B.put(T, bag, 'heartstone', 1), 1); assert.equal(B.free(T, bag), 1);
  assert.equal(B.putCreature(T, bag, 'sparkMoth'), false, 'one place is not enough');
  assert.equal(B.put(T, bag, 'marshWater', 9), T.sack.stack, 'only as much as fits');
  assert.equal(B.takeOne(bag, 1), 'ash'); assert.equal(B.free(T, bag), 1);
  assert.equal(B.putCreature(T, bag, 'sparkMoth'), false);
  B.takeOne(bag, bag.items.findIndex((i) => i.id === 'heartstone')); assert.equal(B.putCreature(T, bag, 'sparkMoth'), true);
  assert.deepEqual(B.contents(bag), { things: { ash: 3, marshWater: 3 }, creatures: ['sparkMoth'] });
});

test('levels: one that grows stays one, one that splits is one more each time, and a form can switch', () => {
  const grow = friendDef(db, 'puddleSlug'), split = friendDef(db, 'emberMite');
  assert.equal(bodyAt(db, grow, 4).count, 1); assert.ok(bodyAt(db, grow, 4).max > 2 * bodyAt(db, grow, 1).max * 0.9);
  assert.equal(bodyAt(db, split, 4).count, 4); assert.equal(bodyAt(db, split, 4).scale, 1);
  assert.equal(friendDef(db, 'emberMite', 'furnaceMite').path, 'grow');
  for (const f of T.friends) { const kinds = T.forms.filter((x) => x.of === f.id); assert.equal(kinds.length, 2, `${f.id} has two forms`); }
});

test('food levels a friend by itself, without any choice', () => {
  const w = quiet(out()), g = w.mode.friends.groups[0];
  assert.equal(w.F.units.length, 1);
  w.mode.friends.feed(foodFor(db, 1)); assert.equal(g.level, 2); assert.equal(w.F.units.length, 2, 'an Ember Mite splits');
  w.mode.friends.feed(9999); assert.equal(g.level, T.levels.most); assert.equal(w.F.units.length, T.levels.most);
  w.run(0.5); assert.ok(w.sim.agents.length >= w.F.units.length);
});

test('two friends share the food, and one alone levels faster', () => {
  const two = quiet(out({ setup: (c) => { c.staffs.oak = 2; C.togglePlace(c, C.addAnimal(c, 'puddleSlug').id); } }));
  assert.equal(two.mode.friends.groups.length, 2);
  two.mode.friends.feed(foodFor(db, 1)); assert.deepEqual(two.mode.friends.groups.map((g) => g.level), [1, 1]);
  two.mode.friends.feed(foodFor(db, 1)); assert.deepEqual(two.mode.friends.groups.map((g) => g.level), [2, 2]);
});

test('a thrown find leaves the sack, marks foes, and meets what is there already', () => {
  const w = quiet(out()), p = w.sim.player;
  B.put(T, w.mode.bag, 'marshWater', 2); B.put(T, w.mode.bag, 'glowResin', 1);
  p.pitch = -0.2; const at = w.sim.throwLanding(1), foe = w.F.addFoe('brute', at); foe.stun = 9; w.F.units.length = 0;
  const seen = []; w.sim.listeners.push((e) => e.type === 'reaction' && seen.push(e.id));
  assert.ok(w.mode.act.toss(0)); assert.ok(!w.mode.act.toss(0), 'one at a time');
  assert.equal(B.contents(w.mode.bag).things.marshWater, 1);
  w.run(1.5); assert.ok(foe.status.wet.k >= db.modes.field.ripe, 'soaked'); assert.equal(w.sim.zones.length, 1);
  assert.ok(w.mode.act.toss(1)); w.run(1);
  assert.deepEqual(seen, ['shockChain']); assert.equal(w.journal.reactions.shockChain.seen, 1);
  assert.notEqual(reactionTier(db, w.journal, 'shockChain'), 'unknown');
});

test('an area on the ground goes off when what it reacts with lands in it', () => {
  const w = quiet(out()), foe = w.F.addFoe('brute', [0, 0, 0]); w.F.units.length = 0;
  w.F.addPatch({ status: 'toxic', radius: 2.5, seconds: 6 }, [0, 0, 0]);
  const before = foe.hp; assert.ok(w.F.setOff('burning', [1, 0, 0], 2));
  assert.ok(foe.hp < before); assert.equal(w.F.setOff('wet', [30, 0, 0], 2), null);
});

test('a broken nest frees who it held and leaves heartstones; the creature takes two places', () => {
  const w = quiet(out()), site = w.mode.sites.find((s) => s.captive), p = w.sim.player;
  assert.equal(site.captive.captive, 'held');
  w.F.foes.push(site.nest); w.F.hurtFoe(site.nest, 1e6);
  assert.equal(site.captive.captive, 'free'); assert.equal(w.F.finds.filter((f) => f.id === 'heartstone').length, site.hearts);
  p.pos = [site.nest.pos[0], 0, site.nest.pos[2] - 2]; w.run(1.5);
  for (let i = 0; i < 4 && !w.mode.freed.length; i++) { p.pos = [site.captive.pos[0], 0, site.captive.pos[2]]; w.mode.act.gather(); }
  assert.deepEqual(w.mode.freed, [site.captive.speciesId]); assert.ok(B.used(T, w.mode.bag) >= 2);
  w.run(0.1); assert.ok(!w.sim.agents.includes(site.captive));
  assert.ok(w.mode.act.drop(w.mode.bag.items.findIndex((i) => i.kind === 'creature'))); w.run(0.1); // to make room for another
  assert.equal(site.captive.captive, 'free'); assert.ok(w.sim.agents.includes(site.captive)); assert.deepEqual(w.mode.freed, []);
});

test('home by the gate keeps the sack; a fall loses it and leaves the friends tired', () => {
  for (const safe of [true, false]) {
    const w = quiet(out()), before = { ...w.camp.stores };
    B.put(T, w.mode.bag, 'ash', 3); B.putCreature(T, w.mode.bag, 'sparkMoth');
    if (safe) { w.sim.player.pos = [0, 0, -30]; w.run(0.1); w.sim.player.pos = db.world.gate.slice(); w.run(0.1); } else { w.sim.hurtPlayer(1e6); w.run(0.1); }
    assert.equal(w.mode.state, safe ? 'home' : 'fell');
    const sum = C.endTrip(db, w.camp, w.sim);
    assert.equal(w.camp.animals.length, safe ? 2 : 1); assert.equal(sum.newcomers.length, safe ? 1 : 0);
    assert.equal(w.camp.stores.ash || 0, (before.ash || 0) + (safe ? 3 : 0)); assert.equal(w.camp.animals[0].tired, !safe);
    assert.equal(w.sim.mode, null); assert.equal(w.sim.agents.length, 0);
  }
});

test('staying longer brings worse, and the old ring is a second way home once the hearth is warm', () => {
  const w = quiet(out({ setup: (c) => { c.hearth = 3; } })); w.mode.raidIn = 1e9;
  w.mode.clock = T.danger.stages[2].from + 1; w.run(0.1); assert.equal(w.mode.stage, 2);
  w.mode.clock = 0; w.mode.stage = 0; w.sim.player.pos = [T.ring.at[0], 0, T.ring.at[1]]; w.F.units.length = 0;
  assert.ok(w.mode.act.gather()?.ring); assert.ok(w.mode.waking); assert.ok(w.F.foes.length > 5, 'they heard it'); w.F.foes.length = 0; w.mode.raidIn = 1e9;
  w.run(T.ring.seconds + 0.2); assert.equal(w.mode.result.way, 'ring');
  const cold = quiet(out()); cold.sim.player.pos = [T.ring.at[0], 0, T.ring.at[1]]; assert.equal(cold.mode.act.gather(), null);
});

test('at home: a stronger staff leads one more, forms need a level and what was found', () => {
  const camp = C.createCamp(db), a = camp.animals[0], b = C.addAnimal(camp, 'puddleSlug');
  assert.equal(C.power(camp), 1); C.togglePlace(camp, b.id); assert.deepEqual(camp.party, [b.id], 'one place: they swap');
  assert.equal(C.strengthen(db, camp, 'oak'), false); C.store(camp, 'heartstone', 3); assert.ok(C.strengthen(db, camp, 'oak'));
  C.togglePlace(camp, a.id); assert.deepEqual(camp.party, [b.id, a.id]); assert.equal(C.togglePlace(camp, a.id), 'out'); assert.equal(C.togglePlace(camp, b.id), 'last');
  C.store(camp, 'ash', 5); assert.equal(C.whyNotEvolve(db, camp, a.id, 'cinderBrood'), 'level');
  a.best = 3; assert.ok(C.evolveTo(db, camp, a.id, 'cinderBrood')); assert.equal(C.whyNotEvolve(db, camp, a.id, 'furnaceMite'), 'done');
  const other = C.addAnimal(camp, 'emberMite'); assert.equal(other.form, null, 'two of one kind, two forms');
  assert.ok(C.pack(db, camp, 'ash', 1)); assert.equal(C.pack(db, camp, 'heartstone', 1), false, 'not for throwing');
  const back = C.loadCamp(C.saveCamp(camp, createJournal())); assert.deepEqual(back.camp, camp); assert.equal(C.loadCamp('nonsense'), null);
});

test('no staff leads more than three, and everything costs something that can be found', () => {
  for (const s of T.staffs) assert.ok(s.most <= 3);
  const found = new Set(['heartstone', ...db.world.materials.map((m) => m.material)]);
  for (const c of [...T.forms.map((f) => f.needs), ...T.staffs.map((s) => s.needs), ...T.power, ...T.sack.upgrades, ...T.hearth.map((l) => l.needs)]) for (const id of Object.keys(c || {})) assert.ok(found.has(id), id);
  const held = new Set([...['emberMite'], ...T.sites.flatMap((s) => [...(s.day || []), ...(s.night || [])])]);
  for (const f of T.friends) assert.ok(held.has(f.id), `${f.id} can be found`);
});

test('someone from the older game keeps the kinds they had', () => {
  const camp = C.campFromOldHome(db, { storage: { creatures: { frostSnail: 2, glueToad: 1 } }, loadout: ['sparkMoth', null], plots: [], variants: {} });
  assert.deepEqual(camp.animals.map((a) => a.species).sort(), ['emberMite', 'frostSnail', 'sparkMoth']);
});

test('a whole first trip can be won, and is the same every time', () => {
  const go = () => { const camp = C.createCamp(db), r = playTrip(db, camp, { seed: 3, nests: 1 }); return { r, camp }; }, a = go(), b = go();
  assert.equal(a.r.outcome, 'home'); assert.ok(a.camp.stores.heartstone >= 1); assert.equal(JSON.stringify(a.camp), JSON.stringify(b.camp));
});

test('at home everyone has a place: a stall, or the meadow if they come along', () => {
  const camp = C.createCamp(db); for (const f of T.friends) C.addAnimal(camp, f.id); C.addAnimal(camp, 'emberMite', 'furnaceMite'); C.addAnimal(camp, 'puddleSlug');
  const sim = createSim(db, { seed: 2, journal: createJournal() }); enterCamp(db, camp, sim);
  assert.equal(sim.agents.length, camp.animals.length); assert.equal(sim.yard.stalls.length, T.home.stable.stalls);
  assert.ok(sim.agents.some((a) => a.form === 'furnaceMite'));
  assert.equal(inside(campSolids(db), sim.player.pos, 0.6), null);
  for (const s of T.home.stations.filter((x) => x.kind !== 'stables')) { // every station can be reached
    const a = Math.atan2(-s.pos[0], -s.pos[1]) + (s.kind === 'hearth' ? 1.1 : 0), r = s.radius + 1; sim.player.pos = [s.pos[0] + Math.sin(a) * r, 0, s.pos[1] + Math.cos(a) * r];
    assert.equal(nearStation(db, sim)?.station.kind, s.kind); assert.equal(inside(campSolids(db), sim.player.pos, 0.3), null, s.kind);
  }
  sim.player.pos = [8.9, 0, stallPos(db, 3)[2]]; assert.equal(nearStation(db, sim).animal, sim.yard.stalls[3]);
  for (let t = 0; t < 6; t += STEP) sim.step(STEP, {});
  for (const a of sim.agents.filter((x) => x.yard.kind === 'stall')) assert.ok(Math.hypot(a.pos[0] - a.yard.spot[0], a.pos[2] - a.yard.spot[2]) < 1.2, a.card.name);
  C.togglePlace(camp, sim.yard.stalls[3]); refreshCamp(db, camp, sim); assert.equal(sim.agents.filter((a) => a.yard.kind === 'out' && camp.party.includes(a.yard.animal)).length, 1);
});
