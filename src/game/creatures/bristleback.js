// Bristleback, an enemy: a heavy hedgehog under rust-red plates, with a scowl. Size 1, about 2 m long.

import { createKit, creature, eye, brow, spike, feel, front, gait, rings, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1500), RUST = '#c05528', DARKR = '#8b3a20', FUR = '#a5653a', PALE = '#d39a63';
const root = K.joint('root'), trunk = K.joint('trunk', [0, 0.5, -0.1], root), head = K.joint('head', [0, 0.52, 0.5], trunk), quills = K.joint('quills', [0, 0.62, -0.2], trunk);

K.skinRows(rings([[0.66, 0.55, 0, 0], [0.6, 0.56, 0.36, 0.33], [0.25, 0.66, 0.62, 0.5], [-0.25, 0.72, 0.72, 0.56], [-0.7, 0.62, 0.56, 0.44], [-0.98, 0.52, 0, 0]], 11, 2, 0.05), (r, i) => shade(i > 3 && i < 8 ? PALE : FUR, (speck(51, r, i) - 0.5) * 0.16), { bone: trunk });

// Plates in rows, each leaning back over the next. The front rows are shorter, so the face stays clear.
const C = v(0, 0.66, -0.2), rowsOf = [[20, 7, 0.44], [48, 9, 0.5], [76, 11, 0.5], [104, 11, 0.48], [132, 9, 0.44], [158, 6, 0.4]];
rowsOf.forEach(([deg, n, len], r) => {
  for (let i = 0; i < n; i++) {
    // `t` goes from the brow over the back to the tail; `a` from one flank across the top to the other.
    const t = deg * DEG, a = ((i + (r % 2 ? 0.5 : 0.25)) / n - 0.5) * 3.9, y = Math.cos(a), x = Math.sin(a), s = Math.sin(t);
    if (y < -0.38) continue;
    const dir = v(x * s, y * s * 0.95 + 0.12, Math.cos(t) * 0.75 - 0.42), at = v(C.x + x * s * 0.62, C.y + y * s * 0.5, C.z + Math.cos(t) * 0.7);
    const old = speck(52, r, i) > 0.84, l = len * (0.8 + 0.4 * speck(53, r, i));
    spike(K, quills, at, [dir.x, dir.y, dir.z], l, 0.17, (q, k) => shade(old ? '#7d6a66' : speck(54, r, i) > 0.5 ? RUST : DARKR, k % 2 ? -0.16 : 0.1), { sides: 4, flat: 0.55, spin: 0.5 });
  }
});

const HEAD = [0.32, 0.29, 0.33], AT = [0, 0.56, 0.72], face = front(AT, HEAD);
K.ball(HEAD, tone(FUR, 55, 0.14, 0.012), { bone: head, at: AT, sides: 10, rows: 7 });
K.tube([[0, 0.5, 0.86], [0, 0.46, 1.06], [0, 0.455, 1.17]], [0.2, 0.125, 0.075], tone(PALE, 56), { bone: head, sides: 8 });
K.ball([0.07, 0.055, 0.055], '#3a2320', { bone: head, at: [0, 0.485, 1.2], sides: 7, rows: 5 });
eye(K, 'eyeL', head, face(0.165, 0.05, -0.012), [0.62, 0.08, 1], 0.066); eye(K, 'eyeR', head, face(-0.165, 0.05, -0.012), [-0.62, 0.08, 1], 0.066);
for (const s of [1, -1]) {
  brow(K, head, face(s * 0.15, 0.105, -0.045).toArray(), s, [0.21, 0.075, 0.12], '#5e2c1c', 0.48);
  K.ball([0.085, 0.1, 0.04], FUR, { bone: head, at: [s * 0.24, 0.8, 0.66], turn: [0, s * 0.4, -s * 0.4], sides: 7, rows: 4 });
  spike(K, head, [s * 0.075, 0.375, 1.02], [s * 0.15, -1, 0.25], 0.1, 0.028, () => '#fff1d6', { sides: 4 });
}
const frown = [-0.09, 0, 0.09].map((x) => v(x, 0.395 - x * x * 3, 1.085 - x * x * 5)); K.tube(frown, frown.map(() => 0.011), '#4a261c', { sides: 4, bone: head });

const LEGS = [[1, 0.32], [-1, 0.32], [1, -0.62], [-1, -0.62]];
LEGS.forEach(([s, z], n) => {
  const bone = K.joint(`leg${n}`, [s * 0.36, 0.42, z], root);
  K.tube([[s * 0.34, 0.5, z], [s * 0.43, 0.25, z + 0.02], [s * 0.44, 0.03, z + 0.06]], [0.17, 0.145, 0.13], tone(shade(FUR, -0.1), 57 + n), { bone, sides: 7 });
  for (let i = -1; i < 2; i++) spike(K, bone, [s * 0.44 + i * 0.075, 0.05, z + 0.15], [i * 0.2, -0.22, 1], 0.11, 0.035, () => '#4b3029', { sides: 4 });
});

export const bristleback = creature(K, (j, m) => {
  const f = feel(m, 0.55, 4.4), roll = Math.sin(f.step);
  j.root.scale.set(1 + f.hurt * 0.06, 1 - f.hurt * 0.12, 1 + f.hurt * 0.06);
  j.root.position.z = f.fore * 0.42 - f.back * 0.22;
  j.trunk.position.y = 0.5 + f.breath * 0.016 * f.calm + Math.abs(roll) * 0.05 * f.run - f.back * 0.1;
  j.trunk.rotation.set((f.back * 7 - f.fore * 8 + Math.sin(f.step * 2) * 1.6 * f.run) * DEG, 0, roll * 4 * f.run * DEG);
  // The plates rattle flat while it charges and flare as it strikes or is hurt.
  const flare = 1 + f.breath * 0.012 + f.back * 0.13 + f.hurt * 0.1 - f.fore * 0.03 + Math.sin(f.t * 34) * 0.012 * f.back;
  j.quills.scale.setScalar(flare); j.quills.rotation.x = (f.back * 7 - f.fore * 6 + Math.sin(f.step * 2 + 1) * 1.5 * f.run) * DEG;
  j.head.rotation.set((f.back * 22 - f.fore * 20 + f.breath * 2 * f.calm + Math.sin(f.step * 2) * 3 * f.run) * DEG, f.glance * 24 * f.calm * DEG, 0);
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
  LEGS.forEach(([s], n) => {
    const { reach, lift } = gait(f.step + (n === 0 || n === 3 ? 0 : Math.PI)), leg = j[`leg${n}`];
    leg.rotation.set((-reach * 30 * f.run + f.back * 14 - f.fore * 22) * DEG, 0, s * lift * 5 * f.run * DEG);
    leg.position.y = 0.42 + lift * 0.1 * f.run;
  });
});
