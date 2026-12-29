// Home between trips: the kinds of creatures the player has unlocked, the stables, the staffs, the
// stores, the hearth. Plain data and pure functions, saved as JSON.
//
//   animals: [{ id, species, form, known, start, best, trips }]   one for each kind, never two. `known` is its
//            library (mountain.js): each field it has, with { from, find } of how it got there or { pure: true }.
//            `form` is the evolution it shows at home (or null), `start` its level when a trip begins.
//            `guest: true` has no stall yet: it lives in the holding pen and can go on one trip (then `spent`).
//   stables: how many stalls were added. One stall, one kind.
//   staffs:  { path: level }. A staff is one of four kinds with two paths (data/builds.json, `kinds`). At level 1 only its first path is
//            there, from level 2 on both, always at the same level. `staff` is the path in the hand, `paths` { kind: path } what was picked
//            for each, `ways` { path: way } what a path of the highest level was given.
//   pack:    the evolutions for the next trips, 'kind/1320', up to three of the same
//   learn:   { rolls: how many finds were shown so far, which decides the next result, fresh: came something home since the last look }
//   party:   the ids that come along, as many as the staff can lead
//   wild:    { seed, gates: keys of old gates that were woken, from: the one trips start at, or null for the first,
//            land: which version of the land it is from, seen: keys of the squares on the map, pins: what the player put on it, [{ kind, at: [x, z] }] }
//   lands, buildings: what was cleared and built around the yard (homeland.js)

import { startTrip } from './trip.js';
import { createWorld, mix } from './world.js';
import * as M from './mountain.js';
import { createRng } from '../rng.js';
import * as H from './homeland.js';
import { baseOf, kindOf, leadsAt, wayOf } from './abilities.js';
import { PARTS, brewOf, countOf, hintOf, staffKey } from './brews.js';
import { boonOf, bringHome, leadOf, leadsFor, takes } from './treasures.js';

export const CAMP_VERSION = 1;

/** `seed` is the wild's: the land stays the same for a save (world.js). */
export function createCamp(db, seed = 1) {
  const S = db.trip.start, camp = { version: CAMP_VERSION, animals: [], party: [], staff: S.staff, staffs: { ...S.staffs }, paths: {}, ways: {}, sack: 0, stables: 0, stores: { ...S.stores }, packed: {}, hearth: 1, trips: 0, falls: 0, nextId: 1, seen: [], lands: [], buildings: [], pack: [], learn: { rolls: 0, fresh: false }, treasures: [], along: [], lead: null, recipes: [...(db.recipes?.start || [])], wild: { seed, gates: [], starts: [], from: null, land: db.lands?.version, seen: [], pins: [] } };
  for (const species of S.friends) unlock(db, camp, species);
  camp.party = [camp.animals[0].id];
  return camp;
}
/** A kind the player has now. Without a free stall it goes to the holding pen. Returns null if it was known already. */
export function unlock(db, camp, species) {
  if (camp.animals.some((a) => a.species === species)) return null;
  const a = { id: camp.nextId++, species, form: null, known: {}, start: 1, best: 1, trips: 0 };
  if (residents(camp).length >= rooms(db, camp)) a.guest = true;
  camp.animals.push(a); note(camp, species);
  return a;
}
function note(camp, id) { if (!camp.seen.includes(id)) camp.seen.push(id); }
export const animalOf = (camp, id) => camp.animals.find((a) => a.id === id) || null;
/** Can it go on a trip? One in the holding pen can go once. */
export const canGo = (a) => !!a && !(a.guest && a.spent);

// ---- Paying ---------------------------------------------------------------------------------------
export const has = (camp, needs) => !!needs && Object.entries(needs).every(([id, n]) => (camp.stores[id] || 0) >= n);
function pay(camp, needs) { if (!has(camp, needs)) return false; for (const [id, n] of Object.entries(needs)) { camp.stores[id] -= n; if (!camp.stores[id]) delete camp.stores[id]; } return true; }
export function store(camp, id, n) { if (n > 0) camp.stores[id] = (camp.stores[id] || 0) + n; }

// ---- Land and buildings (homeland.js) ----------------------------------------------------------------
export const clearLand = (db, camp, id) => H.clearLand(db, camp, id, pay);
export const whyNotBuild = (db, camp, kind) => H.whyNotBuild(db, camp, kind, has);
/** `where` is { lot } or, for something small, { at, turn }. Returns what was built, or null. */
export const build = (db, camp, kind, where, solids = []) => H.build(db, camp, kind, where, { has, pay, solids });

// ---- The staff, and who it can lead -----------------------------------------------------------------
export const staffLevel = (camp, staff = camp.staff) => camp.staffs[staff] || 0;
/** How many friends come along with a staff. */
export const leads = (db, camp, staff = camp.staff) => leadsAt(db, staff, staffLevel(camp, staff));
/** What it takes to make a staff better, or null if it is as good as it gets. */
export const strengthenCost = (db, camp, staff) => { const now = staffLevel(camp, staff); const all = db.builds.staff[staff].costs, c = now && all[now - 1]; return !c ? null : now === all.length ? { ...c, [db.recipes.staffs[kindOf(db, staff).id]]: 1 } : c; };
/** The last step of a staff has a page of its own. Is it still missing? */
export const pageMissing = (db, camp, staff) => staffLevel(camp, staff) === db.builds.staff[staff].costs.length && !camp.recipes.includes(staffKey(kindOf(db, staff).id));
/** The way a staff goes at its highest level. It can be changed at the workbench, for nothing. */
export const staffWay = (db, camp, staff = camp.staff) => wayOf(db, staff, staffLevel(camp, staff), camp.ways?.[staff])?.id || null;
export function chooseWay(db, camp, staff, way) { if (!staffWay(db, camp, staff) || !db.builds.staff[staff].ways.some((w) => w.id === way)) return false; camp.ways = { ...camp.ways, [staff]: way }; return true; }
/** One step better: the whole staff, so both of its paths. */
export function strengthen(db, camp, staff) { if (pageMissing(db, camp, staff) || !pay(camp, strengthenCost(db, camp, staff))) return false; const to = staffLevel(camp, staff) + 1; for (const w of kindOf(db, staff).paths) camp.staffs[w.id] = to; return true; }
/** Make a new staff: it starts as its first path. */
export function makeStaff(db, camp, staff) { const K = kindOf(db, staff); if (K.paths.some((w) => camp.staffs[w.id]) || !pay(camp, K.needs)) return false; camp.staffs[K.paths[0].id] = 1; return true; }
/** The path a kind of staff goes right now. */
export function pathOf(db, camp, kind) { const l = db.builds.kind[kind].paths.map((w) => w.id), id = l.includes(camp.staff) ? camp.staff : camp.paths?.[kind]; return l.includes(id) && camp.staffs[id] ? id : l.find((x) => camp.staffs[x]) || l[0]; }
/** Go the other path, from level 2 on. It can be changed at the workbench, for nothing. */
export function choosePath(db, camp, staff) { const K = kindOf(db, staff), held = K.paths.some((w) => w.id === camp.staff); if (!camp.staffs[staff]) return false; camp.paths = { ...camp.paths, [K.id]: staff }; return held ? takeStaff(db, camp, staff) : true; }
export function takeStaff(db, camp, staff) { if (!camp.staffs[staff]) return false; camp.staff = staff; camp.party = camp.party.slice(0, leads(db, camp)); return true; }

/** Bring one along, or leave it home. With every place taken, the newest makes room. Returns 'in' or 'out'. */
export function togglePlace(db, camp, id) {
  const i = camp.party.indexOf(id);
  if (i >= 0) { if (camp.party.length < 2) return 'last'; camp.party.splice(i, 1); return 'out'; }
  if (!canGo(animalOf(camp, id))) return null;
  while (camp.party.length >= leads(db, camp)) camp.party.pop();
  camp.party.push(id);
  return 'in';
}

// ---- The sack ---------------------------------------------------------------------------------------
export const sackSlots = (db, camp) => db.trip.sack.slots + db.trip.sack.more * camp.sack + boonOf(db, camp.along).slots;
export const sackCost = (db, camp) => db.trip.sack.upgrades[camp.sack] || null;
export function widenSack(db, camp) { if (!pay(camp, sackCost(db, camp))) return false; camp.sack += 1; return true; }
/** Put one more of a thing in the sack for the next trip, or take one out. */
export function pack(db, camp, id, by) {
  const now = camp.packed[id] || 0, next = now + by;
  if (!db.trip.throwOf[id] || next < 0 || next > (camp.stores[id] || 0)) return false;
  if (by > 0 && places(db, { ...camp.packed, [id]: next }) > sackSlots(db, camp)) return false;
  if (next) camp.packed[id] = next; else delete camp.packed[id];
  return true;
}
export const places = (db, things) => Object.values(things).reduce((n, k) => n + Math.ceil(k / db.trip.sack.stack), 0);

// ---- The stables: a stall for each kind ----------------------------------------------------------------
export const rooms = (db, camp) => db.trip.stables.rooms + camp.stables;
export const roomCost = (db, camp) => db.trip.stables.upgrades[camp.stables] || null;
export const residents = (camp) => camp.animals.filter((a) => !a.guest);
export const guests = (camp) => camp.animals.filter((a) => a.guest);
/** One more stall. `id` says who in the holding pen gets it, otherwise whoever came first. */
export function buildStall(db, camp, id = null) {
  if (!pay(camp, roomCost(db, camp))) return false;
  camp.stables += 1;
  const a = guests(camp).find((x) => x.id === id) || guests(camp)[0]; if (a) { delete a.guest; delete a.spent; }
  return true;
}

// ---- Training: the level a creature starts a trip with -------------------------------------------------
/** What the next starting level costs: heartstones, and what this kind likes to eat. Null at the top. */
export function trainCost(db, camp, id) { const a = animalOf(camp, id), c = a && db.trip.training[a.start - 1]; return c ? { heartstone: c.heartstone, [db.trip.friend[a.species].treat]: c.treat } : null; }
export function train(db, camp, id) { const a = animalOf(camp, id); if (!a || a.guest || !pay(camp, trainCost(db, camp, id))) return false; a.start += 1; a.best = Math.max(a.best, a.start); return true; }

// ---- Evolving: what a creature learned stands in its library ----------------------------------------------
/** The evolution a creature shows at home. While evolution waits (`evolution` in data/trip.json) everybody is plain, and nothing is forgotten. */
export const formOf = (db, a) => (db.trip.evolution ? a.form : null);
export const formsOf = (db, species) => db.trip.forms.filter((f) => f.of === species);
/** Does it know a field? The creature as it was found is always there. */
export const knows = (db, a, key) => !!a.known[key] || M.isBase(db, a.species, key);
/** Every field it knows, the plain one first, then floor by floor. */
export const library = (db, a) => !M.kindOf(db, a.species) ? [] : [M.kindOf(db, a.species).pures[0], ...Object.keys(a.known).sort((x, y) => M.floorOf(db, a.species, x) - M.floorOf(db, a.species, y) || (a.known[y].pure ? 1 : 0) - (a.known[x].pure ? 1 : 0) || (x < y ? 1 : -1))];
export const pureOf = (db, formId) => M.idOf(db, db.trip.form[formId].of, formId).split('/')[1];
/** Why a creature cannot learn a pure form yet: 'guest', 'level', 'needs', 'done' (it knows it), or null. */
export function whyNotEvolve(db, camp, id, formId) {
  const a = animalOf(camp, id), f = db.trip.form[formId];
  if (!a || !f || f.of !== a.species) return 'no';
  if (a.guest) return 'guest';
  if (a.known[pureOf(db, formId)]) return 'done';
  if (a.best < f.level) return 'level';
  return has(camp, f.needs) ? null : 'needs';
}
export function evolveTo(db, camp, id, formId) {
  if (whyNotEvolve(db, camp, id, formId)) return false;
  pay(camp, db.trip.form[formId].needs); animalOf(camp, id).known[pureOf(db, formId)] = { pure: true };
  return true;
}
/** What showing a find costs from a field: one of it, or as many heartstones as the next floor asks for. Null if that leads nowhere. */
export function showCost(db, a, key, find) {
  if (find !== db.mountain.lift) return { [find]: 1 };
  const up = M.climbFrom(db, a.species, key); return up && { [find]: up.stones };
}
export const canLearn = (db, camp, id, key, find) => { const a = animalOf(camp, id); return !!a && !a.guest && knows(db, a, key) && M.canShow(db, find) && has(camp, showCost(db, a, key, find)); };
/** Show a creature something. It gets a few tries: a list of { key, isNew }, or null where nothing came of it. What it learned is kept at once. */
export function showIt(db, camp, id, key, find) {
  if (!canLearn(db, camp, id, key, find)) return null;
  const a = animalOf(camp, id), rng = createRng(mix(camp.wild.seed, camp.learn.rolls, 911)); pay(camp, showCost(db, a, key, find)); camp.learn.rolls += 1;
  return Array.from({ length: db.mountain.tries }, () => {
    const to = M.attempt(db, a.species, key, find, rng); if (!to) return null;
    const isNew = !knows(db, a, to), pure = M.pureAt(db, a.species, to) > 0; if (isNew) a.known[to] = pure ? { pure: true, from: key, find } : { from: key, find };
    return { key: to, isNew };
  });
}
/** Let an evolution go. The pures stay. */
export function letGo(db, camp, id, key) {
  const a = animalOf(camp, id); if (!a?.known[key] || a.known[key].pure) return false;
  delete a.known[key]; const name = `${a.species}/${key}`; camp.pack = camp.pack.filter((x) => x !== name); if (a.form === name) a.form = null;
  return true;
}
/** How it got there, as steps: [{ key, find }], from a pure on. A step that was let go is where it begins. */
export function recipe(db, a, key) {
  const out = [], been = new Set(); let at = key;
  while (a.known[at] && !a.known[at].pure && !been.has(at)) { been.add(at); out.unshift({ key: at, find: a.known[at].find }); at = a.known[at].from; }
  return { from: at, steps: out };
}
/** Show an evolution at home, or be plain again (null). Free. On a trip everyone starts plain. */
export function wear(db, camp, id, key = null) { const a = animalOf(camp, id); if (!a || (key && !knows(db, a, key))) return false; a.form = key && !M.isBase(db, a.species, key) ? `${a.species}/${key}` : null; return true; }

// ---- The pack: evolutions for the next trips ----------------------------------------------------------------
export const packed = (camp, name) => camp.pack.filter((x) => x === name).length;
/** Why an evolution cannot be packed: 'plain' (those fill the pack by themselves), 'same', 'full', 'no', or null. */
export function whyNotPack(db, camp, id, key) {
  const a = animalOf(camp, id), P = db.mountain.pack; if (!a || !knows(db, a, key)) return 'no';
  if (M.isBase(db, a.species, key)) return 'plain';
  return packed(camp, `${a.species}/${key}`) >= P.same ? 'same' : camp.pack.length >= P.cards ? 'full' : null;
}
export function packEvolution(db, camp, id, key) { if (whyNotPack(db, camp, id, key)) return false; camp.pack.push(`${animalOf(camp, id).species}/${key}`); return true; }
export function unpack(camp, name) { const i = camp.pack.lastIndexOf(name); if (i < 0) return false; camp.pack.splice(i, 1); return true; }

// ---- The hearth ----------------------------------------------------------------------------------------
export const hearthNext = (db, camp) => db.trip.hearth.find((l) => l.level === camp.hearth + 1) || null;
export function feedHearth(db, camp) { const next = hearthNext(db, camp); if (!next || !pay(camp, next.needs)) return null; camp.hearth = next.level; return next; }

/** Did something come home that was not shown to anybody yet? */
export const canShowNow = (db, camp) => !!db.trip.evolution && camp.learn.fresh && Object.keys(camp.stores).some((id) => M.canShow(db, id));

/** Which places at home have something the player can do right now. Shown there, so nothing is missed. */
export function ideas(db, camp) {
  const T = db.trip, out = { bench: [], stones: [], hearth: [], stables: [], land: [], gate: [] };
  for (const K of db.builds.kinds) { const id = pathOf(db, camp, K.id); if (!camp.staffs[id] ? has(camp, K.needs) : !pageMissing(db, camp, id) && has(camp, strengthenCost(db, camp, id))) out.bench.push(id); }
  if (has(camp, sackCost(db, camp))) out.bench.push('sack');
  if (has(camp, roomCost(db, camp))) out.stables.push('room');
  for (const a of camp.animals) if (!a.guest && has(camp, trainCost(db, camp, a.id))) out.stables.push(a.id);
  const fresh = canShowNow(db, camp);
  if (T.evolution) for (const a of residents(camp)) if (!M.kindOf(db, a.species)) continue; else if (fresh || formsOf(db, a.species).some((f) => !whyNotEvolve(db, camp, a.id, f.id))) out.stones.push(a.id);
  if (has(camp, hearthNext(db, camp)?.needs)) out.hearth.push('hearth');
  for (const g of startGates(db, camp)) if (!g.built && has(camp, g.needs)) out.gate.push(g.key);
  if (has(camp, H.clearCost(db, camp))) out.land.push('clear');
  if (H.allLots(db, camp).some((l) => !l.building)) for (const b of db.buildings.buildings) if (!b.free && !whyNotBuild(db, camp, b.id)) out.land.push(b.id);
  return out;
}

// ---- Treasures, and what to set out for (treasures.js) ----------------------------------------------------------
const lands = new WeakMap();
/** The land of this save, for whoever wants to know about it at home. It is kept, so asking again costs nothing. */
export function landOf(db, camp) { const q = lands.get(db); if (q?.seed === camp.wild.seed) return q; const w = createWorld(db, camp.wild.seed); lands.set(db, w); return w; }
export const leadList = (db, camp) => leadsFor(db, camp, landOf(db, camp));
export const leadNow = (db, camp) => leadOf(db, camp, landOf(db, camp));
export function chooseLead(db, camp, id) { if (!leadList(db, camp).some((l) => l.id === id)) return false; camp.lead = id; return true; }
/** Take a treasure along, or leave it home. With every place taken, the first one makes room. What no longer fits in the sack is unpacked. */
export function toggleTreasure(db, camp, id) {
  if (!camp.treasures.includes(id)) return null; const i = camp.along.indexOf(id);
  if (i >= 0) camp.along.splice(i, 1); else { while (camp.along.length >= takes(db, camp)) camp.along.shift(); camp.along.push(id); }
  for (const k of Object.keys(camp.packed).reverse()) while (camp.packed[k] && places(db, camp.packed) > sackSlots(db, camp)) pack(db, camp, k, -1);
  return i >= 0 ? 'out' : 'in';
}

// ---- Recipes, and the research station (brews.js) ----------------------------------------------------------------
function learnRecipe(camp, id) { if (camp.recipes.includes(id)) return false; camp.recipes.push(id); return true; }
export const hasStation = (camp) => camp.buildings.some((b) => b.kind === 'research');
/** Mix something from the stores that is known. */
export function brew(db, camp, id) { const b = db.recipes.brew[id]; if (!b || !camp.recipes.includes(id) || !pay(camp, b.needs)) return false; store(camp, id, 1); return true; }
/** Try three finds together. They are used up, whatever comes of it: { id, isNew } of what it made, or { close: how many of them belong together }. Null if the stores do not have them. */
export function tryOut(db, camp, ids) {
  if (ids.length !== 3 || ids.some((id) => !PARTS.includes(id)) || !pay(camp, countOf(ids))) return null;
  const b = brewOf(db, ids); if (!b) return { close: hintOf(db, camp.recipes, ids) };
  store(camp, b.id, 1); return { id: b.id, isNew: learnRecipe(camp, b.id) };
}

// ---- Out and home again -----------------------------------------------------------------------------------
/** `shared`: what this trip is when several go together: { link, seed, from, gates, away }. In somebody else's land (`away`) the own map and gates stay at home. */
export function beginTrip(db, camp, sim, { time = 'day', shared = null } = {}) {
  camp.party = camp.party.filter((id) => canGo(animalOf(camp, id))).slice(0, leads(db, camp));
  if (!camp.party.length) camp.party = [camp.animals.find(canGo).id];
  const things = {};
  for (const [id, n] of Object.entries(camp.packed)) { const k = Math.min(n, camp.stores[id] || 0); if (k > 0) { things[id] = k; pay(camp, { [id]: k }); } }
  camp.packed = {};
  return startTrip(sim, { treasures: camp.along.slice(0, takes(db, camp)), found: camp.treasures, recipes: [...camp.recipes], lead: leadOf(db, camp, landOf(db, camp)), seed: camp.wild.seed, gates: camp.wild.gates, starts: camp.wild.starts, from: camp.wild.from, seen: camp.wild.seen, pins: camp.wild.pins, time, party: camp.party.map((id) => ({ ...animalOf(camp, id), form: null, love: H.loveFor(db, camp, animalOf(camp, id).species) })), staff: camp.staff, level: staffLevel(camp), way: staffWay(db, camp), slots: sackSlots(db, camp), things, hearth: camp.hearth, known: camp.animals.map((a) => a.species), pack: !db.trip.evolution ? [] : camp.pack.filter((x) => camp.party.some((id) => x.startsWith(`${animalOf(camp, id).species}/`))), first: !camp.trips, marks: H.marksFor(db, camp), rest: H.restFor(db, camp), ...(shared && { link: shared.link, away: shared.away, seed: shared.seed, from: shared.from, ...(shared.away && { gates: shared.gates, starts: shared.from ? [shared.from] : [], seen: [], pins: [], lead: null, marks: 0, first: false }) }) });
}
/** What the shared world is made from: the land of whoever invites, without anybody in it. */
export const sharedKit = (db, camp, time) => ({ seed: camp.wild.seed, gates: [...camp.wild.gates], starts: [...camp.wild.starts], from: camp.wild.from || null, time, hearth: camp.hearth, known: camp.animals.map((a) => a.species) });

/** A trip to the training ground (training.js): any staff at any level, nothing of it is kept. `set` is what trainingSet() gives, `land` a world made before, to save time. */
export function beginTraining(db, camp, sim, set, land = null) {
  const start = db.combat.training.friend, a = set.friend && (animalOf(camp, camp.party[0]) || camp.animals[0]);
  return startTrip(sim, { arena: set, land, seed: camp.wild.seed, time: set.time, party: a ? [{ ...a, form: null, start, love: {} }] : [], staff: set.staff, level: set.level, way: set.way, spells: set.spells, slots: db.trip.sack.slots, things: {}, hearth: 1, known: db.trip.friends.map((f) => f.id), pack: [], gates: [], starts: [], seen: [], pins: [], treasures: [], found: [], recipes: [] });
}

/** What a trip changes at home. Home safe, the sack goes into the stores and new kinds are unlocked. After a fall it is gone. */
export function endTrip(db, camp, sim) {
  const mode = sim.mode, r = mode.result, safe = r.outcome === 'home', summary = { ...r, newcomers: [], news: [] };
  camp.trips += 1; if (!safe) camp.falls += 1;
  for (const { id } of mode.kit.party) {
    const a = animalOf(camp, id), got = r.levels.find((l) => l.animal === id)?.best || 1; if (!a) continue;
    a.trips += 1; if (a.guest) a.spent = true; // its one trip from the holding pen
    if (got > a.best) { const before = a.best; a.best = got; if (db.trip.evolution && formsOf(db, a.species).some((f) => f.level > before && f.level <= got)) summary.news.push(a.id); }
  }
  camp.party = camp.party.filter((id) => canGo(animalOf(camp, id))); if (!camp.party.length) camp.party = [camp.animals.find(canGo).id];
  if (!mode.kit.away) for (const key of r.woke || []) if (!camp.wild.gates.includes(key)) camp.wild.gates.push(key);
  for (const id of r.beaten || []) camp.wild.beaten = { ...camp.wild.beaten, [id]: (camp.wild.beaten?.[id] || 0) + 1 };
  if (mode.map && !mode.kit.away) { camp.wild.seen = [...mode.map.seen]; camp.wild.pins = mode.map.pins; } // what was seen stays known, after a fall too
  summary.pages = (r.pages || []).filter((id) => learnRecipe(camp, id)); // a page stays known, after a fall too
  const own = bringHome(db, camp, r, safe, store); summary.treasures = own.treasures; summary.lead = own.lead;
  const bag = safe ? r.bag : r.kept; if (bag) { // after a fall it is only what the tin safe kept
    for (const [id, n] of Object.entries(bag.things)) { store(camp, id, n); if (M.canShow(db, id)) camp.learn.fresh = true; }
    for (const species of bag.creatures) { // one of a kind that is known already goes its own way, and leaves something
      const a = unlock(db, camp, species); summary.newcomers.push({ species, first: !!a, guest: !!a?.guest });
      if (!a) for (const [id, n] of Object.entries(db.trip.thanks)) store(camp, id, n);
    }
  }
  summary.grown = H.harvest(db, camp);
  leaveTrip(sim);
  return summary;
}
/**
 * The first gate and every old one that was woken, the closest first: { key, metres from the first one, way: which side of it,
 * built: can a trip start there, needs: what building that costs, tier }. The first has no key. Farther out it costs more.
 */
export function startGates(db, camp) {
  const S = db.lands.cell, g = db.world.gate, ways = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
  return [{ key: null, metres: 0, way: null, built: true, needs: null, tier: null }, ...camp.wild.gates.map((key) => { const [i, j] = key.split(',').map(Number), x = (i + 0.5) * S - g[0], z = (j + 0.5) * S - g[2], tier = landOf(db, camp).tierAt((i + 0.5) * S, (j + 0.5) * S); return { key, built: camp.wild.starts.includes(key), needs: tier.start, tier, metres: Math.hypot(x, z), way: ways[(Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8] }; }).sort((a, b) => a.metres - b.metres)];
}
/** Build a start at an old gate that is awake. The next trip begins there. */
export function buildStart(db, camp, key) { const g = startGates(db, camp).find((x) => x.key === key); if (!g || g.built || !pay(camp, g.needs)) return false; camp.wild.starts.push(key); return startAt(camp, key); }
/** Start the next trips at an old gate that has a start, or at the first one (null). */
export function startAt(camp, key = null) { if (key && !camp.wild.starts.includes(key)) return false; camp.wild.from = key; return true; }
/** Leave without an ending (going home from the menu counts as walking out with nothing). */
export function leaveTrip(sim) {
  sim.mode = null; sim.eye = null; sim.wild = null; sim.lantern = null; sim.droppedSack = null;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.resetPlayer();
}

// ---- Saving ------------------------------------------------------------------------------------------------
export const saveCamp = (camp, journal) => JSON.stringify({ version: CAMP_VERSION, camp, journal });
export function loadCamp(text, db = null) {
  try { const d = JSON.parse(text); if (!(d && d.version === CAMP_VERSION && d.camp?.animals?.length && d.journal)) return null; if (db) oneOfEach(db, d.camp); H.mendHomeland(db, d.camp); d.camp.wild ??= { seed: mix(d.camp.trips, d.camp.nextId, d.camp.falls), gates: [], from: null, land: db?.lands.version }; d.camp.wild.starts ??= [...d.camp.wild.gates]; /* before starts were built, one could begin at every gate that was awake */ d.camp.wild.seen ??= [...d.camp.wild.gates]; d.camp.treasures ??= []; d.camp.along ??= []; d.camp.lead ??= null; d.camp.recipes ??= [...(db?.recipes?.start || [])]; if (db?.builds) d.camp.recipes = [...new Set(d.camp.recipes.map((id) => { const s = id.startsWith('staff/') && db.builds.staff[id.slice(6)]; return s ? staffKey(s.kind) : id; }))]; /* pages were for each of eight staffs once */ if (db?.recipes) d.camp.recipes = d.camp.recipes.filter((id) => db.recipes.brew[id] || db.recipes.staffs[id.split('/')[1]]); if (db?.treasures) for (const k of ['treasures', 'along']) d.camp[k] = d.camp[k].filter((id) => db.treasures.treasure[id]); d.camp.wild.pins ??= d.camp.wild.flag ? [{ kind: 'go', at: d.camp.wild.flag }] : []; delete d.camp.wild.flag; if (db) { toLibrary(db, d.camp); toHills(db, d.camp); toPartners(db, d.camp); } return { camp: d.camp, journal: d.journal }; } catch { return null; }
}
/** Saves from before the land changed: a gate that was woken counts for the closest one of the new land, and training beyond what there is now is paid back. */
function toHills(db, camp) {
  const most = db.trip.training.length + 1, W = camp.wild;
  for (const a of camp.animals) if (a.start > most) { store(camp, 'heartstone', 3 * (a.start - most)); a.start = most; }
  if (W.land === db.lands.version) return;
  const w = createWorld(db, W.seed); const S = db.lands.cell, moved = (k) => { const [i, j] = k.split(',').map(Number), q = w.nearestGate((i + 0.5) * S, (j + 0.5) * S, (g) => g.key); return q.gate && q.d < 420 ? q.gate.key : null; }; W.gates = [...new Set(W.gates.map(moved).filter(Boolean))]; W.starts = [...new Set(W.starts.map(moved).filter(Boolean))]; W.from = W.from && moved(W.from); if (!W.starts.includes(W.from)) W.from = null; W.seen = [...new Set([...(W.seen || []), ...W.gates])]; W.pins = []; W.land = db.lands.version;
}
/** Saves from before one creature and one staff: how many a staff led is its level now, and only as many come along as it leads. What was discovered and packed stays, for later. */
function toPartners(db, camp) {
  camp.ways ??= {}; camp.paths ??= {}; for (const id in camp.staffs) if (db.builds.staff[id]) camp.staffs[id] = Math.min(camp.staffs[id], db.builds.staff[id].costs.length + 1);
  toKinds(db, camp); camp.party = camp.party.slice(0, leads(db, camp));
}
/** Saves from when there were eight staffs: two of a kind are one now, at the better of both levels. Whoever had made the second one has both paths. */
function toKinds(db, camp) {
  for (const K of db.builds.kinds) {
    const [a, b] = K.paths.map((w) => camp.staffs[w.id] || 0), to = Math.max(a, b ? Math.max(2, b) : 0);
    if (to) for (const [i, w] of K.paths.entries()) if (!i || to > 1) camp.staffs[w.id] = to;
  }
  if (!camp.staffs[camp.staff]) camp.staff = Object.keys(camp.staffs).find((id) => camp.staffs[id]) || db.trip.start.staff;
}
/** Saves from before the mountain: forms that were bought are pures in the library, and those that were worn come along in the pack. */
function toLibrary(db, camp) {
  camp.learn ??= { rolls: 0, fresh: Object.keys(camp.stores).some((id) => M.canShow(db, id)) };
  for (const a of camp.animals) if (!a.known) { a.known = Object.fromEntries((a.forms || []).filter((f) => db.trip.form[f]).map((f) => [pureOf(db, f), { pure: true }])); delete a.forms; a.form = M.idOf(db, a.species, a.form); }
  const first = camp.party.map((id) => animalOf(camp, id)?.form).filter(Boolean);
  camp.pack ??= first.flatMap((name) => Array(db.mountain.pack.same).fill(name)).slice(0, db.mountain.pack.cards);
  camp.seen = camp.seen.filter((id) => db.species[id]);
}
/** Saves from when home held a stock of creatures: one of each kind stays, with every form any of them had. The others are paid for. */
function oneOfEach(db, camp) {
  if (camp.animals.every((a) => a.forms || a.known)) return;
  const kept = [];
  for (const a of camp.animals) {
    const one = kept.find((k) => k.species === a.species), k = one || { id: a.id, species: a.species, form: null, forms: [], start: 1, best: 1, trips: 0 };
    if (one) for (const [id, n] of Object.entries(db.trip.thanks)) store(camp, id, n); else kept.push(k);
    if (a.form && !k.forms.includes(a.form)) k.forms.push(a.form);
    k.form ||= a.form || null; k.best = Math.max(k.best, a.best || 1); k.trips += a.trips || 0;
    if (one && camp.party.includes(a.id)) camp.party = [...new Set(camp.party.map((id) => (id === a.id ? k.id : id)))];
  }
  camp.animals = kept; camp.stables = Math.min(db.trip.stables.upgrades.length, Math.max((camp.stables || 0) * 2, kept.length - db.trip.stables.rooms, 0));
}
/** A first camp for someone who played the older game: each kind they had, with a stall for it. */
export function campFromOldHome(db, home) {
  const camp = createCamp(db), kinds = new Set([...Object.keys(home.storage?.creatures || {}), ...(home.loadout || []), ...(home.plots || []).map((p) => p.variantId)].map((id) => id && (home.variants?.[id]?.speciesId || id)));
  for (const species of kinds) if (species && db.trip.friend[species] && !camp.animals.some((a) => a.species === species)) { camp.stables = Math.max(camp.stables, camp.animals.length + 1 - db.trip.stables.rooms); unlock(db, camp, species); }
  return camp;
}
