// Combat mode and the training ground (src/core/trip/combat/, training.js): each type of staff fights in its own way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROOT, loadDb } from './helpers.js';
import { tripWords } from '../src/ui/tripHud.js';
import { createSim } from '../src/core/sim.js';
import * as C from '../src/core/trip/camp.js';
import { trainingSet } from '../src/core/trip/training.js';
import { hoodOf, turnCamera } from '../src/game/modes/turnPose.js';

const db = loadDb(), STEP = 1 / 60, R = db.combat.training;
let land = null;
/** The training ground with these settings, and hands to play it with. */
function ground(set = {}, more = {}) {
  const camp = C.createCamp(db, 3), sim = createSim(db, { seed: 3 }), mode = C.beginTraining(db, camp, sim, trainingSet(db, { who: {}, again: false, level: 2, ...set }), land); land = mode.world;
  const F = mode.field, p = sim.player, events = [], w = { camp, sim, mode, F, p, events, C: mode.combat,
    run(s, input = {}) { for (let t = 0; t < s - 1e-6; t += STEP) { sim.step(STEP, { yaw: p.yaw, pitch: p.pitch, ...(typeof input === 'function' ? input(t) : input) }); events.push(...sim.drainEvents().filter((e) => e.type === 'field')); } },
    tap(key, input = {}, wait = 0.05) { this.run(STEP, { ...input, [key]: true }); this.run(wait, input); },
    foe(kind = 'dummy', ahead = 1.8, side = 0) { const f = F.addFoe(kind, [p.pos[0] + side, 0, p.pos[2] + ahead], { training: true }); f.yaw = Math.PI; return f; },
    said: (what) => events.filter((e) => e.what === what) };
  p.yaw = p.face = 0; if (more.on !== false) { mode.combat.toggle(true, true); w.run(0.1); } return w;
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

test('getting ready for a fight takes a moment: nobody can hurt the player, who stands still, and it ends with a wave of air', () => {
  const W = db.combat.turn; for (const s of db.builds.staffs) {
    const w = ground({ staff: s.id, still: true }, { on: false }), f = w.foe('shard', 1.6), far = w.foe('shard', 9), at = w.p.pos.slice(); f.stun = far.stun = 0; w.C.toggle(); assert.ok(w.C.on && w.C.turning.to); w.C.toggle(); assert.ok(w.C.on, 'no way back before it is done');
    w.run(W.in * 0.5, { forward: 1, jump: true, strike: true }); assert.ok(Math.hypot(w.p.pos[0] - at[0], w.p.pos[2] - at[2]) < 0.1 && w.p.onGround); w.sim.hurtPlayer(50); assert.equal(w.p.rt.hp, w.p.rt.maxHp); assert.equal(w.said('turnLands').length, 0);
    const before = Math.hypot(f.pos[0] - w.p.pos[0], f.pos[2] - w.p.pos[2]); w.run(W.in * 0.5 + 0.1); assert.equal(w.said('turnLands').length, 1); assert.equal(w.said('turned').length, 1); assert.ok(!w.C.turning && w.C.on); assert.ok(Math.hypot(f.pos[0] - w.p.pos[0], f.pos[2] - w.p.pos[2]) > before + 0.4, s.id); assert.equal(far.stun, 0);
    w.C.toggle(); assert.ok(!w.C.on && !w.C.turning.to); w.run(0.5, { forward: 1 }); w.sim.hurtPlayer(20); assert.ok(w.p.rt.hp < w.p.rt.maxHp, 'calming down protects nobody'); w.run(W.out); assert.equal(w.C.turning, null); const z = w.p.pos[2]; w.run(0.6, { forward: 1 }); assert.ok(w.p.pos[2] > z + 0.5, 'and off again');
  }
  const w = ground({}, { on: false }); w.C.toggle(true); w.p.safe = 0; w.sim.hurtPlayer(9999); w.run(0.2); assert.equal(w.C.turning, null, 'who falls is not getting ready any more');
});

test('the camera goes once round while the player gets ready, and comes back to where it was; the hood is off as long as it lasts', () => {
  for (const [to, of] of [[true, 2.4], [false, 2.1]]) { let was = null; for (let t = 0; t <= of + 1e-9; t += 1 / 60) { const T = { to, of, t }, c = turnCamera(T); assert.ok(Object.values(c).every(Number.isFinite)); assert.ok(c.back > 1.3 && c.height > 0.4 && c.fov > 35 && c.fov < 80); if (was) assert.ok(Math.abs(c.turn - was.turn) < 0.3 && Math.abs(c.back - was.back) < 0.2, 'no jump'); was = c; } assert.ok(Math.abs(Math.abs(was.turn) - Math.PI * 2) < 0.05 && was.w < 0.01); assert.equal(turnCamera({ to, of, t: 0 }).w, 0); }
  const hood = (to, s) => hoodOf({ to, t: s, of: 1 }, to); assert.equal(hood(true, 0), 0); assert.equal(hood(true, 1), 1); assert.equal(hood(false, 0), 1); assert.equal(hood(false, 1), 0); assert.equal(hoodOf(null, true), 1); assert.equal(hoodOf(null, false), 0);
});

test('who falls there gets up again if that is set, and otherwise the round is over', () => {
  const a = ground({ respawn: true }); a.sim.hurtPlayer(9999); a.run(0.2); assert.equal(a.p.state, 'active'); assert.equal(a.p.rt.hp, a.p.rt.maxHp); assert.equal(a.mode.arena.falls, 1); assert.equal(a.mode.state, 'play');
  const b = ground({ respawn: false }); b.sim.hurtPlayer(9999); b.run(0.2); assert.equal(b.mode.state, 'fell');
});

test('foes stand still if told to, and come again once all are gone', () => {
  const w = ground({ who: { wolf: 2 }, still: true, again: true }); const at = w.F.foes.map((f) => f.pos.slice()); w.run(2); w.F.foes.forEach((f, i) => assert.ok(Math.hypot(f.pos[0] - at[i][0], f.pos[2] - at[i][2]) < 0.8));
  for (const f of w.F.foes.slice()) w.F.hurtFoe(f, 9999, {}); w.run(1); assert.equal(w.F.foes.length, 0); w.run(R.again + 0.5); assert.equal(w.F.foes.length, 2);
});

test('spirit: on a trip it begins empty and is earned there, whoever falls gives time back, and a town mends for nothing', () => {
  const sim = createSim(db, { seed: 3 }), m = C.beginTrip(db, C.createCamp(db, 3), sim, {}), S = m.combat.spirit; assert.equal(S.k, 0); m.act.combat(); assert.ok(!m.combat.on); assert.equal(sim.drainEvents().filter((e) => e.what === 'combatNot').length, 1);
  const p = sim.player, f = m.field.addFoe('brute', [p.pos[0] + 2, 0, p.pos[2]], {}); m.field.hurtFoe(f, 20, { who: m.abilities.staff.strike.name }); assert.ok(S.k > 0); S.k = 1; m.act.combat(); assert.ok(m.combat.on); m.combat.turning = null; S.k = 0.5; m.field.hurtFoe(f, 99999, { who: 'somebody' }); assert.ok(S.k > 0.55, `${S.k}`);
});
test('melee stands in the middle of them and bears more, the others do not', () => {
  for (const [staff, k] of [['oak', db.combat.type.melee.bears], ['sling', 1]]) { const w = ground({ staff }); assert.equal(w.C.harm(10, null, null), 10 * k); w.C.toggle(false, true); assert.equal(w.C.harm(10, null, null), 10); } assert.ok(db.combat.type.melee.bears < 1);
});

test('combat mode goes into real trips by one switch, and home keeps nothing of the training', () => {
  const camp = C.createCamp(db, 3), sim = createSim(db, { seed: 3 }), before = JSON.stringify(camp), m = C.beginTrip(db, C.createCamp(db, 3), sim, {}); assert.equal(m.combat.can, db.combat.onTrips); assert.equal(m.combat.toggle(true), db.combat.onTrips);
  C.beginTraining(db, camp, sim, trainingSet(db, { friend: true, who: { shard: 3 } }), land); for (let i = 0; i < 200; i++) sim.step(STEP, {}); assert.equal(JSON.stringify(camp), before);
});

test('at level 1 a staff has no path yet: Shift does nothing where it belongs to the path, and the second path begins at level 2', () => {
  for (const [id, type] of [['sling', 'ranged'], ['rod', 'movement']]) { const w = ground({ staff: id, level: 1 }); assert.equal(w.C.type, type); w.foe('dummy', 2.5); w.tap('alt'); w.tap('strike', {}, 0.5); assert.ok(!w.C.way.alt && !w.C.way.chain); assert.equal(w.C.way.meter, null); assert.equal(w.said('altNot')[0].why, 'path'); assert.ok(!w.C.keys.some(([k]) => k === 'Shift')); assert.ok(ground({ staff: id }).C.keys.some(([k]) => k === 'Shift')); }
  assert.equal(trainingSet(db, { staff: 'veil', level: 1 }).level, 2); assert.equal(trainingSet(db, { staff: 'rod', level: 1 }).level, 1);
  const w = ground({ staff: 'horn', level: 1, spells: ['wave', 'frost'] }); for (const id of ['wave', 'frost']) { full(w); cast(w, id, 0.6); } assert.equal(w.C.way.song, 0, 'no song without the path');
});

// ---- Spirit: combat mode is earned, and it runs out ------------------------------------------------------
const SP = db.combat.spirit;
test('spirit: B needs a full one; fighting the plain way fills it, standing about does not', () => {
  const w = ground({ immune: true }, { on: false }); assert.equal(w.C.spirit.k, SP.training); w.mode.act.combat(); assert.ok(!w.C.on); assert.equal(w.sim.drainEvents().filter((e) => e.what === 'combatNot').length, 1); w.run(3); assert.equal(w.C.spirit.k, SP.training);
  const f = w.foe('dummy', 1.6); let t = 0; for (; t < 90 && !w.C.spirit.ready; t += STEP) { if (f.hp < f.max / 2) f.hp = f.max; w.mode.act.attack(); w.run(STEP); } assert.ok(t > SP.need * (1 - SP.training) / SP.pace - 1 && t < SP.need, `${t}`); assert.equal(w.said('spiritFull').length, 1); w.mode.act.combat(); assert.ok(w.C.on);
});
test('spirit: healing and what the staff can do fill it too, burning by itself does not', () => {
  const w = ground({ staff: 'horn' }, { on: false }), f = w.foe('dummy', 9), k = () => w.C.spirit.k; let was = k(); w.F.hurtFoe(f, 50, { quiet: true, who: w.mode.abilities.staff.strike.name }); w.run(0.1); assert.equal(k(), was);
  w.p.rt.hp = 20; w.run(0.1); was = k(); w.mode.abilities.mend(40); w.run(0.1); assert.ok(k() > was, 'healing'); was = k(); w.run(2); w.p.rt.hp = w.p.rt.maxHp; w.run(0.5); was = k(); assert.ok(w.F.orders.some((o) => o.id === 'wash')); w.F.command('wash'); w.run(1); assert.ok(k() > was, 'an ability');
});
test('spirit: it runs out by itself, what Shift began may end first, and leaving early keeps a part', () => {
  const w = ground({ staff: 'veil' }), all = SP.seconds.movement; assert.equal(w.C.spirit.k > 0.99, true); w.run(all - 1); assert.ok(w.C.on); assert.equal(w.said('spiritLow').length, 1); w.C.way.charge = 100; w.tap('alt'); w.run(3); assert.ok(w.C.on && w.C.way.phase, 'the phase goes on'); w.run(4); assert.ok(!w.C.on); assert.equal(w.said('combat').at(-1).spent, true); assert.equal(w.C.spirit.k, 0); w.run(db.combat.turn.spent + 0.1); assert.equal(w.C.turning, null);
  const v = ground({ staff: 'oak' }); v.run(SP.seconds.melee / 2); v.mode.act.combat(); assert.ok(!v.C.on); assert.ok(Math.abs(v.C.spirit.k - 0.5 * SP.keep) < 0.03, `${v.C.spirit.k}`);
});
test('spirit: fighting well gives time back, but never without end', () => {
  const w = ground({ staff: 'oak' }), S = w.C.spirit; w.run(8); const was = S.left; for (let i = 0; i < 3; i++) { const f = w.foe('shard', 3); w.F.hurtFoe(f, 9999, { who: 'x' }); } assert.ok(S.left > was + 1); for (let i = 0; i < 500; i++) { S.k = 0.3; S.gain('large', 3); } assert.ok(S.given <= S.seconds * SP.most + 1e-6);
  const free = ground({ staff: 'oak', free: true }, { on: false }); free.mode.act.combat(); free.run(60); assert.ok(free.C.on, 'the rule of the training ground');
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
  assert.equal(hit(10), 0); w.run(0.1, { guard: true }); assert.equal(w.F.onHarm({ player: true }, 10, f, [w.p.pos[0], 0, w.p.pos[2] - 3]), 10 * db.combat.type.melee.bears, 'not from behind'); assert.equal(hit(10), 0); w.run(0.1, { guard: true }); assert.ok(hit(60) > 0); assert.equal(w.said('guardBroken').length + w.sim.drainEvents().filter((e) => e.what === 'guardBroken').length, 1); w.run(0.2, { guard: true }); assert.equal(w.C.way.guard.up, false); assert.equal(w.p.rt.hp, hp);
});

test('melee: a guard at the last moment stuns, and the next blow is the heavy one', () => {
  const w = ground(), f = w.foe('wolf', 1.6); w.run(0.06, { guard: true }); assert.equal(w.F.onHarm({ player: true }, 10, f, f.pos), 0); assert.ok(f.stun > 1); w.run(0.1); w.tap('strike'); assert.equal(w.said('blow').at(-1).heavy, true);
});

// ---- Ranged -----------------------------------------------------------------------------------------
/** Turn the look so that the reticle lies on a point. */
function lookAt(w, at) {
  const { p, C } = w, h = (q) => w.sim.ground?.heightAt(q[0], q[2]) || 0; for (let i = 0; i < 12; i++) { const E = C.eye, from = [p.pos[0] - Math.cos(p.yaw) * E.side, h(p.pos) + p.pos[1] + E.height, p.pos[2] + Math.sin(p.yaw) * E.side], d = [at[0] - from[0], at[1] - from[1], at[2] - from[2]]; p.yaw = Math.atan2(d[0], d[2]); p.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); }
}
const shoot = (w, hold = 0.75) => { w.run(hold, { strike: true }); w.run(0.8); };

test('ranged: an arrow goes where the reticle is, and the weak spot counts for much more', () => {
  const hit = (where) => { const w = ground({ staff: 'sling' }), f = w.foe('dummy', 12, 1); w.run(0.1); const s = w.C.way.spotOf(f); lookAt(w, where === 'spot' ? s.at : where === 'body' ? [f.pos[0], s.at[1] - 1, f.pos[2]] : [f.pos[0] + 3, s.at[1], f.pos[2]]); w.run(STEP); const hp = f.hp; shoot(w); return { lost: hp - f.hp, crit: w.said('arrowHit')[0]?.crit, charge: w.C.way.charge }; };
  const body = hit('body'), spot = hit('spot'), past = hit('past'); assert.ok(body.lost > 0 && !body.crit, JSON.stringify(body)); assert.ok(spot.crit && spot.lost > body.lost * 2, JSON.stringify(spot)); assert.equal(past.lost, 0); assert.ok(spot.charge > body.charge && body.charge > 0);
});

test('ranged: every kind of foe has a weak spot that can be hit, some only from behind', () => {
  for (const { id } of R.foes) { const S = db.combat.spots[id]; assert.ok(S, id); const w = ground({ staff: 'sling', still: true }), f = w.foe(id, 11); f.hp = f.max = 9999; w.run(0.7); f.yaw = S.out < -0.3 ? 0 : Math.PI; lookAt(w, w.C.way.spotOf(f).at); w.run(STEP); assert.equal(w.C.way.look().f, f, id); assert.ok(w.C.way.look().crit, `${id} can be hit there`); if (S.out < -0.3) { f.yaw = Math.PI; assert.ok(!w.C.way.look().crit, `${id} only from behind`); } }
});

test('ranged: a short pull is a weak shot', () => {
  const pull = (s) => { const w = ground({ staff: 'sling' }), f = w.foe('dummy', 7, 0.5); w.run(0.1); lookAt(w, [f.pos[0], w.C.way.spotOf(f).at[1] - 0.9, f.pos[2]]); w.run(STEP); const hp = f.hp; shoot(w, s); return hp - f.hp; }; const weak = pull(0.05), full = pull(0.8); assert.ok(weak > 0 && full > weak * 2.5, `${weak} ${full}`);
});

test('ranged: the slow bow says once when it is fully drawn, and the look comes closer', () => {
  const w = ground({ staff: 'sling' }), fov = w.C.eye.fov; assert.equal(w.C.way.drawn, 0); w.run(0.3, { strike: true }); assert.ok(w.C.way.drawn > 0.3 && w.C.way.drawn < 1); assert.equal(w.said('drawnFull').length, 0); w.run(1.2, { strike: true }); assert.equal(w.said('drawnFull').length, 1); assert.ok(w.C.eye.fov < fov - 5); w.run(0.1); assert.equal(w.C.way.arrows[0]?.look, 'full'); assert.equal(w.C.eye.fov, fov); assert.equal(ground({ staff: 'torch' }).C.way.drawn, null);
});

test('ranged: charged, Shift is the sharp eye of the sling: a few shots through everybody', () => {
  const w = ground({ staff: 'sling' }), foes = [6, 9, 12].map((z) => w.foe('dummy', z)); w.run(0.1); w.tap('alt'); assert.ok(!w.C.way.alt, 'not before it is charged'); w.C.way.charge = 99; w.C.way.charge = w.C.way.needs; w.tap('alt'); assert.ok(w.C.way.alt); assert.equal(w.C.eye.back, 0);
  lookAt(w, w.C.way.spotOf(foes[0]).at.map((v, i) => (i === 1 ? v - 0.7 : v))); w.run(0.2); w.tap('strike', {}, 0.3); assert.ok(foes.every((f) => f.hp < f.max), foes.map((f) => f.hp).join()); for (let i = 0; i < 3; i++) { w.run(0.5); w.tap('strike'); } w.run(0.1); assert.ok(!w.C.way.alt, 'and then it is over');
});

/** Aim at the middle of the weak spot of a foe that stands still. */
const aimAt = (w, f) => lookAt(w, w.C.way.spotOf(f).at);
test('ranged: the torch shoots as long as it is held and sets on fire, but only close by', () => {
  const hurt = (z) => { const w = ground({ staff: 'torch' }), f = w.foe('dummy', z); w.run(0.1); aimAt(w, f); w.run(2, { strike: true }); return { shots: w.said('loose').length, much: f.max - f.hp, burns: !!f.status.burning, reach: w.C.def.bow.reach }; };
  const near = hurt(7), far = hurt(near.reach + 4); assert.ok(near.shots > 6); assert.ok(near.much > 0 && near.burns); assert.equal(far.much, 0, 'the arrows burn out on the way');
});
test('ranged: the torch shoots wide on the move, the sling does not mind', () => {
  const w = ground({ staff: 'torch' }); w.run(0.5); assert.ok(w.C.way.spread < 0.01, 'standing still'); w.run(0.6, { strafe: 1 }); const moving = w.C.way.spread; assert.ok(moving > 0.06, `${moving}`); w.run(1.2); assert.ok(w.C.way.spread < 0.01, 'calm again');
  const s = ground({ staff: 'sling' }); s.run(0.6, { strafe: 1 }); assert.equal(s.C.way.spread, 0);
});
test('ranged: charged, Shift makes the torch a flamethrower: everybody close ahead, nobody far off or behind', () => {
  const w = ground({ staff: 'torch' }), a = w.foe('dummy', 4), b = w.foe('dummy', 4.5, 1.2), far = w.foe('dummy', 11), back = w.foe('dummy', -3); w.run(0.1); aimAt(w, a); w.C.way.charge = w.C.way.needs; w.tap('alt'); const X = w.C.def.alt, left = w.C.way.alt.left; w.run(0.5); assert.equal(w.C.way.alt.left, left, 'it only burns while the button is held');
  w.run(1, { strike: true }); assert.equal(w.C.way.arrows.length, 0); assert.ok(w.said('flaming').length > 3); for (const f of [a, b]) assert.ok(f.hp < f.max && f.status.burning); for (const f of [far, back]) assert.equal(f.hp, f.max); w.run(X.seconds, { strike: true }); assert.equal(w.C.way.alt, null, 'and then it is empty');
});

// ---- Movement ---------------------------------------------------------------------------------------
test('movement: a dash goes through somebody and hurts, three in a row and then it waits', () => {
  const w = ground({ staff: 'rod' }), f = w.foe('dummy', 2.5), z = f.pos[2]; w.tap('strike', {}, 0.18); assert.ok(w.p.pos[2] > z, 'through'); assert.ok(f.hp < f.max); assert.equal(w.said('ranInto').length, 1); w.tap('strike', {}, 0.18); w.tap('strike', {}, 0.18); w.tap('strike', {}, 0.02); assert.equal(w.said('dashed').length, 3); w.run(1.2); w.tap('strike'); assert.equal(w.said('dashed').length, 4);
});

test('movement: landing on a head hurts, stuns and bounces up again', () => {
  const w = ground({ staff: 'veil', still: true }), f = w.foe('wolf', 0); f.hp = f.max = 900; w.p.pos[1] = 3; w.p.onGround = false; w.p.vel = [0, -2, 0]; let up = 0; w.run(0.9, () => { up = Math.max(up, w.p.vel[1]); return {}; }); assert.ok(w.said('stomp').length >= 1); assert.ok(up > 5 && f.hp < f.max);
});

/** Walk along points at a run. */
function along(w, pts) { for (const [x, z] of pts) for (let i = 0; i < 400; i++) { const dx = x - w.p.pos[0], dz = z - w.p.pos[2], d = Math.hypot(dx, dz); if (d < 0.6) break; w.p.yaw = Math.atan2(dx, dz); w.run(STEP, { forward: 1 }); } }

test('movement: the path of the rod strikes who is inside once it is closed, and nobody outside', () => {
  const w = ground({ staff: 'rod' }), [x, z] = [w.p.pos[0], w.p.pos[2]], inn = w.foe('dummy', 3, 3), out = w.foe('dummy', 3, -5); w.tap('alt'); assert.ok(w.C.way.chain); along(w, [[x, z + 6], [x + 6, z + 6], [x + 6, z], [x - 1, z]]); w.run(0.2);
  const c = w.said('circuit'); assert.equal(c.length, 1); assert.equal(c[0].how, 'closed'); assert.equal(c[0].hits, 1); assert.ok(inn.hp < inn.max && inn.stun > 0); assert.equal(out.hp, out.max); assert.ok(w.C.way.cool > 0); w.tap('alt'); assert.ok(!w.C.way.chain, 'it has to rest');
});

test('movement: a path that is never closed fades, and hurts nobody at the end', () => {
  const w = ground({ staff: 'rod' }), f = w.foe('dummy', 4, 4); w.tap('alt'); w.run(7, { forward: 0 }); assert.equal(w.said('circuit')[0].how, 'over'); assert.equal(f.hp, f.max);
});

test('movement: moving into foes charges the veil, and in the phase tags add up', () => {
  const w = ground({ staff: 'veil', still: true }), a = w.foe('dummy', 3), b = w.foe('dummy', 3, 5); w.tap('alt'); assert.ok(!w.C.way.phase); w.tap('strike', {}, 0.3); assert.ok(w.C.way.charge > 0); w.C.way.charge = 100; w.tap('alt'); assert.ok(w.C.way.phase);
  const hp = [a.hp, b.hp], pass = (f, n) => { for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1; w.p.pos = [f.pos[0], 0, f.pos[2] - 1.6 * s]; w.p.vel = [0, 0, 0]; w.run(0.02); w.p.yaw = s > 0 ? 0 : Math.PI; w.run(0.4, { forward: 1 }); } }; pass(a, 3); pass(b, 1); assert.equal(w.C.way.tags.get(a), 3); assert.equal(w.C.way.tags.get(b), 1);
  w.sim.hurtPlayer(20); const me = w.p.rt.hp; w.F.striker = null; w.tap('alt'); w.run(1); assert.ok(!w.C.way.phase && me); const lost = [hp[0] - a.hp, hp[1] - b.hp]; assert.ok(lost[1] > 0 && lost[0] > lost[1] * 1.5, lost.join()); assert.equal(w.said('tagBurst')[0].total, 4);
});

test('movement: nothing touches the player in the phase', () => {
  const w = ground({ staff: 'veil', who: {} }); for (let i = 0; i < 4; i++) w.foe('shard', 1 + i * 0.5); w.C.way.charge = 100; w.tap('alt'); w.run(4); assert.equal(w.p.rt.hp, w.p.rt.maxHp);
});

// ---- Casting ----------------------------------------------------------------------------------------
const full = (w) => { for (const c in w.C.way.mana) w.C.way.mana[c] = w.C.way.hold; }, cast = (w, id, wait = 1) => { const M = w.C.way; M.last = M.spells.findIndex((s) => s.id === id); assert.ok(M.last >= 0, id); w.tap('alt', {}, wait); };

test('casting: mana floats about, and the main button draws in what is ahead', () => {
  const w = ground({ staff: 'horn' }), M = w.C.way; w.run(6); assert.ok(M.motes.length > 5); const none = Object.values(M.mana).reduce((a, b) => a + b, 0); w.run(4, { strike: true }); const some = Object.values(M.mana).reduce((a, b) => a + b, 0); assert.ok(some > none, `${none} ${some}`); full(w); w.run(5, { strike: true }); for (const c in M.mana) assert.equal(M.mana[c], M.hold, 'never more than it holds');
});

test('casting: it can be drawn out of a foe, and who falls lets go of some', () => {
  const w = ground({ staff: 'bell', still: true }), f = w.foe('wolf', 4); f.hp = f.max = 500; w.run(3, { strike: true }); assert.ok(f.hp < f.max); assert.ok(w.C.way.mana.blue > 0 || w.C.way.motes.some((m) => m.color === 'blue')); const n = w.C.way.motes.length; w.F.hurtFoe(f, 9999, { from: w.p.pos }); assert.ok(w.C.way.motes.length >= n + 3);
});

test('casting: holding Shift opens the wheel, letting go casts the picked one, and it costs what it says', () => {
  const w = ground({ staff: 'horn' }), M = w.C.way, i = 3; full(w); w.run(0.4, { alt: true, pick: { x: Math.sin((i / M.spells.length) * 6.283) * 60, y: -Math.cos((i / M.spells.length) * 6.283) * 60 } }); assert.ok(M.wheel && M.slow < 0.5); assert.equal(M.wheel.pick, i); w.run(0.5); assert.ok(!M.wheel); assert.equal(w.said('spell')[0].id, M.spells[i].id); for (const c in M.spells[i].cost) assert.equal(M.mana[c], M.hold - M.spells[i].cost[c]);
  for (const c in M.mana) M.mana[c] = 0; w.tap('alt', {}, 0.5); assert.equal(w.said('spell').length, 1); assert.equal(w.said('spellNot').length, 1);
});

test('casting: a short press throws what was caught last, and each colour does its own', () => {
  const w = ground({ staff: 'horn', still: true, who: {} }), M = w.C.way; w.tap('strike', {}, 0.2); assert.equal(w.said('hurlNot').length, 1);
  for (const [c, check] of [['blue', (f) => f.status.wet], ['green', (f) => f.status.toxic], ['white', () => true], ['black', (f) => f.stun > 0]]) { const f = w.foe('wolf', 6); f.hp = f.max = 900; M.motes.length = 0; for (const q in M.mana) M.mana[q] = 0; M.mana[c] = 2; w.run(STEP); assert.deepEqual(M.ring, [c, c]); w.tap('strike', {}, 0.45); assert.ok(f.hp < f.max && check(f), c); assert.equal(M.mana[c] <= 2, true); assert.equal(w.said('hurled').at(-1).color, c); f.dead = true; w.run(0.1); }
  const n = w.said('hurled').length; full(w); w.run(1, { strike: true }); w.run(0.2); assert.equal(w.said('hurled').length, n, 'held down it draws in, and throws nothing');
});
test('casting: the player floats: a jump that is held hangs in the air, and afterwards everything is as before', () => {
  const air = (staff) => { const w = ground({ staff }); let t = 0; w.run(0.1, { jump: true }); while (!w.p.onGround && t < 9) { w.run(STEP, { jump: true }); t += STEP; } return [t, w]; }; const [t, w] = air('horn'), [plain] = air('oak'); assert.ok(t > plain * 1.4, `${t} ${plain}`); w.C.toggle(false, true); assert.equal(w.p.drift, null);
});

test('casting: every spell of every book does what it is for', () => {
  for (const s of db.combat.staffs.filter((q) => q.book)) for (const id of s.book) {
    const w = ground({ staff: s.id, level: 3, still: true, spells: [id] }), f = w.foe('wolf', 3); f.hp = f.max = 5000; full(w); const S = db.combat.spell[id]; w.p.rt.hp = w.p.rt.maxHp * 0.4; const hp = w.p.rt.hp; cast(w, id, 4); assert.equal(w.said('spell')[0]?.id, id);
    if (S.kind === 'mend') assert.ok(w.p.rt.hp > hp + 1); else if (S.kind === 'ward') { assert.ok(w.C.way.ward); assert.equal(w.C.harm(5), 0); } else assert.ok(f.hp < f.max, `${s.id} ${id}`);
  }
});

test('casting: the dark star pulls them together', () => {
  const w = ground({ staff: 'bell', still: true, spells: ['hole'] }), a = w.foe('dummy', 7, -2.5), b = w.foe('wolf', 7, 2.5), mid = w.foe('dummy', 7); for (const f of [a, b, mid]) f.hp = f.max = 5000; full(w); const gap = () => Math.hypot(b.pos[0] - mid.pos[0], b.pos[2] - mid.pos[2]), was = gap(); cast(w, 'hole', 1.6); assert.ok(gap() < was * 0.6, `${was} ${gap()}`);
});

test('casting: another spell each time makes the horn stronger, the same one again does not', () => {
  const w = ground({ staff: 'horn', spells: ['wave', 'frost', 'roots', 'lights'] }), M = w.C.way; for (const [id, song] of [['wave', 0], ['frost', 1], ['roots', 2], ['roots', 0]]) { full(w); cast(w, id, 0.6); assert.equal(M.song, song, id); }
});

test('casting: every third spell of the bell rings twice, and costs once', () => {
  const w = ground({ staff: 'bell' }), n = () => w.said('spell').length; for (const [id, all] of [['dread', 1], ['dread', 2], ['dread', 4]]) { full(w); cast(w, id, 1.5); assert.equal(n(), all); } assert.ok(w.said('spell')[3].again); assert.equal(w.C.way.mana.black, w.C.way.hold - 2);
});

test('casting: only spells of its own book come along, and not more than fit', () => {
  const s = trainingSet(db, { staff: 'bell', level: 1, spells: ['wave', 'beam', 'beam', 'stars', 'nope'] }); assert.deepEqual(s.spells, ['beam', 'stars']); assert.equal(trainingSet(db, { staff: 'horn', level: 2 }).spells.length, 5); assert.equal(trainingSet(db, { staff: 'oak', spells: ['beam'] }).spells, null);
  for (const q of db.combat.staffs.filter((x) => x.book)) for (const id of q.book) { const S = db.combat.spell[id]; assert.ok(S, id); assert.ok(Math.max(...Object.values(S.cost)) <= q.hold[0], id); }
});

test('words: Shift before it is charged says so, with every staff', () => {
  let told = 0; for (const { id: staff } of db.combat.staffs) {
    const w = ground({ staff }), said = []; w.tap('alt'); w.tap('alt', {}, 0.3); if (w.C.type === 'movement' && w.C.def.alt.id === 'chain') { w.C.way.cool = 1; w.C.way.chain = null; w.tap('alt'); }
    for (const e of w.said('altNot')) { told += 1; tripWords(e, db, (text) => said.push(text), w.sim); } assert.equal(said.length, w.said('altNot').length); for (const t of said) assert.match(t, /^Not /);
    if (staff === 'veil') assert.equal(said[0], 'Not charged yet. Move through them'); if (staff === 'sling' || staff === 'torch') assert.equal(said[0], 'Not charged yet. Hits charge it');
  } assert.ok(told >= 4);
});

test('words: everything that can be said on a trip can be said', () => {
  // An event with something under every name, so that each line really runs.
  const text = 'x', any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => text : k === Symbol.iterator ? [][Symbol.iterator] : typeof k === 'symbol' ? undefined : ['toString', 'toLowerCase', 'join', 'slice', 'charAt'].includes(k) ? () => text : any), apply: () => any });
  const source = readFileSync(`${ROOT}src/ui/tripHud.js`, 'utf8'), words = source.slice(source.indexOf('export function tripWords')), names = new Set([...words.matchAll(/e\.what === '(\w+)'/g)].map((m) => m[1])); assert.ok(names.size > 30);
  for (const what of names) for (const full of [true, false]) { const e = new Proxy({ what }, { get: (o, k) => (k in o ? o[k] : full ? any : k === 'less' ? [] : undefined) }); try { tripWords(e, full ? any : db, () => {}, { mode: null }); } catch (err) { assert.notEqual(err.name, 'ReferenceError', `${what}: ${err.message}`); if (full) throw err; } }
});

test('getting ready: a key pressed the moment it is over counts, one held all along does not', () => {
  for (const early of [false, true]) { const w = ground({ staff: 'rod' }, { on: false }); w.C.toggle(true); for (let i = 0; i < 600 && w.C.turning; i++) w.run(STEP, { alt: early }); assert.ok(!w.C.turning && w.C.on); w.run(STEP, { alt: true }); assert.equal(!!w.C.way.chain, !early); }
});
