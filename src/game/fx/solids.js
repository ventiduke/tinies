// The solid pieces: shards, stones, spikes, leaves, scraps of metal. Each shape is one draw call, and
// each piece says what it is made of. Stones, spikes and shards throw a shadow.

import * as THREE from 'three';
import { createKit, shade } from '../scenery/kit.js';
import { BLEND, GLSL, light } from '../effects/air.js';
import { SOLIDS, STUFFS } from './kinds.js';
import { MORE, detail } from './volume.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z), kit = (seed, make) => { const K = createKit(seed); make(K); return K.geometry(); };
const ring = (y, r, n, turn = 0) => Array.from({ length: n }, (_, i) => v(Math.sin(((i + turn) / n) * 6.283) * r, y, Math.cos(((i + turn) / n) * 6.283) * r));
const flatShape = (rows, bend) => { // a leaf: rows of [how far along, half as wide], with a fold in the middle
  const p = [], f = []; rows.forEach(([y, w], i) => { const z = -y * y * bend; p.push(-w, y, z + w * 0.45, 0, y, z, w, y, z + w * 0.45); if (i) { const a = (i - 1) * 3, b = i * 3; f.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(f); g.computeVertexNormals(); return g;
};
const MAKE = {
  shard: () => kit(801, (K) => K.skinRows([[v(0.05, 1, 0.02)], ring(0.74, 0.17, 6).map((p, i) => p.setY(p.y + 0.09 * Math.sin(i * 2.1))), ring(0.1, 0.2, 6), ring(0, 0.15, 6)], () => '#ffffff')),
  rock: () => kit(803, (K) => K.rock([1, 0.8, 0.9], () => '#ffffff', { sides: 6, rows: 4, wonk: 0.42, sink: 0, at: [0, -0.8, 0] })),
  spike: () => kit(806, (K) => K.skinRows([[v(0.09, 1, 0.05)], ring(0.8, 0.1, 5).map((p) => p.add(v(0.06, 0, 0.03))), ring(0.45, 0.2, 5, 0.3).map((p, i) => p.setY(p.y + 0.08 * Math.sin(i * 2.7))), ring(0.12, 0.3, 5), ring(-0.1, 0.34, 5)], (r, i) => shade('#ffffff', i % 2 ? -0.12 : 0))),
  ball: () => new THREE.SphereGeometry(1, 14, 10),
  stalk: () => { const g = new THREE.CylinderGeometry(0.8, 1, 1, 7, 1); g.translate(0, 0.5, 0); return g.toNonIndexed(); },
  leaf: () => flatShape([[-0.1, 0.03], [0.15, 0.26], [0.45, 0.36], [0.75, 0.24], [1, 0.0]], 0.35),
  plate: () => kit(807, (K) => K.box([1, 0.14, 0.7], () => '#ffffff', { wonk: 0.34, at: [0, -0.07, 0] })),
  coin: () => { const g = new THREE.CylinderGeometry(1, 1, 0.22, 14); g.rotateX(Math.PI / 2); return g.toNonIndexed(); },
};

export function createSolids(scene) {
  const all = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = v(0, 0, 0), S = v(1, 1, 1), UP = v(0, 1, 0), D = v(0, 0, 0);
  for (const [name, [cap, shadow]] of Object.entries(SOLIDS)) {
    let geo = MAKE[name](); if (name === 'stalk' || name === 'coin') { geo.computeVertexNormals(); }
    const more = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3), tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); geo.setAttribute('more', more); geo.setAttribute('tone', tint);
    const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
      ...BLEND, depthWrite: true, side: THREE.DoubleSide, uniforms: { ...light, ...detail() },
      vertexShader: 'attribute vec3 more, tone; varying vec3 vN, vW, vO, vC, vM; void main() { mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4( position, 1.0 ); vO = position; vC = tone; vM = more; vW = w.xyz; mat3 k = mat3( m ); vN = k * ( normal / vec3( dot( k[ 0 ], k[ 0 ] ), dot( k[ 1 ], k[ 1 ] ), dot( k[ 2 ], k[ 2 ] ) ) ); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN, vW, vO, vC, vM; ${GLSL} ${MORE}
        void main() { // vM: what it is made of, how hot it still is, how much of it is there
          vec3 N = normalize( vN ), V = normalize( cameraPosition - vW ); if ( dot( N, V ) < 0.0 ) N = -N; vec3 R = reflect( -V, N ), c; float a = 1.0, rim = pow( 1.0 - max( 0.0, dot( N, V ) ), 2.5 ), sun = max( 0.0, dot( N, uSun ) ), shine = max( 0.0, dot( R, uSun ) ), stuff = floor( vM.x + 0.5 );
          vec3 soft = mix( uDim * 0.8, uSunC, sun ) + uTop * 0.12 * max( 0.0, N.y );
          if ( stuff < 0.5 ) c = vC * soft;
          else if ( stuff < 1.5 ) { float veins = texture2D( uNoise, vO.xy * 0.45 + vO.z * 0.3 ).a, frost = texture2D( uNoise, vO.zy * 0.6 ).r; vec3 through = mix( sky( refract( -V, N, 0.76 ) ), vec3( 0.55, 0.82, 1.0 ), 0.55 ); c = vC * mix( uDim * 0.6 + 0.42, uSunC, 0.25 + 0.7 * sun ) * ( 0.5 + 0.6 * through );
            c += vC * 0.4 * ( 1.0 - smoothstep( 0.0, 0.09, veins ) ) + 0.12 * frost; c = mix( c, mix( sky( R ), uTop, 0.35 ) + 0.12, 0.15 + 0.5 * rim ); c += vC * 0.3 * smoothstep( 0.35, 0.9, rim ) + uSunC * pow( shine, 40.0 ) * 1.3; a = 0.84 + 0.16 * rim; }
          else if ( stuff < 2.5 ) { float n = texture2D( uNoise, vO.xy * 0.4 + vO.z ).g, m = texture2D( uNoise, vO.yz * 0.7 + vO.x * 0.4 ).r; c = vC * ( 0.62 + 0.45 * n + 0.32 * m ) * soft; }
          else if ( stuff < 3.5 ) { float deep = max( 0.0, dot( N, V ) ); c = mix( vC * 1.25, vC * vec3( 0.72, 0.55, 0.42 ), deep * deep ) * mix( uDim + 0.12, uSunC, 0.5 + 0.5 * dot( N, uSun ) ); c += vC * 0.35 * pow( max( 0.0, dot( V, -uSun ) ), 2.0 ); c = mix( c, sky( R ), 0.1 + 0.45 * rim ) + uSunC * smoothstep( 0.93, 0.975, shine ); a = 0.9 + 0.1 * rim; }
          else if ( stuff < 4.5 ) { float n = texture2D( uNoise, vO.xy * 0.3 + vO.z * 0.2 ).g; c = vC * soft * ( 0.6 + 0.35 * n ); c = mix( c, sky( R ) * ( vC * 0.8 + 0.2 ), 0.42 + 0.4 * rim ) + uSunC * pow( shine, 26.0 ) * 1.1; }
          else if ( stuff < 5.5 ) { c = mix( vC, vec3( 1.0 ), 0.25 + 0.6 * max( 0.0, dot( N, V ) ) ); a = 0.9; }
          else if ( stuff < 6.5 ) { vec3 film = 0.5 + 0.5 * cos( 6.283 * ( rim * 1.7 + vO.y * 0.3 + vec3( 0.0, 0.33, 0.67 ) ) ); c = vC * 0.6 * uSunC + film * ( 0.08 + 0.4 * rim ) * uSunC; c = mix( c, sky( R ), 0.12 + 0.4 * rim ) + uSunC * smoothstep( 0.9, 0.97, shine ); }
          else { float back = max( 0.0, dot( V, -uSun ) ), rib = smoothstep( 0.03, 0.0, abs( vO.x ) ); c = vC * ( mix( uDim * 0.95, uSunC, 0.3 + 0.7 * sun ) + 0.3 * back * uSunC ) * ( 1.0 - 0.2 * rib ); }
          if ( vM.y > 0.0 ) { float n = texture2D( uNoise, vO.xy * 0.5 + vO.z * 0.3 ).g, h = min( 0.8, vM.y * ( 0.4 + 0.75 * n ) ); c = mix( c, heat( h, vec3( 1.0, 0.5, 0.1 ) ), smoothstep( 0.05, 0.4, h ) ); }
          a *= vM.z; gl_FragColor = vec4( c * a, a );
        }`,
    }), cap);
    mesh.renderOrder = 1; mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = shadow; scene.add(mesh); all[name] = { mesh, cap, more, tint, n: 0 };
  }
  const add = (s, stuff, rgb, hot, fade) => { s.mesh.setMatrixAt(s.n, M.compose(P, Q, S)); s.tint.setXYZ(s.n, rgb[0], rgb[1], rgb[2]); s.more.setXYZ(s.n, STUFFS[stuff], hot, fade); s.n += 1; };
  return {
    all, begin() { for (const k in all) all[k].n = 0; }, get count() { let n = 0; for (const k in all) n += all[k].n; return n; },
    put(name, stuff, x, y, z, sx, sy, sz, rgb, rx, ry, rz, hot, fade) { const s = all[name]; if (s.n >= s.cap || Math.abs(sx * sy) < 1e-7) return; P.set(x, y, z); S.set(sx, sy, sz); Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')); add(s, stuff, rgb, hot, fade); },
    /** Stretched from one point to another, `w` thick. */
    between(name, stuff, ax, ay, az, bx, by, bz, w, rgb, hot, fade) { const s = all[name], l = Math.hypot(bx - ax, by - ay, bz - az); if (s.n >= s.cap || l < 1e-4) return; P.set(ax, ay, az); S.set(w, l, w); Q.setFromUnitVectors(UP, D.set((bx - ax) / l, (by - ay) / l, (bz - az) / l)); add(s, stuff, rgb, hot, fade); },
    end() { for (const k in all) { const s = all[k]; s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (s.n) s.mesh.instanceMatrix.needsUpdate = s.more.needsUpdate = s.tint.needsUpdate = true; } },
  };
}
