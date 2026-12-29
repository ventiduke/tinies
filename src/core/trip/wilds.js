// What lives in the big wild on this trip: nests, guards, things to find, food. The land is always the
// same for a save (world.js); this changes with every trip. A square fills when the player comes near
// and goes to sleep when they are far away again, just as they left it. So however wide the world is,
// only the squares around the player cost anything.

import { createRng } from '../rng.js';
import { inside, keepOut } from '../solids.js';
import { mix } from './world.js';

const d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** `make` puts things into the trip: { site, find, food, guard, chest, treasure }. `luck` is this trip's own chance. */
export function createWilds(sim, mode, world, luck, make) {
  const db = sim.db, L = db.lands, T = db.trip, F = mode.field, time = mode.kit.time, squares = new Map();
  const wilds = { squares, gates: [], timer: 0 };
  const known = (key) => (world.first.key === key || (mode.kit.gates || []).includes(key));

  function fill(c) {
    const r = createRng(mix(luck, c.i, c.j, 11)), tier = world.tierAt(...c.at), [x, z] = c.at, own = L.biome[c.biome].finds, calm = world.regions.calm(...c.mid); if (c.sea) return;
    const blocked = (at) => !!c.built?.length && !!inside(sim.solids, at, 1) || !!c.town && !!inside(sim.solids, at, 0.6);
    const near = (room) => { let at; for (let k = 0; k < 8; k++) { const a = r.range(0, 6.283), q = c.radius * Math.sqrt(r.next()) * room; at = [x + Math.sin(a) * q, 0, z + Math.cos(a) * q]; if (!blocked(at)) break; } return at; };
    const guards = (list, id, at, tough = 1) => { for (const [kind, n] of Object.entries(list)) for (let k = 0; k < n; k++) { const a = r.range(0, 6.283), q = r.range(2.4, 6.5); make.guard(kind, [at[0] + Math.sin(a) * q, 0, at[1] + Math.cos(a) * q], tough, tier, id); } };
    /** A chest with a few things in it, more of them where there are no heartstones. It looks towards the middle of its place. */
    const chest = (q, hearts, ids, treasure = null) => { const what = r.pick(ids), X = sim.db.treasures.chest; make.chest([q[0], 0, q[1]], { treasure, hearts, finds: Array.from({ length: hearts ? 1 : X.finds }, () => what) }, { key: c.key, yaw: Math.hypot(q[0] - x, q[1] - z) > 1.5 ? Math.atan2(x - q[0], z - q[1]) : c.turn }); };
    /** Somewhere in the square where one can stand: not in the river, not on a wall of rock. */
    const open = (rim) => { let at; for (let k = 0; k < 8; k++) { at = [r.range(c.box[0] + rim, c.box[2] - rim), 0, r.range(c.box[1] + rim, c.box[3] - rim)]; if (world.heightAt(at[0], at[2]) > 0.2 && world.steepAt(at[0], at[2]) < 0.75 && !blocked(at)) break; } return at; };
    if (c.town) { // safe ones have food and a few things left out; ruins are guarded, and worth a look
      const D = c.town; for (let k = L.town.finds + tier.more; k > 0; k--) make.find(r.pick(own), near(0.8));
      if (D.haven) { for (let k = L.town.food; k > 0; k--) make.food(near(0.6)); return; }
      const at = D.caches.map((q) => placed(c, q)); guards(D.guards, null, at[0]); for (const [n, q] of at.entries()) { if (n) guards({ shard: 3 }, null, q); chest(q, n ? 0 : tier.cache, own, n ? null : make.treasure(c.key)); } make.find('heartstone', near(0.4), 1);
      return;
    }
    if (c.gate) wilds.gates.push({ key: c.key, at: c.gate.at, pos: [x, 0, z], awake: known(c.key), known: known(c.key), start: (mode.kit.starts || []).includes(c.key), tier });
    else if (c.land) {
      const like = T.sites.find((s) => s.id === c.land.id);
      if (like && r.chance(L.nest)) make.site(like, c, r, tier);
      const rules = db.world.materials.filter((m) => m.terrain === c.land.id && (!m.time || m.time === 'any' || m.time === time)), ids = rules.length ? rules.map((m) => m.material) : T.early.ids;
      for (let k = L.finds.land + tier.more; k > 0; k--) make.find(r.pick(ids), near(0.92));
    } else if (c.mark?.boss) { const f = make.guard(c.mark.boss, [x, 0, z], 1, tier, c.key); f.asleep = true; f.lair = c.mark.id; f.yaw = c.turn + Math.PI; f.hearts = L.lair.hearts + tier.hearts; for (let k = 2; k > 0; k--) make.food(near(0.8)); return;
    } else if (c.mark) { // something always waits at a landmark, and farther out it is worth more
      const at = placed(c, c.mark.cache); guards(c.mark.guards, null, at);
      chest(at, tier.cache, T.early.ids, make.treasure(c.key));
      for (let k = L.finds.mark + tier.more; k > 0; k--) make.find(r.pick(T.early.ids), near(0.9));
    } else if (c.bank) { for (let k = L.finds.bank + tier.more; k > 0; k--) make.find('marshWater', near(1)); }
    else if (c.look) { make.find(r.pick(own), near(0.4), T.findCount + 1); for (let k = L.finds.look + tier.more; k > 0; k--) make.find(r.pick(own), open(4)); }
    else { if (c.nook) { const at = near(0.7); make.find(r.chance(L.finds.nookHeart) ? 'heartstone' : r.pick(own), at, 1 + tier.more); make.find(r.pick(own), near(0.9)); } for (let k = L.finds.woods + tier.more + (calm > 0.5 ? L.quiet.finds : 0); k > 0; k--) make.find(r.pick(own), open(4)); }
    meet(c, r, tier, open, own, calm);
    for (let k = r.int(...L.food); k > 0; k--) make.food(open(2));
    for (let k = Math.floor(L.biome[c.biome].berries + r.next()); k > 0; k--) make.find('berries', open(3), 1); // enough to grow on for whoever does not fight
  }
  /** Who else is about in a square: a pack on its rounds, somebody asleep on something, or nobody. It is new on every trip, and more often bad news farther out. */
  function meet(c, r, tier, open, own, calm) {
    if (c.gate) return; const wild = L.biome[c.biome].wild * (1 - L.quiet.meets * calm); if (r.next() > wild * 0.8 || town(...c.mid)) return; // quiet country, or close to a safe town
    const at = L.tiers.indexOf(tier), list = L.meets.filter((m) => !m.time || m.time === time); let q = r.next() * list.reduce((n, m) => n + m.share[at], 0); const m = list.find((x) => (q -= x.share[at]) < 0) || list[0];
    const spot = open(8), route = m.walks ? [spot, open(6), open(6), open(6)] : null;
    for (const [kind, n] of Object.entries(m.who || {})) for (let k = 0; k < n; k++) { const a = r.range(0, 6.283), d = r.range(0.4, 2.2), f = make.guard(kind, [spot[0] + Math.sin(a) * d, 0, spot[2] + Math.cos(a) * d], m.tough || 1, tier, c.key); if (route) f.route = route.map((v) => [v[0] + Math.sin(a) * d, 0, v[2] + Math.cos(a) * d]); if (m.tough) f.old = true; if (m.waits) f.asleep = true; }
    for (let k = m.finds || 0; k > 0; k--) make.find(r.pick(own), [spot[0] + r.range(-2, 2), 0, spot[2] + r.range(-2, 2)]);
    if (m.hearts) make.find('heartstone', spot.slice(), m.hearts); for (let k = m.food || 0; k > 0; k--) make.food([spot[0] + r.range(-2.5, 2.5), 0, spot[2] + r.range(-2.5, 2.5)]);
  }
  /** Fills everything within reach, for whoever sees far. What is out of reach goes to sleep again by itself. */
  wilds.scout = (reach) => { const p = sim.player.pos; for (const c of world.around(p[0], p[2], reach)) if (!c.middle && !squares.has(c.key) && world.away(c, p[0], p[2]) <= reach) { squares.set(c.key, { cell: c, awake: true, foes: [], finds: [], food: [] }); fill(c); } wilds.timer = 0; };
  /** The closest nests out in the wild, `n` of them, for whoever has a map room: nobody needs to be told of the one by the gate. Their squares fill at once, and sleep until somebody comes. */
  wilds.nests = (n) => {
    const p = sim.player.pos, out = []; if (!n) return out;
    for (const c of world.around(p[0], p[2], L.look.sees * 2).filter((q) => q.land).sort((a, b) => Math.hypot(a.at[0] - p[0], a.at[1] - p[2]) - Math.hypot(b.at[0] - p[0], b.at[1] - p[2]))) {
      if (!squares.has(c.key)) { squares.set(c.key, { cell: c, awake: true, foes: [], finds: [], food: [] }); fill(c); }
      const s = mode.sites.find((q) => q.square === c.key); if (s && out.push(s) >= n) break;
    }
    wilds.timer = 0; return out;
  };
  /** Is a safe town close by? */
  const town = (x, z) => { for (const c of world.around(x, z, L.town.keep)) if (c.town?.haven && Math.hypot(c.at[0] - x, c.at[1] - z) < L.town.keep + c.radius) return true; return false; };
  const placed = (c, [px, pz]) => { const k = Math.cos(c.turn), n = Math.sin(c.turn), m = c.flip ? -1 : 1; return [c.at[0] + px * m * k + pz * n, c.at[1] - px * m * n + pz * k]; };

  /** Which square something belongs to. A freshly hatched one belongs to its nest's. */
  const nestSquare = (id) => { const s = mode.sites.find((q) => q.nest.id === id); return s ? s.square : null; };
  const keyAt = (pos) => { const c = world.cell(...world.square(pos[0], pos[2])); return c.middle ? 'middle' : c.key; };
  wilds.keyAt = keyAt;

  /** The middle was filled by hand already; the others fill or wake up. */
  wilds.look = () => {
    const p = sim.player.pos, eyes = mode.kit.shared ? mode.kit.shared.eyes() : mode.drone?.flying ? [p, mode.drone.pos] : [p], away = (c) => Math.min(...eyes.map((e) => world.away(c, e[0], e[2]))); // the drone wakes the land it flies over
    for (const c of eyes.flatMap((e) => world.around(e[0], e[2], L.awake))) {
      const key = c.middle ? 'middle' : c.key, s = squares.get(key);
      if (s?.awake || away(c) > L.awake) continue;
      if (!s) { squares.set(key, { cell: c, awake: true, foes: [], finds: [], food: [] }); if (!c.middle) fill(c); continue; }
      s.awake = true; F.foes.push(...s.foes); F.finds.push(...s.finds); F.morsels.push(...s.food); s.foes = []; s.finds = []; s.food = [];
    }
    let slept = false;
    for (const s of squares.values()) if (s.awake && away(s.cell) > L.asleep) { s.awake = false; slept = true; }
    // A foe rests with its square, unless it is still after somebody close by. Whoever came hunting and was left behind gives up.
    F.foes = F.foes.filter((f) => {
      const d = Math.min(...eyes.map((e) => d2(f.pos, e))); if (f.leaves && d > 38) return false; f.far = d > L.awake * 0.6 && !f.hunt;
      if (d < L.awake) return true;
      const key = f.square ??= f.nest ? nestSquare(f.nest) : null; if (!key) return d < L.asleep;
      const s = squares.get(key); if (!s || s.awake) return true;
      f.hunt = false; f.target = null; s.foes.push(f); return false;
    });
    if (!slept) return;
    const rest = (list, into) => list.filter((o) => { const s = squares.get(keyAt(o.pos)); if (!s || s.awake) return true; if (!o.taken) s[into].push(o); return false; });
    F.finds = rest(F.finds, 'finds'); F.morsels = rest(F.morsels, 'food');
  };
  wilds.step = (dt) => { if ((wilds.timer -= dt) <= 0) { wilds.timer = 0.5; wilds.look(); } };
  /** Is the square a site belongs to awake? */
  wilds.awake = (site) => squares.get(site.square)?.awake !== false;
  /** The gate that brings the player home from here: the closest one that is awake. */
  wilds.home = () => {
    const p = sim.player.pos; let best = [world.first.at[0], 0, world.first.at[1]], d = d2(best, p);
    for (const key of [...(mode.kit.gates || []), ...wilds.gates.filter((g) => g.awake).map((g) => g.key)]) { const [i, j] = key.split(',').map(Number), at = [(i + 0.5) * L.cell, 0, (j + 0.5) * L.cell], q = d2(at, p); if (q < d) { d = q; best = at; } }
    return best;
  };
  wilds.settle = (pos, room) => keepOut(sim.solids, pos, room);
  return wilds;
}
