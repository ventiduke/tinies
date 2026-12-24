// One creature, one staff (COMBAT.md, src/core/trip/abilities.js): what each can do, when it learns it, and what a
// better staff brings. Every ability is tried once in a real trip, with foes standing where it matters.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { staffAt, learnedAt } from '../src/core/trip/abilities.js';
import { loadDb } from './helpers.js';

const db = loadDb(), B = db.builds, STEP = 1 / 60;
/** A trip with one creature and one staff, nobody else around, and everything that is said kept in `heard`. */
function out(species, staff = 'oak', { level = 5, staffLevel = 3, way = null, seed = 4 } = {}) {
  const camp = C.createCamp(db); camp.animals = [{ ...camp.animals[0], id: 1, species, start: level }]; camp.party = [1]; camp.staffs = { [staff]: staffLevel }; camp.staff = staff; if (way) camp.ways[staff] = way;
  const sim = createSim(db, { seed, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field, heard = [], emit = sim.emit;
  sim.emit = (e) => { heard.push(e); return emit(e); }; F.foes.length = 0; mode.raidIn = 1e9; mode.wilds.step = () => {};
  const w = { camp, sim, mode, F, heard, p: sim.player, g: mode.friends.groups[0], body: () => mode.friends.bodies(mode.friends.groups[0])[0], shown: (id) => heard.some((e) => e.what === 'ability' && e.id === id),
    run: (s, input = {}) => { for (let t = 0; t < s; t += STEP) sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch, ...input }); },
    foe: (kind, x, z, more = {}) => { const f = F.addFoe(kind, [sim.player.pos[0] + x, 0, sim.player.pos[2] + z], { hunt: true }); f.asleep = false; Object.assign(f, more); return f; } };
  w.run(0.5); return w;
}
const crowd = (w, n = 5, r = 3, kind = 'shard') => Array.from({ length: n }, (_, i) => w.foe(kind, Math.sin(i * 6.283 / n) * r, Math.cos(i * 6.283 / n) * r, { hp: 500, max: 500 }));

test('every creature has a role, something it needs, three abilities and a special thing', () => {
  for (const id of Object.keys(B.creature)) {
    const d = B.creature[id]; assert.ok(B.role[d.role], id); assert.ok(d.line && d.needs, id); assert.equal(d.abilities.length, 3, id); assert.ok(d.special.name && d.special.line, id);
  }
  assert.deepEqual([1, 2, 3, 4, 5, 7].map((l) => learnedAt(db, l)), [1, 1, 2, 2, 3, 3]);
});

test('no text gives away what two states do together', () => {
  const names = Object.values(db.reactions).flatMap((r) => [r.name, r.id]).filter((n) => typeof n === 'string' && n.length > 3).map((n) => n.toLowerCase());
  const texts = [...B.creatures.flatMap((c) => [c.line, c.needs, ...[...c.abilities, c.special].map((a) => a.line)]), ...B.staffs.flatMap((s) => [s.line, s.strike.does, ...[...s.abilities, ...(s.ways || [])].map((a) => a.line)])];
  for (const t of texts) for (const n of names) assert.ok(!new RegExp(`\\b${n}\\b`).test(t.toLowerCase()), `"${t}" names ${n}`);
});

test('each special thing does something to whoever is there', () => {
  for (const id of Object.keys(B.creature)) {
    const w = out(id); const list = crowd(w), hp = list.reduce((n, f) => n + f.hp, 0); w.p.rt.hp = 40; w.F.command('special'); w.run(1.4);
    assert.ok(w.shown(B.creature[id].special.kind), `${id} did its thing`); assert.ok(list.reduce((n, f) => n + f.hp, 0) < hp, `${id} hurt somebody`); assert.ok(w.F.cooldowns.special > 8, `${id} has to wait`);
  }
});

test('with nobody there it is not wasted', () => { const w = out('emberMite'); w.F.command('special'); w.run(1); assert.ok(!w.shown('fireRush')); assert.ok(!(w.F.cooldowns.special > 1)); assert.ok(w.heard.some((e) => e.what === 'nobody')); });

test('a creature learns its next ability at its level, and says so', () => {
  const w = out('frostSnail', 'oak', { level: 1 }); assert.equal(w.mode.abilities.of(w.g).learned, 1); w.g.level = w.g.best = 3; w.run(0.1);
  assert.equal(w.mode.abilities.of(w.g).learned, 2); assert.equal(w.heard.find((e) => e.what === 'learned').ability, B.creature.frostSnail.abilities[1].name);
  w.g.level = 1; w.run(0.1); assert.equal(w.mode.abilities.of(w.g).learned, 2, 'a fall does not make it forget');
});

test('the protector draws them, and the holder slows and freezes them', () => {
  const a = out('pebbleback'); crowd(a, 6, 5); a.F.command('special'); a.run(0.8); assert.ok(a.F.foes.every((f) => f.dead || f.target === a.body()), 'everybody turned on it');
  const b = out('frostSnail'); crowd(b, 4, 3); b.run(2.5); assert.ok(b.F.foes.some((f) => f.drag?.k > 0)); assert.ok(b.heard.some((e) => e.what === 'solid'), 'one was frozen solid');
});

test('the helper mends you, and its bubble takes one hard blow', () => {
  const w = out('puddleSlug'); w.p.rt.hp = 50; w.run(6); assert.ok(w.p.rt.hp > 54); w.p.safe = 0; const hp = w.p.rt.hp; assert.equal(w.F.onHarm({ player: true }, 20, null), 0); assert.equal(w.F.onHarm({ player: true }, 20, null), 20); assert.ok(w.p.rt.hp >= hp);
});

test('oak: a place nobody gets into, and only the oak leads more', () => {
  const w = out('emberMite', 'oak'); w.F.command('stand'); w.run(0.3); const ward = w.F.wards[0], f = w.foe('shard', 9, 0, { hp: 500, max: 500 }); w.run(2.5);
  assert.ok(ward && Math.hypot(f.pos[0] - ward.pos[0], f.pos[2] - ward.pos[2]) > ward.radius - 0.6, 'it stayed outside');
  for (const s of B.staffs) assert.equal(staffAt(db, s.id, 3).friends, s.id === 'oak' ? 3 : 1);
});

test('horn: the wave mends both, the wash takes everything off', () => {
  const w = out('emberMite', 'horn'); w.p.rt.hp = 30; w.body().hp = 1; w.F.command('bigWave'); w.run(0.5); assert.ok(w.p.rt.hp >= 55); assert.ok(w.body().hp > 1);
  w.body().on = { burning: 1 }; w.F.command('wash'); w.run(0.4); assert.deepEqual(w.body().on, {}); assert.ok(w.F.clean > 0);
});

test('rod: a mark makes blows count for more, thunder finds whoever cannot move', () => {
  const w = out('emberMite', 'rod'), f = w.foe('brute', 3, 0, { hp: 900, max: 900 }), o = w.foe('brute', -9, 0, { hp: 900, max: 900 }); w.sim.focus = f; w.F.command('mark'); w.run(0.6); assert.equal(w.mode.abilities.marked.f, f);
  assert.ok(w.F.favour(f, { who: 'x' }) > 1.2 && w.F.favour(o, { who: 'x' }) === 1); f.stun = 2; o.stun = 0; const a = o.hp; w.F.command('thunder'); w.run(0.3); assert.ok(f.hp < 850); assert.ok(a - o.hp < 40, 'the other one could still move');
});

test('sickle: three cuts that go deep from behind, and wind for both', () => {
  const cut = (back) => { const w = out('puddleSlug', 'sickle'), f = w.foe('brute', 0, 2, { hp: 2000, max: 2000 }); f.stun = 5; f.yaw = back ? 0 : Math.PI; const hp = f.hp; w.F.command('behind'); w.run(0.6); return hp - f.hp; };
  assert.ok(cut(true) > cut(false) * 1.4); const w = out('emberMite', 'sickle'); w.F.command('wind'); w.run(0.3); assert.ok(w.F.quick > 1.3);
});

test('a way changes the staff at the highest level only', () => {
  assert.equal(staffAt(db, 'rod', 2, 'lance').way, null); assert.equal(staffAt(db, 'rod', 3, 'lance').strike.damage > staffAt(db, 'rod', 3, 'fork').strike.damage, true);
  const camp = C.createCamp(db); camp.staffs.horn = 3; assert.equal(C.staffWay(db, camp, 'horn'), 'deep'); C.chooseWay(db, camp, 'horn', 'tide'); assert.equal(C.staffWay(db, camp, 'horn'), 'tide');
  C.chooseWay(db, camp, 'horn', 'nonsense'); assert.equal(C.staffWay(db, camp, 'horn'), 'tide');
});

test('an older save: its staff keeps its level, only as many come along as it leads, what was found stays', () => {
  const camp = C.createCamp(db); camp.animals.push({ ...camp.animals[0], id: 9, species: 'puddleSlug', known: { '0060': { pure: true } } }); camp.party = [camp.animals[0].id, 9]; camp.staff = 'rod'; camp.staffs = { oak: 3, rod: 2 }; delete camp.ways;
  const back = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp; assert.deepEqual(back.party.length, 1); assert.equal(back.staffs.rod, 2); assert.deepEqual(back.ways, {}); assert.ok(back.animals[1].known['0060']);
});
