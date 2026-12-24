// What an effect draws with. An effect works in its own small space: it starts at the origin, up is y,
// it is aimed along +z, and it is one metre to the metre. The painter puts that into the world.
// No Three.js here: the layers are handed in, so a test can hand in ones that only count.

import { FLAT, LINES, OLD_MARKS, RIBBONS } from './kinds.js';

const colours = new Map(), WHITE = [1, 1, 1];
/** '#ff8800' or [1, 0.5, 0] as seen on screen. */
export function rgb(c) {
  if (typeof c !== 'string') return c || WHITE; let v = colours.get(c);
  if (!v) { const h = c.length === 4 ? c.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : c, n = parseInt(h.slice(1), 16); if (!/^#[0-9a-f]{6}$/i.test(h)) throw new Error(`"${c}" is not a colour`); colours.set(c, v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]); }
  return v;
}
/** A colour between two others. */
export const blend = (a, b, k) => { const p = rgb(a), q = rgb(b); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; };
const NONE = {};

export function createPainter(layers) {
  let px = 0, py = 0, pz = 0, s = 1, sin = 0, cos = 1, yaw = 0; const W = new Float32Array(65 * 3), m = new Float32Array(16), lift = [0, 0, 0];
  const X = (x, z) => px + (x * cos + z * sin) * s, Y = (y) => py + y * s, Z = (x, z) => pz + (z * cos - x * sin) * s;
  const P = {
    seed: 1, salt: 0, end: Infinity, warm: false, many: 1, tone: '#ffffff', second: '#8888ff', L: 6, H: 0, eye: { x: 0, y: 5, z: 10 }, trembling: 0, past: () => null,
    /** Where the next effect stands. */
    place(x, y, z, turn, size) { px = x; py = y; pz = z; yaw = turn; s = size; sin = Math.sin(turn); cos = Math.cos(turn); P.salt = 0; },
    /** Draws `what` at another place of the same effect, such as where something lands. */
    shifted(x, y, z, what) { const a = px, b = py, c = pz; px = X(x, z); py = Y(y); pz = Z(x, z); what(); px = a; py = b; pz = c; },
    /** One flat piece that faces the camera, `w` and `h` from the middle to the edge. Fires stand on their point. */
    sprite(kind, x, y, z, w, h, color, fade = 1, age = 0, seed = 0, turn = 0, near = 0) { layers.flat.put(FLAT[kind], X(x, z), Y(y), Z(x, z), 0, 0, 0, rgb(color), w * s, h * s, turn, fade, age, seed, near * s); },
    /** One piece stretched to its head at (bx, by, bz). */
    streak(kind, ax, ay, az, bx, by, bz, w, color, fade = 1, seed = 0) { layers.flat.put(LINES[kind], X(ax, az), Y(ay), Z(ax, az), X(bx, bz), Y(by), Z(bx, bz), rgb(color), w * s, w * s, 0, fade, 0, seed, 0); },
    glow(x, y, z, size, color, strength = 1, near = 0) { P.sprite('glow', x, y, z, size, size, color, strength, 0, 0, 0, near); },
    solid(shape, stuff, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0, hot = 0, fade = 1) { if (fade > 0.003 && Math.abs(sx * sy) > 1e-6) layers.solids.put(shape, stuff, X(x, z), Y(y), Z(x, z), sx * s, sy * s, sz * s, rgb(color), rx, ry + yaw, rz, hot, fade); },
    between(shape, stuff, ax, ay, az, bx, by, bz, w, color, hot = 0, fade = 1) { if (fade > 0.003) layers.solids.between(shape, stuff, X(ax, az), Y(ay), Z(ax, az), X(bx, bz), Y(by), Z(bx, bz), w * s, rgb(color), hot, fade); },
    /** A ribbon through `n` points in `at`, half as wide as `w0` to `w1`. */
    ribbon(kind, at, n, w0, w1, color, fade = 1, seed = 0, belly = false) { for (let i = 0; i < n; i++) { const x = at[i * 3], z = at[i * 3 + 2]; W[i * 3] = X(x, z); W[i * 3 + 1] = Y(at[i * 3 + 1]); W[i * 3 + 2] = Z(x, z); } layers.ribbons.put(RIBBONS[kind], W, n, w0 * s, w1 * s, rgb(color), fade, seed, belly, P.eye); },
    /** A curved surface. `size` is [x, y, z] or one number, `turn` in radians, a to d shape it, `k` is how far gone it is. */
    sheet(shape, skin, x, y, z, size, { turn = null, a = 1, b = 1, c = 0, d = 0, color = P.tone, second = P.second, fade = 1, k = 0, more = 0, seed = P.seed } = NONE) {
      if (fade <= 0.003) return; const sx = (size[0] ?? size) * s, sy = (size[1] ?? size) * s, sz = (size[2] ?? size) * s, rx = turn ? turn[0] : 0, ry = (turn ? turn[1] : 0) + yaw, rz = turn ? turn[2] : 0, A = Math.cos(rx), B = Math.sin(rx), C = Math.cos(ry), D = Math.sin(ry), E = Math.cos(rz), F = Math.sin(rz);
      m[0] = (C * E + D * F * B) * sx; m[1] = A * F * sx; m[2] = (C * F * B - D * E) * sx; m[4] = (D * E * B - C * F) * sy; m[5] = A * E * sy; m[6] = (D * F + C * E * B) * sy; m[8] = A * D * sz; m[9] = -B * sz; m[10] = A * C * sz; m[12] = X(x, z); m[13] = Y(y); m[14] = Z(x, z);
      layers.sheets.put(shape, skin, m, a, b, c, d, rgb(color), rgb(second), fade, k, seed, more);
    },
    /** Something on the ground. `long` makes it longer than wide, `yaw` turns it. The meaning of `k` depends on the kind. */
    mark(kind, x, z, r, color, { fade = 1, age = 0, k = 1, seed = P.seed, long = r, yaw: turn = 0 } = NONE) {
      if (OLD_MARKS.includes(kind)) layers.marks.mark(kind, X(x, z), Z(x, z), r * s, typeof color === 'string' ? color : `#${rgb(color).map((c) => Math.round(Math.min(1, c) * 255).toString(16).padStart(2, '0')).join('')}`, { strength: fade, age, seed });
      else layers.ground.put(kind, X(x, z), Z(x, z), r * s, long * s, turn + yaw, rgb(color), fade, age, seed, k);
    },
    bend(kind, x, y, z, r, strength = 1, k = 0) { layers.bend.put(kind, X(x, z), Y(y), Z(x, z), r * s, strength, k, P.seed); },
    /** Lights the ground and whoever is near. */
    shine(x, y, z, color, power) { layers.lamps.put(X(x, z), Y(y), Z(x, z), rgb(color), power * s); },
    /** The ground trembles: 1 is a lot. The game decides what to do with it. */
    shake(power) { if (power > P.trembling) P.trembling = power; },
    /** Turns a step in the world into one in the effect's own space. */
    inside(dx, dy, dz) { lift[0] = (dx * cos - dz * sin) / s; lift[1] = dy / s; lift[2] = (dx * sin + dz * cos) / s; return lift; },
  };
  return P;
}
