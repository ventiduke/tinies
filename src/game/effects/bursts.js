// One-off effects: hits, landings, reactions, the net. A fixed set of flying pieces is reused.

import { seeded } from '../scenery/kit.js';
import { KINDS } from './sprites.js';

const CAP = 640;
const PLAIN = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, pull: 0, drag: 0, from: 0.1, to: 0, life: 0.5, wait: 0, spin: 0, rx: 0, ry: 0, color: '#ffffff', fade: 1, floor: false, tall: 1, seed: 0, tail: 0.05, cool: 0 };

export function createBursts() {
  const parts = Array.from({ length: CAP }, () => ({ on: false, shape: 'smoke', age: 0, ...PLAIN }));
  const bolts = Array.from({ length: 24 }, () => ({ on: false, a: [0, 0, 0], b: [0, 0, 0], age: 0, seed: 0, wide: 1, color: '#fff' }));
  const marks = Array.from({ length: 40 }, () => ({ on: false, kind: 'ring', x: 0, z: 0, from: 0, to: 1, color: '#fff', life: 1, age: 0, strength: 1, seed: 0 }));
  const lights = Array.from({ length: 6 }, () => ({ at: [0, 0, 0], color: '#fff', power: 0, life: 1, age: 9 }));
  const rand = seeded(5150), R = rand.range;
  const eye = { x: 0, z: 0 };
  let next = 0, nextBolt = 0, nextMark = 0, nextLight = 0;
  const fly = (shape, set) => { const p = parts[next]; next = (next + 1) % CAP; Object.assign(p, PLAIN, set); p.shape = shape; p.on = true; p.age = -p.wait; p.seed = rand() * 50; };
  /** `n` pieces thrown outwards from a point, starting `open` metres from it. */
  const spray = (n, shape, [x, y, z], out, up, set, open = 0) => { for (let i = 0; i < n; i++) { const a = ((i + rand()) / n) * 6.283, s = out * R(0.5, 1.1), more = typeof set === 'function' ? set(i, a) : set; fly(shape, { x: x + Math.sin(a) * open, y, z: z + Math.cos(a) * open, vx: Math.sin(a) * s, vy: up * R(0.5, 1.2), vz: Math.cos(a) * s, rx: rand() * 6, ry: rand() * 6, ...more }); } };
  const bolt = (a, b, color, wide = 1, wait = 0) => { const q = bolts[nextBolt]; nextBolt = (nextBolt + 1) % bolts.length; for (let i = 0; i < 3; i++) { q.a[i] = a[i]; q.b[i] = b[i]; } q.on = true; q.age = -wait; q.seed = Math.floor(rand() * 9000); q.wide = wide; q.color = color; };
  const mark = (kind, p, set) => { const m = marks[nextMark]; nextMark = (nextMark + 1) % marks.length; Object.assign(m, { on: true, kind, x: p[0], z: p[2], from: 1, to: 1, color: '#ffffff', life: 1, strength: 1, seed: rand() * 90 }, set); m.age = -(set.wait || 0); };
  const hoop = (p, to, color, life = 0.45) => mark('ring', p, { from: 0.15, to, color, life, strength: 0.95 });
  const flare = (p, color, power, life) => { const l = lights[nextLight]; nextLight = (nextLight + 1) % lights.length; for (let i = 0; i < 3; i++) l.at[i] = p[i]; Object.assign(l, { color, power, life, age: 0 }); };
  const flash = (p, size, color, life = 0.14, wait = 0) => fly('flash', { wait, x: p[0], y: p[1], z: p[2], from: size * 0.55, to: size, life, color });
  /** Sparks: streaks that fall, bounce and die. */
  const sparks = (n, p, out, up, color, set = {}) => spray(n, 'spark', p, out, up, () => ({ from: R(0.018, 0.032), to: 0.008, life: R(0.35, 0.8), pull: 11, drag: 0.8, floor: true, color, tail: 0.045, ...set }));

  /** Reactions, each with an outline of its own. `s` makes a small one, for inside the sack. */
  const reactions = {
    shockChain(p, s, reach, chain) {
      for (const [a, b, wait = 0] of chain) bolt(a, b, '#ffd84a', 1.5, wait);
      if (!chain.length) for (let i = 0; i < 3; i++) { const a = rand() * 6.283; bolt([p[0], p[1] + 2.2 * s, p[2]], [p[0] + Math.sin(a) * s, 0.05, p[2] + Math.cos(a) * s], '#ffd84a'); }
      for (const [at, wait] of [[p, 0], ...chain.map((c) => [c[1], c[2] || 0])]) {
        flash(at, 1.15 * s, '#ffe58a', 0.16, wait); sparks(14, at, 3.6 * s, 3.2 * s, '#ffdf70', { wait });
        for (let i = 0; i < 3; i++) { const a = rand() * 6.283, l = R(0.7, 1.3) * s; bolt([at[0], at[1], at[2]], [at[0] + Math.sin(a) * l, 0.04, at[2] + Math.cos(a) * l], '#ffd84a', 0.6, wait); }
        mark('scorch', at, { from: 0.55 * s, to: 0.6 * s, life: 2.2, strength: 0.7, wait });
      }
      // The charge runs out through the ground, and thin arcs keep crawling for a moment after the strike.
      mark('charged', p, { from: reach * 0.7, to: reach, life: 0.75, color: '#ffd84a', strength: 1 }); hoop(p, reach * 1.05, '#fff2b8', 0.24);
      for (let i = 0; i < 7; i++) { const a = rand() * 6.283, b = a + R(-0.6, 0.6), r = reach * R(0.25, 0.6); bolt([p[0] + Math.sin(a) * r, R(0.05, 0.5), p[2] + Math.cos(a) * r], [p[0] + Math.sin(b) * reach, 0.05, p[2] + Math.cos(b) * reach], '#ffd84a', 0.55, 0.06 + i * 0.05); }
      spray(7, 'smoke', [p[0], 0.2, p[2]], 1.1 * s, 1.6 * s, () => ({ from: 0.12 * s, to: R(0.4, 0.65) * s, life: R(0.8, 1.3), wait: R(0.1, 0.3), drag: 2, color: '#b8b2a6', fade: 0.4 }), 0.3 * s);
      flare(p, '#ffe9a0', 60 * s, 0.45);
    },
    // The middle stays open in every one, so the creature it happened to is not hidden.
    steam(p, s) {
      spray(18, 'smoke', [p[0], 0.35 * s, p[2]], 3.2 * s, 1.5 * s, () => ({ from: 0.3 * s, to: R(0.75, 1.15) * s, life: R(0.8, 1.35), drag: 2.4, spin: R(-0.5, 0.5), color: '#ffffff', fade: 0.62 }), 0.85 * s);
      spray(9, 'smoke', [p[0], 0.7 * s, p[2]], 0.7 * s, 3.4 * s, () => ({ from: 0.2 * s, to: R(0.55, 0.9) * s, life: R(0.9, 1.4), drag: 1.5, spin: R(-0.6, 0.6), color: '#ffffff', fade: 0.55 }), 0.4 * s);
      spray(16, 'jet', [p[0], 0.4 * s, p[2]], 3.8 * s, 3.6 * s, () => ({ from: R(0.018, 0.035), to: 0.01, life: R(0.35, 0.6), pull: 12, color: '#cfe8fa', tail: 0.04 }), 0.4 * s);
      for (let i = 0; i < 12; i++) fly('smoke', { x: p[0] + R(-0.25, 0.25) * s, y: 0.3 * s, z: p[2] + R(-0.25, 0.25) * s, vx: R(-0.7, 0.7) * s, vy: R(5, 9.5) * s, vz: R(-0.7, 0.7) * s, from: 0.16 * s, to: R(0.6, 1.05) * s, life: R(0.7, 1.25), wait: i * 0.02, drag: 2.6, spin: R(-0.9, 0.9), color: '#ffffff', fade: 0.8 });
      spray(22, 'drop', [p[0], 0.4 * s, p[2]], 4.4 * s, 5 * s, () => ({ from: R(0.03, 0.06), to: 0.02, life: R(0.5, 0.8), pull: 13, color: '#a8dcff' }), 0.3 * s);
      mark('wet', p, { from: 1.1 * s, to: 1.5 * s, life: 2.4, color: '#3aa0ff', strength: 0.8 });
      flash([p[0], 0.7 * s, p[2]], 1.0 * s, '#ffffff', 0.12); hoop(p, 2.4 * s, '#ffffff', 0.32); flare(p, '#e8f4ff', 26 * s, 0.35);
    },
    explosion(p, s, reach) {
      flash([p[0], p[1] + 0.2, p[2]], reach * 1.05 * s, '#ffd08a', 0.15); flare(p, '#ff9a48', 60 * s, 0.6);
      hoop(p, reach * 1.08, '#ffe2b0', 0.3);
      // A low ring that spreads, and a column above it, so the middle clears first.
      spray(24, 'blast', [p[0], 0.35 * s, p[2]], 4.8 * s, 1.3 * s, () => ({ from: R(0.3, 0.45) * s, to: R(0.85, 1.2) * s, life: R(0.6, 1.0), drag: 4.6, spin: R(-0.8, 0.8), fade: 0.95 }), 0.7 * s);
      spray(12, 'blast', [p[0], 1.05 * s, p[2]], 1.5 * s, 4.4 * s, () => ({ from: R(0.3, 0.4) * s, to: R(0.8, 1.1) * s, life: R(0.7, 1.15), drag: 3, spin: R(-0.8, 0.8), fade: 0.95 }), 0.4 * s);
      spray(12, 'smoke', [p[0], 1.3 * s, p[2]], 1.6 * s, 2.6 * s, () => ({ from: 0.4 * s, to: R(0.9, 1.3) * s, life: R(1.6, 2.5), wait: R(0.2, 0.4), drag: 2.2, spin: R(-0.4, 0.4), color: '#6a5f59', fade: 0.4 }), 0.6 * s);
      sparks(34, [p[0], 0.4 * s, p[2]], 8 * s, 6.5 * s, '#ffa63a', { drag: 1.6 });
      spray(18, 'chunk', p, 5.2 * s, 6.8 * s, (i) => ({ from: R(0.05, 0.13) * s, to: 0.04 * s, life: R(0.8, 1.3), pull: 15, spin: 9, floor: true, cool: i % 2 ? 1.6 : 6, color: '#5a4a40' }), 0.3 * s);
      spray(22, 'smoke', [p[0], 0.12, p[2]], 9 * s, 0.25, () => ({ from: 0.2 * s, to: R(0.6, 0.95) * s, life: R(0.55, 0.95), drag: 3.6, spin: R(-0.6, 0.6), color: '#cdb797', fade: 0.6, tall: 0.6 }), 0.9 * s);
      spray(20, 'ember', [p[0], 0.8 * s, p[2]], 2.6 * s, 4.8 * s, () => ({ from: R(0.03, 0.07) * s, to: 0.01, life: R(1.0, 2.0), drag: 1.5, pull: -0.4, color: '#ff9a3a' }), 0.4 * s);
      mark('scorch', p, { from: reach * 0.8 * s, to: reach * 0.85 * s, life: 7 });
    },
    shatter(p, s) {
      flash(p, 1.2 * s, '#dff6ff', 0.13); flare(p, '#bfeaff', 18 * s, 0.25);
      spray(14, 'crystal', p, 3.2 * s, 1.2 * s, (i, a) => ({ from: R(0.8, 1.25) * s, to: 0.5 * s, life: R(0.5, 0.75), drag: 3.2, rx: 1.15, ry: a, color: '#c4ecff' }), 0.3 * s); // long shards pointing outwards
      spray(26, 'crystal', p, 4.8 * s, 5.4 * s, () => ({ from: R(0.18, 0.5) * s, to: 0.14 * s, life: R(0.7, 1.15), pull: 14, spin: 11, floor: true, color: '#d4f2ff' }));
      sparks(20, p, 5.5 * s, 4 * s, '#dff6ff', { from: 0.014, tail: 0.03, life: 0.45 });
      spray(10, 'smoke', [p[0], 0.15, p[2]], 2.6 * s, 0.3, () => ({ from: 0.2 * s, to: R(0.5, 0.75) * s, life: R(0.7, 1.1), drag: 2.6, color: '#e2f5ff', fade: 0.32 }), 0.9 * s);
      mark('rime', p, { from: 0.6 * s, to: 2.3 * s, life: 5 }); for (let i = 0; i < 9; i++) { const a = i * 0.698 + rand() * 0.4, r = R(0.7, 1.7) * s; fly('crystal', { x: p[0] + Math.sin(a) * r, y: -0.05, z: p[2] + Math.cos(a) * r, from: 0.05, to: R(0.45, 0.85) * s, life: R(1.0, 1.6), wait: r * 0.06, rx: 0.35, ry: a, color: '#c4ecff' }); } hoop(p, 2.1 * s, '#e4faff', 0.28);
    },
    toxicCloud(p, s) {
      spray(20, 'smoke', [p[0], 0.25, p[2]], 3.3 * s, 0.35, () => ({ from: 0.3 * s, to: R(0.8, 1.2) * s, life: R(1.2, 1.9), drag: 2.0, spin: R(-0.4, 0.4), color: '#a9bd36', fade: 0.7, tall: 0.75 }), 0.7 * s);
      spray(9, 'bubble', [p[0], 0.2, p[2]], 1.7 * s, 1.7 * s, () => ({ from: 0.03, to: R(0.07, 0.15) * s, life: R(0.6, 1.1), drag: 1.6, color: '#c2d63c' }), 0.6 * s);
      hoop(p, 2.2 * s, '#c4ee7a', 0.5);
    },
  };

  /** A status taking hold: a few pieces of it fly off. */
  const taken = {
    burning: (p) => { sparks(9, p, 1.8, 2.8, '#ffa040', { pull: 4 }); },
    wet: (p) => spray(12, 'jet', p, 1.9, 2.4, () => ({ from: R(0.016, 0.034), to: 0.01, life: R(0.3, 0.5), pull: 10, color: '#8fd0ff', tail: 0.05 })),
    charged: (p) => { flash(p, 0.45, '#ffe58a', 0.1); sparks(8, p, 2.4, 2, '#ffe27a'); },
    frozen: (p) => { spray(8, 'crystal', p, 1.8, 2, () => ({ from: R(0.08, 0.17), to: 0.05, life: 0.5, pull: 8, spin: 8, color: '#d4f2ff' })); spray(4, 'smoke', p, 0.8, 0.3, { from: 0.12, to: 0.34, life: 0.6, drag: 2, color: '#e2f5ff', fade: 0.4 }); },
    oiled: (p) => spray(8, 'drip', p, 1.5, 2, () => ({ from: R(0.03, 0.07), to: 0.02, life: 0.45, pull: 10, color: '#17120e' })),
    sticky: (p) => spray(8, 'blob', p, 1.4, 1.9, () => ({ from: R(0.03, 0.07), to: 0.02, life: 0.45, pull: 9, color: '#eba62a' })),
    toxic: (p) => { spray(6, 'bubble', p, 0.9, 1.4, () => ({ from: 0.03, to: R(0.05, 0.1), life: 0.6, drag: 1, color: '#c2d63c' })); spray(3, 'smoke', p, 0.6, 0.6, { from: 0.1, to: 0.32, life: 0.6, drag: 2, color: '#a9bd36', fade: 0.45 }); },
    glowing: (p) => spray(8, 'ember', p, 1.1, 1.4, { from: 0.07, to: 0.02, life: 0.7, drag: 1.5, color: '#ffe08a' }),
    lure: (p) => spray(8, 'ember', p, 0.9, 1.2, { from: 0.07, to: 0.02, life: 0.7, drag: 1.5, color: '#ff8ad8' }),
    fear: (p) => spray(7, 'wisp', p, 1.8, 0.8, { from: 0.16, to: 0.42, life: 0.6, drag: 2, color: '#6a46c8', fade: 0.9 }),
  };
  return {
    fly, spray, bolt, hoop,
    /** Further away it is drawn a little larger, so it reads as well at the end of a throw as close by. */
    react(id, pos, { scale = 1, reach = 2, chain = [] } = {}) { const far = Math.hypot(pos[0] - eye.x, pos[2] - eye.z); (reactions[id] || reactions.steam)(pos, scale * (1 + 0.35 * Math.max(0, Math.min(1, (far - 7) / 9))), reach, chain); },
    status(id, p) { taken[id]?.(p); },
    hit(p, color, hard) {
      const n = 5 + Math.min(9, Math.round(hard / 2)); flash(p, 0.3 + Math.min(0.5, hard * 0.028), '#fff2d8', 0.1);
      sparks(n, p, 3.6, 2.4, '#ffe9c0', { life: 0.26, from: 0.016, tail: 0.035 }); spray(Math.ceil(n / 2), 'chunk', p, 2.6, 2.6, () => ({ from: R(0.025, 0.055), to: 0.015, life: 0.45, pull: 11, spin: 10, color }));
      fly('smoke', { x: p[0], y: p[1], z: p[2], from: 0.1, to: 0.32, life: 0.32, color: '#efe6d8', fade: 0.35 });
    },
    /** A reaction about to go off: rings close in on the target and streaks run into it. `k` runs from 0 to 1. */
    fuse(D, floor, p, k, r, color, power) {
      floor.mark('ring', p[0], p[2], r + (1 - k) * (1 - k) * 1.9, color, { strength: 0.35 + 0.65 * k });
      floor.mark('ring', p[0], p[2], r + (1 - k) * 1.0, '#ffffff', { strength: 0.2 + 0.4 * k });
      for (let i = 0; i < 16; i++) { const a = i * 2.399963, f = (k * 1.7 + i * 0.0625) % 1, d = r + (1 - f) * 1.7, y = p[1] + Math.sin(i * 1.7) * 0.8 * (1 - f), l = 0.16 + 0.34 * f; D.streak('spark', [p[0] + Math.sin(a) * (d + l), y + 0.05, p[2] + Math.cos(a) * (d + l)], [p[0] + Math.sin(a) * d, y, p[2] + Math.cos(a) * d], 0.02 + 0.014 * f, color, 0.35 + 0.65 * f); }
      D.glow(p[0], p[1], p[2], r * (0.8 + 1.2 * k), color, (0.12 + 0.5 * k * k) * Math.min(1.2, 0.5 + power * 0.6)); D.shine(p[0], p[1] + 0.4, p[2], color, 9 * k * k);
    },
    dust(p, n, s, color = '#d8c4a0') { spray(n, 'smoke', [p[0], 0.1, p[2]], 1.9 * s, 0.45 * s, () => ({ from: 0.12 * s, to: R(0.3, 0.52) * s, life: R(0.45, 0.8), drag: 3.2, spin: R(-0.7, 0.7), color, fade: 0.5, tall: 0.75 })); if (n > 5) spray(Math.round(n * 0.6), 'chunk', [p[0], 0.08, p[2]], 2.1 * s, 2.2 * s, () => ({ from: R(0.015, 0.035), to: 0.012, life: 0.5, pull: 12, spin: 9, floor: true, color: '#7d6a52' })); },
    defeat(p, s, color) { flash(p, 0.7 * s, '#ffffff', 0.12); spray(12, 'smoke', p, 1.9 * s, 1.1 * s, () => ({ from: 0.2 * s, to: R(0.5, 0.75) * s, life: R(0.6, 1), drag: 3, spin: R(-0.6, 0.6), color: '#efe9ee', fade: 0.6 })); spray(12, 'ember', p, 1.5 * s, 2.4 * s, () => ({ from: R(0.05, 0.09), to: 0.015, life: R(0.6, 1.1), drag: 1.2, color })); },
    net(p, r, caught) { fly('net', { x: p[0], y: 0.9, z: p[2], vy: -4.5, from: r * 1.35, to: caught ? r * 0.85 : r * 1.2, life: caught ? 0.42 : 0.26, color: '#e9d9b4', floor: true }); if (caught) { spray(14, 'ember', p, 1.7, 2.6, () => ({ from: R(0.05, 0.09), to: 0.02, life: R(0.5, 0.8), pull: 3, color: '#ffe08a', wait: 0.1 })); hoop(p, r * 2, '#ffffff', 0.35); } else this.dust(p, 5, 0.8); },
    twinkle(p, color) { spray(10, 'ember', [p[0], 0.4, p[2]], 0.9, 2.2, () => ({ from: R(0.05, 0.08), to: 0.015, life: R(0.45, 0.8), drag: 1, color })); hoop(p, 0.8, color, 0.3); },
    /** A blow far stronger than usual. */
    strong(p) { flash(p, 1.2, '#ffe9a0', 0.16); hoop(p, 1.5, '#ffe98a', 0.3); sparks(20, p, 5, 3.6, '#ffe08a'); flare(p, '#ffe9a0', 20, 0.25); },

    draw(D, floor, dt) {
      eye.x = D.eye.x; eye.z = D.eye.z;
      for (const p of parts) {
        if (!p.on) continue;
        p.age += dt; if (p.age >= p.life) { p.on = false; continue; }
        if (p.age < 0) continue;
        const slow = Math.max(0, 1 - p.drag * dt); p.vx *= slow; p.vz *= slow; p.vy = p.vy * slow - p.pull * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor && p.y < 0.03) { p.y = 0.03; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
        const k = p.age / p.life, e = 1 - (1 - k) * (1 - k), size = p.from + (p.to - p.from) * e, fade = p.fade * (k > 0.45 ? (1 - k) / 0.55 : 1), kind = KINDS[p.shape];
        if (kind == null) {
          T[0] = p.rx + p.spin * p.age; T[1] = p.ry; T[2] = p.spin * p.age * 0.7; if (p.shape === 'net') T[0] = T[2] = 0;
          if (p.shape === 'crystal') { Z[0] = Z[2] = size * 0.8; Z[1] = size; } else { Z[0] = Z[2] = size; Z[1] = size * p.tall; }
          D.draw(p.shape, p.x, p.y, p.z, Z, p.color, T, p.shape === 'chunk' ? (p.cool ? Math.min(1, 0.05 + p.age * p.cool) : 1) : p.shape === 'crystal' ? fade : 1);
        } else if (kind >= KINDS.spark) { A[0] = p.x - p.vx * p.tail; A[1] = Math.max(0.01, p.y - p.vy * p.tail); A[2] = p.z - p.vz * p.tail; B[0] = p.x; B[1] = p.y; B[2] = p.z; D.streak(p.shape, A, B, size, p.color, fade); }
        else { O.fade = p.shape === 'flash' ? 1 - k * k : fade * Math.min(1, p.age * 18); O.age = k; O.seed = p.seed; O.turn = p.shape === 'flash' ? p.seed : p.rx * 0.2 + p.spin * p.age; O.pull = p.shape === 'flash' ? 0.5 : 0; D.sprite(p.shape, p.x, p.y, p.z, size, size * p.tall, p.color, O); }
      }
      for (const m of marks) {
        if (!m.on) continue;
        m.age += dt; if (m.age >= m.life) { m.on = false; continue; } if (m.age < 0) continue;
        const k = m.age / m.life, e = 1 - (1 - k) ** 3, from = m.kind === 'ring' ? 0 : 0.6; W.age = k; W.seed = m.seed; W.strength = m.strength * (k > from ? (1 - k) / (1 - from) : 1);
        floor.mark(m.kind, m.x, m.z, m.from + (m.to - m.from) * e, m.color, W);
      }
      for (const l of lights) if (l.age < l.life) { D.shine(l.at[0], l.at[1] + 0.6, l.at[2], l.color, l.power * (1 - l.age / l.life) ** 2); l.age += dt; }
      for (const q of bolts) {
        if (!q.on) continue;
        q.age += dt; if (q.age > 0.42) { q.on = false; continue; } if (q.age < 0) continue;
        // It strikes several times along a new path each time, dimmer after every stroke.
        const stroke = Math.floor(q.age / 0.07), since = q.age - stroke * 0.07, power = (1 - q.age / 0.46) * (1 - since * 5);
        path(D, q.a, q.b, q.seed + stroke * 31, 0.085 * q.wide, q.color, power, 5, true);
        if (stroke % 2 === 0) D.shine((q.a[0] + q.b[0]) / 2, 1, (q.a[2] + q.b[2]) / 2, '#ffe9a0', 20 * power * q.wide);
      }
    },
  };
}
const T = [0, 0, 0], Z = [1, 1, 1], A = [0, 0, 0], B = [0, 0, 0], O = { fade: 1, age: 0, seed: 0, turn: 0, pull: 0 }, W = { age: 0, strength: 1, seed: 0 };
const hash = (a, b, c) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };

const pathX = new Float32Array(33), pathY = new Float32Array(33), pathZ = new Float32Array(33);
/** A crooked path from `a` to `b`: halve every piece `deep` times, moving the middle a little less each time. */
export function path(D, a, b, seed, width, color, power, deep, forks = false) {
  const n = 1 << deep, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  pathX[0] = a[0]; pathY[0] = a[1]; pathZ[0] = a[2]; pathX[n] = b[0]; pathY[n] = b[1]; pathZ[n] = b[2];
  for (let step = n, off = l * 0.22; step > 1; step /= 2, off *= 0.54) for (let i = step / 2; i < n; i += step) {
    const p = i - step / 2, q = i + step / 2; pathX[i] = (pathX[p] + pathX[q]) / 2 + (hash(seed, i, 1) - 0.5) * off; pathY[i] = Math.max(0.03, (pathY[p] + pathY[q]) / 2 + (hash(seed, i, 2) - 0.35) * off); pathZ[i] = (pathZ[p] + pathZ[q]) / 2 + (hash(seed, i, 3) - 0.5) * off;
  }
  for (let i = 0; i < n; i++) { A[0] = pathX[i]; A[1] = pathY[i]; A[2] = pathZ[i]; B[0] = pathX[i + 1]; B[1] = pathY[i + 1]; B[2] = pathZ[i + 1]; D.streak('bolt', A, B, width * (1 - 0.35 * (i / n)), color, power); }
  if (forks) for (let f = 0; f < 3; f++) { // branches that lead nowhere
    let i = Math.floor((0.15 + 0.6 * hash(seed, f, 4)) * n), x = pathX[i], y = pathY[i], z = pathZ[i]; const s = l * 0.055, dx = (hash(seed, f, 5) - 0.5) * 2, dz = (hash(seed, f, 6) - 0.5) * 2;
    for (let k = 0; k < 5; k++) { A[0] = x; A[1] = y; A[2] = z; x += (dx + (hash(seed, f, 7 + k) - 0.5) * 1.6) * s; y = Math.max(0.03, y - (hash(seed, f, 17 + k) - 0.2) * s); z += (dz + (hash(seed, f, 27 + k) - 0.5) * 1.6) * s; B[0] = x; B[1] = y; B[2] = z; D.streak('bolt', A, B, width * 0.5 * (1 - k * 0.16), color, power * (1 - k * 0.17)); }
  }
}
