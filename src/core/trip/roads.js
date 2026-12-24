// Old roads between the towns of neighbouring regions, and footpaths to some of the places beside them. A road looks
// for the easy way: around hills, over rivers where they are narrow, never through the sea. It only reads the raw land
// (relief.js), so nothing that is built later can change it. Numbers are in data/lands.json ("roads").

import { mix } from './mix.js';

const smoothed = (p) => { const out = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; out.push([a * 0.75 + c * 0.25, b * 0.75 + d * 0.25], [a * 0.25 + c * 0.75, b * 0.25 + d * 0.75]); } out.push(p[p.length - 1]); return out; };

/** `heartOf(a, b)` is where the town of a region stands, { at, key } or null. `blocks` are round places no road goes through: { at, r }. */
export function createRoads(db, seed, relief, heartOf, first, blocks = []) {
  const R = db.lands.roads, G = db.lands.regions.size, Q = R.net, C = 24, heights = new Map(), edges = new Map(), grid = new Map(), done = new Set(), all = [];
  const rawAt = (i, j) => { const k = i * 65536 + j; let h = heights.get(k); if (h === undefined) { h = relief.raw(i * Q, j * Q); if (relief.mesa(i * Q, j * Q) > 0.05) h += 40; heights.set(k, h); } return h; };

  const spot = (i, j) => i * 65536 + j;
  /** The easiest way from one point to another, or null. */
  function way(from, to) {
    const m = R.margin, [ai, aj, bi, bj] = [from[0], from[1], to[0], to[1]].map((v) => Math.round(v / Q)), i0 = Math.min(ai, bi) - m, j0 = Math.min(aj, bj) - m, w = Math.max(ai, bi) + m - i0 + 1, h = Math.max(aj, bj) + m - j0 + 1;
    const cost = new Float64Array(w * h).fill(Infinity), back = new Int32Array(w * h).fill(-1), shut = new Uint8Array(w * h), heap = [], id = (i, j) => (j - j0) * w + i - i0, goal = id(bi, bj);
    const push = (f, n) => { let k = heap.length; heap.push([f, n]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= f) break; heap[k] = heap[p]; k = p; } heap[k] = [f, n]; };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c += 1; if (heap[c][0] >= last[0]) break; heap[k] = heap[c]; k = c; } heap[k] = last; } return top; };
    cost[id(ai, aj)] = 0; push(0, id(ai, aj));
    while (heap.length) {
      const [, n] = pop(); if (shut[n]) continue; shut[n] = 1; if (n === goal) break; const i = (n % w) + i0, j = Math.floor(n / w) + j0, here = rawAt(i, j);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue; const x = i + a, z = j + b; if (x < i0 || z < j0 || x >= i0 + w || z >= j0 + h) continue; const k = id(x, z); if (shut[k]) continue;
        const there = rawAt(x, z), long = Math.hypot(a, b), slope = (there - here) / (long * Q); let c = long * (1 + (slope * R.uphill) ** 2); if (there < 0) c += there < -1.6 ? 1e4 : R.water;
        for (const o of blocks) if (Math.hypot(x * Q - o.at[0], z * Q - o.at[1]) < o.r) c += 12;
        if (cost[n] + c < cost[k]) { cost[k] = cost[n] + c; back[k] = n; push(cost[k] + Math.hypot(x - bi, z - bj), k); }
      }
    }
    if (!shut[goal] || cost[goal] > R.most) return null;
    let line = []; for (let n = goal; n >= 0; n = back[n]) line.push([((n % w) + i0) * Q, (Math.floor(n / w) + j0) * Q]); line.reverse(); line[0] = from.slice(); line[line.length - 1] = to.slice();
    line = smoothed(smoothed(line.filter((_, k) => k === 0 || k === line.length - 1 || k % 2)));
    const pts = [line[0]]; let left = R.step; for (let k = 1; k < line.length; k++) { let [x, z] = line[k - 1]; const [u, v] = line[k]; let d = Math.hypot(u - x, v - z); while (d >= left) { const t = left / d; x += (u - x) * t; z += (v - z) * t; d -= left; pts.push([x, z]); left = R.step; } left -= d; } pts.push(line[line.length - 1]);
    // It lies on the land, but takes no part in every bump of it. Where it meets a river there is a ford.
    const low = pts.map(([x, z]) => relief.raw(x, z)), hs = low.map((h0, k) => { let sum = 0, n = 0; for (let q = -R.even; q <= R.even; q++) { const v = low[Math.max(0, Math.min(low.length - 1, k + q))]; sum += Math.max(0.55, v); n += 1; } return h0 < 0.1 ? -0.16 : sum / n; });
    return pts.map((p, k) => [p[0], p[1], hs[k]]);
  }

  function add(key, from, to, kind) {
    if (edges.has(key)) return; const line = way(from, to); edges.set(key, line); if (!line) return; const road = { key, kind, points: line }; all.push(road);
    for (let k = 0; k < line.length - 1; k++) { const [x, z] = line[k], g = spot(Math.floor(x / C), Math.floor(z / C)); if (!grid.has(g)) grid.set(g, []); grid.get(g).push([road, k]); }
  }
  /** Roads are found when somebody comes near. Around a region, these are the ones that can touch it. */
  function open(a, b) {
    const k = spot(a, b); if (done.has(k)) return; done.add(k);
    const link = (a1, b1, a2, b2) => { const key = `${a1},${b1}-${a2},${b2}`; if (edges.has(key)) return; const p = heartOf(a1, b1), q = heartOf(a2, b2), home = (!a1 && !b1) || (!a2 && !b2); if (!p || !q || (mix(seed, a1, b1, a2, b2, 151) % 1000) / 1000 > (home ? R.shareFirst : R.share)) { edges.set(key, null); return; } add(key, p.at, q.at, 'road'); };
    for (let i = a - 2; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) link(i, j, i + 1, j); // a town may stand well off the middle of its region
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 2; j <= b + 1; j++) link(i, j, i, j + 1);
    if (Math.abs(a) <= 1 && Math.abs(b) <= 1) { const h = heartOf(0, 0); if (h) add('first', [first.at[0], first.at[1] + 1.5], h.at, 'road'); }
  }
  const last = { d: Infinity, h: 0, road: null, way: [0, 1] };
  /** The closest road within `reach` (at most 24 m): { d, h: its height there, road, way: where it goes }. `d` is Infinity if there is none. The answer is only good until the next question. */
  function near(x, z, reach = 12) {
    open(Math.round(x / G), Math.round(z / G)); last.d = Infinity; last.road = null; const i = Math.floor(x / C), j = Math.floor(z / C);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const list = grid.get(spot(a, b)); if (!list) continue; for (const [road, k] of list) {
      const p = road.points[k], q = road.points[k + 1], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t);
      if (d < last.d && d <= reach) { last.d = d; last.h = p[2] + (q[2] - p[2]) * t; last.road = road; last.way = [dx, dz]; }
    } }
    return last;
  }
  /** The closest point of any road within `most` metres: [x, z] or null. */
  function closest(x, z, most) {
    open(Math.round(x / G), Math.round(z / G)); let best = null, d = most; const n = Math.ceil(most / C), i = Math.floor(x / C), j = Math.floor(z / C);
    for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) for (const [road, k] of grid.get(spot(a, b)) || []) { const p = road.points[k], q = Math.hypot(p[0] - x, p[1] - z); if (q < d) { d = q; best = p; } }
    return best && [best[0], best[1]];
  }
  /** The stretches of road that touch a box, a little over its rim: [{ kind, points }]. */
  function within([x0, z0, x1, z1], over = 6) {
    open(Math.round((x0 + x1) / 2 / G), Math.round((z0 + z1) / 2 / G)); const out = [], inside = ([x, z]) => x > x0 - over && x < x1 + over && z > z0 - over && z < z1 + over;
    for (const road of all) { let run = null; for (const p of road.points) { if (inside(p)) { if (!run) out.push(run = { kind: road.kind, points: [] }); run.points.push(p); } else run = null; } }
    return out.filter((r) => r.points.length > 1);
  }
  return { near, closest, within, all, open };
}
