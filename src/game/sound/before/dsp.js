// The parts that sounds are made of: tones, filtered noise, struck things, grains and voices, as plain sums over lists of
// numbers. No browser and no Three.js here, so the tests can make every sound and measure it. recipes.js puts them together.

export const RATE = 32000; // samples a second: enough for a crisp hiss, and a third less work than usual
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** A repeatable stream of numbers from 0 to 1, with a few helpers. */
export function dice(seed) {
  let s = (seed * 2654435761) >>> 0 || 1; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  for (let i = 0; i < 4; i++) r(); r.range = (a, b) => a + r() * (b - a); r.pick = (l) => l[Math.floor(r() * l.length)]; return r;
}
export const empty = (seconds) => new Float32Array(Math.ceil(seconds * RATE));
/** A value that may be a number, a list of points spread evenly over the time, or a function of 0..1. */
const at = (v, k) => { if (typeof v === 'number') return v; if (typeof v === 'function') return v(k); const x = clamp(k) * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x)), f = x - i; return v[i] + (v[i + 1] - v[i]) * f; };
/** Loudness over time: up in `up` seconds, then falling away; `fall` is how many seconds until a third is left. */
const shape = (t, dur, up, fall, hold) => (t < up ? t / up : t < up + hold ? 1 : Math.exp(-(t - up - hold) / fall)) * Math.min(1, (dur - t) / Math.min(0.012, dur * 0.2));

const WAVES = {
  sine: Math.sin, tri: (p) => (2 / Math.PI) * Math.asin(Math.sin(p)),
  soft: (p) => Math.sin(p) + 0.35 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p), hollow: (p) => Math.sin(p) + 0.3 * Math.sin(3 * p) + 0.1 * Math.sin(5 * p),
  saw: (p) => { let v = 0; for (let n = 1; n < 9; n++) v += Math.sin(n * p) / n; return v * 0.6; },
};
/** A tone. `freq` may glide. `fm`: [ratio, depth, seconds until the depth is a third]. `vib`: [times a second, share]. */
export function tone(out, { from = 0, dur = 0.3, freq = 440, amp = 0.5, up = 0.004, fall = dur * 0.3, hold = 0, wave = 'sine', vib = null, fm = null, trem = null }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), w = WAVES[wave]; let p = 0, q = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, k = t / dur; let f = at(freq, k); if (vib) f *= 1 + vib[1] * Math.sin(TAU * vib[0] * t); p += (TAU * f) / RATE; let x = p;
    if (fm) { q += (TAU * f * fm[0]) / RATE; x += fm[1] * Math.exp(-t / fm[2]) * Math.sin(q); }
    out[i0 + i] += w(x) * at(amp, k) * shape(t, dur, up, fall, hold) * (trem ? 1 - trem[1] * (0.5 + 0.5 * Math.sin(TAU * trem[0] * t)) : 1);
  }
  return out;
}
/** A filter that lets one band through (or everything below, or above). The place may move at any time. */
export function sieve(kind = 'band') {
  let a = 0, b = 0; return (x, freq, q) => {
    const g = Math.tan(Math.PI * clamp(freq, 20, RATE * 0.45) / RATE), k = 1 / q, d = 1 / (1 + g * (g + k)), v1 = d * (a + g * (x - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b;
    return kind === 'band' ? v1 * k : kind === 'low' ? v2 : x - k * v1 - v2;
  };
}
/** Hiss through a filter. `color`: white, pink (softer) or brown (a rumble). */
export function hiss(out, { from = 0, dur = 0.3, freq = 1000, q = 1, amp = 0.5, up = 0.004, fall = dur * 0.3, hold = 0, kind = 'band', color = 'white', seed = 1, flutter = null }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), r = dice(seed), f = sieve(kind); let b0 = 0, b1 = 0, b2 = 0, br = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, k = t / dur; let x = r() * 2 - 1;
    if (color === 'pink') { b0 = 0.99765 * b0 + x * 0.099046; b1 = 0.963 * b1 + x * 0.2965164; b2 = 0.57 * b2 + x * 1.0526913; x = (b0 + b1 + b2 + x * 0.1848) * 0.3; } else if (color === 'brown') { br = (br + 0.03 * x) / 1.005; x = br * 6; }
    out[i0 + i] += f(x, at(freq, k), q) * at(amp, k) * shape(t, dur, up, fall, hold) * (flutter ? 1 - flutter[1] * (0.5 + 0.5 * Math.sin(TAU * flutter[0] * t + Math.sin(t * 7.1) * 2)) : 1);
  }
  return out;
}
/** Something struck that rings on: wood, stone, metal, ice or a bell, by its partials. `ratios` and how loud (`amps`) and long (`falls`, seconds) each is. */
export function struck(out, { from = 0, freq = 400, ratios = [1], amps = null, falls = 0.2, amp = 0.5, wobble = 0 , seed = 1 }) {
  const i0 = Math.floor(from * RATE), r = dice(seed);
  ratios.forEach((m, j) => {
    const f = freq * m * (1 + wobble * (r() - 0.5)), fall = Array.isArray(falls) ? falls[j] : falls / (1 + 0.55 * j); if (f > RATE * 0.45) return;
    const w = (TAU * f) / RATE, d = Math.exp(-1 / (fall * RATE)), c = 2 * d * Math.cos(w), n = Math.min(out.length - i0, Math.floor(fall * 7 * RATE)); let y1 = 0, y2 = -Math.sin(w) / d * (amps ? amps[j] : 1 / (1 + j * 0.7)) * amp;
    for (let i = 0; i < n; i++) { const y = c * y1 - d * d * y2; y2 = y1; y1 = y; out[i0 + i] += y * Math.min(1, i / 24) * Math.min(1, (n - i) / 200); }
  });
  return out;
}
export const WOOD = [1, 2.57, 4.1, 6.3], STONE = [1, 1.83, 2.94, 4.4, 6.1], METAL = [1, 2.76, 5.4, 8.93], ICE = [1, 1.51, 2.32, 3.17, 4.53, 5.9], BELL = [0.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.1], GLASS = [1, 2.32, 4.25, 6.63];
/** Many small sounds after each other: rain, embers, rubble. `make(out, second, dice, share of the way)` adds one. */
export function grains(out, { from = 0, dur = 1, count = 20, seed = 1, crowd = null }, make) { const r = dice(seed); for (let i = 0; i < count; i++) { let k = r(); if (crowd) k = crowd(k); make(out, from + k * dur, r, k); } return out; }
/** A plucked string. */
export function pluck(out, { from = 0, freq = 330, dur = 1, amp = 0.5, bright = 0.5, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), len = Math.max(2, Math.round(RATE / freq)), line = new Float32Array(len), r = dice(seed); let last = 0; for (let i = 0; i < len; i++) { last = last * (1 - bright) + (r() * 2 - 1) * bright; line[i] = last; }
  for (let i = 0; i < n; i++) { const j = i % len, v = line[j]; line[j] = (v + line[(j + 1) % len]) * 0.4985; out[i0 + i] += v * amp * Math.min(1, i / 40, (n - i) / 400); } return out;
}
/** The voice of a creature: a buzzing source through the shape of a mouth. `pitch`: points over the time. `mouth`: [[place, width, how loud], ...], places may move. `rough`: [times a second, share]. */
export function voice(out, { from = 0, dur = 0.4, pitch = [220, 260, 200], mouth = [[600, 4, 1], [1500, 6, 0.6]], amp = 0.5, breath = 0.12, rough = null, jitter = 0.01, up = 0.02, fall = dur, hold = 0, buzz = 10, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), r = dice(seed), f = mouth.map(() => sieve('band')); let p = 0, j = 0, x0 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, k = t / dur; if (i % 160 === 0) j = r() * 2 - 1; const hz = at(pitch, k) * (1 + jitter * j); p += (TAU * hz) / RATE; let s = 0; const most = Math.min(buzz, Math.floor((RATE * 0.45) / hz)); for (let m = 1; m <= most; m++) s += Math.sin(m * p) / m;
    x0 = s * 0.6 + (r() * 2 - 1) * breath; if (rough) x0 *= 1 - rough[1] * (0.5 + 0.5 * Math.sin(TAU * rough[0] * t + 1.5 * j)); let y = 0; for (let m = 0; m < mouth.length; m++) y += f[m](x0, at(mouth[m][0], k), mouth[m][1]) * mouth[m][2];
    out[i0 + i] += y * at(amp, k) * shape(t, dur, up, fall, hold) * Math.min(1, (dur - t) / Math.min(0.05, dur * 0.3));
  }
  return out;
}
/** Louder and rounder, as if pushed too far. */
export const push = (out, k = 2) => { for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k); return out; };
/** Everything above `freq` gets quieter. */
export const dull = (out, freq, q = 0.7) => { const f = sieve('low'); for (let i = 0; i < out.length; i++) out[i] = f(out[i], freq, q); return out; };
export const thin = (out, freq, q = 0.7) => { const f = sieve('high'); for (let i = 0; i < out.length; i++) out[i] = f(out[i], freq, q); return out; };
/** The same again, later and quieter. */
export const echo = (out, seconds, k, times = 3) => { const d = Math.floor(seconds * RATE), was = out.slice(); for (let n = 1; n <= times; n++) for (let i = d * n; i < out.length; i++) out[i] += was[i - d * n] * k ** n; return out; };
/** As loud as `peak` at the loudest, with silent ends. */
export function done(out, peak = 0.8) { let m = 1e-6; for (let i = 0; i < out.length; i++) m = Math.max(m, Math.abs(out[i])); const k = peak / m, n = Math.min(out.length >> 1, 160); for (let i = 0; i < out.length; i++) out[i] *= k * Math.min(1, (out.length - 1 - i) / n); return out; }
/** Makes the end run into the beginning: it can go round for ever. The list gets shorter by `cross` seconds. */
export function round(out, cross = 0.5, peak = 0.5) { const c = Math.floor(cross * RATE), n = out.length - c, r = out.slice(0, n); for (let i = 0; i < c; i++) { const k = i / c; r[i] = out[i] * Math.sqrt(k) + out[n + i] * Math.sqrt(1 - k); } let m = 1e-6; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(r[i])); for (let i = 0; i < n; i++) r[i] *= peak / m; return r; }
export { TAU, clamp };
