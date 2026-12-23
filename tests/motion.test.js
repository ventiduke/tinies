import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim, FIXED_DT } from '../src/core/sim.js';
import { createMotion, follow, strike, gait, blink } from '../src/game/creatures/motion.js';

test('an attack leans back, is furthest forward when it lands, and settles', () => {
  const none = { untilHit: null, sinceHit: 99 };
  assert.equal(strike(none), 0);
  assert.ok(strike({ ...none, untilHit: 0.1 }) < -0.9, 'leans back first');
  assert.equal(strike({ ...none, sinceHit: 0 }), 1);
  assert.ok(Math.abs(strike({ ...none, sinceHit: 0.419 })) < 0.01);
  let last = 1;
  for (let s = 0; s < 0.42; s += 0.02) { const k = strike({ ...none, sinceHit: s }); assert.ok(k <= last + 1e-9); last = k; }
});

test('a foot stays down for half of each step and moves back at a steady speed', () => {
  const at = (k) => gait(k * Math.PI);
  assert.deepEqual([at(0).reach, at(0.5).reach, at(0.5).lift], [1, 0, 0]);
  for (let k = 0; k < 0.9; k += 0.1) assert.ok(Math.abs(at(k).reach - at(k + 0.1).reach - 0.2) < 1e-9);
  assert.ok(at(1.5).lift > 0.99);
  assert.ok(Math.abs(at(1.999).reach - at(2).reach) < 0.01, 'no jump between steps');
});

test('eyes are open nearly all the time', () => {
  let shut = 0;
  for (let t = 0; t < 37; t += 0.01) if (blink(t) < 0.5) shut += 0.01;
  assert.ok(shut > 0.4 && shut < 1.5, `${shut} s of 37`);
});

test('movement is read from the game and changes nothing in it', () => {
  const run = (watch) => {
    const db = loadDb(), sim = createSim(db, { seed: 5 });
    const a = sim.spawn('slickBeetle', { faction: 'player', pos: [2, 0, 2] });
    sim.spawn('bristleback', { pos: [4.5, 0, 2] });
    const m = createMotion(), seen = { lean: 0, hit: 0 };
    for (let i = 0; i < 400; i++) {
      sim.step(FIXED_DT, { yaw: 0, pitch: 0 });
      if (watch) { follow(m, a, sim, FIXED_DT); const k = strike(m); seen.lean = Math.min(seen.lean, k); seen.hit = Math.max(seen.hit, k); }
    }
    return { state: JSON.stringify(sim.agents.map((x) => [x.pos, x.vel, x.rt.hp])), m, seen };
  };
  const plain = run(false), watched = run(true);
  assert.equal(watched.state, plain.state);
  assert.ok(watched.m.walked > 0.2, 'it walked to its target');
  assert.ok(watched.seen.lean < -0.9 && watched.seen.hit > 0.9, 'it wound up and struck');
});
