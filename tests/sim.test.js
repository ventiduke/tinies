import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { loadDb, ROOT } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { applyStatus, statusStrength, makeHit } from '../src/core/combat.js';
import { decode } from '../src/core/decoder.js';

const dist = (a, b) => Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]);
const eventsOf = (sim, type) => sim.events.filter((e) => e.type === type);

function world(seed = 7) {
  const db = loadDb();
  const sim = createSim(db, { seed });
  return { db, sim };
}

// ---- M2: player, throwing and drives ------------------------------------------------------

test('the player walks, sprints and jumps', () => {
  const { sim } = world();
  sim.run(1, { forward: 1, yaw: 0 });
  const walked = sim.player.pos[2];
  assert.ok(walked > 5 && walked < 6.1, `walked ${walked}`);
  sim.run(1, { forward: 1, yaw: 0, sprint: true });
  assert.ok(sim.player.pos[2] - walked > 8, 'sprinting is faster');
  sim.step(undefined, { jump: true });
  sim.run(0.2);
  assert.ok(sim.player.pos[1] > 0.5, 'airborne');
  sim.run(1);
  assert.equal(sim.player.pos[1], 0);
  const x = sim.player.pos[0];
  sim.run(0.5, { strafe: 1, yaw: 0 });
  assert.ok(sim.player.pos[0] < x - 2, 'strafing right moves along -x when facing +z');
});

test('M2 acceptance: a thrown creature fights where it lands, then returns to the player', () => {
  const { sim } = world();
  const landing = sim.throwLanding(0.8);
  assert.ok(landing[2] > 6 && landing[2] < 11, `throw lands ${landing[2].toFixed(1)} m out`);
  const enemy = sim.spawn('bristleback', { pos: landing });
  enemy.rt.hp = 60;
  const mites = sim.throwCreature('emberMite', 0.8);
  assert.equal(mites.state, 'thrown');

  for (let t = 0; t < 2 && mites.state === 'thrown'; t += 1 / 60) sim.step();
  assert.equal(mites.state, 'active', 'it has landed');
  assert.ok(dist(mites, enemy) < 3, 'next to the enemy it was thrown at');
  assert.ok(eventsOf(sim, 'hit').some((e) => e.kind === 'impact' && e.targetId === enemy.id), 'the impact was a hit');
  assert.equal(mites.move?.phase, 'windup', 'and makes its entrance');
  sim.run(2.5);
  assert.equal(mites.drive, 'attack', 'fighting where it landed');
  assert.ok(dist(mites, sim.player) > 5, 'away from the player');
  assert.ok(enemy.rt.hp < 60 && !enemy.rt.dead, 'and doing damage');

  enemy.rt.hp = 1; mites.rt.hp = mites.rt.maxHp; // end the fight
  sim.run(2);
  assert.ok(enemy.rt.dead, 'enemy defeated');
  assert.ok(!mites.rt.dead, 'mites survived');
  assert.ok(dist(mites, sim.player) > 4, 'it holds its ground');
  assert.deepEqual(sim.scoop(), [], 'out of reach');
  sim.player.pos = mites.pos.slice();
  assert.deepEqual(sim.scoop().map((a) => a.id), [mites.id], 'scooped within reach');
  sim.step();
  assert.ok(!sim.agents.includes(mites), 'scooped creatures leave the world');
});

test('a creature thrown too far comes straight back: the leash beats a distant fight', () => {
  const { sim } = world();
  const pebble = sim.spawn('pebbleback', { faction: 'player', pos: [0, 0, 19] });
  sim.spawn('bristleback', { pos: [0, 0, 22] });
  sim.run(0.5);
  assert.equal(pebble.drive, 'anchor');
});

test('enemies guard a patrol point: they chase, give up, and go home', () => {
  const { sim } = world();
  const enemy = sim.spawn('puddler', { pos: [0, 0, 10] });
  sim.run(1);
  assert.equal(enemy.drive, 'attack', 'it has seen the player');
  // Lead it away, then outrun it.
  sim.run(6, { forward: -1, yaw: 0, sprint: true });
  sim.run(8, {});
  assert.ok(Math.hypot(enemy.pos[0] - enemy.home[0], enemy.pos[2] - enemy.home[2]) < 5, 'back near its patrol point');
  assert.notEqual(enemy.drive, 'attack');
});

test('M2 acceptance: Lure overrides drives on creatures and enemies', () => {
  const { db, sim } = world();
  // Creature side: a Gloomwisp idling by the player, and another creature 7 m off.
  const wisp = sim.spawn('gloomwisp', { faction: 'player', pos: [1, 0, 0] });
  const bait = sim.spawn('pebbleback', { faction: 'player', pos: [0, 0, 3.5] });
  // Enemy side, far from the player: one guard, one bait.
  const guard = sim.spawn('puddler', { pos: [40, 0, 40] });
  const enemyBait = sim.spawn('bristleback', { pos: [40, 0, 47] });
  sim.run(1);
  assert.equal(wisp.drive, 'idle');
  assert.equal(guard.drive, 'idle');
  const before = { wisp: dist(wisp, bait), guard: dist(guard, enemyBait) };

  applyStatus(db, bait.rt, 'lure', 1, { full: true });
  applyStatus(db, enemyBait.rt, 'lure', 1, { full: true });
  sim.run(2);
  assert.equal(wisp.drive, 'attract');
  assert.equal(wisp.driveTarget, bait);
  assert.ok(dist(wisp, bait) < before.wisp - 1, 'creature drawn to the Lure');
  assert.equal(guard.drive, 'attract');
  assert.ok(dist(guard, enemyBait) < before.guard - 2, 'enemy drawn to the Lure');
});

test('M2 acceptance: Fear overrides drives on creatures and enemies', () => {
  const { db, sim } = world();
  const wisp = sim.spawn('gloomwisp', { faction: 'player', pos: [1, 0, 0] });
  const scary = sim.spawn('pebbleback', { faction: 'player', pos: [0, 0, 2.5] });
  const guard = sim.spawn('puddler', { pos: [40, 0, 40] });
  const enemyScary = sim.spawn('nibblerSwarm', { pos: [40, 0, 43] });
  sim.run(1);
  const before = { wisp: dist(wisp, scary), guard: dist(guard, enemyScary) };
  applyStatus(db, scary.rt, 'fear', 1, { full: true });
  applyStatus(db, enemyScary.rt, 'fear', 1, { full: true });
  sim.run(0.7);
  assert.equal(wisp.drive, 'repel');
  assert.ok(dist(wisp, scary) > before.wisp + 1, 'creature flees the Fear source');
  assert.equal(guard.drive, 'repel');
  assert.ok(dist(guard, enemyScary) > before.guard + 1, 'enemy flees the Fear source');
  assert.notEqual(scary.drive, 'repel', 'the source does not flee itself');
});

test('Lure can pull a creature out of a fight', () => {
  const { db, sim } = world();
  const wisp = sim.spawn('gloomwisp', { faction: 'player', pos: [0, 0, 2] });
  const enemy = sim.spawn('bristleback', { pos: [0, 0, 6] });
  const bait = sim.spawn('pebbleback', { faction: 'player', pos: [3, 0, 1] });
  sim.run(0.6);
  assert.equal(wisp.drive, 'attack');
  applyStatus(db, bait.rt, 'lure', 1, { full: true });
  sim.run(0.6);
  assert.equal(wisp.drive, 'attract', `scores ${JSON.stringify(Object.fromEntries(Object.entries(wisp.scores).map(([k, v]) => [k, +v.score.toFixed(2)])))}`);
  assert.ok(enemy);
});

test('the same seed replays exactly; a different seed does not', () => {
  const run = (seed) => {
    const { sim } = world(seed);
    sim.spawn('puddler', { pos: [2, 0, 9] });
    sim.spawn('nibblerSwarm', { pos: [-3, 0, 8] });
    sim.throwCreature('gloomwisp', 0.9);
    sim.run(1);
    sim.throwCreature('gnasherGrub', 0.7);
    sim.run(8, { forward: 0.3, yaw: 0.2 });
    return JSON.stringify([sim.player.pos, sim.player.rt.hp, sim.agents.map((a) => [a.id, a.pos, a.rt.hp, a.drive])]);
  };
  assert.equal(run(11), run(11));
  assert.notEqual(run(11), run(12));
});

// ---- M3: combat in the world --------------------------------------------------------------

test('M3 acceptance: a Spark Moth thrown at a Puddler chains Shock through nearby puddles', () => {
  const { sim } = world();
  const target = sim.throwLanding(0.8);
  const near = sim.spawn('puddler', { pos: target });
  // The second Puddler is out of direct chain range (4 m) but its puddle touches the first's.
  const far = sim.spawn('puddler', { pos: [target[0] + 6.5, 0, target[2]] });
  near.rt.stun = far.rt.stun = 4; // hold them still while their puddles form
  sim.run(2);
  assert.ok(sim.zones.filter((z) => z.statusId === 'wet').length >= 2, 'Puddlers leave puddles');
  assert.ok(dist(near, far) - near.radius - far.radius > 4, 'too far apart for a direct jump');

  sim.drainEvents();
  sim.throwCreature('sparkMoth', 0.8);
  sim.run(2.5);
  const reaction = eventsOf(sim, 'reaction').find((e) => e.id === 'shockChain');
  assert.ok(reaction, 'Shock chain fired on impact');
  assert.equal(reaction.targetId, near.id);
  assert.ok(reaction.hitIds.includes(near.id) && reaction.hitIds.includes(far.id), 'it reached the far Puddler through the puddles');
  assert.ok(reaction.chain.length >= 3, 'chain segments recorded for drawing');
  assert.ok(reaction.chain.some((c) => c[2] > 0), 'link by link, not all at once');
  assert.ok(near.rt.hp < near.rt.maxHp && far.rt.hp < far.rt.maxHp, 'both took damage');
});

test('no special-case code: the core never names a species or a reaction', () => {
  const db = loadDb();
  const names = [...db.speciesList.map((s) => s.id), ...db.reactions.map((r) => r.id)];
  const dir = `${ROOT}src/core/`;
  for (const f of readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(dir + f, 'utf8');
    for (const n of names) assert.ok(!new RegExp(`\\b${n}\\b`).test(src), `${f} mentions ${n}`);
  }
});

test('Steam: burning mites hitting a Puddler douse it and raise a mist that hides things', () => {
  const { sim } = world();
  const puddler = sim.spawn('puddler', { pos: [0, 0, 8] });
  const mites = sim.spawn('emberMite', { faction: 'player', pos: [0, 0, 6.5] });
  mites.moveCd = 0; puddler.attackCd = puddler.moveCd = 1e9;
  for (let t = 0; t < 4 && !eventsOf(sim, 'reaction').some((e) => e.id === 'steam'); t += 0.1) sim.run(0.1);
  assert.ok(eventsOf(sim, 'reaction').some((e) => e.id === 'steam'));
  const mist = sim.zones.find((z) => z.kind === 'mist');
  assert.ok(mist, 'mist cloud spawned');
  const watcher = sim.spawn('sparkMoth', { faction: 'player', pos: [0, 0, 0] });
  assert.equal(sim.targetable(watcher, puddler), false, 'cannot see into the mist from outside');
  assert.equal(sim.targetable(mites, puddler), Math.hypot(mites.pos[0] - puddler.pos[0], mites.pos[2] - puddler.pos[2]) <= 2, 'only at arm\'s length inside it');
  mites.state = 'scooped'; // stop the fight so no new Steam is made
  watcher.state = 'scooped';
  sim.zones = sim.zones.filter((z) => z.statusId !== 'burning'); puddler.rt.statuses = {};
  sim.pending = [];
  const until = sim.time + mist.ttl;
  sim.run(6.1);
  assert.ok(!sim.zones.includes(mist) && until < sim.time, 'the mist clears after 6 s');
});

test('Explosion: burning mites touching a Slick Beetle blow up, with burst damage and knockback', () => {
  const { sim } = world();
  sim.player.pos = [30, 0, 30];
  const beetle = sim.spawn('slickBeetle', { faction: 'player', pos: [30, 0, 31] });
  const mites = sim.spawn('emberMite', { faction: 'player', pos: [30.6, 0, 31] });
  const bystander = sim.spawn('bristleback', { pos: [30, 0, 33.2] });
  sim.run(1);
  const boom = eventsOf(sim, 'reaction').find((e) => e.id === 'explosion');
  assert.ok(boom, 'contact spread Burning onto the Oiled beetle and it exploded');
  assert.ok(boom.hitIds.includes(bystander.id), 'the enemy in the blast radius was hit');
  assert.ok(bystander.rt.hp < bystander.rt.maxHp);
  assert.ok(mites.rt.hp < mites.rt.maxHp || mites.rt.dead, 'friendly fire is real');
  assert.equal(statusStrength(beetle.rt, 'oiled'), 0, 'Oiled is used up for now');
});

test('Shatter: Frost Snails freeze a Bristleback solid, then a thrown Pebbleback shatters it', () => {
  const { sim } = world();
  const target = sim.throwLanding(0.6); // close: slow, loyal creatures will not fight far from you
  const brute = sim.spawn('bristleback', { pos: target });
  const snail = sim.spawn('frostSnail', { faction: 'player', pos: [target[0] + 1.5, 0, target[2]] });
  for (let t = 0; t < 8 && !(brute.rt.frozenLock > 0); t += 0.1) sim.run(0.1);
  assert.ok(brute.rt.frozenLock > 0, 'frozen solid');
  const hp = brute.rt.hp;
  sim.throwCreature('pebbleback', 0.6);
  sim.run(2);
  assert.ok(eventsOf(sim, 'reaction').some((e) => e.id === 'shatter'));
  assert.ok(hp - brute.rt.hp > 30, 'large bonus damage');
  assert.ok(snail);
});

test('Toxic cloud: a poisoned enemy set alight leaves a lingering toxic area', () => {
  const { db, sim } = world();
  const brute = sim.spawn('bristleback', { pos: [0, 0, 8] });
  applyStatus(db, brute.rt, 'toxic', 1, { full: true });
  sim.spawn('emberMite', { faction: 'player', pos: [0, 0, 6.3] });
  sim.run(1.5);
  assert.ok(eventsOf(sim, 'reaction').some((e) => e.id === 'toxicCloud'));
  const cloud = sim.zones.find((z) => z.statusId === 'toxic');
  assert.ok(cloud && cloud.airborne);
});

test('status zones are hits: puddles wet what stands in them, and flyers ignore ground zones', () => {
  const { sim } = world();
  sim.player.pos = [50, 0, 50];
  sim.addZone({ statusId: 'wet', pos: [0, 0, 0], radius: 2, ttl: 20 });
  const walker = sim.spawn('bristleback', { pos: [0.5, 0, 0] });
  const flyer = sim.spawn('sparkMoth', { faction: 'wild', pos: [-0.5, 0, 0] });
  sim.run(2);
  assert.ok(statusStrength(walker.rt, 'wet') > 0.7, 'standing in a puddle builds Wet');
  assert.equal(statusStrength(flyer.rt, 'wet'), 0, 'Winged ignores puddles');
});

test('Charged zaps on contact: an enemy that bites a Spark Moth gets shocked', () => {
  const { sim } = world();
  sim.player.pos = [50, 0, 50];
  const moth = sim.spawn('sparkMoth', { faction: 'player', pos: [50, 0, 52] });
  const puddler = sim.spawn('puddler', { pos: [50, 0, 53] });
  moth.attackCd = 99; // the moth holds fire, so anything that happens comes from being bitten
  sim.run(2);
  const chains = eventsOf(sim, 'reaction').filter((e) => e.id === 'shockChain');
  assert.ok(chains.some((e) => e.targetId === puddler.id), 'the zap landed on the Wet attacker and chained');
  assert.ok(!chains.some((e) => e.targetId === moth.id), 'an ordinary Wet bite only prepares the moth');
});

test('ordinary attacks prepare a target; a landing or a signature move sets the reaction off', () => {
  const { db, sim } = world();
  const brute = sim.spawn('bristleback', { pos: [0, 0, 8] });
  brute.attackCd = brute.moveCd = 1e9;
  const slug = sim.spawn('puddleSlug', { faction: 'player', pos: [0, 0, 3.5] });
  const moth = sim.spawn('sparkMoth', { faction: 'player', pos: [1, 0, 3.5] });
  slug.moveCd = moth.moveCd = 1e9;
  sim.run(8);
  assert.ok(statusStrength(brute.rt, 'wet') > 0.7 && statusStrength(brute.rt, 'charged') > 0);
  assert.equal(eventsOf(sim, 'reaction').length, 0, 'wet and charged, and nothing has happened yet');
  moth.moveCd = 0;
  sim.run(2.5);
  const jolt = eventsOf(sim, 'reaction').find((e) => e.targetId === brute.id);
  assert.equal(jolt?.id, 'shockChain');
  const fuse = eventsOf(sim, 'fuse').find((e) => e.targetId === brute.id);
  assert.ok(Math.abs(jolt.time - fuse.time - db.tuning.combat.reactionFuse) < 0.03, 'it builds up before it goes off');
});

test('a well prepared target pays out more', () => {
  const dealt = (strength) => {
    const { db, sim } = world();
    const brute = sim.spawn('bristleback', { pos: [0, 0, 8] });
    brute.attackCd = brute.moveCd = 1e9;
    applyStatus(db, brute.rt, 'oiled', 1, { full: true }); brute.rt.statuses.oiled.strength = strength;
    sim.applyHit(brute, makeHit(db, decode(db, db.species.emberMite), { kind: 'impact' }), null);
    sim.run(1);
    return eventsOf(sim, 'hit').filter((e) => e.label === 'Explosion').reduce((n, e) => n + e.damage, 0);
  };
  assert.ok(dealt(1) > dealt(0.8) * 1.3 && dealt(0.8) > 0, `${dealt(1)} against ${dealt(0.8)}`);
  assert.equal(dealt(0.4), 0, 'too little does nothing');
});

test('attacks are announced: the target can step away, and a stun breaks the attack off', () => {
  const { sim } = world();
  const brute = sim.spawn('bristleback', { pos: [0, 0, 2.4] });
  brute.moveCd = 1e9;
  const until = (ok) => { for (let t = 0; t < 3 && !ok(); t += 1 / 60) sim.step(); };
  until(() => brute.windup);
  assert.ok(brute.windup.total > 0.4, 'a big creature leans back for a while');
  const hp = sim.player.rt.hp;
  sim.player.pos = [0, 0, -6];
  sim.run(0.8);
  assert.equal(sim.player.rt.hp, hp, 'it hits the air');
  assert.equal(eventsOf(sim, 'whiff').length, 1);
  sim.player.pos = [brute.pos[0], 0, brute.pos[2] - 2];
  until(() => brute.windup);
  brute.rt.stun = 0.5;
  sim.run(0.4);
  assert.equal(brute.windup, null);
  assert.equal(sim.player.rt.hp, hp);
});

test('every signature move goes off, at its target or not at all', () => {
  const db = loadDb();
  for (const species of db.speciesList.filter((s) => s.move)) {
    const sim = createSim(db, { seed: 5 });
    const foe = sim.spawn('bristleback', { faction: 'wild', pos: [0, 0, 20] });
    foe.attackCd = foe.moveCd = 1e9; foe.rt.maxHp = foe.rt.hp = 1e5;
    const a = sim.spawn(species.id, { faction: 'player', pos: [0, 0, 20 - 1.2 - species.body.size - species.body.range * 0.5] });
    a.out = 0; a.moveCd = 0;
    const seen = () => eventsOf(sim, 'move').filter((e) => e.id === a.id);
    for (let t = 0; t < 12 && !(seen().some((e) => e.phase === 'go') && !a.move); t += 0.1) { foe.pos = [0, 0, 20]; sim.run(0.1); }
    const [first, second] = seen();
    assert.equal(first?.phase, 'windup', species.id);
    assert.equal(second?.phase, 'go', species.id);
    assert.ok(second.time - first.time >= species.move.windup - 0.02, `${species.id} winds up first`);
    assert.ok(eventsOf(sim, 'hit').some((e) => e.label === species.move.name && e.targetId === foe.id), `${species.id} touched its target`);
    assert.equal(a.move, null, `${species.id} is done`);
    if (species.move.patch) assert.ok(sim.zones.some((z) => z.ownerSpecies === species.id), `${species.id} left its patch`);
  }
});

test('burrowers hide between attacks unless something Glowing is near', () => {
  const { db, sim } = world();
  const worm = sim.spawn('glowworm', { faction: 'player', pos: [0, 0, 2] });
  worm.rt.stun = 5; // keep it from surfacing to attack
  const hunter = sim.spawn('bristleback', { pos: [0, 0, 6] });
  sim.run(0.3);
  assert.ok(worm.burrowed);
  assert.equal(sim.targetable(hunter, worm), false, 'buried and out of sight');
  assert.notEqual(hunter.driveTarget, worm);
  applyStatus(db, hunter.rt, 'glowing', 1, { full: true });
  assert.equal(sim.targetable(hunter, worm), true, 'Glowing reveals buried things nearby');
});

test('a fight is survivable bookkeeping: deaths are reported and the dead leave the world', () => {
  const { sim } = world();
  const enemy = sim.spawn('nibblerSwarm', { pos: [0, 0, 6] });
  for (let i = 0; i < 3; i++) sim.spawn('pebbleback', { faction: 'player', pos: [i - 1, 0, 4] });
  sim.run(20);
  assert.ok(enemy.rt.dead);
  assert.ok(eventsOf(sim, 'death').some((e) => e.id === enemy.id));
  assert.ok(!sim.agents.includes(enemy));
});
