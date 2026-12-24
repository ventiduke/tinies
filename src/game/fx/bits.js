// How the pieces of an effect fly. Nothing is remembered from one frame to the next: where a piece is
// follows from its age alone. So an effect can be stopped, slowed down, run backwards or tested, and
// a thousand sparks need no storage.

import { FLAT, LINES } from './kinds.js';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, k) => a + (b - a) * k;
/** 0 before `a`, 1 after `b`, soft in between. */
export const ramp = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Fast first, then slower. */
export const out = (k, p = 3) => 1 - (1 - clamp(k)) ** p;
/** Slow first, then faster. */
export const into = (k, p = 2) => clamp(k) ** p;
/** Up and down again: 0, 1, 0. */
export const hump = (k) => Math.sin(clamp(k) * Math.PI);
/** On after `a` seconds in `up` seconds, off at `b` in `down` seconds. */
export const span = (t, a, up, b, down) => clamp((t - a) / up) * (1 - clamp((t - b) / down));

let state = 1;
/** A seeded random number between `a` and `b`. */
export function R(a = 0, b = 1) { state = (state + 0x6d2b79f5) | 0; let q = Math.imul(state ^ (state >>> 15), 1 | state); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return a + (((q ^ (q >>> 14)) >>> 0) / 4294967296) * (b - a); }
/** Starts the row of random numbers that belongs to `a`, `b`, `c`. */
export const sow = (a, b = 0, c = 0) => { state = (Math.imul((a * 997) | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) | 0; R(); };
/** One random number for a place in a table, without touching the row above. */
export const pick = (a, b = 0, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };

/** One flying piece. Effects fill it in; the setters can be chained. */
class Bit {
  reset() {
    this.x = this.y = this.z = this.vx = this.vy = this.vz = this.pull = this.drag = this.wait = this.spin = this.swirl = this.home = this.sway = this.warm = 0;
    this.hx = this.hy = this.hz = 0; this.a = 0.1; this.b = 0; this.life = 0.6; this.fade = 1; this.hold = 0.45; this.soft = 0.05; this.tall = 1; this.tail = 0.045; this.near = 0;
    this.color = '#ffffff'; this.floor = false; this.stuff = 'plain'; this.rx = R(0, TAU); this.ry = R(0, TAU); this.seed = R(0, 50); this.old = null; return this;
  }
  /** Where it starts. */
  from(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  /** Sideways in any direction, and up. It starts `open` metres from the middle. */
  round(away, up, open = 0, angle = R(0, TAU)) { const s = Math.sin(angle), c = Math.cos(angle); this.x += s * open; this.z += c * open; this.vx = s * away; this.vz = c * away; this.vy = up; this.ry = angle; return this; }
  /** In any direction at all. `low` -1 is a full ball, 0 only the upper half. */
  ball(speed, open = 0, low = -1) { const y = R(low, 1), q = Math.sqrt(1 - y * y), a = R(0, TAU), s = Math.sin(a) * q, c = Math.cos(a) * q; this.x += s * open; this.y += y * open; this.z += c * open; this.vx = s * speed; this.vy = y * speed; this.vz = c * speed; this.ry = a; return this; }
  /** Forwards, spreading by `wide`. */
  cone(speed, wide, open = 0) { const a = R(0, TAU), q = Math.sqrt(R()) * wide, s = Math.sin(a) * q, c = Math.cos(a) * q; this.vx = s * speed; this.vy = c * speed; this.vz = speed; this.x += s * open; this.y += c * open; this.z += open; return this; }
  push(x, y, z) { this.vx += x; this.vy += y; this.vz += z; return this; }
  /** Size at the start and at the end, from the middle to the edge. */
  size(a, b = a, tall = 1) { this.a = a; this.b = b; this.tall = tall; return this; }
  /** How long it lives, and how long it waits before that. */
  last(life, wait = 0) { this.life = life; this.wait = wait; return this; }
  /** Pulled down by `pull` (up if negative), slowed by `drag`. With `floor` it bounces. */
  fall(pull, drag = 0, floor = false) { this.pull = pull; this.drag = drag; this.floor = floor; return this; }
  paint(color, fade = 1, stuff = 'plain') { this.color = color; this.fade = fade; this.stuff = stuff; return this; }
  /** Ends its life at this place. A higher `power` makes it hurry at the end. */
  to(x, y, z, power = 2) { this.hx = x; this.hy = y; this.hz = z; this.home = power; return this; }
}
export const bit = new Bit();

const here = [0, 0, 0], was = [0, 0, 0];
/** Where a piece is at an age, in seconds. */
export function whereabouts(p, age, at) {
  const k = p.drag, q = k ? (1 - Math.exp(-k * age)) / k : age;
  let x = p.x + p.vx * q, z = p.z + p.vz * q, y;
  if (p.floor && p.pull > 0) { // falls, bounces lower each time, and lies still
    const g = p.pull, low = 0.02; let first = (p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * g * Math.max(0, p.y - low)))) / g;
    if (age < first) y = p.y + p.vy * age - 0.5 * g * age * age;
    else {
      let since = age - first, speed = (g * first - p.vy) * 0.38; y = low;
      for (let i = 0; i < 3; i++) { const long = (2 * speed) / g; if (since < long) { y = low + speed * since - 0.5 * g * since * since; break; } since -= long; speed *= 0.38; }
      const f = k ? (1 - Math.exp(-k * first)) / k : first, slide = f + (1 - Math.exp(-4 * (age - first))) / 8; x = p.x + p.vx * Math.min(q, slide); z = p.z + p.vz * Math.min(q, slide);
    }
  } else y = p.y + (k ? (p.vy + p.pull / k) * q - (p.pull * age) / k : p.vy * age - 0.5 * p.pull * age * age);
  if (p.swirl) { const a = p.swirl * age, s = Math.sin(a), c = Math.cos(a), w = x; x = x * c + z * s; z = z * c - w * s; }
  if (p.sway) { x += Math.sin(age * 2.3 + p.seed) * p.sway * Math.min(1, age); z += Math.cos(age * 1.7 + p.seed * 2) * p.sway * Math.min(1, age); }
  if (p.home) { const h = clamp(age / p.life) ** p.home; x += (p.hx - x) * h; y += (p.hy - y) * h; z += (p.hz - z) * h; }
  if (p.old) { x += p.old[0]; y += p.old[1]; z += p.old[2]; }
  at[0] = x; at[1] = y; at[2] = z; return at;
}

function show(P, p, shape, age) {
  if (age < 0 || age >= p.life) return; const k = age / p.life;
  const e = 1 - (1 - k) * (1 - k), size = p.a + (p.b - p.a) * e, fade = p.fade * Math.min(1, age / p.soft) * (k > p.hold ? (1 - k) / (1 - p.hold) : 1);
  whereabouts(p, age, here);
  if (shape in LINES) { whereabouts(p, Math.max(0, age - p.tail), was); P.streak(shape, was[0], was[1], was[2], here[0], here[1], here[2], size, p.color, fade); }
  else if (shape in FLAT) P.sprite(shape, here[0], here[1], here[2], size, size * p.tall, p.color, shape === 'flash' || shape === 'glint' ? p.fade * (1 - k * k) : fade, k, p.seed, shape === 'puff' || shape === 'blaze' ? p.warm : p.rx + p.spin * age, p.near);
  else { const still = p.floor && here[1] < 0.03 ? 0 : 1, a = p.spin * age * still, small = Math.min(1, (1 - k) / 0.25) * Math.min(1, age / 0.04); P.solid(shape, p.stuff, here[0], here[1], here[2], size * small, size * small * p.tall, size * small, p.color, p.rx + a, p.ry + a * 0.4, a * 0.7, p.warm ? clamp(p.warm - age * 1.1) : 0, p.fade); }
}

/** `n` pieces thrown at once. `make(p, i)` fills in each one. `t` is the time since the burst. */
export function burst(P, t, n, shape, make) {
  const salt = P.salt++; if (t < 0) return; n = Math.round(n * P.many);
  for (let i = 0; i < n; i++) { sow(P.seed, salt, i); make(bit.reset(), i, n); show(P, bit, shape, t - bit.wait); }
}
/** Pieces that keep coming, `rate` each second. `most` is the longest any of them lives. After `P.end` no new ones come. */
export function stream(P, t, rate, most, shape, make) {
  const salt = P.salt++; rate *= P.many; if (t < 0) return;
  const last = Math.floor(Math.min(t, P.end) * rate); let i = Math.ceil((t - most) * rate); if (!P.warm && i < 0) i = 0;
  for (; i <= last; i++) { sow(P.seed, salt, i); const born = i / rate; make(bit.reset(), i, born); const age = t - born - bit.wait; bit.old = P.past(age); show(P, bit, shape, age); }
}
/** Is a lasting effect still going? 1 while it is, then down to 0 within `down` seconds. */
export const going = (P, t, down = 0.4, up = 0.25) => (P.warm ? 1 : clamp(t / up)) * (1 - clamp((t - P.end) / down));

const LONG = 65, pts = new Float32Array(LONG * 3);
/** A crooked path from one point to another: halve every piece, moving its middle a little less each time. Gives [points, how many]. */
export function crooked(ax, ay, az, bx, by, bz, seed, deep = 5, wild = 0.2, low = 0.02) {
  const n = 1 << deep, l = Math.hypot(bx - ax, by - ay, bz - az); pts[0] = ax; pts[1] = ay; pts[2] = az; pts[n * 3] = bx; pts[n * 3 + 1] = by; pts[n * 3 + 2] = bz;
  for (let step = n, off = l * wild; step > 1; step /= 2, off *= 0.55) for (let i = step / 2; i < n; i += step) for (let c = 0; c < 3; c++) {
    const v = (pts[(i - step / 2) * 3 + c] + pts[(i + step / 2) * 3 + c]) / 2 + (pick(seed, i, c + 1) - 0.5) * off * 2; pts[i * 3 + c] = c === 1 ? Math.max(low, v) : v;
  }
  return n + 1;
}
export const points = pts;
/** A bolt with side branches, striking several times. `t` is the time since it struck. */
export function bolt(P, t, ax, ay, az, bx, by, bz, { width = 0.05, color = '#ffe27a', long = 0.4, seed = 1, wild = 0.2, forks = 3, strokes = 0.07 } = {}) {
  if (t < 0 || t > long) return 0;
  const stroke = Math.floor(t / strokes), since = t - stroke * strokes, power = (1 - t / (long * 1.08)) * (1 - since * (0.35 / strokes)), s = P.seed * 3.1 + seed * 17.3 + stroke * 31.7, n = crooked(ax, ay, az, bx, by, bz, s, 5, wild);
  P.ribbon('bolt', pts, n, width, width * 0.6, color, power, s);
  const l = Math.hypot(bx - ax, by - ay, bz - az), start = [];
  for (let f = 0; f < forks; f++) { const i = Math.floor((0.12 + 0.62 * pick(s, f, 4)) * (n - 1)) * 3; start.push(pts[i], pts[i + 1], pts[i + 2]); }
  const dx = (bx - ax) / l, dy = (by - ay) / l, dz = (bz - az) / l;
  for (let f = 0; f < forks; f++) { const far = l * mix(0.14, 0.32, pick(s, f, 5)), e = (k) => (pick(s, f, k) - 0.5) * 1.7, x = start[f * 3], y = start[f * 3 + 1], z = start[f * 3 + 2]; const m = crooked(x, y, z, x + (dx + e(6)) * far, y + (dy + e(7)) * far, z + (dz + e(8)) * far, s + f * 7, 3, 0.24); P.ribbon('bolt', pts, m, width * 0.5, 0.002, color, power * 0.75, s + f); }
  return power;
}
/** Fills the shared points with a curve: `f(k, set)` is called with k from 0 to 1. Gives how many. */
export function curve(n, f) { for (let i = 0; i < n; i++) { const p = f(i / (n - 1), i); pts[i * 3] = p[0]; pts[i * 3 + 1] = p[1]; pts[i * 3 + 2] = p[2]; } return n; }
