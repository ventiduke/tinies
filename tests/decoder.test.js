import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createRng } from '../src/core/rng.js';
import { sum, composition, FUND_INDEX } from '../src/core/vec.js';
import {
  decode, baseVariant, effectiveVector, constraintsFor, clampComposition, typeMultiplier, affinity,
} from '../src/core/decoder.js';

const db = loadDb();
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('every "expected decode" in the roster comes out of the decoder', () => {
  for (const sp of db.playerSpecies) {
    const card = decode(db, sp);
    const e = sp.expect;
    assert.equal(card.hitStatus, e.hits, `${sp.name} hit status`);
    assert.equal(card.payoff, e.payoff, `${sp.name} payoff`);
    assert.equal(card.eatEffect, e.eat, `${sp.name} eat effect`);
    assert.equal(card.weakAgainst[0], e.weak, `${sp.name} weakness`);
    if (e.eatStatus) assert.equal(card.eatStatus, e.eatStatus, `${sp.name} eat status`);
  }
});

test('base roster vectors already satisfy their innate constraints', () => {
  for (const sp of db.speciesList) {
    const { composition: c, intensity } = effectiveVector(db, sp, baseVariant(sp));
    sp.composition.forEach((x, i) => assert.ok(close(c[i], x, 1e-9), `${sp.name} share ${i}`));
    assert.ok(close(intensity, sp.intensity));
  }
});

test('stat formulas match the brief', () => {
  const sp = db.species.pebbleback; // 0 / .10 / .80 / .10 at intensity 1.8
  const card = decode(db, sp);
  const root = Math.sqrt(1.8);
  assert.ok(close(card.stats.speed, sp.body.speed * (1 + 0.6 * 0.10 - 0.4 * 0.80), 1e-9));
  assert.ok(close(card.stats.health, sp.body.health * (1 + 0.8 * 0.80) * root, 1e-9));
  assert.ok(close(card.stats.damage, sp.body.damage * (1 + 0.6 * 0.10 + 0.2 * 0.10) * root, 1e-9));
  assert.ok(close(card.stats.shield, sp.body.shield * 1.8, 1e-9));
  const wisp = decode(db, db.species.gloomwisp); // N = .50
  assert.ok(close(wisp.stats.evasion, 0.2));
  assert.ok(close(wisp.stats.statusResist, 0.25));
  assert.ok(close(wisp.drives.aggression, 1 + 0.6 * 0.05 - 0.5 * 0.5));
  assert.ok(close(wisp.drives.pull, 0.3 * (1 + 1.5 * 0.45)));
  assert.ok(close(wisp.energyCapacity, 10));
});

test('affinity is 1 at the anchor and falls off with distance', () => {
  const burning = db.effects.burning;
  assert.ok(close(affinity(db, burning, burning.anchor, 1), 1));
  const mite = db.species.emberMite.composition;
  const a = affinity(db, burning, mite, 1);
  assert.ok(a > 0.6 && a < 0.8, `ember mite burning affinity ${a}`);
  // Reactions gate on intensity: below the minimum they are zero.
  const shatter = db.effects.shatter;
  assert.equal(affinity(db, shatter, shatter.anchor, 1.0), 0);
  assert.ok(close(affinity(db, shatter, shatter.anchor, 1.8), 1));
});

test('reaction-kind effects never land on a card', () => {
  for (const sp of db.speciesList) {
    const card = decode(db, sp);
    for (const id of [...card.hitStatuses, card.eatEffect].filter(Boolean)) {
      assert.notEqual(db.effects[id].kind, 'reaction');
      assert.notEqual(db.effects[id].kind, 'payoff');
    }
  }
});

test('type cycle: Light > Null > Soul > Matter > Light, blended for mixed compositions', () => {
  const pure = { N: [1, 0, 0, 0], L: [0, 1, 0, 0], M: [0, 0, 1, 0], S: [0, 0, 0, 1] };
  for (const [a, d] of [['L', 'N'], ['N', 'S'], ['S', 'M'], ['M', 'L']]) {
    assert.equal(typeMultiplier(db, pure[a], pure[d]), 1.75, `${a} beats ${d}`);
    assert.equal(typeMultiplier(db, pure[d], pure[a]), 0.5, `${d} loses to ${a} (clamped)`);
  }
  assert.equal(typeMultiplier(db, pure.L, pure.S), 1);
  assert.equal(typeMultiplier(db, pure.L, pure.L), 1);
  // Half Light, half Matter attacking pure Null: half of Light's edge.
  assert.ok(close(typeMultiplier(db, [0, 0.5, 0.5, 0], pure.N), 1 + 0.75 * 0.5));
});

test('clampComposition pins violated shares and keeps the total at 1', () => {
  const c = clampComposition([0.5, 0.1, 0.2, 0.2], [0, 0.4, 0, 0], [1, 1, 1, 1]);
  assert.ok(close(c[1], 0.4));
  assert.ok(close(sum(c), 1));
  assert.ok(close(c[0] / c[2], 0.5 / 0.2, 1e-9), 'other shares keep their proportions');
});

test('innate constraints are never violated, whatever the offset (5,000 seeded draws)', () => {
  const rng = createRng(20261221);
  for (let n = 0; n < 5000; n++) {
    const sp = rng.pick(db.speciesList);
    const variant = baseVariant(sp);
    variant.offset = [0, 1, 2, 3].map(() => rng.range(-2.5, 2.5));
    const { composition: c, intensity, vector } = effectiveVector(db, sp, variant);
    const { min, max } = constraintsFor(db, sp);
    assert.ok(close(sum(c), 1, 1e-9), 'shares add up to 1');
    assert.ok(intensity > 0);
    for (let i = 0; i < 4; i++) {
      assert.ok(c[i] >= min[i] - 1e-9, `${sp.name} floor ${i}: ${c[i]} < ${min[i]}`);
      assert.ok(c[i] <= max[i] + 1e-9, `${sp.name} ceiling ${i}`);
      assert.ok(c[i] >= 0 && vector[i] >= 0);
    }
    const card = decode(db, sp, variant);
    assert.ok(Number.isFinite(card.stats.health) && card.stats.health > 0);
    assert.deepEqual(card.innateTraits, sp.traits, 'innate traits never change');
    assert.equal(card.body.swarmSize, sp.body.swarmSize, 'body plan never changes');
  }
});

test('a Spark Moth pushed hard toward Matter still keeps Light at 0.40 or more', () => {
  const sp = db.species.sparkMoth;
  const variant = baseVariant(sp);
  variant.offset = [0, -0.6, 3, 0];
  const { composition: c } = effectiveVector(db, sp, variant);
  assert.ok(close(c[FUND_INDEX.L], 0.40, 1e-9));
  assert.ok(close(sum(c), 1));
});

test('changing the vector changes the card', () => {
  const sp = db.species.emberMite;
  const base = decode(db, sp);
  const v = baseVariant(sp);
  v.offset = [0.6, 0, 0, 0.5];
  const shifted = decode(db, sp, v);
  assert.notEqual(shifted.hitStatus, base.hitStatus);
  assert.notEqual(shifted.stats.speed, base.stats.speed);
  assert.deepEqual(composition(shifted.vector).map((x) => +x.toFixed(6)), shifted.composition.map((x) => +x.toFixed(6)));
});
