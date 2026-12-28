// The big wild on a trip: squares fill and sleep, old gates can be woken, the map fills in. The land itself is in world.test.js.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import { createWorld, placePiece } from '../src/core/trip/world.js';
import { keepOut, floorUnder, inside, solidGrid, wayOut } from '../src/core/solids.js';
import { createRng } from '../src/core/rng.js';
import * as C from '../src/core/trip/camp.js';
import { everyNest, loadDb } from './helpers.js';

const db = everyNest(loadDb()), L = db.lands, T = db.trip, S = L.cell, STEP = 1 / 60;
const plans = (world, reach, run) => { for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) run(world.plan(i, j)); }; // without what grows there: much faster
const every = (world, reach, run) => { for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) run(world.cell(i, j)); };
const plain = (c) => JSON.stringify([c.kind, c.at, c.turn, c.land?.id, c.mark?.id, c.solids, c.bushes]);
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const out = ({ seed = 4, wild = {}, time = 'day', setup = () => {} } = {}) => {
  const camp = C.createCamp(db, 77); Object.assign(camp.wild, wild); camp.trips = 3; setup(camp);
  const sim = createSim(db, { seed, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time });
  return { camp, sim, mode, F: mode.field, p: sim.player, go: (x, z) => { sim.player.pos = [x, 0, z]; mode.wilds.look(); }, run: (s, input = {}) => { for (let t = 0; t < s; t += STEP) sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch, ...input }); } };
};

test('the first gate has little to give: one nest, two sorts of finds, a few berries, and the rest is out there', () => {
  const plainDb = loadDb(), O = plainDb.trip.opening, begin = (species, time = 'day', seed = 1) => { const camp = C.createCamp(plainDb, seed); camp.trips = 3; for (const s of species) camp.animals.push({ ...camp.animals[0], id: camp.nextId++, species: s }); const sim = createSim(plainDb, { seed }); return C.beginTrip(plainDb, camp, sim, { time }); };
  for (const time of ['day', 'night']) for (const seed of [1, 2, 3]) {
    const mode = begin(['bee'], time, seed), here = (list) => list.filter((o) => mode.wilds.keyAt(o.pos) === 'middle'), finds = here(mode.field.finds), things = finds.filter((f) => f.id !== 'berries');
    const sites = mode.sites.filter((s) => s.square === 'middle'); assert.equal(sites.length, 1); assert.ok(!sites[0].captive, 'with friends at home it holds nobody'); assert.equal(sites[0].hearts, 1);
    assert.ok(new Set(things.map((f) => f.id)).size <= 2); assert.ok(things.length <= 3); assert.equal(finds.length - things.length, O.berries.length); assert.ok(O.berries.length <= 5);
  }
  assert.ok(O.first.includes(begin([]).sites.find((s) => s.square === 'middle').captive.speciesId), 'who has one friend finds a second there');
  // What the first gate does not have lies out there, and every kind of friend does too.
  const out_ = new Set(), folk = new Set(); for (const b of plainDb.lands.biomes) { b.finds.forEach((id) => out_.add(id)); for (const id of Object.keys(b.lands)) { plainDb.world.materials.filter((m) => m.terrain === id).forEach((m) => out_.add(m.material)); const s = plainDb.trip.sites.find((q) => q.id === id); [...(s.day || []), ...(s.night || [])].forEach((q) => folk.add(q)); } }
  for (const m of plainDb.world.materials) assert.ok(out_.has(m.material), m.material); for (const id of Object.keys(plainDb.builds.creature)) assert.ok(folk.has(id) || O.first.includes(id), id);
});

test('squares fill as you come near, sleep behind you, and are as you left them', () => {
  const w = out(), land = w.mode.wilds, far = () => w.F.foes.length;
  const before = far(); assert.equal(w.mode.sites.filter((s) => s.square === 'middle').length, T.sites.length);
  const nest = w.mode.sites.find((s) => s.id === 'marsh').nest; nest.hp = 7; const finds = w.F.finds.filter((f) => land.keyAt(f.pos) === 'middle').length;
  w.go(0, 420); assert.ok(w.mode.sites.some((s) => s.square !== 'middle')); assert.ok(!w.F.foes.includes(nest), 'the middle sleeps'); assert.ok(far() < before * 3);
  assert.ok(w.F.foes.every((f) => d2([f.pos[0], f.pos[2]], [0, 420]) < 200));
  const sites = w.mode.sites.length; w.go(0, -49); assert.ok(w.F.foes.includes(nest)); assert.equal(nest.hp, 7); assert.equal(w.F.finds.filter((f) => land.keyAt(f.pos) === 'middle').length, finds);
  w.go(0, 420); assert.equal(w.mode.sites.length, sites, 'nothing is made twice'); assert.equal(new Set(w.F.finds.map((f) => f.seed)).size, w.F.finds.length);
});

test('what lives there changes with the trip, the land does not', () => {
  const a = out({ seed: 1 }), b = out({ seed: 2 }), at = (w) => { w.go(200, 200); return JSON.stringify(w.F.finds.map((f) => f.pos)); };
  assert.notEqual(at(a), at(b)); assert.equal(plain(a.mode.world.cell(4, 4)), plain(b.mode.world.cell(4, 4)));
});

test('far from a gate foes are tougher and there is more to bring home', () => {
  const w = out(), size = (id) => { let sum = 0, n = 0, hearts = 0; every(w.mode.world, 6, (c) => { if (!c.land || w.mode.world.tierAt(...c.at).id !== id) return; w.go(...c.at); for (const s of w.mode.sites.filter((q) => q.square === c.key)) { sum += s.nest.max / T.sites.find((q) => q.id === s.land).scale; hearts += s.hearts - T.sites.find((q) => q.id === s.land).hearts; n += 1; } }); return [sum / n, hearts / n]; };
  const [near, middle, far, deep] = L.tiers.map((t) => size(t.id)); for (const k of [0, 1]) assert.ok(near[k] < middle[k] && middle[k] < far[k] && far[k] < deep[k]);
});

const oldGate = (w) => { let best = null; plans(w, 9, (c) => { if (c.gate && (!best || d2(c.at, [0, 0]) < d2(best.at, [0, 0]))) best = c; }); return best; };
test('an old gate is found, woken, brings you home, and is a way out from then on', () => {
  const w = out(), g = oldGate(w.mode.world); w.sim.wild.leftGate = true; w.go(g.at[0], g.at[1] - 12); w.F.foes.length = 0; w.mode.raidIn = 1e9; w.p.yaw = 0; w.run(0.1);
  const gate = w.mode.wilds.gates.find((x) => x.key === g.key); assert.ok(gate.known, 'seen on foot'); assert.ok(!gate.awake);
  w.p.pos = [g.at[0], 0, g.at[1]]; w.run(1); assert.equal(w.mode.state, 'play', 'a sleeping gate does nothing'); assert.ok(w.mode.near().gate);
  assert.ok(w.mode.act.gather()); w.run(0.1); assert.ok(w.F.foes.length > 5, 'they hear it'); for (let t = 0; t < T.ring.seconds / T.ring.inside + 0.5; t += 0.1) { w.F.foes.length = 0; w.run(0.1); } assert.equal(w.mode.state, 'home'); assert.equal(w.mode.result.way, 'oldGate');
  C.endTrip(db, w.camp, w.sim); assert.deepEqual(w.camp.wild.gates, [g.key]);
  assert.equal(C.startAt(w.camp, '99,99'), false); assert.equal(C.startAt(w.camp, g.key), false, 'awake is a way home, not yet a start');
  Object.assign(w.camp.stores, C.startGates(db, w.camp)[1].needs); assert.ok(C.buildStart(db, w.camp, g.key));
  const again = C.loadCamp(C.saveCamp(w.camp, createJournal()), db).camp, sim = createSim(db, { seed: 8, journal: createJournal() }), mode = C.beginTrip(db, again, sim, { time: 'day' });
  assert.ok(d2([sim.player.pos[0], sim.player.pos[2]], g.at) < 9); assert.ok(!mode.near()?.gate);
  sim.player.pos = [g.at[0], 0, g.at[1] + 14]; sim.step(STEP, {}); assert.equal(mode.state, 'play'); sim.player.pos = [g.at[0], 0, g.at[1]]; sim.step(STEP, {}); assert.equal(mode.state, 'home');
});

test('a save from before the big wild gets a land of its own, and keeps it', () => {
  const camp = C.createCamp(db); delete camp.wild; const text = C.saveCamp(camp, createJournal()), a = C.loadCamp(text, db).camp; assert.deepEqual(a.wild, C.loadCamp(text, db).camp.wild); assert.deepEqual(a.wild.gates, []);
});

test('landmarks are made of pieces that exist, and gates to start at come closest first', async () => {
  const { readFileSync } = await import('node:fs'), { createCamp, startGates, startAt } = await import('../src/core/trip/camp.js');
  const ids = new Set(JSON.parse(readFileSync(new URL('../assets/nature/list.json', import.meta.url), 'utf8')).map((p) => p.id));
  for (const m of [...db.lands.marks, ...db.lands.towns, ...db.lands.nooks]) { assert.ok(m.pieces?.length || m.solids.some((s) => s.kind !== 'body'), `${m.id} can be seen`); for (const p of m.pieces || []) assert.ok(ids.has(p.id), p.id); }
  const camp = createCamp(db, 4); assert.equal(startGates(db, camp).length, 1);
  camp.wild.gates.push('9,-1', '4,-1'); camp.wild.starts.push('4,-1'); const list = startGates(db, camp);
  assert.deepEqual(list.map((g) => g.key), [null, '4,-1', '9,-1']); assert.equal(list[1].way, 'east');
  assert.equal(startAt(camp, '4,-1'), true); assert.equal(startAt(camp, '1,1'), false); assert.equal(camp.wild.from, '4,-1');
});

test('a start is built at a gate that is awake, for a price that grows with the distance', () => {
  const camp = C.createCamp(db, 4), w = createWorld(db, 4), sorts = Object.fromEntries(db.lands.tiers.map((t) => [t.id, []])); camp.stores = {};
  for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const c = w.plan(i, j); if (c.gate) sorts[w.tierAt(...c.at).id].push(c.key); } assert.equal(sorts.near.length, 0, 'no old gate close to home');
  const [near, far] = [sorts.far[0], sorts.deep[0]]; assert.equal(C.buildStart(db, camp, near), false, 'it sleeps'); camp.wild.gates.push(near, far);
  const g = C.startGates(db, camp).find((x) => x.key === near), h = C.startGates(db, camp).find((x) => x.key === far); assert.ok(!g.built && h.needs.heartstone > g.needs.heartstone);
  assert.equal(C.buildStart(db, camp, near), false, 'nothing to pay with'); assert.deepEqual(C.ideas(db, camp).gate, []); Object.assign(camp.stores, g.needs); assert.deepEqual(C.ideas(db, camp).gate, [near]);
  assert.ok(C.buildStart(db, camp, near)); assert.deepEqual(camp.stores, {}, 'paid'); assert.equal(camp.wild.from, near); assert.deepEqual(camp.wild.starts, [near]); assert.equal(C.buildStart(db, camp, near), false, 'only once');
  assert.ok(C.startAt(camp, null)); assert.equal(C.startAt(camp, far), false);
});

test('a save from before starts were built keeps the gates it could start at', () => {
  const camp = C.createCamp(db, 4); camp.wild.gates.push('4,-1'); camp.wild.from = '4,-1'; delete camp.wild.starts;
  const { wild } = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp; assert.deepEqual(wild.starts, wild.gates); assert.ok(wild.starts.includes(wild.from));
});

test('the map fills in where the player or the drone goes, and is kept after a fall', async () => {
  const M = await import('../src/core/trip/map.js'), camp = C.createCamp(db, 4), sim = createSim(db, 5, { journal: createJournal() });
  C.beginTrip(db, camp, sim); const mode = sim.mode, size = db.lands.cell, before = mode.map.seen.size;
  sim.player.pos = [0, 0, size * 3.5]; for (let k = 0; k < 40; k++) sim.step(1 / 60);
  assert.ok(mode.map.seen.has('0,3') && !mode.map.seen.has('0,9') && mode.map.seen.size > before); assert.ok(![...mode.map.seen].some((k) => mode.world.cell(...k.split(',').map(Number)).middle), 'the middle is always known');
  mode.map.look([0, 6, size * 8.5], true); assert.ok(mode.map.seen.has('0,8'), 'the drone sees too');
  mode.map.pins = M.withPin(db, M.withPin(db, [], 'go', [0, size * 3.5]), 'danger', [12, size * 3.5]); mode.map.look(sim.player.pos); assert.deepEqual(mode.map.pins.map((p) => p.kind), ['danger'], 'a place to go to is done with once one is there, a note stays'); mode.map.pins = M.withPin(db, [], 'go', [500, 20]);
  const seen = mode.map.seen.size; mode.finish(false); const r = C.endTrip(db, camp, sim); assert.equal(r.places, seen - 1, 'the first lair is known from the start, so it is not new'); assert.equal(camp.wild.seen.length, seen); assert.deepEqual(camp.wild.pins, [{ kind: 'go', at: [500, 20] }]);
  const back = C.loadCamp(C.saveCamp(camp, createJournal()), db); assert.deepEqual(back.camp.wild, camp.wild);
  C.beginTrip(db, camp, sim); assert.ok(sim.mode.map.seen.has('0,8') && sim.mode.map.fresh === 0, 'nothing here is new');
  const w = createWorld(db, 4), c = w.cell(0, 3), a = M.about(w, c); assert.ok(a.name && a.tier.name && a.metres > 0); assert.equal(M.known(w, camp.wild.seen).squares, seen);
  delete camp.wild.seen; delete camp.wild.pins; camp.wild.flag = [30, 40]; camp.wild.gates.push('4,-1'); const older = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp.wild; assert.deepEqual(older.seen, ['4,-1'], 'an older save knows its gates'); assert.deepEqual(older.pins, [{ kind: 'go', at: [30, 40] }], 'and its flag is a pin now');
  // Pins: one on a spot, not too many, and the point that somebody looks at.
  let pins = []; for (let i = 0; i < 30; i++) pins = M.withPin(db, pins, 'look', [i * 20, 0]); assert.equal(pins.length, db.lands.map.most); assert.equal(M.withPin(db, pins, 'good', [580, 2]).length, pins.length); assert.equal(M.pinAt(pins, [581, 3], 6).at[0], 580); assert.equal(M.pinAt(pins, [581, 60], 6), null);
  const flat = { heightAt: () => 0 }, [x, z] = M.groundAhead(flat, [0, 2, 0], [0, -0.1, 0.995], 170); assert.ok(Math.abs(x) < 0.01 && z > 18 && z < 22); assert.equal(M.groundAhead(flat, [0, 2, 0], [0, 0.4, 0.9], 170)[1], 170);
});

test('from a lookout one sees far, once a trip', () => {
  const w = out({ seed: 3 }); let c = null; every(w.mode.world, 6, (x) => { if (x.look && (!c || d2(x.at, [0, 0]) < d2(c.at, [0, 0]))) c = x; });
  const before = w.mode.map.seen.size; w.go(...c.at); w.F.foes.length = 0; w.mode.raidIn = 1e9; w.run(0.1);
  assert.ok(w.mode.looks.has(c.key)); assert.ok(w.mode.map.seen.size > before + 8, 'the map fills in');
  for (const s of w.mode.sites) if (d2([s.nest.pos[0], s.nest.pos[2]], c.at) < L.look.sees - 2 && !s.nest.dead) assert.ok(s.known, s.id);
});

test('a save from an older land keeps its woken gates: each is the closest one now, and on the map', () => {
  const camp = C.createCamp(db, 4); camp.wild.land = 1; camp.wild.gates = ['4,-1', '-5,3']; camp.wild.from = '4,-1'; camp.wild.seen = [];
  const { wild } = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp, w = createWorld(db, 4); assert.equal(wild.land, db.lands.version); assert.ok(wild.gates.length && wild.gates.length <= 2);
  for (const k of wild.gates) { assert.ok(w.cell(...k.split(',').map(Number)).gate, `${k} is a gate`); assert.ok(wild.seen.includes(k), `${k} is on the map`); } assert.ok(wild.from === null || wild.gates.includes(wild.from));
});
