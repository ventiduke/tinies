// The home the player builds: clearing land, building on lots, small things anywhere, what creatures
// get from what they love, and older saves.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import * as H from '../src/core/trip/homeland.js';
import { enterCamp, refreshCamp, nearStation, campSolids, carry, hold, putDown, letGo } from '../src/core/trip/yard.js';
import { inside, wayOut } from '../src/core/solids.js';
import { loadDb } from './helpers.js';

const db = loadDb(), B = db.buildings, STEP = 1 / 60, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rich = (lands = []) => { const camp = C.createCamp(db); for (const m of db.materialList) C.store(camp, m.id, 99); for (const id of lands) assert.ok(C.clearLand(db, camp, id)); return camp; };
const ALL = B.lands.map((l) => l.id);

test('land is cleared in any order, each piece costs more, and it is paid for once', () => {
  const camp = C.createCamp(db); assert.equal(C.clearLand(db, camp, 'west'), false, 'nothing to pay with');
  for (const [id, n] of Object.entries(B.clearing[0])) C.store(camp, id, n);
  const had = { ...camp.stores }; assert.ok(C.clearLand(db, camp, 'stables')); for (const [id, n] of Object.entries(B.clearing[0])) assert.equal(camp.stores[id] || 0, had[id] - n);
  assert.deepEqual(H.clearCost(db, camp), B.clearing[1]); assert.equal(C.clearLand(db, camp, 'stables'), false, 'once'); assert.equal(C.clearLand(db, camp, 'nowhere'), false);
  const all = rich([...ALL].reverse()); assert.equal(H.clearCost(db, all), null); assert.equal(H.allLots(db, all).length, ALL.length * B.land.lots.length);
});

test('every piece of land joins the yard, no two meet, and every lot fits inside its own', () => {
  const R = db.home.yard.radius, list = ALL.map((id) => H.landAt(db, id)), camp = rich(ALL), lots = H.allLots(db, camp);
  for (const l of list) { const d = far(l.at, [0, 0]); assert.ok(d < R + l.radius - 1.5 && d > R + 2, l.id); assert.ok(far(l.at, db.trip.home.stations.find((s) => s.kind === 'gate').pos) > l.radius + 3, `${l.id} leaves the gate free`); }
  for (const a of list) for (const b of list) if (a !== b) assert.ok(far(a.at, b.at) > a.radius + b.radius, `${a.id} and ${b.id}`);
  for (const l of lots) { assert.ok(far(l.at, H.landAt(db, l.land).at) + B.lot < B.land.radius, l.id); for (const o of lots) if (o !== l) assert.ok(far(o.at, l.at) > 2 * B.lot + 1, `${l.id} and ${o.id} leave a way between them`); assert.ok(far(l.at, [0, 0]) > R + B.lot - 1.5); }
});

test('a building takes a lot, moving is free, and two change places', () => {
  const camp = rich(['west', 'bench']), stone = camp.stores.stoneDust;
  assert.equal(C.build(db, camp, 'pond', { lot: 'stables/0' }), null, 'not cleared yet'); assert.equal(C.build(db, camp, 'pond', { at: [0, 5] }), null, 'only on a lot');
  const pond = C.build(db, camp, 'pond', { lot: 'west/0' }), rock = C.build(db, camp, 'climbingRock', { lot: 'bench/2' }); assert.ok(pond && rock); assert.notEqual(pond.id, rock.id);
  assert.equal(camp.stores.stoneDust, stone - B.building.climbingRock.needs.stoneDust); assert.equal(C.build(db, camp, 'mapRoom', { lot: 'west/0' }), null, 'taken'); assert.equal(C.whyNotBuild(db, camp, 'pond'), 'enough');
  const paid = { ...camp.stores }; assert.ok(H.moveBuilding(db, camp, pond.id, { lot: 'west/1' })); assert.ok(H.moveBuilding(db, camp, pond.id, { lot: 'bench/2' }));
  assert.equal(pond.lot, 'bench/2'); assert.equal(rock.lot, 'west/1'); assert.deepEqual(camp.stores, paid); assert.equal(H.moveBuilding(db, camp, pond.id, { lot: 'stables/1' }), false);
  const poor = C.createCamp(db); poor.lands.push('west'); assert.equal(C.build(db, poor, 'pond', { lot: 'west/0' }), null); assert.equal(C.whyNotBuild(db, poor, 'pond'), 'needs');
});

test('small things stand anywhere inside the fence, but not on a lot, on each other or in a wall', () => {
  const camp = rich(['west']), solids = campSolids(db, camp), put = (at) => C.build(db, camp, 'lamp', { at }, solids);
  assert.ok(put([3, 9])); assert.equal(put([3.3, 9]), null, 'on another'); assert.equal(put([16.8, 0]), null, 'in the fence'); assert.equal(put([0, -12]), null, 'in the cottage'); assert.equal(put([0, 15.5]), null, 'in the gate');
  const lot = H.lotOf(db, camp, 'west/0'), land = H.landAt(db, 'west'); assert.equal(put(lot.at), null, 'on a lot'); assert.ok(put([land.at[0] + 5.6, land.at[1]]), 'in the new land'); assert.equal(put([-H.landAt(db, 'west').at[0], 0]), null, 'beyond the fence');
  const b = camp.buildings[0]; assert.ok(H.moveBuilding(db, camp, b.id, { at: [3.2, 9.1] }, { solids: campSolids(db, { ...camp, buildings: camp.buildings.slice(1) }) }), 'a small step is not in its own way'); assert.deepEqual(b.at, [3.2, 9.1]);
});

test('creatures get a little from what they love, with a limit, and only the first of each counts', () => {
  const camp = rich(ALL), before = H.loveFor(db, camp, 'emberMite'); assert.deepEqual(before, { health: 0, learn: 0, by: [] });
  C.build(db, camp, 'lamp', { at: [3, 9] }); const one = H.loveFor(db, camp, 'emberMite'); C.build(db, camp, 'lamp', { at: [-3, 8] }); assert.deepEqual(H.loveFor(db, camp, 'emberMite'), one); assert.ok(one.learn > 0);
  B.buildings.filter((b) => !b.free).forEach((b, i) => assert.ok(C.build(db, camp, b.id, { lot: `${ALL[i % 5]}/${i % 3}` }), b.id)); C.build(db, camp, 'flowers', { at: [4, 6] });
  for (const f of db.trip.friends) { const l = H.loveFor(db, camp, f.id); assert.ok(l.by.length, `${f.id} loves something`); assert.ok(l.health <= B.love.health && l.learn <= B.love.learn); }
  assert.ok(B.love.health <= 0.15 && B.love.learn <= 0.15, 'the help stays small');
});

test('on a trip: more health, faster learning, a marked nest, and food to throw', () => {
  const plain = rich(), camp = rich(ALL), go = (c) => { const sim = createSim(db, { seed: 5, journal: createJournal() }); c.trips = 1; return { sim, mode: C.beginTrip(db, c, sim, { time: 'day' }) }; };
  C.build(db, camp, 'climbingRock', { lot: 'west/0' }); C.build(db, camp, 'lamp', { at: [3, 9] }); C.build(db, camp, 'mapRoom', { lot: 'west/1' }); C.pack(db, camp, 'basket', 1); C.pack(db, plain, 'basket', 1);
  const a = go(plain), b = go(camp), first = (w) => w.mode.friends.bodies(w.mode.friends.groups[0])[0];
  assert.ok(Math.abs(first(b).max / first(a).max - 1 - B.building.climbingRock.gives.health) < 1e-9);
  a.mode.friends.feed(3); b.mode.friends.feed(3); assert.ok(Math.abs(b.mode.friends.groups[0].xp / a.mode.friends.groups[0].xp - 1 - B.building.lamp.gives.learn) < 1e-9);
  assert.equal(a.mode.sites.filter((s) => s.known).length, 0); const known = b.mode.sites.filter((s) => s.known), d = (s) => Math.hypot(s.nest.pos[0] - b.sim.player.pos[0], s.nest.pos[2] - b.sim.player.pos[2]); assert.equal(known.length, 1); assert.notEqual(known[0].square, 'middle', 'nobody needs to be told of the nest by the gate'); assert.ok(b.mode.sites.every((s) => s.square === 'middle' || d(s) >= d(known[0])));
  b.mode.field.foes.length = 0; b.mode.raidIn = 1e9; b.sim.player.yaw = Math.PI; assert.ok(b.mode.act.toss(0)); assert.equal(b.mode.bag.items.length, 0);
  const g = b.mode.friends.groups[0], xp = g.xp; for (let t = 0; t < 1; t += STEP) b.sim.step(STEP, { yaw: b.sim.player.yaw, pitch: b.sim.player.pitch });
  assert.ok(Math.abs(g.xp - xp - db.trip.throwOf.basket.food * (1 + B.building.lamp.gives.learn)) < 1e-9 || g.level > 1, 'everyone eats');
});

test('a field grows with every trip, up to a limit, home safe or not', () => {
  const camp = C.createCamp(db); camp.lands.push('west'); camp.buildings.push({ id: 90, kind: 'foodField', lot: 'west/0' }); const G = B.building.foodField.grows;
  const trip = (won) => { const sim = createSim(db, { seed: 1, journal: createJournal() }); C.beginTrip(db, camp, sim, {}).finish(won); return C.endTrip(db, camp, sim); };
  assert.deepEqual(trip(true).grown, { [G.id]: G.each }); assert.deepEqual(trip(false).grown, { [G.id]: G.each }); for (let i = 0; i < 5; i++) trip(true); assert.equal(camp.stores[G.id], G.most);
});

test('the fence runs around the cleared land: one can walk in, and nowhere else', () => {
  const camp = rich(), sim = createSim(db, { seed: 2, journal: createJournal() }); enterCamp(db, camp, sim);
  const walk = (id) => { const l = H.landAt(db, id); sim.player.pos = [l.out[0] * 12, 0, l.out[1] * 12]; const yaw = Math.atan2(l.out[0], l.out[1]); for (let t = 0; t < 5; t += STEP) { sim.player.yaw = yaw; sim.step(STEP, { yaw, pitch: 0, forward: 1 }); } return Math.hypot(sim.player.pos[0], sim.player.pos[2]); };
  for (const id of ALL) assert.ok(walk(id) < db.home.yard.radius, id);
  for (const id of ALL) { const at = H.landAt(db, id).door; sim.player.pos = [at[0], 0, at[1]]; assert.equal(nearStation(db, sim)?.land?.id, id); assert.equal(inside(sim.solids, sim.player.pos, 0.3), null, id); C.clearLand(db, camp, id); refreshCamp(db, camp, sim); assert.ok(walk(id) > db.home.yard.radius + 5, id); }
  const l = H.lotOf(db, camp, 'west/0'); C.build(db, camp, 'climbingRock', { lot: 'west/0' }); sim.player.pos = [l.at[0], 0, l.at[1]]; refreshCamp(db, camp, sim); assert.equal(nearStation(db, sim).lot.building.kind, 'climbingRock');
  const s = H.builtSolids(db, camp)[0]; assert.ok(wayOut(s, l.at[0], l.at[1]).gap < 0); assert.ok(sim.solids.some((x) => x.what === 'climbingRock'));
});

test('creatures stay inside the fence and out of what was built', () => {
  const camp = rich(ALL); camp.stables = 5; for (const f of db.trip.friends) C.unlock(db, camp, f.id); B.buildings.filter((b) => !b.free).forEach((b, i) => C.build(db, camp, b.id, { lot: `${ALL[i % 5]}/${i % 3}` }));
  const sim = createSim(db, { seed: 3, journal: createJournal() }); enterCamp(db, camp, sim);
  for (let t = 0; t < 40; t += STEP) sim.step(STEP, {});
  for (const a of sim.agents) { assert.ok(H.insideFence(db, camp, [a.pos[0], a.pos[2]], 0.5), a.card.name); assert.equal(inside(sim.solids, a.pos, 0), null, a.card.name); }
});

test('older saves get an empty homeland, and what is no longer known is left out', () => {
  const camp = C.createCamp(db); delete camp.lands; delete camp.buildings; const back = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp; assert.deepEqual(back.lands, []); assert.deepEqual(back.buildings, []);
  const full = rich(['west']); C.build(db, full, 'pond', { lot: 'west/0' }); C.build(db, full, 'lamp', { at: [3, 9] }); assert.deepEqual(C.loadCamp(C.saveCamp(full, createJournal()), db).camp, full);
  full.buildings.push({ id: 98, kind: 'castle', lot: 'west/1' }, { id: 99, kind: 'pond', lot: 'moon/1' }); full.lands.push('moon'); const kept = C.loadCamp(C.saveCamp(full, createJournal()), db).camp; assert.equal(kept.buildings.length, 2); assert.deepEqual(kept.lands, ['west']);
});

test('something small is carried in front of the player, paid for when it stands, and put back with empty hands', () => {
  const camp = rich(), sim = createSim(db, { seed: 4, journal: createJournal() }); enterCamp(db, camp, sim); const D = B.building.lamp, had = camp.stores.glowResin, go = (x, z, yaw = 0) => { sim.player.pos = [x, 0, z]; sim.player.yaw = yaw; hold(db, sim); return sim.yard.carry.no; };
  assert.equal(carry(db, sim, 'pond'), false, 'too big to carry'); assert.ok(carry(db, sim, 'lamp')); assert.equal(camp.stores.glowResin, had);
  assert.equal(go(3, 7), null); assert.deepEqual(sim.yard.carry.at, [3, 7 + B.hold]); assert.equal(putDown(db, sim), 'built'); assert.equal(camp.stores.glowResin, had - D.needs.glowResin); assert.equal(sim.yard.carry, null); assert.ok(sim.solids.some((s) => s.what === 'lamp'));
  const lamp = camp.buildings[0], at = lamp.at.slice(); assert.equal(nearStation(db, sim)?.built?.id, undefined, 'too far to reach'); sim.player.pos = [3, 0, 8.2]; assert.equal(nearStation(db, sim).built.id, lamp.id);
  assert.ok(carry(db, sim, 'lamp', lamp.id)); assert.equal(sim.yard.built.length, 0); assert.ok(!sim.solids.some((s) => s.what === 'lamp')); assert.equal(go(0, db.home.yard.radius - 1, 0), 'fence'); assert.equal(putDown(db, sim), null); letGo(db, sim); assert.deepEqual(lamp.at, at); assert.equal(sim.yard.built.length, 1);
  carry(db, sim, 'lamp', lamp.id); go(3, 7.2); hold(db, sim, 2); assert.equal(putDown(db, sim), 'moved', 'its own old place is not in its way'); assert.equal(camp.buildings.length, 1); assert.equal(camp.stores.glowResin, had - D.needs.glowResin); assert.ok(Math.abs(lamp.turn - Math.PI * 1.25) < 1e-9);
  camp.stores = {}; assert.equal(carry(db, sim, 'lamp'), false, 'nothing to pay with');
});

test('creatures go to what they love: one at a time up the rock, and everyone may rest', () => {
  const camp = rich(ALL); camp.stables = 5; for (const f of db.trip.friends) C.unlock(db, camp, f.id);
  B.buildings.filter((b) => !b.free).forEach((b, i) => C.build(db, camp, b.id, { lot: `${ALL[i % 5]}/${i % 3}` })); C.build(db, camp, 'lamp', { at: [3, 9] });
  const sim = createSim(db, { seed: 6, journal: createJournal() }); enterCamp(db, camp, sim); const seen = new Set(), rock = H.standing(db, camp).find((b) => b.kind === 'climbingRock'); let hearts = 0, top = 0;
  for (let t = 0; t < 240; t += STEP) {
    sim.step(STEP, {}); hearts += sim.drainEvents().filter((e) => e.kind === 'loves').length;
    const up = sim.agents.filter((a) => a.yard.there && a.yard.use?.kind === 'climbingRock'); assert.ok(up.length <= 1); if (up.length && far([up[0].pos[0], up[0].pos[2]], rock.at) < 0.4) top = Math.max(top, up[0].pos[1]);
    for (const a of sim.agents) if (a.yard.there && a.yard.use) { const { def } = a.yard.use; seen.add(def.id); assert.ok(def.everyone || def.loved.includes(a.speciesId)); }
  }
  assert.ok(hearts > 5); assert.ok(top > 1.6, `on top: ${top}`); for (const k of ['pond', 'sandBath', 'climbingRock', 'restingPlace']) assert.ok(seen.has(k), k);
  for (const a of sim.agents) assert.ok(H.insideFence(db, camp, [a.pos[0], a.pos[2]], 0.5));
  const b = camp.buildings.find((x) => x.kind === 'climbingRock'); H.moveBuilding(db, camp, b.id, { lot: 'west/2' }); refreshCamp(db, camp, sim); for (let t = 0; t < 1; t += STEP) sim.step(STEP, {}); for (const a of sim.agents) if (!a.yard.on && a.card.body.locomotion !== 'fly') assert.ok(a.pos[1] < 0.6, 'nobody is left in the air');
});

test('rested friends hit harder until it wears off', () => {
  const camp = rich(['west']); C.build(db, camp, 'restingPlace', { lot: 'west/0' }); const sim = createSim(db, { seed: 5, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), R = B.building.restingPlace.rest, one = () => mode.friends.bodies(mode.friends.groups[0])[0].damage;
  const events = sim.drainEvents(); assert.ok(events.some((e) => e.what === 'rested')); const strong = one(); mode.friends.step(R.seconds - 1); assert.equal(one(), strong); mode.friends.step(1.1);
  assert.ok(Math.abs(strong / one() - 1 - R.damage) < 1e-9); assert.ok(sim.drainEvents().some((e) => e.what === 'restOver'));
});
