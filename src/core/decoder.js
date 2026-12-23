// The decoder: Decode(species, variant) -> Card. Pure functions over the database.
//
// A creature is an authored species (never changes) plus a variant (an offset that only
// evolution moves). Its card is decoded from both: stats come from the body plan scaled by
// the composition and intensity, and effects come from a radial basis function network
// whose centres (effect anchors) are hand placed in data/effects.json.

import {
  FUNDS, FUND_INDEX, sum, add, scale, dist, cosine, composition, dominant, dominantIndex,
  nonNegative, clamp, smoothstep,
} from './vec.js';

// Type cycle: Light -> Null -> Soul -> Matter -> Light. Rows attack, columns defend (N, L, M, S).
export const TYPE_MATRIX = [
  [0, -1, 0, +1], // Null beats Soul, loses to Light
  [+1, 0, -1, 0], // Light beats Null, loses to Matter
  [0, +1, 0, -1], // Matter beats Light, loses to Soul
  [-1, 0, +1, 0], // Soul beats Matter, loses to Null
];
// BEATS[f] is the fundamental that f is strong against; BEATEN_BY[f] is what beats f.
export const BEATS = { N: 'S', L: 'N', M: 'L', S: 'M' };
export const BEATEN_BY = { S: 'N', N: 'L', L: 'M', M: 'S' };

const PAYOFF_BY_DOMINANT = { L: 'chargedAttack', M: 'grow', N: 'cloak', S: 'multiply' };

/** A fresh, unevolved variant of a species. */
export function baseVariant(species) {
  return { speciesId: species.id, offset: [0, 0, 0, 0], acquired: [], generation: 0, name: species.name };
}

/** Per-fundamental floors and ceilings on composition shares, merged over innate traits. */
export function constraintsFor(db, species) {
  const min = [0, 0, 0, 0], max = [1, 1, 1, 1];
  for (const id of species.traits) {
    const c = db.traits[id].constraint;
    if (!c) continue;
    for (const f of Object.keys(c)) {
      const i = FUND_INDEX[f];
      if (c[f].min != null) min[i] = Math.max(min[i], c[f].min);
      if (c[f].max != null) max[i] = Math.min(max[i], c[f].max);
    }
  }
  return { min, max };
}

/**
 * Clamp a composition to floors and ceilings and renormalize so shares still add up to 1.
 * Violated shares are pinned to their bound and the rest are rescaled proportionally;
 * this repeats until nothing is violated. Whatever the clamp removes is lost.
 */
export function clampComposition(comp, min, max) {
  const c = comp.slice();
  const pinned = [false, false, false, false];
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (let i = 0; i < 4; i++) {
      if (pinned[i]) continue;
      if (c[i] < min[i] - 1e-12) { c[i] = min[i]; pinned[i] = true; changed = true; }
      else if (c[i] > max[i] + 1e-12) { c[i] = max[i]; pinned[i] = true; changed = true; }
    }
    let pinnedSum = 0, freeSum = 0, freeCount = 0;
    for (let i = 0; i < 4; i++) {
      if (pinned[i]) pinnedSum += c[i]; else { freeSum += c[i]; freeCount++; }
    }
    if (freeCount === 0) break;
    const target = Math.max(0, 1 - pinnedSum);
    for (let i = 0; i < 4; i++) {
      if (pinned[i]) continue;
      c[i] = freeSum > 1e-12 ? (c[i] * target) / freeSum : target / freeCount;
    }
    if (!changed) break;
  }
  return c;
}

/** Effective vector = species base + variant offset, clamped to innate constraints, renormalized. */
export function effectiveVector(db, species, variant) {
  const base = scale(species.composition, species.intensity);
  const raw = nonNegative(add(base, variant ? variant.offset : [0, 0, 0, 0]));
  const intensity = Math.max(sum(raw), 0.05);
  const { min, max } = constraintsFor(db, species);
  const comp = clampComposition(composition(raw), min, max);
  return { composition: comp, intensity, vector: scale(comp, intensity) };
}

/** a_e = exp(-|c - anchor|^2 / (2 r^2)) * smoothstep(Imin, Imin + w, I) */
export function affinity(db, effect, comp, intensity) {
  if (!effect.anchor) return 0;
  const d = dist(comp, effect.anchor);
  const gate = smoothstep(effect.minIntensity, effect.minIntensity + db.tuning.decoder.intensitySmoothWidth, intensity);
  return Math.exp(-(d * d) / (2 * effect.radius * effect.radius)) * gate;
}

/** Affinity for every anchored effect, as { effectId: value }. */
export function affinities(db, comp, intensity) {
  const out = {};
  for (const e of db.effectList) if (e.anchor) out[e.id] = affinity(db, e, comp, intensity);
  return out;
}

function strongest(db, list, aff) {
  let best = null;
  for (const e of list) {
    const a = aff[e.id];
    if (a >= db.tuning.decoder.affinityThreshold && (!best || a > aff[best.id])) best = e;
  }
  return best ? best.id : null;
}

/** mult = clamp(1 + k * aT C d, min, max), attacker composition a, defender composition d. */
export function typeMultiplier(db, a, d) {
  const t = db.tuning.combat;
  let x = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) x += a[i] * TYPE_MATRIX[i][j] * d[j];
  return clamp(1 + t.typeStrength * x, t.typeMin, t.typeMax);
}

const PURE = FUNDS.map((_, i) => [0, 1, 2, 3].map((j) => (i === j ? 1 : 0)));

/**
 * Fundamentals this composition hits hard, and fundamentals that hit it hard, strongest first.
 * Blended compositions get blended (often mild) matchups, so the single best and worst
 * matchups are always listed when they are above 1 at all; others need the card threshold.
 */
export function matchups(db, comp) {
  const th = db.tuning.decoder.cardMatchupThreshold;
  const out = FUNDS.map((f, i) => [f, typeMultiplier(db, comp, PURE[i])]).sort((x, y) => y[1] - x[1]);
  const inc = FUNDS.map((f, i) => [f, typeMultiplier(db, PURE[i], comp)]).sort((x, y) => y[1] - x[1]);
  const pick = (l) => l.filter(([, m], i) => m >= th || (i === 0 && m > 1.001)).map((x) => x[0]);
  return {
    strongAgainst: pick(out), weakAgainst: pick(inc),
    outgoing: Object.fromEntries(out), incoming: Object.fromEntries(inc),
  };
}

function pip(value, [lo, hi]) {
  if (value <= 0) return 0;
  return clamp(1 + Math.round((4 * (value - lo)) / (hi - lo)), 1, 5);
}

/** Decode(species, variant) -> Card. */
export function decode(db, species, variant = baseVariant(species)) {
  const T = db.tuning.decoder;
  const { composition: c, intensity: I, vector } = effectiveVector(db, species, variant);
  const [N, L, M, S] = c;
  const b = species.body;
  const root = Math.sqrt(I);
  const traits = species.traits.map((id) => db.traits[id]);

  const stats = {
    speed: b.speed * (1 + T.speedPerLight * L + T.speedPerMatter * M),
    health: b.health * (1 + T.healthPerMatter * M) * root,
    damage: b.damage * (1 + T.damagePerLight * L + T.damagePerSoul * S) * root,
    shield: b.shield * (1 + T.shieldPerMatter * M),
    attackRate: b.attackRate,
    range: b.range,
    evasion: T.evasionPerNull * N,
    statusResist: T.statusResistPerNull * N,
    size: b.size,
    weight: b.weight * I,
  };
  const P = db.tuning.pips;
  const pips = {
    speed: pip(stats.speed, P.speed), health: pip(stats.health, P.health), shield: pip(stats.shield, P.shield),
    damage: pip(stats.damage, P.damage), range: pip(stats.range, P.range),
  };

  const aff = affinities(db, c, I);
  const acquired = variant.acquired || [];
  const acquiredEffects = acquired.map((id) => db.effects[id]).filter(Boolean);

  // What its hits apply: the strongest Status- or Control-kind effect, plus acquired ones.
  const hitStatus = strongest(db, db.statusEffects, aff);
  const hitStatuses = [];
  if (hitStatus) hitStatuses.push(hitStatus);
  for (const e of acquiredEffects) {
    if ((e.kind === 'status' || e.kind === 'control') && !hitStatuses.includes(e.id)) hitStatuses.push(e.id);
  }
  // Eat effect: the strongest Self-kind effect, else an acquired one.
  let eatEffect = strongest(db, db.selfEffects, aff);
  if (!eatEffect) { const e = acquiredEffects.find((x) => x.kind === 'self'); if (e) eatEffect = e.id; }

  const permanentStatuses = traits.map((t) => t.permanentStatus).filter(Boolean);
  // Eating it also gives the player its hit status or innate status.
  const eatStatus = hitStatuses[0] || permanentStatuses[0] || null;

  const dom = dominant(c);
  const payoff = species.payoffOverride || variant.payoffOverride || PAYOFF_BY_DOMINANT[dom];

  // Like feeds like: status vectors similar enough to its own composition.
  const feedSimilarity = {};
  for (const e of db.statusEffects) { const s = cosine(c, e.anchor); if (s >= T.feedSimilarity) feedSimilarity[e.id] = s; }
  const feedsOn = db.statusEffects
    .filter((e) => cosine(c, e.anchor) >= T.feedSimilarity)
    .sort((x, y) => cosine(c, y.anchor) - cosine(c, x.anchor))
    .map((e) => e.id);

  const { strongAgainst, weakAgainst, incoming, outgoing } = matchups(db, c);
  const isPredator = traits.some((t) => t.predator);
  const locomotion = traits.reduce((loc, t) => t.locomotion || loc, b.locomotion);

  return {
    speciesId: species.id,
    name: variant.name || species.name,
    speciesName: species.name,
    generation: variant.generation || 0,
    faction: species.faction,
    composition: c,
    intensity: I,
    vector,
    dominant: dom,
    body: { locomotion, attackStyle: b.attackStyle, swarmSize: b.swarmSize },
    move: species.move || null, // its signature move: part of the body plan, so it never evolves
    stats,
    pips,
    hitStatus,
    hitStatuses,
    eatEffect,
    eatStatus,
    payoff,
    feedsOn,
    feedSimilarity,
    isPredator,
    strongAgainst,
    weakAgainst,
    matchups: { incoming, outgoing },
    permanentStatuses,
    innateTraits: species.traits.slice(),
    acquiredTraits: acquired.slice(),
    drives: {
      aggression: (b.aggression ?? 1) * (1 + T.aggressionPerLight * L + T.aggressionPerNull * N),
      loyalty: (b.loyalty ?? 1) * (1 + T.loyaltyPerMatter * M + T.loyaltyPerSoul * S),
      pull: T.basePull * (1 + T.pullPerSoul * S),
      fear: T.baseFear * (1 + T.fearPerSoul * S),
    },
    energyCapacity: db.tuning.energy.capacityPerIntensity * I,
    affinities: aff,
  };
}

/** The player is not decoded from a species, but exposes the same card fields combat needs. */
export function playerCard(db) {
  const p = db.tuning.player;
  const c = composition(p.composition);
  const T = db.tuning.decoder;
  return {
    speciesId: 'player', name: 'You', speciesName: 'Player', generation: 0, faction: 'player',
    composition: c, intensity: p.intensity, vector: scale(c, p.intensity), dominant: FUNDS[dominantIndex(c)],
    body: { locomotion: 'walk', attackStyle: 'none', swarmSize: 1 },
    move: null,
    stats: {
      speed: p.walkSpeed, health: p.health, damage: 0, shield: 0, attackRate: 0, range: 0,
      evasion: 0, statusResist: T.statusResistPerNull * c[0], size: p.radius, weight: 0,
    },
    pips: {}, hitStatus: null, hitStatuses: [], eatEffect: null, eatStatus: null, payoff: null,
    feedsOn: [], feedSimilarity: {}, isPredator: false, strongAgainst: [], weakAgainst: [], permanentStatuses: [],
    innateTraits: [], acquiredTraits: [],
    drives: { aggression: 0, loyalty: 0, pull: 0, fear: 0 },
    energyCapacity: 0, affinities: {},
  };
}
