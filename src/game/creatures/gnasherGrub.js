// Gnasher Grub: a leaf-green caterpillar with two fangs in its lower jaw. One of six, size 0.26.

import { createKit, creature, eye, feel, front, spike, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1200), LEAF = '#7cc04c', PALE = '#a8d873';
const root = K.joint('root'), segs = [], place = [[0.02, 0.125, 0.125], [-0.11, 0.13, 0.13], [-0.235, 0.118, 0.115], [-0.345, 0.085, 0.085]];
place.forEach(([z, w, h], n) => {
  const bone = K.joint(`seg${n}`, [0, 0, z], root); segs.push(bone);
  K.ball([w, h, 0.095], (r, i) => shade(i > 1 && i < 6 ? LEAF : PALE, (speck(n, r, i) - 0.5) * 0.16 - n * 0.03), { bone, at: [0, h + 0.012, z], turn: [Math.PI / 2, 0, 0], sides: 8, rows: 4 });
  for (const s of [1, -1]) K.ball([0.03, 0.036, 0.034], shade(LEAF, -0.16), { bone, at: [s * w * 0.62, 0.028, z], sides: 5, rows: 3 });
});
const head = K.joint('head', [0, 0.12, 0.08], root), jaw = K.joint('jaw', [0, 0.13, 0.1], head);
const HEAD = [0.158, 0.142, 0.135], AT = [0, 0.215, 0.15], face = front(AT, HEAD);
K.ball(HEAD, tone(LEAF, 11, 0.15, 0.01), { bone: head, at: AT, sides: 9, rows: 6 });
K.ball([0.15, 0.062, 0.125], (r, i) => shade(r < 2 ? '#3f6e27' : '#86c455', (speck(12, r, i) - 0.5) * 0.12), { bone: jaw, at: [0, 0.115, 0.165], sides: 9, rows: 4 });
for (const s of [1, -1]) {
  spike(K, jaw, [s * 0.062, 0.135, 0.262], [s * 0.12, 1, 0.22], 0.088, 0.03, tone('#fff4d8', 13, 0.12));
  spike(K, head, [s * 0.075, 0.33, 0.13], [s * 0.5, 1, 0.1], 0.07, 0.022, tone('#4c8a2c', 14, 0.12), { sides: 3 });
}
eye(K, 'eyeL', head, face(0.078, 0.03, -0.01), [0.5, 0.12, 1], 0.038, { sides: 7 }); eye(K, 'eyeR', head, face(-0.078, 0.03, -0.01), [-0.5, 0.12, 1], 0.038, { sides: 7 });

export const gnasherGrub = creature(K, (j, m) => {
  const f = feel(m, 0.17, 4.6);
  j.root.scale.set(1 + f.hurt * 0.14, 1 - f.hurt * 0.25, 1);
  j.root.position.z = f.fore * 0.12 - f.back * 0.07;
  // A hump runs from tail to head as it goes.
  for (let n = 0; n < 4; n++) {
    const wave = Math.sin(f.step + n * 1.25), seg = j[`seg${n}`];
    seg.position.set(Math.sin(f.t * 1.4 + n) * 0.006 * f.calm, Math.max(0, wave) * 0.05 * f.run, place[n][0] + Math.cos(f.step + n * 1.25) * 0.022 * f.run + f.back * 0.03 * n);
    const fat = 1 + Math.sin(f.t * 2.1 + n * 0.7) * 0.025 * f.calm - wave * 0.05 * f.run; seg.scale.set(fat, 1 / fat, 1);
  }
  j.head.position.y = 0.12 + Math.max(0, Math.sin(f.step - 1.25)) * 0.04 * f.run + f.back * 0.05;
  j.head.rotation.set((-f.back * 24 + f.fore * 16 + f.breath * 2 * f.calm) * DEG, f.glance * 30 * f.calm * DEG, f.glance * 8 * DEG);
  j.jaw.rotation.x = (f.back * 34 - f.fore * 8 + 3 + Math.max(0, Math.sin(f.t * 1.3)) ** 8 * 14 * f.calm) * DEG;
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
});
