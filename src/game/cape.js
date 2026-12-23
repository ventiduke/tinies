// The player's cape: a sheet with a dark outside and a bright lining. A small net of points is moved
// like cloth (gravity, wind from moving, the body and the ball in the way), and the sheet follows it.
// Each point is a joint that only moves and never turns, so it stays one draw call with the body.

import * as THREE from 'three';
import { shade, speck } from './sculpt.js';

const COLS = 7, ROWS = 5, DEG = Math.PI / 180, STEP = 1 / 60;
const HIGH = [0.985, 0.8, 0.62, 0.45, 0.3], WIDE = [0.32, 0.385, 0.435, 0.47, 0.49], DEEP = [0.17, 0.195, 0.24, 0.285, 0.325];
const clamp = (k, a = 0, b = 1) => Math.max(a, Math.min(b, k));

/** Where the net hangs when nothing moves. The edges are at the sides, a little in front. */
const rest = (c, r) => {
  const a = (76 + (c / (COLS - 1)) * 208) * DEG, fold = 1 + (c % 2 ? 0.05 : -0.04) * (r / 4), edge = c === 0 || c === COLS - 1;
  return new THREE.Vector3(Math.sin(a) * WIDE[r] * fold, HIGH[r] - (r === 4 ? (edge ? 0.07 : c % 2 ? 0.015 : 0) : 0), Math.cos(a) * DEEP[r] * fold);
};

/** Adds the cape to a sculpture. `colors`: { out, lining, stitch, patch }. Returns what createCape needs. */
export function sewCape(K, root, colors) {
  const net = Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => { const at = rest(c, r); return { at, joint: K.joint(`cape${c}${r}`, at.toArray(), root) }; }));
  /** A place on the sheet: u along it (0 to 6), w down it (0 to 4), lifted off the outside. */
  const spot = (u, w, lift = 0) => {
    const c = Math.min(COLS - 2, Math.floor(u)), r = Math.min(ROWS - 2, Math.floor(w)), x = u - c, y = w - r;
    const four = [[net[r][c], (1 - x) * (1 - y)], [net[r][c + 1], x * (1 - y)], [net[r + 1][c], (1 - x) * y], [net[r + 1][c + 1], x * y]], p = new THREE.Vector3();
    for (const [q, k] of four) p.addScaledVector(q.at, k);
    const along = net[r][c + 1].at.clone().sub(net[r][c].at), down = net[r + 1][c].at.clone().sub(net[r][c].at);
    return { p: p.addScaledVector(down.cross(along).normalize(), lift), skin: four.map(([q, k]) => [q.joint, k]) };
  };
  const quad = (list, paint) => K.facet(list.map((q) => q.p), paint, list.map((q) => q.skin));
  const nu = 18, nv = 8, U = (i) => (i / nu) * (COLS - 1), W = (k) => (k / nv) * (ROWS - 1), thick = 0.014;
  for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) {
    const c = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]], tint = (speck(810, Math.floor(i / 3), k >> 1) - 0.5) * 0.14 + (speck(811, i, k) - 0.5) * 0.03;
    quad(c.map(([a, b]) => spot(U(a), W(b))), shade(colors.out, tint > 0 ? tint * 0.5 : tint));
    const hem = i === 0 || i === nu - 1; // the edges are turned in, so the dark cloth shows from the front too
    quad(c.slice().reverse().map(([a, b]) => spot(U(a), W(b), -thick)), hem ? shade(colors.out, tint) : shade(colors.lining, tint * 0.9 - 0.05));
  }
  const rim = (a, b) => quad([spot(...a), spot(...a, -thick), spot(...b, -thick), spot(...b)], colors.out); // the thickness of the cloth
  for (let i = 0; i < nu; i++) rim([U(i), ROWS - 1], [U(i + 1), ROWS - 1]);
  for (let k = 0; k < nv; k++) { rim([0, W(k)], [0, W(k + 1)]); rim([COLS - 1, W(k + 1)], [COLS - 1, W(k)]); }
  // Stitches along the hem and both edges.
  const dash = (u0, w0, u1, w1, du, dw) => quad([spot(u0, w0, 0.005), spot(u0 + du, w0 + dw, 0.005), spot(u1 + du, w1 + dw, 0.005), spot(u1, w1, 0.005)], colors.stitch);
  for (let i = 0; i < 30; i++) { const u = 0.25 + i * 0.185; if (u < 5.6) dash(u, 3.7, u + 0.11, 3.7, 0, 0.085); }
  for (let i = 0; i < 13; i++) { const w = 0.5 + i * 0.25; dash(0.16, w, 0.16, w + 0.15, 0.06, 0); dash(COLS - 1 - 0.22, w, COLS - 1 - 0.22, w + 0.15, 0.06, 0); }
  const inner = (u, w) => quad([spot(u, w, -thick - 0.005), spot(u + 0.07, w, -thick - 0.005), spot(u + 0.07, w + 0.15, -thick - 0.005), spot(u, w + 0.15, -thick - 0.005)], colors.stitch);
  for (let i = 0; i < 13; i++) { const w = 0.5 + i * 0.25; inner(0.13, w); inner(COLS - 1 - 0.2, w); }
  // Patches, sewn on with big stitches.
  for (const [u, w, du, dw, color] of colors.patches) {
    quad([spot(u - du, w - dw, 0.006), spot(u - du * 0.9, w + dw, 0.006), spot(u + du, w + dw * 0.9, 0.006), spot(u + du * 0.95, w - dw * 0.9, 0.006)], color);
    for (const k of [-0.55, 0.1, 0.7]) for (const s of [-1, 1]) {
      quad([spot(u + s * du - 0.07, w + k * dw - 0.02, 0.011), spot(u + s * du - 0.07, w + k * dw + 0.03, 0.011), spot(u + s * du + 0.07, w + k * dw + 0.03, 0.011), spot(u + s * du + 0.07, w + k * dw - 0.02, 0.011)], colors.thread);
      quad([spot(u + k * du - 0.02, w + s * dw - 0.07, 0.011), spot(u + k * du - 0.02, w + s * dw + 0.07, 0.011), spot(u + k * du + 0.025, w + s * dw + 0.07, 0.011), spot(u + k * du + 0.025, w + s * dw - 0.07, 0.011)], colors.thread);
    }
  }
}

/** Moves the cape. `joints` are the body's, `body` the joint it hangs from. */
export function createCape(joints, body, bodyAt) {
  const pts = [], M = new THREE.Matrix4(), d = new THREE.Vector3();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const at = rest(c, r); pts.push({ c, r, rest: at, p: at.clone(), was: at.clone(), goal: at.clone(), bone: joints[`cape${c}${r}`] }); }
  const of = (c, r) => pts[r * COLS + c], pairs = [];
  for (const q of pts) { if (q.r) pairs.push([of(q.c, q.r - 1), q, 1]); if (q.c && q.r) pairs.push([of(q.c - 1, q.r), q, 0]); }
  for (const l of pairs) l.push(l[0].rest.distanceTo(l[1].rest));
  /** The first row is sewn to the shoulders, and the sack holds the middle of the second. */
  const held = (q) => q.r === 0 || (q.r === 1 && q.c > 1 && q.c < COLS - 2);
  let left = 0;

  function step(wind, t) {
    for (const q of pts) {
      if (held(q)) { q.was.copy(q.p); q.p.copy(q.goal); continue; }
      const vx = (q.p.x - q.was.x) / STEP, vy = (q.p.y - q.was.y) / STEP, vz = (q.p.z - q.was.z) / STEP, low = q.r / 4;
      const gust = Math.sin(t * 2.3 + q.c * 0.9 + q.r) * 0.5 + Math.sin(t * 7 + q.c * 1.7 - q.r * 1.3) * (0.15 + wind.speed * 0.16), drag = 1.5;
      q.was.copy(q.p);
      q.p.x += (vx * 0.975 + ((wind.x + gust * 0.5) - vx) * drag * STEP) * STEP; q.p.y += (vy * 0.975 - (8 + vy * drag) * STEP) * STEP; q.p.z += (vz * 0.975 + ((wind.z - gust * low) - vz) * drag * STEP) * STEP;
      q.p.lerp(q.goal, 0.009 - low * 0.006); // it keeps a little of its shape
    }
    for (let n = 0; n < 4; n++) {
      for (const [a, b, down, want] of pairs) {
        d.subVectors(b.p, a.p); const l = d.length() || 1e-5, most = want * (down ? 1.02 : 1.12), least = want * (down ? 0.94 : 0.72), to = clamp(l, least, most); if (to === l) continue;
        d.multiplyScalar((l - to) / l); const ha = held(a), hb = held(b);
        if (ha && !hb) b.p.sub(d); else if (hb && !ha) a.p.add(d); else if (!ha) { b.p.addScaledVector(d, down ? -0.7 : -0.5); a.p.addScaledVector(d, down ? 0.3 : 0.5); }
      }
      for (const q of pts) {
        if (held(q)) continue;
        const { p } = q, e = Math.hypot(p.x / 0.24, p.z / 0.19); if (p.y > 0.42 && e < 1) { const k = 1 / Math.max(e, 0.05); p.x *= k; p.z *= k; } // the body
        const b = Math.hypot(p.x, p.y - 0.152, p.z); if (b < 0.225) { const k = 0.225 / Math.max(b, 0.02); p.x *= k; p.y = 0.152 + (p.y - 0.152) * k; p.z *= k; } // the ball
        if (p.y > 0.7 && p.z < -0.19 && Math.abs(p.x) < 0.22) p.y = 0.7; // the sack
        p.y = Math.max(0.03, p.y);
      }
    }
  }

  return {
    /** `v`: speed as the body sees it [x, z]. `turned`: how far the body turned since the last frame.
     *  `above`: the joints between the root and the body. */
    pose(dt, t, v, turned, above) {
      M.identity(); for (const j of above) M.multiply(j.matrix); M.multiply(body.matrix);
      for (const q of pts) { q.goal.copy(q.rest).sub(bodyAt); q.goal.applyMatrix4(M); }
      if (turned) { const c = Math.cos(-turned), s = Math.sin(-turned); for (const q of pts) for (const p of [q.p, q.was]) { const x = p.x; p.x = x * c + p.z * s; p.z = p.z * c - x * s; } }
      const wind = { x: -v[0], z: -v[1], speed: Math.min(1, Math.hypot(...v) / 6) };
      left = Math.min(left + dt, STEP * 4); while (left >= STEP) { step(wind, t); left -= STEP; }
      for (const q of pts) { if (held(q)) q.p.copy(q.goal); if (q.bone) q.bone.position.copy(q.p); }
    },
  };
}
