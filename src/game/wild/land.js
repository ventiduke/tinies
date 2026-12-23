// The wild: grass out to a ring of trees, the five terrains, and the gate home. Places and sizes
// come from data/world.json. Nothing here blocks anyone, so the middle of each terrain stays low.

import * as THREE from 'three';
import { createKit, matt, scatter, glows, seeded, shade, speck, shared, PARTS } from '../scenery/kit.js';
import { groundGrid, groundPatches } from '../scenery/ground.js';
import * as plant from '../scenery/plants.js';
import { addGate } from '../yard/furniture.js';

const GRASS = '#8fae5c', PATH = '#c4ac80';
const GOLD = '#d6be6c', DEEP = '#5d8a42', MUD = '#5b7f78', POOL = '#63bfd0', ASH = '#7a6b60', SLATE = '#75828f';
const LEAVES = ['#6c9a4a', '#5f8f4d', '#7ba552', '#578546'];
/** What the land is multiplied by, so the night turns it blue while creatures keep their colours. */
const TINT = { day: { land: '#dfe8dc', patch: '#eeeeea', gold: '#fbf4ea', leaf: '#f4f8f0', stone: '#dde8ff' }, night: { land: '#6fa4f2', patch: '#b4bede', gold: '#c4bdcf', leaf: '#86b4e6', stone: '#c6d2e4' } };

export function createWildLand(db) {
  const half = db.tuning.world.arenaHalfSize, group = new THREE.Group(), rand = seeded(9090), W = db.world;
  const T = Object.fromEntries(W.terrains.map((t) => [t.id, { x: t.center[0], z: t.center[1], r: t.radius }]));
  const gate = [W.gate[0], W.gate[2] - 1.5], outside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - half;
  const inTerrain = (x, z, room = 0) => W.terrains.some((t) => Math.hypot(x - t.center[0], z - t.center[1]) < t.radius + room);
  const lanes = [[gate[0], gate[1] - 26, gate[0], gate[1]], [gate[0], gate[1], 0, T.sunlitClearing.z], ...[['tallGrass', -9], ['marsh', 9]].map(([to, bend]) => { const t = T[to]; return [t.x * 0.5 + bend * 0.4, -14, t.x * 0.72, t.z - t.r * 0.62]; }), ...['tallGrass', 'marsh'].map((to) => [T[to].x * 0.5, -22, T[to].x * 0.5 + (to === 'marsh' ? 3.6 : -3.6), -14])];
  const onPath = (x, z) => lanes.some(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * k, z - az - dz * k) < 1.6; });
  /** A point in a terrain, `from` to `to` of the way out. */
  const spot = (t, from = 0, to = 1) => { const a = rand() * 6.283, r = Math.sqrt(from * from + rand() * (to * to - from * from)) * t.r; return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]; };

  const mats = {
    land: matt(), under: matt({ depthTest: false, depthWrite: false, side: THREE.DoubleSide }), patch: matt({ depthTest: false, depthWrite: false, side: THREE.DoubleSide }), gold: matt({ sway: 0.05, leafy: true, part: true }), tall: matt({ sway: 0.09, leafy: true, part: true }),
    leaf: matt({ sway: 0.035, leafy: true, part: true }), solid: matt({ clear: true }), stone: matt({ clear: true }), moss: matt({ clear: true }), tree: matt({ sway: 0.008, clear: true }), petal: matt({ sway: 0.04, leafy: true }),
  };

  // ---- Land ---------------------------------------------------------------------------------------
  const rise = (x, z) => { const out = Math.max(0, outside(x, z) - 6), r = Math.hypot(x, z); return Math.min(1, out / 22) * (2.2 + 1.8 * Math.sin(x * 0.07 + 2) + 1.6 * Math.cos(z * 0.08)) * Math.max(0, 1 - Math.max(0, r - 110) / 60); };
  group.add(groundGrid({ half: half + 4, height: rise, paint: (x, z) => shade(GRASS, 0.05 * Math.sin(x * 0.11) + 0.05 * Math.cos(z * 0.13 + 1) - (outside(x, z) > 2 ? 0.07 : 0)) }));
  group.children[0].material = mats.land;

  // Grass tones take the colour of the land at night; terrains keep more of their own.
  const G = groundPatches(), P = groundPatches();
  for (let i = 0; i < 46; i++) { const x = rand.range(-56, 56), z = rand.range(-56, 56); G.blob(x, z, rand.range(1.4, 4), shade(GRASS, i % 2 ? 0.06 : -0.08), { sides: 11, wonk: 0.32 }); }
  P.path([[gate[0], gate[1] - 26], [gate[0], gate[1]], [0.3, -50], [-0.4, -44], [0.2, T.sunlitClearing.z - T.sunlitClearing.r + 1]], 2.1, PATH);
  for (const [to, bend] of [['tallGrass', -9], ['marsh', 9]]) { const t = T[to]; P.path([[0, -45.5], [t.x * 0.26, -40], [t.x * 0.56, -30], [t.x * 0.5 + bend * 0.4, -14], [t.x * 0.72, t.z - t.r * 0.62]], 1.2, shade(PATH, -0.1)); }
  // An uneven edge, with crumbs of the terrain spilling over it on both sides.
  const terrain = (t, color, edge) => {
    G.blob(t.x, t.z, t.r + 0.8, edge, { sides: 64, wonk: 0.1 });
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + rand() * 0.2; G.blob(t.x + Math.sin(a) * (t.r + 0.6), t.z + Math.cos(a) * (t.r + 0.6), rand.range(0.7, 1.9), edge, { sides: 9, wonk: 0.3 }); }
    P.blob(t.x, t.z, t.r - 0.5, color, { sides: 60, wonk: 0.075, vary: 0.09 });
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283 + rand() * 0.15, k = t.r - 0.6 + rand() * 1.1; P.blob(t.x + Math.sin(a) * k, t.z + Math.cos(a) * k, rand.range(0.35, 1.5), color, { sides: 8, wonk: 0.32 }); }
  };
  terrain(T.sunlitClearing, GOLD, '#b4b663');
  terrain(T.tallGrass, DEEP, '#75994e');
  terrain(T.marsh, MUD, '#76996a');
  terrain(T.ashField, ASH, '#7c7a62');
  terrain(T.shadedRocks, SLATE, '#7d9474');
  // Dirt and pools inside them.
  for (let i = 0; i < 9; i++) { const [x, z] = spot(T.sunlitClearing, 0, 0.85); P.blob(x, z, rand.range(0.8, 1.8), shade(GOLD, i % 2 ? 0.12 : -0.1), { sides: 10, wonk: 0.3 }); }
  for (let i = 0; i < 10; i++) { const [x, z] = spot(T.ashField, 0, 0.8); P.blob(x, z, rand.range(1, 2.4), shade(ASH, i % 2 ? 0.12 : -0.22), { sides: 11, wonk: 0.34 }); }
  for (let i = 0; i < 9; i++) { const [x, z] = spot(T.shadedRocks, 0, 0.8); P.blob(x, z, rand.range(1, 2.2), i % 3 ? shade(SLATE, -0.1) : '#6d8a72', { sides: 10, wonk: 0.3 }); }
  const under = G.mesh(), land = P.mesh(); under.material = mats.under; land.material = mats.patch; under.renderOrder = -9.1; group.add(under, land);

  const pools = [], V = groundPatches(), waterMat = matt({ depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  for (const [a, k, r] of [[0.4, 0.62, 3.6], [1.75, 0.6, 2.7], [2.9, 0.66, 3.3], [4.1, 0.6, 3.0], [5.35, 0.66, 2.8], [3.4, 0.1, 2.9]]) pools.push([T.marsh.x + Math.sin(a) * k * T.marsh.r, T.marsh.z + Math.cos(a) * k * T.marsh.r, r]);
  for (const [x, z, r] of pools) { V.blob(x, z, r + 0.45, '#49695f', { sides: 18, wonk: 0.16 }); V.blob(x, z, r, POOL, { sides: 18, wonk: 0.14, vary: 0.16 }); V.blob(x - r * 0.2, z + r * 0.15, r * 0.5, shade(POOL, 0.16), { sides: 12, wonk: 0.2, vary: 0.1 }); }
  const water = V.mesh(); water.material = waterMat; water.renderOrder = -8.9; group.add(water);

  // Cracks with light in them.
  const C = groundPatches(), cracks = [], crackMat = matt({ depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    let [x, z] = spot(T.ashField, 0.1, 0.72), a = rand() * 6.283; const line = [[x, z]];
    for (let k = 0; k < 4; k++) { a += rand.range(-0.8, 0.8); x += Math.sin(a) * 1.5; z += Math.cos(a) * 1.5; line.push([x, z]); }
    cracks.push(line); C.path(line, 0.5, '#352a28', { wonk: 0.3 });
  }
  cracks.forEach((line) => C.path(line, 0.15, '#ff7a34', { wonk: 0.12, vary: 0.3 }));
  const crack = C.mesh(); crack.material = crackMat; crack.renderOrder = -8.8; group.add(crack);

  // ---- Stones, stumps and the gate ----------------------------------------------------------------
  const K = createKit(500), R = createKit(501), Mo = createKit(502);
  K.within(K.place([gate[0], 0, gate[1]]), () => addGate(K, { sign: false }));
  const rocks = T.shadedRocks, outward = Math.atan2(rocks.x, rocks.z);
  const boulder = (x, z, w, h, id, y = 0) => {
    const lean = (n) => (speck(id, n) - 0.5) * (w > 1 ? 0.42 : 0.1), turn = [lean(8), id * 1.9, lean(9)], sides = 7 + (id % 3), rows = 5 + (id % 2);
    R.rock([w, h, w * 0.86], (r, i) => shade('#8790a0', (speck(id, r, i) - 0.5) * 0.24 - r * 0.035), { at: [x, y - (w > 1 ? 0.25 : 0), z], turn, sides, rows, wonk: 0.42, sink: 0.35 });
    // A cap of moss that hangs over the top edge.
    Mo.within(Mo.place([x, y + h * 0.65 - (w > 1 ? 0.25 : 0), z], turn), () => Mo.skinRows([0, 1, 2, 3].map((r) => (r === 0 ? [new THREE.Vector3(0, h * 1.16, 0)] : Array.from({ length: sides }, (_, i) => {
      const t = [0, 0.42, 0.8, 1.05][r] + (r === 3 ? (speck(id, i, 3) - 0.35) * 0.42 : 0), a = ((i + (r % 2) * 0.5) / sides) * 6.283, k = 1.14 + 0.05 * speck(id, r, i);
      return new THREE.Vector3(Math.sin(a) * Math.sin(t) * w * k, Math.cos(t) * h * k, Math.cos(a) * Math.sin(t) * w * 0.86 * k);
    }))), (r, i) => shade('#ffffff', -0.2 * speck(id, r, i, 5)), {}));
  };
  // Tall ones stand at the back, away from the paths; the front edge has a gap to walk in by.
  [[-1.25, 0.98, 1.9, 1.7], [-0.86, 1.0, 2.5, 2.7], [-0.4, 1.06, 3.1, 3.7], [0.08, 1.02, 2.7, 3.1], [0.5, 1.07, 3.2, 4.2], [0.95, 1.0, 2.4, 2.4], [1.35, 0.97, 1.8, 1.6], [2.0, 0.93, 1.3, 1.0], [-1.95, 0.93, 1.4, 1.1]].forEach(([a, k, w, h], i) => boulder(rocks.x + Math.sin(outward + a) * rocks.r * k, rocks.z + Math.cos(outward + a) * rocks.r * k, w, h, i + 1));
  // Some lean against each other or sit on top.
  [[-0.62, 1.05, 1.5, 1.3, 1.9], [0.29, 1.08, 1.9, 1.5, 2.5], [0.72, 1.0, 1.2, 1.0, 0], [-0.18, 0.88, 1.1, 0.9, 0], [0.62, 0.9, 0.9, 0.7, 0], [-1.05, 0.87, 0.9, 0.8, 0]].forEach(([a, k, w, h, y], i) => boulder(rocks.x + Math.sin(outward + a) * rocks.r * k, rocks.z + Math.cos(outward + a) * rocks.r * k, w, h, i + 40, y));
  for (let i = 0; i < 9; i++) { const [x, z] = spot(rocks, 0.3, 0.92), s = rand.range(0.35, 0.7); boulder(x, z, s, s * 0.7, i + 20); }

  const ash = T.ashField;
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 6.283 + rand() * 0.3, k = i % 3 === 2 ? rand.range(0.35, 0.6) : rand.range(0.78, 1.0), h = k > 0.7 ? rand.range(1.1, 3.4) : rand.range(0.4, 0.8), x = ash.x + Math.sin(a) * ash.r * k, z = ash.z + Math.cos(a) * ash.r * k, lean = [rand.range(-0.14, 0.14), rand() * 6, rand.range(-0.14, 0.14)];
    K.within(K.place([x, 0, z], lean), () => {
      const w = 0.2 + h * 0.045, burnt = (r, j) => shade(r > 1 && (j + r) % 4 === 0 ? '#6d5145' : '#4c403c', (speck(i, r, j) - 0.5) * 0.25);
      K.drum([[0, w * 1.7], [0.22, w * 1.1], [h * 0.6, w * 0.85], [h, w * 0.6]], burnt, { sides: 6, wonk: 0.2 });
      K.drum([[h, w * 0.58], [h + 0.32, 0.01]], burnt, { sides: 3, spin: i }); // a splintered top
      if (h > 1.6) for (const s of [1, -1]) K.tube([[0, h * (s > 0 ? 0.62 : 0.78), 0], [s * 0.45, h * 0.86, 0.1 * s], [s * 0.62, h * 1.08, 0.05]], [w * 0.42, w * 0.3, 0.015], burnt, { sides: 4 });
      if (i % 2) K.lit(1, () => K.box([0.05, 0.32, 0.03], '#ff7a34', { at: [0, 0.1, w * 1.28], turn: [-0.35, 0, 0.2] }));
    });
  }
  // Stones here and there on the open grass, small enough to step over.
  for (let i = 0; i < 40; i++) { const x = rand.range(-57, 57), z = rand.range(-57, 57); if (inTerrain(x, z, 1) || Math.abs(x) < 3) continue; const s = rand.range(0.16, 0.42); for (let k = 0; k < 1 + (i % 3); k++) K.rock([s * (1 - k * 0.25), s * 0.7, s * 0.85], '#8b8f96', { at: [x + k * s * 1.7, 0, z + k * 0.2], turn: [0, i + k, 0], sides: 6, rows: 4 }); }
  group.add(K.mesh(mats.solid), R.mesh(mats.stone), Mo.mesh(mats.moss, { cast: false }));

  // ---- Plants -------------------------------------------------------------------------------------
  const quarter = (items) => [0, 1, 2, 3].map((q) => items.filter((it) => (it.at[0] > 0 ? 1 : 0) + (it.at[2] > 0 ? 2 : 0) === q)).filter((l) => l.length);
  const add = (shape, mat, items, options) => { for (const part of quarter(items)) group.add(scatter(shape(), mat, part, options)); };
  const copy = (x, z, a, b, tints) => ({ at: [x, rise(x, z), z], turn: rand() * 6.28, size: rand.range(a, b), tint: rand.pick(tints) });

  // The far trees mark where the wild ends.
  const firs = [], rounds = [], slims = [], bushes = [];
  for (let i = 0; i < 190; i++) {
    const a = rand() * 6.283, d = half + 5 + rand() ** 1.6 * 34, x = Math.sin(a), z = Math.cos(a), k = d / Math.max(Math.abs(x), Math.abs(z)), px = x * k, pz = z * k;
    if (Math.abs(px - gate[0]) < 5 && pz < 0) continue;
    (speck(Math.round(a * 5), 3) > 0.45 ? firs : i % 5 < 3 ? rounds : slims).push(copy(px, pz, 0.85, 1.7, LEAVES));
  }
  for (let i = 0; i < 90; i++) { const a = rand() * 6.283, d = half + 1.6 + rand() * 6, x = Math.sin(a), z = Math.cos(a), k = d / Math.max(Math.abs(x), Math.abs(z)); if (Math.abs(x * k - gate[0]) > 3.6 || z > 0) bushes.push(copy(x * k, z * k, 0.9, 2.1, LEAVES)); }
  add(plant.firShape, mats.tree, firs, { cast: true }); add(plant.roundTreeShape, mats.tree, rounds, { cast: true }); add(plant.slimTreeShape, mats.tree, slims, { cast: true }); add(plant.bushShape, mats.tree, bushes, { cast: true });

  const tufts = [], sprigs = [], flowers = [];
  // In loose clusters, off the paths.
  for (let i = 0; i < 230; i++) {
    const cx = rand.range(-59, 59), cz = rand.range(-59, 59);
    for (let k = 0; k < 6; k++) { const x = cx + rand.range(-1.5, 1.5), z = cz + rand.range(-1.5, 1.5); if (inTerrain(x, z, 0.6) || onPath(x, z)) continue; (k === 0 ? tufts : sprigs).push(copy(x, z, k ? 0.8 : 0.75, k ? 1.6 : 1.4, ['#86ad50', '#79a24b', '#98b957', '#6d9848'])); }
  }
  const pebbles = [];
  for (let i = 0; i < 150; i++) { const x = rand.range(-58, 58), z = rand.range(-58, 58); if (!inTerrain(x, z, -1)) pebbles.push(copy(x, z, 0.05, 0.14, ['#a9a79c', '#93958f', '#b9b09c'])); }
  add(plant.stoneShape, mats.stone, pebbles);
  for (let i = 0; i < 26; i++) { const x = rand.range(-56, 56), z = rand.range(-56, 56), c = rand.pick(['#f3e6cf', '#e3b9c4', '#c9bfe6', '#f1d98e']); for (let k = 0; k < 4; k++) { const px = x + rand.range(-1, 1), pz = z + rand.range(-1, 1); if (!inTerrain(px, pz, 0.5) && !onPath(px, pz)) flowers.push(copy(px, pz, 0.8, 1.2, [c])); } }
  add(plant.tuftShape, mats.leaf, tufts); add(plant.sprigShape, mats.leaf, sprigs); add(plant.flowerShape, mats.petal, flowers);

  // Clearing: short gold grass, thickest at the rim, with yellow flowers.
  const clear = T.sunlitClearing, gold = [], suns = [], one = (shape, mat, items, options) => { const m = scatter(shape(), mat, items, options); group.add(m); return m; };
  for (let i = 0; i < 980; i++) { const [x, z] = spot(clear, i % 4 ? 0.55 : 0, 1.0); gold.push(copy(x, z, i % 4 ? 1.0 : 0.7, i % 4 ? 2.0 : 1.2, ['#e2c76f', '#d4b75f', '#ecd689', '#c9b262'])); }
  for (let i = 0; i < 96; i++) { const k = Math.floor(i / 8), a = k * 0.52 + 0.2, r = clear.r * (0.72 + 0.2 * speck(k, 4)); suns.push(copy(clear.x + Math.sin(a) * r + rand.range(-1.1, 1.1), clear.z + Math.cos(a) * r + rand.range(-1.1, 1.1), 1, 1.6, ['#ffd83c', '#ffe26a'])); }
  one(plant.sprigShape, mats.gold, gold); const sunFlowers = one(plant.flowerShape, mats.petal, suns);

  // Tall grass, in blocks so the ones out of sight are skipped.
  const deep = T.tallGrass, tall = [];
  for (let i = 0, step = 0.62; i < 3600; i++) { const gx = (i % 60 - 30) * step, gz = (Math.floor(i / 60) - 30) * step, x = gx + rand.range(-0.3, 0.3), z = gz + rand.range(-0.3, 0.3), r = Math.hypot(x, z); if (r < deep.r - 0.2 - speck(i, 4) * 1.4) tall.push({ at: [deep.x + x, 0, deep.z + z], turn: rand() * 6.28, size: rand.range(0.8, 1.15) * (r > deep.r - 2.5 ? 0.8 : 1), tint: rand.pick(['#6d9f47', '#5d9143', '#7bac50', '#528740']) }); }
  for (const [sx, sz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) one(plant.bladesShape, mats.tall, tall.filter((t) => (t.at[0] > deep.x ? 1 : 0) === sx && (t.at[2] > deep.z ? 1 : 0) === sz));

  // Marsh: reeds around the pools, lily pads on them.
  const reeds = [], pads = [], wet = T.marsh;
  pools.forEach(([x, z, r], n) => {
    for (let i = 0; i < 15; i++) { const a = n + (Math.floor(i / 5) * 2.1) + rand.range(-0.35, 0.35), d = r + rand.range(0.1, 0.9); reeds.push(copy(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.8, 1.35, ['#7fa05c', '#6b9160', '#8fa75f'])); }
    for (let i = 0; i < 5; i++) { const a = rand() * 6.283, d = r * rand.range(0.35, 0.8); pads.push({ ...copy(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.8, 1.5, ['#79b06a', '#62a068', '#8dbb6c']) }); }
  });
  for (let i = 0; i < 50; i++) { const [x, z] = spot(wet, 0.86, 1.02); if (!onPath(x, z)) reeds.push(copy(x, z, 0.7, 1.2, ['#7fa05c', '#6b9160'])); }
  one(plant.reedShape, mats.leaf, reeds, { cast: true }); one(plant.lilyShape, mats.leaf, pads);

  // A darker spot under each plant, so it sits in the ground. One flat mesh.
  const U = groundPatches();
  for (const it of [...tufts, ...sprigs, ...flowers]) if (outside(it.at[0], it.at[2]) < 0) U.blob(it.at[0], it.at[2], (tufts.includes(it) ? 0.34 : 0.17) * it.size, '#6d8e48', { sides: 6, wonk: 0.2, rings: 1 });
  for (const it of reeds) U.blob(it.at[0], it.at[2], 0.26 * it.size, '#4c6a60', { sides: 6, wonk: 0.2, rings: 1 });
  const roots = U.mesh(); roots.material = mats.under; roots.renderOrder = -8.7; group.add(roots);

  // ---- Light in the air ---------------------------------------------------------------------------
  const flies = [], embers = [], halos = [];
  for (let i = 0; i < 34; i++) { const [x, z] = spot(i % 4 ? deep : clear, 0, 0.95); flies.push({ at: [x, rand.range(0.9, 1.9), z], size: 0.16, color: '#ffc861', strength: 1.2, flicker: 0.9 }); }
  for (let i = 0; i < 30; i++) { const line = cracks[i % cracks.length], p = line[Math.floor(rand() * line.length)]; embers.push({ at: [p[0] + rand.range(-0.3, 0.3), 0.05, p[1] + rand.range(-0.3, 0.3)], size: 0.09, color: '#ff8a3a', strength: 1.3, flicker: 0.5 }); }
  cracks.forEach((line) => line.forEach((p, i) => i % 2 && halos.push({ at: [p[0], 0.06, p[1]], size: 1.5, color: '#ff6a2a', strength: 0.3, flat: true, flicker: 0.3 })));
  for (const s of [-1, 1]) halos.push({ at: [gate[0] + s * 1.55, 2.75, gate[1]], size: 0.85, color: '#ffc26a', strength: 0.6, flicker: 0.1 });
  const night = glows(flies, { drift: 0.8 }), motes = glows(embers, { drift: 0.25, rise: 2.4 }), pool = glows(halos);
  group.add(night, motes, pool);

  // Sun shafts over the clearing: open cones, brightest where you look through them edge on.
  const shafts = [], sunward = new THREE.Vector3(-24, 46, -26).normalize();
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = clear.r * (0.35 + 0.3 * speck(i, 6)), w = 0.8 + speck(i, 7) * 0.8; shafts.push([clear.x + Math.sin(a) * r, clear.z + Math.cos(a) * r, w]); }
  const pos = [], nor = [], fade = [];
  for (const [x, z, w] of shafts) for (let i = 0; i < 9; i++) {
    const at = (k, h) => { const a = ((i + k) / 9) * 6.283; return [x + sunward.x * h * 7 + Math.sin(a) * w * (1 - h * 0.35), sunward.y * h * 7, z + sunward.z * h * 7 + Math.cos(a) * w * (1 - h * 0.35)]; }, n = (k) => [Math.sin(((i + k) / 9) * 6.283), 0, Math.cos(((i + k) / 9) * 6.283)];
    for (const [k, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(...at(k, h)); nor.push(...n(k)); fade.push(h); }
  }
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); beamGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); beamGeo.setAttribute('fade', new THREE.Float32BufferAttribute(fade, 1));
  const beams = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float fade; varying float vF; varying vec3 vN, vV; void main() { vF = fade; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float vF; varying vec3 vN, vV; uniform float uTime; void main() { float k = abs( dot( normalize( vN ), normalize( vV ) ) ); k = k * k * smoothstep( 0.0, 0.25, vF ) * ( 1.0 - vF ) * smoothstep( 2.0, 7.0, length( vV ) ); gl_FragColor = vec4( vec3( 1.0, 0.8, 0.42 ) * k * 0.11, 1.0 ); }',
  }));
  beams.renderOrder = 6; group.add(beams);

  const spots = [];
  return {
    group,
    /** Lamps that belong to places: [x, y, z, colour, strength, reach]. */
    lamps: { night: [null, [gate[0], 2.6, gate[1] + 1.2, '#ffbd6e', 26, 13], [ash.x, 1.4, ash.z, '#ff7a3a', 34, 17], [rocks.x + 3, 2.2, rocks.z + 4, '#9a86f0', 16, 17]], day: [null, null, [ash.x, 1.2, ash.z, '#ff8a4a', 10, 12], null] },
    set(tod) {
      const n = tod === 'night', t = TINT[tod];
      for (const [mat, tint] of [['land', 'land'], ['under', 'land'], ['patch', 'patch'], ['gold', 'gold'], ['tall', 'leaf'], ['leaf', 'leaf'], ['tree', 'leaf'], ['stone', 'stone'], ['petal', 'gold']]) mats[mat].color.set(t[tint]);
      mats.moss.color.set(n ? '#a08ad6' : '#83a558'); mats.moss.emissive.set(n ? '#33256e' : '#000000');
      waterMat.color.set(n ? '#a9cdf0' : '#ffffff'); waterMat.emissive.set(n ? '#1d4a63' : '#12343a');
      crackMat.emissive.set(n ? '#5a1c06' : '#2c0e04'); mats.solid.userData.glow.value = n ? 1.1 : 0.7;
      night.visible = n; beams.visible = !n; sunFlowers.visible = true;
      motes.material.uniforms.uStrength.value = n ? 1.3 : 0.9; pool.material.uniforms.uStrength.value = n ? 1.2 : 0.45;
    },
    /** Lets tall grass give way around `things` ({ pos, radius }), nearest the camera first. */
    part(things, camera) {
      spots.length = 0;
      for (const t of things) if (t === things[0] || inTerrain(t.pos[0], t.pos[2], 2)) spots.push(t);
      const far = (t) => (t.pos[0] - camera.position.x) ** 2 + (t.pos[2] - camera.position.z) ** 2;
      if (spots.length > PARTS) spots.sort((a, b) => far(a) - far(b));
      for (let i = 0; i < PARTS; i++) { const t = spots[i], v = shared.parts.value[i]; if (t) v.set(t.pos[0], t.pos[2], t.radius * 1.5 + 0.25, 1); else v.w = 0; }
    },
  };
}
