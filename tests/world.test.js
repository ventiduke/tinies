// The big wild: the same seed gives the same world, everything has its place, and farther is harder.
// What happens there on a trip is in worldTrips.test.js.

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
const plans = (world, reach, run) => { for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) run(world.plan(i, j)); }; // without what grows there: much faster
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
  for (let i = 7; i >= -8; i--) for (let j = 7; j >= -8; j--) { const k = (i + 8) * 16 + j + 8; assert.equal(plain(b.cell(i, j)), seen[k]); if (a.cell(i, j).sea) continue; all += 1; if (plain(c.cell(i, j)) !== seen[k]) other += 1; }
  assert.ok(other > all * 0.95, 'another seed is another world');
});

test('the hand-made land is the middle, with the few lands a trip begins with', () => {
  const w = createWorld(db, 5), grid = w.solids();
  for (const [i, j] of [[-1, -1], [0, 0], [-1, 0], [0, -1]]) { const c = w.cell(i, j); assert.ok(c.middle); assert.equal(c.solids.length, 0); for (const t of c.trees) for (const q of w.middle.lands) assert.ok(d2(t.at, q.center) > q.radius); }
  for (const t of db.world.terrains) assert.equal(w.landAt([t.center[0], 0, t.center[1]])?.id, T.opening.lands.includes(t.id) ? t.id : undefined);
  for (const s of db.world.solids.filter((x) => x.top)) assert.equal(grid.near(...s.at).includes(s), s.kind !== 'boulder' && s.kind !== 'trunk', 'boulders and trunks belong to lands that lie elsewhere');
});

test('every square keeps its things inside, with room to walk between them, and landmarks differ from their neighbours', () => {
  const all = new Set(), landsOf = new Set(); for (const seed of [1, 2]) {
    const w = createWorld(db, seed), kinds = {}, lands = new Set(), marks = new Set(); let same = 0, pairs = 0; plans(w, 13, (c) => { if (c.mark) all.add(c.mark.id); if (c.land) landsOf.add(c.land.id); });
    every(w, 9, (c) => {
      kinds[c.kind] = (kinds[c.kind] || 0) + 1; if (c.middle) return;
      for (const s of [...c.solids, ...c.bushes]) assert.ok(c.town || s.at[0] > c.box[0] - 2 && s.at[0] < c.box[2] + 2 && s.at[1] > c.box[1] - 2 && s.at[1] < c.box[3] + 2, `${c.kind} ${s.kind} sticks out`);
      for (const t of c.trees) { if (c.radius) assert.ok(d2(t.at, c.at) > c.radius + 0.8); for (const o of c.trees) assert.ok(o === t || d2(o.at, t.at) >= L.trees.apart); }
      if (c.land) lands.add(c.land.id); if (c.mark) marks.add(c.mark.id);
      for (const [a, b] of [[1, 0], [0, 1]]) { const n = w.cell(c.i + a, c.j + b); if (c.mark && n.mark) { pairs += 1; if (n.mark.id === c.mark.id) same += 1; } }
    });
    assert.ok(same <= 1, `${same} of ${pairs} pairs of landmarks are twins`); // where two kinds of country meet it may happen
    assert.ok(kinds.land > kinds.gate && kinds.mark > kinds.gate && kinds.woods > kinds.land + kinds.mark, JSON.stringify(kinds));
  }
  assert.equal(landsOf.size, db.world.terrains.length); assert.equal(all.size, L.marks.length + L.lairs.length, 'every landmark and every lair');
});

test('a piece can be turned and mirrored, and its walls with it', () => {
  const s = [{ kind: 'wall', at: [3, 1], half: [2, 0.4], turn: 0.3, top: 2 }], q = [4, 2.5], gap = (list, p) => wayOut(list[0], ...p).gap;
  for (const flip of [false, true]) for (const turn of [0, 0.9, 2.4]) {
    const m = flip ? -1 : 1, c = Math.cos(turn), n = Math.sin(turn), at = [10 + q[0] * m * c + q[1] * n, -5 - q[0] * m * n + q[1] * c];
    assert.ok(Math.abs(gap(placePiece(s, [10, -5], turn, flip), at) - gap(s, q)) < 1e-9);
  }
});

test('looking up solids by square gives the same answers as checking all of them', () => {
  const w = createWorld(db, 9), grid = w.solids(), all = w.middle.solids.filter((s) => s.top), r = createRng(3);
  every(w, 4, (c) => all.push(...c.solids));
  for (let k = 0; k < 4000; k++) {
    const s = r.pick(all), pos = [s.at[0] + r.range(-4, 4), r.range(0, 2), s.at[1] + r.range(-4, 4)]; if (Math.max(Math.abs(pos[0]), Math.abs(pos[2])) > 230) continue;
    const a = pos.slice(), b = pos.slice(), size = r.range(0.2, 2.2); keepOut(all, a, size); keepOut(grid, b, size);
    assert.ok(d2([a[0], a[2]], [b[0], b[2]]) < 1e-6); assert.equal(floorUnder(all, pos), floorUnder(grid, pos)); assert.equal(!!inside(all, pos, 0.3), !!inside(grid, pos, 0.3));
  }
  assert.equal(solidGrid(() => []).near(1e6, -1e6).length, 0);
});

test('gates lie far apart and never too far, and farther from home is harder, all the way out', () => {
  for (const seed of [1, 7, 30]) {
    const w = createWorld(db, seed), gates = new Set(), r = createRng(seed), seen = {}; plans(w, 15, (c) => { if (c.gate) gates.add(c); });
    for (const a of gates) { assert.ok(d2(a.at, w.first.at) > 110); for (const b of gates) assert.ok(a === b || d2(a.at, b.at) > 110); }
    for (let k = 0; k < 500; k++) { const x = r.range(-800, 800), z = r.range(-800, 800), { d } = w.nearestGate(x, z), t = w.tierAt(x, z); if (w.regions.inland(x, z) < 0) continue; assert.ok(d < 420); assert.ok(d2([x, z], w.first.at) >= t.from); seen[t.id] = (seen[t.id] || 0) + 1; }
    assert.equal(Object.keys(seen).length, L.tiers.length, JSON.stringify(seen));
    for (const s of T.sites) assert.equal(w.tierAt(...s.at).id, 'near', 'the land of the first gate is the easy one');
    for (const g of gates) assert.notEqual(w.tierAt(...g.at).id, 'near', 'an old gate is no second easy start');
  }
});

test('two minutes in any direction, and there is always something worth stopping for', () => {
  for (const seed of [1, 2, 3]) { const w = createWorld(db, seed), plansNear = (x, z) => { const [i, j] = w.square(x, z), out = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) out.push(w.plan(a, b)); return out; }; for (let k = 0; k < 8; k++) {
    const a = k * 0.785; let last = 0;
    for (let s = 0; s < 720; s += 10) {
      const x = Math.sin(a) * s, z = -49 + Math.cos(a) * s;
      if (w.regions.inland(x, z) < 30) break; if (w.roads.near(x, z, 20).road || plansNear(x, z).some((c) => c.middle || ((c.nook || ['land', 'mark', 'gate', 'look', 'bank', 'town'].includes(c.kind)) && d2(c.at, [x, z]) < 45))) last = s;
      assert.ok(s - last <= 110, `seed ${seed}, way ${k}: nothing from ${last} to ${s} metres`);
    }
  } }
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
