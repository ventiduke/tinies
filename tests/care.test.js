// Fights that can be read, and throws that do not care who stands there.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { loadDb } from './helpers.js';

const db = loadDb(), T = db.trip, STEP = 1 / 60;
function trip(party = ['emberMite']) {
  const camp = C.createCamp(db, 5); camp.staffs.oak = 3; camp.party = party.map((s) => (camp.animals.find((a) => a.species === s) || C.unlock(db, camp, s)).id); for (const a of camp.animals) a.guest = false;
  const sim = createSim(db, { seed: 3, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, {}), F = mode.field, events = [], emit = sim.emit; F.foes.length = 0; mode.raidIn = 1e9; mode.sites.length = 0;
  return { sim, mode, F, p: sim.player, units: () => F.units, events, run(s) { for (let t = 0; t < s; t += STEP) { sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch }); events.push(...sim.drainEvents()); } } };
}
const toss = (w, id, at) => { w.mode.bag.items.length = 0; w.mode.bag.items.push({ kind: 'thing', id, n: 1 }); w.sim.throwLanding = () => at.slice(); w.mode.throwCd = 0; assert.ok(w.mode.act.toss(0)); w.run(T.throwing.flight + 0.05); };

test('every friend is good against somebody and bad against somebody, and every foe has both', () => {
  const kinds = Object.keys(T.matchups.foes), types = T.friends.map((f) => { const k = db.modes.kind[f.like]; return f.status ?? k.status ?? ((f.smash ?? k.smash) ? 'smash' : null); });
  assert.deepEqual(kinds.sort(), db.modes.foes.filter((f) => !f.mends).map((f) => f.id).sort());
  for (const t of types) { assert.ok(kinds.some((k) => T.matchups.foes[k].weak.includes(t)), `${t} is good for something`); assert.ok(kinds.some((k) => T.matchups.foes[k].tough.includes(t)), `${t} is not good for everything`); }
  for (const k of kinds) { const m = T.matchups.foes[k]; assert.ok(m.weak.length && m.tough.length); assert.ok(!m.weak.some((t) => m.tough.includes(t))); }
});

test('a hit says how well it went', () => {
  const w = trip(), f = w.F.addFoe('shard', [40, 0, 40], { scale: 50 }), b = w.F.addFoe('brute', [44, 0, 40], { scale: 50 }); w.sim.drainEvents();
  const before = [f.hp, b.hp]; for (const x of [f, b]) w.F.hurtFoe(x, 10, { status: 'burning', gain: 0.1 }); assert.ok(before[0] - f.hp > 10 && before[1] - b.hp < 10);
  assert.deepEqual(w.sim.drainEvents().filter((e) => e.what === 'hit').map((e) => e.match), [1, -1]);
});

test('a throw hits friends and the player as well, unless they carry the same themselves', () => {
  const w = trip(['emberMite', 'puddleSlug']); w.run(0.2); const [mite, slug] = ['emberMite', 'puddleSlug'].map((s) => w.F.units.find((u) => u.group.species === s));
  const at = [w.p.pos[0], 0, w.p.pos[2] + 12]; w.run(0.1); mite.pos = at.slice(); slug.pos = [at[0] + 0.8, 0, at[2]]; w.mode.bag.items.length = 0; w.mode.bag.items.push({ kind: 'thing', id: 'ash', n: 1 });
  const c = w.mode.caught(0, at); assert.deepEqual(c.units, [slug], 'fire is nothing to an Ember Mite'); assert.ok(!c.me); assert.equal(w.mode.caught(0, [at[0], 0, at[2] + 30]), null);
  const hp = [mite.hp, slug.hp]; w.F.hurtOwn(at, 2.5, { status: 'burning', damage: 12 }); assert.equal(mite.hp, hp[0]); assert.ok(slug.hp < hp[1]); assert.ok(slug.on.burning > 0); assert.equal(slug.why.what, 'burning');
  const now = slug.hp; w.run(1); assert.ok(slug.hp < now, 'it goes on burning'); w.run(T.throwing.own.seconds.burning + 3); assert.ok(!slug.on.burning, 'and then it is over');
  const me = w.p.rt.hp; toss(w, 'shadeMoss', w.p.pos); assert.ok(w.p.rt.hp < me && w.p.rt.frozenLock > 0, 'the player freezes too');
});

test('frozen, a friend stands still, and it does not freeze again at once', () => {
  const w = trip(['pebbleback']); w.run(0.2); const u = w.F.units[0]; w.F.hurtOwn(u.pos, 2, { status: 'frozen' }); assert.ok(u.on.frozen > 0); u.vel = [0, 0, 0]; const at = u.pos.slice(); w.p.pos = [at[0], 0, at[2] - 14]; w.run(0.8); assert.ok(Math.hypot(u.pos[0] - at[0], u.pos[2] - at[2]) < 0.4);
  w.run(T.throwing.own.seconds.frozen); w.F.hurtOwn(u.pos, 2, { status: 'frozen' }); assert.ok(!(u.on.frozen > 0)); w.run(T.throwing.own.thaw + 0.2); w.F.hurtOwn(u.pos, 2, { status: 'frozen' }); assert.ok(u.on.frozen > 0);
});

test('friends walk out of the fire, and what a friend leaves behind itself does them no harm', () => {
  const w = trip(['puddleSlug']); w.run(0.2); const u = w.F.units[0]; w.p.pos = [u.pos[0], 0, u.pos[2] + 1]; w.F.addPatch({ status: 'burning', radius: 2.3, seconds: 9, all: true }, u.pos.slice()); const at = u.pos.slice(); w.p.pos = [at[0] + 9, 0, at[2]]; w.run(2.5); assert.ok(Math.hypot(u.pos[0] - at[0], u.pos[2] - at[2]) > 2.2);
  const v = trip(['puddleSlug']); v.run(0.2); const s = v.F.units[0]; v.F.foes.length = 0; v.F.addPatch({ status: 'burning', radius: 2, seconds: 3 }, s.pos.slice()); v.run(1); assert.equal(s.hp, s.max);
});
