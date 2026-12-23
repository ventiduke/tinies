// How an evolved form looks: the same creature in a colour of its own, wearing something that can
// be seen from far away. It works on every body, whether it was loaded or made in code.

import * as THREE from 'three';
import { createKit, matt, shade, speck } from '../scenery/kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), WHITE = new THREE.Color('#ffffff');
/** A flat pointed blade standing up from `at`, leaning outwards. */
const blade = (K, at, tall, wide, paint, lean = [0, 0, 0], sides = 4) => K.within(K.place(at, lean), () => K.drum([[0, wide * 0.7], [tall * 0.3, wide], [tall, 0.001]], paint, { sides, vary: 0.2 }));

/** Each is about one body wide (1 = the creature's own width) and stands on its back at 0. */
const WEARS = {
  flames(K) { K.lit(0.75, () => [[0, 0, 0, 0.95, 0.2], [0.02, 0, 0.3, 0.62, 0.15], [-0.03, 0, -0.32, 0.7, 0.16], [0.24, -0.04, -0.06, 0.55, 0.13], [-0.24, -0.04, 0.02, 0.5, 0.13]].forEach(([x, y, z, t, w], i) => { blade(K, [x, y - 0.06, z], t, w, i ? '#ff7a2a' : '#ffb03a', [-0.25 - z * 0.3, i, -x * 0.9], 5); blade(K, [x, y - 0.03, z + 0.03], t * 0.6, w * 0.62, '#ffd05a', [-0.2 - z * 0.3, i, -x * 0.9], 5); })); },
  embers(K) { K.lit(1.4, () => { for (let i = 0; i < 9; i++) { const a = i * 0.698, r = 0.62 + 0.2 * speck(i); K.rock([0.075, 0.075, 0.075], i % 2 ? '#ff7a2a' : '#ffc04a', { at: [Math.sin(a) * r, 0.05 + speck(i, 2) * 0.5, Math.cos(a) * r], sides: 5, rows: 3, sink: 0 }); } }); },
  bolts(K) { K.lit(1.4, () => { for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, p = (r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r), s = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(0.07), w = [[0.85, 0.75], [0.95, 0.42], [0.8, 0.4], [0.92, 0.02]]; for (let k = 0; k < 3; k++) { const c = p(...w[k]), d = p(...w[k + 1]), e = 1 - k * 0.3; K.facet([c.clone().addScaledVector(s, e), c.clone().addScaledVector(s, -e), d.clone().addScaledVector(s, -e * 0.6), d.clone().addScaledVector(s, e * 0.6)], '#ffe45c'); K.facet([c.clone().addScaledVector(s, -e), c.clone().addScaledVector(s, e), d.clone().addScaledVector(s, e * 0.6), d.clone().addScaledVector(s, -e * 0.6)], '#ffd23a'); } } }); },
  motes(K) { K.lit(1.3, () => { for (let i = 0; i < 7; i++) { const a = i * 0.898, r = 0.8 + 0.25 * speck(i, 5); K.ball(0.055 + 0.03 * speck(i, 6), i % 2 ? '#ffd0f4' : '#fff6c8', { at: [Math.sin(a) * r, -0.1 + speck(i, 7) * 0.7, Math.cos(a) * r], sides: 6, rows: 4 }); } }); },
  spores(K) { for (const [x, z, h, s] of [[0, 0, 0.42, 0.24], [0.26, 0.1, 0.24, 0.16], [-0.22, 0.16, 0.28, 0.17], [0.05, -0.32, 0.26, 0.17]]) { K.drum([[-0.08, 0.055], [h, 0.045]], '#efe6c4', { at: [x, 0, z], sides: 6 }); K.lit(0.6, () => { K.drum([[0, s], [s * 0.45, s * 0.86], [s * 0.85, 0.02]], '#b6d23c', { at: [x, h - 0.03, z], sides: 8, vary: 0.16 }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + x * 9; K.ball(s * 0.15, '#f4ffc0', { at: [x + Math.sin(a) * s * 0.55, h + s * 0.4, z + Math.cos(a) * s * 0.55], sides: 5, rows: 3 }); } }); } },
  crown(K) { K.lit(0.55, () => { K.drum([[0, 0.3], [0.12, 0.32]], '#f5c443', { sides: 10, vary: 0.12 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; blade(K, [Math.sin(a) * 0.29, 0.08, Math.cos(a) * 0.29], 0.34, 0.08, '#ffd65a', [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]); } }); K.lit(1.1, () => { for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; K.ball(0.05, '#b04dff', { at: [Math.sin(a) * 0.33, 0.07, Math.cos(a) * 0.33], sides: 5, rows: 3 }); } }); },
  leaves(K) { K.lit(0.25, () => { for (let r = 0; r < 2; r++) for (let i = 0; i < 6 - r; i++) { const a = (i / (6 - r)) * 6.283 + r * 0.5, d = V(Math.sin(a), 0, Math.cos(a)), s = V(d.z, 0, -d.x), long = 0.62 - r * 0.18, p = (o, y, w) => d.clone().multiplyScalar(o * long).addScaledVector(s, w * 0.19).setY(y); for (const e of [1, -1]) { const f = [p(0, -0.04, 0), p(0.5, 0.26 + r * 0.16, e), p(1, 0.16 + r * 0.3, 0), p(0.5, 0.2 + r * 0.14, 0)]; const c = shade(r ? '#9bdc62' : '#5fb04c', e > 0 ? 0.08 : -0.14); K.facet(f, c); K.facet(f.slice().reverse(), c); } } K.ball(0.12, '#ffe07a', { at: [0, 0.1, 0], sides: 7, rows: 5 }); }); },
  drops(K, color = '#5fc0ff') { K.lit(0.8, () => { for (let i = 0; i < 6; i++) { const a = i * 1.047, r = 0.78, s = 0.1 + 0.04 * (i % 2); K.drum([[0, 0.01], [s * 0.7, s], [s * 1.5, s * 0.7], [s * 2.8, 0.001]], color, { at: [Math.sin(a) * r, 0.05 + (i % 3) * 0.17, Math.cos(a) * r], sides: 7, vary: 0.16 }); } }); },
  crystals(K) { K.lit(0.5, () => { for (const [x, z, t, w] of [[0, 0, 0.95, 0.17], [0.2, 0.08, 0.6, 0.12], [-0.2, 0.05, 0.68, 0.13], [0.06, -0.28, 0.58, 0.12], [-0.08, 0.27, 0.46, 0.1]]) K.within(K.place([x, -0.08, z], [z * 1.3, x * 7, -x * 1.5]), () => K.drum([[0, w * 0.75], [t * 0.7, w], [t, 0.001]], '#c2ecff', { sides: 6, vary: 0.24 })); }); },
  plates(K) { for (let i = 0; i < 5; i++) { const z = 0.42 - i * 0.21, s = 1 - Math.abs(i - 2) * 0.2; blade(K, [0, -0.06, z], 0.52 * s, 0.17 * s, i % 2 ? '#aab7c6' : '#d5dee8', [-0.25, 0.785, 0]); } for (const s of [-1, 1]) for (let i = 0; i < 3; i++) blade(K, [s * 0.3, -0.1, 0.26 - i * 0.26], 0.34, 0.12, '#8e9cad', [0, 0.785, -s * 0.8]); },
};
const TURNS = new Set(['embers', 'bolts', 'motes', 'drops']);
const shapes = new Map(), mat = matt({ side: THREE.DoubleSide }), backs = new Map(), ray = new THREE.Raycaster(), box = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();

/** Where the back of a species is, and how wide it is. Measured once, from a body at rest. */
function backOf(speciesId, body) {
  if (backs.has(speciesId)) return backs.get(speciesId);
  let out = { y: 0.4, z: 0, w: 0.5 };
  body.updateMatrixWorld(true); box.setFromObject(body);
  if (!box.isEmpty()) {
    box.getSize(size); box.getCenter(mid);
    const z = mid.z - size.z * 0.12; ray.set(V(0.001, box.max.y + 1, z), V(0, -1, 0));
    const hit = ray.intersectObject(body, true)[0];
    out = { y: hit ? hit.point.y : box.max.y * 0.8, z, w: Math.min(size.x, size.z * 1.1) };
  }
  if (speciesId === 'sparkMoth') out.w = 0.66; // the wings are not its body
  backs.set(speciesId, out);
  return out;
}

/** Turns plain bodies into those of a form. `skins` are their materials, as models.js gives them. */
export function wearForm(db, speciesId, formId, bodies, skins) {
  const F = db.trip?.form[formId]; if (!F) return;
  const tint = new THREE.Color(F.tint).lerp(WHITE, 0.12);
  for (const s of skins) if (s.color) { s.color.multiply(tint); s.mat.color.copy(s.color); }
  const key = F.wears; if (!WEARS[key]) return;
  if (!shapes.has(key + (key === 'drops' ? F.of : ''))) { const K = createKit(820 + shapes.size); const c = { slickBeetle: '#2a2530', frostSnail: '#d8f2ff' }[F.of]; WEARS[key](K, ...(key === 'drops' && c ? [c] : [])); shapes.set(key + (key === 'drops' ? F.of : ''), K.geometry()); }
  const at = backOf(speciesId, bodies[0]);
  for (const b of bodies) {
    const m = new THREE.Mesh(shapes.get(key + (key === 'drops' ? F.of : '')), mat);
    m.name = 'wears'; m.position.set(0, at.y, at.z); m.scale.setScalar(at.w * (TURNS.has(key) ? 0.95 : 1.05));
    if (TURNS.has(key)) m.position.y *= 0.55;
    b.add(m); b.userData.wears = { m, turns: TURNS.has(key), flicker: key === 'flames', base: m.scale.x };
  }
}
/** Things that circle a creature circle, and flames flicker. */
export function moveWears(body, time, seed) {
  const w = body.userData.wears; if (!w) return;
  if (w.turns) { w.m.rotation.y = time * 1.3 + seed; }
  if (w.flicker) w.m.scale.set(w.base, w.base * (1 + 0.14 * Math.sin(time * 9 + seed) + 0.07 * Math.sin(time * 17 + seed)), w.base);
}
