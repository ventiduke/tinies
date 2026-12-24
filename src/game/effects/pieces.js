// The pieces every effect is made of. Solid ones (ice, honey, oil, rubble) are here: each shape is one
// draw call and reflects the sky. The flat ones that face the camera are in sprites.js. Nothing is kept
// between frames: whoever wants a flame or a drop asks for it again each frame.

import { surface } from '../heights.js';
import * as THREE from 'three';
import { createKit, shade } from '../scenery/kit.js';
import { BLEND, GLSL, lampPower, light } from './air.js';
import { createSprites } from './sprites.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const ring = (y, r, n, turn = 0) => Array.from({ length: n }, (_, i) => v(Math.sin(((i + turn) / n) * 6.283) * r, y, Math.cos(((i + turn) / n) * 6.283) * r));
const kit = (seed, make) => { const K = createKit(seed); make(K); return K.geometry(); };
const smooth = (geo, move) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...move(p.getX(i), p.getY(i), p.getZ(i))); geo.computeVertexNormals(); return geo; };

const SHAPES = {
  // A shard: six uneven sides and a slanted point.
  crystal: ['ice', 260, () => kit(801, (K) => K.skinRows([[v(0.05, 1, 0.02)], ring(0.74, 0.17, 6).map((p, i) => p.setY(p.y + 0.09 * Math.sin(i * 2.1))), ring(0.1, 0.2, 6), ring(0, 0.15, 6)], () => '#ffffff'))],
  block: ['ice', 24, () => kit(802, (K) => K.rock([1, 1, 1], () => '#ffffff', { sides: 7, rows: 4, wonk: 0.16 }))],
  blob: ['goo', 200, () => new THREE.SphereGeometry(1, 14, 10)],
  drip: ['oil', 120, () => smooth(new THREE.SphereGeometry(1, 10, 10), (x, y, z) => { const k = y > 0 ? (1 - y) ** 0.8 : 1; return [x * k * 0.55, y > 0 ? y * 1.6 : y * 0.6, z * k * 0.55]; })],
  chunk: ['rubble', 200, () => kit(803, (K) => K.rock([1, 0.8, 0.9], () => '#ffffff', { sides: 5, rows: 3, wonk: 0.6 }))],
  net: ['cord', 4, () => kit(804, (K) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, at = (t) => [Math.sin(a) * Math.sin(t), Math.cos(t) * 0.75, Math.cos(a) * Math.sin(t)]; K.tube([at(0), at(0.55), at(1.1), at(1.6)], [0.012, 0.014, 0.014, 0.018], '#ffffff', { sides: 4 }); } for (const t of [0.3, 0.55, 0.82, 1.1, 1.36, 1.6]) { const p = Array.from({ length: 11 }, (_, i) => [Math.sin((i / 10) * 6.283) * Math.sin(t), Math.cos(t) * 0.75, Math.cos((i / 10) * 6.283) * Math.sin(t)]); K.tube(p, p.map(() => (t > 1.5 ? 0.024 : 0.011)), '#ffffff', { sides: 4 }); } })],
  marker: ['plain', 4, () => kit(805, (K) => K.skinRows([[v(0, 1, 0)], ring(0.68, 0.24, 5), ring(0, 0.18, 5)], (r, i) => shade('#ffffff', i % 2 ? -0.24 : -0.04)))],
};
// How each stuff takes the light. `c` is the colour, `a` how much it covers.
const STUFF = {
  ice: `float veins = texture2D( uNoise, vO.xy * 0.45 + vO.z * 0.3 ).a, frost = texture2D( uNoise, vO.zy * 0.6 ).r;
    vec3 through = mix( sky( refract( -V, N, 0.76 ) ), vec3( 0.55, 0.82, 1.0 ), 0.55 ); c = vC * mix( uDim * 0.6 + 0.42, uSunC, 0.25 + 0.7 * max( 0.0, dot( N, uSun ) ) ) * ( 0.5 + 0.6 * through );
    c += vC * 0.4 * ( 1.0 - smoothstep( 0.0, 0.09, veins ) ) + 0.12 * frost; c = mix( c, mix( sky( R ), uTop, 0.35 ) + 0.12, 0.15 + 0.5 * rim ); c += vC * 0.3 * smoothstep( 0.35, 0.9, rim ); c += uSunC * pow( shine, 40.0 ) * 1.3; a = 0.84 + 0.16 * rim + pow( shine, 40.0 );`,
  goo: `float deep = max( 0.0, dot( N, V ) ); c = mix( vC * vec3( 1.25, 1.1, 0.75 ), vC * vec3( 0.72, 0.5, 0.3 ), deep * deep ) * mix( uDim + 0.12, uSunC, 0.5 + 0.5 * dot( N, uSun ) );
    c += vC * 0.35 * pow( max( 0.0, dot( V, -uSun ) ), 2.0 ); c = mix( c, sky( R ), 0.1 + 0.45 * rim ); c += uSunC * smoothstep( 0.93, 0.975, shine ); a = 0.86 + 0.14 * rim;`,
  oil: `vec3 film = 0.5 + 0.5 * cos( 6.283 * ( rim * 1.7 + vO.y * 0.3 + vec3( 0.0, 0.33, 0.67 ) ) ); c = vC * 0.6 * uSunC + film * ( 0.1 + 0.5 * rim ) * uSunC; c = mix( c, sky( R ), 0.12 + 0.4 * rim ); c += uSunC * smoothstep( 0.9, 0.97, shine ); a = 0.96;`,
  rubble: `float n = texture2D( uNoise, vO.xy * 0.4 + vO.z ).g; c = vC * ( 0.75 + 0.5 * n ) * mix( uDim * 0.8, uSunC, max( 0.0, dot( N, uSun ) ) ); c = max( c, hot( clamp( ( 1.0 - vFade ) * ( 0.55 + 0.7 * n ), 0.0, 1.0 ) ) ); a = 1.0;`,
  cord: 'c = vC * mix( uDim, uSunC, 0.5 + 0.5 * dot( N, uSun ) ); a = 1.0;',
  plain: 'c = vC * ( 0.86 + 0.14 * N.y ); a = 1.0;',
};

export function createPieces(scene) {
  const all = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = v(0, 0, 0), S = v(1, 1, 1), C = new THREE.Color();
  for (const [name, [stuff, cap, make]] of Object.entries(SHAPES)) {
    const geo = make(), clear = stuff === 'ice' || stuff === 'goo' || stuff === 'oil', keeps = stuff === 'rubble' || stuff === 'cord' || stuff === 'plain';
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); geo.setAttribute('fade', fade);
    const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
      uniforms: light, ...(clear ? { ...BLEND, side: THREE.FrontSide } : { side: THREE.DoubleSide }),
      vertexShader: 'attribute float fade; varying vec3 vN, vW, vO, vC; varying float vFade; void main() { mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4( position, 1.0 ); vO = position; vC = instanceColor; vFade = fade; vW = w.xyz; mat3 k = mat3( m ); vN = k * ( normal / vec3( dot( k[ 0 ], k[ 0 ] ), dot( k[ 1 ], k[ 1 ] ), dot( k[ 2 ], k[ 2 ] ) ) ); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN, vW, vO, vC; varying float vFade; ${GLSL}
        void main() {
          vec3 N = normalize( vN ), V = normalize( cameraPosition - vW ); if ( dot( N, V ) < 0.0 ) N = -N;
          vec3 R = reflect( -V, N ), c; float a, rim = pow( 1.0 - max( 0.0, dot( N, V ) ), 2.5 ), shine = max( 0.0, dot( R, uSun ) );
          ${STUFF[stuff]}
          ${keeps ? 'gl_FragColor = vec4( c, 1.0 );' : 'a = min( a, 1.0 ) * vFade; gl_FragColor = vec4( c * a, a );'}
        }`,
    }), cap);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    mesh.renderOrder = keeps ? 1 : 4; mesh.count = 0; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
    all[name] = { mesh, cap, fade, n: 0 };
  }
  const flat = createSprites(scene);
  // Fire and lightning light up what is around them. The strongest one of the frame gets the lamp.
  const lamp = new THREE.PointLight(0xffffff, 0, 9, 1.5); scene.add(lamp);
  let best = 0, bright = 0;
  return {
    begin() { for (const k in all) all[k].n = 0; flat.begin(); best = 0; },
    /** Where the camera is. */
    eye: new THREE.Vector3(),
    /** One solid piece. `size` is a number or [x, y, z]; `turn` is [x, y, z] in radians. `fade` is how clear it is, or for rubble how cold. */
    draw(name, x, y, z, size, color, turn = null, fade = 1) {
      const s = all[name]; if (s.n >= s.cap) return;
      if (typeof size === 'number') S.setScalar(size); else S.set(size[0], size[1], size[2]);
      if (turn) Q.setFromEuler(E.set(turn[0], turn[1], turn[2], 'YXZ')); else Q.identity();
      s.mesh.setMatrixAt(s.n, M.compose(P.set(x, y + surface(x, z), z), Q, S)); s.mesh.setColorAt(s.n, C.set(color).convertLinearToSRGB()); s.fade.array[s.n] = fade; s.n += 1;
    },
    sprite: flat.sprite, streak: flat.streak, // these lift by themselves (sprites.js)
    /** Light of a colour at a strength. */
    glow(x, y, z, size, color, strength = 1) { flat.sprite('glow', x, y, z, size, size, color, { fade: strength }); },
    /** Lights the ground and whoever is near. */
    shine(x, y, z, color, power) { if (power <= best) return; best = power; lamp.position.set(x, y + surface(x, z), z); lamp.color.set(color); },
    end(camera, dt = 0.016) {
      for (const k in all) { const s = all[k]; s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (!s.n) continue; s.mesh.instanceMatrix.needsUpdate = s.mesh.instanceColor.needsUpdate = s.fade.needsUpdate = true; }
      flat.end(camera);
      bright = best > bright ? best : bright + (best - bright) * (1 - Math.exp(-14 * dt)); lamp.intensity = bright * lampPower();
    },
  };
}
