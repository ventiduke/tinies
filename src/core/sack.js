// The sack, played like a deck. `items` is everything in it: the creatures in the hand first,
// then the pile, top first. The hand has fixed slots. Throwing empties a slot, and the next
// creature takes a moment to climb up into it. Creatures that come back go under the pile.
//
// Climbing up uses fuel, and gathered materials are the fuel. While there is some, the sack is
// calm and its creatures heal. When it runs out they climb slowly and get restless: that is when
// neighbours react, eat or frighten each other, by the same rules as in the world.
// Pure functions; the sim turns the outcomes (an escape, a spilled copy) into world events.

import { clamp, cosine } from './vec.js';
import { activeStatuses, statusStrength, statusHit, reactionCheck, removeStatus, applyStatus, dealDamage, tickRuntime, heal } from './combat.js';
import { addEnergy, applyPayoff, tickBuffs, sizeMultiplier } from './energy.js';

// Item ids are unique across sacks, so a view can tell a new run's items from the last run's.
let nextItemId = 1;

export function createSack() {
  return { items: [], hand: [], dealt: false, draw: null, fuel: 0, materials: {}, materialWeight: 0, patches: [], deployCd: 0 };
}

/** A sack entry wraps a creature's card and its runtime state, which persists while packed. */
export function makeItem(sack, speciesId, card, rt, extra = {}) {
  return { id: nextItemId++, speciesId, variantId: speciesId, card, rt, agitation: 0, cause: null, escape: 0, ...extra };
}

const patchSum = (db, sack, key) => sack.patches.reduce((s, id) => s + (db.patches[id]?.[key] || 0), 0);
export const capacity = (db, sack) => db.tuning.sack.capacity + patchSum(db, sack, 'capacity');
export const kindLimit = (db, sack) => db.tuning.sack.kinds + patchSum(db, sack, 'kinds');
export const fuelMax = (db, sack) => db.tuning.sack.fuelMax + patchSum(db, sack, 'fuel');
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
/** The kinds (species) that hold a pocket: what is in the sack, plus any that are `out` in the world. */
export const kindsIn = (sack, out = []) => new Set([...sack.items.map((it) => it.speciesId), ...out]);
/** Why something cannot go in: 'kinds' (no pocket left for a new kind), 'weight', or null when it can. */
export function whyNot(db, sack, item, out = []) {
  if (sack.free) return null; // a test mode, where the pack is what it is
  const kinds = kindsIn(sack, out);
  if (!kinds.has(item.speciesId) && kinds.size >= kindLimit(db, sack)) return 'kinds';
  return totalWeight(sack) + itemWeight(item) <= capacity(db, sack) + 1e-9 ? null : 'weight';
}

/** Movement multiplier: the player slows as the sack fills. */
export const speedFactor = (db, sack) => (sack.free ? 1 : 1 - db.tuning.sack.slowAtFull * clamp(totalWeight(sack) / capacity(db, sack), 0, 1));

/** How many creatures are ready to throw at once. */
export const handSize = (db, sack) => sack.handSize || db.tuning.sack.handSize;
/** The hand: one entry for each slot, null where a slot is empty. Packing deals it from the top. */
export function hand(db, sack) {
  const n = handSize(db, sack);
  if (!sack.dealt) { sack.hand = Array.from({ length: n }, (_, i) => sack.items[i] || null); sack.draw = null; sack.dealt = true; }
  while (sack.hand.length < n) sack.hand.push(null);
  return sack.hand;
}
/** What is not in the hand, top first. The first one climbs up next. */
export const pile = (sack) => sack.items.filter((it) => !sack.hand.includes(it));
const reorder = (sack, below) => { sack.items = [...sack.hand.filter(Boolean), ...below]; };

/** Pack an item on top, and deal the hand afresh. Returns false (and does nothing) if it may not go in. */
export function addItem(db, sack, item) {
  if (whyNot(db, sack, item)) return false;
  sack.items.unshift(item);
  sack.dealt = false;
  return true;
}
/** Tuck an item in under everything else. Creatures that come back, and new ones, go here. */
export function tuckItem(db, sack, item, out = []) {
  if (whyNot(db, sack, item, out)) return false;
  hand(db, sack);
  sack.items.push(item);
  return true;
}

export function removeItem(sack, item) {
  const i = sack.items.indexOf(item), k = sack.hand.indexOf(item);
  if (i >= 0) sack.items.splice(i, 1);
  if (k >= 0) sack.hand[k] = null;
  return i >= 0;
}

/** Put a creature from the hand back under the pile, to get to the next one. */
export function stow(db, sack, slot) {
  const item = hand(db, sack)[slot], below = pile(sack);
  if (!item || !below.length) return null;
  sack.hand[slot] = null;
  reorder(sack, [...below, item]);
  return item;
}

/** How long the next creature needs to climb up: longer for heavy ones, much longer without fuel. */
export function drawTime(db, sack, item) {
  const S = db.tuning.sack;
  if (sack.drawSeconds) return sack.drawSeconds;
  return (S.drawBase + S.drawPerWeight * itemWeight(item)) * (sack.fuel > 0 ? 1 : S.hungryDraw);
}

/** Refill the hand, one slot at a time. Returns the creature that arrived in this step, or null. */
export function stepHand(db, sack, dt) {
  const slots = hand(db, sack), next = pile(sack)[0], slot = slots.indexOf(null);
  if (!next || slot < 0) { sack.draw = null; return null; }
  if (!sack.draw || slots[sack.draw.slot]) { const total = drawTime(db, sack, next); sack.draw = { slot, left: total, total }; }
  sack.draw.left -= dt;
  if (sack.draw.left > 0) return null;
  sack.fuel = Math.max(0, sack.fuel - db.tuning.sack.fuelPerWeight * itemWeight(next));
  slots[sack.draw.slot] = next;
  sack.draw = null;
  reorder(sack, sack.items.filter((it) => !slots.includes(it)));
  return next;
}

/** How alike a material and a creature are, if it is enough for one to feed the other; else 0. */
export function materialSuits(db, materialId, card) {
  const s = cosine(db.materials[materialId].composition, card.composition);
  return s >= db.tuning.decoder.feedSimilarity ? s : 0;
}
/** The material the sack would like best: the one most of its creatures are like, then the most plentiful. */
export function bestFuel(db, sack) {
  let best = null, top = -1;
  for (const [id, n] of Object.entries(sack.materials)) {
    if (!(n > 0)) continue;
    const score = sack.items.filter((it) => materialSuits(db, id, it.card) > 0).length * 100 + n;
    if (score > top) { top = score; best = id; }
  }
  return best;
}
/**
 * Feed the sack one portion of a material: fuel, a little health for everyone, and energy for the
 * creatures that are like it. Returns { charged: items now full of energy } or null.
 */
export function feedSack(db, sack, materialId) {
  const S = db.tuning.sack;
  if (!(sack.materials[materialId] > 0)) return null;
  sack.materials[materialId] -= 1;
  sack.materialWeight = Math.max(0, sack.materialWeight - db.materials[materialId].weight);
  sack.fuel = Math.min(fuelMax(db, sack), sack.fuel + S.fuelPerPortion);
  const charged = [];
  for (const it of sack.items) {
    heal(db, it.rt, it.rt.maxHp * S.feedHeal);
    const like = materialSuits(db, materialId, it.card);
    if (like > 0 && addEnergy(db, it.rt, S.feedEnergy * like)) charged.push(it);
  }
  return { charged };
}

/** Taking a hit or a reaction inside shuffles the pile: random swaps of neighbours. The hand stays. */
export function shuffle(sack, rng, swaps) {
  const below = pile(sack), n = below.length;
  let last = -1;
  for (let k = 0; k < swaps && n > 1; k++) {
    let i = rng.int(0, n - 2);
    if (i === last && n > 2) i = (i + 1) % (n - 1); // never undo the swap just made
    last = i;
    [below[i], below[i + 1]] = [below[i + 1], below[i]];
  }
  reorder(sack, below);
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
  const damage = (it, full) => { const amount = full * S.reactionScale; dealDamage(it.rt, amount); hurt.set(it, (hurt.get(it) || 0) + amount); };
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
 * Advance the sack: the hand, statuses, healing, feeding, agitation and containment.
 * Returns outcomes for the sim and the HUD:
 *   { type: 'reaction', effect, name, other, hurt, lost }   a reaction fired inside the sack
 *   { type: 'eaten', predator, prey }                        a predator ate its neighbour
 *   { type: 'escape', item, reason }                         a creature got out (the sim puts it in the world)
 *   { type: 'payoff', id, name } / { type: 'copy', item }    charged up inside the sack / Multiply made a copy
 */
export function stepSack(db, sack, dt, rng) {
  const S = db.tuning.sack, outcomes = [];
  sack.deployCd = Math.max(0, sack.deployCd - dt);
  const up = stepHand(db, sack, dt);
  if (up) outcomes.push({ type: 'drawn', name: up.card.name });
  const fed = sack.fuel > 0;

  // Runtime state keeps ticking in the sack.
  for (const it of sack.items.slice()) {
    if (fed && it.rt.hp < it.rt.maxHp) heal(db, it.rt, it.rt.maxHp * S.restHeal * dt);
    tickRuntime(db, it.rt, dt);
    tickBuffs(db, it.rt, dt);
    if (it.rt.dead) { removeItem(sack, it); outcomes.push({ type: 'died', name: it.card.name }); }
  }

  // Neighbours: feeding, then agitation.
  const E = db.tuning.energy, items = sack.items;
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
    if (cause && !fed) a.agitation += dt / S.agitationSeconds;
    else a.agitation = Math.max(0, a.agitation - dt / S.agitationDecaySeconds);
    // Containment: creatures stronger than the sack slowly work their way out.
    const excess = a.card.intensity - containment(db, sack);
    a.escape = excess > 0 ? a.escape + (excess * dt) / S.escapeSeconds : Math.max(0, a.escape - dt / S.escapeSeconds);
  }

  // Meters that filled: the event happens.
  for (const a of items.slice()) {
    if (!sack.items.includes(a)) continue;
    if (a.escape >= 1) {
      a.escape = 0; removeItem(sack, a);
      outcomes.push({ type: 'escape', item: a, reason: 'containment' });
      continue;
    }
    if (a.agitation < 1) continue;
    a.agitation = 0;
    // Check the cause still holds: an earlier event this step may have removed it.
    const now = sack.items, i = now.indexOf(a);
    let cause = null;
    for (const b of [now[i - 1], now[i + 1]]) {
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
