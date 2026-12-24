// The ruined city: streets one can walk, buildings that stand in nobody's way, yards one gets into.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadDb } from './helpers.js';
import { createSim } from '../src/core/sim.js';
import { createJournal } from '../src/core/journal.js';
import * as C from '../src/core/trip/camp.js';
import { createWorld } from '../src/core/trip/world.js';
import { shapeOf } from '../src/core/trip/city.js';
import { inside, wayOut } from '../src/core/solids.js';

const db = loadDb(), S = db.lands.cell, d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), worlds = [1, 3, 8].map((seed) => createWorld(db, seed));
const blocksOf = (w) => { const h = w.heartOf(w.regions.flip, 0), out = []; for (let i = h.i - 5; i <= h.i + 5; i++) for (let j = h.j - 5; j <= h.j + 5; j++) { const c = w.cell(i, j); if (c.biome === 'city' && !c.sea && !c.middle) out.push(c); } return { heart: w.cell(h.i, h.j), out }; };

test('next to home lies a city of many blocks, tall in the middle and low at its rim', () => {
  for (const w of worlds) {
    const { heart, out } = blocksOf(w), built = out.flatMap((c) => c.built.filter((b) => b.half).map((b) => ({ ...b, deep: w.city.deepAt(...b.at) }))), share = (list, re) => list.filter((b) => re.test(b.id)).length / Math.max(1, list.length);
    assert.equal(heart.town.id, 'clockSquare'); assert.ok(out.length > 18, `${out.length} blocks`); assert.ok(built.length > 90, `${built.length} buildings`);
    const deep = built.filter((b) => b.deep > 0.8), rim = built.filter((b) => b.deep < 0.3); assert.ok(share(deep, /highrise|block3/) > share(rim, /highrise|block3/) + 0.1); assert.ok(share(rim, /rowhouse|heap/) > share(deep, /rowhouse|heap/) + 0.1);
  }
  const again = createWorld(db, 3), h = again.heartOf(again.regions.flip, 0); assert.deepEqual(again.cell(h.i + 1, h.j).built, worlds[1].cell(h.i + 1, h.j).built); // the same every time
});

test('no building stands in another, on what a square holds, or in a road', () => {
  for (const w of worlds) for (const c of blocksOf(w).out) {
    const big = c.built.filter((b) => b.half && !b.id.startsWith('shell')); for (const a of big) for (const b of big) if (a !== b) assert.ok(Math.max(Math.abs(a.at[0] - b.at[0]) - 6, Math.abs(a.at[1] - b.at[1]) - 6) > 4, `${a.id} and ${b.id}`);
    for (const b of big) for (const s of shapeOf(db.city, b)) { if (c.radius && c.kind !== 'woods') assert.ok(wayOut(s, ...c.at).gap > c.radius - 0.5, `${b.id} in ${c.kind}`); assert.ok(w.roads.near(...b.at, 20).d > 3.5); }
    for (const t of c.trees) assert.ok(!inside(c.solids.filter((s) => s.of && !s.of.startsWith('overpass')), [t.at[0], 0.2, t.at[1]], 0.2), 'a tree in a wall');
  }
});

test('one can walk through the whole city, and into every yard and every open building', () => {
  for (const w of worlds.slice(0, 2)) {
    const { heart, out } = blocksOf(w), solids = w.solids(), Q = 1, key = (i, j) => `${i},${j}`, seen = new Set(), box = [heart.box[0] - 2 * S, heart.box[1] - 2 * S, heart.box[2] + 2 * S, heart.box[3] + 2 * S];
    const free = (x, z) => x > box[0] && x < box[2] && z > box[1] && z < box[3] && !inside(solids, [x, 0.2, z], 0.42), from = [Math.round(heart.box[2]), Math.round(heart.box[3])]; let list = null; for (let r = 0; r < 12 && !list; r++) for (let a = 0; a < 8; a++) { const p = [from[0] + Math.round(Math.sin(a) * r), from[1] + Math.round(Math.cos(a) * r)]; if (free(...p)) { list = [p]; break; } } seen.add(key(...list[0]));
    while (list.length) { const [i, j] = list.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (!seen.has(k) && free((i + a) * Q, (j + b) * Q)) { seen.add(k); list.push([i + a, j + b]); } } }
    let yards = 0; for (const c of out) { if (Math.abs(c.i - heart.i) > 1 || Math.abs(c.j - heart.j) > 1) continue; const at = (x, z, r = 3) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (seen.has(key(Math.round(x) + a, Math.round(z) + b))) return true; return false; };
      if (c.land || c.mark) { yards += 1; assert.ok(at(...c.at, 4), `${c.kind} ${c.key} cannot be reached`); } for (const b of c.built) if (b.id.startsWith('shell')) { yards += 1; assert.ok(at(...b.at), `${b.id} in ${c.key} cannot be entered`); } }
    assert.ok(yards > 2); assert.ok(seen.size > 9000, `${seen.size} square metres to walk on`);
  }
});

test('what blocks the way fits the pieces of the library', () => {
  const list = new Map(JSON.parse(readFileSync(new URL('../assets/nature/list.json', import.meta.url), 'utf8')).map((p) => [p.id, p]));
  for (const [id, shapes] of Object.entries(db.city.shapes)) { const p = list.get(id); assert.ok(p, id); for (const s of shapes) { const [x, z] = s.at || [0, 0], [a, b] = s.half || [s.r, s.r]; assert.ok(Math.abs(x) + a <= p.size[0] / 2 + 0.9 && Math.abs(z) + b <= p.size[2] / 2 + 0.9 && s.top <= p.size[1] + 0.2, `${id} blocks more than one sees`); } }
  for (const w of worlds) for (const c of blocksOf(w).out) for (const b of c.built) assert.ok(list.has(b.id) && db.city.shapes[b.id], b.id);
});

test('woods are thick, with clearings in them, and old trees have room', () => {
  for (const w of worlds) {
    let most = 0, old = 0, thick = 0, open = 0; for (let i = -8; i < 8; i++) for (let j = -8; j < 5; j++) { const c = w.cell(i, j); if (c.middle || c.sea || c.biome !== 'forest') continue; most = Math.max(most, c.trees.length); for (const t of c.trees) if (t.wide) { old += 1; assert.ok(c.trees.every((o) => o === t || d2(o.at, t.at) >= t.wide)); } for (let k = 0; k < 9; k++) { const q = w.canopyAt(c.box[0] + 10 + (k % 3) * 20, c.box[1] + 10 + Math.floor(k / 3) * 20); if (q > 0.8) thick += 1; if (q < 0.3) open += 1; } }
    assert.ok(most > 95, `${most} trees at most`); assert.ok(old > 3); assert.ok(thick > 10 && open > 5, `${thick} ${open}`);
  }
});

test('friends find the way around a building, and hunters lose whoever slips behind one', () => {
  const camp = C.createCamp(db, 77); camp.trips = 3; const sim = createSim(db, { seed: 4, journal: createJournal() }), mode = C.beginTrip(db, camp, sim, { time: 'day' }), F = mode.field, p = sim.player, w = sim.ground, STEP = 1 / 60; p.maxHp = p.hp = 1e6;
  // An open yard with a house in it, far from everybody: the corner of a block of the city.
  let house = null; for (const c of blocksOf(w).out) for (const b of c.built) if (!house && /^block[12]/.test(b.id) && w.roads.near(...b.at, 24).d > 20) house = b; assert.ok(house);
  const [x, z] = house.at, ring = (a) => { const r = 9.6 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); return [x + Math.sin(a) * Math.min(r, 11), 0, z + Math.cos(a) * Math.min(r, 11)]; };
  p.pos = ring(0); mode.wilds.look(); F.foes = []; F.units.forEach((u, i) => { u.pos = [p.pos[0] + 0.5 * i, 0, p.pos[2] + 0.4]; });
  for (let t = 0; t < 5; t += STEP) { const at = ring(Math.min(Math.PI, t * 0.9)); p.pos[0] = at[0]; p.pos[2] = at[2]; mode.raidIn = 99; F.foes = []; sim.step(STEP, { yaw: 0 }); }
  for (let t = 0; t < 5; t += STEP) { mode.raidIn = 99; F.foes = []; sim.step(STEP, { yaw: 0 }); }
  for (const u of F.units) assert.ok(Math.hypot(u.pos[0] - p.pos[0], u.pos[2] - p.pos[2]) < 7, `a friend is ${Math.hypot(u.pos[0] - p.pos[0], u.pos[2] - p.pos[2]).toFixed(1)} m behind`);
  // A hunter on the other side of the house.
  const f = F.addFoe('shard', ring(0), {}); f.hunt = true; f.target = p.unit || F.units[0]; let gave = false; for (let t = 0; t < 9 && !gave; t += STEP) { f.pos = ring(0); mode.raidIn = 99; sim.step(STEP, { yaw: 0 }); gave = !f.hunt; } assert.ok(gave, 'it gives up behind a house');
});
