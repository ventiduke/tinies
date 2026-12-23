// Energy and payoffs. Creatures collect energy from sources like themselves ("like feeds
// like") and from eating prey; when full they get a payoff set by their dominant fundamental.

import { clamp } from './vec.js';
import { heal } from './combat.js';

/** How much of the full rate a source gives at a surface distance: full when touching, partial within range. */
export function proximity(db, d) {
  if (d <= db.tuning.combat.contactRange) return 1;
  return clamp(1 - d / db.tuning.energy.nearRange, 0, 1);
}

/** Add energy; returns true when the creature is now full. */
export function addEnergy(db, rt, amount) {
  const cap = rt.card.energyCapacity;
  if (rt.dead || !(cap > 0) || !rt.card.payoff) return false;
  rt.energy = Math.min(cap, rt.energy + amount);
  return rt.energy >= cap - 1e-9;
}

/**
 * Spend a full energy bar on the creature's payoff. Returns the payoff id.
 * Multiply needs the world (it makes a copy), so the sim finishes that one.
 */
export function applyPayoff(db, rt) {
  const id = rt.card.payoff;
  rt.energy = 0;
  applyBuff(db, rt, id);
  return id;
}

/** Start a buff by effect id. Shared by payoffs and by the eat effects the player gets. */
export function applyBuff(db, rt, id) {
  const P = db.effects[id].params;
  if (id === 'chargedAttack') {
    rt.buffs.chargedAttack = true; // until used
  } else if (id === 'grow') {
    if (!(rt.buffs.grow > 0)) {
      const base = rt.maxHp;
      rt.maxHp = base * P.healthMult;
      rt.hp += rt.maxHp - base;
      rt.shield += base * P.shieldFraction;
    }
    rt.buffs.grow = P.seconds;
  } else if (id === 'cloak') {
    rt.buffs.cloak = P.seconds;
  } else if (id === 'haste') {
    rt.buffs.haste = P.seconds;
  } else if (id === 'shield') {
    rt.shield += rt.maxHp * P.shieldFraction;
  } else if (id === 'heal') {
    heal(db, rt, rt.maxHp * P.healFraction);
  }
}

/** Count down timed payoffs; undo Grow when it ends. */
export function tickBuffs(db, rt, dt) {
  const b = rt.buffs;
  if (b.grow > 0) {
    b.grow -= dt;
    if (b.grow <= 0) {
      delete b.grow;
      rt.maxHp /= db.effects.grow.params.healthMult;
      rt.hp = Math.min(rt.hp, rt.maxHp);
      rt.shield = Math.min(rt.shield, rt.maxShield);
    }
  }
  if (b.cloak > 0) { b.cloak -= dt; if (b.cloak <= 0) delete b.cloak; }
  if (b.haste > 0) { b.haste -= dt; if (b.haste <= 0) delete b.haste; }
}

/** Apply payoff buffs to an outgoing hit. Attacking spends a Charged attack and breaks Cloak. */
export function empowerHit(db, rt, hit) {
  const b = rt.buffs;
  if (b.grow > 0) hit.damage *= db.effects.grow.params.damageMult;
  if (b.chargedAttack) {
    hit.damage *= db.effects.chargedAttack.params.damageMult;
    hit.full = true; // applies its status at full strength
    hit.charged = true;
    delete b.chargedAttack;
  }
  if (b.cloak > 0) delete b.cloak;
  return hit;
}

/** Multiply for a swarm: add half its base size in units, up to the cap. Returns units added. */
export function multiplySwarm(db, rt) {
  const n = rt.card.body.swarmSize, unit = rt.card.stats.health / n;
  const cap = n * db.effects.multiply.params.swarmCapMult;
  const add = Math.max(0, Math.min(Math.ceil(n / 2), cap - Math.round(rt.maxHp / unit)));
  rt.maxHp += add * unit;
  rt.hp += add * unit;
  return add;
}

export const sizeMultiplier = (rt) => (rt.buffs.grow > 0 ? 1.25 : 1) * (rt.scale || 1);
export const isCloaked = (rt) => rt.buffs.cloak > 0;
