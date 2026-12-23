// The ground the bigger modes are played on: three nests to break, their guards, things to find,
// food, and a small raid now and then so nobody can wait for ever.

import { keepOut } from '../solids.js';

const flat = (at) => [at[0], 0, at[1]];

export function layMap(sim, mode) {
  const { map } = sim.db.modes, F = mode.field;
  const nests = map.nests.map((n) => {
    const nest = F.addFoe('nest', flat(n.at), { scale: n.scale * (mode.def.nests || 1) });
    for (const [kind, count] of Object.entries(n.guards)) for (let i = 0; i < count; i++) {
      const a = sim.rng.range(0, 6.283), r = sim.rng.range(2.4, 6.5);
      F.addFoe(kind, [n.at[0] + Math.sin(a) * r, 0, n.at[1] + Math.cos(a) * r], kind === 'shard' ? { nest: nest.id } : {});
    }
    return nest;
  });
  for (const f of map.finds) { const pos = flat(f.at); keepOut(sim.solids, pos, 0.8); F.finds.push({ id: f.id, pos, taken: false, seed: F.finds.length }); }
  for (const at of map.morsels) { const pos = flat(at); keepOut(sim.solids, pos, 0.5); for (let i = 0; i < 2; i++) F.addMorsel(pos, { left: Infinity }); }
  return { nests, raidIn: map.raid.first, raids: 0 };
}

export function stepRaids(sim, mode, map, dt) {
  const R = sim.db.modes.map.raid, F = mode.field, p = sim.player.pos;
  if ((map.raidIn -= dt) > 0) return;
  map.raidIn = R.every;
  const a = sim.rng.range(0, 6.283), n = R.shards + R.more * map.raids;
  map.raids += 1;
  for (let i = 0; i < n; i++) F.addFoe('shard', [p[0] + Math.sin(a) * R.from + sim.rng.range(-2, 2), 0, p[2] + Math.cos(a) * R.from + sim.rng.range(-2, 2)], { hunt: true });
  F.say('raid', { count: n, yaw: a });
}

/** The nearest thing lying within reach, or null. */
export const findNear = (sim, F, reach = 2.2) => F.finds.find((f) => !f.taken && Math.hypot(f.pos[0] - sim.player.pos[0], f.pos[2] - sim.player.pos[2]) <= reach) || null;
export function gatherFind(sim, F) { const f = findNear(sim, F); if (f) f.taken = true; return f; }
