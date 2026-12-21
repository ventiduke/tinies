// Seeded RNG service (mulberry32). Everything random in the sim draws from one of these,
// so a run can be replayed from its seed and tests can use fixed seeds.

export function createRng(seed = 1) {
  let state = seed >>> 0;
  const rng = {
    get seed() { return seed; },
    /** Uniform float in [0, 1). */
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(lo, hi) { return lo + (hi - lo) * rng.next(); },
    int(lo, hi) { return lo + Math.floor(rng.next() * (hi - lo + 1)); },
    chance(p) { return rng.next() < p; },
    pick(list) { return list[Math.floor(rng.next() * list.length)]; },
    /** Standard normal via Box-Muller. */
    normal() {
      const u = Math.max(rng.next(), 1e-12), v = rng.next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    /** A child stream that does not disturb this one's sequence beyond one draw. */
    fork() { return createRng(Math.floor(rng.next() * 4294967296)); },
    getState() { return state; },
    setState(s) { state = s >>> 0; },
  };
  return rng;
}
