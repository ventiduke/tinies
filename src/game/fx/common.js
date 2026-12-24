// Small things many effects need: sparks, dust, a flash, a ring of pressure, scorched earth.

import { R, burst, clamp, mix, out, ramp } from './bits.js';

/** Sparks that fall, bounce and die. */
export function sparks(P, t, n, x, y, z, away, up, color = '#ffa040', { life = 0.6, wide = 0.026, drag = 0.9, pull = 11, open = 0, tail = 0.045 } = {}) {
  burst(P, t, n, 'spark', (p) => p.from(x, y, z).round(R(0.35, 1.1) * away, R(0.3, 1.15) * up, open).fall(pull, drag, true).size(R(0.6, 1.1) * wide, 0.006).last(R(0.5, 1.2) * life).paint(color).tail = tail);
}
/** Sparks in every direction, for things that happen in the air. */
export function spray(P, t, n, x, y, z, speed, color, { life = 0.5, wide = 0.024, drag = 2.2, pull = 4, tail = 0.05, shape = 'spark' } = {}) {
  burst(P, t, n, shape, (p) => p.from(x, y, z).ball(R(0.35, 1.1) * speed).fall(pull, drag).size(R(0.6, 1.1) * wide, 0.006).last(R(0.5, 1.2) * life).paint(color).tail = tail);
}
export function flash(P, t, x, y, z, size, color, long = 0.14, near = 0.4) { if (t < 0 || t > long) return; const k = t / long; P.sprite('flash', x, y, z, size * (0.6 + 0.4 * out(k)), size * (0.6 + 0.4 * out(k)), color, 1 - k * k, k, P.seed, P.seed, near); P.glow(x, y, z, size * 1.3, color, 0.7 * (1 - k), near); }
/** Dust rolling outwards over the ground, thin in the middle. */
export function dust(P, t, n, r, color = '#cdb797', { up = 0.35, life = 1.1, fade = 0.6, fat = 1, y = 0.1, open = 0.25, warm = 0 } = {}) {
  burst(P, t, n, 'puff', (p, i) => { const big = R() ** 1.6; p.from(0, y * r, 0).round(R(0.7, 3.1) * r, R(0.1, 1) * up * r, open * r, ((i + R(-0.9, 1.7)) / n) * 6.283).fall(-0.1, 3).size(0.12 * r * fat, mix(0.24, 0.68, big) * r * fat, R(0.45, 0.75)).last(R(0.5, 1.15) * life).paint(color, fade); p.warm = warm; p.hold = 0.25; });
  burst(P, t, n * 1.5, 'jet', (p) => { p.from(0, 0.06 * r, 0).round(R(0.8, 3) * r, R(0.3, 1.5) * r, open * r).fall(7, 1.4).size(R(0.008, 0.016) * r, 0.004).last(R(0.25, 0.6)).paint(color, 0.8); p.tail = 0.03; });
}
/** A ring of pressure running over the ground, and the air bending with it. */
export function hoop(P, t, r, color = '#ffffff', long = 0.35, fade = 0.9, bends = 0) { if (t < 0 || t > long) return; const k = t / long, e = out(k); P.mark('ring', 0, 0, 0.1 + r * e, color, { fade: fade * (1 - k), age: k }); if (bends) P.bend('shock', 0, 0.3, 0, r * 1.15 * e, bends * (1 - k), k); }
export function scorch(P, t, r, long = 5, heat = 1) { if (t < 0 || t > long) return; P.mark('char', 0, 0, 1.12 * r * (0.75 + 0.25 * out(t / 0.2)), '#000000', { age: clamp(t / 2.6 / Math.max(0.1, heat)), fade: 1 - ramp(long * 0.55, long, t) }); }
/** Stones thrown up. `hot` ones glow until they cool. */
export function stones(P, t, n, away, up, size, color = '#8b8078', { open = 0.2, life = 1.4, hot = 0, stuff = 'rock', shape = 'rock', y = 0.1, spin = 9, pull = 14 } = {}) {
  burst(P, t, n, shape, (p) => { p.from(0, y, 0).round(R(0.35, 1.1) * away, R(0.45, 1.1) * up, open).fall(pull, 0.3, true).size(R(0.45, 1.2) * size, size * 0.7).last(R(0.75, 1.1) * life).paint(color, 1, stuff); p.spin = spin; p.warm = hot; });
}
/** Light thrown on everything near, dying down. */
export function flare(P, t, x, y, z, color, power, long) { if (t >= 0 && t < long) P.shine(x, y, z, color, power * (1 - t / long) ** 2); }
