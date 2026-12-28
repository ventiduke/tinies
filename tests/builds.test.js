// One creature, one staff (COMBAT.md, src/core/trip/abilities.js): what each can do, when it learns it, and what a
// better staff brings. Every ability is tried once in a real trip, with foes standing where it matters.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { staffAt, learnedAt } from '../src/core/trip/abilities.js';
import { inside } from '../src/core/solids.js';
import { energyOf } from '../src/game/trip/energy.js';
import { everyNest, loadDb } from './helpers.js';

const db = everyNest(loadDb()), B = db.builds, STEP = 1 / 60;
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
  const texts = [...B.creatures.flatMap((c) => [c.line, c.needs, ...[...c.abilities, c.special].map((a) => a.line)]), ...db.trip.forms.flatMap((f) => [f.line, f.twist.line]), ...B.staffs.flatMap((s) => [s.line, s.strike.does, ...[...s.abilities, ...(s.ways || [])].map((a) => a.line)])];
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

test('caller: small ones come back, a hive sends more, and a foe stung often enough changes sides', () => {
  const w = out('bee', 'horn', { level: 4 }), small = () => w.F.units.filter((u) => u.minion && !u.dead); w.run(1); assert.equal(small().length, 2); assert.equal(w.mode.friends.bodies(w.g).length, 1, 'they are no bodies of it');
  small()[0].dead = true; w.run(0.2); assert.equal(small().length, 1); w.run(5); assert.equal(small().length, 2, 'the one that fell came back');
  crowd(w, 5, 3); w.run(3); assert.ok(w.shown('hive')); assert.ok(small().length > 2);
  const v = out('bee', 'horn', { level: 5 }); crowd(v, 5, 2.5); let turned = null; for (let i = 0; i < 40 && !turned; i++) { v.run(0.25); turned = v.F.foes.find((f) => f.turned); } assert.ok(turned, 'somebody changed sides');
  const hp = turned.hp, others = v.F.foes.filter((f) => f !== turned); v.F.hurtFoe(turned, 50, {}); assert.equal(turned.hp, hp, 'nobody harms it'); v.run(2); assert.ok(others.some((f) => f.hp < 500)); v.run(12); assert.ok(!turned.turned, 'only for a while');
});

test('torch: fire along the ground, and what burns burns hotter', () => {
  const w = out('puddleSlug', 'torch'), f = w.foe('brute', 0, 5, { hp: 2000, max: 2000 }), far = w.foe('brute', 9, 0, { hp: 2000, max: 2000 }); w.p.yaw = 0; w.F.command('fireLine'); w.run(0.7); assert.ok(f.hp < 1990 && f.status.burning); assert.equal(far.status.burning, undefined);
  assert.ok(w.sim.zones.filter((z) => z.statusId === 'burning').length >= 4); const hp = f.hp; w.F.command('stoke'); w.run(0.4); assert.ok(hp - f.hp > 10, "even through its guard");
});

test('sling: a stone carries what was thrown last, one throw counts twice, and bait draws them', () => {
  const w = out('emberMite', 'sling'), f = w.foe('brute', 0, 7, { hp: 5000, max: 5000 }); w.p.yaw = 0; w.mode.bag.items.push({ kind: 'thing', id: 'marshWater', n: 2 }); const A = w.mode.abilities;
  w.F.command('double'); w.run(0.6); assert.ok(A.twice > 0); assert.ok(w.mode.act.toss(0)); assert.equal(A.twice, 0); w.run(0.9); assert.equal(A.last.id, 'marshWater'); f.status = {}; f.rest = 0; w.sim.focus = f; w.F.sight = f; assert.ok(A.attack()); w.run(0.5); assert.ok(f.status.wet || w.F.react > 0, 'the stone was wet');
  const b = out('emberMite', 'sling'), all = crowd(b, 5, 6); b.F.command('bait'); b.run(1); assert.equal(b.F.baits.length, 1); b.run(0.5); assert.ok(all.filter((x) => x.target === b.F.baits[0]).length >= 3); b.run(8); assert.equal(b.F.baits.length, 0);
});

test('bell: it rings with what the friend puts on, shields it, and takes its fear', () => {
  const w = out('gnasherGrub', 'bell'), f = w.foe('brute', 0, 2.5, { hp: 2000, max: 2000 }); w.g.def.rate = 0; assert.ok(w.mode.abilities.attack()); assert.ok(f.status.toxic);
  w.F.command('guard'); w.run(0.4); const u = w.body(); assert.ok(u.ward); assert.equal(w.F.onHarm(u, 5, null), 0); u.stun = 2; w.run(0.1); assert.ok(!(u.stun > 0)); w.run(8); assert.ok(!w.body().ward);
  w.F.command('noFear'); w.run(0.4); assert.ok(w.F.brave > 0);
  const a = out('emberMite', 'bell', { way: 'answer' }); a.foe('brute', 0, 2.5); a.F.cooldowns.special = 5; a.mode.abilities.attack(); assert.ok(a.F.cooldowns.special < 5);
});

test('sneaking: they notice much later, later still from behind, and friends leave them alone', () => {
  const seen = (setup) => { const w = out('emberMite'); w.F.foes.length = 0; const f = w.foe('shard', 0, 6, { hp: 500, max: 500 }); f.hunt = false; f.yaw = 3.14; setup(w, f); w.run(1.2); return f.hunt; };
  assert.ok(seen(() => {})); assert.ok(seen((w, f) => { w.mode.act.sneak(); f.pos[2] = w.p.pos[2] + 3; f.home = f.pos.slice(); }), 'right before its nose'); assert.ok(!seen((w, f) => { w.mode.act.sneak(); f.yaw = 0; f.pos[2] = w.p.pos[2] + 3; f.home = f.pos.slice(); for (const u of w.F.units) u.pos = [w.p.pos[0], 0, w.p.pos[2] - 1.5]; }), 'behind its back');
  const w = out('emberMite'); w.mode.act.sneak(); assert.ok(w.p.sneak); w.run(0.5, { forward: 1 }); const v = Math.hypot(w.p.vel[0], w.p.vel[2]); assert.ok(v < db.tuning.player.walkSpeed * 0.7); w.run(0.3, { forward: 1, sprint: true }); assert.ok(!w.p.sneak, 'nobody runs quietly');
});

/** A trip beside the nest in the tall grass, its guards far off and looking away. */
function atNest(species, staff = 'oak', id = 'tallGrass') {
  const camp = C.createCamp(db); camp.animals = [{ ...camp.animals[0], id: 1, species, start: 5 }, { ...camp.animals[0], id: 2, species: 'bee' }]; camp.party = [1]; camp.staffs = { [staff]: 3 }; camp.staff = staff;
  const sim = createSim(db, { seed: 4, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field, site = mode.sites.find((s) => s.id === id), p = sim.player, n = site.nest; mode.raidIn = 1e9;
  F.foes = [n, F.addFoe('shard', [n.pos[0], 0, n.pos[2] + 10])]; F.foes[1].yaw = 0; p.pos = [n.pos[0], 0, n.pos[2] - n.radius - 1.3]; for (const u of F.units) u.pos = [p.pos[0] - 1, 0, p.pos[2] - 1]; mode.act.sneak();
  return { sim, mode, F, site, p, n, guard: F.foes[1], run: (s) => { for (let t = 0; t < s; t += STEP) sim.step(STEP, { yaw: p.yaw, pitch: p.pitch }); } };
}
/** The way to a nest that nobody can see, as places to walk to, or null. Looked for on a grid around it. */
function unseenWay(sim, mode, site) {
  const n = site.nest, G = 0.8, N = 32, S = db.trip.sneak, at = (i, j) => [n.pos[0] + i * G, 0, n.pos[2] + j * G], off = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), from = new Map(), line = [];
  const guards = mode.field.foes.filter((f) => !f.dead && !f.def.still && !f.asleep && off(f.pos, n.pos) < 32), free = (i, j) => { const q = at(i, j); return !inside(sim.solids, q, 0.35) && guards.every((f) => off(f.pos, q) > f.def.sees * mode.sneak.share(f, q) + 0.35); };
  const add = (i, j, k) => { const key = `${i},${j}`; if (Math.abs(i) > N || Math.abs(j) > N || from.has(key) || !free(i, j)) return; from.set(key, k); line.push([i, j]); };
  for (let i = -N; i <= N; i++) for (const e of [-N, N]) { add(i, e, null); add(e, i, null); }
  for (let h = 0; h < line.length; h++) { const [i, j] = line[h]; if (off(at(i, j), n.pos) - n.radius < S.reach - 0.1) { const way = []; for (let k = `${i},${j}`; k; k = from.get(k)) way.unshift(at(...k.split(',').map(Number))); return way; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(i + a, j + b, `${i},${j}`); }
  return null;
}
test('there is a way to most nests that nobody sees, and it can be walked with a friend', () => {
  let ways = 0, all = 0, taken = 0, walked = 0;
  for (const time of ['day', 'night']) for (const seed of [1, 2]) {
    const start = () => { const camp = C.createCamp(db), sim = createSim(db, { seed, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time }); mode.raidIn = 1e9; for (let i = 0; i < 20; i++) sim.step(STEP, { yaw: 0, pitch: 0 }); sim.player.sneak = true; mode.field.sinceAttack = 99; return { sim, mode }; };
    for (let k = 0; k < 5; k++) {
      const { sim, mode } = start(), site = mode.sites[k], p = sim.player, way = unseenWay(sim, mode, site); all += 1; if (!way) continue; ways += 1; walked += 1;
      p.pos = [way[0][0], 0, way[0][2]]; for (const u of mode.field.units) u.pos = [p.pos[0], 0, p.pos[2]]; let i = 1;
      for (let t = 0; t < 60 && i < way.length; t += STEP) { const yaw = Math.atan2(way[i][0] - p.pos[0], way[i][2] - p.pos[2]); sim.step(STEP, { forward: 1, yaw, pitch: 0 }); if (!p.sneak && p.onGround) mode.act.sneak(); if (Math.hypot(way[i][0] - p.pos[0], way[i][2] - p.pos[2]) < 0.35) i += 1; }
      if (mode.near()?.nest === site && !mode.field.foes.some((f) => f.hunt && !f.dead)) { mode.act.gather(); taken += 1; }
    }
  }
  assert.ok(ways >= all * 0.8, `${ways} of ${all}`); assert.ok(taken >= walked * 0.7, `${taken} of ${walked} walked unseen`); console.log(`      ${ways} of ${all} nests have a way, ${taken} walked unseen`);
});

test('a sleeping nest: whoever it holds can be freed without a fight, once, and then it wakes', () => {
  const w = atNest('emberMite'); w.run(0.3); const near = w.mode.near(); assert.equal(near.nest, w.site); assert.equal(w.mode.sneak.sleeping(w.site), true); w.mode.act.gather(); assert.equal(w.site.captive.captive, 'free'); assert.ok(!w.n.dead);
  assert.ok(!w.mode.near()?.nest, 'only once'); w.run(3); assert.ok(w.n.roused > 0 && w.guard.hunt, 'it woke them'); w.F.hurtFoe(w.n, 1e6, {}); assert.notEqual(w.site.captive.captive, 'held');
  const v = atNest('emberMite', 'oak', 'sunlitClearing'), hearts = v.site.hearts; v.run(0.3); v.mode.act.gather(); assert.equal(v.site.hearts, hearts - 1); assert.equal(v.mode.bag.items.find((i) => i.id === 'heartstone')?.n, 1);
  const awake = atNest('emberMite'); awake.p.sneak = false; awake.run(0.3); assert.ok(!awake.mode.near()?.nest, 'not when it is awake');
});

test('a friend that has no evolutions gets by without them', () => {
  const some = loadDb(); delete some.mountain.kind.bee; assert.deepEqual(C.library(some, { species: 'bee', known: {} }), []);
  const camp = C.createCamp(some); camp.stores = { ash: 3 }; camp.learn.fresh = true; C.unlock(some, camp, 'bee'); delete camp.animals[1].guest; assert.deepEqual(C.ideas(some, camp).stones, [1], 'the stones only call who can learn there');
});

const thing = (w, id, x, z, n = 1) => { const f = { id, n, pos: [w.p.pos[0] + x, 0, w.p.pos[2] + z], taken: false, seed: 900 + w.F.finds.length }; w.F.finds.push(f); return f; };
test('finder: it runs to what lies about and brings it, and one more', () => {
  const w = out('fox', 'oak', { level: 1 }); w.F.finds.length = 0; const f = thing(w, 'ash', 6, 6, 2); w.run(0.3); assert.ok(f.tagged); assert.ok(w.mode.drone.longer > 1); assert.equal(w.mode.abilities.errand(w.g).what, 'fetch');
  w.run(5); assert.ok(f.taken); assert.equal(w.mode.bag.items.find((i) => i.id === 'ash').n, 3); assert.equal(w.mode.abilities.errand(w.g), null);
  const far = thing(w, 'stoneDust', 0, 30); w.p.yaw = 0; w.p.pitch = -0.12; w.run(1); assert.equal(w.mode.abilities.errand(w.g), null, 'too far off to go by itself'); assert.equal(w.mode.abilities.pointed(), far);
  w.F.command('attack'); w.run(0.8); assert.equal(w.mode.abilities.errand(w.g)?.id, 'stoneDust', 'Get it sends it there'); w.run(14); assert.ok(w.mode.bag.items.some((i) => i.id === 'stoneDust'));
});
test('finder: it lays down what does not fit, and drops everything when somebody comes', () => {
  const w = out('fox', 'oak', { level: 1 }); w.F.finds.length = 0; w.mode.bag.slots = 0; thing(w, 'ash', 4, 3); w.run(5); assert.equal(w.F.finds.filter((f) => !f.taken && f.id === 'ash').length, 1); assert.equal(w.mode.abilities.errand(w.g), null, 'and does not try again at once');
  const v = out('fox', 'oak', { level: 1 }); v.F.finds.length = 0; const f = thing(v, 'ash', 9, 9); v.run(0.3); v.foe('wolf', 3, 0); v.run(0.2); assert.equal(v.mode.abilities.errand(v.g), null); assert.ok(!f.taken);
});
test('finder: it digs up food while nobody is after you, and empties a nest that sleeps', () => {
  const w = out('fox', 'oak', { level: 3 }); w.F.finds.length = w.F.morsels.length = 0; const ate = w.F.eaten; w.run(5); assert.ok(w.shown('dugUp')); assert.ok(w.F.eaten + w.F.morsels.length > ate, 'food came up');
  const v = out('fox', 'oak', { level: 3 }); v.foe('brute', 0, 9, { hp: 900, max: 900 }); v.run(3); assert.ok(!v.shown('dugUp'), 'not in a fight');
  const n = atNest('fox', 'oak', 'marsh'), hearts = n.site.hearts; n.F.finds.length = 0; let gone = 0; n.F.foes[1].def = { ...n.F.foes[1].def, sees: 0 }; for (let k = 0; k < 40 && !n.n.dead; k++) { n.run(0.5); if (n.site.hearts < hearts) gone += 1; }
  assert.ok(gone); assert.equal(n.site.hearts, 0); assert.equal(n.site.captive.captive, 'free'); assert.ok(n.n.dead, 'an empty nest goes out'); assert.equal(n.mode.goal.done, 1); assert.ok(!n.guard.hunt, 'and nobody noticed');
});
test('finder: it takes something off a foe, and digs if there is none', () => {
  const v = out('fox'), b = v.foe('brute', 0, 4, { hp: 900, max: 900 }), n = v.F.finds.length; v.F.command('special'); v.run(1.1); assert.ok(v.F.finds.length > n && b.robbed); assert.ok(b.hp < 900);
  const w = out('fox', 'oak', { level: 1 }); w.F.finds.length = 0; w.F.command('special'); w.run(1.6); assert.ok(w.shown('dugUp'));
});
test('quiet play feeds a friend too: berries, new places, and taking things from nests', () => {
  const w = out('emberMite', 'oak', { level: 1 }), before = w.g.xp; w.F.finds.length = w.F.morsels.length = 0; thing(w, 'berries', 0.5, 0.5); w.mode.act.gather(); assert.ok(w.g.xp >= before + db.trip.forage.berries); assert.ok(!w.mode.bag.items.some((i) => i.id === 'berries'), 'they are eaten, not carried');
  const c = w.mode.world.around(0, 0, 260).find((q) => q.mark && !q.mark.boss), xp = w.g.xp, level = w.g.level; w.p.pos = [c.at[0], 0, c.at[1]]; w.run(0.2); assert.ok(w.heard.some((e) => e.what === 'place' && e.name === c.mark.name)); assert.ok(w.g.level > level || w.g.xp > xp); const n = w.mode.visited.size; w.run(0.5); assert.equal(w.mode.visited.size, n, 'once for each');
  const s = atNest('emberMite'), x0 = s.mode.friends.groups[0].xp; s.run(0.3); s.mode.act.gather(); assert.ok(s.mode.friends.groups[0].xp > x0 || s.mode.friends.groups[0].level > 5);
});
test('hunters do not find somebody who goes quietly, and leave again', () => {
  const w = out('emberMite'); w.F.foes.length = 0; w.mode.act.sneak(); w.mode.raidIn = 0.05; w.run(0.3); const l = w.F.foes.filter((f) => f.raider); assert.ok(l.length); assert.ok(l.every((f) => !f.hunt)); assert.ok(w.heard.find((e) => e.what === 'raid').lost);
  for (const u of w.F.units) u.dead = true; w.p.pos = [w.p.pos[0] + 60, 0, w.p.pos[2]]; w.run(db.trip.sneak.search + 1); assert.ok(l.every((f) => f.leaves || f.dead)); const v = out('emberMite'); v.F.foes.length = 0; v.mode.raidIn = 0.05; v.run(0.3); assert.ok(v.F.foes.filter((f) => f.raider).every((f) => f.hunt));
});
test('the screen can tell who hits, whom a strike would reach, and who hurt you', () => {
  const w = out('emberMite', 'oak'), a = w.foe('brute', 0, 2.4, { hp: 900, max: 900 }), b = w.foe('brute', 0, 9, { hp: 900, max: 900 }), it = staffAt(db, 'oak', 1).strike; w.p.face = 0; a.stun = b.stun = 9; w.run(0.05); assert.deepEqual(w.F.wouldHit(it).foes, [a]);
  w.heard.length = 0; w.mode.act.attack(); const mine = w.heard.filter((e) => e.what === 'hit' && e.by === 'you'); assert.equal(mine.length, 1); assert.equal(mine[0].id, a.id); w.run(2); assert.ok(w.heard.some((e) => e.what === 'hit' && e.by === 'friend')); assert.ok(w.F.tally.you > 0 && w.F.tally.friend > 0);
  const v = out('emberMite', 'rod'), c = v.foe('brute', 0, 12, { hp: 900, max: 900 }), far = v.foe('brute', 0, 40, { hp: 900, max: 900 }); v.p.yaw = 0; v.p.pitch = -0.12; assert.deepEqual(v.F.wouldHit(staffAt(db, 'rod', 1).strike).foes, [c]); c.dead = true; assert.deepEqual(v.F.wouldHit(staffAt(db, 'rod', 1).strike).foes, []); assert.ok(far);
  const h = out('emberMite'); h.F.units.length = 0; h.p.safe = 0; const s = h.foe('shard', 0.6, 0.3); h.run(1.5); const hurt = h.heard.find((e) => e.what === 'meHurt'); assert.ok(hurt.damage > 0 && hurt.from && hurt.why === 'shard' && hurt.share > 0); assert.ok(s);
});

test('veil: hidden until one strikes, smoke shakes them off, and it goes deep in prey', () => {
  const w = out('emberMite', 'veil'), l = crowd(w, 4, 5); w.F.command('hide'); w.run(1.2); assert.ok(w.mode.sneak.hidden > 0); assert.ok(l.every((f) => !f.target), 'they lost you'); w.mode.act.attack(); w.run(0.1); assert.equal(w.mode.sneak.hidden, 0);
  const s = out('emberMite', 'veil'), m = crowd(s, 4, 4); s.F.command('smoke'); s.run(0.4); assert.ok(m.filter((f) => !f.hunt && f.stun > 0).length >= 3);
  const stab = (stun) => { const v = out('puddleSlug', 'veil'), f = v.foe('brute', 0, 2, { hp: 2000, max: 2000 }); f.hunt = true; f.def = { ...f.def, guard: 0 }; f.stun = stun; const hp = f.hp; v.mode.act.attack(); return hp - f.hp; }; assert.ok(stab(3) > stab(0) * 1.5);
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

test('the energy of a friend shows what has to recharge, and is full when it is ready', () => {
  const parts = (w) => energyOf(w.mode, w.g), ids = (w) => parts(w).map((q) => q.id);
  for (const id of Object.keys(B.creature)) for (const level of [1, 5]) { const w = out(id, 'oak', { level }); assert.equal(ids(w).at(-1), 'special', id); assert.ok(parts(w).every((q) => q.k >= 0 && q.k <= 1), id); }
  const w = out('frostSnail', 'oak', { level: 1 }); assert.deepEqual(ids(w), ['special'], 'cold air is always there'); w.g.level = w.g.best = 5; w.run(0.1); assert.deepEqual(ids(w), ['freezeOne', 'iceRing', 'special']); assert.deepEqual(parts(w).map((q) => q.k), [1, 1, 1]);
  w.foe('shard', 0, 2, { hp: 500, max: 500 }); w.run(1); const k = parts(w)[0].k; assert.ok(k < 0.3, 'spent when it freezes somebody'); w.run(2); assert.ok(parts(w)[0].k > k, 'and it comes back');
  w.F.cooldowns.special = w.F.orders.find((o) => o.id === 'special').cooldown / 2; assert.ok(Math.abs(parts(w).at(-1).k - 0.5) < 0.01); w.g.out = true; assert.ok(parts(w).every((q) => q.k === 0));
});

test('berries mend the player a little, and more with the sickle', () => {
  const eat = (staff, hp) => { const w = out('emberMite', staff); w.F.foes.length = w.F.finds.length = w.F.morsels.length = 0; w.p.rt.hp = hp; w.heard.length = 0; thing(w, 'berries', 0.5, 0.5); w.mode.act.gather(); return [w.p.rt.hp - hp, w.heard.filter((e) => e.what === 'mended' && e.why === 'berries')]; };
  const [oak, told] = eat('oak', 40); assert.equal(oak, db.trip.berryMends); assert.equal(oak, 5); assert.equal(told.length, 1); assert.equal(told[0].much, 5); assert.ok(eat('sickle', 40)[0] > oak);
  const max = out('emberMite').p.rt.maxHp; assert.equal(eat('oak', max - 2)[0], 2, 'never more than whole'); assert.equal(eat('oak', max)[1].length, 0, 'and says nothing if there was nothing to mend');
});
test('the torch: what it fells mends the player, but not what a friend fells or a nest hatches', () => {
  const M = B.staff.torch.strike.mends, name = db.modes.item.torch.name;
  const fell = (kind, how, staff = 'torch') => { const w = out('emberMite', staff), f = w.foe(kind, 0, 3); w.p.rt.hp = 40; how(w, f); assert.ok(f.dead); return w.p.rt.hp - 40; };
  const by = (who) => (w, f) => w.F.hurtFoe(f, 1e5, { who, from: w.p.pos }); assert.equal(fell('shard', by(name)), M.small); assert.equal(fell('brute', by(name)), M.large); assert.ok(M.small < M.large && M.large < 6, 'only a little');
  assert.equal(fell('shard', by('Ember Mite')), 0); assert.equal(fell('shard', by(db.modes.item.oak.name), 'oak'), 0, 'other staffs do not');
  assert.equal(fell('shard', (w, f) => { f.fresh = 0; f.nest = 1; by(name)(w, f); }), 0, 'nobody can live beside a nest');
  assert.equal(fell('shard', (w, f) => { w.F.touch(f, 'burning', 1, false, null, name); w.F.hurtFoe(f, 1e5, { quiet: true }); }), M.small, 'burning down counts');
});
