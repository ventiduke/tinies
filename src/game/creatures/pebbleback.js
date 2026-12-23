// Pebbleback: a slow tortoise under a shell of boulders with moss on top. Size 0.8, about 1.7 m long.

import { createKit, creature, eye, feel, front, gait, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1300), ROCK = '#a08d7a', SKIN = '#b9a288', MOSS = '#76a83f';
const root = K.joint('root'), trunk = K.joint('trunk', [0, 0.38, -0.05], root), head = K.joint('head', [0, 0.45, 0.5], trunk), tail = K.joint('tail', [0, 0.4, -0.72], trunk);

// The shell: a dome in three tiers of slabs, every other one standing proud.
const sides = 10, dome = [[1.13, 0.0], [1.08, 0.24], [0.98, 0.46], [0.94, 0.5], [0.72, 0.65], [0.66, 0.69], [0.46, 0.74], [0.36, 0.71], [0.38, 0.6]];
const at = (r, i) => { const [y, w] = dome[r], a = ((i + (r > 3 ? 0.5 : 0)) / sides) * 6.283, k = 1 + (speck(31, r, Math.floor(i / 2)) - 0.5) * 0.14; return v(Math.sin(a) * w * 0.94 * k, y + (r && r < 7 ? (speck(32, r, i) - 0.5) * 0.07 : 0), -0.06 + Math.cos(a) * w * 1.06 * k); };
K.skinRows(dome.map((_, r) => (r === 0 ? [v(0, dome[0][0], -0.06)] : Array.from({ length: sides }, (_, i) => at(r, i)))), (r, i) => shade(ROCK, (r === 2 || r === 4 ? -0.24 : 0.05) + (speck(33, r, Math.floor(i / 2)) - 0.5) * 0.24 - (r > 5 ? 0.12 : 0)), { bone: trunk });
for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, up = i % 2; K.rock([0.19 + speck(i, 34) * 0.07, 0.13, 0.17], shade(ROCK, 0.06 - 0.16 * speck(i, 35)), { bone: trunk, at: [Math.sin(a) * (up ? 0.33 : 0.56), up ? 0.95 : 0.7, -0.06 + Math.cos(a) * (up ? 0.36 : 0.6)], turn: [Math.cos(a) * (up ? 0.4 : 0.85), 0, -Math.sin(a) * (up ? 0.4 : 0.85)], sides: 6, rows: 4, sink: 0.4 }); }
const cap = (k, y, n) => Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283, q = k * (0.8 + 0.45 * speck(36, i, n)); return v(Math.sin(a) * q, y - q * q * 0.42, -0.1 + Math.cos(a) * q); });
K.skinRows([[v(0, 1.235, -0.1)], cap(0.2, 1.22, 1), cap(0.38, 1.18, 2), cap(0.4, 1.12, 2)], tone(MOSS, 37, 0.28), { bone: trunk });
for (const [x, z] of [[0.12, 0.02], [-0.14, -0.2], [0.02, -0.28]]) K.tube([[x, 1.17, z], [x * 1.25, 1.31, z]], [0.022, 0.006], '#9ccb52', { bone: trunk, sides: 3 });
K.ball([0.55, 0.18, 0.64], '#d8c19c', { bone: trunk, at: [0, 0.38, -0.05], sides: 10, rows: 4 });

// Head: heavy-lidded and patient.
const HEAD = [0.265, 0.23, 0.27], AT = [0, 0.6, 0.86], face = front(AT, HEAD);
K.tube([[0, 0.45, 0.4], [0, 0.5, 0.66]], [0.17, 0.15], tone(SKIN, 40), { bone: head, sides: 7 });
K.ball(HEAD, tone(SKIN, 41, 0.14, 0.02), { bone: head, at: AT, sides: 10, rows: 7 });
eye(K, 'eyeL', head, face(0.14, 0.035, -0.012), [0.6, 0.1, 1], 0.064); eye(K, 'eyeR', head, face(-0.14, 0.035, -0.012), [-0.6, 0.1, 1], 0.064);
for (const s of [1, -1]) { K.box([0.15, 0.045, 0.08], shade(SKIN, -0.12), { bone: head, at: face(s * 0.14, 0.078, -0.022).toArray(), turn: [0.2, s * 0.62, -s * 0.1], wonk: 0.01 }); K.ball([0.014, 0.014, 0.01], '#5c4a3a', { bone: head, at: face(s * 0.035, 0.0, 0).toArray(), sides: 5, rows: 3 }); }
const mouth = [-0.1, -0.05, 0, 0.05, 0.1].map((x) => face(x, -0.075 + x * x * 2.6, 0.002)); K.tube(mouth, mouth.map(() => 0.009), '#5c4a3a', { sides: 4, bone: head });
K.tube([[0, 0.4, -0.7], [0, 0.32, -0.86], [0, 0.3, -0.94]], [0.09, 0.05, 0.01], tone(SKIN, 42), { bone: tail, sides: 5 });

const LEGS = [[1, 0.44], [-1, 0.44], [1, -0.5], [-1, -0.5]];
LEGS.forEach(([s, z], n) => {
  const bone = K.joint(`leg${n}`, [s * 0.44, 0.38, z], root);
  K.tube([[s * 0.42, 0.44, z], [s * 0.53, 0.24, z + 0.02], [s * 0.54, 0.0, z + 0.04]], [0.145, 0.15, 0.165], tone(SKIN, 43 + n, 0.18), { bone, sides: 7 });
  for (let i = -1; i < 2; i++) K.ball([0.042, 0.045, 0.05], '#efe0c0', { bone, at: [s * 0.54 + i * 0.085, 0.04, z + 0.185 - Math.abs(i) * 0.03], sides: 5, rows: 3 });
});

export const pebbleback = creature(K, (j, m) => {
  const f = feel(m, 0.5, 5.2), rock = Math.sin(f.step);
  j.root.scale.set(1 + f.hurt * 0.05, 1 - f.hurt * 0.1, 1 + f.hurt * 0.05);
  j.root.position.z = f.fore * 0.22 - f.back * 0.14;
  // Weight: the shell rolls from side to side and settles with each foot.
  j.trunk.position.y = 0.38 + f.breath * 0.012 * f.calm + Math.abs(rock) * 0.035 * f.run + f.back * 0.1 - f.fore * 0.05;
  j.trunk.rotation.set((-f.back * 13 + f.fore * 9) * DEG, 0, rock * 4.5 * f.run * DEG);
  const tuck = Math.max(f.hurt, 0) * 0.26; // it pulls its head in when hurt
  j.head.position.set(0, 0.45 - 0.38 + Math.sin(f.step * 2) * 0.015 * f.run, 0.55 - tuck - f.back * 0.12 + f.fore * 0.16);
  j.head.rotation.set((f.breath * 2 * f.calm - f.back * 16 + f.fore * 14) * DEG, f.glance * 30 * f.calm * DEG, 0);
  j.tail.rotation.y = Math.sin(f.t * 1.8) * 16 * DEG;
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
  LEGS.forEach(([s], n) => {
    const { reach, lift } = gait(f.step + (n === 0 || n === 3 ? 0 : Math.PI)), leg = j[`leg${n}`];
    leg.rotation.set((-reach * 25 * f.run + (n < 2 ? -f.back * 30 + f.fore * 10 : f.back * 6)) * DEG, 0, s * lift * 5 * f.run * DEG);
    leg.position.y = 0.38 + lift * 0.09 * f.run + (n < 2 ? f.back * 0.16 : 0);
  });
});
