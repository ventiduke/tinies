import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createRng } from '../src/core/rng.js';
import { decode } from '../src/core/decoder.js';
import { createRuntime, statusStrength, applyStatus, makeHit } from '../src/core/combat.js';
import {
  createSack, makeItem, addItem, tuckItem, whyNot, capacity, containment, totalWeight, itemWeight, speedFactor,
  hand, pile, shuffle, stepSack, agitationCause, drawTime, feedSack, bestFuel, addMaterial, fuelMax, kindLimit,
} from '../src/core/sack.js';

const STEP = 1 / 60;
function fresh(db, sack, speciesId) {
  const card = decode(db, db.species[speciesId]);
  return makeItem(sack, speciesId, card, createRuntime(db, card));
}
/** Build a sack from a list given top first. */
function packed(db, ids) {
  const sack = createSack();
  for (const id of ids.slice().reverse()) assert.ok(addItem(db, sack, fresh(db, sack, id)), `${id} fits`);
  return sack;
}
const order = (sack) => sack.items.map((it) => it.speciesId);
/** Run the sack alone, collecting outcomes. Stops early once `until` is satisfied. */
function runSack(db, sack, seconds, until = null, seed = 5) {
  const rng = createRng(seed), all = [];
  for (let t = 0; t < seconds; t += STEP) {
    all.push(...stepSack(db, sack, STEP, rng).map((o) => ({ ...o, t })));
    if (until && until(all)) break;
  }
  return all;
}
const eventsOf = (sim, kind) => sim.events.filter((e) => e.type === 'sack' && e.kind === kind);
function world(seed = 3) {
  const db = loadDb();
  const sim = createSim(db, { seed });
  return { db, sim };
}

test('weight: about 12 light creatures or 4 heavy ones fill the sack, and nothing more fits', () => {
  const db = loadDb();
  const light = createSack();
  let n = 0;
  while (addItem(db, light, fresh(db, light, 'emberMite'))) n++;
  assert.equal(n, 12);
  const heavy = createSack();
  n = 0;
  while (addItem(db, heavy, fresh(db, heavy, 'pebbleback'))) n++;
  assert.equal(n, 4);
  assert.ok(totalWeight(heavy) <= capacity(db, heavy));
  assert.equal(addItem(db, heavy, fresh(db, heavy, 'pebbleback')), false, 'over capacity, nothing more fits');
});

test('weight comes from body plan x intensity', () => {
  const db = loadDb();
  const sack = createSack();
  for (const s of db.playerSpecies) {
    const card = decode(db, s);
    assert.ok(Math.abs(itemWeight(fresh(db, sack, s.id)) - s.body.weight * card.intensity) < 1e-9, s.id);
  }
});

test('movement slows as the sack fills', () => {
  const { db, sim } = world();
  assert.equal(speedFactor(db, sim.sack), 1);
  const run = (s) => { const z0 = s.player.pos[2]; s.run(2, { forward: 1 }); return s.player.pos[2] - z0; };
  const empty = run(sim);
  const full = createSim(db, { seed: 3 });
  while (full.pack('pebbleback'));
  const loaded = run(full);
  assert.ok(speedFactor(db, full.sack) < 0.8);
  assert.ok(loaded < empty * 0.85, `full sack ${loaded.toFixed(2)} m vs empty ${empty.toFixed(2)} m`);
});

test('four kinds at most: a fifth needs a pocket, and creatures out in the world keep theirs', () => {
  const { db, sim } = world();
  for (const id of ['emberMite', 'sparkMoth', 'puddleSlug', 'slickBeetle']) assert.ok(sim.pack(id));
  assert.equal(sim.pack('frostSnail'), null, 'no pocket for a fifth kind');
  assert.ok(sim.pack('emberMite'), 'another of a kind that is in is fine');
  assert.equal(whyNot(db, sim.sack, fresh(db, sim.sack, 'frostSnail')), 'kinds');
  // Thrown out, the beetle is still one of the four.
  assert.equal(sim.deployOne(0).speciesId, 'emberMite');
  sim.run(1, {});
  const beetle = sim.deployOne(1);
  assert.equal(beetle.speciesId, 'slickBeetle');
  const snail = sim.spawn('frostSnail', { faction: 'neutral', pos: [sim.player.pos[0] + 1, 0, sim.player.pos[2]] });
  assert.equal(sim.useNet(), null);
  assert.equal(eventsOf(sim, 'full').at(-1).why, 'kinds');
  beetle.rt.dead = true; beetle.state = 'dead';
  sim.run(1, {});
  sim.player.pos = [snail.pos[0], 0, snail.pos[2]];
  assert.ok(sim.useNet(), 'with the beetle gone its pocket is free');
  sim.sack.patches.push('pocket');
  assert.equal(kindLimit(db, sim.sack), 5);
});

test('the hand has fixed slots: throwing empties one, and the next creature climbs up into it', () => {
  const { db, sim } = world();
  for (const id of ['slickBeetle', 'gnasherGrub', 'puddleSlug', 'sparkMoth', 'gnasherGrub']) assert.ok(sim.pack(id));
  const names = () => hand(db, sim.sack).map((it) => it && it.speciesId);
  assert.deepEqual(names(), ['gnasherGrub', 'sparkMoth', 'puddleSlug']);
  const next = pile(sim.sack)[0], wait = drawTime(db, sim.sack, next);
  assert.equal(sim.deployOne(1).speciesId, 'sparkMoth');
  assert.deepEqual(names(), ['gnasherGrub', null, 'puddleSlug'], 'the others stay under their keys');
  assert.equal(sim.deployOne(0), null, 'one throw at a time');
  sim.run(db.tuning.sack.deployCooldown + 0.05, {});
  assert.equal(sim.deployOne(1), null, 'and an empty slot throws nothing');
  const fuel = sim.sack.fuel;
  sim.run(wait - db.tuning.sack.deployCooldown, {});
  assert.deepEqual(names(), ['gnasherGrub', 'gnasherGrub', 'puddleSlug']);
  assert.ok(Math.abs(fuel - sim.sack.fuel - itemWeight(next)) < 1e-6, 'climbing up used fuel');
});

test('slots refill one after another, slower for heavy creatures and much slower without fuel', () => {
  const { db, sim } = world();
  for (const id of ['sparkMoth', 'sparkMoth', 'sparkMoth', 'sparkMoth', 'sparkMoth', 'sparkMoth']) sim.pack(id);
  hand(db, sim.sack);
  for (const slot of [0, 1, 2]) { assert.ok(sim.deployOne(slot)); sim.sack.deployCd = 0; }
  const one = drawTime(db, sim.sack, pile(sim.sack)[0]);
  sim.run(one + 0.05, {});
  assert.equal(hand(db, sim.sack).filter(Boolean).length, 1, 'one at a time');
  sim.run(one * 2 + 0.05, {});
  assert.equal(hand(db, sim.sack).filter(Boolean).length, 3);
  const light = fresh(db, sim.sack, 'sparkMoth'), heavy = fresh(db, sim.sack, 'pebbleback');
  assert.ok(drawTime(db, sim.sack, heavy) > drawTime(db, sim.sack, light) * 1.5);
  sim.sack.fuel = 0;
  assert.ok(Math.abs(drawTime(db, sim.sack, light) / one - db.tuning.sack.hungryDraw) < 1e-9);
});

test('creatures that come back go under the pile, so the sack goes round', () => {
  const { db, sim } = world();
  for (const id of ['slickBeetle', 'puddleSlug', 'emberMite', 'sparkMoth']) sim.pack(id);
  const moth = sim.deployOne(0, 0.5);
  sim.run(1.2, {});
  sim.player.pos = [moth.pos[0], 0, moth.pos[2]];
  assert.equal(sim.scoop().length, 1);
  assert.equal(order(sim.sack).at(-1), 'sparkMoth');
  // Stowing swaps a creature you do not want now for the next one.
  sim.run(5, {});
  const first = hand(db, sim.sack)[0], up = pile(sim.sack)[0];
  assert.equal(sim.stow(0), first);
  assert.equal(pile(sim.sack).at(-1), first);
  sim.run(5, {});
  assert.equal(hand(db, sim.sack)[0], up);
});

test('a creature gets tired, runs back by itself and hops in; a whistle calls it sooner', () => {
  const { db, sim } = world();
  for (const id of ['puddleSlug', 'sparkMoth']) sim.pack(id);
  const moth = sim.deployOne(0, 0.6);
  sim.run(db.tuning.sack.outSeconds - 1, {});
  assert.equal(moth.state, 'active', 'still out');
  assert.equal(moth.homing, false);
  sim.run(4, {});
  assert.equal(moth.state, 'scooped');
  assert.ok(sim.sack.items.some((it) => it.rt === moth.rt));
  const slug = sim.deployOne(1, 1);
  sim.run(2, {});
  assert.equal(sim.recall(), 1);
  sim.run(3, {});
  assert.equal(slug.state, 'scooped', 'even a slow one hurries home');
});

test('feeding the sack: fuel, some health for all, and energy for the creatures that are like it', () => {
  const { db, sim } = world();
  for (const id of ['puddleSlug', 'sparkMoth']) sim.pack(id);
  const [moth, slug] = sim.sack.items;
  assert.equal(sim.feed(), null, 'nothing gathered, nothing to feed');
  addMaterial(db, sim.sack, 'ash', 2); addMaterial(db, sim.sack, 'marshWater', 1);
  slug.rt.hp = 10; sim.sack.fuel = 3;
  assert.equal(bestFuel(db, sim.sack) , 'ash', 'like the moth is to ash, the slug is to marsh water: then the most plentiful');
  const w = totalWeight(sim.sack);
  assert.equal(sim.feed('marshWater'), 'marshWater');
  assert.equal(sim.sack.fuel, 3 + db.tuning.sack.fuelPerPortion);
  assert.ok(slug.rt.hp > 10 && slug.rt.energy > 4, 'the slug is fed');
  assert.equal(moth.rt.energy, 0, 'marsh water does nothing special for the moth');
  assert.ok(totalWeight(sim.sack) < w);
  sim.sack.fuel = fuelMax(db, sim.sack);
  assert.ok(feedSack(db, sim.sack, 'ash'));
  assert.equal(sim.sack.fuel, fuelMax(db, sim.sack), 'no more than full');
});

test('shuffling swaps neighbours in the pile; a hit does it in the world, and the hand stays', () => {
  const db = loadDb();
  const sack = packed(db, ['sparkMoth', 'gnasherGrub', 'slickBeetle', 'pebbleback', 'sparkMoth', 'gnasherGrub', 'slickBeetle']);
  hand(db, sack);
  const before = order(sack);
  shuffle(sack, createRng(1), 1);
  const after = order(sack);
  assert.equal(after.filter((id, i) => id !== before[i]).length, 2, 'one swap moves exactly two neighbours');
  assert.deepEqual(after.slice(0, 3), before.slice(0, 3));
  assert.deepEqual(after.slice().sort(), before.slice().sort());

  const { sim } = world();
  for (const id of ['sparkMoth', 'slickBeetle', 'gnasherGrub', 'sparkMoth', 'gnasherGrub', 'slickBeetle']) sim.pack(id);
  hand(sim.db, sim.sack);
  const start = order(sim.sack);
  sim.run(1, { jump: true, sprint: true, forward: 1 });
  assert.deepEqual(order(sim.sack), start, 'running and jumping leave the order alone');
  sim.applyHit(sim.player, { kind: 'melee', sourceId: null, damage: 5, attackerComp: null, statusIds: [], aspect: null, strength: 0, statusGain: 0, full: false }, null);
  sim.step(STEP, {});
  assert.notDeepEqual(order(sim.sack), start, 'taking a hit shuffles the pile');
  assert.deepEqual(order(sim.sack).slice(0, 3), start.slice(0, 3));
});

test('a fed sack is calm: neighbours only turn on each other when the fuel is gone', () => {
  const { db, sim } = world();
  for (const id of ['slickBeetle', 'emberMite']) sim.pack(id);
  sim.sack.fuel = 1;
  sim.run(60, {});
  assert.equal(eventsOf(sim, 'reaction').length, 0);
  assert.ok(sim.sack.items.every((it) => it.agitation === 0));
  sim.sack.fuel = 0;
  sim.run(20, {});
  assert.ok(sim.sack.items.some((it) => it.agitation > 0.5), 'hungry, they get restless');
  assert.ok(db);
});

test('runtime state persists through the sack: a hurt creature is thrown hurt', () => {
  const { sim } = world();
  const item = sim.pack('pebbleback');
  item.rt.hp = 10;
  const thrown = sim.deployOne(0, 0.5);
  assert.equal(thrown.rt, item.rt);
  assert.ok(thrown.rt.hp <= 10);
});

test('scooped creatures go into the sack, and a full sack refuses them', () => {
  const { db, sim } = world();
  const moth = sim.spawn('sparkMoth', { faction: 'player', pos: [0.5, 0, 0.5] });
  moth.rt.hp -= 3;
  assert.equal(sim.scoop().length, 1);
  assert.equal(sim.sack.items.length, 1);
  assert.equal(sim.sack.items[0].rt, moth.rt, 'it keeps its state');
  while (sim.pack('pebbleback'));
  while (sim.pack('emberMite'));
  const free = capacity(db, sim.sack) - totalWeight(sim.sack);
  assert.ok(free < 2);
  const beetle = sim.spawn('slickBeetle', { faction: 'player', pos: [0.5, 0, -0.5] });
  assert.equal(sim.scoop().length, 0);
  assert.equal(beetle.state, 'active', 'it stays in the world');
  assert.equal(eventsOf(sim, 'full').length, 1);
});

test('agitation: neighbours whose statuses would react are a cause; others are not', () => {
  const db = loadDb();
  const [mite, beetle, pebble, slug, moth] = ['emberMite', 'slickBeetle', 'pebbleback', 'puddleSlug', 'sparkMoth'].map((id) => fresh(db, null, id));
  assert.equal(agitationCause(db, beetle, mite).effect.id, 'explosion');
  assert.equal(agitationCause(db, mite, beetle).effect.id, 'explosion');
  assert.equal(agitationCause(db, slug, moth).effect.id, 'shockChain');
  assert.equal(agitationCause(db, pebble, beetle), null);
  assert.equal(agitationCause(db, pebble, slug), null);
});

test('M5 acceptance: Ember Mites packed next to Slick Beetles eventually explode inside the sack', () => {
  const { db, sim } = world();
  for (const id of ['pebbleback', 'slickBeetle', 'emberMite', 'emberMite']) sim.pack(id);
  sim.sack.fuel = 0; // hungry
  const beetle = sim.sack.items.find((it) => it.speciesId === 'slickBeetle');
  const pebble = sim.sack.items.find((it) => it.speciesId === 'pebbleback');
  sim.run(10, {});
  assert.ok(beetle.agitation > 0.25 && beetle.agitation < 0.5, 'the meter fills over about 30 s');
  assert.equal(eventsOf(sim, 'reaction').length, 0);
  const total = (it) => it.rt.hp + it.rt.shield;
  // Neighbours also feed each other in here (Grow adds health), so compare across the single step of the blast.
  let before = [];
  for (let t = 0; t < 25 && !eventsOf(sim, 'reaction').length; t += STEP) { before = [total(beetle), total(pebble)]; sim.step(STEP, {}); }
  const blasts = eventsOf(sim, 'reaction');
  assert.equal(blasts.length, 1, 'a reaction fired in the sack');
  assert.equal(blasts[0].id, 'explosion');
  assert.ok(sim.time > 28 && sim.time < 32, `after about 30 s (${sim.time.toFixed(1)} s)`);
  assert.ok(total(beetle) <= before[0] - 18 + 1e-6, 'the explosion damages the contents');
  assert.ok(total(pebble) <= before[1] - 18 + 1e-6, 'bystanders within reach are hurt too');
  assert.ok(blasts[0].hurt.includes('Ember Mite'));
  assert.equal(sim.player.rt.hp, db.tuning.player.health, 'the player is not hurt by it');
});

test('a creature that is not next to its trigger stays calm', () => {
  const db = loadDb();
  // Mite, a Pebbleback between, then the beetle.
  const sack = packed(db, ['emberMite', 'pebbleback', 'slickBeetle']);
  const out = runSack(db, sack, 40);
  assert.equal(out.filter((o) => o.type === 'reaction').length, 0);
  assert.ok(sack.items.every((it) => it.agitation === 0 || it.speciesId === 'pebbleback'));
});

test('a predator next to smaller prey eats it and gains 5 x its intensity in energy', () => {
  const db = loadDb();
  const sack = packed(db, ['sparkMoth', 'gnasherGrub']);
  const grub = sack.items[1];
  assert.equal(agitationCause(db, grub, sack.items[0]).kind, 'eat');
  const out = runSack(db, sack, 40, (all) => all.some((o) => o.type === 'eaten'));
  const eaten = out.find((o) => o.type === 'eaten');
  assert.ok(eaten && eaten.t > 25 && eaten.t < 35, 'after about 30 s');
  assert.equal(eaten.prey, 'Spark Moth');
  assert.deepEqual(order(sack), ['gnasherGrub']);
  assert.ok(Math.abs(grub.rt.energy - 5) < 0.2, `energy ${grub.rt.energy}`);
});

test('a Fear creature next to anything makes its neighbour escape into the world', () => {
  const { sim } = world();
  for (const id of ['pebbleback', 'gloomwisp']) sim.pack(id);
  sim.sack.fuel = 0; // hungry
  // Keep the Pebbleback from escaping on containment first.
  sim.sack.patches.push('chitin');
  sim.run(32, {});
  const escapes = eventsOf(sim, 'escape');
  assert.equal(escapes.length, 1);
  assert.equal(escapes[0].name, 'Pebbleback');
  assert.equal(escapes[0].reason, 'fear');
  assert.deepEqual(order(sim.sack), ['gloomwisp']);
  const out = sim.agents.find((a) => a.speciesId === 'pebbleback');
  assert.ok(out && out.state === 'active' && out.faction === 'player', 'it is loose near the player');
});

test('an energy source next to a creature that feeds on it charges it inside the sack', () => {
  const db = loadDb();
  // A Glowworm feeds on Charged; a Spark Moth is always Charged. They do not react.
  const sack = packed(db, ['sparkMoth', 'glowworm']);
  const worm = sack.items.find((it) => it.speciesId === 'glowworm');
  assert.equal(agitationCause(db, worm, sack.items[0]), null);
  const rate = db.tuning.energy.ratePerSecond; // times below are written for 1 energy per second
  const out = runSack(db, sack, 5 / rate);
  assert.ok(worm.rt.energy > 3, `energy ${worm.rt.energy}`);
  assert.equal(out.length, 0);
  const more = runSack(db, sack, 8 / rate);
  assert.ok(more.some((o) => o.type === 'payoff' && o.name === 'Glowworm'), 'it reaches its payoff in the sack');
});

test('Multiply in the sack: a swarm grows heavier; a single creature\'s copy is packed if it fits', () => {
  const { db, sim } = world();
  for (const id of ['puddleSlug', 'gnasherGrub']) sim.pack(id);
  const grub = sim.sack.items.find((it) => it.speciesId === 'gnasherGrub');
  const slug = sim.sack.items.find((it) => it.speciesId === 'puddleSlug');
  assert.equal(grub.card.payoff, 'multiply');
  applyStatus(db, slug.rt, 'toxic', 1); // something next to it that it feeds on
  grub.rt.energy = grub.card.energyCapacity - 0.05;
  const w0 = itemWeight(grub);
  sim.run(1, {});
  assert.ok(Math.abs(itemWeight(grub) - w0 * 1.5) < 1e-6, 'six grubs became nine: half again the weight');
  assert.equal(eventsOf(sim, 'payoff').length, 1);

  // A single creature with a Multiply payoff (an evolved variant would have one).
  const solo = createSim(db, { seed: 3 });
  for (const id of ['puddleSlug', 'gloomwisp']) solo.pack(id);
  const wisp = solo.sack.items.find((it) => it.speciesId === 'gloomwisp');
  wisp.card = { ...wisp.card, payoff: 'multiply' };
  wisp.rt.card = wisp.card;
  applyStatus(db, solo.sack.items.find((it) => it.speciesId === 'puddleSlug').rt, 'toxic', 1);
  wisp.rt.energy = wisp.card.energyCapacity - 0.05;
  solo.run(1, {});
  const wisps = solo.sack.items.filter((it) => it.speciesId === 'gloomwisp');
  assert.equal(wisps.length, 2);
  assert.ok(wisps.some((it) => it.isCopy));
});

test('containment: a creature stronger than the sack works its way out; the Chitin patch stops it', () => {
  const { db, sim } = world();
  assert.equal(containment(db, sim.sack), 1.6);
  sim.pack('pebbleback'); // intensity 1.8
  sim.pack('slickBeetle'); // intensity 1.4
  const pebble = sim.sack.items.find((it) => it.speciesId === 'pebbleback');
  sim.run(30, {});
  assert.ok(pebble.escape > 0.2 && pebble.escape < 0.4, `escape meter ${pebble.escape}`);
  assert.equal(sim.sack.items.find((it) => it.speciesId === 'slickBeetle').escape, 0);
  sim.run(75, {});
  assert.equal(eventsOf(sim, 'escape').filter((e) => e.reason === 'containment').length, 1);
  assert.deepEqual(order(sim.sack), ['slickBeetle']);

  const patched = createSim(db, { seed: 3 });
  patched.sack.patches.push('chitin');
  assert.equal(containment(db, patched.sack), 2.0);
  assert.equal(capacity(db, patched.sack), 30);
  patched.pack('pebbleback');
  patched.run(120, {});
  assert.equal(patched.sack.items.length, 1);
  assert.equal(patched.sack.items[0].escape, 0);
});

test('eating: the player takes on the creature\'s nature for a while, and it does them no harm', () => {
  const { db, sim } = world();
  sim.pack('puddleSlug'); sim.pack('emberMite');
  assert.equal(sim.eat().speciesId, 'emberMite', 'the first slot is eaten');
  assert.equal(sim.player.nature.name, 'Ember Mite');
  assert.equal(statusStrength(sim.player.rt, 'burning'), 1, 'Burning, as if it were the player\'s own');
  assert.ok(sim.player.rt.buffs.haste > 0, 'Haste from the Ember Mite');
  const hp = sim.player.rt.hp;
  sim.run(5, {});
  assert.equal(sim.player.rt.hp, hp, 'its own fire does not burn the player');
  // Eating another replaces the first nature.
  assert.equal(sim.eat(1).speciesId, 'puddleSlug');
  assert.equal(statusStrength(sim.player.rt, 'burning'), 0);
  assert.equal(statusStrength(sim.player.rt, 'wet'), 1);
  assert.equal(sim.sack.items.length, 0);
  assert.equal(sim.eat(), null);
  sim.run(db.tuning.sack.eatSeconds + 0.2, {});
  assert.equal(sim.player.nature, null, 'it wears off');
  assert.equal(statusStrength(sim.player.rt, 'wet'), 0);
});

test('statuses carried by the player join reactions like anyone else\'s', () => {
  const { sim } = world();
  sim.pack('puddleSlug');
  sim.eat();
  assert.equal(statusStrength(sim.player.rt, 'wet'), 1);
  const mite = decode(sim.db, sim.db.species.emberMite);
  sim.applyHit(sim.player, makeHit(sim.db, mite), null);
  assert.ok(sim.events.some((e) => e.type === 'fuse' && e.id === 'steam'), 'it builds up first');
  assert.ok(!sim.events.some((e) => e.type === 'reaction'));
  sim.run(sim.db.tuning.combat.reactionFuse + 0.05, {});
  const steam = sim.events.find((e) => e.type === 'reaction' && e.id === 'steam');
  assert.ok(steam, 'a Burning hit on the Wet player makes Steam');
  assert.equal(statusStrength(sim.player.rt, 'wet'), 0, 'and uses up the Wet for a moment');
  assert.ok(sim.zones.some((z) => z.kind === 'mist'));
  sim.run(sim.db.tuning.combat.innateSuppressSeconds + 0.2, {});
  assert.equal(statusStrength(sim.player.rt, 'wet'), 1, 'the nature comes back while it lasts');
});

test('the player\'s attack: a plain shot does a little damage and nothing else', () => {
  const { db, sim } = world();
  const A = db.tuning.player.attack;
  const foe = sim.spawn('bristleback', { faction: 'wild', pos: [0, 0, 8] });
  foe.rt.stun = 99;
  const hp = foe.rt.hp;
  sim.player.pitch = 0; sim.player.yaw = 0;
  assert.ok(sim.playerAttack());
  assert.equal(sim.playerAttack(), null, 'one shot per cooldown');
  sim.run(1 / A.rate + 0.05, { yaw: 0, pitch: 0 });
  assert.ok(Math.abs((hp - foe.rt.hp) - A.damage) < 1e-6, `plain damage, no type multiplier: ${hp - foe.rt.hp}`);
  assert.equal(Object.keys(foe.rt.statuses).length, 0);
  assert.ok(sim.playerAttack(), 'ready again after 1 / rate seconds');
  // A shot at nothing flies off and is gone.
  sim.player.yaw = Math.PI;
  sim.run(0.6, { yaw: Math.PI, pitch: 0 });
  sim.playerAttack();
  sim.run(1.5, { yaw: Math.PI, pitch: 0 });
  assert.equal(sim.projectiles.length, 0);
  // Passive wild creatures are never hit.
  const slug = sim.spawn('puddleSlug', { faction: 'neutral', pos: [0, 0, -6] });
  const slugHp = slug.rt.hp;
  sim.playerAttack();
  sim.run(1, { yaw: Math.PI, pitch: 0 });
  assert.equal(slug.rt.hp, slugHp);
});

test('consume to empower: after eating, the player\'s shots carry that creature\'s status and hit harder', () => {
  const { db, sim } = world();
  const A = db.tuning.player.attack;
  const foe = sim.spawn('bristleback', { faction: 'wild', pos: [0, 0, 8] });
  foe.rt.stun = 99;
  sim.pack('emberMite');
  sim.eat();
  const hp = foe.rt.hp;
  sim.playerAttack();
  sim.run(0.45, { yaw: 0, pitch: 0 });
  const dealt = hp - foe.rt.hp;
  assert.ok(dealt > A.damage * 1.05, `harder than a plain shot: ${dealt}`);
  assert.ok(statusStrength(foe.rt, 'burning') > 0, 'the shot set it Burning');
  assert.ok(sim.events.some((e) => e.type === 'playerAttack' && e.statusIds.includes('burning')));
});

test('consume to react: a Burning player shooting a Wet enemy makes Steam', () => {
  const { sim } = world();
  const foe = sim.spawn('puddler', { faction: 'wild', pos: [0, 0, 8] });
  foe.rt.stun = 99;
  assert.equal(statusStrength(foe.rt, 'wet'), 1);
  // A plain shot never sets off a reaction.
  sim.playerAttack();
  sim.run(0.6, { yaw: 0, pitch: 0 });
  assert.ok(!sim.events.some((e) => e.type === 'reaction'));
  sim.pack('emberMite');
  sim.eat();
  for (let i = 0; i < 6 && !sim.events.some((e) => e.type === 'reaction'); i++) { sim.playerAttack(); sim.run(0.6, { yaw: 0, pitch: 0 }); }
  const steam = sim.events.find((e) => e.type === 'reaction' && e.id === 'steam');
  assert.ok(steam, 'Steam from the player\'s own shot');
  assert.equal(steam.sourceId, 0);
});

test('a status the player picks up in the world flavours their shots too', () => {
  const { db, sim } = world();
  const foe = sim.spawn('bristleback', { faction: 'wild', pos: [0, 0, 8] });
  foe.rt.stun = 99;
  applyStatus(db, sim.player.rt, 'wet', 1, { full: true });
  sim.playerAttack();
  sim.run(0.45, { yaw: 0, pitch: 0 });
  assert.ok(statusStrength(foe.rt, 'wet') > 0);
});

test('M5 acceptance: eating a Glowworm makes the player Glowing, and that draws Spark Moths', () => {
  const { sim } = world();
  const moth = sim.spawn('sparkMoth', { faction: 'player', pos: [0, 0, 3] });
  sim.run(2, {});
  assert.notEqual(moth.drive, 'attract', 'no pull before eating');
  sim.pack('glowworm');
  sim.eat();
  assert.equal(statusStrength(sim.player.rt, 'glowing'), 1);
  sim.run(1, {});
  assert.equal(moth.drive, 'attract');
  assert.ok(Math.hypot(moth.pos[0] - sim.player.pos[0], moth.pos[2] - sim.player.pos[2]) < 1.5, 'it flies to the player');
  // A wild Spark Moth is drawn in from further off too.
  const wild = sim.spawn('sparkMoth', { faction: 'wild', pos: [0, 0, 9] });
  wild.attackCd = 1e9;
  const d0 = Math.hypot(wild.pos[0] - sim.player.pos[0], wild.pos[2] - sim.player.pos[2]);
  sim.run(2, {});
  const d1 = Math.hypot(wild.pos[0] - sim.player.pos[0], wild.pos[2] - sim.player.pos[2]);
  assert.ok(d1 < d0 - 2, `the wild moth closes in (${d0.toFixed(1)} m to ${d1.toFixed(1)} m)`);
});
