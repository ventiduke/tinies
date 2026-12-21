// The sack: an abstract ordered list, index 0 at the top. Everything in it follows the same
// rules as the world: the reaction check runs on neighbours, predators eat prey, like feeds
// like. Pure functions; the sim turns the outcomes (an escape, a spilled copy) into world events.

import { clamp } from './vec.js';
import { activeStatuses, statusStrength, statusHit, reactionCheck, removeStatus, applyStatus, dealDamage, tickRuntime } from './combat.js';
import { addEnergy, applyPayoff, tickBuffs, sizeMultiplier } from './energy.js';

// Item ids are unique across sacks, so a view can tell a new run's items from the last run's.
let nextItemId = 1;

export function createSack() {
  return { items: [], materials: {}, materialWeight: 0, patches: [], selected: null, heldId: null, reach: 0, settleTimer: 0 };
}

/** A sack entry wraps a creature's card and its runtime state, which persists while packed. */
export function makeItem(sack, speciesId, card, rt, extra = {}) {
  return { id: nextItemId++, speciesId, variantId: speciesId, card, rt, agitation: 0, cause: null, escape: 0, ...extra };
}

const patchSum = (db, sack, key) => sack.patches.reduce((s, id) => s + (db.patches[id]?.[key] || 0), 0);
export const capacity = (db, sack) => db.tuning.sack.capacity + patchSum(db, sack, 'capacity');
export const containment = (db, sack) => db.tuning.sack.containment + patchSum(db, sack, 'containment');

/** How many members of its strain an item is worth at home: a multiplied swarm counts once per full group. */
export function membersOf(item) {
  const n = item.card.body.swarmSize;
  if (n <= 1) return 1;
  return Math.max(1, Math.floor(Math.ceil(item.rt.hp / (item.card.stats.health / n) - 1e-9) / n));
}

/** Weight comes from body plan x intensity; a swarm that has multiplied weighs more. */
export function itemWeight(item) {
  const n = item.card.body.swarmSize;
  const units = n > 1 ? Math.max(1, Math.ceil(item.rt.hp / (item.card.stats.health / n) - 1e-9)) : 1;
  return item.card.stats.weight * Math.max(1, units / n);
}
export const totalWeight = (sack) => sack.items.reduce((s, it) => s + itemWeight(it), 0) + sack.materialWeight;

/** Materials take weight too. Returns false if the sack cannot carry it. */
export function addMaterial(db, sack, materialId, count = 1) {
  const w = db.materials[materialId].weight * count;
  if (totalWeight(sack) + w > capacity(db, sack) + 1e-9) return false;
  sack.materials[materialId] = (sack.materials[materialId] || 0) + count;
  sack.materialWeight += w;
  return true;
}
export const fits = (db, sack, item) => totalWeight(sack) + itemWeight(item) <= capacity(db, sack) + 1e-9;

/** Movement multiplier: the player slows as the sack fills. */
export const speedFactor = (db, sack) => 1 - db.tuning.sack.slowAtFull * clamp(totalWeight(sack) / capacity(db, sack), 0, 1);

/** The player can reach only the top few creatures. */
export const hand = (db, sack) => sack.items.slice(0, db.tuning.sack.handSize);

/** Put an item on top. Returns false (and does nothing) if it does not fit. */
export function addItem(db, sack, item) {
  if (!fits(db, sack, item)) return false;
  sack.items.unshift(item);
  return true;
}

export function removeItem(sack, item) {
  const i = sack.items.indexOf(item);
  if (i >= 0) sack.items.splice(i, 1);
  if (sack.heldId === item.id) { sack.heldId = null; sack.reach = 0; }
  return i >= 0;
}

/** Sprinting, jumping and taking hits shuffle the order: random swaps of neighbours. */
export function shuffle(sack, rng, swaps) {
  const n = sack.items.length;
  let last = -1;
  for (let k = 0; k < swaps && n > 1; k++) {
    let i = rng.int(0, n - 2);
    if (i === last && n > 2) i = (i + 1) % (n - 1); // never undo the swap just made
    last = i;
    [sack.items[i], sack.items[i + 1]] = [sack.items[i + 1], sack.items[i]];
  }
}

/** One step of layering: the topmost creature sitting on a lighter one trades places with it. */
export function settle(sack) {
  const it = sack.items;
  for (let i = 0; i < it.length - 1; i++) {
    if (itemWeight(it[i]) > itemWeight(it[i + 1]) + 1e-9) { [it[i], it[i + 1]] = [it[i + 1], it[i]]; return true; }
  }
  return false;
}

/** Start reaching for a hand slot. The creature is ready to throw or eat after the reach time. */
export function pick(db, sack, slot) {
  const item = sack.items[slot];
  if (!item || slot >= db.tuning.sack.handSize) return null;
  sack.selected = slot;
  if (sack.heldId !== item.id) { sack.heldId = item.id; sack.reach = db.tuning.sack.reachTime; }
  return item;
}

/** The creature in the player's hand, once the reach has finished. */
export function held(db, sack) {
  if (sack.heldId == null || sack.reach > 0) return null;
  const i = sack.items.findIndex((it) => it.id === sack.heldId);
  return i >= 0 && i < db.tuning.sack.handSize ? sack.items[i] : null;
}

const sizeOf = (item) => item.card.stats.size * sizeMultiplier(item.rt);
const spreadsFear = (db, item) => item.card.hitStatuses.concat(activeStatuses(item.rt).map((s) => s.id))
  .some((id) => db.effects[id].kind === 'control' && db.effects[id].params.control === 'repel');

/** What neighbour `b` does to `a`: the strongest reason for `a` to be agitated, or null. */
export function agitationCause(db, a, b) {
  const mine = activeStatuses(a.rt);
  for (const s of activeStatuses(b.rt)) {
    const check = reactionCheck(db, mine, statusHit(db, s.id, s.strength));
    if (check && check.reaction) return { kind: 'reaction', effect: check.reaction, other: b };
  }
  if (a.card.isPredator && sizeOf(b) < sizeOf(a)) return { kind: 'eat', other: b };
  if (spreadsFear(db, b)) return { kind: 'flee', other: b };
  return null;
}

function fireReaction(db, sack, target, cause, rng, outcomes) {
  const S = db.tuning.sack, effect = cause.effect, P = effect.params;
  for (const id of effect.removes) { removeStatus(db, target.rt, id); removeStatus(db, cause.other.rt, id); }
  const at = sack.items.indexOf(target);
  const nearby = sack.items.filter((_, i) => Math.abs(i - at) <= S.blastReach);
  const hurt = new Map();
  const damage = (it, amount) => { dealDamage(it.rt, amount); hurt.set(it, (hurt.get(it) || 0) + amount); };
  if (P.blast) for (const it of nearby) damage(it, P.blast.damage);
  if (P.chain) {
    for (const it of sack.items) {
      if (it === target || P.chain.statuses.some((id) => statusStrength(it.rt, id) > 0)) damage(it, P.chain.damage);
    }
  }
  if (P.bonusDamage) damage(target, P.bonusDamage);
  if (P.cloud) for (const it of nearby) applyStatus(db, it.rt, P.cloud.status, P.cloud.strength);
  const lost = sack.items.filter((it) => it.rt.dead);
  for (const it of lost) removeItem(sack, it);
  shuffle(sack, rng, 4);
  outcomes.push({ type: 'reaction', effect, name: target.card.name, other: cause.other.card.name, species: target.card.speciesName, otherSpecies: cause.other.card.speciesName, hurt: [...hurt.keys()].map((it) => it.card.name), lost: lost.map((it) => it.card.name) });
}

/**
 * Advance the sack: layering, reach, statuses, feeding, agitation and containment.
 * Returns outcomes for the sim and the HUD:
 *   { type: 'reaction', effect, name, other, hurt, lost }   a reaction fired inside the sack
 *   { type: 'eaten', predator, prey }                        a predator ate its neighbour
 *   { type: 'escape', item, reason }                         a creature got out (the sim puts it in the world)
 *   { type: 'payoff', id, name } / { type: 'copy', item }    charged up inside the sack / Multiply made a copy
 */
export function stepSack(db, sack, dt, rng) {
  const S = db.tuning.sack, outcomes = [];
  const items = sack.items;

  if (sack.reach > 0) sack.reach = Math.max(0, sack.reach - dt);
  // If a shuffle carried the creature out of reach, the hand closes on nothing.
  if (sack.heldId != null) {
    const i = items.findIndex((it) => it.id === sack.heldId);
    if (i < 0 || i >= S.handSize) { sack.heldId = null; sack.reach = 0; }
  }
  sack.settleTimer -= dt;
  if (sack.settleTimer <= 0) { sack.settleTimer = S.settleInterval; settle(sack); }

  // Runtime state keeps ticking in the sack.
  for (const it of items.slice()) {
    tickRuntime(db, it.rt, dt);
    tickBuffs(db, it.rt, dt);
    if (it.rt.dead) { removeItem(sack, it); outcomes.push({ type: 'died', name: it.card.name }); }
  }

  // Neighbours: feeding, then agitation.
  const E = db.tuning.energy;
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    let cause = null, feed = 0;
    for (const b of [items[i - 1], items[i + 1]]) {
      if (!b) continue;
      // An energy source next to a creature that feeds on it: it charges inside the sack.
      if (b.speciesId !== a.speciesId) {
        for (const id of a.card.feedsOn) feed = Math.max(feed, statusStrength(b.rt, id) * a.card.feedSimilarity[id]);
      }
      const c = agitationCause(db, a, b);
      const rank = { reaction: 3, eat: 2, flee: 1 };
      if (c && (!cause || rank[c.kind] > rank[cause.kind])) cause = c;
    }
    a.cause = cause;
    if (feed > 0 && addEnergy(db, a.rt, feed * E.ratePerSecond * dt)) {
      const id = applyPayoff(db, a.rt);
      outcomes.push({ type: 'payoff', id, name: a.card.name });
      if (id === 'multiply') outcomes.push({ type: 'copy', item: a });
    }
    if (cause) a.agitation += dt / S.agitationSeconds;
    else a.agitation = Math.max(0, a.agitation - dt / S.agitationDecaySeconds);
    // Containment: creatures stronger than the sack slowly work their way out.
    const excess = a.card.intensity - containment(db, sack);
    a.escape = excess > 0 ? a.escape + (excess * dt) / S.escapeSeconds : Math.max(0, a.escape - dt / S.escapeSeconds);
  }

  // Meters that filled: the event happens.
  for (const a of items.slice()) {
    if (!items.includes(a)) continue;
    if (a.escape >= 1) {
      a.escape = 0; removeItem(sack, a);
      outcomes.push({ type: 'escape', item: a, reason: 'containment' });
      continue;
    }
    if (a.agitation < 1) continue;
    a.agitation = 0;
    // Check the cause still holds: an earlier event this step may have removed it.
    const i = items.indexOf(a);
    let cause = null;
    for (const b of [items[i - 1], items[i + 1]]) {
      if (b && a.cause && b === a.cause.other) { const c = agitationCause(db, a, b); if (c && c.kind === a.cause.kind) cause = c; }
    }
    if (!cause) continue;
    if (cause.kind === 'reaction') fireReaction(db, sack, a, cause, rng, outcomes);
    else if (cause.kind === 'eat') {
      const prey = cause.other;
      removeItem(sack, prey);
      outcomes.push({ type: 'eaten', predator: a.card.name, prey: prey.card.name });
      if (addEnergy(db, a.rt, E.predationPerIntensity * prey.card.intensity)) {
        const id = applyPayoff(db, a.rt);
        outcomes.push({ type: 'payoff', id, name: a.card.name });
        if (id === 'multiply') outcomes.push({ type: 'copy', item: a });
      }
    } else if (cause.kind === 'flee') {
      removeItem(sack, a);
      outcomes.push({ type: 'escape', item: a, reason: 'fear', from: cause.other.card.name });
    }
  }
  return outcomes;
}
