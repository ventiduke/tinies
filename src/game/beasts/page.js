// The creatures page: every creature of the library side by side, moving, in any coat.
//
//   creatures.html?group=monsters&do=attack     a group, all doing the same
//   creatures.html?only=fox,bear&do=walk&coat=snow
//   &hud=0 hides the buttons, &at=1.2 holds one moment, &turn=40 turns them: for pictures.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { shared } from '../scenery/kit.js';
import { COATS, beastList, loadBeasts } from './library.js';
import { speedOf } from './wander.js';

const params = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), held = params.has('at') ? Number(params.get('at')) : null;
const TITLES = { gentle: 'Gentle creatures', monsters: 'Monsters', machines: 'Machines' }, DOES = { stand: 'Stand', walk: 'Walk', attack: 'Attack', hurt: 'Get hurt', cheer: 'Cheer', fly: 'Fly', sleep: 'Sleep' };
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 400), controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = 1.55;
const state = { only: params.get('only')?.split(',') || null, group: params.get('group') || 'gentle', does: params.get('do') || 'stand', coat: params.get('coat') || '' };
let scene = new THREE.Scene(), crowd = [], beasts = null, busy = 0;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const button = (text, on, press, more = {}) => { const b = el('button', { type: 'button', textContent: text, ...more }); if (on != null) b.setAttribute('aria-pressed', on); b.addEventListener('click', press); return b; };

async function show() {
  const mine = ++busy; $('status').textContent = 'Loading…';
  const all = await beastList(), lib = await loadBeasts(state.only ? [...new Set(all.filter((p) => state.only.includes(p.id)).map((p) => p.group))] : [state.group]); if (mine !== busy) return;
  beasts = lib; for (const c of crowd) { c.label.remove(); c.beast.dispose(); } crowd = []; scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe3e0'); $('card').hidden = true;
  const list = (state.only ? lib.list.filter((p) => state.only.includes(p.id)) : lib.list).slice().sort((a, b) => b.size[1] + 3 * (b.how.hover || 0) - a.size[1] - 3 * (a.how.hover || 0)); // tall ones and flyers at the back
  // Small ones are shown larger, so every face can be seen. The card gives the true size.
  const scale = (p) => 1 / Math.max(...p.size) ** 0.72, tall = Math.max(...list.map((p) => (p.size[1] + (p.how.hover || 0)) * scale(p))), columns = Math.min(list.length, Math.ceil(Math.sqrt(list.length * 1.9))), rows = Math.ceil(list.length / columns), gap = 1.45, deep = 2;
  list.forEach((p, i) => {
    const row = Math.floor(i / columns), inRow = Math.min(columns, list.length - row * columns), beast = lib.make(p.id, { coat: state.coat || null, size: scale(p), offset: i * 2.7 });
    beast.group.position.set((i % columns - (inRow - 1) / 2) * gap, 0, row * deep); beast.group.rotation.y = ((Number(params.get('turn') ?? 28)) * Math.PI) / 180; scene.add(beast.group);
    const label = el('span', { textContent: p.id }); $('labels').append(label); crowd.push({ beast, label, at: beast.group.position.clone().add(new THREE.Vector3(0, 0, 0.72)) });
  });
  const middle = ((rows - 1) * deep) / 2, wide = columns * gap, half = Math.max(wide, rows * deep) * 0.7 + 1, sun = new THREE.DirectionalLight('#FFF0D2', 3.1), floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.2, color: '#1b2f45' }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sun.position.set(-half * 0.8, half * 1.5, middle + half * 0.9); sun.target.position.set(0, 0, middle); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0005; sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 5 }); scene.add(floor, sun, sun.target, new THREE.HemisphereLight('#CFE6FF', '#8a8f7c', 1.55));
  const box = [-1, 1].flatMap((x) => [[-0.5, 0], [-0.5, tall], [middle * 2 + 1, 0]].map(([z, y]) => new THREE.Vector3(x * wide * 0.52, y, z))), v = new THREE.Vector3(); let near = 1, far = 80;
  for (let i = 0; i < 20; i++) { const d = (near + far) / 2; controls.target.set(0, tall * 0.3, middle); camera.position.set(0, tall * 0.3 + d * 0.4, middle + d * 0.917); camera.lookAt(controls.target); camera.updateMatrixWorld(); if (box.every((c) => { v.copy(c).project(camera); return Math.abs(v.x) < 0.95 && v.y < 0.82 && v.y > (params.get('hud') === '0' ? -0.9 : -0.66); })) far = d; else near = d; }
  controls.update(); $('status').textContent = '';
}

/** What `motion` looks like for each of the buttons. */
function act(m, info, t) {
  m.time = t; const beat = (t + m.offset * (held == null ? 1 : 0)) % 2.2;
  Object.assign(m, { pace: 0, untilHit: null, lead: 0.6, sinceHit: 99, sinceHurt: 99, sleep: 0, cheer: 0, fly: 0, rising: 0 });
  if (state.does === 'walk') { m.pace = 1; m.walked = t * speedOf(info); }
  if (state.does === 'attack') { if (beat > 0.8 && beat < 1.4) m.untilHit = 1.4 - beat; else if (beat >= 1.4) { m.sinceHit = beat - 1.4; } }
  if (state.does === 'hurt') m.sinceHurt = beat % 1.1; if (state.does === 'cheer') m.cheer = 1; if (state.does === 'sleep') m.sleep = 1;
  if (state.does === 'fly') { m.fly = 1; m.pace = 0; }
}

function card(id) {
  const p = beasts.info(id), code = `const beasts = await loadBeasts(['${p.group}']);\nconst ${id} = beasts.make('${id}'${state.coat ? `, { coat: '${state.coat}' }` : ''});\nscene.add(${id}.group);\nconst life = wander(${id}, { at: [0, 0, 0] });`;
  const copy = button('Copy the code', null, async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'Copied'; } catch { copy.textContent = 'Could not copy'; } });
  $('card').replaceChildren(el('h2', { textContent: id }), el('p', { textContent: p.note }), el('p', { textContent: `${p.size.join(' × ')} m (wide, high, long)` }), el('p', { textContent: `${p.triangles} triangles, ${p.joints.length} joints` }), el('p', { textContent: `Tags: ${p.tags.join(', ')}` }), el('pre', { textContent: code }), copy); $('card').hidden = false;
}

const ray = new THREE.Raycaster(), down = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => down.set(e.clientX, e.clientY));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5) return;
  // The nearest body to the line of sight: skinned shapes are not where a plain ray would look for them.
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera); let best = null, least = 0.62; const c = new THREE.Vector3();
  for (const it of crowd) { c.copy(it.beast.group.position); c.y += (it.beast.info.size[1] * 0.5 + (it.beast.info.how.hover || 0)) * it.beast.size; const d = ray.ray.distanceToPoint(c); if (d < least) { least = d; best = it; } }
  if (best) card(best.beast.id); else $('card').hidden = true;
});

function menu() {
  $('tabs').replaceChildren(...Object.keys(TITLES).filter((g) => known.has(g)).map((g) => button(TITLES[g], !state.only && g === state.group, () => { state.only = null; state.group = g; menu(); show(); })), el('a', { href: 'nature.html', textContent: 'Nature, buildings and places' }), el('a', { href: 'effects.html', textContent: 'Effects' }), el('a', { href: 'sounds.html', textContent: 'Sounds' }));
  $('controls').replaceChildren(el('div', {}, ...Object.entries(DOES).map(([k, t]) => button(t, k === state.does, () => { state.does = k; menu(); }))), el('div', {}, button('As made', !state.coat, () => { state.coat = ''; menu(); show(); }), ...Object.entries(COATS).map(([k, c]) => { const b = button('', k === state.coat, () => { state.coat = k; menu(); show(); }, { className: 'coat', title: k, ariaLabel: `Coat: ${k}` }); b.style.background = c; return b; })));
}

const v = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame); const w = innerWidth, h = innerHeight, t = held ?? now / 1000;
  if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || camera.aspect !== w / h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  shared.time.value = t; for (const { beast } of crowd) { act(beast.motion, beast.info, t); beast.pose(); }
  controls.update(); renderer.render(scene, camera);
  for (const s of crowd) { v.copy(s.at).project(camera); s.label.style.left = `${(v.x * 0.5 + 0.5) * w}px`; s.label.style.top = `${(0.5 - v.y * 0.5) * h}px`; }
  globalThis.__nature = { ready: !$('status').textContent, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
}

if (params.get('hud') === '0') document.body.classList.add('clean');
const known = new Set((await beastList()).map((p) => p.group)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
menu(); await show(); requestAnimationFrame(frame);
globalThis.creatures = { state, get crowd() { return crowd; }, get lib() { return beasts; }, show, camera, controls, THREE };
