// What effects draw on the ground: whose creature it is, where a throw lands, and areas with a status.

import * as THREE from 'three';
import { createKit } from '../scenery/kit.js';
import { createMarks } from './marks.js';
import { LAND, landUniforms } from '../heights.js';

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
  // Every corner follows the land. `by` is how many metres it is brought closer, to win from what stands there.
  const lie = (mat, by, name, more = null) => Object.assign(mat, { onBeforeCompile: (s) => {
    Object.assign(s.uniforms, landUniforms); more?.(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${LAND}`).replace('#include <project_vertex>', `vec4 at = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nat = instanceMatrix * at;\n#endif\nat = modelMatrix * at; at.y += landAt( at.xz ); vec4 mvPosition = laid( viewMatrix * at, ${by.toFixed(2)} ); gl_Position = projectionMatrix * mvPosition;`);
  }, customProgramCacheKey: () => `lies ${name}` });
  const solid = (color) => lie(new THREE.MeshBasicMaterial({ color, vertexColors: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }), 0.45, 'solid');
  const through = (opacity) => lie(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, opacity, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 1.6, 'through', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4( outgoingLight, opacity );'); });
  const sides = {};
  for (const [name, make] of Object.entries(SIDES)) { const K = createKit(860); make(K); const m = new THREE.InstancedMesh(K.geometry(), solid('#ffffff'), 64); m.frustumCulled = false; m.renderOrder = -8; m.count = 0; scene.add(m);
    // Drawn once more, faintly, over grass and the player's back but before any creature: a ring is never quite lost.
    const veil = new THREE.InstancedMesh(m.geometry, through(name === 'neutral' ? 0.25 : 0.55), 64); veil.instanceMatrix = m.instanceMatrix; veil.frustumCulled = false; veil.renderOrder = 0.5; veil.count = 0; scene.add(veil);
    sides[name] = { m, veil, n: 0 }; }

  const land = new THREE.Group(), L = createKit(861), D = createKit(862);
  band(D, 0, TAU, 0.5, 0.74, 32); band(D, 0, TAU, 0, 0.17, 12); band(L, 0, TAU, 0.55, 0.69, 32); band(L, 0, TAU, 0, 0.11, 12); for (let i = 0; i < 4; i++) band(L, (i / 4) * TAU - 0.09, (i / 4) * TAU + 0.09, 0.69, 0.92, 2);
  const dark = new THREE.Mesh(D.geometry(), solid('#1a2230')), light = new THREE.Mesh(L.geometry(), solid('#ffffff'));
  dark.renderOrder = -7.9; light.renderOrder = -7.8; const over = new THREE.Mesh(light.geometry, through(0.6)); over.material.color = light.material.color; over.renderOrder = 0.5; land.add(dark, light, over); scene.add(land);

  const marks = createMarks(scene);

  // Warnings: where a move is about to hit. A thin sharp outline, and inside it a tint that
  // spreads until the move goes off. Round for a blast, a lane for a charge.
  const WARN = 40, wq = new THREE.PlaneGeometry(2, 2, 10, 10); wq.rotateX(-Math.PI / 2);
  const say = new THREE.InstancedBufferAttribute(new Float32Array(WARN * 4), 4); wq.setAttribute('say', say);
  const warn = new THREE.InstancedMesh(wq, new THREE.ShaderMaterial({
    uniforms: landUniforms, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${LAND} attribute vec4 say; varying vec2 vP, vS; varying vec3 vC; varying vec4 vM; void main() { vP = position.xz; vC = instanceColor; vM = say; vS = vec2( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 2 ].xyz ) ); vec4 w = modelMatrix * instanceMatrix * vec4( position, 1.0 ); w.y += landAt( w.xz ); gl_Position = projectionMatrix * laid( viewMatrix * w, 0.45 ); }`,
    fragmentShader: `varying vec2 vP, vS; varying vec3 vC; varying vec4 vM;
      void main() {
        vec2 m = vP * vS; float far_ = length( vP ), in_ = vM.x > 2.5 ? 0.42 - abs( vS.x * ( far_ - vM.y ) ) : vM.x > 1.5 ? min( vS.x * ( 1.0 - far_ ), ( vM.w - abs( atan( m.x, m.y ) ) ) * max( length( m ), 0.4 ) ) : vM.x > 0.5 ? min( vS.x - abs( m.x ), vS.y - abs( m.y ) ) : vS.x * ( 1.0 - length( vP ) ); // metres to the edge
        if ( in_ < 0.0 ) discard;
        float w = max( fwidth( in_ ), 0.004 ), reach = vM.x > 0.5 && vM.x < 1.5 ? ( vP.y + 1.0 ) * 0.5 : far_;
        float line = 1.0 - smoothstep( 0.05, 0.05 + w * 1.5, in_ ), front = 1.0 - smoothstep( 0.0, w / max( vS.x, vS.y ) * 1.5, reach - vM.y );
        float lead = front * smoothstep( vM.y - 0.1, vM.y, reach );
        if ( vM.x > 2.5 ) { gl_FragColor = vec4( mix( vC, vec3( 1.0 ), 0.4 * line ), vM.z * ( 0.45 + 0.5 * line ) ); return; }
        gl_FragColor = vec4( mix( vC, vec3( 1.0 ), 0.35 * max( line, lead ) ), vM.z * max( line, front * 0.26 + lead * 0.5 + 0.07 ) );
        #include <colorspace_fragment>
      }`,
  }), WARN);
  warn.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WARN * 3), 3);
  warn.frustumCulled = false; warn.renderOrder = -8.2; warn.count = 0; scene.add(warn);
  let nw = 0;
  const mark = (x, z, sx, sz, yaw, lane, k, color, strength, arc = 0) => {
    if (nw >= WARN) return;
    warn.setMatrixAt(nw, M.compose(P.set(x, 0.035, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(sx, 1, sz))); warn.setColorAt(nw, C.set(color)); say.setXYZW(nw, lane, k, strength, arc); nw += 1;
  };

  return {
    begin() { for (const k in sides) sides[k].n = 0; marks.begin(); nw = 0; },
    /** A round warning. `k` goes from 0 to 1 while the move winds up. */
    circle(x, z, radius, k, color, strength = 1) { mark(x, z, radius, radius, 0, 0, k, color, strength); },
    /** A lane from (x, z), `length` metres along `yaw`. */
    lane(x, z, yaw, length, half, k, color, strength = 1) { mark(x + (Math.sin(yaw) * length) / 2, z + (Math.cos(yaw) * length) / 2, half, length / 2, yaw, 1, k, color, strength); },
    /** A slice of a circle along `yaw`, `arc` radians to each side. */
    cone(x, z, yaw, reach, arc, k, color, strength = 1) { mark(x, z, reach, reach, yaw, 2, k, color, strength, arc); },
    /** A ring that runs outwards: `k` is how much of `reach` it has covered. */
    band(x, z, reach, k, color, strength = 1) { mark(x, z, reach + 0.45, reach + 0.45, 0, 3, (k * reach) / (reach + 0.45), color, strength); },
    side(faction, x, z, radius, turn) { const s = sides[faction]; if (!s || s.n >= 64) return; s.m.setMatrixAt(s.n++, M.compose(P.set(x, 0.01, z), Q.setFromEuler(E.set(0, turn, 0)), S.setScalar(Math.max(0.42, radius)))); },
    /** Something on the ground itself: a puddle, ice, a ring of pressure. The kinds are in marks.js. */
    mark: marks.mark,
    /** The landing ring: small and quiet until a throw is being charged. It grows with the distance from the camera (`far`), so a long throw is as clear as a short one. */
    landing(show, x, z, charge, time, far) {
      land.visible = show; if (!show) return;
      land.position.set(x, 0.012, z); land.rotation.y = time * (charge == null ? 0.2 : 1.1);
      land.scale.setScalar(Math.max(1, far / (charge == null ? 11 : 9)) * (charge == null ? 0.72 : 1.05 + 0.07 * Math.sin(time * 9))); light.material.color.set(charge == null ? '#f3efe2' : '#ffe24a');
    },
    end() {
      for (const k in sides) { const s = sides[k]; s.m.count = s.veil.count = s.n; s.m.visible = s.veil.visible = s.n > 0; if (s.n) s.m.instanceMatrix.needsUpdate = true; }
      warn.count = nw; warn.visible = nw > 0; if (nw) { warn.instanceMatrix.needsUpdate = warn.instanceColor.needsUpdate = say.needsUpdate = true; }
      marks.end();
    },
  };
}
