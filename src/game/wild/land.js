// The wild: grass out to a ring of trees, the five terrains, and the gate home. Places and sizes
// come from data/world.json, and so do the rocks and trunks nobody can walk through (`solids`).
// On a trip this is only the middle: the ring of trees goes, and the land goes on (squares.js).

import * as THREE from 'three';
import { createKit, matt, scatter, glows, seeded, shade, speck, shared, PARTS } from '../scenery/kit.js';
import { groundGrid, groundPatches } from '../scenery/ground.js';
import * as plant from '../scenery/plants.js';
import { addGate, createFlames } from '../yard/furniture.js';
import { GRASS, PATH, GOLD, POOL, ASH, SLATE, LEAVES, FLOOR, TINT, layFloor, addBoulder, addTrunk, sunShafts } from './pieces.js';
import { createSquares, SEEN } from './squares.js';
import { climate } from '../nature/material.js';
import { drape, high, followLand } from '../heights.js';
import { loadNature } from '../nature/library.js';
import { createWeather } from '../nature/weather.js';
import { createHorizon } from './horizon.js';
import { createAnimals } from './animals.js';

export function createWildLand(db, sky = null) {
  const half = db.tuning.world.arenaHalfSize, group = new THREE.Group(), rand = seeded(9090), W = db.world;
  const T = Object.fromEntries(W.terrains.map((t) => [t.id, { x: t.center[0], z: t.center[1], r: t.radius }]));
  const gate = [W.gate[0], W.gate[2] - 1.5], outside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - half;
  const inTerrain = (x, z, room = 0) => W.terrains.some((t) => Math.hypot(x - t.center[0], z - t.center[1]) < t.radius + room);
  const lanes = [[gate[0], gate[1] - 26, gate[0], gate[1]], [gate[0], gate[1], 0, T.sunlitClearing.z], ...[['tallGrass', -9], ['marsh', 9]].map(([to, bend]) => { const t = T[to]; return [t.x * 0.5 + bend * 0.4, -14, t.x * 0.72, t.z - t.r * 0.62]; }), ...['tallGrass', 'marsh'].map((to) => [T[to].x * 0.5, -22, T[to].x * 0.5 + (to === 'marsh' ? 3.6 : -3.6), -14])];
  const onPath = (x, z) => lanes.some(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * k, z - az - dz * k) < 1.6; });
  /** A point in a terrain, `from` to `to` of the way out. */
  const spot = (t, from = 0, to = 1) => { const a = rand() * 6.283, r = Math.sqrt(from * from + rand() * (to * to - from * from)) * t.r; return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]; };

  const mats = {
    land: matt(), under: matt({ lay: true }), patch: matt({ lay: true }), gold: matt({ sway: 0.05, leafy: true, part: true }), tall: matt({ sway: 0.09, leafy: true, part: true }),
    leaf: matt({ sway: 0.035, leafy: true, part: true }), solid: matt({ clear: true }), stone: matt({ clear: true }), moss: matt({ clear: true }), tree: matt({ sway: 0.008, clear: true }), petal: matt({ sway: 0.04, leafy: true }),
  };

  // ---- Land ---------------------------------------------------------------------------------------
  const rise = (x, z) => { const out = Math.max(0, outside(x, z) - 6), r = Math.hypot(x, z); return Math.min(1, out / 22) * (2.2 + 1.8 * Math.sin(x * 0.07 + 2) + 1.6 * Math.cos(z * 0.08)) * Math.max(0, 1 - Math.max(0, r - 110) / 60); };
  const older = new THREE.Group(); group.add(older); // the lands a trip leaves out (`opening` in data/trip.json): only the older game and the test modes show them
  const edge = new THREE.Group(), plain = new THREE.Group(); // where the wild ends, and the open ground, in the older game and the test modes. On a trip squares.js draws both
  edge.add(groundGrid({ half: half + 4, height: rise, paint: (x, z) => shade(GRASS, 0.05 * Math.sin(x * 0.11) + 0.05 * Math.cos(z * 0.13 + 1) - (outside(x, z) > 2 ? 0.07 : 0)) }));
  edge.children[0].material = mats.land;

  // Grass tones take the colour of the land at night; terrains keep more of their own.
  const G = groundPatches(), P = groundPatches(), D = groundPatches(), D2 = groundPatches();
  for (let i = 0; i < 46; i++) { const x = rand.range(-56, 56), z = rand.range(-56, 56); G.blob(x, z, rand.range(1.4, 4), shade(GRASS, i % 2 ? 0.06 : -0.08), { sides: 11, wonk: 0.32 }); }
  P.path([[gate[0], gate[1] - 26], [gate[0], gate[1]], [0.3, -50], [-0.4, -44], [0.2, T.sunlitClearing.z - T.sunlitClearing.r + 1]], 2.1, PATH);
  for (const [to, bend] of [['tallGrass', -9], ['marsh', 9]]) { const t = T[to]; P.path([[0, -45.5], [t.x * 0.26, -40], [t.x * 0.56, -30], [t.x * 0.5 + bend * 0.4, -14], [t.x * 0.72, t.z - t.r * 0.62]], 1.2, shade(PATH, -0.1)); }
  for (const id of ['sunlitClearing', 'tallGrass', 'marsh', 'ashField', 'shadedRocks']) layFloor(G, P, rand, T[id], ...FLOOR[id]);
  // Dirt and pools inside them.
  for (let i = 0; i < 9; i++) { const [x, z] = spot(T.sunlitClearing, 0, 0.85); D.blob(x, z, rand.range(0.8, 1.8), shade(GOLD, i % 2 ? 0.12 : -0.1), { sides: 10, wonk: 0.3 }); }
  for (let i = 0; i < 10; i++) { const [x, z] = spot(T.ashField, 0, 0.8); D2.blob(x, z, rand.range(1, 2.4), shade(ASH, i % 2 ? 0.12 : -0.22), { sides: 11, wonk: 0.34 }); }
  for (let i = 0; i < 9; i++) { const [x, z] = spot(T.shadedRocks, 0, 0.8); D2.blob(x, z, rand.range(1, 2.2), i % 3 ? shade(SLATE, -0.1) : '#6d8a72', { sides: 10, wonk: 0.3 }); }
  const under = G.mesh(), land = P.mesh(); under.material = mats.under; land.material = mats.patch; under.renderOrder = -9.1; plain.add(under, land); for (const [d, into] of [[D, group], [D2, older]]) { const dirt = d.mesh(); dirt.material = mats.patch; dirt.renderOrder = -8.95; into.add(dirt); }

  const pools = [], V = groundPatches(), waterMat = matt({ lay: true });
  for (const [a, k, r] of [[0.4, 0.62, 3.6], [1.75, 0.6, 2.7], [2.9, 0.66, 3.3], [4.1, 0.6, 3.0], [5.35, 0.66, 2.8], [3.4, 0.1, 2.9]]) pools.push([T.marsh.x + Math.sin(a) * k * T.marsh.r, T.marsh.z + Math.cos(a) * k * T.marsh.r, r]);
  for (const [x, z, r] of pools) { V.blob(x, z, r + 0.45, '#49695f', { sides: 18, wonk: 0.16 }); V.blob(x, z, r, POOL, { sides: 18, wonk: 0.14, vary: 0.16 }); V.blob(x - r * 0.2, z + r * 0.15, r * 0.5, shade(POOL, 0.16), { sides: 12, wonk: 0.2, vary: 0.1 }); }
  const water = V.mesh(); water.material = waterMat; water.renderOrder = -8.9; older.add(water);

  // Cracks with light in them.
  const C = groundPatches(), cracks = [], crackMat = matt({ lay: true });
  for (let i = 0; i < 9; i++) {
    let [x, z] = spot(T.ashField, 0.1, 0.72), a = rand() * 6.283; const line = [[x, z]];
    for (let k = 0; k < 4; k++) { a += rand.range(-0.8, 0.8); x += Math.sin(a) * 1.5; z += Math.cos(a) * 1.5; line.push([x, z]); }
    cracks.push(line); C.path(line, 0.5, '#352a28', { wonk: 0.3 });
  }
  cracks.forEach((line) => C.path(line, 0.15, '#ff7a34', { wonk: 0.12, vary: 0.3 }));
  const crack = C.mesh(); crack.material = crackMat; crack.renderOrder = -8.8; older.add(crack);

  // ---- Stones, stumps and the gate ----------------------------------------------------------------
  const K = createKit(500), K2 = createKit(503), R = createKit(501), Mo = createKit(502);
  K.within(K.place([gate[0], 0, gate[1]]), () => addGate(K, { sign: false }));
  const rocks = T.shadedRocks, outward = Math.atan2(rocks.x, rocks.z);
  const solids = (kind) => W.solids.filter((s) => s.kind === kind);
  // Tall ones stand at the back, away from the paths; the front edge has a gap to walk in by.
  for (const it of solids('boulder')) addBoulder(R, Mo, it);

  const ash = T.ashField;
  for (const it of solids('trunk')) addTrunk(K2, it);
  // Stones here and there on the open grass. The biggest can be bumped into, and jumped on.
  for (const { at: [x, z], size: [s], id: i } of solids('stone')) for (let k = 0; k < 1 + (i % 3); k++) K.rock([s * (1 - k * 0.25), s * 0.7, s * 0.85], '#8b8f96', { at: [x + k * s * 1.7, 0, z + k * 0.2], turn: [0, i + k, 0], sides: 6, rows: 4 });
  group.add(K.mesh(mats.solid)); older.add(K2.mesh(mats.solid), R.mesh(mats.stone), Mo.mesh(mats.moss, { cast: false })); // every boulder stands on the shaded rocks, every trunk in the ash

  // ---- Plants -------------------------------------------------------------------------------------
  const quarter = (items) => [0, 1, 2, 3].map((q) => items.filter((it) => (it.at[0] > 0 ? 1 : 0) + (it.at[2] > 0 ? 2 : 0) === q)).filter((l) => l.length);
  const close = new THREE.Group(), meadow = new THREE.Group(); group.add(close); plain.add(meadow); // plants, only worth drawing from nearby
  const add = (shape, mat, items, options, into = close) => { for (const part of quarter(items)) into.add(scatter(shape(), mat, part, options)); };
  const copy = (x, z, a, b, tints) => ({ at: [x, rise(x, z), z], turn: rand() * 6.28, size: rand.range(a, b), tint: rand.pick(tints) });

  // The far trees mark where the wild ends.
  const firs = [], rounds = [], slims = [], bushes = [];
  for (let i = 0; i < 190; i++) {
    const a = rand() * 6.283, d = half + 5 + rand() ** 1.6 * 34, x = Math.sin(a), z = Math.cos(a), k = d / Math.max(Math.abs(x), Math.abs(z)), px = x * k, pz = z * k;
    if (Math.abs(px - gate[0]) < 5 && pz < 0) continue;
    (speck(Math.round(a * 5), 3) > 0.45 ? firs : i % 5 < 3 ? rounds : slims).push(copy(px, pz, 0.85, 1.7, LEAVES));
  }
  for (let i = 0; i < 90; i++) { const a = rand() * 6.283, d = half + 1.6 + rand() * 6, x = Math.sin(a), z = Math.cos(a), k = d / Math.max(Math.abs(x), Math.abs(z)); if (Math.abs(x * k - gate[0]) > 3.6 || z > 0) bushes.push(copy(x * k, z * k, 0.9, 2.1, LEAVES)); }
  for (const [shape, items] of [[plant.firShape, firs], [plant.roundTreeShape, rounds], [plant.slimTreeShape, slims], [plant.bushShape, bushes]]) add(shape, mats.tree, items, { cast: true }, edge);

  const tufts = [], sprigs = [], flowers = [];
  // In loose clusters, off the paths.
  for (let i = 0; i < 230; i++) {
    const cx = rand.range(-59, 59), cz = rand.range(-59, 59);
    for (let k = 0; k < 6; k++) { const x = cx + rand.range(-1.5, 1.5), z = cz + rand.range(-1.5, 1.5); if (inTerrain(x, z, 0.6) || onPath(x, z)) continue; (k === 0 ? tufts : sprigs).push(copy(x, z, k ? 0.8 : 0.75, k ? 1.6 : 1.4, ['#86ad50', '#79a24b', '#98b957', '#6d9848'])); }
  }
  const pebbles = [];
  for (let i = 0; i < 150; i++) { const x = rand.range(-58, 58), z = rand.range(-58, 58); if (!inTerrain(x, z, -1)) pebbles.push(copy(x, z, 0.05, 0.14, ['#a9a79c', '#93958f', '#b9b09c'])); }
  add(plant.stoneShape, mats.stone, pebbles, undefined, meadow);
  for (let i = 0; i < 26; i++) { const x = rand.range(-56, 56), z = rand.range(-56, 56), c = rand.pick(['#f3e6cf', '#e3b9c4', '#c9bfe6', '#f1d98e']); for (let k = 0; k < 4; k++) { const px = x + rand.range(-1, 1), pz = z + rand.range(-1, 1); if (!inTerrain(px, pz, 0.5) && !onPath(px, pz)) flowers.push(copy(px, pz, 0.8, 1.2, [c])); } }
  add(plant.tuftShape, mats.leaf, tufts, undefined, meadow); add(plant.sprigShape, mats.leaf, sprigs, undefined, meadow); add(plant.flowerShape, mats.petal, flowers, undefined, meadow);

  // Clearing: short gold grass, thickest at the rim, with yellow flowers.
  const clear = T.sunlitClearing, gold = [], suns = [], one = (shape, mat, items, options) => { const m = scatter(shape(), mat, items, options); close.add(m); return m; };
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
  older.add(scatter(plant.reedShape(), mats.leaf, reeds, { cast: true }), scatter(plant.lilyShape(), mats.leaf, pads));

  // A darker spot under each plant, so it sits in the ground. One flat mesh.
  const U = groundPatches();
  for (const it of [...tufts, ...sprigs, ...flowers]) if (outside(it.at[0], it.at[2]) < 0) U.blob(it.at[0], it.at[2], (tufts.includes(it) ? 0.34 : 0.17) * it.size, '#6d8e48', { sides: 6, wonk: 0.2, rings: 1 });
  for (const it of reeds) U.blob(it.at[0], it.at[2], 0.26 * it.size, '#4c6a60', { sides: 6, wonk: 0.2, rings: 1 });
  const roots = U.mesh(); roots.material = mats.under; roots.renderOrder = -8.7; plain.add(roots);

  // ---- Light in the air ---------------------------------------------------------------------------
  const flies = [], embers = [], halos = [], lanterns = [];
  for (let i = 0; i < 34; i++) { const [x, z] = spot(i % 4 ? deep : clear, 0, 0.95); flies.push({ at: [x, rand.range(0.9, 1.9), z], size: 0.16, color: '#ffc861', strength: 1.2, flicker: 0.9 }); }
  for (let i = 0; i < 30; i++) { const line = cracks[i % cracks.length], p = line[Math.floor(rand() * line.length)]; embers.push({ at: [p[0] + rand.range(-0.3, 0.3), 0.05, p[1] + rand.range(-0.3, 0.3)], size: 0.09, color: '#ff8a3a', strength: 1.3, flicker: 0.5 }); }
  cracks.forEach((line) => line.forEach((p, i) => i % 2 && halos.push({ at: [p[0], 0.06, p[1]], size: 1.5, color: '#ff6a2a', strength: 0.3, flat: true, flicker: 0.3 })));
  for (const s of [-1, 1]) lanterns.push({ at: [gate[0] + s * 1.55, 2.75, gate[1]], size: 0.85, color: '#ffc26a', strength: 0.6, flicker: 0.1 });
  const night = glows(flies, { drift: 0.8 }), motes = glows(embers, { drift: 0.25, rise: 2.4 }), pool = glows(halos), glow = glows(lanterns);
  group.add(night, glow); older.add(motes, pool);

  // Sun shafts over the clearing.
  const beams = sunShafts(Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + 0.3, r = clear.r * (0.35 + 0.3 * speck(i, 6)); return [clear.x + Math.sin(a) * r, clear.z + Math.cos(a) * r, 0.8 + speck(i, 7) * 0.8]; }));
  group.add(beams);

  Object.assign(mats, { water: waterMat, crack: crackMat });
  const squares = createSquares(mats, sky), all = new THREE.Group(), spots = [], still = {}; all.add(group, plain, edge, squares.group);
  let world = null, where = null, wait = 0, shaped = null, dark = false;
  const ahead = new THREE.Vector3();
  // What falls and drifts through the air (hours.js says how much), the mountains and clouds far off, and the animals.
  const weather = createWeather(), animals = createAnimals(); let soaked = 0, far = null, placed = false; all.add(weather.group, animals.group); weather.group.visible = false;
  if (sky) squares.ready.then(() => loadNature(['sky', 'land', 'city'])).then((nature) => { far = createHorizon(nature, sky.uniforms); far.group.visible = false; all.add(far.group); }).catch((err) => console.warn(`Horizon: ${err.message}`)); // until then the plain hills and clouds stay
  // The fire of the closest town.
  const flames = createFlames(7, 0.24), fireOf = (c) => { const [x, z] = c.town.fire, k = Math.cos(c.turn), n = Math.sin(c.turn); return [c.at[0] + x * k + z * n, c.at[1] - x * n + z * k]; }; flames.mesh.visible = false; all.add(flames.mesh);
  function fires(at) {
    let best = null, d = 70; for (const { c, ready } of squares.drawn.values()) if (ready && c.town?.fire) { const f = fireOf(c), q = Math.hypot(f[0] - at[0], f[1] - at[2]); if (q < d) { d = q; best = f; } }
    flames.mesh.visible = !!best; if (best) { flames.mesh.position.set(best[0], high(...best) + 0.12, best[1]); flames.sync(shared.time.value, 0.9); }
  }
  // The lamps of places, by night and by day. Out in the squares the closest places get them.
  const was = [0, 0, 0], GLOW = { ashField: { night: ['#ff7a3a', 34, 17], day: ['#ff8a4a', 10, 12] }, shadedRocks: { night: ['#9a86f0', 16, 17] } };
  return {
    group: all, squares,
    /** On a trip the land goes on around the middle: `next` is its world, null where the wild has an edge. */
    enter(next, tod) { world = next; edge.visible = plain.visible = older.visible = !next; group.visible = true; where = null; squares.use(next, tod);
      const key = next ? `${next.seed} ${tod}` : null; if (shaped === key) return; shaped = key; followLand(next, 0, 0); // the middle was built flat, and is laid over the hills of this world
      for (const o of group.children) if (o !== older) drape(o, high, { flat: o.isMesh && o.material.depthWrite === false && o.renderOrder < 0 }); },
    /** Keeps the land in step with where the player is and what the camera sees. `now` builds what is close at once. */
    follow(at, eye, dt, now, gates = []) {
      close.visible = true; if (!world) return; if (Math.hypot(at[0] - was[0], at[2] - was[2]) > 70) now = true; was[0] = at[0]; was[2] = at[2]; // brought somewhere else in one go
      squares.sync(at, eye, now ? 1e9 : eye && Math.hypot(at[0] - eye[0], at[2] - eye[2]) > 20 ? 5 : 2.5, now, eye); // the drone is fast, and nobody fights while it flies
      group.visible = world.away({ middle: true }, at[0], at[2]) < SEEN; close.visible = world.away({ middle: true }, at[0], at[2]) < 32;
      squares.wake(gates, shared.time.value); fires(at);
    },
    /** The weather, in amounts as hours.js gives them, or null where there is none. Wet ground dries slowly, and while it does there may be a rainbow. */
    airOf(now, camera, dt, at, first, solids) {
      weather.group.visible = !!now; if (far) far.group.visible = !!now; if (sky) sky.plainSky = !now || !far; animals.group.visible = !!now;
      if (!now) { climate.wet.value = 0; climate.wind.value = 1; squares.wet(0); soaked = 0; return; }
      const goal = Math.min(1, now.rain * 1.6); soaked += Math.max(-dt * 0.022, Math.min(dt * 0.07, goal - soaked)); if (first) soaked = goal; squares.wet(soaked);
      weather.set({ rain: now.rain, flakes: now.flakes, gale: now.gale, dust: now.dust, ash: now.ash, leaves: now.leaves, pollen: now.pollen, mist: now.mist * (dark ? 0.6 : 0.8), lightning: now.lightning, wet: soaked, wind: now.wind }, sky); weather.update(camera, shared.time.value, sky);
      if (far) { far.rainbow = dark ? 0 : Math.min(1, Math.max(0, soaked * 3 - 0.4)) * Math.max(0, 1 - now.rain * 9) * Math.max(0, 1 - now.cloud * 0.9); far.follow(camera, shared.time.value, dt, world, at, sky.toSun, first || !placed); placed = true; }
      animals.follow(world, at, dt, { night: dark, wet: now.rain > 0.3, first, solids, look: camera.getWorldDirection(ahead) });
    },
    /** Gets every kind of weather ready to draw, where that can go on beside the game. */
    load(renderer, camera, scene) { weather.prepare(['rain', 'flakes', 'gale', 'dust', 'ash', 'leaves', 'pollen']); if (!renderer.extensions.has('KHR_parallel_shader_compile')) return; renderer.compileAsync(all, camera, scene).catch(() => {}); squares.ready.then(() => new Promise((ok) => setTimeout(ok, 1500))).then(() => renderer.compileAsync(all, camera, scene)).catch(() => {}); },
    /** Somebody or something animals run from: [x, z, how far they hear it]. */
    scare: (list) => animals.scare(list), animals,
    /** The four lamps for where the player is, or null while nothing changed. In the middle that is the gate's; the others are for the lands a trip leaves out. */
    lampsAt(at, tod, dt) {
      if (!world || (wait -= dt) > 0) return null; wait = 0.5;
      const near = (x, z) => Math.hypot(x - at[0], z - at[2]), list = still.lamps[tod].slice(1, 2).filter(Boolean).map((l) => [near(l[0], l[2]), l]);
      for (const { c } of squares.drawn.values()) { const g = c.land && GLOW[c.land.id]?.[tod]; if (g) list.push([near(...c.at), [c.at[0], 1.6, c.at[1], ...g]]); if (c.town?.fire) { const f = fireOf(c); list.push([near(...f) - 6, [f[0], 1.3 + high(...f), f[1], '#ff9a4c', tod === 'night' ? 46 : 9, 18]]); } }
      const now = [null, ...list.sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, l]) => l)], id = now.join(); while (now.length < 4) now.push(null); if (id === where) return null; where = id; return now;
    },
    /** Lamps that belong to places: [x, y, z, colour, strength, reach]. */
    lamps: still.lamps = { night: [null, [gate[0], 2.6, gate[1] + 1.2, '#ffbd6e', 26, 13], [ash.x, 1.4, ash.z, '#ff7a3a', 34, 17], [rocks.x + 3, 2.2, rocks.z + 4, '#9a86f0', 16, 17]], day: [null, null, [ash.x, 1.2, ash.z, '#ff8a4a', 10, 12], null] },
    set(tod) {
      const n = dark = tod === 'night', t = TINT[tod];
      for (const [mat, tint] of [['land', 'land'], ['under', 'land'], ['patch', 'patch'], ['gold', 'gold'], ['tall', 'leaf'], ['leaf', 'leaf'], ['tree', 'leaf'], ['stone', 'stone'], ['petal', 'gold']]) mats[mat].color.set(t[tint]);
      mats.moss.color.set(n ? '#a08ad6' : '#83a558'); mats.moss.emissive.set(n ? '#33256e' : '#000000');
      waterMat.color.set(n ? '#a9cdf0' : '#ffffff'); waterMat.emissive.set(n ? '#1d4a63' : '#12343a');
      crackMat.emissive.set(n ? '#5a1c06' : '#2c0e04'); mats.solid.userData.glow.value = n ? 1.1 : 0.7;
      night.visible = n; beams.visible = !n; sunFlowers.visible = true;
      motes.material.uniforms.uStrength.value = n ? 1.3 : 0.9; pool.material.uniforms.uStrength.value = glow.material.uniforms.uStrength.value = n ? 1.2 : 0.45;
    },
    /** Lets tall grass give way around `things` ({ pos, radius }), nearest the camera first. */
    part(things, camera) {
      spots.length = 0;
      for (const t of things) if (t === things[0] || inTerrain(t.pos[0], t.pos[2], 2) || (world && squares.deep(t.pos[0], t.pos[2]))) spots.push(t);
      const far = (t) => (t.pos[0] - camera.position.x) ** 2 + (t.pos[2] - camera.position.z) ** 2;
      if (spots.length > PARTS) spots.sort((a, b) => far(a) - far(b));
      for (let i = 0; i < PARTS; i++) { const t = spots[i], v = shared.parts.value[i]; if (t) v.set(t.pos[0], t.pos[2], t.radius * 1.5 + 0.25, 1); else v.w = 0; }
    },
  };
}
