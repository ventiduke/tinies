// The parts that sounds are made of, as plain sums over lists of numbers. They follow what really makes the noise: a blow is a
// short press, then the ring of the material; water is air bubbles that ring; fire laps, hisses and snaps; a throat opens and
// closes unevenly. Clean tones, slides and wobbles are left out on purpose: they sound like a cartoon.
// No browser and no Three.js here, so the tests can make every sound and measure it. recipes.js puts them together.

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
/** Loudness over time: up in `up` seconds, `hold`, then falling away; `fall` is how many seconds until a third is left. */
const shape = (t, dur, up, fall, hold) => (t < up ? t / up : t < up + hold ? 1 : Math.exp(-(t - up - hold) / fall)) * Math.min(1, (dur - t) / Math.min(0.02, dur * 0.3));

/** Something that changes slowly and unevenly, as wind does: seconds -> 0..1, mostly near the middle. `every`: seconds for one turn. */
export function drift(seed, every = 2) {
  const r = dice(seed), v = Array.from({ length: 256 }, () => r()), one = (t) => { const i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f); return v[i & 255] * (1 - k) + v[(i + 1) & 255] * k; };
  return (t) => { const x = Math.max(0, t / every); return one(x) * 0.6 + one(x * 2.7 + 31) * 0.27 + one(x * 6.1 + 77) * 0.13; };
}
/** A filter that lets one band through, or everything below, or above. `set` is slow and `run` is quick. */
export function filter(kind = 'band', freq = 1000, q = 0.7) {
  let a = 0, b = 0, g = 0, k = 1, d = 1; const f = {
    set(hz, w) { g = Math.tan((Math.PI * clamp(hz, 20, RATE * 0.45)) / RATE); k = 1 / w; d = 1 / (1 + g * (g + k)); return f; },
    run(x) { const v1 = d * (a + g * (x - b)), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; return kind === 'band' ? v1 * k : kind === 'low' ? v2 : x - k * v1 - v2; },
  }; return f.set(freq, q);
}
/** Hiss without a filter: white (sharp), pink (like air) or brown (a rumble). */
export function noise(color, seed) {
  const r = dice(seed); let a = 0, b = 0, c = 0; if (color === 'white') return () => r() * 2 - 1;
  if (color === 'brown') return () => { a = (a + 0.03 * (r() * 2 - 1)) / 1.005; return a * 6; };
  return () => { const x = r() * 2 - 1; a = 0.99765 * a + x * 0.099046; b = 0.963 * b + x * 0.2965164; c = 0.57 * c + x * 1.0526913; return (a + b + c + x * 0.1848) * 0.3; };
}
/** One burst of filtered hiss. */
export function hiss(out, { from = 0, dur = 0.3, freq = 1000, q = 0.7, amp = 0.5, up = 0.003, fall = dur * 0.3, hold = 0, kind = 'band', color = 'pink', seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), x = noise(color, seed), f = filter(kind);
  for (let i = 0; i < n; i++) { const t = i / RATE, k = t / dur; if (i % 16 === 0) f.set(at(freq, k), at(q, k)); out[i0 + i] += f.run(x()) * at(amp, k) * shape(t, dur, up, fall, hold); } return out;
}
/** Moving air: a few bands of hiss, each of which swells and wanders by itself. bands: [[Hz, width, how loud, seconds for a turn], ...].
 *  `uneven`: how much louder the loud moments are. `env`: loudness over the whole time. */
export function air(out, { from = 0, dur = 1, bands, amp = 0.5, color = 'pink', uneven = 1.5, wander = 0.35, env = 1, up = 0.01, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE));
  bands.forEach(([hz, q, loud, every], j) => {
    const x = noise(color, seed + j * 17), f = filter('band'), a = drift(seed + j * 23 + 5, every), m = drift(seed + j * 29 + 11, every * 1.3); let v = 0, to = 0;
    for (let i = 0; i < n; i++) { if (i % 32 === 0) { const t = i / RATE, k = t / dur; f.set(hz * (1 + wander * 2 * (m(t) - 0.5)), q); to = amp * loud * at(env, k) * (a(t) * 1.6) ** uneven * Math.min(1, t / up, (dur - t) / Math.min(0.02, dur * 0.3)); } v += (to - v) * 0.03; out[i0 + i] += f.run(x()) * v; }
  }); return out;
}
/** Air cut by something that swings past: loudest and highest where it is fastest. */
export function swish(out, { from = 0, dur = 0.3, lo = 200, hi = 1200, amp = 0.6, q = 1.1, peak = 0.45, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), x = noise('pink', seed), f = filter('band'), g = filter('band'), d = drift(seed + 3, 0.03); let v = 0, to = 0;
  for (let i = 0; i < n; i++) { if (i % 16 === 0) { const k = i / n, s = Math.sin(Math.PI * k ** (Math.log(0.5) / Math.log(peak))) ** 2, hz = lo + (hi - lo) * s; f.set(hz, q); g.set(hz * 2.3, 0.7); to = amp * s ** 1.3 * (0.65 + 0.7 * d(i / RATE)); } v += (to - v) * 0.02; const w = x(); out[i0 + i] += (f.run(w) + 0.35 * g.run(w)) * v; } return out;
}

/** What things are made of. `parts`: where its own tones lie. `fall`: how long the lowest rings, `damp`: how much sooner the high ones stop,
 *  `press`: seconds the blow lasts, `hard`: how sharp the touch is (Hz), `grit`: how much of it is noise. */
const MATTER = {
  wood: { parts: [1, 1.51, 2.18, 2.9, 3.74, 4.6, 5.9, 7.4], fall: 0.034, damp: 0.55, press: 0.0009, hard: 2400, grit: 0.55 },
  shell: { parts: [1, 1.43, 2.3, 3.1, 4.4, 5.7], fall: 0.018, damp: 0.5, press: 0.0006, hard: 3400, grit: 0.7 },
  stone: { parts: [1, 1.36, 1.9, 2.47, 3.2, 4.3, 5.6, 7.1, 8.9], fall: 0.014, damp: 0.25, press: 0.0004, hard: 4600, grit: 1 },
  metal: { parts: [1, 1.41, 1.93, 2.76, 3.4, 4.1, 5.4, 6.9, 8.9, 11.2], fall: 0.24, damp: 0.5, press: 0.0003, hard: 5600, grit: 0.4 },
  crystal: { parts: [1, 1.7, 2.32, 3.4, 4.25, 5.6, 6.63, 8.2], fall: 0.07, damp: 0.35, press: 0.0002, hard: 8000, grit: 0.5 },
  flesh: { parts: [1, 1.7, 2.6], fall: 0.02, damp: 1, press: 0.004, hard: 650, grit: 1.6 },
  earth: { parts: [1, 1.6, 2.3], fall: 0.016, damp: 1, press: 0.005, hard: 420, grit: 1.9 },
};
/** A blow on something: a short press, the ring of the material, and the noise of the touch. No two are alike. */
export function knock(out, { from = 0, what = 'wood', freq = 300, amp = 0.5, long = 1, sharp = 1, seed = 1 }) {
  const M = MATTER[what], r = dice(seed), i0 = Math.floor(from * RATE), len = Math.max(3, Math.round(M.press * RATE)), push = new Float32Array(len); let sum = 0;
  for (let i = 0; i < len; i++) sum += push[i] = Math.sin((Math.PI * (i + 0.5)) / len) * (0.7 + 0.6 * r());
  M.parts.forEach((part, j) => {
    const hz = freq * part * (1 + (j ? 0.09 : 0.03) * (r() - 0.5)), loud = (amp * (0.4 + 0.9 * r())) / (1 + 0.32 * j); if (hz > RATE * 0.44) return;
    const fall = (M.fall * long) / (1 + M.damp * (part - 1)), w = (TAU * hz) / RATE, d = Math.exp(-1 / (fall * RATE)), c = 2 * d * Math.cos(w), b = (Math.sin(w) * loud) / sum, n = Math.min(out.length - i0, Math.floor(fall * 7 * RATE) + len); let y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) { const y = c * y1 - d * d * y2 + (i < len ? push[i] * b : 0); y2 = y1; y1 = y; out[i0 + i] += y * Math.min(1, (n - i) / 100); }
  });
  return hiss(out, { from, dur: 0.02 + M.press * 14, freq: M.hard * sharp, q: 0.6, kind: 'low', color: 'white', amp: amp * M.grit * 0.7, up: M.press * 0.6, fall: 0.0016 + M.press * 2.2, seed: seed + 991 });
}
/** A deep push of air: it starts bright and rolls away into the low. */
export function boom(out, { from = 0, dur = 1, freq = 60, bright = 1200, amp = 0.8, up = 0.004, fall = dur * 0.25, roll = 0, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), x = noise('brown', seed), w = noise('pink', seed + 1), f = filter('low'), g = filter('low'), d = drift(seed + 7, 0.16); let v = 1;
  for (let i = 0; i < n; i++) { const t = i / RATE; if (i % 32 === 0) { const k = Math.exp(-t / (fall * 0.35)); f.set(freq * 2.2 + bright * 0.15 * k, 0.7); g.set(freq * 3 + bright * k, 0.6); v = roll ? 1 - roll + roll * 1.9 * d(t) : 1; } out[i0 + i] += (f.run(x()) * 1.5 + g.run(w()) * 0.8) * amp * v * shape(t, dur, up, fall, 0); } return out;
}

/** Many small sounds one after the other. `make(out, second, dice, share of the way)` adds one. `crowd` moves them towards the start or the end. */
export function grains(out, { from = 0, dur = 1, count = 20, seed = 1, crowd = null }, make) { const r = dice(seed); for (let i = 0; i < count; i++) { let k = r(); if (crowd) k = crowd(k); make(out, from + k * dur, r, k); } return out; }
export const early = (k) => k * k, sooner = (k) => k * k * k;
/** Tiny bits of noise, a few loud and most faint: embers, gravel, dry leaves, sparks, drops on the ground. */
export function bits(out, { from = 0, dur = 1, count = 40, lo = 800, hi = 4000, q = 1.4, fall = 0.004, amp = 0.5, steep = 3, crowd = null, seed = 1 }) {
  return grains(out, { from, dur, count, seed, crowd }, (o, s, r) => {
    const f = filter('band', lo * (hi / lo) ** r(), q), a = amp * (0.12 + r() ** steep), tau = fall * r.range(0.5, 1.6) * RATE, i0 = Math.floor(s * RATE), n = Math.min(o.length - i0, Math.floor(tau * 5)); if (i0 < 0) return;
    for (let i = 0; i < n; i++) o[i0 + i] += f.run(r() * 2 - 1) * a * Math.min(1, i / 12) * Math.exp(-i / tau) * Math.min(1, (n - i) / 20);
  });
}
/** Water: bubbles of air, which ring by their size (millimetres) and get a little higher as they come up. */
export function bubbles(out, { from = 0, dur = 0.5, count = 20, size = [0.7, 4], amp = 0.4, rise = 0.1, crowd = null, seed = 1 }) {
  return grains(out, { from, dur, count, seed, crowd }, (o, s, r) => {
    const mm = size[0] * (size[1] / size[0]) ** (r() ** 1.4), m = mm / 1000, hz = 3 / m, d = 0.13 / m + 0.0072 * m ** -1.5, a = amp * (mm / size[1]) ** 0.7 * (0.1 + r() ** 2), up = rise * r() * d, i0 = Math.floor(s * RATE), n = Math.min(o.length - i0, Math.floor((5 / d) * RATE)); let p = 0; if (i0 < 0 || hz > 13000) return;
    for (let i = 0; i < n; i++) { const t = i / RATE; p += (TAU * hz * (1 + up * t)) / RATE; o[i0 + i] += Math.sin(p) * a * Math.exp(-d * t) * Math.min(1, i / 20, (n - i) / 40); }
  });
}
/** Water thrown about: the slap, the spray, and drops that fall back. */
export function splash(out, { from = 0, amp = 0.6, big = 1, dur = 0.7, seed = 1 }) {
  hiss(out, { from, dur: 0.1 * big, freq: 500, q: 0.5, amp: amp * 0.9, up: 0.004, fall: 0.022 * big, seed }); hiss(out, { from: from + 0.01, dur: dur * 0.8, freq: [3200, 1500], q: 0.45, amp: amp * 0.5, up: 0.03, fall: dur * 0.16, seed: seed + 1 });
  bubbles(out, { from: from + 0.02, dur: dur * 0.45, count: Math.round(26 * big), size: [1.5, 9 * big], amp: amp * 0.7, crowd: early, seed: seed + 2 }); return bubbles(out, { from: from + dur * 0.2, dur: dur * 0.7, count: Math.round(34 * big), size: [0.5, 2.4], amp: amp * 0.3, crowd: early, seed: seed + 3 });
}
/** Fire: it laps, it hisses, it snaps. `big`: 1 a torch, more is deeper. `snap`: how many sparks a second. */
export function flames(out, { from = 0, dur = 1, amp = 0.5, big = 1, env = 1, snap = 9, up = 0.02, seed = 1 }) {
  air(out, { from, dur, bands: [[110 / big, 0.7, 1, 0.13], [360 / big, 0.6, 0.8, 0.09], [950, 0.6, 0.3, 0.07]], amp, uneven: 2.2, wander: 0.5, env, up, seed }); air(out, { from, dur, bands: [[4600, 0.5, 0.16, 0.2]], amp, uneven: 4, env, up, seed: seed + 50 });
  return bits(out, { from, dur: dur * 0.94, count: Math.round(snap * dur), lo: 700, hi: 6500, q: 1.8, fall: 0.0035, amp: amp * 1.1, steep: 4, seed: seed + 60 });
}
/** Electricity: thousands of tiny snaps, thicker and thinner a hundred times a second. */
export function arc(out, { from = 0, dur = 0.3, amp = 0.6, rate = 2600, lo = 1400, hi = 7000, env = [1, 0.5, 0.1], seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), r = dice(seed), f = filter('band', lo, 0.6), g = filter('band', hi, 0.7), d = drift(seed + 1, 0.02); let x = 0;
  for (let i = 0; i < n; i++) { const t = i / RATE, on = Math.abs(Math.sin(TAU * 50 * t)) * (0.3 + 1.4 * d(t)); x = r() < (rate / RATE) * on ? (r() < 0.5 ? -1 : 1) * r() ** 3 * 5 : 0; out[i0 + i] += (f.run(x) + 0.8 * g.run(x)) * amp * at(env, t / dur) * Math.min(1, i / 8, (n - i) / 60); } return out;
}
/** The throat of an animal. It opens and closes unevenly, with breath in it. `pitch`: points over the time. `mouth`: [[place, width, how loud], ...].
 *  `breath`: how much is only air, `rasp`: [times a second, share], `wild`: how often it breaks (0 to 1), `loose`: how unsteady it is. */
export function throat(out, { from = 0, dur = 0.4, pitch = [200, 220, 180], mouth = [[600, 2.5, 1], [1500, 4, 0.5]], amp = 0.5, breath = 0.4, rasp = null, wild = 0.1, loose = 0.05, up = 0.02, hold = dur * 0.3, fall = dur * 0.4, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), r = dice(seed), x = noise('pink', seed + 3), M = mouth.map(() => filter('band')), d = drift(seed + 5, 0.07), e = drift(seed + 9, 0.05); let p = 1, turn = 1, loud = 1, odd = 0, was = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, k = t / dur; if (i % 16 === 0) mouth.forEach(([hz, q], j) => M[j].set(at(hz, k) * (1 + 0.16 * (d(t) - 0.5)), q));
    p += (at(pitch, k) * turn * (1 + 0.1 * (e(t) - 0.5))) / RATE; if (p >= 1) { p -= 1; turn = 1 + loose * (r() * 2 - 1); odd = r() < wild ? 1 - odd : odd; loud = (0.75 + 0.35 * r()) * (odd && Math.floor(i / 7) % 2 ? 0.45 : 1); }
    const o = p < 0.62 ? p / 0.62 : -1, g = o < 0 ? 0 : (2 * o - 3 * o * o) * loud, s = (g + was) * 0.5; was = g;
    let v = s * (1 - breath * 0.6) + x() * breath * (o < 0 ? 0.5 : 1.3); if (rasp) v *= 1 - rasp[1] * (0.5 + 0.5 * Math.sin(TAU * rasp[0] * t + 5 * d(t * 1.7)));
    let y = 0; for (let j = 0; j < M.length; j++) y += M[j].run(v) * mouth[j][2]; out[i0 + i] += y * at(amp, k) * shape(t, dur, up, fall, hold);
  } return out;
}
/** Wings: air pushed `hz` times a second, never quite evenly. */
export function wings(out, { from = 0, dur = 0.4, hz = 30, freq = 420, amp = 0.5, up = 0.03, fall = dur * 0.4, hold = dur * 0.3, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), x = noise('pink', seed), f = filter('band', freq, 0.6), d = drift(seed + 1, 0.12); let p = 0;
  for (let i = 0; i < n; i++) { const t = i / RATE; p += (at(hz, t / dur) * (0.8 + 0.4 * d(t))) / RATE; const s = Math.max(0, Math.sin(TAU * p)); out[i0 + i] += f.run(x()) * s * s * amp * (0.5 + d(t)) * shape(t, dur, up, fall, hold); } return out;
}
/** The hum of many small wings, or of a motor: a few sources close together, each unsteady in its own way. */
export function hum(out, { from = 0, dur = 1, freq = 200, amp = 0.4, many = 5, apart = 0.06, loose = 0.05, bright = 6, up = 0.05, fall = dur * 0.4, hold = 0, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE)), r = dice(seed);
  for (let q = 0; q < many; q++) { const m = 1 + apart * (r() * 2 - 1), f = drift(seed + q * 13 + 1, 0.25), a = drift(seed + q * 19 + 2, 0.4); let p = r(), hz = 0, v = 0; for (let i = 0; i < n; i++) { const t = i / RATE; if (i % 32 === 0) { hz = at(freq, t / dur) * m * (1 + loose * 2 * (f(t) - 0.5)); v = (0.3 + 1.4 * a(t)) / Math.sqrt(many); } p += hz / RATE; let s = 0; for (let h = 1; h <= bright; h++) s += Math.sin(TAU * p * h) / h; out[i0 + i] += s * amp * v * shape(t, dur, up, fall, hold); } } return out;
}
/** What is left of magic: soft tones without a stroke, that swell and go, with breath around them. */
export function glow(out, { from = 0, dur = 1.2, notes = [220, 330], amp = 0.3, up = 0.18, fall = dur * 0.3, seed = 1 }) {
  const i0 = Math.floor(from * RATE), n = Math.min(out.length - i0, Math.floor(dur * RATE));
  notes.forEach((hz, j) => { const x = noise('pink', seed + j), f = filter('band', hz, 14), d = drift(seed + j * 7 + 3, 0.5), late = j * 0.05; for (let i = 0; i < n; i++) { const t = i / RATE, e = t > late ? shape(t - late, dur - late, up, fall, 0) : 0, k = (TAU * hz * t); out[i0 + i] += (0.5 * Math.sin(k * 1.0011) + 0.5 * Math.sin(k * 0.9987 + j) + 1.3 * f.run(x())) * e * (0.6 + 0.8 * d(t)) * (amp / (1 + j * 0.35)); } }); return out;
}
/** A cast bell: the one thing that has to ring cleanly. */
export function bell(out, { from = 0, freq = 400, amp = 0.5, long = 1, seed = 1 }) {
  const i0 = Math.floor(from * RATE), r = dice(seed); [[0.5, 0.35, 1.1], [1, 1, 0.8], [1.19, 0.5, 0.6], [1.5, 0.22, 0.45], [2.01, 0.42, 0.35], [2.52, 0.2, 0.2], [3.03, 0.16, 0.13], [4.1, 0.12, 0.07]].forEach(([m, a, s]) => { for (const off of [1, 1.0016 + r() * 0.0014]) { const w = (TAU * freq * m * off) / RATE, tau = s * long * RATE, n = Math.min(out.length - i0, Math.floor(tau * 7)); for (let i = 0; i < n; i++) out[i0 + i] += Math.sin(w * i) * a * 0.5 * amp * Math.exp(-i / tau) * Math.min(1, i / 30, (n - i) / 200); } });
  return knock(out, { from, what: 'metal', freq: freq * 3.1, amp: amp * 0.18, long: 0.08, seed: seed + 5 });
}

/** Fuller, as if pushed a little too far. */
export const press = (out, k = 1.6) => { let m = 1e-6; for (const v of out) m = Math.max(m, Math.abs(v)); for (let i = 0; i < out.length; i++) out[i] = Math.tanh((out[i] / m) * k) / Math.tanh(k); return out; };
/** Everything above `freq` gets quieter: far away, or behind something. */
export const dull = (out, freq, q = 0.7) => { const f = filter('low', freq, q); for (let i = 0; i < out.length; i++) out[i] = f.run(out[i]); return out; };
/** It comes back from the hills: later, quieter and duller each time. */
export function echo(out, seconds, k, times = 3) { let was = out.slice(); for (let n = 1; n <= times; n++) { was = dull(was, 2200 / n); const d = Math.floor(seconds * n * (1 + 0.07 * n) * RATE); for (let i = d; i < out.length; i++) out[i] += was[i - d] * k ** n; } return out; }
/** No push at the start, nothing cut off at the end, and nothing too deep to hear. */
export function ends(out) { const f = filter('high', 32, 0.7), n = Math.min(out.length >> 1, 260); for (let i = 0; i < out.length; i++) out[i] = f.run(out[i]) * Math.min(1, i / 6, (out.length - 1 - i) / n); return out; }
/** Makes the end run into the beginning: it can go round for ever. The list gets shorter by `cross` seconds. */
export function round(out, cross = 1) { const c = Math.floor(cross * RATE), n = out.length - c, r = out.slice(0, n); for (let i = 0; i < c; i++) { const k = i / c; r[i] = out[i] * Math.sqrt(k) + out[n + i] * Math.sqrt(1 - k); } return r; }

// ---- How loud something is to the ear ---------------------------------------------------------------------------
/** In decibels, below the loudest there is, weighed as the ear does (ITU-R BS.1770). A short sound counts by its loudest eighth of a second, one that goes on by all of it. */
export function loudness(out, on = false) {
  const two = (b0, b1, b2, a1, a2) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const K1 = Math.tan((Math.PI * 1681.97) / RATE), Vh = 1.58489, Vb = Vh ** 0.4996667, a = 1 + K1 / 0.7071752 + K1 * K1, shelf = two((Vh + (Vb * K1) / 0.7071752 + K1 * K1) / a, (2 * (K1 * K1 - Vh)) / a, (Vh - (Vb * K1) / 0.7071752 + K1 * K1) / a, (2 * (K1 * K1 - 1)) / a, (1 - K1 / 0.7071752 + K1 * K1) / a);
  const K2 = Math.tan((Math.PI * 38.13547) / RATE), b = 1 + K2 / 0.5003270 + K2 * K2, deep = two(1 / b, -2 / b, 1 / b, (2 * (K2 * K2 - 1)) / b, (1 - K2 / 0.5003270 + K2 * K2) / b);
  const H = Math.floor(RATE / 32), sums = []; let s = 0, all = 0; for (let i = 0; i < out.length; i++) { const y = deep(shelf(out[i])); s += y * y; if ((i + 1) % H === 0 || i === out.length - 1) { sums.push(s); all += s; s = 0; } }
  let most = 0; for (let i = 0; i < sums.length; i++) most = Math.max(most, (sums[i] + (sums[i + 1] || 0) + (sums[i + 2] || 0) + (sums[i + 3] || 0)) / (H * 4)); return -0.69 + 10 * Math.log10(Math.max(1e-12, on ? all / out.length : most));
}
/** Brings a sound to that loudness. One with a very sharp peak stays a little quieter rather than being cut. */
export function as(out, db, on = false) { const k = 10 ** ((db - loudness(out, on)) / 20); let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); const g = Math.min(k, 0.98 / Math.max(m, 1e-9)); for (let i = 0; i < out.length; i++) out[i] *= g; return out; }
export { TAU, clamp };
