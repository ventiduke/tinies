// Combat mode and the training ground (src/core/trip/combat/, training.js): each type of staff fights in its own way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { trainingSet } from '../src/core/trip/training.js';

const db = loadDb(), STEP = 1 / 60, R = db.combat.training;
let land = null;
/** The training ground with these settings, and hands to play it with. */
function ground(set = {}, more = {}) {
  const camp = C.createCamp(db, 3), sim = createSim(db, { seed: 3 }), mode = C.beginTraining(db, camp, sim, trainingSet(db, { who: {}, again: false, ...set }), land); land = mode.world;
  const F = mode.field, p = sim.player, events = [], w = { camp, sim, mode, F, p, events, C: mode.combat,
    run(s, input = {}) { for (let t = 0; t < s - 1e-6; t += STEP) { sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...(typeof input === 'function' ? input(t) : input) }); events.push(...sim.drainEvents().filter((e) => e.type === 'field')); } },
    tap(key, input = {}, wait = 0.05) { this.run(STEP, { ...input, [key]: true }); this.run(wait, input); },
    foe(kind = 'dummy', ahead = 1.8, side = 0) { const f = F.addFoe(kind, [p.pos[0] + side, 0, p.pos[2] + ahead], { training: true }); f.yaw = Math.PI; return f; },
    said: (what) => events.filter((e) => e.what === what) };
  p.yaw = p.face = 0; if (more.on !== false) { mode.combat.toggle(true); w.run(0.1); } return w;
}

test('the settings of the training ground are always whole and allowed', () => {
  const s = trainingSet(db, { staff: 'nope', level: 99, who: { wolf: 1000, nobody: 3, shard: 0 }, time: 'noon' });
  assert.equal(s.staff, R.usual.staff); assert.equal(s.level, db.builds.staff[s.staff].costs.length + 1); assert.deepEqual(s.who, { wolf: R.foes.find((f) => f.id === 'wolf').most }); assert.equal(s.time, 'day');
  for (const f of R.foes) assert.ok(db.modes.foe[f.id], f.id);
});

test('every staff and every foe can be tried there, with a friend and without', () => {
  for (const s of db.builds.staffs) { const w = ground({ staff: s.id, friend: s.id === 'oak', who: { shard: 2 }, immune: true }, { on: false }); w.run(1); assert.equal(w.mode.state, 'play'); assert.equal(w.F.units.length > 0, s.id === 'oak'); for (const o of w.F.orders) w.mode.act.command(o.id); w.run(1.5); }
  const w = ground({ immune: true, who: Object.fromEntries(R.foes.map((f) => [f.id, 1])) }, { on: false }); assert.ok(w.F.foes.length >= R.foes.length); w.run(6); assert.equal(w.p.rt.hp, w.p.rt.maxHp); assert.equal(w.mode.arena.falls, 0);
  for (const f of w.F.foes) assert.ok(Math.hypot(f.pos[0] - R.at[0], f.pos[2] - R.at[1]) <= R.radius + 0.5, f.kind);
});

test('who falls there gets up again if that is set, and otherwise the round is over', () => {
  const a = ground({ respawn: true }); a.sim.hurtPlayer(9999); a.run(0.2); assert.equal(a.p.state, 'active'); assert.equal(a.p.rt.hp, a.p.rt.maxHp); assert.equal(a.mode.arena.falls, 1); assert.equal(a.mode.state, 'play');
  const b = ground({ respawn: false }); b.sim.hurtPlayer(9999); b.run(0.2); assert.equal(b.mode.state, 'fell');
});

test('foes stand still if told to, and come again once all are gone', () => {
  const w = ground({ who: { wolf: 2 }, still: true, again: true }); const at = w.F.foes.map((f) => f.pos.slice()); w.run(2); w.F.foes.forEach((f, i) => assert.ok(Math.hypot(f.pos[0] - at[i][0], f.pos[2] - at[i][2]) < 0.8));
  for (const f of w.F.foes.slice()) w.F.hurtFoe(f, 9999, {}); w.run(1); assert.equal(w.F.foes.length, 0); w.run(R.again + 0.5); assert.equal(w.F.foes.length, 2);
});

test('combat mode stays out of real trips until the switch is set, and home keeps nothing of the training', () => {
  const camp = C.createCamp(db, 3), sim = createSim(db, { seed: 3 }), before = JSON.stringify(camp), m = C.beginTrip(db, C.createCamp(db, 3), sim, {}); assert.equal(m.combat.can, db.combat.onTrips); assert.equal(m.combat.toggle(true), db.combat.onTrips);
  C.beginTraining(db, camp, sim, trainingSet(db, { friend: true, who: { shard: 3 } }), land); for (let i = 0; i < 200; i++) sim.step(STEP, {}); assert.equal(JSON.stringify(camp), before);
});

// ---- Melee -------------------------------------------------------------------------------------------
test('melee: three clicks are two blows and a heavy one, and holding the button is only one', () => {
  for (const staff of ['oak', 'sickle']) {
    const w = ground({ staff }), f = w.foe(); w.run(3, { strike: true }); assert.equal(w.said('blow').length, 1);
    w.run(1); w.events.length = 0; for (let i = 0; i < 3; i++) { w.tap('strike'); w.run(0.45); } w.run(1);
    assert.deepEqual(w.said('blow').map((e) => [e.n, e.heavy, e.how]), [[0, false, null], [1, false, null], [2, true, 'ground']]); assert.ok(f.hp < f.max);
  }
});

test('melee: whoever waits too long starts over, and a click too early still counts', () => {
  const w = ground(); w.foe(); w.tap('strike'); w.run(2); w.tap('strike'); w.run(1); assert.deepEqual(w.said('blow').map((e) => e.n), [0, 0]);
  w.run(2); w.events.length = 0; w.tap('strike'); w.run(0.2); w.tap('strike'); w.run(1); assert.deepEqual(w.said('blow').map((e) => e.n), [0, 1]);
});

test('melee: the third blow changes in the air and with Shift', () => {
  const third = (staff, how) => { const w = ground({ staff }); const f = w.foe('dummy', 2.2); for (let i = 0; i < 2; i++) { w.tap('strike'); w.run(0.4); } const hp = f.hp, me = w.p.pos.slice(); w.p.rt.hp *= 0.5; const mine = w.p.rt.hp; if (how === 'air') { w.run(0.2, { jump: true }); w.tap('strike', { jump: true }); } else if (how === 'rush') { w.tap('strike', { alt: true, sprint: true }); } else w.tap('strike'); w.run(1.2); return { w, f, hurt: hp - f.hp, way: Math.hypot(w.p.pos[0] - me[0], w.p.pos[2] - me[2]), healed: w.p.rt.hp > mine, how: w.said('blow').at(-1) }; };
  for (const staff of ['oak', 'sickle']) for (const how of ['ground', 'air', 'rush']) { const r = third(staff, how); assert.equal(r.how.how, how, `${staff} ${how}`); assert.ok(r.how.heavy); assert.ok(r.hurt > 0, `${staff} ${how} hits`); if (how === 'rush') assert.ok(r.way > 2.5, `${staff} runs ${r.way}`); assert.equal(r.healed, staff === 'oak' && how === 'air', `${staff} ${how} heals`); }
});

test('melee: the oak throws them back, the sickle does the damage', () => {
  const fight = (staff) => { const w = ground({ staff }), f = w.foe(); w.run(6, (t) => ({ strike: Math.floor(t / 0.1) % 2 === 0 })); return f.max - f.hp; }; assert.ok(fight('sickle') > fight('oak') * 1.15, `${fight('sickle')} ${fight('oak')}`);
  const thrown = (staff) => { const w = ground({ staff, still: true }), s = w.foe('wolf', 1.6); s.hp = s.max = 900; for (let i = 0; i < 3; i++) { w.tap('strike'); w.run(0.45); } w.run(0.6); return s.pos[2] - w.p.pos[2]; }; assert.ok(thrown('oak') > thrown('sickle') + 1.2, `${thrown('oak')} ${thrown('sickle')}`);
});

test('melee: a guard holds what comes from the front until it breaks', () => {
  const w = ground(), f = w.foe('brute', 1.8), hp = w.p.rt.hp, hit = (n) => w.F.onHarm({ player: true }, n, f, f.pos); w.F.still = true; w.mode.arena.set.still = true; w.run(0.5, { guard: true });
  assert.equal(hit(10), 0); w.run(0.1, { guard: true }); assert.equal(w.F.onHarm({ player: true }, 10, f, [w.p.pos[0], 0, w.p.pos[2] - 3]), 10, 'not from behind'); assert.equal(hit(10), 0); w.run(0.1, { guard: true }); assert.ok(hit(60) > 0); assert.equal(w.said('guardBroken').length + w.sim.drainEvents().filter((e) => e.what === 'guardBroken').length, 1); w.run(0.2, { guard: true }); assert.equal(w.C.way.guard.up, false); assert.equal(w.p.rt.hp, hp);
});

test('melee: a guard at the last moment stuns, and the next blow is the heavy one', () => {
  const w = ground(), f = w.foe('wolf', 1.6); w.run(0.06, { guard: true }); assert.equal(w.F.onHarm({ player: true }, 10, f, f.pos), 0); assert.ok(f.stun > 1); w.run(0.1); w.tap('strike'); assert.equal(w.said('blow').at(-1).heavy, true);
});
