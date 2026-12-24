// The big wild: the same seed gives the same world, everything has its place, farther is harder, and
// old gates can be woken.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import { createWorld, placePiece } from '../src/core/trip/world.js';
import { keepOut, floorUnder, inside, solidGrid, wayOut } from '../src/core/solids.js';
import { createRng } from '../src/core/rng.js';
import * as C from '../src/core/trip/camp.js';
import { loadDb } from './helpers.js';

const db = loadDb(), L = db.lands, T = db.trip, S = L.cell, STEP = 1 / 60;
const every = (world, reach, run) => { for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) run(world.cell(i, j)); };
const plain = (c) => JSON.stringify([c.kind, c.at, c.turn, c.land?.id, c.mark?.id, c.solids, c.bushes]);
const d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const out = ({ seed = 4, wild = {}, time = 'day', setup = () => {} } = {}) => {
  const camp = C.createCamp(db, 77); Object.assign(camp.wild, wild); camp.trips = 3; setup(camp);
  const sim = createSim(db, { seed, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time });
  return { camp, sim, mode, F: mode.field, p: sim.player, go: (x, z) => { sim.player.pos = [x, 0, z]; mode.wilds.look(); }, run: (s, input = {}) => { for (let t = 0; t < s; t += STEP) sim.step(STEP, { yaw: sim.player.yaw, pitch: sim.player.pitch, ...input }); } };
};

test('the same seed gives the same world, whichever way you walk through it', () => {
  const a = createWorld(db, 5), b = createWorld(db, 5), c = createWorld(db, 6), seen = []; let other = 0, all = 0;
  every(a, 8, (x) => seen.push(plain(x)));
  for (let i = 7; i >= -8; i--) for (let j = 7; j >= -8; j--) { const k = (i + 8) * 16 + j + 8; assert.equal(plain(b.cell(i, j)), seen[k]); all += 1; if (plain(c.cell(i, j)) !== seen[k]) other += 1; }
  assert.ok(other > all * 0.95, 'another seed is another world');
});

test('the hand-made land stays as it is, in the middle', () => {
  const w = createWorld(db, 5), grid = w.solids();
  for (const [i, j] of [[-1, -1], [0, 0], [-1, 0], [0, -1]]) { const c = w.cell(i, j); assert.ok(c.middle); assert.equal(c.solids.length, 0); }
  for (const t of db.world.terrains) assert.equal(w.landAt([t.center[0], 0, t.center[1]]).id, t.id);
  for (const s of db.world.solids.filter((x) => x.top)) assert.ok(grid.near(...s.at).includes(s));
});

test('every square keeps its things inside, with room to walk between them, and neighbours differ', () => {
  for (const seed of [1, 2, 3]) {
    const w = createWorld(db, seed), kinds = {}, lands = new Set(), marks = new Set(); let same = 0, pairs = 0;
    every(w, 9, (c) => {
      kinds[c.kind] = (kinds[c.kind] || 0) + 1; if (c.middle) return;
      for (const s of [...c.solids, ...c.bushes]) assert.ok(s.at[0] > c.box[0] - 2 && s.at[0] < c.box[2] + 2 && s.at[1] > c.box[1] - 2 && s.at[1] < c.box[3] + 2, `${c.kind} ${s.kind} sticks out`);
      for (const t of c.trees) { if (c.radius) assert.ok(d2(t.at, c.at) > c.radius + 1); for (const o of c.trees) assert.ok(o === t || d2(o.at, t.at) >= L.trees.apart); }
      if (c.land) lands.add(c.land.id); if (c.mark) marks.add(c.mark.id);
      for (const [a, b] of [[1, 0], [0, 1]]) { const n = w.cell(c.i + a, c.j + b); if (c.land && n.land) { assert.notEqual(n.land.id, c.land.id); } if (c.mark && n.mark) { pairs += 1; if (n.mark.id === c.mark.id) same += 1; } }
    });
    assert.equal(lands.size, db.world.terrains.length); assert.equal(marks.size, L.marks.length + L.lairs.length, "every landmark and every lair"); assert.equal(same, 0, `${pairs} landmarks side by side`);
    assert.ok(kinds.land > kinds.mark && kinds.mark > kinds.gate && kinds.woods > 0, JSON.stringify(kinds));
  }
});

test('a piece can be turned and mirrored, and its walls with it', () => {
  const s = [{ kind: 'wall', at: [3, 1], half: [2, 0.4], turn: 0.3, top: 2 }], q = [4, 2.5], gap = (list, p) => wayOut(list[0], ...p).gap;
  for (const flip of [false, true]) for (const turn of [0, 0.9, 2.4]) {
    const m = flip ? -1 : 1, c = Math.cos(turn), n = Math.sin(turn), at = [10 + q[0] * m * c + q[1] * n, -5 - q[0] * m * n + q[1] * c];
    assert.ok(Math.abs(gap(placePiece(s, [10, -5], turn, flip), at) - gap(s, q)) < 1e-9);
  }
});

test('looking up solids by square gives the same answers as checking all of them', () => {
  const w = createWorld(db, 9), grid = w.solids(), all = db.world.solids.filter((s) => s.top), r = createRng(3);
  every(w, 4, (c) => all.push(...c.solids));
  for (let k = 0; k < 4000; k++) {
    const s = r.pick(all), pos = [s.at[0] + r.range(-4, 4), r.range(0, 2), s.at[1] + r.range(-4, 4)]; if (Math.max(Math.abs(pos[0]), Math.abs(pos[2])) > 230) continue;
    const a = pos.slice(), b = pos.slice(), size = r.range(0.2, 2.2); keepOut(all, a, size); keepOut(grid, b, size);
    assert.ok(d2([a[0], a[2]], [b[0], b[2]]) < 1e-6); assert.equal(floorUnder(all, pos), floorUnder(grid, pos)); assert.equal(!!inside(all, pos, 0.3), !!inside(grid, pos, 0.3));
  }
  assert.equal(solidGrid(() => []).near(1e6, -1e6).length, 0);
});

test('gates lie far apart and never too far, and farther from them is harder', () => {
  for (const seed of [1, 7, 30]) {
    const w = createWorld(db, seed), gates = new Set(), r = createRng(seed), seen = {}; every(w, 15, (c) => { if (c.gate) gates.add(c); });
    for (const a of gates) { assert.ok(d2(a.at, w.first.at) > 110); for (const b of gates) assert.ok(a === b || d2(a.at, b.at) > 110); }
    for (let k = 0; k < 500; k++) { const x = r.range(-800, 800), z = r.range(-800, 800), { d } = w.nearestGate(x, z), t = w.tierAt(x, z); assert.ok(d < 420); assert.ok(d >= t.from); seen[t.id] = (seen[t.id] || 0) + 1; }
    assert.equal(Object.keys(seen).length, L.tiers.length, JSON.stringify(seen));
    for (const s of T.sites) assert.equal(w.tierAt(...s.at).id, 'near', 'the land of the first gate is the easy one');
  }
});

test('two minutes in any direction, and there is always something worth stopping for', () => {
  for (const seed of [1, 2, 3]) for (let k = 0; k < 8; k++) {
    const w = createWorld(db, seed), a = k * 0.785; let last = 0;
    for (let s = 0; s < 720; s += 10) {
      const x = Math.sin(a) * s, z = -49 + Math.cos(a) * s;
      if (w.around(x, z, 45).some((c) => c.middle || ((['land', 'mark', 'gate', 'look', 'bank'].includes(c.kind)) && d2(c.at, [x, z]) < 45))) last = s;
      assert.ok(s - last <= 80, `seed ${seed}, way ${k}: nothing from ${last} to ${s} metres`);
    }
  }
});

test('squares fill as you come near, sleep behind you, and are as you left them', () => {
  const w = out(), land = w.mode.wilds, far = () => w.F.foes.length;
  const before = far(); assert.equal(w.mode.sites.filter((s) => s.square === 'middle').length, T.sites.length);
  const nest = w.mode.sites.find((s) => s.id === 'marsh').nest; nest.hp = 7; const finds = w.F.finds.filter((f) => land.keyAt(f.pos) === 'middle').length;
  w.go(0, 420); assert.ok(w.mode.sites.some((s) => s.square !== 'middle')); assert.ok(!w.F.foes.includes(nest), 'the middle sleeps'); assert.ok(far() < before * 3);
  assert.ok(w.F.foes.every((f) => d2([f.pos[0], f.pos[2]], [0, 420]) < 200));
  const sites = w.mode.sites.length; w.go(0, -49); assert.ok(w.F.foes.includes(nest)); assert.equal(nest.hp, 7); assert.equal(w.F.finds.filter((f) => land.keyAt(f.pos) === 'middle').length, finds);
  w.go(0, 420); assert.equal(w.mode.sites.length, sites, 'nothing is made twice'); assert.equal(new Set(w.F.finds.map((f) => f.seed)).size, w.F.finds.length);
});

test('what lives there changes with the trip, the land does not', () => {
  const a = out({ seed: 1 }), b = out({ seed: 2 }), at = (w) => { w.go(200, 200); return JSON.stringify(w.F.finds.map((f) => f.pos)); };
  assert.notEqual(at(a), at(b)); assert.equal(plain(a.mode.world.cell(4, 4)), plain(b.mode.world.cell(4, 4)));
});

test('far from a gate foes are tougher and there is more to bring home', () => {
  const w = out(), size = (id) => { let sum = 0, n = 0, hearts = 0; every(w.mode.world, 6, (c) => { if (!c.land || w.mode.world.tierAt(...c.at).id !== id) return; w.go(...c.at); for (const s of w.mode.sites.filter((q) => q.square === c.key)) { sum += s.nest.max / T.sites.find((q) => q.id === s.land).scale; hearts += s.hearts - T.sites.find((q) => q.id === s.land).hearts; n += 1; } }); return [sum / n, hearts / n]; };
  const [near, middle, far] = L.tiers.map((t) => size(t.id)); assert.ok(near[0] < middle[0] && middle[0] < far[0]); assert.ok(near[1] < middle[1] && middle[1] < far[1]);
});

const oldGate = (w) => { let best = null; every(w, 9, (c) => { if (c.gate && (!best || d2(c.at, [0, 0]) < d2(best.at, [0, 0]))) best = c; }); return best; };
test('an old gate is found, woken, brings you home, and is a way out from then on', () => {
  const w = out(), g = oldGate(w.mode.world); w.sim.wild.leftGate = true; w.go(g.at[0], g.at[1] - 12); w.F.foes.length = 0; w.mode.raidIn = 1e9; w.p.yaw = 0; w.run(0.1);
  const gate = w.mode.wilds.gates.find((x) => x.key === g.key); assert.ok(gate.known, 'seen on foot'); assert.ok(!gate.awake);
  w.p.pos = [g.at[0], 0, g.at[1]]; w.run(1); assert.equal(w.mode.state, 'play', 'a sleeping gate does nothing'); assert.ok(w.mode.near().gate);
  assert.ok(w.mode.act.gather()); w.run(0.1); assert.ok(w.F.foes.length > 5, 'they hear it'); for (let t = 0; t < T.ring.seconds / T.ring.inside + 0.5; t += 0.1) { w.F.foes.length = 0; w.run(0.1); } assert.equal(w.mode.state, 'home'); assert.equal(w.mode.result.way, 'oldGate');
  C.endTrip(db, w.camp, w.sim); assert.deepEqual(w.camp.wild.gates, [g.key]);
  assert.equal(C.startAt(w.camp, '99,99'), false); assert.ok(C.startAt(w.camp, g.key));
  const again = C.loadCamp(C.saveCamp(w.camp, createJournal()), db).camp, sim = createSim(db, { seed: 8, journal: createJournal() }), mode = C.beginTrip(db, again, sim, { time: 'day' });
  assert.ok(d2([sim.player.pos[0], sim.player.pos[2]], g.at) < 9); assert.ok(!mode.near()?.gate);
  sim.player.pos = [g.at[0], 0, g.at[1] + 14]; sim.step(STEP, {}); assert.equal(mode.state, 'play'); sim.player.pos = [g.at[0], 0, g.at[1]]; sim.step(STEP, {}); assert.equal(mode.state, 'home');
});

test('a save from before the big wild gets a land of its own, and keeps it', () => {
  const camp = C.createCamp(db); delete camp.wild; const text = C.saveCamp(camp, createJournal()), a = C.loadCamp(text, db).camp; assert.deepEqual(a.wild, C.loadCamp(text, db).camp.wild); assert.deepEqual(a.wild.gates, []);
});

test('landmarks are made of pieces that exist, and gates to start at come closest first', async () => {
  const { readFileSync } = await import('node:fs'), { createCamp, startGates, startAt } = await import('../src/core/trip/camp.js');
  const ids = new Set(JSON.parse(readFileSync(new URL('../assets/nature/list.json', import.meta.url), 'utf8')).map((p) => p.id));
  for (const m of db.lands.marks) { assert.ok(m.pieces?.length || m.solids.some((s) => s.kind !== 'body'), `${m.id} can be seen`); for (const p of m.pieces || []) assert.ok(ids.has(p.id), p.id); }
  const camp = createCamp(db, 4); assert.equal(startGates(db, camp).length, 1);
  camp.wild.gates.push('9,-1', '4,-1'); const list = startGates(db, camp);
  assert.deepEqual(list.map((g) => g.key), [null, '4,-1', '9,-1']); assert.equal(list[1].way, 'east');
  assert.equal(startAt(camp, '4,-1'), true); assert.equal(startAt(camp, '1,1'), false); assert.equal(camp.wild.from, '4,-1');
});

test('the map fills in where the player or the drone goes, and is kept after a fall', async () => {
  const M = await import('../src/core/trip/map.js'), camp = C.createCamp(db, 4), sim = createSim(db, 5, { journal: createJournal() });
  C.beginTrip(db, camp, sim); const mode = sim.mode, size = db.lands.cell, before = mode.map.seen.size;
  sim.player.pos = [0, 0, size * 3.5]; for (let k = 0; k < 40; k++) sim.step(1 / 60);
  assert.ok(mode.map.seen.has('0,3') && !mode.map.seen.has('0,9') && mode.map.seen.size > before); assert.ok(![...mode.map.seen].some((k) => mode.world.cell(...k.split(',').map(Number)).middle), 'the middle is always known');
  mode.map.look([0, 6, size * 8.5], true); assert.ok(mode.map.seen.has('0,8'), 'the drone sees too');
  mode.map.flag = [0, size * 3.5]; mode.map.look(sim.player.pos); assert.equal(mode.map.flag, null, 'a flag is gone once one is there'); mode.map.flag = [500, 20];
  const seen = mode.map.seen.size; mode.finish(false); const r = C.endTrip(db, camp, sim); assert.equal(r.places, seen - 1, 'the first lair is known from the start, so it is not new'); assert.equal(camp.wild.seen.length, seen); assert.deepEqual(camp.wild.flag, [500, 20]);
  const back = C.loadCamp(C.saveCamp(camp, createJournal()), db); assert.deepEqual(back.camp.wild, camp.wild);
  C.beginTrip(db, camp, sim); assert.ok(sim.mode.map.seen.has('0,8') && sim.mode.map.fresh === 0, 'nothing here is new');
  const w = createWorld(db, 4), c = w.cell(0, 3), a = M.about(w, c); assert.ok(a.name && a.tier.name && a.metres > 0); assert.equal(M.known(w, camp.wild.seen).squares, seen);
  delete camp.wild.seen; delete camp.wild.flag; camp.wild.gates.push('4,-1'); assert.deepEqual(C.loadCamp(C.saveCamp(camp, createJournal()), db).camp.wild.seen, ['4,-1'], 'an older save knows its gates');
});

test('the land goes up and down, water runs through it, and every place can be reached on foot', () => {
  const R = db.lands.relief;
  for (const seed of [1, 2, 3, 8]) {
    const w = createWorld(db, seed), q = 1.5, ext = 330, n = Math.round((ext * 2) / q), h = new Float32Array(n * n), seen = new Uint8Array(n * n), at = (x, z) => Math.round((z + ext) / q) * n + Math.round((x + ext) / q); let high = 0, wet = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = h[j * n + i] = w.heightAt(i * q - ext, j * q - ext); high = Math.max(high, v); if (v < 0) wet += 1; }
    assert.ok(high > 25 && high < 90, `seed ${seed} rises to ${high}`); assert.ok(wet / n / n > 0.02 && wet / n / n < 0.1, 'rivers, not a sea');
    const list = [at(...T.place.start)]; seen[list[0]] = 1; // walk everywhere that is not too steep, starting at the gate
    while (list.length) { const k = list.pop(), i = k % n, j = (k - i) / n; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b, m = z * n + x; if (x < 0 || z < 0 || x >= n || z >= n || seen[m] || (h[m] - h[k]) / q > R.steep * 0.97) continue; seen[m] = 1; list.push(m); } }
    every(w, 5, (c) => { if (!c.middle) assert.ok(seen[at(...c.at)], `seed ${seed}: nobody gets to ${c.kind} ${c.key}`); if (c.look) assert.ok(w.heightAt(...c.at) > 8, 'a lookout is high up'); });
  }
});

test('places are level enough to fight on, stay out of the water, and the hand-made middle is the same for everybody', () => {
  const a = createWorld(db, 1), b = createWorld(db, 2);
  for (const t of db.world.terrains) assert.ok(Math.abs(a.heightAt(...t.center) - b.heightAt(...t.center)) < 0.2);
  every(a, 7, (c) => { if (!c.land && !c.mark && !c.gate) return; assert.ok(a.heightAt(...c.at) > 0.5, `${c.key} is dry`); for (let k = 0; k < 8; k++) { const r = c.radius * 0.7, x = c.at[0] + Math.sin(k) * r, z = c.at[1] + Math.cos(k) * r; assert.ok(Math.abs(a.heightAt(x, z) - a.heightAt(...c.at)) < 3.2, `${c.kind} ${c.key} is level`); } });
});

test('uphill is slow, a wall of rock cannot be climbed, and water holds back', async () => {
  const { goingAt, heldBySlope, waterAt, clearView } = await import('../src/core/trip/ground.js'), C = db.lands.relief.climb, tilt = (k) => ({ heightAt: (x) => x * k });
  assert.equal(goingAt(null, C, 0, 0, 1, 0), 1); assert.ok(goingAt(tilt(0.5), C, 0, 0, 1, 0) < 0.75); assert.ok(goingAt(tilt(0.5), C, 0, 0, -1, 0) > 1);
  const vel = [3, 0, 1]; assert.ok(heldBySlope(tilt(2), 1.15, 0, 0, vel)); assert.ok(Math.abs(vel[0]) < 1e-6 && vel[2] === 1, 'along the wall it still goes'); assert.ok(!heldBySlope(tilt(0.6), 1.15, 0, 0, [3, 0, 0]));
  const pool = { heightAt: () => -1 }; assert.equal(waterAt(pool, 0, 0), 1); assert.ok(goingAt(pool, C, 0, 0, 1, 0) < 0.6);
  const ridge = { heightAt: (x) => Math.max(0, 6 - Math.abs(x - 10)) }; assert.ok(!clearView(ridge, [], [0, 1.8, 0], [20, 1.8, 0]), 'a hill hides what is behind it'); assert.ok(clearView(ridge, [], [0, 9, 0], [20, 9, 0]));
});

test('from a lookout one sees far, once a trip', () => {
  const w = out({ seed: 3 }); let c = null; every(w.mode.world, 6, (x) => { if (x.look && (!c || d2(x.at, [0, 0]) < d2(c.at, [0, 0]))) c = x; });
  const before = w.mode.map.seen.size; w.go(...c.at); w.F.foes.length = 0; w.mode.raidIn = 1e9; w.run(0.1);
  assert.ok(w.mode.looks.has(c.key)); assert.ok(w.mode.map.seen.size > before + 8, 'the map fills in');
  for (const s of w.mode.sites) if (d2([s.nest.pos[0], s.nest.pos[2]], c.at) < L.look.sees - 2 && !s.nest.dead) assert.ok(s.known, s.id);
});
