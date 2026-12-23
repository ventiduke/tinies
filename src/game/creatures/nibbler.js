// Nibbler, an enemy: a spiny magenta ball that is mostly mouth. One of eight, size 0.24.

import * as THREE from 'three';
import { createKit, creature, eye, brow, spike, feel, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1700), SKIN = '#c02f7d', DEEP = '#7c1c56', TOOTH = '#fff3d6', R = 0.215, CY = 0.27;
const root = K.joint('root'), top = K.joint('top', [0, CY, -0.12], root), jaw = K.joint('jaw', [0, CY, -0.12], root);
const point = (t, a, k = 1) => v(Math.sin(a) * Math.sin(t) * R * k, CY + Math.cos(t) * R * k, Math.cos(a) * Math.sin(t) * R * k);
const band = (t, sides = 10, k = 1) => Array.from({ length: sides }, (_, i) => point(t, (i / sides) * 6.283, k));

// Two halves of a ball, hinged at the back, each with a dark inside and a row of teeth.
K.skinRows([[point(0, 0)], band(0.55), band(1.05), band(1.5)], tone(SKIN, 1, 0.18, 0.02), { bone: top });
K.skinRows([band(1.5, 10, 0.985), [v(0, CY + 0.075, 0)]], tone(DEEP, 2), { bone: top });
K.skinRows([band(1.64), band(2.15), band(2.65), [point(Math.PI, 0)]], tone(SKIN, 3, 0.16, 0.05), { bone: jaw });
K.skinRows([[v(0, CY - 0.09, 0.0)], band(1.64, 10, 0.985)], tone(DEEP, 4), { bone: jaw });
K.ball([0.07, 0.022, 0.1], '#ef6f8c', { bone: jaw, at: [0, CY - 0.05, 0.05], sides: 6, rows: 3 });
for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.4; spike(K, top, point(1.5, a, 0.93), [Math.sin(a) * 0.1, -1, 0.12], i % 2 ? 0.095 : 0.07, 0.03, (r, k) => shade(TOOTH, -0.08 * (k % 2)), { spin: 0.5 }); }
for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; spike(K, jaw, point(1.64, a, 0.9), [Math.sin(a) * 0.1, 1, 0.12], i % 2 ? 0.065 : 0.09, 0.03, (r, k) => shade(TOOTH, -0.08 * (k % 2)), { spin: 0.5 }); }

[[0.12, 0, 0.13], [0.75, 0.95, 0.1], [0.75, -0.95, 0.1], [0.8, 2.3, 0.13], [0.8, -2.3, 0.13], [0.7, 3.14, 0.14], [1.3, 1.75, 0.12], [1.3, -1.75, 0.12], [1.35, 2.6, 0.12], [1.35, -2.6, 0.12]].forEach(([t, a, l], n) => { const p = point(t, a, 0.9), d = point(t, a).sub(v(0, CY, 0)); spike(K, top, p, [d.x, d.y, d.z], l, 0.05, (r, k) => shade(n % 2 ? SKIN : DEEP, k % 2 ? -0.14 : 0.12)); });
[[2.1, 1.7], [2.1, -1.7], [2.1, 2.7], [2.1, -2.7]].forEach(([t, a]) => { const p = point(t, a, 0.9), d = point(t, a).sub(v(0, CY, 0)); spike(K, jaw, p, [d.x, d.y, d.z], 0.1, 0.045, (r, k) => shade(DEEP, k % 2 ? -0.1 : 0.1)); });
for (const s of [1, -1]) {
  const at = point(1.06, s * 0.45, 0.97); eye(K, s > 0 ? 'eyeL' : 'eyeR', top, at, [s * 0.42, 0.42, 1], 0.045, { sides: 7 });
  brow(K, top, point(0.9, s * 0.43, 0.96).toArray(), s, [0.125, 0.034, 0.06], '#5d123f', 0.55);
  const foot = K.joint(s > 0 ? 'footL' : 'footR', [s * 0.09, 0.05, 0.02], root); K.ball([0.05, 0.035, 0.07], DEEP, { bone: foot, at: [s * 0.09, 0.034, 0.035], sides: 6, rows: 3 });
}

export const nibblerSwarm = creature(K, (j, m) => {
  const f = feel(m, 0.24, 3.1), hop = Math.abs(Math.sin(f.step)), idle = Math.abs(Math.sin(f.t * 3.4)) * 0.022 * f.calm;
  const squash = f.hurt * 0.25 + (1 - hop) * 0.12 * f.run - f.back * 0.05;
  j.root.position.set(0, hop * 0.1 * f.run + idle, f.fore * 0.16 - f.back * 0.08);
  j.root.rotation.set((-f.back * 18 + f.fore * 12) * DEG, f.glance * 26 * f.calm * DEG, Math.sin(f.step) * 7 * f.run * DEG);
  j.root.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
  // It chatters its teeth, gapes before a bite, and snaps shut as the bite lands.
  const gape = 20 + Math.max(0, Math.sin(f.t * 1.9)) ** 3 * Math.sin(f.t * 19) * 7 * f.calm + f.back * 26 - f.fore * 19 + f.run * 4;
  j.top.rotation.x = -gape * 0.55 * DEG; j.jaw.rotation.x = gape * 0.7 * DEG;
  j.footL.position.set(0.09, 0.05 + Math.max(0, Math.sin(f.step)) * 0.05 * f.run, 0.02 + Math.cos(f.step) * 0.05 * f.run);
  j.footR.position.set(-0.09, 0.05 + Math.max(0, -Math.sin(f.step)) * 0.05 * f.run, 0.02 - Math.cos(f.step) * 0.05 * f.run);
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
});
