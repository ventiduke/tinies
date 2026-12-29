// The first of the player's robots: small, in a patched black cape, balancing on one ball, after
// art/reference/robot.jpg. Modelled in code. Metres, standing on the floor, facing +Z, about 1.7 m tall. The cape is
// in cape.js. players/ has the rest: the other two robots, how all of them move, and their colours.

import * as THREE from 'three';
import { createKit, shade as mix, speck } from './scenery/kit.js';
import { sewCape, createCape } from './cape.js';

const BLACK = '#535062', PACK = '#625e70', IRON = '#3b3947', PINK = '#f5418f', DEEP = '#d32c74', PURPLE = '#8248d8', GOLD = '#cf9845', STEEL = '#85838a', LEAD = '#5d5b63', PLATE = '#f3e4c6', DARK = '#131219', THREAD = '#77757f';
const BALL = 0.152;
/** Dark colours turn grey much faster than bright ones when they are lightened, so they get less of it. */
const DIM = new Set([BLACK, IRON, PACK]), shade = (color, k) => mix(color, k > 0 && DIM.has(color) ? k * 0.7 : k);
const v = (x, y, z) => new THREE.Vector3(x, y, z);

const K = createKit(900);
// The ball rolls, `tilt` is the whole robot leaning over it, and `hips` slides on the rod like a spring.
const root = K.joint('root'), ball = K.joint('ball', [0, BALL, 0], root), tilt = K.joint('tilt', [0, BALL, 0], root), hips = K.joint('hips', [0, 0.5, 0], tilt);
const BODY = [0, 0.68, 0], body = K.joint('body', BODY, hips), head = K.joint('head', [0, 1.17, 0], body);
const arms = [1, -1].map((s) => K.joint(s > 0 ? 'armL' : 'armR', [s * 0.265, 0.985, 0.005], body));
const elbows = [1, -1].map((s, n) => K.joint(s > 0 ? 'elbowL' : 'elbowR', [s * 0.35, 0.845, 0.02], arms[n]));
const eyes = [1, -1].map((s) => K.joint(s > 0 ? 'eyeL' : 'eyeR', [s * 0.112, 1.405, 0.21], head));
const cowl = K.joint('hood', [0, 1.13, -0.13], head);
const sack = K.joint('sack', [0, 1.05, -0.2], body), net = K.joint('net', [-0.395, 0.61, 0.08], arms[1]);
const LUMPS = [[0.14, 1.0, -0.365], [-0.145, 0.95, -0.365], [0, 1.0, -0.365]], lumps = LUMPS.map((at, i) => K.joint(`lump${i}`, at, sack));

const tone = (color, id, k = 0.12) => (r, i) => shade(color, (speck(id, r, i) - 0.5) * k);
/** A round bar between two points. */
const bar = (a, b, r, color, bone, { sides = 8, end = r, id = 1 } = {}) => K.tube([a, b], [r, end], tone(color, id, 0.14), { sides, bone });
/** A ring of points around the Y axis: `wide` and `deep` half-widths. `y` may depend on the angle. */
const ring = (y, wide, deep, sides, z = 0) => Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return v(Math.sin(a) * wide, typeof y === 'function' ? y(a) : y, z + Math.cos(a) * deep); });
/** A ring facing +Z, listed anticlockwise from ahead. */
const disc = (r, z, sides, high = r) => Array.from({ length: sides }, (_, i) => { const a = ((i + 0.5) / sides) * Math.PI * 2; return v(Math.cos(a) * r, Math.sin(a) * high, z); });
/** A block with its long edges cut, from back to front. `rows` are [z, half width, half height, cut]. */
const block = (rows, paint, where) => {
  const list = rows.map(([z, w, h, c]) => [[w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h], [w - c, -h]].map(([x, y]) => v(x, y, z))), a = rows[0], b = rows[rows.length - 1];
  K.skinRows([[v(0, 0, b[0])], ...list.reverse(), [v(0, 0, a[0])]], paint, where);
};
const flat = (list, paint, bone, place) => K.facet(list.map(([x, y, z = 0]) => v(x, y, z)), paint, bone, place);

// ---- The ball: a dark globe in a net of pink and purple lines ------------------------------------
{
  const p = new THREE.IcosahedronGeometry(BALL, 1).attributes.position, at = (i) => v(p.getX(i), p.getY(i), p.getZ(i)), up = v(0, BALL, 0);
  const line = (a, b) => { const m = a.clone().add(b); return speck(Math.round(m.x * 400), Math.round(m.y * 400), Math.round(m.z * 400)) < 0.62 ? PINK : PURPLE; };
  for (let i = 0; i < p.count; i += 3) {
    const o = [at(i), at(i + 1), at(i + 2)], mid = o[0].clone().add(o[1]).add(o[2]).divideScalar(3), inner = o.map((q) => q.clone().lerp(mid, 0.17).multiplyScalar(0.985));
    K.facet(inner.map((q) => q.add(up)), shade(BLACK, (speck(700, i) - 0.5) * 0.2 - 0.12), ball);
    for (let e = 0; e < 3; e++) K.lit(0.25, () => K.facet([o[e].clone().add(up), o[(e + 1) % 3].clone().add(up), inner[(e + 1) % 3], inner[e]], line(o[e], o[(e + 1) % 3]), ball));
  }
}

// ---- The rod, and the hips that slide on it --------------------------------------------------------
bar([0, 0.282, 0], [0, 0.312, 0], 0.058, GOLD, tilt, { end: 0.05, id: 2 }); bar([0, 0.31, 0], [0, 0.332, 0], 0.036, IRON, tilt, { id: 3 }); bar([0, 0.33, 0], [0, 0.56, 0], 0.024, STEEL, tilt, { sides: 6, id: 4 });
bar([0, 0.43, 0], [0, 0.46, 0], 0.034, IRON, hips, { id: 5 }); bar([0, 0.455, 0], [0, 0.492, 0], 0.052, GOLD, hips, { id: 6 });
for (const [s, c] of [[1, PINK], [-1, IRON]]) K.tube([[s * 0.02, 0.33, 0.022], [s * 0.048, 0.375, 0.03], [s * 0.04, 0.42, 0.026], [s * 0.022, 0.45, 0.02]], [0.009, 0.009, 0.009, 0.009], c, { sides: 5, bone: hips });
const lip = (a) => 0.7 + 0.045 * Math.abs(Math.sin(a)) - 0.02 * Math.max(0, Math.cos(a));
K.skinRows([ring((a) => lip(a) - 0.03, 0.12, 0.08, 10), ring(lip, 0.165, 0.115, 10), ring((a) => lip(a) - 0.03, 0.195, 0.135, 10), ring(0.6, 0.165, 0.125, 10), ring(0.52, 0.085, 0.075, 10), ring(0.487, 0.055, 0.05, 10), [v(0, 0.487, 0)]], tone(BLACK, 7, 0.2), { bone: hips });
for (const s of [1, -1]) { bar([s * 0.12, 0.575, 0], [s * 0.185, 0.575, 0], 0.052, LEAD, hips, { id: 8 }); bar([s * 0.183, 0.575, 0], [s * 0.195, 0.575, 0], 0.04, GOLD, hips, { id: 9 }); bar([s * 0.193, 0.575, 0], [s * 0.2, 0.575, 0], 0.026, LEAD, hips, { id: 10 }); }

// ---- Spine, chest and neck -------------------------------------------------------------------------
for (let i = 0; i < 6; i++) { const y = 0.655 + i * 0.037, w = 0.072 + i * 0.006; K.skinRows([[v(0, y + 0.032, 0)], ring((a) => y + 0.034 + 0.01 * Math.abs(Math.sin(a)), w * 0.92, w * 0.8, 8), ring((a) => y + 0.01 * Math.abs(Math.sin(a)), w, w * 0.88, 8), [v(0, y, 0)]], tone(i % 2 ? STEEL : LEAD, 20 + i, 0.14), { bone: body }); }
for (const s of [1, -1]) for (const [x, z] of [[0.112, 0.062], [0.135, 0.0]]) {
  K.tube([[s * (x - 0.01), 0.69, z], [s * (x + 0.012), 0.75, z + 0.02], [s * x, 0.83, z]], [0.015, 0.015, 0.015], tone(PINK, 27, 0.1), { sides: 5, bone: body });
  bar([s * (x - 0.012), 0.675, z], [s * (x - 0.008), 0.712, z + 0.004], 0.019, GOLD, body, { sides: 6, id: 28 }); bar([s * x, 0.8, z + 0.006], [s * x, 0.835, z], 0.018, GOLD, body, { sides: 6, id: 29 });
}
K.skinRows([[v(0, 1.075, 0)], ring(1.055, 0.13, 0.1, 10), ring(0.98, 0.235, 0.17, 10), ring(0.885, 0.245, 0.205, 10), ring((a) => 0.79 + 0.03 * Math.max(0, Math.cos(a)), 0.19, 0.165, 10), ring((a) => 0.8 + 0.03 * Math.max(0, Math.cos(a)), 0.14, 0.11, 10), [v(0, 0.86, 0)]], tone(BLACK, 30, 0.2), { bone: body });
for (let i = 0; i < 4; i++) bar([0, 1.1 + i * 0.032, 0.01], [0, 1.126 + i * 0.032, 0.01], 0.05, i % 2 ? STEEL : LEAD, body, { id: 31 + i });
for (const s of [1, -1]) K.tube([[s * 0.06, 1.08, 0.05], [s * 0.072, 1.15, 0.05], [s * 0.055, 1.23, 0.04]], [0.011, 0.011, 0.011], tone(PINK, 35, 0.1), { sides: 5, bone: body });

// ---- The short cape over the shoulders, open below the clasp ---------------------------------------
/** A sheet with a lining. `at(u, w)` gives a point for u (0 to 1, round it) and w (0 to 1, down it). */
function sheet(at, nu, nv, bone, { out = BLACK, lining = PINK, thick = 0.012, id = 0, vary = 0.18, inside = 1 } = {}) {
  const P = Array.from({ length: nv + 1 }, (_, r) => Array.from({ length: nu + 1 }, (_, i) => at(i / nu, r / nv)));
  const normal = (r, i) => { const a = P[Math.min(nv, r + 1)][i].clone().sub(P[Math.max(0, r - 1)][i]), b = P[r][Math.min(nu, i + 1)].clone().sub(P[r][Math.max(0, i - 1)]); return a.cross(b).normalize(); };
  const Q = P.map((row, r) => row.map((p, i) => p.clone().addScaledVector(normal(r, i), -thick)));
  for (let r = 0; r < nv; r++) for (let i = 0; i < nu; i++) {
    const k = (speck(id, r, i) - 0.5) * vary;
    K.facet([P[r][i], P[r + 1][i], P[r + 1][i + 1], P[r][i + 1]], shade(out, k), bone);
    if (inside) K.facet([Q[r][i + 1], Q[r + 1][i + 1], Q[r + 1][i], Q[r][i]], shade(lining, k * 0.8 - 0.06), bone);
  }
  for (let i = 0; i < nu; i++) K.facet([P[nv][i], Q[nv][i], Q[nv][i + 1], P[nv][i + 1]], shade(out, -0.1), bone);
  for (let r = 0; r < nv; r++) { K.facet([P[r][0], Q[r][0], Q[r + 1][0], P[r + 1][0]], out, bone); K.facet([P[r + 1][nu], Q[r + 1][nu], Q[r][nu], P[r][nu]], out, bone); }
  /** A place on the flat facets of the sheet, turned to lie on it: X along, Y up, Z outwards. */
  const on = (u, w, lift = 0.004) => {
    const x = Math.min(nu - 1e-6, Math.max(0, u * nu)), y = Math.min(nv - 1e-6, Math.max(0, w * nv)), i = Math.floor(x), r = Math.floor(y), fx = x - i, fy = y - r;
    const p = P[r][i].clone().lerp(P[r][i + 1], fx).lerp(P[r + 1][i].clone().lerp(P[r + 1][i + 1], fx), fy), X = P[r][i + 1].clone().sub(P[r][i]).add(P[r + 1][i + 1]).sub(P[r + 1][i]).normalize(), up = P[r][i].clone().sub(P[r + 1][i]).add(P[r][i + 1]).sub(P[r + 1][i + 1]);
    const Z = X.clone().cross(up).normalize(), Y = Z.clone().cross(X);
    return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(p.addScaledVector(Z, lift));
  };
  return on;
}
const dash = (m, bone, long = 0.022, high = 0.0075) => K.lit(0.2, () => flat([[-long, -high], [long, -high], [long, high], [-long, high]], PINK, bone, m));
/** A patch with big stitches around it. */
function patch(m, w, h, color, bone, id) {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y], i) => [x * w * (0.88 + 0.22 * speck(id, i)), y * h * (0.88 + 0.22 * speck(id, i, 2)), 0.004]);
  flat([c[0], c[1], c[2], c[3]], color, bone, m); flat([[0, 0, 0.006], [c[1][0] * 0.96, c[1][1] * 0.96, 0.006], [c[2][0] * 0.96, c[2][1] * 0.96, 0.006]], shade(color, 0.1), bone, m);
  for (let e = 0; e < 4; e++) for (const t of [0.18, 0.5, 0.82]) { const a = c[e], b = c[(e + 1) % 4], x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l * 0.014, ny = -(b[0] - a[0]) / l * 0.014; K.tube([v(x - nx, y - ny, 0.008), v(x + nx, y + ny, 0.005)], [0.0042, 0.0042], THREAD, { sides: 3, bone, place: m }); }
}
/** A patch that follows a curved sheet, `du` by `dw` to each side of (u, w). */
function sewn(on, u, w, du, dw, color, bone, id) {
  const p = (x, y, lift = 0.007) => new THREE.Vector3().setFromMatrixPosition(on(u + x * du * (1 + 0.16 * y * (speck(id) - 0.5) * 2), w + y * dw * (1 + 0.16 * x * (speck(id, 2) - 0.5) * 2), lift));
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const a = -1 + i / 2, b = -1 + k / 2; K.lit(0.16, () => K.facet([p(a, b), p(a, b + 0.5), p(a + 0.5, b + 0.5), p(a + 0.5, b)], shade(color, (speck(id, i >> 1, k >> 1) - 0.4) * 0.14), bone)); }
  for (const t of [-0.65, 0, 0.65]) for (const s of [-1, 1]) { K.tube([p(s * 0.72, t, 0.012), p(s * 1.28, t, 0.007)], [0.005, 0.005], THREAD, { sides: 3, bone }); K.tube([p(t, s * 0.72, 0.012), p(t, s * 1.28, 0.007)], [0.005, 0.005], THREAD, { sides: 3, bone }); }
}
const MW = [0.115, 0.235, 0.35, 0.425], MD = [0.1, 0.19, 0.25, 0.285], MY = [1.1, 1.07, 1.005, 0.915];
const mantle = sheet((u, w) => {
  const k = w * 3, r = Math.min(2, Math.floor(k)), f = k - r, mix = (l) => l[r] + (l[r + 1] - l[r]) * f, gap = 0.04 + 0.5 * Math.max(0, w - 0.35), a = gap + u * (Math.PI * 2 - gap * 2), i = Math.round(u * 20), wave = w > 0.99 ? (i % 2 ? 0.012 : -0.012) : 0;
  return v(Math.sin(a) * mix(MW), mix(MY) + wave - 0.02 * w * Math.abs(Math.sin(a)), Math.cos(a) * mix(MD));
}, 20, 6, body, { id: 40, vary: 0.2 });
for (let i = 0; i < 40; i++) dash(mantle((i + 0.5) / 40, 0.86), body, 0.017);
for (const u of [0.022, 0.978]) for (const w of [0.5, 0.6, 0.7, 0.79]) dash(mantle(u, w).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 + (u < 0.5 ? -0.5 : 0.5))), body, 0.012);
sewn(mantle, 0.2, 0.62, 0.026, 0.16, PURPLE, body, 41); sewn(mantle, 0.8, 0.62, 0.024, 0.16, PURPLE, body, 42); sewn(mantle, 0.69, 0.5, 0.02, 0.12, PINK, body, 43);
// Straps of the pack, with gold buckles.
for (const u of [0.092, 0.908]) {
  for (const [w0, w1] of [[0.12, 0.34], [0.34, 0.62], [0.62, 0.99]]) { const a = mantle(u, w0, 0.012), b = mantle(u, w1, 0.012), c = [[a, -0.03], [b, -0.03], [b, 0.03], [a, 0.03]].map(([m, x]) => v(x, 0, 0).applyMatrix4(m)); K.facet(c, shade(IRON, w0 * 0.12), body); K.facet([c[0], c[3], v(0.03, 0, -0.014).applyMatrix4(a), v(-0.03, 0, -0.014).applyMatrix4(a)], IRON, body); for (const [p, q, x] of [[c[1], c[0], -0.03], [c[3], c[2], 0.03]]) { const m = x < 0 ? [b, a] : [a, b]; K.facet([p, q, v(x, 0, -0.014).applyMatrix4(m[1]), v(x, 0, -0.014).applyMatrix4(m[0])], IRON, body); } }
  const m = mantle(u, 0.55, 0.018);
  for (const [x, y, w, h] of [[0, 0.036, 0.042, 0.009], [0, -0.036, 0.042, 0.009], [0.036, 0, 0.009, 0.03], [-0.036, 0, 0.009, 0.03], [0, 0.014, 0.006, 0.02]]) K.box([w * 2, h * 2, 0.014], GOLD, { bone: body, at: [0, 0, 0], wonk: 0, vary: 0.12 , ...boxAt(m, x, y - h, 0.007) });
}
/** Where a kit box goes to stand at (x, y, z) of a place. */
function boxAt(m, x, y, z) { const q = new THREE.Matrix4().copy(m).multiply(new THREE.Matrix4().makeTranslation(x, y, z)), p = new THREE.Vector3(), r = new THREE.Quaternion(); q.decompose(p, r, new THREE.Vector3()); const e = new THREE.Euler().setFromQuaternion(r); return { at: p.toArray(), turn: [e.x, e.y, e.z] }; }
// The clasp: a six-sided badge with a horned mark, and two hoses from it.
{
  const m = K.place([0, 1.04, 0.272], [-0.28, 0, 0]), six = (r, z) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return v(Math.cos(a) * r, Math.sin(a) * r * 1.08, z); });
  K.skinRows([six(0.05, 0.014), six(0.058, 0.02), six(0.068, 0.012), six(0.068, -0.02)], tone(GOLD, 44, 0.24), { bone: body, place: m });
  K.lit(0.2, () => K.skinRows([[v(0, 0, 0.012)], six(0.051, 0.012)], tone(PINK, 45, 0.1), { bone: body, place: m }));
  for (const s of [1, -1]) { const g = (l) => flat(s > 0 ? l : l.map(([x, y, z]) => [-x, y, z]).reverse(), shade(GOLD, s * 0.06), body, m); g([[0, -0.042, 0.018], [0.012, -0.004, 0.018], [0, 0.006, 0.02]]); g([[0, 0.006, 0.02], [0.012, -0.004, 0.018], [0.033, 0.012, 0.018], [0.026, 0.036, 0.018], [0.02, 0.016, 0.018]]); g([[0.018, -0.022, 0.018], [0.031, -0.008, 0.018], [0.018, -0.008, 0.018]]); }
  for (const s of [1, -1]) {
    bar([s * 0.026, 1.0, 0.262], [s * 0.034, 0.965, 0.258], 0.014, GOLD, body, { sides: 6, id: 46 });
    K.tube([[s * 0.034, 0.968, 0.262], [s * 0.05, 0.905, 0.25], [s * 0.1, 0.862, 0.232], [s * 0.19, 0.845, 0.165], [s * 0.235, 0.86, 0.08]], [0.016, 0.016, 0.016, 0.016, 0.016], tone(PINK, 47, 0.1), { sides: 6, bone: body });
    bar([s * 0.098, 0.864, 0.234], [s * 0.124, 0.858, 0.216], 0.023, GOLD, body, { sides: 6, id: 48 });
  }
}

// ---- Head: a box with a pale face, big round eyes and a small smile ----------------------------------
block([[-0.12, 0.15, 0.145, 0.03], [-0.1, 0.17, 0.165, 0.03], [0.165, 0.178, 0.173, 0.028], [0.19, 0.162, 0.158, 0.026]].map(([z, w, h, c]) => [z, w, h, c]), tone(BLACK, 60, 0.16), { bone: head, place: K.place([0, 1.385, 0]) });
K.lit(0.3, () => { // the hood would leave the face in the dark
  const x = 0.103, F = (y0, y1, z0, z1, k) => flat([[-x, y0, z0], [x, y0, z0], [x, y1, z1], [-x, y1, z1]], shade(PLATE, k), head);
  F(1.24, 1.385, 0.194, 0.199, -0.05); F(1.385, 1.533, 0.199, 0.194, 0.02); flat([[-x, 1.24, 0.194], [-x, 1.385, 0.199], [-x, 1.533, 0.194], [-x, 1.533, 0.185], [-x, 1.24, 0.185]].reverse(), shade(PLATE, -0.2), head); flat([[x, 1.24, 0.194], [x, 1.385, 0.199], [x, 1.533, 0.194], [x, 1.533, 0.185], [x, 1.24, 0.185]], shade(PLATE, -0.2), head);
});
const smile = [-0.048, -0.024, 0, 0.024, 0.048].map((x) => v(x, 1.283 + x * x * 5, 0.199)); K.tube(smile, [0.003, 0.0065, 0.0065, 0.0065, 0.003], '#4b4046', { sides: 4, bone: head });
[1, -1].forEach((s, n) => {
  const place = K.place([s * 0.112, 1.405, 0.196]);
  K.lit(0.25, () => K.skinRows([disc(0.044, 0.02, 8, 0.05), disc(0.05, 0.03, 8, 0.056), disc(0.064, 0.026, 8, 0.071), disc(0.067, -0.01, 8, 0.074)], tone(PINK, 61 + n, 0.16), { bone: head, place }));
  K.skinRows([[v(0, 0, 0.008)], disc(0.048, 0.008, 8, 0.054)], () => DEEP, { bone: head, place }); // seen when it blinks
  K.skinRows([[v(0, 0, 0.034)], disc(0.02, 0.031, 8, 0.023), disc(0.036, 0.023, 8, 0.042), disc(0.045, 0.01, 8, 0.051)], (r, i) => shade(DARK, r * 0.03 + speck(63, r, i) * 0.05), { bone: eyes[n], place });
  K.lit(0.8, () => { flat([[-0.023, 0.017, 0.0325], [-0.011, 0.014, 0.0355], [-0.009, 0.026, 0.0335], [-0.018, 0.03, 0.03]], '#ffffff', eyes[n], place); });
});

// ---- The hood: a peaked opening in front, a soft point behind ------------------------------------------
{
  // [z at the top, z at the bottom, half width, bottom, top, how pointed]
  const R = [[0.292, 0.24, 0.243, 1.105, 1.63, 0.05, 0.8], [0.215, 0.215, 0.284, 1.075, 1.69, 0.05, 0.9], [0.08, 0.1, 0.312, 1.055, 1.7, 0.046, 1], [-0.07, -0.05, 0.3, 1.055, 1.655, 0.044, 1.02], [-0.2, -0.16, 0.226, 1.09, 1.575, 0.04, 1.02], [-0.3, -0.23, 0.115, 1.2, 1.49, 0.025, 1]], n = 12;
  const hoop = ([zt, zb, w, lo, hi, peak, low = 0.86], k = 0) => Array.from({ length: n + 1 }, (_, i) => {
    const a = -(i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7, 1 / 2.7), mid = (lo + hi) / 2, high = (hi - lo) / 2, y = mid + c * q * (high - k) + peak * Math.max(0, 1 - Math.abs(s) * 2.2) * (c > 0 ? 1 : zt > 0.15 ? -0.6 : 0), f = (y - lo) / (hi - lo);
    return v(s * q * (w - k) * (low + (1 - low) * Math.sin(Math.min(1, Math.max(0, f) * 2.4) * 1.57)), y, zb + (zt - zb) * f);
  });
  const hood = sheet((u, w) => { const k = w * 5, r = Math.min(4, Math.floor(k)), f = k - r, i = Math.round(u * n); const a = hoop(R[r])[i], b = hoop(R[r + 1])[i]; return a.lerp(b, f); }, n, 5, cowl, { id: 64, inside: 0, vary: 0.2 });
  const tip = v(0, 1.44, -0.42), last = hoop(R[5]); for (let i = 0; i < n; i++) K.facet([last[i], tip, last[i + 1]], shade(BLACK, (speck(65, i) - 0.5) * 0.18), cowl);
  // The lining, and the thickness of the rim.
  const rim = hoop(R[0]), inner = [hoop(R[0], 0.016), hoop([0.2, 0.2, 0.26, 1.105, 1.655, 0.03]), hoop([0.05, 0.05, 0.28, 1.105, 1.655, 0.03]), hoop([-0.1, -0.08, 0.25, 1.13, 1.59, 0.02])], back = v(0, 1.42, -0.17);
  for (let i = 0; i < n; i++) {
    K.facet([rim[i + 1], inner[0][i + 1], inner[0][i], rim[i]], shade(BLACK, 0.06), cowl);
    K.facet([inner[3][i + 1], back, inner[3][i]], shade(DEEP, -0.55), cowl);
    for (let r = 0; r < 3; r++) K.lit(0.12, () => K.facet([inner[r][i + 1], inner[r + 1][i + 1], inner[r + 1][i], inner[r][i]], shade(r ? DEEP : PINK, (speck(66, r, i) - 0.5) * 0.16 - r * 0.2), cowl));
  }
  for (let i = 0; i < 36; i++) { const u = (i + 0.5) / 36; if (Math.abs(u - 0.5) > 0.06) dash(hood(u, 0.12), cowl, 0.017); }
  sewn(hood, 0.9, 0.4, 0.052, 0.12, PURPLE, cowl, 67); sewn(hood, 0.13, 0.27, 0.04, 0.08, PINK, cowl, 68); sewn(hood, 0.75, 0.38, 0.035, 0.1, PINK, cowl, 69); sewn(hood, 0.1, 0.74, 0.055, 0.1, PURPLE, cowl, 70); sewn(hood, 0.84, 0.8, 0.05, 0.075, PINK, cowl, 71);
}

// ---- Arms: open struts, gold joints, a claw of a hand ---------------------------------------------------
arms.forEach((bone, n) => {
  const s = n ? -1 : 1, fore = elbows[n], E = [s * 0.35, 0.845, 0.02], W = [s * 0.392, 0.69, 0.06];
  K.ball([0.055, 0.055, 0.055], LEAD, { bone, at: [s * 0.265, 0.985, 0.005], sides: 7, rows: 5 });
  for (const z of [-0.022, 0.026]) bar([s * 0.28, 0.975, z], [s * 0.345, 0.85, z + 0.018], 0.014, IRON, bone, { sides: 4, id: 80 });
  K.tube([[s * 0.3, 0.97, 0.03], [s * 0.33, 0.92, 0.045], [s * 0.355, 0.87, 0.045]], [0.01, 0.01, 0.01], tone(PINK, 81, 0.1), { sides: 5, bone });
  bar([E[0] - 0.05, E[1], E[2]], [E[0] + 0.05, E[1], E[2]], 0.035, LEAD, fore, { id: 82 });
  for (const t of [1, -1]) { bar([E[0] + t * 0.045, E[1], E[2]], [E[0] + t * 0.068, E[1], E[2]], 0.043, GOLD, fore, { id: 83 }); bar([E[0] + t * 0.067, E[1], E[2]], [E[0] + t * 0.072, E[1], E[2]], 0.025, LEAD, fore, { sides: 6, id: 84 }); }
  for (const x of [-0.027, 0.027]) bar([E[0] + x, E[1] - 0.01, E[2]], [W[0] + x * 0.9, W[1], W[2]], 0.0145, IRON, fore, { sides: 4, id: 85 });
  bar([E[0] - 0.03, 0.772, 0.036], [E[0] + 0.06, 0.772, 0.044], 0.011, IRON, fore, { sides: 4, id: 86 });
  K.tube([[E[0], E[1] - 0.02, E[2] + 0.02], [E[0] + s * 0.012, 0.77, 0.075], [W[0], W[1], W[2] + 0.012]], [0.011, 0.012, 0.011], tone(PINK, 87, 0.1), { sides: 5, bone: fore });
  const along = v(W[0] - E[0], W[1] - E[1], W[2] - E[2]).normalize(), on = (k) => v(...W).addScaledVector(along, k).toArray();
  bar(on(-0.012), on(0.024), 0.055, GOLD, fore, { id: 88, end: 0.052 }); bar(on(0.02), on(0.045), 0.034, LEAD, fore, { id: 89 });
  const H = on(0.074); K.ball([0.05, 0.047, 0.047], LEAD, { bone: fore, at: H, sides: 7, rows: 5 }); bar([H[0], H[1], H[2] + 0.04], [H[0], H[1], H[2] + 0.053], 0.025, GOLD, fore, { id: 90 });
  for (const [x, z, k] of [[s * 0.05, 0.026, 1.2], [s * 0.004, 0.054, 1.26], [-s * 0.043, 0.028, 1.18], [-s * 0.012, -0.043, 1.02]]) { // three fingers and a thumb
    const a = [H[0] + x * 0.75, H[1] - 0.018, H[2] + z * 0.75], b = [H[0] + x * 1.45, H[1] - 0.062 * k, H[2] + z * 1.45], c = [H[0] + x * 1.4, H[1] - 0.108 * k, H[2] + z * 1.5], d = [H[0] + x * 0.95, H[1] - 0.146 * k, H[2] + z * 1.15];
    bar(a, b, 0.025, STEEL, fore, { sides: 4, id: 91 }); K.ball([0.026, 0.026, 0.026], LEAD, { bone: fore, at: b, sides: 5, rows: 3 }); bar(b, c, 0.025, STEEL, fore, { sides: 4, id: 92 }); bar(c, d, 0.023, STEEL, fore, { sides: 4, end: 0.011, id: 93 });
  }
});
// The net, only out while it is swung.
K.tube([[-0.395, 0.61, 0.06], [-0.395, 0.72, 1.05]], [0.02, 0.018], tone(IRON, 94), { sides: 5, bone: net });
const loop = Array.from({ length: 10 }, (_, i) => { const a = (i / 9) * 6.283; return v(-0.395 + Math.sin(a) * 0.3, 0.74 + Math.cos(a) * 0.03, 1.33 + Math.cos(a) * -0.3); });
K.tube(loop, loop.map(() => 0.016), GOLD, { sides: 4, bone: net });
const web = (k, y) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283; return v(-0.395 + Math.sin(a) * 0.29 * k, 0.74 - y, 1.33 - Math.cos(a) * 0.29 * k); });
K.skinRows([web(1, 0), web(0.8, 0.2), web(0.3, 0.42), [v(-0.395, 0.26, 1.33)]], (r, i) => ((r + i) % 2 ? null : shade(PINK, -0.05 * r)), { bone: net });

// ---- The sack on its back: this is what the player looks at most of the time -------------------------------
{
  const at = (x, y, z) => K.place([x, y, z], [0, Math.PI, 0]); // facing backwards
  block([[-0.1, 0.19, 0.2, 0.03], [0.06, 0.205, 0.212, 0.04], [0.105, 0.175, 0.18, 0.04]], tone(PACK, 100, 0.2), { bone: sack, place: at(0, 0.945, -0.31) });
  block([[-0.03, 0.135, 0.09, 0.025], [0.03, 0.13, 0.085, 0.025], [0.046, 0.108, 0.064, 0.02]], tone(shade(PACK, 0.1), 101, 0.2), { bone: sack, place: at(0, 0.85, -0.43) }); // the pocket
  block([[-0.03, 0.2, 0.055, 0.02], [0.03, 0.2, 0.05, 0.02], [0.04, 0.18, 0.035, 0.015]], tone(shade(PACK, 0.12), 102, 0.2), { bone: sack, place: at(0, 1.095, -0.4) }); // the flap
  for (let i = 0; i < 9; i++) dash(at(-0.156 + i * 0.039, 1.055, -0.437), sack, 0.013); for (let i = 0; i < 6; i++) dash(at(-0.09 + i * 0.036, 0.905, -0.478), sack, 0.012);
  for (const x of [0.085, -0.085]) { K.box([0.034, 0.17, 0.012], IRON, { bone: sack, at: [x, 0.945, -0.438], wonk: 0, vary: 0.1 }); K.box([0.05, 0.042, 0.018], GOLD, { bone: sack, at: [x, 0.985, -0.442], wonk: 0, vary: 0.2 }); K.box([0.026, 0.02, 0.02], IRON, { bone: sack, at: [x, 0.996, -0.444], wonk: 0, vary: 0.1 }); }
  patch(at(-0.02, 0.832, -0.484), 0.04, 0.036, PURPLE, sack, 103); patch(at(0.148, 0.975, -0.424), 0.028, 0.045, PINK, sack, 104);
  // At the left side: the flask, and a pouch with a gold clip.
  bar([0.25, 0.945, -0.3], [0.25, 1.06, -0.3], 0.05, GOLD, sack, { id: 105 }); bar([0.25, 0.985, -0.3], [0.25, 1.018, -0.3], 0.055, IRON, sack, { id: 106 }); bar([0.25, 1.058, -0.3], [0.25, 1.08, -0.3], 0.03, LEAD, sack, { id: 107 }); bar([0.25, 1.078, -0.3], [0.25, 1.103, -0.3], 0.036, GOLD, sack, { id: 108, sides: 6 });
  K.box([0.1, 0.15, 0.15], PACK, { bone: sack, at: [0.245, 0.775, -0.3], wonk: 0.012, vary: 0.2, taper: 0.06 }); K.box([0.112, 0.05, 0.162], IRON, { bone: sack, at: [0.245, 0.885, -0.3], wonk: 0.01, vary: 0.16 }); K.box([0.016, 0.046, 0.03], GOLD, { bone: sack, at: [0.303, 0.865, -0.3], wonk: 0, vary: 0.16 });
  K.box([0.085, 0.2, 0.14], PACK, { bone: sack, at: [-0.235, 0.8, -0.3], wonk: 0.014, vary: 0.2, taper: 0.1 }); // and one at the right
  lumps.forEach((bone, i) => K.ball([0.08, 0.08, 0.075], shade(PACK, 0.1), { bone, at: LUMPS[i], sides: 7, rows: 5 }));
  // The bedroll, rolled up so its ends show.
  const y = 1.245, z = -0.365, X = 0.285;
  K.lit(0.08, () => K.tube([[-X, y, z], [X, y, z]], [0.093, 0.093], (r, i) => (r === 1 ? shade(PINK, (speck(110, i) - 0.5) * 0.18) : null), { sides: 10, bone: sack }));
  for (const s of [1, -1]) { const place = K.place([s * X, y, z], [0, s * Math.PI / 2, 0]); K.skinRows([[v(0, 0, 0.004)], disc(0.02, 0.004, 10), disc(0.034, -0.004, 10), disc(0.05, 0.004, 10), disc(0.066, -0.004, 10), disc(0.08, 0.006, 10), disc(0.093, 0, 10)], (r, i) => shade(r % 2 ? DEEP : PINK, (speck(111, r, i) - 0.5) * 0.1), { bone: sack, place }); }
  for (const x of [0.15, -0.15]) K.tube([[x - 0.022, y, z], [x + 0.022, y, z]], [0.1, 0.1], tone(IRON, 112, 0.14), { sides: 10, bone: sack });
}
sewCape(K, root, { out: BLACK, lining: PINK, stitch: PINK, thread: THREAD, patches: [[1.35, 2.3, 0.42, 0.42, PURPLE], [4.55, 2.75, 0.36, 0.38, PINK], [3.3, 3.0, 0.3, 0.3, PURPLE]] });

/** What players/index.js needs: the shape, a body with joints from it, and what moves the cape. */
let shape = null;
export const ballRobot = () => ({ shape: (shape ||= K.geometry()), body: (geometry, material) => K.body(geometry, material), cape: (joints) => createCape(joints, joints.body, v(...BODY)) });
