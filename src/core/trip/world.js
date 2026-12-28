// The big wild: endless land from a seed. The hand-made land of data/world.json is its middle and stays
// as it is. Around it the country goes on in big regions (regions.js), each with a town or ruins of its own and roads
// between some of them (roads.js). Inside them lie squares of 60 metres. Most are just country; some hold one thing: a
// land with a nest, a landmark, a lookout, a stretch of river, an old gate, a town. What a square holds depends on the
// seed and on where it is, never on the way somebody walked. The hills and rivers come from relief.js; this file levels
// the ground where things stand (`heightAt`).
// Lands and landmarks are made by hand (data/lands.json, data/world.json) and only placed by rules.
// Nothing here moves or remembers a trip: that is wilds.js.

import { createRng } from '../rng.js';
import { solidGrid, wayOut } from '../solids.js';
import { createRelief, noise2, smooth } from './relief.js';
import { createRoads } from './roads.js';
import { createCity, shapeOf } from './city.js';
import { mix } from './mix.js';

export { mix };

const mod = (a, n) => ((a % n) + n) % n;

/** Turns a piece made around [0, 0]: `flip` mirrors it first. Solids keep their own drawing data. */
export function placePiece(solids, [x, z], turn = 0, flip = false) {
  const c = Math.cos(turn), n = Math.sin(turn), m = flip ? -1 : 1;
  return solids.map((s) => ({ ...s, at: [x + s.at[0] * m * c + s.at[1] * n, z - s.at[0] * m * n + s.at[1] * c], ...(s.half || s.kind === 'menhir' ? { turn: (s.turn || 0) * m + turn } : {}) }));
}

export function createWorld(db, seed = 1) {
  const L = db.lands, W = db.world, S = L.cell, lands = W.terrains.filter((t) => db.trip.opening.lands.includes(t.id)), half = db.tuning.world.arenaHalfSize, n = Math.round(half / S);
  const first = { key: 'first', first: true, at: [W.gate[0], W.gate[2]] }, relief = createRelief(db, seed, first.at), H = L.relief, regions = relief.regions, wet = (x, z, room) => { const r = relief.river(x, z); return r.d - r.half < room || regions.inland(x, z) < room + 24; };
  // The hand-made middle has five lands. The older game uses all of them, a trip only a few (`opening` in data/trip.json): the rest one has to go and find.
  const without = W.terrains.filter((t) => !lands.includes(t)), solids = W.solids.filter((s) => s.kind === 'stone' || !without.some((t) => Math.hypot(s.at[0] - t.center[0], s.at[1] - t.center[1]) < t.radius + 3));
  const key = (i, j) => `${i},${j}`, isMiddle = (i, j) => i >= -n && i < n && j >= -n && j < n;
  /** The square a point is in. */
  const square = (x, z) => [Math.floor(x / S), Math.floor(z / S)];

  // ---- Old gates: one in every block of six squares by six, never at its rim, so two are never close ----
  const E = L.gates.every, rim = Math.floor((E - L.gates.inner) / 2), blocks = new Map();
  function gateOf(bi, bj) {
    if (!bi && !bj) return first;
    const k = key(bi, bj); if (blocks.has(k)) return blocks.get(k);
    const r = createRng(mix(seed, bi, bj, 71)); let i, j, dry = false; for (let k = 0; k < 24 && !dry; k++) { i = bi * E - E / 2 + rim + r.int(0, L.gates.inner - 1); j = bj * E - E / 2 + rim + r.int(0, L.gates.inner - 1); dry = !wet((i + 0.5) * S, (j + 0.5) * S, L.gates.clear + 4) && relief.mesa((i + 0.5) * S, (j + 0.5) * S) < 0.05; } // never in a river
    if (!dry && regions.inland((i + 0.5) * S, (j + 0.5) * S) < 40) { blocks.set(k, null); return null; } // nothing but sea
    const gate = { key: key(i, j), first: false, at: [(i + 0.5) * S, (j + 0.5) * S] }; blocks.set(k, gate); return gate;
  }
  const blockAt = (x, z) => [Math.floor((x / S + E / 2) / E), Math.floor((z / S + E / 2) / E)];
  function gatesNear(x, z) { const [bi, bj] = blockAt(x, z), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(gateOf(bi + a, bj + b)); return out.filter(Boolean); }
  /** The gate closest to a point: { gate, d }. `only` can leave some out. */
  function nearestGate(x, z, only = () => true) { let best = null, d = Infinity; for (const gate of gatesNear(x, z)) { const q = Math.hypot(gate.at[0] - x, gate.at[1] - z); if (q < d && only(gate)) { d = q; best = gate; } } return { gate: best, d }; }
  /** How far out a point is: the last entry of `tiers` it has passed. It counts from the first gate, whichever gate a trip began at: the wild gets richer and wilder all the way out. */
  const tierAt = (x, z) => { const d = Math.hypot(x - first.at[0], z - first.at[1]); return L.tiers.reduce((t, next) => (d >= next.from ? next : t), L.tiers[0]); };

  // ---- What each square holds ---------------------------------------------------------------------------
  /** What lands a kind of country has, and how often (data/lands.json, `biomes`). */
  const draw = (r, id) => { const w = regions.biome[id].lands, list = Object.keys(w); let q = r.next() * list.reduce((n, k) => n + w[k], 0); return list.find((k) => (q -= w[k]) < 0) || list[0]; };
  /** The heart of a region: a town, a camp, ruins. It stands on level, dry ground not far from the middle of its region, and by the sea right at the shore: { key, i, j, at, def, turn }, or null. */
  const hearts = new Map();
  function heartOf(a, b) {
    const k = key(a, b); if (hearts.has(k)) return hearts.get(k); const G = regions.size, { x: cx, z: cz } = regions.site(a, b), home = !a && !b, by = regions.inland(cx, cz - G / 2) > 0 && regions.inland(cx, cz + G / 2) < 0; let best = null, least = Infinity;
    const [i0, j0] = square(cx - G / 2 + 20, by ? cz - G / 2 : cz - G / 2 + 20), [i1, j1] = square(cx + G / 2 - 20, by ? cz + G / 2 : cz + G / 2 - 20);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = (i + 0.5) * S, z = (j + 0.5) * S, far = Math.hypot(x - cx, z - cz), sea = regions.inland(x, z), r = relief.river(x, z); if (isMiddle(i, j) || gateOf(...blockAt(x, z))?.key === key(i, j) || r.d - r.half < 34 || (by ? Math.abs(sea - L.town.shore) > 13 || Math.abs(x - cx) > 125 : sea < 95 || far > (home ? 175 : 125) || (home && (far < 92 || Math.hypot(x - first.at[0], z - first.at[1]) < 90)))) continue;
      let low = Infinity, high = -Infinity; for (let q = 0; q < 8; q++) { const u = x + Math.sin(q * 0.785) * 21, v = z + Math.cos(q * 0.785) * 21; if (relief.mesa(u, v) > 0.02) high = 99; const h = by ? 0 : relief.raw(u, v); low = Math.min(low, h); high = Math.max(high, h); }
      const score = (high - low) * 9 + far * 0.25 + (mix(seed, i, j, 141) % 30); if (score < least && (high - low < 16)) { least = score; best = { key: key(i, j), i, j, a, b, at: [x, z] }; }
    }
    if (best) { const id = by ? 'coast' : regions.kind(a, b), list = L.towns.filter((t) => t.in.includes(id)), T = home ? L.towns.find((t) => t.first) : list[mod(a + 2 * b + (mix(seed, 143) % 97), list.length)]; if (!T) best = null; else { best.def = T; best.turn = by ? Math.PI : home || id === 'city' ? 0 : ((mix(seed, a, b, 147) % 628) / 100); } }
    hearts.set(k, best); return best;
  }
  const heartIn = (i, j) => { const G = regions.size, a = Math.round(((i + 0.5) * S) / G), b = Math.round(((j + 0.5) * S) / G); for (let p = a - 1; p <= a + 1; p++) for (let q = b - 1; q <= b + 1; q++) { const h = heartOf(p, q); if (h && h.i === i && h.j === j) return h; } return null; }, isHeart = (i, j) => !!heartIn(i, j);
  const roads = createRoads(db, seed, relief, heartOf, first, W.terrains.map((t) => ({ at: t.center, r: t.radius + 4 })));
  const city = db.city && L.biome.city ? createCity(db, seed, { size: S, regions, relief, roads }) : null, cityAt = (x, z) => !!city?.inCity(x, z);
  /** A lookout stands in one square of every three by three. */
  const K = L.look.every, isLook = (i, j) => { const a = Math.floor(i / K), b = Math.floor(j / K), q = mix(seed, a, b, 13); return mod(i, K) === q % K && mod(j, K) === (q >>> 8) % K; };
  /** Most squares are only country. How many have a nest depends on the kind of country, and in quiet parts there are hardly any. */
  const what = (i, j) => { const q = mix(seed, i, j, 5) / 4294967296, x = (i + 0.5) * S, z = (j + 0.5) * S, B = regions.biome[regions.at(x, z).top], nests = B.nests * (1 - L.quiet.nests * regions.calm(x, z)); return isLook(i, j) && !cityAt(x, z) ? 'look' : q < L.share.mark ? 'mark' : q < L.share.mark + nests ? 'land' : 'woods'; };
  /** One lair in every block of five by five squares, with a big foe in it. The first is a walk from the gate, not a journey. */
  const Y = L.lair.every, lairs = new Map();
  function lairOf(a, b) {
    const k = key(a, b); if (lairs.has(k)) return lairs.get(k); const half = (Y - 1) / 2, list = []; let found = null;
    for (let i = a * Y - half; i <= a * Y + half; i++) for (let j = b * Y - half; j <= b * Y + half; j++) list.push([mix(seed, i, j, 41), i, j]);
    for (const [, i, j] of list.sort((p, q) => p[0] - q[0])) {
      const x = (i + 0.5) * S, z = (j + 0.5) * S, d = Math.hypot(x - first.at[0], z - first.at[1]), r = relief.river(x, z);
      if (isMiddle(i, j) || isLook(i, j) || roads.near(x, z, 21).road || r.d - r.half < 30 || gateOf(...blockAt(x, z))?.key === key(i, j) || isHeart(i, j) || regions.inland(x, z) < 60 || relief.mesa(x, z) > 0.02 || (!a && !b && (d < L.lair.first[0] + 12 || d > L.lair.first[1] - 16))) continue; // it may still move 12 metres each way inside its square
      found = { key: key(i, j), i, j, at: [x, z], def: L.lairs[mod(a + 2 * b + (mix(seed, 17) % 97), L.lairs.length)] }; break;
    }
    lairs.set(k, found); return found;
  }
  const lairIn = (i, j) => { const q = lairOf(Math.floor((i + (Y - 1) / 2) / Y), Math.floor((j + (Y - 1) / 2) / Y)); return q?.key === key(i, j) ? q.def : null; };
  /** Landmarks suit the country they stand in. They take turns, so neighbours differ. */
  const marksFor = new Map(L.biomes.map((b) => [b.id, L.marks.filter((m) => !m.in || m.in.includes(b.id))]));
  const markOf = (i, j) => { const list = marksFor.get(regions.at((i + 0.5) * S, (j + 0.5) * S).top); return list[mod(i + 2 * j + (mix(seed, 9) % 97), list.length)]; };

  /** The chests of a place, as solid things: they always stand on the same spot (wilds.js fills them). */
  const chests = (at, c) => placePiece((at || []).filter(Boolean).map((q) => ({ kind: 'body', what: 'chest', at: q, r: 0.62, top: 0.95 })), c.at, c.turn, c.flip);

  /** Where the thing of a square stands and how much room it has, without what grows around it. The shape of the land needs no more than this. */
  const plans = new Map();
  function plan(i, j) {
    const k = key(i, j); let c = plans.get(k); if (c) return c;
    const mid = [(i + 0.5) * S, (j + 0.5) * S], r = createRng(mix(seed, i, j, 1));
    c = { key: k, i, j, mid, box: [i * S, j * S, (i + 1) * S, (j + 1) * S], middle: isMiddle(i, j), kind: 'woods', at: mid, radius: 0, turn: 0, flip: false, land: null, mark: null, gate: null, wood: null, bank: null, look: null, town: null, nook: null, side: null, sea: false, high: 0, solids: [], trees: [], bushes: [], logs: [], built: [] };
    plans.set(k, c); const here = regions.at(...mid), sea = here.inland; c.biome = here.top; c.sea = sea < -34; if (c.middle) { c.kind = 'middle'; return c; }
    if (c.sea) { c.wood = L.biome.coast; return c; } // open water
    const gate = gateOf(...blockAt(...mid)), heart = heartIn(i, j), lair = gate?.key === k || heart ? null : lairIn(i, j);
    c.kind = heart ? 'town' : gate?.key === k ? 'gate' : lair ? 'mark' : what(i, j); c.turn = r.range(0, 6.283); c.flip = r.chance(0.5); const block = cityAt(...mid); if (block) c.turn = Math.round(c.turn / (Math.PI / 2)) * (Math.PI / 2); // in the city everything stands square to the streets
    const J = block ? 0 : L.jitter;
    /** Somewhere near the middle of its square, and out of the river. False if there is no such place. */
    const move = (room) => { const most = Math.min(J, S / 2 - room - 1); for (let n = 0; n < 10; n++) { if (n === 9 && !lair) return false; if (n === 9) { c.at = mid; return true; }  c.at = [mid[0] + r.range(-most, most), mid[1] + r.range(-most, most)]; if (!wet(...c.at, room + 3) && relief.mesa(...c.at) < 0.02 && roads.near(...c.at, room + 3).d === Infinity) return true; } };
    if (c.kind === 'gate') { c.gate = gate; c.radius = L.gates.clear; }
    else if (c.kind === 'town') { // what would stand on the road is left out
      const D = heart.def; c.town = D; c.at = heart.at; c.radius = D.radius; c.turn = heart.turn; c.flip = false; const keep = (s) => { const q = roads.near(...s.at, 6); return q.d > L.roads.wide + (s.r || Math.max(...(s.half || [0.5]))) * 0.8; };
      c.pieces = placePiece(D.pieces, c.at, c.turn).map((p, n) => ({ ...p, turn: (D.pieces[n].turn || 0) + c.turn, n })).filter((p) => p.over || keep({ at: p.at, r: p.room || 0.4 })); const left = new Set(c.pieces.map((p) => p.n)); c.solids = [...placePiece(D.solids.filter((s) => left.has(s.n)), c.at, c.turn), ...chests(D.caches, c)];
    }
    else if (c.kind === 'look') { c.radius = 7; if (move(20) && regions.inland(...c.at) > 60) { c.look = { name: L.names.look }; c.high = r.range(...L.look.high); c.steep = r.range(0, 6.283); c.long = r.range(0.6, 1); } }
    else if (c.kind === 'mark') { c.mark = lair || markOf(i, j); c.flip = false; c.radius = c.mark.radius; if (!move(c.radius + 2.5)) c.mark = null; else c.solids = [...placePiece(c.mark.solids, c.at, c.turn, c.flip), ...chests(!lair && [c.mark.cache], c)]; }
    else if (c.kind === 'land') {
      const id = draw(createRng(mix(seed, i, j, 3)), c.biome), t = db.terrains[id], own = W.solids.filter((s) => s.kind !== 'stone' && Math.hypot(s.at[0] - t.center[0], s.at[1] - t.center[1]) < t.radius + 3).map((s) => ({ ...s, at: [s.at[0] - t.center[0], s.at[1] - t.center[1]] }));
      // A land that brings rocks or trunks keeps the size they were set out for.
      c.radius = own.length ? t.radius : block ? L.radius[0] : r.range(...L.radius);
      if (move(Math.max(c.radius + 2.5, ...own.map((s) => Math.hypot(...s.at) + (s.r || s.size[0]))))) { c.solids = placePiece(own, c.at, c.turn, c.flip); c.land = { ...t, center: c.at, radius: c.radius }; }
    }
    const river = relief.river(...mid);
    if (c.kind !== 'gate' && !c.town && !c.look && !c.mark && !c.land && river.d - river.half < 26 && sea > 60) { // the river takes the square: its thing stands on the bank
      const m = relief.riverAt(river.k, river.along), out = river.half + 7.5, n = [river.way[1] * river.side, -river.way[0] * river.side]; c.kind = 'bank'; c.radius = 5; c.solids = [];
      c.at = [m[0] + n[0] * out, m[1] + n[1] * out]; if ((c.at[0] - mid[0]) * n[0] + (c.at[1] - mid[1]) * n[1] > 22) c.at = [m[0] - n[0] * out, m[1] - n[1] * out];
      c.at = c.at.map((v, a) => Math.max(mid[a] - 23, Math.min(mid[a] + 23, v))); c.bank = { name: L.names.bank };
    } else if (!c.gate && !c.town && !c.look && !c.mark && !c.land) { c.kind = 'woods'; c.at = mid; c.radius = 0; }
    if (c.kind === 'woods') { // only country, but now and then with a small find in it
      c.wood = L.biome[c.biome]; const list = L.nooks.filter((n) => n.in.includes(c.biome));
      if (list.length && !roads.near(...mid, 9).road && (mix(seed, i, j, 171) % 100) / 100 < L.share.nook) { const N = list[mod(i + 3 * j + (mix(seed, 173) % 97), list.length)]; if (move(N.radius + 1) && relief.raw(...c.at) > 0.9) { c.nook = N; c.radius = N.radius; c.solids = placePiece(N.solids, c.at, c.turn); } else c.at = mid; }
    }
    c.ground = c.gate || c.mark || c.land ? Math.max(1.1, relief.raw(...c.at)) : c.look ? Math.max(4, relief.raw(...c.at)) + c.high : null;
    if (c.nook) c.ground = relief.raw(...c.at);
    if (c.town) c.ground = c.town.by === 'sea' ? 1.5 : Math.max(1.6, relief.raw(...c.at));
    if (c.land?.id === 'marsh') c.ground = Math.min(c.ground, 1 + (c.ground - 1) * 0.35);
    return c;
  }
  const cells = new Map();
  function cell(i, j) {
    const k = key(i, j); let c = cells.get(k); if (c) return c;
    c = plan(i, j); cells.set(k, c); if (!c.sea) { if (city) { c.built = city.build(c); for (const p of c.built) c.solids.push(...shapeOf(db.city, p)); } roadside(c); plantTrees(c, createRng(mix(seed, i, j, 2))); }
    return c;
  }

  // ---- The ground ----------------------------------------------------------------------------------------
  /** How far a flat place reaches into the hills: 1 on it, 0 out of reach. A lookout has a steep side and an easy one. */
  function hold(c, x, z) {
    let dx = x - c.at[0], dz = z - c.at[1]; if (c.look) { const p = Math.sin(c.turn), q = Math.cos(c.turn); [dx, dz] = [(dx * q - dz * p) * c.long, dx * p + dz * q]; } const d = Math.hypot(dx, dz), flat = c.look ? L.look.top : c.radius + 1.5, band = c.look ? L.look.band[0] + (L.look.band[1] - L.look.band[0]) * (0.5 + 0.5 * Math.cos(Math.atan2(dx, dz) - c.steep)) : H.pad;
    if (d >= flat + band) return 0; if (d <= flat) return 1; const t = 1 - (d - flat) / band; return c.look ? t * (0.55 + 0.45 * t * (2 - t)) : t * t * (3 - 2 * t);
  }
  const level = new Map(), levelNear = (i, j) => { const k = i * 65536 + j; let l = level.get(k); if (!l) { l = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const c = plan(a, b); if (c.ground != null) l.push(c); } level.set(k, l); } return l; };
  /** The height of the land at a point, worked out. */
  function shape(x, z) {
    let h = relief.raw(x, z), most = 0, sum = 0, all = 0, keep = 0; const [i, j] = square(x, z);
    for (const c of levelNear(i, j)) { const k = hold(c, x, z); if (k > 0) { most = Math.max(most, k); const w = k * k; sum += c.ground * w; keep += (c.land ? H.slope : 0.05) * w; all += w; } }
    if (most) { const r = relief.river(x, z), dry = smooth(1, 9, r.d - r.half) * smooth(2, 16, regions.inland(x, z)), mean = sum / all, off = h - mean, most_ = 2.4, flat = mean + most_ * Math.tanh((off * keep) / all / most_); h += (flat - h) * most * dry; } // a place never dams the river, nor the sea
    const on = most < 1 && roads.near(x, z, L.roads.wide + L.roads.bank); if (on && on.d < Infinity) h += (on.h - h) * (1 - smooth(L.roads.wide, L.roads.wide + L.roads.bank, on.d)) * (1 - most);
    const t = plan(i, j); if (t.town?.decks) for (const [u0, v0, u1, v1, wide, up] of t.town.decks) { const k = Math.cos(t.turn), n = Math.sin(t.turn), dx = x - t.at[0], dz = z - t.at[1], u = dx * k - dz * n, v = dx * n + dz * k, du = u1 - u0, dv = v1 - v0, q = Math.max(0, Math.min(1, ((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv))), d = Math.hypot(u - u0 - du * q, v - v0 - dv * q); if (d < wide + 1.2) h = Math.max(h, up - Math.max(0, d - wide) * 2.4); } // a pier is walked on
    return h;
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
  // ---- Footpaths: from some of the places to the road, for whoever looks for a way ---------------------
  const trails = new Map(), wind = noise2(seed + 113), groves = noise2(seed + 127);
  function trailOf(c) {
    if (trails.has(c.key)) return trails.get(c.key); let line = null;
    if ((c.mark || c.look || c.gate) && (mix(seed, c.i, c.j, 161) % 100) / 100 < (c.gate ? 1 : c.mark?.boss ? L.roads.toLair : L.roads.trail)) {
      const to = roads.closest(...c.at, L.roads.trailMost);
      const d = to ? Math.hypot(to[0] - c.at[0], to[1] - c.at[1]) : 0; if (d > 6) { const u = [(to[0] - c.at[0]) / d, (to[1] - c.at[1]) / d], n = Math.max(2, Math.round(d / 4)), from = Math.min(0.5, (c.look ? 2 : c.radius * 0.55) / d); line = []; let was = null;
        for (let k = 0; k <= n; k++) { const t = from + (1 - from) * (k / n), off = Math.sin((k / n) * Math.PI) * 9 * wind((c.at[0] + u[0] * d * t) / 34, (c.at[1] + u[1] * d * t) / 34), p = [c.at[0] + u[0] * d * t + u[1] * off, c.at[1] + u[1] * d * t - u[0] * off], h = relief.raw(...p); if (h < 0.25 || (!c.look && was != null && Math.abs(h - was) / 4 > 0.95)) { line = null; break; } was = h; line.push(p); } }
    }
    trails.set(c.key, line); return line;
  }
  /** The footpaths that may touch a square. In the middle they were set out by hand. */
  function trailsIn(i, j) { const out = []; for (let a = i - 3; a <= i + 3; a++) for (let b = j - 3; b <= j + 3; b++) { const t = trailOf(plan(a, b)); if (t && t.some(([x, z]) => x > i * S - 8 && x < (i + 1) * S + 8 && z > j * S - 8 && z < (j + 1) * S + 8)) out.push(t); } if (i >= -n - 1 && i <= n && j >= -n - 1 && j <= n) out.push(...L.middleTrails); return out; }
  const onLine = (line, x, z) => { let best = Infinity; for (let k = 0; k < line.length - 1; k++) { const [ax, az] = line[k], dx = line[k + 1][0] - ax, dz = line[k + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; };

  /** Things that stand beside a road: a sign, an old lamp, a pile of stones. One in a square at most. */
  function roadside(c) {
    if (c.town || c.gate || c.middle || (mix(seed, c.i, c.j, 181) % 100) / 100 > L.roads.beside.share) return; const q = mix(seed, c.i, c.j, 183), B = L.roads.beside, line = roads.within(c.box, 0)[0]?.points; if (!line || line.length < 5) return;
    const k = 2 + (q % (line.length - 4)), a = line[k - 1], b = line[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = q & 256 ? 1 : -1, at = [line[k][0] + ((b[1] - a[1]) / l) * s * B.off, line[k][1] - ((b[0] - a[0]) / l) * s * B.off], id = B.ids[(q >>> 10) % B.ids.length];
    if (line[k][2] < 0.4 || (c.radius && Math.hypot(at[0] - c.at[0], at[1] - c.at[1]) < c.radius + 1) || at[0] < c.box[0] + 1 || at[0] > c.box[2] - 1 || at[1] < c.box[1] + 1 || at[1] > c.box[3] - 1) return;
    c.side = { id, at, turn: Math.atan2(-(b[1] - a[1]) * s, (b[0] - a[0]) * s), size: 1.1 }; c.solids.push({ kind: 'body', at, r: B.r, top: 1.6 });
  }
  /** How thick the leaves are over a place, from 0 to 1. Woods have clearings in them, which take no notice of squares. */
  const grove = (b, x, z) => (b.grove ? 1.55 * smooth(-b.grove, b.grove * 0.7, groves(x / 27, z / 27) + 0.5 * groves(x / 9, z / 9)) : 1);
  const canopyAt = (x, z) => { let sum = 0; for (const [id, w] of regions.at(x, z).list) { const b = L.biome[id]; sum += w * Math.min(1, (b.trees * grove(b, x, z)) / 190); } return sum; };
  /** Trees and bushes grow as thick as the country wants them, in groves that take no notice of squares. Where two kinds of country meet, both grow. Never in what the square holds, on a road, or so close that nobody gets through. */
  function plantTrees(c, r) {
    const T = L.trees, [x0, z0] = c.box, B = L.biome, ways = trailsIn(c.i, c.j), hand = c.middle ? lands : [], built = c.built?.length ? c.solids.filter((s) => s.of && !s.of.startsWith('overpass')) : [];
    const kindAt = (x, z) => { const list = regions.at(x, z).list; let q = r.next(); for (const [id, w] of list) if ((q -= w) < 0) return id; return list[0][0]; };
    const free = (x, z, room) => (!c.radius || Math.hypot(x - c.at[0], z - c.at[1]) > c.radius * (c.town ? 0.98 : 1) + room) && !hand.some((t) => Math.hypot(x - t.center[0], z - t.center[1]) < t.radius + room) && !(Math.abs(x - first.at[0]) < 6 && z < first.at[1] + 22 && z > first.at[1] - 34) && roads.near(x, z, 5).d > L.roads.wide + 0.9 + room * 0.4 && !ways.some((w) => onLine(w, x, z) < 1.7)
      && (!built.length || (!built.some((s) => wayOut(s, x, z).gap < 0.9 + room * 0.3) && !(city.toStreet(x, z) < db.city.street.half - 0.4 + room * 0.3)))
      && !(c.side && Math.hypot(x - c.side.at[0], z - c.side.at[1]) < 2.4 + room) && !(c.middle && (Math.hypot(x - db.trip.ring.at[0], z - db.trip.ring.at[1]) < 7 || solids.some((s) => Math.hypot(s.at[0] - x, s.at[1] - z) < (s.r || 0.6) + 1.6)));
    const grow = (most, rate, others, make) => { for (let k = 0; k < most; k++) {
      const x = r.range(x0 + 1.4, x0 + S - 1.4), z = r.range(z0 + 1.4, z0 + S - 1.4), id = kindAt(x, z), b = B[id], luck = r.next(), size = r.next(), turn = r.range(0, 6.283), pick = r.int(0, 11);
      if (luck > (rate(b) * grove(b, x, z)) / most || !free(x, z, 1.4)) continue; const h = heightAt(x, z); if (h < (b.shore || 0.4) || h > (b.line || 60) || steepAt(x, z) > 0.8 || !others(x, z)) continue; make([x, z], b, size, turn, pick);
    } };
    const half_ = c.middle ? 0.55 : 1; // the hand-made middle stays open
    if (!c.middle) for (const [kind, room] of [['old', 5], ['fallen', 5.4]]) for (let k = 0; k < 6; k++) { // a tree older than all others, and one that fell long ago: where the wood is thick
      const x = r.range(x0 + 7, x0 + S - 7), z = r.range(z0 + 7, z0 + S - 7), id = kindAt(x, z), b = B[id], luck = r.next(), turn = r.range(0, 6.283), q = r.next(); if (k === 0 && luck > (b[kind] || 0)) break; if (!b[kind] || !free(x, z, room) || canopyAt(x, z) < 0.45 || heightAt(x, z) < 1 || steepAt(x, z, 3) > (kind === 'old' ? 0.6 : 0.3) || c.trees.some((o) => Math.hypot(o.at[0] - x, o.at[1] - z) < 9)) continue;
      const size = 0.85 + 0.3 * q; if (kind === 'old') c.trees.push({ kind: 'tree', in: id, pick: 12, at: [x, z], size, turn, r: T.old * size, top: 6, wide: 5 }); else { c.logs.push({ in: id, at: [x, z], size, turn }); c.solids.push({ kind: 'body', at: [x, z], half: [4.4 * size, 0.7 * size], turn, top: 1.2 * size }); } break;
    }
    const lies = c.logs.map((l) => ({ at: l.at, half: [4.8 * l.size, 1.2 * l.size], turn: l.turn })), clear = (x, z, gap) => c.trees.every((o) => Math.hypot(o.at[0] - x, o.at[1] - z) >= Math.max(gap, o.wide || 0)) && lies.every((l) => wayOut(l, x, z).gap > 1);
    grow(L.trees.most, (b) => b.trees * half_, (x, z) => clear(x, z, T.apart), (at, b, q, turn, pick) => { const size = T.size[0] + (T.size[1] - T.size[0]) * q; c.trees.push({ kind: 'tree', in: b.id, pick, at, size, turn, r: T.trunk * size, top: 5 * size }); });
    grow(L.bushes.most, (b) => b.bushes, (x, z) => clear(x, z, 1.7) && c.bushes.every((o) => Math.hypot(o.at[0] - x, o.at[1] - z) >= 2.4), (at, b, q, turn, pick) => c.bushes.push({ kind: 'bush', in: b.id, pick, at, size: L.bushes.size[0] + (L.bushes.size[1] - L.bushes.size[0]) * q, turn }));
    if (!c.middle) c.solids.push(...c.trees);
  }

  /** Every square that touches a box around a point. */
  function around(x, z, reach) { const [i0, j0] = square(x - reach, z - reach), [i1, j1] = square(x + reach, z + reach), out = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(cell(i, j)); return out; }

  const world = {
    /** The lairs around a point, the closest first: { key, at, def }. */
    lairsNear(x, z) { const a = Math.round((x / S - 0.5) / Y), b = Math.round((z / S - 0.5) / Y), out = []; for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const q = lairOf(i, j); if (q) out.push({ ...q, at: plan(q.i, q.j).at }); } return out.sort((p, q) => Math.hypot(p.at[0] - x, p.at[1] - z) - Math.hypot(q.at[0] - x, q.at[1] - z)); },
    seed, size: S, middle: { half, lands, solids }, first, cell, plan, relief, heightAt, steepAt, shape, square, around, gatesNear, nearestGate, tierAt, regions, roads, trailsIn, heartOf, wide: L.roads.wide, city, canopyAt,
    /** The safe town a point lies in, as its square, or null. Nobody who hunts goes in there. */
    haven(x, z) { const c = plan(...square(x, z)); return c.town?.haven && Math.hypot(x - c.at[0], z - c.at[1]) < c.radius + 3 ? c : null; },
    /** How far a point is outside a square. */
    away: (c, x, z) => { const b = c.middle ? [-half, -half, half, half] : c.box; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); },
    /** The land a point lies in, or null. It has the id, name and colour of its kind. */
    landAt(pos) {
      let best = null; const see = (t) => { if (t && Math.hypot(pos[0] - t.center[0], pos[2] - t.center[1]) <= t.radius && (!best || t.radius < best.radius)) best = t; };
      const c = cell(...square(pos[0], pos[2])); if (c.middle) lands.forEach(see); else see(c.land);
      return best;
    },
    /** What a whole square is called on the map. */
    titleOf: (c) => (c.middle ? L.names.middle : c.sea ? L.names.sea : c.town || c.wood || c.mark || c.land || c.look || c.bank || { name: L.names.gate }).name,
    /** What to call a place, or null in the open. */
    nameAt(pos) {
      const land = world.landAt(pos); if (land) return land.name;
      const c = cell(...square(pos[0], pos[2])), near = Math.hypot(pos[0] - c.at[0], pos[2] - c.at[1]) < c.radius + 3;
      return c.sea ? L.names.sea : near && c.town ? c.town.name : near && c.mark ? c.mark.name : near && c.gate ? L.names.gate : near && c.look ? c.look.name : relief.river(pos[0], pos[2]).d < 14 ? L.names.bank : L.biome[regions.at(pos[0], pos[2]).top].name;
    },
    /** The solid things of the whole world, looked up by place. `more` are extra ones, like the stones of the old ring. */
    solids(more = []) {
      const fixed = [...solids.filter((s) => s.top), ...more];
      return solidGrid((x0, z0, x1, z1) => {
        const [i0, j0] = square(x0, z0), [i1, j1] = square(x1, z1), list = []; let mid = false;
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = cell(i, j); if (c.middle) mid = true; for (const s of c.middle ? c.trees : c.solids) if (s.top) list.push(s); }
        return mid ? [...fixed, ...list] : list;
      });
    },
  };
  return world;
}
