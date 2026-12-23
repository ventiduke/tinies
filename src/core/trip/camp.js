// Home between trips: the stables with every creature you have, the staffs, the stores, the hearth.
// Plain data and pure functions, saved as JSON.
//
//   animals: [{ id, species, form, best, trips, tired }]   each one is itself; a form is an evolution
//   stables: how often they were made bigger. Whoever does not fit is a guest (`guest: true`) and
//            goes back to the wild when the player next sets out.
//   party:   the ids that come along, as many as the staff can lead

import { startTrip } from './trip.js';

export const CAMP_VERSION = 1;

export function createCamp(db) {
  const S = db.trip.start, camp = { version: CAMP_VERSION, animals: [], party: [], staff: S.staff, staffs: { ...S.staffs }, sack: 0, stables: 0, stores: { ...S.stores }, packed: {}, hearth: 1, trips: 0, falls: 0, nextId: 1, seen: [] };
  for (const species of S.friends) addAnimal(camp, species);
  camp.party = [camp.animals[0].id];
  return camp;
}
export function addAnimal(camp, species, form = null) { const a = { id: camp.nextId++, species, form, best: 1, trips: 0, tired: false }; camp.animals.push(a); note(camp, species, form); return a; }
const formKey = (species, form) => form || species;
function note(camp, species, form) { const k = formKey(species, form); if (!camp.seen.includes(k)) camp.seen.push(k); }
export const animalOf = (camp, id) => camp.animals.find((a) => a.id === id) || null;

// ---- Paying ---------------------------------------------------------------------------------------
export const has = (camp, needs) => !!needs && Object.entries(needs).every(([id, n]) => (camp.stores[id] || 0) >= n);
function pay(camp, needs) { if (!has(camp, needs)) return false; for (const [id, n] of Object.entries(needs)) { camp.stores[id] -= n; if (!camp.stores[id]) delete camp.stores[id]; } return true; }
export function store(camp, id, n) { if (n > 0) camp.stores[id] = (camp.stores[id] || 0) + n; }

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
  if (!animalOf(camp, id) || animalOf(camp, id).guest) return null;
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

// ---- The stables: how many can live here -----------------------------------------------------------------
export const rooms = (db, camp) => db.trip.stables.rooms + db.trip.stables.more * camp.stables;
export const roomCost = (db, camp) => db.trip.stables.upgrades[camp.stables] || null;
export const residents = (camp) => camp.animals.filter((a) => !a.guest);
export const guests = (camp) => camp.animals.filter((a) => a.guest);
/** Whoever has waited longest moves in as soon as there is room. */
function settle(db, camp) { for (const a of guests(camp)) if (residents(camp).length < rooms(db, camp)) delete a.guest; }
export function widenStables(db, camp) { if (!pay(camp, roomCost(db, camp))) return false; camp.stables += 1; settle(db, camp); return true; }
/** Let one go for good. The last one stays. */
export function letGo(db, camp, id) {
  const a = animalOf(camp, id); if (!a || (!a.guest && residents(camp).length < 2)) return false;
  camp.animals = camp.animals.filter((x) => x !== a); camp.party = camp.party.filter((x) => x !== id);
  settle(db, camp); if (!camp.party.length) camp.party = [residents(camp)[0].id];
  return true;
}

// ---- Evolving ----------------------------------------------------------------------------------------
export const formsOf = (db, species) => db.trip.forms.filter((f) => f.of === species);
/** Why a creature cannot take a form yet: 'level', 'needs', 'done' (it already has one), or null. */
export function whyNotEvolve(db, camp, id, formId) {
  const a = animalOf(camp, id), f = db.trip.form[formId];
  if (!a || a.guest || !f || f.of !== a.species) return 'no';
  if (a.form) return 'done';
  if (a.best < f.level) return 'level';
  return has(camp, f.needs) ? null : 'needs';
}
export function evolveTo(db, camp, id, formId) {
  if (whyNotEvolve(db, camp, id, formId)) return false;
  pay(camp, db.trip.form[formId].needs);
  const a = animalOf(camp, id); a.form = formId; note(camp, a.species, formId);
  return true;
}

// ---- The hearth ----------------------------------------------------------------------------------------
export const hearthNext = (db, camp) => db.trip.hearth.find((l) => l.level === camp.hearth + 1) || null;
export function feedHearth(db, camp) { const next = hearthNext(db, camp); if (!next || !pay(camp, next.needs)) return null; camp.hearth = next.level; return next; }

/** Which places at home have something the player can do right now. Shown there, so nothing is missed. */
export function ideas(db, camp) {
  const T = db.trip, out = { bench: [], stones: [], hearth: [], stables: [] };
  for (const s of T.staffs) if (!camp.staffs[s.id] ? has(camp, s.needs) : has(camp, strengthenCost(db, camp, s.id))) out.bench.push(s.id);
  if (has(camp, sackCost(db, camp))) out.bench.push('sack');
  if (has(camp, roomCost(db, camp)) || guests(camp).length) out.stables.push('room');
  for (const a of camp.animals) if (!a.form && formsOf(db, a.species).some((f) => !whyNotEvolve(db, camp, a.id, f.id))) out.stones.push(a.id);
  if (has(camp, hearthNext(db, camp)?.needs)) out.hearth.push('hearth');
  return out;
}

// ---- Out and home again -----------------------------------------------------------------------------------
export function beginTrip(db, camp, sim, { time = 'day' } = {}) {
  camp.animals = residents(camp); // guests found no room and are off
  camp.party = camp.party.filter((id) => animalOf(camp, id)).slice(0, power(camp));
  if (!camp.party.length) camp.party = [camp.animals[0].id];
  const things = {};
  for (const [id, n] of Object.entries(camp.packed)) { const k = Math.min(n, camp.stores[id] || 0); if (k > 0) { things[id] = k; pay(camp, { [id]: k }); } }
  camp.packed = {};
  return startTrip(sim, { time, party: camp.party.map((id) => ({ ...animalOf(camp, id) })), staff: camp.staff, slots: sackSlots(db, camp), things, hearth: camp.hearth });
}

/** What a trip changes at home. Home safe, the sack goes into the stores. After a fall it is gone, and whoever came along is tired. */
export function endTrip(db, camp, sim) {
  const mode = sim.mode, r = mode.result, safe = r.outcome === 'home', out = new Set(mode.kit.party.map((a) => a.id));
  const summary = { ...r, newcomers: [], news: [] };
  camp.trips += 1; if (!safe) camp.falls += 1;
  for (const a of camp.animals) {
    if (!out.has(a.id)) { a.tired = false; continue; } // who stayed home has rested
    a.trips += 1; a.tired = !safe || !!r.levels.find((l) => l.animal === a.id)?.out; // a fall, or beaten out cold
    const got = r.levels.find((l) => l.animal === a.id)?.best || 1;
    if (got > a.best) { const before = a.best; a.best = got; if (formsOf(db, a.species).some((f) => !a.form && f.level > before && f.level <= got)) summary.news.push(a.id); }
  }
  if (safe) {
    for (const [id, n] of Object.entries(r.bag.things)) store(camp, id, n);
    for (const species of r.bag.creatures) { const first = !camp.seen.includes(species); const full = residents(camp).length >= rooms(db, camp), a = addAnimal(camp, species); if (full) a.guest = true; summary.newcomers.push({ id: a.id, species, first, guest: full }); }
  }
  leaveTrip(sim);
  return summary;
}
/** Leave without an ending (going home from the menu counts as walking out with nothing). */
export function leaveTrip(sim) {
  sim.mode = null; sim.eye = null; sim.wild = null; sim.lantern = null; sim.droppedSack = null;
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0; sim.resetPlayer();
}

// ---- Saving ------------------------------------------------------------------------------------------------
export const saveCamp = (camp, journal) => JSON.stringify({ version: CAMP_VERSION, camp, journal });
export function loadCamp(text, db = null) {
  try { const d = JSON.parse(text); if (db && d?.camp?.animals) roomFor(db, d.camp); return d && d.version === CAMP_VERSION && d.camp?.animals?.length && d.journal ? { camp: d.camp, journal: d.journal } : null; } catch { return null; }
}
/** Saves from before the stables had a size: they are big enough for everyone who lives there. */
function roomFor(db, camp) { if (camp.stables == null) { camp.stables = 0; while (roomCost(db, camp) && rooms(db, camp) < camp.animals.length) camp.stables += 1; } }
/** A first camp for someone who played the older game: one of each kind they had moves into the stables. */
export function campFromOldHome(db, home) {
  const camp = createCamp(db), kinds = new Set([...Object.keys(home.storage?.creatures || {}), ...(home.loadout || []), ...(home.plots || []).map((p) => p.variantId)].map((id) => id && (home.variants?.[id]?.speciesId || id)));
  for (const species of kinds) if (species && db.trip.friend[species] && !camp.animals.some((a) => a.species === species)) addAnimal(camp, species);
  delete camp.stables; roomFor(db, camp);
  return camp;
}
