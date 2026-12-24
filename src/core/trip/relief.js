// The shape of the land: each country of regions.js has hills of its own, from flat marsh to snowy ridges, and rivers
// run from the mountains to the sea. Water lies at height 0, so whatever is lower is wet. Nothing here knows about squares or trips; world.js flattens the places
// things stand on and keeps the answers. Numbers are in data/lands.json ("relief").
//
// Everything else in the rules counts heights from the ground under it: `pos[1]` of a creature is how
// far it is above the land, wherever it stands. Only looking, aiming and drawing need the land itself.

import { createRng } from '../rng.js';
import { createRegions } from './regions.js';
import { lerp, noise2, smooth } from './noise.js';

/** `first` is where the first gate stands. The land close to it is gentle, and the same in every save. */
export function createRelief(db, seed, first = [0, -57]) {
  const R = db.lands.relief, V = R.river, r = createRng(seed ^ 0x51ab), hill = noise2(seed), big = noise2(seed + 11), ridge = noise2(seed + 23), regions = createRegions(db, seed), where = noise2(seed + 37), fine = noise2(seed + 41), own = noise2(77);
  const half = db.tuning.world.arenaHalfSize, spots = [...db.world.terrains.map((t) => ({ at: t.center, r: t.radius, h: R.middle[t.id] })), { at: first, r: 9, h: R.middle.gate }, { at: db.trip.ring.at, r: 5, h: R.middle.ring }];

  // ---- Rivers: they all run the same way, side by side, each with its own bends ------------------------
  const lean = r.range(-V.lean, V.lean), sin = Math.sin(lean), cos = Math.cos(lean), side = r.chance(0.5) ? 1 : -1, bends = new Map();
  const bend = (k) => { let b = bends.get(k); if (!b) { const q = createRng(seed + 977 * k + 5); bends.set(k, b = V.bends.map(([size, long]) => [size * q.range(0.75, 1.2), long * q.range(0.85, 1.2), q.range(0, 6.283)])); } return b; };
  /** Across and along the way the rivers run. The first one passes beside the middle, close to it but never through. */
  const middleOf = (k, v) => { const calm = k === 0 ? smooth(80, 240, Math.abs(v)) : 1; let u = side * V.beside + k * V.apart; for (const [size, long, turn] of bend(k)) u += size * calm * Math.sin(v / long + turn); return u; };
  /** The nearest river: { d: metres to the middle of it, half: half its width, way: [x, z] it flows }. */
  function river(x, z) {
    const u = x * cos - z * sin, v = x * sin + z * cos, k0 = Math.round((u - side * V.beside) / V.apart); let best = null;
    for (const k of [k0, k0 - 1, k0 + 1]) { if (best && best.d < 90) break; const m = middleOf(k, v), slope = (middleOf(k, v + 1) - m), l = Math.hypot(1, slope), d = Math.abs(u - m) / l; if (!best || d < best.d) best = { k, d, v, m, slope, l, u }; }
    const half_ = V.half * (1 + 0.3 * Math.sin(best.v / 47 + best.k * 2) + 0.18 * Math.sin(best.v / 19));
    return { d: best.d, half: half_, way: [(best.slope * cos + sin) / best.l, (-best.slope * sin + cos) / best.l], side: Math.sign(best.u - best.m) || 1, along: best.v, k: best.k };
  }
  /** No river can be closer than this. */
  const swing = V.bends.reduce((n, [size]) => n + size * 1.2, 0), dryFor = (x, z) => { const u = x * cos - z * sin - side * V.beside; return (Math.abs(u - Math.round(u / V.apart) * V.apart) - swing) * 0.6; };
  /** The middle of a river, as a point: `along` as river() gives it. */
  const riverAt = (k, along) => { const u = middleOf(k, along); return [u * cos + along * sin, -u * sin + along * cos]; };

  /** The hills by themselves, before water and places are cut into them: what each country would look like here, by its share. */
  const flat = (x, z) => smooth(R.calm[0], R.calm[1], Math.hypot(x - first[0], z - first[1]));
  /** Table hills of the desert: steep walls, with an easier side here and there. 0 beside them, 1 on top. */
  const mesa = (x, z) => { const n = ridge(x / 105, z / 105), wide = lerp(0.08, 0.6, smooth(0.1, 0.4, where(x / 60, z / 60))); return smooth(0.3, 0.3 + wide, n); };
  const crest = (x, z, size, sharp) => { const n = Math.max(0, 1 - Math.abs(ridge(x / size, z / size))); return n ** sharp; };
  const SHAPE = {
    meadow: (x, z, h, g) => 7.5 + 4.4 * h + 7 * g,
    forest: (x, z, h, g) => 9 + 6.5 * h + 8 * g,
    autumn: (x, z, h, g) => 10 + 7 * h + 9 * g + 5 * crest(x, z, 150, 3),
    pine: (x, z, h, g) => 13 + 7 * h + 9 * g + 19 * crest(x, z, 230, 3),
    snow: (x, z, h, g) => 21 + 7 * h + 10 * g + 34 * crest(x, z, 260, 3.2),
    ash: (x, z, h, g) => 8 + 3 * h + 4 * g + 21 * crest(x, z, 170, 4.5),
    desert: (x, z, h, g) => { const w = x * 0.8 + z * 0.6 + 14 * hill(x / 70, z / 70), dune = Math.abs(Math.sin(w / 19)); return 5.5 + 2 * h + 4 * g + 3.2 * (1 - dune) ** 1.5 * smooth(-0.5, 0.3, big(x / 130, z / 130)) + 13 * mesa(x, z); },
    city: (x, z, h, g) => 6.5 + 0.9 * h + 2.2 * g,
    marsh: (x, z, h, g) => 0.72 + 0.6 * g + 1.7 * hill(x / 26, z / 26) + 0.5 * fine(x / 9, z / 9),
    coast: (x, z, h, g, sea) => (sea < 0 ? Math.max(-3.4, sea * 0.075) : 1.5 * smooth(0, 26, sea) + 3.4 * smooth(34, 80, sea) * (0.8 + 0.5 * h) + 1.1 * Math.max(0, hill(x / 26, z / 20)) * smooth(20, 40, sea)),
  };
  function hills(x, z) {
    const wild = flat(x, z), much = lerp(R.near, 1, wild), h = hill(x / R.hill[1], z / R.hill[1]), g = big(x / R.big[1], z / R.big[1]), q = regions.at(x, z); let sum = 0;
    for (const [id, w] of q.list) sum += w * SHAPE[id](x, z, h * much, g * much, q.inland);
    return sum + R.fine[0] * fine(x / R.fine[1], z / R.fine[1]) * (q.inland > 20 ? 1 : 0.2);
  }
  /** The middle is set out by hand: each of its lands has a height, and the ground runs between them. */
  function middle(x, z) {
    let sum = 0, all = 0; for (const s of spots) { const d = Math.max(0.5, Math.hypot(x - s.at[0], z - s.at[1]) - s.r * 0.7), w = d ** -2.4; sum += w * s.h; all += w; }
    return sum / all + 1.1 * own(x / 21, z / 21);
  }
  /** The land without the flat places: hills with the valleys of the rivers in them. */
  function raw(x, z) {
    const out = Math.max(Math.abs(x), Math.abs(z)) - half, m = smooth(-4, R.blend, out); let h = m >= 1 ? hills(x, z) : m <= 0 ? middle(x, z) : lerp(middle(x, z), hills(x, z), m);
    const q = regions.at(x, z), sea = q.inland, wetland = regions.share('marsh', x, z), beach = 1 - smooth(20, 70, sea); if (wetland < 1 && beach < 1) h = lerp(Math.max(h, R.lake + 0.25 * (h - R.lake)), h, Math.max(wetland, beach)); // hollows stay shallow and dry, but for the marsh
    if (sea < -16) return h;
    if (dryFor(x, z) > V.valley + 9) return h; const w = river(x, z), over = w.d - w.half; if (over > V.valley) return h;
    const was = h, floor = Math.min(0.9 + 0.35 * fine(x / 13, z / 13) + Math.max(0, over) * 0.03, sea < 60 ? h + 0.2 : 99); h = lerp(floor, h, smooth(2, V.valley, over));
    const cut = over > 3 ? h : over > 0 ? lerp(-0.12, Math.min(h, 1.1), smooth(0, 3, over)) : -0.12 - V.deep * smooth(0, w.half * 0.8, -over) * (0.45 + 0.55 * smooth(-0.5, 0.35, Math.sin(w.along / V.ford + w.k))); // shallow at the fords
    return sea < 8 ? lerp(was, Math.min(was, cut), smooth(-16, 8, sea)) : cut; // it runs out into the sea
  }
  return { raw, river, riverAt, regions, spots, side, lean, mesa: (x, z) => mesa(x, z) * regions.share('desert', x, z) };
}
export { smooth, noise2 };
