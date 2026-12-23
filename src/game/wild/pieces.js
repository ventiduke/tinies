// The hand-made things of the wild, each drawn at the place and size its solids have in the data: boulders,
// burnt trunks, landmarks and old gates. The middle (land.js) and the squares around it (squares.js) use them.

import * as THREE from 'three';
import { shade, speck, shared } from '../scenery/kit.js';

export const GRASS = '#8fae5c', PATH = '#c4ac80';
export const GOLD = '#d6be6c', DEEP = '#5d8a42', MUD = '#5b7f78', POOL = '#63bfd0', ASH = '#7a6b60', SLATE = '#75828f';
export const LEAVES = ['#6c9a4a', '#5f8f4d', '#7ba552', '#578546'];
/** The ground of each land, and the grass around it. */
export const FLOOR = { sunlitClearing: [GOLD, '#b4b663'], tallGrass: [DEEP, '#75994e'], marsh: [MUD, '#76996a'], ashField: [ASH, '#7c7a62'], shadedRocks: [SLATE, '#7d9474'] };
/** What the land is multiplied by, so the night turns it blue while creatures keep their colours. */
export const TINT = { day: { land: '#dfe8dc', patch: '#eeeeea', gold: '#fbf4ea', leaf: '#f4f8f0', stone: '#dde8ff' }, night: { land: '#6fa4f2', patch: '#b4bede', gold: '#c4bdcf', leaf: '#86b4e6', stone: '#c6d2e4' } };

/** The floor of a land, with an uneven edge and crumbs of it spilling over on both sides. `G` lies under `P`. */
export function layFloor(G, P, rand, { x, z, r }, color, edge) {
  G.blob(x, z, r + 0.8, edge, { sides: 64, wonk: 0.1 });
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + rand() * 0.2; G.blob(x + Math.sin(a) * (r + 0.6), z + Math.cos(a) * (r + 0.6), rand.range(0.7, 1.9), edge, { sides: 9, wonk: 0.3 }); }
  P.blob(x, z, r - 0.5, color, { sides: 60, wonk: 0.075, vary: 0.09 });
  for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283 + rand() * 0.15, k = r - 0.6 + rand() * 1.1; P.blob(x + Math.sin(a) * k, z + Math.cos(a) * k, rand.range(0.35, 1.5), color, { sides: 8, wonk: 0.32 }); }
}

/** A boulder in `R`, with a cap of moss in `Mo` that hangs over its top edge. */
export function addBoulder(R, Mo, { at: [x, z], size: [w, h], id, y = 0, turn: spin = 0 }) {
  const lean = (n) => (speck(id, n) - 0.5) * (w > 1 ? 0.42 : 0.1), turn = [lean(8), id * 1.9 + spin, lean(9)], sides = 7 + (id % 3), rows = 5 + (id % 2);
  R.rock([w, h, w * 0.86], (r, i) => shade('#8790a0', (speck(id, r, i) - 0.5) * 0.24 - r * 0.035), { at: [x, y - (w > 1 ? 0.25 : 0), z], turn, sides, rows, wonk: 0.42, sink: 0.35 });
  Mo.within(Mo.place([x, y + h * 0.65 - (w > 1 ? 0.25 : 0), z], turn), () => Mo.skinRows([0, 1, 2, 3].map((r) => (r === 0 ? [new THREE.Vector3(0, h * 1.16, 0)] : Array.from({ length: sides }, (_, i) => {
    const t = [0, 0.42, 0.8, 1.05][r] + (r === 3 ? (speck(id, i, 3) - 0.35) * 0.42 : 0), a = ((i + (r % 2) * 0.5) / sides) * 6.283, k = 1.14 + 0.05 * speck(id, r, i);
    return new THREE.Vector3(Math.sin(a) * Math.sin(t) * w * k, Math.cos(t) * h * k, Math.cos(a) * Math.sin(t) * w * 0.86 * k);
  }))), (r, i) => shade('#ffffff', -0.2 * speck(id, r, i, 5)), {}));
}

/** A burnt trunk with a splintered top. */
export function addTrunk(K, { at: [x, z], size: [w, h], lean, id: i }) {
  K.within(K.place([x, 0, z], lean), () => {
    const burnt = (r, j) => shade(r > 1 && (j + r) % 4 === 0 ? '#6d5145' : '#4c403c', (speck(i, r, j) - 0.5) * 0.25);
    K.drum([[0, w * 1.7], [0.22, w * 1.1], [h * 0.6, w * 0.85], [h, w * 0.6]], burnt, { sides: 6, wonk: 0.2 });
    K.drum([[h, w * 0.58], [h + 0.32, 0.01]], burnt, { sides: 3, spin: i });
    if (h > 1.6) for (const s of [1, -1]) K.tube([[0, h * (s > 0 ? 0.62 : 0.78), 0], [s * 0.45, h * 0.86, 0.1 * s], [s * 0.62, h * 1.08, 0.05]], [w * 0.42, w * 0.3, 0.015], burnt, { sides: 4 });
    if (i % 2) K.lit(1, () => K.box([0.05, 0.32, 0.03], '#ff7a34', { at: [0, 0.1, w * 1.28], turn: [-0.35, 0, 0.2] }));
  });
}

const BARK = '#7a5638', MASON = '#9b9a94', OLD = '#8b8f98';

/** What a landmark is made of: `K` wood and walls, `R` rock, `Mo` moss, `Le` leaves (white, coloured by the light on them). */
const PARTS = {
  bole(K, R, Mo, Le, s, c) {
    const [w, h] = s.size, bark = (r, j) => shade(j % 3 ? BARK : '#8d6644', (speck(7, r, j) - 0.5) * 0.24);
    K.within(K.place([s.at[0], 0, s.at[1]], [0, c.turn, 0]), () => {
      K.drum([[0, w * 1.18], [0.5, w * 0.96], [2.4, w * 0.76], [5.5, w * 0.66], [h, w * 0.42]], bark, { sides: 10, wonk: 0.14 });
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, out = 3.4 + speck(i, 4) * 1.4, y = 5.4 + (i % 3) * 1.3; K.tube([[0, y, 0], [Math.sin(a) * out * 0.55, y + 1.1, Math.cos(a) * out * 0.55], [Math.sin(a) * out, y + 2.6, Math.cos(a) * out]], [w * 0.3, w * 0.2, 0.1], bark, { sides: 5 }); }
      // A dark hollow at the foot.
      K.ball([0.5, 0.85, 0.12], '#3a2a20', { at: [0, 0.95, w * 0.93], turn: [-0.12, 0, 0], sides: 8, rows: 6 });
    });
    Le.within(Le.place([s.at[0], 0, s.at[1]], [0, c.turn, 0]), () => {
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, out = i ? 1.6 + 3.6 * speck(i, 1) : 0, y = 9.4 + 4.2 * speck(i, 2) - out * 0.42 + (i ? 0 : 2.6), r = 2.1 + 1.2 * speck(i, 3), tone = LEAVES[i % LEAVES.length];
        Le.rock([r, r * 0.78, r], (k, j) => shade(tone, 0.1 - 0.22 * speck(i, k, j) - k * 0.055), { at: [Math.sin(a) * out, y, Math.cos(a) * out], sides: 9, rows: 6, sink: 0, wonk: 0.24 });
      }
    });
  },
  root(K, R, Mo, Le, s, c) {
    const a = Math.atan2(s.at[0] - c.at[0], s.at[1] - c.at[1]), bark = (r, j) => shade(BARK, (speck(s.at[0], r, j) - 0.5) * 0.26 - 0.06);
    const on = (k, y) => [c.at[0] + Math.sin(a) * k, y, c.at[1] + Math.cos(a) * k];
    K.tube([on(1, 1.15), on(1.9, 0.62), on(2.8, 0.26), on(3.9, -0.12)], [0.55, 0.42, 0.34, 0.12], bark, { sides: 6 });
  },
  pillar(K, R, Mo, Le, s, c) {
    const [w, h] = s.size, id = Math.round(w * 10);
    R.rock([w * 1.05, h * 0.62, w], (r, i) => shade(OLD, (speck(id, r, i) - 0.5) * 0.26 - r * 0.02), { at: [s.at[0], 0, s.at[1]], turn: [0, c.turn + id, 0], sides: 8, rows: 7, wonk: 0.3, sink: 0.25 });
    if (id !== 15) return; // the first pillar carries the arch over to the second
    const o = c.solids.find((q) => q.kind === 'pillar' && q !== s), p = (k, y) => [s.at[0] + (o.at[0] - s.at[0]) * k, y, s.at[1] + (o.at[1] - s.at[1]) * k];
    R.tube([p(-0.06, h * 0.82), p(0.16, h * 1.03), p(0.5, h * 1.16), p(0.84, h * 1.0), p(1.05, h * 0.74)], [0.95, 1.12, 0.92, 1.05, 0.85], (r, i) => shade(OLD, (speck(31, r, i) - 0.5) * 0.28), { sides: 7 });
    Mo.tube([p(0.1, h * 1.1), p(0.3, h * 1.22), p(0.5, h * 1.27), p(0.72, h * 1.2)], [0.4, 0.92, 0.8, 0.35], (r, i) => shade('#ffffff', -0.22 * speck(32, r, i)), { sides: 7 });
  },
  wall(K, R, Mo, Le, s) {
    const [w, h] = s.size, id = Math.round(h * 10), rows = Math.max(2, Math.round(h / 0.62)), tall = h / rows;
    K.within(K.place([s.at[0], 0, s.at[1]], [0, s.turn, 0]), () => {
      for (let r = 0; r < rows; r++) for (let k = 0; k < 3; k++) {
        if (r > rows - 3 && speck(id, r, k) > (r === rows - 1 ? 0.45 : 0.8)) continue; // the top has crumbled
        const b = w / 3; K.box([b * (0.94 + 0.06 * speck(id, k, r)), tall * 0.97, 0.86], MASON, { at: [(k - 1) * b + (r % 2 ? 0.1 : -0.1), r * tall, 0], vary: 0.26, wonk: 0.08 });
      }
    });
    Mo.within(Mo.place([s.at[0], 0, s.at[1]], [0, s.turn, 0]), () => Mo.rock([0.7, 0.3, 0.52], (r, i) => shade('#ffffff', -0.25 * speck(id, r, i)), { at: [(speck(id, 2) - 0.5) * w * 0.5, Math.max(0.1, (rows - 2) * tall - 0.1), 0], sides: 7, rows: 4 }));
  },
  log(K, R, Mo, Le, s) {
    const long = s.half[0], r0 = s.half[1], bark = (r, j) => shade(j % 4 ? BARK : '#8d6644', (speck(51, r, j) - 0.5) * 0.26);
    K.within(K.place([s.at[0], 0, s.at[1]], [0, s.turn, 0]), () => {
      K.tube([[-long, r0 * 0.94, 0], [-long * 0.4, r0 * 0.9, 0.08], [long * 0.35, r0 * 0.86, -0.06], [long, r0 * 0.78, 0]], [r0 * 1.12, r0 * 1.02, r0 * 0.98, r0 * 0.86], bark, { sides: 10 });
      K.ball([0.08, r0 * 0.86, r0 * 0.86], '#d3b07c', { at: [long + 0.02, r0 * 0.78, 0], sides: 10, rows: 5, vary: 0.2 });
      for (let i = 0; i < 7; i++) { const a = i * 0.9; K.tube([[-long + 0.1, r0, 0], [-long - 0.7, r0 + Math.cos(a) * r0 * 0.9, Math.sin(a) * r0 * 0.9], [-long - 1.3, Math.max(0.05, r0 + Math.cos(a) * r0 * 1.7), Math.sin(a) * r0 * 1.7]], [0.4, 0.24, 0.06], bark, { sides: 5 }); }
      for (const [x, side] of [[-2, 1], [3, -1]]) K.tube([[x, r0 * 1.5, side * 0.3], [x + 0.4, r0 * 2.2, side * 0.8], [x + 0.5, r0 * 2.8, side * 1.3]], [0.3, 0.2, 0.05], bark, { sides: 5 });
      for (let i = 0; i < 5; i++) K.within(K.place([-3.4 + i * 1.6, 0.35 + 0.25 * (i % 3), r0 * 1.02]), () => K.drum([[0, 0.26], [0.09, 0.2]], '#e0a860', { sides: 7, wonk: 0.1 })); // shelves of fungus
    });
    Mo.within(Mo.place([s.at[0], 0, s.at[1]], [0, s.turn, 0]), () => { for (const [x, w] of [[-4.6, 1.5], [-1, 2], [4, 1.6]]) Mo.rock([w, 0.34, 0.8], (r, i) => shade('#ffffff', -0.25 * speck(x, r, i)), { at: [x, r0 * 1.72, 0], sides: 9, rows: 4, sink: 0 }); });
  },
  menhir(K, R, Mo, Le, s) {
    const [w, h] = s.size, i = s.id;
    R.within(R.place([s.at[0], 0, s.at[1]], [0.1 * (speck(i, 1) - 0.5), s.turn + i * 0.8, 0.16 * (speck(i, 2) - 0.5)]), () => {
      R.box([w * 1.5, h * 0.94, w * 0.95], OLD, { taper: 0.3, wonk: 0.2, vary: 0.22 }); R.box([w * 1.1, h * 0.12, w * 0.74], '#a7abb2', { at: [0, h * 0.9, 0], taper: 0.5, wonk: 0.12 });
      for (const e of [-1, 1]) R.rock([0.3, 0.2, 0.28], '#6f737c', { at: [e * w * 0.7, 0, 0.3], sides: 6, rows: 4 });
    });
  },
};

/** All of a landmark's or land's solids. Trees are drawn elsewhere, many at a time. */
export function addSolids(c, K, R, Mo, Le) {
  for (const s of c.solids) {
    if (s.kind === 'boulder') addBoulder(R, Mo, { ...s, turn: c.turn }); else if (s.kind === 'trunk') addTrunk(K, s); else PARTS[s.kind]?.(K, R, Mo, Le, s, c);
  }
}

/** An old gate: two leaning stones with a third across them. `G` takes the marks cut in them, which light up. */
export function addOldGate(R, Mo, G, [x, z]) {
  const paint = (id) => (r, i) => shade(OLD, (speck(id, r, i) - 0.5) * 0.24);
  for (const e of [-1, 1]) {
    const m = R.place([x + e * 2.2, 0, z], [0, 0, e * 0.05]);
    R.within(m, () => { R.box([1, 3.6, 0.86], paint(e + 3), { taper: 0.18, wonk: 0.16 }); for (let i = 0; i < 4; i++) R.rock([0.36, 0.26, 0.32], '#6f737c', { at: [Math.cos(i * 1.7) * 0.62, 0, Math.sin(i * 1.7) * 0.5], sides: 6, rows: 4 }); });
    G.within(m, () => G.lit(1.2, () => { for (const side of [1, -1]) for (let k = 0; k < 5; k++) G.box([0.34 - (k % 2) * 0.14, 0.07, 0.03], '#ffffff', { at: [(k % 2) * 0.06, 0.7 + k * 0.5, side * (0.435 - k * 0.012)], wonk: 0.01 }); }));
  }
  R.within(R.place([x, 3.5, z], [0, 0, 0.03]), () => R.box([6, 0.85, 1.05], paint(8), { taper: 0.06, wonk: 0.2 }));
  Mo.rock([1.3, 0.3, 0.6], (r, i) => shade('#ffffff', -0.25 * speck(9, r, i)), { at: [x - 1.3, 4.3, z], sides: 8, rows: 4, sink: 0.1 });
  Mo.rock([0.7, 0.24, 0.5], (r, i) => shade('#ffffff', -0.25 * speck(10, r, i)), { at: [x + 1.7, 4.3, z], sides: 8, rows: 4, sink: 0.1 });
}

/** Sun shafts: open cones of light, brightest where you look through them edge on. `list` holds [x, z, width]. */
export function sunShafts(list) {
  const sunward = new THREE.Vector3(-24, 46, -26).normalize(), pos = [], nor = [], fade = [];
  for (const [x, z, w] of list) for (let i = 0; i < 9; i++) {
    const at = (k, h) => { const a = ((i + k) / 9) * 6.283; return [x + sunward.x * h * 7 + Math.sin(a) * w * (1 - h * 0.35), sunward.y * h * 7, z + sunward.z * h * 7 + Math.cos(a) * w * (1 - h * 0.35)]; }, n = (k) => [Math.sin(((i + k) / 9) * 6.283), 0, Math.cos(((i + k) / 9) * 6.283)];
    for (const [k, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(...at(k, h)); nor.push(...n(k)); fade.push(h); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('fade', new THREE.Float32BufferAttribute(fade, 1));
  const mesh = new THREE.Mesh(geo, shaftMat ||= new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float fade; varying float vF; varying vec3 vN, vV; void main() { vF = fade; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float vF; varying vec3 vN, vV; uniform float uTime; void main() { float k = abs( dot( normalize( vN ), normalize( vV ) ) ); k = k * k * smoothstep( 0.0, 0.25, vF ) * ( 1.0 - vF ) * smoothstep( 2.0, 7.0, length( vV ) ); gl_FragColor = vec4( vec3( 1.0, 0.8, 0.42 ) * k * 0.11, 1.0 ); }',
  }));
  mesh.renderOrder = 6; return mesh;
}
let shaftMat = null;
