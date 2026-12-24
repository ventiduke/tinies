// The free camera swings behind the player without changing where they walk, and what is drawn
// between two steps leaves the state alone.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFollow } from '../src/game/follow.js';
import { createBetween } from '../src/game/between.js';
import { loadDb } from './helpers.js';

const rule = loadDb().trip.eye.follow, DT = 1 / 60, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Walks with keys held. Returns the camera's yaw and every heading in the world on the way. */
const walk = (W, keys, seconds, more = {}) => { const [forward, strafe] = keys, seen = []; for (let t = 0; t < seconds; t += DT) { const w = W.follow.step(DT, { forward, strafe }, more); W.yaw += w.turn; W.most = Math.max(W.most || 0, Math.abs(w.turn) / DT); seen.push(W.yaw + Math.atan2(-w.strafe, w.forward)); } W.head = seen.at(-1); return seen; };
const same = (a, b, by = 0.02) => Math.abs(turn(a - b)) < by;

test('running to a side: the camera drifts along from the start, and the run bends with it', () => {
  for (const s of [1, -1]) {
    const W = { follow: createFollow(rule), yaw: 0 }; walk(W, [0, s], 0.4); assert.ok(W.yaw * -s > 0.05, 'at once');
    walk(W, [0, s], 3); assert.ok(W.most <= rule.drift.most + 1e-6, 'never fast'); assert.ok(same(W.head, W.yaw - s * Math.PI / 2, 0.05), 'to the side is to the side on the screen');
  }
  const slow = { follow: createFollow(rule), yaw: 0 }, wide = { follow: createFollow(rule), yaw: 0 }; walk(slow, [1, 1], 2); walk(wide, [0, 1], 2); assert.ok(Math.abs(slow.yaw) < Math.abs(wide.yaw), 'the less to the side, the less it turns');
});

test('running towards the camera: it waits, then swings behind, and the run stays straight', () => {
  for (const keys of [[-1, 0], [-1, 0.3], [-1, -0.3]]) {
    const W = { follow: createFollow(rule), yaw: 0.7 }, dir = 0.7 + Math.atan2(-keys[1], keys[0]);
    walk(W, keys, rule.behind.wait - 0.1); assert.ok(same(W.yaw, 0.7), 'it waits');
    const seen = walk(W, keys, 5); assert.ok(seen.every((h) => same(h, dir, 0.03)), `straight on with ${keys}`); assert.ok(same(W.yaw, dir, 0.03), `behind the player with ${keys}`);
  }
  const W = { follow: createFollow(rule), yaw: 0 }; walk(W, [-1, 0], 7); walk(W, [1, 0], 0.1); assert.ok(same(W.head, W.yaw), 'W is ahead');
  walk(W, [0, 0], 0.1); walk(W, [-1, 0], 0.1); assert.ok(same(W.head, W.yaw + Math.PI), 'pressed anew, S is towards the camera');
});

test('looking around and aiming come first', () => {
  for (const more of [{ looked: true }, { busy: true }]) for (const keys of [[-1, 0], [0, 1]]) { const W = { follow: createFollow(rule), yaw: 0 }; walk(W, keys, 8, more); assert.equal(W.yaw, 0); }
  const W = { follow: createFollow(rule), yaw: 0 }; walk(W, [-1, 0], rule.behind.wait + 0.8); assert.ok(W.yaw !== 0); const at = W.yaw, head = W.head;
  walk(W, [-1, 0], 1, { looked: true }); assert.equal(W.yaw, at, 'a look stops it'); assert.ok(same(W.head, head, 0.05), 'without a jump in the walk');
  const S = { follow: createFollow(rule), yaw: 0 }; walk(S, [1, 0], 8); assert.equal(S.yaw, 0); walk(S, [0, 0], 8); assert.equal(S.yaw, 0, 'standing still it stays');
});

test('hills tilt it a little, and whoever is faced stays in the middle', () => {
  const F = createFollow(rule); let pitch = -0.3; for (let t = 0; t < 9; t += DT) pitch += F.step(DT, { forward: 1 }, { slope: 0.5, pitch, level: -0.3 }).tilt; assert.ok(pitch > -0.2 && pitch < 0, 'up the hill it looks up');
  const G = createFollow(rule); let yaw = 0; for (let t = 0; t < 3; t += DT) yaw += G.step(DT, { strafe: 1 }, { target: { yaw: turn(1.2 - yaw), pitch: 0 } }).turn; assert.ok(same(yaw, 1.2, 0.03));
});

test('drawing between two steps gives everything back', () => {
  const a = { pos: [0, 0, 0] }, b = { pos: [5, 0, 0] }, sim = { player: { pos: [0, 0, 0], face: 3.1 }, agents: [a, b], projectiles: [] }, B = createBetween(sim);
  B.mark(); a.pos[0] = 0.2; b.pos = [40, 0, 0]; sim.player.face = -3.1; sim.player.pos = [0, 0, 0.1];
  B.shift(0.5); assert.ok(Math.abs(a.pos[0] - 0.1) < 1e-9); assert.equal(b.pos[0], 40, 'put somewhere else: no sliding'); assert.ok(Math.abs(Math.abs(sim.player.face) - Math.PI) < 0.01, 'the short way round');
  B.back(); assert.deepEqual([a.pos[0], sim.player.pos[2], sim.player.face], [0.2, 0.1, -3.1]);
});
