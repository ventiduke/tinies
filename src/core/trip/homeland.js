// The home the player builds: land cleared around the yard, and what stands on it. Each piece of land
// has lots. A building takes a lot, a small one (`free`) stands anywhere. Moving costs nothing.
// Creatures love certain buildings and get a small lasting help from them, with a limit.
// Numbers are in data/buildings.json. Plain data and pure functions, like camp.js, which saves it:
//
//   camp.lands: [land id]   camp.buildings: [{ id, kind, lot }] or [{ id, kind, at: [x, z], turn }] for small ones

import { wayOut } from '../solids.js';

const RAD = Math.PI / 180, EDGE = 0.7, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---- Land -----------------------------------------------------------------------------------------
/** Where a piece of land lies: { id, name, at, radius, out: the direction from the yard, door: where one stands to clear it }. */
export function landAt(db, id) {
  const B = db.buildings, l = B.land_[id], a = l.angle * RAD, out = [Math.cos(a), Math.sin(a)], door = db.home.yard.radius - 1.6;
  return { ...l, out, at: [out[0] * B.land.away, out[1] * B.land.away], radius: B.land.radius, door: [out[0] * door, out[1] * door] };
}
export const isCleared = (camp, id) => camp.lands.includes(id);
/** The price of the next piece. They can be cleared in any order, and each costs more than the one before. */
export const clearCost = (db, camp) => db.buildings.clearing[camp.lands.length] || null;
export function clearLand(db, camp, id, pay) {
  if (!db.buildings.land_[id] || isCleared(camp, id) || !pay(camp, clearCost(db, camp))) return false;
  camp.lands.push(id); return true;
}

// ---- Lots -----------------------------------------------------------------------------------------
/** The lots of a piece of land: { id, land, at, turn, building }. Whatever stands there faces the yard. */
export function lotsOf(db, camp, landId) {
  const { at, out } = landAt(db, landId), side = [-out[1], out[0]];
  return db.buildings.land.lots.map(([o, s], i) => { const id = `${landId}/${i}`, p = [at[0] + out[0] * o + side[0] * s, at[1] + out[1] * o + side[1] * s]; return { id, land: landId, at: p, turn: Math.atan2(at[0] - out[0] * 5 - p[0], at[1] - out[1] * 5 - p[1]), building: camp.buildings.find((b) => b.lot === id) || null }; });
}
export const allLots = (db, camp) => camp.lands.flatMap((id) => lotsOf(db, camp, id));
export const lotOf = (db, camp, id) => allLots(db, camp).find((l) => l.id === id) || null;
/** Everything that stands: { ...building, def, at, turn }. */
export const standing = (db, camp) => camp.buildings.map((b) => { const def = db.buildings.building[b.kind], l = b.lot ? lotOf(db, camp, b.lot) : b; return { ...b, def, at: l.at, turn: l.turn || 0 }; });

// ---- Walking around --------------------------------------------------------------------------------
const rounds = (db, camp) => [{ at: [0, 0], radius: db.home.yard.radius }, ...camp.lands.map((id) => landAt(db, id))];
/** Is a spot inside the fence, `room` metres from it? */
export const insideFence = (db, camp, at, room = EDGE) => rounds(db, camp).some((c) => far(at, c.at) <= c.radius - room + 1e-9);
/** Keeps a body inside the fence, which runs around the yard and all the cleared land. */
export function fence(db, camp) {
  const list = rounds(db, camp);
  return (pos) => {
    let best = null, least = Infinity;
    for (const c of list) { const d = Math.hypot(pos[0] - c.at[0], pos[2] - c.at[1]), over = d - (c.radius - EDGE); if (over <= 0) return; if (over < least) { least = over; best = { c, d }; } }
    const k = (best.c.radius - EDGE) / best.d; pos[0] = best.c.at[0] + (pos[0] - best.c.at[0]) * k; pos[2] = best.c.at[1] + (pos[2] - best.c.at[1]) * k;
  };
}
/** For creatures: where to head for to get from one spot to another. Yard and land only meet at an opening, so the way leads through it. */
export function ways(db, camp) {
  const R = db.home.yard.radius - EDGE, lands = camp.lands.map((id) => { const l = landAt(db, id), d = db.buildings.land.away, r = l.radius - EDGE, a = (d * d + R * R - r * r) / (2 * d); return { ...l, a, gap: [l.out[0] * a, 0, l.out[1] * a] }; });
  const on = (p) => lands.find((l) => p[0] * l.out[0] + p[2] * l.out[1] > l.a && Math.hypot(p[0] - l.at[0], p[2] - l.at[1]) <= l.radius) || null;
  return (pos, to) => { const a = on(pos), b = on(to); if (a === b) return to; const { gap } = a || b; return Math.hypot(pos[0] - gap[0], pos[2] - gap[2]) > 0.6 ? gap : a && b ? b.gap : to; };
}
/** The solid parts of what was built, for solids.js. */
export const builtSolids = (db, camp) => standing(db, camp).flatMap((b) => (b.def.solids || []).map((s) => { const c = Math.cos(b.turn), n = Math.sin(b.turn), [x, z] = s.at; return { ...s, what: b.kind, at: [b.at[0] + x * c + z * n, b.at[1] - x * n + z * c], ...(s.half ? { turn: b.turn + (s.turn || 0) } : {}) }; }));

// ---- Building --------------------------------------------------------------------------------------
export const countOf = (camp, kind) => camp.buildings.filter((b) => b.kind === kind).length;
/**
 * Why something cannot stand somewhere, or null. `where` is { lot } or, for a small one, { at: [x, z], turn }.
 * `solids` is what else is in the way at home, `but` a building that is being moved.
 */
export function whyNotHere(db, camp, kind, where, { solids = [], but = null } = {}) {
  const def = db.buildings.building[kind]; if (!def) return 'no';
  if (!def.free) { const lot = where.lot && lotOf(db, camp, where.lot); return !lot ? 'lot' : lot.building && lot.building.id !== but && but == null ? 'taken' : null; }
  const at = where.at, room = def.free; if (!at || !insideFence(db, camp, at, EDGE + 0.2)) return 'fence';
  if (allLots(db, camp).some((l) => far(l.at, at) < db.buildings.lot + room)) return 'lot'; // lots stay free for buildings
  if (standing(db, camp).some((b) => b.id !== but && b.def.free && far(b.at, at) < b.def.free + room)) return 'taken';
  if (db.trip.home.stations.some((s) => s.radius && far(s.pos, at) < s.radius + room + 0.5)) return 'taken';
  return solids.some((s) => wayOut(s, at[0], at[1]).gap < room) ? 'taken' : null;
}
/** Why it cannot be built at all: 'enough', 'needs', or null. */
export const whyNotBuild = (db, camp, kind, has) => { const def = db.buildings.building[kind]; return !def ? 'no' : countOf(camp, kind) >= def.most ? 'enough' : has(camp, def.needs) ? null : 'needs'; };
export function build(db, camp, kind, where, { has, pay, solids = [] }) {
  if (whyNotBuild(db, camp, kind, has) || whyNotHere(db, camp, kind, where, { solids })) return null;
  pay(camp, db.buildings.building[kind].needs);
  const b = { id: camp.nextId++, kind, ...(where.lot ? { lot: where.lot } : { at: where.at.slice(), turn: where.turn || 0 }) };
  camp.buildings.push(b); return b;
}
/** Free, any time. On a lot that is taken, the two change places. */
export function moveBuilding(db, camp, id, where, { solids = [] } = {}) {
  const b = camp.buildings.find((x) => x.id === id); if (!b || whyNotHere(db, camp, b.kind, where, { solids, but: id })) return false;
  if (where.lot) { const other = camp.buildings.find((x) => x.lot === where.lot && x !== b); if (other) other.lot = b.lot; b.lot = where.lot; } else { b.at = where.at.slice(); b.turn = where.turn || 0; }
  return true;
}

// ---- What it is good for -----------------------------------------------------------------------------
/** What a kind of creature loves here and gets from it: { health, learn, by: [building kinds] }. A second one of the same adds nothing. */
export function loveFor(db, camp, species) {
  const most = db.buildings.love, out = { health: 0, learn: 0, by: [] };
  for (const def of db.buildings.buildings) if (def.loved?.includes(species) && countOf(camp, def.id)) { out.by.push(def.id); for (const [k, n] of Object.entries(def.gives)) out[k] = Math.min(most[k], out[k] + n); }
  return out;
}
/** How many nests the map room marks when a trip begins. */
export const marksFor = (db, camp) => db.buildings.buildings.reduce((n, def) => n + (def.marks && countOf(camp, def.id) ? def.marks : 0), 0);
/** What friends get from a night in the resting place: { damage, seconds }, or null. It wears off during the trip. */
export const restFor = (db, camp) => db.buildings.buildings.find((def) => def.rest && countOf(camp, def.id))?.rest || null;
/** What the fields have grown while the player was away: { id: n }. It goes into the stores. */
export function harvest(db, camp) {
  const got = {};
  for (const { grows: g, id } of db.buildings.buildings) if (g && countOf(camp, id)) { const have = camp.stores[g.id] || 0, n = Math.min(g.each * countOf(camp, id), g.most - have); if (n > 0) { got[g.id] = n; camp.stores[g.id] = have + n; } }
  return got;
}

/** All the land with one of every building and some lamps and flowers, for nothing: for trying things out and for the scripted trips. */
export function haveEverything(db, camp) {
  const lots = (camp.lands = db.buildings.lands.map((l) => l.id)).flatMap((id) => lotsOf(db, camp, id)).filter((l) => !l.building), put = (kind, where) => camp.buildings.push({ id: camp.nextId++, kind, ...where });
  let i = 0; for (const b of db.buildings.buildings) if (!b.free && !countOf(camp, b.id)) put(b.id, { lot: lots[(i++ * 4) % lots.length].id });
  for (const id of camp.lands) { const { at, out } = landAt(db, id), side = [-out[1], out[0]]; for (const [kind, o, s] of [['lamp', -4.6, 2.2], ['flowers', -4.4, -2.4], ['flowers', 6.2, 3.4]]) { const where = { at: [at[0] + out[0] * o + side[0] * s, at[1] + out[1] * o + side[1] * s], turn: Math.atan2(-out[0], -out[1]) }; if (!whyNotHere(db, camp, kind, where) && countOf(camp, kind) < db.buildings.building[kind].most) put(kind, where); } }
}

/** Saves from before there was land, or with something that is no longer in the data. */
export function mendHomeland(db, camp) {
  camp.lands ||= []; camp.buildings ||= []; if (!db) return camp;
  camp.lands = camp.lands.filter((id) => db.buildings.land_[id]);
  camp.buildings = camp.buildings.filter((b) => { const def = db.buildings.building[b.kind]; return def && (def.free ? !!b.at : !!lotOf(db, camp, b.lot)); });
  return camp;
}
