// The model page: one creature's model beside its placeholder, in the game's daylight, and again in
// the colour of each fundamental, since a strain can change its dominant one through evolution.
//
//   model.html?creature=puddleSlug&view=front     views: angle, front, side, back

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadDb } from './loadData.js';
import { loadModels, flap } from './models.js';
import { placeholderBody } from './creatureBody.js';
import { FUNDS, FUND_NAMES, FUND_COLORS, dominant } from '../core/vec.js';

const params = new URLSearchParams(location.search);
const info = document.getElementById('info');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb7d9);
scene.add(new THREE.HemisphereLight(0xdfeeff, 0x3a4a2a, 1.1)); // the same lights as a day in the wild
const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
sun.position.set(30, 50, 20);
scene.add(sun, new THREE.GridHelper(10, 20, 0x4b5a45, 0x7f9aa8)); // one square is half a metre
const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
const controls = new OrbitControls(camera, renderer.domElement);

const measure = (object) => { object.updateMatrixWorld(true); return new THREE.Box3().setFromObject(object, true); };
const metres = (box) => box.getSize(new THREE.Vector3()).toArray().map((n) => n.toFixed(2)).join(' × ');
function triangles(object) {
  let n = 0;
  object.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
}

async function show() {
  const [db, models] = await Promise.all([loadDb(), loadModels()]);
  const species = db.species[params.get('creature')] || db.playerSpecies[0];
  for (const s of db.speciesList) {
    const a = document.createElement('a');
    a.href = `?creature=${s.id}`; a.textContent = s.name + (models.has(s.id) ? ' ✓' : '');
    if (s === species) a.setAttribute('aria-current', 'page');
    document.getElementById('species').append(a);
  }

  const own = dominant(species.composition), size = species.body.size;
  const row = [placeholderBody(species.body.locomotion, size, new THREE.MeshStandardMaterial({ color: FUND_COLORS[own], roughness: 0.65 }))];
  const placeholder = measure(row[0]);
  const lines = [`Placeholder: ${metres(placeholder)} m (wide, high, long)`];
  const warnings = models.problems.slice();
  if (models.has(species.id)) {
    for (const f of [own, ...FUNDS.filter((x) => x !== own)]) row.push(models.dress(species.id, 1, FUND_COLORS[f]).bodies[0]);
    const box = measure(row[1]), extent = box.getSize(new THREE.Vector3()), wanted = placeholder.getSize(new THREE.Vector3());
    lines.push(`Model: ${metres(box)} m, ${triangles(row[1])} triangles`, `Shown: placeholder, then the model as ${[own, ...FUNDS.filter((x) => x !== own)].map((f) => FUND_NAMES[f]).join(', ')}`);
    if (Math.abs(box.min.y) > 0.03 * extent.y) warnings.push(`The model stands ${box.min.y.toFixed(3)} m from the floor.`);
    const ratio = extent.length() / wanted.length();
    if (ratio < 0.6 || ratio > 1.6) warnings.push(`The model is ${ratio.toFixed(1)} times the size of its placeholder, which the hit area is based on.`);
  } else lines.push('No model yet. Make it about this size.');
  if (species.body.swarmSize > 1) lines.push(`One of a swarm of ${species.body.swarmSize}, so keep it very light.`);

  // Side by side, standing on the same floor.
  let x = 0;
  for (const body of row) {
    const box = measure(body);
    body.position.x = x - box.min.x;
    x += box.max.x - box.min.x + size * 0.6;
    scene.add(body);
  }
  for (const body of row) wings.push(...(body.userData.wings || []));
  const all = new THREE.Box3();
  for (const body of row) all.union(measure(body));
  const middle = all.getCenter(new THREE.Vector3()), reach = Math.max(all.getSize(new THREE.Vector3()).length() * 1.25, size * 5);
  const VIEWS = { angle: [0.35, 0.45, 1], front: [0, 0.12, 1], side: [1, 0.2, 0.25], back: [0, 0.2, -1] };
  const from = new THREE.Vector3(...(VIEWS[params.get('view')] || VIEWS.angle)).normalize().multiplyScalar(reach);
  camera.position.copy(middle).add(from);
  controls.target.copy(middle);
  controls.update();
  info.textContent = [...lines, ...warnings.map((w) => `⚠ ${w}`)].join('\n');
  globalThis.__viewer = { ready: true, lines, warnings };
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const wings = [];
renderer.setAnimationLoop((now) => { flap(wings, now / 1000); renderer.render(scene, camera); });
show().catch((err) => { info.textContent = `Could not show the model: ${err.message}`; console.error(err); });
