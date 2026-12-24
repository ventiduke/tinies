import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { ROOT } from './helpers.js';
import { HORIZONS, PLACES, WEATHERS, groupsOf, layOut } from '../src/game/nature/recipes.js';
import { SEASONS, leafColor } from '../src/game/nature/seasons.js';

const list = JSON.parse(readFileSync(`${ROOT}assets/nature/list.json`, 'utf8')), byId = new Map(list.map((p) => [p.id, p])), groups = [...new Set(list.map((p) => p.group))];
const names = (group) => { const data = readFileSync(`${ROOT}assets/nature/${group}.glb`); return new Set(JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))).nodes.map((n) => n.name)); };

test('nature: every piece in the list is in its file, with its light version, and named once', () => {
  assert.equal(byId.size, list.length, 'an id is used twice');
  for (const g of groups) { const have = names(g); for (const p of list.filter((q) => q.group === g)) { assert.ok(have.has(p.id), `${g}.glb has no ${p.id}`); if (p.far) assert.ok(have.has(`${p.id}_far`), `${g}.glb has no light ${p.id}`); } }
});
test('nature: pieces and files stay within their budget, and are written down', () => {
  const assets = readFileSync(`${ROOT}ASSETS.md`, 'utf8'); let total = 0;
  for (const g of groups) { const size = statSync(`${ROOT}assets/nature/${g}.glb`).size; total += size; assert.ok(size < 1024 * 1024, `${g}.glb is ${Math.round(size / 1024)} KB`); assert.ok(assets.includes(`assets/nature/${g}.glb`), `${g}.glb has no line in ASSETS.md`); }
  assert.ok(total < 5.8 * 1024 * 1024, `all groups together are ${Math.round(total / 1024)} KB`);
  for (const p of list) { assert.ok(p.triangles <= (p.size[1] > 40 ? 6100 : 4000), `${p.id} has ${p.triangles} triangles`); assert.ok(p.size.every((x) => x > 0), `${p.id} has no size`); if (p.far) assert.ok(p.far < p.triangles * 0.75, `the light ${p.id} is hardly lighter`); if (p.leaves) for (const s of Object.keys(SEASONS)) assert.ok(leafColor(p.leaves, s, 0.5), `${s} has no colour for ${p.leaves}`); }
});
test('nature: places use pieces, skies and weather that exist', () => {
  const known = (id, where) => assert.ok(byId.has(id), `${where} uses ${id}, which is not in the list`);
  for (const [name, all] of Object.entries(HORIZONS)) for (const [id] of all) known(id, `horizon ${name}`);
  for (const [name, p] of Object.entries(PLACES)) {
    for (const [id] of p.put) known(id, name); for (const l of p.layers) for (const id of l.ids) known(id, name);
    assert.ok(HORIZONS[p.horizon], `${name}: horizon ${p.horizon}`); assert.ok(!p.weather || WEATHERS[p.weather], `${name}: weather ${p.weather}`); assert.ok(!p.season || SEASONS[p.season], `${name}: season ${p.season}`);
    for (const g of groupsOf(p, list)) assert.ok(existsSync(`${ROOT}assets/nature/${g}.glb`), `${name} needs ${g}`);
  }
});
test('nature: a place is the same every time, another seed gives another, and nothing stands in a lake', () => {
  const half = (id) => Math.max(byId.get(id).size[0], byId.get(id).size[2]) / 2;
  for (const [name, p] of Object.entries(PLACES)) {
    const a = layOut(p, { seed: 1, half }), all = [...a.values()].flat();
    assert.deepEqual([...a], [...layOut(p, { seed: 1, half })], `${name} changes`); assert.notDeepEqual([...a], [...layOut(p, { seed: 2, half })]);
    assert.ok(all.length > 150, `${name} is empty`); assert.ok(all.every((it) => it.at.every(Number.isFinite)), `${name} has a piece nowhere`);
    const lakes = p.water?.lakes || (p.water?.lake ? [p.water.lake] : []), placed = new Set(p.layers.filter((l) => !l.bank).flatMap((l) => l.ids)), bank = new Set(p.layers.filter((l) => l.bank).flatMap((l) => l.ids)), put = new Set(p.put.map(([id]) => id));
    for (const id of placed) if (!bank.has(id) && !put.has(id)) for (const { at: [x, , z] } of a.get(id) || []) for (const [lx, lz, r, , s = 1] of lakes) assert.ok(Math.hypot((x - lx) / s, z - lz) >= r, `${name}: ${id} stands in the water`);
  }
});
