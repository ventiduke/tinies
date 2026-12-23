// Areas with a status: what lies on the ground, and what stands or drifts in it. Everything is
// strongest at the edge and thin in the middle, so whoever stands in one is seen.

import { speck } from '../scenery/kit.js';
import { path } from './bursts.js';

const TAU = Math.PI * 2, fract = (x) => x - Math.floor(x);

export function drawZone(D, floor, z, color, t) {
  const R = z.radius, [x, , y] = z.pos, id = z.id, fade = Math.min(1, z.ttl / 1.2), wide = Math.round(6 + R * 4);
  const spot = (i, k) => { const a = i * 2.399963 + id; return [x + Math.sin(a) * R * k, y + Math.cos(a) * R * k, a]; };
  floor.mark(z.kind === 'mist' ? 'mist' : z.statusId, x, y, R, color, { seed: id * 7.3, strength: fade });
  const cloud = (n, tint, strong, low) => {
    // Uneven banks that drift: big soft ones low down, a few wisps above. Never an even ring.
    for (let i = 0; i < n; i++) {
      const a = i * 2.399963 + t * 0.06 * (i % 2 ? 1 : -0.7) + id, g = speck(id, i), out = R * (0.38 + 0.52 * Math.sqrt(speck(id, i, 4))), s = R * (0.3 + 0.32 * g), in_ = 1 - 0.55 * Math.max(0, 1 - out / (R * 0.6));
      D.sprite('smoke', x + Math.sin(a) * out, low * (0.8 + g) + 0.06 * Math.sin(t * 0.7 + i), y + Math.cos(a) * out, s * 1.25, s * 0.5, tint, { fade: strong * fade * (0.55 + 0.5 * g) * in_, age: 0.3 + 0.2 * Math.sin(t * 0.3 + i), seed: i * 1.7 + id, turn: 0.12 * Math.sin(t * 0.3 + i) });
    }
    for (let i = 0; i < n / 2; i++) { const q = t * 0.13 + i * 0.39, f = fract(q), [px, pz] = spot(i + Math.floor(q), 0.25 + 0.4 * speck(id, i, 3)); D.sprite('smoke', px, low + f * 0.7, pz, R * (0.18 + 0.2 * f), R * (0.1 + 0.1 * f), tint, { fade: strong * 0.45 * Math.sin(f * Math.PI) * fade, age: f, seed: i + Math.floor(q) }); }
  };
  if (z.kind === 'mist') return cloud(13, '#ffffff', 0.36, 0.24);
  const looks = {
    burning(i, px, pz) { // tall at the back and the sides, ankle-high in front, so whoever stands inside is seen
      const ex = D.eye.x - x, ez = D.eye.z - y, near = ((px - x) * ex + (pz - y) * ez) / (Math.hypot(ex, ez) * R), out = Math.hypot(px - x, pz - y) / R;
      const s = (0.2 + 0.32 * speck(id, i) ** 2) * (0.4 + 0.6 * fade) * (out < 0.6 ? 0.45 : 1) * (1 - 0.62 * Math.min(1, Math.max(0, near * 1.8 + 0.35)));
      for (let j = 0; j < 3; j++) { const w = s * [1, 0.75, 0.6][j], a = i * 1.9 + j * 2.1, o = j ? s * 0.8 : 0; D.sprite('flame', px + Math.sin(a) * o, 0, pz + Math.cos(a) * o, w * 1.05, w * (1.2 + 0.35 * Math.sin(t * 3 + i * 2 + j)), '#ffffff', { seed: i * 2.7 + id + j * 5.3, turn: 0.2 * Math.sin(t * 1.9 + i + j * 2) }); }
      if (i % 3 === 0) { const f = fract(t * 0.6 + i * 0.31); D.sprite('ember', px + Math.sin(t * 2 + i) * 0.15, 0.2 + f * 1.2, pz, 0.035 * (1.1 - f), 0.035 * (1.1 - f), '#ff8a2a', { fade: 1 - f }); }
    },
    frozen(i, px, pz, a) { const s = (0.24 + 0.34 * speck(id, i)) * fade; D.draw('crystal', px, -0.02, pz, [s * 0.75, s, s * 0.75], '#c4ecff', [0.45, a, 0]); D.draw('crystal', px + Math.cos(a) * s * 0.3, -0.02, pz - Math.sin(a) * s * 0.3, [s * 0.5, s * 0.6, s * 0.5], '#c4ecff', [0.8, a + 0.8, 0]); },
    toxic(i, px, pz) { const q = t * 0.45 + i * 0.37, f = fract(q), s = 0.03 + 0.11 * speck(i, Math.floor(q)) ** 2; if (f < 0.9) D.sprite('bubble', px, 0.02 + f * f * 0.5, pz, s * Math.min(1, f * 4), s * Math.min(1, f * 4), '#c2d63c', { fade }); },
    charged(i, px, pz) { const b = Math.floor(t * 9 + i * 0.4); if (speck(b, i) > 0.62) { const [qx, qz] = spot(i + 1 + (b % 3), 0.9); path(D, [px, 0.05, pz], [qx, 0.05, qz], b + i * 13, 0.03, '#ffd84a', 0.9 * fade, 4); } },
    sticky(i, px, pz) { if (i % 2) { const s = 0.07 + 0.07 * speck(id, i); D.draw('blob', px, 0.01, pz, [s * 1.3, s * (0.5 + 0.12 * Math.sin(t * 1.6 + i)), s * 1.3], '#eba62a'); } },
    glowing(i, px, pz) { const s = 0.05 + 0.03 * speck(id, i); D.sprite('ember', px, 0.35 + 0.3 * Math.sin(t * 0.8 + i), pz, s, s, '#ffd97a', { fade: 0.9 * fade }); },
    lure(i) { const f = fract(t * 0.25 + i * 0.381), a = i * 2.4 + f * 2.4, d = R * (1 - f); D.sprite('ember', x + Math.sin(a) * d, 0.12 + 0.5 * f, y + Math.cos(a) * d, 0.055, 0.055, '#ff8ad8', { fade: Math.sin(f * Math.PI) * fade }); if (i % 2) D.sprite('smoke', x + Math.sin(a) * d, 0.2, y + Math.cos(a) * d, R * 0.24, R * 0.13, '#ff9ade', { fade: 0.34 * Math.sin(f * Math.PI) * fade, age: f, seed: i }); },
    fear(i) { const f = fract(t * 0.35 + i * 0.381), a = i * 2.4 + id, d = R * (0.3 + 0.7 * f); D.sprite('wisp', x + Math.sin(a) * d, 0.22 + 0.2 * f, y + Math.cos(a) * d, 0.22 + 0.2 * f, 0.26 + 0.26 * f, '#5b36b8', { fade: 0.85 * Math.sin(f * Math.PI) * fade, age: f, seed: i }); },
  }[z.statusId];
  if (z.airborne) cloud(12, z.statusId === 'toxic' ? '#a9bd36' : color, 0.5, 0.3);
  if (z.statusId === 'burning') D.shine(x, 0.9, y, '#ffa552', 14 * fade * (0.88 + 0.12 * Math.sin(t * 15) * Math.sin(t * 6.1)));
  if (looks) for (let i = 0; i < wide; i++) { const [px, pz, a] = spot(i, i % 4 === 0 ? 0.45 : 0.86); looks(i, px, pz, a); }
}
