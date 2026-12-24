// The shape of the land: hills, ridges, valleys and rivers, out of a seed. Water lies at height 0, so
// whatever is lower is wet. Nothing here knows about squares or trips; world.js flattens the places
// things stand on and keeps the answers. Numbers are in data/lands.json ("relief").
//
// Everything else in the rules counts heights from the ground under it: `pos[1]` of a creature is how
// far it is above the land, wherever it stands. Only looking, aiming and drawing need the land itself.

import { createRng } from '../rng.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

/** Rolling numbers from about -1 to 1 that change gently over a distance of 1. */
export function noise2(seed) {
  const r = createRng(seed), N = 256, gx = new Float32Array(N), gz = new Float32Array(N), p = new Uint8Array(N * 2);
  for (let i = 0; i < N; i++) { const a = r.next() * Math.PI * 2; gx[i] = Math.cos(a); gz[i] = Math.sin(a); p[i] = i; }
  for (let i = N - 1; i > 0; i--) { const j = r.int(0, i), t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < N; i++) p[N + i] = p[i];
  return (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = i & 255, b = j & 255, fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10);
    const g = (q, s, t) => gx[q] * s + gz[q] * t, A = p[p[a] + b], B = p[p[a + 1] + b], C = p[p[a] + ((b + 1) & 255)], D = p[p[a + 1] + ((b + 1) & 255)];
    return 1.5 * lerp(lerp(g(A, u, v), g(B, u - 1, v), fu), lerp(g(C, u, v - 1), g(D, u - 1, v - 1), fu), fv);
  };
}

/** `first` is where the first gate stands. The land close to it is gentle, and the same in every save. */
export function createRelief(db, seed, first = [0, -57]) {
  const R = db.lands.relief, V = R.river, r = createRng(seed ^ 0x51ab), hill = noise2(seed), big = noise2(seed + 11), ridge = noise2(seed + 23), where = noise2(seed + 37), fine = noise2(seed + 41), heatOf = noise2(seed + 53), own = noise2(77);
  const half = db.tuning.world.arenaHalfSize, spots = [...db.world.terrains.map((t) => ({ at: t.center, r: t.radius, h: R.middle[t.id] })), { at: first, r: 9, h: R.middle.gate }, { at: db.trip.ring.at, r: 5, h: R.middle.ring }];

  // ---- Rivers: they all run the same way, side by side, each with its own bends ------------------------
  const lean = r.range(-V.lean, V.lean), sin = Math.sin(lean), cos = Math.cos(lean), side = r.chance(0.5) ? 1 : -1, bends = new Map();
  const bend = (k) => { let b = bends.get(k); if (!b) { const q = createRng(seed + 977 * k + 5); bends.set(k, b = V.bends.map(([size, long]) => [size * q.range(0.75, 1.2), long * q.range(0.85, 1.2), q.range(0, 6.283)])); } return b; };
  /** Across and along the way the rivers run. The first one passes beside the middle, close to it but never through. */
  const middleOf = (k, v) => { const calm = k === 0 ? smooth(80, 240, Math.abs(v)) : 1; let u = side * V.beside + k * V.apart; for (const [size, long, turn] of bend(k)) u += size * calm * Math.sin(v / long + turn); return u; };
  /** The nearest river: { d: metres to the middle of it, half: half its width, way: [x, z] it flows }. */
  function river(x, z) {
    const u = x * cos - z * sin, v = x * sin + z * cos, k0 = Math.round((u - side * V.beside) / V.apart); let best = null;
    for (let k = k0 - 1; k <= k0 + 1; k++) { const m = middleOf(k, v), slope = (middleOf(k, v + 1) - m), l = Math.hypot(1, slope), d = Math.abs(u - m) / l; if (!best || d < best.d) best = { k, d, v, m, slope, l, u }; }
    const half_ = V.half * (1 + 0.3 * Math.sin(best.v / 47 + best.k * 2) + 0.18 * Math.sin(best.v / 19));
    return { d: best.d, half: half_, way: [(best.slope * cos + sin) / best.l, (-best.slope * sin + cos) / best.l], side: Math.sign(best.u - best.m) || 1, along: best.v, k: best.k };
  }
  /** The middle of a river, as a point: `along` as river() gives it. */
  const riverAt = (k, along) => { const u = middleOf(k, along); return [u * cos + along * sin, -u * sin + along * cos]; };

  /** The hills by themselves, before water and places are cut into them. */
  function hills(x, z) {
    const wild = smooth(R.calm[0], R.calm[1], Math.hypot(x - first[0], z - first[1])), much = lerp(R.near, 1, wild);
    const range = smooth(-0.3, 0.35, where(x / R.range[1], z / R.range[1])), n = 1 - Math.abs(ridge(x / R.ridge[1], z / R.ridge[1]));
    return R.base + much * (R.hill[0] * hill(x / R.hill[1], z / R.hill[1]) + R.big[0] * big(x / R.big[1], z / R.big[1])) + wild * range * R.ridge[0] * n * n * n + R.fine[0] * fine(x / R.fine[1], z / R.fine[1]);
  }
  /** The middle is set out by hand: each of its lands has a height, and the ground runs between them. */
  function middle(x, z) {
    let sum = 0, all = 0; for (const s of spots) { const d = Math.max(0.5, Math.hypot(x - s.at[0], z - s.at[1]) - s.r * 0.7), w = d ** -2.4; sum += w * s.h; all += w; }
    return sum / all + 1.1 * own(x / 21, z / 21);
  }
  /** The land without the flat places: hills with the valleys of the rivers in them. */
  function raw(x, z) {
    const out = Math.max(Math.abs(x), Math.abs(z)) - half, m = smooth(-4, R.blend, out); let h = m >= 1 ? hills(x, z) : m <= 0 ? middle(x, z) : lerp(middle(x, z), hills(x, z), m);
    h = Math.max(h, R.lake + 0.25 * (h - R.lake)); // hollows stay shallow
    const w = river(x, z), over = w.d - w.half; if (over > V.valley) return h;
    const floor = 0.9 + 0.35 * fine(x / 13, z / 13) + Math.max(0, over) * 0.03; h = lerp(floor, h, smooth(2, V.valley, over));
    return over > 3 ? h : over > 0 ? lerp(-0.12, Math.min(h, 1.1), smooth(0, 3, over)) : -0.12 - V.deep * smooth(0, w.half * 0.8, -over) * (0.45 + 0.55 * smooth(-0.5, 0.35, Math.sin(w.along / V.ford + w.k))); // shallow at the fords
  }
  /** How hot the land is, -1 to 1: ash lies where it is high. */
  const heat = (x, z) => heatOf(x / R.heat, z / R.heat);
  return { raw, river, riverAt, heat, spots, side, lean };
}
export { smooth };
