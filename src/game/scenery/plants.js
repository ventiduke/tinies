// Plants and stones as shapes to scatter. White parts take the colour given to each copy.

import * as THREE from 'three';
import { createKit, shade, speck } from './kit.js';

const once = (make) => { let made = null; return () => (made ||= make()); };

/** A fir with stacked skirts, about 5 m tall. */
export const firShape = once(() => {
  const K = createKit(11);
  K.drum([[0, 0.3], [0.5, 0.2], [1.6, 0.16]], '#6b4a30', { sides: 6, wonk: 0.1 });
  [[1.0, 1.55, 1.75], [2.05, 1.22, 1.6], [3.0, 0.88, 1.35], [3.8, 0.52, 1.15]].forEach(([y, r, h], n) => {
    const sides = 8, spin = n * 0.37, ring = (k, w, drop) => Array.from({ length: sides }, (_, i) => {
      const a = ((i + spin) / sides) * Math.PI * 2, q = w * (0.92 + 0.16 * speck(n, i, k));
      return new THREE.Vector3(Math.sin(a) * q, y + drop - (i % 2) * 0.09 * w, Math.cos(a) * q);
    });
    K.skinRows([[new THREE.Vector3(0.03 * n, y + h, 0.02 * n)], ring(1, r, 0), ring(2, r * 0.55, 0.12), [new THREE.Vector3(0, y + 0.3, 0)]],
      (row, i) => shade('#ffffff', -0.03 - 0.16 * speck(n, row, i) - (row > 0 ? 0.42 : 0) - (3 - n) * 0.035));
  });
  return K.geometry();
});

/** A round leafy tree, about 4 m tall. */
export const roundTreeShape = once(() => {
  const K = createKit(12);
  K.drum([[0, 0.26], [0.6, 0.17], [2, 0.14]], '#75513a', { sides: 6, wonk: 0.15 });
  for (const [x, y, z, s] of [[0, 1.35, 0, 1.25], [0.75, 1.75, 0.25, 0.8], [-0.7, 1.6, -0.2, 0.85], [0.05, 2.35, -0.1, 0.9]]) K.rock([s, s * 0.85, s], (r, i) => shade('#ffffff', -0.2 * speck(r, i, s * 9) - r * 0.05), { at: [x, y, z], sides: 8, rows: 5, sink: 0, wonk: 0.22 });
  return K.geometry();
});

/** A slim leafy tree, about 4.5 m tall. */
export const slimTreeShape = once(() => {
  const K = createKit(14);
  K.drum([[0, 0.2], [0.5, 0.13], [1.8, 0.11]], '#7c5a40', { sides: 6, wonk: 0.15 });
  for (const [x, y, z, s, h] of [[0, 1.0, 0, 0.85, 1.35], [0.1, 2.7, 0.05, 0.6, 0.95], [-0.42, 1.0, 0.2, 0.5, 0.6]]) K.rock([s, h, s], (r, i) => shade('#ffffff', -0.2 * speck(r, i, s * 9) - r * 0.05), { at: [x, y, z], sides: 7, rows: 6, sink: 0, wonk: 0.18 });
  return K.geometry();
});

export const bushShape = once(() => {
  const K = createKit(13);
  for (const [x, z, s] of [[0, 0, 0.5], [0.42, 0.1, 0.36], [-0.38, -0.08, 0.4]]) K.rock([s, s * 0.9, s], (r, i) => shade('#ffffff', -0.22 * speck(r, i, s * 9) - r * 0.05), { at: [x, 0, z], sides: 7, rows: 4, wonk: 0.25 });
  return K.geometry();
});

/** A clump of grass. Each blade is a bent, folded leaf. */
const clump = (seed, blades, tall, wide, spread) => {
  const K = createKit(seed);
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * 6.283 + speck(seed, b) * 0.9, h = tall * (0.62 + 0.5 * speck(seed, b, 2)), w = wide * (0.8 + 0.4 * speck(seed, b, 3)), r = spread * (0.2 + 0.8 * speck(seed, b, 4)), lean = h * (0.16 + 0.3 * speck(seed, b, 5));
    const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), side = new THREE.Vector3(out.z, 0, -out.x), at = (up, away, across) => out.clone().multiplyScalar(r + away).addScaledVector(side, across).setY(up);
    const tone = (k) => shade('#ffffff', -0.12 * speck(seed, b, 7) - k);
    for (const s of [1, -1]) {
      const ridge = [at(0, 0, 0), at(h * 0.55, lean * 0.35, 0)], edge = [at(0, 0.02, s * w * 0.5), at(h * 0.5, lean * 0.3 + w * 0.2, s * w * 0.5)], tip = at(h, lean, 0);
      const quad = [ridge[0], edge[0], edge[1], ridge[1]], end = [ridge[1], edge[1], tip];
      K.facet(s > 0 ? quad : quad.slice().reverse(), tone(s > 0 ? 0.3 : 0.44)); K.facet(s > 0 ? end : end.slice().reverse(), tone(s > 0 ? 0 : 0.2));
    }
  }
  // Blades take the light of the ground they stand on, or half of each clump would be black.
  const g = K.geometry(), n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.y < 0) v.negate(); v.multiplyScalar(0.3); v.y += 1; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
};
export const tuftShape = once(() => clump(21, 6, 0.5, 0.13, 0.13));
/** Tall grass to a traveller's waist: broad flat blades, few facets, because there are thousands. */
export const bladesShape = once(() => {
  const K = createKit(23);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * 6.283 + speck(23, b), h = 0.62 + 0.42 * speck(23, b, 2), w = 0.085 + 0.03 * speck(23, b, 3), r = 0.1 + 0.16 * speck(23, b, 4), lean = 0.1 + 0.2 * speck(23, b, 5), t = a + 1.3 + speck(23, b, 6);
    const at = (y, out, across) => new THREE.Vector3(Math.sin(a) * (r + out) + Math.sin(t) * across, y, Math.cos(a) * (r + out) + Math.cos(t) * across), tone = (k) => shade('#ffffff', -0.14 * speck(23, b, 7) - k);
    K.facet([at(0, 0, -w * 0.6), at(0, 0, w * 0.6), at(h * 0.55, lean * 0.35, w), at(h * 0.55, lean * 0.35, -w)], tone(0.34)); K.facet([at(h * 0.55, lean * 0.35, -w), at(h * 0.55, lean * 0.35, w), at(h, lean, 0)], tone(0));
  }
  const g = K.geometry(), n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) { const x = n.getX(i) * 0.25, z = n.getZ(i) * 0.25, l = Math.hypot(x, 1, z); n.setXYZ(i, x / l, 1 / l, z / l); }
  return g;
});
export const sprigShape = once(() => clump(22, 4, 0.24, 0.09, 0.1));

/** A five-petalled flower on a stalk, 0.3 m tall. */
export const flowerShape = once(() => {
  const K = createKit(31);
  K.tube([[0, 0, 0], [0.02, 0.24, 0]], [0.016, 0.012], '#5d8a3c', { sides: 3 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283, p = (r, y, d) => new THREE.Vector3(0.02 + Math.sin(a + d) * r, y, Math.cos(a + d) * r);
    K.facet([p(0.02, 0.245, 0), p(0.085, 0.262, -0.42), p(0.125, 0.285, 0), p(0.085, 0.262, 0.42)], shade('#ffffff', -0.12 * (i % 2)));
  }
  K.ball([0.035, 0.028, 0.035], '#f2b632', { at: [0.02, 0.262, 0], sides: 5, rows: 3 });
  return K.geometry();
});

/** A round-headed flower, like a clover: the little balls of the meadow. */
export const cloverShape = once(() => {
  const K = createKit(32);
  K.tube([[0, 0, 0], [0, 0.13, 0]], [0.014, 0.012], '#5d8a3c', { sides: 3 });
  K.ball([0.085, 0.08, 0.085], '#ffffff', { at: [0, 0.17, 0], sides: 6, rows: 4, vary: 0.22 });
  return K.geometry();
});

export const stoneShape = once(() => { const K = createKit(41); K.rock([1, 0.75, 0.85], '#ffffff', { vary: 0.16, sides: 7, rows: 5 }); return K.geometry(); });

/** Reeds with a brown head on some, about 1.3 m tall. */
export const reedShape = once(() => {
  const K = createKit(51);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9, r = 0.05 + 0.13 * speck(51, i), h = 0.8 + 0.6 * speck(51, i, 2), x = Math.sin(a) * r, z = Math.cos(a) * r, lean = 0.12 * h;
    K.tube([[x, 0, z], [x * 1.4, h * 0.6, z * 1.4], [x * 1.4 + Math.sin(a) * lean, h, z * 1.4 + Math.cos(a) * lean]], [0.022, 0.018, 0.005], shade('#ffffff', -0.25 * speck(51, i, 3)), { sides: 3 });
    if (i < 3) K.tube([[x * 1.4, h * 0.62, z * 1.4], [x * 1.5, h * 0.86, z * 1.5]], [0.04, 0.036], '#7a4c2c', { sides: 5 });
  }
  return K.geometry();
});

/** A lily pad with a notch, lying flat. */
export const lilyShape = once(() => {
  const K = createKit(61), pts = Array.from({ length: 9 }, (_, i) => { const a = 0.3 + (i / 8) * 5.7; return new THREE.Vector3(Math.sin(a) * 0.3, 0.012 + 0.01 * (i % 2), Math.cos(a) * 0.3); });
  for (let i = 0; i < 8; i++) K.facet([new THREE.Vector3(0, 0.006, 0), pts[i], pts[i + 1]], shade('#ffffff', -0.16 * speck(61, i)));
  return K.geometry();
});
