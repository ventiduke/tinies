// The sounds are made in code (src/game/sound/). Nobody can listen here, so they are measured: nothing broken, no clicks at the
// ends, loops that close, and each sound where it belongs between low and high.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES, VOICES, RATE, make } from '../src/game/sound/recipes.js';
import { createCues } from '../src/game/sound/cues.js';
import { loadDb } from './helpers.js';

const db = loadDb(), all = Object.keys(RECIPES);
/** Where the middle of a sound lies, in Hz: how often it goes through zero, roughly. */
const middle = (o) => { let n = 0, sum = 0; for (let i = 1; i < o.length; i++) { const d = o[i] - o[i - 1]; n += d * d; sum += o[i] * o[i]; } return (Math.sqrt(n / sum) * RATE) / (2 * Math.PI); };
const rms = (o) => Math.sqrt(o.reduce((n, x) => n + x * x, 0) / o.length);

test('every sound can be made: finite, loud enough, never too loud, silent at its ends', () => {
  for (const id of all) for (let v = 0; v < RECIPES[id].vary; v++) {
    const o = make(id, v); let peak = 0; for (const x of o) { assert.ok(Number.isFinite(x), id); peak = Math.max(peak, Math.abs(x)); } assert.ok(peak <= 0.81 && peak > 0.5, `${id} ${v}: ${peak}`); assert.ok(rms(o) > 0.02, `${id} is nearly silent`);
    if (RECIPES[id].loop) { let step = 0; for (let i = 1; i < o.length; i++) step = Math.max(step, Math.abs(o[i] - o[i - 1])); assert.ok(Math.abs(o[0] - o.at(-1)) <= step * 1.01, `${id} does not close`); assert.ok(o.length / RATE >= 2); } else { assert.ok(Math.abs(o.at(-1)) < 0.01, `${id} is cut off`); assert.ok(Math.abs(o[0]) < 0.2, `${id} begins with a click`); assert.ok(o.length / RATE < 5, `${id} is long`); }
  }
});
test('the same recipe gives the same sound, versions differ', () => { assert.deepEqual(make('hitMine', 1), make('hitMine', 1)); assert.notDeepEqual(make('hitMine', 0), make('hitMine', 1)); });
test('low is low and high is high', () => {
  const at = (id) => middle(make(id)); for (const id of ['stomp', 'gloom', 'heartbeat', 'slam', 'farThunder']) assert.ok(at(id) < 700, `${id} ${at(id)}`); for (const id of ['birdA', 'birdB', 'crickets', 'cicadas', 'strikeSickle', 'steam']) assert.ok(at(id) > 2500, `${id} ${at(id)}`);
  assert.ok(at('pebbleback.yes') < at('puddleSlug.yes') && at('puddleSlug.yes') < at('sparkMoth.yes'), 'a small one sounds higher than a big one'); assert.ok(at('hitMine') < at('hitFriend'), 'your own hits are fuller');
});
test('all of it together stays small and quick to make', () => { let n = 0; for (const id of all) n += RECIPES[id].seconds * RECIPES[id].vary * RATE * 4; assert.ok(n < 60e6, `${n / 1e6} MB`); });

/** Listens to what would be played. */
function listener(sim = {}) { const heard = [], loops = {}; const sound = { play: (id, o = {}) => { assert.ok(RECIPES[id], `there is no sound ${id}`); assert.ok(!Object.values(o).some((x) => typeof x === 'number' && !Number.isFinite(x)), id); heard.push(id); }, loop: (id, k) => { assert.ok(RECIPES[id]?.loop, `${id} does not go round`); assert.ok(Number.isFinite(k), id); loops[id] = k; }, want() {}, hush() {}, hear: () => ({ gain: 1, pan: 0, dull: 0 }), set ear(v) {} }; const s = { player: { pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, state: 'active', rt: { hp: 100, maxHp: 100 } }, agents: [], zones: [], terrainAt: () => null, ...sim }; return { heard, loops, sim: s, cues: createCues(sound, { db, sim: s, view: { weather: null } }) }; }
test('whatever is named in the cues exists', () => {
  const text = readFileSync(new URL('../src/game/sound/cues.js', import.meta.url), 'utf8'); for (const [, id] of text.matchAll(/(?:play|loop)\('([a-zA-Z.]+)'/g)) assert.ok(RECIPES[id], id); for (const c of db.builds.creatures) assert.ok(VOICES.includes(c.id), `${c.id} has no voice`);
  const w = listener(), at = [1, 0, 1]; for (const s of db.builds.staffs) { w.heard.length = 0; w.cues.onEvent({ type: 'field', what: 'swing', item: s.id, pos: at }); assert.ok(w.heard.length); } for (const r of db.trip.reactions) w.cues.onEvent({ type: 'reaction', id: r.id, pos: at, power: 1 }); for (const f of db.modes.foes) for (const what of ['windup', 'felled', 'foeMove']) w.cues.onEvent({ type: 'field', what, foe: f.id, pos: at, size: f.size }); for (const t of db.trip.throws) w.cues.onEvent({ type: 'field', what: 'tossed', id: t.id, pos: at });
});
test('your hit and a friend\'s sound different, and being hurt is heard', () => {
  const w = listener(), hit = { type: 'field', what: 'hit', damage: 9, pos: [0, 1, 2], size: 0.5 }; w.cues.onEvent({ ...hit, by: 'you' }); w.cues.onEvent({ ...hit, by: 'friend' }); assert.deepEqual(w.heard, ['hitMine', 'hitFriend']); w.cues.onEvent({ type: 'field', what: 'meHurt', damage: 9, share: 0.09, pos: [0, 1, 0] }); assert.ok(w.heard.includes('meHurt'));
});
test('rolling is heard while the player rolls, and birds sing at home', () => {
  const w = listener({ yard: {} }); w.cues.update(0.1, { mode: 'home', paused: false }); assert.equal(w.loops.roll, 0); w.sim.player.vel = [6, 0, 0]; w.cues.update(0.1, { mode: 'home', paused: false }); assert.ok(w.loops.roll > 0.4 && w.loops.wind > 0); for (let i = 0; i < 900; i++) w.cues.update(0.1, { mode: 'home', paused: false }); assert.ok(w.heard.some((id) => id.startsWith('bird')));
});
