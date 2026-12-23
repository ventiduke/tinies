// The cottage: plaster and timber under a shingle roof, lit from inside. Its front faces +Z.

import * as THREE from 'three';
import { createKit, matt, shade, speck } from '../scenery/kit.js';

export const WOOD = '#8f5f38', TIMBER = '#5b3a26', PLASTER = '#f0dcb8', ROOF = '#b24a30', STONE = '#9a958f', GLASS = '#ffc860';
const W = 5.2, D = 4.2, WALL = 2.55, RIDGE = 4.75, EAVE = 3.15;
const PETALS = ['#ff8fae', '#ffe07a', '#ffffff', '#c79cff'];

export function buildCottage() {
  const K = createKit(100), z = D / 2, group = new THREE.Group();

  // ---- Walls: a stone foot, plaster, and the triangle under the roof ---------------------------
  K.box([W + 0.12, 0.34, D + 0.12], STONE, { vary: 0.14 });
  K.box([W, WALL - 0.3, D], PLASTER, { at: [0, 0.3, 0], vary: 0.06 });
  for (const s of [1, -1]) {
    const tri = [new THREE.Vector3(-W / 2 * s, WALL, z * s), new THREE.Vector3(W / 2 * s, WALL, z * s), new THREE.Vector3(0, RIDGE - 0.12, z * s)];
    K.facet(tri, shade(PLASTER, -0.03));
  }
  for (let i = 0; i < 9; i++) K.rock([0.2 + speck(i, 1) * 0.12, 0.13 + speck(i, 2) * 0.09, 0.1], STONE, { at: [-2.45 + (i % 5) * 0.32 + (i > 4 ? 3.55 : 0), 0.28 + speck(i, 3) * 0.5 * (i % 2), z - 0.03], sides: 6, rows: 4 });

  // ---- Timber ----------------------------------------------------------------------------------
  const post = (x, zz, h, w = 0.24, y = 0) => K.box([w, h, w], TIMBER, { at: [x, y, zz], wonk: 0.04 });
  for (const x of [-1, 1]) for (const s of [-1, 1]) post(x * (W / 2 - 0.05), s * (z - 0.05), WALL + 0.05, 0.28);
  for (const s of [-1, 1]) {
    K.box([W + 0.1, 0.24, 0.2], TIMBER, { at: [0, WALL - 0.12, s * z] });
    K.box([0.2, 0.22, D], TIMBER, { at: [s * W / 2, WALL - 0.12, 0] });
    post(-0.86, s * z, WALL, 0.18); post(0.86, s * z, WALL, 0.18);
    K.box([0.2, 1.95, 0.18], TIMBER, { at: [0, WALL, s * z] });
    for (const x of [-1, 1]) K.beam([x * 1.55, WALL + 0.1, s * z], [x * 0.12, WALL + 1.35, s * z], 0.1, TIMBER);
    K.beam([s * W / 2, 0.4, -1.7], [s * W / 2, WALL - 0.1, -0.5], 0.09, TIMBER);
    K.beam([s * W / 2, 0.4, 1.7], [s * W / 2, WALL - 0.1, 0.5], 0.09, TIMBER);
  }

  // ---- Roof: rows of shingles over two slopes ---------------------------------------------------
  const slope = Math.atan2(RIDGE - 2.32, EAVE), long = Math.hypot(RIDGE - 2.32, EAVE), rows = 7, deep = D + 1.0;
  for (const s of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const n = 7, at = ((r + 0.5) / rows) * long, cx = s * (EAVE - Math.cos(slope) * at), cy = 2.32 + Math.sin(slope) * at;
      for (let i = 0; i < n; i++) {
        const w = deep / n, off = (r % 2) * 0.12 - 0.06, id = r * 10 + i + (s > 0 ? 100 : 0);
        K.box([long / rows + 0.13, 0.1, w * 0.985], (f) => shade(ROOF, (speck(id) - 0.5) * 0.3 - (f === 4 ? 0 : 0.18)), { at: [cx, cy + speck(id, 4) * 0.035, -deep / 2 + w * (i + 0.5) + off], turn: [0, 0, -s * (slope - 0.07)], wonk: 0.035 });
      }
    }
    // Barge boards along the front and back edges, and a board under the eaves.
    for (const e of [-1, 1]) K.beam([s * (EAVE + 0.06), 2.2, e * (deep / 2 - 0.03)], [0, RIDGE + 0.04, e * (deep / 2 - 0.03)], 0.11, TIMBER);
  }
  for (let i = 0; i < 6; i++) K.box([0.42, 0.16, deep / 6 + 0.02], ROOF, { at: [0, RIDGE - 0.03, -deep / 2 + (deep / 6) * (i + 0.5)], taper: 0.25, vary: 0.24, wonk: 0.05 });

  // ---- Chimney ---------------------------------------------------------------------------------
  for (let r = 0; r < 6; r++) for (const s of [-1, 1]) K.box([0.42 + (r % 2 ? 0.05 * s : 0), 0.33, 0.78], STONE, { at: [1.55 + s * 0.2, 3.05 + r * 0.32, -0.7], vary: 0.26, wonk: 0.06 });
  K.box([1.0, 0.16, 0.98], shade(STONE, -0.12), { at: [1.55, 4.95, -0.7] });
  K.box([0.5, 0.05, 0.5], '#2b2420', { at: [1.55, 5.1, -0.7] });

  // ---- Door, windows, lamps --------------------------------------------------------------------
  for (let i = 0; i < 4; i++) K.box([0.29, 1.95, 0.1], '#6d4428', { at: [-0.435 + i * 0.29, 0.16, z + 0.03], vary: 0.2, wonk: 0.012 });
  K.box([1.36, 0.16, 0.22], TIMBER, { at: [0, 2.1, z + 0.04] });
  for (const y of [0.5, 1.65]) K.box([1.12, 0.1, 0.06], '#3a2a24', { at: [0, y, z + 0.1] });
  K.ball(0.065, '#e8b64c', { at: [0.42, 1.08, z + 0.14], sides: 6, rows: 4 });
  for (const x of [-1.72, 1.72]) {
    K.box([1.02, 1.0, 0.1], TIMBER, { at: [x, 1.12, z + 0.02] });
    K.lit(1.05, () => { for (const i of [-1, 1]) for (const j of [0, 1]) K.box([0.37, 0.37, 0.05], shade(GLASS, j ? 0.12 : -0.06), { at: [x + i * 0.215, 1.2 + j * 0.43, z + 0.06], vary: 0.1, wonk: 0 }); });
    for (const i of [-1, 1]) K.box([0.3, 0.98, 0.07], '#3f7d76', { at: [x + i * 0.69, 1.13, z + 0.05], vary: 0.16 });
    K.box([1.16, 0.26, 0.34], WOOD, { at: [x, 0.8, z + 0.22], taper: -0.06 });
    for (let i = 0; i < 6; i++) {
      const fx = x - 0.45 + i * 0.18, fz = z + 0.2 + speck(i, x) * 0.12;
      K.rock([0.13, 0.12, 0.12], '#5f8f3f', { at: [fx, 1.02, fz], sides: 5, rows: 3 });
      K.ball(0.065, PETALS[(i + (x > 0 ? 1 : 0)) % 4], { at: [fx, 1.2 + 0.05 * (i % 2), fz + 0.05], sides: 5, rows: 3, vary: 0.2 });
    }
  }
  const lamp = (x, y, zz) => {
    K.beam([x, y + 0.42, zz - 0.3], [x, y + 0.42, zz], 0.035, '#33291f'); K.beam([x, y + 0.42, zz], [x, y + 0.3, zz], 0.018, '#33291f');
    K.drum([[0, 0.12], [0.03, 0.12]], '#33291f', { at: [x, y - 0.03, zz], sides: 4 });
    K.lit(1.35, () => K.drum([[0, 0.085], [0.24, 0.1]], '#ffd27a', { at: [x, y, zz], sides: 4, vary: 0.06 }));
    K.drum([[0, 0.15], [0.12, 0]], '#33291f', { at: [x, y + 0.23, zz], sides: 4 });
  };
  lamp(0, 2.42, z + 0.42); lamp(-W / 2 - 0.02, 1.95, z + 0.34); lamp(W / 2 + 0.02, 1.95, z + 0.34);

  // ---- Step, barrel, firewood -------------------------------------------------------------------
  K.box([2.1, 0.16, 0.95], shade(STONE, 0.06), { at: [0, 0, z + 0.5], wonk: 0.08 });
  K.drum([[0, 0.3], [0.38, 0.38], [0.78, 0.3]], WOOD, { at: [2.95, 0, 1.5], sides: 9, vary: 0.22 });
  for (const y of [0.16, 0.56]) K.drum([[0, 0.352], [0.07, 0.36]], '#4b443f', { at: [2.95, y, 1.5], sides: 9 });
  for (let i = 0; i < 9; i++) { const r = i < 4 ? 0 : i < 7 ? 1 : 2, c = i - [0, 4, 7][r]; K.beam([-2.95 - 0.22, 0.13 + r * 0.22, 0.15 + c * 0.26 + r * 0.13], [-2.95 + 0.32, 0.13 + r * 0.22, 0.15 + c * 0.26 + r * 0.13], 0.125, (row) => (row === 0 || row === 2 ? shade('#d8a96a', speck(i, row) * 0.1) : shade(WOOD, -0.15 + speck(i) * 0.2)), { sides: 7 }); }

  const mat = matt({ transparent: false }), house = K.mesh(mat);
  group.add(house);

  // ---- Smoke -----------------------------------------------------------------------------------
  const P = createKit(140); P.rock([1, 0.9, 1], '#ffffff', { sides: 7, rows: 5, vary: 0.16, sink: 0, at: [0, -0.9, 0] });
  const puffs = new THREE.InstancedMesh(P.mesh(mat).geometry, matt({ transparent: true, opacity: 0.92 }), 8);
  puffs.frustumCulled = false; group.add(puffs);
  for (let i = 0; i < 8; i++) puffs.setColorAt(i, new THREE.Color('#cfc4bd'));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();

  let shown = 1;
  return {
    group,
    /** `blocked` is true while the house stands between the camera and the player: then it fades away. */
    sync(time, dt, blocked) {
      shown += ((blocked ? 0 : 1) - shown) * Math.min(1, dt * 9);
      if (Math.abs(shown - (blocked ? 0 : 1)) < 0.01) shown = blocked ? 0 : 1;
      const through = shown < 0.995;
      if (mat.transparent !== through) { mat.transparent = through; mat.needsUpdate = true; }
      mat.opacity = shown; mat.depthWrite = !through; mat.colorWrite = shown > 0; // its shadow stays
      for (let i = 0; i < 8; i++) {
        const k = (time * 0.07 + i / 8) % 1, s = (0.13 + k * 0.42) * Math.min(1, (1 - k) * 4) * Math.min(1, k * 14);
        puffs.setMatrixAt(i, m.compose(at.set(1.55 + Math.sin(k * 5 + i) * 0.2 + k * k * 1.7, 5.2 + k * 4.4, -0.7 + k * 0.5), q.setFromAxisAngle(up, i * 2 + time * 0.2), size.setScalar(Math.max(0.0001, s))));
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
    /** Lamps and windows, for the soft glows: [x, y, z, size, strength]. */
    lights: [[0, 2.54, z + 0.42, 0.8, 0.55], [-W / 2, 2.07, z + 0.34, 0.55, 0.45], [W / 2, 2.07, z + 0.34, 0.55, 0.45], [-1.72, 1.6, z + 0.15, 1.0, 0.24], [1.72, 1.6, z + 0.15, 1.0, 0.24]],
  };
}
