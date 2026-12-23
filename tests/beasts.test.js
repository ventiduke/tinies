import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { ROOT } from './helpers.js';
import { PLACES } from '../src/game/nature/recipes.js';

const list = JSON.parse(readFileSync(`${ROOT}assets/beasts/list.json`, 'utf8')), byId = new Map(list.map((p) => [p.id, p])), groups = [...new Set(list.map((p) => p.group))];
const PLANS = [...readFileSync(`${ROOT}src/game/beasts/pose.js`, 'utf8').matchAll(/^ {2}(\w+)\(j, B, f, m, s\) \{/gm)].map((m) => m[1]);

test('beasts: every creature is in its file, named once, and within budget', () => {
  assert.equal(byId.size, list.length, 'an id is used twice'); const assets = readFileSync(`${ROOT}ASSETS.md`, 'utf8');
  for (const g of groups) {
    const data = readFileSync(`${ROOT}assets/beasts/${g}.glb`), names = new Set(JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).nodes.map((n) => n.name));
    for (const p of list.filter((q) => q.group === g)) assert.ok(names.has(p.id), `${g}.glb has no ${p.id}`);
    assert.ok(statSync(`${ROOT}assets/beasts/${g}.glb`).size < 512 * 1024, `${g}.glb is too large`); assert.ok(assets.includes(`assets/beasts/${g}.glb`), `${g}.glb has no line in ASSETS.md`);
  }
  for (const p of list) { assert.ok(p.triangles <= 2500, `${p.id} has ${p.triangles} triangles`); assert.ok(p.note, `${p.id} has no note`); }
});
test('beasts: every body has joints its way of moving can use', () => {
  const needs = { quad: ['legL0', 'legR0', 'legL1', 'legR1', 'head'], biped: ['legL0', 'legR0'], bird: ['legL0', 'legR0', 'wingL', 'wingR'], hop: ['legL0', 'legL1'], crawl: ['legL0', 'legL1', 'shinL0'], fly: ['body'], swim: ['tail0'], float: ['head'], roll: ['ball'], rooted: ['stem0'], blob: ['body'] };
  for (const p of list) {
    assert.ok(PLANS.includes(p.plan), `${p.id}: no plan ${p.plan}`); const names = p.joints.map(([n]) => n);
    assert.equal(new Set(names).size, names.length, `${p.id} has a joint twice`); assert.equal(names[0], 'body', `${p.id} starts with ${names[0]}`); for (const n of needs[p.plan]) assert.ok(names.includes(n), `${p.id} (${p.plan}) has no ${n}`);
    assert.ok(names.some((n) => n.startsWith('eye')) || ['sandworm', 'snapper'].includes(p.id), `${p.id} has no eyes`); // those two find you without
    p.joints.forEach(([n, at, parent], i) => { assert.ok(parent < i, `${p.id}: ${n} comes before what it hangs on`); assert.ok(at.every(Number.isFinite)); });
  }
});
test('beasts: places name creatures that exist', () => { for (const [name, p] of Object.entries(PLACES)) for (const [id, x, z, reach] of p.beasts || []) { assert.ok(byId.has(id), `${name} has no such creature: ${id}`); assert.ok([x, z, reach].every(Number.isFinite), `${name}: ${id} stands nowhere`); } });
