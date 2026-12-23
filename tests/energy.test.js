import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { decode, baseVariant } from '../src/core/decoder.js';
import { applyStatus, createRuntime, makeHit, speedMultiplier } from '../src/core/combat.js';
import { proximity, addEnergy, applyPayoff, tickBuffs, empowerHit } from '../src/core/energy.js';

const eventsOf = (sim, type) => sim.events.filter((e) => e.type === type);
const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
function world(seed = 3) {
  const db = loadDb();
  const sim = createSim(db, { seed });
  sim.player.pos = [0, 0, -3];
  return { db, sim };
}
/** An enemy that stands still and never attacks, so only the rule under test acts. */
function dummy(sim, speciesId, pos) {
  const e = sim.spawn(speciesId, { pos });
  e.attackCd = e.moveCd = 1e9;
  e.rt.maxHp = e.rt.hp = 1e6;
  return e;
}

test('capacity is 10 x intensity; proximity is full when touching and partial within 3 m', () => {
  const db = loadDb();
  assert.equal(decode(db, db.species.pebbleback).energyCapacity, 18);
  assert.equal(proximity(db, 0), 1);
  assert.equal(proximity(db, 0.4), 1);
  assert.ok(close(proximity(db, 1.5), 0.5));
  assert.equal(proximity(db, 3), 0);
});

test('like feeds like: the card lists statuses with cosine similarity of 0.8 or more', () => {
  const db = loadDb();
  const mite = decode(db, db.species.emberMite);
  assert.ok(mite.feedSimilarity.burning > 0.95);
  assert.ok(!('wet' in mite.feedSimilarity));
  for (const id of mite.feedsOn) assert.ok(mite.feedSimilarity[id] >= 0.8);
});

test('payoffs follow the dominant fundamental', () => {
  const db = loadDb();
  const payoff = (id) => decode(db, db.species[id]).payoff;
  assert.equal(payoff('sparkMoth'), 'chargedAttack'); // Light
  assert.equal(payoff('pebbleback'), 'grow');          // Matter
  assert.equal(payoff('frostSnail'), 'cloak');         // Null
  assert.equal(payoff('gnasherGrub'), 'multiply');     // Soul
});

test('Charged attack: next attack does x3 damage and applies its status at full strength, once', () => {
  const db = loadDb();
  const rt = createRuntime(db, decode(db, db.species.emberMite));
  assert.equal(addEnergy(db, rt, 9.9), false);
  assert.equal(addEnergy(db, rt, 0.2), true);
  assert.equal(applyPayoff(db, rt), 'chargedAttack');
  assert.equal(rt.energy, 0, 'energy resets');
  const plain = makeHit(db, rt.card);
  const hit = empowerHit(db, rt, makeHit(db, rt.card));
  assert.ok(close(hit.damage, plain.damage * 3));
  assert.equal(hit.full, true);
  const next = empowerHit(db, rt, makeHit(db, rt.card));
  assert.ok(close(next.damage, plain.damage), 'used up');
});

test('Grow: +30% health and damage, a shield worth 30% of health, -15% speed, for 20 s', () => {
  const db = loadDb();
  const rt = createRuntime(db, decode(db, db.species.puddleSlug));
  const hp = rt.maxHp;
  rt.energy = rt.card.energyCapacity;
  assert.equal(applyPayoff(db, rt), 'grow');
  assert.ok(close(rt.maxHp, hp * 1.3) && close(rt.hp, hp * 1.3));
  assert.ok(close(rt.shield, hp * 0.3));
  assert.ok(close(speedMultiplier(db, rt), 0.85));
  assert.ok(close(empowerHit(db, rt, makeHit(db, rt.card)).damage, rt.card.stats.damage * 1.3));
  tickBuffs(db, rt, 19.9);
  assert.ok(rt.buffs.grow > 0);
  tickBuffs(db, rt, 0.2);
  assert.ok(close(rt.maxHp, hp) && rt.hp <= hp, 'back to normal size');
  assert.equal(speedMultiplier(db, rt), 1);
});

test('M4 acceptance: Ember Mites thrown into a burning Bristleback charge up and deliver a charged attack', () => {
  const { db, sim } = world();
  const landing = sim.throwLanding(0.7);
  // A tough Bristleback that does not fight back, so the fight lasts long enough to charge
  // (see finding F8: at 1 energy per second, real fights often end first).
  const brute = dummy(sim, 'bristleback', landing);
  applyStatus(db, brute.rt, 'burning', 1, { full: true });
  const mites = sim.throwCreature('emberMite', 0.7);
  mites.card = { ...mites.card, move: null }; // plain attacks only
  sim.run(3);
  assert.ok(mites.rt.energy > 1.5, `charging next to the fire (${mites.rt.energy.toFixed(1)})`);
  assert.equal(eventsOf(sim, 'payoff').length, 0);
  sim.run(9);
  assert.ok(eventsOf(sim, 'payoff').some((e) => e.id === 'chargedAttack' && e.agentId === mites.id), 'energy filled: Charged attack ready');
  assert.ok(eventsOf(sim, 'chargedAttack').length >= 1, 'and it was spent on the next attack');
  const hits = eventsOf(sim, 'hit').filter((e) => e.targetId === brute.id && e.kind === 'melee').map((e) => e.damage);
  const normal = hits.slice().sort((a, b) => a - b)[Math.floor(hits.length / 2)];
  assert.ok(Math.max(...hits) > 2.9 * normal, `the charged hit did about x3 (${Math.max(...hits).toFixed(1)} vs ${normal.toFixed(1)})`);
  assert.ok(mites.rt.energy < mites.card.energyCapacity, 'energy reset and charging again');
});

test('a creature does not feed on its own species, and feeds less at a distance', () => {
  const { db, sim } = world();
  const a = sim.spawn('emberMite', { faction: 'player', pos: [0, 0, 0] });
  const b = sim.spawn('emberMite', { faction: 'player', pos: [0.8, 0, 0] });
  sim.run(3);
  assert.equal(a.rt.energy, 0);
  assert.equal(b.rt.energy, 0);

  const fire = dummy(sim, 'bristleback', [20, 0, 20]);
  applyStatus(db, fire.rt, 'burning', 1, { full: true });
  fire.rt.statuses.burning.time = 1e6;
  const near = sim.spawn('glowworm', { faction: 'wild', pos: [21.4, 0, 20] });
  const far = sim.spawn('glowworm', { faction: 'wild', pos: [20, 0, 23] });
  near.rt.stun = far.rt.stun = 99; // hold them in place
  sim.run(3);
  assert.ok(near.rt.energy > far.rt.energy && far.rt.energy > 0, `near ${near.rt.energy.toFixed(2)} far ${far.rt.energy.toFixed(2)}`);
  assert.ok(near.rt.energy <= 3 * db.tuning.energy.ratePerSecond + 0.01, 'at most the tuned rate x similarity');
});

test('M4 acceptance: Gnasher Grubs multiply after eating, and their copies can be scooped', () => {
  const { sim } = world();
  const grubs = sim.spawn('gnasherGrub', { faction: 'player', pos: [0, 0, 0] });
  // Two prey swarms that do not fight back, so the test is about eating.
  for (const z of [1.5, 3.2]) { const prey = sim.spawn('nibblerSwarm', { pos: [0, 0, z] }); prey.attackCd = prey.moveCd = 1e9; }
  assert.equal(sim.unitsAlive(grubs), 6);
  for (let t = 0; t < 40 && !eventsOf(sim, 'payoff').length; t += 0.5) sim.run(0.5);
  const eats = eventsOf(sim, 'eat');
  assert.ok(eats.length > 0 && eats.every((e) => e.name === 'Gnasher Grub'), 'the grubs ate nibblers');
  assert.ok(eats.every((e) => Math.abs(e.gain / e.units - 5 / 8) < 1e-9), 'each unit eaten is worth its share of 5 x intensity');
  assert.ok(eventsOf(sim, 'payoff').some((e) => e.id === 'multiply'));
  assert.equal(sim.unitsAlive(grubs), 9, 'a swarm of 6 adds 3 units');

  sim.fillEnergy(grubs);
  sim.fillEnergy(grubs);
  assert.equal(sim.unitsAlive(grubs), 12, 'capped at twice the swarm size');

  sim.player.pos = grubs.pos.slice();
  sim.drainEvents();
  sim.scoop();
  const scooped = eventsOf(sim, 'scoop')[0];
  assert.equal(scooped.units, 12);
  assert.equal(scooped.members, 2, 'which comes home as two members of the variant');
});

test('Multiply splits a single creature into two members of the same variant', () => {
  const db = loadDb();
  const variants = {};
  variants.sparkMoth = { ...baseVariant(db.species.sparkMoth), offset: [0, -0.1, 0, 1.2], name: 'Wild Spark Moth' };
  const sim = createSim(db, { seed: 2, variants });
  const moth = sim.spawn('sparkMoth', { faction: 'player', pos: [0, 0, 2] });
  assert.equal(moth.card.payoff, 'multiply', 'a Soul-dominant strain multiplies');
  sim.fillEnergy(moth);
  const moths = sim.agents.filter((a) => a.speciesId === 'sparkMoth');
  assert.equal(moths.length, 2);
  assert.equal(moths[1].card.name, 'Wild Spark Moth');
  assert.ok(moths[1].isCopy);
  sim.player.pos = [0, 0, 2];
  sim.run(0.5);
  assert.equal(sim.scoop().length, 2, 'both can be scooped');
});

test('Cloak hides a creature from enemies until it attacks or 6 s pass; Glowing reveals it', () => {
  const { db, sim } = world();
  const snail = sim.spawn('frostSnail', { faction: 'player', pos: [0, 0, 0] });
  const enemy = dummy(sim, 'bristleback', [0, 0, 6]);
  const friend = sim.spawn('pebbleback', { faction: 'player', pos: [3, 0, 0] });
  snail.rt.stun = 99;
  sim.fillEnergy(snail);
  assert.ok(snail.rt.buffs.cloak > 0);
  assert.equal(sim.targetable(enemy, snail), false, 'enemies cannot see it');
  assert.equal(sim.targetable(friend, snail), true, 'its own side can');
  applyStatus(db, friend.rt, 'glowing', 1, { full: true });
  assert.equal(sim.targetable(enemy, snail), true, 'a Glowing thing nearby reveals it');
  friend.rt.statuses = {};
  sim.run(6.1);
  assert.equal(sim.targetable(enemy, snail), true, 'it wears off');

  sim.fillEnergy(snail);
  snail.rt.stun = 0;
  sim.player.pos = [0, 0, 3];
  for (let t = 0; t < 8 && snail.lastAttack < 0; t += 0.25) sim.run(0.25);
  assert.ok(snail.lastAttack > 0 && !(snail.rt.buffs.cloak > 0), 'attacking breaks the cloak');
});

test('predators eat smaller creatures only', () => {
  const { sim } = world();
  const nibblers = sim.spawn('nibblerSwarm', { pos: [0, 0, 5] });
  const pebble = sim.spawn('pebbleback', { faction: 'player', pos: [0, 0, 4] });
  pebble.attackCd = 1e9;
  sim.run(6);
  assert.equal(eventsOf(sim, 'eat').length, 0, 'a Pebbleback is too big to eat');
  pebble.state = 'scooped';
  const mites = sim.spawn('emberMite', { faction: 'player', pos: [0.5, 0, 4] });
  mites.attackCd = 1e9;
  sim.run(6);
  assert.ok(eventsOf(sim, 'eat').some((e) => e.preyName === 'Ember Mite'), 'Ember Mites are not');
  assert.ok(nibblers.rt.energy > 0 || eventsOf(sim, 'payoff').length > 0);
});
