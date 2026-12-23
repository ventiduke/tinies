// The small shapes every effect is made of. Each shape is one draw call. Nothing is kept between
// frames: whoever wants a flame or a drop asks for it again each frame, so nothing is created in play.

import * as THREE from 'three';
import { createKit, shade, speck } from '../scenery/kit.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const ring = (y, r, n, turn = 0) => Array.from({ length: n }, (_, i) => v(Math.sin(((i + turn) / n) * 6.283) * r, y, Math.cos(((i + turn) / n) * 6.283) * r));
/** Light baked into the facets, because these shapes shine by themselves. */
const lit = (low = -0.3) => (r, i) => shade('#ffffff', low * (0.35 + 0.65 * speck(r, i, 7)) - 0.04 * r);
const flatRing = (K, n, inner, outer) => { for (let i = 0; i < n; i++) K.facet([inner(i), outer(i), outer(i + 1), inner(i + 1)], '#ffffff'); };
const round = (r, n) => (i) => v(Math.sin((i / n) * 6.283) * r, 0, Math.cos((i / n) * 6.283) * r);
const star = (a, b, n) => (i) => { const r = i % 2 ? a : b; return v(Math.sin((i / n) * 6.283) * r, 0, Math.cos((i / n) * 6.283) * r); };

const SHAPES = {
  flame: [220, (K) => K.skinRows([[v(0.12, 1, 0)], ring(0.58, 0.24, 6), ring(0.24, 0.38, 6, 0.5), ring(0, 0.2, 6)], lit())],
  drop: [160, (K) => K.skinRows([[v(0, 1, 0)], ring(0.45, 0.3, 6), ring(0.1, 0.42, 6, 0.5), [v(0, -0.25, 0)]], lit())],
  spark: [120, (K) => { for (const e of [0.055, 0]) for (const [p, q] of [[[-0.12, 1], [0.16, 0.32]], [[0.16, 0.32], [-0.16, 0.1]], [[-0.16, 0.1], [0.1, -0.9]]]) for (const side of e ? [0] : [-0.012, 0.012]) K.facet([v(p[0] - 0.07 - e, p[1] + e, side), v(q[0] - 0.09 - e, q[1] - e, side), v(q[0] + 0.09 + e, q[1] - e, side), v(p[0] + 0.07 + e, p[1] + e, side)], e ? '#8a4a10' : '#ffffff'); }],
  crystal: [220, (K) => K.skinRows([[v(0, 1, 0)], ring(0.68, 0.24, 5), ring(0, 0.18, 5)], (r, i) => shade('#ffffff', i % 2 ? -0.24 : -0.04))],
  ball: [320, (K) => K.ball(1, '#ffffff', { sides: 7, rows: 5, vary: 0.3 })],
  chunk: [160, (K) => K.rock([1, 0.8, 0.9], lit(-0.4), { sides: 5, rows: 3, wonk: 0.6 })],
  beam: [260, (K) => K.box([1, 1, 1], '#ffffff', { at: [0, -0.5, 0.5], wonk: 0, vary: 0.2 })],
  star: [80, (K) => { for (const s of [1, -1]) for (let i = 0; i < 10; i++) { const p = (k) => { const r = k % 2 ? 0.42 : 1; return v(Math.sin((k / 10) * 6.283) * r, Math.cos((k / 10) * 6.283) * r, 0); }; const f = [v(0, 0, s * 0.3), p(i), p(i + 1)]; K.facet(s > 0 ? f.reverse() : f, shade('#ffffff', i % 2 ? -0.16 : 0)); } }],
  net: [4, (K) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, at = (t) => [Math.sin(a) * Math.sin(t), Math.cos(t) * 0.75, Math.cos(a) * Math.sin(t)]; K.tube([at(0), at(0.55), at(1.1), at(1.6)], [0.014, 0.018, 0.018, 0.022], '#ffffff', { sides: 3 }); } for (const t of [0.55, 1.1, 1.6]) { const p = Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * 6.283) * Math.sin(t), Math.cos(t) * 0.75, Math.cos((i / 10) * 6.283) * Math.sin(t)]); K.tube(p, p.map(() => (t > 1.5 ? 0.03 : 0.016)), '#ffffff', { sides: 3 }); } }],
};
// These fade, so they carry a strength each and are drawn after everything solid.
const FADING = {
  puff: [260, (K) => K.ball(1, '#ffffff', { sides: 8, rows: 6, vary: 0.1 })],
  hoop: [80, (K) => flatRing(K, 32, round(0.9, 32), round(1, 32))],
  jag: [60, (K) => flatRing(K, 28, star(0.72, 0.9, 28), star(0.86, 1.08, 28))],
  block: [24, (K) => { K.box([1, 1, 1], (r) => shade('#ffffff', [0, -0.12, -0.2, -0.08, 0.1, -0.2][r]), { wonk: 0.12, taper: 0.12 }); }],
  slick: [40, (K) => { const C = ['#b04fd0', '#3f8fe0', '#37c07a', '#d6c43c', '#d8663c']; for (let i = 0; i < 20; i++) { const a = round(0.84, 20), b = round(1, 20); K.facet([v(0, 0, 0), a(i), a(i + 1)], '#1f1a16'); K.facet([a(i), b(i), b(i + 1), a(i + 1)], C[Math.floor(i / 2) % 5]); } }],
};

export function createPieces(scene) {
  const all = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = v(0, 0, 0), S = v(1, 1, 1), C = new THREE.Color(), A = v(0, 0, 0);
  let seed = 800;
  const add = (name, cap, make, fades) => {
    const K = createKit(seed++); make(K);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide, ...(fades ? { transparent: true, depthWrite: false } : {}) });
    const geo = K.geometry(), mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    let fade = null;
    if (fades) {
      fade = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); geo.setAttribute('fade', fade);
      mat.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade; varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <opaque_fragment>', 'diffuseColor.a *= vFade;\n#include <opaque_fragment>');
      };
      mat.customProgramCacheKey = () => 'fading piece';
      mesh.renderOrder = 4;
    }
    if (!fades) mesh.renderOrder = 1; // with the creatures, after the rings
    mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false;
    scene.add(mesh);
    all[name] = { mesh, cap, fade, n: 0 };
  };
  for (const [name, [cap, make]] of Object.entries(SHAPES)) add(name, cap, make, false);
  for (const [name, [cap, make]] of Object.entries(FADING)) add(name, cap, make, true);

  // Soft light, facing the camera.
  const quad = new THREE.PlaneGeometry(2, 2), glowCap = 200, gm = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; varying vec3 vC; void main() { vP = position.xy; vC = instanceColor; vec4 p = modelViewMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ); p.xy += position.xy * instanceMatrix[ 0 ].x; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec2 vP; varying vec3 vC; void main() { float d = max( 0.0, 1.0 - length( vP ) ); gl_FragColor = vec4( vC * d * d, 1.0 ); }',
  }), glowCap);
  gm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(glowCap * 3), 3);
  gm.count = 0; gm.frustumCulled = false; gm.renderOrder = 5; scene.add(gm);
  all.glow = { mesh: gm, cap: glowCap, fade: null, n: 0 };

  const put = (name, color, fade) => {
    const s = all[name]; if (s.n >= s.cap) return;
    s.mesh.setMatrixAt(s.n, M); C.set(color); if (name === 'puff') C.multiply(air); s.mesh.setColorAt(s.n, C); if (s.fade) s.fade.array[s.n] = fade;
    s.n += 1;
  };
  const air = new THREE.Color('#ffffff');
  return {
    /** The light clouds and dust take: they are the only pieces that do not shine by themselves. */
    air,
    begin() { for (const k in all) all[k].n = 0; },
    /** One piece at (x, y, z). `size` is a number or [x, y, z]; `turn` is [x, y, z] in radians. */
    draw(name, x, y, z, size, color, turn = null, fade = 1) {
      if (typeof size === 'number') S.setScalar(size); else S.set(size[0], size[1], size[2]);
      if (turn) Q.setFromEuler(E.set(turn[0], turn[1], turn[2], 'YXZ')); else Q.identity();
      M.compose(P.set(x, y, z), Q, S); put(name, color, fade);
    },
    /** Light of a colour at a strength. */
    glow(x, y, z, size, color, strength = 1) {
      const s = all.glow; if (s.n >= s.cap) return;
      M.makeScale(size, size, size).setPosition(x, y, z); s.mesh.setMatrixAt(s.n, M); s.mesh.setColorAt(s.n, C.set(color).multiplyScalar(strength)); s.n += 1;
    },
    /** A stick from `a` to `b`. */
    line(a, b, width, color) {
      P.set(a[0], a[1], a[2]); A.set(b[0], b[1], b[2]).sub(P); const l = A.length(); if (l < 1e-4) return;
      Q.setFromUnitVectors(v0, A.multiplyScalar(1 / l)); M.compose(P, Q, S.set(width, width, l)); put('beam', color, 1);
    },
    end() {
      for (const k in all) { const s = all[k]; s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (!s.n) continue; s.mesh.instanceMatrix.needsUpdate = true; s.mesh.instanceColor.needsUpdate = true; if (s.fade) s.fade.needsUpdate = true; }
    },
  };
}
const v0 = v(0, 0, 1);
