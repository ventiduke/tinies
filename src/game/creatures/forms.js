// How an evolution looks: the same creature, and at a glance one can tell
//   what it is made of   its coat has the colours of its two forms, each on as much of the body as there is of that form
//                        (coat.js), its build leans the same way, and it wears what they wear: a little of it from a
//                        sixth, about half at a third, all of it from two thirds (data/trip.json says who wears what)
//   its floor            that many lights in a ring over its back. From floor 3 a band joins them, on 5 and 6 two
//   one of the best      golden seams in the coat and a golden star over it
//   which one it is      a pattern and something it grew, horns or a crest or a tail. Neighbours never have the same
//
// The plain creature and the two pure forms have no pattern and nothing grown: they are what the others are mixed from.
// All of it is part of the body or in one of two more shapes, so a body is at most two draw calls more than a plain one.

import * as THREE from 'three';
import { createKit, matt, shade, speck } from '../scenery/kit.js';
import { evolution, idOf, kindOf } from '../../core/trip/mountain.js';
import { FUNDS, FUND_COLORS } from '../../core/vec.js';
import { dye, dyeable, PATTERN_COUNT } from './coat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), GOLD = '#ffc93a';
/** A flat pointed blade standing up from `at`, leaning outwards. */
const blade = (K, at, tall, wide, paint, lean = [0, 0, 0], sides = 4) => K.within(K.place(at, lean), () => K.drum([[0, wide * 0.7], [tall * 0.3, wide], [tall, 0.001]], paint, { sides, vary: 0.2 }));

/** The colour each form brings to a coat, and how it is built: wide, high, long, next to the plain creature. */
const COATS = {
  furnaceMite: ['#c9152c', [1.12, 1.12, 0.96]], cinderBrood: ['#6d6690', [0.9, 0.94, 1.06]],
  stormMoth: ['#2f63e6', [1.1, 1.06, 1.08]], flickerMoth: ['#ff7cc4', [0.92, 1.08, 0.92]],
  kingGrub: ['#7446dc', [1.1, 1.1, 1.02]], bloatGrub: ['#e6dc34', [1.14, 1.04, 0.92]],
  springSlug: ['#3fd070', [1.08, 1.02, 0.98]], drizzleSlug: ['#8a63ee', [0.9, 0.98, 1.08]],
  glacierSnail: ['#22c4b8', [1.12, 1.1, 0.98]], rimeSnail: ['#e58ae2', [0.92, 0.96, 1.1]],
  bulwark: ['#5f80b4', [1.1, 1.04, 0.98]], rubblePup: ['#ea7f2e', [0.92, 1.06, 0.94]],
  ramBeetle: ['#cf3a26', [1.06, 1.06, 1.06]], tarBeetle: ['#3a3158', [1.12, 0.92, 1]],
  honeyQueen: ['#f07a1c', [1.12, 1.08, 1.08]], duskBee: ['#5b48b8', [0.92, 0.96, 1.06]],
  shadeFox: ['#4a4a92', [0.92, 0.98, 1.08]], burrowFox: ['#6e8a3a', [1.12, 1.02, 0.98]],
};

/**
 * What the forms wear. Each is about one body wide (1 = the creature's own width) and stands on its back at 0.
 * `k` is how much of it there is, up to 1: fewer pieces, the most important first.
 */
const some = (list, k) => list.slice(0, Math.max(1, Math.ceil(list.length * k - 0.01)));
const WEARS = {
  flames(K, k) { K.lit(0.75, () => some([[0, 0, 0, 0.95, 0.2], [-0.03, 0, -0.32, 0.7, 0.16], [0.02, 0, 0.3, 0.62, 0.15], [0.24, -0.04, -0.06, 0.55, 0.13], [-0.24, -0.04, 0.02, 0.5, 0.13]], k).forEach(([x, y, z, t, w], i) => { blade(K, [x, y - 0.06, z], t, w, i ? '#ff7a2a' : '#ffb03a', [-0.25 - z * 0.3, i, -x * 0.9], 5); blade(K, [x, y - 0.03, z + 0.03], t * 0.6, w * 0.62, '#ffd05a', [-0.2 - z * 0.3, i, -x * 0.9], 5); })); },
  embers(K, k) { K.lit(1.4, () => { const n = Math.ceil(9 * k); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, r = 0.62 + 0.2 * speck(i), s = 0.1; K.rock([s, s, s], i % 2 ? '#ff7a2a' : '#ffc04a', { at: [Math.sin(a) * r, 0.05 + speck(i, 2) * 0.5, Math.cos(a) * r], sides: 5, rows: 3, sink: 0 }); } }); },
  bolts(K, k) { K.lit(1.4, () => { const n = Math.ceil(4 * k); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.4, p = (r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r), s = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(0.07), w = [[0.85, 0.75], [0.95, 0.42], [0.8, 0.4], [0.92, 0.02]]; for (let k = 0; k < 3; k++) { const c = p(...w[k]), d = p(...w[k + 1]), e = 1 - k * 0.3; K.facet([c.clone().addScaledVector(s, e), c.clone().addScaledVector(s, -e), d.clone().addScaledVector(s, -e * 0.6), d.clone().addScaledVector(s, e * 0.6)], '#ffe45c'); K.facet([c.clone().addScaledVector(s, -e), c.clone().addScaledVector(s, e), d.clone().addScaledVector(s, e * 0.6), d.clone().addScaledVector(s, -e * 0.6)], '#ffd23a'); } } }); },
  motes(K, k) { K.lit(0.55, () => { const n = Math.ceil(7 * k); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, r = 0.8 + 0.25 * speck(i, 5); K.ball(0.07 + 0.03 * speck(i, 6), i % 2 ? '#ff8fe0' : '#ffc4f0', { at: [Math.sin(a) * r, -0.1 + speck(i, 7) * 0.7, Math.cos(a) * r], sides: 6, rows: 4 }); } }); },
  spores(K, k) { for (const [x, z, h, s] of some([[0, 0, 0.42, 0.24], [-0.22, 0.16, 0.28, 0.17], [0.26, 0.1, 0.24, 0.16], [0.05, -0.32, 0.26, 0.17]], k)) { K.drum([[-0.08, 0.055], [h, 0.045]], '#efe6c4', { at: [x, 0, z], sides: 6 }); K.lit(0.6, () => { K.drum([[0, s], [s * 0.45, s * 0.86], [s * 0.85, 0.02]], '#b6d23c', { at: [x, h - 0.03, z], sides: 8, vary: 0.16 }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + x * 9; K.ball(s * 0.15, '#f4ffc0', { at: [x + Math.sin(a) * s * 0.55, h + s * 0.4, z + Math.cos(a) * s * 0.55], sides: 5, rows: 3 }); } }); } },
  crown(K, k) { const n = Math.max(3, Math.ceil(6 * k)); K.lit(0.55, () => { K.drum([[0, 0.3], [0.12, 0.32]], '#f5c443', { sides: 10, vary: 0.12 }); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; blade(K, [Math.sin(a) * 0.29, 0.08, Math.cos(a) * 0.29], 0.34, 0.08, '#ffd65a', [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]); } }); K.lit(1.1, () => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 6.283; K.ball(0.05, '#b04dff', { at: [Math.sin(a) * 0.33, 0.07, Math.cos(a) * 0.33], sides: 5, rows: 3 }); } }); },
  leaves(K, k) { K.lit(0.25, () => { for (let r = 0; r < (k > 0.6 ? 2 : 1); r++) for (let n = Math.max(3, Math.ceil(6 * k)) - r, i = 0; i < n; i++) { const a = (i / n) * 6.283 + r * 0.5, d = V(Math.sin(a), 0, Math.cos(a)), s = V(d.z, 0, -d.x), long = 0.62 - r * 0.18, p = (o, y, w) => d.clone().multiplyScalar(o * long).addScaledVector(s, w * 0.19).setY(y); for (const e of [1, -1]) { const f = [p(0, -0.04, 0), p(0.5, 0.26 + r * 0.16, e), p(1, 0.16 + r * 0.3, 0), p(0.5, 0.2 + r * 0.14, 0)]; const c = shade(r ? '#9bdc62' : '#5fb04c', e > 0 ? 0.08 : -0.14); K.facet(f, c); K.facet(f.slice().reverse(), c); } } K.ball(0.12, '#ffe07a', { at: [0, 0.1, 0], sides: 7, rows: 5 }); K.drum([[-0.16, 0.13], [0.06, 0.09]], '#5fb04c', { sides: 6 }); }); },
  drops(K, k, color = '#5fc0ff') { K.lit(0.8, () => { const n = Math.ceil(6 * k); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, r = 0.78, s = 0.11 + 0.04 * (i % 2); K.drum([[0, 0.01], [s * 0.7, s], [s * 1.5, s * 0.7], [s * 2.8, 0.001]], color, { at: [Math.sin(a) * r, 0.05 + (i % 3) * 0.17, Math.cos(a) * r], sides: 7, vary: 0.16 }); } }); },
  crystals(K, k) { K.lit(0.5, () => { for (const [x, z, t, w] of some([[0, 0, 0.95, 0.17], [-0.2, 0.05, 0.68, 0.13], [0.2, 0.08, 0.6, 0.12], [0.06, -0.28, 0.58, 0.12], [-0.08, 0.27, 0.46, 0.1]], k)) K.within(K.place([x, -0.08, z], [z * 1.3, x * 7, -x * 1.5]), () => K.drum([[0, w * 0.75], [t * 0.7, w], [t, 0.001]], '#c2ecff', { sides: 6, vary: 0.24 })); }); },
  plates(K, k) { const n = Math.ceil(5 * k), m = Math.floor(3 * k); for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * -0.21, s = 1 - Math.abs(i - (n - 1) / 2) * 0.2; blade(K, [0, -0.06, z], 0.52 * s, 0.17 * s, i % 2 ? '#aab7c6' : '#d5dee8', [-0.25, 0.785, 0]); } for (const s of [-1, 1]) for (let i = 0; i < m; i++) blade(K, [s * 0.3, -0.1, 0.26 - i * 0.26], 0.34, 0.12, '#8e9cad', [0, 0.785, -s * 0.8]); },
};
const TURNS = new Set(['embers', 'bolts', 'motes', 'drops']), DROPS = { slickBeetle: '#2a2530', frostSnail: '#d8f2ff', fox: '#8f86ff' };

/** Where the head of a kind is, how large, and the joint it moves with. The rest of the body is measured. */
const HEADS = { emberMite: [0.12, 0.1], sparkMoth: [0.04, 0.1], gnasherGrub: [0.14, 0.135], puddleSlug: [0.45, 0.15], frostSnail: [0.5, 0.17], pebbleback: [0.84, 0.25], slickBeetle: [0.36, 0.22], bee: [0.2, 0.13], fox: [0.3, 0.17] };

/**
 * What a creature may grow, one each. Each gets the places on its body and two colours, and draws from `r`, its own numbers.
 * Everything is in metres: `h` is half the width of the head, `w` the width of the body.
 */
const cone = (K, at, dir, long, wide, paint, sides = 5) => { const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), V(1, 1, 1)); K.within(m, () => K.drum([[-long * 0.12, wide], [long * 0.35, wide * 0.8], [long, 0.001]], paint, { sides, vary: 0.2 })); };
const leaf = (K, at, dir, side, long, wide, paint) => { const d = dir.clone().normalize(), s = side.clone().normalize(), n = d.clone().cross(s).multiplyScalar(wide * 0.3), p = (o, w, u) => at.clone().addScaledVector(d, o * long).addScaledVector(s, w * wide).addScaledVector(n, u); for (const e of [1, -1]) K.facet([p(0, 0, 0), p(0.45, e, 1), p(1, 0, 0), p(0.45, 0, 0)], shade(paint, e > 0 ? 0.1 : -0.12)); };
const GROWN = [
  { on: 'head', make(K, P, a, b, r) { const h = P.h, long = h * r(0.9, 1.5), out = r(0.3, 0.9); for (const s of [1, -1]) cone(K, P.head(s * h * 0.5, -0.1), V(s * out, 1, r(-0.5, 0.1)), long, h * 0.24, a); } }, // two horns
  { on: 'back', make(K, P, a, b, r) { const n = 5, t = P.b * r(0.22, 0.34); for (let i = 0; i < n; i++) { const z = P.z0 + (P.z1 - P.z0) * (0.1 + 0.8 * (i / (n - 1))), k = 1 - Math.abs(i - 2) * 0.14, at = P.top(0, z); K.within(K.place([0, at - t * 0.15, z], [-0.35, 0, 0], [0.32, 1, 1]), () => K.drum([[0, t * 0.55 * k], [t * k * 1.25, 0.001]], i % 2 ? b : a, { sides: 4, vary: 0.14 })); } } }, // a crest down the back
  { on: 'tail', make(K, P, a, b, r) { const s = P.b * r(0.2, 0.28), at = P.tail, up = r(0.35, 0.9); K.tube([at.toArray(), [0, at.y + s * up, at.z - s * 1.1], [0, at.y + s * (0.4 + up * 1.9), at.z - s * 1.7]], [s * 0.34, s * 0.28, s * 0.2], a, { sides: 5 }); K.ball([s * 0.62, s * 0.72, s * 0.62], b, { at: [0, at.y + s * (0.6 + up * 1.9), at.z - s * 1.8], sides: 7, rows: 5 }); } }, // a tail with a ball
  { on: 'head', make(K, P, a, b, r) { const h = P.h, long = h * r(1.1, 1.6); for (const s of [1, -1]) { const d = V(s * r(0.55, 0.9), 1, -0.35), at = P.head(s * h * 0.45, -0.2); leaf(K, at, d, V(1, -s * 0.6, 0.35), long, h * 0.42, a); leaf(K, at.clone().add(V(0, 0, h * 0.06)), d, V(1, -s * 0.6, 0.35), long * 0.66, h * 0.24, b); } } }, // two ears
  { on: 'back', make(K, P, a, b, r) { const t = P.b * r(0.28, 0.4); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const z = P.zm + (1 - i) * P.b * 0.22, at = P.side(s, z); leaf(K, at.add(V(-s * t * 0.12, 0, 0)), V(s, 0.55 + i * 0.1, -0.7), V(0, 0.6, 1), t * (1 - i * 0.14), t * 0.42, i % 2 ? b : a); } } }, // fins on both sides
  { on: 'head', make(K, P, a, b, r) { const h = P.h; cone(K, P.head(0, 0.25), V(0, 1, r(0.15, 0.7)), h * r(1.3, 1.9), h * 0.27, a, 6); for (const s of [1, -1]) cone(K, P.head(s * h * 0.5, -0.1), V(s * 0.5, 1, 0), h * 0.45, h * 0.15, b, 4); } }, // one long horn
  { on: 'head', make(K, P, a, b, r) { const h = P.h, n = 9, long = h * r(0.62, 0.86); for (let i = 0; i < n; i++) { const t = -2.1 + (i / (n - 1)) * 4.2, d = V(Math.sin(t), Math.cos(t), -0.45), at = V(Math.sin(t) * h * 0.86, P.mid.y + Math.cos(t) * h * 0.8, P.mid.z - h * 0.45); leaf(K, at, d, V(Math.cos(t), -Math.sin(t), 0), long, h * 0.3, i % 2 ? b : a); } } }, // a mane
];

const shapes = new Map(), KEPT = 90, mat = matt({ side: THREE.DoubleSide }), places = new Map(), ray = new THREE.Raycaster(), box = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();

/** Where things go on a species: its back, head, sides and tail. Measured once, from a body at rest. */
function placesOf(speciesId, body) {
  if (places.has(speciesId)) return places.get(speciesId);
  body.updateMatrixWorld(true); box.setFromObject(body); if (box.isEmpty()) box.set(V(-0.25, 0, -0.25), V(0.25, 0.4, 0.25));
  box.getSize(size); box.getCenter(mid);
  const top = box.max.y, low = Math.min(0, box.min.y) /* a library body that flies hangs below its own ground */, wide = speciesId === 'sparkMoth' ? 0.33 : size.x / 2, solid = []; body.traverse((o) => { if (o.isMesh && !/^wing/i.test(o.name)) solid.push(o); }); // the wings of a moth are not its body
  const hit = (from, dir) => { ray.set(from, dir); return ray.intersectObjects(solid, false)[0]?.point; }, down = (x, z, or = low + (top - low) * 0.8) => hit(V(x + 0.001, top + 1, z), V(0, -1, 0))?.y ?? or;
  const z = mid.z - size.z * 0.12, w = speciesId === 'sparkMoth' ? 0.66 : Math.min(size.x, size.z * 1.1), [hz, h] = HEADS[speciesId] || [box.max.z - size.z * 0.2, size.x * 0.3], crown = [-0.3, 0, 0.3].map((x) => down(x * h, hz)).sort((a, b) => a - b)[1];
  const long = hit(V(0.001, low + (top - low) * 0.35, box.min.z - 1), V(0, 0, 1)), out = {
    // The middle of a few places, so that one tuft of moss does not lift everything off the back.
    y: [[0, 0], [0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]].map(([x, d]) => down(x * w, z + d * w)).sort((a, b) => a - b)[2], z, w, b: speciesId === 'sparkMoth' ? 0.3 : w, h, zm: speciesId === 'sparkMoth' ? hz : z, z0: hz - h * 1.1, z1: (long?.z ?? box.min.z) + size.z * 0.06,
    mid: V(0, crown - h * 0.8, hz), tail: long || V(0, low + (top - low) * 0.35, box.min.z), top: (x, at) => down(x, at), head: (x, ahead) => V(x, Math.max(crown - h * 0.45, Math.min(crown + h * 0.3, down(x, hz + ahead * h, crown))), hz + ahead * h),
    side: (s, at) => [0.45, 0.55, 0.65].map((y) => hit(V(s * (wide + 1), low + (top - low) * y, at), V(-s, 0, 0))).find(Boolean) || V(s * w * 0.3, low + (top - low) * 0.5, at),
  };
  places.set(speciesId, out); return out;
}
const jointsOf = (body) => { let out = []; body.traverse((o) => { if (o.isSkinnedMesh) out = o.skeleton.bones; }); return out; };
/** The first of these joints a body has, as the number its shape knows it by. */
const jointOf = (body, names) => { const bones = jointsOf(body).map((b) => b.name); return Math.max(0, bones.indexOf(names.find((n) => bones.includes(n)))); };
const JOINT = { back: ['trunk', 'seg1', 'root', 'body'], head: ['head', 'trunk', 'root'], tail: ['tail', 'tail1', 'seg3', 'trunk', 'root', 'body'] };

/** The lights of the higher floors, in a ring over the back, and the star of the best. In widths of the body. */
function addSigns(K, E, color) {
  const n = E.floor, r = 0.62;
  if (n) K.lit(1.5, () => {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, at = [Math.sin(a) * r, 0, Math.cos(a) * r]; K.ball(0.08, '#fffbe6', { at, sides: 6, rows: 4 }); for (const y of [1, -1]) K.lit(0.7, () => K.drum([[0, 0.1], [0.19, 0.001]], color, { at: [at[0], y * 0.03, at[2]], turn: y < 0 ? [Math.PI, 0, 0] : [0, 0, 0], sides: 4, vary: 0.1 })); }
    for (let k = 0; k < (n >= 5 ? 2 : n >= 3 ? 1 : 0); k++) { const y = k ? 0.13 : -0.02, q = r * (k ? 0.8 : 1), p = (i, o, up) => V(Math.sin(i * 0.3491) * (q + o), y + up, Math.cos(i * 0.3491) * (q + o)); for (let i = 0; i < 18; i++) for (const [o, up, o2, up2] of [[0.03, -0.02, 0.03, 0.03], [0.03, 0.03, -0.03, 0.03]]) K.lit(0.55, () => K.facet([p(i, o, up), p(i + 1, o, up), p(i + 1, o2, up2), p(i, o2, up2)], color)); }
  });
  if (E.gem) K.lit(0.9, () => { const y = n ? 0.42 : 0.3; for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = a + 0.628, c = a - 0.628, q = (t, d) => V(Math.sin(t) * d, y + Math.cos(t) * d, 0); for (const s of [1, -1]) { const m = V(0, y, s * 0.09); for (const [t, k] of [[b, 0.12], [c, -0.08]]) K.facet([m, q(a, 0.27), q(t, 0.115)], shade(GOLD, k)); } } });
}

/** All there is to an evolution: { coat, still, turning, flicker }. `coat` has the dyed geometries, by the plain ones. */
function shapesOf(db, E, k, body, P) {
  if (shapes.has(E.id)) return shapes.get(E.id);
  if (shapes.size >= KEPT) { const [first, old] = shapes.entries().next().value; for (const g of [old.still, old.turning, ...(old.coat?.values() || [])]) g?.dispose(); shapes.delete(first); }
  // Numbers of its own. `at` steps by a different amount for each of the four parts, so two fields side by side never agree.
  const n = [...E.key].map(Number), own = [...E.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7), kin = [...E.of].reduce((s, c) => s + c.charCodeAt(0), 0); let drawn = 0;
  const at = (a, b, c, d) => n[0] * a + n[1] * b + n[2] * c + n[3] * d + kin, r = (a, b) => a + (b - a) * speck(own, ++drawn);
  const forms = [1, 2].map((i) => ({ id: k.forms[i], f: db.trip.form[k.forms[i]], s: E.gem ? Math.max(0.5, E.share[i]) : E.share[i] })), pure = E.pure >= 0, hsl = {}, paint = {};
  const colors = forms.map(({ id }) => { const c = new THREE.Color(COATS[id]?.[0] || '#ffffff'); if (pure) return c; c.getHSL(hsl); return c.setHSL((hsl.h + r(-0.014, 0.014) + 1) % 1, hsl.s * r(0.85, 1), Math.min(0.8, hsl.l * r(0.82, 1.24))); });
  const parts = { back: [], head: [], tail: [], still: [], loose: [] }, solid = dyeable(E.of, body), out = { flicker: false, coat: null, still: null, turning: null };
  const add = (where, make, place) => { const K = createKit(820 + own % 97 + parts[where].length); K.within(place || new THREE.Matrix4(), () => make(K)); parts[where].push(K.geometry()); };
  // What the forms wear. Where both stand on the back, one moves forward and one to the tail. The small things of
  // a swarm become part of the body. Large ones stay apart, or the edge that tells friend from foe would paint them over.
  const worn = forms.filter((x) => x.s > 0 && WEARS[x.f.wears]), crowded = worn.filter((x) => !TURNS.has(x.f.wears) && x.f.wears !== 'crown').length > 1;
  for (const [i, { f, s }] of worn.entries()) {
    const much = Math.min(1, s / 0.66), turning = TURNS.has(f.wears), crown = f.wears === 'crown', size = crown ? P.h * (1.5 + 0.5 * much) : P.w * (0.5 + 0.5 * much) * (turning ? 0.95 : crowded ? 0.85 : 1.05), z = P.z + (crowded ? (i ? 0.24 : -0.2) * P.w : 0);
    const spot = crown ? V(0, P.mid.y + P.h * 0.6, P.mid.z - P.h * 0.1) : turning ? V(0, P.y * 0.55, 0) : V(0, Math.min(P.y, P.top(0, z)), z);
    add(crown ? 'head' : turning ? 'loose' : solid && f.wears === 'spores' ? 'back' : 'still', (K) => WEARS[f.wears](K, much, ...(f.wears === 'drops' && DROPS[f.of] ? [DROPS[f.of]] : [])), new THREE.Matrix4().compose(spot, new THREE.Quaternion(), V(size, size, size)));
    out.flicker ||= f.wears === 'flames';
  }
  const ring = P.w > 0.7 ? 0.68 + P.w * 0.13 : P.w > P.b ? P.w * 0.7 : P.w; if (E.floor || E.gem) add('loose', (K) => addSigns(K, E, FUND_COLORS[FUNDS[k.up]]), new THREE.Matrix4().compose(V(0, P.y + P.w * 0.34, 0), new THREE.Quaternion(), V(ring, ring, ring)));
  // A plain creature that was only lifted has neither form in it: it takes on the colour of the way up.
  const up = new THREE.Color(FUND_COLORS[FUNDS[k.up]]), alone = !pure && !E.share[1] && !E.share[2];
  // Something of its own.
  if (!pure) {
    const g = GROWN[at(0, 1, 3, 5) % GROWN.length], main = alone ? up : colors[E.share[2] > E.share[1] ? 1 : 0], pick = [main.clone().lerp(new THREE.Color('#ffffff'), 0.35), new THREE.Color('#fff0cf'), new THREE.Color('#3b3350'), main.clone().multiplyScalar(0.55)], c = Math.floor(r(0, 4));
    add(solid ? g.on : 'still', (K) => g.make(K, P, pick[c], pick[(c + 1 + Math.floor(r(0, 3))) % 4], r));
  }
  const grown = ['back', 'head', 'tail'].flatMap((on) => parts[on].map((geometry) => ({ geometry, bone: jointOf(body, JOINT[on]) })));
  if (solid) out.coat = dye(E.of, body, { colors: alone ? [up, up] : colors, share: alone ? [0.05 + E.floor * 0.06, 0] : [E.share[1], E.share[2]], pattern: at(0, 2, 1, 4) % PATTERN_COUNT, seed: own % 100, seam: E.gem ? new THREE.Color(GOLD) : null, grown });
  else parts.still.push(...grown.map((x) => x.geometry));
  for (const [name, list] of [['still', parts.still], ['turning', parts.loose]]) if (list.length) out[name] = name === 'still' ? merge(list).translate(0, -P.y, 0) : merge(list);
  shapes.set(E.id, out); return out;
}
/** One shape out of several of the kit's. */
function merge(list) {
  const out = new THREE.BufferGeometry(), n = list.reduce((s, g) => s + g.attributes.position.count, 0);
  for (const [name, wide] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]]) { const all = new Float32Array(n * wide); let at = 0; for (const g of list) { if (g.attributes[name]) all.set(g.attributes[name].array, at); at += g.attributes.position.count * wide; } out.setAttribute(name, new THREE.BufferAttribute(all, wide)); }
  return out;
}

/** Turns plain bodies into those of an evolution. `skins` are their materials, as models.js gives them. */
export function wearForm(db, speciesId, formId, bodies, skins) {
  const id = db.trip && idOf(db, speciesId, formId); if (!id) return;
  const E = evolution(db, id), k = kindOf(db, speciesId); if (E.base) return;
  const P = placesOf(speciesId, bodies[0]), W = shapesOf(db, E, k, bodies[0], P), build = [0, 1, 2].map((i) => 1 + k.forms.reduce((n, f, j) => n + (f && COATS[f] ? (COATS[f][1][i] - 1) * E.share[j] : 0), 0));
  // A body without facets to dye still gets a colour.
  if (!W.coat) for (const s of skins) if (s.color) { const c = new THREE.Color('#ffffff'); k.forms.forEach((f, i) => { if (f) c.lerp(new THREE.Color(db.trip.form[f].tint), E.share[i]); }); s.color.multiply(c); s.mat.color.copy(s.color); }
  for (const b of bodies) {
    b.scale.set(...build);
    if (W.coat) b.traverse((o) => { if (o.isMesh && W.coat.has(o.geometry)) o.geometry = W.coat.get(o.geometry); });
    const worn = b.userData.wears = { flicker: W.flicker }, inner = W.coat && b.children[0] || b;
    if (W.still) { const m = worn.still = new THREE.Mesh(W.still, mat); m.name = 'wears'; m.position.y = P.y; const back = W.coat && jointsOf(b)[jointOf(b, JOINT.back)]; for (let o = back; o && o !== inner; o = o.parent) m.position.sub(o.position); (back || inner).add(m); }
    if (W.turning) { const m = worn.turning = new THREE.Mesh(W.turning, mat); m.name = 'wingless lights'; m.position.z = P.z; b.add(m); } // render.js draws no shadow for anything called a wing
  }
}
/** Things that circle a creature circle, and flames flicker. */
export function moveWears(body, time, seed) {
  const w = body.userData.wears; if (!w) return;
  if (w.turning) w.turning.rotation.y = time * 1.3 + seed;
  if (w.flicker && w.still) w.still.scale.y = 1 + 0.14 * Math.sin(time * 9 + seed) + 0.07 * Math.sin(time * 17 + seed);
}
