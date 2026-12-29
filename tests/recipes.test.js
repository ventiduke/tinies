// Recipes: pages, mixing, drinks and big things to throw (src/core/trip/brews.js, data/recipes.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { PARTS, brewOf, hintOf, staffKey } from '../src/core/trip/brews.js';
import { contents, put } from '../src/core/trip/bag.js';

const db = loadDb(), R = db.recipes, STEP = 1 / 60;
/** A trip on which every recipe is known, with nobody around. */
const out = (more = {}, seed = 3) => {
  const camp = Object.assign(C.createCamp(db, seed), { trips: 1, recipes: R.brews.map((b) => b.id) }, more), sim = createSim(db, { seed }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field, p = sim.player;
  p.rt.maxHp = 1000; p.rt.hp = 500; F.foes = []; mode.bag.items = [];
  const run = (s, input = {}) => { for (let t = 0; t < s; t += STEP) { mode.raidIn = 1e9; sim.step(STEP, input); } };
  const foe = (id, x, z) => { const f = F.addFoe(id, [p.pos[0] + x, 0, p.pos[2] + z]); f.hp = f.max = 5000; return f; };
  return { camp, sim, mode, F, p, B: mode.brews, run, foe };
};

test('every recipe takes three finds, no two are the same, and each is a drink or a throw', () => {
  assert.ok(R.brews.length >= 8);
  for (const b of R.brews) { const ids = Object.entries(b.needs).flatMap(([id, n]) => Array(n).fill(id)); assert.equal(ids.length, 3); assert.equal(brewOf(db, ids), b); assert.ok(['drink', 'throw'].includes(b.kind)); assert.ok(b.does.length < 90, b.id); if (b.kind === 'drink') assert.ok(b.seconds >= 10 && b.seconds <= 30, `${b.id} lasts a short while`); }
  assert.equal(brewOf(db, ['ash', 'ash', 'ash']), null); assert.equal(hintOf(db, [], ['ash', 'glowResin', 'glowResin']), 3);
});

test('mixing takes three finds out of the sack and puts one thing in', () => {
  const { mode, B, foe } = out(), T = db.trip, bag = mode.bag; assert.equal(B.whyNot('emberTea'), 'needs');
  put(T, bag, 'ash', 2); put(T, bag, 'bitterroot', 1); put(T, bag, 'marshWater', 1); assert.equal(B.whyNot('emberTea'), null);
  const f = foe('shard', 5, 0); f.hunt = true; assert.equal(B.whyNot('emberTea'), 'hunted', 'not with somebody close behind'); f.dead = true;
  assert.ok(mode.act.mix('emberTea')); assert.deepEqual(contents(bag).things, { ash: 1, emberTea: 1 });
  B.known.delete('emberTea'); assert.equal(B.whyNot('emberTea'), 'page');
});

test('a drink works for a short while, and one takes the place of the other', () => {
  const { mode, B, p, run, F, foe } = out(), T = db.trip, speed = p.boon.speed;
  put(T, mode.bag, 'emberTea', 1); put(T, mode.bag, 'quickDraught', 1); const hp = p.rt.hp; assert.ok(mode.act.toss(0)); assert.ok(p.rt.hp > hp, 'it heals');
  run(1.2, { move: [0, 1] }); assert.equal(B.drunk.id, 'emberTea');
  assert.ok(mode.act.toss(0)); run(0.1); assert.equal(B.drunk.id, 'quickDraught'); assert.ok(p.boon.speed > speed * 1.2); assert.ok(F.quick > 1.2);
  run(R.brew.quickDraught.seconds + 0.2); assert.equal(B.drunk, null); assert.ok(Math.abs(p.boon.speed - speed) < 1e-9, 'and then it is over'); assert.equal(mode.bag.items.length, 0);
  B.drink(R.brew.coldBreath); const f = foe('shard', 2, 0); run(0.2); assert.ok(f.solid > 0 || f.stun > 0 || f.held > 0, 'who comes close freezes'); f.dead = true;
});

test('stone broth lets four blows bounce off', () => {
  const { B, F, p } = out(); B.drink(R.brew.stoneBroth); const hp = p.rt.hp;
  for (let i = 0; i < R.brew.stoneBroth.blows; i++) assert.ok(B.bounces()); assert.equal(B.bounces(), false); assert.equal(B.drunk, null); assert.equal(p.rt.hp, hp); assert.ok(F);
});

test('storm water jumps on, and never in a circle', () => {
  const { B, F, foe } = out(), a = foe('shard', 3, 0), b = foe('shard', 5, 0), c = foe('shard', 7, 0), d = foe('shard', 9, 0); B.drink(R.brew.stormWater);
  F.hurtFoe(a, 20, { from: [0, 0, 0], who: F.staffName, mine: true }); assert.ok(a.hp < 5000 && b.hp < 5000 && c.hp < 5000); assert.equal(d.hp, 5000, 'two jumps, no more');
});

test('each big throw does what it says', () => {
  for (const b of R.brews.filter((q) => q.kind === 'throw')) {
    const { sim, B, run, foe } = out(), near = foe('shard', 12, 0), far = foe('shard', 14.5, 0), away = foe('shard', 34, 0), at = [sim.player.pos[0] + 13, 0, sim.player.pos[2]]; for (const f of [near, far, away]) f.def = { ...f.def, speed: 0 }; const d0 = Math.hypot(near.pos[0] - far.pos[0], near.pos[2] - far.pos[2]);
    B.land(b, at); if (b.turns) { assert.ok(near.turned && far.turned && !away.turned); continue; }
    run(b.pulls ? 1.5 : (b.seconds || b.holds || 0) + 0.3); assert.ok(near.hp < 5000, b.id); assert.equal(away.hp, 5000, b.id);
    if (b.pulls) assert.ok(Math.hypot(near.pos[0] - far.pos[0], near.pos[2] - far.pos[2]) < d0, 'drawn together');
  }
});

test('a page is found in a chest, comes home after a fall, and is never found twice', () => {
  const { camp, sim, mode, B } = out({ recipes: [...R.start] }); assert.ok(B.found(sim.player.pos), 'the first chest always has one'); const id = B.pages[0]; assert.ok(!R.start.includes(id));
  for (let i = 0; i < 40; i++) B.found(sim.player.pos, true); assert.equal(new Set(B.pages).size, B.pages.length);
  mode.finish(false); C.endTrip(db, camp, sim); assert.ok(camp.recipes.includes(id), 'kept after a fall');
});

test('at home: mix from the stores, and find a recipe without its page', () => {
  const camp = C.createCamp(db); camp.stores = Object.fromEntries(PARTS.map((id) => [id, 6])); assert.deepEqual(camp.recipes, R.start);
  assert.equal(C.brew(db, camp, 'resinBomb'), false, 'not known yet'); const got = C.tryOut(db, camp, ['ash', 'glowResin', 'glowResin']); assert.deepEqual(got, { id: 'resinBomb', isNew: true }); assert.equal(camp.stores.ash, 5); assert.equal(camp.stores.resinBomb, 1);
  assert.ok(C.brew(db, camp, 'resinBomb')); assert.equal(camp.stores.resinBomb, 2); assert.ok(C.pack(db, camp, 'resinBomb', 1), 'it can be packed');
  assert.equal(C.tryOut(db, camp, ['ash', 'ash', 'ash']).id, undefined); assert.equal(camp.stores.ash, 1); assert.equal(C.tryOut(db, camp, ['ash', 'ash', 'ash']), null, 'not enough left');
});

test('an older save knows what everybody knows', () => {
  const camp = C.createCamp(db); delete camp.recipes; const text = JSON.stringify({ version: C.CAMP_VERSION, camp, journal: {} }); assert.deepEqual(C.loadCamp(text, db).camp.recipes, R.start);
});

test('the last step of a staff needs its page, and something only a big foe has', () => {
  const camp = C.createCamp(db), all = db.builds.staff.horn.costs; camp.stores = Object.fromEntries([...PARTS, 'heartstone', 'wyvernScale'].map((id) => [id, 40]));
  for (let i = 0; i < all.length - 1; i++) assert.ok(C.strengthen(db, camp, 'horn')); assert.ok(C.pageMissing(db, camp, 'horn')); assert.equal(C.strengthenCost(db, camp, 'horn').wyvernScale, 1); assert.equal(C.strengthen(db, camp, 'horn'), false);
  camp.recipes.push(staffKey('casting')); assert.ok(C.strengthen(db, camp, 'horn')); assert.equal(camp.stores.wyvernScale, 39); assert.equal(C.strengthenCost(db, camp, 'horn'), null);
});

test('a big foe leaves what only it has, and the page of the staff in hand', () => {
  const { mode, B, F, foe } = out(), f = foe('giant', 6, 0); const mine = staffKey(db.builds.staff[mode.kit.staff].kind); B.known.delete(mine); B.beaten(f); assert.ok(F.finds.some((q) => q.id === 'giantMoss')); assert.deepEqual(B.pages, [mine]);
});
