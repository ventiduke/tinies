// Home between trips: the kinds of creatures the player has unlocked, the stables, the staffs, the
// stores, the hearth. Plain data and pure functions, saved as JSON.
//
//   animals: [{ id, species, form, forms, start, best, trips }]   one for each kind, never two. `forms` are
//            the evolutions it can take, `form` the one it wears (or null), `start` its level when a trip begins.
//            `guest: true` has no stall yet: it lives in the holding pen and can go on one trip (then `spent`).
//   stables: how many stalls were added. One stall, one kind.
//   party:   the ids that come along, as many as the staff can lead
//   wild:    { seed, gates: keys of old gates that were woken, from: the one trips start at, or null for the first,
//            seen: keys of the squares on the map, flag: where the player put one, [x, z] or null }
//   lands, buildings: what was cleared and built around the yard (homeland.js)

import { startTrip } from './trip.js';
import { mix } from './world.js';
import * as H from './homeland.js';

export const CAMP_VERSION = 1;

/** `seed` is the wild's: the land stays the same for a save (world.js). */
export function createCamp(db, seed = 1) {
  const S = db.trip.start, camp = { version: CAMP_VERSION, animals: [], party: [], staff: S.staff, staffs: { ...S.staffs }, sack: 0, stables: 0, stores: { ...S.stores }, packed: {}, hearth: 1, trips: 0, falls: 0, nextId: 1, seen: [], lands: [], buildings: [], wild: { seed, gates: [], from: null, seen: [], flag: null } };
  for (const species of S.friends) unlock(db, camp, species);
  camp.party = [camp.animals[0].id];
  return camp;
}
/** A kind the player has now. Without a free stall it goes to the holding pen. Returns null if it was known already. */
export function unlock(db, camp, species) {
  if (camp.animals.some((a) => a.species === species)) return null;
  const a = { id: camp.nextId++, species, form: null, forms: [], start: 1, best: 1, trips: 0 };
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
export const power = (camp, staff = camp.staff) => camp.staffs[staff] || 0;
/** What it takes to make a staff stronger, or null if it is as strong as it gets. */
export const strengthenCost = (db, camp, staff) => { const now = power(camp, staff); return now && now < db.trip.staffOf[staff].most ? db.trip.power[now + 1] : null; };
export function strengthen(db, camp, staff) { if (!pay(camp, strengthenCost(db, camp, staff))) return false; camp.staffs[staff] += 1; return true; }
export function makeStaff(db, camp, staff) { const s = db.trip.staffOf[staff]; if (camp.staffs[staff] || !pay(camp, s.needs)) return false; camp.staffs[staff] = s.power; return true; }
export function takeStaff(camp, staff) { if (!camp.staffs[staff]) return false; camp.staff = staff; camp.party = camp.party.slice(0, power(camp)); return true; }

/** Bring one along, or leave it home. With every place taken, the newest makes room. Returns 'in' or 'out'. */
export function togglePlace(camp, id) {
  const i = camp.party.indexOf(id);
  if (i >= 0) { if (camp.party.length < 2) return 'last'; camp.party.splice(i, 1); return 'out'; }
  if (!canGo(animalOf(camp, id))) return null;
  while (camp.party.length >= power(camp)) camp.party.pop();
  camp.party.push(id);
  return 'in';
}

// ---- The sack ---------------------------------------------------------------------------------------
export const sackSlots = (db, camp) => db.trip.sack.slots + db.trip.sack.more * camp.sack;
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

// ---- Evolving ----------------------------------------------------------------------------------------
export const formsOf = (db, species) => db.trip.forms.filter((f) => f.of === species);
/** Why a creature cannot learn a form yet: 'guest', 'level', 'needs', 'done' (it knows it), or null. */
export function whyNotEvolve(db, camp, id, formId) {
  const a = animalOf(camp, id), f = db.trip.form[formId];
  if (!a || !f || f.of !== a.species) return 'no';
  if (a.guest) return 'guest';
  if (a.forms.includes(formId)) return 'done';
  if (a.best < f.level) return 'level';
  return has(camp, f.needs) ? null : 'needs';
}
export function evolveTo(db, camp, id, formId) {
  if (whyNotEvolve(db, camp, id, formId)) return false;
  pay(camp, db.trip.form[formId].needs);
  const a = animalOf(camp, id); a.forms.push(formId); a.form = formId; note(camp, formId);
  return true;
}
/** Change into a form it knows, or back (null). Free, any time at home. */
export function wear(camp, id, formId = null) { const a = animalOf(camp, id); if (!a || (formId && !a.forms.includes(formId))) return false; a.form = formId; return true; }

// ---- The hearth ----------------------------------------------------------------------------------------
export const hearthNext = (db, camp) => db.trip.hearth.find((l) => l.level === camp.hearth + 1) || null;
export function feedHearth(db, camp) { const next = hearthNext(db, camp); if (!next || !pay(camp, next.needs)) return null; camp.hearth = next.level; return next; }

/** Which places at home have something the player can do right now. Shown there, so nothing is missed. */
export function ideas(db, camp) {
  const T = db.trip, out = { bench: [], stones: [], hearth: [], stables: [], land: [] };
  for (const s of T.staffs) if (!camp.staffs[s.id] ? has(camp, s.needs) : has(camp, strengthenCost(db, camp, s.id))) out.bench.push(s.id);
  if (has(camp, sackCost(db, camp))) out.bench.push('sack');
  if (has(camp, roomCost(db, camp))) out.stables.push('room');
  for (const a of camp.animals) if (!a.guest && has(camp, trainCost(db, camp, a.id))) out.stables.push(a.id);
  for (const a of camp.animals) if (formsOf(db, a.species).some((f) => !whyNotEvolve(db, camp, a.id, f.id))) out.stones.push(a.id);
  if (has(camp, hearthNext(db, camp)?.needs)) out.hearth.push('hearth');
  if (has(camp, H.clearCost(db, camp))) out.land.push('clear');
  if (H.allLots(db, camp).some((l) => !l.building)) for (const b of db.buildings.buildings) if (!b.free && !whyNotBuild(db, camp, b.id)) out.land.push(b.id);
  return out;
}

// ---- Out and home again -----------------------------------------------------------------------------------
export function beginTrip(db, camp, sim, { time = 'day' } = {}) {
  camp.party = camp.party.filter((id) => canGo(animalOf(camp, id))).slice(0, power(camp));
  if (!camp.party.length) camp.party = [camp.animals.find(canGo).id];
  const things = {};
  for (const [id, n] of Object.entries(camp.packed)) { const k = Math.min(n, camp.stores[id] || 0); if (k > 0) { things[id] = k; pay(camp, { [id]: k }); } }
  camp.packed = {};
  return startTrip(sim, { seed: camp.wild.seed, gates: camp.wild.gates, from: camp.wild.from, seen: camp.wild.seen, flag: camp.wild.flag, time, party: camp.party.map((id) => ({ ...animalOf(camp, id), love: H.loveFor(db, camp, animalOf(camp, id).species) })), staff: camp.staff, slots: sackSlots(db, camp), things, hearth: camp.hearth, known: camp.animals.map((a) => a.species), first: !camp.trips, marks: H.marksFor(db, camp), rest: H.restFor(db, camp) });
}

/** What a trip changes at home. Home safe, the sack goes into the stores and new kinds are unlocked. After a fall it is gone. */
export function endTrip(db, camp, sim) {
  const mode = sim.mode, r = mode.result, safe = r.outcome === 'home', summary = { ...r, newcomers: [], news: [] };
  camp.trips += 1; if (!safe) camp.falls += 1;
  for (const { id } of mode.kit.party) {
    const a = animalOf(camp, id), got = r.levels.find((l) => l.animal === id)?.best || 1; if (!a) continue;
    a.trips += 1; if (a.guest) a.spent = true; // its one trip from the holding pen
    if (got > a.best) { const before = a.best; a.best = got; if (formsOf(db, a.species).some((f) => f.level > before && f.level <= got)) summary.news.push(a.id); }
  }
  camp.party = camp.party.filter((id) => canGo(animalOf(camp, id))); if (!camp.party.length) camp.party = [camp.animals.find(canGo).id];
  for (const key of r.woke || []) if (!camp.wild.gates.includes(key)) camp.wild.gates.push(key);
  if (mode.map) { camp.wild.seen = [...mode.map.seen]; camp.wild.flag = mode.map.flag; } // what was seen stays known, after a fall too
  if (safe) {
    for (const [id, n] of Object.entries(r.bag.things)) store(camp, id, n);
    for (const species of r.bag.creatures) { // one of a kind that is known already goes its own way, and leaves something
      const a = unlock(db, camp, species); summary.newcomers.push({ species, first: !!a, guest: !!a?.guest });
      if (!a) for (const [id, n] of Object.entries(db.trip.thanks)) store(camp, id, n);
    }
  }
  summary.grown = H.harvest(db, camp);
  leaveTrip(sim);
  return summary;
}
/** The gates a trip can start at, the closest first: { key, metres from the first one, way: which side of it }. The first has no key. */
export function startGates(db, camp) {
  const S = db.lands.cell, g = db.world.gate, ways = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
  return [{ key: null, metres: 0, way: null }, ...camp.wild.gates.map((key) => { const [i, j] = key.split(',').map(Number), x = (i + 0.5) * S - g[0], z = (j + 0.5) * S - g[2]; return { key, metres: Math.hypot(x, z), way: ways[(Math.round(Math.atan2(x, z) / (Math.PI / 4)) + 8) % 8] }; }).sort((a, b) => a.metres - b.metres)];
}
/** Start the next trips at an old gate that is awake, or at the first one (null). */
export function startAt(camp, key = null) { if (key && !camp.wild.gates.includes(key)) return false; camp.wild.from = key; return true; }
/** Leave without an ending (going home from the menu counts as walking out with nothing). */
export function leaveTrip(sim) {
  sim.mode = null; sim.eye = null; sim.wild = null; sim.lantern = null; sim.droppedSack = null;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.resetPlayer();
}

// ---- Saving ------------------------------------------------------------------------------------------------
export const saveCamp = (camp, journal) => JSON.stringify({ version: CAMP_VERSION, camp, journal });
export function loadCamp(text, db = null) {
  try { const d = JSON.parse(text); if (!(d && d.version === CAMP_VERSION && d.camp?.animals?.length && d.journal)) return null; if (db) oneOfEach(db, d.camp); H.mendHomeland(db, d.camp); d.camp.wild ??= { seed: mix(d.camp.trips, d.camp.nextId, d.camp.falls), gates: [], from: null }; d.camp.wild.seen ??= [...d.camp.wild.gates]; d.camp.wild.flag ??= null; return { camp: d.camp, journal: d.journal }; } catch { return null; }
}
/** Saves from when home held a stock of creatures: one of each kind stays, with every form any of them had. The others are paid for. */
function oneOfEach(db, camp) {
  if (camp.animals.every((a) => a.forms)) return;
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
