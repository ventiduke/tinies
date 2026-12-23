// What stands around the yard: fence, gate, packing bench, breeding station, fire and string lights.

import * as THREE from 'three';
import { createKit, matt, shade, speck } from '../scenery/kit.js';
import { WOOD, TIMBER, STONE } from './cottage.js';

const IRON = '#3b3330', FLAME = '#ffcf6e', CANVAS = '#96643f';

const lampBox = (K, x, y, z, s = 1) => {
  K.drum([[0, 0.13 * s], [0.04 * s, 0.13 * s]], IRON, { at: [x, y - 0.04 * s, z], sides: 4 });
  K.lit(1.35, () => K.drum([[0, 0.09 * s], [0.26 * s, 0.11 * s]], FLAME, { at: [x, y, z], sides: 4, vary: 0.06 }));
  K.drum([[0, 0.17 * s], [0.14 * s, 0]], IRON, { at: [x, y + 0.25 * s, z], sides: 4 });
  K.beam([x, y + 0.36 * s, z], [x, y + 0.5 * s, z], 0.02 * s, IRON);
};

/** The timber gate, 5 m wide with its beam 3.4 m up. Used at home and in the wild. */
export function addGate(K, { sign = true } = {}) {
  for (const s of [-1, 1]) {
    K.box([0.42, 3.3, 0.42], TIMBER, { at: [s * 2.1, 0, 0], taper: 0.14, wonk: 0.07 });
    for (let i = 0; i < 4; i++) K.rock([0.32, 0.24, 0.3], STONE, { at: [s * 2.1 + Math.cos(i * 1.7) * 0.32, 0, Math.sin(i * 1.7) * 0.32], turn: [0, i, 0], sides: 6, rows: 4 });
    K.beam([s * 2.1, 2.45, 0], [s * 1.35, 3.28, 0], 0.1, WOOD);
    lampBox(K, s * 1.55, 2.62, 0.02);
  }
  K.tube([[-2.85, 3.34, 0], [-1.2, 3.46, 0], [0, 3.52, 0], [1.2, 3.46, 0], [2.85, 3.34, 0]], [0.17, 0.22, 0.24, 0.22, 0.17], (r, i) => shade(TIMBER, speck(r, i, 77) * 0.14), { sides: 6 });
  for (let i = 0; i < 9; i++) K.box([0.62, 0.07, 0.95], '#8a5638', { at: [-2.48 + i * 0.62, 3.72 + 0.12 * (1 - Math.abs(i - 4) / 4), 0], vary: 0.26, wonk: 0.05, turn: [0, 0, (4 - i) * 0.02] });
  if (sign) {
    // A hanging board with a small round face on it: the way out to the creatures.
    for (const s of [-1, 1]) K.beam([s * 0.6, 3.4, 0], [s * 0.6, 3.05, 0], 0.025, IRON);
    K.box([1.7, 0.66, 0.1], '#d9b67c', { at: [0, 2.42, 0], vary: 0.12, wonk: 0.05 });
    for (const s of [-1, 1]) {
      const z = s * 0.07;
      K.ball([0.2, 0.19, 0.05], '#7a4d2b', { at: [0, 2.74, z], sides: 9, rows: 5 });
      for (const e of [-1, 1]) { K.ball([0.035, 0.045, 0.03], '#f3e3c0', { at: [e * 0.075, 2.78, z + s * 0.045], sides: 5, rows: 3 }); K.beam([e * 0.09, 2.9, z], [e * 0.17, 3.02, z], 0.022, '#7a4d2b'); }
      for (const e of [-1, 1]) K.ball([0.07, 0.07, 0.03], '#b98548', { at: [e * 0.56, 2.74, z], sides: 6, rows: 3 });
    }
  }
}

/** Posts and two rails around a circle, leaving `gap` radians open at `angle`. */
export function addFence(K, radius, angle, gap) {
  const n = Math.floor((2 * Math.PI * radius) / 2.35), at = (i) => angle + gap + ((2 * Math.PI - 2 * gap) * i) / n;
  for (let i = 0; i <= n; i++) {
    const a = at(i), x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    K.box([0.2, 1.08 + speck(i, 5) * 0.16, 0.2], WOOD, { at: [x, 0, z], turn: [(speck(i, 1) - 0.5) * 0.12, -a, (speck(i, 2) - 0.5) * 0.12], taper: 0.2, vary: 0.24, wonk: 0.05 });
    if (i === n) break;
    const b = at(i + 1), p = [Math.cos(b) * radius, Math.sin(b) * radius];
    for (const y of [0.42, 0.84]) K.beam([x, y + (speck(i, y) - 0.5) * 0.1, z], [p[0], y + (speck(i, y, 3) - 0.5) * 0.1, p[1]], 0.062, shade(WOOD, -0.06 + speck(i, y, 9) * 0.14), { end: 0.055 });
  }
}

/** The packing bench: a table with a sack being filled, crates, a barrel and a lamp on a pole. */
export function addBench(K) {
  for (let i = 0; i < 4; i++) K.box([2.25, 0.1, 0.25], WOOD, { at: [0, 0.86, -0.375 + i * 0.25], vary: 0.2, wonk: 0.025 });
  for (const x of [-0.95, 0.95]) { for (const z of [-0.36, 0.36]) K.box([0.14, 0.88, 0.14], TIMBER, { at: [x, 0, z], turn: [z * 0.2, 0, -x * 0.09] }); K.box([0.1, 0.1, 0.8], TIMBER, { at: [x, 0.34, 0] }); }
  K.box([1.9, 0.08, 0.3], TIMBER, { at: [0, 0.34, 0] });
  addSack(K, [-0.5, 0.96, 0], 0.62);
  const crate = (x, y, z, s, turn = 0) => { K.box([s, s * 0.78, s], '#b98a55', { at: [x, y, z], turn: [0, turn, 0], vary: 0.16 }); for (const e of [-1, 1]) for (const h of [0.06, 0.6]) K.within(K.place([x, y, z], [0, turn, 0]), () => K.box([s * 1.06, s * 0.13, 0.05], TIMBER, { at: [0, s * h, e * s * 0.5] })); };
  crate(1.65, 0, 0.25, 0.68, 0.25); crate(1.6, 0.53, 0.2, 0.48, -0.3); crate(0.55, 0.96, -0.1, 0.4, 0.4);
  K.drum([[0, 0.05], [0.16, 0.055]], '#d7e6df', { at: [0.05, 0.96, 0.28], sides: 6 }); K.drum([[0, 0.04], [0.2, 0.05]], '#e0b56a', { at: [0.2, 0.96, 0.2], sides: 6 });
  for (let i = 0; i < 3; i++) K.drum([[0, 0.2 - i * 0.02], [0.055, 0.2 - i * 0.02]], '#cfa867', { at: [1.05, 0.96 + i * 0.05, 0.22], sides: 9, vary: 0.2 });
  K.box([0.15, 2.5, 0.15], TIMBER, { at: [-1.35, 0, -0.55], wonk: 0.05, taper: 0.2 });
  K.beam([-1.35, 2.42, -0.55], [-0.72, 2.42, -0.4], 0.05, TIMBER);
  lampBox(K, -0.78, 1.92, -0.42, 1.05);
}

/** A tied sack, `s` metres across, with two patches. */
export function addSack(K, [x, y, z], s) {
  K.drum([[0, 0.36 * s], [0.2 * s, 0.52 * s], [0.5 * s, 0.5 * s], [0.78 * s, 0.28 * s], [0.92 * s, 0.11 * s], [1.08 * s, 0.2 * s]], CANVAS, { at: [x, y, z], sides: 9, wonk: 0.12, vary: 0.16 });
  K.drum([[0, 0.15 * s], [0.07 * s, 0.15 * s]], '#d8b777', { at: [x, y + 0.87 * s, z], sides: 8 });
}

/** The breeding station: stone steps, three leaning stones and a bowl for the light that floats above. */
export function addStation(K) {
  const slab = '#8d86a3', edge = '#aca3c4', deep = '#756d8c';
  K.drum([[0, 1.5], [0.26, 1.46]], deep, { sides: 8, wonk: 0.04, vary: 0.16, spin: 0.5 });
  K.drum([[0.26, 1.18], [0.56, 1.12]], slab, { sides: 8, wonk: 0.05, vary: 0.16 });
  K.drum([[0.56, 0.56], [0.8, 0.44], [0.98, 0.62]], edge, { sides: 8, vary: 0.14 });
  K.lit(0.9, () => K.drum([[0.985, 0.46], [0.995, 0.46]], '#b58cff', { sides: 8 }));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39; K.lit(0.75, () => K.box([0.05, 0.13, 0.04], '#b58cff', { at: [Math.sin(a) * 1.075, 0.34, Math.cos(a) * 1.075], turn: [0, a, 0], wonk: 0 })); }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283 + 0.5, h = 2.0 + i * 0.32, m = K.place([Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85], [0, -a - Math.PI / 2, 0]);
    K.within(m.multiply(K.place([0, 0, 0], [0.13, 0, 0.05 * (i - 1)])), () => {
      K.box([0.62, h, 0.42], slab, { taper: 0.3, wonk: 0.12, vary: 0.18 });
      K.box([0.5, 0.34, 0.36], edge, { at: [0, h - 0.04, 0], taper: 0.55, wonk: 0.1 });
      for (let k = 0; k < 3; k++) K.lit(1, () => K.box([0.2 - k * 0.04, 0.05, 0.03], '#c49bff', { at: [(k % 2 ? 0.05 : -0.04), 0.75 + k * 0.34, 0.2 - k * 0.018], wonk: 0.01 }));
      for (const s of [-1, 1]) K.rock([0.22, 0.17, 0.2], deep, { at: [s * 0.34, 0, 0.12], turn: [0, s + i, 0], sides: 6, rows: 4 });
    });
  }
}

/** A ring of stones with crossed logs, and four seats around it. */
export function addFirePit(K) {
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; K.rock([0.23 + speck(i, 1) * 0.06, 0.2 + speck(i, 2) * 0.05, 0.2], shade(STONE, -0.12 + speck(i, 3) * 0.12), { at: [Math.cos(a) * 0.76, 0, Math.sin(a) * 0.76], turn: [0, a * 3, 0], sides: 6, rows: 4 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; K.beam([Math.cos(a) * 0.5, 0.07, Math.sin(a) * 0.5], [Math.cos(a) * -0.07, 0.42, Math.sin(a) * -0.07], 0.085, (r) => shade(r === 0 ? '#ff8a3c' : '#4a2c1c', speck(i, r) * 0.1), { sides: 6 }); }
  K.lit(1.2, () => { for (let i = 0; i < 7; i++) K.rock([0.1, 0.07, 0.1], '#ff7a2c', { at: [Math.cos(i * 0.9) * 0.24, 0.02, Math.sin(i * 0.9) * 0.24], sides: 5, rows: 3 }); });
  for (const [n, a] of [0.9, 2.5, 4.2, 5.5].entries()) {
    const x = Math.cos(a) * 2.3, z = Math.sin(a) * 2.3, dx = -Math.sin(a) * 0.88, dz = Math.cos(a) * 0.88;
    K.tube([[x - dx, 0.27, z - dz], [x, 0.29, z], [x + dx, 0.27, z + dz]], [0.27, 0.29, 0.26], (r, i) => (r === 0 || r === 3 ? shade(i % 2 ? '#d9a566' : '#c98f52', -0.02) : shade('#7d4c2c', speck(n, r, i) * 0.16 - 0.06)), { sides: 9 });
    for (const s of [-0.55, 0.55]) K.rock([0.14, 0.1, 0.2], STONE, { at: [x + dx * s, 0, z + dz * s], turn: [0, a, 0], sides: 5, rows: 3 });
  }
}

/** A sagging wire with bulbs between two points. Returns where the bulbs are. */
export function addLights(K, from, to, count, sag) {
  const at = (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag, from[2] + (to[2] - from[2]) * t], bulbs = [];
  for (let i = 0; i < 14; i++) K.beam(at(i / 14), at((i + 1) / 14), 0.014, IRON, { sides: 3 });
  for (let i = 1; i < count; i++) { const p = at(i / count); p[1] -= 0.1; bulbs.push(p); K.lit(1.4, () => K.ball([0.065, 0.085, 0.065], ['#ffdf9a', '#ffcb80', '#fff0c4'][i % 3], { at: p, sides: 6, rows: 4 })); }
  return bulbs;
}

/** Fire: tongues that stretch and lean, all in one draw call. */
export function createFlames(count = 7, reach = 0.26) {
  const K = createKit(150);
  K.lit(1, () => K.drum([[0, 0.55], [0.3, 1], [0.62, 0.62], [1, 0]], (r, i) => shade('#ffffff', -0.1 * ((r + i) % 2)), { sides: 6 }));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), mesh = new THREE.InstancedMesh(K.mesh(matt()).geometry, mat, count);
  mesh.frustumCulled = false;
  const colors = ['#ff6a2a', '#ff8d30', '#ffb23e', '#ffe07a'].map((c) => new THREE.Color(c)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < count; i++) mesh.setColorAt(i, colors[i === count - 1 ? 3 : i === count - 2 ? 2 : i % 2]);
  return {
    mesh,
    sync(time, size = 1) {
      for (let i = 0; i < count; i++) {
        const inner = i >= count - 2, a = i * 2.4, r = inner ? 0.02 : reach, beat = 0.75 + 0.25 * Math.sin(time * (7 + i) + i * 2) + 0.12 * Math.sin(time * 13 + i);
        e.set(Math.sin(time * 5 + i) * 0.12 - Math.cos(a) * 0.16, a + time * 0.6, Math.cos(time * 4 + i * 2) * 0.12 + Math.sin(a) * 0.1);
        m.compose(p.set(Math.sin(a) * r * size, 0.08 * size + (inner ? 0.05 : 0), Math.cos(a) * r * size), q.setFromEuler(e), s.set((inner ? 0.17 : 0.2) * size, (inner ? 0.95 : 0.72) * beat * size, (inner ? 0.17 : 0.2) * size));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
