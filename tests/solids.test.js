import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createHome } from '../src/core/home.js';
import { enterYard, yardSolids } from '../src/core/yard.js';
import { startRun } from '../src/core/wild.js';
import { wayOut, inside } from '../src/core/solids.js';

const STEP = 1 / 60;
const wild = (seed = 5, time = 'day') => { const db = loadDb(), sim = createSim(db, { seed }); startRun(sim, { time }); return { db, sim }; };
const alone = () => { const w = wild(); w.sim.agents.length = 0; w.sim.wild.nodes.length = 0; w.db.world.spawns.length = 0; return w; };
const depth = (s, pos) => wayOut(s, pos[0], pos[2]).gap;

test('the way out of a round and of a turned square solid', () => {
  assert.deepEqual(wayOut({ at: [1, 0], r: 1 }, 3, 0), { nx: 1, nz: 0, gap: 1 });
  const box = { at: [0, 0], half: [2, 0.5], turn: Math.PI / 2 }; // turned: long along z
  assert.ok(Math.abs(wayOut(box, 0, 3).gap - 1) < 1e-9);
  assert.ok(Math.abs(wayOut(box, 1.5, 0).gap - 1) < 1e-9);
  const w = wayOut(box, 0.4, 0);
  assert.ok(w.gap < 0 && w.nx > 0.99, 'inside, the nearest side is the way out');
});

test('nobody walks through a rock or a trunk, from any side', () => {
  const { sim } = alone();
  for (const s of sim.solids.filter((x) => x.top > 1.3)) for (let i = 0; i < 6; i++) {
    const a = i * 1.047, p = sim.player;
    p.pos = [s.at[0] + Math.sin(a) * (s.r + 3), 0, s.at[1] + Math.cos(a) * (s.r + 3)]; p.vel = [0, 0, 0];
    for (let t = 0; t < 1.2; t += STEP) {
      sim.step(STEP, { forward: 1, sprint: true, yaw: Math.atan2(s.at[0] - p.pos[0], s.at[1] - p.pos[2]) });
      assert.ok(depth(s, p.pos) > -0.05, `${s.kind} ${s.id} let the player in`);
    }
  }
});

test('low things can be jumped on and walked off again', () => {
  const { sim } = alone(), p = sim.player, s = sim.solids.find((x) => x.kind === 'boulder' && x.top < 0.6 && x.r > 0.45);
  p.pos = [s.at[0], 1.2, s.at[1]]; p.vel = [0, 0, 0]; p.onGround = false;
  sim.run(0.6);
  assert.equal(p.pos[1], s.top); assert.ok(p.onGround, 'standing on it');
  sim.run(1, { forward: 1, yaw: 0 });
  assert.equal(p.pos[1], 0);
});

test('creatures go around what is in the way', () => {
  const { sim } = alone(), s = sim.solids.find((x) => x.kind === 'trunk' && x.top > 1.5);
  sim.player.pos = [s.at[0], 0, s.at[1] - 5];
  const a = sim.spawn('emberMite', { faction: 'player', pos: [s.at[0], 0, s.at[1] + 5] });
  a.out = 0; a.homing = true; a.homeTime = 0; // tired: it runs straight for the sack
  let deepest = Infinity;
  for (let t = 0; t < 3 && sim.agents.includes(a); t += STEP) { sim.step(STEP); deepest = Math.min(deepest, depth(s, a.pos)); }
  assert.ok(!sim.agents.includes(a), 'it got home');
  assert.ok(deepest > 0, 'and not through the trunk');
});

test('a throw at a rock drops in front of it, where the ring says', () => {
  const { sim } = alone(), s = sim.solids.filter((x) => x.kind === 'boulder').sort((a, b) => b.top - a.top)[0], p = sim.player;
  p.pos = [s.at[0], 0, s.at[1] - s.r - 4]; p.yaw = 0; p.pitch = 0;
  const ring = sim.throwLanding(1), a = sim.throwCreature('emberMite', 1);
  for (let t = 0; t < 3 && a.state === 'thrown'; t += STEP) sim.step(STEP);
  assert.equal(a.state, 'active');
  assert.ok(depth(s, a.pos) > 0 && a.pos[2] < s.at[1], 'on the near side');
  assert.ok(Math.hypot(a.pos[0] - ring[0], a.pos[2] - ring[2]) < 0.8, 'at the ring');
});

test('a Bristleback that charges into a rock is dazed; on open ground it is not', () => {
  const run = (rock) => {
    const { sim } = alone(), p = sim.player;
    sim.solids = rock ? [{ at: [0, 4], r: 1, top: 2 }] : [];
    p.pos = [0, 0, 6.5];
    const b = sim.spawn('bristleback', { faction: 'wild', pos: [0, 0, 0] });
    b.moveCd = 0;
    const events = []; sim.listeners.push((e) => events.push(e));
    for (let t = 0; t < 4 && !events.some((e) => e.type === 'move' && e.phase === 'go'); t += STEP) sim.step(STEP);
    assert.ok(events.some((e) => e.type === 'move' && e.phase === 'go'), 'it charged');
    sim.run(0.8);
    return events.some((e) => e.type === 'crash' && e.dazed);
  };
  assert.equal(run(true), true);
  assert.equal(run(false), false);
});

test('nothing in the wild starts inside a solid, and the way in is open', () => {
  for (const time of ['day', 'night']) for (let seed = 1; seed < 12; seed++) {
    const { sim, db } = wild(seed, time);
    for (const n of sim.wild.nodes) assert.equal(inside(sim.solids, n.pos), null, `${n.materialId} in a rock`);
    for (const a of sim.agents) assert.equal(inside(sim.solids, a.pos), null, `${a.card.name} in a rock`);
    assert.equal(inside(sim.solids, db.world.start, 1), null);
  }
});

test('home: the start, every station and every plot can be reached', () => {
  const db = loadDb(), home = createHome(db), sim = createSim(db, { seed: 3, variants: home.variants });
  enterYard(db, home, sim);
  assert.equal(yardSolids(db, home).filter((s) => s.bed).length, home.plots.length, 'only beds the player has');
  assert.equal(inside(sim.solids, sim.player.pos, 0.6), null);
  for (const s of db.home.yard.solids) assert.ok(s.top > 0 && (s.r > 0 || s.half.length === 2), s.what);
  startRun(sim); assert.ok(sim.solids.every((s) => !s.bed && !s.what), 'the wild has its own');
});
