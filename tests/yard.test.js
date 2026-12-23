import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import { createHome, stored, plant, packCreature, loadoutCapacity, loadoutWeight, beginRun, finishRun } from '../src/core/home.js';
import { enterYard, refreshYard, nearby, pettable, pickUp, letOut, pet, plotPos, stationPos } from '../src/core/yard.js';

const STEP = 1 / 60;
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
function setup(seed = 31) {
  const db = loadDb();
  const journal = createJournal();
  const home = createHome(db);
  const sim = createSim(db, { seed, journal, variants: home.variants });
  enterYard(db, home, sim);
  return { db, journal, home, sim, Y: db.home.yard };
}
const residents = (sim, kind) => sim.agents.filter((a) => a.yard && a.yard.kind === kind);
function walkTo(sim, target, stop = 0.3, seconds = 30) {
  for (let t = 0; t < seconds; t += STEP) {
    const p = sim.player.pos, dx = target[0] - p[0], dz = target[2] - p[2];
    if (Math.hypot(dx, dz) <= stop) return true;
    sim.step(STEP, { forward: 1, yaw: Math.atan2(dx, dz), pitch: 0 });
  }
  return false;
}

test('the yard layout fits inside its fence, with room for every plot the home can have', () => {
  const db = loadDb(), Y = db.home.yard;
  const maxPlots = db.home.starter.plots.length + db.home.unlocks.filter((u) => u.kind === 'plot').length;
  assert.ok(Y.plots.length >= maxPlots, 'a place for every plot');
  for (const xz of Y.plots) assert.ok(Math.hypot(...xz) + Y.plotRadius < Y.radius - 1);
  for (const s of Y.stations) assert.ok(Math.hypot(...s.pos) - s.radius < Y.radius, `${s.id} can be reached`);
  assert.deepEqual(Y.stations.map((s) => s.kind).sort(), ['cottage', 'evolution', 'gate', 'packing']);
  // Nothing stands on anything else, and the player does not start inside a wall.
  const things = [...Y.stations.map((s) => ({ pos: s.pos, r: s.radius })), ...Y.plots.map((pos) => ({ pos, r: Y.plotRadius }))];
  for (const a of things) for (const b of things) {
    if (a !== b) assert.ok(Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]) >= a.r + b.r, 'no overlap');
  }
  for (const t of things) assert.ok(Math.hypot(Y.start[0] - t.pos[0], Y.start[2] - t.pos[1]) > t.r + 1);
});

test('arriving home: each planted plot shows its crop, and creatures from storage roam the meadow', () => {
  const { db, home, sim, Y } = setup();
  assert.ok(sim.yard && !sim.wild);
  assert.deepEqual(sim.player.pos, Y.start);
  const planted = home.plots.map((p, i) => ({ ...p, i })).filter((p) => p.variantId);
  assert.equal(residents(sim, 'crop').length, planted.length * Y.cropShown);
  for (const a of residents(sim, 'crop')) {
    assert.equal(a.variantId, home.plots[a.yard.plot].variantId);
    assert.ok(d2(a.pos, plotPos(db, a.yard.plot)) <= Y.plotRadius);
  }
  const roam = residents(sim, 'stored');
  const expected = Object.keys(home.storage.creatures).reduce((n, id) => n + Math.min(stored(home, id), Y.roamersPerStrain), 0);
  assert.equal(roam.length, Math.min(Y.roamersMax, expected));
  for (const a of sim.agents) assert.equal(a.faction, 'neutral');
  assert.deepEqual(sim.yard.plots.map((p) => p.variantId), home.plots.map((p) => p.variantId));
  assert.equal(sim.sack.items.length, 0, 'nothing packed yet');
});

test('home is peaceful: a minute passes, creatures amble about, and nothing is hurt or changed', () => {
  const { db, home, sim, Y } = setup();
  const before = sim.agents.map((a) => ({ a, pos: a.pos.slice(), hp: a.rt.hp }));
  const counts = JSON.stringify(home.storage.creatures);
  sim.drainEvents();
  sim.run(60, {});
  const bad = sim.events.filter((e) => ['hit', 'reaction', 'death', 'payoff', 'attack', 'eat'].includes(e.type));
  assert.equal(bad.length, 0, 'no fighting, feeding or reactions');
  assert.equal(sim.zones.length, 0);
  assert.equal(sim.agents.length, before.length);
  for (const { a, hp } of before) { assert.equal(a.rt.hp, hp); assert.equal(a.rt.energy, 0); }
  assert.ok(before.filter(({ a, pos }) => d2(a.pos, pos) > 0.5).length >= before.length / 2, 'most of them have moved');
  for (const a of sim.agents) assert.ok(d2(a.pos, a.yard.spot) <= a.yard.range + 1.5, `${a.card.name} stays around its spot`);
  assert.equal(JSON.stringify(home.storage.creatures), counts);
});

test('the fence and the cottage walls hold the player in', () => {
  const { sim, Y } = setup();
  sim.run(12, { forward: 1, yaw: Math.PI / 2, pitch: 0, sprint: true });
  assert.ok(Math.hypot(sim.player.pos[0], sim.player.pos[2]) <= Y.radius - 0.69);
  const cottage = Y.stations.find((s) => s.kind === 'cottage'), wall = Y.solids.find((s) => s.what === 'cottage');
  walkTo(sim, stationPos(cottage), 0.3, 12);
  assert.ok(sim.player.pos[2] >= wall.at[1] + wall.half[1], 'stopped at the wall');
});

test('walking up to a station or a plot is how it is used', () => {
  const { db, home, sim, Y } = setup();
  sim.agents.length = 0; // nobody underfoot
  assert.equal(nearby(db, home, sim), null, 'nothing in reach at the door');
  for (const s of Y.stations) {
    walkTo(sim, stationPos(s), 0.3, 20);
    const near = nearby(db, home, sim);
    assert.ok(near && near.kind === 'station' && near.station.id === s.id, `at the ${s.name}`);
  }
  home.plots.forEach((_, i) => {
    walkTo(sim, plotPos(db, i), 0.5, 20);
    assert.deepEqual(nearby(db, home, sim), { kind: 'plot', index: i });
  });
});

test('picking a creature up packs it, and letting it out unpacks it', () => {
  const { db, home, sim } = setup();
  const one = residents(sim, 'stored')[0], id = one.variantId, had = stored(home, id);
  sim.player.pos = [one.pos[0] + 0.6, 0, one.pos[2]];
  const near = nearby(db, home, sim);
  assert.equal(near.kind, 'creature');
  assert.equal(pickUp(db, home, sim, near.agent), true);
  assert.equal(stored(home, id), had - 1);
  assert.deepEqual(home.loadout, [near.agent.variantId]);
  assert.equal(sim.sack.items.length, 1, 'the sack on your back shows it');
  assert.equal(sim.sack.items[0].variantId, id);
  assert.ok(!sim.agents.includes(near.agent));
  // Let it out again.
  const out = letOut(db, home, sim);
  assert.equal(out.variantId, id);
  assert.equal(stored(home, id), had);
  assert.deepEqual(home.loadout, []);
  assert.equal(sim.sack.items.length, 0);
  assert.ok(d2(out.pos, sim.player.pos) < 2);
  assert.ok(sim.agents.includes(out), 'the one just let out is the one that stays');
  assert.equal(letOut(db, home, sim), null, 'nothing left to let out');
  // Crop creatures are not picked up, and a full sack takes no more.
  const crop = residents(sim, 'crop')[0];
  sim.player.pos = [crop.pos[0] + 0.3, 0, crop.pos[2]];
  assert.notEqual((nearby(db, home, sim) || {}).kind === 'creature' && nearby(db, home, sim).agent, crop);
  home.storage.creatures.pebbleback = 20;
  while (packCreature(db, home, 'pebbleback')) { /* fill the sack */ }
  refreshYard(db, home, sim);
  assert.ok(loadoutWeight(db, home) > loadoutCapacity(db, home) - 5);
  const heavy = residents(sim, 'stored').find((a) => a.variantId === 'pebbleback');
  assert.equal(pickUp(db, home, sim, heavy), false);
  assert.ok(sim.agents.includes(heavy));
});

test('a petted creature keeps you company for a while, then goes back to its own business', () => {
  const { db, sim, Y } = setup();
  const one = residents(sim, 'stored')[0];
  sim.player.pos = [one.pos[0] + 0.8, 0, one.pos[2]];
  assert.equal(pettable(db, sim), one);
  sim.drainEvents();
  assert.equal(pet(db, sim), one);
  assert.ok(sim.events.some((e) => e.type === 'yard' && e.kind === 'pet'));
  // Walk to the far side of the yard: it comes along.
  walkTo(sim, [9, 0, -9], 0.5, 8);
  sim.run(2, {});
  assert.ok(d2(one.pos, sim.player.pos) < 4, 'it followed');
  sim.run(Y.followSeconds + 25, {});
  assert.ok(d2(one.pos, one.yard.spot) <= one.yard.range + 1.5, 'and wandered home again');
});

test('the yard follows home: planting changes what a plot shows, and a run clears and restores it', () => {
  const { db, home, sim, Y } = setup();
  const empty = home.plots.findIndex((p) => !p.variantId);
  assert.ok(plant(db, home, empty, 'sparkMoth'));
  const v = sim.yard.version;
  refreshYard(db, home, sim);
  assert.ok(sim.yard.version > v);
  assert.equal(residents(sim, 'crop').filter((a) => a.yard.plot === empty && a.variantId === 'sparkMoth').length, Y.cropShown);
  assert.equal(sim.yard.plots[empty].variantId, 'sparkMoth');
  // Out through the gate and back.
  packCreature(db, home, 'emberMite');
  refreshYard(db, home, sim);
  beginRun(db, home, sim, { time: 'day' });
  assert.equal(sim.yard, null);
  assert.ok(sim.wild);
  assert.ok(!sim.agents.some((a) => a.yard));
  assert.equal(sim.sack.items.length, 1);
  finishRun(db, home, sim, 'return');
  enterYard(db, home, sim);
  assert.ok(sim.yard && !sim.wild);
  assert.ok(residents(sim, 'crop').length > 0);
});
