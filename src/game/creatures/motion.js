// What a creature modelled in code needs to know to move, worked out from the state of the game.
//
//   time        seconds of play            offset      a head start, so no two move together
//   pace        0 standing, 1 moving       walked      metres covered, which drives the feet
//   turning     how hard it turns, -1 to 1      rising      metres a second upwards
//   untilHit    seconds to the next attack, or null when it has nothing in reach
//   sinceHit    seconds since its last one sinceHurt   seconds since it was last hurt

export const createMotion = (offset = 0) => ({ time: 0, offset, pace: 0, walked: 0, turning: 0, rising: 0, untilHit: null, sinceHit: 99, sinceHurt: 99, last: null, seen: null });

/** Brings `m` up to date with a creature. Reads the simulation and never writes to it. */
export function follow(m, a, sim, dt) {
  const [x, , z] = a.pos;
  const moved = m.last ? Math.hypot(x - m.last[0], z - m.last[1]) : 0;
  m.last = [x, z];
  m.time = sim.time;
  if (moved < 1) m.walked += moved; // further than that in one frame is a jump, not a step
  const going = Math.hypot(a.vel[0], a.vel[2]) > 0.3 ? 1 : 0;
  m.pace += (going - m.pace) * Math.min(1, dt * 12);
  if (m.seen && dt > 0) {
    let turn = a.yaw - m.seen.yaw; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    m.turning += (Math.max(-1, Math.min(1, turn / dt / 5)) - m.turning) * Math.min(1, dt * 8);
    m.rising = (a.pos[1] - m.seen.y) / dt;
  }
  m.seen = { yaw: a.yaw, y: a.pos[1] };
  m.sinceHit = sim.time - a.lastAttack;
  m.sinceHurt = a.rt.sinceDamage;
  const target = a.drive === 'attack' ? a.driveTarget : null;
  const near = target?.pos && Math.hypot(target.pos[0] - x, target.pos[2] - z) - (target.radius || 0) - a.radius <= a.card.stats.range + 0.2;
  m.untilHit = near && a.attackCd > 0 ? a.attackCd : null;
  return m;
}

const ease = (k) => k * k * (3 - 2 * k), clamp = (k) => Math.max(0, Math.min(1, k));

/** An attack from -1 (leaning back) to 1 (all the way forward). It is at 1 when the rules say it lands. */
export function strike({ untilHit, sinceHit }) {
  if (sinceHit >= 0 && sinceHit < 0.42) { const k = clamp(sinceHit / 0.42); return (1 - ease(k)) * (1 - k * 0.2); }
  if (untilHit == null || untilHit > 0.34) return 0;
  return untilHit > 0.08 ? -ease(clamp((0.34 - untilHit) / 0.2)) : -1 + 2 * (1 - untilHit / 0.08);
}

/** One foot: `reach` is 1 in front and -1 behind, `lift` is 0 while it is on the ground. Half of each turn is a hold. */
export function gait(turn) {
  const k = (((turn / Math.PI) % 2) + 2) % 2;
  return k < 1 ? { reach: 1 - 2 * k, lift: 0 } : { reach: -1 + 2 * ease(k - 1), lift: Math.sin((k - 1) * Math.PI) };
}

/** How open the eyes are: closed for a moment every few seconds. */
export function blink(t, every = 3.7) {
  const k = ((t % every) + every) % every;
  return k < 0.16 ? Math.abs(k - 0.08) / 0.08 : 1;
}
