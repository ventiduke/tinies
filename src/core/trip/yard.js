// Home as a place to walk around: everyone who lives here roams the yard, whoever comes along next
// waits near the gate, and there are the stations. Fence, ambling and petting are in ../yard.js.

import { pettable } from '../yard.js';
import { friendDef } from './friends.js';
import { ideas, rooms } from './camp.js';
import { landAt, isCleared, allLots, standing, builtSolids, fence } from './homeland.js';
import { keepOut } from '../solids.js';

const flat = (xz) => [xz[0], 0, xz[1]], d2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Where the posts of the holding pen stand. The gap is towards the fire. */
export function penPosts(spot) { const [x, z] = spot.at, R = spot.range + 0.75, open = Math.atan2(-x, -z); return Array.from({ length: 9 }, (_, i) => { const a = open + 0.55 + (i / 8) * (Math.PI * 2 - 1.1); return [x + Math.sin(a) * R, z + Math.cos(a) * R]; }); }
export const campSolids = (db, camp = null) => [...(camp ? builtSolids(db, camp) : []), ...db.home.yard.solids, ...db.trip.home.solids, ...penPosts(db.trip.home.guestSpot).map((at) => ({ what: 'pen post', at, r: 0.12, top: 0.65 }))];

/** Where a creature spends its time: the ones that come along near the gate, the ones without a stall in the holding pen, everyone else somewhere in the yard. */
function placeOf(db, camp, sim, animal) {
  const H = db.trip.home;
  if (animal.guest) return { kind: 'guest', ...H.guestSpot };
  if (camp.party.includes(animal.id)) return { kind: 'party', ...H.gateSpot };
  return { kind: 'home', ...H.roam[(animal.id + Math.floor(sim.rng.next() * H.roam.length)) % H.roam.length] };
}
/** Bring the yard in line with home after any change. Creatures already out stay where they are and walk to their new place. */
export function refreshCamp(db, camp, sim) {
  if (!sim.yard) return;
  sim.solids = campSolids(db, camp); sim.yard.fence = fence(db, camp); sim.yard.lands = camp.lands.slice(); sim.yard.built = standing(db, camp); sim.yard.camp = camp;
  for (const a of sim.agents) keepOut(sim.solids, a.pos, a.radius);
  const out = new Map(sim.agents.filter((a) => a.yard).map((a) => [a.yard.animal, a])), list = [];
  for (const animal of camp.animals) {
    let a = out.get(animal.id), at = null;
    if (a && (a.form || null) !== (animal.form || null)) { at = a.pos; a = null; }
    const kind = animal.guest ? 'guest' : camp.party.includes(animal.id) ? 'party' : 'home', place = a?.yard.kind === kind ? null : placeOf(db, camp, sim, animal);
    if (!a) {
      const ang = sim.rng.range(0, 6.283), r = Math.sqrt(sim.rng.next()) * place.range;
      a = sim.spawn(animal.species, { faction: 'neutral', pos: at ? at.slice() : [place.at[0] + Math.sin(ang) * r, 0, place.at[1] + Math.cos(ang) * r] });
      if (!at) keepOut(sim.solids, a.pos, a.radius);
      a.form = animal.form; a.card = { ...a.card, name: friendDef(db, animal.species, animal.form).name }; a.yaw = sim.rng.range(-3, 3);
      a.yard = { animal: animal.id, rest: null, follow: 0, hop: at ? 0.45 : 0, target: a.pos.slice(), move: sim.rng.range(8, 30) };
    }
    if (place) Object.assign(a.yard, { kind: place.kind, spot: flat(place.at), range: place.range });
    a.rt.scale = friendDef(db, animal.species, animal.form).scale;
    list.push(a);
  }
  sim.agents = list;
  sim.yard.news = ideas(db, camp); sim.yard.hearth = camp.hearth; sim.yard.rooms = rooms(db, camp); sim.yard.version += 1;
}
/** Now and then one of them goes to see another part of the yard. Called once a step. */
export function wander(db, sim, dt) {
  const list = db.trip.home.roam;
  for (const a of sim.agents) if (a.yard?.kind === 'home' && a.yard.follow <= 0 && (a.yard.move -= dt) <= 0) { const to = list[Math.floor(sim.rng.next() * list.length)]; Object.assign(a.yard, { spot: flat(to.at), range: to.range, move: sim.rng.range(12, 45) }); }
}

export function enterCamp(db, camp, sim) {
  const Y = db.home.yard;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.wild = null; sim.lantern = null; sim.mode = null; sim.eye = db.trip.eye; sim.droppedSack = null; sim.sack.items.length = 0;
  sim.resetPlayer();
  sim.player.pos = Y.start.slice(); sim.player.yaw = Y.startYaw; sim.player.pitch = 0;
  sim.yard = { version: 0, rooms: 0, wander: (dt) => wander(db, sim, dt), news: {}, hearth: 1 };
  refreshCamp(db, camp, sim);
  sim.emit({ type: 'yard', kind: 'arrive' });
}

/** What the player stands next to: { station }, { lot }, { land } that can be cleared, { built } (something small) or { animal }, or null. */
export function nearStation(db, sim) {
  if (!sim.yard) return null;
  const H = db.trip.home, S = H.stable, p = sim.player.pos, reach = db.home.yard.interactRange;
  let best = null, bd = Infinity;
  for (const s of H.stations) {
    const long = s.kind === 'stables', d = long ? Math.hypot(Math.max(0, S.front - p[0]), Math.max(0, S.z[0] - p[2], p[2] - S.z[1])) - 0.6 : d2(flat(s.pos), p) - s.radius;
    if (d <= (long ? S.reach : reach) && d < bd) { best = { station: s }; bd = d; }
  }
  if (best) return best;
  const camp = sim.yard.camp, B = db.buildings, here = [p[0], p[2]], away = (at) => Math.hypot(at[0] - here[0], at[1] - here[1]);
  const nearest = (list, at, within) => list.map((x) => ({ x, d: away(at(x)) })).filter((o) => o.d <= within).sort((q, r) => q.d - r.d)[0]?.x;
  const lot = nearest(allLots(db, camp), (l) => l.at, B.lot + B.reach); if (lot) return { lot };
  const land = nearest(B.lands.filter((l) => !isCleared(camp, l.id)).map((l) => landAt(db, l.id)), (l) => l.door, 2.6); if (land) return { land };
  const small = nearest(sim.yard.built.filter((b) => b.def.free), (b) => b.at, 1.7); if (small) return { built: small };
  const a = pettable(db, sim);
  return a ? { animal: a.yard.animal } : null;
}
export { pettable };
