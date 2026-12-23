// What effects draw on the ground: whose creature it is, where a throw lands, and areas with a status.

import * as THREE from 'three';
import { createKit, shared, speck } from '../scenery/kit.js';

const v = (x, z) => new THREE.Vector3(x, 0, z), at = (r, a) => v(Math.sin(a) * r, Math.cos(a) * r), TAU = Math.PI * 2;
const band = (K, a, b, inner, outer, n) => { for (let i = 0; i < n; i++) { const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n; K.facet([at(inner, p), at(outer, p), at(outer, q), at(inner, q)], '#ffffff'); } };

/** Friends have a smooth ring, enemies one with points outwards, neutral creatures a thin broken one. */
const SIDES = {
  player: ['#3fdcff', (K) => band(K, 0, TAU, 1, 1.14, 40)],
  wild: ['#ff4030', (K) => { band(K, 0, TAU, 1, 1.12, 36); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.facet([at(1.1, a - 0.13), at(1.36, a), at(1.1, a + 0.13)], '#ffffff'); } }],
  neutral: ['#ffffff', (K) => { for (let i = 0; i < 8; i++) band(K, (i / 8) * TAU, ((i + 0.62) / 8) * TAU, 1.02, 1.1, 5); }],
};

export function createFloor(scene) {
  // Rings are solid and drawn straight after the ground, so nothing on the ground covers them and
  // every creature still stands in front of them.
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const solid = (color, order) => new THREE.MeshBasicMaterial({ color, vertexColors: true, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide, userData: { order } });
  const sides = {};
  for (const [name, [color, make]] of Object.entries(SIDES)) { const K = createKit(860); make(K); const m = new THREE.InstancedMesh(K.geometry(), solid(color), 64); m.frustumCulled = false; m.renderOrder = -8; m.count = 0; scene.add(m); sides[name] = { m, n: 0 }; }

  const land = new THREE.Group(), L = createKit(861), D = createKit(862);
  band(D, 0, TAU, 0.5, 0.74, 32); band(D, 0, TAU, 0, 0.17, 12); band(L, 0, TAU, 0.55, 0.69, 32); band(L, 0, TAU, 0, 0.11, 12); for (let i = 0; i < 4; i++) band(L, (i / 4) * TAU - 0.09, (i / 4) * TAU + 0.09, 0.69, 0.92, 2);
  const dark = new THREE.Mesh(D.geometry(), solid('#1a2230')), light = new THREE.Mesh(L.geometry(), solid('#ffffff'));
  dark.renderOrder = -7.9; light.renderOrder = -7.8; land.add(dark, light); scene.add(land);

  // Areas: strongest at the edge and nearly clear in the middle, so whoever stands in one is seen.
  const CAP = 40, quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
  const more = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); quad.setAttribute('more', more);
  const zones = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
    uniforms: { uTime: shared.time }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 more; varying vec2 vP; varying vec3 vC, vM; void main() { vP = position.xz * 1.08; vC = instanceColor; vM = more; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP; varying vec3 vC, vM; uniform float uTime;
      void main() {
        float a = atan( vP.y, vP.x ), r = length( vP ), flow = uTime * 0.5;
        float edge = 0.95 + 0.03 * sin( a * 5.0 + vM.x + flow ) + 0.02 * sin( a * 9.0 - vM.x * 2.0 - flow );
        if ( r > edge ) discard;
        float rim = smoothstep( edge - 0.13, edge - 0.09, r ), ripple = smoothstep( 0.86, 1.0, sin( r * 15.0 - uTime * 2.4 + vM.x ) ) * vM.z;
        float k = mix( 0.2 + 0.12 * r, 0.82, rim ) + ripple * 0.3;
        gl_FragColor = vec4( mix( vC, vec3( 1.0 ), ripple * 0.35 + rim * 0.12 ), k * vM.y );
        #include <colorspace_fragment>
      }`,
  }), CAP);
  zones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
  zones.frustumCulled = false; zones.renderOrder = 1; zones.count = 0; scene.add(zones);
  let nz = 0;

  return {
    begin() { for (const k in sides) sides[k].n = 0; nz = 0; },
    side(faction, x, z, radius, turn) { const s = sides[faction]; if (!s || s.n >= 64) return; s.m.setMatrixAt(s.n++, M.compose(P.set(x, 0.01, z), Q.setFromEuler(E.set(0, turn, 0)), S.setScalar(radius))); },
    zone(x, z, radius, color, seed, strength, ripples) { if (nz >= CAP) return; zones.setMatrixAt(nz, M.compose(P.set(x, 0.03 + (seed % 7) * 0.003, z), Q.identity(), S.setScalar(radius))); zones.setColorAt(nz, C.set(color)); more.setXYZ(nz, seed, strength, ripples); nz += 1; },
    /** The landing ring: small and quiet until a throw is being charged. */
    landing(show, x, z, charge, time) {
      land.visible = show; if (!show) return;
      land.position.set(x, 0.012, z); land.rotation.y = time * (charge == null ? 0.2 : 1.1);
      land.scale.setScalar(charge == null ? 0.62 : 1.05 + 0.07 * Math.sin(time * 9)); light.material.color.set(charge == null ? '#f3efe2' : '#ffe24a');
    },
    end() {
      for (const k in sides) { const s = sides[k]; s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) s.m.instanceMatrix.needsUpdate = true; }
      zones.count = nz; zones.visible = nz > 0; if (nz) { zones.instanceMatrix.needsUpdate = zones.instanceColor.needsUpdate = more.needsUpdate = true; }
    },
  };
}

/** Pieces that stand in an area, so each kind has a shape of its own. */
export function drawZone(D, z, color, t) {
  const R = z.radius, [x, , y] = z.pos, id = z.id, fade = Math.min(1, z.ttl / 1.2), spot = (i, k) => { const a = i * 2.399963 + id; return [x + Math.sin(a) * R * k, y + Math.cos(a) * R * k, a]; }, around = Math.round(6 + R * 4);
  if (z.kind === 'mist') {
    // Low banks of mist round the edge and thin wisps drifting up: whoever is inside stays in sight.
    for (let i = 0; i < around; i++) { const a = (i / around) * TAU + t * 0.08, s = R * (0.2 + 0.07 * speck(id, i)); D.draw('puff', x + Math.sin(a) * R * 0.9, 0.08, y + Math.cos(a) * R * 0.9, [s * 1.25, 0.2 + 0.06 * Math.sin(t * 1.3 + i), s * 1.25], i % 3 ? '#ffffff' : '#dde8f0', [0, a, 0], 0.34 * fade); }
    for (let i = 0; i < 7; i++) { const f = (t * 0.16 + i * 0.39) % 1, [px, pz] = spot(i, 0.35 + 0.5 * speck(id, i, 2)); D.draw('puff', px + Math.sin(t * 0.5 + i) * 0.3, 0.25 + f * 0.8, pz, [R * (0.2 + 0.2 * f), 0.1 + 0.08 * f, R * (0.12 + 0.1 * f)], '#ffffff', [0, i, 0], 0.26 * Math.sin(f * Math.PI) * fade); }
    return;
  }
  const looks = {
    burning(i, px, pz) { const s = 0.34 + 0.2 * speck(id, i); D.draw('flame', px, 0, pz, [s * 0.7, s * (1.2 + 0.4 * Math.sin(t * 9 + i * 2)) * fade, s * 0.7], ['#ffd34d', '#ff7a1a', '#ff4a1c'][i % 3], [0, t + i, Math.sin(t * 5 + i) * 0.15]); },
    frozen(i, px, pz, a) { const s = (0.3 + 0.3 * speck(id, i)) * fade; D.draw('crystal', px, 0, pz, [s * 0.6, s, s * 0.6], i % 2 ? '#e4faff' : '#8fdcff', [0.35, a, 0]); },
    toxic(i, px, pz) { const f = (t * 0.45 + i * 0.37) % 1; D.draw('puff', px, 0.1 + f * 0.8, pz, 0.12 * (0.4 + f) , '#a6e85c', null, 0.8 * (1 - f) * fade); if (z.airborne && i % 2) D.draw('puff', px, 0.22, pz, [R * 0.26, 0.24, R * 0.26], '#9be05a', null, 0.3 * fade); },
    charged(i, px, pz) { const b = Math.floor(t * 8 + i * 0.4); if (speck(b, i) > 0.55) D.draw('spark', px, 0.25, pz, 0.26, '#ffe96a', [0, b, 0]); },
    sticky(i, px, pz) { D.draw('ball', px, 0.02, pz, [0.2, 0.09 + 0.02 * Math.sin(t * 2 + i), 0.17], '#f0b62c'); },
    oiled(i, px, pz) { if (i % 2) D.draw('slick', px, 0.06, pz, 0.34 + 0.2 * speck(id, i), '#ffffff', [0, i, 0], 0.8 * fade); },
    glowing(i, px, pz) { D.glow(px, 0.3 + 0.2 * Math.sin(t + i), pz, 0.22, '#ffe28a', 0.8 * fade); },
    lure(i) { if (i < 3) { const f = (t * 0.5 + i / 3) % 1; D.draw('hoop', x, 0.09, y, R * (1 - f), color, null, f * fade); } },
    fear(i) { if (i < 3) { const f = (t * 0.7 + i / 3) % 1; D.draw('jag', x, 0.09, y, R * f, color, [0, i, 0], (1 - f) * fade); } },
  }[z.statusId];
  if (looks) for (let i = 0; i < around; i++) { const [px, pz, a] = spot(i, i % 4 === 0 ? 0.45 : 0.84); looks(i, px, pz, a); }
}
