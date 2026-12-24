// What the shape of the land means for whoever walks on it: uphill is slower, water slows down, and what is
// too steep cannot be climbed. `ground` is the world of a trip (world.js), or null where everything is flat.

import { inside } from '../solids.js';

/** How deep the water is at a point. 0 on dry land. */
const DEEP = 1.45; // rivers can be waded anywhere, the sea only at its rim
export const waterAt = (ground, x, z) => (ground ? Math.max(0, -ground.heightAt(x, z)) : 0);

/** How fast somebody gets on from a point in a direction (a unit vector): 1 on the flat. */
export function goingAt(ground, C, x, z, dx, dz) {
  if (!ground) return 1;
  const here = ground.heightAt(x, z), up = (ground.heightAt(x + dx * 0.7, z + dz * 0.7) - here) / 0.7, wet = Math.min(1, Math.max(0, -here) / C.deep);
  return Math.max(C.least, up > 0 ? 1 - C.up * up : 1 + C.down * Math.min(1, -up)) * (1 - (1 - C.water) * wet);
}

/** Takes the part out of a movement that goes up where it is too steep, or out into deep water. What is left runs along the slope. */
export function heldBySlope(ground, steep, x, z, vel) {
  const l = Math.hypot(vel[0], vel[2]); if (!ground || l < 1e-4) return false;
  const here = ground.heightAt(x, z), d = 0.6, next = ground.heightAt(x + (vel[0] / l) * d, z + (vel[2] / l) * d), drowns = next < -DEEP && next < here; if ((next - here) / d <= steep && !drowns) return false;
  let nx = ground.heightAt(x + d, z) - ground.heightAt(x - d, z), nz = ground.heightAt(x, z + d) - ground.heightAt(x, z - d); const n = (Math.hypot(nx, nz) || 1) * (drowns ? -1 : 1); nx /= n; nz /= n;
  const into = vel[0] * nx + vel[2] * nz; if (into > 0) { vel[0] -= into * nx; vel[2] -= into * nz; }
  return true;
}

/** Is there nothing in the way between two points: no rock, no trunk, no hill? Heights count from the ground under each point. */
export function clearView(ground, solids, from, to) {
  const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 0.8), at = [0, 0, 0], h0 = ground ? ground.heightAt(from[0], from[2]) : 0, h1 = ground ? ground.heightAt(to[0], to[2]) : 0;
  for (let i = 1; i < n; i++) {
    const k = i / n; for (let a = 0; a < 3; a++) at[a] = from[a] + (to[a] - from[a]) * k;
    if (ground) { at[1] += h0 + (h1 - h0) * k - ground.heightAt(at[0], at[2]); if (at[1] < 0) return false; }
    if (inside(solids, at)) return false;
  }
  return true;
}
