// The map of the wild: which squares of 60 metres the player has seen, on foot or through the drone, and the
// pins they put on it. It only remembers. What lies in a square comes from the seed (world.js), so a save
// keeps no more than lists. Numbers and the kinds of pins are in data/lands.json ("map").

/** `seen` are the keys known before this trip. The hand-made middle is always known, and never listed. `pins`: [{ kind, at: [x, z] }] */
export function createMap(db, world, seen = [], pins = []) {
  const M = db.lands.map, map = { seen: new Set(seen), fresh: 0, pins: pins.map((p) => ({ ...p })) };
  /** Look around from a point: every square that close is on the map from now on. */
  map.look = ([x, , z], flying = false) => {
    const reach = flying === 'far' ? db.lands.look.sees : flying ? M.fly : M.walk;
    for (const c of world.around(x, z, reach)) if (!c.middle && !map.seen.has(c.key) && world.away(c, x, z) <= reach) { map.seen.add(c.key); map.fresh += 1; }
    if (!flying && map.pins.some((p) => p.kind === 'go')) map.pins = map.pins.filter((p) => p.kind !== 'go' || Math.hypot(p.at[0] - x, p.at[1] - z) >= M.there); // one is there: the others are notes, and stay
  };
  return map;
}

/** The pin closest to a point, no farther than `reach`, or null. */
export const pinAt = (pins, [x, z], reach) => pins.reduce((best, p) => { const d = Math.hypot(p.at[0] - x, p.at[1] - z); return d <= reach && (!best || d < best.d) ? { p, d } : best; }, null)?.p || null;
/** The pins with one more. It takes the place of one on the same spot, and of the oldest when there are too many. */
export function withPin(db, pins, kind, at) { const M = db.lands.map, old = pinAt(pins, at, M.apart); return [...pins.filter((p) => p !== old), { kind, at: at.map((v) => Math.round(v * 10) / 10) }].slice(-M.most); }

/** The point of the land somebody looks at: from an eye along a direction, no farther than `most`. Looking at the sky it is the land below that, a good way off. */
export function groundAhead(world, eye, dir, most) {
  const flat = Math.hypot(dir[0], dir[2]) || 1; let t = 2;
  for (; t < most; t += Math.max(0.5, t * 0.02)) { const x = eye[0] + (dir[0] / flat) * t, z = eye[2] + (dir[2] / flat) * t; if (eye[1] + (dir[1] / flat) * t <= Math.max(0, world.heightAt(x, z))) break; }
  t = Math.min(t, most); return [eye[0] + (dir[0] / flat) * t, eye[2] + (dir[2] / flat) * t];
}

/** What a square of the map is called, and what is worth saying about it: { name, tier, metres to the first gate }. */
export function about(world, c) {
  const at = c.middle ? [0, 0] : c.at;
  return { name: world.titleOf(c), tier: world.tierAt(...at), metres: Math.round(Math.hypot(at[0] - world.first.at[0], at[1] - world.first.at[1])) };
}
/** How much of the wild is known: { squares, marks, towns }. A landmark counts once for each place it stands. */
export function known(world, seen) {
  let marks = 0, towns = 0; for (const key of seen) { const c = world.cell(...key.split(',').map(Number)); if (c.mark) marks += 1; if (c.town) towns += 1; }
  return { squares: seen.length ?? seen.size, marks, towns };
}
