// Puddler, an enemy: a glum, glossy toad of dark jelly that travels in hops. Size 0.6, about 1.5 m long.

import * as THREE from 'three';
import { createKit, creature, glossy, eye, feel, rings, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1600), JELLY = '#12766f', DEEP = '#0b5350', BELLY = '#8fcfae';
const root = K.joint('root'), body = K.joint('body', [0, 0.12, 0], root), throat = K.joint('throat', [0, 0.25, 0.42], body), jaw = K.joint('jaw', [0, 0.4, 0.2], body);

// Low and wide, with the mouth almost as broad as the head.
K.skinRows(rings([[0.74, 0.46, 0, 0], [0.68, 0.48, 0.34, 0.13], [0.45, 0.5, 0.5, 0.27], [0.1, 0.45, 0.6, 0.37], [-0.3, 0.38, 0.58, 0.34], [-0.62, 0.28, 0.38, 0.22], [-0.78, 0.22, 0, 0]], 12, 61, 0.06), (r, i) => {
  const spot = r !== 1 && r !== 2 && speck(62, r, i) > 0.86; return shade(spot ? '#3fae9a' : JELLY, (speck(63, r, i) - 0.5) * 0.18 - (i > 4 && i < 9 ? 0.28 : 0));
}, { bone: body });
K.skinRows(rings([[0.7, 0.32, 0, 0], [0.64, 0.31, 0.31, 0.1], [0.42, 0.25, 0.46, 0.19], [0.0, 0.2, 0.5, 0.18], [-0.35, 0.16, 0.3, 0.1], [-0.45, 0.16, 0, 0]], 11, 64, 0.04), (r, i) => shade(BELLY, (speck(65, r, i) - 0.5) * 0.14 - (r > 2 ? 0.15 : 0)), { bone: throat });
// A long downturned mouth.
const lip = [-1.25, -0.85, -0.45, 0, 0.45, 0.85, 1.25].map((a) => v(Math.sin(a) * 0.475, 0.415 - Math.sin(a) ** 2 * 0.09, 0.27 + Math.cos(a) * 0.475));
K.tube(lip, lip.map((_, i) => (i === 0 || i === 6 ? 0.012 : 0.026)), '#06302f', { sides: 5, bone: jaw });
for (const s of [1, -1]) {
  K.ball([0.02, 0.014, 0.014], '#06302f', { bone: body, at: [s * 0.07, 0.585, 0.62], sides: 5, rows: 3 });
  // Eyes on top, each under a heavy lid that slopes inwards.
  const at = [s * 0.285, 0.75, 0.34];
  K.ball([0.15, 0.145, 0.15], tone(JELLY, 66 + s, 0.14), { bone: body, at, sides: 8, rows: 6 });
  K.skinRows([[v(0, 0.075, 0)], Array.from({ length: 9 }, (_, i) => v(Math.sin((i / 9) * 6.283) * 0.092, 0.03, Math.cos((i / 9) * 6.283) * 0.1))], () => '#e9f3d2', { bone: body, place: new THREE.Matrix4().compose(v(at[0] + s * 0.035, at[1] - 0.008, at[2] + 0.085), new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), v(s * 0.42, 0.02, 1).normalize()), v(1, 1, 1)) });
  eye(K, s > 0 ? 'eyeL' : 'eyeR', body, [at[0] + s * 0.066, at[1] - 0.022, at[2] + 0.146], [s * 0.42, 0.0, 1], 0.05);
  K.box([0.27, 0.07, 0.17], DEEP, { bone: body, at: [at[0] + s * 0.03, at[1] + 0.032, at[2] + 0.09], turn: [0.12, s * 0.4, s * 0.3], wonk: 0.015 });
}
for (const [x, y, z, k] of [[0.3, 0.72, -0.18, 0.07], [-0.22, 0.79, -0.05, 0.085], [-0.36, 0.62, -0.42, 0.07], [0.12, 0.72, -0.42, 0.06], [0.47, 0.58, 0.0, 0.055]]) K.ball([k, k * 0.6, k], '#3fae9a', { bone: body, at: [x, y, z], sides: 6, rows: 4 });

const toes = (bone, x, z, s, k) => { for (let i = -1; i < 2; i++) K.ball([0.05 * k, 0.03 * k, 0.085 * k], tone(JELLY, 70 + i, 0.2), { bone, at: [x + i * 0.075 * k + s * 0.02, 0.03, z + 0.08 * k], turn: [0, i * 0.4, 0], sides: 6, rows: 4 }); };
for (const s of [1, -1]) {
  const arm = K.joint(s > 0 ? 'armL' : 'armR', [s * 0.42, 0.32, 0.35], root), leg = K.joint(s > 0 ? 'legL' : 'legR', [s * 0.46, 0.25, -0.32], root);
  K.tube([[s * 0.4, 0.38, 0.33], [s * 0.6, 0.23, 0.38], [s * 0.57, 0.03, 0.48]], [0.12, 0.105, 0.07], tone(JELLY, 73), { bone: arm, sides: 7 }); toes(arm, s * 0.57, 0.5, s, 1);
  K.ball([0.17, 0.2, 0.29], tone(JELLY, 74, 0.18), { bone: leg, at: [s * 0.56, 0.24, -0.35], turn: [0.35, s * 0.25, 0], sides: 8, rows: 6 });
  K.tube([[s * 0.6, 0.1, -0.5], [s * 0.66, 0.045, -0.2]], [0.085, 0.06], tone(DEEP, 75), { bone: leg, sides: 6 }); toes(leg, s * 0.67, -0.16, s, 1.25);
}

const HOP = 1.3; // metres covered by one hop
export const puddler = creature(K, (j, m) => {
  const f = feel(m, HOP, 4.8);
  // Moving, it is one hop after another; the squash is on landing.
  const k = ((m.walked + m.offset) % HOP) / HOP, air = f.run * Math.sin(Math.min(1, k / 0.72) * Math.PI), land = f.run * Math.max(0, 1 - Math.abs(k - 0.82) / 0.18);
  const lunge = f.fore, crouch = f.back, squash = land * 0.2 + crouch * 0.2 + f.hurt * 0.22 - air * 0.14 - lunge * 0.06;
  j.root.position.set(0, air * 0.36 + Math.sin(lunge * Math.PI) * 0.12, lunge * 0.32 - crouch * 0.12);
  j.root.rotation.x = (-Math.cos(Math.min(1, k / 0.72) * Math.PI) * 13 * f.run * (k < 0.72 ? 1 : 0) - crouch * 6 + lunge * 8) * DEG;
  j.body.scale.set(1 + squash * 0.5 + f.breath * 0.012, 1 - squash - f.breath * 0.012, 1 + squash * 0.3);
  const gulp = 1 + Math.max(0, Math.sin(f.t * 2.4)) * 0.09 * f.calm + crouch * 0.24;
  j.throat.scale.set(gulp, gulp, 1 + (gulp - 1) * 0.6);
  j.jaw.scale.y = 1 + lunge * 0.8; j.jaw.position.y = 0.28 - lunge * 0.05;
  j.armL.rotation.x = j.armR.rotation.x = (-air * 50 + land * 12 - lunge * 40) * DEG;
  j.legL.rotation.x = j.legR.rotation.x = (air * 62 + lunge * 34) * DEG;
  j.legL.position.y = j.legR.position.y = 0.25 - squash * 0.12;
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
}, () => glossy(0.26));
