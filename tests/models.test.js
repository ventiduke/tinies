import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ROOT, loadDb } from './helpers.js';
import { createSim, FIXED_DT } from '../src/core/sim.js';
import { readTestView, fixedCamera } from '../src/game/testView.js';

const { creatures } = JSON.parse(readFileSync(`${ROOT}data/models.json`, 'utf8'));
const CAN_LOAD = ['EXT_meshopt_compression', 'KHR_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_texture_transform',
  'KHR_materials_unlit', 'KHR_materials_emissive_strength', 'KHR_materials_specular', 'KHR_materials_ior'];

/** The description at the start of a GLB file. */
function readGlb(path) {
  const data = readFileSync(path);
  assert.equal(data.toString('latin1', 0, 4), 'glTF', `${path} is not a GLB file`);
  assert.equal(data.readUInt32LE(8), data.length, `${path} is cut short`);
  return { bytes: data.length, gltf: JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12))) };
}

test('models: every listed model exists, fits the budget and can be loaded', () => {
  const db = loadDb(), assets = readFileSync(`${ROOT}ASSETS.md`, 'utf8');
  for (const [id, { file, tint = 0 }] of Object.entries(creatures)) {
    assert.ok(db.species[id], `${id} is not a species`);
    assert.match(file, /^assets\/models\/[\w-]+\.glb$/, `${id}: keep models in assets/models/`);
    assert.ok(tint >= 0 && tint <= 1, `${id}: tint goes from 0 to 1`);
    assert.ok(existsSync(ROOT + file), `${file} is missing`);
    assert.ok(assets.includes(`| \`${file}\` |`) || assets.includes(`| ${file} |`), `${file} has no line in ASSETS.md`);
    const { bytes, gltf } = readGlb(ROOT + file), swarm = db.species[id].body.swarmSize > 1;
    for (const e of gltf.extensionsRequired || []) assert.ok(CAN_LOAD.includes(e), `${file} needs ${e}, which the game cannot read`);
    let triangles = 0;
    for (const m of gltf.meshes) for (const p of m.primitives) triangles += gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3;
    assert.ok(triangles <= (swarm ? 600 : 3000), `${file} has ${triangles} triangles`);
    assert.ok(bytes <= (swarm ? 100 : 300) * 1024, `${file} is ${Math.round(bytes / 1024)} KB`);
  }
});

test('models: wings hang from hinges that are at the body, before and after compression', () => {
  const hinges = (path) => { const { nodes } = readGlb(path).gltf; return nodes.filter((n) => /^wing/i.test(n.name || '') && n.children).map((n) => ({ ...n, hasMesh: nodes[n.children[0]].mesh != null })); };
  const small = hinges(`${ROOT}assets/models/sparkMoth.glb`), original = hinges(`${ROOT}art/blender/sparkMoth.glb`);
  assert.equal(small.length, 4);
  for (const wing of small) {
    assert.ok(wing.hasMesh, `${wing.name} holds its mesh`);
    assert.ok(!wing.scale && !wing.rotation, `${wing.name} is only moved`);
    const [x, y] = wing.translation, before = original.find((n) => n.name === wing.name).translation;
    assert.ok(Math.abs(x) > 0.02 && Math.abs(x) < 0.1 && y > 0, `${wing.name} turns at the side of the body`);
    wing.translation.forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 0.001, `${wing.name} has moved`));
  }
});

test('test view: switches are read safely, and nothing is fixed unless asked for', () => {
  const read = (q) => readTestView(new URLSearchParams(q));
  assert.deepEqual(read(''), { hud: true, freeze: null, cam: null, look: null });
  assert.deepEqual(read('hud=0&freeze=300&cam=close&look=puddleSlug'), { hud: false, freeze: 300, cam: 'close', look: 'puddleSlug' });
  assert.equal(read('cam=hero').cam, null); // the player's own camera
  assert.equal(read('cam=toString').cam, null);
  assert.equal(read('freeze=soon').freeze, null);
  assert.equal(read('freeze=1e12').freeze, 36000);
});

test('test view: the close camera stands in front of the species asked for', () => {
  const sim = createSim(loadDb(), { seed: 1 });
  sim.spawn('emberMite', { pos: [3, 0, 0] });
  const slug = sim.spawn('puddleSlug', { pos: [0, 0, 9] });
  sim.step(FIXED_DT, { yaw: 0, pitch: 0 });
  const { from, to } = fixedCamera({ cam: 'close', look: 'puddleSlug' }, sim);
  assert.ok(Math.hypot(to[0] - slug.pos[0], to[2] - slug.pos[2]) < 1e-9);
  const ahead = (from[0] - to[0]) * Math.sin(slug.yaw) + (from[2] - to[2]) * Math.cos(slug.yaw);
  assert.ok(ahead > 1, 'in front of it');
  assert.equal(fixedCamera({ cam: 'close', look: 'nobody' }, sim), null);
  assert.equal(fixedCamera({ cam: null }, sim), null);
});
