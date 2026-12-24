// The ruined city: a kind of country made of streets and blocks. Every square of the land is one block, with half a
// street along each of its sides and up to eight buildings around a yard. In the yard lies whatever the square holds
// (world.js): a nest, a landmark, or only a tree. Close to the heart the buildings are tall, towards the rim they get
// lower and fewer, until it is country again. Everything comes from the seed. Numbers, and what blocks the way, are in
// data/city.json: sizes there fit the pieces of the nature library (art/blender/nature/city.py).

import { createRng } from '../rng.js';
import { mix } from './mix.js';
import { smooth } from './noise.js';

const mod = (a, n) => ((a % n) + n) % n;

/** What blocks the way of a piece that stands at `at`, turned and scaled. Unknown pieces block nothing. */
export function shapeOf(city, { id, at: [x, z], turn = 0, size = 1 }) {
  const c = Math.cos(turn), n = Math.sin(turn);
  return (city.shapes[id] || []).map((s) => { const [u, v] = s.at || [0, 0]; return { kind: 'body', of: id, at: [x + (u * c + v * n) * size, z + (v * c - u * n) * size], ...(s.half ? { half: s.half.map((q) => q * size), turn } : { r: s.r * size }), top: s.top * size }; });
}

export function createCity(db, seed, { size: S, regions, relief, roads }) {
  const C = db.city, D = C.street;
  /** How deep in the city a point is: 0 outside and at its rim, 1 in the middle of it. */
  const deepAt = (x, z) => smooth(C.deep[0], C.deep[1], regions.share('city', x, z));
  const inCity = (x, z) => regions.share('city', x, z) > C.from;

  /** The street along the far side of a square: 'x' runs north and south at its right side, 'z' east and west at its lower one. */
  const streets = new Map();
  function street(i, j, way) {
    const k = `${i},${j},${way}`; if (streets.has(k)) return streets.get(k);
    const a = way === 'x' ? [(i + 1) * S, j * S] : [i * S, (j + 1) * S], b = [(i + 1) * S, (j + 1) * S]; let is = true;
    for (let q = 0; q <= 4 && is; q++) { const x = a[0] + ((b[0] - a[0]) * q) / 4, z = a[1] + ((b[1] - a[1]) * q) / 4, r = relief.river(x, z); is = inCity(x, z) && regions.inland(x, z) > 60 && r.d - r.half > 2; }
    const out = is ? { from: a, to: b, way, high: way === 'x' && mod(i, C.highway.every) === mod(C.highway.at + mix(seed, 211), C.highway.every) } : null; streets.set(k, out); return out;
  }
  const streetsOf = (i, j) => [street(i, j, 'x'), street(i - 1, j, 'x'), street(i, j, 'z'), street(i, j - 1, 'z')].filter(Boolean);
  /** How far a point is from the middle of the closest street. */
  function toStreet(x, z) {
    const i = Math.floor(x / S), j = Math.floor(z / S); let d = Infinity;
    for (const s of streetsOf(i, j)) d = Math.min(d, s.way === 'x' ? Math.abs(x - s.from[0]) : Math.abs(z - s.from[1])); return d;
  }

  /** Buildings and what lies in the streets of a square `c`, as [{ id, at, turn, size }]. `c` is read, not changed. */
  function build(c) {
    const out = [], [mx, mz] = c.mid; if (c.middle || c.sea || c.town || regions.share('city', mx, mz) < 0.02) return out;
    const r = createRng(mix(seed, c.i, c.j, 201)), hold = c.radius && c.kind !== 'woods' ? c.radius + C.clear.place : c.nook ? c.radius + C.clear.place : 0;
    /** Is there room for a square of `half` metres each way: no road, no river, nothing of the square itself, no slope? */
    const room = (x, z, half) => {
      if (hold) { const dx = Math.max(0, Math.abs(x - c.at[0]) - half), dz = Math.max(0, Math.abs(z - c.at[1]) - half); if (Math.hypot(dx, dz) < hold) return false; }
      const river = relief.river(x, z); if (river.d - river.half < half + C.clear.river || regions.inland(x, z) < 70 || roads.near(x, z, 20).d < half + db.lands.roads.wide + C.clear.road) return false;
      let low = Infinity, high = -Infinity; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const h = relief.raw(x + u * half, z + v * half); low = Math.min(low, h); high = Math.max(high, h); }
      return high - low < C.clear.slope && low > 0.6;
    };
    const choose = (list, weight) => { let q = r.next() * list.reduce((n, b) => n + weight(b), 0); return list.find((b) => (q -= weight(b)) < 0) || list[list.length - 1]; };
    let last = null;
    for (const [u, v] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) {
      const x = mx + u * C.slot, z = mz + v * C.slot, deep = deepAt(x, z), corner = !!(u && v), luck = r.next(), way = r.chance(0.5);
      let B = choose(C.blocks.filter((b) => (corner || !b.corner) && (!b.id || b.id !== last)), (b) => b.deep * deep + b.rim * (1 - deep)); if (!B.id || !inCity(x, z)) continue;
      if (!room(x, z, B.room)) { B = C.blocks.find((b) => b.id === (luck < 0.5 ? 'heap2' : 'rowhouse1')); if (!room(x, z, B.room)) continue; }
      last = B.id; const face = corner ? (way ? [u, 0] : [0, v]) : [u, v], slip = Math.max(0, 6.6 - B.room); // fronts look at the street, and stand in line with it
      out.push({ id: B.id, at: [x + face[0] * slip, z + face[1] * slip], turn: Math.atan2(face[0], face[1]), size: 1, base: true, half: B.room });
    }
    if (!hold && inCity(mx, mz)) { const Y = choose(C.yards, (y) => y.share), turn = r.int(0, 3) * (Math.PI / 2); if (Y.id && Y.four) for (let k = 0; k < 4; k++) { const a = turn + k * (Math.PI / 2); if (room(mx + Math.sin(a) * Y.four, mz + Math.cos(a) * Y.four, 1.6)) out.push({ id: Y.id, at: [mx + Math.sin(a) * Y.four, mz + Math.cos(a) * Y.four], turn: a, size: 1 }); } else if (Y.id && room(mx, mz, 6.4)) out.push({ id: Y.id, at: [mx, mz], turn, size: 1, base: true, half: 6.4 }); }
    // Every square looks after its own half of the four streets around it, and after the raised road on its far sides.
    for (const [s, e, own] of [[street(c.i, c.j, 'x'), -1, true], [street(c.i, c.j, 'z'), -1, true], [street(c.i - 1, c.j, 'x'), 1, false], [street(c.i, c.j - 1, 'z'), 1, false]]) {
      if (!s) continue; const along = s.way === 'x' ? [0, 1] : [1, 0], side = [along[1], along[0]];
      if (s.high && own) { // the old raised road, with pieces missing
        const L = S / C.highway.parts; let was = true;
        for (let k = 0; k < C.highway.parts; k++) { const q = (k + 0.5) * L, at = [s.from[0] + along[0] * q, s.from[1] + along[1] * q], gone = r.chance(C.highway.gap) || roads.near(...at, 9).d < 7; if (gone) { was = false; continue; } out.push({ id: was ? 'overpass1' : 'overpass2', at, turn: was ? Math.PI / 2 : -Math.PI / 2, size: C.highway.size, over: true }); was = true; }
      }
      for (let n = r.int(...D.items); n > 0; n--) {
        const T = choose(C.things.filter((t) => !(s.high && ['bus1', 'billboard1'].includes(t.id))), (t) => t.share), q = r.range(8, S - 8), off = e * (T.side ? D.half + 0.75 : D.off + r.range(-0.5, 0.4)), at = [s.from[0] + along[0] * q + side[0] * off, s.from[1] + along[1] * q + side[1] * off], lies = T.id === 'bus1' || T.id === 'car1' || T.id === 'container1';
        if (roads.near(...at, 9).d < 5 || out.some((o) => !o.over && Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < (o.half || 0) + D.free) || (s.high && !T.side)) continue; const r0 = relief.river(...at); if (r0.d - r0.half < 4) continue;
        out.push({ id: T.id, at, turn: Math.atan2(along[1], -along[0]) + (lies ? r.range(-0.35, 0.35) + (e > 0 ? Math.PI : 0) : T.side ? (e > 0 ? Math.PI : 0) : r.range(0, 6.28)), size: 1 });
      }
    }
    if (street(c.i, c.j, 'x') && street(c.i, c.j, 'z') && r.chance(0.6)) { const at = [(c.i + 1) * S - D.half - 0.9, (c.j + 1) * S - D.half - 0.9]; if (roads.near(...at, 6).d > 4) out.push({ id: 'trafficlight1', at, turn: 0, size: 1 }); }
    return out;
  }
  return { wide: D.half, build, street, streetsOf, toStreet, deepAt, inCity };
}
