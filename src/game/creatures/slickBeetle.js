// The Slick Beetle, modelled and animated in code. Reference: art/reference/slickBeetle.jpg
// Metres, standing on the floor, facing +Z. About 1 m long, to match a body size of 0.45.

import * as THREE from 'three';
import { createSculpture, shade, speck } from '../sculpt.js';
import { strike, gait, blink } from './motion.js';

const SHELL = '#0b6b3f', HONEY = '#d08c2e', TIP = '#e3a544', GOLD = '#f2c64a', DARK = '#15151d', UNDER = '#1a3a2e', BACK = '#a85f22';
// Facets that caught the oil, as row,column counted from the head and from the centre line.
const OIL = { '2,2': '#1fa08f', '3,1': '#7059cf', '3,2': '#9a3fb4', '4,1': '#cf9b34', '4,2': '#cf9b34' };
const LEGS = [[0.2, 0.12], [-0.06, 0], [-0.32, -0.12]]; // where each pair joins, and how far its feet splay
const SWING = 27 * (Math.PI / 180), STRIDE = 0.22; // how far a foot swings, and the metres that covers while it is down

const S = createSculpture();
const root = S.joint('root'), trunk = S.joint('trunk', [0, 0.2, 0], root), head = S.joint('head', [0, 0.27, 0.24], trunk);

// ---- Shell: two halves that can open, over a dark back ---------------------------------------
const W = 0.455, H = 0.53, FLOOR = 0.215, rows = 7, cols = 5;
/** A point on the shell: `r` from the front to the back, `a` around from the centre line. */
const onShell = (r, a, k = 1) => {
  const t = 0.18 + (r / rows) * (Math.PI - 0.18), s = Math.sin(t) ** 0.52;
  return new THREE.Vector3(Math.sin(a) * s * W * k, FLOOR + Math.cos(a) * s * H * k, -0.1 + Math.cos(t) * 0.47);
};
for (const side of [1, -1]) {
  const half = S.joint(side > 0 ? 'shellL' : 'shellR', [side * 0.05, 0.6, 0.35], trunk);
  const EDGE = 1.62, GAP = 0.05, angle = (c) => GAP + (c / cols) * (EDGE - GAP);
  const list = Array.from({ length: rows + 1 }, (_, r) => (r === rows ? [onShell(r, 0)]
    : Array.from({ length: cols + 1 }, (_, i) => onShell(r, side * angle(side > 0 ? cols - i : i)))));
  S.skinRows(list, (r, i) => {
    const c = side > 0 ? cols - 1 - i : i;
    return OIL[`${r},${c}`] ? shade(OIL[`${r},${c}`], speck(r, c, 3) * 0.12) : shade(SHELL, ((r + c) % 2 ? 0.0 : -0.18) + speck(r, c) * 0.08 - c * 0.055);
  }, { bone: half, closed: false });
  const rim = Array.from({ length: rows }, (_, r) => onShell(r, side * EDGE, 1.04));
  S.tube(rim, rim.map((_, r) => (r === 0 ? 0.02 : 0.036)), (r, i) => shade(GOLD, speck(r, i, 5) * 0.2 - 0.1), { sides: 4, bone: half });
}
// What shows in the gap, and when the shell opens.
S.skinRows(Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: 9 }, (_, i) => onShell(r, 1.5 - i * 0.375, i === 4 ? 0.996 : 0.965))), (r, i) => (r < 2 || (i > 1 && i < 6) ? UNDER : shade(BACK, (r % 2) * 0.12)), { bone: trunk, closed: false });
S.ball([0.36, 0.15, 0.42], (r, i) => shade(HONEY, speck(r, i, 9) * 0.1 - 0.22), { bone: trunk, place: S.place([0, 0.215, -0.1]), sides: 10, rows: 5 });

// ---- Head --------------------------------------------------------------------------------------
const HEAD = [0.235, 0.21, 0.205], AT = [0, 0.29, 0.38];
S.ball(HEAD, (r, i) => shade(HONEY, speck(r, i, 1) * 0.16 - 0.05 - r * 0.012), { bone: head, place: S.place(AT), sides: 12, rows: 8 });
/** A point on the head's surface, seen from the front. */
const onHead = (x, y, lift = 0) => new THREE.Vector3(AT[0] + x, AT[1] + y, AT[2] + HEAD[2] * Math.sqrt(Math.max(0, 1 - (x / HEAD[0]) ** 2 - (y / HEAD[1]) ** 2)) + lift);
for (const side of [1, -1]) {
  const at = onHead(side * 0.118, 0.0, -0.01), eye = S.joint(side > 0 ? 'eyeL' : 'eyeR', at.toArray(), head);
  const out = new THREE.Vector3(side * 0.62, 0.05, 1).normalize();
  const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out), new THREE.Vector3(1, 1, 1));
  S.ball([0.053, 0.032, 0.066], (r, i) => shade(DARK, speck(r, i, side) * 0.05), { bone: eye, place: m, sides: 8, rows: 6 });
  // The highlight sits on the eye's surface, up and to the same side in both eyes.
  S.ball([0.016, 0.007, 0.018], '#f6f8ff', { bone: eye, place: m.clone().multiply(S.place([-0.016, 0.027, -0.025], [-0.32, 0, 0.2])), sides: 5, rows: 3 });
  const base = [side * 0.115, 0.425, 0.435], feeler = S.joint(side > 0 ? 'feelerL' : 'feelerR', base, head);
  S.tube([base, [side * 0.155, 0.51, 0.475], [side * 0.215, 0.575, 0.525]], [0.034, 0.03, 0.025], (r, i) => shade(HONEY, speck(r, i, 7) * 0.14 - 0.12), { bone: feeler });
  S.ball([0.04, 0.04, 0.04], (r, i) => shade(TIP, speck(r, i, 8) * 0.14), { bone: feeler, place: S.place([side * 0.22, 0.582, 0.53]), sides: 6, rows: 4 });
}
S.tube([[0, 0.42, 0.42], [0, 0.52, 0.485], [0, 0.62, 0.52]], [0.062, 0.048, 0.027], (r, i) => shade(TIP, speck(r, i, 4) * 0.14 - 0.12 + r * 0.03), { bone: head });
const smile = [-0.05, -0.028, 0, 0.028, 0.05].map((x) => onHead(x, -0.082 + x * x * 10, 0.001));
S.tube(smile, smile.map(() => 0.0075), '#5b3216', { sides: 4, bone: head });

// ---- Legs --------------------------------------------------------------------------------------
LEGS.forEach(([z, splay], n) => {
  for (const side of [1, -1]) {
    const hip = [side * 0.25, 0.165, z], leg = S.joint(`leg${n}${side > 0 ? 'L' : 'R'}`, hip, root);
    S.tube([hip, [side * 0.405, 0.142, z + splay * 0.6], [side * 0.445, 0.055, z + splay], [side * 0.47, 0.034, z + splay + 0.085]],
      [0.055, 0.07, 0.054, 0.034], (r, i) => shade(HONEY, speck(r, i, n + 11) * 0.14 - 0.16), { bone: leg, turn: 0 });
  }
});

let shared = null;
const DEG = Math.PI / 180;

export const slickBeetle = {
  /** One beetle. All of them share the geometry; the caller owns the material. */
  build(material) { shared ||= S.geometry(); return S.body(shared, material); },
  material: () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.58, side: THREE.DoubleSide }),

  /** Puts the joints where they belong for this moment. See motion.js for what `m` holds. */
  pose(j, m) {
    const hit = strike(m), back = Math.max(0, -hit), fore = Math.max(0, hit), run = m.pace, calm = 1 - run;
    const hurt = Math.max(0, 1 - m.sinceHurt / 0.28), t = m.time + m.offset;
    const step = (m.walked / STRIDE) * Math.PI;

    j.root.position.z = fore * 0.2 - back * 0.1;
    j.root.scale.set(1 + hurt * 0.1, 1 - hurt * 0.2, 1 + hurt * 0.06);
    j.trunk.position.y = 0.2 + Math.sin(t * 2.1) * 0.007 * calm + Math.abs(Math.sin(step)) * 0.022 * run - back * 0.055;
    j.trunk.rotation.set((-back * 15 + fore * 9 + Math.sin(step * 2) * 1.4 * run) * DEG, 0, Math.sin(step) * 3.2 * run * DEG);

    // It looks around when calm, and tosses its horn when it strikes.
    const glance = Math.sin(t * 0.55) * Math.sin(t * 0.23 + 1);
    j.head.rotation.set((back * 34 - fore * 26 + Math.sin(t * 2.1 + 0.6) * 1.6) * DEG, glance * 24 * calm * DEG, glance * 7 * calm * DEG);
    const lid = blink(t);
    j.eyeL.scale.y = j.eyeR.scale.y = Math.max(0.08, lid * (1 - hurt * 0.8));
    for (const [feeler, side] of [[j.feelerL, 1], [j.feelerR, -1]]) feeler.rotation.set((Math.sin(t * 3.1 + side) * 7 + fore * 30 + hurt * 12 + run * 9) * DEG, 0, -side * (Math.sin(t * 2.3 + side * 2) * 8 + 4) * DEG);

    // The shell lifts with each breath and flicks open on a strike.
    const open = (1 + Math.sin(t * 2.1)) * 0.6 * calm + fore * 17 + hurt * 7;
    j.shellL.rotation.set(open * 1.05 * DEG, -open * 0.35 * DEG, open * 0.55 * DEG);
    j.shellR.rotation.set(open * 1.05 * DEG, open * 0.35 * DEG, -open * 0.55 * DEG);

    // Three feet hold while the other three swing.
    for (let n = 0; n < 3; n++) for (const [name, side] of [['L', 1], ['R', -1]]) {
      const { reach, lift } = gait(step + ((n + (side > 0 ? 0 : 1)) % 2) * Math.PI), leg = j[`leg${n}${name}`];
      const brace = (back * 7 - fore * 16) * DEG;
      leg.rotation.set(0, -side * (reach * SWING * run + brace), side * lift * 14 * run * DEG);
    }
  },
};
