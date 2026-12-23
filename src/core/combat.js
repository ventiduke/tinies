// Combat rules: runtime state, hits, statuses and the reaction check. Pure functions over
// runtime objects; nothing here knows about positions. World effects of a reaction (blast
// radius, chains, clouds) are applied by the sim, which calls resolveHit() and reads the result.

import { add, scale, sum, composition, dist } from './vec.js';
import { typeMultiplier } from './decoder.js';

/** Runtime state for one run: health, shield, energy, statuses. Never touches the variant. */
export function createRuntime(db, card) {
  return {
    card,
    hp: card.stats.health,
    maxHp: card.stats.health,
    shield: card.stats.shield,
    maxShield: card.stats.shield,
    energy: 0,
    statuses: {},   // effect id -> { strength 0..1, time remaining }
    suppressed: {}, // innate status id -> seconds until it comes back
    stun: 0,
    frozenLock: 0,
    reactionCd: 0,
    sinceDamage: 1e9,
    buffs: {},
    dead: false,
  };
}

/** Swap in a re-decoded card (the debug lab edits vectors live), keeping health in proportion. */
export function setCard(rt, card) {
  const ratio = rt.maxHp > 0 ? rt.hp / rt.maxHp : 1;
  rt.card = card;
  rt.maxHp = card.stats.health;
  rt.hp = Math.max(rt.dead ? 0 : 0.01, ratio * rt.maxHp);
  rt.maxShield = card.stats.shield;
  rt.shield = Math.min(rt.shield, rt.maxShield);
}

const isInnate = (rt, id) => rt.card.permanentStatuses.includes(id);

/** Strength of one status on a target; innate permanent statuses count as 1.0 unless suppressed. */
export function statusStrength(rt, id) {
  if (isInnate(rt, id)) return rt.suppressed[id] > 0 ? 0 : 1;
  return rt.statuses[id] ? rt.statuses[id].strength : 0;
}

/** Every active status as { id, strength, innate }. */
export function activeStatuses(rt) {
  const out = [];
  for (const id of rt.card.permanentStatuses) {
    if (!(rt.suppressed[id] > 0)) out.push({ id, strength: 1, innate: true });
  }
  for (const id of Object.keys(rt.statuses)) {
    if (!isInnate(rt, id)) out.push({ id, strength: rt.statuses[id].strength, innate: false });
  }
  return out;
}

function traitDurationMult(db, rt, id) {
  let m = 1;
  for (const t of rt.card.innateTraits) {
    const d = db.traits[t]?.statusDurationMult;
    if (d && d[id]) m *= d[id];
  }
  return m;
}

/**
 * Add strength to a status and refresh its duration. `gain` is reduced by the target's
 * status resistance. Innate statuses are already permanent, so applying them does nothing.
 */
export function applyStatus(db, rt, id, gain, { full = false } = {}) {
  if (rt.dead || isInnate(rt, id)) return null;
  const C = db.tuning.combat;
  let g = gain * (1 - rt.card.stats.statusResist);
  if (id === 'burning' && statusStrength(rt, 'oiled') > 0) g *= C.oiledBurnGainMult;
  const before = rt.statuses[id] ? rt.statuses[id].strength : 0;
  const strength = full ? 1 : Math.min(1, before + g);
  rt.statuses[id] = { strength, time: C.statusDuration * traitDurationMult(db, rt, id) };
  let froze = false;
  if (id === 'frozen' && strength >= 1 && before < 1) {
    rt.frozenLock = db.effects.frozen.params.freezeSeconds;
    froze = true;
  }
  return { id, strength, froze };
}

/** Remove a status. An innate one is suppressed for a while instead, then returns. */
export function removeStatus(db, rt, id) {
  if (isInnate(rt, id)) rt.suppressed[id] = db.tuning.combat.innateSuppressSeconds;
  else delete rt.statuses[id];
  if (id === 'frozen') rt.frozenLock = 0;
}

/** Shield absorbs damage first, then health. */
export function dealDamage(rt, amount) {
  if (rt.dead || amount <= 0) return { absorbed: 0, taken: 0, killed: false };
  const absorbed = Math.min(rt.shield, amount);
  rt.shield -= absorbed;
  const taken = Math.min(rt.hp, amount - absorbed);
  rt.hp -= taken;
  rt.sinceDamage = 0;
  if (rt.hp <= 1e-6) { rt.hp = 0; rt.dead = true; }
  return { absorbed, taken, killed: rt.dead };
}

export function heal(db, rt, amount) {
  if (rt.dead) return 0;
  for (const s of activeStatuses(rt)) if (db.effects[s.id].params?.blocksHealing) return 0;
  const healed = Math.min(rt.maxHp - rt.hp, amount);
  rt.hp += healed;
  return healed;
}

/** Advance timers and damage over time. Returns the damage-over-time dealt this step. */
export function tickRuntime(db, rt, dt) {
  if (rt.dead) return 0;
  const C = db.tuning.combat;
  rt.stun = Math.max(0, rt.stun - dt);
  rt.reactionCd = Math.max(0, rt.reactionCd - dt);
  if (rt.frozenLock > 0) {
    rt.frozenLock -= dt;
    if (rt.frozenLock <= 0) {
      rt.frozenLock = 0;
      if (rt.statuses.frozen) rt.statuses.frozen.strength = Math.min(rt.statuses.frozen.strength, C.frozenThawStrength);
    }
  }
  for (const id of Object.keys(rt.suppressed)) {
    rt.suppressed[id] -= dt;
    if (rt.suppressed[id] <= 0) delete rt.suppressed[id];
  }
  let dot = 0;
  for (const s of activeStatuses(rt)) {
    const dps = db.effects[s.id].params?.dps;
    // A creature is not hurt by its own nature (an Ember Mite does not burn itself down).
    if (dps && !s.innate) dot += dps * s.strength * dt;
  }
  for (const id of Object.keys(rt.statuses)) {
    rt.statuses[id].time -= dt;
    if (rt.statuses[id].time <= 0) delete rt.statuses[id];
  }
  rt.sinceDamage += dt;
  if (rt.maxShield > 0 && rt.sinceDamage >= C.shieldRegenDelay) rt.shield = rt.maxShield;
  if (dot > 0) {
    const since = rt.sinceDamage;
    const res = dealDamage(rt, dot);
    rt.sinceDamage = since; // damage over time does not hold the shield down by itself
    return res.taken + res.absorbed;
  }
  return 0;
}

/** Movement multiplier from statuses, stuns and freezes. */
export function speedMultiplier(db, rt) {
  if (rt.stun > 0 || rt.frozenLock > 0) return 0;
  let m = 1;
  for (const s of activeStatuses(rt)) {
    const sm = db.effects[s.id].params?.speedMult;
    if (sm && !s.innate) m *= sm;
  }
  if (rt.buffs.grow > 0) m *= db.effects.grow.params.speedMult;
  if (rt.buffs.haste > 0) m *= db.effects.haste.params.speedMult;
  return m;
}

export const canAct = (rt) => !rt.dead && rt.stun <= 0 && rt.frozenLock <= 0;

/**
 * A hit from a card. Every attack and every thrown-creature impact is one of these.
 * kind: 'melee' | 'ranged' | 'pulse' | 'impact'. damageScale is the throw charge for impacts.
 */
export function makeHit(db, card, { kind = card.body.attackStyle, damageScale = 1, full = false, sourceId = null } = {}) {
  const C = db.tuning.combat;
  const first = card.hitStatuses[0];
  return {
    kind,
    sourceId,
    damage: card.stats.damage * damageScale,
    attackerComp: card.composition,
    statusIds: card.hitStatuses.slice(),
    // Hit aspect: the attacker's hit-status anchor if it has one, otherwise its composition.
    aspect: first ? db.effects[first].anchor : card.composition,
    strength: Math.min(C.hitStrengthMax, C.hitStrengthPerIntensity * card.intensity),
    statusGain: C.statusGainPerHit,
    full,
  };
}

/** Touching a status zone (or a status carrier) counts as a hit with no damage. */
export function statusHit(db, statusId, strength, { kind = 'zone', sourceId = null } = {}) {
  return {
    kind, sourceId, damage: 0, attackerComp: null, statusIds: [statusId],
    aspect: db.effects[statusId].anchor, strength,
    statusGain: db.tuning.combat.statusGainPerHit * strength, full: false,
  };
}

/**
 * The reaction check. R = sum(anchor_s * strength_s) + aspect_hit * strength_hit, normalized
 * to a composition with its sum as intensity. The closest reaction whose radius contains the
 * point and whose minimum intensity is met fires. A target with no statuses never reacts.
 * Returns { reaction, composition, intensity, power } (reaction null when nothing fires), or null
 * when there were no statuses to react with. `power` is how far the strongest status had built
 * up: a target that has been prepared well pays out more.
 */
export function reactionCheck(db, statusList, hit) {
  if (!statusList.length) return null;
  let R = scale(hit.aspect, hit.strength);
  for (const s of statusList) R = add(R, scale(db.effects[s.id].anchor, s.strength));
  const intensity = sum(R);
  const comp = composition(R);
  let best = null, bestD = Infinity;
  for (const r of db.reactions) {
    const d = dist(comp, r.anchor);
    if (d <= r.radius && intensity >= r.minIntensity && d < bestD) { best = r; bestD = d; }
  }
  return { reaction: best, composition: comp, intensity, power: Math.max(...statusList.map((s) => s.strength)) ** db.tuning.combat.primedPower };
}

/**
 * Resolve one hit against a target, in the brief's order: evasion, type multiplier, innate
 * modifiers, shield then health, status application, reaction check.
 * The reaction check sums the statuses the target had before this hit (plus the hit itself);
 * the hit's own status is applied first so a firing reaction can remove it.
 */
export function resolveHit(db, target, hit, rng) {
  const result = {
    evaded: false, mult: 1, damage: 0, absorbed: 0, killed: false,
    applied: [], froze: false, reaction: null, reactionPoint: null,
  };
  if (target.dead) return result;

  // 1. Evasion. Zone and contact touches cannot be dodged, and neither can a held target.
  const dodgeable = hit.kind !== 'zone' && hit.kind !== 'contact' && canAct(target);
  if (dodgeable && rng.chance(target.card.stats.evasion)) { result.evaded = true; return result; }

  // 2. Type multiplier. 3. Innate modifiers.
  if (hit.damage > 0) {
    let dmg = hit.damage;
    if (hit.attackerComp) { result.mult = typeMultiplier(db, hit.attackerComp, target.card.composition); dmg *= result.mult; }
    if (hit.kind === 'melee' || hit.kind === 'impact') {
      for (const t of target.card.innateTraits) dmg *= db.traits[t]?.meleeDamageTaken ?? 1;
    }
    // 4. Shield first, then health.
    const d = dealDamage(target, dmg);
    result.damage = d.taken; result.absorbed = d.absorbed; result.killed = d.killed;
  }

  // 5. Status application.
  const before = activeStatuses(target);
  for (const id of hit.statusIds) {
    const a = applyStatus(db, target, id, hit.statusGain, { full: hit.full });
    if (a) { result.applied.push(a); if (a.froze) result.froze = true; }
  }

  // 6. Reaction check, against what the target carried before this hit.
  if (target.reactionCd <= 0 && !hit.noReaction) {
    const check = reactionCheck(db, before, hit);
    if (check) {
      result.reactionPoint = { composition: check.composition, intensity: check.intensity, power: check.power };
      if (check.reaction) {
        result.reaction = check.reaction;
        for (const id of check.reaction.removes) removeStatus(db, target, id);
        target.reactionCd = db.tuning.combat.reactionCooldown;
      }
    }
  }
  return result;
}
