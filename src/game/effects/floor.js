// What effects draw on the ground: whose creature it is, where a throw lands, and areas with a status.

import * as THREE from 'three';
import { createKit, shared, speck } from '../scenery/kit.js';

const v = (x, z) => new THREE.Vector3(x, 0, z), at = (r, a) => v(Math.sin(a) * r, Math.cos(a) * r), TAU = Math.PI * 2;
const band = (K, a, b, inner, outer, n, color = '#ffffff') => { for (let i = 0; i < n; i++) { const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n; K.facet([at(inner, p), at(outer, p), at(outer, q), at(inner, q)], color); } };

/**
 * Friends have a smooth ring, enemies one with big points outwards, neutral creatures a thin broken
 * one. Each lies on a dark band, so it shows on gold grass, on white mist and on dark ground alike.
 */
const DARK = '#10202e';
const points = (K, n, inner, tip, half, color) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.facet([at(inner, a - half), at(tip, a), at(inner, a + half)], color); } };
const SIDES = {
  player: (K) => { band(K, 0, TAU, 0.94, 1.36, 40, DARK); band(K, 0, TAU, 1, 1.28, 40, '#35dcff'); },
  wild: (K) => { points(K, 6, 1.1, 2.0, 0.36, DARK); band(K, 0, TAU, 0.92, 1.4, 42, DARK); points(K, 6, 1.1, 1.84, 0.27, '#ff3b2c'); band(K, 0, TAU, 1, 1.33, 42, '#ff3b2c'); },
  neutral: (K) => { for (let i = 0; i < 8; i++) band(K, (i / 8) * TAU, ((i + 0.62) / 8) * TAU, 1.02, 1.12, 5, '#ffffff'); },
};

export function createFloor(scene) {
  // Rings are solid and drawn straight after the ground, so nothing on the ground covers them and
  // every creature still stands in front of them.
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const solid = (color, order) => new THREE.MeshBasicMaterial({ color, vertexColors: true, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide, userData: { order } });
  const through = (opacity) => Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide, opacity, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), { onBeforeCompile: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4( outgoingLight, opacity );'); }, customProgramCacheKey: () => 'seen through' });
  const sides = {};
  for (const [name, make] of Object.entries(SIDES)) { const K = createKit(860); make(K); const m = new THREE.InstancedMesh(K.geometry(), solid('#ffffff'), 64); m.frustumCulled = false; m.renderOrder = -8; m.count = 0; scene.add(m);
    // Drawn once more, faintly, over grass and the player's back but before any creature: a ring is never quite lost.
    const veil = new THREE.InstancedMesh(m.geometry, through(name === 'neutral' ? 0.25 : 0.55), 64); veil.instanceMatrix = m.instanceMatrix; veil.frustumCulled = false; veil.renderOrder = 0.5; veil.count = 0; scene.add(veil);
    sides[name] = { m, veil, n: 0 }; }

  const land = new THREE.Group(), L = createKit(861), D = createKit(862);
  band(D, 0, TAU, 0.5, 0.74, 32); band(D, 0, TAU, 0, 0.17, 12); band(L, 0, TAU, 0.55, 0.69, 32); band(L, 0, TAU, 0, 0.11, 12); for (let i = 0; i < 4; i++) band(L, (i / 4) * TAU - 0.09, (i / 4) * TAU + 0.09, 0.69, 0.92, 2);
  const dark = new THREE.Mesh(D.geometry(), solid('#1a2230')), light = new THREE.Mesh(L.geometry(), solid('#ffffff'));
  dark.renderOrder = -7.9; light.renderOrder = -7.8; const over = new THREE.Mesh(light.geometry, through(0.6)); over.material.color = light.material.color; over.renderOrder = 0.5; land.add(dark, light, over); scene.add(land);

  // Areas: strongest at the edge and nearly clear in the middle, so whoever stands in one is seen.
  const CAP = 40, quad = new THREE.PlaneGeometry(2, 2); quad.rotateX(-Math.PI / 2);
  const more = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); quad.setAttribute('more', more);
  const zones = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
    // Drawn with the ground, before rings, plants and creatures, so an area never covers any of them.
    uniforms: { uTime: shared.time }, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec3 more; varying vec2 vP; varying vec3 vC, vM; void main() { vP = position.xz * 1.08; vC = instanceColor; vM = more; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP; varying vec3 vC, vM; uniform float uTime;
      void main() {
        float a = atan( vP.y, vP.x ), r = length( vP ), flow = uTime * 0.5;
        float edge = 0.95 + 0.03 * sin( a * 5.0 + vM.x + flow ) + 0.02 * sin( a * 9.0 - vM.x * 2.0 - flow );
        if ( r > edge ) discard;
        float rim = smoothstep( edge - 0.13, edge - 0.09, r ), ripple = smoothstep( 0.86, 1.0, sin( r * 15.0 - uTime * 2.4 + vM.x ) ) * vM.z;
        float k = mix( 0.3 + 0.14 * r, 0.9, rim ) + ripple * 0.3;
        gl_FragColor = vec4( mix( vC, vec3( 1.0 ), ripple * 0.35 + rim * 0.12 ), k * vM.y );
        #include <colorspace_fragment>
      }`,
  }), CAP);
  zones.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
  zones.frustumCulled = false; zones.renderOrder = -8.4; zones.count = 0; scene.add(zones);
  let nz = 0;

  // Warnings: where a move is about to hit. A thin sharp outline, and inside it a tint that
  // spreads until the move goes off. Round for a blast, a lane for a charge.
  const WARN = 40, wq = new THREE.PlaneGeometry(2, 2); wq.rotateX(-Math.PI / 2);
  const say = new THREE.InstancedBufferAttribute(new Float32Array(WARN * 4), 4); wq.setAttribute('say', say);
  const warn = new THREE.InstancedMesh(wq, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 say; varying vec2 vP, vS; varying vec3 vC; varying vec4 vM; void main() { vP = position.xz; vC = instanceColor; vM = say; vS = vec2( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 2 ].xyz ) ); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vP, vS; varying vec3 vC; varying vec4 vM;
      void main() {
        vec2 m = vP * vS; float in_ = vM.x > 0.5 ? min( vS.x - abs( m.x ), vS.y - abs( m.y ) ) : vS.x * ( 1.0 - length( vP ) ); // metres to the edge
        if ( in_ < 0.0 ) discard;
        float w = max( fwidth( in_ ), 0.004 ), reach = vM.x > 0.5 ? ( vP.y + 1.0 ) * 0.5 : length( vP );
        float line = 1.0 - smoothstep( 0.05, 0.05 + w * 1.5, in_ ), front = 1.0 - smoothstep( 0.0, w / max( vS.x, vS.y ) * 1.5, reach - vM.y );
        float lead = front * smoothstep( vM.y - 0.1, vM.y, reach );
        gl_FragColor = vec4( mix( vC, vec3( 1.0 ), 0.35 * max( line, lead ) ), vM.z * max( line, front * 0.26 + lead * 0.5 + 0.07 ) );
        #include <colorspace_fragment>
      }`,
  }), WARN);
  warn.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WARN * 3), 3);
  warn.frustumCulled = false; warn.renderOrder = -8.2; warn.count = 0; scene.add(warn);
  let nw = 0;
  const mark = (x, z, sx, sz, yaw, lane, k, color, strength) => {
    if (nw >= WARN) return;
    warn.setMatrixAt(nw, M.compose(P.set(x, 0.035, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(sx, 1, sz))); warn.setColorAt(nw, C.set(color)); say.setXYZW(nw, lane, k, strength, 0); nw += 1;
  };

  return {
    begin() { for (const k in sides) sides[k].n = 0; nz = 0; nw = 0; },
    /** A round warning. `k` goes from 0 to 1 while the move winds up. */
    circle(x, z, radius, k, color, strength = 1) { mark(x, z, radius, radius, 0, 0, k, color, strength); },
    /** A lane from (x, z), `length` metres along `yaw`. */
    lane(x, z, yaw, length, half, k, color, strength = 1) { mark(x + (Math.sin(yaw) * length) / 2, z + (Math.cos(yaw) * length) / 2, half, length / 2, yaw, 1, k, color, strength); },
    side(faction, x, z, radius, turn) { const s = sides[faction]; if (!s || s.n >= 64) return; s.m.setMatrixAt(s.n++, M.compose(P.set(x, 0.01, z), Q.setFromEuler(E.set(0, turn, 0)), S.setScalar(Math.max(0.42, radius)))); },
    zone(x, z, radius, color, seed, strength, ripples) { if (nz >= CAP) return; zones.setMatrixAt(nz, M.compose(P.set(x, 0.03 + (seed % 7) * 0.003, z), Q.identity(), S.setScalar(radius))); zones.setColorAt(nz, C.set(color)); more.setXYZ(nz, seed, strength, ripples); nz += 1; },
    /** The landing ring: small and quiet until a throw is being charged. It grows with the distance from the camera (`far`), so a long throw is as clear as a short one. */
    landing(show, x, z, charge, time, far) {
      land.visible = show; if (!show) return;
      land.position.set(x, 0.012, z); land.rotation.y = time * (charge == null ? 0.2 : 1.1);
      land.scale.setScalar(Math.max(1, far / (charge == null ? 11 : 9)) * (charge == null ? 0.72 : 1.05 + 0.07 * Math.sin(time * 9))); light.material.color.set(charge == null ? '#f3efe2' : '#ffe24a');
    },
    end() {
      for (const k in sides) { const s = sides[k]; s.m.count = s.veil.count = s.n; s.m.visible = s.veil.visible = s.n > 0; if (s.n) s.m.instanceMatrix.needsUpdate = true; }
      warn.count = nw; warn.visible = nw > 0; if (nw) { warn.instanceMatrix.needsUpdate = warn.instanceColor.needsUpdate = say.needsUpdate = true; }
      zones.count = nz; zones.visible = nz > 0; if (nz) { zones.instanceMatrix.needsUpdate = zones.instanceColor.needsUpdate = more.needsUpdate = true; }
    },
  };
}

/** Pieces that stand in an area, so each kind has a shape of its own. */
export function drawZone(D, z, color, t) {
  const R = z.radius, [x, , y] = z.pos, id = z.id, fade = Math.min(1, z.ttl / 1.2), spot = (i, k) => { const a = i * 2.399963 + id; return [x + Math.sin(a) * R * k, y + Math.cos(a) * R * k, a]; }, around = Math.round(6 + R * 4);
  if (z.kind === 'mist') {
    // A few low banks of mist round the edge and thin wisps inside: whoever is in it stays in sight.
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + t * 0.1, s = R * (0.2 + 0.1 * speck(id, i)); D.draw('puff', x + Math.sin(a) * R * 0.94, 0.06, y + Math.cos(a) * R * 0.94, [s, 0.34 + 0.06 * Math.sin(t * 1.3 + i), s * 0.6], '#ffffff', [0, a, 0], 0.2 * fade); }
    for (let i = 0; i < 4; i++) { const f = (t * 0.16 + i * 0.39) % 1, [px, pz] = spot(i, 0.35 + 0.4 * speck(id, i, 2)); D.draw('puff', px + Math.sin(t * 0.5 + i) * 0.3, 0.2 + f * 0.6, pz, [R * (0.16 + 0.14 * f), 0.07 + 0.05 * f, R * 0.12], '#ffffff', [0, i, 0], 0.18 * Math.sin(f * Math.PI) * fade); }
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
