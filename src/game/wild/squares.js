// The big wild around the middle, drawn in the squares of core/trip/world.js. A square is made of few parts:
// its floor, what stands on it, its trees. Close by it gets grass, reeds, water and light as well.
// Squares are built a little at a time ahead of the player, so walking never stops for it, and thrown away
// far behind. They read the world and never change it.

import * as THREE from 'three';
import { createKit, matt, scatter, glows, seeded, shade, speck } from '../scenery/kit.js';
import { groundPatches } from '../scenery/ground.js';
import * as plant from '../scenery/plants.js';
import { climate, natureMaterial } from '../nature/material.js';
import { leafColor } from '../nature/seasons.js';
import { loadNature } from '../nature/library.js';
import { mix, placePiece } from '../../core/trip/world.js';
import { drape, drapeGeometry } from '../heights.js';
import { createWater } from '../nature/water.js';
import { GRASS, PATH, GOLD, MUD, POOL, ASH, SLATE, FLOOR, TINT, layFloor, addSolids, addOldGate, sunShafts } from './pieces.js';

/** Metres from the player to the edge of a square: drawn at all, with all its plants, and kept. */
export const SEEN = 118, CLOSE = 24, KEPT = 165;
/** Beyond that the land is drawn as shapes and colours only, up to here; and how fine the ground is close by and far away. */
const FAR = 265, FINE = 2, ROUGH = 6;

const E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), C1 = new THREE.Color();
/** One geometry out of many: [geometry, { at, turn, lean, size, tint }]. Cheaper to draw than copies when there are few of each. */
function merged(list) {
  let n = 0; for (const [g] of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), lit = new Float32Array(n); let o = 0, shines = false;
  for (const [g, it = {}] of list) {
    const a = g.attributes.position.array, b = g.attributes.normal.array, c = g.attributes.color.array, w = g.attributes.glow?.array, s = it.size ?? 1, count = a.length / 3;
    M.compose(P1.set(...(it.at || [0, 0, 0])), Q.setFromEuler(E.set(it.lean ?? 0, it.turn ?? 0, 0, 'YXZ')), P2.setScalar(s)); const e = M.elements; N.getNormalMatrix(M); const q = N.elements;
    C1.set(it.tint ?? '#ffffff'); const tr = C1.r, tg = C1.g, tb = C1.b;
    for (let i = 0; i < count; i++, o++) {
      const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2], u = b[i * 3], v = b[i * 3 + 1], t = b[i * 3 + 2];
      pos[o * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      nor[o * 3] = (q[0] * u + q[3] * v + q[6] * t) * s; nor[o * 3 + 1] = (q[1] * u + q[4] * v + q[7] * t) * s; nor[o * 3 + 2] = (q[2] * u + q[5] * v + q[8] * t) * s;
      col[o * 3] = c[i * 3] * tr; col[o * 3 + 1] = c[i * 3 + 1] * tg; col[o * 3 + 2] = c[i * 3 + 2] * tb;
      if (w && w[i]) { lit[o] = w[i]; shines = true; } else if (it.shine) { lit[o] = it.shine; shines = true; }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (shines) out.setAttribute('glow', new THREE.BufferAttribute(lit, 1));
  return out;
}

const mixTo = (c, to, k) => { if (k > 0) { k = Math.min(1, k); c[0] += (to.r - c[0]) * k; c[1] += (to.g - c[1]) * k; c[2] += (to.b - c[2]) * k; } }, LAND = Object.fromEntries(Object.entries({ rock: '#8d8a82', cliff: '#75726f', band: '#a39d8f', mud: '#8c7b5c', dry: '#b9ae68', lush: '#7dab52', high: '#a3a878', snow: '#f1f5f9', sand: '#cdbb8c', bed: '#5f8378' }).map(([k, v]) => [k, new THREE.Color(v)])), soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
LAND.snow.multiplyScalar(1.18); // most of it lies in the shade of its own slope
const DARK = Object.fromEntries(Object.entries(LAND).map(([k, c]) => [k, k === 'snow' ? new THREE.Color(c.r * 2.1, c.g * 1.2, c.b * 0.64) : new THREE.Color(c.r * 2.5, c.g * 1.45, c.b * 0.78)]));
/** The colour of the land by its shape: sand by the water, dry where it is hot, stone where it is steep, snow on the tops. `c` is the grass, and is changed. */
export function landColor(world, c, x, z, h, steep, chance) {
  const q = (chance - 0.5) * 2, L = dark ? DARK : LAND, hot = soft(0.05, 0.42, world.relief.heat(x, z)), wave = Math.sin(x * 0.055 + Math.sin(z * 0.04) * 1.7) + Math.sin(z * 0.061 + 2); mixTo(c, LAND.dry, hot * 0.55); mixTo(c, LAND.lush, (1 - soft(1, 5, h)) * 0.6 * (1 - hot)); mixTo(c, LAND.high, soft(13, 26, h + q * 2) * 0.8);
  mixTo(c, L.rock, soft(24, 34, h + q * 3) * 0.75);
  // Steep rock lies in layers, so a wall is never one flat colour.
  const bare = soft(0.66, 0.92, steep + q * 0.05); if (bare > 0) { const layer = Math.sin(h * 1.55 + wave * 1.2 + q * 0.5); mixTo(c, layer > 0.45 ? L.band : layer < -0.5 ? L.cliff : L.rock, bare); }
  if (h > 27) mixTo(c, L.snow, soft(32, 35, h + wave * 1.8 + q * 0.4) * (1 - soft(0.72, 1, world.steepAt(x, z, 5) + q * 0.05))); // by the lie of the land around, so it stays in one piece
  mixTo(c, L.sand, (1 - soft(0.2, 0.62, h + q * 0.12)) * 0.95); mixTo(c, L.mud, (1 - soft(0.04, 0.2, h + q * 0.05)) * 0.9); mixTo(c, L.bed, 1 - soft(-0.5, 0.02, h)); return c;
}
/** By night the land is tinted blue. What is pale or grey by day gets that tint taken out again, or snow would shine like a lamp and rock turn black. */
let dark = false; export const landByNight = (on) => { dark = on; };

/** The grass of one square: uneven facets that meet the next square exactly at the rim. With a `world` it goes up and down. */
export function grassTile([x0, z0, x1], step = 3, world = null) {
  const n = Math.round((x1 - x0) / step), pos = new Float32Array(n * n * 18), nor = new Float32Array(n * n * 18), col = new Float32Array(n * n * 18), base = new THREE.Color(GRASS); let o = 0;
  const at = (i, k) => { const rim = i === 0 || k === 0 || i === n || k === n, gx = x0 / step + i, gz = z0 / step + k; return [x0 + i * step + (rim ? 0 : (speck(gx, gz, 1) - 0.5) * step * 0.7), z0 + k * step + (rim ? 0 : (speck(gx, gz, 2) - 0.5) * step * 0.7)]; };
  const P = Array.from({ length: (n + 1) ** 2 }, (_, q) => at(q % (n + 1), Math.floor(q / (n + 1))));
  if (world) for (const p of P) p[2] = world.heightAt(p[0], p[1]);
  const own = [0, 0, 0], tri = (a, b, c, i, k, w) => {
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3, t = 0.05 * Math.sin(x * 0.11) + 0.05 * Math.cos(z * 0.13 + 1) + (speck(x0 + i, z0 + k, w) - 0.5) * 0.055, r = t > 0 ? 1 - t : 1 + t, g = t > 0 ? t : 0;
    own[0] = base.r * r + g; own[1] = base.g * r + g; own[2] = base.b * r + g; let nx = 0, ny = 1, nz = 0;
    if (world) { const ux = b[0] - a[0], uy = b[2] - a[2], uz = b[1] - a[1], vx = c[0] - a[0], vy = c[2] - a[2], vz = c[1] - a[1]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) * Math.sign(ny); nx /= l; ny /= l; nz /= l; landColor(world, own, x, z, (a[2] + b[2] + c[2]) / 3, world.steepAt(x, z, step * 0.7), speck(x0 + i, z0 + k, w + 5)); }
    for (const p of [a, b, c]) { pos[o] = p[0]; pos[o + 1] = p[2] || 0; pos[o + 2] = p[1]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; col[o] = own[0]; col[o + 1] = own[1]; col[o + 2] = own[2]; o += 3; }
  };
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const a = P[k * (n + 1) + i], b = P[(k + 1) * (n + 1) + i], c = P[(k + 1) * (n + 1) + i + 1], d = P[k * (n + 1) + i + 1];
    if ((i + k) % 2) { tri(a, b, c, i, k, 3); tri(a, c, d, i, k, 4); } else { tri(a, b, d, i, k, 3); tri(b, c, d, i, k, 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Which trees of the library stand for a fir, a round and a slim tree (data/lands.json), in each land. */
const TREES = {
  sunlitClearing: ['birch2', 'oak1', 'birch1'], tallGrass: ['oak3', 'oak2', 'poplar1'], marsh: ['willow2', 'willow1', 'dead1'], ashField: ['burnt1', 'dead2', 'dead1'], shadedRocks: ['pine1', 'pine2', 'tallpine2'],
};
/** How each of the `woods` in data/lands.json looks, by id: its trees, ground, and what grows below. */
const WOODS = {
  pine: { trees: ['pine1', 'pine2', 'tallpine1'], floor: '#64834a', low: ['fern2', 'sapling2', 'mushroom2'] },
  oak: { trees: ['oak2', 'oak1', 'oak3'], floor: '#6f8a46', low: ['fern1', 'fern2', 'foxglove1'] },
  birch: { trees: ['birch1', 'birch2', 'birch2'], floor: '#8a9f52', low: ['bluebell1', 'fern1', 'stump1'] },
  maple: { trees: ['maple1', 'maple2', 'maple2'], season: 'autumn', floor: '#a3924c', low: ['leafpile1', 'leafpile1', 'mushroom1'] },
  blossom: { trees: ['blossom2', 'blossom1', 'blossom1'], season: 'spring', floor: '#93b058', low: ['flowerpatch1', 'daisy1', 'tulip1'] },
};
const DIM = { day: [1, 1, 1], night: [0.42, 0.6, 0.78] }; // the night takes the warm colours first
const SWAY = 0.25, ROOM = 0.86; // the most any piece bends, in metres; and how large the library's trees stand here

/** A shape made here, as the library has them: colours in bytes, and its light in `fx`. */
function likeLibrary(g) {
  const c = g.attributes.color.array, w = g.attributes.glow?.array, n = c.length / 3, fx = new Uint8Array(n * 4); if (w) for (let i = 0; i < n; i++) fx[i * 4] = Math.min(255, w[i] * 255);
  g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(c, (x) => Math.min(255, x * 255)), 3, true)); g.setAttribute('fx', new THREE.BufferAttribute(fx, 4, true)); return g;
}

/** In small steps, like `build`. Pieces of the library as one geometry: [shape, item, how much it bends]. A tint goes on the leaves only. */
function* planted(list, dim) {
  let n = 0; for (const [g] of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 3), fx = new Uint8Array(n * 4); let o = 0, since = 0;
  for (const [g, it, wind] of list) {
    const a = g.attributes.position.array, b = g.attributes.normal.array, c = g.attributes.color.array, f = g.attributes.fx.array, count = a.length / 3, s = it.size ?? 1, sin = Math.sin(it.turn || 0) , cos = Math.cos(it.turn || 0), [x0, y0, z0] = it.at, k = wind / SWAY;
    C1.set(it.tint ?? '#ffffff'); const t = it.tint ? [C1.r * 255, C1.g * 255, C1.b * 255] : null;
    for (let i = 0; i < count; i++, o++) {
      const x = a[i * 3], z = a[i * 3 + 2], u = b[i * 3], w = b[i * 3 + 2], p = f[i * 4 + 2];
      pos[o * 3] = x0 + (x * cos + z * sin) * s; pos[o * 3 + 1] = y0 + a[i * 3 + 1] * s; pos[o * 3 + 2] = z0 + (z * cos - x * sin) * s;
      nor[o * 3] = u * cos + w * sin; nor[o * 3 + 1] = b[i * 3 + 1]; nor[o * 3 + 2] = w * cos - u * sin;
      for (let q = 0; q < 3; q++) col[o * 3 + q] = (t && p > 2 ? (t[q] * p) / 255 : c[i * 3 + q]) * dim[q];
      fx[o * 4] = f[i * 4]; fx[o * 4 + 1] = Math.min(255, f[i * 4 + 1] * k); fx[o * 4 + 2] = p; fx[o * 4 + 3] = f[i * 4 + 3];
    }
    if ((since += count) > 6000) { since = 0; yield; }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); out.setAttribute('fx', new THREE.BufferAttribute(fx, 4, true));
  return out;
}

export function createSquares(mats, sky = null) {
  const wood = natureMaterial({ wind: SWAY, leafy: true, clear: true, rim: true });
  /** Close by, the light version of a square is not seen, but still throws the shadow: that saves half the work. */
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  let nature = null;
  /** The library comes after the rest, so the game starts as fast as before. */
  const ready = loadNature(['trees', 'plants', 'rocks', 'ruins', 'lairs']).then((lib) => { nature = lib; }).catch((err) => console.warn(`The wild has no plants: ${err.message}`));
  const group = new THREE.Group(), drawn = new Map(), queue = [];
  // Everything flat of a square is one mesh: later facets cover earlier ones, as paint would.
  const flat = matt(), paint = matt({ lay: true }), marks = new THREE.MeshBasicMaterial({ color: '#8fe8ff', transparent: true, opacity: 0.14, toneMapped: false }), lit = marks.clone(); // the marks on a gate that sleeps, and on one that is awake
  // The land beyond the squares: what one sees from a hill, a mountain with its woods, a river that goes on.
  const far = new THREE.Group(), beyond = new Map(), river = sky && createWater(sky, { real: true, shallow: '#62b4c4', deep: '#26718f', waves: 0.45 }); group.add(far); group.visible = false; // until a trip starts
  let world = null, tod = null, tint = TINT.day;

  /** Builds a square in small steps. Each `yield` is a place to stop until the next frame. */
  function* build(c, v) {
    const rand = seeded(1 + (mix(world.seed, c.i, c.j, 21) % 2147483000)), [x0, z0, x1, z1] = c.box, id = c.land?.id, t = { x: c.at[0], z: c.at[1], r: c.radius };
    const anywhere = (room = 0) => [rand.range(x0 + room, x1 - room), rand.range(z0 + room, z1 - room)], off = (x, z, room) => !c.radius || c.mark || Math.hypot(x - t.x, z - t.z) > t.r + room;
    const spot = (from, to) => { const a = rand() * 6.283, r = Math.sqrt(from * from + rand() * (to * to - from * from)) * t.r; return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]; };
    const G = groundPatches(), P = groundPatches(), W = groundPatches(), pools = [], cracks = [], high = world.heightAt, green = (x, z, r) => high(x, z) > 1.3 && high(x, z) < 20 && world.steepAt(x, z, 1 + r) < 0.5, grows = (x, z) => { const h = high(x, z); return h > 0.45 && h < 30 && world.steepAt(x, z) < 0.8; };
    for (let i = 0; i < 9; i++) { const r = rand.range(1.4, 4), [x, z] = anywhere(r * 1.2); if (green(x, z, r)) G.blob(x, z, r, shade(GRASS, i % 2 ? 0.06 : -0.08), { sides: 11, wonk: 0.32 }); }
    const kindOf = c.wood ? WOODS[c.wood.id] || WOODS.pine : null;
    if (kindOf) for (let i = 0; i < 16; i++) { const r = rand.range(3, 7), [x, z] = anywhere(r * 1.2); if (green(x, z, r)) G.blob(x, z, r, shade(kindOf.floor, i % 2 ? 0.05 : -0.07), { sides: 12, wonk: 0.3 }); }
    if (c.mark) { P.blob(t.x, t.z, t.r * 0.72, '#8aa05c', { sides: 26, wonk: 0.16 }); for (let i = 0; i < 6; i++) { const [x, z] = spot(0.1, 0.8); P.blob(x, z, rand.range(0.8, 1.8), i % 2 ? shade(PATH, -0.12) : '#7f9855', { sides: 10, wonk: 0.32 }); } }
    if (c.gate) { P.blob(t.x, t.z, 6.4, '#93a566', { sides: 24, wonk: 0.18 }); P.blob(t.x, t.z, 3.9, shade(PATH, -0.12), { sides: 20, wonk: 0.14 }); for (let i = 0; i < 9; i++) { const a = i * 0.7; P.blob(t.x + Math.sin(a) * 2.6, t.z + Math.cos(a) * 2.6, rand.range(0.5, 0.8), '#a3a49c', { sides: 7, wonk: 0.2 }); } }
    if (c.j === -2 && (c.i === 0 || c.i === -1)) P.path([[0, z0 + 30], [0, z1]], 2.1, PATH); // the road behind the first gate
    yield;
    if (id) {
      layFloor(G, P, rand, t, ...FLOOR[id]); yield;
      const dirt = { sunlitClearing: (i) => shade(GOLD, i % 2 ? 0.12 : -0.1), ashField: (i) => shade(ASH, i % 2 ? 0.12 : -0.22), shadedRocks: (i) => (i % 3 ? shade(SLATE, -0.1) : '#6d8a72'), marsh: (i) => shade(MUD, i % 2 ? 0.1 : -0.12) }[id];
      if (dirt) for (let i = 0; i < 8; i++) { const [x, z] = spot(0, 0.8); P.blob(x, z, rand.range(0.9, 2), dirt(i), { sides: 10, wonk: 0.32 }); }
      if (id === 'marsh') {
        for (const [a, k, r] of [[0.4, 0.62, 3.3], [1.75, 0.6, 2.5], [2.9, 0.66, 3], [4.1, 0.6, 2.8], [5.35, 0.66, 2.5], [3.4, 0.08, 2.6]]) { const b = a + c.turn, q = (r * t.r) / 16; pools.push([t.x + Math.sin(b) * k * t.r, t.z + Math.cos(b) * k * t.r, q]); }
        for (const L of [P, W]) for (const [x, z, r] of pools) { L.blob(x, z, r + 0.45, '#49695f', { sides: 18, wonk: 0.16 }); L.blob(x, z, r, POOL, { sides: 18, wonk: 0.14, vary: 0.16 }); }
      }
      if (id === 'ashField') {
        for (let i = 0; i < 9; i++) { let [x, z] = spot(0.1, 0.68), a = rand() * 6.283; const line = [[x, z]]; for (let k = 0; k < 4; k++) { a += rand.range(-0.8, 0.8); x += Math.sin(a) * 1.5; z += Math.cos(a) * 1.5; line.push([x, z]); } cracks.push(line); W.path(line, 0.5, '#352a28', { wonk: 0.3 }); P.path(line, 0.5, '#352a28', { wonk: 0.3 }); }
        for (const line of cracks) { W.path(line, 0.15, '#ff7a34', { wonk: 0.12, vary: 0.3 }); P.path(line, 0.15, '#ff7a34', { wonk: 0.12, vary: 0.3 }); }
      }
      yield;
    }
    world.heightAt(...c.mid); yield; const tile = grassTile(c.box, FINE, world); yield;
    const floor = new THREE.Mesh(merged([[tile, { tint: tint.land }]]), flat); floor.receiveShadow = true; floor.renderOrder = -10; v.base.add(floor); yield;
    const spots_ = merged([[G.geometry(), { tint: tint.land }], [P.geometry(), { tint: tint.patch }]]); if (spots_.attributes.position.count) { const m = new THREE.Mesh(drapeGeometry(spots_, high, true), paint); m.receiveShadow = true; m.renderOrder = -9; v.base.add(m); } yield;
    const wet = waterIn(c, FINE); if (wet) v.base.add(wet);

    // What stands there. Moss glows a little by night, so it still shows on dark rock.
    const K = createKit(900 + mod(c.i * 7 + c.j, 50)), R = createKit(501), Mo = createKit(502);
    addSolids(c, K, R, Mo); yield;
    if (c.gate) { const S = createKit(866); addOldGate(R, Mo, S, c.at); v.marks = new THREE.Mesh(drapeGeometry(S.geometry(), high), marks); v.base.add(v.marks); }
    const night = tod === 'night', stand = [], made = [[K.geometry()], [R.geometry()], [Mo.geometry(), { tint: night ? '#c8a8f0' : '#83a558', shine: night ? 0.1 : 0 }]].filter(([g]) => g.attributes.position.count);
    const own = made.length ? likeLibrary(drapeGeometry(merged(made), high)) : null; yield;
    const root = (x, z, sink = 0) => high(x, z) - sink * Math.min(1, world.steepAt(x, z));
    // Trees, bushes and the big pieces of a landmark: a light version for far away, and the real one for close by.
    const names = kindOf?.trees || TREES[id] || TREES[['sunlitClearing', 'tallGrass', 'shadedRocks'][mix(world.seed, c.i, c.j, 23) % 3]], season = kindOf?.season || 'summer';
    const leaf = (name, x, z) => { const kind = nature.info(name).leaves, color = leafColor(kind, season, speck(x, z, 3)); return color && night && kind === 'light' ? shade(color, -0.42) : color; }; // pale leaves would shine at night
    for (const s of c.trees) { const name = names[{ fir: 0, round: 1, slim: 2 }[s.shape]]; stand.push([name, { at: [s.at[0], root(...s.at, 0.4), s.at[1]], turn: s.turn, size: s.size * ROOM, tint: leaf(name, ...s.at) }]); }
    for (const b of c.bushes) { const name = id === 'ashField' ? 'feathergrass1' : speck(...b.at) < 0.5 ? 'bush1' : speck(...b.at) < 0.8 ? 'bush2' : 'berrybush1'; stand.push([name, { at: [b.at[0], root(...b.at, 0.3) - 0.03, b.at[1]], turn: b.turn, size: b.size * (id === 'ashField' ? 1.1 : 0.9), tint: leaf(name, ...b.at) }]); }
    // Rocks and slabs that stick out of the steep places.
    const crag = seeded(1 + (mix(world.seed, c.i, c.j, 33) % 2147483000)); let crags = 0;
    for (let i = 0; i < 70 && crags < 16; i++) { const x = crag.range(x0 + 2, x1 - 2), z = crag.range(z0 + 2, z1 - 2), s = world.steepAt(x, z, 1.5); if (s < 0.95 || high(x, z) < 0.6) continue; crags += 1; const name = crag.pick(s > 1.3 ? ['clifflow1', 'slab1', 'boulder4'] : ['boulder1', 'boulder2', 'boulder3', 'slab1']), size = crag.range(0.7, 1.25); if (nature.has(name)) stand.push([name, { at: [x, high(x, z) - 0.5 * size * Math.min(1.4, s), z], turn: Math.atan2(high(x - 1.5, z) - high(x + 1.5, z), high(x, z - 1.5) - high(x, z + 1.5)), size }]); }
    if (c.mark?.pieces) { const p = placePiece(c.mark.pieces, c.at, c.turn); for (const s of p) stand.push([s.id, { at: [s.at[0], high(...s.at) - (/^(arch|boulder)/.test(s.id) ? 0.12 : 0), s.at[1]], turn: s.turn + c.turn, size: s.size, tint: leaf(s.id, ...s.at) }]); }
    const plantAll = function* (far) { const list = []; for (const [name, it] of stand) { if (!nature.unpacked(name, far)) yield; list.push([nature.shape(name, far), it, nature.info(name).wind || 0]); } if (own) list.push([own, { at: [0, 0, 0] }, 0]); const m = new THREE.Mesh(yield* planted(list, DIM[tod]), wood); m.castShadow = far; m.receiveShadow = true; return m; };
    if (stand.length || own) { v.far = yield* plantAll(true); v.base.add(v.far); }
    v.ready = true; yield;

    // ---- Only close by: plants, water, light in the air ---------------------------------------------------
    while (!v.wants) yield 'wait';
    if (v.far) { v.near = yield* plantAll(false); v.base.add(v.near); yield; }
    const put = (mesh) => { v.detail.add(drape(mesh, high, { flat: mesh.material.depthWrite === false && !mesh.isInstancedMesh })); return mesh; }, copy = (x, z, a, b, tints) => ({ at: [x, 0, z], turn: rand() * 6.28, size: rand.range(a, b), tint: rand.pick(tints) });
    if (pools.length || cracks.length) { const m = new THREE.Mesh(W.geometry(), pools.length ? mats.water : mats.crack); m.receiveShadow = true; m.renderOrder = -8.9; put(m); yield; }
    const tufts = [], sprigs = [], flowers = [], lots = c.kind === 'woods' ? 60 : 84;
    for (let i = 0; i < lots; i++) { const [cx, cz] = anywhere(1.5); for (let k = 0; k < 6; k++) { const x = cx + rand.range(-1.5, 1.5), z = cz + rand.range(-1.5, 1.5); if (off(x, z, 0.6) && grows(x, z)) (k ? sprigs : tufts).push(copy(x, z, k ? 0.8 : 0.75, k ? 1.6 : 1.4, ['#86ad50', '#79a24b', '#98b957', '#6d9848'])); } }
    for (let i = 0; i < 7; i++) { const [x, z] = anywhere(1.2), f = rand.pick(['#f3e6cf', '#e3b9c4', '#c9bfe6', '#f1d98e']); for (let k = 0; k < 4; k++) { const px = x + rand.range(-1, 1), pz = z + rand.range(-1, 1); if (off(px, pz, 0.5) && grows(px, pz)) flowers.push(copy(px, pz, 0.8, 1.2, [f])); } }
    put(scatter(plant.tuftShape(), mats.leaf, tufts)); yield; put(scatter(plant.sprigShape(), mats.leaf, sprigs)); yield;
    // What grows between the trees, and small things that make a place its own.
    const low = [], under = (name, count, from, to, where = () => anywhere(1.5)) => { if (nature.has(name)) for (let i = 0; i < count; i++) { const [x, z] = where(), size = rand.range(from, to); if (grows(x, z) && !c.trees.some((t) => Math.hypot(t.at[0] - x, t.at[1] - z) < 0.9)) low.push([nature.shape(name, name === 'bluebell1' || name === 'flowerpatch1'), { at: [x, high(x, z) - 0.03, z], turn: rand() * 6.28, size, tint: leaf(name, x, z) }, nature.info(name).wind || 0]); } };
    const outside = () => { let at; for (let i = 0; i < 6; i++) { at = anywhere(1.5); if (off(...at, 0.8)) break; } return at; };
    if (kindOf) { under(kindOf.low[0], 26, 0.8, 1.3); under(kindOf.low[1], 14, 0.8, 1.2); under(kindOf.low[2], 6, 0.9, 1.4); under('log2', 2, 0.9, 1.3); }
    else { under('stones1', 5, 0.8, 1.5, outside); under(['lavender1', 'poppy1', 'daisy1'][mix(world.seed, c.i, c.j, 24) % 3], 14, 1, 1.4, outside); under('fern1', 5, 0.8, 1.3, outside); if (c.trees.length > 10) under('stump1', 1, 0.8, 1.1, outside); }
    if (id === 'marsh') { under('cattail1', 26, 0.8, 1.2, () => spot(0.84, 1.04)); pools.forEach(([x, z, r], i) => i % 2 && low.push([nature.shape('lotus1'), { at: [x + r * 0.3, high(x + r * 0.3, z - r * 0.2) + 0.02, z - r * 0.2], turn: i, size: 1.1 }, 0])); }
    if (wet) for (let x = x0 + 1; x < x1; x += 2.2) for (let z = z0 + 1; z < z1; z += 2.2) { // reeds and stones along the water
      const px = x + (speck(x, z, 5) - 0.5) * 2, pz = z + (speck(x, z, 6) - 0.5) * 2, h = high(px, pz), q = speck(x, z, 7); if (h < -0.3 || h > 0.4 || q > 0.42) continue;
      const name = q < 0.26 ? 'cattail1' : h > 0.05 ? 'stones1' : 'boulder1'; if (nature.has(name)) low.push([nature.shape(name), { at: [px, h - 0.05, pz], turn: q * 40, size: name === 'boulder1' ? 0.35 + q * 0.4 : 0.8 + speck(x, z, 8) * 0.5, tint: name === 'cattail1' ? leaf(name, px, pz) : undefined }, nature.info(name).wind || 0]);
    }
    if (id === 'ashField') under('drygrass1', 26, 0.8, 1.3, () => spot(0.9, 1.15));
    if (low.length) { const m = new THREE.Mesh(yield* planted(low, DIM[tod]), wood); m.receiveShadow = true; v.detail.add(m); } yield;
    if (id === 'sunlitClearing') {
      const gold = [], n = Math.round(760 * (t.r / 13) ** 2); for (let i = 0; i < n; i++) { const [x, z] = spot(i % 4 ? 0.55 : 0, 1); gold.push(copy(x, z, i % 4 ? 1 : 0.7, i % 4 ? 2 : 1.2, ['#e2c76f', '#d4b75f', '#ecd689', '#c9b262'])); }
      put(scatter(plant.sprigShape(), mats.gold, gold)); yield;
      for (let i = 0; i < 96; i++) { const k = Math.floor(i / 8), a = k * 0.52 + c.turn, r = t.r * (0.72 + 0.2 * speck(k, 4)); flowers.push(copy(t.x + Math.sin(a) * r + rand.range(-1.1, 1.1), t.z + Math.cos(a) * r + rand.range(-1.1, 1.1), 1, 1.6, ['#ffd83c', '#ffe26a'])); }
      if (tod !== 'night') put(sunShafts(Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + c.turn, r = t.r * (0.35 + 0.3 * speck(i, 6)); return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r, 0.8 + speck(i, 7) * 0.8]; })));
    }
    if (flowers.length) put(scatter(plant.flowerShape(), mats.petal, flowers)); yield;
    if (id === 'tallGrass') { const tall = [], step = 0.62, n = Math.ceil(t.r / step); for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) { const x = i * step + rand.range(-0.3, 0.3), z = k * step + rand.range(-0.3, 0.3), r = Math.hypot(x, z); if (r < t.r - 0.2 - rand() * 1.4) tall.push({ at: [t.x + x, 0, t.z + z], turn: rand() * 6.28, size: rand.range(0.8, 1.15) * (r > t.r - 2.5 ? 0.8 : 1), tint: rand.pick(['#6d9f47', '#5d9143', '#7bac50', '#528740']) }); } yield; put(scatter(plant.bladesShape(), mats.tall, tall)); yield; }
    if (id === 'marsh') {
      const reeds = [], pads = [], green = ['#7fa05c', '#6b9160', '#8fa75f'];
      pools.forEach(([x, z, r], n) => { for (let i = 0; i < 15; i++) { const a = n + Math.floor(i / 5) * 2.1 + rand.range(-0.35, 0.35), d = r + rand.range(0.1, 0.9); reeds.push(copy(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.8, 1.35, green)); } for (let i = 0; i < 5; i++) { const a = rand() * 6.283, d = r * rand.range(0.35, 0.8); pads.push(copy(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.8, 1.5, ['#79b06a', '#62a068', '#8dbb6c'])); } });
      for (let i = 0; i < 40; i++) { const [x, z] = spot(0.86, 1.02); reeds.push(copy(x, z, 0.7, 1.2, green)); }
      put(scatter(plant.reedShape(), mats.leaf, reeds, { cast: true })); put(scatter(plant.lilyShape(), mats.leaf, pads)); yield;
    }
    const air = (items, options) => { const m = glows(items, options); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(t.x, 1 + high(t.x, t.z), t.z), t.r + 9); m.frustumCulled = true; put(m); };
    if (cracks.length) { const embers = [], halos = []; for (let i = 0; i < 24; i++) { const line = cracks[i % cracks.length], p = line[Math.floor(rand() * line.length)]; embers.push({ at: [p[0], 0.05, p[1]], size: 0.09, color: '#ff8a3a', strength: 1.2, flicker: 0.5 }); } cracks.forEach((line) => line.forEach((p, i) => i % 2 && halos.push({ at: [p[0], 0.06, p[1]], size: 1.5, color: '#ff6a2a', strength: tod === 'night' ? 0.36 : 0.13, flat: true, flicker: 0.3 }))); air(embers, { drift: 0.25, rise: 2.4 }); air(halos); }
    if (tod === 'night' && (id === 'tallGrass' || id === 'sunlitClearing' || c.kind === 'woods')) air(Array.from({ length: 16 }, () => { const [x, z] = id ? spot(0, 0.95) : anywhere(4); return { at: [x, rand.range(0.9, 1.9), z], size: 0.16, color: '#ffc861', strength: 1.2, flicker: 0.9 }; }), { drift: 0.8 });
  }
  /** The water in a square, where the land lies lower than 0: loose triangles that know how far the bank is and where it flows. */
  function waterIn(c, step) {
    if (!river) return null; const [x0, z0] = c.box, n = Math.round((c.box[2] - x0) / step), list = [], h = (i, k) => world.heightAt(x0 + i * step, z0 + k * step);
    const at = (i, k) => { const x = x0 + i * step, z = z0 + k * step, r = world.relief.river(x, z), in_ = r.half - r.d; return in_ > -5 ? [x, z, Math.max(0, -h(i, k) * 6), r.way[0] * 1.5, r.way[1] * 1.5] : [x, z, Math.max(0, -h(i, k) * 4), 0, 0]; };
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (Math.min(h(i, k), h(i + 1, k), h(i, k + 1), h(i + 1, k + 1)) < 0.02) { const a = at(i, k), b = at(i, k + 1), d = at(i + 1, k + 1), e = at(i + 1, k); if ((i + k) % 2) list.push(a, b, d, a, d, e); else list.push(a, b, e, b, d, e); }
    return list.length ? river.pieces(list) : null;
  }
  const CROWN = { fir: '#4f7f49', round: '#6c9a4a', slim: '#86a552' }, WOOD = { pine: '#466f47', oak: '#5f8c43', birch: '#93a94e', maple: '#c98a3c', blossom: '#dfa9b8' }, OWN = { sunlitClearing: GOLD, tallGrass: '#5d8a42', marsh: MUD, ashField: ASH, shadedRocks: SLATE };
  /** A square seen from far away: its hills in the right colours, its trees as small cones. */
  function distant(c) {
    const tile = grassTile(c.box, ROUGH, world), p = tile.attributes.position.array, col = tile.attributes.color.array, own = c.land && new THREE.Color(OWN[c.land.id]), T = 7, pos = [], nor = [], tone = [], C2 = new THREE.Color();
    if (own) for (let i = 0; i < p.length; i += 9) { const x = (p[i] + p[i + 3] + p[i + 6]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (Math.hypot(x - c.at[0], z - c.at[1]) < c.radius) for (let k = 0; k < 9; k += 3) { col[i + k] = own.r; col[i + k + 1] = own.g; col[i + k + 2] = own.b; } }
    for (const t of c.trees) {
      const y = world.heightAt(...t.at), tall = t.size * (t.shape === 'round' ? 5 : 6.4), wide = t.size * (t.shape === 'round' ? 2.3 : t.shape === 'fir' ? 1.7 : 1.4), low = t.shape === 'round' ? 0.22 : 0.12; C2.set(c.wood ? WOOD[c.wood.id] || CROWN[t.shape] : CROWN[t.shape]).multiplyScalar(0.86 + 0.28 * speck(...t.at));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + t.turn, b = ((i + 1) / 5) * 6.283 + t.turn, m = (a + b) / 2; for (const [q, r, yy] of [[a, wide, low], [b, wide, low], [0, 0, 1]]) { pos.push(t.at[0] + Math.sin(q) * r, y + tall * yy, t.at[1] + Math.cos(q) * r); nor.push(Math.sin(m) * 0.75, 0.66, Math.cos(m) * 0.75); tone.push(C2.r, C2.g, C2.b); } }
    }
    const parts = [[tile, { tint: tint.land }]]; if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); parts.push([g, { tint: tint.leaf }]); }
    const g = new THREE.Group(), m = new THREE.Mesh(merged(parts), flat); m.renderOrder = -10.5; g.add(m); const wet = waterIn(c, ROUGH); if (wet) g.add(wet); return g;
  }
  const mod = (a, n) => ((a % n) + n) % n;

  function drop(key) { const v = drawn.get(key); drawn.delete(key); group.remove(v.base, v.detail); for (const g of [v.base, v.detail]) g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); }
  function lose(key) { const g = beyond.get(key); beyond.delete(key); far.remove(g); g.traverse((o) => o.geometry?.dispose()); }
  function clear() { for (const key of [...drawn.keys()]) drop(key); for (const key of [...beyond.keys()]) lose(key); queue.length = 0; }
  const away = (c, at) => world.away(c, at[0], at[2]);

  return {
    group, drawn, ready,
    /** Another world, or another time of day: start over. */
    use(next, time) {
      group.visible = !!next; if (!next) return;
      if (world?.seed === next.seed && tod === time) { world = next; return; }
      clear(); world = next; tod = time; landByNight(time === 'night'); climate.cool.value = time === 'night' ? 0.35 : 0; tint = TINT[time];
    },
    /**
     * Keeps the squares around `at` (the player, or the drone) in step, spending about `budget` milliseconds.
     * `now` builds everything at once, for the first picture of a trip. What is around `home` is kept: the drone comes back there.
     */
    sync(at, eye, budget = 2.5, now = false, home = null) {
      if (!world) return;
      // What is far away comes one square at a time, the closest first.
      const start = performance.now(); for (const [key, g] of beyond) { const v = drawn.get(key), d = world.away(g.userData.c, at[0], at[2]); g.visible = !(v?.ready && v.base.visible); if (d > FAR + 60) lose(key); }
      if (beyond.wait-- > 0 && !now) { /* looked a moment ago */ } else { const list = [], [i0, j0] = world.square(at[0] - FAR, at[2] - FAR), [i1, j1] = world.square(at[0] + FAR, at[2] + FAR); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = world.plan(i, j); if (!c.middle && !beyond.has(c.key) && away(c, at) < FAR) list.push(c); } list.sort((a, b) => away(a, at) - away(b, at)); beyond.wait = list.length ? 0 : 20; for (const c of now ? list : list.slice(0, 1)) { const g = distant(world.cell(c.i, c.j)); g.userData.c = c; beyond.set(c.key, g); far.add(g); } }
      if (!nature) return;
      for (const c of world.around(at[0], at[2], SEEN)) if (!c.middle && !drawn.has(c.key) && away(c, at) <= SEEN) { const v = { c, base: new THREE.Group(), detail: new THREE.Group(), ready: false, done: false, wants: false }; v.steps = build(c, v); v.detail.visible = false; drawn.set(c.key, v); group.add(v.base, v.detail); }
      for (const [key, v] of drawn) { const d = away(v.c, at); if (d > KEPT) { if (home && away(v.c, home) <= SEEN) { v.base.visible = v.detail.visible = false; v.d = 1e3; } else drop(key); continue; } v.d = Math.min(d, eye ? away(v.c, eye) : d); if (v.d < CLOSE) v.wants = true; v.base.visible = d <= SEEN + 10; v.detail.visible = v.d < CLOSE + 8; if (v.near) { v.near.visible = v.detail.visible; v.far.material = v.near.visible ? shadowOnly : wood; } }
      const todo = [...drawn.values()].filter((v) => !v.done && (!v.ready || v.wants)).sort((a, b) => a.d + (a.ready ? 45 : 0) - b.d - (b.ready ? 45 : 0));
      for (const v of todo) for (;;) {
        if (now ? v.d > CLOSE + 12 : performance.now() - start > budget) return;
        const step = v.steps.next(); if (step.done) { v.done = true; break; } if (step.value === 'wait') break;
      }
    },
    /** Lights the marks of the gates that are awake: `gates` as in core/trip/wilds.js. */
    wake(gates, t) { lit.opacity = 0.7 + 0.2 * Math.sin(t * 2); for (const g of gates) { const v = drawn.get(g.key); if (v?.marks) v.marks.material = g.awake ? lit : marks; } },
    /** Is a point in the leaves of a tree? The camera stays out of them. */
    leaves(x, y, z) {
      if (!world) return false; const [i0, j0] = world.square(x - 4, z - 4), [i1, j1] = world.square(x + 4, z + 4);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const t of world.cell(i, j).trees) { const s = t.size * ROOM, dx = x - t.at[0], dz = z - t.at[1]; if (dx * dx + dz * dz < (2.2 * s) ** 2 && y > (t.shape === 'fir' ? 0.8 : 1.6) * s && y < 6.5 * s) return true; }
      return false;
    },
    /** Is a point in tall grass? */
    deep: (x, z) => { const c = world?.cell(...world.square(x, z)); return !!c?.land && Math.hypot(x - c.at[0], z - c.at[1]) < c.radius + 2; },
  };
}
