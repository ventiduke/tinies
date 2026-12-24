// The big wild: endless land from a seed. The hand-made land of data/world.json is its middle and stays
// as it is. Around it lie squares of 60 metres, each with one thing: a land, a landmark, woods, a lookout,
// a stretch of river or an old gate. What a square holds depends on the seed and on where it is, never on
// the way somebody walked. The hills and rivers come from relief.js; this file levels the ground where
// things stand (`heightAt`), and lets the shape of the land decide what lies on it: marsh by the water, rocks high up.
// Lands and landmarks are made by hand (data/lands.json, data/world.json) and only placed by rules.
// Nothing here moves or remembers a trip: that is wilds.js.

import { createRng } from '../rng.js';
import { solidGrid } from '../solids.js';
import { createRelief, smooth } from './relief.js';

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
  const first = { key: 'first', first: true, at: [W.gate[0], W.gate[2]] }, relief = createRelief(db, seed, first.at), H = L.relief, wet = (x, z, room) => { const r = relief.river(x, z); return r.d - r.half < room; };
  const key = (i, j) => `${i},${j}`, isMiddle = (i, j) => i >= -n && i < n && j >= -n && j < n;
  /** The square a point is in. */
  const square = (x, z) => [Math.floor(x / S), Math.floor(z / S)];

  // ---- Old gates: one in every block of six squares by six, never at its rim, so two are never close ----
  const E = L.gates.every, rim = Math.floor((E - L.gates.inner) / 2), blocks = new Map();
  function gateOf(bi, bj) {
    if (!bi && !bj) return first;
    const k = key(bi, bj); if (blocks.has(k)) return blocks.get(k);
    const r = createRng(mix(seed, bi, bj, 71)); let i, j; for (let k = 0; k < 9; k++) { i = bi * E - E / 2 + rim + r.int(0, L.gates.inner - 1); j = bj * E - E / 2 + rim + r.int(0, L.gates.inner - 1); if (!wet((i + 0.5) * S, (j + 0.5) * S, L.gates.clear + 4)) break; } // never in a river
    const gate = { key: key(i, j), first: false, at: [(i + 0.5) * S, (j + 0.5) * S] }; blocks.set(k, gate); return gate;
  }
  const blockAt = (x, z) => [Math.floor((x / S + E / 2) / E), Math.floor((z / S + E / 2) / E)];
  function gatesNear(x, z) { const [bi, bj] = blockAt(x, z), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(gateOf(bi + a, bj + b)); return out; }
  /** The gate closest to a point: { gate, d }. `only` can leave some out. */
  function nearestGate(x, z, only = () => true) { let best = null, d = Infinity; for (const gate of gatesNear(x, z)) { const q = Math.hypot(gate.at[0] - x, gate.at[1] - z); if (q < d && only(gate)) { d = q; best = gate; } } return { gate: best, d }; }
  /** How far out a point is: the last entry of `tiers` it has passed. */
  const tierAt = (x, z) => { const { d } = nearestGate(x, z); return L.tiers.reduce((t, next) => (d >= next.from ? next : t), L.tiers[0]); };

  // ---- What each square holds ---------------------------------------------------------------------------
  /** What suits a place: how likely each land is there. Marsh lies by the water, rocks high up, ash where the ground is hot. */
  function suits(i, j) {
    const x = (i + 0.5) * S, z = (j + 0.5) * S, h = relief.raw(x, z), r = relief.river(x, z), hot = smooth(0.02, 0.4, relief.heat(x, z)), high = smooth(7, 15, h), near = 1 - smooth(20, 85, r.d - r.half);
    return { sunlitClearing: 0.2 + 1.1 * (1 - high) * (1 - hot), tallGrass: 0.2 + 1.1 * (1 - high) * (1 - hot), marsh: 0.12 + 3 * near * (1 - high), ashField: 0.15 + 4 * hot, shadedRocks: 0.2 + 3.4 * high };
  }
  const draw = (r, i, j, but = []) => { const w = suits(i, j), list = lands.map((t) => t.id).filter((id) => !but.includes(id)); let q = r.next() * list.reduce((n, id) => n + w[id], 0); for (const id of list) if ((q -= w[id]) < 0) return id; return list[list.length - 1]; };
  /** Which land would lie here. Never the same as next door: every second square chooses freely, the others look at those. */
  function landId(i, j) {
    const r = createRng(mix(seed, i, j, 3));
    return mod(i + j, 2) === 0 ? draw(r, i, j) : draw(r, i, j, [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => landId(i + a, j + b)));
  }
  /** A lookout stands in one square of every three by three. */
  const K = L.look.every, isLook = (i, j) => { const a = Math.floor(i / K), b = Math.floor(j / K), q = mix(seed, a, b, 13); return mod(i, K) === q % K && mod(j, K) === (q >>> 8) % K; };
  /** Woods only lie in every second square each way, so nobody walks through two of them in a row. */
  const what = (i, j) => { const q = mix(seed, i, j, 5) / 4294967296; return isLook(i, j) ? 'look' : !mod(i, 2) && !mod(j, 2) && mix(seed, i, j, 6) / 4294967296 < L.share.woods ? 'woods' : q < L.share.mark ? 'mark' : 'land'; };
  /** One lair in every block of five by five squares, with a big foe in it. The first is a walk from the gate, not a journey. */
  const Y = L.lair.every, lairs = new Map();
  function lairOf(a, b) {
    const k = key(a, b); if (lairs.has(k)) return lairs.get(k); const half = (Y - 1) / 2, list = []; let found = null;
    for (let i = a * Y - half; i <= a * Y + half; i++) for (let j = b * Y - half; j <= b * Y + half; j++) list.push([mix(seed, i, j, 41), i, j]);
    for (const [, i, j] of list.sort((p, q) => p[0] - q[0])) {
      const x = (i + 0.5) * S, z = (j + 0.5) * S, d = Math.hypot(x - first.at[0], z - first.at[1]), r = relief.river(x, z);
      if (isMiddle(i, j) || isLook(i, j) || r.d - r.half < 30 || gateOf(...blockAt(x, z)).key === key(i, j) || (!a && !b && (d < L.lair.first[0] + 12 || d > L.lair.first[1] - 16))) continue; // it may still move 12 metres each way inside its square
      found = { key: key(i, j), i, j, at: [x, z], def: L.lairs[mod(a + 2 * b + (mix(seed, 17) % 97), L.lairs.length)] }; break;
    }
    lairs.set(k, found); return found;
  }
  const lairIn = (i, j) => { const q = lairOf(Math.floor((i + (Y - 1) / 2) / Y), Math.floor((j + (Y - 1) / 2) / Y)); return q?.key === key(i, j) ? q.def : null; };
  const markOf = (i, j) => L.marks[mod(i + 2 * j + (mix(seed, 9) % 97), L.marks.length)]; // they take turns, so neighbours differ

  /** Where the thing of a square stands and how much room it has, without what grows around it. The shape of the land needs no more than this. */
  const plans = new Map();
  function plan(i, j) {
    const k = key(i, j); let c = plans.get(k); if (c) return c;
    const mid = [(i + 0.5) * S, (j + 0.5) * S], r = createRng(mix(seed, i, j, 1));
    c = { key: k, i, j, mid, box: [i * S, j * S, (i + 1) * S, (j + 1) * S], middle: isMiddle(i, j), kind: 'woods', at: mid, radius: 0, turn: 0, flip: false, land: null, mark: null, gate: null, wood: null, bank: null, look: null, high: 0, solids: [], trees: [], bushes: [] };
    plans.set(k, c); if (c.middle) { c.kind = 'middle'; return c; }
    const gate = gateOf(...blockAt(...mid));
    const lair = gate.key === k ? null : lairIn(i, j);
    c.kind = gate.key === k ? 'gate' : lair ? 'mark' : what(i, j); c.turn = r.range(0, 6.283); c.flip = r.chance(0.5);
    const J = L.jitter;
    /** Somewhere near the middle of its square, and out of the river. False if there is no such place. */
    const move = (room) => { const most = Math.min(J, S / 2 - room - 1); for (let n = 0; n < 8; n++) { c.at = [mid[0] + r.range(-most, most), mid[1] + r.range(-most, most)]; if (!wet(...c.at, room + 3)) return true; } return false; };
    if (c.kind === 'gate') { c.gate = gate; c.radius = L.gates.clear; }
    else if (c.kind === 'look') { c.radius = 7; if (move(20)) { c.look = { name: L.names.look }; c.high = r.range(...L.look.high); c.steep = r.range(0, 6.283); c.long = r.range(0.6, 1); } }
    else if (c.kind === 'mark') { c.mark = lair || markOf(i, j); c.flip = false; c.radius = c.mark.radius; if (!move(c.radius + 2.5)) c.mark = null; else c.solids = placePiece(c.mark.solids, c.at, c.turn, c.flip); }
    else if (c.kind === 'land') {
      const id = landId(i, j), t = db.terrains[id], own = W.solids.filter((s) => s.kind !== 'stone' && Math.hypot(s.at[0] - t.center[0], s.at[1] - t.center[1]) < t.radius + 3).map((s) => ({ ...s, at: [s.at[0] - t.center[0], s.at[1] - t.center[1]] }));
      // A land that brings rocks or trunks keeps the size they were set out for.
      c.radius = own.length ? t.radius : r.range(...L.radius);
      if (move(Math.max(c.radius + 2.5, ...own.map((s) => Math.hypot(...s.at) + (s.r || s.size[0]))))) { c.solids = placePiece(own, c.at, c.turn, c.flip); c.land = { ...t, center: c.at, radius: c.radius }; }
    }
    const river = relief.river(...mid);
    if (c.kind !== 'gate' && !c.look && !c.mark && !c.land && river.d - river.half < 26) { // the river takes the square: its thing stands on the bank
      const m = relief.riverAt(river.k, river.along), out = river.half + 7.5, n = [river.way[1] * river.side, -river.way[0] * river.side]; c.kind = 'bank'; c.radius = 5; c.solids = [];
      c.at = [m[0] + n[0] * out, m[1] + n[1] * out]; if ((c.at[0] - mid[0]) * n[0] + (c.at[1] - mid[1]) * n[1] > 22) c.at = [m[0] - n[0] * out, m[1] - n[1] * out];
      c.at = c.at.map((v, a) => Math.max(mid[a] - 23, Math.min(mid[a] + 23, v))); c.bank = { name: L.names.bank };
    } else if (!c.gate && !c.look && !c.mark && !c.land) { c.kind = 'woods'; c.at = mid; c.radius = 0; }
    if (c.kind === 'woods') { const h = relief.raw(...mid), hot = relief.heat(...mid), by = river.d - river.half < 70, W_ = L.woods, q = mix(seed, i, j, 22) % 3; c.wood = q === 0 ? W_[mix(seed, i, j, 23) % W_.length] : W_.find((w) => w.id === (h > 10 ? 'pine' : hot > 0.1 ? 'maple' : by ? 'blossom' : q === 1 ? 'oak' : 'birch')); }
    c.ground = c.gate || c.mark || c.land ? Math.max(1.1, relief.raw(...c.at)) : c.look ? Math.max(4, relief.raw(...c.at)) + c.high : null;
    if (c.land?.id === 'marsh') c.ground = Math.min(c.ground, 1 + (c.ground - 1) * 0.35);
    return c;
  }
  const cells = new Map();
  function cell(i, j) {
    const k = key(i, j); let c = cells.get(k); if (c) return c;
    c = plan(i, j); cells.set(k, c); if (!c.middle) plantTrees(c, createRng(mix(seed, i, j, 2)));
    return c;
  }

  // ---- The ground ----------------------------------------------------------------------------------------
  /** How far a flat place reaches into the hills: 1 on it, 0 out of reach. A lookout has a steep side and an easy one. */
  function hold(c, x, z) {
    let dx = x - c.at[0], dz = z - c.at[1]; if (c.look) { const p = Math.sin(c.turn), q = Math.cos(c.turn); [dx, dz] = [(dx * q - dz * p) * c.long, dx * p + dz * q]; } const d = Math.hypot(dx, dz), flat = c.look ? L.look.top : c.radius + 1.5, band = c.look ? L.look.band[0] + (L.look.band[1] - L.look.band[0]) * (0.5 + 0.5 * Math.cos(Math.atan2(dx, dz) - c.steep)) : H.pad;
    if (d >= flat + band) return 0; if (d <= flat) return 1; const t = 1 - (d - flat) / band; return c.look ? t * (0.55 + 0.45 * t * (2 - t)) : t * t * (3 - 2 * t);
  }
  /** The height of the land at a point, worked out. */
  function shape(x, z) {
    let h = relief.raw(x, z), most = 0, sum = 0, all = 0, keep = 0; const [i, j] = square(x, z);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const c = plan(a, b); if (c.ground == null) continue; const k = hold(c, x, z); if (k > 0) { most = Math.max(most, k); const w = k * k; sum += c.ground * w; keep += (c.land ? H.slope : 0.05) * w; all += w; } }
    if (!most) return h; const r = relief.river(x, z), dry = smooth(1, 9, r.d - r.half); // a place never dams the river
    const mean = sum / all, off = h - mean, most_ = 2.4, flat = mean + most_ * Math.tanh((off * keep) / all / most_); return h + (flat - h) * most * dry;
  }
  // The answers are kept on a fine net, so asking costs next to nothing and everybody stands on the same ground.
  const Q = H.step, n1 = Math.round(S / Q), nets = new Map(); let lastKey = null, last = null;
  function net(i, j) {
    const k = i * 65536 + j; if (k === lastKey) return last; let g = nets.get(k);
    if (!g) { g = new Float32Array((n1 + 1) ** 2); for (let b = 0; b <= n1; b++) for (let a = 0; a <= n1; a++) g[b * (n1 + 1) + a] = shape(i * S + a * Q, j * S + b * Q); nets.set(k, g); if (nets.size > 900) nets.delete(nets.keys().next().value); }
    lastKey = k; last = g; return g;
  }
  function heightAt(x, z) {
    const i = Math.floor(x / S), j = Math.floor(z / S), g = net(i, j), u = Math.max(0, (x - i * S) / Q), v = Math.max(0, (z - j * S) / Q), a = Math.min(n1 - 1, u | 0), b = Math.min(n1 - 1, v | 0), fu = u - a, fv = v - b, o = b * (n1 + 1) + a;
    return (g[o] * (1 - fu) + g[o + 1] * fu) * (1 - fv) + (g[o + n1 + 1] * (1 - fu) + g[o + n1 + 2] * fu) * fv;
  }
  /** How steep it is: metres up for each metre along, the steepest way. */
  const steepAt = (x, z, d = 1) => Math.hypot(heightAt(x + d, z) - heightAt(x - d, z), heightAt(x, z + d) - heightAt(x, z - d)) / (2 * d);
  /** Trees stand in loose groves around whatever the square holds, never in it, and never so close that nobody gets through. The road behind the first gate stays open. */
  function plantTrees(c, r) {
    const T = L.trees, B = L.bushes, [x0, z0] = c.box, stands = (x, z) => heightAt(x, z) > 0.35 && steepAt(x, z) < 0.8, inside = (x, z, room) => x > x0 + room && z > z0 + room && x < x0 + S - room && z < z0 + S - room;
    const groves = Array.from({ length: r.int(...T.groves) }, () => [r.range(x0 + 6, x0 + S - 6), r.range(z0 + 6, z0 + S - 6)]), kinds = ['fir', 'round', 'slim'];
    const spot = (room, apart, list) => {
      for (let k = 0; k < 12; k++) {
        const g = c.kind === 'woods' || r.chance(0.35) ? null : r.pick(groves), x = g ? g[0] + r.range(-T.spread, T.spread) : r.range(x0, x0 + S), z = g ? g[1] + r.range(-T.spread, T.spread) : r.range(z0, z0 + S);
        if (inside(x, z, 1.4) && !(Math.abs(x - first.at[0]) < 5 && z < first.at[1] && z > first.at[1] - 34) && (!c.radius || Math.hypot(x - c.at[0], z - c.at[1]) > c.radius + room) && !list.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < apart) && stands(x, z)) return [x, z];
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
    /** The lairs around a point, the closest first: { key, at, def }. */
    lairsNear(x, z) { const a = Math.round((x / S - 0.5) / Y), b = Math.round((z / S - 0.5) / Y), out = []; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const q = lairOf(i, j); if (q) out.push({ ...q, at: plan(q.i, q.j).at }); } return out.sort((p, q) => Math.hypot(p.at[0] - x, p.at[1] - z) - Math.hypot(q.at[0] - x, q.at[1] - z)); },
    seed, size: S, middle: { half, lands, solids: W.solids }, first, cell, plan, relief, heightAt, steepAt, shape, square, around, gatesNear, nearestGate, tierAt,
    /** How far a point is outside a square. */
    away: (c, x, z) => { const b = c.middle ? [-half, -half, half, half] : c.box; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); },
    /** The land a point lies in, or null. It has the id, name and colour of its kind. */
    landAt(pos) {
      let best = null; const see = (t) => { if (t && Math.hypot(pos[0] - t.center[0], pos[2] - t.center[1]) <= t.radius && (!best || t.radius < best.radius)) best = t; };
      const c = cell(...square(pos[0], pos[2])); if (c.middle) lands.forEach(see); else see(c.land);
      return best;
    },
    /** What a whole square is called on the map. */
    titleOf: (c) => (c.middle ? L.names.middle : c.wood || c.mark || c.land || c.look || c.bank || { name: L.names.gate }).name,
    /** What to call a place, or null in the open. */
    nameAt(pos) {
      const land = world.landAt(pos); if (land) return land.name;
      const c = cell(...square(pos[0], pos[2])), near = Math.hypot(pos[0] - c.at[0], pos[2] - c.at[1]) < c.radius + 3;
      return c.wood ? c.wood.name : near && c.mark ? c.mark.name : near && c.gate ? L.names.gate : near && c.look ? c.look.name : wet(pos[0], pos[2], 6) ? L.names.bank : null;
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
