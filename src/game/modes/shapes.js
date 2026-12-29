// The small units and their foes, halfway between a shape and a creature: one simple solid each,
// with eyes and hardly anything else. Ours are bright and round-eyed and stand on two feet or float.
// Theirs are dark splinters with something red burning inside. Everything is one metre tall here and
// faces +Z; the size comes from data/modes.json.

import * as THREE from 'three';
import { createKit, shade, speck } from '../scenery/kit.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;

/** Two big dark eyes with a glint, on a face at height `y`, `z` in front. */
function eyes(K, y, z, apart = 0.15, size = 0.075, tilt = 0) {
  for (const s of [1, -1]) {
    K.ball([size, size * 1.3, size * 0.55], '#17151d', { at: [s * apart, y, z], sides: 8, rows: 6, vary: 0, turn: [tilt, s * 0.25, 0] });
    K.lit(1, () => K.ball(size * 0.34, '#ffffff', { at: [s * apart + size * 0.32, y + size * 0.55, z + size * 0.5], sides: 5, rows: 3, vary: 0 }));
  }
}
const feet = (K, color, apart = 0.15, size = 0.1) => { for (const s of [1, -1]) K.ball([size, size * 0.7, size * 1.35], color, { at: [s * apart, size * 0.62, 0.05], sides: 6, rows: 4 }); };
/** A round body from rings of [height, half-width], closed at both ends. The colour runs from `low` to `high`. */
function turned(K, rings, low, high, { sides = 10, bend = 0, wonk = 0.04, id = 1 } = {}) {
  const a = new THREE.Color(low), b = new THREE.Color(high), top = rings[0][0], bottom = rings[rings.length - 1][0];
  const rows = rings.map(([y, r], k) => (r < 0.004 ? [v(0, y, bend * ((y - bottom) / (top - bottom)) ** 2)] : Array.from({ length: sides }, (_, i) => { const t = ((i + 0.5) / sides) * TAU, q = r * (1 + (speck(id, k, i) - 0.5) * wonk); return v(Math.sin(t) * q, y, Math.cos(t) * q + bend * ((y - bottom) / (top - bottom)) ** 2); })));
  K.skinRows(rows, (r, i) => shade(`#${a.clone().lerp(b, 1 - r / (rows.length - 1)).getHexString()}`, (speck(id, r, i) - 0.5) * 0.1));
}
const spike = (K, at, dir, length, width, color, sides = 5) => { const d = v(...dir).normalize().multiplyScalar(length); K.tube([at, [at[0] + d.x * 0.5, at[1] + d.y * 0.5, at[2] + d.z * 0.5], [at[0] + d.x, at[1] + d.y, at[2] + d.z]], [width, width * 0.62, 0.004], color, { sides }); };

const made = {};
export const OWN = {
  ember(K) { // a flame with feet: one tall tongue and two small ones
    K.lit(0.42, () => {
      turned(K, [[1, 0], [0.86, 0.06], [0.7, 0.15], [0.54, 0.25], [0.38, 0.315], [0.22, 0.3], [0.12, 0.2], [0.08, 0]], '#ee4a1c', '#ffd23e', { bend: -0.16, id: 3 });
      for (const s of [1, -1]) K.within(K.place([s * 0.2, 0.32, -0.06], [-0.1, 0, -s * 0.42]), () => turned(K, [[0.46, 0], [0.32, 0.055], [0.16, 0.11], [0, 0.1], [-0.05, 0]], '#f2611f', '#ffc53a', { sides: 6, id: 5 + s }));
    });
    feet(K, '#8d2a16'); eyes(K, 0.4, 0.29, 0.125, 0.07);
  },
  drop(K) { // a drop of water, its tip curled over
    K.lit(0.12, () => turned(K, [[0.98, 0], [0.9, 0.04], [0.78, 0.1], [0.66, 0.2], [0.52, 0.31], [0.36, 0.36], [0.2, 0.31], [0.1, 0.19], [0.07, 0]], '#1f6fd0', '#a5e4ff', { bend: 0.2, sides: 11, id: 11 }));
    K.lit(0.5, () => K.ball([0.05, 0.085, 0.02], '#ffffff', { at: [0.2, 0.62, 0.23], turn: [-0.5, 0.6, -0.4], sides: 6, rows: 4, vary: 0 }));
    feet(K, '#174f96'); eyes(K, 0.4, 0.33, 0.14, 0.072);
  },
  stone(K) { // a block that decided to walk
    K.within(K.place([0, 0.12, 0], [0, 0.06, 0.03]), () => K.box([0.74, 0.7, 0.62], '#b9a78c', { taper: 0.12, wonk: 0.09, vary: 0.2 }));
    K.within(K.place([0.1, 0.8, -0.05], [0, 0.6, -0.04]), () => K.box([0.4, 0.15, 0.36], '#cdbda2', { taper: 0.25, wonk: 0.06 }));
    K.ball([0.2, 0.05, 0.16], '#7f9a4e', { at: [-0.2, 0.82, -0.08], sides: 7, rows: 3, vary: 0.2 });
    feet(K, '#6d5f4b', 0.2, 0.14); eyes(K, 0.5, 0.31, 0.16, 0.075);
  },
  spark(K) { // a cut gem that hums, with a bolt for each wing
    const mid = 0.5, ring = Array.from({ length: 6 }, (_, i) => v(Math.sin((i / 6) * TAU + 0.52) * 0.3, mid, Math.cos((i / 6) * TAU + 0.52) * 0.26));
    K.lit(0.35, () => K.skinRows([[v(0, 1, 0)], ring, [v(0, 0.06, 0)]], (r, i) => shade(r ? '#f0a81c' : '#ffe14d', (speck(21, r, i) - 0.5) * 0.24)));
    K.lit(1, () => { for (const s of [1, -1]) { const pts = [[0.27, 0.66], [0.46, 0.74], [0.42, 0.6], [0.64, 0.66]], w = [0.05, 0.05, 0.045, 0.004]; K.tube(pts.map(([x, y]) => [s * x, y, -0.05]), w, '#fff3a0', { sides: 4 }); } });
    eyes(K, 0.54, 0.235, 0.105, 0.062);
  },
  bee(K) { // round, striped, and always in a hurry
    K.lit(0.16, () => { K.ball([0.3, 0.27, 0.36], '#ffc53a', { at: [0, 0.5, 0], sides: 9, rows: 7, vary: 0.14 }); for (const z of [-0.2, 0.0]) K.ball([0.305 - Math.abs(z) * 0.32, 0.28 - Math.abs(z) * 0.3, 0.055], '#3a2a1e', { at: [0, 0.5, z], sides: 9, rows: 5, vary: 0.05 }); });
    K.lit(0.55, () => { for (const s of [1, -1]) K.ball([0.2, 0.02, 0.12], '#eaf8ff', { at: [s * 0.26, 0.8, -0.04], turn: [0.2, s * 0.4, s * 0.5], sides: 8, rows: 3, vary: 0 }); });
    spike(K, [0, 0.48, -0.32], [0, -0.1, -1], 0.16, 0.04, '#3a2a1e', 4); eyes(K, 0.54, 0.3, 0.11, 0.075);
  },
  thorn(K) { // a burr
    turned(K, [[0.86, 0], [0.8, 0.16], [0.66, 0.28], [0.48, 0.33], [0.3, 0.28], [0.16, 0.16], [0.1, 0]], '#4c8a32', '#a5d64e', { id: 31 });
    for (let i = 0; i < 17; i++) {
      const y = 1 - (i + 0.5) / 11, a = i * 2.399963 + 0.4; if (y < -0.55) continue; const r = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.sin(a) * r, y, Math.cos(a) * r];
      if (d[2] > 0.72 && Math.abs(d[1]) < 0.5) continue; // the face stays free
      spike(K, [d[0] * 0.28, 0.48 + d[1] * 0.32, d[2] * 0.28], d, 0.25, 0.055, (row) => (row > 1 ? '#c22f4e' : '#6ba53a'), 4);
    }
    feet(K, '#33602a'); eyes(K, 0.46, 0.31, 0.13, 0.072);
  },
  flake(K) { // a snowflake standing on edge
    K.lit(0.22, () => {
      const hex = (r, z) => Array.from({ length: 6 }, (_, i) => v(Math.sin((i / 6) * TAU) * r, 0.5 + Math.cos((i / 6) * TAU) * r, z));
      K.skinRows([[v(0, 0.5, 0.12)], hex(0.25, 0.09), hex(0.27, 0), hex(0.25, -0.09), [v(0, 0.5, -0.12)]].reverse(), (r, i) => shade('#cfeeff', (speck(41, r, i) - 0.5) * 0.2));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, p = (r, off = 0) => [Math.sin(a) * r + Math.cos(a) * off, 0.5 + Math.cos(a) * r - Math.sin(a) * off, 0]; K.tube([p(0.22), p(0.5)], [0.06, 0.035], '#8fd0f5', { sides: 4 }); for (const s of [1, -1]) K.tube([p(0.36), p(0.45, s * 0.11)], [0.035, 0.012], '#eafaff', { sides: 4 }); }
    });
    eyes(K, 0.5, 0.115, 0.1, 0.06);
  },
};

const NIGHT = '#33283f', EDGE = '#5b4870', RED = '#ff3a28';

export const FOES = {
  shard(K) { // a splinter on three points, leaning at you
    K.within(K.place([0, 0.14, -0.06], [0.34, 0, 0]), () => { K.drum([[0, 0.1], [0.24, 0.25], [0.52, 0.17], [0.92, 0.004]], (r, i) => shade(NIGHT, (speck(51, r, i) - 0.4) * 0.4), { sides: 5, wonk: 0.2 }); });
    for (const a of [0.5, 2.6, 4.7]) spike(K, [Math.sin(a) * 0.1, 0.24, Math.cos(a) * 0.1 - 0.02], [Math.sin(a) * 0.9, -0.9, Math.cos(a) * 0.9], 0.3, 0.05, EDGE, 4);
    K.lit(1.4, () => { for (const s of [1, -1]) K.ball([0.075, 0.04, 0.035], RED, { at: [s * 0.09, 0.5, 0.29], turn: [0, 0, s * 0.5], sides: 6, rows: 4, vary: 0 }); });
  },
  spitter(K) { // a horn on legs, with something boiling in it
    K.tube([[0, 0.16, -0.12], [0, 0.4, -0.18], [0, 0.66, -0.1], [0, 0.86, 0.12]], [0.13, 0.17, 0.2, 0.25], (r, i) => shade(NIGHT, (speck(61, r, i) - 0.4) * 0.34), { sides: 8 });
    K.lit(1.2, () => K.ball([0.19, 0.12, 0.19], '#d45bf0', { at: [0, 0.89, 0.14], turn: [0.7, 0, 0], sides: 8, rows: 5 }));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; spike(K, [Math.sin(a) * 0.2, 0.86 + Math.cos(a) * -0.1, 0.13 + Math.cos(a) * 0.16], [Math.sin(a) * 0.6, 0.9, 0.45 + Math.cos(a) * 0.5], 0.16, 0.045, EDGE, 4); }
    for (const a of [0.6, 2.2, 4.1, 5.7]) spike(K, [Math.sin(a) * 0.08, 0.28, Math.cos(a) * 0.08 - 0.12], [Math.sin(a), -0.85, Math.cos(a)], 0.36, 0.055, EDGE, 4);
    K.lit(1.4, () => { for (const s of [1, -1]) K.ball([0.045, 0.03, 0.03], RED, { at: [s * 0.09, 0.56, 0.08], sides: 6, rows: 4, vary: 0 }); });
  },
  brute(K) { // a boulder with fists
    K.within(K.place([0, 0.16, -0.05], [0.16, 0, 0]), () => K.rock([0.42, 0.36, 0.34], (r, i) => shade(NIGHT, (speck(71, r, i) - 0.4) * 0.34), { sides: 8, rows: 6, wonk: 0.24, sink: 0 }));
    for (const s of [1, -1]) {
      K.tube([[s * 0.34, 0.66, 0], [s * 0.5, 0.46, 0.1], [s * 0.47, 0.24, 0.2]], [0.12, 0.09, 0.11], (r, i) => shade(NIGHT, (speck(72, r, i) - 0.5) * 0.3), { sides: 6 });
      K.rock([0.2, 0.16, 0.2], EDGE, { at: [s * 0.47, 0.0, 0.24], sides: 6, rows: 4, wonk: 0.2 });
      K.box([0.18, 0.2, 0.22], NIGHT, { at: [s * 0.18, 0, -0.04], taper: 0.1, wonk: 0.05 });
      spike(K, [s * 0.24, 0.82, -0.1], [s * 0.7, 1, -0.3], 0.26, 0.08, EDGE);
    }
    K.rock([0.17, 0.13, 0.15], EDGE, { at: [0, 0.6, 0.28], sides: 7, rows: 4, wonk: 0.2 });
    K.lit(1.4, () => { for (const s of [1, -1]) K.ball([0.045, 0.026, 0.03], RED, { at: [s * 0.07, 0.7, 0.42], turn: [0, 0, s * 0.45], sides: 6, rows: 4, vary: 0 }); });
    K.lit(1.1, () => { for (const pts of [[[-0.12, 0.55, 0.3], [-0.05, 0.44, 0.33], [-0.1, 0.33, 0.31]], [[0.16, 0.42, 0.29], [0.1, 0.33, 0.31], [0.15, 0.24, 0.27]]]) K.tube(pts, [0.012, 0.02, 0.008], '#ff6a3a', { sides: 4 }); });
  },
  howler(K) { // a hollow bell with a mouth
    turned(K, [[0.98, 0], [0.92, 0.14], [0.78, 0.23], [0.6, 0.27], [0.4, 0.31], [0.2, 0.37], [0.06, 0.4], [0.1, 0.3], [0.14, 0]], '#221a2c', '#5a4a80', { sides: 9, wonk: 0.12, id: 81 });
    K.lit(1.1, () => K.ball([0.13, 0.19, 0.06], '#ff4a38', { at: [0, 0.48, 0.25], sides: 9, rows: 6, vary: 0.2 }));
    K.ball([0.085, 0.135, 0.05], '#1a0a10', { at: [0, 0.47, 0.285], sides: 8, rows: 5, vary: 0 });
    K.lit(1.4, () => { for (const s of [1, -1]) K.ball([0.05, 0.03, 0.03], RED, { at: [s * 0.1, 0.77, 0.2], turn: [0, 0, s * 0.5], sides: 6, rows: 4, vary: 0 }); });
    for (const s of [1, -1]) K.tube([[s * 0.13, 0.86, -0.02], [s * 0.3, 0.98, -0.04], [s * 0.33, 1.16, 0.04]], [0.06, 0.045, 0.004], EDGE, { sides: 5 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; spike(K, [Math.sin(a) * 0.36, 0.1, Math.cos(a) * 0.36], [Math.sin(a) * 0.5, -1, Math.cos(a) * 0.5], 0.16, 0.06, '#2a2036', 4); }
  },
  nest(K) { // crystals around a burning heart
    K.lit(1.2, () => K.rock([0.2, 0.2, 0.2], '#ff5236', { at: [0, 0.12, 0], sides: 8, rows: 5, vary: 0.3 }));
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399963, out = i < 3 ? 0.16 : 0.34, lean = i < 3 ? 0.22 : 0.62, h = i < 3 ? 0.98 - i * 0.12 : 0.58 - (i % 3) * 0.08;
      K.within(K.place([Math.sin(a) * out, -0.04, Math.cos(a) * out], [Math.cos(a) * lean, 0, -Math.sin(a) * lean]), () => K.drum([[0, 0.1], [h * 0.4, 0.13], [h * 0.8, 0.085], [h, 0.004]], (r, j) => shade(NIGHT, (speck(91 + i, r, j) - 0.35) * 0.5), { sides: 5, wonk: 0.12 }));
    }
    for (let i = 0; i < 7; i++) { const a = i * 0.9; K.rock([0.13, 0.08, 0.12], '#2a2036', { at: [Math.sin(a) * 0.46, 0, Math.cos(a) * 0.46], turn: [0, a, 0], sides: 5, rows: 3 }); }
  },
  dummy(K) { // a sack of straw on a post, with a target on its belly
    K.tube([[0, 0, -0.02], [0, 0.3, 0]], [0.05, 0.045], '#7a5434', { sides: 6 }); K.box([0.34, 0.05, 0.09], '#6a4830', { at: [0, 0, 0], wonk: 0.02 }); K.box([0.09, 0.05, 0.34], '#6a4830', { at: [0, 0, 0], wonk: 0.02 });
    K.drum([[0.24, 0.1], [0.32, 0.17], [0.5, 0.185], [0.64, 0.14], [0.7, 0.07]], (r, i) => shade('#d8b46a', (speck(141, r, i) - 0.5) * 0.3), { sides: 9 }); K.rock([0.115, 0.13, 0.11], '#e2c07a', { at: [0, 0.71, 0], sides: 8, rows: 6, wonk: 0.08 });
    K.tube([[-0.36, 0.6, 0], [0.36, 0.6, 0]], [0.035, 0.035], '#7a5434', { sides: 5 }); for (const s of [1, -1]) for (let i = 0; i < 5; i++) spike(K, [s * 0.35, 0.6, 0], [s, (i - 2) * 0.35, ((i % 2) - 0.5) * 0.7], 0.1, 0.02, '#e8cc84', 3);
    for (const y of [0.33, 0.655]) K.tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * TAU, r = y < 0.5 ? 0.182 : 0.13; return [Math.sin(a) * r, y, Math.cos(a) * r]; }), Array(9).fill(0.014), '#8a5a34', { sides: 4 });
    for (const [r, c, z] of [[0.115, '#c8443a', 0.178], [0.075, '#f4ead0', 0.188], [0.035, '#c8443a', 0.198]]) K.ball([r, r, 0.012], c, { at: [0, 0.48, z], sides: 12, rows: 4, vary: 0 });
    for (const s of [1, -1]) K.ball([0.017, 0.022, 0.012], '#3a2a20', { at: [s * 0.04, 0.85, 0.103], sides: 6, rows: 4, vary: 0 });
  },
};

/** The hive of a caller: rings of wax with a glowing door. */
export function hiveShape() {
  if (made.hive) return made.hive; const K = createKit(971);
  [[0.3, 0, 0.46], [0.46, 0.17, 0.56], [0.5, 0.36, 0.6], [0.42, 0.55, 0.55], [0.3, 0.73, 0.45], [0.16, 0.89, 0.32]].forEach(([, y, r], i) => K.drum([[y, r * 0.82], [y + 0.05, r], [y + 0.13, r], [y + 0.19, r * 0.8]], (a, b) => shade(i % 2 ? '#f0ae36' : '#d98f24', (speck(41, i, b) - 0.5) * 0.16), { sides: 10, wonk: 0.03 }));
  K.drum([[1.05, 0.2], [1.13, 0.05]], '#e8a42e', { sides: 8 }); K.lit(1, () => K.ball([0.13, 0.16, 0.05], '#ffe27a', { at: [0, 0.34, 0.57], sides: 8, rows: 5, vary: 0 }));
  return (made.hive = K.geometry());
}

/** Something to eat: a glowing seed. */
export const MORSEL = (K) => K.lit(0.9, () => { K.drum([[0, 0.02], [0.3, 0.3], [0.62, 0.26], [1, 0.01]], '#ffd76a', { sides: 6, vary: 0.24 }); });

export function shapeOf(id) {
  if (made[id]) return made[id];
  const K = createKit(900 + Object.keys(made).length * 7);
  (OWN[id] || FOES[id] || (id === 'morsel' ? MORSEL : OWN.stone))(K);
  return (made[id] = K.geometry());
}

/** What the player carries. The grip is at the origin and the top is up. */
const ITEMS = {
  oak(K) {
    K.tube([[0, -0.62, 0], [0.015, -0.2, 0], [-0.01, 0.3, 0.01], [0.02, 0.72, 0]], [0.026, 0.03, 0.028, 0.034], '#8a5a30', { sides: 6 });
    K.tube([[0.02, 0.7, 0], [0.13, 0.84, 0], [0.12, 1.0, 0], [0, 1.05, 0], [-0.09, 0.96, 0], [-0.04, 0.87, 0]], [0.034, 0.036, 0.034, 0.03, 0.026, 0.012], '#9b6a3a', { sides: 6 });
    K.lit(0.9, () => K.ball(0.055, '#9fe86a', { at: [0.02, 0.95, 0], sides: 7, rows: 5 }));
    K.tube([[0, -0.05, 0], [0, 0.1, 0]], [0.038, 0.038], '#1f7a78', { sides: 6 });
  },
  rod(K) {
    K.tube([[0, -0.6, 0], [0, 0.74, 0]], [0.022, 0.026], '#4c5870', { sides: 6 });
    K.tube([[0, -0.05, 0], [0, 0.1, 0]], [0.036, 0.036], '#c58a2a', { sides: 6 });
    for (const s of [1, -1]) K.tube([[0, 0.72, 0], [s * 0.11, 0.84, 0], [s * 0.07, 1.04, 0]], [0.026, 0.024, 0.004], '#c58a2a', { sides: 5 });
    K.lit(1, () => K.drum([[0, 0.004], [0.1, 0.06], [0.22, 0.004]], '#ffe14d', { at: [0, 0.8, 0], sides: 6 }));
  },
  horn(K) {
    K.tube([[0, -0.6, 0], [0, 0.6, 0]], [0.024, 0.026], '#5a7f88', { sides: 6 });
    K.tube([[0, 0.56, 0], [0.02, 0.72, 0.05], [0.01, 0.9, 0.02], [0, 1.0, 0.16]], [0.03, 0.06, 0.09, 0.14], (r, i) => shade(r % 2 ? '#e8ddc4' : '#d6b98e', (i % 2) * 0.08), { sides: 8 });
    K.lit(0.8, () => K.ball([0.1, 0.05, 0.1], '#5fc4ff', { at: [0, 1.02, 0.18], turn: [0.9, 0, 0], sides: 8, rows: 4 }));
    K.tube([[0, -0.05, 0], [0, 0.1, 0]], [0.038, 0.038], '#d8bd86', { sides: 6 });
  },
  torch(K) {
    K.tube([[0, -0.6, 0], [0.01, 0.1, 0], [0, 0.66, 0]], [0.026, 0.03, 0.034], '#5c4030', { sides: 6 });
    K.drum([[0.62, 0.05], [0.7, 0.1], [0.86, 0.12], [0.9, 0.08]], (r, i) => shade(r % 2 ? '#3a3230' : '#5a4a40', (i % 2) * 0.1), { sides: 7 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; K.tube([[Math.sin(a) * 0.11, 0.7, Math.cos(a) * 0.11], [Math.sin(a) * 0.15, 0.9, Math.cos(a) * 0.15], [Math.sin(a) * 0.08, 1.02, Math.cos(a) * 0.08]], [0.02, 0.018, 0.004], '#8a6a3a', { sides: 4 }); }
    K.lit(1.2, () => { K.drum([[0.84, 0.08], [0.92, 0.1], [1.04, 0.06], [1.2, 0.003]], '#ff9a3c', { sides: 6, vary: 0.3 }); K.drum([[0.86, 0.04], [0.98, 0.05], [1.1, 0.003]], '#fff0a0', { sides: 5 }); });
    K.tube([[0, -0.05, 0], [0, 0.1, 0]], [0.04, 0.04], '#a8442a', { sides: 6 });
  },
  sling(K) {
    K.tube([[0, -0.4, 0], [0, 0.42, 0]], [0.03, 0.034], '#7a5636', { sides: 6 });
    for (const s of [1, -1]) K.tube([[0, 0.4, 0], [s * 0.14, 0.56, 0], [s * 0.17, 0.78, 0]], [0.034, 0.03, 0.026], '#8d6540', { sides: 6 });
    for (const s of [1, -1]) K.tube([[s * 0.17, 0.75, 0], [s * 0.09, 0.66, 0.14], [0, 0.64, 0.2]], [0.012, 0.012, 0.012], '#c84a4a', { sides: 4 });
    K.rock([0.08, 0.07, 0.08], '#b9b0a2', { at: [0, 0.6, 0.2], sides: 6, rows: 4 }); K.tube([[0, -0.08, 0], [0, 0.12, 0]], [0.042, 0.042], '#c84a4a', { sides: 6 });
  },
  bell(K) {
    K.tube([[0, -0.6, 0], [0, 0.6, 0], [0.04, 0.86, 0], [0.16, 0.98, 0], [0.28, 0.92, 0]], [0.024, 0.026, 0.026, 0.024, 0.014], '#5a4a6a', { sides: 6 });
    K.within(K.place([0.28, 0.62, 0]), () => { K.drum([[0, 0.13], [0.03, 0.125], [0.12, 0.085], [0.22, 0.07], [0.28, 0.02]], (r, i) => shade('#e8c46a', (i % 2) * 0.12), { sides: 8 }); K.lit(1, () => K.ball(0.04, '#fff0b0', { at: [0, -0.01, 0], sides: 6, rows: 4 })); });
    K.tube([[0, -0.05, 0], [0, 0.1, 0]], [0.036, 0.036], '#e8c46a', { sides: 6 });
  },
  veil(K) {
    K.tube([[0, -0.32, 0], [0, 0.2, 0]], [0.026, 0.03], '#3a3448', { sides: 6 }); K.tube([[0, 0.18, 0], [0, 0.24, 0]], [0.07, 0.05], '#8a7ad0', { sides: 6 });
    K.drum([[0.22, 0.055], [0.4, 0.06], [0.62, 0.035], [0.78, 0.003]], '#cfd0ea', { sides: 4 });
    for (let i = 0; i < 3; i++) K.tube([[0.03 * (i - 1), 0.2, -0.04], [0.06 * (i - 1), 0.02, -0.14 - i * 0.03], [0.09 * (i - 1), -0.22, -0.12]], [0.03, 0.028, 0.004], i % 2 ? '#8a7ad0' : '#6a5cb0', { sides: 4 });
  },
  sickle(K) {
    K.tube([[0, -0.3, 0], [0, 0.26, 0]], [0.028, 0.032], '#8a5a30', { sides: 6 });
    const pts = [[0, 0.24, 0], [0, 0.42, 0.05], [0, 0.6, 0.2], [0, 0.62, 0.42], [0, 0.5, 0.6]];
    K.tube(pts, [0.028, 0.05, 0.055, 0.045, 0.004], '#d9e2e8', { sides: 4 });
  },
};
export function itemShape(id) { const key = `item ${id}`; if (!made[key]) { const K = createKit(980); (ITEMS[id] || ITEMS.oak)(K); made[key] = K.geometry(); } return made[key]; }
/** The same item bent into a bow: its back to the front, its tips towards whoever holds it. */
export const BOW = { reach: 0.74, bend: 0.4 };
export function bowShape(id) {
  const key = `bow ${id}`; if (made[key]) return made[key];
  const g = itemShape(id).clone(), q = g.attributes.position; g.computeBoundingBox(); const { min, max } = g.boundingBox;
  for (let i = 0; i < q.count; i++) { const k = q.getY(i) < 0 ? q.getY(i) / -min.y : q.getY(i) / max.y; q.setXYZ(i, q.getX(i) * 0.75, k * BOW.reach, q.getZ(i) * 0.6 - BOW.bend * k * k); }
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return made[key] = g;
}
/** How far the top of an item is from the grip. */
export const REACH = { oak: 1.0, rod: 1.0, horn: 1.0, sickle: 0.62, torch: 1.1, sling: 0.75, bell: 0.95, veil: 0.7 };
