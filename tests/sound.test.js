// The sounds are made in code (src/game/sound/). Nobody can listen here, so they are measured: nothing broken, no clicks at the
// ends, loops that close, and each sound where it belongs between low and high.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES, VOICES, RATE, make } from '../src/game/sound/recipes.js';
import { loudness } from '../src/game/sound/dsp.js';
import { NAMES, nameOf } from '../src/game/sound/names.js';
import { createCues } from '../src/game/sound/cues.js';
import { loadDb } from './helpers.js';

const db = loadDb(), all = Object.keys(RECIPES);
/** Where the middle of a sound lies, in Hz: how often it goes through zero, roughly. */
const middle = (o) => { let n = 0, sum = 0; for (let i = 1; i < o.length; i++) { const d = o[i] - o[i - 1]; n += d * d; sum += o[i] * o[i]; } return (Math.sqrt(n / sum) * RATE) / (2 * Math.PI); };
const SAMPLES = new Map(), sound = (id, v = 0) => { const k = `${id} ${v}`; if (!SAMPLES.has(k)) SAMPLES.set(k, make(id, v)); return SAMPLES.get(k); };

test('every sound can be made: finite, never too loud, silent at its ends, and as loud as its recipe says', () => {
  for (const id of all) for (let v = 0; v < RECIPES[id].vary; v++) {
    const q = RECIPES[id], o = sound(id, v); let peak = 0; for (const x of o) { if (!Number.isFinite(x)) assert.fail(id); peak = Math.max(peak, Math.abs(x)); } assert.ok(peak < 0.99 && peak > 0.002, `${id} ${v}: ${peak}`); assert.ok(Math.abs(loudness(o, !!q.loop) - q.db) < 1, `${id} ${v}: ${loudness(o, !!q.loop)} instead of ${q.db}`);
    if (q.loop) { let step = 0; for (let i = 1; i < o.length; i++) step = Math.max(step, Math.abs(o[i] - o[i - 1])); assert.ok(Math.abs(o[0] - o.at(-1)) <= step * 1.01, `${id} does not close`); assert.ok(o.length / RATE >= 4); } else { assert.ok(Math.abs(o.at(-1)) < 0.03 * peak, `${id} is cut off`); assert.ok(Math.abs(o[0]) < 0.25 * peak, `${id} begins with a click`); assert.ok(o.length / RATE < 6, `${id} is long`); }
  }
});
test('the land lies far below a blow, every bit of it, even in a storm', () => {
  for (const id of all) { const q = RECIPES[id]; assert.ok(['effects', 'ambience'].includes(q.kind) && q.part, id); if (q.kind === 'ambience' && id !== 'farThunder') assert.ok(q.db <= RECIPES.hitMine.db - (q.loop ? 20 : 18), `${id}: ${q.db}`); } assert.ok( RECIPES.hitFriend.db < RECIPES.hitMine.db - 5);
});
test('every sound has a name on the listening page', () => { for (const id of all) assert.ok(nameOf(id) && !nameOf(id).includes('undefined'), id); for (const id of Object.keys(NAMES)) assert.ok(RECIPES[id], id); });
test('the same recipe gives the same sound, versions differ', () => { assert.deepEqual(make('hitMine', 1), make('hitMine', 1)); assert.notDeepEqual(make('hitMine', 0), make('hitMine', 1)); });
test('low is low and high is high', () => {
  const at = (id) => middle(sound(id)); for (const id of ['stomp', 'gloom', 'heartbeat', 'slam', 'farThunder']) assert.ok(at(id) < 700, `${id} ${at(id)}`); for (const id of ['birdA', 'birdB', 'crickets', 'cicadas', 'strikeSickle', 'steam', 'leaves']) assert.ok(at(id) > 2500, `${id} ${at(id)}`);
  assert.ok(at('pebbleback.yes') < at('gnasherGrub.yes') && at('gnasherGrub.yes') < at('emberMite.yes'), 'a small one sounds higher than a big one'); assert.ok(at('hitMine') < at('hitFriend'), 'your own hits are fuller');
});
test('all of it together stays small', () => { let n = 0; for (const id of all) if (!RECIPES[id].who) for (let v = 0; v < RECIPES[id].vary; v++) n += sound(id, v).length * 4; assert.ok(n < 72e6, `${n / 1e6} MB`); });
test('what goes on for long does not repeat itself within a few seconds', () => { // how much one second is like any later one
  for (const id of ['wind', 'gale', 'leaves', 'rain', 'river', 'sea', 'fire']) { const o = sound(id), n = RATE / 2; let most = 0; for (let lag = RATE; lag < Math.min(o.length - n, RATE * 9); lag += 97) { let a = 0, b = 0, c = 0; for (let i = 0; i < n; i += 5) { const x = o[i], y = o[i + lag]; a += x * y; b += x * x; c += y * y; } most = Math.max(most, a / Math.sqrt(b * c + 1e-12)); } assert.ok(most < 0.75, `${id}: ${most}`); }
});

/** Listens to what would be played. */
function listener(sim = {}) { const heard = [], loops = {}; const sound = { play: (id, o = {}) => { assert.ok(RECIPES[id], `there is no sound ${id}`); assert.ok(!Object.values(o).some((x) => typeof x === 'number' && !Number.isFinite(x)), id); heard.push(id); }, loop: (id, k) => { assert.ok(RECIPES[id]?.loop, `${id} does not go round`); assert.ok(Number.isFinite(k), id); loops[id] = k; }, want() {}, hush() {}, hear: () => ({ gain: 1, pan: 0, dull: 0 }), set ear(v) {} }; const s = { player: { pos: [0, 0, 0], vel: [0, 0, 0], yaw: 0, state: 'active', rt: { hp: 100, maxHp: 100 } }, agents: [], zones: [], terrainAt: () => null, ...sim }; const view = { weather: null }; return { heard, loops, view, sim: s, cues: createCues(sound, { db, sim: s, view }) }; }
test('whatever is named in the cues exists', () => {
  const text = readFileSync(new URL('../src/game/sound/cues.js', import.meta.url), 'utf8'); for (const [, id] of text.matchAll(/(?:play|loop)\('([a-zA-Z.]+)'/g)) assert.ok(RECIPES[id], id); for (const c of db.builds.creatures) assert.ok(VOICES.includes(c.id), `${c.id} has no voice`);
  const w = listener(), at = [1, 0, 1]; for (const s of db.builds.staffs) { w.heard.length = 0; w.cues.onEvent({ type: 'field', what: 'swing', item: s.id, pos: at }); assert.ok(w.heard.length); } for (const r of db.trip.reactions) w.cues.onEvent({ type: 'reaction', id: r.id, pos: at, power: 1 }); for (const f of db.modes.foes) for (const what of ['windup', 'felled', 'foeMove']) w.cues.onEvent({ type: 'field', what, foe: f.id, pos: at, size: f.size }); for (const t of db.trip.throws) w.cues.onEvent({ type: 'field', what: 'tossed', id: t.id, pos: at });
});
test('your hit and a friend\'s sound different, and being hurt is heard', () => {
  const w = listener(), hit = { type: 'field', what: 'hit', damage: 9, pos: [0, 1, 2], size: 0.5 }; w.cues.onEvent({ ...hit, by: 'you' }); w.cues.onEvent({ ...hit, by: 'friend' }); assert.deepEqual(w.heard, ['hitMine', 'hitFriend']); w.cues.onEvent({ type: 'field', what: 'meHurt', damage: 9, share: 0.09, pos: [0, 1, 0] }); assert.ok(w.heard.includes('meHurt'));
});
test('rolling is heard while the player rolls, and birds sing at home', () => {
  const w = listener({ yard: {} }); w.cues.update(0.1, { mode: 'home', paused: false }); assert.equal(w.loops.roll + w.loops.motor, 0); w.sim.player.vel = [6, 0, 0]; w.cues.update(0.1, { mode: 'home', paused: false }); assert.ok(w.loops.roll > 0.4 && w.loops.motor > 0.4 && w.loops.wind > 0); for (let i = 0; i < 900; i++) w.cues.update(0.1, { mode: 'home', paused: false }); assert.ok(w.heard.some((id) => id.startsWith('bird')));
});
/** The loudness of all that goes on at once, in decibels: only the land, or only the player. */
const sum = (loops, kind) => 10 * Math.log10(Object.entries(loops).reduce((n, [id, k]) => n + (RECIPES[id].kind === kind ? 10 ** (RECIPES[id].db / 10) * k * k : 0), 1e-9));
/** A trip through one kind of country in one kind of weather. */
function trip(top, sky) { const w = listener({ mode: { id: 'trip', field: null, friends: { groups: [] }, world: { wide: 2, regions: { at: () => ({ list: [[top, 1]], top, inland: 400 }) }, roads: { near: () => ({ road: null }) } } } }); w.view.weather = { hour: 'noon', wind: 0.75, ...sky }; let most = -99; for (let i = 0; i < 1200; i++) { w.cues.update(0.1, { mode: 'run', paused: false }); most = Math.max(most, sum(w.loops, 'ambience')); } return { ...w, most }; }
test('on a calm day the land is quieter than the ball that rolls, and a storm is heard but stays far below a blow', () => {
  for (const top of ['meadow', 'forest', 'snow', 'desert', 'city']) { const w = trip(top); assert.ok(w.most < RECIPES.motor.db - 7, `${top}: ${w.most}`); assert.ok(w.loops.wind < 0.1); }
  const home = listener({ yard: {} }); for (let i = 0; i < 20; i++) home.cues.update(0.1, { mode: 'home', paused: false }); assert.ok(home.loops.wind < 0.1 && home.loops.leaves < 0.1);
  const bad = trip('forest', { wind: 3, storm: 1, rain: 1, gale: 0.5 }); assert.ok(bad.most > RECIPES.hitMine.db - 23 && bad.most < RECIPES.hitMine.db - 14, `${bad.most}`);
});
test('the ball whirs on every ground, quietly, and never thumps', () => {
  for (const [top, id] of [['meadow', 'roll'], ['forest', 'rollLeaf'], ['snow', 'rollSnow'], ['desert', 'rollSand'], ['city', 'rollStone'], ['marsh', 'roll']]) {
    const w = trip(top); w.heard.length = 0; w.sim.player.vel = [6, 0, 0]; for (let i = 0; i < 20; i++) w.cues.update(0.1, { mode: 'run', paused: false }); assert.ok(w.loops[id] > 0.4 && w.loops.motor > 0.4, top); assert.ok(sum(w.loops, 'effects') < RECIPES.hitMine.db - 24, top);
  }
  // Thumping is a loudness that jumps, or a deep sound. Every 25 ms: the loud moments stand hardly above the others.
  for (const id of ['motor', 'roll', 'rollLeaf', 'rollSand', 'rollSnow', 'rollStone', 'grass']) { const o = sound(id), n = RATE / 40, e = []; for (let i = 0; i + n < o.length; i += n) { let a = 0; for (let k = 0; k < n; k++) a += o[i + k] ** 2; e.push(Math.sqrt(a / n)); } e.sort((a, b) => a - b); const up = 20 * Math.log10(e[Math.floor(e.length * 0.95)] / e[e.length >> 1]); assert.ok(up < 4, `${id} thumps: ${up}`); assert.ok(middle(o) > 450, `${id} is deep: ${middle(o)}`); }
});
test('a blow is heard on what the foe is made of', () => { const w = listener(); for (const [foe, id] of [['ooze', 'onWet'], ['giant', 'onStone'], ['nest', 'onWood'], ['brute', 'onFlesh']]) { w.heard.length = 0; w.cues.onEvent({ type: 'field', what: 'hit', damage: 9, by: 'you', foe, pos: [0, 1, 2], size: 1 }); assert.deepEqual(w.heard, [id, 'hitMine']); } });
