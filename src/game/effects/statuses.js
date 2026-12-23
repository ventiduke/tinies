// How each status looks on a creature. Each has its own shape and movement, so it can be told apart
// without colour, and more strength means more pieces. Everything follows from the time.

import { speck } from '../scenery/kit.js';
import { path } from './bursts.js';

const fract = (x) => x - Math.floor(x), GOLD = 2.399963;

/**
 * Draws one status. `b` is the body: { x, y, z, r, h, f, yaw, seed, spots, held }, where `spots` are the
 * places of a swarm's members and `held` is true while it is frozen solid. `k` is the strength, 0 to 1.
 */
export function drawStatus(D, floor, id, k, b, t) {
  const make = LOOKS[id]; if (!make) return;
  const n = b.spots.length;
  /** Where piece `i` sits: around one body, or shared out over a swarm. */
  const at = (i, out, turn = 0) => { const s = b.spots[i % n], a = i * GOLD + b.seed + turn; return [b.x + s[0] + Math.sin(a) * b.r * out, b.z + s[1] + Math.cos(a) * b.r * out, a]; };
  /** A spot on the skin, `up` from the ground (0) to the back (1): the higher, the closer to the middle. */
  const on = (i, up) => { const [x, z, a] = at(i, 0.86 * Math.sqrt(1 - 0.8 * up * up)); return [x, b.y + b.h * 0.68 * up, z, a]; };
  make(D, k, b, t, at, floor, on);
}
const count = (k, low, high) => Math.round(low + (high - low) * k);

const LOOKS = {
  burning(D, k, b, t, at) {
    const n = count(k, 2, 7), low = b.y + b.h * 0.6;
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i, 0.52 * Math.sqrt((i + 0.3) / n)), s = b.f * (0.85 + 0.35 * speck(i, 3)) * (0.75 + 0.5 * k);
      D.sprite('flame', x, low - 0.05, z, s * 0.62, s * 1.15, '#ffffff', { seed: i * 3.1 + b.seed, turn: Math.sin(t * 2.3 + i) * 0.12, pull: 0.12 });
    }
    for (let i = 0; i < count(k, 1, 7); i++) { const q = t * (0.55 + 0.2 * speck(i, 4)) + i * 0.31, f = fract(q), [x, z] = at(i + Math.floor(q) * 3, 0.5); D.sprite('ember', x + Math.sin(t * 3 + i * 2) * 0.12 * f, low + 0.25 + f * 1.25, z, 0.045 * (1 - f) + 0.012, 0.045 * (1 - f) + 0.012, '#ff8a2a', { fade: 1 - f * f }); }
    if (k > 0.3) for (let i = 0; i < 3; i++) { const q = t * 0.45 + i / 3, f = fract(q), [x, z] = at(i + Math.floor(q), 0.2); D.sprite('smoke', x + f * 0.15, low + b.f * 1.5 + f * 0.9, z, 0.12 + 0.3 * f, 0.12 + 0.3 * f, '#6b6260', { fade: 0.38 * Math.sin(f * 3.14), age: f, seed: i + Math.floor(q) * 1.7 }); }
    D.glow(b.x, low + 0.2, b.z, b.r * 1.5 + 0.5, '#ff7a2a', 0.16 + 0.16 * k + 0.03 * Math.sin(t * 13)); D.shine(b.x, low + 0.7, b.z, '#ffa552', (3 + 9 * k) * (0.88 + 0.12 * Math.sin(t * 17) * Math.sin(t * 7.3)));
  },
  wet(D, k, b, t, at, floor, on) {
    if (k > 0.1) floor.mark('wet', b.x, b.z, b.r * (0.95 + 0.45 * k) + 0.12, '#3aa0ff', { seed: b.seed, strength: 0.8 });
    for (let i = 0; i < count(k, 3, 16); i++) {
      const q = t * 0.8 + i * 0.377, f = fract(q), [x, high, z] = on(i + Math.floor(q) * 3, 0.35 + 0.5 * speck(i, 2)), s = 0.026 + 0.018 * speck(i, 5), dx = (x - b.x) * 0.25, dz = (z - b.z) * 0.25;
      if (f < 0.45) { const g = f / 0.45; D.sprite('drop', x, high * (1 - 0.2 * g * g), z, s * (0.5 + 0.5 * g), s * (0.6 + 0.8 * g), '#6fbdf5', { pull: 0.1 }); } // gathers and runs down
      else if (f < 0.8) { const g = (f - 0.45) / 0.35, y = high * 0.8 * (1 - g * g) + 0.03; D.sprite('drop', x + dx * g, y, z + dz * g, s * 0.9, s * (1.5 + 0.9 * g), '#6fbdf5', { pull: 0.1 }); } // falls
      else { const g = (f - 0.8) / 0.2; for (let j = 0; j < 5; j++) { const a = j * 1.257 + i, d = 0.03 + g * 0.14, y = 0.03 + 0.12 * Math.sin(g * 3.14); D.sprite('drop', x + dx + Math.sin(a) * d, y, z + dz + Math.cos(a) * d, 0.012, 0.015, '#bfe4ff', { fade: 1 - g }); } } // splashes
    }
    for (let i = 0; i < count(k, 4, 14); i++) { const [x, y, z] = on(i + 40, 0.3 + 0.7 * speck(i, 11)); D.sprite('drop', x, y, z, 0.02, 0.022, '#8fd0ff', { pull: 0.12 }); } // beads on the skin
  },
  charged(D, k, b, t, at) {
    for (let i = 0; i < count(k, 2, 6); i++) {
      const beat = Math.floor(t * 11 + i * 0.37), q = speck(beat, i, 1); if (q < 0.3) continue;
      const [x, z] = at(i + beat * 5, 0.95), [x2, z2] = at(i + beat * 5 + 2, 1.05), y = b.y + b.h * (0.2 + 0.85 * speck(beat, i, 4)), y2 = b.y + b.h * (0.2 + 0.9 * speck(beat, i, 5));
      path(D, [x, y, z], [x2, y2, z2], beat * 7 + i, 0.03 * (0.8 + 0.5 * k), '#ffd84a', 1, 3);
      if (q > 0.82) D.sprite('flash', x2, y2, z2, 0.2, 0.2, '#ffe58a', { seed: beat, pull: 0.2 });
    }
    if (k > 0.1 && speck(Math.floor(t * 7), b.seed) > 0.55) { const beat = Math.floor(t * 7), [x, z] = at(beat, 0.9), [x2, z2] = at(beat, 1.9); path(D, [x, b.y + b.h * 0.5, z], [x2, 0.03, z2], beat, 0.03, '#ffd84a', 0.9, 4); }
    D.glow(b.x, b.y + b.h * 0.6, b.z, b.r + 0.4, '#ffd84a', (0.07 + 0.1 * k) * (0.6 + 0.4 * speck(Math.floor(t * 12), b.seed))); D.shine(b.x, b.y + b.h + 0.4, b.z, '#ffe28a', 5 * k * speck(Math.floor(t * 12), b.seed, 2));
  },
  frozen(D, k, b, t, at, floor, on) {
    if (k > 0.1) floor.mark('rime', b.x, b.z, b.r * (1.2 + 0.7 * k) + 0.15, '#ffffff', { seed: b.seed, strength: 0.9 });
    for (let i = 0; i < count(k, 4, 15); i++) {
      const up = 0.08 + 0.88 * speck(i, 6), [x, y, z, a] = on(i, up), s = b.f * (0.4 + 0.8 * k) * (0.5 + 0.8 * speck(i, 5));
      D.draw('crystal', x, y - s * 0.12, z, [s * 0.8, s, s * 0.8], '#b4e4ff', [1.1 - 0.95 * up + 0.2 * (speck(i, 9) - 0.5), a, 0]);
    }
    for (let i = 0; i < count(k, 1, 5); i++) { const q = t * 0.3 + i * 0.29, f = fract(q), [x, z] = at(i + Math.floor(q) * 2, 0.8); D.sprite('smoke', x, b.y + b.h * 0.5 * (1 - f) + 0.12, z, 0.16 + 0.24 * f, 0.1 + 0.12 * f, '#e2f5ff', { fade: 0.32 * Math.sin(f * 3.14), age: f, seed: i + Math.floor(q) }); } // cold air sinking
    for (let i = 0; i < 4; i++) { const g = Math.max(0, Math.sin(t * 2.4 + i * 1.9)) ** 14; if (g > 0.05) { const [x, z] = at(i * 3, 0.85); D.sprite('flash', x, b.y + b.h * (0.3 + 0.6 * speck(i, 7)), z, 0.16 * g, 0.16 * g, '#ffffff', { pull: 0.25, seed: i }); } }
    if (b.held) for (const s of b.spots) D.draw('block', b.x + s[0], b.y + b.h * 0.42, b.z + s[1], [b.r * 1.45, b.h * 0.82, b.r * 1.45], '#b4e6ff', [0, b.yaw, 0], 0.72);
  },
  oiled(D, k, b, t, at, floor, on) {
    floor.mark('oiled', b.x, b.z, b.r * (1.15 + 0.5 * k) + 0.2, '#17120e', { seed: b.seed });
    for (let i = 0; i < count(k, 2, 8); i++) { // drips that run down the side, hang, and let go
      const f = fract(t * 0.34 + i * 0.41), run = Math.min(1, f / 0.65), [x, y0, z] = on(i, 0.85 - 0.45 * run), y = f < 0.65 ? y0 : y0 * (1 - ((f - 0.65) / 0.35) ** 2), s = 0.055 + 0.02 * speck(i, 3);
      D.draw('drip', x, y, z, [s, s * (f < 0.65 ? 1.5 : 1.15), s], '#17120e');
    }
    for (let i = 0; i < count(k, 3, 12); i++) { const up = 0.3 + 0.7 * speck(i, 8), [x, y, z, a] = on(i + 20, up), w = b.f * (0.24 + 0.2 * speck(i, 9)); D.draw('blob', x, y, z, [w * 1.2, w * (1.5 - 0.5 * up), w * 0.3], '#17120e', [-1.35 * up, a, 0]); } // a thin coat
  },
  sticky(D, k, b, t, at, floor, on) {
    if (k > 0.1) floor.mark('sticky', b.x, b.z, b.r * (1.05 + 0.4 * k) + 0.12, '#eba62a', { seed: b.seed });
    for (let i = 0; i < count(k, 3, 11); i++) { // a coat that runs down the sides
      const up = 0.25 + 0.75 * speck(i, 8), [x, y, z, a] = on(i, up), w = b.f * (0.24 + 0.22 * speck(i, 9)), slow = 0.08 * Math.sin(t * 0.9 + i);
      D.draw('blob', x, y - slow * w, z, [w * 1.15, w * (1.7 - 0.6 * up + slow), w * 0.34], '#eba62a', [-1.35 * up, a, 0]);
    }
    for (let i = 0; i < count(k, 1, 5); i++) { // strands to the ground, thinnest in the middle
      const [x, y, z] = on(i * 2 + 1, 0.6), [fx, fz] = at(i * 2 + 1, 1.3), sag = 0.12 + 0.03 * Math.sin(t * 1.4 + i);
      for (let j = 0; j < 14; j++) { const g = j / 13, w = 0.011 + 0.03 * (2 * g - 1) ** 4; D.draw('blob', x + (fx - x) * g, Math.max(0.01, y * (1 - g) - Math.sin(g * 3.14) * sag), z + (fz - z) * g, [w, Math.max(0.03, y / 11), w], '#eba62a'); }
    }
  },
  toxic(D, k, b, t, at) {
    for (let i = 0; i < count(k, 4, 13); i++) { const q = t * 0.38 + i * 0.21, f = fract(q), [x, z] = at(i + Math.floor(q), 0.95 - 0.3 * f); D.sprite('smoke', x, b.y + b.h * 0.12 + f * b.h * 0.95, z, b.f * (0.5 + 0.7 * f), b.f * (0.42 + 0.55 * f), i % 3 ? '#a3ad2c' : '#7f9a24', { fade: 0.62 * Math.sin(f * 3.14), age: f, seed: i * 1.3 + Math.floor(q) }); } // fumes that cling to it
    for (let i = 0; i < count(k, 1, 5); i++) {
      const q = t * 0.5 + i * 0.29, f = fract(q), [x, z] = at(i + Math.floor(q) * 3, 0.7), s = (0.025 + 0.06 * speck(i, Math.floor(q))) * (0.4 + 0.6 * Math.min(1, f * 2.2)), y = b.y + b.h * 0.4 + f * 0.6;
      if (f < 0.88) D.sprite('bubble', x + Math.sin(t * 2 + i) * 0.06, y, z, s * (1 + 0.06 * Math.sin(t * 9 + i)), s, '#c2d63c', { pull: 0.1 });
      else { const g = (f - 0.88) / 0.12; for (let j = 0; j < 5; j++) { const a = j * 1.257; D.sprite('ember', x + Math.sin(a) * s * (1 + g), y + Math.cos(a) * s * (1 + g), z, 0.014, 0.014, '#d4e86a', { fade: 1 - g }); } } // pops
    }
  },
  glowing(D, k, b, t, at) {
    D.glow(b.x, b.y + b.h * 0.6, b.z, b.r * 1.7 + 0.7, '#ffcf6a', 0.26 + 0.2 * k); D.shine(b.x, b.y + b.h + 0.6, b.z, '#ffd98a', 3 + 6 * k);
    for (let i = 0; i < count(k, 3, 9); i++) { const [x, z] = at(i, 1.0 + 0.4 * speck(i, 2), t * (0.25 + 0.2 * speck(i, 3))), y = b.y + b.h * (0.5 + 0.55 * Math.sin(t * 0.8 + i * 2)), s = 0.05 + 0.03 * speck(i, 4); D.sprite('ember', x, Math.max(0.05, y), z, s, s, '#ffd97a', { fade: 0.65 + 0.35 * Math.sin(t * 2 + i) }); }
  },
  lure(D, k, b, t, at, floor, on) {
    for (let i = 0; i < 3; i++) { const f = fract(t * 0.55 + i / 3); floor.mark('ring', b.x, b.z, (b.r + 0.12) + (1 - f) * (0.7 + 0.7 * k), '#ff8ad8', { strength: Math.min(1, f * 2.4) }); }
    for (let i = 0; i < count(k, 3, 9); i++) { const f = fract(t * 0.4 + i * 0.381), [x, z] = at(i, 0.4 + (1 - f) * 1.5, f * 2.2); D.sprite('ember', x, b.y + b.h * (0.25 + 0.75 * f), z, 0.055 * (1.1 - f), 0.055 * (1.1 - f), '#ff8ad8', { fade: Math.sin(f * 3.14) }); } // motes spiralling in
  },
  fear(D, k, b, t, at, floor, on) {
    floor.mark('fear', b.x, b.z, b.r + 0.35 + 0.6 * k, '#8a5cff', { seed: b.seed * 0.1 });
    for (let i = 0; i < count(k, 4, 14); i++) { const q = t * 0.7 + i * 0.31, f = fract(q), [x, z] = at(i + Math.floor(q), 0.7 + f * 1.2); D.sprite('wisp', x, b.y + b.h * 0.35 + f * 0.45, z, b.f * (0.3 + 0.5 * f), b.f * (0.35 + 0.6 * f), '#5b36b8', { fade: 0.95 * Math.sin(f * 3.14), age: f, seed: i + Math.floor(q) * 1.9 }); }
  },
};
