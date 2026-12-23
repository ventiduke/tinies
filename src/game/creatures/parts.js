// Pieces the coded creatures share: eyes, brows, spikes, and the numbers behind a pose.

import * as THREE from 'three';
import { createKit, matt, rimLight, shade, speck } from '../scenery/kit.js';
import { strike, gait, blink } from './motion.js';

export { createKit, matt, shade, speck, gait };
export const DEG = Math.PI / 180, DARK = '#16151f';
export const v = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);

/** Points on the front of a ball at `at`: (x, y) as seen from ahead. */
export const front = (at, size) => (x, y, lift = 0) => v(at[0] + x, at[1] + y, at[2] + size[2] * Math.sqrt(Math.max(0, 1 - (x / size[0]) ** 2 - (y / size[1]) ** 2)) + lift);
/** A colour with a little variety from facet to facet. */
export const tone = (color, id, vary = 0.16, fade = 0) => (r, i) => shade(color, (speck(id, r, i) - 0.5) * vary - r * fade);
/** Turns +Y towards `dir` at a place. */
export const towards = (at, dir) => new THREE.Matrix4().compose(at.isVector3 ? at : v(...at), new THREE.Quaternion().setFromUnitVectors(UP, v(...dir).normalize()), v(1, 1, 1));

/** A big dark eye with one pale highlight, on a joint of its own so it can blink. */
export function eye(K, name, parent, at, dir, size, { color = DARK, sides = 8 } = {}) {
  const p = at.isVector3 ? at : v(...at), bone = K.joint(name, p.toArray(), parent), m = towards(p, dir);
  const rows = [[0.55, 0.45], [0.42, 0.85], [0, 1]].map(([y, k], r) => Array.from({ length: sides }, (_, i) => { const a = ((i + (r % 2) / 2) / sides) * 6.283; return v(Math.sin(a) * size * 0.82 * k, y * size * 0.62, Math.cos(a) * size * k); }));
  K.skinRows([[v(0, size * 0.4, 0)], ...rows], tone(color, 3, 0.1), { bone, place: m });
  // Up and to the same side in both eyes, whichever way the eye looks.
  const spot = p.clone().addScaledVector(v(...dir).normalize(), size * 0.34).add(v(size * 0.24, size * 0.36, 0));
  K.lit(0.35, () => K.skinRows([[v(0, size * 0.14, 0)], Array.from({ length: 5 }, (_, i) => v(Math.sin(i * 1.2566) * size * 0.24, 0, Math.cos(i * 1.2566) * size * 0.26))], () => '#ffffff', { bone, place: towards(spot, dir) }));
  return bone;
}

/** A heavy slanted brow. `side` is 1 for the creature's left. */
export function brow(K, bone, at, side, [w, h, d], color, slant = 0.45) {
  K.box([w, h, d], color, { bone, at, turn: [0.15, side * 0.3, side * slant], wonk: 0.012, vary: 0.12 });
}

/** A flat-sided spike pointing along `dir`. */
export function spike(K, bone, at, dir, length, width, paint, { sides = 4, flat = 1, spin = 0 } = {}) {
  K.skinRows([[v(0, length, 0)], Array.from({ length: sides }, (_, i) => { const a = ((i + spin) / sides) * 6.283; return v(Math.sin(a) * width, 0, Math.cos(a) * width * flat); })], paint, { bone, place: towards(at, dir) });
}

/** A row of rings around the Z axis: [z, y, wide, high]. Good for bodies that lie along the ground. */
export const rings = (list, sides, id = 0, wonk = 0) => list.map(([z, y, w, h], r) => (w < 0.002 ? [v(0, y, z)] : Array.from({ length: sides }, (_, i) => {
  const a = -((i + (r % 2) * 0.5) / sides) * 6.283, k = 1 + (speck(id, r, i) - 0.5) * wonk;
  return v(Math.sin(a) * w * k, y + Math.cos(a) * h * k, z);
})));

/** The parts of a pose every creature uses. `stride` is the ground covered while a foot is down. */
export function feel(m, stride, every = 3.7) {
  const hit = strike(m), hurt = Math.max(0, 1 - m.sinceHurt / 0.28), t = m.time + m.offset;
  return { t, hit, back: Math.max(0, -hit), fore: Math.max(0, hit), run: m.pace, calm: 1 - m.pace, hurt, step: (m.walked / stride) * Math.PI, breath: Math.sin(t * 2.1), glance: Math.sin(t * 0.55) * Math.sin(t * 0.23 + 1), lid: Math.max(0.08, blink(t, every) * (1 - hurt * 0.85)) };
}

/** A material with some shine, for shells and jelly. */
export function glossy(roughness) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => rimLight(s, mat);
  mat.customProgramCacheKey = () => 'glossy';
  return mat;
}

/** Everything index.js needs: shared geometry, a material, and the pose. */
export function creature(K, pose, material = () => matt({ side: THREE.DoubleSide, rim: true })) {
  let shared = null;
  return { build(mat) { shared ||= K.geometry(); return K.body(shared, mat); }, material, pose };
}
