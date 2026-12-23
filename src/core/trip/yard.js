// Home as a place to walk around: the stables with a stall for each creature, whoever comes along
// next out on the meadow, and the stations. The step itself (fence, ambling, petting) is in yard.js.

import { pettable } from '../yard.js';
import { friendDef } from './friends.js';
import { ideas } from './camp.js';

const flat = (xz) => [xz[0], 0, xz[1]], d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

export const stallPos = (db, i) => { const S = db.trip.home.stable, [a, b] = S.z; return [S.x, 0, a + ((b - a) * i) / (S.stalls - 1)]; };
export const campSolids = (db) => [...db.home.yard.solids, ...db.trip.home.solids];

/** Bring the yard in line with home after any change. Creatures already out stay where they are. */
export function refreshCamp(db, camp, sim) {
  if (!sim.yard) return;
  const H = db.trip.home, out = new Map(sim.agents.filter((a) => a.yard).map((a) => [a.yard.animal, a])), list = [];
  let stall = 0;
  sim.yard.stalls = [];
  for (const animal of camp.animals) {
    const comes = camp.party.includes(animal.id), at = !comes && stall < H.stable.stalls ? stall++ : -1;
    if (at >= 0) sim.yard.stalls[at] = animal.id;
    const spot = at >= 0 ? stallPos(db, at) : flat(H.meadow.center), range = at >= 0 ? 0.3 : H.meadow.radius;
    let a = out.get(animal.id);
    if (a && (a.form || null) !== (animal.form || null)) a = null;
    if (!a) {
      const ang = sim.rng.range(0, 6.283), r = Math.sqrt(sim.rng.next()) * range;
      a = sim.spawn(animal.species, { faction: 'neutral', pos: [spot[0] + Math.sin(ang) * r, 0, spot[2] + Math.cos(ang) * r] });
      a.form = animal.form; a.card = { ...a.card, name: friendDef(db, animal.species, animal.form).name }; a.yaw = -Math.PI / 2;
      a.yard = { animal: animal.id, rest: null, follow: 0, hop: 0, target: a.pos.slice() };
    } else if (a.yard.stall !== at) { a.pos = at >= 0 ? spot.slice() : [spot[0] + sim.rng.range(-2, 2), 0, spot[2] + sim.rng.range(-2, 2)]; a.yard.target = a.pos.slice(); a.yard.hop = 0.45; }
    Object.assign(a.yard, { kind: at >= 0 ? 'stall' : 'out', stall: at, spot, range });
    a.rt.scale = friendDef(db, animal.species, animal.form).scale; a.tired = animal.tired;
    list.push(a);
  }
  sim.agents = list;
  sim.yard.news = ideas(db, camp); sim.yard.hearth = camp.hearth; sim.yard.version += 1;
}

export function enterCamp(db, camp, sim) {
  const Y = db.home.yard;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.wild = null; sim.lantern = null; sim.mode = null; sim.eye = null; sim.droppedSack = null; sim.sack.items.length = 0;
  sim.solids = campSolids(db);
  sim.resetPlayer();
  sim.player.pos = Y.start.slice(); sim.player.yaw = Y.startYaw; sim.player.pitch = 0;
  sim.yard = { version: 0, stalls: [], news: {}, hearth: 1 };
  refreshCamp(db, camp, sim);
  sim.emit({ type: 'yard', kind: 'arrive' });
}

/** What the player stands next to: { station, animal? } or null. At the stables it is one stall. */
export function nearStation(db, sim) {
  if (!sim.yard) return null;
  const H = db.trip.home, S = H.stable, p = sim.player.pos, reach = db.home.yard.interactRange;
  let best = null, bd = Infinity;
  for (const s of H.stations) {
    if (s.kind === 'stables') {
      const gap = (S.z[1] - S.z[0]) / (S.stalls - 1), d = Math.abs(S.front - p[0]) - 0.6;
      if (d > S.reach || p[2] < S.z[0] - gap || p[2] > S.z[1] + gap || d >= bd) continue;
      const i = Math.max(0, Math.min(S.stalls - 1, Math.round((p[2] - S.z[0]) / gap)));
      best = { station: s, animal: sim.yard.stalls[i] ?? null }; bd = d; continue;
    }
    const d = d2(flat(s.pos), p) - s.radius;
    if (d <= reach && d < bd) { best = { station: s }; bd = d; }
  }
  return best;
}
export { pettable };
