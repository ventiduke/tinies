// The coat of an evolution: every facet of a plain body gets a colour of its own, and what an evolution grows on its
// body becomes part of it, so all of this costs no extra draw call. The bodies are not changed, each evolution gets a copy.
//
// A coat has up to three colours: the creature's own, and one for each of its two forms. How much of the body a colour
// covers is exactly how much of that form is in the evolution. Where it lies is the pattern, which goes with the field.

import * as THREE from 'three';
import { speck } from '../scenery/kit.js';
import { LIVING } from './living.js';

const light = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** What kinds of patterns there are: a height for each place on the body, from -1 to 1 in every direction. The first form's colour takes the highest places, the second's the lowest. */
const PATTERNS = [
  ([, y]) => y, // from the back down
  ([x, y, z], s) => Math.sin((z * 1.15 + y * 0.25) * 6.5 + s), // stripes
  ([, y, z]) => z + y * 0.35, // from the face to the tail
  (p, s) => { let near = 9; for (let i = 0; i < 9; i++) near = Math.min(near, Math.hypot(Math.abs(p[0]) - speck(s, i), p[1] - speck(s, i, 1) * 1.5 + 0.5, p[2] - speck(s, i, 2) * 2 + 1)); return -near; }, // spots
  ([x, y]) => -Math.abs(x) + y * 0.2, // a line down the back, and the sides
  ([x, y, z], s) => Math.sin(x * 2.6 + s) + Math.sin(z * 3.1 + s * 2.3) + Math.sin(y * 2.8 + s * 3.7), // patches
  ([x, y, z]) => x * 0.9 + z * 0.35 - y * 0.2, // two halves
];
export const PATTERN_COUNT = PATTERNS.length;

const plain = new Map();
/** The meshes of a body at rest with a list of their facets: where each is, how large, and which must stay as they are. Read once for each species. */
function facetsOf(speciesId, body) {
  if (plain.has(speciesId)) return plain.get(speciesId);
  const list = [], box = new THREE.Box3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), eye = LIVING[speciesId]?.eye;
  body.updateMatrixWorld(true); const back = body.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  body.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.color) return;
    const g = o.geometry, at = g.attributes.position, col = g.attributes.color, index = g.index, n = (index ? index.count : at.count) / 3, facets = [];
    M.multiplyMatrices(back, o.matrixWorld);
    const eyes = o.isSkinnedMesh ? new Set(o.skeleton.bones.flatMap((q, i) => (/^eye/.test(q.name) ? [i] : []))) : null; let last = null, old = null;
    for (let t = 0; t < n; t++) {
      const v = [0, 1, 2].map((k) => (index ? index.getX(t * 3 + k) : t * 3 + k)), color = new THREE.Color(col.getX(v[0]), col.getY(v[0]), col.getZ(v[0]));
      a.fromBufferAttribute(at, v[0]).applyMatrix4(M); b.fromBufferAttribute(at, v[1]).applyMatrix4(M); c.fromBufferAttribute(at, v[2]).applyMatrix4(M);
      box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      const mid = a.clone().add(b).add(c).divideScalar(3), area = b.sub(a).cross(c.sub(a)).length() / 2, bright = light(color);
      const keep = eyes ? eyes.has(g.attributes.skinIndex.getX(v[0])) : !!eye && Math.hypot(Math.abs(mid.x) - eye[0], mid.y - eye[1], mid.z - eye[2]) < eye[3] * 1.15;
      // Two triangles in a row with one colour are one flat facet, and stay one.
      if (last && last.tris.length === 1 && old.equals(color) && last.mid.distanceToSquared(mid) < (area + last.area) * 3) { last.mid.lerp(mid, area / Math.max(1e-9, area + last.area)); last.area += area; last.tris.push(t); last = null; continue; }
      last = { mid, area, color, bright, tris: [t], keep: keep || bright < 0.012 || Math.min(color.r, color.g, color.b) > 0.72 }; old = color; facets.push(last);
    }
    // Where each joint has taken the shape by now: a body of the library already hovers when it is made.
    const joints = o.isSkinnedMesh ? o.skeleton.bones.map((q, i) => back.clone().multiply(q.matrixWorld).multiply(o.skeleton.boneInverses[i]).multiply(o.bindMatrix)) : null;
    list.push({ mesh: o.name, geometry: g, count: n, facets, matrix: M.clone(), joints });
  });
  const size = box.getSize(new THREE.Vector3()).multiplyScalar(0.5), mid = box.getCenter(new THREE.Vector3()), all = list.flatMap((m) => m.facets).filter((f) => !f.keep);
  for (const f of all) f.at = [(f.mid.x - mid.x) / size.x, (f.mid.y - mid.y) / size.y, (f.mid.z - mid.z) / size.z];
  const area = all.reduce((n, f) => n + f.area, 0), out = { list, all, area, bright: all.reduce((n, f) => n + f.bright * f.area, 0) / Math.max(1e-9, area) };
  if (all.length) plain.set(speciesId, out); return out;
}

/** Can this body be dyed? A placeholder cannot. */
export const dyeable = (speciesId, body) => facetsOf(speciesId, body).all.length > 0;

/** Joins what grew on a body to its geometry. `grown`: [{ geometry, bone }], in metres of the body. */
function join(m, colors, grown) {
  const g = m.geometry, index = g.index, was = g.attributes, n = m.count * 3, more = grown.reduce((s, x) => s + x.geometry.attributes.position.count, 0), out = new THREE.BufferGeometry(), skinned = !!was.skinIndex;
  const position = new Float32Array((n + more) * 3), normal = new Float32Array((n + more) * 3), color = new Float32Array((n + more) * 3), glow = new Float32Array(n + more), skin = skinned && new Uint16Array((n + more) * 4), weight = skinned && new Float32Array((n + more) * 4);
  for (let i = 0; i < n; i++) {
    const v = index ? index.getX(i) : i;
    for (const [to, from] of [[position, was.position], [normal, was.normal]]) { to[i * 3] = from.getX(v); to[i * 3 + 1] = from.getY(v); to[i * 3 + 2] = from.getZ(v); }
    if (was.glow) glow[i] = was.glow.getX(v);
    if (skinned) for (let k = 0; k < 4; k++) { skin[i * 4 + k] = was.skinIndex.getComponent(v, k); weight[i * 4 + k] = was.skinWeight.getComponent(v, k); }
  }
  color.set(colors); let at = n;
  for (const { geometry, bone } of grown) {
    const h = geometry.clone().applyMatrix4((m.joints?.[bone] || m.matrix).clone().invert()), c = h.attributes.position.count;
    position.set(h.attributes.position.array, at * 3); normal.set(h.attributes.normal.array, at * 3); color.set(h.attributes.color.array, at * 3); if (h.attributes.glow) glow.set(h.attributes.glow.array, at);
    if (skinned) for (let i = at; i < at + c; i++) { skin[i * 4] = bone; weight[i * 4] = 1; }
    at += c;
  }
  out.setAttribute('position', new THREE.BufferAttribute(position, 3)); out.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); out.setAttribute('color', new THREE.BufferAttribute(color, 3)); out.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  if (skinned) { out.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); }
  return out;
}

/**
 * The geometries of an evolution, by the ones they stand in for. `share` is how much of the body each of the two
 * `colors` covers, 0 to 1. `pattern` says where, `seed` moves it about. With `seam` a line of that colour runs where two meet.
 */
export function dye(speciesId, body, { colors, share, pattern, seed, seam = null, grown = [] }) {
  const { list, all, area, bright } = facetsOf(speciesId, body), way = PATTERNS[pattern % PATTERNS.length], out = new Map(), c = new THREE.Color(), paint = new Map();
  const order = all.map((f, i) => ({ f, v: way(f.at, seed) + (speck(seed, i) - 0.5) * 0.09 })).sort((a, b) => b.v - a.v); let done = 0;
  for (const { f } of order) {
    const k = (done + f.area / 2) / area, edge = (x) => x > 0.02 && x < 0.98 && Math.abs(k - x) < 0.035, i = k < share[0] ? 0 : k > 1 - share[1] ? 1 : -1; done += f.area;
    if (seam && (edge(share[0]) || edge(1 - share[1]))) paint.set(f, c.copy(seam).multiplyScalar(0.85 + 0.3 * speck(seed, done)).clone());
    // A facet keeps its own light and dark, so the shape of the creature stays clear.
    else if (i >= 0) paint.set(f, f.color.clone().lerp(c.copy(colors[i]).multiplyScalar(Math.max(0.55, Math.min(1.5, 0.62 + 0.38 * (f.bright / bright)))), 0.88));
  }
  for (const m of list) {
    const color = new Float32Array(m.count * 9), body = !/^wing/i.test(m.mesh);
    for (const f of m.facets) { const p = paint.get(f) || f.color; for (const t of f.tris) for (let k = 0; k < 3; k++) p.toArray(color, t * 9 + k * 3); }
    out.set(m.geometry, join(m, color, body ? grown : []));
  }
  return out;
}
