import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { ROOT } from './helpers.js';
import { ROBOTS, COLORS, PLAIN, lookOf, readLook, colorOf } from '../src/game/players/look.js';
import { highlight, light, shift } from '../src/game/players/hue.js';

const list = JSON.parse(readFileSync(`${ROOT}assets/players/list.json`, 'utf8')), source = readFileSync(`${ROOT}src/game/players/motion.js`, 'utf8');

test('players: a look is always one that exists', () => {
  assert.deepEqual(lookOf(null), PLAIN); assert.deepEqual(lookOf('nonsense'), PLAIN); assert.deepEqual(lookOf({ body: 'tank', main: 'mud', second: 'blue' }), { ...PLAIN, second: 'blue' });
  assert.deepEqual(readLook('?robot=wheel,orange,white'), { body: 'wheel', main: 'orange', second: 'white' }); assert.deepEqual(readLook('?robot=tracks'), { ...PLAIN, body: 'tracks' }); assert.deepEqual(readLook(''), PLAIN);
  for (const l of [ROBOTS, COLORS]) assert.equal(new Set(l.map((x) => x.id)).size, l.length); for (const id of ['purple', 'orange', 'red', 'white']) assert.ok(COLORS.some((c) => c.id === id), `no ${id}`);
});
test('players: every robot from a file is in it, with a line in ASSETS.md, and within budget', () => {
  const data = readFileSync(`${ROOT}assets/players/players.glb`), names = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).nodes.map((n) => n.name);
  assert.ok(readFileSync(`${ROOT}ASSETS.md`, 'utf8').includes('| `assets/players/players.glb` |')); assert.ok(statSync(`${ROOT}assets/players/players.glb`).size < 512 * 1024);
  for (const r of ROBOTS.filter((x) => x.file)) { const p = list.find((x) => x.id === r.id); assert.ok(p && names.includes(r.id), `${r.id} is not in the file`); assert.ok(p.triangles <= 14500, `${r.id} has ${p.triangles} triangles`); assert.ok(p.size[1] < 2, `${r.id} is ${p.size[1]} m tall`); }
});
test('players: each has the joints that its way of moving turns', () => {
  const needs = { tracks: ['visor', 'hood', 'lens0', 'tank', 'tail', 'needle0', 'needle1', 'antL', 'antR', 'cogL0', 'cogR6'], wheel: ['wheel', 'carriage', 'gimbal', 'core', 'lid', 'lens5', 'eye5', 'needle0', 'antL', 'antR', 'cogL1', 'gear0'] };
  for (const p of list) {
    const names = p.joints.map(([n]) => n), at = Object.fromEntries(p.joints.map(([n, q]) => [n, q])); assert.equal(new Set(names).size, names.length); assert.ok(source.includes(`  ${p.id}: {`), `${p.id} has no way of moving`);
    for (const n of ['root', 'base', 'tilt', 'hips', 'body', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'net', ...needs[p.id]]) assert.ok(names.includes(n), `${p.id} has no ${n}`);
    p.joints.forEach(([n, , parent], i) => assert.ok(parent < i, `${p.id}: ${n} comes before what it hangs on`)); for (const [n] of p.how.needles) assert.ok(names.includes(n));
    // A staff is held 0.085 out and 0.14 down from the shoulder to the elbow, as on the robot on the ball.
    const [x, y] = at.armR, [ex, ey] = at.elbowR; assert.ok(Math.abs(x - ex - 0.085) < 0.002 && Math.abs(y - ey - 0.14) < 0.002, `${p.id}: a staff would float beside its hand`);
  }
});
test('players: the plates of the tracks lie on a closed way, one after the other, on the ground', () => {
  const { joints, how } = list.find((p) => p.id === 'tracks'), n = joints.filter(([k]) => k.startsWith('plateL')).length; assert.equal(how.path.length, n * 4);
  how.path.forEach((p, i) => { const q = how.path[(i + 1) % how.path.length], d = Math.hypot(p[0] - q[0], p[1] - q[1]); assert.ok(Math.abs(d - how.round / how.path.length) < 0.003, `a jump of ${d} at ${i}`); });
  joints.filter(([k]) => /^plateL/.test(k)).forEach(([k, at]) => { const p = how.path[Number(k.slice(6)) * 4]; assert.ok(Math.abs(at[1] - p[0]) < 0.001 && Math.abs(at[2] - p[1]) < 0.001); }); assert.ok(Math.abs(Math.min(...how.path.map((p) => p[0])) - 0.017) < 0.002);
});
test('players: highlights are found in every shade, and nothing else is taken for one', () => {
  const mix = (c, k) => (k > 0 ? c.map((x) => x + (1 - x) * k) : c.map((x) => x * (1 + k)));
  for (const [code, want] of [[colorOf('pink'), 1], ['#d32c74', 1], [colorOf('purple'), 2], ...['#535062', '#625e70', '#3b3947', '#cf9845', '#85838a', '#5d5b63', '#f3e4c6', '#131219', '#18171f', '#8d8fa6', '#4b4046'].map((c) => [c, 0])]) for (const k of [-0.6, -0.3, 0, 0.12]) assert.equal(highlight(...mix(light(code), k)), want, `${code} at ${k}`);
});
test('players: a shade keeps its shade in another colour', () => {
  const pink = light(colorOf('pink')), blue = light(colorOf('blue')), near = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
  assert.ok(near(shift(pink, pink, blue), blue)); assert.ok(near(shift(pink.map((x) => x * 0.5), pink, blue), blue.map((x) => x * 0.5))); assert.ok(near(shift(pink.map((x) => x + (1 - x) * 0.2), pink, blue), blue.map((x) => x + (1 - x) * 0.2)));
});
