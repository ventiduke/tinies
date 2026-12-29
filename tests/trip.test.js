// Trips and home: friends level by themselves, finds are thrown or brought home, a fall costs the
// sack, and what comes home pays for more friends and new forms.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal, reactionTier } from '../src/core/journal.js';
import * as B from '../src/core/trip/bag.js';
import * as C from '../src/core/trip/camp.js';
import { bodyAt, friendDef, foodFor } from '../src/core/trip/friends.js';
import { enterCamp, refreshCamp, nearStation, campSolids } from '../src/core/trip/yard.js';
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
  for (const f of T.friends.filter((x) => db.mountain.kind[x.id])) { const kinds = T.forms.filter((x) => x.of === f.id); assert.equal(kinds.length, 2, `${f.id} has two forms`); }
});

test('food levels a friend by itself, without any choice', () => {
  const w = quiet(out()), g = w.mode.friends.groups[0];
  assert.equal(w.F.units.length, 1);
  w.mode.friends.feed(foodFor(db, 1)); assert.equal(g.level, 2); assert.equal(w.F.units.length, 2, 'an Ember Mite splits');
  w.mode.friends.feed(9999); assert.equal(g.level, T.levels.most); assert.equal(w.F.units.length, T.levels.most);
  w.run(0.5); assert.ok(w.sim.agents.length >= w.F.units.length);
});

test('the level is health: beaten down a level, never back by itself, and food heals before it grows', () => {
  const w = quiet(out({ setup: (c) => { c.party = [C.unlock(db, c, 'frostSnail').id]; } })), [g] = w.mode.friends.groups, H = w.mode.friends;
  w.mode.friends.feed(foodFor(db, 1) + foodFor(db, 2)); assert.equal(g.level, 3);
  const u = w.F.units[0], big = u.scale; w.F.hurtUnit(u, 1e6);
  assert.equal(g.level, 2); assert.ok(!u.dead && u.scale < big, 'it shrinks'); w.F.hurtUnit(u, 1e6); assert.equal(g.level, 2, 'safe for a moment');
  w.F.morsels.length = 0; const before = H.health(g); w.run(20); assert.ok(H.health(g) <= before + 1e-6, 'running away mends nothing');
  g.xp = 0; H.feed(1); assert.ok(H.health(g) > before); assert.equal(g.xp, 0, 'wounds eat first');
  w.run(1); w.F.hurtUnit(u, 1e6); w.run(1); w.F.hurtUnit(u, 1e6); assert.ok(g.out); assert.equal(H.bodies(g).length, 0);
  w.run(30); assert.ok(g.out, 'it stays down'); H.feed(T.levels.wake); assert.ok(!g.out); assert.equal(g.level, 1);
});

test('one that splits loses a level with a body', () => {
  const w = quiet(out()), [g] = w.mode.friends.groups; w.mode.friends.feed(foodFor(db, 1) + foodFor(db, 2)); assert.equal(g.level, 3);
  w.F.hurtUnit(w.F.units[0], 1e6); w.run(0.1); assert.equal(g.level, 2); assert.equal(w.mode.friends.bodies(g).length, 2);
  for (const u of w.F.units.slice()) w.F.hurtUnit(u, 1e6); assert.ok(g.out);
  w.mode.finish(true); C.endTrip(db, w.camp, w.sim); assert.equal(w.camp.animals[0].best, 3, 'the best level still counts');
});

test('with the free camera the body faces where it walks, and what it strikes', () => {
  const w = quiet(out()), p = w.sim.player, near = (a, b) => assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.05, `${a} ${b}`);
  p.pos = [0, 0, 0]; p.yaw = 0; w.run(1, { yaw: 0, forward: -1 }); near(p.face, Math.PI); assert.ok(p.pos[2] < -3, 'towards the camera');
  const foe = w.F.addFoe('brute', [p.pos[0] + 1.6, 0, p.pos[2]]); foe.stun = 9; const hp = foe.hp;
  w.mode.act.attack(); assert.ok(foe.hp < hp, 'a sweep finds the foe beside'); w.run(0.35, { yaw: 0 }); near(p.face, Math.PI / 2);
  w.mode.act.aim(true); w.run(0.6, { yaw: 0 }); near(p.face, 0); assert.equal(w.sim.eye, T.aimEye); w.mode.act.aim(false); assert.equal(w.sim.eye, T.eye);
});

const homeWith = (camp, creatures, party = []) => { const sim = createSim(db, { seed: 1 }); sim.mode = { kit: { party: party.map((id) => ({ id })) }, result: { outcome: 'home', levels: [], bag: { things: {}, creatures } } }; return C.endTrip(db, camp, sim); };

test('home holds kinds, not a stock: one of each, and a second one only says thanks', () => {
  const camp = C.createCamp(db), sum = homeWith(camp, ['puddleSlug', 'puddleSlug', 'emberMite']);
  assert.deepEqual(camp.animals.map((a) => a.species), ['emberMite', 'puddleSlug']); assert.deepEqual(sum.newcomers.map((n) => n.first), [true, false, false]);
  assert.equal(camp.stores.heartstone, 2 * T.thanks.heartstone); assert.equal(C.rooms(db, C.createCamp(db)) + T.stables.upgrades.length, T.friends.length, 'in the end there is a stall for every kind');
});

test('without a stall a new kind waits in the holding pen and can go on one trip, until it gets one', () => {
  const camp = C.createCamp(db); homeWith(camp, ['puddleSlug', 'sparkMoth', 'frostSnail']);
  const [, , moth, snail] = camp.animals; assert.deepEqual(C.guests(camp), [moth, snail]);
  camp.party = []; assert.equal(C.togglePlace(db, camp, moth.id), 'in'); assert.equal(C.train(db, camp, moth.id), false);
  homeWith(camp, [], [moth.id]); assert.ok(moth.spent); assert.ok(!camp.party.includes(moth.id)); assert.equal(C.togglePlace(db, camp, moth.id), null, 'only once');
  for (const [id, k] of Object.entries(C.roomCost(db, camp))) C.store(camp, id, k);
  assert.ok(C.buildStall(db, camp, moth.id)); assert.ok(!moth.guest && C.canGo(moth)); assert.ok(snail.guest, 'the other one still waits');
});

test('training raises the level a creature starts with', () => {
  const camp = C.createCamp(db), a = camp.animals[0]; assert.equal(C.train(db, camp, a.id), false);
  C.store(camp, 'heartstone', 20); C.store(camp, 'ash', 20); while (C.train(db, camp, a.id)); assert.equal(a.start, T.training.length + 1); assert.ok(a.start < T.levels.most);
  const sim = createSim(db, { seed: 1 }), mode = C.beginTrip(db, camp, sim, {}); assert.equal(mode.friends.groups[0].level, a.start); assert.equal(mode.friends.bodies(mode.friends.groups[0]).length, a.start);
});

test('a save with a stock of creatures becomes one of each kind, and nothing they had is lost', () => {
  const camp = C.createCamp(db); camp.animals = [['emberMite', null, 2], ['emberMite', 'furnaceMite', 5], ['puddleSlug', null, 3], ['emberMite', 'cinderBrood', 1], ['frostSnail', null, 1], ['frostSnail', null, 1]].map(([species, form, best], i) => ({ id: i + 1, species, form, best, trips: 1, tired: false }));
  camp.party = [2, 3]; camp.nextId = 7; camp.stables = 1; camp.stores = {};
  const c = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp;
  assert.deepEqual(c.animals.map((a) => a.species), ['emberMite', 'puddleSlug', 'frostSnail']); assert.deepEqual(Object.keys(c.animals[0].known).sort(), ['0060', '6000']); assert.equal(c.animals[0].form, 'emberMite/0060'); assert.equal(c.animals[0].best, 5);
  assert.deepEqual(c.party, [1], 'as many as the staff leads'); assert.equal(c.stores.heartstone, 3 * T.thanks.heartstone); assert.equal(C.guests(c).length, 0); assert.ok(C.rooms(db, c) >= 3);
});

test('friends sent to an empty spot come back by themselves, also when the player walks on', () => {
  const w = quiet(out()), F = w.F; w.sim.player.pitch = -0.2; w.mode.act.command('attack'); w.run(1); assert.equal(F.order.id, 'attack'); assert.ok(F.spot);
  w.run(3); assert.equal(F.order.id, 'free'); assert.equal(F.spot, null);
  const far = F.addFoe('nest', [0, 0, 0]); w.sim.player.pos = [0, 0, -T.callBack - 3]; F.order = { id: 'attack' }; F.mark = far; w.run(0.1); assert.equal(F.order.id, 'free');
  F.order = { id: 'attack' }; F.mark = F.spot = null; for (const u of F.units) u.order = F.order; w.run(0.1); assert.equal(F.units[0].order.id, 'free', 'nothing left to attack');
});

test('two friends share the food, and one alone levels faster', () => {
  const two = quiet(out({ setup: (c) => { c.staffs.oak = 2; C.togglePlace(db, c, C.unlock(db, c, 'puddleSlug').id); } }));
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

test('home by the gate keeps the sack; a fall loses it', () => {
  for (const safe of [true, false]) {
    const w = quiet(out()), before = { ...w.camp.stores };
    B.put(T, w.mode.bag, 'ash', 3); B.putCreature(T, w.mode.bag, 'sparkMoth');
    if (safe) { w.sim.player.pos = [0, 0, -30]; w.run(0.1); w.sim.player.pos = db.world.gate.slice(); w.run(0.1); } else { w.sim.hurtPlayer(1e6); w.run(0.1); }
    assert.equal(w.mode.state, safe ? 'home' : 'fell');
    const sum = C.endTrip(db, w.camp, w.sim);
    assert.equal(w.camp.animals.length, safe ? 2 : 1); assert.equal(sum.newcomers.length, safe ? 1 : 0);
    assert.equal(w.camp.stores.ash || 0, (before.ash || 0) + (safe ? 3 : 0));
    assert.equal(w.sim.mode, null); assert.equal(w.sim.agents.length, 0);
  }
});

test('staying longer brings worse, and the old ring is a second way home once the hearth is warm', () => {
  const w = quiet(out({ setup: (c) => { c.hearth = 3; } })); w.mode.raidIn = 1e9;
  w.mode.clock = T.danger.stages[2].from + 1; w.run(0.1); assert.equal(w.mode.stage, 2);
  w.mode.clock = 0; w.mode.stage = 0; w.sim.player.pos = [T.ring.at[0], 0, T.ring.at[1]]; w.F.units.length = 0;
  assert.ok(w.mode.act.gather()?.ring); assert.ok(w.mode.waking); w.run(0.1); assert.ok(w.F.foes.length > 5, 'they heard it');
  const peace = (s) => { for (let t = 0; t < s; t += 0.1) { w.F.foes.length = 0; w.run(0.1); } }; peace(T.ring.seconds / T.ring.inside + 0.5); assert.equal(w.mode.result.way, 'ring');
  const cold = quiet(out()); cold.sim.player.pos = [T.ring.at[0], 0, T.ring.at[1]]; assert.equal(cold.mode.act.gather(), null);
});

test('at home: the oak leads one more with every level, forms need a level and what was found', () => {
  const camp = C.createCamp(db), a = camp.animals[0], b = C.unlock(db, camp, 'puddleSlug');
  assert.equal(C.leads(db, camp), 1); C.togglePlace(db, camp, b.id); assert.deepEqual(camp.party, [b.id], 'one place: they swap');
  assert.equal(C.strengthen(db, camp, 'oak'), false); for (const [id, n] of Object.entries(C.strengthenCost(db, camp, 'oak'))) C.store(camp, id, n); assert.ok(C.strengthen(db, camp, 'oak')); C.store(camp, 'heartstone', 2);
  C.togglePlace(db, camp, a.id); assert.deepEqual(camp.party, [b.id, a.id]); assert.equal(C.togglePlace(db, camp, a.id), 'out'); assert.equal(C.togglePlace(db, camp, b.id), 'last');
  C.store(camp, 'ash', 5); assert.equal(C.whyNotEvolve(db, camp, a.id, 'cinderBrood'), 'level');
  a.best = 3; assert.ok(C.evolveTo(db, camp, a.id, 'cinderBrood')); assert.equal(C.whyNotEvolve(db, camp, a.id, 'cinderBrood'), 'done');
  assert.equal(C.whyNotEvolve(db, camp, a.id, 'furnaceMite'), 'needs', 'it can learn the other one too'); assert.equal(a.form, null); assert.ok(!C.wear(db, camp, a.id, '0060')); assert.ok(C.wear(db, camp, a.id, '6000')); assert.equal(a.form, 'emberMite/6000'); assert.ok(C.wear(db, camp, a.id)); assert.equal(a.form, null);
  assert.ok(C.pack(db, camp, 'ash', 1)); assert.equal(C.pack(db, camp, 'heartstone', 1), false, 'not for throwing');
  const back = C.loadCamp(C.saveCamp(camp, createJournal())); assert.deepEqual(back.camp, camp); assert.equal(C.loadCamp('nonsense'), null);
});

test('four staffs, one for each way to fight: from level 2 on both paths are open, and changing is free', () => {
  assert.equal(db.builds.kinds.length, 4); assert.deepEqual(db.builds.kinds.flatMap((k) => k.paths.map((w) => w.id)).sort(), db.builds.staffs.map((s) => s.id).sort());
  const camp = C.createCamp(db); camp.stores = Object.fromEntries(Object.keys(db.materials).map((id) => [id, 50])); assert.equal(C.choosePath(db, camp, 'sickle'), false, 'not at level 1'); assert.equal(C.pathOf(db, camp, 'melee'), 'oak');
  assert.ok(C.strengthen(db, camp, 'oak')); const left = JSON.stringify(camp.stores); assert.equal(C.staffLevel(camp, 'sickle'), 2); assert.ok(C.choosePath(db, camp, 'sickle')); assert.equal(camp.staff, 'sickle'); assert.equal(C.pathOf(db, camp, 'melee'), 'sickle'); assert.equal(JSON.stringify(camp.stores), left);
  assert.ok(C.takeStaff(db, camp, 'horn')); assert.equal(C.pathOf(db, camp, 'melee'), 'sickle', 'it is remembered'); assert.ok(C.choosePath(db, camp, 'oak')); assert.equal(camp.staff, 'horn', 'and changed without taking it up');
  assert.equal(C.makeStaff(db, camp, 'torch'), true); assert.deepEqual([camp.staffs.sling, camp.staffs.torch], [1, undefined], 'a new staff begins with its first path'); assert.equal(C.makeStaff(db, camp, 'sling'), false);
});

test('a save with eight staffs loses nothing: two of a kind are one at the better level, and a page counts for both', () => {
  const load = (staffs, staff, recipes = []) => { const camp = C.createCamp(db); camp.staffs = staffs; camp.staff = staff; camp.recipes = recipes; delete camp.paths; return C.loadCamp(C.saveCamp(camp, createJournal()), db).camp; };
  const a = load({ oak: 1, horn: 1, sickle: 3, veil: 1 }, 'veil', ['staff/sickle', 'staff/oak', 'staff/bell']); assert.deepEqual(a.staffs, { oak: 3, horn: 1, sickle: 3, rod: 2, veil: 2 }); assert.equal(a.staff, 'veil'); assert.deepEqual(a.recipes, ['staff/melee', 'staff/casting']);
  assert.deepEqual(load({ oak: 2, horn: 1 }, 'oak').staffs, { oak: 2, sickle: 2, horn: 1 }); assert.deepEqual(C.loadCamp(C.saveCamp(a, createJournal()), db).camp, a, 'and only once');
});

test('only one staff leads more than one friend, and everything costs something that can be found', () => {
  assert.deepEqual(db.builds.staffs.filter((s) => Math.max(...s.friends) > 1).map((s) => [s.id, s.friends]), [['oak', [1, 2, 3]]]);
  const found = new Set(['heartstone', ...db.world.materials.map((m) => m.material)]);
  for (const c of [...T.forms.map((f) => f.needs), ...db.builds.kinds.flatMap((k) => [k.needs, ...k.costs]), ...T.sack.upgrades, ...T.stables.upgrades, ...T.training.map((c) => ({ heartstone: c.heartstone })), ...T.friends.map((f) => ({ [f.treat]: 1 })), ...T.hearth.map((l) => l.needs)]) for (const id of Object.keys(c || {})) assert.ok(found.has(id), id);
  const held = new Set([...['emberMite'], ...T.sites.flatMap((s) => [...(s.day || []), ...(s.night || [])])]);
  for (const f of T.friends) assert.ok(held.has(f.id), `${f.id} can be found`);
});

test('someone from the older game keeps the kinds they had', () => {
  const camp = C.campFromOldHome(db, { storage: { creatures: { frostSnail: 2, glueToad: 1 } }, loadout: ['sparkMoth', null], plots: [], variants: {} });
  assert.deepEqual(camp.animals.map((a) => a.species).sort(), ['emberMite', 'frostSnail', 'sparkMoth']);
});

test('a whole first trip can be won, and is the same every time', () => {
  const go = () => { const camp = C.createCamp(db), r = playTrip(db, camp, { seed: 5, nests: 1 }); return { r, camp }; }, a = go(), b = go();
  assert.equal(a.r.outcome, 'home'); assert.ok(a.camp.stores.heartstone >= 1); assert.equal(JSON.stringify(a.camp), JSON.stringify(b.camp));
});

test('at home everyone roams, and every station can be reached', () => {
  const db = loadDb(); db.trip.evolution = true; // the changing stones sleep until then
  const camp = C.createCamp(db); camp.stables = 3; for (const f of T.friends) C.unlock(db, camp, f.id); camp.animals[0].form = 'emberMite/0060'; assert.equal(C.guests(camp).length, T.friends.length - 5);
  const sim = createSim(db, { seed: 2, journal: createJournal() }); enterCamp(db, camp, sim);
  assert.equal(sim.agents.length, camp.animals.length); assert.ok(sim.agents.some((a) => a.form === 'emberMite/0060'));
  assert.equal(inside(campSolids(db), sim.player.pos, 0.6), null);
  const all = sim.agents; sim.agents = [];
  for (const s of T.home.stations) {
    const a = Math.atan2(-s.pos[0], -s.pos[1]) + (s.kind === 'hearth' ? 1.1 : 0), r = s.radius + 1; sim.player.pos = [s.pos[0] + Math.sin(a) * r, 0, s.pos[1] + Math.cos(a) * r];
    assert.equal(nearStation(db, sim)?.station?.kind, s.kind); assert.equal(inside(campSolids(db), sim.player.pos, 0.3), null, s.kind);
  }
  sim.agents = all; sim.player.pos = [0, 0, -8];
  const from = all.map((a) => a.pos.slice()), gone = all.map(() => 0);
  for (let t = 0; t < 60; t += STEP) { sim.step(STEP, {}); all.forEach((a, i) => { gone[i] = Math.max(gone[i], Math.hypot(a.pos[0] - from[i][0], a.pos[2] - from[i][2])); }); }
  const free = all.map((a, i) => (a.yard.kind === 'home' ? gone[i] : null)).filter((d) => d != null); assert.ok(free.filter((d) => d > 2.5).length >= free.length - 1, `they move about: ${gone.map((d) => d.toFixed(1))}`);
  for (const a of all) { assert.ok(Math.hypot(a.pos[0], a.pos[2]) < db.home.yard.radius, a.card.name); assert.equal(inside(campSolids(db), a.pos, 0), null, a.card.name); }
  const pen = T.home.guestSpot; for (const a of all.filter((x) => x.yard.kind === 'guest')) assert.ok(Math.hypot(a.pos[0] - pen.at[0], a.pos[2] - pen.at[1]) < pen.range + 0.8);
  const home = all.find((a) => a.yard.kind === 'home'); sim.player.pos = [home.pos[0], 0, home.pos[2] - 0.8]; assert.ok(nearStation(db, sim));
});

test('a way home wakes by itself while the player is about, and whoever stands on it slows it or holds it', () => {
  const R = T.ring, wake = () => { const w = quiet(out({ setup: (c) => { c.hearth = 3; } })); w.mode.wilds.step = () => {}; w.F.units.length = 0; w.F.foes.length = 0; w.sim.player.pos = [R.at[0], 0, R.at[1]]; w.mode.act.gather(); w.run(0.1); w.F.foes.length = 0; w.mode.waking.wave = 9; w.mode.raidIn = 1e9; w.go = (d) => { w.sim.player.pos = [R.at[0], 0, R.at[1] + d]; }; return w; };
  const speed = (w) => { const t = w.mode.waking.t; w.run(1); return w.mode.waking.t - t; }, near = (a, b, why) => assert.ok(Math.abs(a - b) < 0.05, `${why}: ${a}`);
  const w = wake(); near(speed(w), R.inside, 'faster beside it'); w.go(20); near(speed(w), 1, 'and by itself');
  const put = (kind) => { const f = w.F.addFoe(kind, [R.at[0], 0, R.at[1]], { holds: true }); f.stun = 99; return f; };
  put('shard'); put('shard'); near(speed(w), 1 - 2 * R.each, 'two small ones slow it'); put('brute'); near(speed(w), 0, 'a brute holds it'); w.F.foes.length = 0;
  w.go(R.stray + 20); assert.ok(speed(w) < 0, 'it needs somebody about'); w.go(20);
  w.mode.waking.t = R.seconds - 0.01; w.run(0.2); assert.equal(w.mode.waking, null); assert.equal(w.mode.state, 'play', 'it waits for you'); assert.equal(w.mode.open.length, 1);
  put('brute'); w.go(0); w.run(0.1); assert.equal(w.mode.result.way, 'ring');
});

test('those who come to stop it go for the way home, and stand on it', () => {
  const w = quiet(out({ setup: (c) => { c.hearth = 3; } })), R = T.ring; w.mode.wilds.step = () => {}; w.F.units.length = 0; w.F.foes.length = 0; w.sim.player.pos = [R.at[0], 0, R.at[1]]; w.mode.act.gather(); w.sim.player.pos = [R.at[0] + 50, 0, R.at[1]];
  w.run(10); assert.ok(w.mode.waking.foes >= 3, `${w.mode.waking.foes} on it`); assert.ok(w.F.foes.every((f) => !f.hunt));
});
