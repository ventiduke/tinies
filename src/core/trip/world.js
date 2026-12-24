// The big wild: endless land from a seed. The hand-made land of data/world.json is its middle and stays
// as it is. Around it lie squares of 60 metres, each with one thing: a land, a landmark, woods or an old
// gate. What a square holds depends on the seed and on where it is, never on the way somebody walked.
// Lands and landmarks are made by hand (data/lands.json, data/world.json) and only placed by rules.
// Nothing here moves or remembers a trip: that is wilds.js.

import { createRng } from '../rng.js';
import { solidGrid } from '../solids.js';

/** One number out of a few whole ones, well mixed. */
export function mix(...parts) {
  let h = 0x9e3779b9;
  for (const p of parts) { h = Math.imul(h ^ (p | 0), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; }
  return h >>> 0;
}
const mod = (a, n) => ((a % n) + n) % n;

/** Turns a piece made around [0, 0]: `flip` mirrors it first. Solids keep their own drawing data. */
export function placePiece(solids, [x, z], turn = 0, flip = false) {
  const c = Math.cos(turn), n = Math.sin(turn), m = flip ? -1 : 1;
  return solids.map((s) => ({ ...s, at: [x + s.at[0] * m * c + s.at[1] * n, z - s.at[0] * m * n + s.at[1] * c], ...(s.half || s.kind === 'menhir' ? { turn: (s.turn || 0) * m + turn } : {}) }));
}

export function createWorld(db, seed = 1) {
  const L = db.lands, W = db.world, S = L.cell, lands = W.terrains, half = db.tuning.world.arenaHalfSize, n = Math.round(half / S);
  const first = { key: 'first', first: true, at: [W.gate[0], W.gate[2]] };
  const key = (i, j) => `${i},${j}`, isMiddle = (i, j) => i >= -n && i < n && j >= -n && j < n;
  /** The square a point is in. */
  const square = (x, z) => [Math.floor(x / S), Math.floor(z / S)];

  // ---- Old gates: one in every block of six squares by six, never at its rim, so two are never close ----
  const E = L.gates.every, rim = Math.floor((E - L.gates.inner) / 2), blocks = new Map();
  function gateOf(bi, bj) {
    if (!bi && !bj) return first;
    const k = key(bi, bj); if (blocks.has(k)) return blocks.get(k);
    const r = createRng(mix(seed, bi, bj, 71)), i = bi * E - E / 2 + rim + r.int(0, L.gates.inner - 1), j = bj * E - E / 2 + rim + r.int(0, L.gates.inner - 1);
    const gate = { key: key(i, j), first: false, at: [(i + 0.5) * S, (j + 0.5) * S] }; blocks.set(k, gate); return gate;
  }
  const blockAt = (x, z) => [Math.floor((x / S + E / 2) / E), Math.floor((z / S + E / 2) / E)];
  function gatesNear(x, z) { const [bi, bj] = blockAt(x, z), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(gateOf(bi + a, bj + b)); return out; }
  /** The gate closest to a point: { gate, d }. `only` can leave some out. */
  function nearestGate(x, z, only = () => true) { let best = null, d = Infinity; for (const gate of gatesNear(x, z)) { const q = Math.hypot(gate.at[0] - x, gate.at[1] - z); if (q < d && only(gate)) { d = q; best = gate; } } return { gate: best, d }; }
  /** How far out a point is: the last entry of `tiers` it has passed. */
  const tierAt = (x, z) => { const { d } = nearestGate(x, z); return L.tiers.reduce((t, next) => (d >= next.from ? next : t), L.tiers[0]); };

  // ---- What each square holds ---------------------------------------------------------------------------
  /** Which land would lie here. Never the same as next door: every second square chooses freely, the others look at those. */
  function landId(i, j) {
    const r = createRng(mix(seed, i, j, 3)), all = lands.map((t) => t.id);
    if (mod(i + j, 2) === 0) return r.pick(all);
    const taken = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => landId(i + a, j + b));
    return r.pick(all.filter((id) => !taken.includes(id)));
  }
  /** Woods only lie in every second square each way, so nobody walks through two of them in a row. */
  const what = (i, j) => { const q = mix(seed, i, j, 5) / 4294967296; return !mod(i, 2) && !mod(j, 2) && mix(seed, i, j, 6) / 4294967296 < L.share.woods ? 'woods' : q < L.share.mark ? 'mark' : 'land'; };
  const markOf = (i, j) => L.marks[mod(i + 2 * j + (mix(seed, 9) % 97), L.marks.length)]; // they take turns, so neighbours differ

  const cells = new Map();
  function cell(i, j) {
    const k = key(i, j); let c = cells.get(k); if (c) return c;
    const mid = [(i + 0.5) * S, (j + 0.5) * S], r = createRng(mix(seed, i, j, 1));
    c = { key: k, i, j, mid, box: [i * S, j * S, (i + 1) * S, (j + 1) * S], middle: isMiddle(i, j), kind: 'woods', at: mid, radius: 0, turn: 0, flip: false, land: null, mark: null, gate: null, wood: null, solids: [], trees: [], bushes: [] };
    cells.set(k, c); if (c.middle) { c.kind = 'middle'; return c; }
    const gate = gateOf(...blockAt(...mid));
    c.kind = gate.key === k ? 'gate' : what(i, j); c.turn = r.range(0, 6.283); c.flip = r.chance(0.5);
    const J = L.jitter, move = (room) => { const most = Math.min(J, S / 2 - room - 1); c.at = [mid[0] + r.range(-most, most), mid[1] + r.range(-most, most)]; };
    if (c.kind === 'woods') c.wood = L.woods[mix(seed, i, j, 22) % L.woods.length];
    if (c.kind === 'gate') { c.gate = gate; c.radius = L.gates.clear; }
    else if (c.kind === 'mark') { c.mark = markOf(i, j); c.flip = false; c.radius = c.mark.radius; move(c.radius + 2.5); c.solids = placePiece(c.mark.solids, c.at, c.turn, c.flip); }
    else if (c.kind === 'land') {
      const id = landId(i, j), t = db.terrains[id], own = W.solids.filter((s) => s.kind !== 'stone' && Math.hypot(s.at[0] - t.center[0], s.at[1] - t.center[1]) < t.radius + 3).map((s) => ({ ...s, at: [s.at[0] - t.center[0], s.at[1] - t.center[1]] }));
      // A land that brings rocks or trunks keeps the size they were set out for.
      c.radius = own.length ? t.radius : r.range(...L.radius); move(Math.max(c.radius + 2.5, ...own.map((s) => Math.hypot(...s.at) + (s.r || s.size[0]))));
      c.solids = placePiece(own, c.at, c.turn, c.flip);
      c.land = { ...t, center: c.at, radius: c.radius };
    }
    plantTrees(c, createRng(mix(seed, i, j, 2)));
    return c;
  }
  /** Trees stand in loose groves around whatever the square holds, never in it, and never so close that nobody gets through. The road behind the first gate stays open. */
  function plantTrees(c, r) {
    const T = L.trees, B = L.bushes, [x0, z0] = c.box, inside = (x, z, room) => x > x0 + room && z > z0 + room && x < x0 + S - room && z < z0 + S - room;
    const groves = Array.from({ length: r.int(...T.groves) }, () => [r.range(x0 + 6, x0 + S - 6), r.range(z0 + 6, z0 + S - 6)]), kinds = ['fir', 'round', 'slim'];
    const spot = (room, apart, list) => {
      for (let k = 0; k < 12; k++) {
        const g = c.kind === 'woods' || r.chance(0.35) ? null : r.pick(groves), x = g ? g[0] + r.range(-T.spread, T.spread) : r.range(x0, x0 + S), z = g ? g[1] + r.range(-T.spread, T.spread) : r.range(z0, z0 + S);
        if (inside(x, z, 1.4) && !(Math.abs(x - first.at[0]) < 5 && z < first.at[1] && z > first.at[1] - 34) && (!c.radius || Math.hypot(x - c.at[0], z - c.at[1]) > c.radius + room) && !list.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < apart)) return [x, z];
      }
      return null;
    };
    const lead = r.pick(kinds);
    for (let k = r.int(...T[c.kind]); k > 0; k--) { const at = spot(1.8, T.apart, c.trees), size = r.range(...T.size); if (at) c.trees.push({ kind: 'tree', shape: r.chance(0.7) ? lead : r.pick(kinds), at, size, turn: r.range(0, 6.283), r: T.trunk * size, top: 5 * size }); }
    for (let k = r.int(...B[c.kind]); k > 0; k--) { const at = spot(1.2, 2.4, [...c.trees, ...c.bushes]), size = r.range(...B.size); if (at) c.bushes.push({ kind: 'bush', at, size, turn: r.range(0, 6.283) }); }
    c.solids.push(...c.trees);
  }

  /** Every square that touches a box around a point. */
  function around(x, z, reach) { const [i0, j0] = square(x - reach, z - reach), [i1, j1] = square(x + reach, z + reach), out = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(cell(i, j)); return out; }

  const world = {
    seed, size: S, middle: { half, lands, solids: W.solids }, first, cell, square, around, gatesNear, nearestGate, tierAt,
    /** How far a point is outside a square. */
    away: (c, x, z) => { const b = c.middle ? [-half, -half, half, half] : c.box; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); },
    /** The land a point lies in, or null. It has the id, name and colour of its kind. */
    landAt(pos) {
      let best = null; const see = (t) => { if (t && Math.hypot(pos[0] - t.center[0], pos[2] - t.center[1]) <= t.radius && (!best || t.radius < best.radius)) best = t; };
      const c = cell(...square(pos[0], pos[2])); if (c.middle) lands.forEach(see); else see(c.land);
      return best;
    },
    /** What a whole square is called on the map. */
    titleOf: (c) => (c.middle ? L.names.middle : c.wood || c.mark || c.land || { name: L.names.gate }).name,
    /** What to call a place, or null in the open. */
    nameAt(pos) {
      const land = world.landAt(pos); if (land) return land.name;
      const c = cell(...square(pos[0], pos[2])), near = Math.hypot(pos[0] - c.at[0], pos[2] - c.at[1]) < c.radius + 3;
      return c.wood ? c.wood.name : near && c.mark ? c.mark.name : near && c.gate ? L.names.gate : null;
    },
    /** The solid things of the whole world, looked up by place. `more` are extra ones, like the stones of the old ring. */
    solids(more = []) {
      const fixed = [...W.solids.filter((s) => s.top), ...more];
      return solidGrid((x0, z0, x1, z1) => {
        const [i0, j0] = square(x0, z0), [i1, j1] = square(x1, z1), list = []; let mid = false;
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = cell(i, j); if (c.middle) mid = true; else for (const s of c.solids) if (s.top) list.push(s); }
        return mid ? [...fixed, ...list] : list;
      });
    },
  };
  return world;
}
