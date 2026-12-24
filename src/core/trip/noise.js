// Rolling numbers for the shape of the land.

import { createRng } from '../rng.js';

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, k) => a + (b - a) * k;

/** Rolling numbers from about -1 to 1 that change gently over a distance of 1. */
export function noise2(seed) {
  const r = createRng(seed), N = 256, gx = new Float32Array(N), gz = new Float32Array(N), p = new Uint8Array(N * 2);
  for (let i = 0; i < N; i++) { const a = r.next() * Math.PI * 2; gx[i] = Math.cos(a); gz[i] = Math.sin(a); p[i] = i; }
  for (let i = N - 1; i > 0; i--) { const j = r.int(0, i), t = p[i]; p[i] = p[j]; p[j] = t; } for (let i = 0; i < N; i++) p[N + i] = p[i];
  return (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = i & 255, b = j & 255, b1 = (b + 1) & 255, fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10);
    const A = p[p[a] + b], B = p[p[a + 1] + b], C = p[p[a] + b1], D = p[p[a + 1] + b1], q = gx[A] * u + gz[A] * v, s = gx[B] * (u - 1) + gz[B] * v, t = gx[C] * u + gz[C] * (v - 1), w = gx[D] * (u - 1) + gz[D] * (v - 1), top = q + (s - q) * fu, low = t + (w - t) * fu;
    return 1.5 * (top + (low - top) * fv);
  };
}
