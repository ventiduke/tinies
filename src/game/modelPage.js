// The model page: one creature's model beside its placeholder, in the game's daylight, and again in
// the colour of each fundamental, since a strain can change its dominant one through evolution.
//
//   model.html?creature=puddleSlug&view=front     views: angle, front, side, back
//   A creature modelled in code moves: &do=idle, walk or attack, or all three in turn. &at=1.5 holds one moment.
//   model.html?studio=slickBeetle,emberMite     creatures side by side at one size, in soft light

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadDb } from './loadData.js';
import { loadModels, flap } from './models.js';
import { placeholderBody } from './creatureBody.js';
import { withCoded } from './creatures/index.js';
import { createMotion } from './creatures/motion.js';
import { createPlayer, loadRobots } from './players/index.js';
import { readLook } from './players/look.js';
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

/** The player's movements side by side: ?player&view=back&robot=wheel,orange,white. With &one=still only that one, close by. */
const MOVES = { still: {}, walk: { vel: [0, 0, 5] }, sideways: { vel: [5, 0, 0] }, jump: { up: 0.9, vel: [0, 0, 5] }, aim: { charge: 1 }, throw: { act: 'throw' }, attack: { act: 'attack' }, scoop: { act: 'bend' }, net: { act: 'net' }, hurt: { hurt: 0.05 } };
function showPlayer() {
  const around = { front: 0.5, side: 1.57, back: 3.6, ahead: 0, behind: 3.14, left: -0.6 }[params.get('view')] ?? 0.5;
  const only = params.get('one'), look = readLook();
  Object.entries(MOVES).filter(([name]) => !only || name === only).forEach(([, move], i) => {
    const one = createPlayer(look);
    if (!only) one.view.position.set((i % 5) * 1.9 - 3.8, 0, i < 5 ? 0 : 2.4); one.view.rotation.y = around; scene.add(one.view);
    const beat = held ?? null;
    poses.push(() => {
      const base = { yaw: 0, vel: [0, 0, 0], up: 0, charge: null, load: i / 9, upset: i === 0 ? 1 : 0, hurt: 9, ...move };
      if (beat == null) { const t = performance.now() / 1000; if (move.act && t % 1.2 < 0.02) one.act(move.act); one.pose({ ...base, time: t, dt: 1 / 60 }); return; }
      if (one.done) return;
      one.done = true;
      for (let k = 0; k < 60; k++) one.pose({ ...base, time: beat - 1 + k / 60, dt: 1 / 60 });
      if (move.act) { one.act(move.act); for (let k = 0; k < 6; k++) one.pose({ ...base, time: beat + k / 60, dt: 1 / 60 }); }
    });
  });
}

/** Several creatures on a plain floor, each about a metre long, for comparing their style. */
async function studio(ids) {
  const [db, files] = await Promise.all([loadDb(), loadModels(), loadRobots()]), models = withCoded(files);
  document.querySelector('aside').hidden = true;
  scene.clear();
  scene.background = new THREE.Color(0xd9dde0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const key = new THREE.DirectionalLight(0xfff6ea, 2.3);
  key.position.set(-3, 5, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -Math.max(ids.length, 6), right: Math.max(ids.length, 6), top: 3, bottom: -3 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xb9b2a8, 1.9), floor);
  if (!ids.length) showPlayer();
  ids.forEach((id, i) => {
    const species = db.species[id], body = models.has(id) ? models.dress(id, 1, FUND_COLORS[dominant(species.composition)], 0).bodies[0]
      : placeholderBody(species.body.locomotion, species.body.size, new THREE.MeshStandardMaterial({ color: FUND_COLORS[dominant(species.composition)] }));
    const extent = measure(body).getSize(new THREE.Vector3());
    body.scale.multiplyScalar(1.05 / Math.max(extent.x, extent.y, extent.z));
    body.position.x = (i - (ids.length - 1) / 2) * 1.45;
    body.rotation.y = -0.6;
    body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(body);
    if (body.userData.pose) poses.push(body.userData.pose);
  });
  speed = 1;
  const reach = ids.length ? Math.max(2.9, ids.length * 1.45) : 9.5;
  controls.target.set(0, 0.36, 0);
  camera.position.set(0, 0.36 + reach * 0.34, reach);
  if (!ids.length && params.has('one')) { controls.target.set(0, 0.84, 0); camera.position.set(0, 0.84 + 1.45, 3.7); }
  controls.update();
  globalThis.__viewer = { ready: true, lines: ids, warnings: models.problems };
}

async function show() {
  const [db, files] = await Promise.all([loadDb(), loadModels()]);
  const models = withCoded(files);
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
  for (const body of row) { wings.push(...(body.userData.wings || [])); if (body.userData.pose) poses.push(body.userData.pose); }
  speed = species.body.speed;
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
const wings = [], poses = [], motion = createMotion(), held = params.has('at') ? Number(params.get('at')) : null;
let speed = 1;
/** The movements a creature makes in the game, played on the spot. */
function act(time) {
  const turn = Math.floor(time / 4) % 3, doing = params.get('do') || ['idle', 'walk', 'attack'][turn], beat = time % 1;
  motion.time = time;
  motion.pace = doing === 'walk' ? 1 : 0;
  motion.walked = time * speed;
  motion.untilHit = doing === 'attack' && beat < 0.5 ? 0.5 - beat : null;
  motion.sinceHit = doing === 'attack' && beat >= 0.5 ? beat - 0.5 : 99;
  for (const pose of poses) pose(motion);
}
renderer.setAnimationLoop((now) => { const t = held ?? now / 1000; flap(wings, t); act(t); renderer.render(scene, camera); });
(params.has('player') ? studio([]) : params.has('studio') ? studio(params.get('studio').split(',')) : show()).catch((err) => { info.textContent = `Could not show the model: ${err.message}`; console.error(err); });
