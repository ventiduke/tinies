// Four-fundamental vector math. A vector is [Null, Light, Matter, Soul].
// Pure functions, no engine or DOM references.

export const FUNDS = ['N', 'L', 'M', 'S'];
export const FUND_INDEX = { N: 0, L: 1, M: 2, S: 3 };
export const FUND_NAMES = { N: 'Null', L: 'Light', M: 'Matter', S: 'Soul' };
// Placeholder colours by fundamental (brief: Light yellow, Matter brown, Null indigo, Soul green).
export const FUND_COLORS = { N: '#5b4fd6', L: '#f2c230', M: '#9a6b3f', S: '#3fbf6a' };

export const sum = (v) => v[0] + v[1] + v[2] + v[3];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]];
export const scale = (v, k) => [v[0] * k, v[1] * k, v[2] * k, v[3] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export const len = (v) => Math.sqrt(dot(v, v));
export const dist = (a, b) => len(sub(a, b));
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const nonNegative = (v) => v.map((x) => Math.max(0, x));

/** Composition: amounts divided by their sum. A zero vector decodes to an even mix. */
export function composition(v) {
  const s = sum(v);
  if (s <= 1e-9) return [0.25, 0.25, 0.25, 0.25];
  return scale(v, 1 / s);
}

export function cosine(a, b) {
  const la = len(a), lb = len(b);
  if (la <= 1e-9 || lb <= 1e-9) return 0;
  return dot(a, b) / (la * lb);
}

/** Index of the largest share. Ties resolve to the earliest of N, L, M, S. */
export function dominantIndex(v) {
  let best = 0;
  for (let i = 1; i < 4; i++) if (v[i] > v[best] + 1e-12) best = i;
  return best;
}
export const dominant = (v) => FUNDS[dominantIndex(v)];

export function smoothstep(e0, e1, x) {
  if (e1 <= e0) return x >= e0 ? 1 : 0;
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** falloff(d, range) = clamp(1 - d / range, 0, 1) */
export const falloff = (d, range) => clamp(1 - d / range, 0, 1);
