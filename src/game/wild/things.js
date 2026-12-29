// Loose things in the wild: materials to gather, the lantern, a dropped sack and the way home.

import * as THREE from 'three';
import { createKit, matt, glows, shade, speck } from '../scenery/kit.js';
import { addSack, lampBox } from '../yard/furniture.js';
import { addBasket } from '../yard/buildings.js';
import { FUND_COLORS, dominant } from '../../core/vec.js';
import { high } from '../heights.js';

/** Each material has its own outline. About half a metre tall, standing on 0. */
const SHAPES = {
  ash(K) { K.drum([[0, 0.34], [0.12, 0.27], [0.3, 0.06]], '#8d8583', { sides: 7, wonk: 0.25 }); K.lit(1, () => { for (let i = 0; i < 4; i++) K.rock([0.07, 0.06, 0.07], '#ff8238', { at: [Math.cos(i * 1.9) * 0.17, 0.12 + (i % 2) * 0.06, Math.sin(i * 1.9) * 0.17], sides: 5, rows: 3 }); }); },
  marshWater(K) { K.lit(0.35, () => K.skinRows([[0.56, 0.012], [0.42, 0.09], [0.26, 0.2], [0.12, 0.21], [0.02, 0.12], [0, 0.01]].map(([y, r], k) => Array.from({ length: 8 }, (_, i) => new THREE.Vector3(Math.sin(((i + (k % 2) / 2) / 8) * 6.283) * r, y, Math.cos(((i + (k % 2) / 2) / 8) * 6.283) * r))), (r, i) => shade('#4fb4dc', 0.25 * speck(r, i) - 0.05 * r))); },
  stoneDust(K) { for (const [x, z, s] of [[0, 0, 0.2], [0.2, 0.08, 0.13], [-0.16, 0.12, 0.12], [0.02, -0.2, 0.11]]) K.rock([s, s * 1.1, s], '#c9b89a', { at: [x, 0, z], turn: [0, x * 9, 0], sides: 6, rows: 4, vary: 0.28 }); K.lit(0.7, () => K.rock([0.06, 0.05, 0.06], '#fff0cf', { at: [0.02, 0.32, 0.02], sides: 4, rows: 2 })); },
  glowResin(K) { K.tube([[0, 0, 0], [0.03, 0.34, 0], [0.1, 0.62, 0.02]], [0.045, 0.035, 0.03], '#6b5130', { sides: 5 }); K.lit(1.25, () => K.skinRows([[0.68, 0.012], [0.56, 0.08], [0.42, 0.14], [0.3, 0.13], [0.22, 0.06], [0.2, 0.01]].map(([y, r], k) => Array.from({ length: 7 }, (_, i) => new THREE.Vector3(0.13 + Math.sin(((i + (k % 2) / 2) / 7) * 6.283) * r, y, Math.cos(((i + (k % 2) / 2) / 7) * 6.283) * r))), (r, i) => shade('#ffae35', 0.3 * speck(r, i) - 0.1))); },
  bitterroot(K) { for (let i = 0; i < 3; i++) { const a = i * 2.1; K.tube([[Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], [Math.sin(a) * 0.12, 0.16, Math.cos(a) * 0.12], [0, 0.3, 0]], [0.035, 0.07, 0.1], (r, j) => shade('#7c5a86', (speck(i, r, j) - 0.5) * 0.3), { sides: 6 }); } K.lit(0.35, () => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.facet([[0, 0.3, 0], [Math.sin(a - 0.4) * 0.12, 0.44, Math.cos(a - 0.4) * 0.12], [Math.sin(a) * 0.26, 0.5, Math.cos(a) * 0.26], [Math.sin(a + 0.4) * 0.12, 0.42, Math.cos(a + 0.4) * 0.12]].map((p) => new THREE.Vector3(...p)), shade('#a9cf52', -0.14 * (i % 2))); } }); },
  shadeMoss(K) { K.lit(0.45, () => { for (const [x, z, s] of [[0, 0, 0.22], [0.2, 0.06, 0.15], [-0.17, 0.1, 0.16], [0, -0.18, 0.14]]) K.rock([s, s * 0.95, s], '#8a70d8', { at: [x, 0, z], sides: 7, rows: 4, vary: 0.3 }); }); K.lit(1, () => { for (let i = 0; i < 3; i++) { const a = i * 2.2; K.tube([[Math.sin(a) * 0.1, 0.15, Math.cos(a) * 0.1], [Math.sin(a) * 0.14, 0.38, Math.cos(a) * 0.14]], [0.012, 0.012], '#c7b5ff', { sides: 3 }); K.ball(0.035, '#dccfff', { at: [Math.sin(a) * 0.14, 0.4, Math.cos(a) * 0.14], sides: 5, rows: 3 }); } }); },
  heartstone(K) { const rows = [[0.66, 0.01], [0.52, 0.17], [0.34, 0.22], [0.12, 0.12], [0, 0.01]]; K.lit(1.0, () => { K.skinRows(rows.map(([y, r], k) => Array.from({ length: 6 }, (_, i) => new THREE.Vector3(Math.sin(((i + (k % 2) / 2) / 6) * 6.283) * r, y, Math.cos(((i + (k % 2) / 2) / 6) * 6.283) * r))), (r, i) => shade('#ff4f80', 0.45 * speck(r, i) - 0.12)); K.ball(0.07, '#ffe0ea', { at: [0, 0.34, 0], sides: 5, rows: 3 }); }); for (let i = 0; i < 3; i++) K.rock([0.1, 0.07, 0.1], '#4b3d60', { at: [Math.sin(i * 2.1) * 0.15, 0, Math.cos(i * 2.1) * 0.15], sides: 5, rows: 3 }); },
  basket(K) { addBasket(K); },
  berries(K) { for (const [x, z, s] of [[0, 0, 0.26], [0.2, 0.06, 0.19], [-0.19, 0.08, 0.2], [0.02, -0.2, 0.18], [0.03, 0.21, 0.17]]) K.rock([s, s * 1.05, s], '#4f8f45', { at: [x, 0, z], turn: [0, x * 9 + z, 0], sides: 7, rows: 4, vary: 0.3, wonk: 0.2 }); K.lit(0.55, () => { for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.2 + 0.13 * speck(i, 2), y = 0.12 + 0.3 * speck(i, 5); K.ball(0.042, i % 4 ? '#ff4f6a' : '#ff8a5c', { at: [Math.sin(a) * (r + 0.06), y, Math.cos(a) * (r + 0.06)], sides: 5, rows: 3 }); } }); },
  bristlePlate(K) { for (let i = 0; i < 3; i++) K.within(K.place([(i - 1) * 0.13, 0, (i % 2) * 0.08], [0.3 * (i - 1), i, 0.25 * (1 - i)]), () => K.box([0.22, 0.42, 0.07], '#a5502c', { taper: 0.75, wonk: 0.05, vary: 0.24 })); },
  puddlerJelly(K) { K.lit(0.3, () => { K.rock([0.24, 0.24, 0.24], '#2f9a92', { sides: 7, rows: 5, vary: 0.3, wonk: 0.2 }); K.rock([0.12, 0.12, 0.12], '#6fd0c0', { at: [0.2, 0, 0.12], sides: 6, rows: 4 }); }); },
  giantMoss(K) { K.rock([0.27, 0.3, 0.25], '#8b8a86', { sides: 7, rows: 5, vary: 0.24, wonk: 0.2 }); K.lit(0.6, () => { for (let i = 0; i < 7; i++) { const a = i * 0.9; K.rock([0.13, 0.08, 0.12], i % 2 ? '#5fae5a' : '#8fd06a', { at: [Math.sin(a) * 0.15, 0.33 + 0.05 * (i % 3), Math.cos(a) * 0.15], sides: 6, rows: 3 }); } }); K.lit(1.3, () => { for (let i = 0; i < 3; i++) K.ball(0.035, '#e8ffb0', { at: [Math.sin(i * 2.1) * 0.13, 0.5, Math.cos(i * 2.1) * 0.13], sides: 5, rows: 3 }); }); },
  wyvernScale(K) { K.lit(0.35, () => { for (let i = 0; i < 3; i++) K.within(K.place([(i - 1) * 0.12, 0.02, (i % 2) * 0.09], [0.22, 0.3 * (i - 1), 0.2 * (1 - i)]), () => K.skinRows([[0.6 - 0.08 * i, 0.01], [0.42, 0.15], [0.2, 0.18], [0, 0.05]].map(([y, r]) => Array.from({ length: 6 }, (_, q) => new THREE.Vector3(Math.sin((q / 6) * 6.283) * r, y, Math.cos((q / 6) * 6.283) * r * 0.3))), (r, q) => shade(['#c2452e', '#e07a34', '#8a3040'][i], 0.4 * speck(r, q, i) - 0.15))); }); K.lit(1.2, () => K.ball([0.05, 0.05, 0.03], '#ffc46a', { at: [0, 0.3, 0.13], sides: 5, rows: 3 })); },
  oldCog(K) { K.within(K.place([0, 0.32, 0], [Math.PI / 2, 0, 0.2]), () => { K.drum([[-0.06, 0.24], [0.06, 0.24]], '#b58a4a', { sides: 12 }); for (let i = 0; i < 8; i++) { const a = i * 0.785; K.box([0.12, 0.11, 0.1], '#9a7038', { at: [Math.sin(a) * 0.27, -0.055, Math.cos(a) * 0.27], turn: [0, a, 0] }); } K.drum([[0.06, 0.12], [0.1, 0.1]], '#6d5a48', { sides: 8 }); }); K.lit(1.4, () => K.ball([0.07, 0.07, 0.12], '#7fe8ff', { at: [0, 0.32, 0], sides: 7, rows: 4 })); },
  nibblerTeeth(K) { for (let i = 0; i < 5; i++) { const a = i * 1.26; K.within(K.place([Math.sin(a) * 0.14, 0, Math.cos(a) * 0.14], [0.35, a, 0]), () => K.drum([[0, 0.065], [0.14, 0.055], [0.32, 0.004]], '#f6efdc', { sides: 5, vary: 0.16 })); } K.rock([0.15, 0.08, 0.15], '#a8447e', { sides: 6, rows: 3 }); },
};

/** Something mixed: a slim bottle to drink from, a round jar to throw. What is in it glows in its own colour. */
function bottle(K, color) { K.lit(0.55, () => K.drum([[0, 0.15], [0.05, 0.19], [0.26, 0.18], [0.36, 0.08]], (r, i) => shade(color, 0.3 * speck(r, i) - 0.1), { sides: 9 })); K.drum([[0.36, 0.08], [0.54, 0.065]], '#e4efe9', { sides: 8 }); K.drum([[0.53, 0.09], [0.57, 0.09]], '#c8d8d0', { sides: 8 }); K.drum([[0.56, 0.055], [0.67, 0.065]], '#a9713e', { sides: 7, wonk: 0.1 }); K.drum([[0.38, 0.1], [0.41, 0.1]], '#e6cf9a', { sides: 8 }); K.box([0.17, 0.12, 0.02], '#f3e6c4', { at: [0, 0.13, 0.185], wonk: 0.05 }); }
function jar(K, color) { K.lit(0.7, () => K.drum([[0, 0.14], [0.08, 0.25], [0.26, 0.28], [0.4, 0.2]], (r, i) => shade(color, 0.36 * speck(r, i) - 0.12), { sides: 9 })); K.drum([[0.4, 0.2], [0.45, 0.17], [0.5, 0.21]], '#8a6a4a', { sides: 9, vary: 0.16 }); K.drum([[0.49, 0.2], [0.53, 0.2], [0.56, 0.02]], '#d9c08a', { sides: 9, wonk: 0.08 }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; K.beam([Math.sin(a) * 0.17, 0.03, Math.cos(a) * 0.17], [Math.sin(a) * 0.21, 0.42, Math.cos(a) * 0.21], 0.016, '#6b4a2b', { sides: 3 }); K.beam([Math.sin(a) * 0.21, 0.42, Math.cos(a) * 0.21], [Math.sin(a) * 0.29, 0.22, Math.cos(a) * 0.29], 0.014, '#6b4a2b', { sides: 3 }); } K.beam([0, 0.54, 0], [0.08, 0.7, 0.03], 0.02, '#4a3626', { sides: 4 }); K.lit(1.5, () => K.ball(0.035, '#fff0c0', { at: [0.08, 0.71, 0.03], sides: 5, rows: 3 })); }

export function createMaterials(db) {
  const mat = matt(), shapes = {};
  return {
    mat,
    /** A piece of a material as a mesh. Unknown ones get a plain gem in their colour. */
    make(id) {
      if (!shapes[id]) {
        const K = createKit(700 + Object.keys(shapes).length), brew = db.recipes?.brew[id], color = brew?.color || FUND_COLORS[dominant(db.materials[id].composition)];
        if (SHAPES[id]) SHAPES[id](K); else if (brew) (brew.kind === 'drink' ? bottle : jar)(K, color); else K.lit(0.35, () => K.drum([[0, 0.01], [0.25, 0.22], [0.5, 0.01]], color, { sides: 6 }));
        shapes[id] = K.geometry();
      }
      const mesh = new THREE.Mesh(shapes[id], mat);
      mesh.castShadow = false; // small, and it floats or sits on its own dark spot
      return mesh;
    },
  };
}

export function createThings(db, materials) {
  const group = new THREE.Group(), nodes = [];
  let source = null;

  // The lantern, with its light on the ground around it.
  const K = createKit(710), color = db.effects[db.tuning.tools.lanternEffect].color;
  K.drum([[0, 0.2], [0.06, 0.17]], '#3b3330', { sides: 6 }); lampBox(K, 0, 0.12, 0, 1.35);
  K.tube(Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * Math.PI) * 0.1, 0.72 + Math.sin((i / 6) * Math.PI) * 0.12, 0]), Array(7).fill(0.014), '#3b3330', { sides: 4 });
  const solid = matt(), lantern = new THREE.Group();
  const halo = glows([{ at: [0, 0.32, 0], size: 1.1, color: '#ffcf7a', strength: 0.75, flicker: 0.15 }, { at: [0, 0.05, 0], size: 3.4, color: '#ffb45c', strength: 0.22, flat: true, flicker: 0.1 }]);
  lantern.add(K.mesh(solid), halo);

  const S = createKit(711); addSack(S, [0, 0, 0], 0.95);
  const dropped = S.mesh(solid), beacon = glows([{ at: [0, 1.0, 0], size: 1.5, color: '#ffe2a0', strength: 0.35, flicker: 0.6 }, { at: [0, 0.05, 0], size: 1.7, color: '#ffe2a0', strength: 0.4, flat: true }]);
  dropped.add(beacon);

  // The ring at the gate shows where to stand to go home.
  const R = db.tuning.wild.gateRadius, ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.16, R, 48), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, depthWrite: false, fog: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(db.world.gate[0], 0.04, db.world.gate[2]);
  group.add(lantern, dropped, ring);

  return {
    group, lanternColor: color, nodes,
    sync(sim, time) {
      const home = sim.mode?.wilds?.home() || db.world.gate; ring.position.set(home[0], 0.06 + high(home[0], home[2]), home[2]); // on a trip, the closest gate that is awake
      const list = sim.wild ? sim.wild.nodes : null;
      if (list !== source) {
        for (const { m } of nodes) group.remove(m);
        nodes.length = 0; source = list;
        for (const n of list || []) { const m = materials.make(n.materialId); group.add(m); nodes.push({ n, m }); }
      }
      for (const { n, m } of nodes) {
        m.visible = !n.taken; if (n.taken) continue;
        const beat = Math.sin(time * 2.2 + n.id);
        m.position.set(n.pos[0], 0.03 + 0.03 * beat, n.pos[2]); m.rotation.y = n.id * 1.3 + time * 0.35; m.scale.setScalar(1.12 + 0.05 * beat);
      }
      lantern.visible = !!sim.lantern;
      if (sim.lantern) lantern.position.set(sim.lantern.pos[0], 0, sim.lantern.pos[2]);
      dropped.visible = !!sim.droppedSack;
      if (sim.droppedSack) dropped.position.set(sim.droppedSack.pos[0], 0, sim.droppedSack.pos[2]);
      ring.material.opacity = sim.wild?.leftGate ? 0.55 + 0.25 * Math.sin(time * 3) : 0;
      ring.visible = ring.material.opacity > 0;
    },
  };
}
