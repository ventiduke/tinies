import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { loadDb, ROOT } from './helpers.js';
import { createRng } from '../src/core/rng.js';

test('roster: nine player species and three enemies exist as data', () => {
  const db = loadDb();
  assert.equal(db.playerSpecies.length, 9);
  assert.equal(db.enemySpecies.length, 3);
  for (const id of ['emberMite', 'sparkMoth', 'puddleSlug', 'slickBeetle', 'frostSnail', 'glowworm',
    'gnasherGrub', 'pebbleback', 'gloomwisp', 'bristleback', 'puddler', 'nibblerSwarm']) {
    assert.ok(db.species[id], id);
  }
});

test('catalog: effects of every kind, thirteen innate traits, materials and tuning', () => {
  const db = loadDb();
  const count = (k) => db.effectList.filter((e) => e.kind === k).length;
  assert.equal(count('status'), 8);
  assert.equal(count('control'), 2);
  assert.equal(count('self'), 5);
  assert.equal(count('payoff'), 2);
  assert.equal(count('reaction'), 5);
  assert.equal(db.traitList.length, 13);
  assert.ok(db.materialList.length >= 6);
  assert.equal(db.tuning.decoder.affinityThreshold, 0.35);
});

test('rng: same seed gives the same sequence, different seeds differ', () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const seqA = Array.from({ length: 20 }, () => a.next());
  const seqB = Array.from({ length: 20 }, () => b.next());
  const seqC = Array.from({ length: 20 }, () => c.next());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  assert.ok(seqA.every((x) => x >= 0 && x < 1));
});

test('rng: roughly uniform, and state can be saved and restored', () => {
  const r = createRng(7);
  let total = 0;
  for (let i = 0; i < 20000; i++) total += r.next();
  assert.ok(Math.abs(total / 20000 - 0.5) < 0.01);
  const s = r.getState();
  const x = r.next();
  r.setState(s);
  assert.equal(r.next(), x);
});

test('sim core has no engine, DOM or renderer references', () => {
  const dir = `${ROOT}src/core/`;
  for (const f of readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const src = readFileSync(dir + f, 'utf8');
    assert.ok(!/\b(document|window|navigator|requestAnimationFrame)\b|from ['"].*(three|\/game\/|\/ui\/)/.test(src),
      `${f} must stay engine-free`);
  }
});
