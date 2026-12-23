// Home base: storage, plots, the packing station and the run loop. Plain data plus pure
// functions, so the whole thing saves as JSON and ports directly.
//
// Creatures at home are counted as members of a strain (a variant). A strain's id is the
// species id for the base strain, or a generated id for one bred at the evolution station.

import { decode, baseVariant } from './decoder.js';
import { membersOf } from './sack.js';
import { understoodReactions, notePocket } from './journal.js';
import { evolve, materialExposure, creatureExposure } from './evolution.js';
import { createRng } from './rng.js';

export const SAVE_VERSION = 1;

export function createHome(db) {
  const S = db.home.starter;
  return {
    version: SAVE_VERSION,
    variants: {},                 // strain id -> variant (base strains are added as they are met)
    storage: { creatures: { ...S.creatures }, materials: {} },
    plots: S.plots.map((p) => ({ type: p.type, variantId: p.variant })),
    loadout: [],                  // strain ids, top of the sack first
    loadoutMaterials: {},
    patches: [],
    unlocked: [],
    runs: 0,
    evolutions: 0,
    pendingStrain: null,
    nextStrain: 1,
  };
}

/** The variant for a strain id. Base strains are created on first use. */
export function variantOf(db, home, variantId) {
  if (home.variants[variantId]) return home.variants[variantId];
  if (!db.species[variantId]) throw new Error(`Unknown strain ${variantId}`);
  return (home.variants[variantId] = baseVariant(db.species[variantId]));
}
export const cardOf = (db, home, variantId) => {
  const v = variantOf(db, home, variantId);
  return decode(db, db.species[v.speciesId], v);
};
export const stored = (home, variantId) => home.storage.creatures[variantId] || 0;

function addCreatures(home, variantId, n) {
  if (n > 0) home.storage.creatures[variantId] = stored(home, variantId) + n;
}
function takeCreature(home, variantId) {
  if (stored(home, variantId) < 1) return false;
  home.storage.creatures[variantId] -= 1;
  if (home.storage.creatures[variantId] === 0) delete home.storage.creatures[variantId];
  return true;
}

// ---- Packing station ------------------------------------------------------------------------

const patchSum = (db, home, key) => home.patches.reduce((s, id) => s + (db.patches[id]?.[key] || 0), 0);
export const loadoutCapacity = (db, home) => db.tuning.sack.capacity + patchSum(db, home, 'capacity');
export function loadoutWeight(db, home) {
  let w = 0;
  for (const id of home.loadout) w += cardOf(db, home, id).stats.weight;
  for (const [id, n] of Object.entries(home.loadoutMaterials)) w += db.materials[id].weight * n;
  return w;
}

export const loadoutKindLimit = (db, home) => db.tuning.sack.kinds + patchSum(db, home, 'kinds');
/** The kinds (species) packed: strains of one species share a pocket. */
export const loadoutKinds = (db, home) => new Set(home.loadout.map((id) => variantOf(db, home, id).speciesId));
const hasPocket = (db, home, variantId) => {
  const kinds = loadoutKinds(db, home);
  return kinds.has(variantOf(db, home, variantId).speciesId) || kinds.size < loadoutKindLimit(db, home);
};
/** Why one more of a strain cannot be packed: 'none' stored, no pocket for its 'kinds', or 'weight'. Null when it can. */
export function whyNotPack(db, home, variantId) {
  if (stored(home, variantId) < 1) return 'none';
  if (!hasPocket(db, home, variantId)) return 'kinds';
  return loadoutWeight(db, home) + cardOf(db, home, variantId).stats.weight > loadoutCapacity(db, home) + 1e-9 ? 'weight' : null;
}

/** Move one member from storage into the sack, on top. Returns false if none is stored or it may not go in. */
export function packCreature(db, home, variantId, { under = false } = {}) {
  if (whyNotPack(db, home, variantId)) return false;
  takeCreature(home, variantId);
  home.loadout[under ? 'push' : 'unshift'](variantId);
  return true;
}
export function unpackCreature(home, index) {
  const [id] = home.loadout.splice(index, 1);
  if (id == null) return false;
  addCreatures(home, id, 1);
  return true;
}
/** Packing order sets the starting layers: move an entry up (-1) or down (+1). */
export function moveInLoadout(home, index, delta) {
  const j = index + delta;
  if (index < 0 || index >= home.loadout.length || j < 0 || j >= home.loadout.length) return false;
  [home.loadout[index], home.loadout[j]] = [home.loadout[j], home.loadout[index]];
  return true;
}
export function packMaterial(db, home, materialId) {
  if (!(home.storage.materials[materialId] > 0)) return false;
  if (loadoutWeight(db, home) + db.materials[materialId].weight > loadoutCapacity(db, home) + 1e-9) return false;
  home.storage.materials[materialId] -= 1;
  home.loadoutMaterials[materialId] = (home.loadoutMaterials[materialId] || 0) + 1;
  return true;
}
export function unpackMaterial(home, materialId) {
  if (!(home.loadoutMaterials[materialId] > 0)) return false;
  home.loadoutMaterials[materialId] -= 1;
  home.storage.materials[materialId] = (home.storage.materials[materialId] || 0) + 1;
  return true;
}
/** A save from before pockets can hold too many kinds: the last of them go back to storage. */
export function trimLoadout(db, home) {
  const limit = loadoutKindLimit(db, home), kept = new Set();
  for (let i = 0; i < home.loadout.length; i++) {
    const kind = variantOf(db, home, home.loadout[i]).speciesId;
    if (kept.has(kind) || kept.size < limit) kept.add(kind); else unpackCreature(home, i--);
  }
}
/** Put everything in the loadout back into storage. */
export function unpackAll(home) {
  while (home.loadout.length) unpackCreature(home, 0);
  for (const id of Object.keys(home.loadoutMaterials)) while (unpackMaterial(home, id));
}

// ---- Plots ----------------------------------------------------------------------------------

/** Plant a strain in a plot. It takes one member from storage; whatever grew there before is cleared. */
export function plant(db, home, plotIndex, variantId) {
  const plot = home.plots[plotIndex];
  if (!plot || plot.variantId === variantId) return false;
  variantOf(db, home, variantId);
  if (!takeCreature(home, variantId)) return false;
  plot.variantId = variantId;
  return true;
}
export function clearPlot(home, plotIndex) {
  const plot = home.plots[plotIndex];
  if (!plot || !plot.variantId) return false;
  plot.variantId = null;
  return true;
}

/** Journal progress unlocks things at home. Returns the unlocks that are new since the last call. */
export function syncUnlocks(db, home, journal) {
  const understood = understoodReactions(db, journal).length;
  const fresh = [];
  for (const u of db.home.unlocks) {
    if (home.unlocked.includes(u.id) || understood < u.understood) continue;
    home.unlocked.push(u.id);
    if (u.kind === 'plot') home.plots.push({ type: u.plotType, variantId: null });
    fresh.push(u);
  }
  return fresh;
}
export const hasUnlock = (home, id) => home.unlocked.includes(id);

// ---- The run loop ---------------------------------------------------------------------------

/** Leave through the gate: the loadout becomes the sack, in packing order, and the wild is set up. */
/** Fill the sim's sack from the packed loadout: patches, creatures in order (first is on top), materials. */
export function fillSack(db, home, sim) {
  for (const id of new Set(home.loadout)) sim.variants[id] = variantOf(db, home, id);
  trimLoadout(db, home);
  sim.clearSack();
  sim.sack.patches = home.patches.slice();
  for (const id of home.loadout.slice().reverse()) sim.pack(id);
  for (const [id, n] of Object.entries(home.loadoutMaterials)) if (n > 0) sim.addMaterial(id, n);
}

export function beginRun(db, home, sim, { time = 'day' } = {}) {
  sim.yard = null;
  sim.resetPlayer();
  fillSack(db, home, sim);
  home.loadout = [];
  home.loadoutMaterials = {};
  sim.startRun({ time });
}

/**
 * End a run. Return: everything in the sack goes to storage, copies and materials included.
 * Death: the sack and everything in it is lost. Either way the plots yield and runtime state
 * is gone (only counts are kept). Returns a summary for the home screen.
 */
export function finishRun(db, home, sim, outcome) {
  const summary = { outcome, creatures: {}, copies: 0, materials: {}, yields: [], run: home.runs + 1 };
  const tally = summary.creatures;
  for (const it of sim.sack.items) {
    const n = membersOf(it);
    tally[it.variantId] = (tally[it.variantId] || 0) + n;
    if (it.isCopy) summary.copies += 1;
    if (n > 1) summary.copies += n - 1;
  }
  Object.assign(summary.materials, sim.sack.materials);
  if (outcome === 'return') {
    for (const [id, n] of Object.entries(tally)) { variantOf(db, home, id); addCreatures(home, id, n); }
    for (const [id, n] of Object.entries(summary.materials)) home.storage.materials[id] = (home.storage.materials[id] || 0) + n;
  }
  // Plots yield for every completed run (a death counts: the brief's default).
  home.plots.forEach((plot, i) => {
    if (!plot.variantId) return;
    const n = db.plotTypes[plot.type].yield;
    addCreatures(home, plot.variantId, n);
    summary.yields.push({ plot: i, variantId: plot.variantId, count: n });
  });
  home.runs += 1;
  sim.resetPlayer();
  sim.agents.length = 0; sim.zones.length = 0; sim.projectiles.length = 0;
  sim.wild = null; sim.lantern = null; sim.pending = [];
  return summary;
}

/** Sew a sack patch from materials in storage. Returns true if it was made. */
export function canCraftPatch(db, home, patchId) {
  const patch = db.patches[patchId];
  if (!patch || !patch.cost || home.patches.includes(patchId)) return false;
  return Object.entries(patch.cost).every(([id, n]) => (home.storage.materials[id] || 0) >= n);
}
export function craftPatch(db, home, patchId) {
  if (!canCraftPatch(db, home, patchId)) return false;
  for (const [id, n] of Object.entries(db.patches[patchId].cost)) home.storage.materials[id] -= n;
  home.patches.push(patchId);
  return true;
}

// ---- Evolution station --------------------------------------------------------------------

/** How many portions of a material an exposure of this intensity uses. */
export const exposureCost = (db, intensity) => Math.ceil(intensity * db.tuning.evolution.materialPerIntensity - 1e-9);
/** The strongest exposure the player can make yet (stronger ones unlock from the journal). */
export const maxExposure = (db, home) => (hasUnlock(home, 'strongExposure') ? db.tuning.evolution.intensityMax : db.tuning.evolution.intensityMaxLocked);

/** The station's dice: seeded from the game seed and how many exposures have been made, so a reload cannot reroll. */
export const evolutionRng = (seed, home) => createRng(((seed >>> 0) ^ Math.imul((home.evolutions || 0) + 1, 0x9e3779b1)) >>> 0);

/**
 * Expose the crop in a plot. `source` is { kind: 'material', id } or { kind: 'creature', id: strainId }.
 * Spends the material (or one creature) and the crop. If anything survives, the new strain waits in
 * home.pendingStrain until the player keeps or discards it. Returns the evolve() result, or
 * { error } if the exposure cannot be made.
 */
export function exposeCrop(db, home, rng, plotIndex, source, intensity) {
  const plot = home.plots[plotIndex];
  if (home.pendingStrain) return { error: 'Decide what to do with the last strain first.' };
  if (!plot || !plot.variantId) return { error: 'That plot has no crop.' };
  if (intensity > maxExposure(db, home) + 1e-9) return { error: 'That strength is not unlocked yet.' };
  const parentId = plot.variantId, parent = variantOf(db, home, parentId), species = db.species[parent.speciesId];
  let exposure;
  if (source.kind === 'material') {
    const cost = exposureCost(db, intensity);
    if ((home.storage.materials[source.id] || 0) < cost) return { error: `Not enough ${db.materials[source.id].name}: this needs ${cost}.` };
    home.storage.materials[source.id] -= cost;
    exposure = materialExposure(db, source.id);
  } else {
    if (!hasUnlock(home, 'creatureExposure')) return { error: 'Creature exposures are not unlocked yet.' };
    if (!takeCreature(home, source.id)) return { error: 'None of that creature in storage.' };
    exposure = creatureExposure(cardOf(db, home, source.id), source.id);
  }
  const result = evolve(db, rng, species, parent, exposure, intensity, db.plotTypes[plot.type].crop);
  plot.variantId = null; // the crop is used up either way
  home.evolutions = (home.evolutions || 0) + 1;
  result.parentId = parentId;
  result.exposure = exposure;
  if (result.child) {
    // Do not repeat a name already in use.
    const taken = new Set(Object.values(home.variants).map((v) => v.name));
    const base = result.child.name;
    for (let n = 2; taken.has(result.child.name); n++) result.child.name = `${base} ${n}`;
    home.pendingStrain = {
      variant: result.child, survivors: result.survivors, crop: result.crop, parentId, newTraits: result.newTraits,
      exposureName: exposure.name, harmful: result.harmful, size: result.shift.size,
    };
  }
  return result;
}

/** Keep the waiting strain: it gets an id, and the survivors become its first members. */
export function keepStrain(db, home, journal, name) {
  const p = home.pendingStrain;
  if (!p) return null;
  const id = `${p.variant.speciesId}-${home.nextStrain++}`;
  if (name && name.trim()) p.variant.name = name.trim().slice(0, 40);
  home.variants[id] = p.variant;
  addCreatures(home, id, p.survivors);
  if (journal) for (const e of p.variant.acquired) notePocket(journal, e);
  home.pendingStrain = null;
  return id;
}
export function discardStrain(home) {
  const had = !!home.pendingStrain;
  home.pendingStrain = null;
  return had;
}

// ---- Saving ---------------------------------------------------------------------------------

export const serialize = (home, journal) => JSON.stringify({ version: SAVE_VERSION, home, journal });
/** Returns { home, journal } or null if the text is not a save this build can read. */
export function deserialize(text) {
  try {
    const data = JSON.parse(text);
    if (!data || data.version !== SAVE_VERSION || !data.home || !data.journal) return null;
    return { home: data.home, journal: data.journal };
  } catch { return null; }
}
