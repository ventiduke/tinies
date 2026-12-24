// Friends whose bodies come from the creature library (beasts/): loaded once at the start, in the form in which the
// game's own creatures are kept (index.js). If the file cannot be loaded, they get the placeholder like any other.

import { loadBeasts } from '../beasts/library.js';

/** Species of the game, and which body of the library each wears. */
const WEARS = { bee: ['bee', { size: 1.55 }, -0.75], fox: ['fox', { size: 1.15 }] }; // body, how, and how far down: the game lifts those that fly by itself

export async function loadGuests() {
  try { const lib = await loadBeasts(['gentle']); return Object.fromEntries(Object.entries(WEARS).map(([id, [body, how, down = 0]]) => { const kind = lib.kind(body, how); return [id, { ...kind, build(mat) { const made = kind.build(mat); made.mesh.position.y += down; return made; } }]; })); }
  catch (err) { console.warn(`Library creatures not loaded, using placeholders. ${err.message}`); return {}; }
}
