import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createRng } from '../src/core/rng.js';
import { decode } from '../src/core/decoder.js';
import { createRuntime, statusStrength, applyStatus, makeHit } from '../src/core/combat.js';
import {
  createSack, makeItem, addItem, capacity, containment, totalWeight, itemWeight, speedFactor,
  hand, shuffle, settle, jumble, stepSack, agitationCause,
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

test('layering: lighter creatures drift to the top and heavier ones sink', () => {
  const db = loadDb();
  const sack = packed(db, ['pebbleback', 'slickBeetle', 'gnasherGrub', 'sparkMoth']);
  assert.equal(order(sack)[0], 'pebbleback');
  runSack(db, sack, 3);
  assert.notEqual(order(sack)[0], 'pebbleback', 'the heavy one starts sinking');
  runSack(db, sack, 12);
  assert.deepEqual(order(sack), ['sparkMoth', 'gnasherGrub', 'slickBeetle', 'pebbleback']);
  const before = order(sack).join();
  assert.equal(settle(sack), false);
  assert.equal(order(sack).join(), before, 'a settled sack stays put');
});

test('shuffling swaps neighbours; jumping and taking hits shuffle the sack in the world', () => {
  const db = loadDb();
  const sack = packed(db, ['sparkMoth', 'gnasherGrub', 'slickBeetle', 'pebbleback']);
  const before = order(sack);
  shuffle(sack, createRng(1), 1);
  const after = order(sack);
  const moved = after.filter((id, i) => id !== before[i]).length;
  assert.equal(moved, 2, 'one swap moves exactly two neighbours');
  assert.deepEqual(after.slice().sort(), before.slice().sort());

  const { sim } = world();
  for (const id of ['pebbleback', 'slickBeetle', 'gnasherGrub', 'sparkMoth']) sim.pack(id);
  const start = order(sim.sack).join();
  sim.step(STEP, { jump: true });
  assert.notEqual(order(sim.sack).join(), start, 'a jump jumbles the order');
  assert.ok(sim.events.some((e) => e.type === 'sack' && e.kind === 'jumbled'));
  sim.run(16, {});
  assert.equal(order(sim.sack).join(), start, 'and it settles back by weight');
  sim.applyHit(sim.player, { kind: 'melee', sourceId: null, damage: 5, attackerComp: null, statusIds: [], aspect: null, strength: 0, statusGain: 0, full: false }, null);
  sim.step(STEP, {});
  assert.notEqual(order(sim.sack).join(), start, 'taking a hit shuffles the order');
});

test('a jumble is a fresh order of the same creatures', () => {
  const db = loadDb();
  const sack = packed(db, ['sparkMoth', 'emberMite', 'gnasherGrub', 'slickBeetle', 'pebbleback', 'glowworm']);
  const before = order(sack);
  const seen = new Set();
  for (let seed = 1; seed <= 20; seed++) { jumble(sack, createRng(seed)); seen.add(order(sack).slice(0, 3).join()); assert.deepEqual(order(sack).slice().sort(), before.slice().sort()); }
  assert.ok(seen.size > 8, 'the top three change from jumble to jumble');
});

test('deploy: one throw sends out the top three, fanned out, with a short wait before the next', () => {
  const { db, sim } = world();
  for (const id of ['pebbleback', 'slickBeetle', 'gnasherGrub', 'sparkMoth', 'emberMite']) sim.pack(id);
  assert.deepEqual(hand(db, sim.sack).map((it) => it.speciesId), ['emberMite', 'sparkMoth', 'gnasherGrub']);
  const volley = sim.deploy(1);
  assert.deepEqual(volley.map((a) => a.speciesId), ['emberMite', 'sparkMoth', 'gnasherGrub'], 'in sack order, no reach first');
  assert.ok(volley.every((a) => a.state === 'thrown' && a.faction === 'player'));
  assert.deepEqual(order(sim.sack), ['slickBeetle', 'pebbleback']);
  // Fanned out: the three leave in different directions, the middle one straight along the aim.
  const headings = volley.map((a) => Math.atan2(a.vel[0], a.vel[2]));
  assert.ok(Math.abs(headings[1]) < 1e-9);
  assert.ok(Math.abs(Math.abs(headings[0] - headings[2]) - 2 * db.tuning.sack.volleySpread) < 1e-6);
  assert.deepEqual(sim.deploy(1), [], 'not again straight away');
  sim.run(db.tuning.sack.deployCooldown + 0.05, {});
  assert.equal(sim.deploy(1).length, 2, 'then the rest');
  assert.deepEqual(sim.deploy(1), [], 'an empty sack throws nothing');
  // They land apart from each other.
  sim.run(3, {});
  const landed = volley.map((a) => a.pos);
  assert.ok(Math.hypot(landed[0][0] - landed[2][0], landed[0][2] - landed[2][2]) > 1);
});

test('deploy one: a number key throws just that creature from the top three', () => {
  const { sim } = world();
  for (const id of ['slickBeetle', 'gnasherGrub', 'sparkMoth', 'emberMite']) sim.pack(id);
  const thrown = sim.deployOne(1);
  assert.equal(thrown.speciesId, 'sparkMoth');
  assert.deepEqual(order(sim.sack), ['emberMite', 'gnasherGrub', 'slickBeetle']);
  sim.run(0.6, {});
  assert.equal(sim.deployOne(3), null, 'the fourth is not up yet');
});

test('runtime state persists through the sack: a hurt creature is thrown hurt', () => {
  const { sim } = world();
  const item = sim.pack('pebbleback');
  item.rt.hp = 10;
  const [thrown] = sim.deploy(0.5);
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
  const sack = packed(db, ['emberMite', 'slickBeetle', 'pebbleback', 'puddleSlug', 'sparkMoth']);
  const [mite, beetle, pebble, slug, moth] = sack.items;
  assert.equal(agitationCause(db, beetle, mite).effect.id, 'explosion');
  assert.equal(agitationCause(db, mite, beetle).effect.id, 'explosion');
  assert.equal(agitationCause(db, slug, moth).effect.id, 'shockChain');
  assert.equal(agitationCause(db, pebble, beetle), null);
  assert.equal(agitationCause(db, pebble, slug), null);
});

test('M5 acceptance: Ember Mites packed next to Slick Beetles eventually explode inside the sack', () => {
  const { db, sim } = world();
  for (const id of ['pebbleback', 'slickBeetle', 'emberMite', 'emberMite']) sim.pack(id);
  // Lighter mites sit on top of the beetle: neighbours whichever way they settle.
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
  // Mite, a Pebbleback between, then the beetle. Weights keep this order (2.0 < 4.2 < 5.9 fails), so stop settling.
  const sack = packed(db, ['emberMite', 'pebbleback', 'slickBeetle']);
  sack.settleTimer = 1e9;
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
  assert.equal(sim.eat().speciesId, 'emberMite', 'the top one is eaten, no reach first');
  assert.equal(sim.player.nature.name, 'Ember Mite');
  assert.equal(statusStrength(sim.player.rt, 'burning'), 1, 'Burning, as if it were the player\'s own');
  assert.ok(sim.player.rt.buffs.haste > 0, 'Haste from the Ember Mite');
  const hp = sim.player.rt.hp;
  sim.run(5, {});
  assert.equal(sim.player.rt.hp, hp, 'its own fire does not burn the player');
  // Eating another replaces the first nature.
  assert.equal(sim.eat().speciesId, 'puddleSlug');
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
