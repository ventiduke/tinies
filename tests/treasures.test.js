// Treasures, chests, leads and falling stars (src/core/trip/treasures.js, data/treasures.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { wayOut } from '../src/core/solids.js';
import * as C from '../src/core/trip/camp.js';
import * as X from '../src/core/trip/treasures.js';

const db = loadDb(), D = db.treasures, STEP = 1 / 60;
const out = (more = {}, seed = 3, time = 'day') => { const camp = Object.assign(C.createCamp(db, seed), { trips: 1 }, more), sim = createSim(db, { seed }), mode = C.beginTrip(db, camp, sim, { time }); mode.raidIn = 1e9; sim.player.rt.maxHp = sim.player.rt.hp = 1e6; return { camp, sim, mode, H: mode.hunt, F: mode.field, run: (s, input = {}) => { for (let t = 0; t < s; t += STEP) { mode.raidIn = 1e9; sim.step(STEP, { yaw: sim.player.yaw, pitch: 0, ...input }); } } }; };
/** Go to a treasure's chest with nobody around. */
const toChest = (g, n = 0) => { const t = g.H.places().filter((q) => !q.foe)[n], p = g.sim.player; p.pos = [t.at[0] + 6, 0, t.at[1]]; g.run(1); const c = g.H.chests.find((q) => q.key === t.key && q.holds.treasure); assert.ok(c, `a chest at ${t.name}`); g.F.foes = []; p.pos = [c.pos[0] + Math.sin(c.yaw) * 1.6, 0, c.pos[2] + Math.cos(c.yaw) * 1.6]; return { t, c, p }; };

test('Every treasure does something known, belongs somewhere, and no two do the same', () => {
  const kinds = new Set();
  for (const t of D.treasures) { assert.ok(t.name && t.does && /^#/.test(t.color), t.id); assert.ok(t.in ? db.lands.biome[t.in] : db.modes.foe[t.from]?.big, t.id); for (const k of Object.keys(t.gives)) { assert.ok(X.EFFECTS.includes(k), `${t.id}: ${k}`); assert.ok(!kinds.has(k), k); kinds.add(k); } }
  assert.equal(kinds.size, X.EFFECTS.length); for (const b of db.lands.biomes) assert.equal(D.treasures.filter((t) => t.in === b.id).length, 2, b.id);
  assert.equal(D.stages.length, db.trip.danger.stages.length); assert.ok(D.stages.every((s, i) => !i || s.gives > D.stages[i - 1].gives), 'staying pays more and more');
});

test('Every land hides all of them, always in the same places, each in one of its own', () => {
  for (const seed of [1, 2, 7, 42]) {
    const camp = C.createCamp(db, seed), list = X.hiding(db, C.landOf(db, camp)); assert.equal(list.length, D.treasures.length, `seed ${seed}`);
    assert.equal(new Set(list.map((t) => t.key)).size, list.length); assert.ok(list[0].metres < 330, 'one is not far'); assert.ok(list.at(-1).metres > 450, 'and one is far');
  }
});

test('No chest stands in a wall', () => {
  for (const m of [...db.lands.marks.filter((q) => !q.boss).map((q) => ({ ...q, caches: [q.cache] })), ...db.lands.towns.filter((t) => t.caches)]) for (const q of m.caches) for (const s of (m.solids || []).filter((o) => o.top)) assert.ok(wayOut(s, ...q).gap > 0.8, `${m.id} ${q}`);
});

test('A chest takes a while, spills what it holds, and the treasure is only kept by who comes home', () => {
  const g = out(), { t, c, p } = toChest(g), near = g.mode.near(); assert.equal(near.chest, c); g.mode.act.gather(); assert.equal(g.H.opening, c);
  g.run(D.chest.treasure * 0.6); assert.ok(!c.open); g.run(D.chest.treasure * 0.6); assert.ok(c.open); assert.deepEqual(g.H.trove, [t.id]); assert.ok(g.F.finds.some((f) => Math.hypot(f.pos[0] - c.pos[0], f.pos[2] - c.pos[2]) < 4));
  assert.ok(g.H.lead.done, 'the first lead is the closest treasure'); assert.ok(p.rt.hp > 0);
  g.mode.finish(false); C.endTrip(db, g.camp, g.sim); assert.deepEqual(g.camp.treasures, [], 'lost after a fall, and out there again');
  const h = out(g.camp); toChest(h); h.mode.act.gather(); h.run(D.chest.treasure * 1.1); h.mode.finish(true); const s = C.endTrip(db, h.camp, h.sim); assert.deepEqual(h.camp.treasures, [t.id]); assert.deepEqual(s.treasures, [t.id]); assert.deepEqual(h.camp.along, [t.id]);
  const again = out(h.camp); assert.ok(!again.H.places().some((q) => q.id === t.id), 'each only once');
});

test('Walking away stops it, and who does not sneak is heard', () => {
  const g = out(), { c, p } = toChest(g), foe = () => { g.F.foes = []; return g.F.addFoe('shard', [c.pos[0] - 12, 0, c.pos[2]], {}); };
  g.mode.act.gather(); g.run(0.5); p.pos = [c.pos[0] + 9, 0, c.pos[2]]; g.run(0.2); assert.equal(g.H.opening, null); assert.equal(c.t, 0);
  p.pos = [c.pos[0] + 1.6, 0, c.pos[2]]; const f = foe(); let heard = false; g.sim.drainEvents(); g.mode.act.gather(); g.run(D.chest.treasure * 0.5); heard = g.sim.drainEvents().some((e) => e.what === 'chestHeard'); assert.ok(heard || f.hunt);
});

test('What treasures do: health, sack, friends, staff, jumping, danger', () => {
  const plain = out(), all = ['warmScarf', 'seedPouch', 'barkCharm', 'copperAcorn', 'sunDisc', 'longKnot', 'sandClock']; const own = (along) => { const camp = Object.assign(C.createCamp(db, 3), { trips: 1, treasures: [...all], along }), sim = createSim(db, { seed: 3 }), mode = C.beginTrip(db, camp, sim, { time: 'day' }); return { camp, sim, mode }; };
  const a = own([]), b = own(['warmScarf', 'seedPouch']), c = own(['barkCharm', 'copperAcorn']), d = own(['sunDisc', 'longKnot']);
  assert.equal(b.sim.player.rt.maxHp, a.sim.player.rt.maxHp + 30); assert.equal(b.mode.bag.slots, a.mode.bag.slots + 2); assert.equal(c.mode.friends.groups[0].level, a.mode.friends.groups[0].level + 1);
  assert.ok(d.mode.abilities.staff.strike.damage > a.mode.abilities.staff.strike.damage * 1.2 && d.mode.abilities.staff.strike.range > a.mode.abilities.staff.strike.range + 0.5);
  assert.equal(plain.mode.boon.late, 1); assert.ok(X.boonOf(db, ['sandClock']).late < 1);
  assert.equal(db.modes.item.oak.range, a.mode.abilities.staff.strike.range, 'the numbers of the staff itself stay as they are');
});

test('Two come along, and three once eight were found; a full sack is unpacked if the pouch stays home', () => {
  const camp = C.createCamp(db, 3); camp.treasures = ['warmScarf', 'seedPouch', 'sunDisc']; for (const id of camp.treasures) C.toggleTreasure(db, camp, id); assert.deepEqual(camp.along, ['seedPouch', 'sunDisc']);
  const n = C.sackSlots(db, camp); camp.stores.marshWater = 99; while (C.pack(db, camp, 'marshWater', 1)); assert.equal(C.places(db, camp.packed), n); C.toggleTreasure(db, camp, 'seedPouch'); assert.equal(C.places(db, camp.packed), n - 2);
  camp.treasures = D.treasures.slice(0, 8).map((t) => t.id); assert.equal(X.takes(db, camp), 3); assert.equal(C.toggleTreasure(db, camp, 'tinSafe'), null);
});

test('The spare core gets the player up once, and the tin safe keeps two places', () => {
  const g = out({ treasures: ['spareCore', 'tinSafe'], along: ['spareCore', 'tinSafe'] }), p = g.sim.player; g.mode.bag.items.push({ kind: 'thing', id: 'heartstone', n: 1 }, { kind: 'thing', id: 'ash', n: 3 }, { kind: 'thing', id: 'marshWater', n: 3 });
  g.sim.hurtPlayer(1e9); assert.equal(p.state, 'active'); assert.ok(p.rt.hp > 1); g.run(3); assert.equal(g.mode.state, 'play'); g.sim.hurtPlayer(1e9); g.run(0.1); assert.equal(g.mode.state, 'fell');
  const before = { ...g.camp.stores }; C.endTrip(db, g.camp, g.sim); assert.equal(g.camp.stores.heartstone || 0, (before.heartstone || 0) + 1); assert.equal(g.camp.stores.ash, (before.ash || 0) + 3); assert.equal(g.camp.stores.marshWater, before.marshWater);
});

test('Stars fall once something stirs, somebody comes for them, and they go out', () => {
  const g = out(); g.run(1); g.H.next = 0; g.run(1); assert.equal(g.H.star, null, 'not while it is quiet');
  g.mode.clock = 130; g.H.next = 0; g.run(0.5); const s = g.H.star; assert.ok(s?.falls > 0); const n = g.F.foes.length; g.run(D.stars.falls + 0.2); assert.ok(s.falls <= 0); assert.ok(g.F.foes.length > n);
  g.F.foes = []; g.sim.player.pos = [s.pos[0] + 1, 0, s.pos[2]]; assert.equal(g.mode.near().chest, s); g.mode.act.gather(); g.run(D.chest.star + 0.2); assert.equal(g.H.caught, 1); assert.equal(g.H.star, null);
  const more = D.stars.hearts[1] + D.stages[0].gives; assert.equal(g.F.finds.filter((f) => f.id === 'heartstone' && Math.hypot(f.pos[0] - s.pos[0], f.pos[2] - s.pos[2]) < 3.5).length, more);
  g.H.next = 0; g.run(0.3); assert.ok(g.H.star); g.F.foes = []; g.H.star.falls = 0; g.H.star.left = 0.1; g.run(0.3); assert.equal(g.H.star, null);
});

test('Leads: one on the first trip, then three to pick from, and a reward for coming home', () => {
  const camp = C.createCamp(db, 5); assert.equal(C.leadList(db, camp).length, 1); assert.equal(C.leadNow(db, camp).kind, 'first');
  { const sim = createSim(db, { seed: 5 }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), s = mode.sites.find((q) => q.square === 'middle'); assert.ok(s.captive, 'the nest by the gate holds somebody'); mode.field.hurtFoe(s.nest, 1e9, { from: s.nest.pos }); assert.ok(mode.hunt.lead.done); camp.lead = null; }
  for (camp.trips = 1; camp.trips < 14; camp.trips++) { const list = C.leadList(db, camp); assert.equal(list.length, 3); assert.equal(new Set(list.map((l) => l.id)).size, 3); assert.equal(list[0].kind, 'treasure'); for (const l of list) assert.ok(!/[{}]/.test(l.name + l.line), l.line); }
  camp.trips = 1; const pick = C.leadList(db, camp).find((l) => l.reward && l.n > 1); assert.ok(C.chooseLead(db, camp, pick.id)); assert.ok(!C.chooseLead(db, camp, 'nothing'));
  const g = { sim: createSim(db, { seed: 5 }) }; const mode = C.beginTrip(db, camp, g.sim, { time: 'day' }); assert.equal(mode.hunt.lead.id, pick.id); mode.hunt.score(pick.kind, pick.n); assert.ok(mode.hunt.lead.done);
  const had = camp.stores.heartstone || 0; mode.finish(true); C.endTrip(db, camp, g.sim); assert.equal(camp.stores.heartstone, had + pick.reward.heartstone); assert.equal(camp.lead, null);
  camp.treasures = D.treasures.map((t) => t.id); assert.ok(C.leadList(db, camp).length >= 2, 'there is still something to do with all of them found');
});

test('A nest counts once, however it was emptied, and gives more late on a trip', () => {
  const g = out(), s = g.mode.sites[0]; g.mode.stage = 2; g.mode.clock = 220; g.F.finds = []; g.F.hurtFoe(s.nest, 1e9, { from: s.nest.pos }); g.run(0.2);
  assert.equal(g.F.finds.filter((f) => f.id === 'heartstone').length, s.hearts + D.stages[2].gives); assert.ok(s.paid);
});

test('An old save gets an empty shelf, and a save keeps what stands on it', () => {
  const camp = C.createCamp(db, 3); delete camp.treasures; delete camp.along; delete camp.lead; const old = C.loadCamp(C.saveCamp(camp, {}), db).camp; assert.deepEqual([old.treasures, old.along, old.lead], [[], [], null]);
  old.treasures = ['sunDisc', 'gone']; old.along = ['sunDisc']; const kept = C.loadCamp(C.saveCamp(old, {}), db).camp; assert.deepEqual(kept.treasures, ['sunDisc']); assert.deepEqual(kept.along, ['sunDisc']);
});
