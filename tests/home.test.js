import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal, witnessReaction, reactionTier } from '../src/core/journal.js';
import {
  createHome, stored, cardOf, packCreature, unpackCreature, moveInLoadout, packMaterial, unpackAll,
  loadoutWeight, loadoutCapacity, plant, clearPlot, syncUnlocks, beginRun, finishRun, serialize, deserialize,
} from '../src/core/home.js';

const STEP = 1 / 60;
function setup(seed = 21) {
  const db = loadDb();
  const journal = createJournal();
  const home = createHome(db);
  const sim = createSim(db, { seed, journal, variants: home.variants });
  return { db, journal, home, sim };
}
/** Walk toward a point until within `stop` metres (or time runs out). */
function walkTo(sim, target, stop = 1, seconds = 60) {
  for (let t = 0; t < seconds; t += STEP) {
    const p = sim.player.pos, dx = target[0] - p[0], dz = target[2] - p[2];
    if (Math.hypot(dx, dz) <= stop || (sim.wild && sim.wild.ended)) return true;
    sim.step(STEP, { forward: 1, yaw: Math.atan2(dx, dz), pitch: 0 });
  }
  return false;
}
const ended = (sim) => sim.events.filter((e) => e.type === 'runEnd');

test('home starts with the starter creatures and planted plots', () => {
  const { db, home } = setup();
  assert.deepEqual(home.storage.creatures, db.home.starter.creatures);
  assert.equal(home.plots.length, 3);
  assert.equal(home.plots[0].variantId, 'emberMite');
  assert.equal(home.plots[2].variantId, null);
  assert.equal(cardOf(db, home, 'emberMite').name, 'Ember Mite');
});

test('packing station: storage to sack and back, within capacity, and order can be changed', () => {
  const { db, home } = setup();
  assert.ok(packCreature(db, home, 'emberMite'));
  assert.ok(packCreature(db, home, 'puddleSlug'));
  assert.ok(packCreature(db, home, 'sparkMoth'));
  assert.deepEqual(home.loadout, ['sparkMoth', 'puddleSlug', 'emberMite'], 'the last one packed is on top');
  assert.equal(stored(home, 'emberMite'), 3);
  assert.equal(packCreature(db, home, 'pebbleback'), false, 'none in storage');
  assert.ok(moveInLoadout(home, 0, 1));
  assert.deepEqual(home.loadout, ['puddleSlug', 'sparkMoth', 'emberMite']);
  assert.equal(moveInLoadout(home, 0, -1), false);
  assert.ok(unpackCreature(home, 0));
  assert.equal(stored(home, 'puddleSlug'), 3);
  assert.ok(Math.abs(loadoutWeight(db, home) - 3.5) < 1e-9);
  // Capacity.
  home.storage.creatures.pebbleback = 6;
  let n = 0;
  while (packCreature(db, home, 'pebbleback')) n++;
  assert.equal(n, 3, 'three Pebblebacks fit on top of a moth and a mite');
  assert.ok(loadoutWeight(db, home) <= loadoutCapacity(db, home));
  home.storage.materials.ash = 2;
  assert.ok(packMaterial(db, home, 'ash'));
  unpackAll(home);
  assert.deepEqual(home.loadout, []);
  assert.equal(stored(home, 'pebbleback'), 6);
  assert.equal(home.storage.materials.ash, 2);
});

test('plots: planting takes one member, and each planted plot yields 3 per completed run', () => {
  const { db, home, sim } = setup();
  assert.ok(plant(db, home, 2, 'sparkMoth'));
  assert.equal(stored(home, 'sparkMoth'), 1);
  assert.equal(plant(db, home, 2, 'sparkMoth'), false, 'already growing there');
  assert.equal(plant(db, home, 1, 'pebbleback'), false, 'none in storage to plant');
  beginRun(db, home, sim, { time: 'day' });
  const summary = finishRun(db, home, sim, 'return');
  assert.deepEqual(summary.yields.map((y) => [y.variantId, y.count]), [['emberMite', 3], ['puddleSlug', 3], ['sparkMoth', 3]]);
  assert.equal(stored(home, 'emberMite'), 7);
  assert.equal(stored(home, 'sparkMoth'), 4);
  assert.ok(clearPlot(home, 2));
  beginRun(db, home, sim, { time: 'day' });
  assert.equal(finishRun(db, home, sim, 'return').yields.length, 2);
});

test('leaving through the gate turns the loadout into the sack, in packing order', () => {
  const { db, home, sim } = setup();
  for (const id of ['emberMite', 'puddleSlug', 'sparkMoth']) packCreature(db, home, id);
  assert.ok(moveInLoadout(home, 0, 1) && moveInLoadout(home, 1, 1)); // moth to the bottom
  home.patches.push('chitin');
  beginRun(db, home, sim, { time: 'night' });
  assert.deepEqual(sim.sack.items.map((i) => i.variantId), ['puddleSlug', 'emberMite', 'sparkMoth']);
  assert.deepEqual(sim.sack.patches, ['chitin']);
  assert.deepEqual(home.loadout, []);
  assert.equal(sim.wild.time, 'night');
  assert.deepEqual(sim.player.pos, db.world.start);
});

test('the gate ends the run only after the player has been out', () => {
  const { db, home, sim } = setup();
  packCreature(db, home, 'emberMite');
  beginRun(db, home, sim, { time: 'day' });
  walkTo(sim, db.world.gate, 1);
  assert.equal(ended(sim).length, 0, 'standing at the gate at the start does nothing');
  walkTo(sim, [0, 0, -30], 1);
  assert.equal(sim.wild.leftGate, true);
  walkTo(sim, db.world.gate, 0.5);
  assert.deepEqual(ended(sim).map((e) => e.outcome), ['return']);
});

test('death in a run ends it, drops the sack where the player fell, and does not respawn', () => {
  const { db, home, sim } = setup();
  packCreature(db, home, 'emberMite');
  beginRun(db, home, sim, { time: 'day' });
  walkTo(sim, [0, 0, -40], 1);
  sim.player.rt.hp = 1;
  sim.addZone({ statusId: 'burning', pos: sim.player.pos, radius: 2, ttl: 20 });
  sim.run(4, {});
  assert.equal(sim.player.state, 'down');
  assert.deepEqual(ended(sim).map((e) => e.outcome), ['death']);
  assert.ok(Math.abs(sim.droppedSack.pos[2] - sim.player.pos[2]) < 1e-9);
  sim.run(5, {});
  assert.equal(sim.player.state, 'down', 'no getting back up in the wild');
});

test('M7 acceptance: three full runs end to end; copies come home; a death loses the sack', () => {
  const { db, home, sim, journal } = setup();

  // ---- Run 1: go out, fight, net a wild creature, gather, come home.
  for (const id of ['puddleSlug', 'emberMite', 'emberMite', 'sparkMoth']) assert.ok(packCreature(db, home, id));
  assert.deepEqual(home.storage.creatures, { emberMite: 2, puddleSlug: 2, sparkMoth: 1 });
  beginRun(db, home, sim, { time: 'day' });
  const puddler = sim.agents.filter((a) => a.speciesId === 'puddler').sort((a, b) => a.pos[2] - b.pos[2])[0];
  walkTo(sim, [puddler.pos[0] - 6, 0, puddler.pos[2] - 6], 1);
  // Throw the top creature at it, let them fight for a while, then call it back.
  const aim = Math.atan2(puddler.pos[0] - sim.player.pos[0], puddler.pos[2] - sim.player.pos[2]);
  sim.step(STEP, { yaw: aim, pitch: 0 });
  sim.run(0.5, { yaw: aim, pitch: 0 });
  const thrown = sim.deployOne(0, 0.8);
  assert.equal(thrown.speciesId, 'sparkMoth');
  sim.run(6, { yaw: aim, pitch: 0 });
  assert.ok(sim.events.some((e) => e.type === 'hit' && e.sourceId === thrown.id), 'the thrown creature fought');
  // Net a wild slug and gather marsh water.
  const slug = sim.agents.find((a) => a.speciesId === 'puddleSlug' && a.faction === 'neutral');
  sim.player.pos = [slug.pos[0] + 1, 0, slug.pos[2]];
  assert.ok(sim.useNet());
  const node = sim.wild.nodes.find((n) => n.materialId === 'marshWater');
  sim.player.pos = [node.pos[0], 0, node.pos[2]];
  assert.ok(sim.gather());
  // Scoop the moth back if it lived, then walk home.
  if (thrown.state === 'active') { sim.player.pos = [thrown.pos[0], 0, thrown.pos[2]]; sim.scoop(); }
  const mothBack = sim.sack.items.some((i) => i.speciesId === 'sparkMoth') ? 1 : 0;
  sim.player.pos = [0, 0, -40];
  walkTo(sim, db.world.gate, 0.5);
  assert.deepEqual(ended(sim).map((e) => e.outcome), ['return']);
  const one = finishRun(db, home, sim, 'return');
  assert.equal(one.outcome, 'return');
  assert.equal(home.runs, 1);
  assert.equal(stored(home, 'puddleSlug'), 2 + 1 + 1 + 3, 'kept 2, brought 1 back, netted 1, plot grew 3');
  assert.equal(stored(home, 'emberMite'), 2 + 2 + 3);
  assert.equal(stored(home, 'sparkMoth'), 1 + mothBack);
  assert.equal(home.storage.materials.marshWater, 1);
  assert.equal(sim.sack.items.length, 0, 'runtime state is gone');
  assert.equal(sim.wild, null);

  // ---- Run 2: a creature multiplies in the field; the copy is scooped and comes home.
  home.storage.creatures.gloomwisp = 1; // (as if netted on an earlier night)
  home.variants.gloomwisp = { speciesId: 'gloomwisp', offset: [0, 0, 0, 0], acquired: ['multiply'], generation: 0, name: 'Gloomwisp' };
  const wispCard = cardOf(db, home, 'gloomwisp');
  assert.ok(packCreature(db, home, 'gloomwisp'));
  assert.ok(packCreature(db, home, 'emberMite'));
  beginRun(db, home, sim, { time: 'day' });
  sim.events.length = 0;
  walkTo(sim, [0, 0, -36], 1);
  const wisp = sim.deployOne(sim.sack.items.findIndex((i) => i.speciesId === 'gloomwisp'), 0.5);
  assert.equal(wisp.variantId, 'gloomwisp');
  sim.run(1.5, {});
  if (wispCard.payoff !== 'multiply') { wisp.card = { ...wisp.card, payoff: 'multiply' }; wisp.rt.card = wisp.card; }
  sim.fillEnergy(wisp);
  const copies = sim.agents.filter((a) => a.speciesId === 'gloomwisp');
  assert.equal(copies.length, 2, 'it split into two');
  assert.ok(copies.some((a) => a.isCopy && a.variantId === 'gloomwisp'));
  for (const a of copies) { sim.player.pos = [a.pos[0], 0, a.pos[2]]; sim.scoop(); }
  assert.equal(sim.sack.items.filter((i) => i.speciesId === 'gloomwisp').length, 2);
  sim.player.pos = [0, 0, -40];
  walkTo(sim, db.world.gate, 0.5);
  assert.deepEqual(ended(sim).map((e) => e.outcome), ['return']);
  const two = finishRun(db, home, sim, 'return');
  assert.equal(two.copies, 1);
  assert.equal(stored(home, 'gloomwisp'), 2, 'the multiplied copy came home');
  assert.equal(home.runs, 2);

  // ---- Run 3: death. Everything in the sack is lost, materials too; the journal is kept.
  witnessReaction(db, journal, 'steam', 'Ember Mite', 'Puddler');
  const before = JSON.parse(JSON.stringify(home.storage));
  for (const id of ['gloomwisp', 'emberMite', 'puddleSlug']) assert.ok(packCreature(db, home, id));
  beginRun(db, home, sim, { time: 'night' });
  sim.events.length = 0;
  const ash = sim.wild.nodes.find((n) => n.materialId === 'ash');
  sim.player.pos = [ash.pos[0], 0, ash.pos[2]];
  assert.ok(sim.gather());
  assert.equal(sim.sack.items.length, 3);
  sim.player.rt.hp = 0.5;
  sim.addZone({ statusId: 'burning', pos: sim.player.pos, radius: 2, ttl: 20 });
  sim.run(4, {});
  assert.deepEqual(ended(sim).map((e) => e.outcome), ['death']);
  const three = finishRun(db, home, sim, 'death');
  assert.equal(three.outcome, 'death');
  assert.equal(stored(home, 'gloomwisp'), before.creatures.gloomwisp - 1, 'the packed wisp is gone');
  assert.equal(stored(home, 'emberMite'), before.creatures.emberMite - 1 + 3, 'lost one, the plot still grew three');
  assert.equal(stored(home, 'puddleSlug'), before.creatures.puddleSlug - 1 + 3);
  assert.equal(home.storage.materials.ash || 0, before.materials.ash || 0, 'gathered materials were in the sack');
  assert.equal(home.storage.materials.marshWater, 1, 'what was already home is safe');
  assert.equal(reactionTier(db, journal, 'steam'), 'glimpse', 'journal knowledge is kept');
  assert.equal(home.runs, 3);
  assert.equal(sim.player.state, 'active', 'ready to go again');
  assert.equal(sim.player.rt.hp, db.tuning.player.health);
});

test('journal progress unlocks plots at home', () => {
  const { db, home, journal } = setup();
  assert.deepEqual(syncUnlocks(db, home, journal), []);
  for (const [a, b] of [['Ember Mite', 'Puddler'], ['Ember Mite', 'Puddler'], ['Ember Mite', 'Puddle Slug']]) witnessReaction(db, journal, 'steam', a, b);
  const fresh = syncUnlocks(db, home, journal);
  assert.deepEqual(fresh.map((u) => u.id), ['fourthPlot', 'creatureExposure']);
  assert.equal(home.plots.length, 4);
  assert.deepEqual(syncUnlocks(db, home, journal), [], 'only once');
  for (const [a, b] of [['Spark Moth', 'Puddler'], ['Spark Moth', 'Puddler'], ['Spark Moth', 'Puddle Slug']]) witnessReaction(db, journal, 'shockChain', a, b);
  assert.deepEqual(syncUnlocks(db, home, journal).map((u) => u.id), ['deepBed']);
  assert.equal(home.plots[4].type, 'deepBed');
  assert.equal(db.plotTypes.deepBed.yield, 5);
});

test('saving: storage, strains and the journal survive a round trip', () => {
  const { db, home, journal } = setup();
  packCreature(db, home, 'emberMite');
  witnessReaction(db, journal, 'steam', 'Ember Mite', 'Puddler');
  const loaded = deserialize(serialize(home, journal));
  assert.deepEqual(loaded.home, JSON.parse(JSON.stringify(home)));
  assert.deepEqual(loaded.journal, journal);
  assert.equal(deserialize('not json'), null);
  assert.equal(deserialize(JSON.stringify({ version: 999, home: {}, journal: {} })), null);
});

test('a sack patch is sewn from what defeated creatures drop, and goes out on the next run', async () => {
  const { canCraftPatch, craftPatch } = await import('../src/core/home.js');
  const { db, home, sim } = setup();
  assert.equal(canCraftPatch(db, home, 'chitin'), false, 'no plates yet');
  home.storage.materials.bristlePlate = db.patches.chitin.cost.bristlePlate + 1;
  const before = loadoutCapacity(db, home);
  assert.equal(craftPatch(db, home, 'chitin'), true);
  assert.equal(home.storage.materials.bristlePlate, 1);
  assert.equal(loadoutCapacity(db, home), before + db.patches.chitin.capacity);
  assert.equal(craftPatch(db, home, 'chitin'), false, 'only one of each');
  const { db: _d, journal } = setup();
  assert.deepEqual(deserialize(serialize(home, journal)).home.patches, ['chitin']);
  beginRun(db, home, sim, 'day');
  assert.deepEqual(sim.sack.patches, ['chitin']);
});

test('at the bench the next creature goes under the ones already packed; one picked up goes on top', () => {
  const db = loadDb(), home = createHome(db);
  packCreature(db, home, 'emberMite', { under: true }); packCreature(db, home, 'puddleSlug', { under: true }); packCreature(db, home, 'sparkMoth');
  assert.deepEqual(home.loadout, ['sparkMoth', 'emberMite', 'puddleSlug']);
});
