// The test modes: they start, play and end, leading well is worth it, and none touches the save.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import { startMode, endMode, choices } from '../src/core/modes/index.js';
import { playMode } from '../tools/modes.js';
import { loadDb } from './helpers.js';

const db = loadDb(), STEP = 1 / 60;
const start = (id, more) => { const sim = createSim(db, { seed: 4 }), mode = startMode(sim, id, more); return { sim, mode, run: (s, input = {}) => { for (let t = 0; t < s; t += STEP) sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch, ...input }); } }; };

test('every mode starts, runs by itself and leaves nothing behind', () => {
  for (const def of db.modes.list) {
    const { sim, mode, run } = start(def.id);
    run(4);
    assert.ok(['play', 'won', 'lost'].includes(mode.state), def.id);
    assert.ok(mode.goal.all > 0, def.id);
    endMode(sim);
    assert.equal(sim.mode, null); assert.equal(sim.eye, null); assert.equal(sim.agents.length, 0);
  }
});

test('picks are checked: wrong ones become the usual start', () => {
  const { mode } = start('friend', { picks: [['nobody'], ['rod']] });
  assert.deepEqual(mode.picks, [db.modes.mode.friend.picks[0].start, ['rod']]);
  for (const def of db.modes.list) for (const pick of def.picks) for (const id of pick.start) assert.ok(choices(db, pick).includes(id), `${def.id}: ${id}`);
});

test('a mode is the same every time with the same seed', () => {
  const [a, b] = [1, 2].map(() => { const g = playMode('swarm', { seed: 3, limit: 12 }); return [g.sim.player.pos, g.mode.field.units.map((u) => u.pos), g.mode.field.foes.map((f) => f.hp)]; });
  assert.deepEqual(a, b);
});

test('the journal does not change in a mode', () => {
  const journal = createJournal(), before = JSON.stringify(journal), sim = createSim(db, { seed: 1, journal });
  startMode(sim, 'swarm');
  sim.mode.field.addFoe('shard', [2, 0, -42]);
  const wet = sim.spawn('puddleSlug', { faction: 'wild', pos: [1, 0, -43] });
  sim.spawn('sparkMoth', { faction: 'player', pos: [1.5, 0, -43] });
  for (let t = 0; t < 6; t += STEP) sim.stepWorld(STEP);
  assert.ok(wet); assert.equal(JSON.stringify(journal), before);
});

test('playing with creatures the player does not own adds nothing to the save', () => {
  const variants = {}, sim = createSim(db, { seed: 1, variants });
  for (const id of ['card', 'rounds', 'friend']) { startMode(sim, id); for (let t = 0; t < 5; t += STEP) sim.step(STEP, {}); endMode(sim); }
  assert.deepEqual(variants, {});
});

test('a throw lands under the reticle, never too far', () => {
  const { sim, mode } = start('swarm'), p = sim.player;
  p.pitch = -0.3; const near = sim.throwLanding(); p.pitch = -0.2; const far = sim.throwLanding(); p.pitch = 0.4; const most = sim.throwLanding();
  const d = (q) => Math.hypot(q[0] - p.pos[0], q[2] - p.pos[2]);
  assert.ok(d(near) < d(far) && d(far) < d(most) && d(most) <= sim.eye.far + sim.eye.side);
  const at = sim.throwLanding(); mode.act.throw(1);
  for (let t = 0; t < 3 && mode.field.units.some((u) => u.air); t += STEP) mode.field.step(STEP);
  assert.ok(mode.field.units.length > 0);
  assert.ok(mode.field.units.every((u) => Math.hypot(u.pos[0] - at[0], u.pos[2] - at[2]) < 5));
});

test('swarm: the sack makes more, and two finds that fit open a new pocket', () => {
  const { mode, run } = start('swarm'), S = mode.sack, before = S.pockets.map((p) => p.ready);
  run(8);
  assert.ok(S.pockets.some((p, i) => p.ready > before[i]));
  const recipe = mode.def.recipes.find((r) => !S.pockets.some((p) => p.kind === r.kind)), kinds = S.pockets.length, F = mode.field;
  S.bag.push(...recipe.needs.slice(1));
  const find = F.finds.find((f) => f.id === recipe.needs[0]) || F.finds[0]; find.id = recipe.needs[0]; find.taken = false;
  mode.field.finds = [find]; find.pos = [0, 0, -43.5];
  mode.act.gather();
  assert.equal(S.pockets.length, kinds + 1); assert.equal(S.pockets[kinds].kind, recipe.kind); assert.equal(S.bag.length, 0);
});

test('the staff: an order takes hold after the twirl and then has to rest', () => {
  const { mode, run } = start('swarm'), F = mode.field;
  assert.ok(mode.act.command('wind')); assert.equal(F.wind, 0); assert.equal(mode.act.command('gather'), false);
  run(0.6); assert.ok(F.wind > 0); run(0.6); assert.equal(mode.act.command('wind'), false); assert.ok(mode.act.command('spread')); run(0.5); assert.equal(F.order.id, 'spread');
});

test('one friend: food becomes size or numbers', () => {
  const { mode, run } = start('friend'), G = mode.growth;
  assert.equal(mode.act.grow(), false);
  for (let i = 0; i < G.need; i++) mode.field.onMorsel(); assert.ok(G.ready);
  const max = mode.field.units[0].max; mode.act.grow(); assert.ok(mode.field.units[0].max > max);
  while (!G.ready) mode.field.onMorsel(); mode.act.split(); run(0.1); assert.equal(mode.field.units.length, 2);
});

test('one card: held creatures warm up, drawing again starts cold, and only two stay out', () => {
  const { sim, mode, run } = start('card');
  run(3.2); const early = mode.warmth(); run(2); assert.ok(mode.warmth() > early);
  assert.ok(mode.act.redraw()); assert.equal(mode.act.redraw(), false); run(0.6); assert.ok(mode.warmth() < 0.3);
  for (let i = 0; i < 3; i++) { run(2.2); mode.act.throw(1); }
  assert.ok(sim.agents.filter((a) => a.faction === 'player' && !a.homing).length <= mode.def.out);
});

test('stop and go: nothing moves while the player plans, and breath is limited', () => {
  const { sim, mode, run } = start('rounds'), R = mode.rounds;
  run(1.5); assert.equal(R.phase, 'plan'); const foe = sim.agents[0].pos.slice(); run(3); assert.deepEqual(sim.agents[0].pos, foe);
  while (R.hand.length && mode.act.place(0)); assert.ok(R.plan.length > 0); assert.ok(mode.breathLeft() >= 0);
  mode.act.go(); assert.equal(R.phase, 'act'); run(9); assert.ok(R.round >= 2 || R.phase === 'rest');
});

test('the line: walking a loop around a foe strikes it', () => {
  const g = playMode('line', { seed: 1, limit: 30 });
  assert.ok(g.mode.line.loops > 0); assert.ok(g.mode.field.felled > 0);
});
