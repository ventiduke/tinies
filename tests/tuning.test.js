import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { tuningLeaves, loadSavedTuning } from '../src/ui/debug.js';

const fakeStorage = (data = {}) => ({ getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; }, data });

test('every tuning value is reachable by the editor, nested ones included', () => {
  const db = loadDb();
  const leaves = tuningLeaves(db.tuning);
  // Count every number and string in the raw data the slow way and compare.
  let count = 0;
  JSON.stringify(db.tuning, (key, value) => { if (typeof value === 'number' || typeof value === 'string') count++; return value; });
  assert.equal(leaves.length, count);
  assert.ok(count > 150, `${count} values`);
  const keys = new Set(leaves.map((l) => l.path.join('.')));
  assert.equal(keys.size, leaves.length, 'no two values share a path');
  for (const k of ['decoder.affinityThreshold', 'combat.typeStrength', 'energy.ratePerSecond', 'sack.agitationSeconds',
    'evolution.sizes.0.chance', 'evolution.sizes.2.max', 'evolution.prefixes.S', 'journal.understoodPairings']) assert.ok(keys.has(k), k);
});

test('saved tuning changes are applied at start, and stale ones are dropped', () => {
  const db = loadDb();
  const shipped = db.tuning.energy.ratePerSecond;
  const storage = fakeStorage({ 'tinies.tuning.v1': JSON.stringify({
    'energy.ratePerSecond': shipped + 3, 'evolution.sizes.0.chance': 0.5, 'evolution.prefixes.S': 'Feral',
    'no.such.value': 9, 'sack.handSize': 'three', 'combat.typeStrength': db.tuning.combat.typeStrength,
  }) });
  assert.equal(loadSavedTuning(db, storage), 3);
  assert.equal(db.tuning.energy.ratePerSecond, shipped + 3);
  assert.equal(db.tuning.evolution.sizes[0].chance, 0.5);
  assert.equal(db.tuning.evolution.prefixes.S, 'Feral');
  assert.equal(db.tuning.sack.handSize, 3, 'a value of the wrong kind is ignored');
  assert.equal(db.tuningDefaults.energy.ratePerSecond, shipped, 'the shipped values are kept for reset');
  assert.equal(loadSavedTuning(loadDb(), fakeStorage({ 'tinies.tuning.v1': 'not json' })), 0);
});
