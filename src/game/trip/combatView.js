// What combat mode looks like (core/trip/combat/): the light of the blows, the guard, the ring of the training ground.
// How the staff itself moves is in game/modes/staff.js. It reads the state and never changes it.

import { high } from '../heights.js';
import { HEAD, TIP } from '../modes/staff.js';
import { along, share } from '../modes/turnPose.js';

const TAU = Math.PI * 2, clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k);
const GUARD = '#a8ecff', GOLD = '#ffe08a';

export function createCombatView(db, { D, floor, bursts, jolt, shows, rand }) {
  let now = 0; const arcs = [], R = (a, b) => a + rand() * (b - a); let flash = 9;
  const at = (p, up) => [p[0], p[1] + up, p[2]], color = (id) => db.modes.item[id]?.color || '#ffffff';
  /** A bright band that sweeps round the player: from which angle to which, how high, how wide. */
  const arc = (more) => arcs.push({ t: 0, life: 0.2, from: -1.2, to: 1.2, r: 2.4, up: 0.85, dip: 0, wide: 0.2, wait: 0, color: '#ffffff', ...more });
  const sparks = (p, n, c, fast = 4) => bursts.spray(n, 'spark', p, fast, fast * 0.7, () => ({ from: 0.035, to: 0.008, life: R(0.25, 0.5), pull: 9, floor: true, color: c }));

  /** What the light of each staff is made of. */
  const LIGHT = { oak: { tint: '#ffe6b0', second: '#e0a050' }, sickle: { tint: '#eaf8ff', second: '#8fc8e8' } };
  const cut = (id, e) => shows.play(id, e.pos, { yaw: e.yaw, size: e.range / 1.5, up: 1 - 0.7 * (e.range / 1.5), ...LIGHT[e.item] });
  const LAND = {
    left: (e) => cut('broadcut', e) || arc({ p: e.pos, yaw: e.yaw, from: 1.25, to: -1.25, r: e.range }), right: (e) => cut('backcut', e) || arc({ p: e.pos, yaw: e.yaw, r: e.range, up: 1, dip: 0.3 }),
    spin(e) { if (!shows.play('spinslash', e.pos, { size: e.range / 1.8, up: -0.1, ...LIGHT.oak })) for (const [r, up, wait] of [[1, 0.9, 0], [0.78, 0.6, 0.04]]) arc({ p: e.pos, yaw: e.yaw, from: -1, to: 5.6, r: e.range * r, up, life: 0.34, wide: 0.34, wait, color: '#ffd9a0' }); bursts.hoop(e.pos, e.range, '#ffd9a0', 0.35); bursts.dust(e.pos, 14, 1.4); jolt(e.hits ? 0.55 : 0.2); },
    slam(e) { if (!shows.play('groundslam', e.pos, { size: e.range / 2.6 })) bursts.dust(e.pos, 22, 1.8); bursts.hoop(e.pos, e.range, '#a8ffcc', 0.45); bursts.hoop(e.pos, e.range * 0.6, '#ffffff', 0.3); if (e.hits) shows.play('heal', e.pos, { size: 1, tint: '#9cf0b0' }); jolt(0.7); },
    lunge(e) { sparks(at(e.pos, 0.9), 9, color(e.item), 5); jolt(0.35); },
    cuts(e) { const s = (cuts = -cuts), up = R(0.6, 1.2); if (!cut('quickcut', e)) arc({ p: e.pos, yaw: e.yaw, from: -1.1 * s, to: 1.1 * s, r: e.range * R(0.85, 1.05), up, dip: R(-0.7, 0.7), life: 0.15, wide: 0.15, color: '#f2fbff' }); if (e.hits) { sparks(at([e.pos[0] + Math.sin(e.yaw) * 1.4, e.pos[1], e.pos[2] + Math.cos(e.yaw) * 1.4], up), 5, '#e8f8ff'); jolt(0.12); } },
    wheel(e) { if (!shows.play('spinslash', e.pos, { size: e.range / 1.8, up: -0.1, speed: 1.5 })) arc({ p: e.pos, yaw: e.yaw, from: -1, to: 5.4, r: e.range, up: 0.7, life: 0.24, wide: 0.24, color: '#f2fbff' }); bursts.hoop(e.pos, e.range, '#d9e2e8', 0.3); jolt(e.hits ? 0.35 : 0.1); },
  };
  let cuts = 1;
  const SHOT = { full: ['#ffffff', '#ffd84a', 0.13], sling: ['#fff0c0', '#ffe08a', 0.06], torch: ['#ffd27a', '#ff7a2a', 0.09], sniper: ['#ffffff', '#8fe8ff', 0.12] };
  const reachOf = (C, R) => (C.def.bow.reach ? (R.alt ? C.def.alt.range : C.def.bow.reach) + 1.5 : 34);
  /** A stream of flame from the tip of the staff to where the player aims: a thin white-hot jet that opens into rolling fire. */
  function flames(sim, R, X, t) {
    const p = sim.player, yaw = p.yaw, [x, y, z] = p.pos, land = (q) => sim.ground?.heightAt(q[0], q[2]) || 0, f = [Math.sin(yaw), Math.cos(yaw)], tip = TIP.pos && Math.hypot(TIP.pos[0] - x, TIP.pos[2] - z) < 2 ? TIP.pos : [x + f[0] - f[1] * 0.4, y + 1.6, z + f[1] + f[0] * 0.4], a = [tip[0], land([tip[0], 0, tip[2]]) + tip[1], tip[2]];
    let d = [R.sight.at[0] - a[0], R.sight.at[1] - a[1], R.sight.at[2] - a[2]]; const far = Math.hypot(...d) || 1, long = Math.min(far + 0.4, X.range); d = d.map((v) => v / far); const flat = Math.hypot(d[0], d[2]) || 1, r = [-d[2] / flat, 0, d[0] / flat], u = [-r[2] * d[1], 1, r[0] * d[1]];
    const at = (k, side, up) => { const q = a.map((v, i) => v + d[i] * k * long + r[i] * side + u[i] * up); q[1] = Math.max(0.1, q[1] - land(q)); return q; }, n = 46, go = t * 2.6;
    for (let i = 0; i < n; i++) { // each puff flies out, grows, cools and rises a little
      const T = go + i / n, k = T % 1, s = i * 2.399 + Math.floor(T) * 1.7, w = k * k * long * Math.tan(X.arc) * 0.55, m = 0.07 + 0.72 * k ** 1.25;
      D.sprite('blast', ...at(k, Math.sin(s) * w, Math.cos(s) * w * 0.6 + k * k * 0.35), m, m, '#ffffff', { age: 0.02 + 0.4 * k ** 1.6, seed: s % 17, turn: s + k * 2.5, fade: Math.min(1, (1 - k) * 3.2) * 0.9 });
      if (i % 5 === 0) D.glow(...at(k, 0, 0), 0.35 + m * 1.5, k < 0.5 ? '#ffb050' : '#ff7a2a', 0.38 * (1 - k)); if (i % 6 === 0) D.sprite('ember', ...at(k, Math.sin(s * 3) * w * 1.5, Math.cos(s * 3) * w + k * 0.5), 0.06, 0.06, '#ffd27a', { fade: 1 - k * 0.6 });
    }
    D.streak('spark', at(0.42, 0, 0), at(0, 0, 0), 0.2, '#ffe9b0', 0.9); D.glow(...at(0, 0, 0), 0.5, '#ffe0a0', 0.8); const m = at(0.55, 0, 0); D.shine(...m, '#ff8a3a', 34);
  }
  // ---- Getting ready for a fight (modes/turnPose.js moves the body) -------------------------------------
  const FOUR = ['#5ab4ff', '#7ce06a', '#fff4c8', '#a07aff'];
  /** Light that is drawn in from the ground round the player, up along them, and at the end sinks back. */
  function gathering(C, p, t) {
    const T = C.turning, s = share(T), c = color(C.def.id), [x, y, z] = p.pos, tip = TIP.pos || [x, y + 1.8, z];
    if (!T.to) { const k = along(s, [[0.3, 0], [0.4, 1], [0.85, 0]]), r = 0.4 + 2.4 * along(s, [[0.34, 0], [0.8, 1]]); if (k > 0) { floor.mark('ring', x, z, r, c, { strength: 0.8 * k }); for (let i = 0; i < 12; i++) { const a = i * 2.4 + t * 0.6; D.sprite('ember', x + Math.sin(a) * r, 0.1 + 0.5 * (1 - k) * ((i * 0.37) % 1), z + Math.cos(a) * r, 0.07, 0.07, c, { fade: k }); } D.glow(x, y + 0.3, z, 1.2, c, 0.25 * k); } return; }
    const pull = along(s, [[0.04, 0], [0.2, 1], [0.7, 1], [0.76, 0]]), high = along(s, [[0.3, 0], [0.7, 1]]);
    if (pull > 0) {
      floor.mark('ring', x, z, 2.7 - 1.5 * along(s, [[0.05, 0], [0.74, 1]]), c, { strength: 0.75 * pull });
      for (let i = 0; i < 34; i++) { const k = (t * 0.95 + i / 34) % 1, a = i * 2.399 + k * 4.2, r = 2.7 * (1 - k) ** 1.4 + 0.42, h = 0.08 + k * k * (0.9 + 1.3 * high), a2 = a - 0.22, tone = C.type === 'casting' ? FOUR[i % 4] : i % 3 ? c : '#ffffff'; D.streak('spark', [x + Math.sin(a2) * (r + 0.12), y + Math.max(0.05, h - 0.06), z + Math.cos(a2) * (r + 0.12)], [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r], 0.05 + 0.03 * k, tone, pull * Math.min(1, k * 4) * 0.9); }
      D.glow(tip[0], tip[1], tip[2], 0.35 + 0.75 * high, c, 0.35 + 0.4 * high); D.shine(x, y + 1.2, z, c, 16 * pull * (0.4 + high));
    }
    if (C.type === 'casting' && s > 0.4 && s < 0.77) FOUR.forEach((q, i) => { const k = along(s, [[0.4, 0], [0.74, 1]]), a = i * 1.571 + s * 26, r = 1.25 - 0.95 * k * k, o = [x + (tip[0] - x) * k + Math.sin(a) * r, y + 0.4 + (tip[1] - y - 0.3) * k, z + (tip[2] - z) * k + Math.cos(a) * r]; D.sprite('bubble', ...o, 0.17, 0.17, q); D.glow(...o, 0.42, q, 0.75); D.sprite('ember', ...o, 0.13, 0.13, q); });
    if (C.type === 'movement' && s > 0.44 && s < 0.74) for (let i = 0; i < 3; i++) { const a = -s * 34 + i * 2.1, r = 1.25 + 0.15 * i; for (let n = 0; n < 7; n++) { const b = a + n * 0.13, d = b + 0.13, h = y + 0.45 + i * 0.4; D.streak('spark', [x + Math.sin(b) * r, h, z + Math.cos(b) * r], [x + Math.sin(d) * r, h, z + Math.cos(d) * r], 0.1 * (n / 7), c, n / 8); } }
    if (C.type === 'ranged' && s > 0.72 && s < 0.98) { const k = (s - 0.755) / 0.2; if (k > 0) { const h = y + 1.6 + k * 26; D.streak('spark', [x, h - 6 * Math.min(1, k * 4), z], [x, h, z], 0.22, c, 1 - k); D.streak('spark', [x, h - 3 * Math.min(1, k * 4), z], [x, h, z], 0.09, '#ffffff', 1 - k); D.glow(x, h, z, 0.8, c, 0.8 * (1 - k)); } }
    const eye = along(s, [[0.29, 0], [0.33, 1], [0.44, 0]]); if (eye > 0) { const f = p.face ?? p.yaw, e = [x + Math.sin(f) * 0.3 + Math.cos(f) * 0.1, y + 1.36, z + Math.cos(f) * 0.3 - Math.sin(f) * 0.1]; D.sprite('flash', ...e, 0.12 * eye, 0.12 * eye, '#ffffff', { fade: eye, turn: s * 9 }); }
  }
  /** The blow that ends it: a wave of air over the ground, and what belongs to the way of fighting. */
  function landed(e) {
    const c = color(e.item), g = [e.pos[0], 0, e.pos[2]]; for (const [r, life, q] of [[e.radius, 0.5, c], [e.radius * 0.72, 0.38, '#ffffff']]) bursts.hoop(g, r, q, life); bursts.dust(g, 16, 1.4); jolt(0.7);
    if (e.way === 'melee') shows.play('groundslam', g, { size: 1.15 }); else if (e.way === 'ranged') { bursts.twinkle(at(e.pos, 2), c); sparks(at(e.pos, 1.7), 22, c, 5); }
    else if (e.way === 'movement') { if (!shows.play('gust', g, { size: 1.2, yaw: 0 })) sparks(at(e.pos, 0.5), 18, c, 6); sparks(at(e.pos, 0.6), 20, c, 7); } else FOUR.forEach((q, i) => { bursts.hoop(g, 1.6 + i * 0.9, q, 0.35 + i * 0.08); sparks(at(TIP.pos || e.pos, 0.2), 9, q, 5); });
  }
  /** The slow bow is drawn: light runs into the arrow, faster and closer the farther it is, a ring on the ground closes in, and full it burns white. */
  function charging(sim, k, t) {
    const [x, y, z] = sim.player.pos, h = HEAD.pos; if (!h || Math.hypot(h[0] - x, h[2] - z) > 3) return; const full = k >= 1, c = full ? '#ffffff' : '#ffd84a', beat = 0.5 + 0.5 * Math.sin(t * 22);
    for (let i = 0; i < 16; i++) { const u = (t * (1.1 + 1.6 * k) + i / 16) % 1, a = i * 2.399 + u * 2.6, r = (1 - u) ** 1.3 * (1.25 - 0.45 * k), s = (g, e) => [h[0] + Math.sin(a + e) * g, h[1] + Math.cos(a * 1.7 + e) * g * 0.75, h[2] + Math.cos(a + e) * g]; D.streak('spark', s(r + 0.16 + 0.1 * k, -0.18), s(r, 0), 0.035 + 0.045 * k, i % 3 ? '#ffd84a' : '#ffffff', Math.min(1, u * 4) * (0.25 + 0.75 * k)); }
    D.glow(...h, 0.3 + 0.35 * k * k + (full ? 0.12 * beat : 0), '#ffd84a', 0.3 + 0.3 * k); D.sprite('flash', ...h, 0.1 + 0.16 * k * k + (full ? 0.07 * beat : 0), 0.1 + 0.16 * k * k + (full ? 0.07 * beat : 0), c, { turn: t * 5, fade: 0.5 + 0.5 * k }); D.shine(...h, '#ffe08a', 2 + 7 * k * k);
    floor.mark('ring', x, z, 2.1 - 1.25 * k, full ? '#ffffff' : '#ffd84a', { strength: 0.25 + 0.6 * k }); if (full) for (let i = 0; i < 4; i++) { const a = t * 5 + (i / 4) * TAU; D.streak('spark', [h[0] + Math.sin(a) * 0.16, h[1] + Math.cos(a) * 0.16, h[2]], [h[0] + Math.sin(a) * (0.4 + 0.1 * beat), h[1] + Math.cos(a) * (0.4 + 0.1 * beat), h[2]], 0.05, '#ffe9a8', 0.9); }
  }
  /** Arrows in the air, and the weak spots of whoever is near enough. Heights here are in the world. */
  function ranged(sim, R, t) {
    const F = sim.mode.field, me = sim.player.pos, low = (q) => [q[0], q[1] - high(q[0], q[2]), q[2]];
    for (const a of R.arrows) { const [hot, c, w] = SHOT[a.look] || SHOT.sling, v = Math.hypot(...a.vel) || 1, tail = a.pos.map((x, i) => x - (a.vel[i] / v) * Math.min(a.look === 'sniper' ? 7 : a.look === 'full' ? 3.6 : 1.7, Math.hypot(a.pos[0] - a.from[0], a.pos[2] - a.from[2]))), p = low(a.pos), q = low(tail); D.streak('spark', q, p, w * 2, c, 0.8); D.streak('spark', q, p, w * 0.8, hot, 1); if (a.look === 'torch') D.sprite('flame', p[0], p[1], p[2], 0.14, 0.2, '#ffb04a', { age: t, seed: a.id % 9 }); else D.glow(...p, 0.3, c, 0.7); }
    if (R.drawn > 0) charging(sim, R.drawn, t);
    if (R.spray) flames(sim, R, sim.mode.combat.def.alt, t);
    const far = R.eye.back === 0 ? 70 : reachOf(sim.mode.combat, R);
    for (const f of F.foes) { const d = Math.hypot(f.pos[0] - me[0], f.pos[2] - me[2]); if (f.dead || f.under || f.turned || f.far || d > far || (f.asleep && f.def.hides)) continue; const s = R.spotOf(f), seen = !s.back || ((f.pos[0] - me[0]) * Math.sin(f.yaw) + (f.pos[2] - me[2]) * Math.cos(f.yaw)) / (d || 1) > 0.25; if (!seen) continue; const on = R.sight?.f === f && R.sight.crit, q = low(s.at), k = s.r * (on ? 1.25 : 0.85 + 0.12 * Math.sin(t * 5 + f.seed)); D.glow(...q, k * 1.9, on ? '#ffffff' : '#ffd84a', on ? 0.75 : 0.42); D.sprite('flash', ...q, k * 0.8, k * 0.8, on ? '#ffffff' : '#ffe27a', { fade: on ? 1 : 0.65 }); }
  }

  const VIOLET = '#c9a0ff', BOLT = '#4aa8ff', wob = (i, t, k) => Math.sin(i * 12.9898 + Math.floor(t * 18) * 78.233 + k) * 0.5; let rings = [];
  /** A path of lightning: a bright core, sparks that jump about it, light on the ground. */
  function path(pts, t, k, round = false) {
    const n = pts.length + (round ? 1 : 0); for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i % pts.length], up = 0.32 + 0.12 * wob(i, t, 1), u2 = 0.32 + 0.12 * wob(i + 1, t, 1), A = [a[0] + 0.14 * wob(i, t, 2), a[1] + up, a[2] + 0.14 * wob(i, t, 3)], B = [b[0] + 0.14 * wob(i + 1, t, 2), b[1] + u2, b[2] + 0.14 * wob(i + 1, t, 3)]; D.streak('spark', A, B, 0.3, BOLT, 0.75 * k); D.streak('spark', A, B, 0.1, '#ffffff', k); if ((i + Math.floor(t * 9)) % 5 === 0) D.streak('bolt', B, [B[0] + wob(i, t, 5) * 1.2, B[1] + 0.5 + wob(i, t, 6), B[2] + wob(i, t, 7) * 1.2], 0.16, '#ffffff', 0.8 * k); if (i % 3 === 0) D.glow(b[0], 0.15, b[2], 0.9, BOLT, 0.3 * k); }
  }
  function moving(sim, M, t) {
    const p = sim.player, [x, y, z] = p.pos, v = Math.hypot(p.vel[0], p.vel[2]), c = color(sim.mode.kit.staff);
    if (M.chain) { path([...M.chain.points, p.pos], t, Math.min(1, 0.35 + M.chain.left / 1.5)); D.glow(x, y + 0.8, z, 1.5, BOLT, 0.35); const s = M.chain.points[0]; if (M.chain.long > 5) floor.mark('ring', s[0], s[2], 0.8 + 0.15 * Math.sin(t * 8), '#ffffff', { strength: 0.8 }); }
    if (M.phase) { const last = M.phase.left < 1.2 && Math.sin(t * 24) > 0; for (let i = 0; i < 6; i++) { const a = t * 3 + (i / 6) * TAU, u = y + 0.2 + ((t * 0.9 + i * 0.37) % 1) * 1.6; D.sprite('wisp', x + Math.sin(a) * 0.6, u, z + Math.cos(a) * 0.6, 0.45, 0.45, last ? '#ffffff' : VIOLET, { fade: 0.5, seed: i }); } D.glow(x, y + 0.9, z, 1.9, last ? '#ffffff' : VIOLET, 0.5);
      if (v > 2) for (let i = 0; i < 5; i++) { const w = (i - 2) * 0.22; D.streak('spark', [x - (p.vel[0] / v) * 2.8 + (p.vel[2] / v) * w, y + 0.4 + (i % 3) * 0.4, z - (p.vel[2] / v) * 2.8 - (p.vel[0] / v) * w], [x + (p.vel[2] / v) * w, y + 0.4 + (i % 3) * 0.4, z - (p.vel[0] / v) * w], 0.16, VIOLET, 0.55); }
      for (const [f, n] of M.tags) if (!f.dead) for (let i = 0; i < n; i++) { const a = t * 4 + (i / n) * TAU, r = f.radius + 0.35, q = [f.pos[0] + Math.sin(a) * r, f.size * 0.6 + 0.15 * Math.sin(t * 5 + i), f.pos[2] + Math.cos(a) * r]; D.glow(...q, 0.42, VIOLET, 0.8); D.sprite('flash', ...q, 0.13, 0.13, '#ffffff'); } }
    else if (p.dash?.kind === 'blow' && v > 1) for (let i = 0; i < 5; i++) { const w = (i - 2) * 0.24; D.streak('spark', [x - (p.vel[0] / v) * 2.4 + (p.vel[2] / v) * w, y + 0.45 + (i % 3) * 0.35, z - (p.vel[2] / v) * 2.4 - (p.vel[0] / v) * w], [x + (p.vel[2] / v) * w, y + 0.45 + (i % 3) * 0.35, z - (p.vel[0] / v) * w], 0.14, i % 2 ? '#ffffff' : c, 0.7); }
  }
  const MANA = { blue: ['#2f9dff', '#1f8cff'], green: ['#5fd02a', '#3fae1c'], white: ['#ffe9a8', '#fff6dc'], black: ['#a24dff', '#2a1140'] };
  let casts = [];
  function casting(sim, M, t) {
    const p = sim.player, F = sim.mode.field, [x, y, z] = p.pos, hand = [x + Math.sin(p.yaw) * 1.1, y + 2.2, z + Math.cos(p.yaw) * 1.1];
    for (const m of M.motes) {
      const [c, core] = MANA[m.color], k = Math.min(1, m.age * 2, m.left), bob = m.drawn ? 0 : 0.14 * Math.sin(t * 1.8 + m.seed), q = [m.pos[0], m.pos[1] + bob, m.pos[2]]; D.glow(...q, 0.8 * k, c, 0.7); D.sprite('bubble', ...q, 0.42 * k, 0.42 * k, c, { fade: 1 }); if (m.color === 'black') D.draw('chunk', ...q, [0.15 * k, 0.2 * k, 0.15 * k], core, [0.3, t * 1.6 + m.seed, 0]); else { D.sprite('flash', ...q, 0.3 * k, 0.3 * k, core); D.sprite('flash', ...q, 0.15 * k, 0.15 * k, '#ffffff'); }
      for (let i = 0; i < 2; i++) { const a = t * 3 + i * Math.PI + m.seed; D.sprite('flash', q[0] + Math.sin(a) * 0.24 * k, q[1] + 0.08 * Math.cos(a * 1.3), q[2] + Math.cos(a) * 0.24 * k, 0.07, 0.07, c); }
      if (m.drawn) { const v = Math.hypot(m.vel[0], m.vel[2]) || 1; D.streak('spark', [q[0] - (m.vel[0] / v) * 0.9, q[1], q[2] - (m.vel[2] / v) * 0.9], q, 0.16, c, 0.8); }
    }
    // What was caught circles the player, in rings of eight; the one that a click throws waits at the staff, bigger.
    const n = M.ring.length, lift = 0.75; M.ring.forEach((q, i) => { const last = i === n - 1, [c, core] = MANA[q], row = Math.floor(i / 8), a = (row % 2 ? -1 : 1) * t * (1.5 - row * 0.25) + ((i % 8) / Math.min(8, n - row * 8)) * TAU + row * 0.4, r = 1 + row * 0.26, at = last ? [x + Math.sin(p.yaw) * 0.55 - Math.cos(p.yaw) * 0.55, y + lift + 1.75 + 0.05 * Math.sin(t * 6), z + Math.cos(p.yaw) * 0.55 + Math.sin(p.yaw) * 0.55] : [x + Math.sin(a) * r, y + lift + 0.55 + row * 0.38 + 0.1 * Math.sin(t * 2.6 + i), z + Math.cos(a) * r], k = last ? 1.7 : 1;
      D.glow(...at, 0.42 * k, c, 0.75); D.sprite('bubble', ...at, 0.24 * k, 0.24 * k, c); if (q === 'black') D.draw('chunk', ...at, [0.08 * k, 0.11 * k, 0.08 * k], core, [0.3, t * 2 + i, 0]); else D.sprite('flash', ...at, 0.17 * k, 0.17 * k, core); if (!last) D.streak('spark', [x + Math.sin(a - 0.3 * Math.sign(row % 2 ? -1 : 1)) * r, at[1], z + Math.cos(a - 0.3 * Math.sign(row % 2 ? -1 : 1)) * r], at, 0.07, c, 0.55); });
    // Nothing holds the player but air: it turns under them, wider the longer they hang.
    floor.mark('ring', x, z, 0.75 + 0.12 * Math.sin(t * 2.1), '#cfe6ff', { strength: 0.45 }); for (let i = 0; i < 7; i++) { const u = (t * 0.9 + i / 7) % 1, a = i * 2.399 - t * 2.2, r = 0.25 + 0.55 * u; D.sprite('wisp', x + Math.sin(a) * r, Math.max(0.08, y + lift * (1 - u)), z + Math.cos(a) * r, 0.3 + 0.25 * u, 0.3 + 0.25 * u, '#dcecff', { fade: 0.4 * (1 - u), seed: i }); }
    if (M.drawing) { for (let i = 0; i < 6; i++) { const k = 1 - ((t * 1.7 + i / 6) % 1), a = i * 2.4 + t * 2, w = 1.3 * k, d = 0.6 + 4 * k, side = Math.sin(a) * w, q = [hand[0] + Math.sin(p.yaw) * d + Math.cos(p.yaw) * side, hand[1] + Math.cos(a) * w * 0.5, hand[2] + Math.cos(p.yaw) * d - Math.sin(p.yaw) * side]; D.streak('spark', q, [hand[0] + (q[0] - hand[0]) * 0.8, hand[1] + (q[1] - hand[1]) * 0.8, hand[2] + (q[2] - hand[2]) * 0.8], 0.05, '#ffffff', 0.5 * (1 - k)); } D.glow(...hand, 0.5, '#ffffff', 0.4); }
    if (M.from) { const f = M.from, c = MANA[db.combat.moods[f.kind] || 'white'][0], to = [f.pos[0], f.size * 0.6, f.pos[2]]; for (let i = 0; i < 9; i++) { const s = (k) => { const b = Math.sin(k * Math.PI), w = 0.3 * b * Math.sin(k * 14 - t * 16); return [to[0] + (hand[0] - to[0]) * k + Math.cos(p.yaw) * w, to[1] + (hand[1] - to[1]) * k + b * 0.35, to[2] + (hand[2] - to[2]) * k - Math.sin(p.yaw) * w]; }; D.streak('spark', s(i / 9), s((i + 1) / 9), 0.15, c, 0.85); } D.glow(...to, f.radius + 0.5, c, 0.4); }
    if (M.cast) { const c = M.cast.s.color, k = clamp(M.cast.t / db.combat.type.casting.cast), h = [x + Math.sin(p.yaw) * 0.3, y + 2.3, z + Math.cos(p.yaw) * 0.3]; D.glow(...h, 0.5 + k, c, 0.8); D.sprite('flash', ...h, 0.35 * k, 0.35 * k, '#ffffff'); floor.mark('ring', x, z, 1.5 - 0.5 * k, c, { strength: k }); }
    for (let i = 0; i < M.song; i++) { const a = t * 2.2 + (i / M.song) * TAU; D.sprite('flash', x + Math.sin(a) * 0.95, y + 1.1 + 0.12 * Math.sin(t * 4 + i), z + Math.cos(a) * 0.95, 0.15, 0.15, '#bff0ff'); D.glow(x + Math.sin(a) * 0.95, y + 1.1, z + Math.cos(a) * 0.95, 0.4, '#7fd8ff', 0.6); }
    if (M.ward) { const k = M.ward.soak / M.ward.most, end = M.ward.left < 1.5 && Math.sin(t * 20) > 0; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 0.6, b = a + TAU / 10; for (const [r, h] of [[1.05, 0.9], [0.8, 1.6], [0.8, 0.25]]) D.streak('spark', [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r], [x + Math.sin(b) * r, y + h, z + Math.cos(b) * r], 0.09, end ? '#ffffff' : '#bfe4ff', 0.25 + 0.5 * k); } D.glow(x, y + 0.95, z, 1.7, '#8fd0ff', 0.2 + 0.15 * k); }
    for (const l of M.lights) { const v = Math.hypot(...l.vel) || 1, c = l.s.color, g = l.s.orb ? 1.7 : 1; D.streak('spark', l.pos.map((q, i) => q - (l.vel[i] / v) * 1.1 * g), l.pos, 0.22 * g, c, 0.8); D.glow(...l.pos, 0.5 * g, c, 0.9); D.sprite('flash', ...l.pos, 0.2 * g, 0.2 * g, '#ffffff'); }
    for (const w of M.works) { const a = w.at, k = 1 - w.left / w.s.seconds; if (w.kind === 'hole') { const r = 0.5 + 0.5 * k; D.draw('chunk', a[0], 1.1, a[2], [r * 0.7, r * 0.7, r * 0.7], '#0c0614', [t * 3, t * 2, 0]); D.glow(a[0], 1.1, a[2], 1.6 + r, '#8a4dff', 0.8); for (let i = 0; i < 16; i++) { const u = (t * 1.3 + i * 0.137) % 1, s = 1 - u, b = i * 2.4 + u * 4, q = (g, e) => [a[0] + Math.sin(b + e) * w.s.radius * g * 0.8, 1.1 * (1 - g) + 0.3 * g + 0.2, a[2] + Math.cos(b + e) * w.s.radius * g * 0.8]; D.streak('spark', q(Math.min(1, s + 0.12), -0.25), q(s, 0), 0.13, i % 3 ? '#a06aff' : '#e8d8ff', 0.9 * Math.min(1, u * 4)); } floor.mark('ring', a[0], a[2], w.s.radius * (1 - 0.6 * k), '#a07aff', { strength: 0.7 }); } else floor.mark('ring', a[0], a[2], w.s.radius, w.s.color, { strength: 0.8 }); }
    casts = casts.filter((c) => t < c.until); for (const c of casts) floor.mark('ring', c.at[0], c.at[2], c.r, c.color, { strength: 0.9 });
  }
  /** What each spell looks like as it goes off. */
  const SPELL = {
    frost(e) { if (!shows.play('iceshards', e.pos, { size: e.radius / 2.5 })) bursts.hoop(e.pos, e.radius, '#c8f2ff', 0.4); bursts.hoop([e.pos[0], 0, e.pos[2]], e.radius, '#c8f2ff', 0.35); jolt(0.4); },
    wave(e) { const a = [e.pos[0], 0, e.pos[2]]; if (!shows.play('wave', a, { yaw: e.yaw, reach: e.range, size: 1.1, to: [a[0] + Math.sin(e.yaw) * e.range, 0, a[2] + Math.cos(e.yaw) * e.range].map((v, i) => (i === 1 ? high(a[0] + Math.sin(e.yaw) * e.range, a[2] + Math.cos(e.yaw) * e.range) : v)) })) bursts.spray(20, 'drop', at(a, 1), 7, 3, () => ({ from: 0.12, to: 0.05, life: 0.7, pull: 9 })); jolt(0.3); },
    roots(e) { for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, r = e.radius * (i ? 0.6 : 0); shows.play('vinelash', [e.at[0] + Math.sin(a) * r, 0, e.at[2] + Math.cos(a) * r], { yaw: a * 2.1, size: 1 }); } bursts.dust(e.at, 16, 1.6); bursts.hoop(e.at, e.radius, '#a8e05a', 0.45); jolt(0.3); },
    mend(e, sim) { shows.play('heal', e.pos, { size: 1.4 }); for (const u of sim.mode.field.units) if (!u.dead) shows.play('heal', [u.pos[0], 0, u.pos[2]], { size: 0.8 }); bursts.hoop([e.pos[0], 0, e.pos[2]], 4, '#9cf0b0', 0.6); },
    ward(e) { bursts.hoop([e.pos[0], 0, e.pos[2]], 1.6, '#bfe4ff', 0.4); bursts.twinkle(at(e.pos, 1), '#ffffff'); },
    beam(e) { shows.play('sunbeam', e.at, { size: e.radius / 1.6, tint: '#ffe27a' }); jolt(0.45); },
    dread(e) { shows.play('dread', e.pos, { size: e.radius / 2.6 }); bursts.hoop([e.pos[0], 0, e.pos[2]], e.radius, '#c79aff', 0.35); jolt(0.4); },
    lights(e) { bursts.twinkle(at(e.pos, 1.8), '#fff0b0'); }, hole(e) { bursts.hoop(e.at, e.radius, '#a07aff', 0.5); }, blight(e) { shows.play('toxiccloud', e.at, { size: e.radius / 2 }); },
    stars(e) { shows.play('starfall', e.at, { size: e.radius / 2 }); bursts.hoop(e.at, e.radius, '#ffd0f0', 0.6); },
  };
  const nearest = (F, id) => F.foes.find((f) => f.id === id);

  return {
    sync(sim, t, dt) {
      const mode = sim.mode?.id === 'trip' ? sim.mode : null; flash += dt; if (!mode) { arcs.length = 0; return; }
      for (let i = arcs.length - 1; i >= 0; i--) {
        const a = arcs[i]; if ((a.wait -= dt) > 0) continue; a.t += dt; const k = a.t / a.life; if (k >= 1.35) { arcs.splice(i, 1); continue; }
        const head = ease(clamp(k)), tail = ease(clamp(k - 0.45)), n = 14, P = (f) => { const y = a.yaw - (a.from + (a.to - a.from) * f); return [a.p[0] + Math.sin(y) * a.r, a.p[1] + a.up + a.dip * (f - 0.5), a.p[2] + Math.cos(y) * a.r]; };
        for (let j = 0; j < n; j++) { const f0 = tail + (head - tail) * (j / n), f1 = tail + (head - tail) * ((j + 1) / n), s = (j + 1) / n; if (f1 - f0 < 1e-4) break; D.streak('spark', P(f0), P(f1), a.wide * s, a.color, s * (1.35 - k)); if (j > n - 5) D.streak('spark', P(f0), P(f1), a.wide * 0.35 * s, '#ffffff', s * (1.2 - k)); }
      }
      const C = mode.combat, p = sim.player, M = C?.on && C.type === 'melee' ? C.way : null;
      if (M) {
        const [x, y, z] = p.pos, g = M.guard;
        if (g.up) { // a pane of light in front, thinner the less it can still take
          const k = g.left / C.rule.guard.most, hot = flash < 0.25, c = hot ? '#ffffff' : k < 0.35 ? '#ff9a7a' : GUARD;
          for (let i = -3; i <= 3; i++) { const a = g.yaw + i * 0.27, u = [x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95], h = 0.72 - Math.abs(i) * 0.09; D.streak('spark', [u[0], y + 0.85 - h, u[1]], [u[0], y + 0.85 + h, u[1]], 0.13, c, (hot ? 1 : 0.35 + 0.4 * k) * (1 - Math.abs(i) * 0.12)); }
          D.glow(x + Math.sin(g.yaw) * 0.7, y + 0.9, z + Math.cos(g.yaw) * 0.7, 1.1, c, hot ? 0.6 : 0.22);
        }
        if (M.open > 0 || M.count === 2) D.glow(x, y + 1, z, 1, M.open > 0 ? '#ffffff' : GOLD, 0.22 + 0.1 * Math.sin(t * 14)); // the next one is the heavy one
        if (M.blow?.def.through) { const s = p.vel, l = Math.hypot(s[0], s[2]) || 1; for (let i = 0; i < 4; i++) { const w = (i - 1.5) * 0.28; D.streak('spark', [x - (s[0] / l) * 1.8 + (s[2] / l) * w, y + 0.6 + (i % 2) * 0.4, z - (s[2] / l) * 1.8 - (s[0] / l) * w], [x + (s[2] / l) * w, y + 0.6 + (i % 2) * 0.4, z - (s[0] / l) * w], 0.12, color(C.def.id), 0.8); } }
        if (M.blow?.falls) D.streak('spark', [x, y + 2.6, z], [x, y + 0.6, z], 0.5, color(C.def.id), 0.5);
      }
      if (C?.can && !C.turning && !C.on && C.spirit.ready) { const [x, y, z] = p.pos; for (let i = 0; i < 5; i++) { const u = (t * 0.7 + i / 5) % 1, a = i * 2.399 + t; D.sprite('ember', x + Math.sin(a) * 0.55, y + 0.1 + u * 1.7, z + Math.cos(a) * 0.55, 0.08, 0.08, GOLD, { fade: Math.sin(u * Math.PI) }); } } // ready: gold runs up along the player
      if (C?.on && !C.turning && C.spirit.low && Math.sin(t * 16) > 0) D.glow(p.pos[0], p.pos[1] + 1, p.pos[2], 1.3, '#ff7a5c', 0.4); // about to run out
      const R = C?.on && !C.turning && C.type === 'ranged' ? C.way : null; if (R) ranged(sim, R, t);
      if (C?.turning) gathering(C, p, t); else if (C?.on && C.type === 'movement') moving(sim, C.way, t); if (C?.on && !C.turning && C.type === 'casting') casting(sim, C.way, t); now = t;
      rings = rings.filter((q) => (q.t += dt) < q.life); for (const q of rings) { const k = 1 - q.t / q.life; path(q.pts, t, k, q.round); if (q.round) for (let i = 0; i < q.pts.length; i += Math.max(1, Math.floor(q.pts.length / 9))) if ((i + Math.floor(t * 16)) % 2) D.streak('bolt', [q.pts[i][0], 0.4, q.pts[i][2]], [q.mid[0], 0.9, q.mid[2]], 0.4 * k + 0.08, '#e8fbff', k); }
      const A = mode.arena; if (A) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, x = A.at[0] + Math.sin(a) * (A.radius + 0.4), z = A.at[1] + Math.cos(a) * (A.radius + 0.4), near = clamp(1 - Math.hypot(x - p.pos[0], z - p.pos[2]) / 9); if (i % 4 === 0) D.draw('chunk', x, 0.14, z, [0.34, 0.6, 0.34], '#b9b2a4', [0, a, 0]); if (near > 0) floor.mark('ring', x, z, 0.5, '#8fe8ff', { strength: 0.5 * near }); }
    },
    onEvent(e, sim) {
      if (e.type !== 'field') return; const p = e.pos, me = sim.player.pos;
      if (e.what === 'blowLands') LAND[e.id]?.(e);
      else if (e.what === 'combat' && !e.now) bursts.hoop([me[0], 0, me[2]], e.on ? 2.6 : 1.4, color(e.item), 0.5);
      else if (e.what === 'turnLands') landed(e);
      else if (e.what === 'turned' && !e.on) bursts.dust([me[0], 0, me[2]], 3, 0.5);
      else if (e.what === 'guarded') { const q = [p[0] + Math.sin(e.yaw) * 0.9, p[1] + 0.9, p[2] + Math.cos(e.yaw) * 0.9]; flash = 0; sparks(q, e.perfect ? 26 : 9, e.perfect ? '#fff2b0' : GUARD, e.perfect ? 6 : 3.5); if (e.perfect) { shows.play('parry', [q[0], p[1], q[2]], { up: 0.9 }); bursts.hoop([p[0], 0, p[2]], 2.4, '#fff2b0', 0.35); bursts.strong(q); } jolt(e.perfect ? 0.45 : 0.18); }
      else if (e.what === 'guardBroken') { sparks(at(p, 0.9), 24, '#ff9a7a', 5); bursts.hoop([p[0], 0, p[2]], 1.8, '#ff9a7a', 0.4); jolt(0.6); }
      else if (e.what === 'arrowHit') { const c = SHOT[e.look]?.[1] || '#ffffff'; sparks(p, e.crit ? 16 : 5, e.crit ? '#ffe27a' : c, e.crit ? 5.5 : 3); if (e.crit) { bursts.strong(p); shows.play('hit', [p[0], 0, p[2]], { up: p[1] - 0.6, size: 1, tint: '#ffe27a' }); jolt(0.16); } }
      else if (e.what === 'arrowStop') { sparks(p, 3, '#e8dcc0', 1.8); if (e.look === 'sniper') bursts.dust(p, 4, 0.5); }
      else if (e.what === 'arrowBurst') { if (!shows.play('explosion', [p[0], 0, p[2]], { size: (e.radius / 2.8) * 0.9, up: Math.max(0, p[1] - 0.4) })) bursts.spray(8, 'blast', p, 2, 1, () => ({ from: 0.2, to: 0.6, life: 0.4 })); jolt(0.12); }
      else if (e.what === 'spiritFull') { const g = [me[0], 0, me[2]]; bursts.hoop(g, 2.6, GOLD, 0.5); bursts.hoop(g, 1.5, '#ffffff', 0.35); bursts.twinkle(at(me, 1.4), GOLD); sparks(at(me, 0.8), 20, GOLD, 5); jolt(0.15); }
      else if (e.what === 'drawnFull') { const h = HEAD.pos || at(me, 1.5); sparks(h, 14, '#ffe08a', 3.2); bursts.hoop([me[0], 0, me[2]], 1.5, '#ffe08a', 0.3); jolt(0.08); }
      else if (e.what === 'hurled') { sparks(at(me, 2.3), 5, MANA[e.color][0], 3); jolt(0.05); }
      else if (e.what === 'altReady') { bursts.hoop([me[0], 0, me[2]], 1.5, '#ffffff', 0.35); bursts.twinkle(at(me, 1.2), '#ffe27a'); }
      else if (e.what === 'alt' && e.on && e.id === 'flame') { bursts.hoop([me[0], 0, me[2]], 2.2, '#ff8a2e', 0.4); shows.play('firering', [me[0], 0, me[2]], { size: 0.5 }); }
      else if (e.what === 'mana') { const [c] = MANA[e.color]; sparks(p, 4, c, 2.2); D.glow(...p, 0.9, c, 0.9); }
      else if (e.what === 'spell') { SPELL[e.id]?.(e, sim); const s = db.combat.spell[e.id]; if (e.wait) casts.push({ at: e.at, r: e.radius, color: s.color, until: now + e.wait }); bursts.hoop([me[0], 0, me[2]], 1.2, s.color, 0.25); }
      else if (e.what === 'spellEnds') { shows.play('shadowbolt', [e.at[0], 0, e.at[2]], { size: 1.2 }); shows.play('explosion', [e.at[0], 0, e.at[2]], { size: e.radius / 2.8, tint: '#a06aff' }); bursts.hoop(e.at, e.radius, '#c79aff', 0.4); jolt(0.7); }
      else if (e.what === 'starLands') { D.streak('spark', [e.at[0] - 1.2, 6, e.at[2] - 0.6], [e.at[0], 0.2, e.at[2]], 0.4, '#ffe8fa', 1); shows.play('hit', e.at, { size: 1.3, tint: '#ffd0f0' }); bursts.hoop(e.at, e.radius, '#ffd0f0', 0.3); sparks(at(e.at, 0.4), 9, '#fff2c0', 5); jolt(0.14); }
      else if (e.what === 'lightLands' && e.orb) { const [c] = MANA[e.orb]; sparks(p, 14, c, 4.5); bursts.hoop([p[0], 0, p[2]], 1, c, 0.25); if (e.hit) { shows.play('hit', [p[0], 0, p[2]], { up: p[1] - 0.45, size: 1.2, tint: c }); jolt(0.12); } }
      else if (e.what === 'lightLands') { sparks(p, 8, '#fff0b0', 4); if (e.hit) shows.play('hit', [p[0], 0, p[2]], { up: p[1] - 0.45, tint: '#fff0b0' }); }
      else if (e.what === 'toll') { bursts.hoop([me[0], 0, me[2]], 3, GOLD, 0.6); bursts.hoop([me[0], 0, me[2]], 1.8, '#ffffff', 0.4); jolt(0.25); }
      else if (e.what === 'warded') sparks(at(p, 1), 9, '#bfe4ff', 3.5);
      else if (e.what === 'wardEnds') { sparks(at(p, 1), 14, '#bfe4ff', 3); bursts.hoop([p[0], 0, p[2]], 1.4, '#bfe4ff', 0.3); }
      else if (e.what === 'dashed') { shows.play('dash', [p[0], p[1], p[2]], { yaw: e.yaw, tint: color(e.item) }); bursts.dust([p[0], p[1], p[2]], 6, 0.7); }
      else if (e.what === 'ranInto') { sparks(p, e.how === 'dash' ? 12 : 7, color(e.item), 4.5); shows.play('hit', [p[0], 0, p[2]], { up: p[1] - 0.45, tint: color(e.item) }); jolt(0.16); }
      else if (e.what === 'stomp') { if (!shows.play('groundslam', [p[0], 0, p[2]], { size: 0.55 })) bursts.dust(p, 12, 1.2); bursts.hoop([p[0], p[1], p[2]], e.radius, color(e.item), 0.3); bursts.strong(p); jolt(0.35); }
      else if (e.what === 'circuit') {
        rings.push({ t: 0, life: e.closed ? 0.75 : 0.4, pts: e.ring.map((q) => [q[0], 0, q[2]]), round: e.closed, mid: e.pos }); if (e.closed) { const wide = Math.max(...e.ring.map((q) => Math.hypot(q[0] - p[0], q[2] - p[2]))); shows.play('thunderclap', [p[0], 0, p[2]], { size: Math.min(2.6, wide / 2.8), tint: BOLT }); for (const f of sim.mode.field.foes.filter((q) => !q.dead && q.stun > 0 && Math.hypot(q.pos[0] - p[0], q.pos[2] - p[2]) < wide + 0.5).slice(0, 5)) shows.play('lightning', [f.pos[0], 0, f.pos[2]], { size: 0.8 }); jolt(e.hits ? 0.8 : 0.35); } else jolt(e.hits ? 0.25 : 0.06);
      } else if (e.what === 'phaseTag') { sparks(p, 8, VIOLET, 3.5); bursts.hoop([p[0], 0, p[2]], 0.9, VIOLET, 0.25); jolt(0.1); }
      else if (e.what === 'tagBurst') { const f = nearest(sim.mode.field, e.id); shows.play(e.n > 2 ? 'finisher' : 'heavyhit', [p[0], 0, p[2]], { size: 0.7 + Math.min(0.7, e.n * 0.12), up: p[1] - 0.6, tint: VIOLET, second: '#7a4aff' }); sparks(p, 8 + e.n * 4, VIOLET, 5 + e.n * 0.5); bursts.hoop([p[0], 0, p[2]], (f?.radius || 0.5) + 0.8 + e.n * 0.15, VIOLET, 0.4); jolt(0.15 + Math.min(0.5, e.n * 0.1)); }
      else if (e.what === 'alt' && e.on && e.id === 'chain') { bursts.hoop([me[0], 0, me[2]], 1.6, BOLT, 0.35); shows.play('sparkburst', [me[0], 0, me[2]], { size: 0.8 }); }
      else if (e.what === 'alt' && e.id === 'phase') { shows.play(e.on ? 'vanish' : 'appear', [me[0], 0, me[2]], { tint: VIOLET }); bursts.hoop([me[0], 0, me[2]], e.on ? 2.6 : 1.8, VIOLET, 0.45); }
      else if (e.what === 'loose') jolt(e.alt && e.item === 'sling' ? 0.5 : e.full ? 0.12 : 0.04);
      else if (e.what === 'trainingUp') { shows.play('heal', p, { size: 1.1 }); bursts.hoop([p[0], 0, p[2]], 2.2, '#a8ffcc', 0.6); }
      else if (e.what === 'steps') { bursts.dust(p, 9, 1); bursts.hoop([p[0], 0, p[2]], 0.6 + e.size * 0.5, '#e8dcc0', 0.35); }
    },
  };
}
