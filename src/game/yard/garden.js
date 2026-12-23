// The garden beds and what grows in them. Each species has its own crop, with a hint of the
// creature it becomes.

import * as THREE from 'three';
import { FUND_COLORS } from '../../core/vec.js';
import { createKit, matt, scatter, shade, speck } from '../scenery/kit.js';
import { WOOD, TIMBER } from './cottage.js';

const LEAF = '#5f9a45';

/** A ring of broad leaves. */
function leaves(K, n, long, wide, color, { up = 0.5, y = 0.02, spin = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + spin, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), s = new THREE.Vector3(d.z, 0, -d.x);
    const p = (out, high, side) => d.clone().multiplyScalar(out * long).addScaledVector(s, side * wide).setY(y + high * long * up);
    for (const e of [1, -1]) {
      const f = [p(0.05, 0, 0), p(0.5, 0.75, e * 0.5), p(1, 0.62, 0), p(0.5, 0.62, 0)];
      K.facet(e > 0 ? f : f.reverse(), shade(color, (e > 0 ? 0.02 : -0.14) + speck(i, n) * 0.1));
    }
  }
}
const stalk = (K, h, bend = 0) => K.tube([[0, 0, 0], [bend * 0.4, h * 0.6, 0], [bend, h, 0]], [0.03, 0.025, 0.02], '#4f8038', { sides: 4 });

// ---- One shape per species ----------------------------------------------------------------------
const CROPS = {
  emberMite(K) { stalk(K, 0.3); leaves(K, 5, 0.24, 0.15, LEAF); K.lit(0.35, () => { for (const [x, y, z, s] of [[0, 0.4, 0, 0.12], [0.12, 0.27, 0.07, 0.085], [-0.1, 0.25, -0.08, 0.08]]) K.drum([[0, s * 0.3], [s * 0.7, s], [s * 1.5, s * 0.7], [s * 2.1, 0]], (r) => (r < 1 ? '#ffb13d' : '#f2622a'), { at: [x, y - s * 0.6, z], sides: 6 }); }); },
  puddleSlug(K) { leaves(K, 6, 0.32, 0.2, '#4f9a72', { up: 0.7 }); K.lit(0.12, () => { for (const [x, z, s] of [[0, 0, 0.15], [0.15, 0.1, 0.1], [-0.13, 0.08, 0.09]]) K.drum([[0, s * 0.7], [s * 0.7, s], [s * 1.5, s * 0.6], [s * 2.3, 0]], '#3f9ad6', { at: [x, 0.12, z], sides: 7 }); }); },
  sparkMoth(K) { stalk(K, 0.5, 0.05); leaves(K, 4, 0.24, 0.13, LEAF); K.lit(0.3, () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, p = (r, b) => new THREE.Vector3(0.05 + Math.sin(a + b) * r, 0.52 + (r > 0.1 ? 0.05 : 0), Math.cos(a + b) * r); K.facet([p(0.04, 0), p(0.12, -0.3), p(0.2, 0), p(0.12, 0.3)], shade('#ffd83d', i % 2 ? -0.1 : 0.05)); } K.ball([0.07, 0.05, 0.07], '#7a4a9a', { at: [0.05, 0.54, 0], sides: 6, rows: 4 }); }); },
  frostSnail(K) { leaves(K, 7, 0.3, 0.24, '#8fc6d8', { up: 0.8 }); leaves(K, 5, 0.2, 0.2, '#c4e8f2', { up: 1.2, spin: 0.4 }); K.lit(0.2, () => K.drum([[0, 0.08], [0.2, 0.09], [0.4, 0]], '#e8faff', { at: [0, 0.08, 0], sides: 5 })); },
  slickBeetle(K) { leaves(K, 7, 0.32, 0.26, '#20603f', { up: 0.7 }); K.ball([0.16, 0.14, 0.16], (r, i) => ['#1b6b48', '#2a8a78', '#6a56b8', '#1b6b48'][(r * 3 + i) % 4], { at: [0, 0.17, 0], sides: 7, rows: 5 }); },
  glowworm(K) { for (const [x, z, h, s] of [[0, 0, 0.32, 0.17], [0.17, 0.08, 0.2, 0.11], [-0.14, 0.1, 0.16, 0.1]]) { K.drum([[0, 0.045], [h, 0.035]], '#efe2c2', { at: [x, 0, z], sides: 5 }); K.lit(0.75, () => K.drum([[0, s], [s * 0.5, s * 0.85], [s * 0.95, 0]], '#ffc65a', { at: [x, h - 0.03, z], sides: 7 })); } },
  gnasherGrub(K) { leaves(K, 8, 0.36, 0.2, '#7cb83f', { up: 0.9 }); leaves(K, 5, 0.24, 0.18, '#a4d45c', { up: 1.5, spin: 0.3 }); },
  pebbleback(K) { leaves(K, 5, 0.3, 0.16, '#7f9a55', { up: 0.4 }); K.rock([0.19, 0.17, 0.18], '#a89b88', { at: [0, 0.02, 0] }); K.rock([0.11, 0.1, 0.11], '#978b7b', { at: [0.2, 0, 0.1] }); },
  gloomwisp(K) { stalk(K, 0.52, 0.12); leaves(K, 4, 0.22, 0.1, '#5a6a7c'); K.lit(0.15, () => { for (const [x, y, z] of [[0.18, 0.38, 0], [0.02, 0.28, 0.1]]) K.drum([[0, 0.1], [0.07, 0.085], [0.17, 0.02]], '#6f5bb8', { at: [x, y, z], sides: 6 }); }); },
};
const sprout = (tint) => (K) => { stalk(K, 0.34); leaves(K, 5, 0.26, 0.15, LEAF); K.ball(0.11, tint, { at: [0, 0.4, 0], sides: 6, rows: 4 }); };

const shapes = new Map(), swaying = matt({ sway: 0.03, side: THREE.DoubleSide }), still = matt();
function cropShape(speciesId, tint) {
  const key = CROPS[speciesId] ? speciesId : tint;
  if (!shapes.has(key)) { const K = createKit(200 + shapes.size); (CROPS[speciesId] || sprout(tint))(K); shapes.set(key, K.geometry()); }
  return shapes.get(key);
}

export function createGarden(places, plotRadius) {
  const group = new THREE.Group(), size = plotRadius * 1.75;

  function bed(i, plot, speciesId) {
    const g = new THREE.Group(), deep = plot.type !== 'garden', K = createKit(210 + i), top = deep ? 0.42 : 0.26, rim = deep ? 0.55 : 0.36, h = size / 2;
    g.position.set(places[i][0], 0, places[i][1]);
    const earth = deep ? '#4a2f1f' : '#6a4630';
    K.box([size, top, size], earth, { vary: 0.05 });
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) K.rock([size / 9.5, 0.1, 0.3], earth, { at: [-h + (k + 0.5) * (size / 5), top - 0.02, -h + 0.55 + r * ((size - 1.1) / 2)], sides: 6, rows: 4, vary: 0.24, sink: 0.4 });
    const boards = deep ? 2 : 1;
    for (let b = 0; b < boards; b++) for (const s of [-1, 1]) {
      const y = (rim / boards) * b, t = rim / boards;
      K.box([size + 0.3, t, 0.15], WOOD, { at: [0, y, s * h], vary: 0.2, wonk: 0.04 }); K.box([0.15, t, size + 0.3], WOOD, { at: [s * h, y, 0], vary: 0.2, wonk: 0.04 });
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) K.box([0.24, rim + 0.09, 0.24], TIMBER, { at: [x * h, 0, z * h], wonk: 0.05 });
    // A signpost in the colour of what grows here.
    const tint = plot.dominant != null ? FUND_COLORS[plot.dominant] : '#cfc6b0';
    K.box([0.1, 1.0, 0.1], TIMBER, { at: [-h - 0.3, 0, h + 0.3], turn: [0, 0, 0.04] });
    K.box([0.6, 0.38, 0.08], shade(tint, -0.12), { at: [-h - 0.33, 0.78, h + 0.36], turn: [0, 0, 0.05], vary: 0.08, wonk: 0.04 });
    g.add(K.mesh(still));
    if (plot.variantId) {
      const items = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) items.push({ at: [-h + 0.5 + c * ((size - 1) / 3) + (speck(i, r, c) - 0.5) * 0.12, top + 0.06, -h + 0.55 + r * ((size - 1.1) / 2)], turn: speck(i, r, c + 5) * 6.28, size: 1.02 + speck(i, c, r + 9) * 0.35 });
      g.add(scatter(cropShape(speciesId, tint), swaying, items, { cast: true }));
    }
    return g;
  }

  return {
    group,
    build(sim) {
      for (const child of [...group.children]) { group.remove(child); child.children[0].geometry.dispose(); child.children[1]?.dispose(); }
      sim.yard.plots.forEach((plot, i) => { if (i < places.length) group.add(bed(i, plot, sim.variants[plot.variantId]?.speciesId ?? plot.variantId)); });
    },
  };
}
