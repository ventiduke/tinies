// The map of the wild: which squares of 60 metres the player has seen, on foot or through the drone, and a
// flag to walk to. It only remembers. What lies in a square comes from the seed (world.js), so a save
// keeps no more than a list of keys. Numbers are in data/lands.json ("map").

/** `seen` are the keys known before this trip. The hand-made middle is always known, and never listed. */
export function createMap(db, world, seen = [], flag = null) {
  const M = db.lands.map, map = { seen: new Set(seen), fresh: 0, flag };
  /** Look around from a point: every square that close is on the map from now on. */
  map.look = ([x, , z], flying = false) => {
    const reach = flying === 'far' ? db.lands.look.sees : flying ? M.fly : M.walk;
    for (const c of world.around(x, z, reach)) if (!c.middle && !map.seen.has(c.key) && world.away(c, x, z) <= reach) { map.seen.add(c.key); map.fresh += 1; }
    if (map.flag && !flying && Math.hypot(map.flag[0] - x, map.flag[1] - z) < M.there) map.flag = null;
  };
  return map;
}

/** What a square of the map is called, and what is worth saying about it: { name, tier, metres to the nearest gate }. */
export function about(world, c) {
  const at = c.middle ? [0, 0] : c.at, { d } = world.nearestGate(...at);
  return { name: world.titleOf(c), tier: world.tierAt(...at), metres: Math.round(d) };
}
/** How much of the wild is known: { squares, marks }. A landmark counts once for each place it stands. */
export function known(world, seen) {
  let marks = 0; for (const key of seen) if (world.cell(...key.split(',').map(Number)).mark) marks += 1;
  return { squares: seen.length ?? seen.size, marks };
}
