// What the player looks like: which robot, and the two colours that light it up. Kept in the browser, apart from the
// save: it changes nothing in the rules. No Three.js here, so it can be tested.

const KEEP = 'tinies.look';

/** The robots to choose from. `file`: made in Blender (assets/players), else in code (player.js). */
export const ROBOTS = [
  { id: 'ball', name: 'Ball', line: 'A patched cape, a smile, and one ball to roll on' },
  { id: 'tracks', name: 'Tracks', line: 'One big eye in a hood that is much too large', file: true },
  { id: 'wheel', name: 'Wheel', line: 'Two old tyres full of eyes, on one big wheel', file: true },
];
/** The first of each is how the robots were drawn. */
export const COLORS = [
  { id: 'pink', name: 'Pink', color: '#f5418f' }, { id: 'purple', name: 'Purple', color: '#8248d8' }, { id: 'red', name: 'Red', color: '#ee2f2a' }, { id: 'orange', name: 'Orange', color: '#ff7417' },
  { id: 'yellow', name: 'Yellow', color: '#ffd21f' }, { id: 'green', name: 'Green', color: '#4fce45' }, { id: 'teal', name: 'Teal', color: '#17c9b6' }, { id: 'blue', name: 'Blue', color: '#2f86ff' }, { id: 'white', name: 'White', color: '#f4f1e8' },
];
export const PLAIN = { body: 'ball', main: 'pink', second: 'purple' };
const COLOR = Object.fromEntries(COLORS.map((c) => [c.id, c.color]));
export const colorOf = (id) => COLOR[id] || COLOR[PLAIN.main];

/** Anything, turned into a look that exists. */
export function lookOf(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, has = (list, id) => list.some((x) => x.id === id);
  return { body: has(ROBOTS, r.body) ? r.body : PLAIN.body, main: has(COLORS, r.main) ? r.main : PLAIN.main, second: has(COLORS, r.second) ? r.second : PLAIN.second };
}
/** The look chosen last. `?robot=wheel,orange,white` in the address shows another one, and keeps nothing. */
export function readLook(address = globalThis.location?.search || '') {
  const asked = new URLSearchParams(address).get('robot'); if (asked) { const [body, main, second] = asked.split(','); return lookOf({ body, main, second }); }
  try { return lookOf(JSON.parse(localStorage.getItem(KEEP) || 'null')); } catch { return lookOf(null); }
}
export function keepLook(look) { try { localStorage.setItem(KEEP, JSON.stringify(lookOf(look))); } catch { /* ignore */ } }
