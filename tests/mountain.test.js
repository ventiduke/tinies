// How creatures evolve: a map between three pures, floors above it, a library, and a pack of ten.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createRng } from '../src/core/rng.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import * as M from '../src/core/trip/mountain.js';
import { bodyAt, friendDef, foodFor, gainAt } from '../src/core/trip/friends.js';
import { skillsOf } from '../src/core/trip/abilities.js';
import { loadDb } from './helpers.js';

const db = loadDb(), T = db.trip, P = db.mountain.pack, kinds = db.mountain.kinds.map((k) => k.id), EM = 'emberMite';
const power = (species, key) => { const d = friendDef(db, species, `${species}/${key}`); return d.hp * d.damage * d.rate; }, avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/** A trip with a pack: `pack` is evolutions, everyone in `party` starts at `start`. */
function trip({ pack = [], party = [EM], start = 1, seed = 5 } = {}) {
  const camp = C.createCamp(db); camp.party = party.map((s) => (camp.animals.find((a) => a.species === s) || C.unlock(db, camp, s)).id); camp.staffs.oak = 3; for (const a of camp.animals) a.start = start; camp.pack = pack;
  const sim = createSim(db, { seed, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, {}); mode.field.foes.length = 0; mode.raidIn = 1e9;
  return { camp, sim, mode, H: mode.friends, F: mode.field, run: (s) => { for (let t = 0; t < s; t += 1 / 60) sim.step(1 / 60, {}); }, grow: (g, to) => { while (g.level < to) mode.friends.feed(foodFor(db, g.level)); sim.step(1 / 60, {}); } };
}

test('every kind has 84 fields on seven floors, each with a name of its own', () => {
  for (const id of kinds) {
    const k = M.kindOf(db, id), all = k.floors.flat(); assert.deepEqual(k.floors.map((f) => f.length), [28, 21, 15, 10, 6, 3, 1]); assert.equal(new Set(all).size, 84);
    const names = all.map((key) => M.evolution(db, `${id}/${key}`).name); assert.equal(new Set(names).size, 84, id); assert.ok(names.every((n) => !/undefined|null/.test(n)));
    assert.equal(M.evolution(db, `${id}/${k.pures[0]}`).name, db.species[id].name); assert.equal(M.evolution(db, `${id}/${k.pures[1]}`).name, T.form[k.forms[1]].name);
  }
});

test('each floor is harder to reach than the one below, and stronger', () => {
  for (const id of kinds) { const k = M.kindOf(db, id), strong = k.floors.map((f) => avg(f.map((key) => power(id, key)))); for (let f = 1; f < 7; f++) assert.ok(strong[f] > strong[f - 1], `${id}: floor ${f} is stronger (${strong.map((x) => Math.round(x))})`); }
  const rng = createRng(3), up = [];
  for (let f = 0; f < 6; f++) { const from = M.kindOf(db, EM).gems[f]; let n = 0; for (let i = 0; i < 1500; i++) { const to = M.attempt(db, EM, from, 'heartstone', rng); if (to && M.floorOf(db, EM, to) > f) n += 1; } up.push(n / 1500 / M.climbFrom(db, EM, from).stones); }
  for (let f = 1; f < 6; f++) assert.ok(up[f] < up[f - 1] * 0.8, `what a heartstone lifts: ${up.map((x) => x.toFixed(3))}`); assert.ok(up[5] > 0, 'the peak is not out of reach'); assert.equal(M.climbFrom(db, EM, '0006'), null);
});

test('what lies on a field is the same for everybody, and lies between the pures', () => {
  const other = loadDb(); for (const id of kinds) for (const key of M.kindOf(db, id).floors.flat()) assert.deepEqual(M.evolution(other, `${id}/${key}`), M.evolution(db, `${id}/${key}`));
  for (const id of kinds) { const k = M.kindOf(db, id); k.gems.forEach((gem, f) => { const e = M.evolution(db, `${id}/${gem}`); assert.ok(e.gem); assert.equal(M.floorOf(db, id, gem), f); assert.ok(power(id, gem) > avg(k.floors[f].map((key) => power(id, key))) || f === 6, `${gem} is better than most`); }); }
  const half = M.evolution(db, `${EM}/0330`), pure = M.evolution(db, `${EM}/0060`); assert.equal(half.knacks[0].kind, pure.knacks[0].kind); assert.equal(half.knacks[0].much, 'some'); assert.equal(pure.knacks[0].damage, T.form.furnaceMite.knack.damage);
  assert.ok(M.evolution(db, `${EM}/0204`).knacks.some((k) => k.lent), 'high up it borrows the trick of another kind'); assert.ok(!M.evolution(db, `${EM}/2130`).knacks.some((k) => k.lent));
});

test('a try goes some of the way to what was shown, and hardly ever up', () => {
  const rng = createRng(8), land = {}; let none = 0; for (let i = 0; i < 2000; i++) { const to = M.attempt(db, EM, '0600', 'stoneDust', rng); if (!to) none += 1; else land[to] = (land[to] || 0) + 1; }
  assert.ok(Math.abs(none / 2000 - (1 - db.mountain.show.learn)) < 0.04); const keys = Object.keys(land), heavy = keys.reduce((n, k) => n + land[k] * +k[2], 0) / (2000 - none); assert.ok(heavy > 1.2 && heavy < 3.5, `matter ${heavy}`);
  assert.ok(keys.filter((k) => +k[3]).reduce((n, k) => n + land[k], 0) / 2000 < 0.12); for (const k of keys) assert.equal([...k].reduce((n, x) => n + +x, 0), 6);
});

test('at the stones: one find, three tries, and what it learned is kept with how it got there', () => {
  const camp = C.createCamp(db, 77), a = camp.animals[0]; camp.stores = { ash: 1, stoneDust: 2, heartstone: 2 };
  assert.equal(C.showIt(db, camp, a.id, '1320', 'ash'), null, 'it can only start from what it knows'); assert.equal(C.showIt(db, camp, a.id, '0600', 'marshWater'), null, 'none left'); assert.equal(C.canLearn(db, camp, a.id, '0600', 'basket'), false);
  const twin = structuredClone(camp), got = C.showIt(db, camp, a.id, '0600', 'stoneDust'); assert.equal(got.length, 3); assert.equal(camp.stores.stoneDust, 1); assert.deepEqual(C.showIt(db, twin, a.id, '0600', 'stoneDust'), got, 'decided by the save: loading it again changes nothing');
  let key = null; for (let i = 0; i < 9 && !key; i++) { camp.stores.stoneDust = 1; key = C.showIt(db, camp, a.id, '0600', 'stoneDust').find((r) => r?.isNew && M.pureAt(db, EM, r.key) < 0)?.key; }
  assert.deepEqual(a.known[key], { from: '0600', find: 'stoneDust' }); assert.deepEqual(C.recipe(db, a, key), { from: '0600', steps: [{ key, find: 'stoneDust' }] });
  assert.deepEqual(C.showCost(db, a, '0600', 'heartstone'), { heartstone: 1 }); a.known['0204'] = { from: key, find: 'ash' }; assert.deepEqual(C.showCost(db, a, '0204', 'heartstone'), { heartstone: 5 }); assert.equal(C.canLearn(db, camp, a.id, '0204', 'heartstone'), false);
  assert.deepEqual(C.library(db, a)[0], '0600'); assert.equal(C.library(db, a).at(-1), '0204');
  const back = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp; assert.deepEqual(back, camp);
});

test('the pack: ten cards, three of the same, plain ones fill it by themselves', () => {
  const camp = C.createCamp(db), a = camp.animals[0]; for (const k of ['1320', '1410', '0330', '2310']) a.known[k] = { from: '0600', find: 'ash' };
  assert.equal(C.whyNotPack(db, camp, a.id, '0600'), 'plain'); assert.equal(C.whyNotPack(db, camp, a.id, '0060'), 'no'); for (let i = 0; i < 3; i++) assert.ok(C.packEvolution(db, camp, a.id, '1320')); assert.equal(C.whyNotPack(db, camp, a.id, '1320'), 'same');
  for (const k of ['1410', '0330']) for (let i = 0; i < 3; i++) C.packEvolution(db, camp, a.id, k); assert.ok(C.packEvolution(db, camp, a.id, '2310')); assert.equal(C.whyNotPack(db, camp, a.id, '2310'), 'full');
  assert.ok(C.unpack(camp, `${EM}/1320`)); assert.equal(camp.pack.length, 9); a.form = `${EM}/1410`; assert.ok(C.letGo(db, camp, a.id, '1410')); assert.equal(camp.pack.length, 6); assert.equal(a.form, null); assert.ok(!C.letGo(db, camp, a.id, '0600'));
});

test('on a trip everyone starts plain, chooses at every other level, and the same again is stronger', () => {
  const id = `${EM}/0060`, w = trip({ pack: [id, id, id] }), [g] = w.H.groups; w.camp.animals[0].form = id; assert.equal(g.def.form, null); assert.equal(g.def.path, 'split');
  w.grow(g, 2); for (let i = 0; i < 9 && !g.hand; i++) g.owed = 1, w.run(0.02); assert.equal(g.hand.length, P.shown); assert.deepEqual(w.H.offer(g), g.hand, 'the same cards until it has chosen'); assert.equal(w.H.bodies(g).length, 2);
  const u = w.F.units[0]; u.hp = u.max / 2; w.F.units[1].hp = w.F.units[1].max / 2; assert.ok(w.mode.act.choose(g, g.hand.indexOf(id)));
  assert.equal(g.def.form, id); assert.equal(g.def.path, 'grow'); w.run(0.1); assert.equal(w.H.bodies(g).length, 1, 'it takes the other path'); assert.ok(Math.abs(w.H.health(g) - 0.5) < 0.05, 'and is as hurt as before'); assert.ok(!g.out); assert.ok(w.sim.agents.some((a) => a.form === id));
  const one = g.def.hp; w.grow(g, 3); assert.ok(!g.hand && !g.owed, 'level 3 brings an ability instead'); w.grow(g, 4); for (let i = 0; i < 9 && !g.hand; i++) g.owed = 1, w.run(0.02); w.H.take(g, g.hand.indexOf(id)); assert.ok(Math.abs(g.def.hp / one - P.again) < 1e-6); assert.equal(g.cards, 2);
});

test('levels learned at home count, a level gained twice does not, and nobody is offered the cards of another', () => {
  const w = trip({ pack: [`${EM}/0060`, `${EM}/0060`, `${EM}/0060`, 'puddleSlug/0600', 'puddleSlug/0600', 'puddleSlug/0600'], party: [EM, 'puddleSlug'], start: 4 }), [a, b] = w.H.groups; assert.equal(a.owed, 2); w.run(0.1);
  for (const g of [a, b]) for (let n = 0; n < 3 && (g.hand || g.owed); n++) { for (const id of g.hand || []) assert.ok(!id || id.startsWith(g.species)); if (g.hand) w.H.take(g, Math.max(0, g.hand.findIndex(Boolean))); w.run(0.05); }
  assert.equal(a.owed + b.owed, 0); const u = trip({ pack: [`${EM}/0060`], start: 2 }), [g] = u.H.groups; g.owed = 0; g.hand = null; g.level = 1; u.grow(g, 2); assert.equal(g.owed, 0, 'it had that level before');
  const plain = trip({ start: 5 }); plain.run(0.1); assert.equal(plain.H.groups[0].hand, null, 'without a pack there is nothing to choose');
  const other = trip({ pack: ['puddleSlug/0600'], start: 5 }); other.run(0.1); assert.equal(other.H.groups[0].hand, null, 'cards of someone who stayed home');
});

test('every evolution can be played: all tricks and twists work on every kind', () => {
  for (const id of kinds) {
    const k = M.kindOf(db, id), all = [...k.pures.slice(1), ...k.gems, ...k.floors[4], ...k.floors[2].slice(0, 4)].map((key) => `${id}/${key}`);
    for (let n = 0; n < all.length; n += P.cards) { // ten cards to a trip, one after the other
      const pack = all.slice(n, n + P.cards), w = trip({ party: [id], pack, start: 5 }), [g] = w.H.groups; w.run(0.05); const f = w.F.addFoe('shard', [w.sim.player.pos[0], 0, w.sim.player.pos[2] + 3]); f.hp = f.max = 1e5;
      for (const card of pack) {
        g.owed = 1; g.hand = [card]; assert.ok(w.H.take(g, 0)); assert.equal(g.def.form, card); for (const q of g.def.knacks) assert.ok(db.mountain.tricks[q.kind], q.kind); w.F.cooldowns.special = 0; w.F.command('special'); w.run(0.8);
        for (const u of w.F.units) { assert.ok(Number.isFinite(u.hp) && (u.armor || 0) < 1); w.F.hurtUnit(u, 1e9); } w.run(0.1); if (g.out) w.H.feed(60);
      }
    }
  }
});

test('an evolution keeps its role, its three abilities and its special thing, and does one of them in its own way', () => {
  for (const id of kinds) {
    const k = M.kindOf(db, id), base = db.builds.creature[id], names = (d) => [d.role, d.special.name, ...d.abilities.map((a) => a.name)], changed = (d) => [...d.abilities, d.special].filter((a) => a.twist).map((a) => a.kind);
    assert.equal(skillsOf(db, id), base); for (const key of k.floors.flat()) assert.deepEqual(names(skillsOf(db, id, M.evolution(db, `${id}/${key}`).twists)), names(base));
    for (const i of [1, 2]) { const f = T.form[k.forms[i]], d = skillsOf(db, id, M.evolution(db, `${id}/${k.pures[i]}`).twists), a = [...d.abilities, d.special].find((x) => x.kind === f.twist.on); assert.deepEqual(changed(d), [f.twist.on], f.id); for (const [q, v] of Object.entries(f.twist.set)) assert.equal(a[q], v, `${f.id} ${q}`); }
    assert.notEqual(T.form[k.forms[1]].twist.on, T.form[k.forms[2]].twist.on, `${id}: its two forms differ`); assert.equal(changed(skillsOf(db, id, M.evolution(db, `${id}/${k.gems[0]}`).twists)).length, 2, 'the best has both');
  }
  const half = skillsOf(db, EM, M.evolution(db, `${EM}/0330`).twists), base = db.builds.creature[EM]; assert.ok(half.special.radius > base.special.radius && half.special.radius < T.form.furnaceMite.twist.set.radius, 'from a third it is halfway there');
});

test('on a trip the change is there at once: four little bees instead of two', () => {
  const w = trip({ party: ['bee'], pack: ['bee/0060'], start: 1 }), [g] = w.H.groups, small = () => w.F.units.filter((u) => u.minion && !u.dead).length; w.run(10); assert.equal(small(), 2);
  g.owed = 1; g.hand = ['bee/0060']; w.H.take(g, 0); w.run(12); assert.equal(small(), 4); assert.equal(g.def.name, 'Honey Queen'); assert.equal(w.mode.abilities.of(g).learned, 1);
});

test('levels take turns: abilities at 1, 3 and 5, a choice at 2, 4 and 6', () => { assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map((n) => gainAt(db, n)), ['ability', 'card', 'ability', 'card', 'ability', 'card', null]); });

test('something new from the wild calls the player to the stones, until they were there', () => {
  const camp = C.createCamp(db); assert.equal(C.canShowNow(db, camp), false); camp.learn.fresh = true; assert.ok(C.canShowNow(db, camp)); assert.deepEqual(C.ideas(db, camp).stones, [1]); camp.stores = { basket: 2 }; assert.equal(C.canShowNow(db, camp), false, 'food teaches nothing');
});

test('an older save keeps every form it bought, and brings the worn one along', () => {
  const camp = C.createCamp(db); delete camp.pack; delete camp.learn; camp.animals[0] = { id: 1, species: EM, form: 'furnaceMite', forms: ['furnaceMite'], start: 2, best: 4, trips: 6 }; camp.seen = [EM, 'furnaceMite'];
  const c = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp, a = c.animals[0]; assert.deepEqual(a.known, { '0060': { pure: true } }); assert.equal(a.forms, undefined); assert.equal(a.form, `${EM}/0060`); assert.deepEqual(c.pack, Array(3).fill(`${EM}/0060`)); assert.ok(C.whyNotEvolve(db, c, 1, 'furnaceMite') === 'done');
  assert.deepEqual(C.loadCamp(C.saveCamp(c, createJournal()), db).camp, c, 'and the next time nothing changes');
});

test('what was found out before evolution slept is still there', () => {
  const camp = C.createCamp(db); camp.animals[0].known = { '0060': { pure: true }, '1320': { from: '0600', find: 'ash' } }; camp.pack = [`${EM}/1320`]; camp.learn = { rolls: 9, fresh: true }; C.unlock(db, camp, 'bee');
  const c = C.loadCamp(C.saveCamp(camp, createJournal()), db).camp; assert.deepEqual(c.animals[0].known, camp.animals[0].known); assert.deepEqual(c.pack, camp.pack); assert.deepEqual(c.learn, camp.learn); assert.deepEqual(c.animals[1].known, {}); assert.ok(C.library(db, c.animals[1]).length === 1, 'and a bee from then can learn now');
});
