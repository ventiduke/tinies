import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal, witnessReaction, reactionTier, reactionEntry, revealedRegions, understoodReactions, noteSpecies } from '../src/core/journal.js';
import { terrainAt, feedSources } from '../src/core/wild.js';
import { totalWeight, capacity } from '../src/core/sack.js';
import { decode } from '../src/core/decoder.js';
import { makeHit, applyStatus, statusStrength } from '../src/core/combat.js';

const count = (sim, speciesId, faction) => sim.agents.filter((a) => a.speciesId === speciesId && a.state === 'active' && (!faction || a.faction === faction)).length;
const centre = (db, id) => { const t = db.terrains[id]; return [t.center[0], 0, t.center[1]]; };
function run(time, seed = 11) {
  const db = loadDb();
  const journal = createJournal();
  const sim = createSim(db, { seed, journal });
  sim.startRun({ time });
  return { db, sim, journal };
}

test('the wild area has the five terrains, and each carries a vector', () => {
  const db = loadDb();
  assert.deepEqual(db.world.terrains.map((t) => t.id).sort(), ['ashField', 'marsh', 'shadedRocks', 'sunlitClearing', 'tallGrass']);
  for (const t of db.world.terrains) {
    assert.ok(Math.abs(t.composition.reduce((a, b) => a + b, 0) - 1) < 1e-9);
    assert.equal(terrainAt(db, centre(db, t.id)).id, t.id);
  }
  assert.equal(terrainAt(db, [0, 0, -50]), null, 'the gate is on open ground');
  // Terrains do not overlap, so "where it lives" is unambiguous.
  for (const a of db.world.terrains) for (const b of db.world.terrains) {
    if (a !== b) assert.ok(Math.hypot(a.center[0] - b.center[0], a.center[1] - b.center[1]) > a.radius + b.radius, `${a.id} and ${b.id}`);
  }
});

test('terrain feeds creatures like it: a Puddle Slug charges in the marsh, not in the ash field', () => {
  const { db, sim } = run('day');
  sim.agents.length = 0;
  const inMarsh = sim.spawn('puddleSlug', { faction: 'player', pos: centre(db, 'marsh') });
  const inAsh = sim.spawn('puddleSlug', { faction: 'player', pos: centre(db, 'ashField') });
  sim.player.pos = centre(db, 'marsh');
  sim.run(4, {});
  assert.ok(inMarsh.rt.energy > 1.5, `marsh energy ${inMarsh.rt.energy}`);
  assert.equal(inAsh.rt.energy, 0);
});

test('the sunlit clearing is an energy source by day only', () => {
  const day = run('day'), night = run('night');
  assert.ok(feedSources(day.sim).some((s) => s.id === 'sunlitClearing'));
  assert.ok(!feedSources(night.sim).some((s) => s.id === 'sunlitClearing'));
  for (const { db, sim } of [day, night]) {
    sim.agents.length = 0;
    sim.player.pos = centre(db, 'sunlitClearing');
    sim.moth = sim.spawn('sparkMoth', { faction: 'player', pos: centre(db, 'sunlitClearing') });
    sim.run(4, {});
  }
  assert.ok(day.sim.moth.rt.energy > 1.5);
  assert.equal(night.sim.moth.rt.energy, 0);
});

test('spawns follow terrain and time of day', () => {
  const day = run('day').sim, night = run('night').sim;
  assert.ok(count(day, 'puddleSlug', 'neutral') >= 2 && count(night, 'puddleSlug', 'neutral') >= 2, 'slugs at any time');
  assert.ok(count(day, 'slickBeetle') >= 1 && count(night, 'slickBeetle') === 0, 'beetles by day');
  assert.ok(count(night, 'glowworm') >= 1 && count(day, 'glowworm') === 0, 'glowworms by night');
  assert.ok(count(day, 'puddler', 'wild') === 3, 'enemies guard the marsh');
  const db = day.db;
  for (const a of day.agents) {
    const rule = db.world.spawns.find((r) => r.id === a.ruleId);
    assert.equal(terrainAt(db, a.pos).id, rule.terrain, `${a.speciesId} starts in its terrain`);
  }
});

test('neutral creatures fight no one and no one fights them', () => {
  const { db, sim } = run('day');
  sim.agents.length = 0;
  sim.player.pos = [0, 0, -50];
  const slug = sim.spawn('puddleSlug', { faction: 'neutral', pos: [1.5, 0, -50] });
  const mine = sim.spawn('emberMite', { faction: 'player', pos: [0, 0, -48.5] });
  const enemy = sim.spawn('bristleback', { faction: 'wild', pos: [3, 0, -47] });
  enemy.attackCd = 1e9;
  sim.run(3, {});
  assert.equal(slug.rt.hp, slug.rt.maxHp, 'nobody attacked the slug');
  assert.notEqual(slug.drive, 'attack');
  assert.equal(mine.drive, 'attack');
  assert.equal(mine.driveTarget, enemy);
  assert.ok(db);
});

test('populations top back up over time, away from the player', () => {
  const { db, sim } = run('day');
  for (const a of sim.agents) if (a.speciesId === 'puddleSlug') a.state = 'scooped';
  sim.run(1, {});
  assert.equal(count(sim, 'puddleSlug'), 0);
  sim.run(45, {});
  assert.equal(count(sim, 'puddleSlug'), 1);
  const slug = sim.agents.find((a) => a.speciesId === 'puddleSlug');
  assert.equal(terrainAt(db, slug.home).id, 'marsh');
});

test('the net catches neutral creatures in reach, not enemies, and needs room in the sack', () => {
  const { sim } = run('day');
  sim.agents.length = 0;
  const slug = sim.spawn('puddleSlug', { faction: 'neutral', pos: [1.5, 0, -50] });
  const far = sim.spawn('puddleSlug', { faction: 'neutral', pos: [6, 0, -50] });
  const enemy = sim.spawn('puddler', { faction: 'wild', pos: [-1.5, 0, -50] });
  enemy.attackCd = 1e9;
  assert.equal(sim.useNet(), slug);
  assert.deepEqual(sim.sack.items.map((i) => i.speciesId), ['puddleSlug']);
  assert.equal(sim.sack.items[0].rt, slug.rt);
  assert.equal(sim.useNet(), null, 'the net needs a moment between swings');
  sim.run(1, {});
  assert.equal(sim.useNet(), null, 'nothing else in reach');
  assert.equal(far.state, 'active');
  assert.equal(enemy.state, 'active');
  // A caught creature fights for the player once thrown.
  sim.run(3, {}); // it climbs up into the hand first
  assert.equal(sim.deployOne(0, 0.5).faction, 'player');
  // No room: it stays in the world.
  while (sim.pack('pebbleback'));
  while (sim.pack('emberMite'));
  sim.player.pos = [6, 0, -49];
  sim.run(1, {});
  assert.equal(sim.useNet(), null);
  assert.equal(far.state, 'active');
});

test('M6 acceptance: Ember Mites are found only by bringing fire to the ash field', () => {
  const { db, sim } = run('day');
  sim.run(60, {});
  assert.equal(count(sim, 'emberMite'), 0, 'none without fire');
  // (The Slick Beetles that live here by day walk into fire and blow it up; see the next test.)
  sim.agents = sim.agents.filter((a) => a.speciesId !== 'slickBeetle');
  // Fire in the wrong place does nothing.
  sim.addZone({ statusId: 'burning', pos: centre(db, 'marsh'), radius: 2, ttl: 30 });
  sim.run(20, {});
  assert.equal(count(sim, 'emberMite'), 0);
  // A fire patch in the ash field draws them out.
  const ash = centre(db, 'ashField');
  sim.addZone({ statusId: 'burning', pos: ash, radius: 2, ttl: 30 });
  sim.run(10, {});
  const mites = sim.agents.filter((a) => a.speciesId === 'emberMite');
  assert.equal(mites.length, 1);
  assert.equal(mites[0].faction, 'neutral');
  assert.ok(Math.hypot(mites[0].home[0] - ash[0], mites[0].home[2] - ash[2]) < 0.01);
  assert.equal(terrainAt(db, mites[0].pos).id, 'ashField');
});

test('the ash field\'s own Slick Beetles are drawn to a fire and explode, putting it out', () => {
  const { db, sim } = run('day');
  const ash = centre(db, 'ashField');
  for (const a of sim.agents) if (a.speciesId === 'slickBeetle') a.pos = a.home = [ash[0] + 6, 0, ash[2]];
  sim.addZone({ statusId: 'burning', pos: ash, radius: 2, ttl: 30 });
  sim.run(7, {});
  assert.ok(sim.events.some((e) => e.type === 'reaction' && e.id === 'explosion'));
  assert.ok(!sim.zones.some((z) => z.statusId === 'burning'), 'the explosion used the fire up');
  assert.equal(count(sim, 'emberMite'), 0);
});

test('a Burning creature of your own counts as fire too', () => {
  const { db, sim } = run('day');
  sim.agents.length = 0;
  const ash = centre(db, 'ashField');
  sim.player.pos = [ash[0] + 2, 0, ash[2]];
  const beetle = sim.spawn('pebbleback', { faction: 'player', pos: ash });
  sim.run(12, {});
  assert.equal(count(sim, 'emberMite'), 0);
  for (let i = 0; i < 3; i++) { applyStatus(db, beetle.rt, 'burning', 1, { full: true }); sim.run(3, {}); }
  assert.ok(count(sim, 'emberMite') >= 1);
});

test('Spark Moths come only to a light at night: the lantern, or a Glowing player', () => {
  const night = run('night').sim;
  night.run(40, {});
  assert.equal(count(night, 'sparkMoth'), 0, 'no light, no moths');
  night.toggleLantern();
  night.run(11, {});
  assert.equal(count(night, 'sparkMoth'), 1);
  const moth = night.agents.find((a) => a.speciesId === 'sparkMoth');
  night.run(4, {});
  assert.ok(Math.hypot(moth.pos[0] - night.lantern.pos[0], moth.pos[2] - night.lantern.pos[2]) < 2.5, 'it gathers at the lantern');
  assert.equal(moth.drive, 'attract');

  const day = run('day').sim;
  day.toggleLantern();
  day.run(40, {});
  assert.equal(count(day, 'sparkMoth'), 0, 'not by day');

  // Eating a Glowworm at night draws them too (the M5 criterion, now with the night rule).
  const glow = run('night').sim;
  glow.pack('glowworm');
  glow.eat();
  assert.ok(statusStrength(glow.player.rt, 'glowing') > 0);
  glow.run(7.5, {});
  assert.equal(count(glow, 'sparkMoth'), 0, 'not at once');
  glow.run(5.5, {});
  assert.ok(count(glow, 'sparkMoth') >= 1, 'the Glowworm\'s nature lasts long enough to bring one in');
});

test('the lantern can be picked up again', () => {
  const { sim } = run('night');
  assert.ok(sim.toggleLantern());
  assert.ok(sim.lantern);
  assert.equal(sim.toggleLantern(), null);
  assert.equal(sim.lantern, null);
  sim.toggleLantern();
  sim.player.pos = [10, 0, -50];
  sim.toggleLantern();
  assert.ok(Math.abs(sim.lantern.pos[0] - 10) < 1e-9, 'out of reach, it is set down here instead');
});

test('Gloomwisps appear only where an enemy died, at night', () => {
  for (const time of ['night', 'day']) {
    const { sim } = run(time);
    assert.equal(count(sim, 'gloomwisp'), 0);
    const enemy = sim.agents.find((a) => a.faction === 'wild');
    const at = enemy.pos.slice();
    sim.applyHit(enemy, { ...makeHit(sim.db, decode(sim.db, sim.db.species.pebbleback)), damage: 1e6 }, null);
    if (enemy.state !== 'dead') sim.applyHit(enemy, { ...makeHit(sim.db, decode(sim.db, sim.db.species.pebbleback)), damage: 1e6 }, null); // in case it dodged
    sim.run(3, {});
    if (time === 'day') { assert.equal(count(sim, 'gloomwisp'), 0); continue; }
    const wisp = sim.agents.find((a) => a.speciesId === 'gloomwisp');
    assert.ok(wisp, 'a wisp rises where it fell');
    assert.ok(Math.hypot(wisp.home[0] - at[0], wisp.home[2] - at[2]) < 0.01);
  }
});

test('materials: nodes sit in their terrain, are gathered into the sack and take weight', () => {
  const { db, sim, journal } = run('day');
  const nodes = sim.wild.nodes;
  assert.ok(nodes.length >= 15);
  for (const n of nodes) assert.equal(terrainAt(db, n.pos).id, n.terrain);
  assert.ok(!nodes.some((n) => n.materialId === 'glowResin'), 'glow resin is a night material');
  assert.ok(run('night').sim.wild.nodes.some((n) => n.materialId === 'glowResin'));
  const marsh = db.terrains.marsh;
  for (const n of nodes.filter((x) => x.materialId === 'bitterroot')) {
    assert.ok(Math.hypot(n.pos[0] - marsh.center[0], n.pos[2] - marsh.center[1]) >= marsh.radius * 0.8 - 1e-9, 'bitterroot grows at the marsh edge');
  }
  assert.equal(sim.gather(), null, 'nothing in reach at the gate');
  const node = nodes.find((n) => n.materialId === 'ash');
  sim.agents.length = 0;
  sim.player.pos = [node.pos[0] + 1, 0, node.pos[2]];
  const before = totalWeight(sim.sack);
  assert.equal(sim.gather(), node);
  assert.equal(node.taken, true);
  assert.equal(sim.sack.materials.ash, 1);
  assert.ok(Math.abs(totalWeight(sim.sack) - before - db.materials.ash.weight) < 1e-9);
  assert.equal(sim.gather(), null, 'a node gives one portion');
  assert.deepEqual(journal.materials.ash, [{ terrain: 'ashField', time: 'any', condition: null }]);
  // A full sack cannot take more.
  sim.sack.materialWeight += capacity(db, sim.sack) - totalWeight(sim.sack) - 0.1;
  const other = nodes.find((n) => n.materialId === 'ash' && !n.taken);
  sim.player.pos = [other.pos[0], 0, other.pos[2]];
  assert.equal(sim.gather(), null);
  assert.equal(other.taken, false);
});

test('journal: reactions reveal in tiers', () => {
  const db = loadDb();
  const j = createJournal();
  assert.equal(reactionTier(db, j, 'steam'), 'unknown');
  assert.equal(reactionEntry(db, j, 'steam').title, '???');
  assert.deepEqual(witnessReaction(db, j, 'steam', 'Ember Mite', 'Puddler'), { tier: 'glimpse', changed: true });
  const glimpse = reactionEntry(db, j, 'steam');
  assert.ok(!/steam|burning|wet/i.test(glimpse.title + glimpse.text), 'a glimpse stays vague');
  assert.equal(witnessReaction(db, j, 'steam', 'Puddler', 'Ember Mite').changed, false, 'same pairing either way round');
  assert.deepEqual(witnessReaction(db, j, 'steam', 'Ember Mite', 'Puddler'), { tier: 'observed', changed: true });
  const observed = reactionEntry(db, j, 'steam');
  assert.equal(observed.title, 'Steam');
  assert.ok(/Burning/.test(observed.text) && /Wet/.test(observed.text), 'Observed names the statuses');
  assert.deepEqual(understoodReactions(db, j), []);
  assert.deepEqual(witnessReaction(db, j, 'steam', 'Ember Mite', 'Puddle Slug'), { tier: 'understood', changed: true });
  assert.notEqual(reactionEntry(db, j, 'steam').text, observed.text);
  assert.deepEqual(understoodReactions(db, j), ['steam']);
  // Two pairings but too few sightings is still a glimpse.
  witnessReaction(db, j, 'shatter', 'Frost Snail', 'Pebbleback');
  witnessReaction(db, j, 'shatter', 'Puddler', 'Pebbleback');
  assert.equal(reactionTier(db, j, 'shatter'), 'glimpse');
});

test('journal: no raw numbers anywhere in its text', () => {
  const db = loadDb();
  for (const r of db.reactions) for (const tier of ['glimpse', 'observed', 'understood']) {
    assert.ok(r.journal[tier].length > 20, `${r.id} ${tier}`);
    assert.ok(!/\d/.test(r.journal[tier]), `${r.id} ${tier} has a number in it`);
  }
});

test('M6 acceptance: a reaction witnessed three times reaches Observed and reveals its region on the map', () => {
  const { db, sim, journal } = run('day');
  sim.agents.length = 0;
  sim.player.pos = [0, 0, -50];
  assert.deepEqual(revealedRegions(db, journal), []);
  const mite = decode(db, db.species.emberMite);
  const tiers = [];
  for (let i = 0; i < 3; i++) {
    const puddler = sim.spawn('puddler', { faction: 'wild', pos: [3, 0, -46] });
    puddler.attackCd = 1e9;
    const seen = () => (journal.reactions.steam ? journal.reactions.steam.seen : 0);
    for (let tries = 0; tries < 20 && seen() === i; tries++) sim.applyHit(puddler, makeHit(db, mite), null); // hits can be dodged
    sim.run(sim.db.tuning.combat.reactionFuse + 0.05, {});
    tiers.push(reactionTier(db, journal, 'steam'));
    puddler.state = 'dead';
    sim.run(2, {}); // let the reaction cooldown pass
    if (i < 2) assert.deepEqual(revealedRegions(db, journal), [], 'still fogged');
  }
  assert.deepEqual(tiers, ['glimpse', 'glimpse', 'observed']);
  const regions = revealedRegions(db, journal);
  assert.equal(regions.length, 1);
  assert.equal(regions[0].id, 'steam');
  assert.deepEqual(regions[0].anchor, db.effects.steam.anchor);
  const news = sim.events.filter((e) => e.type === 'journal' && e.kind === 'reaction');
  assert.deepEqual(news.map((e) => e.tier), ['glimpse', 'observed']);
});

test('reactions too far away to see are not recorded; ones inside the sack are', () => {
  const { db, sim, journal } = run('day');
  sim.agents.length = 0;
  const far = sim.spawn('puddler', { faction: 'wild', pos: [0, 0, 20] });
  const fired = () => sim.events.filter((e) => e.type === 'fuse').length;
  for (let tries = 0; tries < 20 && !fired(); tries++) sim.applyHit(far, makeHit(db, decode(db, db.species.emberMite)), null);
  assert.equal(fired(), 1);
  assert.equal(reactionTier(db, journal, 'steam'), 'unknown');
  for (const id of ['slickBeetle', 'emberMite']) sim.pack(id);
  sim.sack.fuel = 0;
  sim.run(32, {});
  assert.equal(reactionTier(db, journal, 'explosion'), 'glimpse');
  assert.deepEqual(journal.reactions.explosion.pairings, ['Ember Mite + Slick Beetle']);
});

test('field notes record where a species was seen and under what conditions', () => {
  const { db, sim, journal } = run('night');
  assert.deepEqual(journal.species, {}, 'nothing seen from the gate');
  const worm = sim.agents.find((a) => a.speciesId === 'glowworm');
  sim.agents = [worm];
  sim.player.pos = [worm.pos[0] + 3, 0, worm.pos[2]];
  sim.run(1, {});
  assert.deepEqual(journal.species.glowworm, [{ terrain: 'tallGrass', time: 'night', condition: null }]);
  assert.equal(sim.events.filter((e) => e.type === 'journal' && e.kind === 'species').length, 1);
  sim.run(2, {});
  assert.equal(journal.species.glowworm.length, 1, 'the same note is not repeated');
  assert.equal(noteSpecies(journal, 'glowworm', { terrain: 'tallGrass', time: 'night', condition: null }), false);
  // A condition-spawned species carries its condition.
  sim.toggleLantern();
  sim.run(12, {});
  assert.ok(db);
  assert.deepEqual(journal.species.sparkMoth, [{ terrain: null, time: 'night', condition: 'light' }], 'not tied to a place');
});

// ---- Playtest round 1: a reason to fight -------------------------------------------------

/** Start a quiet run and defeat one hostile creature of a species next to the player. */
function defeat(speciesId, { time = 'day', seed = 11 } = {}) {
  const r = run(time, seed);
  const { sim } = r;
  sim.agents.length = 0;
  const p = sim.player.pos;
  const enemy = sim.spawn(speciesId, { faction: 'wild', pos: [p[0] + 1.5, 0, p[2]] });
  for (let i = 0; i < 4 && enemy.state !== 'dead'; i++) sim.applyHit(enemy, { ...makeHit(sim.db, decode(sim.db, sim.db.species.pebbleback)), damage: 1e6 }, null);
  sim.step(1 / 60, {});
  return { ...r, enemy, husk: sim.wild.husks[0] };
}

test('every hostile species drops a material that exists, and every patch can be paid for', () => {
  const db = loadDb();
  const hostile = new Set(db.world.spawns.filter((r) => r.as === 'wild').map((r) => r.species));
  assert.ok(hostile.size >= 3);
  for (const id of hostile) {
    const drops = db.species[id].drops;
    assert.ok(drops && db.materials[drops.material] && drops.count > 0, `${id} drops something`);
  }
  for (const patch of db.patchList) for (const id of Object.keys(patch.cost)) assert.ok(db.materials[id], `${patch.id} is made of a real material`);
});

test('a defeated hostile creature lies dazed: its drop can be gathered, which uses up the body', () => {
  const { db, sim, journal, husk } = defeat('bristleback');
  assert.ok(husk, 'it left a body');
  assert.equal(husk.speciesId, 'bristleback');
  assert.equal(husk.dazed, db.tuning.wild.dazedSeconds - 1 / 60);
  sim.drainEvents();
  const got = sim.gather();
  assert.equal(got, husk);
  assert.equal(sim.sack.materials.bristlePlate, db.species.bristleback.drops.count);
  const e = sim.events.find((x) => x.type === 'gather');
  assert.equal(e.count, db.species.bristleback.drops.count);
  assert.ok(journal.materials.bristlePlate, 'noted in the journal');
  sim.netCd = 0;
  assert.equal(sim.useNet(), null, 'nothing left to net');
  sim.step(1 / 60, {});
  assert.equal(sim.wild.husks.length, 0);
});

test('netting a dazed creature captures it at part health, and it then fights for the player', () => {
  const { db, sim, husk } = defeat('puddler');
  const item = sim.useNet();
  assert.ok(item, 'caught');
  assert.equal(item.speciesId, 'puddler');
  assert.ok(Math.abs(item.rt.hp - item.rt.maxHp * db.tuning.wild.captureHealth) < 1e-9);
  assert.equal(husk.taken, true);
  assert.equal(sim.gather(), null, 'the body went into the sack, so there is nothing to gather');
  assert.equal(sim.sack.items[0], item);
  // Thrown, it is one of the player's creatures and goes for a hostile one.
  const foe = sim.spawn('bristleback', { faction: 'wild', pos: [sim.player.pos[0], 0, sim.player.pos[2] + 7] });
  sim.player.yaw = 0; sim.player.pitch = 0;
  sim.run(4, { yaw: 0, pitch: 0 }); foe.pos = foe.home.slice();
  const mine = sim.deployOne(0, 0.6);
  assert.equal(mine.faction, 'player');
  const hp = foe.rt.hp;
  sim.run(8, {});
  assert.ok(foe.rt.hp < hp || foe.state === 'dead', 'the captured Puddler attacked the Bristleback');
});

test('the daze wears off: after that only the drop remains, and a body with no drop is gone', () => {
  const { db, sim, husk } = defeat('nibblerSwarm');
  sim.run(db.tuning.wild.dazedSeconds + 0.5, {});
  assert.equal(husk.dazed, 0);
  sim.netCd = 0;
  assert.equal(sim.useNet(), null, 'too late to net it');
  assert.equal(sim.wild.husks.length, 1, 'the drop is still there');
  assert.ok(sim.gather());
  assert.ok(sim.sack.materials.nibblerTeeth > 0);
  // Neutral and player creatures leave nothing behind.
  const r = run('day');
  r.sim.agents.length = 0;
  const slug = r.sim.spawn('puddleSlug', { faction: 'player', pos: [0, 0, -45] });
  r.sim.applyHit(slug, { ...makeHit(db, decode(db, db.species.pebbleback)), damage: 1e6 }, null);
  r.sim.step(1 / 60, {});
  assert.equal(r.sim.wild.husks.length, 0);
});

test('a full sack cannot take a dazed creature, and takes only as much of a drop as fits', () => {
  const { db, sim, husk } = defeat('bristleback');
  while (sim.pack('pebbleback')) { /* fill it */ }
  sim.drainEvents();
  sim.netCd = 0;
  assert.equal(sim.useNet(), null);
  assert.ok(sim.events.some((e) => e.type === 'sack' && e.kind === 'full'));
  assert.equal(husk.taken, false, 'it is still lying there');
});
