// Every effect, by name. No Three.js here. An effect is [what it is, how it is drawn at a moment].
//
// long: seconds it takes. loops: goes on until stopped, then needs `fade` seconds to clear.
// span: metres from its middle to its edge. tall: metres, if it is much higher than wide.
// reach: how far it goes if nobody says where to. on: made to sit on a body about a metre tall.
// tone, second: its colours, which `tint` and `second` replace.

import { dark } from './dark.js';
import { earth } from './earth.js';
import { fire } from './fire.js';
import { hits } from './hits.js';
import { machines } from './machines.js';
import { magic } from './magic.js';
import { storm } from './storm.js';
import { water } from './water.js';
import { world } from './world.js';

const GROUPS = { hits, fire, water, storm, earth, magic, dark, machines, world };
export const EFFECTS = {};
for (const [group, all] of Object.entries(GROUPS)) for (const [id, [about, draw]] of Object.entries(all)) { if (EFFECTS[id]) throw new Error(`Two effects are called "${id}"`); EFFECTS[id] = { id, group, ...about, draw }; }
export const TITLES = { hits: 'Blows and movement', fire: 'Fire', water: 'Water and ice', storm: 'Storm and wind', earth: 'Earth and growing things', magic: 'Light and wonder', dark: 'Poison, goo and shadow', machines: 'Machines', world: 'Finds and places' };
