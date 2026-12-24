// The effects library. EFFECTS.md says how to use it, effects.html shows everything in it.
//
//   const fx = createFx(scene, { place: 'day', sun: [1, 2, 1] });
//   fx.play('fireball', { at: [0, 0, 0], to: [0, 0, 8] });     // runs once and is gone
//   const fire = fx.play('campfire', { at: [3, 0, 0] });       // goes on until fire.stop()
//   fx.update(dt, camera);  renderer.render(scene, camera);  fx.after(renderer, camera);
//
// Every effect is a function of its own time, so nothing is stored for its pieces and nothing can get
// out of step. All effects together are at most about 16 draw calls.

import * as THREE from 'three';
import { lampPower, light, setLight, turnLight } from '../effects/air.js';
import { createMarks } from '../effects/marks.js';
import { shared } from '../scenery/kit.js';
import { createBend } from './bend.js';
import { createFlat } from './flat.js';
import { createGround } from './ground.js';
import { EFFECTS } from './list.js';
import { createPainter } from './painter.js';
import { createRibbons } from './ribbons.js';
import { createSheets } from './sheets.js';
import { createSolids } from './solids.js';
import { detail } from './volume.js';

export { EFFECTS };
const PAST = 40, STEP = 0.04;
/** How many seconds an effect takes. One that flies somewhere takes longer over a longer way. */
export const longOf = (e, L = e.reach ?? 6) => (typeof e.long === 'function' ? e.long(L) : e.long);

/** `lamps`: how many lights follow the brightest effects. A new number of lights makes every material start again, so it stays the same. */
export function createFx(scene, { place = 'day', sun = [0.5, 1, 0.6], lamps = 2 } = {}) {
  const V = new THREE.Vector3(), root = new THREE.Group(); scene.add(root); setLight(place, V.set(...sun));
  const layers = { flat: createFlat(root), ribbons: createRibbons(root), sheets: createSheets(root), solids: createSolids(root), ground: createGround(root), marks: createMarks(root), bend: createBend() };
  const bulbs = Array.from({ length: lamps }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 1.5); root.add(l); return { l, bright: 0 }; }), wants = Array.from({ length: 12 }, () => ({ at: new THREE.Vector3(), c: [1, 1, 1], power: 0 })); let nWants = 0;
  layers.lamps = { put(x, y, z, c, power) { if (nWants >= wants.length || power <= 0.02) return; const w = wants[nWants++]; w.at.set(x, y, z); w.c = c; w.power = power * (place === 'day' ? 0.4 : 1); } };
  const P = createPainter(layers), live = []; let count = 0, speed = 1;

  function play(id, { at = [0, 0, 0], to = null, yaw = 0, size = 1, tint = null, second = null, seed = ++count * 7.31, warm = false, speed: pace = 1, reach = null } = {}) {
    const e = EFFECTS[id]; if (!e) throw new Error(`There is no effect "${id}"`);
    const it = { id, e, x: at[0], y: at[1], z: at[2], yaw, size, tint, second, seed, warm, pace, t: 0, end: Infinity, on: true, L: reach ?? e.reach ?? 6, H: 0, past: null, written: 0,
      /** Move it, for something carried or worn. What it has already given off stays behind. */
      move(x, y, z, turn = it.yaw) { if (!it.past && (x !== it.x || y !== it.y || z !== it.z)) { it.past = new Float32Array(PAST * 3); for (let i = 0; i < PAST; i++) it.past.set([it.x, it.y, it.z], i * 3); it.written = Math.floor(it.t / STEP); } it.x = x; it.y = y; it.z = z; it.yaw = turn; return it; },
      aim(x, y, z) { const dx = x - it.x, dz = z - it.z; it.yaw = Math.atan2(dx, dz); it.L = Math.hypot(dx, dz) / it.size; it.H = (y - it.y) / it.size; return it; },
      /** No new pieces; those in the air finish their way. */
      stop() { if (it.end === Infinity) it.end = it.t; return it; },
      /** Gone at once. */
      cut() { it.on = false; return it; } };
    if (to) it.aim(...to); live.push(it); return it;
  }
  const offset = [0, 0, 0];
  function before(it, age) { // where a moving effect was, as seen from where it is now
    if (!it.past || age <= 0) return null; const f = Math.max(0, (it.t - age) / STEP), newest = it.written, i = Math.max(newest - PAST + 1, Math.min(newest, Math.floor(f))), a = ((i % PAST) + PAST) % PAST, last = i >= newest, b = (a + 1) % PAST, k = Math.min(1, Math.max(0, f - i)), q = it.past;
    const x = last ? it.x : q[b * 3], y = last ? it.y : q[b * 3 + 1], z = last ? it.z : q[b * 3 + 2]; const o = P.inside(q[a * 3] + (x - q[a * 3]) * k - it.x, q[a * 3 + 1] + (y - q[a * 3 + 1]) * k - it.y, q[a * 3 + 2] + (z - q[a * 3 + 2]) * k - it.z); offset[0] = o[0]; offset[1] = o[1]; offset[2] = o[2]; return offset;
  }
  function draw(it) {
    P.place(it.x, it.y, it.z, it.yaw, it.size); P.seed = it.seed; P.end = it.end; P.warm = it.warm; P.tone = it.tint || it.e.tone; P.second = it.second || it.e.second || '#7a86ff'; P.L = it.L; P.H = it.H; P.past = (age) => before(it, age); it.e.draw(P, it.t);
  }
  return {
    play, live, root, painter: P, layers,
    /** Call once a frame, before drawing. */
    update(dt, camera) {
      P.eye = camera.getWorldPosition(V); P.trembling = 0; nWants = 0; turnLight(camera); for (const k in layers) layers[k].begin?.(); dt *= speed;
      for (let i = live.length - 1; i >= 0; i--) {
        const it = live[i]; it.t += dt * it.pace; if (!it.on || (it.e.loops ? it.t > it.end + (it.e.fade ?? 2.5) : it.t > longOf(it.e, it.L))) { it.on = false; live.splice(i, 1); continue; }
        if (it.past) { const now = Math.floor(it.t / STEP); for (let q = Math.max(it.written + 1, now - PAST + 1); q <= now; q++) it.past.set([it.x, it.y, it.z], (((q % PAST) + PAST) % PAST) * 3); it.written = Math.max(it.written, now); }
        draw(it);
      }
      for (const k in layers) layers[k].end?.(camera, dt);
      const line = wants.slice(0, nWants).sort((a, b) => b.power - a.power);
      bulbs.forEach((b, i) => { const w = line[i], to = w ? w.power : 0; if (w) { b.l.position.copy(w.at); b.l.color.setRGB(...w.c, THREE.SRGBColorSpace); } b.bright = to > b.bright ? to : b.bright + (to - b.bright) * (1 - Math.exp(-14 * dt)); b.l.intensity = b.bright * lampPower(); });
    },
    /** Call after drawing, for air that bends. May be left out. */
    after(renderer, camera) { layers.bend.draw(renderer, camera); },
    /** 0 to about 1: how much the ground trembles now. */
    get shake() { return P.trembling; },
    /** 'day', 'night' or 'home', and where the sun stands. */
    light(where, direction) { setLight(where, V.set(...direction)); },
    /** For slow computers: `many` pieces out of all (0.4 to 1), and how finely smoke is worked out (6 to 20, normally 14). */
    quality({ many = P.many, steps = detail().uSteps.value } = {}) { P.many = many; detail().uSteps.value = steps; },
    get speed() { return speed; }, set speed(v) { speed = v; },
    counts() { return { pieces: layers.flat.count, sheets: layers.sheets.count, ribbons: layers.ribbons.count, solids: layers.solids.count, marks: layers.ground.count, bends: layers.bend.count }; },
    clear() { for (const it of live) it.on = false; live.length = 0; },
    dispose() { scene.remove(root); root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); layers.bend.dispose(); },
  };
}
export { light, shared };
