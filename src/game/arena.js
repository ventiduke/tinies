// The M2/M3 test arena: enemy groups guarding patrol points around the start.
// Lives outside the core so the core never names a species.

export const ARENA_SPAWNS = [
  ['puddler', [-6, 0, 18]],
  ['puddler', [-1, 0, 22]],
  ['bristleback', [16, 0, 14]],
  ['nibblerSwarm', [-18, 0, 6]],
  ['puddler', [10, 0, -18]],
  ['bristleback', [-12, 0, -20]],
];

/** Starting sack until the packing station arrives (M7). Listed top first. */
export const DEFAULT_LOADOUT = ['sparkMoth', 'glowworm', 'emberMite', 'emberMite', 'puddleSlug', 'frostSnail', 'slickBeetle'];

export function packDefaultSack(sim) {
  sim.sack.items.length = 0;
  for (const id of DEFAULT_LOADOUT.slice().reverse()) sim.pack(id);
  sim.pick(0);
}

export function populateTestArena(sim) {
  for (const [speciesId, pos] of ARENA_SPAWNS) sim.spawn(speciesId, { pos });
}
