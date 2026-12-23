// Gloomwisp: a small hooded shade with a lilac face, ragged hem and two feathered wings. Size 0.35.

import { createKit, creature, eye, feel, front, tone, shade, speck, v, DEG } from './parts.js';

const K = createKit(1400), CLOAK = '#6a62c4', DEEP = '#3d3790', LILAC = '#d9c2f7';
const root = K.joint('root'), body = K.joint('body', [0, 0.36, 0], root), hem = K.joint('hem', [0, 0.32, 0], body), head = K.joint('head', [0, 0.47, 0], body);
const ring = (y, w, d, z = 0, wave = 0, sides = 12) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * 6.283; return v(Math.sin(a) * w, y + (i % 2 ? wave : -wave), z + Math.cos(a) * d); });
K.skinRows([ring(0.5, 0.115, 0.11), ring(0.4, 0.175, 0.15), ring(0.26, 0.2, 0.175), ring(0.17, 0.222, 0.195)], tone(CLOAK, 1, 0.34), { bone: body });
K.skinRows([ring(0.33, 0.14, 0.12), ring(0.13, 0.215, 0.185), ring(0.03, 0.235, 0.2, -0.02, 0.055), ring(0.12, 0.15, 0.13)], (r, i) => (r === 2 ? DEEP : shade(CLOAK, -0.12 - r * 0.08 + (speck(2, r, i) - 0.5) * 0.3)), { bone: hem });

// Hood open to the front, ending in a point that flops back.
const HC = v(0, 0.635, 0.0), hood = [[50, 1.0, 0.03], [54, 1.18, 0.035], [82, 1.24, 0], [112, 1.22, 0], [142, 1.12, -0.02]].map(([deg, k, fore]) => Array.from({ length: 11 }, (_, i) => {
  const a = -(i / 11) * 6.283, t = deg * DEG, s = Math.sin(t) * k;
  return v(Math.sin(a) * s * 0.195, HC.y + Math.cos(a) * s * 0.205, HC.z + Math.cos(t) * k * 0.19 + fore);
}));
K.skinRows([...hood, [v(0, HC.y + 0.1, HC.z - 0.33)]], (r, i) => (r === 0 ? DEEP : shade(CLOAK, (speck(3, r, i) - 0.5) * 0.34 - (r === 1 ? -0.06 : 0.02))), { bone: head });
const FACE = [0.158, 0.165, 0.13], AT = [0, 0.632, 0.045], face = front(AT, FACE);
K.lit(0.3, () => K.ball(FACE, tone(LILAC, 4, 0.1), { bone: head, at: AT, sides: 10, rows: 6 }));
eye(K, 'eyeL', head, face(0.066, 0.008, -0.008), [0.34, 0.02, 1], 0.05, { color: '#2a1f52' }); eye(K, 'eyeR', head, face(-0.066, 0.008, -0.008), [-0.34, 0.02, 1], 0.05, { color: '#2a1f52' });
const smile = [-0.02, 0, 0.02].map((x) => face(x, -0.062 + x * x * 16, 0.002)); K.tube(smile, smile.map(() => 0.0055), '#5a4590', { sides: 4, bone: head });

for (const s of [1, -1]) {
  const arm = K.joint(s > 0 ? 'armL' : 'armR', [s * 0.15, 0.43, 0.03], body), wing = K.joint(s > 0 ? 'wingL' : 'wingR', [s * 0.08, 0.44, -0.12], body);
  K.tube([[s * 0.14, 0.44, 0.03], [s * 0.225, 0.35, 0.07], [s * 0.25, 0.265, 0.1]], [0.045, 0.058, 0.05], tone(CLOAK, 5, 0.2), { bone: arm, sides: 6 });
  K.ball([0.026, 0.03, 0.026], LILAC, { bone: arm, at: [s * 0.252, 0.248, 0.105], sides: 5, rows: 3 });
  // Four feathers in a fan.
  for (let i = 0; i < 4; i++) {
    const a = 0.75 - i * 0.42, l = 0.4 - i * 0.045, dx = Math.cos(a) * s, dy = Math.sin(a), w = 0.045, base = v(s * 0.08, 0.44, -0.12), p = (k, o) => v(base.x + dx * l * k - dy * s * o * s, base.y + dy * l * k + Math.cos(a) * o, base.z - k * 0.12 - 0.01 * i);
    const quad = [p(0, 0), p(0.6, -w), p(1, 0), p(0.6, w)]; K.facet(s > 0 ? quad : quad.reverse(), shade(DEEP, 0.05 + 0.1 * (i % 2)), wing);
  }
}

export const gloomwisp = creature(K, (j, m) => {
  const f = feel(m, 1, 4.1), t = f.t;
  j.root.position.set(Math.sin(t * 0.9) * 0.04, Math.sin(t * 1.7) * 0.06 - f.back * 0.05, f.fore * 0.06);
  j.root.scale.set(1 + f.hurt * 0.12 + f.fore * 0.14, 1 - f.hurt * 0.2 - f.back * 0.08, 1 + f.hurt * 0.12 + f.fore * 0.14);
  j.root.rotation.set((f.run * 16) * DEG, 0, (-m.turning * 18 + Math.sin(t * 1.1) * 3) * DEG);
  // The hem trails behind like a flag.
  j.hem.rotation.set((f.run * 13 + Math.sin(t * 3.1) * 5 - f.back * 8) * DEG, 0, Math.sin(t * 2.2) * 6 * DEG);
  j.hem.scale.set(1 + f.fore * 0.26 + Math.sin(t * 2.6) * 0.03, 1 + f.fore * 0.1, 1 + f.fore * 0.26 + Math.sin(t * 2.6) * 0.03);
  j.head.rotation.set((f.breath * 3 + f.back * 14 - f.run * 10) * DEG, f.glance * 34 * f.calm * DEG, Math.sin(t * 0.8) * 7 * DEG);
  const reach = f.fore * 95 - f.back * 25;
  j.armL.rotation.set(0, 0, (18 + Math.sin(t * 2) * 8 + reach) * DEG); j.armR.rotation.set(0, 0, (-18 - Math.sin(t * 2 + 0.6) * 8 - reach) * DEG);
  const flap = Math.sin(t * (5 + f.run * 6)) * (16 + f.run * 14);
  j.wingL.rotation.set(0, (28 + flap) * DEG, 0); j.wingR.rotation.set(0, -(28 + flap) * DEG, 0);
  j.eyeL.scale.y = j.eyeR.scale.y = f.lid;
});
