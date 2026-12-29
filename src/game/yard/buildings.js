// What the player can build at home (data/buildings.json), each standing on 0 around the middle of its lot, front towards +Z.

import { shade, speck } from '../scenery/kit.js';
import { WOOD, TIMBER, STONE, ROOF } from './cottage.js';
import { lampBox } from './furniture.js';

const SOIL = '#6b4a32', WATER = '#5fb3cf', MOSS = '#7f9a45', LEAF = '#6f9a3e', STRAW = '#d9b45e', PETALS = ['#f2dd98', '#ee9fb4', '#f6f1e6', '#b9a2e6', '#f0a86a'];

const MAKE = {
  /** Three beds with a crop each, a scarecrow, and a full basket at the corner. */
  foodField(K) {
    for (let b = 0; b < 3; b++) {
      const x = (b - 1) * 1.2;
      K.box([0.96, 0.17, 3.3], SOIL, { at: [x, 0, 0], taper: 0.12, wonk: 0.06, vary: 0.18 });
      for (const s of [-1, 1]) K.beam([x + s * 0.5, 0.09, -1.7], [x + s * 0.5, 0.09, 1.7], 0.055, shade(WOOD, 0.04));
      for (const s of [-1, 1]) K.beam([x - 0.54, 0.09, s * 1.68], [x + 0.54, 0.09, s * 1.68], 0.055, WOOD);
      for (let i = 0; i < 5; i++) for (const s of [-0.22, 0.22]) {
        const id = b * 20 + i * 2 + (s > 0), at = [x + s + (speck(id, 1) - 0.5) * 0.08, 0.16, -1.3 + i * 0.65 + (speck(id, 2) - 0.5) * 0.12], turn = [0, speck(id, 3) * 6, 0];
        if (b === 0) { K.rock([0.19, 0.15, 0.19], shade(LEAF, 0.1), { at, turn, sides: 7, rows: 4, wonk: 0.3, vary: 0.3 }); K.rock([0.1, 0.11, 0.1], '#c4d884', { at: [at[0], 0.24, at[2]], turn, sides: 6, rows: 3 }); } // cabbages
        else if (b === 1) { for (let k = 0; k < 4; k++) { const a = k * 1.6 + id; K.beam(at, [at[0] + Math.sin(a) * 0.13, 0.52 + speck(id, k) * 0.16, at[2] + Math.cos(a) * 0.13], 0.025, '#d8b04e', { sides: 3, end: 0.05 }); } } // corn
        else if (s < 0) { K.rock([0.24, 0.19, 0.24], '#e58a35', { at: [x, 0.15, at[2]], turn, sides: 9, rows: 5, wonk: 0.12, vary: 0.22, sink: 0.12 }); K.beam([x, 0.4, at[2]], [x + 0.05, 0.52, at[2]], 0.03, '#5d7a36'); for (const e of [-1, 1]) K.rock([0.13, 0.05, 0.1], LEAF, { at: [x + e * 0.32, 0.16, at[2] + 0.2 * e], turn, sides: 5, rows: 3 }); } // pumpkins
      }
    }
    K.within(K.place([0.6, 0, -1.95], [0, 0.15, 0.04]), () => {
      K.beam([0, 0, 0], [0, 1.72, 0], 0.05, TIMBER); K.beam([-0.62, 1.22, 0], [0.62, 1.3, 0], 0.04, TIMBER);
      K.box([0.56, 0.62, 0.26], '#b4573f', { at: [0, 0.78, 0], taper: -0.15, wonk: 0.06 }); K.box([0.14, 0.16, 0.05], '#e8c98a', { at: [0.1, 0.92, 0.15] });
      for (const s of [-1, 1]) { K.box([0.34, 0.2, 0.2], '#b4573f', { at: [s * 0.4, 1.14, 0], turn: [0, 0, s * 0.06] }); for (let i = 0; i < 3; i++) K.beam([s * 0.56, 1.25, 0], [s * 0.76, 1.14 + i * 0.09, (i - 1) * 0.06], 0.014, STRAW, { sides: 3 }); }
      K.ball([0.2, 0.21, 0.19], '#e3c078', { at: [0, 1.62, 0], sides: 8, rows: 5 }); for (const e of [-1, 1]) K.ball([0.028, 0.038, 0.02], '#3b2a20', { at: [e * 0.075, 1.65, 0.18], sides: 5, rows: 3 });
      K.drum([[1.74, 0.36], [1.78, 0.35]], STRAW, { sides: 9, wonk: 0.12 }); K.drum([[1.78, 0.19], [2.02, 0.12]], STRAW, { sides: 7, wonk: 0.1 }); K.drum([[1.79, 0.2], [1.85, 0.2]], '#7a4030', { sides: 7 });
    });
    addBasket(K, [-1.55, 0, 2.0], 1.15);
  },

  /** A lean-to with shelves of bottles, a bench with a still, and a cauldron that bubbles. */
  research(K) {
    K.box([3.0, 0.12, 2.4], shade(STONE, -0.04), { wonk: 0.06, vary: 0.16 });
    for (const x of [-1.25, 1.25]) { K.box([0.15, 2.15, 0.15], TIMBER, { at: [x, 0.12, -0.95], wonk: 0.03 }); K.box([0.13, 1.75, 0.13], TIMBER, { at: [x, 0.12, 0.35], wonk: 0.03 }); K.beam([x, 2.24, -0.95], [x, 1.86, 0.35], 0.06, TIMBER); }
    for (let i = 0; i < 6; i++) K.box([0.42, 1.8, 0.07], WOOD, { at: [-1.05 + i * 0.42, 0.14, -0.98], vary: 0.22, wonk: 0.02 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) K.box([0.54, 0.07, 0.58], (f) => shade(ROOF, (speck(f, r, i) - 0.5) * 0.2), { at: [-1.35 + i * 0.54, 2.22 - r * 0.15, -0.92 + r * 0.5], turn: [0.28, 0, 0], wonk: 0.05 });
    for (const [y, n] of [[1.12, 0], [1.52, 5]]) { K.box([2.3, 0.05, 0.26], '#a77b4f', { at: [0, y, -0.82] }); for (let i = 0; i < 5; i++) { const c = ['#ff8a3a', '#6fd0e0', '#c8f25a', '#d58cff', '#ffc23a', '#a8e6ff', '#7fa8ff', '#ff7a2e', '#9be08a', '#ffe14a'][i + n], x = -0.92 + i * 0.46; if ((i + n) % 3 === 1) K.box([0.09, 0.25, 0.17], shade('#8a4a3a', 0.1 * i), { at: [x, y + 0.05, -0.82], turn: [0, 0, 0.08] }); else { K.lit(0.45, () => K.drum([[0, 0.07], [0.12, 0.085], [0.18, 0.035]], c, { at: [x, y + 0.05, -0.82], sides: 7 })); K.drum([[0.18, 0.035], [0.25, 0.03]], '#dfe9e2', { at: [x, y + 0.05, -0.82], sides: 6 }); } } }
    K.box([2.5, 0.09, 0.95], '#b98a55', { at: [0, 0.86, -0.22], vary: 0.16 }); for (const x of [-1.1, 1.1]) for (const z of [-0.55, 0.12]) K.box([0.11, 0.76, 0.11], TIMBER, { at: [x, 0.12, z] });
    K.drum([[0, 0.12], [0.03, 0.12]], '#6d6f72', { at: [-0.68, 0.95, -0.15], sides: 8 }); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.beam([-0.68 + Math.sin(a) * 0.13, 0.96, -0.15 + Math.cos(a) * 0.13], [-0.68 + Math.sin(a) * 0.09, 1.18, -0.15 + Math.cos(a) * 0.09], 0.014, '#55585c', { sides: 4 }); } K.lit(1.2, () => K.drum([[0, 0.045], [0.06, 0.03], [0.13, 0.004]], '#ff9a3a', { at: [-0.68, 0.98, -0.15], sides: 6 }));
    K.lit(0.8, () => K.ball(0.15, '#7fe0a8', { at: [-0.68, 1.31, -0.15], sides: 9, rows: 6 })); K.drum([[0, 0.05], [0.18, 0.04], [0.21, 0.06]], '#dfe9e2', { at: [-0.68, 1.42, -0.15], sides: 7 });
    K.tube([[-0.62, 1.55, -0.15], [-0.3, 1.62, -0.12], [-0.12, 1.4, -0.12], [-0.08, 1.12, -0.12]], [0.022, 0.022, 0.02, 0.018], '#cfe3da', { sides: 5 }); K.lit(0.7, () => K.drum([[0, 0.1], [0.1, 0.09], [0.16, 0.04]], '#ffb04a', { at: [-0.08, 0.95, -0.12], sides: 8 }));
    K.box([0.52, 0.02, 0.36], '#f0e3c0', { at: [0.42, 0.955, -0.12], turn: [0, 0.16, 0] }); K.box([0.4, 0.015, 0.05], '#8a6a4a', { at: [0.42, 0.975, -0.2], turn: [0, 0.16, 0] }); K.box([0.3, 0.015, 0.04], '#8a6a4a', { at: [0.4, 0.975, -0.1], turn: [0, 0.16, 0] }); K.beam([0.7, 0.97, 0.02], [0.78, 1.26, -0.1], 0.016, '#f6f1e6', { sides: 3 });
    K.drum([[0, 0.12], [0.1, 0.15], [0.14, 0.15]], STONE, { at: [1.0, 0.95, -0.2], sides: 9 }); K.beam([1.0, 1.02, -0.2], [1.12, 1.28, -0.12], 0.028, '#c9bfae', { sides: 6 });
    K.within(K.place([1.05, 0.12, 0.95]), () => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.beam([Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], [Math.sin(a) * 0.26, 0.3, Math.cos(a) * 0.26], 0.035, '#3f4246', { sides: 5 }); } K.drum([[0.2, 0.2], [0.34, 0.36], [0.6, 0.38], [0.72, 0.31], [0.77, 0.36], [0.79, 0.3]], '#4b4f54', { sides: 11 }); K.lit(0.9, () => { K.drum([[0.69, 0.3], [0.71, 0.29]], '#6fe0b0', { sides: 11 }); for (let i = 0; i < 4; i++) K.ball(0.05 + 0.02 * (i % 2), '#a8ffd0', { at: [Math.sin(i * 1.9) * 0.16, 0.73, Math.cos(i * 1.9) * 0.15], sides: 6, rows: 4 }); K.rock([0.09, 0.07, 0.09], '#ff8238', { at: [0.05, 0, 0], sides: 5, rows: 3 }); K.rock([0.08, 0.06, 0.08], '#ffb04a', { at: [-0.1, 0, 0.08], sides: 5, rows: 3 }); }); });
    lampBox(K, -1.25, 1.42, 0.52, 0.8);
  },

  /** A small pavilion: a table with a map on it, a telescope, a globe, and a weathervane on the roof. */
  mapRoom(K) {
    K.box([3.0, 0.16, 2.5], shade(STONE, -0.05), { wonk: 0.06, vary: 0.16 }); K.box([2.7, 0.06, 2.2], '#a77b4f', { at: [0, 0.16, 0], vary: 0.18 });
    for (const x of [-1.2, 1.2]) for (const z of [-0.95, 0.95]) { K.box([0.17, 2.0, 0.17], TIMBER, { at: [x, 0.2, z], wonk: 0.03 }); K.beam([x, 1.75, z], [x * 0.72, 2.16, z], 0.045, TIMBER); }
    for (let i = 0; i < 6; i++) K.box([0.4, 1.94, 0.08], WOOD, { at: [-1.0 + i * 0.4, 0.2, -0.98], vary: 0.22, wonk: 0.02 }); // the back wall, with a big map on it
    K.box([1.45, 0.92, 0.04], '#ecdcb2', { at: [0, 0.92, -0.92], vary: 0.06, wonk: 0.04 }); for (const [x, y, w, h, c] of [[-0.35, 1.2, 0.36, 0.26, '#9fbf6a'], [0.32, 1.36, 0.4, 0.24, '#e6b95c'], [0.22, 1.02, 0.34, 0.2, '#74b9cc'], [-0.38, 1.54, 0.26, 0.16, '#a98bd0']]) K.box([w, h, 0.02], c, { at: [x, y, -0.885], wonk: 0.07 });
    K.box([0.06, 0.06, 0.03], '#e8503a', { at: [0.34, 1.46, -0.87] }); for (let i = 0; i < 4; i++) K.box([0.05, 0.018, 0.02], '#e8503a', { at: [-0.3 + i * 0.16, 1.32 + i * 0.035, -0.87], turn: [0, 0, 0.3] });
    K.box([1.25, 0.08, 0.72], '#b98a55', { at: [0.1, 0.9, 0.05], vary: 0.16 }); for (const x of [-0.42, 0.62]) for (const z of [-0.22, 0.32]) K.box([0.09, 0.7, 0.09], TIMBER, { at: [x, 0.21, z] });
    K.box([0.7, 0.02, 0.46], '#f0e3c0', { at: [0, 0.985, 0.06], turn: [0, 0.12, 0] }); K.box([0.2, 0.012, 0.16], '#9fbf6a', { at: [-0.1, 1.005, 0.02] }); K.box([0.18, 0.012, 0.14], '#74b9cc', { at: [0.14, 1.005, 0.13] });
    K.drum([[0, 0.09], [0.04, 0.07]], '#7a4d2b', { at: [0.58, 0.98, 0], sides: 7 }); K.ball(0.14, (r, i) => ((r * 3 + i) % 5 < 2 ? '#8fb865' : '#5fa9c4'), { at: [0.58, 1.17, 0], sides: 8, rows: 6 });
    K.within(K.place([-0.86, 0.22, 0.72], [0, -0.5, 0]), () => { for (let i = 0; i < 3; i++) { const a = i * 2.094; K.beam([0, 0.92, 0], [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], 0.03, TIMBER); } K.tube([[0, 0.84, -0.42], [0, 1.0, 0.1], [0, 1.1, 0.42]], [0.055, 0.075, 0.1], (r) => (r % 2 ? '#d9a441' : '#b9822f'), { sides: 7 }); K.lit(0.5, () => K.ball([0.075, 0.075, 0.02], '#bfe6f5', { at: [0, 1.108, 0.45], sides: 7, rows: 3 })); });
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const id = r * 20 + i + (s > 0 ? 7 : 0), z = s * (1.42 - r * 0.38); K.box([0.62, 0.09, 0.56], (f) => shade(ROOF, (speck(id, 41) - 0.5) * 0.3 - (f === 4 ? 0 : 0.18)), { at: [-1.5 + i * 0.6 + (r % 2) * 0.06, 2.16 + r * 0.25, z], turn: [s * 0.58, 0, 0], wonk: 0.04 }); }
    K.box([3.5, 0.13, 0.2], TIMBER, { at: [0, 3.13, 0], wonk: 0.04 }); K.beam([1.2, 3.2, 0], [1.2, 3.75, 0], 0.025, '#3b3330'); K.beam([0.94, 3.62, 0], [1.46, 3.62, 0], 0.024, '#d9a441'); K.box([0.16, 0.2, 0.03], '#d9a441', { at: [0.94, 3.52, 0], wonk: 0.02 });
    lampBox(K, 1.0, 1.62, 1.02, 0.85); K.beam([1.0, 2.05, 0.95], [1.0, 2.08, 1.04], 0.03, TIMBER);
  },

  /** A round basin of stones with clear water, lilies, reeds and a flat stone to lie on. */
  pond(K) {
    K.drum([[0, 1.95], [0.07, 1.9]], '#8a7a58', { sides: 16, wonk: 0.05 });
    K.lit(0.12, () => K.drum([[0.05, 1.7], [0.1, 1.68]], WATER, { sides: 16, wonk: 0.04, vary: 0.16 })); K.lit(0.2, () => K.drum([[0.1, 0.9], [0.108, 0.88]], '#83cfe2', { at: [0.25, 0, -0.1], sides: 11, wonk: 0.2, vary: 0.12 }));
    for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.283, s = 0.2 + speck(i, 51) * 0.13; if (i === 4 || i === 5) continue; K.rock([s * 1.15, s * 0.85, s], shade('#a8a296', (speck(i, 52) - 0.5) * 0.2), { at: [Math.sin(a) * 1.78, 0.02, Math.cos(a) * 1.78], turn: [0, a * 2, 0], sides: 7, rows: 4 }); }
    K.rock([0.62, 0.17, 0.46], '#b8b2a4', { at: [1.6, 0, -0.32], turn: [0, 0.2, 0], sides: 8, rows: 4, wonk: 0.2 });
    for (let i = 0; i < 6; i++) { const a = 1.2 + i * 1.05, r = 0.55 + 0.6 * speck(i, 53), n = 7, s = 0.2 + 0.1 * speck(i, 54), x = Math.sin(a) * r, z = Math.cos(a) * r; K.drum([[0, s], [0.018, s * 0.96]], '#6fa04b', { at: [x, 0.11, z], sides: n, vary: 0.2 }); if (i % 2) { for (let k = 0; k < 5; k++) K.rock([0.05, 0.075, 0.05], i % 4 === 1 ? '#f3b7cb' : '#fbf3e4', { at: [x + Math.sin(k * 1.257) * 0.055, 0.125, z + Math.cos(k * 1.257) * 0.055], sides: 5, rows: 3, wonk: 0.1 }); K.ball(0.03, '#f2b632', { at: [x, 0.21, z], sides: 5, rows: 3 }); } }
    for (let i = 0; i < 9; i++) { const a = 3.4 + speck(i, 55) * 1.5, r = 1.35 + speck(i, 56) * 0.35, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.8 + speck(i, 57) * 0.6, l = (speck(i, 58) - 0.5) * 0.3; K.tube([[x, 0, z], [x + l * 0.4, h * 0.6, z], [x + l, h, z]], [0.026, 0.02, 0.006], shade(MOSS, -0.15 + speck(i, 59) * 0.25), { sides: 3 }); if (i % 2) K.tube([[x + l * 0.4, h * 0.62, z], [x + l * 0.66, h * 0.86, z]], [0.05, 0.044], '#7a4c2c', { sides: 5 }); }
  },

  /** Boulders piled up, with steps of wood, a rope and a flag on top. */
  climbingRock(K) {
    const grey = '#a59f94', at = (r, i, k = 0) => shade(grey, (speck(r, i, 61) - 0.5) * 0.24 + k);
    K.rock([1.15, 0.72, 1.02], (r, i) => at(r, i, -0.06), { sides: 9, rows: 6, wonk: 0.22, sink: 0.2 }); K.rock([0.78, 0.52, 0.72], (r, i) => at(r + 9, i), { at: [-0.16, 0.92, -0.1], turn: [0, 0.8, 0], sides: 8, rows: 5, wonk: 0.24, sink: 0.35 }); K.rock([0.5, 0.36, 0.46], (r, i) => at(r + 19, i, 0.06), { at: [-0.05, 1.5, -0.14], turn: [0, 2, 0], sides: 7, rows: 5, wonk: 0.2, sink: 0.4 });
    for (const [x, y, z, s] of [[0.98, 0, 0.62, 0.34], [-1.08, 0, 0.52, 0.28], [-0.7, 0, -0.98, 0.32], [1.22, 0, -0.2, 0.2]]) K.rock([s, s * 0.8, s], at(s * 9, 3, -0.05), { at: [x, y, z], turn: [0, x * 5, 0], sides: 7, rows: 4 });
    for (const [x, y, z, s] of [[-0.62, 0.95, 0.42, 0.3], [0.5, 1.0, -0.5, 0.26], [0.1, 1.86, -0.1, 0.22], [0.95, 0.52, 0.3, 0.2]]) K.rock([s, 0.09, s * 0.8], MOSS, { at: [x, y, z], turn: [0, x * 7, 0], sides: 7, rows: 3, vary: 0.26 });
    for (let i = 0; i < 4; i++) K.within(K.place([0.36 - i * 0.12, 0.34 + i * 0.36, 1.02 - i * 0.24], [0.1, 0.35, 0]), () => { K.box([0.52, 0.08, 0.24], WOOD, { vary: 0.2, wonk: 0.03 }); for (const s of [-1, 1]) K.beam([s * 0.18, 0.02, 0.05], [s * 0.18, -0.12, -0.2], 0.03, TIMBER); });
    K.beam([-0.05, 1.7, -0.14], [-0.05, 2.66, -0.14], 0.032, TIMBER); K.facet([[-0.05, 2.62, -0.14], [0.52, 2.46, -0.08], [-0.05, 2.28, -0.14]], '#e0614a'); K.facet([[-0.05, 2.28, -0.14], [0.52, 2.46, -0.08], [-0.05, 2.62, -0.14]], '#c44f3c'); K.ball(0.055, '#f2c14e', { at: [-0.05, 2.7, -0.14], sides: 6, rows: 4 });
    K.tube([[0.15, 1.78, 0.18], [0.72, 1.2, 0.52], [0.98, 0.6, 0.86], [1.05, 0.04, 1.1]], [0.028, 0.028, 0.028, 0.028], '#d8c08a', { sides: 4 }); for (let i = 1; i < 4; i++) K.ball(0.055, '#c4a868', { at: [0.15 + i * 0.27, 1.78 - i * 0.42, 0.18 + i * 0.24], sides: 5, rows: 3 });
  },

  /** A cloth roof over cushions and a mat, with a low table and a lantern. */
  restingPlace(K) {
    K.box([3.0, 0.07, 2.4], '#a77b4f', { vary: 0.16, wonk: 0.05 }); K.box([2.3, 0.03, 1.7], '#4f7f8c', { at: [0, 0.07, 0], wonk: 0.04 }); K.box([1.9, 0.02, 1.3], '#e8c98a', { at: [0, 0.1, 0], wonk: 0.04 });
    for (const x of [-1.3, 1.3]) for (const z of [-1.0, 1.0]) { K.beam([x, 0, z], [x * 0.98, 2.2, z * 0.98], 0.06, TIMBER); K.rock([0.16, 0.12, 0.16], STONE, { at: [x, 0, z], sides: 6, rows: 3 }); }
    // The cloth hangs between the poles, in stripes, seen from both sides.
    const n = 8, m = 5, y = (u, v) => 2.2 + 0.42 * (1 - Math.abs(v)) - 0.16 * (1 - u * u) - 0.1 * Math.sin(Math.abs(v) * Math.PI), at = (i, j) => { const u = (i / n) * 2 - 1, v = (j / (m * 2)) * 2 - 1; return [u * 1.5, y(u, v), v * 1.22]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m * 2; j++) { const c = i % 2 ? '#d9694e' : '#f2dfb8', q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; K.facet(q, c); K.facet(q.slice().reverse(), shade(c, -0.22)); }
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = at(i, s < 0 ? 0 : m * 2), b = at(i + 1, s < 0 ? 0 : m * 2), tip = [(a[0] + b[0]) / 2, a[1] - 0.2, a[2] + s * 0.02], c = i % 2 ? '#c45a42' : '#e6cf9f'; K.facet([a, tip, b], c); K.facet([b, tip, a], shade(c, -0.1)); }
    for (const [x, z, r, c, t] of [[-0.75, -0.5, 0.36, '#e6a33e', 0.3], [0.1, -0.72, 0.33, '#c1577c', 1.1], [0.85, -0.42, 0.35, '#6f9a5a', 2], [-0.9, 0.3, 0.3, '#5d7fc0', 0.8]]) K.rock([r, 0.15, r], c, { at: [x, 0.1, z], turn: [0, t, 0], sides: 8, rows: 4, wonk: 0.08, vary: 0.12, sink: 0.05 });
    K.drum([[0.1, 0.26], [0.26, 0.22], [0.3, 0.34], [0.34, 0.33]], '#8f5f38', { at: [0.62, 0, 0.42], sides: 8 }); K.drum([[0, 0.05], [0.09, 0.075]], '#f0e3c0', { at: [0.55, 0.34, 0.36], sides: 6 }); K.drum([[0, 0.05], [0.09, 0.075]], '#74b9cc', { at: [0.74, 0.34, 0.5], sides: 6 });
    lampBox(K, 0, 1.62, 0, 0.8); K.beam([0, 2.02, 0], [0, 2.5, 0], 0.012, '#3b3330', { sides: 3 });
  },

  /** Warm sand between four logs, with a bucket, a rake and a small castle. */
  sandBath(K) {
    K.drum([[0, 1.62], [0.1, 1.56], [0.15, 0.8]], '#e7cf98', { sides: 13, wonk: 0.08, vary: 0.12 });
    for (const [x, z, s, h] of [[-0.62, 0.42, 0.42, 0.13], [0.55, -0.5, 0.46, 0.14], [0.1, 0.62, 0.3, 0.1]]) K.rock([s, h, s * 0.8], '#f0dcac', { at: [x, 0.09, z], turn: [0, x * 4, 0], sides: 8, rows: 3, wonk: 0.12, vary: 0.1 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3, b = a + 0.92; if (i === 1) continue; K.beam([Math.sin(a) * 1.68, 0.13, Math.cos(a) * 1.68], [Math.sin(b) * 1.68, 0.13, Math.cos(b) * 1.68], 0.15, shade('#9a6b41', (speck(i, 71) - 0.5) * 0.2), { sides: 7 }); }
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; K.rock([0.17, 0.14, 0.15], '#b3aca0', { at: [Math.sin(a) * 1.85, 0, Math.cos(a) * 1.85], turn: [0, a, 0], sides: 6, rows: 3 }); }
    K.within(K.place([-0.85, 0.1, -0.7], [0, 0.4, 0]), () => { for (const [x, z, h] of [[-0.2, 0, 0.3], [0.2, 0, 0.3], [0, -0.16, 0.42]]) { K.drum([[0, 0.13], [h, 0.1], [h + 0.04, 0.12], [h + 0.08, 0.12]], '#d8bb7e', { at: [x, 0, z], sides: 7 }); } K.box([0.36, 0.18, 0.12], '#dcc086', { at: [0, 0, 0.02] }); K.beam([0, 0.48, -0.16], [0, 0.74, -0.16], 0.012, TIMBER, { sides: 3 }); K.facet([[0, 0.73, -0.16], [0.17, 0.67, -0.16], [0, 0.6, -0.16]], '#e0614a'); K.facet([[0, 0.6, -0.16], [0.17, 0.67, -0.16], [0, 0.73, -0.16]], '#c44f3c'); });
    K.drum([[0, 0.1], [0.22, 0.14], [0.24, 0.13]], '#4f9ab8', { at: [0.98, 0.12, 0.55], sides: 8 }); K.beam([1.35, 0.2, -0.75], [0.62, 0.2, -1.25], 0.022, TIMBER, { sides: 4 }); K.beam([0.5, 0.18, -1.12], [0.72, 0.18, -1.4], 0.024, TIMBER, { sides: 4 });
  },

  /** Three flat stones in the grass. Put one after the other, they make a path. */
  stones(K) { for (const [x, z, s, t] of [[-0.14, -0.4, 0.3, 0], [0.16, 0.02, 0.33, 1.3], [-0.1, 0.42, 0.28, 2.2]]) K.rock([s, 0.075, s * 0.84], shade('#b9b1a3', (speck(s * 99, 72) - 0.5) * 0.2), { at: [x, 0, z], turn: [0, t, 0], sides: 8, rows: 3, wonk: 0.14, vary: 0.14, sink: 0.02 }); },

  lamp(K) {
    for (let i = 0; i < 4; i++) K.rock([0.13, 0.1, 0.12], STONE, { at: [Math.sin(i * 1.6) * 0.13, 0, Math.cos(i * 1.6) * 0.13], turn: [0, i, 0], sides: 6, rows: 3 });
    K.box([0.13, 2.35, 0.13], TIMBER, { taper: 0.2, wonk: 0.04 }); K.beam([0, 2.24, 0], [0, 2.3, 0.42], 0.035, TIMBER); K.beam([0, 1.92, 0], [0, 2.26, 0.27], 0.028, TIMBER);
    lampBox(K, 0, 1.72, 0.38, 1.2);
  },

  /** A bed of flowers in all colours, with a ring of small stones. */
  flowers(K) {
    K.drum([[0, 0.72], [0.09, 0.64], [0.14, 0.3]], SOIL, { sides: 11, wonk: 0.12, vary: 0.2 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; K.rock([0.13, 0.11, 0.1], shade('#b3aca0', (speck(i, 81) - 0.5) * 0.24), { at: [Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72], turn: [0, a, 0], sides: 6, rows: 3 }); }
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4, r = 0.56 * Math.sqrt((i + 0.4) / 19), x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.3 + 0.2 * speck(i, 82) + (0.6 - r) * 0.2, c = PETALS[(i * 2 + Math.floor(speck(i, 83) * 2)) % PETALS.length], t = [x + (speck(i, 84) - 0.5) * 0.1, h, z + (speck(i, 85) - 0.5) * 0.1];
      K.beam([x, 0.08, z], t, 0.014, '#5d8a3c', { sides: 3 }); K.rock([0.1, 0.035, 0.06], LEAF, { at: [x, 0.12, z], turn: [0, a, 0], sides: 5, rows: 3 });
      if (i % 3 === 2) K.ball([0.07, 0.085, 0.07], c, { at: [t[0], h + 0.03, t[2]], sides: 6, rows: 4, vary: 0.2 }); else { for (let k = 0; k < 5; k++) K.rock([0.052, 0.026, 0.052], c, { at: [t[0] + Math.sin(k * 1.257) * 0.066, h, t[2] + Math.cos(k * 1.257) * 0.066], sides: 5, rows: 2, wonk: 0.1, sink: 0 }); K.ball([0.038, 0.034, 0.038], '#f2b632', { at: [t[0], h + 0.035, t[2]], sides: 5, rows: 3 }); }
    }
  },
};

/** A woven basket heaped with fruit, about 0.45 m across at `s` = 1. */
export function addBasket(K, [x, y, z] = [0, 0, 0], s = 1) {
  K.within(K.place([x, y, z], [0, 0, 0], [s, s, s]), () => {
    K.drum([[0, 0.17], [0.09, 0.215], [0.18, 0.235], [0.25, 0.25]], (r, i) => shade((r + i) % 2 ? '#c98f4c' : '#a87238', (speck(r, i, 91) - 0.5) * 0.14), { sides: 10 }); K.drum([[0.24, 0.27], [0.285, 0.265]], '#b98044', { sides: 10 });
    for (const [px, pz, r, c, py] of [[0.1, 0.06, 0.1, '#d8483a', 0.28], [-0.11, 0.05, 0.095, '#e8a13a', 0.28], [0.0, -0.12, 0.1, '#c8d65a', 0.28], [0.13, -0.09, 0.07, '#8a4fb0', 0.29], [-0.13, -0.09, 0.075, '#d8483a', 0.29], [0.0, 0.02, 0.09, '#e6bb4a', 0.38]]) { K.ball(r, c, { at: [px, py, pz], sides: 7, rows: 5, vary: 0.14 }); K.beam([px, py + r * 0.85, pz], [px + 0.015, py + r + 0.05, pz], 0.01, '#5a4326', { sides: 3 }); }
    K.tube(Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * Math.PI) * 0.25, 0.26 + Math.sin((i / 6) * Math.PI) * 0.3, 0]), Array(7).fill(0.022), '#a87238', { sides: 5 });
  });
}

/** Builds one into a kit. Something without a drawing gets a crate, never nothing. */
export const addBuilding = (K, kind) => (MAKE[kind] ? MAKE[kind](K) : K.box([1.2, 1.2, 1.2], '#b98a55', { vary: 0.2 }));
/** Where one shines, measured from its own middle: [x, y, z, size, strength]. */
export const LIGHTS = { research: [[1.05, 1.0, 0.95, 0.9, 0.55], [1.05, 0.14, 0.95, 2, 0.2], [-0.68, 1.3, -0.15, 0.6, 0.4]], lamp: [[0, 1.85, 0.38, 0.85, 0.6], [0, 0.03, 0.38, 2.3, 0.22]], restingPlace: [[0, 1.74, 0, 0.6, 0.45], [0, 0.12, 0.2, 2.2, 0.16]], mapRoom: [[1.0, 1.74, 1.02, 0.6, 0.5], [0.9, 0.2, 1.3, 1.8, 0.16]] };

/** A lot nobody uses yet: turned earth between four pegs with a string around them. */
export function addEmptyLot(K, half = 1.5) {
  const c = [[-half, -half], [half, -half], [half, half], [-half, half]];
  c.forEach(([x, z], i) => { const [q, w] = c[(i + 1) % 4]; K.box([0.1, 0.5 + speck(i, 95) * 0.08, 0.1], TIMBER, { at: [x, 0, z], taper: 0.2, wonk: 0.03 }); K.beam([x, 0.4, z], [(x + q) / 2, 0.33, (z + w) / 2], 0.014, '#e6d6a8', { sides: 3 }); K.beam([(x + q) / 2, 0.33, (z + w) / 2], [q, 0.4, w], 0.014, '#e6d6a8', { sides: 3 }); });
}
/** The sign at the fence in front of land that can be cleared: an axe over a stump. Its front is +Z. */
export function addLandSign(K) {
  K.box([0.12, 1.25, 0.12], TIMBER, { wonk: 0.04, taper: 0.12 }); K.box([0.86, 0.6, 0.08], '#d9b67c', { at: [0, 0.86, 0.06], vary: 0.12, wonk: 0.05, turn: [0, 0, 0.03] });
  K.box([0.3, 0.2, 0.03], '#7a4d2b', { at: [0.02, 0.92, 0.11] }); K.box([0.32, 0.05, 0.03], '#c99a62', { at: [0.02, 1.11, 0.115] }); K.beam([-0.24, 0.98, 0.13], [0.12, 1.36, 0.13], 0.024, '#5b3a26'); K.box([0.17, 0.14, 0.04], '#8f9aa0', { at: [0.13, 1.25, 0.12], turn: [0, 0, -0.75] });
}
