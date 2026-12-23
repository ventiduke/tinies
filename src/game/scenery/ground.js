// The ground: one wide sheet of facets, and flat patches painted on top of it (paths, a meadow, a
// terrain). Patches are drawn straight after the ground without a depth test, so they never flicker.

import * as THREE from 'three';
import { createSculpture, shade, speck } from '../sculpt.js';
import { matt } from './kit.js';

/** `height(x, z)` lifts the land, `paint(x, z)` colours it. Facets grow with the distance from the middle. */
export function groundSheet({ flat = 24, step = 3, far = 210, sides = 44, height = () => 0, paint }) {
  const S = createSculpture(), radii = [];
  for (let r = step; r < flat; r += step) radii.push(r);
  for (let r = flat, w = step; r < far; r += (w *= 1.32)) radii.push(r);
  radii.push(far);
  const rows = [[new THREE.Vector3(0, 0, 0)], ...radii.map((r, k) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + (k % 2) * 0.5) / sides) * Math.PI * 2, q = r + (k < radii.length - 1 ? (speck(k, i) - 0.5) * step * 0.7 : 0);
    const x = Math.sin(a) * q, z = Math.cos(a) * q;
    return new THREE.Vector3(x, height(x, z), z);
  }))];
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < sides; i++) {
    const a = rows[r], b = rows[r + 1], j = (i + 1) % sides, even = r % 2 === 0;
    const tri = (p, q, s, k) => S.facet([p, q, s], shade(paint((p.x + q.x + s.x) / 3, (p.z + q.z + s.z) / 3), (speck(r, i, k) - 0.5) * 0.09));
    if (a.length === 1) tri(a[0], b[i], b[j], 1);
    else if (even) { tri(a[i], b[i], b[j], 1); tri(a[i], b[j], a[j], 2); } else { tri(a[i], b[i], a[j], 1); tri(a[j], b[i], b[j], 2); }
  }
  const mesh = new THREE.Mesh(S.geometry(), matt());
  mesh.receiveShadow = true; mesh.renderOrder = -10;
  return mesh;
}

/** The same for a square place: an uneven grid, `step` apart inside `half` and wider beyond it. */
export function groundGrid({ half, step = 2.7, far = 210, height = () => 0, paint }) {
  const S = createSculpture(), line = [];
  for (let x = 0; x < half; x += step) line.push(x);
  for (let x = half, w = step; x < far; x += (w *= 1.4)) line.push(x);
  line.push(far);
  const axis = [...line.slice(1).reverse().map((x) => -x), ...line], n = axis.length;
  const at = (i, k) => { const rim = i === 0 || k === 0 || i === n - 1 || k === n - 1, x = axis[i] + (rim ? 0 : (speck(i, k, 1) - 0.5) * step * 0.7), z = axis[k] + (rim ? 0 : (speck(i, k, 2) - 0.5) * step * 0.7); return new THREE.Vector3(x, height(x, z), z); };
  const P = Array.from({ length: n * n }, (_, q) => at(q % n, Math.floor(q / n)));
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < n - 1; i++) {
    const a = P[k * n + i], b = P[(k + 1) * n + i], c = P[(k + 1) * n + i + 1], d = P[k * n + i + 1];
    const tri = (p, q, s, w) => S.facet([p, q, s], shade(paint((p.x + q.x + s.x) / 3, (p.z + q.z + s.z) / 3), (speck(i, k, w) - 0.5) * 0.055));
    if ((i + k) % 2) { tri(a, b, c, 3); tri(a, c, d, 4); } else { tri(a, b, d, 3); tri(b, c, d, 4); }
  }
  const mesh = new THREE.Mesh(S.geometry(), matt());
  mesh.receiveShadow = true; mesh.renderOrder = -10;
  return mesh;
}

/** Collects flat shapes. Later ones cover earlier ones. */
export function groundPatches() {
  const S = createSculpture();
  let n = 0;
  const p = (x, z) => new THREE.Vector3(x, 0, z);
  const tone = (color, i, vary) => shade(color, (speck(n, i) - 0.5) * vary);
  return {
    /** A round patch with an uneven edge, cut into facets. */
    blob(x, z, radius, color, { sides = 26, wonk = 0.08, vary = 0.07, rings = Math.max(1, Math.round(radius / 2.2)), stretch = 1 } = {}) {
      n += 1;
      const at = (k, i) => {
        const a = ((i + (k % 2) * 0.5) / sides) * Math.PI * 2, wave = 1 + (speck(n, i % sides) - 0.5) * wonk + Math.sin(a * 3 + n) * wonk * 0.5;
        const r = (k / rings) * radius * (k === rings ? wave : 1 + (speck(n, k, i % sides) - 0.5) * 0.12);
        return p(x + Math.sin(a) * r * stretch, z + Math.cos(a) * r);
      };
      for (let k = 0; k < rings; k++) for (let i = 0; i < sides; i++) {
        if (k === 0) S.facet([p(x, z), at(1, i), at(1, i + 1)], tone(color, i, vary));
        else if (k % 2) { S.facet([at(k, i), at(k + 1, i), at(k + 1, i + 1)], tone(color, k * 50 + i, vary)); S.facet([at(k, i), at(k + 1, i + 1), at(k, i + 1)], tone(color, k * 70 + i, vary)); } else { S.facet([at(k, i), at(k + 1, i), at(k, i + 1)], tone(color, k * 50 + i, vary)); S.facet([at(k, i + 1), at(k + 1, i), at(k + 1, i + 1)], tone(color, k * 70 + i, vary)); }
      }
    },
    /** A path through `points`, with edges that wander a little. */
    path(points, width, color, { vary = 0.08, wonk = 0.22 } = {}) {
      n += 1;
      const line = [];
      for (let k = 0; k < points.length - 1; k++) {
        const [a, b] = [points[k], points[k + 1]], steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
        for (let s = k ? 1 : 0; s <= steps; s++) line.push([a[0] + (b[0] - a[0]) * (s / steps), a[1] + (b[1] - a[1]) * (s / steps)]);
      }
      const edge = line.map(([x, z], i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l;
        const w = (q) => width / 2 + (speck(n, i, q) - 0.5) * wonk;
        return [p(x + nx * w(1), z + nz * w(1)), p(x - nx * w(2), z - nz * w(2))];
      });
      for (let i = 0; i < edge.length - 1; i++) {
        const [a, b] = edge[i], [c, d] = edge[i + 1];
        S.facet([a, c, b], tone(color, i * 2, vary)); S.facet([c, d, b], tone(color, i * 2 + 1, vary));
      }
    },
    geometry: () => S.geometry(),
    mesh(options = {}) {
      const mesh = new THREE.Mesh(S.geometry(), matt({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...options }));
      mesh.receiveShadow = true; mesh.renderOrder = -9;
      return mesh;
    },
  };
}
