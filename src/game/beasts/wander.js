// Lets a creature live in a place by itself: it picks a spot, walks there, looks around, rests, and goes on.
// For scenery and pictures. It has nothing to do with the rules, and the same seed always does the same.
//
//   const life = wander(fox, { at: [4, 0, -6], reach: 5, seed: 3 });
//   life.update(dt, time);          // every frame

import { seeded } from '../random.js';

/** Metres a second at which its feet look right. */
export const speedOf = (info) => info.how.speed ?? Math.min(2.6, Math.max(0.25, (info.how.stride || 0.4) * 2.6));

/**
 * `reach` is how far from `at` it goes. `rest` is how long it stands still, from and to. `sleep` puts it to sleep
 * where it is. `free(x, z)` says whether a spot is open; it only sets out when the whole way there is. `height(x, z)` gives the ground there.
 */
export function wander(beast, { at = [0, 0, 0], reach = 4, seed = 1, rest = [2, 6], sleep = false, free = () => true, height = () => at[1] } = {}) {
  const rand = seeded(seed * 104729 + 11), { motion: m, group, info } = beast, speed = speedOf(info) * beast.size, stay = info.plan === 'rooted';
  let x = at[0], z = at[2], yaw = rand() * 6.283, goal = null, wait = rand.range(0, rest[1]); m.offset = rand() * 40; m.sleep = sleep ? 1 : 0;
  const pick = () => { for (let i = 0; i < 8; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * reach, q = [at[0] + Math.sin(a) * r, at[2] + Math.cos(a) * r]; if (Math.hypot(q[0] - x, q[1] - z) > beast.size * 0.8 && [0.2, 0.4, 0.6, 0.8, 1].every((k) => free(x + (q[0] - x) * k, z + (q[1] - z) * k))) return q; } return null; };
  const life = {
    beast,
    get at() { return [x, z]; },
    update(dt, time) {
      m.time = time; const was = yaw;
      if (!sleep && !stay) {
        if (goal) {
          const dx = goal[0] - x, dz = goal[1] - z, far = Math.hypot(dx, dz); let turn = Math.atan2(dx, dz) - yaw; turn -= Math.round(turn / 6.28318) * 6.28318;
          yaw += Math.max(-1, Math.min(1, turn * 1.6)) * 2.4 * dt; const go = Math.abs(turn) < 1.1 ? speed * (1 - Math.abs(turn) * 0.5) : speed * 0.25, step = Math.min(far, go * dt);
          x += Math.sin(yaw) * step; z += Math.cos(yaw) * step; m.walked += step / beast.size; m.pace += (Math.min(1, go / speed) - m.pace) * Math.min(1, dt * 6);
          if (far < 0.15 + speed * 0.12) { goal = null; wait = rand.range(...rest); }
        } else { m.pace += (0 - m.pace) * Math.min(1, dt * 6); wait -= dt; if (wait <= 0) goal = pick(); }
      }
      m.turning += (Math.max(-1, Math.min(1, dt ? (yaw - was) / dt / 5 : 0)) - m.turning) * Math.min(1, dt * 8);
      group.position.set(x, height(x, z), z); group.rotation.y = yaw; beast.pose();
    },
  };
  life.update(0, 0); return life;
}
