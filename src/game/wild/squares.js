// The big wild, drawn in the squares of core/trip/world.js. A square is made of few parts: its floor, what stands on
// it, its trees. Close by it gets grass, reeds, water and light as well. How a kind of country looks is in country.js.
// Nothing that shows may depend on the square itself, or one would see the squares: colours, groves and paths go by place.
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
import { wayOut } from '../../core/solids.js';
import { drape, drapeGeometry } from '../heights.js';
import { createWater } from '../nature/water.js';
import { GRASS, GOLD, MUD, POOL, ASH, SLATE, TINT, addSolids, addOldGate, sunShafts } from './pieces.js';
import { COUNTRY, FAR_TREE, groundColor, countryAt, waves } from './country.js';

/** Metres from the player to the edge of a square: drawn at all, with all its plants, and kept. */
export const SEEN = 138, CLOSE = 24, KEPT = 182;
/** In thick woods one sees less far: beyond this the trees are drawn as simple shapes. And how close by every leaf (or every window) is drawn. */
const WOODS = 78, NEAR = 18, TOWN = 42, LOW = 24;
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

/** The grass of one square: uneven facets that meet the next square exactly at the rim. With a `world` it goes up and down. */
export function grassTile([x0, z0, x1], step = 3, world = null, dark = false, places = []) {
  const n = Math.round((x1 - x0) / step), pos = new Float32Array(n * n * 18), nor = new Float32Array(n * n * 18), col = new Float32Array(n * n * 18), base = new THREE.Color(GRASS); let o = 0;
  const at = (i, k) => { const rim = i === 0 || k === 0 || i === n || k === n, gx = x0 / step + i, gz = z0 / step + k; return [x0 + i * step + (rim ? 0 : (speck(gx, gz, 1) - 0.5) * step * 0.7), z0 + k * step + (rim ? 0 : (speck(gx, gz, 2) - 0.5) * step * 0.7)]; };
  const P = Array.from({ length: (n + 1) ** 2 }, (_, q) => at(q % (n + 1), Math.floor(q / (n + 1))));
  if (world) for (const p of P) p[2] = world.heightAt(p[0], p[1]);
  const own = [0, 0, 0], tri = (a, b, c, i, k, w) => {
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[1] + b[1] + c[1]) / 3, t = 0.05 * Math.sin(x * 0.11) + 0.05 * Math.cos(z * 0.13 + 1) + (speck(x0 + i, z0 + k, w) - 0.5) * 0.055, r = t > 0 ? 1 - t : 1 + t, g = t > 0 ? t : 0;
    own[0] = base.r * r + g; own[1] = base.g * r + g; own[2] = base.b * r + g; let nx = 0, ny = 1, nz = 0;
    if (world) { const ux = b[0] - a[0], uy = b[2] - a[2], uz = b[1] - a[1], vx = c[0] - a[0], vy = c[2] - a[2], vz = c[1] - a[1]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) * Math.sign(ny); nx /= l; ny /= l; nz /= l; const v = 1 + (speck(x0 + i, z0 + k, w) - 0.5) * 0.075; groundColor(world, own, x, z, (a[2] + b[2] + c[2]) / 3, world.steepAt(x, z, step * 0.7), speck(x0 + i, z0 + k, w + 5), dark, places); own[0] *= v; own[1] *= v; own[2] *= v; }
    for (const p of [a, b, c]) { pos[o] = p[0]; pos[o + 1] = p[2] || 0; pos[o + 2] = p[1]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; col[o] = own[0]; col[o + 1] = own[1]; col[o + 2] = own[2]; o += 3; }
  };
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const a = P[k * (n + 1) + i], b = P[(k + 1) * (n + 1) + i], c = P[(k + 1) * (n + 1) + i + 1], d = P[k * (n + 1) + i + 1];
    if ((i + k) % 2) { tri(a, b, c, i, k, 3); tri(a, c, d, i, k, 4); } else { tri(a, b, d, i, k, 3); tri(b, c, d, i, k, 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const DIM = { day: [1, 1, 1], night: [0.42, 0.6, 0.78] }; // the night takes the warm colours first
const SNOW = [221, 233, 250]; // in bytes, as the library has its colours
/** What shines by night: [colour, how large, how high up its light is]. */
const SHINES = { glowcap1: ['#4f9cff', 0.55, 0.62], glowcap2: ['#e07aff', 0.55, 0.62], glowshroom1: ['#5ce8e0', 0.4, 0.6], crystal1: ['#8a78ff', 0.5, 0.6], crystal2: ['#4ce0cc', 0.5, 0.6], moonrock1: ['#8fd8ff', 0.6, 0.6], lamppost2: ['#ffc46a', 0.6, 0.92], lamp1: ['#ffc46a', 0.6, 0.85], campfire1: ['#ff9a4c', 1.4, 0.5], forge1: ['#ff9a4c', 0.8, 0.4], shrine1: ['#6fe8c8', 0.7, 0.6], obelisk1: ['#7ff0e0', 0.7, 0.6], gatering1: ['#7ff0e0', 1.2, 0.5], generator1: ['#ffb04c', 0.8, 0.5], altar1: ['#b98aff', 0.7, 0.6], crystalcave1: ['#a78aff', 0.9, 0.5], eggs1: ['#b8f08a', 0.6, 0.6], slimepit1: ['#a8ec5c', 0.7, 1] };
const SWAY = 0.25, ROOM = 0.86; // the most any piece bends, in metres; and how large the library's trees stand here

/** A shape made here, as the library has them: colours in bytes, and its light in `fx`. */
function likeLibrary(g) {
  const c = g.attributes.color.array, w = g.attributes.glow?.array, n = c.length / 3, fx = new Uint8Array(n * 4); if (w) for (let i = 0; i < n; i++) fx[i * 4] = Math.min(255, w[i] * 255);
  g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(c, (x) => Math.min(255, x * 255)), 3, true)); g.setAttribute('fx', new THREE.BufferAttribute(fx, 4, true)); return g;
}

/** In small steps, like `build`. Pieces of the library as one geometry: [shape, item, how much it bends]. A tint goes on the leaves only. */
function* planted(list, dim) {
  const thin = dim[0] < 0.9 ? 0.55 : 1; let n = 0; for (const [g] of list) n += g.attributes.position.count; // thin leaves are lit from both sides, and would shine at night
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 3), fx = new Uint8Array(n * 4); let o = 0, since = 0;
  for (const [g, it, wind] of list) {
    const a = g.attributes.position.array, b = g.attributes.normal.array, c = g.attributes.color.array, f = g.attributes.fx.array, count = a.length / 3, s = it.size ?? 1, sin = Math.sin(it.turn || 0) , cos = Math.cos(it.turn || 0), [x0, y0, z0] = it.at, k = wind / SWAY;
    C1.set(it.tint ?? '#ffffff'); const t = it.tint ? [C1.r * 255, C1.g * 255, C1.b * 255] : null, cold = it.snow || 0; let stain = null; if (it.stain) { C1.set(it.stain); stain = [C1.r * 2.1, C1.g * 2.1, C1.b * 2.1]; }
    for (let i = 0; i < count; i++, o++) {
      const x = a[i * 3], z = a[i * 3 + 2], u = b[i * 3], w = b[i * 3 + 2], p = f[i * 4 + 2];
      pos[o * 3] = x0 + (x * cos + z * sin) * s; pos[o * 3 + 1] = y0 + a[i * 3 + 1] * s; pos[o * 3 + 2] = z0 + (z * cos - x * sin) * s;
      nor[o * 3] = u * cos + w * sin; nor[o * 3 + 1] = b[i * 3 + 1]; nor[o * 3 + 2] = w * cos - u * sin;
      // Snow lies on whatever faces up, more of it on leaves.
      const lamp = f[i * 4] > 24, by = lamp ? 1 : f[i * 4 + 3] > 127 ? thin * (thin < 1 ? it.dull || 1 : 1) : 1, snowy = cold > 0 && f[i * 4] < 60 && b[i * 3 + 1] > 1.02 - cold * (p > 2 ? 1.2 : 0.86); for (let q = 0; q < 3; q++) col[o * 3 + q] = Math.min(255, (snowy ? SNOW[q] * (0.9 + 0.1 * b[i * 3 + 1]) : t && p > 2 ? (t[q] * p) / 255 : c[i * 3 + q] * (stain ? stain[q] : 1)) * (lamp ? 1 : dim[q] * by));
      fx[o * 4] = f[i * 4]; fx[o * 4 + 1] = Math.min(255, f[i * 4 + 1] * k); fx[o * 4 + 2] = p; fx[o * 4 + 3] = f[i * 4 + 3];
    }
    if ((since += count) > 6000) { since = 0; yield; }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); out.setAttribute('fx', new THREE.BufferAttribute(fx, 4, true));
  return out;
}

export function createSquares(mats, sky = null) {
  const wood = natureMaterial({ wind: SWAY, leafy: true, clear: true, rim: true }), blades = natureMaterial({ wind: 0.11, part: true, own: true }); // the short grass of the library, which gives way around creatures
  /** Close by, the light version of a square is not seen, but still throws the shadow: that saves half the work. */
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  let nature = null;
  /** The library comes after the rest, so the game starts as fast as before. The far shapes made without it stay until each has a better one (`sync`), or the ground would be missing. */
  const ready = loadNature(['trees', 'plants', 'rocks', 'ruins', 'city', 'lairs', 'homes', 'village', 'relics']).then((lib) => { nature = lib; beyond.wait = 0; }).catch((err) => console.warn(`The wild has no plants: ${err.message}`));
  const group = new THREE.Group(), drawn = new Map(), queue = [];
  // Everything flat of a square is one mesh: later facets cover earlier ones, as paint would.
  const flat = matt(), paint = matt({ lay: true }), marks = new THREE.MeshBasicMaterial({ color: '#8fe8ff', transparent: true, opacity: 0.14, toneMapped: false }), lit = marks.clone(), gold = marks.clone(); gold.color.set('#ffc35c'); // the marks on a gate that sleeps, on one that is awake, and on one where trips can start
  // The land beyond the squares: what one sees from a hill, a mountain with its woods, a river that goes on.
  const far = new THREE.Group(), beyond = new Map(), river = sky && createWater(sky, { real: true, shallow: '#62b4c4', deep: '#26718f', waves: 0.45 }); group.add(far); group.visible = false; // until a trip starts
  let world = null, tod = null, tint = TINT.day;

  /** Every place near a square that has a floor: the five lands, towns, and ground worn bare around whatever stands there. */
  const floors = new Map();
  function floorsNear(c) {
    let list = floors.get(c.key); if (list) return list; list = [];
    for (let a = c.i - 1; a <= c.i + 1; a++) for (let b = c.j - 1; b <= c.j + 1; b++) {
      const q = world.plan(a, b); if (q.land) list.push({ land: q.land.id, at: q.at, r: q.radius }); else if (q.town) list.push({ floor: q.town.floor, at: q.at, r: q.radius }); else if (q.mark || q.gate || q.nook) list.push({ worn: COUNTRY[q.biome].trail, k: q.gate ? 0.8 : 0.55, at: q.at, r: q.gate ? 6.4 : q.radius * 0.8 });
    }
    if (world.away({ middle: true }, ...c.mid) < 64) { for (const t of world.middle.lands) list.push({ land: t.id, at: t.center, r: t.radius }); list.push({ worn: COUNTRY.meadow.trail, k: 0.75, at: [world.first.at[0], world.first.at[1] + 1.5], r: 5 }); }
    floors.set(c.key, list); return list;
  }
  /** Which tree stands there. Where ash takes over, the last ones of the next country have burnt too. */
  const treeOf = (t) => COUNTRY[t.in !== 'ash' && t.in !== 'desert' && world.regions.share('ash', ...t.at) > 0.3 ? 'ash' : t.in].trees[t.pick];
  /** A road or path: a strip on the ground through `points`, `half` as wide, in final colours. Its edge depends on the place only, so it goes on unbroken in the next square. */
  function strip(out, points, half, wonk, color, shift = 0) {
    const side = []; for (let i = 0; i < points.length; i++) { const [x, z] = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, w = (k) => half + (speck(Math.round(x * 7), Math.round(z * 7), k + half * 9) - 0.5) * wonk; side.push([x + nx * (shift + w(1)), z + nz * (shift + w(1)), x + nx * (shift - w(2)), z + nz * (shift - w(2)), x, z]); }
    for (let i = 0; i < side.length - 1; i++) { const a = side[i], b = side[i + 1], t = color(a[4], a[5], i); for (const [v, k] of [[[a[0], a[1], b[0], b[1], a[2], a[3]], 1], [[b[0], b[1], b[2], b[3], a[2], a[3]], 0.96]]) for (let q = 0; q < 6; q += 2) { out.pos.push(v[q], 0, v[q + 1]); out.nor.push(0, 1, 0); out.col.push(t[0] * k, t[1] * k, t[2] * k); } }
  }
  const made3 = (out) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3)); return g; };
  /** Points close together along a line that has them far apart. */
  const denser = (line, n) => { const out = []; for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < n; k++) out.push([line[i][0] + ((line[i + 1][0] - line[i][0]) * k) / n, line[i][1] + ((line[i + 1][1] - line[i][1]) * k) / n]); out.push(line[line.length - 1].slice(0, 2)); return out; };
  const TRAIL = Object.fromEntries(Object.entries(COUNTRY).map(([id, c]) => { const t = new THREE.Color(c.trail); return [id, [t.r, t.g, t.b]]; }));
  /** Everything that leads somewhere, as one geometry: roads with ruts and old paving, footpaths, and stones in the fords. */
  function waysIn(c, trails) {
    const out = { pos: [], nor: [], col: [] }, night = tod === 'night', T1 = new THREE.Color(tint.patch), T0 = new THREE.Color(tint.land), g = [0, 0, 0];
    const trail = (x, z, k = 1) => { const t = [0, 0, 0]; for (const [id, w] of world.regions.at(x, z).list) for (let q = 0; q < 3; q++) t[q] += TRAIL[id][q] * w; return [t[0] * T1.r * k, t[1] * T1.g * k, t[2] * T1.b * k]; };
    /** Between the ground and the trail: `k` is how much of the trail. */
    const edge = (k, bright = 1) => (x, z, i) => { groundColor(world, g, x, z, world.heightAt(x, z), 0, 0.5, night); const t = trail(x, z, bright * (0.95 + 0.1 * speck(Math.round(x), Math.round(z), 3))); return [g[0] * T0.r + (t[0] - g[0] * T0.r) * k, g[1] * T0.g + (t[1] - g[1] * T0.g) * k, g[2] * T0.b + (t[2] - g[2] * T0.b) * k]; };
    const wide = world.wide, dry = (line) => { const runs = []; let run = null; for (const p of line) { if (world.heightAt(p[0], p[1]) > 0.06) { if (!run) runs.push(run = []); run.push(p); } else run = null; } return runs.filter((r) => r.length > 1); };
    for (const t of trails) for (const line of dry(denser(t, 3))) { strip(out, line, 0.95, 0.5, edge(0.4)); strip(out, line, 0.55, 0.34, edge(0.85)); }
    for (const { points } of world.roads.within(c.box, 4.5)) for (const line of dry(denser(points, 3))) {
      strip(out, line, wide + 0.75, 0.9, edge(0.42)); strip(out, line, wide, 0.4, edge(0.94)); for (const s of [-0.78, 0.78]) strip(out, line, 0.24, 0.2, edge(1, 0.86), s);
    }
    const stones = groundPatches(), [x0, z0, x1, z1] = c.box;
    for (const { points } of world.roads.within(c.box, 0)) for (const p of denser(points, 5)) { // old paving comes and goes
      const [x, z] = p, old = waves(x, z, 0.045, 8), h = world.heightAt(x, z); if (x < x0 || z < z0 || x >= x1 || z >= z1) continue; if (h > 0.1 && old > -0.1) for (let k = 0; k < 3; k++) { const q = speck(Math.round(x * 5), Math.round(z * 5), k); if (q < 0.25 + 0.7 * old) { const u = x + (speck(x, z, k + 4) - 0.5) * 2 * wide, w = z + (speck(z, x, k + 7) - 0.5) * 2 * wide; stones.blob(u, w, 0.24 + 0.32 * speck(x, k, z), shade(COUNTRY[world.regions.at(x, z).top].rock[2], (q - 0.3) * 0.4), { sides: 6, wonk: 0.3, rings: 1 }); } }
    }
    const paint = stones.geometry(); return [made3(out), paint];
  }

  /** How low a building stands: on the lowest of its corners, so none hangs in the air. */
  const footOf = (s) => { const h = (s.half || 6) * 0.95; return Math.min(...[[-h, -h], [h, -h], [h, h], [-h, h], [0, 0]].map(([u, w]) => world.heightAt(s.at[0] + u, s.at[1] + w))) - 0.08; };
  /** The streets of the city: worn asphalt with a pale walk on both sides, and grass wherever it broke. Each square draws the two on its far sides. */
  function streetsIn(c) {
    const out = { pos: [], nor: [], col: [] }, city = world.city; if (!city) return out; const night = tod === 'night', T = new THREE.Color(tint.patch), T0 = new THREE.Color(tint.land), g = [0, 0, 0], D = city.wide, tones = ['#6f7276', '#c9c4b2', '#d8cf9e'].map((h) => { const k = new THREE.Color(h); return [k.r * T.r, k.g * T.g, k.b * T.b]; });
    const over = (n, k, broken) => (x, z) => { groundColor(world, g, x, z, world.heightAt(x, z), 0, 0.5, night); const old = waves(x, z, 0.31, 6) + 0.5 * waves(x, z, 0.9, 2), much = k * (old > broken ? 0.25 : 1), t = tones[n], s = 0.93 + 0.14 * speck(Math.round(x * 2), Math.round(z * 2), n); return [g[0] * T0.r + (t[0] * s - g[0] * T0.r) * much, g[1] * T0.g + (t[1] * s - g[1] * T0.g) * much, g[2] * T0.b + (t[2] * s - g[2] * T0.b) * much]; };
    for (const s of [city.street(c.i, c.j, 'x'), city.street(c.i, c.j, 'z')]) {
      if (!s) continue; const line = Array.from({ length: 61 }, (_, k) => [s.from[0] + ((s.to[0] - s.from[0]) * k) / 60, s.from[1] + ((s.to[1] - s.from[1]) * k) / 60]);
      strip(out, line, D + 0.3, 0.3, over(0, 0.55, 0.9)); for (const e of [-2, -1, 0, 1, 2]) strip(out, line, D / 5 + 0.03, 0, over(0, 0.92, 0.62 + 0.1 * e), (e * D * 2) / 5); for (const e of [-1, 1]) strip(out, line, 0.72, 0.12, over(1, 0.85, 0.7), e * (D + 0.78));
      for (let k = 3; k < 57; k += 4) if (speck(s.from[0] + k, s.from[1], 9) > 0.3) strip(out, line.slice(k, k + 2), 0.09, 0.03, over(2, 0.75, 0.4));
    }
    return out;
  }

  /** Builds a square in small steps. Each `yield` is a place to stop until the next frame. */
  function* build(c, v) {
    const rand = seeded(1 + (mix(world.seed, c.i, c.j, 21) % 2147483000)), [x0, z0, x1, z1] = c.box, id = c.land?.id, t = { x: c.at[0], z: c.at[1], r: c.radius }, night = tod === 'night', places = floorsNear(c), high = world.heightAt, regions = world.regions, trails = c.sea ? [] : world.trailsIn(c.i, c.j);
    const anywhere = (room = 0) => [rand.range(x0 + room, x1 - room), rand.range(z0 + room, z1 - room)];
    const spot = (from, to) => { const a = rand() * 6.283, r = Math.sqrt(from * from + rand() * (to * to - from * from)) * t.r; return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]; };
    /** Is a point free for wild plants: outside the lands, not in the middle of a town, not on a road or path? */
    const walls = c.solids.filter((s) => s.of && s.top > 0.8);
    const off = (x, z, room = 0.6) => { if (world.city && (walls.some((s) => wayOut(s, x, z).gap < 0.15) || (world.city.toStreet(x, z) < world.city.wide + 1.4 && waves(x, z, 0.31, 6) + 0.5 * waves(x, z, 0.9, 2) < 0.5))) return false; for (const q of places) if (Math.hypot(x - q.at[0], z - q.at[1]) < (q.land ? q.r + room : q.floor ? q.r * 0.62 : q.r * 0.3)) return false; if (world.roads.near(x, z, 3).d < world.wide + 0.25 + room * 0.5) return false; for (const w of trails) for (let i = 0; i < w.length - 1; i++) { const [ax, az] = w[i], dx = w[i + 1][0] - ax, dz = w[i + 1][1] - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if ((x - ax - dx * k) ** 2 + (z - az - dz * k) ** 2 < 0.55) return false; } return true; };
    const G = groundPatches(), P = groundPatches(), W = groundPatches(), pools = [], cracks = [], grows = (x, z) => high(x, z) > 0.45 && world.steepAt(x, z) < 0.85;
    if (c.gate) for (let i = 0; i < 9; i++) { const a = i * 0.7; P.blob(t.x + Math.sin(a) * 2.6, t.z + Math.cos(a) * 2.6, rand.range(0.5, 0.8), '#a3a49c', { sides: 7, wonk: 0.2 }); }
    if (id) {
      const dirt = { sunlitClearing: (i) => shade(GOLD, i % 2 ? 0.12 : -0.1), ashField: (i) => shade(ASH, i % 2 ? 0.12 : -0.22), shadedRocks: (i) => (i % 3 ? shade(SLATE, -0.1) : '#6d8a72'), marsh: (i) => shade(MUD, i % 2 ? 0.1 : -0.12) }[id];
      if (dirt) for (let i = 0; i < 9; i++) { const [x, z] = spot(0, 0.8); P.blob(x, z, rand.range(0.9, 2), dirt(i), { sides: 10, wonk: 0.32 }); }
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
    high(...c.mid); yield; const tile = grassTile(c.box, FINE, world, night, places); yield;
    const floor = new THREE.Mesh(merged([[tile, { tint: tint.land }]]), flat); floor.receiveShadow = true; floor.renderOrder = -10; v.base.add(floor); yield;
    const streets_ = made3(c.sea ? { pos: [], nor: [], col: [] } : streetsIn(c)); yield;
    const [ways, paving] = c.sea ? [made3({ pos: [], nor: [], col: [] }), G.geometry()] : waysIn(c, trails); yield;
    const spots_ = merged([[G.geometry(), { tint: tint.land }], [streets_], [ways], [paving, { tint: tint.patch }], [P.geometry(), { tint: tint.patch }]].filter(([g]) => g.attributes.position?.count)); if (spots_.attributes.position.count) { const m = new THREE.Mesh(drapeGeometry(spots_, high, true), paint); m.receiveShadow = true; m.renderOrder = -9; v.base.add(m); } yield;
    const wet = waterIn(c, FINE); if (wet) v.base.add(wet); if (c.sea) { v.ready = true; return; }

    // What stands there. Moss glows a little by night, so it still shows on dark rock.
    const K = createKit(900 + mod(c.i * 7 + c.j, 50)), R = createKit(501), Mo = createKit(502), stand = [], shines = [];
    addSolids(c, K, R, Mo); yield;
    if (c.gate) { const S = createKit(866); addOldGate(R, Mo, S, c.at); v.marks = new THREE.Mesh(drapeGeometry(S.geometry(), high), marks); v.base.add(v.marks); }
    const made = [[K.geometry()], [R.geometry()], [Mo.geometry(), { tint: { snow: night ? '#dfe9ff' : '#f0f5fb', ash: night ? '#b9a8d0' : '#8d8590', desert: night ? '#d8c0c8' : '#d9a872' }[c.biome] || (night ? '#c8a8f0' : '#83a558'), shine: night ? 0.1 : 0 }]].filter(([g]) => g.attributes.position.count);
    const own = made.length ? likeLibrary(drapeGeometry(merged(made), high)) : null; yield;
    const root = (x, z, sink = 0) => high(x, z) - sink * Math.min(1, world.steepAt(x, z)), cold = (x, z, h) => Math.max(regions.share('snow', x, z), h > 38 ? 0.7 : 0);
    const leaf = (name, x, z, country) => { const kind = nature.info(name).leaves; if (kind === 'grass') return rand.pick(COUNTRY[country].grass); const color = leafColor(kind, COUNTRY[country].season || 'summer', speck(x, z, 3)); return color && night && kind === 'light' ? shade(color, -0.42) : color; }; // pale leaves would shine at night
    /** Something of the library at a place, with the snow, the leaves and the rock of its country. */
    const add = (name, x, z, { y = null, turn = 0, size = 1, country = c.biome } = {}) => { if (!nature.has(name)) return; const h = y ?? high(x, z), p = nature.info(name), it = { at: [x, h, z], turn, size, tint: leaf(name, x, z, country), snow: cold(x, z, h), stain: p.group === 'rocks' ? COUNTRY[country].stain : null, dull: p.group === 'ruins' || p.group === 'city' ? 0.5 : 1 }; stand.push([name, it]); const s = SHINES[name]; if (s && !(name === 'campfire1' && c.nook)) shines.push([x, h, z, p.size[1] * size, size, ...s]); return it; };
    for (const s of c.trees) add(treeOf(s), ...s.at, { y: root(...s.at, 0.4), turn: s.turn, size: s.size * ROOM, country: s.in });
    for (const l of c.logs) add('fallen1', ...l.at, { y: high(...l.at) - 0.12, turn: l.turn, size: l.size, country: l.in });
    for (const b of c.bushes) add(COUNTRY[b.in].bushes[b.pick % 3], ...b.at, { y: root(...b.at, 0.3) - 0.03, turn: b.turn, size: b.size * 0.9, country: b.in });
    // Rocks and slabs that stick out of the steep places.
    const crag = seeded(1 + (mix(world.seed, c.i, c.j, 33) % 2147483000)); let crags = 0;
    for (let i = 0; i < 90 && crags < 20; i++) { const x = crag.range(x0 + 2, x1 - 2), z = crag.range(z0 + 2, z1 - 2), s = world.steepAt(x, z, 1.5); if (s < 0.95 || s > 2.2 || high(x, z) < 0.6 || world.roads.near(x, z, 4).road) continue; crags += 1; const name = crag.pick(s > 1.3 ? ['clifflow1', 'slab1', 'boulder4', 'spire2'] : ['boulder1', 'boulder2', 'boulder3', 'slab1']), size = crag.range(0.7, 1.35); add(name, x, z, { y: high(x, z) - 0.5 * size * Math.min(1.4, s), turn: Math.atan2(high(x - 1.5, z) - high(x + 1.5, z), high(x, z - 1.5) - high(x, z + 1.5)), size, country: regions.at(x, z).top }); }
    const pieces = c.town ? c.pieces : c.mark?.pieces ? placePiece(c.mark.pieces, c.at, c.turn).map((s) => ({ ...s, turn: (s.turn || 0) + c.turn })) : c.nook ? placePiece(c.nook.pieces, c.at, c.turn).map((s) => ({ ...s, turn: (s.turn || 0) + c.turn })) : [], turning = [];
    if (c.side) pieces.push(c.side); pieces.push(...c.built);
    for (const s of pieces) { const p = nature.info(s.id), it = add(s.id, ...s.at, { y: s.base ? footOf(s) : s.float ? 0 : high(...s.at) - (/^(arch|boulder|bighead|hand|crater)/.test(s.id) ? 0.12 : 0) - (p.size[0] * (s.size || 1) > 3 ? 0.1 : 0), turn: s.turn, size: s.size || 1 }); if (p.parts?.length && it) turning.push([s.id, it]); }
    // The light version of everything is one mesh, sorted into quarters. Close by, a quarter gets every leaf (`quarter`), and its light version only throws the shadow.
    const middle_ = [x0 + (x1 - x0) / 2, z0 + (z1 - z0) / 2], part = (it) => (it.at[0] > middle_[0] ? 1 : 0) + (it.at[2] > middle_[1] ? 2 : 0);
    const plantAll = function* (far, only = null) { const list = [], groups = []; let from = 0; for (let q = 0; q < 4; q++) { if (only != null && only !== q) continue; for (const [name, it] of stand) { if (part(it) !== q) continue; if (!nature.unpacked(name, far)) yield; list.push([nature.shape(name, far), it, nature.info(name).wind || 0]); } if (own && (only ?? 0) === q) list.push([own, { at: [0, 0, 0] }, 0]); const to = list.reduce((n, [g]) => n + g.attributes.position.count, 0); groups.push([from, to - from, q]); from = to; } if (!list.length) return null; const g = yield* planted(list, DIM[tod]); if (only == null) for (const [a, n, q] of groups) g.addGroup(a, n, q); const m = new THREE.Mesh(g, wood); m.castShadow = far; m.receiveShadow = true; return m; };
    if (stand.length || own) { v.far = yield* plantAll(true); v.base.add(v.far); v.quarters = Array.from({ length: 4 }, (_, q) => ({ q, mid: [x0 + (x1 - x0) * (0.25 + 0.5 * (q % 2)), z0 + (z1 - z0) * (0.25 + 0.5 * (q >> 1))], mesh: null, steps: null, make: () => plantAll(false, q) })); v.reach = c.built.length > 2 || c.town ? TOWN : NEAR; }
    // Sails that turn, glass, lights that go round.
    for (const [name, it] of turning) { const m = nature.mesh(name, { cast: false }), g = new THREE.Group(); g.add(...m.children); g.position.set(...it.at); g.rotation.y = it.turn; g.scale.setScalar(it.size); v.base.add(g); yield; }
    v.ready = true; yield;

    // ---- Only close by: plants, water, light in the air ---------------------------------------------------
    while (!v.wants) yield 'wait';
    const put = (mesh) => { v.detail.add(drape(mesh, high, { flat: mesh.material.depthWrite === false && !mesh.isInstancedMesh })); return mesh; }, copy = (x, z, a, b, tints) => ({ at: [x, 0, z], turn: rand() * 6.28, size: rand.range(a, b), tint: rand.pick(tints) });
    if (pools.length || cracks.length) { const m = new THREE.Mesh(W.geometry(), pools.length ? mats.water : mats.crack); m.receiveShadow = true; m.renderOrder = -8.9; put(m); yield; }
    // Short grass, as thick as the country has it, in drifts that run on into the next square. Two kinds of tufts, one low and wide.
    const tufts = [], sprigs = [], flowers = [], shares = new Map(); for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (const [k, w] of regions.at(x0 + 2 + a * 18.6, z0 + 2 + b * 18.6).list) shares.set(k, Math.max(shares.get(k) || 0, w));
    for (let i = 0; i < 4600; i++) {
      const [x, z] = anywhere(), k = countryAt(world, x, z, rand()), L = COUNTRY[k]; if (shares.has('snow') && k !== 'snow' && regions.share('snow', x, z) > 0.28) continue; if (rand() > L.tufts * (0.62 + 0.75 * waves(x, z, 0.19, 4)) || !off(x, z) || !grows(x, z) || (k === 'coast' && regions.at(x, z).inland < 38 + rand() * 40)) continue;
      (i % 5 < 3 ? tufts : sprigs).push(copy(x, z, 0.85, 1.6, L.grass)); if (i % 300 === 0) yield;
    }
    v.grass = []; for (const [name, items] of [['tuft1', tufts], ['tuft2', sprigs]]) for (let q = 0; q < 4; q++) { // in quarters, so what is behind you or far off costs nothing
      const half = (x1 - x0) / 2, mid = [x0 + half * (0.5 + (q % 2)), z0 + half * (0.5 + (q >> 1))], own = items.filter((it) => (it.at[0] > x0 + half) === (q % 2 === 1) && (it.at[2] > z0 + half) === (q > 1)); if (own.length) { v.grass.push({ mesh: put(scatter(nature.shape(name), blades, own)), mid, all: own.length }); yield; }
    }
    // What grows between the trees, and small things that make a country its own.
    const low = [], lay = (name, x, z, size, country, up = -0.03) => { if (!nature.has(name)) return; const p = nature.info(name), h = high(x, z); low.push([nature.shape(name, p.triangles > 180), { at: [x, h + up, z], turn: rand() * 6.28, size, tint: leaf(name, x, z, country), snow: name.startsWith('frost') ? 0 : cold(x, z, h) * 0.8, stain: p.group === 'rocks' ? COUNTRY[country].stain : null }, p.wind || 0]); const s = SHINES[name]; if (s && low.length % 3 === 0) shines.push([x, h, z, p.size[1] * size, size, ...s]); };
    for (const [country, most] of shares) for (const [n, L] of COUNTRY[country].low.entries()) {
      const want = L.n * most; let got = 0;
      for (let i = 0; i < want * 4 && got < want; i++) {
        const [x, z] = anywhere(), patch = waves(x, z, 0.17, n * 4 + country.length); if (L.clump && patch < L.clump * 1.5 - 1.05 + rand() * 0.3) continue; if (rand() > regions.share(country, x, z)) continue;
        const h = high(x, z), sea = regions.at(x, z).inland; if (L.from != null && sea < L.from) continue; if (L.to != null && sea > L.to) continue;
        if (L.wet ? h < -0.45 || h > 0.75 : h < 0.45 || world.steepAt(x, z) > 0.85) continue; if (!off(x, z, 0.5)) continue; got += 1; lay(rand.pick(L.ids), x, z, rand.range(...L.size), country);
      }
      yield;
    }
    if (shares.has('marsh') || shares.has('meadow')) for (let i = 0; i < 90; i++) { const [x, z] = anywhere(1), h = high(x, z); if (h < -0.12 && h > -0.9 && regions.at(x, z).inland > 60 && waves(x, z, 0.3, 2) > 0.05) lay(i % 5 ? 'lilypad1' : 'lotus1', x, z, rand.range(0.8, 1.3), 'marsh', 0.03 - h); }
    if (id === 'marsh') { for (let i = 0; i < 26; i++) { const [x, z] = spot(0.84, 1.04); lay('cattail1', x, z, rand.range(0.8, 1.2), 'marsh'); } pools.forEach(([x, z, r], i) => i % 2 && lay('lotus1', x + r * 0.3, z - r * 0.2, 1.1, 'marsh', 0.02)); }
    if (wet) for (let x = x0 + 1; x < x1; x += 2.2) for (let z = z0 + 1; z < z1; z += 2.2) { // reeds and stones along the rivers
      const px = x + (speck(x, z, 5) - 0.5) * 2, pz = z + (speck(x, z, 6) - 0.5) * 2, h = high(px, pz), q = speck(x, z, 7); if (h < -0.3 || h > 0.4 || q > 0.42 || !off(px, pz, 0.3)) continue; const k = regions.at(px, pz), dry = k.top === 'snow' || k.top === 'ash' || k.top === 'desert'; if (k.inland < 70) continue;
      const name = q < 0.26 && !dry ? 'cattail1' : h > 0.05 ? 'stones1' : 'boulder1'; lay(name, px, pz, name === 'boulder1' ? 0.35 + q * 0.4 : 0.8 + speck(x, z, 8) * 0.5, k.top, -0.05);
    }
    if (id === 'ashField') for (let i = 0; i < 26; i++) { const [x, z] = spot(0.9, 1.15); if (grows(x, z)) lay('drygrass1', x, z, rand.range(0.8, 1.3), 'ash'); }
    v.low = []; for (let q = 0; q < 4; q++) { const own = low.filter(([, it]) => part(it) === q); if (!own.length) continue; const m = new THREE.Mesh(yield* planted(own, DIM[tod]), wood); m.receiveShadow = true; v.detail.add(m); v.low.push({ mesh: m, mid: [x0 + (x1 - x0) * (0.25 + 0.5 * (q % 2)), z0 + (z1 - z0) * (0.25 + 0.5 * (q >> 1))] }); yield; }
    if (id === 'sunlitClearing') {
      const gold = [], n = Math.round(760 * (t.r / 13) ** 2); for (let i = 0; i < n; i++) { const [x, z] = spot(i % 4 ? 0.55 : 0, 1); gold.push(copy(x, z, i % 4 ? 1 : 0.7, i % 4 ? 2 : 1.2, ['#e2c76f', '#d4b75f', '#ecd689', '#c9b262'])); }
      put(scatter(plant.sprigShape(), mats.gold, gold)); yield;
      for (let i = 0; i < 96; i++) { const k = Math.floor(i / 8), a = k * 0.52 + c.turn, r = t.r * (0.72 + 0.2 * speck(k, 4)); flowers.push(copy(t.x + Math.sin(a) * r + rand.range(-1.1, 1.1), t.z + Math.cos(a) * r + rand.range(-1.1, 1.1), 1, 1.6, ['#ffd83c', '#ffe26a'])); }
      if (!night) put(sunShafts(Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + c.turn, r = t.r * (0.35 + 0.3 * speck(i, 6)); return [t.x + Math.sin(a) * r, t.z + Math.cos(a) * r, 0.8 + speck(i, 7) * 0.8]; })));
    }
    if (!night && !id && c.trees.length > 40) { // where the leaves let the sun through
      const rays = []; for (let i = 0; i < 60 && rays.length < 7; i++) { const [x, z] = anywhere(4), k = world.canopyAt(x, z); if (k > 0.18 && k < 0.75 && !c.trees.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < 2.2)) rays.push([x, z, 0.7 + speck(i, c.i, 7) * 0.9]); } if (rays.length) put(sunShafts(rays, 1.5)); yield;
    }
    if (flowers.length) put(scatter(plant.flowerShape(), mats.petal, flowers)); yield;
    if (id === 'tallGrass') { const tall = [], step = 0.62, n = Math.ceil(t.r / step); for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) { const x = i * step + rand.range(-0.3, 0.3), z = k * step + rand.range(-0.3, 0.3), r = Math.hypot(x, z); if (r < t.r - 0.2 - rand() * 1.4) tall.push({ at: [t.x + x, 0, t.z + z], turn: rand() * 6.28, size: rand.range(0.8, 1.15) * (r > t.r - 2.5 ? 0.8 : 1), tint: rand.pick(['#6d9f47', '#5d9143', '#7bac50', '#528740']) }); } yield; put(scatter(plant.bladesShape(), mats.tall, tall)); yield; }
    if (id === 'marsh') {
      const reeds = [], pads = [], green = ['#7fa05c', '#6b9160', '#8fa75f'];
      pools.forEach(([x, z, r], n) => { for (let i = 0; i < 15; i++) { const a = n + Math.floor(i / 5) * 2.1 + rand.range(-0.35, 0.35), d = r + rand.range(0.1, 0.9); reeds.push(copy(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.8, 1.35, green)); } for (let i = 0; i < 5; i++) { const a = rand() * 6.283, d = r * rand.range(0.35, 0.8); pads.push(copy(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.8, 1.5, ['#79b06a', '#62a068', '#8dbb6c'])); } });
      for (let i = 0; i < 40; i++) { const [x, z] = spot(0.86, 1.02); reeds.push(copy(x, z, 0.7, 1.2, green)); }
      put(scatter(plant.reedShape(), mats.leaf, reeds, { cast: true })); put(scatter(plant.lilyShape(), mats.leaf, pads)); yield;
    }
    const air = (items, options) => { const m = glows(items, options); m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.mid[0], 1 + high(...c.mid), c.mid[1]), 48); m.frustumCulled = true; put(m); };
    if (shines.length) { // lamps, fires and things that glow: a pool of light on the ground, and one around them
      const list = []; for (const [x, , z, tall, size, color, wide, up] of shines) { const s = size * wide; list.push({ at: [x, 0.05, z], size: 4.2 * s, color, strength: night ? 0.3 : 0.05, flat: true }, { at: [x, tall * up, z], size: 2.6 * s, color, strength: night ? 0.26 : 0.07 }); } air(list);
    }
    if (cracks.length) { const embers = [], halos = []; for (let i = 0; i < 24; i++) { const line = cracks[i % cracks.length], p = line[Math.floor(rand() * line.length)]; embers.push({ at: [p[0], 0.05, p[1]], size: 0.09, color: '#ff8a3a', strength: 1.2, flicker: 0.5 }); } cracks.forEach((line) => line.forEach((p, i) => i % 2 && halos.push({ at: [p[0], 0.06, p[1]], size: 1.5, color: '#ff6a2a', strength: night ? 0.36 : 0.13, flat: true, flicker: 0.3 }))); air(embers, { drift: 0.25, rise: 2.4 }); air(halos); }
    if (night && ['meadow', 'forest', 'marsh', 'pine'].includes(c.biome)) air(Array.from({ length: 18 }, () => { const [x, z] = id ? spot(0, 0.95) : anywhere(3); return { at: [x, rand.range(0.9, 1.9), z], size: 0.16, color: '#ffc861', strength: 1.2, flicker: 0.9 }; }), { drift: 0.8 });
  }
  /** The water in a square, where the land lies lower than 0: loose triangles that know how far the bank is and where it flows. */
  function waterIn(c, step) {
    if (!river) return null; const [x0, z0] = c.box, n = Math.round((c.box[2] - x0) / step), list = [], h = (i, k) => world.heightAt(x0 + i * step, z0 + k * step);
    const at = (i, k) => { const x = x0 + i * step, z = z0 + k * step, r = world.relief.river(x, z), in_ = r.half - r.d; return in_ > -5 ? [x, z, Math.max(0, -h(i, k) * 6), r.way[0] * 1.5, r.way[1] * 1.5] : [x, z, Math.max(0, -h(i, k) * 4), 0, 0]; };
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (Math.min(h(i, k), h(i + 1, k), h(i, k + 1), h(i + 1, k + 1)) < 0.02) { const a = at(i, k), b = at(i, k + 1), d = at(i + 1, k + 1), e = at(i + 1, k); if ((i + k) % 2) list.push(a, b, d, a, d, e); else list.push(a, b, e, b, d, e); }
    return list.length ? river.pieces(list) : null;
  }
  /** A square seen from far away: its hills in the right colours, its trees as small shapes, and whatever stands tall. */
  function distant(c) {
    const tile = grassTile(c.box, ROUGH, world, tod === 'night', floorsNear(c)), pos = [], nor = [], tone = [], C2 = new THREE.Color(), snow = new THREE.Color('#e6eef8');
    for (const t of c.trees) {
      const name = treeOf(t), [high_, wide_, color, low, round] = FAR_TREE[name], y = world.heightAt(...t.at) - 0.2, s = t.size * ROOM, tall = s * high_, wide = s * wide_, sides = round ? 5 : 4, cold = !round && world.regions.share('snow', ...t.at) > 0.5; C2.set(color).multiplyScalar(0.86 + 0.28 * speck(...t.at)); if (cold) C2.lerp(snow, 0.45);
      const ring = (i, r, h) => { const a = (i / sides) * 6.283 + t.turn; return [t.at[0] + Math.sin(a) * r, y + h, t.at[1] + Math.cos(a) * r]; }, tri = (a, b, d, up, m, k = 1) => { pos.push(...a, ...b, ...d); for (let q = 0; q < 3; q++) { nor.push(Math.sin(m) * (1 - up), up, Math.cos(m) * (1 - up)); tone.push(C2.r * k, C2.g * k, C2.b * k); } };
      if (low > 0.08) { const keep = C2.clone(), w = 0.05 * wide_ * s + 0.06; C2.set(name.startsWith('birch') ? '#d8d4c4' : '#6b4a33'); for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283, b = ((i + 1) / 3) * 6.283, p = (q, h) => [t.at[0] + Math.sin(q) * w, y + h, t.at[1] + Math.cos(q) * w], up = tall * (low + 0.06); tri(p(a, 0), p(b, 0), p(b, up), 0.3, (a + b) / 2); tri(p(a, 0), p(b, up), p(a, up), 0.3, (a + b) / 2); } C2.copy(keep); }
      for (let i = 0; i < sides; i++) { const m = ((i + 0.5) / sides) * 6.283 + t.turn, top = [t.at[0], y + tall, t.at[1]]; if (round) { const mid = tall * (low + (1 - low) * (low > 0.55 ? 0.2 : 0.4)), a = ring(i, wide, mid), b = ring(i + 1, wide, mid), c0 = ring(i, wide * 0.7, tall * low), c1 = ring(i + 1, wide * 0.7, tall * low), d0 = ring(i, wide * 0.55, tall * 0.93), d1 = ring(i + 1, wide * 0.55, tall * 0.93); tri(a, b, d1, 0.6, m); tri(a, d1, d0, 0.6, m); tri(d0, d1, top, 0.95, m, 1.05); tri(c0, b, a, 0.3, m, 0.82); tri(c0, c1, b, 0.3, m, 0.82); } else tri(ring(i, wide, tall * low), ring(i + 1, wide, tall * low), top, 0.55, m); }
    }
    const parts = [[tile, { tint: tint.land }]], [d0, d1, d2] = DIM[tod], dim = new THREE.Color(d0, d1, d2); if (pos.length) parts.push([made3({ pos, nor, col: tone }), { tint: tint.leaf }]);
    const big = nature && (c.built.length ? [...c.built, ...(c.mark?.pieces ? placePiece(c.mark.pieces, c.at, c.turn).map((s) => ({ ...s, turn: (s.turn || 0) + c.turn })) : [])] : c.town ? c.pieces : c.mark?.pieces ? placePiece(c.mark.pieces, c.at, c.turn).map((s) => ({ ...s, turn: (s.turn || 0) + c.turn })) : null);
    if (big) for (const s of big) { const p = nature.info(s.id); if (p.size[1] * (s.size || 1) < 3.4) continue; const g = nature.shape(s.id, true), o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(g.attributes.color.array, (x) => x / 255), 3)); parts.push([o, { at: [s.at[0], s.base ? footOf(s) : s.float ? 0 : world.heightAt(...s.at) - 0.1, s.at[1]], turn: s.turn, size: s.size, tint: dim }]); }
    const g = new THREE.Group(), m = new THREE.Mesh(merged(parts), flat); m.renderOrder = -10.5; g.add(m); const wet = waterIn(c, ROUGH); if (wet) g.add(wet); return g;
  }
  const mod = (a, n) => ((a % n) + n) % n;

  /** Which quarters of a square are close enough to show every leaf. */
  function nearer(v, at, eye) {
    const out = (q, p) => Math.hypot(Math.max(0, Math.abs(p[0] - q.mid[0]) - 15), Math.max(0, Math.abs(p[2] - q.mid[1]) - 15)); let close = false;
    for (const q of v.quarters) { q.d = Math.min(out(q, at), eye ? out(q, eye) : 1e9); q.wants = q.d < v.reach; q.on = !!q.mesh && q.d < v.reach + 3; if (q.mesh) { q.mesh.visible = q.on; if (q.d > v.reach + 26) { v.base.remove(q.mesh); q.mesh.geometry?.dispose(); q.mesh = null; q.on = false; } } close ||= q.on; }
    if (v.far) v.far.material = close ? v.quarters.map((q) => (q.on ? shadowOnly : wood)) : wood;
  }
  function drop(key) { const v = drawn.get(key); drawn.delete(key); group.remove(v.base, v.detail); for (const g of [v.base, v.detail]) g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); }
  function lose(key) { const g = beyond.get(key); beyond.delete(key); far.remove(g); g.traverse((o) => o.geometry?.dispose()); }
  function clear() { for (const key of [...drawn.keys()]) drop(key); for (const key of [...beyond.keys()]) lose(key); queue.length = 0; }
  const away = (c, at) => world.away(c, at[0], at[2]);

  return {
    group, drawn, ready, get nature() { return nature; },
    /** 0 to 1: rain makes the ground darker. */
    wet(k) { flat.color.setScalar(1 - 0.24 * k); paint.color.setScalar(1 - 0.3 * k); },
    /** Another world, or another time of day: start over. */
    use(next, time) {
      group.visible = !!next; if (!next) return;
      if (world?.seed === next.seed && tod === time) { world = next; return; }
      clear(); floors.clear(); world = next; tod = time; climate.cool.value = time === 'night' ? 0.35 : 0; tint = TINT[time]; blades.color.set(time === 'night' ? '#6f97b8' : '#ffffff');
    },
    /**
     * Keeps the squares around `at` (the player, or the drone) in step, spending about `budget` milliseconds.
     * `now` builds everything at once, for the first picture of a trip. What is around `home` is kept: the drone comes back there.
     */
    sync(at, eye, budget = 2.5, now = false, home = null) {
      if (!world) return;
      // What is far away comes one square at a time, the closest first.
      const start = performance.now(); for (const [key, g] of beyond) if (away(g.userData.c, at) > FAR + 60) lose(key);
      if (beyond.wait-- > 0 && !now) { /* looked a moment ago */ } else { const list = [], [i0, j0] = world.square(at[0] - FAR, at[2] - FAR), [i1, j1] = world.square(at[0] + FAR, at[2] + FAR); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = world.plan(i, j); const was = beyond.get(c.key); if ((!was || was.userData.plain && nature) && away(c, at) < FAR) list.push(c); } list.sort((a, b) => away(a, at) - away(b, at) + (beyond.has(a.key) - beyond.has(b.key)) * 1e4); beyond.wait = list.length ? 0 : 20; for (const c of now ? list : list.slice(0, 1)) { const g = distant(world.cell(c.i, c.j)); g.userData.c = c; g.userData.plain = !nature; if (beyond.has(c.key)) lose(c.key); beyond.set(c.key, g); far.add(g); } }
      if (!nature) return;
      for (const c of world.around(at[0], at[2], SEEN)) if (!drawn.has(c.key) && away(c, at) <= SEEN) { const v = { c, base: new THREE.Group(), detail: new THREE.Group(), ready: false, done: false, wants: false }; v.steps = build(c, v); v.detail.visible = false; drawn.set(c.key, v); group.add(v.base, v.detail); }
      for (const [key, v] of drawn) { const d = away(v.c, at); if (d > KEPT) { if (home && away(v.c, home) <= SEEN) { v.base.visible = v.detail.visible = false; v.d = 1e3; } else drop(key); continue; } v.d = Math.min(d, eye ? away(v.c, eye) : d); if (v.d < CLOSE) v.wants = true; v.base.visible = d <= (v.c.trees.length > 60 ? WOODS : SEEN + 10); if (v.quarters) nearer(v, at, eye); v.detail.visible = v.d < CLOSE + 8; if (v.detail.visible && v.grass) for (const g of v.grass) { const far = Math.hypot(Math.max(0, Math.abs(at[0] - g.mid[0]) - 15), Math.max(0, Math.abs(at[2] - g.mid[1]) - 15)); g.mesh.count = Math.round(g.all * Math.min(1, Math.max(0, 1 - (far - 12) / 26))); g.mesh.visible = g.mesh.count > 0; } if (v.detail.visible && v.low) for (const g of v.low) g.mesh.visible = Math.hypot(Math.max(0, Math.abs(at[0] - g.mid[0]) - 15), Math.max(0, Math.abs(at[2] - g.mid[1]) - 15)) < LOW; }
      for (const [key, g] of beyond) { const v = drawn.get(key); g.visible = !(v?.ready && v.base.visible); } // only once it is settled what shows close by, so a square never shows nothing
      for (let round = now ? 2 : 1; round > 0; round--) {
        const leaves = []; for (const v of drawn.values()) if (v.ready && v.quarters) { if (now) nearer(v, at, eye); for (const q of v.quarters) if (q.wants && !q.mesh) leaves.push({ d: q.d - 40, ready: true, steps: q.steps ||= q.make(), q, v }); }
        const todo = [...[...drawn.values()].filter((v) => !v.done && (!v.ready || v.wants)), ...leaves].sort((a, b) => a.d + (a.ready ? 45 : 0) - b.d - (b.ready ? 45 : 0));
        for (const v of todo) for (;;) {
          if (now ? v.d > CLOSE + 12 : performance.now() - start > budget) { if (now) break; return; }
          const step = v.steps.next(); if (step.value === 'wait') break; if (!step.done) continue;
          if (v.q) { v.q.mesh = step.value || new THREE.Group(); v.q.steps = null; v.v.base.add(v.q.mesh); nearer(v.v, at, eye); } else v.done = true; break;
        }
      }
    },
    /** For checks: how many squares within `reach` metres show no ground at all, neither from close by nor from far away. */
    bare(at, reach = 120) { return world ? world.around(at[0], at[2], reach).filter((c) => { const v = drawn.get(c.key); return !(v?.ready && v.base.visible) && !beyond.get(c.key)?.visible; }).length : 0; },
    /** Lights the marks of the gates that are awake: `gates` as in core/trip/wilds.js. */
    wake(gates, t) { lit.opacity = gold.opacity = 0.7 + 0.2 * Math.sin(t * 2); for (const g of gates) { const v = drawn.get(g.key); if (v?.marks) v.marks.material = g.start ? gold : g.awake ? lit : marks; } },
    /** Is a point in the leaves of a tree? The camera stays out of them. */
    leaves(x, y, z) {
      if (!world) return false; const [i0, j0] = world.square(x - 4, z - 4), [i1, j1] = world.square(x + 4, z + 4);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const t of world.cell(i, j).trees) { const s = t.size * ROOM, dx = x - t.at[0], dz = z - t.at[1], [tall, wide, , low] = FAR_TREE[treeOf(t)]; if (wide > 1 && dx * dx + dz * dz < (0.9 * wide * s) ** 2 && y > tall * low * s && y < tall * s) return true; }
      return false;
    },
    /** Is a point in tall grass? */
    deep: (x, z) => { const c = world?.cell(...world.square(x, z)); return !!c?.land && Math.hypot(x - c.at[0], z - c.at[1]) < c.radius + 2; },
  };
}
