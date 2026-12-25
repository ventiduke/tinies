// The nature page: every piece of the library side by side, and the ready-made places with any weather.
//
//   nature.html                        the first group of pieces
//   nature.html?group=rocks&snow=0.7   one group, under snow
//   nature.html?only=oak1,moon1        just these pieces, close by
//   nature.html?place=pineForest&time=night&weather=snow
//   &hud=0 hides the buttons, &at=12 holds one moment: for pictures.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { shared } from '../scenery/kit.js';
import { loadNature, natureList } from './library.js';
import { climate } from './material.js';
import { PLACES, buildPlace } from './places.js';
import { SEASONS } from './seasons.js';
import { SKIES } from './sky.js';
import { WEATHERS } from './weather.js';

const params = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), held = params.has('at') ? Number(params.get('at')) : null, only = params.get('only')?.split(',') || null;
const TITLES = { trees: 'Trees', plants: 'Plants', rocks: 'Rocks, ice and sand', ruins: 'Ruins', homes: 'Homes', village: 'Village', relics: 'Relics', lairs: 'Lairs and camps', land: 'Mountains', sky: 'Sky' };
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 900), controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = 1.55;
const state = { only, group: params.get('group') || 'trees', place: params.get('place'), season: params.get('season') || '', time: params.get('time') || '', weather: params.get('weather') || '', snow: Number(params.get('snow') || 0), wind: Number(params.get('wind') || 1), wet: Number(params.get('wet') || 0) };
let scene = new THREE.Scene(), tick = () => {}, spots = [], nature = null, busy = 0, place = null;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const button = (text, on, press) => { const b = el('button', { type: 'button', textContent: text }); if (on != null) b.setAttribute('aria-pressed', on); b.addEventListener('click', press); return b; };

function clear() {
  for (const s of spots) s.label?.remove();
  place?.dispose(); place = null; spots = []; tick = () => {}; $('card').hidden = true;
  scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.isLight) o.shadow?.map?.dispose(); });
  scene = new THREE.Scene();
}

/** One group on a plain floor, in rows, with its names below. */
async function showGroup() {
  const mine = ++busy;
  $('status').textContent = 'Loading…';
  const all = await natureList(), lib = await loadNature(state.only ? [...new Set(all.filter((p) => state.only.includes(p.id)).map((p) => p.group))] : [state.group]); if (mine !== busy) return;
  nature = lib; clear();
  scene.background = new THREE.Color('#dfe3e0');
  const list = state.only ? lib.list.filter((p) => state.only.includes(p.id)) : lib.list, area = list.reduce((s, p) => s + (p.size[0] + 1) * (Math.max(p.size[2], p.size[1] * 0.55) + 1), 0), room = Math.max(0.35, Math.sqrt(area / list.length) * 0.16), wide = Math.sqrt(area) * 1.55;
  const rows = [[]]; let x = 0;
  // The tallest stand at the back.
  for (const p of [...list].sort((a, b) => Math.round(b.size[1] / 3) - Math.round(a.size[1] / 3))) { const w = Math.max(p.size[0], room * 2) + room; if (x + w > wide && rows.at(-1).length) { rows.push([]); x = 0; } rows.at(-1).push({ p, x: x + w / 2, w }); x += w; }
  let z = 0, reach = 0, tall = 0;
  for (const row of rows) {
    const deep = Math.max(...row.map(({ p }) => p.size[2])), high = Math.max(...row.map(({ p }) => p.size[1])), total = row.at(-1).x + row.at(-1).w / 2;
    z += deep / 2 + high * 0.35 + room; reach = Math.max(reach, total); tall = Math.max(tall, high);
    for (const { p, x: px } of row) {
      const at = [px - total / 2, 0, z], mesh = lib.spread(p.id, [{ at }], { season: state.season || null });
      mesh.userData.id = p.id; scene.add(mesh);
      const label = el('span', { textContent: p.id }); $('labels').append(label);
      spots.push({ mesh, label, at: new THREE.Vector3(at[0], 0, z + p.size[2] / 2 + room * 0.35), id: p.id });
    }
    z += deep / 2 + room;
  }
  const middle = z / 2, floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.ShadowMaterial({ opacity: 0.2, color: '#1b2f45' }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  const sun = new THREE.DirectionalLight('#FFF0D2', 3.1), half = Math.max(reach, z) * 0.62 + tall;
  sun.position.set(-half * 0.8, half * 1.5, middle + half * 0.7); sun.target.position.set(0, 0, middle); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0005; sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 5 });
  scene.add(floor, sun, sun.target, new THREE.HemisphereLight('#CFE6FF', '#8a8f7c', 1.55));
  fit(reach, z, tall, middle);
  $('status').textContent = '';
}

/** A ready-made place. The look around starts where a player would stand. */
async function showPlace(keep = false) {
  const mine = ++busy; $('status').textContent = 'Loading…';
  const next = new THREE.Scene(), made = await buildPlace(state.place, next, renderer, { time: state.time || null, weather: state.weather || null, season: state.season || undefined });
  if (mine !== busy) { made.dispose(); return; }
  const wear = [climate.wet.value, climate.snow.value, climate.wind.value]; clear(); [climate.wet.value, climate.snow.value, climate.wind.value] = wear;
  scene = next; place = made; tick = (t) => made.update(camera, controls.target, t);
  if (!keep) { camera.near = 0.1; camera.far = 1500; camera.fov = 50; camera.updateProjectionMatrix(); camera.position.set(0.5, 2.6, 12.5); controls.target.set(0, 3.3, 0); controls.update(); }
  $('status').textContent = '';
}
const show = (keep) => { if (state.place) showPlace(keep); else { camera.fov = 32; showGroup(); } };

function fit(wide, deep, tall, middle) {
  // As close as shows everything.
  camera.near = 0.1; camera.far = 3000; camera.updateProjectionMatrix();
  const box = [-1, 1].flatMap((x) => [[0, 0], [0, tall], [deep, 0], [deep * 0.8, tall * 0.4]].map(([z, y]) => new THREE.Vector3(x * wide * 0.5, y, z))), p = new THREE.Vector3();
  let near = 1, far = 600;
  for (let i = 0; i < 22; i++) {
    const d = (near + far) / 2; controls.target.set(0, tall * 0.25, middle); camera.position.set(0, tall * 0.25 + d * 0.5, middle + d * 0.866); camera.lookAt(controls.target); camera.updateMatrixWorld();
    if (box.every((c) => { p.copy(c).project(camera); return p.z < 1 && Math.abs(p.x) < 0.95 && p.y < 0.8 && p.y > -0.86; })) far = d; else near = d;
  }
  camera.near = Math.max(0.05, far / 200); camera.far = Math.max(900, far * 6); camera.updateProjectionMatrix(); controls.update();
}

/** What a piece is, and the line that puts it in a place. */
function card(id) {
  const p = nature.info(id), code = `const nature = await loadNature(['${p.group}']);\nscene.add(nature.spread('${id}', [{ at: [0, 0, 0] }]));`;
  const copy = button('Copy the code', null, async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'Copied'; } catch { copy.textContent = 'Could not copy'; } });
  $('card').replaceChildren(el('h2', { textContent: id }), ...(p.note ? [el('p', { textContent: p.note })] : []), el('p', { textContent: `${p.size.join(' × ')} m (wide, high, deep)` }), el('p', { textContent: `${p.triangles} triangles${p.far ? `, ${p.far} from far away` : ''}` }), el('p', { textContent: `Tags: ${p.tags.join(', ')}` }), el('pre', { textContent: code }), copy);
  $('card').hidden = false;
}

const ray = new THREE.Raycaster(), down = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => down.set(e.clientX, e.clientY));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (state.place || down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  const hit = ray.intersectObjects(spots.map((s) => s.mesh), false)[0]; if (hit) card(hit.object.userData.id); else $('card').hidden = true;
});

function menu() {
  const groups = Object.keys(TITLES);
  $('tabs').replaceChildren(...groups.filter((g) => known.has(g)).map((g) => button(TITLES[g], !state.place && !state.only && g === state.group, () => { state.place = null; state.only = null; state.group = g; menu(); show(); })), el('a', { href: 'creatures.html', textContent: 'Creatures' }), el('a', { href: 'effects.html', textContent: 'Effects' }), el('a', { href: 'sounds.html', textContent: 'Sounds' }), el('hr'), ...Object.entries(PLACES).map(([id, p]) => button(p.title, id === state.place, () => { Object.assign(state, { place: id, time: '', weather: '', season: '' }); menu(); show(); })));
  const slide = (name, key, most) => { const i = el('input', { type: 'range', min: 0, max: most, step: 0.05, value: state[key] }); i.addEventListener('input', () => { state[key] = Number(i.value); }); return el('label', {}, name, i); };
  const choice = (name, key, first, all) => { const s = el('select'); s.append(el('option', { value: '', textContent: first }), ...all.map((k) => el('option', { value: k, textContent: k[0].toUpperCase() + k.slice(1), selected: k === state[key] }))); s.addEventListener('change', () => { state[key] = s.value; show(true); }); return el('label', {}, name, s); };
  if (state.place) { $('controls').replaceChildren(choice('Time', 'time', 'As made', Object.keys(SKIES)), choice('Weather', 'weather', 'As made', Object.keys(WEATHERS)), choice('Season', 'season', 'As made', Object.keys(SEASONS))); return; }
  $('controls').replaceChildren(
    el('div', {}, ...[['', 'As made'], ...Object.keys(SEASONS).map((s) => [s, s[0].toUpperCase() + s.slice(1)])].map(([s, t]) => button(t, s === state.season, () => { state.season = s; menu(); showGroup(); }))),
    slide('Snow', 'snow', 1), slide('Rain', 'wet', 1), slide('Wind', 'wind', 3));
}

const v = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const w = innerWidth, h = innerHeight;
  if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || camera.aspect !== w / h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  shared.time.value = held ?? now / 1000; if (!state.place) { climate.snow.value = state.snow; climate.wet.value = state.wet; climate.wind.value = state.wind; }
  controls.update(); tick(shared.time.value); renderer.render(scene, camera);
  for (const s of spots) { v.copy(s.at).project(camera); s.label.style.left = `${(v.x * 0.5 + 0.5) * w}px`; s.label.style.top = `${(0.5 - v.y * 0.5) * h}px`; s.label.hidden = v.z > 1; }
  globalThis.__nature = { ready: !$('status').textContent, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
}

if (params.get('hud') === '0') document.body.classList.add('clean');
const known = new Set((await natureList()).map((p) => p.group));
camera.aspect = innerWidth / innerHeight;
menu(); if (state.place) await showPlace(); else await showGroup(); requestAnimationFrame(frame);
globalThis.nature = { state, get lib() { return nature; }, get scene() { return scene; }, get place() { return place; }, show, camera, controls, THREE };
