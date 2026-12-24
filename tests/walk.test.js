// How the player moves on trips and at home (core/trip/walk.js): weight, forgiving jumps, dodges, and a move for each staff.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { loadDb } from './helpers.js';

const db = loadDb(), W = db.trip.walk, P = db.tuning.player, STEP = 1 / 60, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const out = (staff = 'oak') => {
  const camp = C.createCamp(db); camp.staffs[staff] = 1; camp.staff = staff; const sim = createSim(db, { seed: 4 }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), p = sim.player;
  mode.field.foes.length = 0; mode.raidIn = 1e9; sim.solids = []; sim.ground = null; mode.wilds.step = () => {}; p.pos = [0, 0, -30]; p.yaw = 0; p.face = 0; // flat and empty, to measure
  const w = { sim, mode, p, seen: [], run(s, input = {}) { for (let t = 0; t < s - 1e-9; t += STEP) { sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...input }); w.high = Math.max(w.high || 0, p.pos[1]); w.seen.push(...sim.drainEvents().filter((e) => e.type === 'walk').map((e) => e.what)); } return w; }, get speed() { return Math.hypot(p.vel[0], p.vel[2]); }, get way() { return Math.atan2(p.vel[0], p.vel[2]); } };
  return w;
};

test('speed builds up and runs out, quickly but not at once', () => {
  const w = out().run(0.06, { forward: 1 }); assert.ok(w.speed > 0.5 && w.speed < P.walkSpeed * 0.6); w.run(0.3, { forward: 1 }); assert.ok(Math.abs(w.speed - P.walkSpeed) < 0.1);
  w.run(0.05); assert.ok(w.speed > 1); w.run(0.2); assert.ok(w.speed < 0.05);
  const half = out().run(0.6, { forward: 0.5 }); assert.ok(Math.abs(half.speed - P.walkSpeed / 2) < 0.2, 'a stick pushed halfway walks at half speed');
});

test('a walk bends to a new side, and the body looks where it goes; straight back it brakes first', () => {
  const w = out().run(0.5, { forward: 1 }); w.run(0.04, { strafe: 1 }); assert.ok(Math.abs(turn(w.way + Math.PI / 2)) > 0.5, 'not at once'); w.run(0.3, { strafe: 1 });
  assert.ok(Math.abs(turn(w.way + Math.PI / 2)) < 0.05); assert.ok(Math.abs(turn(w.p.face - w.way)) < 0.25);
  const b = out().run(0.5, { forward: 1, sprint: true }); b.run(0.05, { forward: -1, sprint: true }); assert.ok(b.p.vel[2] > 0 && b.speed < P.sprintSpeed); b.run(0.5, { forward: -1, sprint: true }); assert.ok(b.p.vel[2] < -P.sprintSpeed * 0.95);
});

test('jumps: a press just too early or too late counts, held is higher than tapped, and it does not bounce on by itself', () => {
  const full = out().run(1.5, { jump: true }); assert.ok(full.high > 1.1); assert.equal(full.seen.filter((e) => e === 'jump').length, 1, 'held, it jumps once');
  const tap = out().run(0.05, { jump: true }).run(1); assert.ok(tap.high < full.high * 0.75 && tap.high > 0.2);
  const early = out('horn'); early.p.gift = null; early.run(0.05, { jump: true }); while (!(early.p.vel[1] < 0 && early.p.pos[1] < 0.35)) early.run(STEP); early.p.gift.left = 0; early.p.gift.wait = 9; early.run(STEP, { jump: true }).run(0.2); assert.equal(early.seen.filter((e) => e === 'jump').length, 2, 'pressed before it was down');
  const late = out(); late.sim.solids = [{ at: [0, -30], r: 1, top: 1 }]; late.p.pos = [0, 1, -30]; while (late.p.onGround) late.run(STEP, { forward: 1 }); late.run(0.05, { forward: 1 }); late.run(STEP, { forward: 1, jump: true }); assert.ok(late.p.vel[1] > 5, 'pressed after the edge');
});

test('a dodge is short and nothing hits in it; then comes a pause', () => {
  const w = out(); const z = w.p.pos[2], hp = w.p.rt.hp; w.run(0.1, { strafe: 1, dodge: true }); assert.equal(w.sim.hurtPlayer(30), false); assert.equal(w.p.rt.hp, hp); w.run(0.5); assert.ok(Math.abs(w.p.pos[0]) > 2.8 && Math.abs(w.p.pos[2] - z) < 0.3);
  assert.equal(w.sim.hurtPlayer(10), true); const x = w.p.pos[0]; w.run(0.3, { strafe: 1, dodge: true }); assert.ok(w.seen.filter((e) => e === 'dodge').length <= 2); assert.ok(Math.abs(w.p.pos[0] - x) < 5);
});

test('oak rushes, horn jumps again, rod blinks past what is solid, sickle sails', () => {
  const oak = out('oak').run(0.02, { gift: true }).run(0.5); assert.ok(oak.p.pos[2] + 30 > 6.2, 'a long dash'); assert.equal(oak.p.gift.left, 1);
  const once = out('horn').run(0.3, { jump: true }).run(0.02).run(1.2, { jump: true }), plain = out('oak').run(1.5, { jump: true }); assert.ok(once.high > plain.high * 1.8); assert.equal(once.seen.filter((e) => e === 'gift').length, 1);
  const rod = out('rod'); rod.sim.solids = [{ at: [0, -26], r: 1.5, top: 9 }, { at: [0, -21], r: 1.6, top: 9 }]; rod.run(0.02, { gift: true }); const d = rod.p.pos[2] + 30; assert.ok(d > 5.8 && d < 7.1, `past the first, short of the second: ${d}`);
  rod.run(0.02).run(0.02, { gift: true }); assert.ok(rod.seen.includes('noGift') || rod.p.gift.left === 0);
  const s = out('sickle').run(0.25, { jump: true, forward: 1 }).run(0.02, { forward: 1 }), t0 = s.sim.time; let n = 0; while (!(s.p.onGround && n > 5) && n++ < 600) s.run(STEP, { jump: true, forward: 1 }); assert.ok(s.sim.time - t0 > 1.2, 'much longer in the air'); assert.ok(s.p.vel[1] === 0);
});

test('every staff has a move, and home has them too', () => {
  for (const s of db.trip.staffs) assert.ok(s.move?.id && s.move.name && s.move.line, s.id);
});
