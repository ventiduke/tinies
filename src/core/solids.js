// Things nobody can walk through: rocks, trunks, walls, garden beds. Each is a round or a square
// post with a height, listed in the data for the wild (world.json) and for home (home.json). The
// drawing puts its rocks and trunks at the same places, so what looks solid is solid.
//
//   { "at": [x, z], "r": radius, "top": height }
//   { "at": [x, z], "half": [x, z], "turn": radians, "top": height }     square; `turn` may be left out
//   "bed": true     only the player goes around it: creatures live in the garden beds

/** The way out of a solid from a point: { nx, nz, gap }, where `gap` is how far outside the point is. */
export function wayOut(s, x, z) {
  let dx = x - s.at[0], dz = z - s.at[1];
  if (!s.half) {
    const d = Math.hypot(dx, dz);
    return d > 1e-6 ? { nx: dx / d, nz: dz / d, gap: d - s.r } : { nx: 1, nz: 0, gap: -s.r };
  }
  const c = Math.cos(s.turn || 0), n = Math.sin(s.turn || 0);
  [dx, dz] = [dx * c - dz * n, dx * n + dz * c]; // into the square's own directions
  const ox = Math.abs(dx) - s.half[0], oz = Math.abs(dz) - s.half[1], sx = dx < 0 ? -1 : 1, sz = dz < 0 ? -1 : 1;
  let nx, nz, gap;
  if (ox > 0 && oz > 0) { gap = Math.hypot(ox, oz); nx = (ox / gap) * sx; nz = (oz / gap) * sz; } else if (ox > oz) { gap = ox; nx = sx; nz = 0; } else { gap = oz; nx = 0; nz = sz; }
  return { nx: nx * c + nz * n, nz: -nx * n + nz * c, gap };
}

/**
 * The same list, looked up by place: a step checks the few things close by and not all of them. `listFor` gives
 * everything that could touch a box ([x0, z0] to [x1, z1]). Good for bodies up to `margin` in size.
 */
export function solidGrid(listFor, { size = 6, margin = 3 } = {}) {
  const squares = new Map(), NONE = [];
  return {
    length: 1, // there may always be something
    near(x, z) {
      const i = Math.floor(x / size), j = Math.floor(z / size), k = i * 65536 + j; let list = squares.get(k);
      if (!list) {
        const mx = (i + 0.5) * size, mz = (j + 0.5) * size, reach = (size / 2) * Math.SQRT2 + margin;
        list = listFor(mx - reach - margin, mz - reach - margin, mx + reach + margin, mz + reach + margin).filter((s) => wayOut(s, mx, mz).gap < reach);
        if (!list.length) list = NONE; squares.set(k, list);
      }
      return list;
    },
  };
}
const close = (solids, pos) => (solids.near ? solids.near(pos[0], pos[2]) : solids);

const STEP = 0.06; // this close to the top counts as standing on it
const stops = (s, pos, bed) => (bed || !s.bed) && pos[1] < s.top - STEP;

/**
 * Move a body out of whatever it is in. Its speed into the surface is taken away, and with
 * `around` it is turned along the surface instead, so a creature finds its way past.
 * Returns the last thing touched as { solid, nx, nz }, or null.
 */
export function keepOut(solids, pos, radius, { vel = null, around = false, bed = false } = {}) {
  let hit = null;
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (const s of close(solids, pos)) {
      if (!stops(s, pos, bed)) continue;
      const { nx, nz, gap } = wayOut(s, pos[0], pos[2]);
      if (gap >= radius) continue;
      pos[0] += nx * (radius - gap); pos[2] += nz * (radius - gap);
      moved = true; hit = { solid: s, nx, nz };
      if (!vel) continue;
      const into = vel[0] * nx + vel[2] * nz;
      if (into >= 0) continue;
      vel[0] -= into * nx; vel[2] -= into * nz;
      if (!around) continue;
      const side = vel[0] * -nz + vel[2] * nx < 0 ? -1 : 1;
      vel[0] += -nz * side * -into * 0.9; vel[2] += nx * side * -into * 0.9;
    }
    if (!moved) break;
  }
  return hit;
}

/** How high the ground is under a point for someone whose feet were at `from`: the top of what they are above. */
export function floorUnder(solids, pos, from = pos[1]) {
  let y = 0;
  for (const s of close(solids, pos)) if (s.top > y && from >= s.top - STEP && wayOut(s, pos[0], pos[2]).gap < 0) y = s.top;
  return y;
}

/** What a point is inside of, or null. */
export function inside(solids, pos, room = 0, counts = null) {
  for (const s of close(solids, pos)) if (pos[1] < s.top && (!counts || counts(s)) && wayOut(s, pos[0], pos[2]).gap < room) return s;
  return null;
}
