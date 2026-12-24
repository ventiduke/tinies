// The big shape of the wild: regions hundreds of metres wide, each one kind of country, that run into each other
// over a long stretch. The sea lies on one side, so the rivers have somewhere to go. The mountains and the snow lie
// on the other. To one hand it gets hot, to the other it stays green. Which hand that is, and every border, comes
// from the seed. Numbers are in data/lands.json ("regions", "biomes").

import { createRng } from '../rng.js';
import { noise2, smooth } from './noise.js';
import { mix } from './mix.js';

export function createRegions(db, seed) {
  const L = db.lands, R = L.regions, G = R.size, flip = createRng(seed ^ 0x7e61).chance(0.5) ? -1 : 1, wx = noise2(seed + 101), wz = noise2(seed + 103), wave = noise2(seed + 107), calmOf = noise2(seed + 109);
  const biome = Object.fromEntries(L.biomes.map((b) => [b.id, b])), names = new Map(), sites = new Map();

  /** How far a point is from the sea. Below 0 it is in it. */
  const inland = (x, z) => R.shore + R.bays[0] * wave(x / R.bays[1], 0.5) + R.bays[0] * 0.22 * wave(x / (R.bays[1] * 0.27), 7.5) - z;
  /** What kind of country a region is: by the table close to the first gate, by the climate farther out. */
  function kind(a, b) {
    const k = `${a},${b}`; if (names.has(k)) return names.get(k); const i = a * flip, row = R.table[Math.min(b, 1) + 2], q = mix(seed, a, b, 131);
    let id = row && Math.abs(i) <= 2 ? row[i + 2] : null; if (!id) { const list = b <= -3 ? R.cold : i > 0 ? R.hot : R.green; id = list[q % list.length]; }
    names.set(k, id); return id;
  }
  function site(a, b) { const k = a * 65536 + b; let s = sites.get(k); if (!s) { const r = createRng(mix(seed, a, b, 137)), j = a || b ? R.jitter * G : 0; sites.set(k, s = { a, b, x: (a + (b & 1 ? R.shift * flip : 0)) * G + r.range(-j, j), z: b * G + r.range(-j, j), id: kind(a, b) }); } return s; }

  // Working it out takes a while and it changes slowly, so it is done on a net of 8 metres and read off in between.
  const IDS = L.biomes.map((q) => q.id), COAST = IDS.indexOf('coast'), N = IDS.length, Q = R.net, net = new Map(), near = Array.from({ length: 9 }, () => ({ s: null, d: 0 }));
  function knot(i, j) {
    const key = i * 65536 + j; let k = net.get(key); if (k) return k; const x = i * Q, z = j * Q, w = new Float32Array(N);
    const px = x + R.warp[0] * wx(x / R.warp[1], z / R.warp[1]) + R.warp[2] * wx(x / R.warp[3], z / R.warp[3] + 9), pz = z + R.warp[0] * wz(x / R.warp[1], z / R.warp[1]) + R.warp[2] * wz(x / R.warp[3], z / R.warp[3] + 9), a0 = Math.round(px / G), b0 = Math.round(pz / G); let n = 0, least = Infinity, first = null;
    for (let a = a0 - 1; a <= a0 + 1; a++) for (let b = b0 - 1; b <= b0 + 1; b++) { const s = site(a, b), d = Math.hypot(s.x - px, s.z - pz), q = near[n++]; q.s = s; q.d = d; if (d < least) { least = d; first = s; } }
    const sea = inland(x, z), coast = 1 - smooth(R.belt[0], R.belt[1], sea); let all = 0;
    for (const { s, d } of near) { const t = 1 - (d - least) / R.blend; if (t > 0) { const v = t * t * (3 - 2 * t); all += v; w[IDS.indexOf(s.id)] += v; } }
    for (let q = 0; q < N; q++) w[q] *= (1 - coast) / all; w[COAST] += coast;
    if (net.size > 90000) net.clear(); net.set(key, k = { w, sea, a: first.a, b: first.b }); return k;
  }
  const pairs = IDS.map((id) => [id, 0]), out = { list: [], top: null, a: 0, b: 0, inland: 0 }; let lx = NaN, lz = NaN;
  /**
   * What country a point lies in: { list: [[id, share]], top: the id with the largest share, a, b: the region, inland }.
   * The shares add up to 1. The answer is only good until the next question.
   */
  function at(x, z) {
    if (x === lx && z === lz) return out; lx = x; lz = z; const u = x / Q, v = z / Q, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, A = knot(i, j), B = knot(i + 1, j), C = knot(i, j + 1), D = knot(i + 1, j + 1), ka = (1 - fu) * (1 - fv), kb = fu * (1 - fv), kc = (1 - fu) * fv, kd = fu * fv, list = out.list; list.length = 0; let top = null;
    for (let q = 0; q < N; q++) { const w = A.w[q] * ka + B.w[q] * kb + C.w[q] * kc + D.w[q] * kd; if (w < 1e-6) continue; const e = pairs[q]; e[1] = w; list.push(e); if (!top || w > top[1]) top = e; }
    const n = fu < 0.5 ? (fv < 0.5 ? A : C) : fv < 0.5 ? B : D; out.top = top[0]; out.a = n.a; out.b = n.b; out.inland = A.sea * ka + B.sea * kb + C.sea * kc + D.sea * kd; return out;
  }
  /** How much a point belongs to one kind of country, 0 to 1. */
  const share = (id, x, z) => { for (const e of at(x, z).list) if (e[0] === id) return e[1]; return 0; };
  /** Quiet country: 1 where hardly anybody bothers a traveller, 0 where they do. */
  const calm = (x, z) => smooth(R.calm[1], R.calm[2], calmOf(x / R.calm[0], z / R.calm[0]));
  return { at, share, calm, inland, kind, site, biome, size: G, flip };
}
