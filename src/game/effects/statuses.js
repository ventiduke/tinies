// How each status looks on a creature. Each has its own shape and movement, so it can be told apart
// without colour, and more strength means more pieces. Everything follows from the time.

import { speck } from '../scenery/kit.js';

const fract = (x) => x - Math.floor(x), GOLD = 2.399963;

/**
 * Draws one status. `b` is the body: { x, y, z, r, h, yaw, seed, spots, held }, where `spots` are the
 * places of a swarm's members and `held` is true while it is frozen solid. `k` is the strength, 0 to 1.
 */
export function drawStatus(D, id, k, b, t) {
  const make = LOOKS[id]; if (!make) return;
  const n = b.spots.length;
  /** Where piece `i` sits: around one body, or shared out over a swarm. */
  const at = (i, out, turn = 0) => { const s = b.spots[i % n], a = i * GOLD + b.seed + turn; return [b.x + s[0] + Math.sin(a) * b.r * out, b.z + s[1] + Math.cos(a) * b.r * out, a]; };
  make(D, k, b, t, at);
}
const count = (k, low, high) => Math.round(low + (high - low) * k);

const LOOKS = {
  burning(D, k, b, t, at) {
    const n = count(k, 2, 9);
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i, 0.55 * Math.sqrt((i + 0.4) / n)), beat = 0.72 + 0.28 * Math.sin(t * (9 + i) + i * 2) , s = b.f * (0.62 + 0.3 * speck(i, 3)) * (0.7 + 0.5 * k);
      D.draw('flame', x, b.y + b.h * 0.68, z, [s * 0.75, s * 1.5 * beat, s * 0.75], i % 3 === 0 ? '#ffd34d' : i % 3 === 1 ? '#ff7a1a' : '#ff4a1c', [Math.sin(t * 6 + i) * 0.16, t * 1.5 + i, Math.cos(t * 5 + i) * 0.16]);
      if (i % 3 === 0) { const f = fract(t * 0.8 + i * 0.31); D.draw('ball', x + Math.sin(t * 3 + i) * 0.1, b.y + b.h * 0.9 + f * 0.9, z, 0.035 * (1 - f), '#ffb03a'); }
    }
    D.glow(b.x, b.y + b.h * 0.9, b.z, b.r * 1.5 + 0.5, '#ff6a1a', 0.22 + 0.2 * k + 0.05 * Math.sin(t * 13));
  },
  wet(D, k, b, t, at) {
    const n = count(k, 2, 11);
    for (let i = 0; i < n; i++) {
      const f = fract(t * 0.85 + i * 0.377), [x, z] = at(i + Math.floor(t * 0.85 + i * 0.377) * 3, 1.08), y = b.y + b.h * 0.72 * (1 - f * f);
      if (f < 0.88) D.draw('drop', x, y, z, 0.13 + 0.07 * k, i % 2 ? '#8fd6ff' : '#3aa0ff'); else D.draw('hoop', x, 0.05, z, (f - 0.88) * 2.2, '#a5dcff', null, (1 - f) * 7);
    }
  },
  charged(D, k, b, t, at) {
    const n = count(k, 2, 6);
    for (let i = 0; i < n; i++) {
      const beat = Math.floor(t * 9 + i * 0.37), q = speck(beat, i, 1); if (q < 0.25) continue;
      const [x, z, a] = at(i + beat * 5, 0.85), s = (0.26 + 0.18 * speck(beat, i, 2)) * (0.8 + 0.5 * k) * Math.min(1, b.f / 0.3) * (k < 0.1 ? 0.6 : 1);
      D.draw('spark', x, b.y + b.h * (0.25 + 0.75 * speck(beat, i, 4)), z, s, i % 2 ? '#fff7b0' : '#ffe14a', [0, a, q * 6]);
    }
    D.glow(b.x, b.y + b.h * 0.6, b.z, b.r + 0.4, '#ffe14a', (0.1 + 0.14 * k) * (0.6 + 0.4 * speck(Math.floor(t * 12), b.seed)));
  },
  frozen(D, k, b, t, at) {
    const n = count(k, 3, 11);
    for (let i = 0; i < n; i++) {
      const [x, z, a] = at(i, 0.72), up = speck(i, 6), s = b.f * (0.4 + 0.85 * k) * (0.6 + 0.6 * speck(i, 5));
      D.draw('crystal', x, b.y + b.h * (0.08 + 0.6 * up), z, [s * 0.62, s, s * 0.62], i % 2 ? '#d8f6ff' : '#8fdcff', [0.95 - 0.7 * up, a, 0]);
    }
    if (b.held) for (const s of b.spots) D.draw('block', b.x + s[0], b.y - 0.02, b.z + s[1], [b.r * 2.3, b.h * 1.22, b.r * 2.3], '#a8e8ff', [0, b.yaw, 0], 0.5);
  },
  oiled(D, k, b, t, at) {
    const n = count(k, 2, 7);
    for (let i = 0; i < n; i++) { const f = fract(t * 0.42 + i * 0.41), [x, z] = at(i, 0.86); D.draw('drop', x, b.y + b.h * 0.6 * (1 - f * f * f), z, [0.12, 0.22 + 0.12 * (1 - f), 0.12], '#2b231a'); }
    D.draw('slick', b.x, 0.045, b.z, b.r * (1.15 + 0.5 * k) + 0.2, '#ffffff', [0, b.seed + t * 0.1, 0], 0.85);
  },
  sticky(D, k, b, t, at) {
    const n = count(k, 2, 7);
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i, 0.78), y = b.y + b.h * (0.25 + 0.5 * speck(i, 8)), s = b.f * 0.3 * (0.7 + 0.5 * speck(i, 9));
      D.draw('ball', x, y, z, [s, s * (0.85 + 0.1 * Math.sin(t * 2 + i)), s], i % 2 ? '#f0b62c' : '#d6941c');
      if (i % 2 === 0) { const [fx, fz] = at(i, 1.3); const mx = x + (fx - x) * 0.62, mz = z + (fz - z) * 0.62, my = y * 0.3; D.line([x, y, z], [mx, my, mz], 0.055, '#e3a526'); D.line([mx, my, mz], [fx, 0.02, fz], 0.075, '#d6941c'); D.draw('ball', mx, my, mz, 0.045, '#e3a526'); D.draw('ball', fx, 0.015, fz, [0.13, 0.05, 0.13], '#c98618'); }
    }
  },
  toxic(D, k, b, t, at) {
    const n = count(k, 2, 8);
    for (let i = 0; i < n; i++) {
      const q = t * 0.6 + i * 0.29, f = fract(q), [x, z] = at(i + Math.floor(q) * 3, 0.6), s = (0.07 + 0.08 * speck(i, Math.floor(q))) * (0.5 + f), y = b.y + b.h * 0.6 + f * 0.45;
      if (f < 0.9) { D.draw('puff', x + Math.sin(t * 2 + i) * 0.06, y, z, s, '#9be04f', null, 0.85); D.draw('ball', x + s * 0.35, y + s * 0.4, z + s * 0.3, s * 0.24, '#f0ffd0'); } else D.draw('jag', x, y, z, s * 1.4, '#c9f58a', [1.2, 0, 0], (1 - f) * 9);
    }
  },
  glowing(D, k, b, t, at) {
    D.glow(b.x, b.y + b.h * 0.6, b.z, b.r * 1.7 + 0.7, '#ffd36a', 0.3 + 0.22 * k);
    const n = count(k, 2, 6);
    for (let i = 0; i < n; i++) { const [x, z] = at(i, 1.15, t * 0.4), y = b.y + b.h * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2)); D.glow(x, y, z, 0.17, '#fff0a8', 0.9); D.draw('ball', x, y, z, 0.022, '#fffbe0'); }
  },
  lure(D, k, b, t) {
    for (let i = 0; i < 3; i++) { const f = fract(t * 0.55 + i / 3); D.draw('hoop', b.x, 0.07 + b.y * 0.2, b.z, (b.r + 0.15) + (1 - f) * (0.7 + 0.7 * k), '#ff8ad8', null, Math.min(1, f * 2.4) * 0.9); }
    for (let i = 0; i < 2; i++) { const f = fract(t * 0.5 + i / 2); D.draw('ball', b.x + Math.sin(f * 7 + i * 3) * b.r * 0.7, b.y + b.h + f * 0.6, b.z + Math.cos(f * 7 + i * 3) * b.r * 0.7, 0.06 * (1 - f), '#ffb0e6'); }
  },
  fear(D, k, b, t) {
    for (let i = 0; i < 3; i++) { const f = fract(t * 0.9 + i / 3); D.draw('jag', b.x, 0.07 + b.y * 0.2, b.z, (b.r + 0.1) + f * (0.8 + 0.8 * k), '#6a32f0', [0, i, 0], Math.min(1, (1 - f) * 1.6)); }
  },
};
