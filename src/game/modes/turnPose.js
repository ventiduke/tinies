// Getting ready for a fight, and calming down after it: how the body, the staff and the camera move while combat mode
// begins or ends (`turning` in core/trip/combat/combat.js). Sums only, so it can be tested and looks the same on
// everybody who does it. `s` goes from 0 to 1 over the whole of it.

const TAU = Math.PI * 2, clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => k * k * (3 - 2 * k);
/** A value that goes softly from one mark to the next: [[when, what], ...]. */
export function along(s, marks) {
  if (s <= marks[0][0]) return marks[0][1];
  for (let i = 1; i < marks.length; i++) if (s <= marks[i][0]) { const [a, x] = marks[i - 1], [b, y] = marks[i]; return x + (y - x) * ease((s - a) / (b - a || 1)); }
  return marks[marks.length - 1][1];
}
export const share = (T) => clamp(T.t / T.of);

/** How far the hood is off: 0 on, 1 thrown back. `T` is what goes on, `on` whether combat mode is on. */
export function hoodOf(T, on) { return !T ? (on ? 1 : 0) : T.to ? along(share(T), [[0.2, 0], [0.33, 1.12], [0.42, 1]]) : along(share(T), [[0.42, 1], [0.5, 1.06], [0.66, 0]]); }
/** A gust of wind from ahead, for the cape. */
export const gustOf = (T) => (!T ? 0 : T.to ? along(share(T), [[0.18, 0], [0.32, 5], [0.5, 1.5], [0.74, 1], [0.79, 7], [1, 0]]) : along(share(T), [[0.4, 0], [0.55, 2], [0.8, 0]]));

/** What the staff does once the hood is off, `k` from 0 to 1, for each way to fight. It ends on the blow. */
const SHOW = {
  /** Round overhead, twice, and down on the ground. */
  melee: (k, b) => { const down = ease(clamp((k - 0.8) / 0.2)), high = ease(clamp(k / 0.22)); b.y += Math.sin(k * TAU) * 0.5 * (1 - down); return { up: -0.62 - 2.25 * high * (1 - down), flat: 1.5 * high * (1 - down), spin: -ease(clamp(k / 0.85)) * TAU * 2.5, drop: 0.12 * down, bend: 0.32 * down - 0.12 * high * (1 - down), left: [-2.1 * high * (1 - down), 0, 0.4], out: -0.16 }; },
  /** Round once in the hand, then it bends, and an arrow of light goes up. */
  ranged: (k, b) => { const bent = k > 0.42, pull = ease(clamp((k - 0.46) / 0.4)); if (bent) return { bow: { pull: k > 0.98 ? 0 : pull, since: 9 }, bend: -0.5 * pull }; const go = ease(clamp(k / 0.42)); b.y += 0.3 * go; return { up: -0.62 - 0.9 * go, out: 0.05, tilt: -go * TAU, left: [-0.9 * go, 0, 0.3] }; },
  /** The whole body goes round with the staff held low and wide, and ends in a crouch, ready to go. */
  movement: (k, b) => { const go = ease(clamp(k / 0.86)), wide = Math.sin(clamp(k / 0.9) * Math.PI), end = ease(clamp((k - 0.78) / 0.22)); b.y += go * TAU * 2; return { up: -0.62 - 0.85 * wide - 0.3 * end, out: -0.16 - 0.95 * wide, flat: 1.45 * Math.max(wide, end * 0.8), drop: 0.13 * end + 0.05 * wide, bend: 0.38 * end, left: [0.5 * end - 0.3 * wide, 0, 1.2 * wide + 0.5 * end] }; },
  /** Up into the sky with both arms open, and what gathers round it bursts. */
  casting: (k, b) => { const high = ease(clamp(k / 0.35)), burst = ease(clamp((k - 0.88) / 0.12)); b.y += Math.sin(k * 5) * 0.12; return { up: -0.62 - 2.2 * high + 0.6 * burst, spin: -k * TAU * 1.5, tilt: 0.1 + 0.5 * burst, bend: -0.24 * high + 0.4 * burst, left: [-2.3 * high + 0.8 * burst, 0, 0.75 * high], rise: 0.07 * high * (1 - burst) }; },
};

/**
 * Bends the body, and says where the staff goes: { up, out, tilt, flat, spin, cross, bow }. `j` are the joints, after their usual pose.
 * The left hand takes the hood by its edge and throws it back, or pulls it up again.
 */
export function turnPose(T, type, j) {
  const s = share(T), body = j.body.rotation; let q = { up: -0.62, out: -0.16, tilt: 0.1 }, left = null, elbow = -0.15, bend, drop;
  if (T.to) {
    const crouch = along(s, [[0, 0], [0.1, 1], [0.24, 0]]), reach = along(s, [[0.06, 0], [0.18, 1], [0.27, 1], [0.38, 0]]), fling = along(s, [[0.2, 0], [0.33, 1]]);
    q.up += 0.25 * crouch; bend = 0.3 * crouch - 0.2 * along(s, [[0.18, 0], [0.3, 1], [0.42, 0]]); drop = 0.09 * crouch;
    left = [-2.75 * reach + 0.75 * fling * reach, 0, 0.12 + 0.28 * fling * reach]; elbow = -1.0 * reach * (1 - fling * 0.6);
    j.head.rotation.x += -0.3 * along(s, [[0.2, 0], [0.32, 1], [0.5, 0]]) + 0.35 * crouch; j.head.rotation.y += 0.28 * Math.sin(clamp((s - 0.28) / 0.16) * TAU) * (1 - clamp((s - 0.28) / 0.16)); // it shakes its head free
    if (s > 0.38) { // the show, and then it comes to rest
      const k = clamp((s - 0.38) / 0.38), rest = ease(clamp((s - 0.82) / 0.18)), w = SHOW[type]?.(k, body) || {}, now = { ...q, ...w }; for (const n of ['up', 'out', 'tilt', 'flat']) if (w[n] != null) now[n] = w[n] + ((n === 'up' ? -0.62 : n === 'out' ? -0.16 : n === 'tilt' ? 0.1 : 0) - w[n]) * rest;
      if (w.bow && s >= 0.76) now.bow = { pull: 0.2 * rest, since: (s - 0.76) * T.of }; q = now; bend = (w.bend || 0) * (1 - rest); drop = ((w.drop || 0) - (w.rise || 0)) * (1 - rest); if (w.left) { left = w.left.map((v, i) => v * (1 - rest) + (i === 2 ? 0.12 : 0) * rest); elbow = -0.35 * (1 - rest); }
    }
  } else { // once round in the hand, its foot on the ground, the hood up, a breath
    const go = along(s, [[0.02, 0], [0.34, 1]]), wide = Math.sin(clamp(s / 0.36) * Math.PI), reach = along(s, [[0.36, 0], [0.46, 1], [0.6, 1], [0.74, 0]]), pull = along(s, [[0.46, 0], [0.62, 1]]);
    q = { up: -0.62 - 0.85 * wide, out: -0.16, tilt: 0.1 + go * TAU }; bend = 0.16 * along(s, [[0.32, 0], [0.4, 1], [0.6, 0.6], [0.8, 0]]) - 0.07 * along(s, [[0.74, 0], [0.86, 1], [1, 0]]); drop = 0.05 * along(s, [[0.3, 0], [0.38, 1], [0.5, 0]]);
    left = [-2.75 * reach + 0.25 * pull * reach, 0, 0.12 + 0.2 * reach * (1 - pull)]; elbow = -0.7 * reach - 0.3 * pull * reach; j.head.rotation.x += 0.26 * along(s, [[0.4, 0], [0.56, 1], [0.8, 0]]);
  }
  body.x += bend || 0; j.body.position.y -= drop || 0; if (!q.bow) { j.armL.rotation.set(...left); j.elbowL?.rotation.set(elbow, 0, 0); }
  return q;
}

/**
 * Where the camera goes: once round the player, close and low while the hood comes off, wide for the blow, and home behind the shoulder.
 * { w: how much of this place counts, turn: round from behind, back, height, look: metres, fov }
 */
export function turnCamera(T) {
  const s = share(T);
  return T.to ? { w: along(s, [[0, 0], [0.13, 1], [0.84, 1], [1, 0]]), turn: along(s, [[0, 0], [0.24, 2.55], [0.4, 3.45], [0.97, TAU]]), back: along(s, [[0, 3.4], [0.22, 1.9], [0.4, 1.95], [0.72, 3.9], [0.8, 3.4], [1, 4]]), height: along(s, [[0, 1.9], [0.24, 1.25], [0.45, 0.75], [0.76, 0.6], [1, 1.9]]), look: along(s, [[0.1, 1.2], [0.24, 1.42], [0.4, 1.38], [0.7, 1.15], [1, 1.3]]), fov: along(s, [[0, 60], [0.24, 46], [0.42, 48], [0.72, 60], [0.77, 74], [1, 62]]) }
    : { w: along(s, [[0, 0], [0.16, 1], [0.8, 1], [1, 0]]), turn: -along(s, [[0, 0], [0.42, 2.7], [0.64, 3.5], [0.98, TAU]]), back: along(s, [[0, 3.6], [0.45, 2.3], [0.64, 2.3], [1, 4.2]]), height: along(s, [[0, 1.8], [0.45, 1.15], [0.66, 1.25], [1, 2.1]]), look: along(s, [[0.1, 1.15], [0.5, 1.38], [1, 1.3]]), fov: along(s, [[0, 60], [0.5, 50], [0.7, 52], [1, 60]]) };
}
