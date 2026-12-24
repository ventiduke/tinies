// The shelf beside the cottage: every treasure that came home stands on it, each in a place of its own. The empty
// places show how many are still out there.

import * as THREE from 'three';
import { createKit, matt } from '../scenery/kit.js';
import { WOOD, TIMBER } from './cottage.js';
import { treasureShape } from '../trip/treasureShapes.js';

const ACROSS = 8, ROWS = 3, STEP = 0.45, HIGH = 0.62, FOOT = 0.42, SIZE = 0.5;
const spot = (i) => [(i % ACROSS - (ACROSS - 1) / 2) * STEP, FOOT + 0.07 + (ROWS - 1 - Math.floor(i / ACROSS)) * HIGH, 0.03];

/** `pos` and `turn`: where it stands and which way it looks. `sync(found)` puts out what is there. */
export function buildShelf(db, pos, turn = 0) {
  const group = new THREE.Group(), K = createKit(311), W = ACROSS * STEP + 0.24, top = FOOT + ROWS * HIGH, all = db.treasures.treasures; group.position.set(pos[0], 0, pos[1]); group.rotation.y = turn;
  for (const s of [1, -1]) K.box([0.14, top + 0.12, 0.46], TIMBER, { at: [s * (W / 2), 0, 0], wonk: 0.03 });
  for (let r = 0; r <= ROWS; r++) K.box([W + (r === ROWS ? 0.3 : 0), 0.07, r === ROWS ? 0.66 : 0.48], r === ROWS ? '#a8573c' : WOOD, { at: [0, FOOT + r * HIGH, 0], wonk: 0.02 });
  for (let i = 0; i < 9; i++) K.box([W / 9 - 0.015, top - FOOT + 0.05, 0.04], '#6b452c', { at: [(i - 4) * (W / 9), FOOT, -0.22], wonk: 0.015, vary: 0.2 });
  for (let i = 0; i < all.length; i++) { const [x, y] = spot(i); K.drum([[0, 0.13], [0.018, 0.12]], '#e0c79a', { sides: 8, at: [x, y - 0.002, 0.03], vary: 0.06 }); }
  group.add(K.mesh(matt({ clear: true })));
  const mat = matt(); let shown = '', things = null;
  return { group, sync(found = []) {
    const key = found.join(); if (key === shown) return; shown = key; if (things) { group.remove(things); things.geometry.dispose(); things = null; } if (!found.length) return;
    const m = new THREE.Matrix4(), box = new THREE.Box3(), parts = all.map((t, i) => ({ t, i })).filter(({ t }) => found.includes(t.id)).map(({ t, i }) => { const g = treasureShape(t.id).clone(); g.computeBoundingBox(); box.copy(g.boundingBox); const k = Math.min(SIZE, 0.5 / Math.max(box.max.y, 0.01), 0.4 / (box.max.x - box.min.x)); return g.applyMatrix4(m.makeRotationY(0.25).scale(new THREE.Vector3(k, k, k)).setPosition(...spot(i))); });
    const g = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(parts[0].attributes)) { const list = parts.map((q) => q.attributes[name].array), out = new list[0].constructor(list.reduce((n, l) => n + l.length, 0)); let at = 0; for (const l of list) { out.set(l, at); at += l.length; } g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize, a.normalized)); }
    for (const q of parts) q.dispose(); things = new THREE.Mesh(g, mat); things.castShadow = true; group.add(things);
  } };
}
