// The drone: a short flight that shows what lies ahead, tags that stay for the trip, and markers
// only for what the player has seen.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { inSight } from '../src/core/trip/drone.js';
import { everyNest, loadDb } from './helpers.js';

const db = everyNest(loadDb()), T = db.trip, R = T.drone, STEP = 1 / 60;
const out = ({ setup = () => {}, calm = true } = {}) => {
  const camp = C.createCamp(db); setup(camp);
  const sim = createSim(db, { seed: 4, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field;
  if (calm) { F.foes = F.foes.filter((f) => f.kind === 'nest'); for (const f of F.foes) f.broodCd = 1e9; mode.raidIn = 1e9; }
  return { camp, sim, mode, F, D: mode.drone, p: sim.player, run: (s, input = {}) => { for (let t = 0; t < s - 1e-9; t += STEP) sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch, ...input }); } };
};
/** Holds the drone at a place and looks at a point. */
const hover = (w, from, to) => { const v = to.map((a, i) => a - from[i]); Object.assign(w.D, { pos: from.slice(), vel: [0, 0, 0], yaw: Math.atan2(v[0], v[2]), pitch: Math.atan2(v[1], Math.hypot(v[0], v[2])) }); };
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

test('the drone flies where it looks while the player stands still, and does nothing else', () => {
  const w = out(), was = w.p.pos.slice(); assert.ok(w.mode.act.launch()); assert.ok(w.D.flying); assert.equal(w.mode.act.launch(), false, 'one at a time');
  w.run(2, { yaw: 0.4, pitch: 0, forward: 1 });
  assert.ok(flat(w.D.pos, was) > R.speed, 'it gets somewhere'); assert.ok(Math.abs(Math.atan2(w.D.pos[0] - was[0], w.D.pos[2] - was[2]) - 0.4) < 0.05);
  assert.ok(flat(w.p.pos, was) < 0.01); assert.equal(w.p.yaw, T.place.yaw, 'the player goes on looking the same way');
  const bag = w.mode.bag.items.length; assert.equal(w.mode.act.attack(), false); assert.equal(w.mode.act.command('attack'), false); assert.equal(w.mode.act.toss(0), false); assert.equal(w.mode.bag.items.length, bag);
  const y = w.D.pos[1]; w.run(0.5, { jump: true }); assert.ok(w.D.pos[1] > y + 1); assert.equal(w.p.pos[1], 0, 'the player does not jump');
});

test('it comes back when it is empty, and then has to charge', () => {
  const w = out(); w.mode.act.launch(); w.run(R.seconds - 0.1); assert.ok(w.D.flying); w.run(0.2); assert.ok(!w.D.flying);
  assert.ok(Math.abs(w.D.wait - R.charge) < 0.3); assert.equal(w.mode.act.launch(), false); w.run(R.charge - 1); assert.equal(w.mode.act.launch(), false); w.run(1.2); assert.ok(w.mode.act.launch());
});

test('called back early it charges faster, but never at once', () => {
  const w = out(); w.mode.act.launch(); w.run(0.1); assert.ok(w.mode.act.recall()); assert.ok(Math.abs(w.D.wait - R.charge * R.least) < 0.1);
  w.D.wait = 0; w.mode.act.launch(); w.run(R.seconds / 2); w.mode.act.recall(); assert.ok(Math.abs(w.D.wait - R.charge / 2) < 0.5);
});

test('it cannot leave its reach, and the picture goes first', () => {
  const w = out(); w.p.pos = [0, 0, 0]; w.mode.act.launch(); assert.equal(w.D.signal(), 1); w.D.left = 1e9; w.mode.wilds.step = () => {};
  let last = 1; w.run(1, { yaw: 0, pitch: 0, forward: 1 }); assert.equal(w.D.signal(), 1);
  for (let i = 0; i < 14 * R.range / R.speed; i++) { w.run(0.1, { yaw: 0, pitch: 0, forward: 1 }); assert.ok(w.D.signal() <= last + 1e-9); last = w.D.signal(); }
  assert.ok(Math.abs(flat(w.D.pos, w.p.pos) - R.range) < 0.01); assert.ok(last < 0.01);
  w.run(2, { yaw: 0, pitch: R.lowest, forward: 1 }); assert.ok(w.D.pos[1] >= R.height[0]); w.run(3, { yaw: 0, jump: true }); assert.ok(w.D.pos[1] + w.sim.ground.heightAt(w.D.pos[0], w.D.pos[2]) <= R.height[1] + w.sim.ground.heightAt(0, 0) + 0.01);
  const x = w.D.pos[0]; w.run(4, { yaw: Math.PI / 2, pitch: 0, forward: 1 }); assert.ok(w.D.pos[0] > x + 30, 'the land goes on');
});

test('a blow ends the flight, and so does a fall', () => {
  const w = out(); w.mode.act.launch(); w.run(1); w.sim.hurtPlayer(5); w.run(STEP); assert.ok(!w.D.flying); assert.ok(w.D.wait > 0);
  assert.ok(w.sim.drainEvents().some((e) => e.what === 'droneBack' && e.why === 'hit'));
  w.D.wait = 0; w.mode.act.launch(); w.sim.hurtPlayer(1e6); w.run(STEP); assert.equal(w.mode.state, 'fell'); assert.ok(!w.D.flying);
});

test('find a nest by drone, tag it, and it stays known for the walk', () => {
  const w = out({ setup: (c) => { c.trips = 3; } }), s = w.mode.sites.find((q) => q.id === 'marsh'); assert.ok(w.mode.sites.every((q) => !q.known), 'nothing is known at the start');
  w.p.pos = [14.5, 0, -14]; w.p.yaw = Math.PI; w.mode.act.launch(); w.run(0.1); const at = [s.nest.pos[0], 1.5, s.nest.pos[2]];
  hover(w, [at[0] - 12, 6, at[2] - 12], at); assert.equal(w.D.look().of, s); assert.ok(!s.known, 'seeing it from the air is not enough');
  assert.equal(w.mode.act.tag().of, s); assert.ok(s.known); assert.equal(w.mode.act.tag(), null, 'only once');
  const e = w.sim.drainEvents().find((q) => q.what === 'tagged'); assert.equal(e.kind, 'nest'); assert.equal(e.species, s.captive.speciesId);
  w.mode.act.recall(); w.run(5); assert.ok(s.known); assert.equal(w.mode.sites.filter((q) => q.known).length, 1);
});

test('finds, big foes and the woken ring can be tagged. Small foes cannot, nor what is far away or behind a rock', () => {
  const w = out({ setup: (c) => { c.trips = 1; c.hearth = 3; } }), { F, D } = w; F.finds.length = 0; F.foes.length = 0; w.p.pos = [0, 0, -10]; w.p.yaw = Math.PI; w.mode.act.launch();
  const brute = F.addFoe('brute', [0, 0, 0]), at = (o) => [o.pos[0], o.size * 0.5, o.pos[2]];
  hover(w, [0, 5, -10], at(brute)); assert.equal(D.tag().of, brute); assert.ok(brute.tagged);
  const shard = F.addFoe('shard', [8, 0, 0]); hover(w, [8, 3, -6], at(shard)); assert.equal(D.look(), null);
  F.finds.push({ id: 'ash', n: 2, pos: [-8, 0, 0], taken: false, seed: 1 }); hover(w, [-8, 3, -6], [-8, 0.4, 0]); assert.equal(D.tag().what, 'find'); assert.ok(F.finds[0].tagged);
  const ring = [T.ring.at[0], 1, T.ring.at[1]]; hover(w, [ring[0], 6, ring[2] - 12], ring); assert.ok(!D.ringKnown); assert.equal(D.tag().what, 'ring'); assert.ok(D.ringKnown);
  hover(w, [0, 5, -R.sees - 3], at(brute)); assert.equal(D.look(), null, 'too far');
  assert.ok(!inSight([{ at: [0, 5], r: 1, top: 3 }], [0, 1, 0], [0, 1, 10])); assert.ok(inSight([{ at: [0, 5], r: 1, top: 3 }], [0, 6, 0], [0, 4, 10]), 'over it');
});

test('a ring that still sleeps is nothing to tag', () => {
  const w = out({ setup: (c) => { c.trips = 1; } }), ring = [T.ring.at[0], 1, T.ring.at[1]]; w.F.finds.length = 0; w.mode.act.launch(); hover(w, [ring[0], 6, ring[2] - 12], ring); assert.equal(w.D.look(), null);
});

test('on foot, what comes into view is known, and what is behind is not', () => {
  const w = out({ setup: (c) => { c.trips = 1; } }), s = w.mode.sites.find((q) => q.id === 'sunlitClearing'), [x, , z] = s.nest.pos;
  w.p.pos = [x, 0, z - 20]; w.p.yaw = Math.PI; w.run(0.1); assert.ok(!s.known); w.p.yaw = 0; w.run(0.1); assert.ok(s.known);
  const m = w.mode.sites.find((q) => q.id === 'tallGrass'); w.p.pos = [m.nest.pos[0], 0, m.nest.pos[2] - R.onFoot.near + 1]; w.p.yaw = Math.PI; w.run(0.1); assert.ok(m.known, 'close by, it cannot be missed');
});

test('the very first trip knows the way to one nest', () => {
  assert.deepEqual(out().mode.sites.filter((s) => s.known).map((s) => s.id), R.first);
});
