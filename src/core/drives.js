// Movement drives. Every creature and enemy scores four drives and follows the winner.
// Pure functions: the sim gathers what a creature can perceive and passes it in.

import { falloff } from './vec.js';

/** Leash: 0 within the inner distance, rising to midScore at mid, farScore at far and beyond. */
export function leash(D, d) {
  if (d <= D.leashInner) return 0;
  if (d <= D.leashMid) return (D.leashMidScore * (d - D.leashInner)) / (D.leashMid - D.leashInner);
  if (d <= D.leashFar) return D.leashMidScore + ((D.leashFarScore - D.leashMidScore) * (d - D.leashMid)) / (D.leashFar - D.leashMid);
  return D.leashFarScore;
}

/**
 * Score the four drives.
 * @param weights card.drives: { aggression, loyalty, pull, fear }
 * @param seen {
 *   hostiles:  [{ ref, d, visibility }]   things it can attack (visibility widens the range, e.g. Glowing)
 *   anchorDistance: number                distance to the player (creatures) or patrol point (enemies)
 *   attractors:[{ ref, d, strength, range }]  feed sources, prey, Lure sources (already boosted)
 *   threats:   [{ ref, d, strength, range }]  dangerous hostiles, Fear sources (already boosted)
 * }
 * @returns { attack, anchor, attract, repel } each { score, target }
 */
export function scoreDrives(db, weights, seen) {
  const D = db.tuning.drives;
  const best = (list, f) => {
    let top = { score: 0, target: null };
    for (const x of list) { const s = f(x); if (s > top.score) top = { score: s, target: x.ref }; }
    return top;
  };
  const attack = best(seen.hostiles, (h) => weights.aggression * falloff(h.d, D.attackRange * (h.visibility || 1)));
  const anchor = { score: weights.loyalty * leash(D, seen.anchorDistance), target: null };
  const attract = best(seen.attractors, (a) => weights.pull * a.strength * falloff(a.d, a.range || D.attractRange));
  const repel = best(seen.threats, (t) => weights.fear * t.strength * falloff(t.d, t.range || D.repelRange));
  return { attack, anchor, attract, repel };
}

/**
 * Pick the winning drive with hysteresis: switch only if a new score beats the current
 * drive's score by the hysteresis margin. Returns the drive name, or 'idle' if nothing scores.
 */
export function chooseDrive(db, current, scores) {
  const D = db.tuning.drives;
  let top = 'idle', topScore = D.idleScore;
  for (const name of ['attack', 'anchor', 'attract', 'repel']) {
    if (scores[name].score > topScore) { top = name; topScore = scores[name].score; }
  }
  if (current && current !== top && current !== 'idle' && scores[current]) {
    const cur = scores[current].score;
    if (cur > D.idleScore && topScore <= cur * (1 + D.hysteresis)) return current;
  }
  return top;
}
