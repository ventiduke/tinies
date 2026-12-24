// Home as a place to walk around: everyone who lives here roams the yard, whoever comes along next
// waits near the gate, and there are the stations. Fence, ambling and petting are in ../yard.js.

import { pettable } from '../yard.js';
import { friendDef } from './friends.js';
import { formOf, ideas, rooms, build, whyNotBuild } from './camp.js';
import { landAt, isCleared, allLots, standing, builtSolids, fence, ways, whyNotHere, moveBuilding } from './homeland.js';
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
  const id = sim.yard.carry?.id, shown = id == null ? camp : { ...camp, buildings: camp.buildings.filter((b) => b.id !== id) }; // what the player carries does not stand anywhere
  sim.solids = campSolids(db, shown); sim.yard.fence = fence(db, camp); sim.yard.way = ways(db, camp); sim.yard.lands = camp.lands.slice(); sim.yard.built = standing(db, shown); sim.yard.camp = camp;
  sim.yard.unclimbed = sim.solids.filter((s) => !(db.buildings.building[s.what]?.use?.height > 0));
  for (const { yard: y } of sim.agents) if (y?.use && !sim.yard.built.some((b) => b.id === y.use.id && b.at[0] === y.use.at[0] && b.at[1] === y.use.at[1])) { y.use = y.on = null; y.move = 0; } // it was moved, or carried off
  for (const a of sim.agents) if (!a.yard?.on) keepOut(sim.solids, a.pos, a.radius);
  const out = new Map(sim.agents.filter((a) => a.yard).map((a) => [a.yard.animal, a])), list = [];
  for (const animal of camp.animals) {
    let a = out.get(animal.id), at = null;
    if (a && (a.form || null) !== (formOf(db, animal) || null)) { at = a.pos; a = null; }
    const kind = animal.guest ? 'guest' : camp.party.includes(animal.id) ? 'party' : 'home', place = a?.yard.kind === kind ? null : placeOf(db, camp, sim, animal);
    if (!a) {
      const ang = sim.rng.range(0, 6.283), r = Math.sqrt(sim.rng.next()) * place.range;
      a = sim.spawn(animal.species, { faction: 'neutral', pos: at ? at.slice() : [place.at[0] + Math.sin(ang) * r, 0, place.at[1] + Math.cos(ang) * r] });
      if (!at) keepOut(sim.solids, a.pos, a.radius);
      a.form = formOf(db, animal); a.card = { ...a.card, name: friendDef(db, animal.species, a.form).name }; a.yaw = sim.rng.range(-3, 3);
      a.yard = { animal: animal.id, rest: null, follow: 0, hop: at ? 0.45 : 0, target: a.pos.slice(), move: sim.rng.range(8, 30) };
    }
    if (place) Object.assign(a.yard, { kind: place.kind, spot: flat(place.at), range: place.range, use: null });
    a.rt.scale = friendDef(db, animal.species, formOf(db, animal)).scale;
    list.push(a);
  }
  sim.agents = list;
  sim.yard.news = ideas(db, camp); sim.yard.hearth = camp.hearth; sim.yard.rooms = rooms(db, camp); sim.yard.version += 1;
}
/** Now and then one of them goes to see another part of the yard, or something it loves. Called once a step. */
export function wander(db, sim, dt) {
  const list = db.trip.home.roam, V = db.buildings.visit;
  for (const a of sim.agents) {
    const y = a.yard; if (!y || y.kind === 'guest') continue;
    if (y.use) enjoy(sim, a, V, dt);
    if (y.follow > 0 || (y.move -= dt) > 0) continue;
    const loved = sim.yard.built.filter((b) => b.def.use && b !== y.use && (b.def.everyone || b.def.loved?.includes(a.speciesId)) && !(b.def.use.one && sim.agents.some((o) => o !== a && (o.yard?.use?.id === b.id || o.yard?.on?.id === b.id))));
    if (loved.length && sim.rng.next() < V[y.kind]) { const b = loved[Math.floor(sim.rng.next() * loved.length)]; Object.assign(y, { use: b, there: false, spot: flat(b.at), range: b.def.use.range, move: 60 }); continue; }
    const to = y.kind === 'party' ? db.trip.home.gateSpot : list[Math.floor(sim.rng.next() * list.length)]; Object.assign(y, { use: null, spot: flat(to.at), range: to.range, move: sim.rng.range(12, 45) });
  }
}
/** At the thing it loves: it is happy to be there, stays for a while, and some of them play. */
function enjoy(sim, a, V, dt) {
  const y = a.yard, U = y.use.def.use; if (d2(a.pos, flat(y.use.at)) > U.range + 0.5 || y.follow > 0) return;
  if (!y.there) { y.there = true; y.move = sim.rng.range(...V.again); y.play = 0.4; if (!y.use.def.everyone) sim.emit({ type: 'yard', kind: 'loves', id: a.id, pos: [a.pos[0], a.pos[1] + a.radius, a.pos[2]] }); }
  if (U.play && (y.play -= dt) <= 0) { y.hop = 0.45; y.play = sim.rng.range(...V.play); }
}
/** How high the ground is under a creature on something it uses: up a rock, or a little down in a pond. Null anywhere else. */
export function perch(a) {
  const y = a.yard; if (y.use?.def.use.height) y.on = y.use;
  const b = y.on; if (!b) return null;
  const U = b.def.use, d = d2(a.pos, flat(b.at)), flatTop = U.flat || U.out * 0.7; if (d >= U.out) { if (b !== y.use) y.on = null; return null; }
  const k = Math.min(1, (U.out - d) / (U.out - flatTop)); return U.height * k * k * (3 - 2 * k);
}

export function enterCamp(db, camp, sim) {
  const Y = db.home.yard;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.wild = null; sim.lantern = null; sim.mode = null; sim.focus = null; sim.eye = db.trip.eye; sim.droppedSack = null; sim.sack.items.length = 0;
  sim.resetPlayer();
  sim.player.pos = Y.start.slice(); sim.player.yaw = Y.startYaw; sim.player.pitch = 0;
  sim.yard = { version: 0, rooms: 0, wander: (dt) => wander(db, sim, dt), perch, news: {}, hearth: 1 };
  refreshCamp(db, camp, sim);
  sim.emit({ type: 'yard', kind: 'arrive' });
}

// ---- Something small in the player's hands: `sim.yard.carry` is { kind, id: the one being moved or null, at, turn, no }
/** Take a new one of a kind, or pick up the one with `id`. It is paid for when it is put down. */
export function carry(db, sim, kind, id = null) {
  const camp = sim.yard.camp, old = id == null ? null : camp.buildings.find((b) => b.id === id);
  if (!db.buildings.building[kind]?.free || (id == null ? whyNotBuild(db, camp, kind) : !old)) return false;
  sim.yard.carry = { kind, id, at: [0, 0], spin: 0, turn: 0, no: null }; refreshCamp(db, camp, sim); hold(db, sim); return true;
}
/** Keeps it in front of the player, and finds out whether it may stand there (`no`, as in homeland.js). `spin` turns it by steps. */
export function hold(db, sim, spin = 0) {
  const c = sim.yard?.carry, p = sim.player; if (!c) return;
  c.spin += spin * (Math.PI / 8); c.turn = p.yaw + Math.PI + c.spin; c.at = [p.pos[0] + Math.sin(p.yaw) * db.buildings.hold, p.pos[2] + Math.cos(p.yaw) * db.buildings.hold];
  c.no = whyNotHere(db, sim.yard.camp, c.kind, c, { solids: sim.solids, but: c.id });
}
/** Puts it down: 'built', 'moved', or null if it cannot stand there. The hands are empty afterwards. */
export function putDown(db, sim) {
  const c = sim.yard?.carry, camp = sim.yard?.camp; if (!c) return null;
  hold(db, sim); if (c.no) return null;
  const how = c.id == null ? (build(db, camp, c.kind, c, sim.solids) ? 'built' : null) : moveBuilding(db, camp, c.id, c, { solids: sim.solids }) ? 'moved' : null;
  if (!how) return null;
  letGo(db, sim); sim.emit({ type: 'yard', kind: 'built', what: c.kind, pos: [c.at[0], 0, c.at[1]], size: db.buildings.building[c.kind].free }); return how;
}
/** Empty hands again. One that was being moved is back where it stood. */
export function letGo(db, sim) { if (!sim.yard?.carry) return; sim.yard.carry = null; refreshCamp(db, sim.yard.camp, sim); }

/** What the player stands next to: { station }, { lot }, { land } that can be cleared, { built } (something small) or { animal }, or null. */
export function nearStation(db, sim) {
  if (!sim.yard) return null;
  const H = db.trip.home, S = H.stable, p = sim.player.pos, reach = db.home.yard.interactRange;
  let best = null, bd = Infinity;
  for (const s of H.stations) {
    if (s.kind === 'stones' && !db.trip.evolution) continue; // they are asleep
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
