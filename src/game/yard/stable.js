// The stables: a long open shed with a stall for each creature, straw on the floor and a lamp at
// every other post. Its front faces the fire (-X). Sizes come from data/trip.json (`home.stable`).

import { shade, speck } from '../scenery/kit.js';
import { WOOD, TIMBER, STONE, ROOF } from './cottage.js';
import { lampBox } from './furniture.js';
import { penPosts } from '../../core/trip/yard.js';

const STRAW = '#d9b45e', FLOOR = '#8a6a48', TOP = 2.75, LOW = 2.05;

/** The holding pen: trodden straw, a ring of short posts with a rope, open towards the path, and a sign. */
export function addPen(K, spot) {
  const [x, z] = spot.at, R = spot.range + 0.75;
  K.drum([[0, 0.05], [R * 0.7, 0.05], [R, 0.015]], '#b89a5c', { at: [x, 0, z], sides: 16, vary: 0.16 });
  for (let k = 0; k < 26; k++) { const a = speck(k, 71) * 6.28, r = Math.sqrt(speck(k, 72)) * R * 0.9, t = speck(k, 73) * 6.28, p = [x + Math.sin(a) * r, 0.07, z + Math.cos(a) * r]; K.beam(p, [p[0] + Math.cos(t) * 0.3, 0.085, p[2] + Math.sin(t) * 0.3], 0.016, STRAW); }
  const posts = penPosts(spot);
  posts.forEach(([px, pz], i) => {
    K.box([0.14, 0.62 + speck(i, 74) * 0.1, 0.14], TIMBER, { at: [px, 0, pz], wonk: 0.06, taper: 0.15 });
    if (i) { const [qx, qz] = posts[i - 1], m = [(px + qx) / 2, 0.4, (pz + qz) / 2]; K.beam([qx, 0.54, qz], m, 0.028, '#d8c08a'); K.beam(m, [px, 0.54, pz], 0.028, '#d8c08a'); }
  });
  const [sx, sz] = posts[0]; K.box([0.1, 1.25, 0.1], TIMBER, { at: [sx, 0, sz], wonk: 0.03 }); K.box([0.62, 0.42, 0.07], '#d9b67c', { at: [sx, 1.02, sz], turn: [0, Math.PI * 0.8, 0], vary: 0.1, wonk: 0.04 });
}
/** Builds it into a kit, in world metres. Returns where its lamps hang. */
export function addStable(K, S) {
  const gap = (S.z[1] - S.z[0]) / (S.stalls - 1), z0 = S.z[0] - gap / 2, z1 = S.z[1] + gap / 2, long = z1 - z0, mid = (z0 + z1) / 2, front = S.front, back = S.x + S.deep / 2 + 0.1, deep = back - front, lamps = [];
  K.box([deep + 0.3, 0.07, long + 0.3], FLOOR, { at: [(front + back) / 2, 0, mid], vary: 0.06 });
  // Walls of upright boards: the back whole, the ends with a gap under the roof.
  const boards = Math.round(long / 0.42);
  for (let i = 0; i < boards; i++) K.box([0.1, LOW + 0.02 - speck(i, 3) * 0.06, long / boards - 0.02], WOOD, { at: [back, 0, z0 + (i + 0.5) * (long / boards)], vary: 0.24, wonk: 0.02 });
  for (const z of [z0, z1]) for (let i = 0; i < 6; i++) { const x = front + (i + 0.5) * (deep / 6), h = TOP - ((x - front) / deep) * (TOP - LOW) - 0.04; K.box([deep / 6 - 0.02, h, 0.1], WOOD, { at: [x, 0, z], vary: 0.22, wonk: 0.02 }); }
  // Posts, the front beam, a stone under each post.
  for (let i = 0; i <= S.stalls; i++) {
    const z = z0 + i * gap;
    K.box([0.18, TOP, 0.18], TIMBER, { at: [front, 0, z], wonk: 0.04, taper: 0.1 });
    K.rock([0.2, 0.13, 0.2], STONE, { at: [front, 0, z], turn: [0, i, 0], sides: 6, rows: 3 });
    if (i > 0 && i < S.stalls) { // the wall between two stalls, low enough to look over
      for (const y of [0.05, 0.38, 0.7]) K.box([deep - 0.25, 0.29, 0.07], WOOD, { at: [(front + back) / 2 + 0.05, y, z], vary: 0.22, wonk: 0.025 });
      K.beam([front, 0.98, z], [back, 1.12, z], 0.055, TIMBER);
    }
    for (const s of [-1, 1]) if ((i > 0 || s > 0) && (i < S.stalls || s < 0)) K.beam([front, 2.3, z], [front, 2.68, z + s * 0.36], 0.05, TIMBER);
    if (i % 2) { lampBox(K, front - 0.26, 2.02, z, 0.85); K.beam([front, 2.46, z], [front - 0.32, 2.46, z], 0.035, TIMBER); lamps.push([front - 0.26, 2.12, z]); }
  }
  K.box([0.2, 0.2, long + 0.35], TIMBER, { at: [front, TOP - 0.02, mid], wonk: 0.03 });
  // Two rails across the front. A little lower than a creature's eyes.
  for (let i = 0; i < S.stalls; i++) for (const y of [0.26, 0.56]) { const z = z0 + i * gap; K.beam([front - 0.02, y + (speck(i, y) - 0.5) * 0.05, z], [front - 0.02, y + (speck(i, y, 4) - 0.5) * 0.05, z + gap], 0.045, shade(WOOD, 0.06)); }
  // Straw: a heap in every stall, loose stalks at the front.
  for (let i = 0; i < S.stalls; i++) {
    const z = z0 + (i + 0.5) * gap;
    for (let k = 0; k < 4; k++) K.rock([0.42 + speck(i, k) * 0.2, 0.09 + speck(i, k, 2) * 0.06, 0.34], STRAW, { at: [S.x + 0.1 + (speck(i, k, 3) - 0.5) * 1.3, 0.05, z + (speck(i, k, 4) - 0.5) * 0.7], turn: [0, k * 2, 0], sides: 7, rows: 3, vary: 0.2, sink: 0.4 });
    for (let k = 0; k < 7; k++) { const x = front + 0.15 + speck(i, k, 6) * 0.8, a = speck(i, k, 7) * 6.28; K.beam([x, 0.1, z + (speck(i, k, 8) - 0.5) * gap * 0.9], [x + Math.cos(a) * 0.3, 0.12, z + (speck(i, k, 8) - 0.5) * gap * 0.9 + Math.sin(a) * 0.3], 0.012, shade(STRAW, 0.15), { sides: 3 }); }
    if (i % 3 === 1) K.drum([[0, 0.17], [0.2, 0.22], [0.22, 0.19]], '#7a6a5c', { at: [back - 0.45, 0.06, z + 0.4], sides: 8, vary: 0.14 }); // a bucket
  }
  // Roof: rows of shingles, highest at the front.
  const run = deep + 0.95, slope = Math.atan2(TOP - LOW, deep), rows = 5, n = Math.round(long / 0.62);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n + 1; i++) {
    const x = front - 0.45 + (r + 0.5) * (run / rows), y = TOP + 0.22 - Math.tan(slope) * (x - front), id = r * 50 + i;
    K.box([run / rows + 0.14, 0.09, (long + 0.7) / (n + 1) * 0.985], (f) => shade(ROOF, (speck(id, 31) - 0.5) * 0.3 - (f === 4 ? 0 : 0.18)), { at: [x, y + speck(id, 5) * 0.035, z0 - 0.35 + (i + 0.5) * ((long + 0.7) / (n + 1)) + (r % 2) * 0.1 - 0.05], turn: [0, 0, -slope - 0.07], wonk: 0.035 });
  }
  // A board over the middle with a paw on it.
  K.box([0.1, 0.62, 1.5], '#d9b67c', { at: [front - 0.16, TOP - 0.32, mid], vary: 0.12, wonk: 0.05 });
  K.ball([0.04, 0.12, 0.15], '#7a4d2b', { at: [front - 0.22, TOP - 0.08, mid], sides: 8, rows: 5 });
  for (const a of [-1.5, -0.5, 0.5, 1.5]) K.ball([0.035, 0.065, 0.055], '#7a4d2b', { at: [front - 0.22, TOP + 0.12 - Math.abs(a) * 0.045, mid + a * 0.105], sides: 6, rows: 4 });
  // Hay bales at the near end.
  for (const [x, y, z, t] of [[front - 0.55, 0, z1 + 0.75, 0.2], [front + 0.45, 0, z1 + 0.8, -0.15], [front - 0.1, 0.5, z1 + 0.78, 0.08]]) { K.box([0.85, 0.5, 0.55], STRAW, { at: [x, y, z], turn: [0, t, 0], vary: 0.2, wonk: 0.05 }); for (const s of [-0.2, 0.2]) K.box([0.05, 0.52, 0.57], '#8a6a3a', { at: [x + s, y, z], turn: [0, t, 0], wonk: 0.01 }); }
  return lamps;
}
