// Builds the game database from raw JSON. The core never reads files itself: the browser
// fetches the JSON and the tests read it from disk, then both hand it to createDb().

import { sum } from './vec.js';

export const DATA_FILES = ['tuning', 'effects', 'traits', 'species', 'materials', 'patches', 'world', 'home', 'modes', 'trip', 'buildings', 'lands', 'towns', 'city', 'mountain', 'builds', 'treasures', 'recipes', 'combat', 'party'];

const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));

export function createDb(raw) {
  const db = {
    tuning: raw.tuning,
    effects: byId(raw.effects),
    effectList: raw.effects,
    traits: byId(raw.traits),
    traitList: raw.traits,
    species: byId(raw.species),
    speciesList: raw.species,
    materials: byId(raw.materials || []),
    materialList: raw.materials || [],
    patches: byId(raw.patches || []),
    patchList: raw.patches || [],
    world: { solids: [], ...(raw.world || { start: [0, 0, 0], gate: [0, 0, 0], terrains: [], spawns: [], materials: [] }) },
    terrains: byId((raw.world && raw.world.terrains) || []),
    home: raw.home || { starter: { creatures: {}, plots: [] }, plotTypes: [], unlocks: [] },
    plotTypes: byId((raw.home && raw.home.plotTypes) || []),
    modes: modesOf(raw.modes),
    trip: tripOf(raw.trip),
    city: raw.city || null,
    lands: raw.lands ? { ...raw.lands, biome: byId(raw.lands.biomes), towns: raw.towns.towns, nooks: raw.towns.nooks, marks: [...raw.lands.marks, ...raw.towns.marks] } : null,
    mountain: raw.mountain ? { ...raw.mountain, kind: byId(raw.mountain.kinds) } : null,
    builds: raw.builds ? { ...raw.builds, creature: byId(raw.builds.creatures), staff: byId(raw.builds.staffs), role: byId(raw.builds.roles) } : null,
    party: raw.party || null,
    treasures: raw.treasures ? { ...raw.treasures, treasure: byId(raw.treasures.treasures) } : null,
    buildings: raw.buildings ? { ...raw.buildings, land_: byId(raw.buildings.lands), building: byId(raw.buildings.buildings) } : null,
  };
  if (raw.recipes) { // what is mixed is carried, packed and thrown like a find, but it is none: it is on no list of finds
    db.recipes = { ...raw.recipes, brew: byId(raw.recipes.brews) };
    for (const b of raw.recipes.brews) { db.materials[b.id] = { id: b.id, name: b.name, like: null, brew: true }; if (db.trip) db.trip.throwOf[b.id] = { gain: 0, damage: 0, radius: 0, seconds: 0, status: null, ...b, drink: b.kind === 'drink', big: b.kind === 'throw' }; }
  }
  if (db.builds) { // a staff is one of four kinds; its two paths are what `staffs` holds, with what the kind costs
    db.builds.kind = byId(raw.builds.kinds);
    for (const K of raw.builds.kinds) for (const w of K.paths) if (db.builds.staff[w.id]) Object.assign(db.builds.staff[w.id], { kind: K.id, costs: K.costs, path: w });
  }
  if (raw.combat) db.combat = { ...raw.combat, type: byId(raw.combat.types), staff: byId(raw.combat.staffs), spell: byId(raw.combat.spells || []) };
  db.statusEffects = raw.effects.filter((e) => e.kind === 'status' || e.kind === 'control');
  db.selfEffects = raw.effects.filter((e) => e.kind === 'self');
  db.reactions = raw.effects.filter((e) => e.kind === 'reaction');
  db.payoffs = raw.effects.filter((e) => e.kind === 'payoff');
  db.playerSpecies = raw.species.filter((s) => s.faction === 'player' && !s.tripOnly);
  db.enemySpecies = raw.species.filter((s) => s.faction === 'wild');
  validate(db);
  return db;
}

/** The test modes: small units, foes, orders and one entry for each way to fight (data/modes.json). */
function modesOf(raw) {
  if (!raw) return null;
  const out = { ...raw };
  for (const [key, plural] of [['kind', 'kinds'], ['foe', 'foes'], ['order', 'orders'], ['item', 'items'], ['friend', 'friends'], ['mode', 'list']]) out[key] = byId(raw[plural]);
  return out;
}

/** A trip into the wild and what is at home between trips (data/trip.json). */
function tripOf(raw) {
  if (!raw) return null;
  const out = { ...raw };
  for (const [key, plural] of [['friend', 'friends'], ['form', 'forms'], ['staffOf', 'staffs'], ['throwOf', 'throws']]) out[key] = byId(raw[plural]);
  return out;
}

/** What each shape of signature move needs in the data (see moves.js). */
const every = ['windup', 'cooldown', 'range', 'power'];
const MOVES = { burst: [...every, 'radius'], dash: [...every, 'distance', 'speed', 'width'], hop: [...every, 'radius', 'air', 'height'], flit: [...every, 'hits', 'every'], latch: [...every, 'seconds', 'every'] };

/** Throws on data that would make the core misbehave. Cheap enough to run at every load. */
export function validate(db) {
  const problems = [];
  const near1 = (v) => Math.abs(sum(v) - 1) < 1e-6;
  for (const e of db.effectList) {
    if (e.anchor && !near1(e.anchor)) problems.push(`effect ${e.id}: anchor does not sum to 1`);
    for (const r of e.removes || []) if (!db.effects[r]) problems.push(`effect ${e.id}: removes unknown ${r}`);
  }
  for (const s of db.speciesList) {
    if (!near1(s.composition)) problems.push(`species ${s.id}: composition does not sum to 1`);
    for (const t of s.traits) if (!db.traits[t]) problems.push(`species ${s.id}: unknown trait ${t}`);
    if (s.move && !MOVES[s.move.kind]) problems.push(`species ${s.id}: unknown move ${s.move.kind}`);
    for (const k of MOVES[s.move?.kind] || []) if (!(s.move[k] > 0)) problems.push(`species ${s.id}: its move needs ${k}`);
    if (!(s.intensity > 0)) problems.push(`species ${s.id}: intensity must be positive`);
  }
  for (const t of db.traitList) {
    if (t.permanentStatus && !db.effects[t.permanentStatus]) problems.push(`trait ${t.id}: unknown status`);
  }
  for (const m of db.materialList) {
    if (!near1(m.composition)) problems.push(`material ${m.id}: composition does not sum to 1`);
  }
  for (const t of db.world.terrains) {
    if (!near1(t.composition)) problems.push(`terrain ${t.id}: composition does not sum to 1`);
  }
  for (const r of db.world.spawns) {
    if (!db.species[r.species]) problems.push(`spawn ${r.id}: unknown species ${r.species}`);
    if (r.terrain && !db.terrains[r.terrain]) problems.push(`spawn ${r.id}: unknown terrain ${r.terrain}`);
    if (!r.terrain && !r.condition) problems.push(`spawn ${r.id}: needs a terrain or a condition`);
  }
  for (const r of db.world.materials) {
    if (!db.materials[r.material]) problems.push(`material node: unknown material ${r.material}`);
    if (!db.terrains[r.terrain]) problems.push(`material node: unknown terrain ${r.terrain}`);
  }
  if (db.modes) {
    const M = db.modes, stuff = [...M.map.finds.map((f) => f.id), ...M.mode.swarm.recipes.flatMap((r) => r.needs)];
    for (const id of stuff) if (!db.materials[id]) problems.push(`modes: unknown material ${id}`);
    for (const f of M.friends) if (!db.species[f.id] || !M.kind[f.like]) problems.push(`modes: friend ${f.id} is not known`);
    for (const r of M.reactions) if (!db.effects[r.id]) problems.push(`modes: unknown reaction ${r.id}`);
    for (const k of M.kinds) if (k.status && !db.effects[k.status]) problems.push(`modes: ${k.id} has an unknown status`);
    for (const m of M.list) for (const wave of m.waves || []) for (const id of Array.isArray(wave) ? wave : Object.keys(wave)) if (!(Array.isArray(wave) ? db.species[id] : M.foe[id])) problems.push(`modes: ${m.id} has an unknown foe ${id}`);
  }
  if (db.trip) {
    const T = db.trip, costs = [...T.forms.map((f) => f.needs), ...(db.builds?.kinds.flatMap((k) => [k.needs, ...k.costs]) || []), ...T.sack.upgrades, ...T.hearth.map((l) => l.needs)];
    for (const c of costs) for (const id of Object.keys(c || {})) if (!db.materials[id]) problems.push(`trip: a cost needs unknown ${id}`);
    for (const f of T.friends) if (!db.species[f.id] || !db.modes.kind[f.like]) problems.push(`trip: friend ${f.id} is not known`);
    for (const f of T.forms) if (!T.friend[f.of]) problems.push(`trip: form ${f.id} belongs to nobody`);
    for (const t of T.throws) if (!db.materials[t.id] || (t.status && !db.effects[t.status])) problems.push(`trip: throw ${t.id} is not known`);
    for (const s of T.staffs) if (!db.modes.item[s.id]) problems.push(`trip: staff ${s.id} has no attack`);
    if (db.builds) for (const [list, all, key] of [[T.friends, db.builds.creature, 'creature'], [T.staffs, db.builds.staff, 'staff']]) for (const x of list) if (!all[x.id]) problems.push(`builds: nothing is known about the ${key} ${x.id}`);
    if (db.builds) for (const s of T.staffs) if (db.builds.kinds.filter((k) => k.paths.some((w) => w.id === s.id)).length !== 1 || (db.combat?.staff[s.id] && db.combat.staff[s.id].type !== db.builds.staff[s.id].kind)) problems.push(`builds: ${s.id} must be a path of one kind of staff, the one it fights like`);
    for (const r of T.reactions) if (!db.effects[r.id]) problems.push(`trip: unknown reaction ${r.id}`);
    for (const id of [...T.opening.lands, ...T.opening.nests]) if (!db.terrains[id]) problems.push(`trip: the first gate has an unknown land ${id}`); if (T.opening.nests.some((id) => !T.opening.lands.includes(id) || !T.sites.some((s) => s.id === id))) problems.push('trip: a nest at the first gate stands on no land');
    for (const id of T.opening.first) if (!T.friend[id]) problems.push(`trip: the first nest holds unknown ${id}`); for (const id of T.opening.finds) if (!db.materials[id]) problems.push(`trip: unknown find ${id} at the first gate`);
    for (const id of T.drone.first) if (!T.sites.some((s) => s.id === id)) problems.push(`trip: the first trip knows an unknown site ${id}`);
    if (db.mountain) {
      const M = db.mountain, F = M.floors;
      for (const f of T.friends) { const k = M.kind[f.id]; if (k && (new Set(k.at).size !== 3 || k.forms.some((id) => T.form[id]?.of !== f.id))) problems.push(`mountain: ${f.id} needs three corners and its two forms`); }
      if (F.length !== M.parts + 1 || F.some((f, i) => i && (f.strength <= F[i - 1].strength || (i > 1 && (f.learn >= F[i - 1].learn || f.stones <= F[i - 1].stones))))) problems.push('mountain: every floor must be harder to reach than the one below, and stronger');
      if (!db.materials[M.lift]) problems.push('mountain: nothing lifts');
      for (const f of T.forms) if (f.knack && !M.tricks[f.knack.kind]) problems.push(`mountain: the knack of ${f.id} is not known`);
      if (db.builds) for (const f of T.forms) { const c = db.builds.creature[f.of]; if (f.twist && c && ![...c.abilities, c.special].some((a) => a.kind === f.twist.on)) problems.push(`mountain: ${f.id} changes something a ${f.of} cannot do`); }
    }
    if (!(T.drone.fuzzy < T.drone.range)) problems.push('trip: the picture of the drone must break up before the end of its reach');
    for (const s of T.sites) { if (!db.terrains[s.id]) problems.push(`trip: unknown site ${s.id}`); for (const id of [...(s.day || []), ...(s.night || [])]) if (!T.friend[id]) problems.push(`trip: ${s.id} holds unknown ${id}`); }
  }
  if (db.lands) {
    const L = db.lands;
    for (const m of L.marks) { for (const id of Object.keys(m.guards)) if (!db.modes.foe[id]) problems.push(`lands: ${m.id} has an unknown guard ${id}`); if (m.radius * 2 >= L.cell) problems.push(`lands: ${m.id} is wider than a square`); }
    for (const b of L.biomes) { for (const id of b.finds) if (!db.materials[id]) problems.push(`lands: unknown find ${id}`); for (const id of Object.keys(b.lands)) if (!db.terrains[id]) problems.push(`lands: ${b.id} has an unknown land ${id}`); if (!L.towns.some((t) => t.in.includes(b.id))) problems.push(`towns: nothing stands in ${b.id}`); }
    if (L.biome.city) { if (!db.city) problems.push('lands: a city needs data/city.json'); else for (const p of [...db.city.blocks, ...db.city.yards, ...db.city.things]) if (p.id && !db.city.shapes[p.id]) problems.push(`city: nobody knows what blocks the way at ${p.id}`); }
    for (const t of L.towns) for (const id of Object.keys(t.guards || {})) if (!db.modes.foe[id]) problems.push(`towns: ${t.id} has an unknown guard ${id}`);
    for (const t of L.tiers) if (!t.start || Object.keys(t.start).some((id) => !db.materials[id])) problems.push(`lands: a start in ${t.id} costs something unknown`);
    if (L.tiers.some((t, i) => i && !(t.from > L.tiers[i - 1].from && t.tough >= L.tiers[i - 1].tough))) problems.push('lands: farther must be harder');
    if ((db.tuning.world.arenaHalfSize / L.cell) % 1) problems.push('lands: the middle must be a whole number of squares');
  }
  if (db.recipes) {
    const all = new Set();
    for (const b of db.recipes.brews) {
      const key = Object.entries(b.needs).sort().join(); if (all.has(key)) problems.push(`recipes: ${b.id} is made of the same as another`); all.add(key);
      if (Object.values(b.needs).reduce((n, k) => n + k, 0) !== 3) problems.push(`recipes: ${b.id} must take three finds`);
      for (const id of Object.keys(b.needs)) if (!db.materials[id] || db.materials[id].brew) problems.push(`recipes: ${b.id} needs unknown ${id}`);
      if (!['drink', 'throw'].includes(b.kind)) problems.push(`recipes: ${b.id} is neither a drink nor something to throw`);
      if (b.status && !db.effects[b.status]) problems.push(`recipes: ${b.id} has an unknown status`);
    }
    for (const [id, needs] of Object.entries(db.recipes.staffs)) if (!db.builds?.kind[id] || !db.materials[needs]?.rare) problems.push(`recipes: the last step of the ${id} is not known`);
    for (const id of db.recipes.start) if (!db.recipes.brew[id]) problems.push(`recipes: unknown start ${id}`);
  }
  if (db.buildings) {
    const B = db.buildings, sorts = new Set(B.sorts.map((s) => s.id));
    if (B.clearing.length !== B.lands.length) problems.push('buildings: every piece of land needs a price');
    for (const c of [...B.clearing, ...B.buildings.map((b) => b.needs)]) for (const id of Object.keys(c)) if (!db.materials[id]) problems.push(`buildings: a cost needs unknown ${id}`);
    for (const b of B.buildings) {
      if (!sorts.has(b.sort)) problems.push(`buildings: ${b.id} is of no known sort`);
      if (b.grows && !db.materials[b.grows.id]) problems.push(`buildings: ${b.id} grows unknown ${b.grows.id}`);
      for (const id of b.loved || []) if (!db.trip.friend[id]) problems.push(`buildings: ${b.id} is loved by unknown ${id}`);
      for (const k of Object.keys(b.gives || {})) if (!(B.love[k] > 0)) problems.push(`buildings: ${b.id} gives ${k}, which has no limit`);
    }
  }
  for (const r of db.reactions) {
    if (!r.journal) problems.push(`reaction ${r.id}: no journal text`);
  }
  if (problems.length) throw new Error('Bad game data:\n' + problems.join('\n'));
}
