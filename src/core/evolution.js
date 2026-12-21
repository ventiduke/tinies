// Evolution: expose a crop of one strain to something; the survivors breed a new strain whose
// vector has shifted. Body plan and innate traits never change, so a species stays what it is
// while its strengths and weaknesses move around that core. Pure functions over seeded RNG.

import { FUNDS, FUND_INDEX, FUND_NAMES, add, sub, scale, len, dominant, clamp } from './vec.js';
import { effectiveVector, typeMultiplier, affinity, decode, BEATEN_BY } from './decoder.js';

const unit = (v) => { const l = len(v); return l > 1e-12 ? scale(v, 1 / l) : [0, 0, 0, 0]; };

/** An exposure made from a material. */
export const materialExposure = (db, materialId) => {
  const m = db.materials[materialId];
  return { kind: 'material', id: materialId, name: m.name, composition: m.composition, like: m.like || null };
};
/** An exposure made from a living creature of some strain (a decoded card). */
export const creatureExposure = (card, variantId) => ({
  kind: 'creature', id: variantId, name: card.name, composition: card.composition, like: card.hitStatus || card.permanentStatuses[0] || null,
});

/** Harm: the exposure's type multiplier against the strain (exposure as attacker), with innate modifiers. */
export function harmOf(db, species, variant, exposure) {
  const { composition: comp } = effectiveVector(db, species, variant);
  let harm = typeMultiplier(db, exposure.composition, comp);
  for (const id of species.traits) {
    const t = db.traits[id];
    if (exposure.like && t.harmFrom && t.harmFrom[exposure.like]) harm *= t.harmFrom[exposure.like];
    // A creature that always carries a status is at home in an exposure like it.
    if (exposure.like && t.permanentStatus === exposure.like) harm *= db.tuning.evolution.innateLikeHarmMult;
  }
  return harm;
}

/** p = clamp(base - slope x harm x intensity, min, max) */
export function survivalChance(db, harm, intensity) {
  const E = db.tuning.evolution;
  return clamp(E.survivalBase - E.survivalSlope * harm * intensity, E.survivalMin, E.survivalMax);
}

/** Heavy-tailed magnitude: mostly small, sometimes medium, rarely large; scaled by sqrt(intensity). */
export function drawMagnitude(db, rng, intensity) {
  const E = db.tuning.evolution;
  let roll = rng.next(), size = E.sizes[E.sizes.length - 1];
  for (const s of E.sizes) { if (roll < s.chance) { size = s; break; } roll -= s.chance; }
  return { size: size.id, magnitude: rng.range(size.min, size.max) * Math.sqrt(intensity) };
}

/** A random direction within composition space (the shares still add up to 1 after moving along it). */
function randomDirection(rng) {
  const v = [rng.normal(), rng.normal(), rng.normal(), rng.normal()];
  const mean = (v[0] + v[1] + v[2] + v[3]) / 4;
  return unit(v.map((x) => x - mean));
}

/** Which way the survivors lean: toward what beats a harmful exposure, or toward a benign one. */
export function biasDirection(comp, exposure, harmful) {
  if (!harmful) return { toward: null, dir: unit(sub(exposure.composition, comp)) };
  const resists = BEATEN_BY[dominant(exposure.composition)];
  const pure = [0, 0, 0, 0];
  pure[FUND_INDEX[resists]] = 1;
  return { toward: resists, dir: unit(sub(pure, comp)) };
}

/**
 * What the player can tell before exposing a crop: whether it looks harmful, roughly how many
 * will live, and which way the survivors will lean. Words only; the station shows no numbers.
 */
export function forecast(db, species, variant, exposure, intensity) {
  const harm = harmOf(db, species, variant, exposure);
  const chance = survivalChance(db, harm, intensity);
  const { composition } = effectiveVector(db, species, variant);
  return {
    harmful: harm > 1,
    chance,
    survival: chance >= 0.8 ? 'most' : chance >= 0.5 ? 'half' : chance >= 0.2 ? 'few' : 'none',
    toward: biasDirection(composition, exposure, harm > 1).toward,
  };
}

/**
 * One evolution step.
 * @returns {
 *   harm, harmful, chance, crop, survivors,
 *   shift: { size, magnitude, toward } | null,
 *   child: variant | null        a new variant, generation + 1, named; null if nothing survived
 *   gained: 'N'|'L'|'M'|'S'      the fundamental the child gained most
 *   newTraits: [effectId]        acquired traits picked up by this step
 * }
 */
export function evolve(db, rng, species, parent, exposure, intensity, crop = 10) {
  const E = db.tuning.evolution;
  const amount = clamp(intensity, E.intensityMin, E.intensityMax);
  const harm = harmOf(db, species, parent, exposure);
  const harmful = harm > 1;
  const chance = survivalChance(db, harm, amount);
  let survivors = 0;
  for (let i = 0; i < crop; i++) if (rng.chance(chance)) survivors++;
  const result = { harm, harmful, chance, crop, survivors, shift: null, child: null, gained: null, newTraits: [] };
  if (survivors === 0) return result;

  const before = effectiveVector(db, species, parent);
  const { size, magnitude } = drawMagnitude(db, rng, amount);
  const bias = biasDirection(before.composition, exposure, harmful);
  const dir = unit(add(bias.dir, scale(randomDirection(rng), E.randomWeight)));
  const jitter = size === 'large' ? E.intensityJitterLarge : E.intensityJitter;
  const newIntensity = before.intensity * (1 + rng.range(-jitter, jitter));
  result.shift = { size, magnitude, toward: bias.toward };

  // Add the shift to the offset, then clamp to the innate constraints. What the clamp removes is lost.
  const target = scale(add(before.composition, scale(dir, magnitude)), newIntensity);
  const moved = { ...parent, offset: add(parent.offset, sub(target, before.vector)) };
  const after = effectiveVector(db, species, moved);
  const offset = sub(after.vector, scale(species.composition, species.intensity));

  // Pockets: an effect it had little affinity for and now has a lot becomes an acquired trait.
  const acquired = (parent.acquired || []).slice();
  for (const e of db.effectList) {
    if (!['status', 'control', 'self'].includes(e.kind) || acquired.includes(e.id) || acquired.length >= E.maxAcquired) continue;
    const was = affinity(db, e, before.composition, before.intensity), now = affinity(db, e, after.composition, after.intensity);
    if (was < db.tuning.decoder.affinityThreshold && now >= E.pocketAffinity) { acquired.push(e.id); result.newTraits.push(e.id); }
  }

  let gained = 0;
  for (let i = 1; i < 4; i++) if (after.composition[i] - before.composition[i] > after.composition[gained] - before.composition[gained]) gained = i;
  result.gained = FUNDS[gained];
  result.child = {
    speciesId: species.id, offset, acquired, generation: (parent.generation || 0) + 1,
    name: `${E.prefixes[result.gained]} ${species.name}`,
  };
  return result;
}

/** Plain-language differences between two cards of the same species, for the side-by-side view. No numbers. */
export function describeChanges(db, parent, child) {
  const out = [];
  const names = FUND_NAMES;
  FUNDS.forEach((f, i) => {
    const d = child.composition[i] - parent.composition[i];
    if (Math.abs(d) >= 0.02) out.push({ kind: d > 0 ? 'up' : 'down', text: `${Math.abs(d) >= 0.08 ? (d > 0 ? 'Much more' : 'Much less') : (d > 0 ? 'More' : 'Less')} ${names[f]}` });
  });
  const di = child.intensity / parent.intensity - 1;
  if (Math.abs(di) >= 0.02) out.push({ kind: di > 0 ? 'up' : 'down', text: di > 0 ? 'More potent overall' : 'Less potent overall' });
  for (const k of ['speed', 'health', 'shield', 'damage', 'range']) {
    const d = (child.pips[k] || 0) - (parent.pips[k] || 0);
    if (d) out.push({ kind: d > 0 ? 'up' : 'down', text: `${k[0].toUpperCase()}${k.slice(1)} ${d > 0 ? 'up' : 'down'}` });
  }
  const listDiff = (label, a, b, nameOf) => {
    for (const x of b) if (!a.includes(x)) out.push({ kind: 'new', text: `${label}: gains ${nameOf(x)}` });
    for (const x of a) if (!b.includes(x)) out.push({ kind: 'lost', text: `${label}: loses ${nameOf(x)}` });
  };
  const eff = (id) => db.effects[id].name;
  listDiff('Hits apply', parent.hitStatuses, child.hitStatuses, eff);
  listDiff('Feeds on', parent.feedsOn, child.feedsOn, eff);
  listDiff('Strong against', parent.strongAgainst, child.strongAgainst, (f) => names[f]);
  listDiff('Weak against', parent.weakAgainst, child.weakAgainst, (f) => names[f]);
  if (parent.payoff !== child.payoff) out.push({ kind: 'new', text: `When full: ${child.payoff ? eff(child.payoff) : 'nothing'} instead of ${parent.payoff ? eff(parent.payoff) : 'nothing'}` });
  if (parent.eatEffect !== child.eatEffect) out.push({ kind: child.eatEffect ? 'new' : 'lost', text: `Eat effect: ${child.eatEffect ? eff(child.eatEffect) : 'none'}` });
  FUNDS.forEach((f) => {
    const d = child.matchups.incoming[f] - parent.matchups.incoming[f];
    if (Math.abs(d) >= 0.03) out.push({ kind: d < 0 ? 'up' : 'down', text: `${d < 0 ? 'Less' : 'More'} hurt by ${names[f]}` });
  });
  return out;
}

export const cardFor = (db, variant) => decode(db, db.species[variant.speciesId], variant);
