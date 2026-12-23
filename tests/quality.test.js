import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuality, STEPS } from '../src/game/quality.js';

/** Runs `n` frames whose length depends on the current step. */
const run = (lengthAt, n = 2000) => { const seen = []; const q = createQuality((s) => seen.push(STEPS.indexOf(s))); for (let i = 0; i < n; i++) q.frame(lengthAt(q.level)); return { seen, level: q.level }; };

test('a computer that keeps up stays at full quality', () => {
  assert.deepEqual(run(() => 1 / 60).seen, []);
});
test('a slow computer goes down only as far as it needs to', () => {
  assert.deepEqual(run((level) => (level >= 2 ? 1 / 60 : 1 / 30)), { seen: [1, 2], level: 2 });
});
test('when simpler drawing does not help, full quality comes back for good', () => {
  assert.deepEqual(run(() => 1 / 30), { seen: [1, 2, 3, 0], level: 0 });
});
test('long gaps, such as a hidden tab, are ignored', () => {
  assert.deepEqual(run(() => 2).seen, []);
});
