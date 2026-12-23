// One-off effects: hits, landings, reactions, the net. A fixed set of flying pieces is reused.

import { seeded } from '../scenery/kit.js';

const CAP = 420;
const PLAIN = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, pull: 0, drag: 0, from: 0.1, to: 0, life: 0.5, wait: 0, spin: 0, rx: 0, ry: 0, color: '#ffffff', fade: 1, floor: false, tall: 1 };

export function createBursts() {
  const parts = Array.from({ length: CAP }, () => ({ on: false, shape: 'ball', age: 0, ...PLAIN })), bolts = Array.from({ length: 24 }, () => ({ on: false, a: [0, 0, 0], b: [0, 0, 0], age: 0, seed: 0, wide: 1, color: '#fff' }));
  const rand = seeded(5150), R = rand.range;
  let next = 0, nextBolt = 0;
  const fly = (shape, set) => { const p = parts[next]; next = (next + 1) % CAP; Object.assign(p, PLAIN, set); p.shape = shape; p.on = true; p.age = -p.wait; };
  /** `n` pieces thrown outwards from a point, starting `open` metres from it. */
  const spray = (n, shape, [x, y, z], out, up, set, open = 0) => { for (let i = 0; i < n; i++) { const a = ((i + rand()) / n) * 6.283, s = out * R(0.5, 1.1), more = typeof set === 'function' ? set(i, a) : set; fly(shape, { x: x + Math.sin(a) * open, y, z: z + Math.cos(a) * open, vx: Math.sin(a) * s, vy: up * R(0.5, 1.2), vz: Math.cos(a) * s, rx: rand() * 6, ry: rand() * 6, ...more }); } };
  const bolt = (a, b, color, wide = 1, wait = 0) => { const q = bolts[nextBolt]; nextBolt = (nextBolt + 1) % bolts.length; for (let i = 0; i < 3; i++) { q.a[i] = a[i]; q.b[i] = b[i]; } q.on = true; q.age = -wait; q.seed = Math.floor(rand() * 9000); q.wide = wide; q.color = color; };
  const hoop = (p, to, color, life = 0.45, shape = 'hoop') => fly(shape, { x: p[0], y: 0.09, z: p[2], from: 0.15, to, color, life, fade: 0.95 });

  /** Reactions, each with an outline of its own. `s` makes a small one, for inside the sack. */
  const reactions = {
    shockChain(p, s, reach, chain) {
      for (const [a, b, wait = 0] of chain) { bolt(a, b, '#fffbe0', 1.5, wait); bolt(a, b, '#ffd21f', 1.1, wait); }
      if (!chain.length) for (let i = 0; i < 3; i++) { const a = rand() * 6.283; bolt([p[0], p[1] + 2.2 * s, p[2]], [p[0] + Math.sin(a) * s, 0.05, p[2] + Math.cos(a) * s], '#fff6a0'); }
      for (const [at, wait] of [[p, 0], ...chain.map((c) => [c[1], c[2] || 0])]) { fly('glow', { wait, x: at[0], y: at[1], z: at[2], from: 2.1 * s, to: 0.5, color: '#ffe96a', life: 0.22 }); spray(7, 'spark', at, 3.4 * s, 2.4 * s, { from: 0.42 * s, to: 0.08, life: 0.42, wait, color: '#fff3a0', spin: 9 }); }
    },
    // The middle stays open in every one, so the creature it happened to is not hidden.
    steam(p, s) {
      spray(14, 'puff', [p[0], 0.3 * s, p[2]], 3.4 * s, 2.3 * s, (i) => ({ from: 0.2 * s, to: R(0.34, 0.56) * s, life: R(0.6, 0.95), drag: 2.6, color: i % 3 ? '#ffffff' : '#d3e4f0', fade: 0.85 }), 0.65 * s);
      spray(5, 'puff', [p[0], 0.8 * s, p[2]], 0.5 * s, 3.2 * s, { from: 0.14 * s, to: 0.36 * s, life: 0.8, drag: 1.6, color: '#ffffff', fade: 0.7 }, 0.35 * s);
      fly('glow', { x: p[0], y: p[1], z: p[2], from: 1.8 * s, to: 0.4, color: '#ffffff', life: 0.16, fade: 0.6 });
    },
    explosion(p, s, reach) {
      fly('glow', { x: p[0], y: p[1], z: p[2], from: reach * 1.5 * s, to: reach * 0.7, color: '#ffc070', life: 0.24 });
      hoop(p, reach, '#fff0b0', 0.36); hoop(p, reach * 0.8, '#ff8a2a', 0.42);
      spray(16, 'flame', [p[0], 0.25 * s, p[2]], 5.2 * s, 2.6 * s, (i, a) => ({ from: R(0.7, 1.05) * s, to: 0.1, life: R(0.36, 0.56), drag: 3.4, rx: 1.1, ry: a, color: ['#fff0a0', '#ff9a2c', '#ff5a1c'][i % 3] }), 0.6 * s);
      spray(16, 'chunk', p, 5.4 * s, 6.8 * s, (i) => ({ from: R(0.13, 0.27) * s, to: 0.08 * s, life: R(0.7, 1.05), pull: 15, spin: 9, floor: true, color: ['#3c2b28', '#8a5a3c', '#ffb04a'][i % 3] }), 0.3 * s);
      spray(9, 'puff', [p[0], 0.4 * s, p[2]], 3.0 * s, 1.9 * s, () => ({ from: 0.25 * s, to: R(0.4, 0.6) * s, life: R(0.6, 0.9), wait: 0.14, drag: 2.4, color: '#7d6a62', fade: 0.55 }), 1.1 * s);
    },
    shatter(p, s) {
      fly('glow', { x: p[0], y: p[1], z: p[2], from: 2.0 * s, to: 0.4, color: '#c8f4ff', life: 0.2 });
      spray(12, 'crystal', p, 3.4 * s, 1.4 * s, (i, a) => ({ from: R(0.6, 0.95) * s, to: 0.2 * s, life: R(0.4, 0.55), drag: 2.5, rx: 1.15, ry: a, color: i % 2 ? '#f2fdff' : '#7fd4ff' }), 0.35 * s); // long shards pointing outwards
      spray(14, 'crystal', p, 4.8 * s, 5.4 * s, (i) => ({ from: R(0.26, 0.5) * s, to: 0.16 * s, life: R(0.6, 0.95), pull: 14, spin: 11, floor: true, color: i % 2 ? '#e8fbff' : '#8fdcff' }));
      hoop(p, 1.9 * s, '#e4faff', 0.4, 'jag');
    },
    toxicCloud(p, s) {
      spray(15, 'puff', [p[0], 0.16, p[2]], 3.4 * s, 0.3, (i) => ({ from: 0.2 * s, to: R(0.36, 0.6) * s, life: R(0.9, 1.3), drag: 2.0, color: i % 3 ? '#8ed44a' : '#c8f088', fade: 0.7, tall: 0.55 }), 0.7 * s);
      for (let i = 0; i < 3; i++) fly('hoop', { x: p[0], y: 0.09, z: p[2], from: 0.3, to: (1.1 + i * 0.4) * s, color: '#b6ec70', life: 0.7, wait: i * 0.09, fade: 0.7 });
    },
  };

  const small = {
    burning: ['flame', '#ff8a2a'], wet: ['drop', '#4db4ff'], charged: ['spark', '#ffe14a'], frozen: ['crystal', '#a8e8ff'], oiled: ['drop', '#2b231a'], sticky: ['ball', '#e3a526'], toxic: ['puff', '#9be04f'], glowing: ['star', '#ffe98a'], lure: ['ball', '#ff8ad8'], fear: ['spark', '#8a66ff'],
  };
  return {
    fly, spray, bolt, hoop,
    react(id, pos, { scale = 1, reach = 2, chain = [] } = {}) { (reactions[id] || reactions.steam)(pos, scale, reach, chain); },
    status(id, p) { const s = small[id]; if (s) spray(5, s[0], p, 1.6, 1.8, { from: 0.17, to: 0.03, life: 0.36, pull: 5, color: s[1] }); },
    hit(p, color, hard) { spray(3 + Math.min(4, Math.round(hard / 4)), 'chunk', p, 2.6, 2.6, { from: 0.085, to: 0.02, life: 0.36, pull: 9, spin: 8, color }); fly('star', { x: p[0], y: p[1], z: p[2], from: 0.12, to: 0.3 + Math.min(0.3, hard * 0.018), life: 0.13, color: '#ffffff', rx: 0, ry: rand() * 3 }); },
    /** A reaction about to go off: a ring closes in on the target and light gathers. `k` runs from 0 to 1. */
    fuse(D, p, k, r, color, power) {
      const wide = r + (1 - k) * (1 - k) * 1.9;
      D.draw('hoop', p[0], 0.08, p[2], wide, color, null, 0.35 + 0.65 * k);
      D.draw('hoop', p[0], p[1], p[2], r + (1 - k) * 1.1, '#ffffff', [k * 2, k * 3, 0], 0.25 + 0.5 * k);
      for (let i = 0; i < 10; i++) { const a = i * 2.399963, f = (k * 1.6 + i * 0.1) % 1, d = r + (1 - f) * 1.7, y = p[1] + Math.sin(i * 1.7) * 0.8 * (1 - f); D.line([p[0] + Math.sin(a) * d, y, p[2] + Math.cos(a) * d], [p[0] + Math.sin(a) * (d + 0.3), y, p[2] + Math.cos(a) * (d + 0.3)], 0.022 + 0.02 * f, color); }
      D.glow(p[0], p[1], p[2], r * (0.8 + 1.2 * k), color, (0.2 + 0.7 * k * k) * Math.min(1.2, 0.5 + power * 0.6));
    },
    dust(p, n, s, color = '#d8c9a8') { spray(n, 'puff', [p[0], 0.08, p[2]], 1.8 * s, 0.5 * s, { from: 0.1 * s, to: 0.3 * s, life: 0.42, drag: 3, color, fade: 0.7, tall: 0.7 }); },
    defeat(p, s, color) { spray(9, 'puff', p, 1.9 * s, 1.3 * s, (i) => ({ from: 0.18 * s, to: 0.42 * s, life: R(0.4, 0.65), drag: 3, color: i % 2 ? '#ffffff' : '#d9d2dc', fade: 0.8 })); spray(6, 'chunk', p, 2.6 * s, 3.6 * s, { from: 0.1 * s, to: 0.02, life: 0.6, pull: 10, spin: 8, color }); },
    net(p, r, caught) { fly('net', { x: p[0], y: 0.9, z: p[2], vy: -4.5, from: r * 1.35, to: caught ? r * 0.85 : r * 1.2, life: caught ? 0.42 : 0.26, color: '#fff3d0', floor: true }); if (caught) { spray(8, 'star', p, 2.0, 2.8, { from: 0.13, to: 0.02, life: 0.55, pull: 5, spin: 4, color: '#ffe98a', wait: 0.1 }); hoop(p, r * 2, '#ffffff', 0.35); } else this.dust(p, 5, 0.8); },
    twinkle(p, color) { spray(7, 'star', [p[0], 0.4, p[2]], 1.1, 2.6, { from: 0.13, to: 0.02, life: 0.5, pull: 3, spin: 5, color }); hoop(p, 0.8, color, 0.3); },

    draw(D, dt) {
      for (const p of parts) {
        if (!p.on) continue;
        p.age += dt; if (p.age >= p.life) { p.on = false; continue; }
        if (p.age < 0) continue;
        const slow = Math.max(0, 1 - p.drag * dt); p.vx *= slow; p.vz *= slow; p.vy = p.vy * slow - p.pull * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor && p.y < 0.04) { p.y = 0.04; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
        const k = p.age / p.life, e = 1 - (1 - k) * (1 - k), size = p.from + (p.to - p.from) * e;
        if (p.shape === 'glow') { D.glow(p.x, p.y, p.z, size, p.color, (1 - k) * p.fade); continue; }
        T[0] = p.rx + p.spin * p.age; T[1] = p.ry; T[2] = p.spin * p.age * 0.7;
        if (p.shape === 'hoop' || p.shape === 'jag' || p.shape === 'net') T[0] = T[2] = 0;
        Z[0] = Z[2] = size; Z[1] = size * p.tall;
        D.draw(p.shape, p.x, p.y, p.z, Z, p.color, T, p.fade * (k > 0.45 ? (1 - k) / 0.55 : 1));
      }
      for (const q of bolts) {
        if (!q.on) continue;
        q.age += dt; if (q.age > 0.5) { q.on = false; continue; } if (q.age < 0) continue;
        // The bolt takes a new crooked path several times while it lasts.
        const beat = q.seed + Math.floor(q.age / 0.06) * 31, wide = 0.075 * q.wide * (1 - q.age / 0.55), n = 7, jag = (i, c) => (i === 0 || i === n ? 0 : (hash(beat, i, c) - 0.5) * 0.7);
        let prev = q.a;
        for (let i = 1; i <= n; i++) {
          const k = i / n, at = [q.a[0] + (q.b[0] - q.a[0]) * k + jag(i, 1), q.a[1] + (q.b[1] - q.a[1]) * k + jag(i, 2) + Math.sin(k * 3.14) * 0.35, q.a[2] + (q.b[2] - q.a[2]) * k + jag(i, 3)];
          D.line(prev, at, wide, q.color);
          if (i % 3 === 1 && i < n) D.line(at, [at[0] + jag(i, 4) * 1.4, at[1] + jag(i, 5) * 1.4, at[2] + jag(i, 6) * 1.4], wide * 0.6, q.color); // a side branch
          prev = at;
        }
      }
    },
  };
}
const T = [0, 0, 0], Z = [1, 1, 1];
const hash = (a, b, c) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
