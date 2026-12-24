// Fire: from a candle to a volcano.

import { R, TAU, burst, clamp, curve, going, hump, into, mix, out, pick, points, ramp, stream } from './bits.js';
import { dust, flare, flash, hoop, scorch, sparks, stones } from './common.js';

const FIRE = '#ff8a22', AMBER = '#ffb050';
/** Embers that float up from a fire. */
const embers = (P, t, rate, r, y, up = 1.4, color = AMBER) => stream(P, t, rate, 1.8, 'ember', (p) => { p.from(0, y, 0).round(R(0.05, 0.5), R(0.5, 1.2) * up, R(0, r)).fall(-0.5, 0.6).size(R(0.012, 0.032), 0.006).last(R(0.7, 1.8)).paint(color); p.sway = 0.16; });
const flicker = (t, s = 0) => 0.82 + 0.1 * Math.sin(t * 11 + s) + 0.08 * Math.sin(t * 17.3 + s * 2);
/** Everything a blast of fire leaves in the air. `s` is its size. */
export function blast(P, t, s, { y = 0.5, smoke = 1, rubble = 1, tone = FIRE } = {}) {
  if (t < 0) return;
  flash(P, t, 0, y * s, 0, 2.1 * s, '#ffd9a0', 0.13); flare(P, t, 0, (y + 0.7) * s, 0, '#ff9a48', 70, 0.7); hoop(P, t, 2.7 * s, '#ffe2b0', 0.32, 0.9, 1);
  burst(P, t, 9, 'blaze', (p, i, n) => { p.from(0, 0.3 * s, 0).round(R(2.6, 4.6) * s, R(0.3, 1.4) * s, 0.4 * s, ((i + R()) / n) * TAU).fall(-0.4, 4).size(0.4 * s, R(0.85, 1.25) * s).last(R(0.7, 1.15)).paint(tone); p.soft = 0.02; p.hold = 0.55; });
  burst(P, t, 7, 'blaze', (p) => { p.from(0, 0.7 * s, 0).round(R(0.2, 1.3) * s, R(1.4, 4.4) * s, 0.25 * s).fall(-0.5, 2.8).size(0.5 * s, R(1.0, 1.45) * s).last(R(0.9, 1.5)).paint(tone); p.soft = 0.02; p.hold = 0.55; });
  if (smoke) burst(P, t - 0.28, 8 * smoke, 'puff', (p) => { p.from(0, 1.3 * s, 0).round(R(0.2, 1) * s, R(0.9, 2.2) * s, 0.4 * s).fall(-0.3, 1.5).size(0.5 * s, R(0.9, 1.35) * s).last(R(1.9, 3.3)).paint('#6b615c', 0.85); p.soft = 0.3; p.hold = 0.35; });
  sparks(P, t, 40, 0, 0.4 * s, 0, 8.5 * s, 7 * s, '#ffa63a', { life: 0.85, drag: 1.5, wide: 0.03 * s }); if (rubble) stones(P, t, 14 * rubble, 5 * s, 7 * s, 0.1 * s, '#6d5d52', { hot: 1.15, open: 0.3 * s });
  burst(P, t, 16, 'ember', (p) => { p.from(0, 0.8 * s, 0).round(R(0.5, 2.6) * s, R(1.5, 4.8) * s, 0.4 * s).fall(-0.4, 1.5).size(R(0.02, 0.05) * s, 0.006).last(R(1, 2.2)).paint(AMBER); p.sway = 0.25; });
  dust(P, t, 12, 1.5 * s, '#cdb797', { fade: 0.5, life: 0.9 });
}

export const fire = {
  candle: [{ loops: true, span: 0.4, near: true, note: 'One small steady flame. For lanterns, shrines and window sills.' }, (P, t) => {
    const g = going(P, t, 0.3), f = flicker(t, P.seed); P.sprite('flame', 0, 0, 0, 0.085 * g, 0.4 * g * (0.92 + 0.1 * f), FIRE, g, 0, P.seed); P.glow(0, 0.16, 0, 0.55, '#ffa850', 0.42 * g * f); P.shine(0, 0.4, 0, '#ff9a48', 3 * g * f);
  }],
  torch: [{ loops: true, span: 0.7, near: true, note: 'A flame for the end of a stick or a bracket. Carry it: it leans back and drops sparks.' }, (P, t) => {
    const g = going(P, t), f = flicker(t, P.seed); P.sprite('flame', 0, -0.05, 0, 0.21 * g, 0.85 * g * (0.9 + 0.12 * f), P.tone, g, 0, P.seed);
    stream(P, t, 13, 0.7, 'lick', (p) => { p.from(0, 0.12, 0).round(R(0, 0.12), R(0.7, 1.3), 0.06).fall(-0.6, 0.6).size(0.1, 0.03, 2.1).last(R(0.3, 0.6)).paint(P.tone, 0.85); p.rx = R(-0.25, 0.25); });
    stream(P, t, 5, 1.6, 'puff', (p) => { p.from(0, 0.75, 0).round(R(0, 0.1), R(0.6, 0.9)).fall(-0.1, 0.4).size(0.06, R(0.18, 0.28)).last(R(0.9, 1.5)).paint('#5e5753', 0.3); p.soft = 0.3; });
    embers(P, t, 8, 0.08, 0.4, 1.1); P.glow(0, 0.3, 0, 1.2, '#ffa050', 0.4 * g * f); P.shine(0, 0.7, 0, '#ff9440', 9 * g * f); P.bend('heat', 0, 0.95, 0, 0.45, 0.6 * g);
  }],
  campfire: [{ loops: true, span: 1.1, note: 'Three flames that lick into each other, embers and a thread of smoke. Bring your own logs.' }, (P, t) => {
    const g = going(P, t, 0.7), f = flicker(t, P.seed); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, h = [1.35, 1.0, 0.85][i]; P.sprite('flame', Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17, 0.33 * g, h * g * (0.9 + 0.12 * flicker(t, i * 4)), P.tone, 0.95 * g, 0, P.seed + i * 3.7); }
    embers(P, t, 16, 0.25, 0.5, 1.6); stream(P, t, 3.2, 3.4, 'puff', (p) => { p.from(0, 1.35, 0).round(R(0, 0.12), R(0.6, 0.85), 0.05).fall(-0.05, 0.12).size(0.12, R(0.4, 0.6)).last(R(2.4, 3.4)).paint('#79706b', 0.34); p.soft = 0.5; p.hold = 0.2; p.sway = 0.2; });
    P.glow(0, 0.5, 0, 2, '#ff9a48', 0.36 * g * f); P.shine(0, 0.9, 0, '#ff8a3a', 20 * g * f); P.mark('sun', 0, 0, 1.9, '#ff8c38', { fade: 0.34 * g * f, k: 0 }); P.bend('heat', 0, 1.5, 0, 0.75, 0.8 * g);
  }],
  burning: [{ loops: true, span: 0.9, on: true, note: 'A body on fire: flames climb up the back, the front stays free so you can still see who it is.' }, (P, t) => {
    const g = going(P, t, 0.4); stream(P, t, 26, 0.75, 'lick', (p) => { const a = R(0, TAU), low = R(); p.from(Math.sin(a) * 0.38, 0.1 + low * 0.75, Math.cos(a) * 0.3 - 0.12).push(0, R(0.7, 1.5), -0.15).fall(-0.8, 0.5).size(R(0.12, 0.2), 0.04, 1.9).last(R(0.35, 0.7)).paint(P.tone); p.rx = R(-0.3, 0.3); });
    P.sprite('flame', -0.1, 0.45, -0.25, 0.27 * g, 0.95 * g, P.tone, 0.85 * g, 0, P.seed); P.sprite('flame', 0.18, 0.3, -0.2, 0.2 * g, 0.75 * g, P.tone, 0.8 * g, 0, P.seed + 5);
    embers(P, t, 14, 0.3, 0.6, 1.5); stream(P, t, 5, 1.7, 'puff', (p) => { p.from(R(-0.2, 0.2), 1.2, -0.2).push(0, R(0.8, 1.2), 0).fall(0, 0.5).size(0.1, R(0.28, 0.4)).last(R(1, 1.6)).paint('#4f4845', 0.4); p.soft = 0.25; }); P.glow(0, 0.7, -0.1, 1.2, '#ff8c38', 0.3 * g); P.shine(0, 0.8, 0, '#ff8636', 12 * g * flicker(t)); P.bend('heat', 0, 1.4, 0, 0.55, 0.6 * g);
  }],
  fireball: [{ long: (L) => L / 11 + 3, reach: 7, span: 1.6, note: 'Thrown: a rolling ball with a tail of flame, and a small blast where it lands.' }, (P, t) => {
    const way = P.L / 11, y = (k) => 0.75 + P.H * k + Math.sin(k * Math.PI) * 0.35 - 0.35 * k;
    if (t < way) { const k = t / way, z = P.L * k; P.sprite('blaze', 0, y(k), z, 0.44, 0.44, P.tone, 1, 0.03, P.seed + t * 5, 0, 0.3); P.glow(0, y(k), z, 1.3, '#ff9a40', 0.5); P.shine(0, y(k), z, '#ff8c38', 22); P.bend('heat', 0, y(k), z - 0.4, 0.7, 0.7); }
    const back = 0.42; if (t < way + back) { const a = Math.max(0, t - back), b = Math.min(way, t), n = curve(14, (k) => { const q = mix(a, b, k) / way; return [0, y(q), q * P.L]; }); P.ribbon('fire', points, n, 0.05, 0.34, P.tone, 1, P.seed); }
    burst(P, t, 26, 'puff', (p, i, n) => { const q = (i + R()) / n; p.last(R(0.5, 0.9), q * way).from(R(-0.1, 0.1), y(q) + R(-0.1, 0.1), q * P.L).push(R(-0.3, 0.3), R(0.2, 0.7), R(0, 1)).fall(0, 1.5).size(0.12, R(0.2, 0.32)).paint('#6e635c', 0.4); p.soft = 0.15; });
    burst(P, t, 30, 'spark', (p, i, n) => { const q = (i + R()) / n; p.last(R(0.25, 0.55), q * way).from(0, y(q), q * P.L).ball(R(0.5, 2)).push(0, 0, 3).fall(7, 1).size(0.02, 0.006).paint(AMBER); });
    const u = t - way; if (u >= 0) P.shifted(0, P.H, P.L, () => { blast(P, u, 0.62, { rubble: 0.6, tone: P.tone }); scorch(P, u, 0.95, 2.9); });
  }],
  explosion: [{ long: 4.6, span: 2.8, note: 'A real blast: white flash, rolling fire that cools into dark smoke, glowing stones, and burnt ground.' }, (P, t) => { blast(P, t, 1, { tone: P.tone }); scorch(P, t, 1.7, 4.6); if (t < 0.5) P.shake(0.8 * (1 - t / 0.5)); }],
  flamejet: [{ loops: true, span: 2.2, reach: 4.5, ahead: true, note: 'A steady stream of fire forwards, for breath, a trap or a machine.' }, (P, t) => {
    const g = going(P, t, 0.2, 0.15), L = P.L; for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 5, n = curve(22, (k) => { const z = 0.1 + k * L * 0.72, r = 0.02 + 0.16 * k + 0.05 * Math.sin(k * 21 - t * 26 + i * 2.2) * k ** 0.5; return [Math.sin(a + k * 3) * r, 0.75 + Math.cos(a + k * 3) * r + 0.1 * k * k, z]; }); for (let q = 0; q < 11; q++) for (let c = 0; c < 3; c++) { const x = points[q * 3 + c]; points[q * 3 + c] = points[(n - 1 - q) * 3 + c]; points[(n - 1 - q) * 3 + c] = x; } P.ribbon('fire', points, n, 0.42 * g, 0.09 * g, P.tone, 0.95 * g, P.seed + i * 5); }
    stream(P, t, 84, 0.55, 'blaze', (p) => { p.from(0, 0.75, 0.15).cone(R(1.7, 2.6) * L, 0.15).fall(-1.2, 1.6).size(0.1, R(0.3, 0.66) * L * 0.21).last(R(0.36, 0.55)).paint(P.tone); p.warm = 0.62; p.soft = 0.02; p.hold = 0.6; });
    stream(P, t, 60, 0.6, 'spark', (p) => p.from(0, 0.75, 0.2).cone(R(1.5, 2.6) * L, 0.22).fall(3, 1.4).size(0.018, 0.006).last(R(0.3, 0.6)).paint(AMBER)); P.sprite('ember', 0, 0.75, 0.15, 0.2 * g, 0.2 * g, '#ffc070', 0.9 * g); P.glow(0, 0.8, L * 0.4, 1.5, '#ff8c38', 0.34 * g); P.shine(0, 1, L * 0.45, '#ff8a36', 30 * g * flicker(t)); P.bend('heat', 0, 1.1, L * 0.5, 1.1, 0.9 * g); P.mark('char', 0, L * 0.72, 0.9, '#000', { age: 0.12, fade: 0.8 * clamp(t * 1.5) * g });
  }],
  firewall: [{ loops: true, span: 2.6, note: 'A wall of flames across the way. It rises from the ground and burns down again.' }, (P, t) => {
    const g = going(P, t, 0.8, 0.7); for (let i = 0; i < 11; i++) { const x = (i - 5) * 0.46, h = (1.1 + 1.1 * pick(P.seed, i)) * out(clamp(g * 1.6 - Math.abs(i - 5) * 0.1)); if (h > 0.05) P.sprite('flame', x, 0, (pick(P.seed, i, 2) - 0.5) * 0.35, 0.5 + 0.25 * pick(P.seed, i, 3), h, P.tone, 0.95, 0, P.seed + i * 2.9); }
    P.mark('magma', 0, 0, 2.7, P.tone, { long: 0.75, k: g, age: 0.1, fade: g }); stream(P, t, 34, 1.7, 'ember', (p) => { p.from(R(-2.4, 2.4), 0.6, R(-0.2, 0.2)).push(R(-0.2, 0.2), R(1.2, 2.6), 0).fall(-0.3, 0.7).size(R(0.015, 0.035), 0.006).last(R(0.8, 1.7)).paint(AMBER); p.sway = 0.2; });
    stream(P, t, 7, 2.4, 'puff', (p) => { p.from(R(-2, 2), 1.7, 0).push(0, R(0.8, 1.2), 0).fall(0, 0.3).size(0.25, R(0.55, 0.8)).last(R(1.5, 2.4)).paint('#5f5652', 0.36); p.soft = 0.4; p.hold = 0.2; }); for (const x of [-1.5, 0, 1.5]) P.glow(x, 0.8, 0, 1.7, '#ff8c38', 0.2 * g); P.shine(0, 1.2, 0.5, '#ff8a36', 34 * g * flicker(t)); P.bend('heat', 0, 1.9, 0, 2.2, 0.9 * g);
  }],
  firering: [{ long: 2.2, span: 3, note: 'A ring of flame that runs outwards from whoever makes it. The middle stays open.' }, (P, t) => {
    const k = clamp(t / 0.75), r = 0.4 + 2.6 * out(k, 2), g = 1 - ramp(0.5, 1.1, t); if (g > 0) { P.sheet('tube', 'fire', 0, 0, 0, [r, 1.05 * hump(0.12 + 0.88 * k) + 0.2, r], { a: 1, b: 1.16, color: P.tone, more: 12, k: 0.35 + 0.65 * (1 - g), fade: 0.6 * g }); for (let i = 0; i < 34; i++) { const a = ((i + 0.6 * pick(i, 1)) / 34) * TAU + P.seed; P.sprite('flame', Math.sin(a) * r, 0, Math.cos(a) * r, 0.32 + 0.32 * pick(i, 2), (0.6 + 1.1 * pick(i, 3)) * g * Math.min(1, 0.4 + k), P.tone, g, 0, P.seed + i); } }
    flash(P, t, 0, 0.5, 0, 1.2, '#ffd090', 0.12); hoop(P, t, 3.2, '#ffd9a0', 0.4, 0.8, 0.8); burst(P, t, 60, 'spark', (p, i) => { const q = R(0, 0.6), a = R(0, TAU), rr = 0.4 + 2.6 * out(q / 0.75, 2); p.from(0, 0.2, 0).round(R(1, 3), R(1.5, 4), rr, a).fall(9, 1, true).last(R(0.3, 0.7), q).size(0.022, 0.006).paint(AMBER); });
    burst(P, t - 0.3, 14, 'puff', (p, i, n) => { p.from(0, 0.4, 0).round(R(0.2, 0.8), R(0.5, 1), 2.4, (i / n) * TAU).fall(0, 0.8).size(0.2, R(0.4, 0.6)).last(R(0.8, 1.5), R(0, 0.3)).paint('#6a5f59', 0.38); p.soft = 0.2; }); P.mark('char', 0, 0, 3 * out(k), '#000', { age: 0.1 + t * 0.3, fade: 0.7 * (1 - ramp(1, 2.2, t)) }); P.shine(0, 0.8, 0, '#ff8a36', 40 * g);
  }],
  meteor: [{ long: 5.4, span: 3.4, tall: 6, note: 'Falls out of the sky with a tail of fire. The burnt ring shows early where it will land.' }, (P, t) => {
    const way = 0.95, from = [-3.4, 9, -2.6]; if (t < way) { const k = into(t / way, 1.35), x = from[0] * (1 - k), y = 0.3 + from[1] * (1 - k), z = from[2] * (1 - k); P.solid('rock', 'rock', x, y, z, 0.42, 0.42, 0.42, '#5a4a42', t * 7, t * 4, 0, 1); P.sprite('blaze', x, y, z, 0.72, 0.72, P.tone, 0.9, 0.05, P.seed + t * 4, 0, 0.1); P.glow(x, y, z, 2.4, '#ff9a40', 0.5); P.shine(x, y, z, '#ff8c38', 34); }
    if (t < way + 0.3) { const a = Math.max(0, t - 0.34), n = curve(16, (q) => { const k = into(mix(a, Math.min(t, way), q) / way, 1.35); return [from[0] * (1 - k), 0.3 + from[1] * (1 - k), from[2] * (1 - k)]; }); P.ribbon('fire', points, n, 0.1, 0.72, P.tone, 1, P.seed); }
    burst(P, t, 34, 'puff', (p, i, n) => { const q = (i + R()) / n, k = into(q, 1.35); p.last(R(0.9, 1.8), q * way).from(from[0] * (1 - k), 0.3 + from[1] * (1 - k), from[2] * (1 - k)).ball(0.4).fall(0, 1).size(0.25, R(0.4, 0.65)).paint('#61564f', 0.5); p.soft = 0.12; p.hold = 0.3; }); if (t < way) P.mark('aim', 0, 0, 1.7, '#ff7a3a', { k: t / way, fade: 0.85 });
    const u = t - way; if (u >= 0) { blast(P, u, 1.3, { rubble: 1.8, tone: P.tone }); P.mark('magma', 0, 0, 2.3, P.tone, { age: clamp(u / 3.2), k: out(u / 0.25), fade: 1 - ramp(3.2, 4.4, u) }); if (u < 0.6) P.shake(1 - u / 0.6); burst(P, u, 9, 'rock', (p, i, n) => { p.from(0, 0, 0).round(0, 0, R(0.9, 1.35), ((i + R(0, 0.6)) / n) * TAU).size(R(0.16, 0.34), 0.2).last(R(3.4, 4.2)).paint('#5f5049', 1, 'rock'); p.spin = 0; p.warm = 0.8; }); }
  }],
  firestorm: [{ loops: true, span: 1.7, tall: 3.6, note: 'A whirlwind of fire. It can wander: move it and it leans after itself.' }, (P, t) => {
    const g = going(P, t, 0.7, 0.8); P.sheet('tube', 'fire', 0, 0, 0, [0.9 * g, 3.2 * g, 0.9 * g], { a: 0.3, b: 1.5, c: -0.4, d: 5, turn: [0, -t * 5, 0], more: 4, color: P.tone, fade: 0.85, k: 0.12 });
    for (let i = 0; i < 7; i++) { const a0 = i * 0.898 - t * (6.5 + (i % 3)), high = 2.3 + 1.1 * pick(i, 1), n = curve(26, (k) => { const q = 1 - k, a = a0 - q * 5.2, r = (0.24 + 1.05 * q ** 1.8) * (1 + 0.12 * Math.sin(t * 5 + i)); return [Math.sin(a) * r * g, 0.05 + q * high * g, Math.cos(a) * r * g]; }); P.ribbon('fire', points, n, 0.42, 0.2, i % 3 ? P.tone : '#ff6a18', g, P.seed + i * 4); }
    stream(P, t, 52, 1.3, 'ember', (p) => { p.from(R(0.3, 0.6), 0.1, 0).push(R(0.2, 0.7), R(1.8, 3.4), 0).size(R(0.02, 0.045), 0.008).last(R(0.8, 1.3)).paint(AMBER); p.swirl = -R(5, 8); }); stream(P, t, 12, 1.6, 'puff', (p) => { p.from(R(0.5, 0.8), 2.4, 0).push(0.5, R(0.6, 1.4), 0).size(0.25, R(0.5, 0.75)).last(R(1, 1.6)).paint('#574d48', 0.45); p.swirl = -4; p.soft = 0.3; });
    stream(P, t, 16, 0.9, 'puff', (p) => { p.from(R(0.5, 1.1), 0.1, 0).push(0.6, 0.2, 0).size(0.12, R(0.25, 0.4), 0.8).last(R(0.5, 0.9)).paint('#bfa98a', 0.42); p.swirl = -5; }); P.mark('char', 0, 0, 1, '#000', { age: 0.05, fade: 0.8 * g }); P.glow(0, 1.4, 0, 2.4, '#ff8c38', 0.3 * g); P.shine(0, 1.6, 0, '#ff8a36', 40 * g * flicker(t)); P.bend('heat', 0, 2.2, 0, 1.7, g);
  }],
  eruption: [{ long: 5, span: 2.4, tall: 3.4, note: 'The ground glows, cracks open and throws up molten stone.' }, (P, t) => {
    const u = t - 0.75, k = clamp(t / 0.75); P.mark('magma', 0, 0, 2.1, P.tone, { k: t < 0.75 ? 0.75 * k : 1, age: 0.05 + ramp(1.8, 4.6, t) * 0.95, fade: 1 - ramp(4.2, 5, t) }); if (t < 0.75) P.shake(0.25 * k); P.shine(0, 0.6, 0, '#ff7a2c', (t < 0.75 ? 12 * k : 46 * (1 - ramp(0.4, 2.4, u))));
    if (u >= 0) { flash(P, u, 0, 0.3, 0, 1.6, '#ffc070', 0.15); if (u < 0.5) P.shake(0.7 * (1 - u * 2)); burst(P, u, 46, 'rock', (p) => { const a = R(0, TAU); p.from(0, 0.05, 0).round(R(0.2, 2.1), R(4.5, 8.4), 0.12, a).fall(12, 0.15, true).size(R(0.05, 0.14), 0.05, 1).last(R(1.3, 2.1), R(0, 0.75)).paint('#4a3830', 1, 'rock'); p.warm = 1.5; p.spin = 8; });
      burst(P, u, 16, 'blaze', (p) => { p.from(0, 0.2, 0).round(R(0.1, 0.9), R(3, 6.4), 0.1).fall(4, 1.4).size(0.2, R(0.4, 0.7)).last(R(0.5, 1), R(0, 0.65)).paint(P.tone); p.soft = 0.02; }); burst(P, u, 60, 'spark', (p) => p.from(0, 0.1, 0).round(R(0.3, 3), R(4, 9), 0.1).fall(11, 0.4, true).size(0.028, 0.008).last(R(0.8, 1.5), R(0, 0.8)).paint(AMBER)); burst(P, u - 0.3, 12, 'puff', (p) => { p.from(0, 1.6, 0).round(R(0.1, 0.6), R(1, 2.2), 0.3).fall(-0.1, 0.8).size(0.4, R(0.8, 1.2)).last(R(1.6, 2.8), R(0, 0.6)).paint('#574d49', 0.55); p.soft = 0.3; p.warm = 0.15; p.hold = 0.25; }); hoop(P, u, 2.4, '#ffcf98', 0.35, 0.8, 0.7); }
  }],
  fireworks: [{ long: 3.4, span: 2.4, tall: 5, second: '#7ad7ff', note: 'A rocket goes up and opens into two rings of falling light. For a feast or a homecoming.' }, (P, t) => {
    const way = 0.75, top = 3.9; if (t < way + 0.25) { const a = Math.max(0, t - 0.28), n = curve(12, (q) => { const k = out(mix(a, Math.min(way, t), q) / way, 2); return [Math.sin(k * 9) * 0.06, 0.1 + k * top, 0]; }); P.ribbon('light', points, n, 0.004, 0.05, '#ffd9a0', 1 - ramp(way, way + 0.25, t)); }
    burst(P, t, 24, 'ember', (p, i, n) => { const q = (i + R()) / n; p.last(R(0.3, 0.7), q * way).from(0, 0.1 + out(q, 2) * top, 0).ball(0.3).fall(2, 1).size(0.02, 0.005).paint(AMBER); }); const u = t - way, y = 0.1 + top; if (u < 0) return; flash(P, u, 0, y, 0, 1.2, '#ffffff', 0.14); flare(P, u, 0, y, 0, P.tone, 60, 0.9);
    burst(P, u, 90, 'spark', (p) => { p.from(0, y, 0).ball(R(4.6, 5.2)).fall(1.7, 2.1).size(0.036, 0.012).last(R(1.3, 2)).paint(P.tone); p.tail = 0.12; p.hold = 0.5; }); burst(P, u, 50, 'spark', (p) => { p.from(0, y, 0).ball(R(2.4, 2.8)).fall(1.5, 1.9).size(0.03, 0.01).last(R(1.1, 1.7)).paint(P.second); p.tail = 0.1; p.hold = 0.5; });
    burst(P, u - 0.75, 60, 'glint', (p) => { p.from(0, y - 0.5, 0).ball(0.4, R(1.6, 2.3)).fall(0.8, 1).size(R(0.06, 0.13), 0.02).last(R(0.15, 0.4), R(0, 0.9)).paint('#fff2d0'); p.spin = 0; }); burst(P, u, 7, 'puff', (p) => { p.from(0, y, 0).ball(0.7).fall(0, 1.4).size(0.3, R(0.5, 0.8)).last(R(1, 1.7)).paint('#cfc8c4', 0.22); });
  }],
  wisp: [{ loops: true, span: 0.7, tone: '#62d8ff', near: true, note: 'A cold little flame that drifts. Any colour: it burns in the tint you give it.' }, (P, t) => {
    const g = going(P, t, 0.5), x = Math.sin(t * 0.9) * 0.16, y = 0.55 + Math.sin(t * 1.4) * 0.09, z = Math.cos(t * 0.7) * 0.12; P.sprite('flame', x, y - 0.16, z, 0.2 * g, 0.72 * g, P.tone, g, 0, P.seed); P.sprite('ember', x, y, z, 0.13 * g, 0.13 * g, P.tone, g); P.glow(x, y, z, 1, P.tone, 0.45 * g); P.shine(x, y, z, P.tone, 7 * g); stream(P, t, 14, 1.2, 'ember', (p, i, born) => { p.from(Math.sin(born * 0.9) * 0.16, 0.6, Math.cos(born * 0.7) * 0.12).round(R(0.05, 0.25), R(0.2, 0.6), 0.05).size(R(0.012, 0.028), 0.004).last(R(0.6, 1.2)).paint(P.tone); p.sway = 0.12; });
  }],
};
for (const e of Object.values(fire)) e[0].tone ??= FIRE;
