// Glowworm: a cream neck out of a mound of earth, with an amber bulb that shines. Size 0.35.

import { createKit, creature, eye, feel, front, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1100), CREAM = '#f3dcae', EARTH = '#6d5646', AMBER = '#ff9d1f';
const root = K.joint('root'), low = K.joint('low', [0, 0.08, 0], root), high = K.joint('high', [0, 0.36, 0], low), bulb = K.joint('bulb', [0, 0.7, 0.0], high);

const ring = (y, r, z = 0, sides = 9, id = 0, wonk = 0) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * 6.283, k = r * (1 + (speck(id, i, 1) - 0.5) * wonk); return v(Math.sin(a) * k, y + (speck(id, i, 2) - 0.5) * wonk * 0.12, z + Math.cos(a) * k); });
K.skinRows([ring(0.08, 0.17), ring(0.17, 0.23, 0, 9, 1, 0.25), ring(0.1, 0.33, 0, 9, 2, 0.3), ring(0, 0.44, 0, 9, 3, 0.22)], tone(EARTH, 4, 0.3), { bone: root });
for (let i = 0; i < 4; i++) K.rock([0.06, 0.05, 0.05], shade(EARTH, -0.15), { bone: root, at: [Math.sin(i * 1.7 + 0.5) * 0.36, 0, Math.cos(i * 1.7 + 0.5) * 0.36], turn: [0, i, 0], sides: 5, rows: 3 });
K.skinRows([ring(0.42, 0.165), ring(0.3, 0.178), ring(0.27, 0.168), ring(0.16, 0.182), ring(0.0, 0.175)], (r, i) => shade(r % 2 ? CREAM : '#e6c68e', (speck(5, r, i) - 0.5) * 0.12), { bone: low });

const HEAD = [0.215, 0.195, 0.215], AT = [0, 0.52, 0.045], face = front(AT, HEAD);
K.ball(HEAD, tone(CREAM, 6, 0.13, 0.012), { bone: high, at: AT, sides: 11, rows: 7 });
eye(K, 'eyeL', high, face(0.092, 0.012, -0.012), [0.42, 0.04, 1], 0.058); eye(K, 'eyeR', high, face(-0.092, 0.012, -0.012), [-0.42, 0.04, 1], 0.058);
for (const s of [1, -1]) K.ball([0.028, 0.014, 0.012], '#f0a878', { bone: high, at: face(s * 0.145, -0.055, -0.004).toArray(), sides: 6, rows: 3 });
const smile = [-0.034, -0.017, 0, 0.017, 0.034].map((x) => face(x, -0.055 + x * x * 14, 0.002));
K.tube(smile, smile.map(() => 0.0065), '#7a4a2c', { sides: 4, bone: high });
K.skinRows([ring(0.75, 0.08, 0.02), ring(0.71, 0.1, 0.02), ring(0.66, 0.11, 0.02)], tone('#d9b377', 8), { bone: high });
K.lit(0.62, () => K.ball([0.145, 0.15, 0.145], (r, i) => shade(r < 3 ? '#ffc04a' : AMBER, (speck(9, r, i) - 0.5) * 0.24), { bone: bulb, at: [0, 0.87, 0.02], sides: 9, rows: 7 }));

export const glowworm = creature(K, (j, m) => {
  const f = feel(m, 0.3);
  j.root.scale.set(1 + f.hurt * 0.14, 1 - f.hurt * 0.22, 1 + f.hurt * 0.14);
  // It sways like a stalk; moving, it ploughs along with its neck stretched ahead.
  const sway = Math.sin(f.t * 1.5) * 7 * f.calm;
  j.low.rotation.set((f.run * 14 + Math.sin(f.step) * 7 * f.run - f.back * 16 + f.fore * 14) * DEG, 0, (sway * 0.6 + Math.sin(f.step * 0.5) * 6 * f.run) * DEG);
  j.low.position.y = 0.08 + f.breath * 0.012 * f.calm + Math.abs(Math.sin(f.step)) * 0.03 * f.run - f.back * 0.05 + f.fore * 0.05;
  j.high.rotation.set((-f.run * 10 - f.back * 12 + f.fore * 10) * DEG, f.glance * 34 * f.calm * DEG, sway * 0.5 * DEG);
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
  const pulse = 1 + Math.sin(f.t * 2.6) * 0.04 - f.back * 0.18 + f.fore * 0.42;
  j.bulb.scale.setScalar(pulse);
  j.bulb.rotation.z = Math.sin(f.t * 1.5 - 0.8) * 9 * DEG;
});
