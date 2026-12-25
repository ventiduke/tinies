// The effects page: every effect of the library side by side, or one of them in the wild.
//
//   effects.html?group=fire            a group, all playing
//   effects.html?only=fireball,meteor&time=night
//   effects.html?solo=meteor&place=pineForest&time=night       one, seen from where a player would stand
//   effects.html?strip=explosion&n=8   one effect at eight moments, side by side
//   &hud=0 hides the buttons, &k=0.3 holds each at a part of its length, &at=5 holds the lasting ones at a time: for pictures.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadBeasts } from '../beasts/library.js';
import { PLACES } from '../nature/recipes.js';
import { buildPlace } from '../nature/places.js';
import { groundGrid } from '../scenery/ground.js';
import { shade, shared, speck } from '../scenery/kit.js';
import { EFFECTS, createFx, longOf } from './library.js';
import { TITLES } from './list.js';

const params = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), num = (k) => (params.has(k) ? Number(params.get(k)) : null), names = (k) => params.get(k)?.split(',').filter((id) => EFFECTS[id]) || null;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.info.autoReset = false;
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 900), controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.maxPolarAngle = 1.54;
const state = { group: params.get('group') || Object.keys(TITLES)[0], only: names('only'), solo: names('solo')?.[0] || null, strip: names('strip')?.[0] || null, place: params.get('place') || '', time: params.get('time') || 'day', speed: num('speed') ?? 1, held: num('k'), tint: params.get('tint') ? `#${params.get('tint').replace('#', '')}` : '', body: params.get('body') !== '0' };
const TINTS = ['#ff8a22', '#ff4a4a', '#ff7ac0', '#b07aff', '#6a8cff', '#5ad0ff', '#5ff0c0', '#9be04a', '#ffe06a', '#ffffff'], TIMES = { day: 'Day', home: 'Evening', night: 'Night' };
const LIGHTS = { day: { sky: '#cfe6ee', land: ['#83a355', '#88a758', '#7d9e52'], sun: '#fff2d8', power: 2.7, top: '#bfe0ff', low: '#7c8450', around: 1.25, from: [-0.5, 0.9, 0.55] }, home: { sky: '#f0c398', land: ['#9a9a4c', '#a09e52', '#949549'], sun: '#ffd6a4', power: 3.3, top: '#d6d2ea', low: '#8a7a50', around: 1.7, from: [-0.8, 0.5, 0.45] }, night: { sky: '#1f3f66', land: ['#2f5a5a', '#325d5b', '#2c5658'], sun: '#b8d4ff', power: 1.35, top: '#4a6fb0', low: '#16323c', around: 0.95, from: [-0.45, 0.9, 0.35] } };
let scene = null, fx = null, plots = [], place = null, busy = 0, clock = 0, last = null; let beasts = null;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const button = (text, on, press, more = {}) => { const b = el('button', { type: 'button', textContent: text, ...more }); if (on != null) b.setAttribute('aria-pressed', on); b.addEventListener('click', press); return b; };

function clear() { for (const p of plots) { p.label?.remove(); p.body?.dispose(); } plots = []; fx?.dispose(); place?.dispose(); place = null; scene?.traverse((o) => { if (o.isLight) o.shadow?.map?.dispose(); }); $('card').hidden = true; }

/** Someone for an effect to happen to, about a metre tall. */
async function body(id, at, yaw = 0, size = 1) { beasts ||= await loadBeasts(['gentle']); const b = beasts.make(id, { size: size / beasts.info(id).size[1] }); b.group.position.set(...at); b.group.rotation.y = yaw; b.group.traverse((o) => { if (o.isMesh) o.renderOrder = 1; }); scene.add(b.group); return b; }

function start(p) { p.handle = fx.play(p.id, { at: p.at, yaw: p.yaw, size: p.size, seed: p.seed += 1.37, tint: state.tint || null, reach: p.reach, warm: p.warm }); p.wait = 0.7; }

/** Everything of a group, on a field. */
async function showSheet(list) {
  const mine = ++busy, L = LIGHTS[state.time]; $('status').textContent = 'Loading…'; clear(); scene = new THREE.Scene(); scene.background = new THREE.Color(L.sky);
  const strip = !!state.strip, cell = 4.9, columns = Math.min(list.length, Number(params.get('cols')) || Math.ceil(Math.sqrt(list.length * 1.1))), rows = Math.ceil(list.length / columns), deep = strip ? 6 : 6, wide = columns * cell, middle = ((rows - 1) * deep) / 2;
  const land = groundGrid({ half: 40, step: 2.4, far: 260, paint: (x, z) => shade(L.land[Math.floor(speck(Math.round(x), Math.round(z)) * 3)], (speck(x, z) - 0.5) * 0.03) }); land.renderOrder = -10; land.receiveShadow = true; scene.add(land); scene.fog = new THREE.Fog(L.sky, 90, 260);
  const sun = new THREE.DirectionalLight(L.sun, L.power), half = Math.max(wide, rows * deep) * 0.62 + 3; sun.target.position.set(0, 0, middle); sun.position.copy(sun.target.position).add(new THREE.Vector3(...L.from).multiplyScalar(half * 2)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0005; Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 5 }); scene.add(sun, sun.target, new THREE.HemisphereLight(L.top, L.low, L.around));
  fx = createFx(scene, { place: state.time, sun: L.from }); const bodies = [];
  for (const [i, id] of list.entries()) {
    const e = EFFECTS[id], row = Math.floor(i / columns), inRow = Math.min(columns, list.length - row * columns), x = (i % columns - (inRow - 1) / 2) * cell, z = row * deep, far = e.reach ? Math.min(e.reach, e.ahead ? 9 : 4.4) : 0, size = Math.min(e.near ? 2.8 : e.on ? 1.6 : 2, e.tall ? Math.min(2.5 / e.span, 3.4 / e.tall) : 9, far ? 4.6 / (far + 0.8) : 2.35 / e.span), at = [x - (far * size) / 2, 0, z];
    const label = el('span', { textContent: strip ? '' : id }); $('labels').append(label); const p = { id, e, at, size, yaw: far ? Math.PI / 2 : 0, reach: far || null, seed: strip ? 5 : i * 3.1 + 1, warm: !strip && !!e.loops, label, mark: new THREE.Vector3(x, 0, z + 2.1), k: strip ? ((i + 0.4) / list.length) ** (e.loops ? 1 : num('pow') || 1.7) : null, wait: 0 }; plots.push(p);
    if (state.body && (e.on || e.reach)) bodies.push(body(e.reach ? 'ram' : 'bunny', e.reach ? [x + (far * size) / 2 + 0.25 * size, 0, z] : at, e.reach ? -1.2 : 0.5, size).then((b) => { p.body = b; }));
  }
  await Promise.all(bodies); if (mine !== busy) return; for (const p of plots) { start(p); if (!strip && !p.e.loops) p.handle.t = -0.25 * (plots.indexOf(p) % 5); }
  const box = [-1, 1].flatMap((x) => [[-1.6, 0], [-1.2, strip ? 2 : 2.4], [middle * 2 + 2.3, 0]].map(([z, y]) => new THREE.Vector3(x * wide * 0.5, y, z))), v = new THREE.Vector3(); let near = 6, most = 260; camera.fov = 17; camera.updateProjectionMatrix(); const tilt = Number(params.get('tilt') ?? 27) * Math.PI / 180;
  for (let i = 0; i < 22; i++) { const d = (near + most) / 2; controls.target.set(0, 0.8, middle); camera.position.set(0, 0.8 + d * Math.sin(tilt), middle + d * Math.cos(tilt)); camera.near = d * 0.2; camera.updateProjectionMatrix(); camera.lookAt(controls.target); camera.updateMatrixWorld(); if (box.every((c) => { v.copy(c).project(camera); return Math.abs(v.x) < 0.98 && v.y < (params.get('hud') === '0' ? 0.97 : 0.82) && v.y > (params.get('hud') === '0' ? -0.92 : -0.78); })) most = d; else near = d; }
  camera.near = 1; camera.updateProjectionMatrix(); controls.update(); $('status').textContent = '';
}

/** One effect in one of the ready-made places, as large as it would be in the game. */
async function showSolo(id) {
  const mine = ++busy; $('status').textContent = 'Loading…'; const next = new THREE.Scene(), made = await buildPlace(state.place, next, renderer, { time: { home: 'sunset' }[state.time] || state.time, alive: false }); if (mine !== busy) { made.dispose(); return; }
  clear(); scene = next; place = made; next.traverse((o) => { if (o.isMesh && o.geometry.attributes.position?.count > 60 && o.renderOrder === 0 && o.receiveShadow && !o.castShadow && !o.isInstancedMesh) o.renderOrder = -10; });
  const dir = made.sky.toSun; fx = createFx(scene, { place: state.time, sun: [dir.x, dir.y, dir.z] }); const e = EFFECTS[id], far = e.reach || 0, p = { id, e, at: [far ? -far * 0.47 : 0, 0, 0], size: 1, yaw: far ? 1.25 : 0, reach: far || null, seed: 3, warm: !!e.loops, wait: 0, k: null }; plots = [p];
  if (state.body && (e.on || far)) p.body = await body(far ? 'ram' : 'bunny', far ? [p.at[0] + Math.sin(p.yaw) * (far + 0.25), 0, Math.cos(p.yaw) * (far + 0.25)] : p.at, far ? -1.6 : 0.5); start(p);
  camera.fov = 50; camera.near = 0.05; camera.updateProjectionMatrix(); controls.target.set(0, 1.1, 0); camera.position.set(0.6, 3.1, e.near ? 2.6 : 5 + e.span * 0.8 + far * 0.15 + (e.tall || 0) * 0.4); controls.update(); $('status').textContent = '';
}
const show = () => { menu(); if (state.solo && !state.place) state.place = 'meadow'; return state.solo ? showSolo(state.solo).then(() => card(state.solo)) : showSheet(state.strip ? Array(num('n') || 8).fill(state.strip) : state.only || Object.keys(EFFECTS).filter((id) => EFFECTS[id].group === state.group)); };

function card(id) {
  const e = EFFECTS[id], more = [e.reach ? `to: [0, 0, ${e.reach}]` : '', state.tint ? `tint: '${state.tint}'` : ''].filter(Boolean).map((m) => `, ${m}`).join(''), code = e.loops ? `const ${id} = fx.play('${id}', { at: [0, 0, 0]${more} });\n// later: ${id}.move(x, y, z); ${id}.stop();` : `fx.play('${id}', { at: [0, 0, 0]${more} });`;
  const copy = button('Copy the code', null, async () => { try { await navigator.clipboard.writeText(code); copy.textContent = 'Copied'; } catch { copy.textContent = 'Could not copy'; } });
  $('card').replaceChildren(el('h2', { textContent: id }), el('p', { textContent: e.note }), el('p', { textContent: e.loops ? 'Goes on until it is stopped.' : `Takes ${longOf(e).toFixed(1)} seconds${e.reach ? ' over this distance' : ''}.` }), el('pre', { textContent: code }), el('div', { className: 'row' }, copy, state.solo ? button('Back to all', null, () => { state.solo = null; show(); }) : button('See it in the wild', null, () => { state.solo = id; show(); }))); $('card').hidden = false;
}

const down = new THREE.Vector2(), v = new THREE.Vector3();
renderer.domElement.addEventListener('pointerdown', (e) => down.set(e.clientX, e.clientY));
renderer.domElement.addEventListener('pointerup', (e) => { // the plot nearest to the click
  if (state.solo || down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5) return; let best = null, least = 0.16;
  for (const p of plots) { v.set(p.mark.x, 0.6, p.mark.z - 2.1).project(camera); const d = Math.hypot((v.x - ((e.clientX / innerWidth) * 2 - 1)) * camera.aspect * 0.5, (v.y - (1 - (e.clientY / innerHeight) * 2)) * 0.5); if (d < least) { least = d; best = p; } }
  if (best) card(best.id); else $('card').hidden = true;
});

function menu() {
  const set = (more) => () => { Object.assign(state, more); show(); }, pick = (name, key, all) => { const s = el('select'); s.append(...all.map(([k, t]) => el('option', { value: k, textContent: t, selected: k === state[key] }))); s.addEventListener('change', () => { state[key] = s.value; show(); }); return el('label', {}, name, s); };
  $('tabs').replaceChildren(...Object.entries(TITLES).map(([g, t]) => button(t, !state.solo && !state.only && !state.strip && g === state.group, set({ group: g, only: null, solo: null, strip: null }))), el('a', { href: 'nature.html', textContent: 'Nature and buildings' }), el('a', { href: 'creatures.html', textContent: 'Creatures' }), el('a', { href: 'sounds.html', textContent: 'Sounds' }));
  const slide = el('input', { type: 'range', min: 0, max: 0.999, step: 0.002, value: state.held ?? 0 }); slide.addEventListener('input', () => { state.held = Number(slide.value); hold.textContent = 'Go on'; });
  const hold = button(state.held == null ? 'Stop time' : 'Go on', null, () => { state.held = state.held == null ? 0.3 : null; slide.value = state.held ?? 0; hold.textContent = state.held == null ? 'Stop time' : 'Go on'; });
  $('controls').replaceChildren(el('div', {}, ...Object.entries(TIMES).map(([k, t]) => button(t, k === state.time, set({ time: k })))), el('div', {}, ...[[1, 'Normal speed'], [0.5, 'Half'], [0.2, 'Slow']].map(([k, t]) => button(t, k === state.speed, () => { state.speed = k; menu(); })), hold), el('label', {}, 'Moment', slide),
    ...(state.solo ? [pick('Place', 'place', Object.entries(PLACES).map(([k, p]) => [k, p.title])), pick('Effect', 'solo', Object.values(EFFECTS).map((e) => [e.id, e.id]))] : []),
    el('div', {}, button('Own colours', !state.tint, set({ tint: '' })), ...TINTS.map((c) => { const b = button('', c === state.tint, set({ tint: c }), { className: 'coat', ariaLabel: `Colour ${c}` }); b.style.background = c; return b; })));
}

function frame(now) {
  requestAnimationFrame(frame); const w = innerWidth, h = innerHeight, dt = last == null ? 0 : Math.min(0.05, (now - last) / 1000); last = now; if (!fx) return;
  if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || camera.aspect !== w / h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const still = state.held != null || plots.some((p) => p.k != null) || params.has('at'); clock = still ? (num('at') ?? 5) : clock + dt * state.speed; shared.time.value = clock; fx.speed = state.speed;
  for (const p of plots) {
    const { handle: q } = p; if (!q) continue; const k = p.k ?? state.held;
    if (still) { if (!q.on) start(p); p.handle.t = p.e.loops ? (p.k != null ? p.k * (num('sec') || 3) : (num('at') ?? 5) + (state.held || 0) * 3) : (k ?? 0.3) * longOf(p.e, p.handle.L); if (p.e.loops && p.k != null && num('sec')) shared.time.value = 0; }
    else if (!q.on) { p.wait -= dt; if (p.wait <= 0) start(p); }
    if (p.body) { p.body.motion.time = clock + p.seed; p.body.pose(); }
  }
  controls.update(); place?.update(camera, controls.target, clock); fx.update(still ? 0 : dt, camera); renderer.info.reset(); renderer.render(scene, camera); if (params.get('bend') !== '0') fx.after(renderer, camera);
  for (const p of plots) if (p.label) { v.copy(p.mark).project(camera); p.label.style.left = `${(v.x * 0.5 + 0.5) * w}px`; p.label.style.top = `${(0.5 - v.y * 0.5) * h}px`; }
  globalThis.__nature = { ready: !$('status').textContent, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...fx.counts() };
}

if (params.get('hud') === '0') document.body.classList.add('clean');
camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); await show(); requestAnimationFrame(frame);
globalThis.effects = { state, get fx() { return fx; }, get plots() { return plots; }, get scene() { return scene; }, show, camera, controls, renderer, THREE };
