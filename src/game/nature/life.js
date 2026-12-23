// Small life for the background: birds high up and butterflies over the flowers. Drawing only, one draw call each.

import * as THREE from 'three';
import { seeded, shared } from '../scenery/kit.js';

/** Two wings and a body, flapping about the middle. `corners`: the front and back point of a wing at its tip. */
function flock(count, seed, uniforms, place, fragment, { size, body, wing }) {
  const tri = [[0, 0, -body, 0, 0, body, 1, 0, wing], [0, 0, -body, -1, 0, wing, 0, 0, body], [-0.08, 0, 0, 0.08, 0, 0, 0, 0, body * 1.7], [-0.08, 0, 0, 0, 0, -body * 1.9, 0.08, 0, 0]], geo = new THREE.InstancedBufferGeometry(), rand = seeded(seed), seeds = [];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3)); for (let i = 0; i < count; i++) seeds.push(rand(), rand(), rand(), rand());
  geo.setAttribute('iSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4)); geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({ uniforms: { uTime: shared.time, ...uniforms }, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute vec4 iSeed; uniform float uTime; varying vec4 vS; varying float vTip; ${place}
      void main() { vS = iSeed; vTip = abs( position.x ); vec3 at = path( uTime ), to = path( uTime + 0.15 ) - at; float yaw = atan( to.x, to.z ), flap = beat( uTime ); vec3 p = position * ${size.toFixed(3)} * ( 0.8 + 0.4 * iSeed.w ); p = vec3( p.x * cos( flap ), abs( p.x ) * sin( flap ), p.z );
        p = vec3( p.x * cos( yaw ) + p.z * sin( yaw ), p.y, - p.x * sin( yaw ) + p.z * cos( yaw ) ); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( at + p, 1.0 ); }`, fragmentShader: `varying vec4 vS; varying float vTip; ${fragment}` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; return mesh;
}

/** Birds that circle over a place. `color` is best a little darker than the sky. */
export const createBirds = ({ count = 14, at = [0, 34, -60], reach = 38, color = '#33485c', seed = 6 } = {}) => flock(count, seed, { color: { value: new THREE.Color(color).convertLinearToSRGB() } },
  `vec3 path( float t ) { float a = t * ( 0.13 + 0.03 * iSeed.y ) + iSeed.x * 1.6, r = ${reach.toFixed(1)} * ( 0.75 + 0.4 * iSeed.z ); return vec3( ${at.map((x) => x.toFixed(1)).join(', ')} ) + vec3( sin( a ) * r, 7.0 * ( iSeed.w - 0.5 ) + 3.0 * sin( a * 2.0 + iSeed.y * 6.0 ), cos( a ) * r * 0.6 ); }
   float beat( float t ) { float glide = smoothstep( 0.2, 0.7, sin( t * 0.5 + iSeed.x * 9.0 ) ); return mix( 0.55 * sin( t * 7.0 + iSeed.x * 30.0 ), 0.16, glide ); }`,
  'uniform vec3 color; void main() { gl_FragColor = vec4( color * ( 1.0 + 0.25 * vTip ), 1.0 ); }', { size: 1.15, body: 0.22, wing: -0.26 });

/** Butterflies between flowers, within `reach` metres. */
export const createButterflies = ({ count = 16, at = [0, 0, 0], reach = 9, seed = 8, light = 1 } = {}) => flock(count, seed, { light: { value: light } },
  `vec3 path( float t ) { float a = t * 0.31 + iSeed.x * 40.0; return vec3( ${at.map((x) => x.toFixed(1)).join(', ')} ) + vec3( ( iSeed.x * 2.0 - 1.0 ) * ${reach.toFixed(1)} + 1.7 * sin( a * 1.3 ) + 0.5 * sin( a * 4.1 ), 0.75 + 0.6 * iSeed.w + 0.25 * sin( a * 5.0 ) + 0.1 * sin( a * 13.0 ), ( iSeed.y * 2.0 - 1.0 ) * ${reach.toFixed(1)} + 1.7 * cos( a ) + 0.5 * cos( a * 3.7 ) ); }
   float beat( float t ) { return 0.35 + 0.95 * sin( t * 15.0 + iSeed.x * 30.0 ); }`,
  'uniform float light; void main() { vec3 c = vS.z < 0.3 ? vec3( 1.0, 0.72, 0.24 ) : vS.z < 0.6 ? vec3( 0.5, 0.72, 1.0 ) : vS.z < 0.8 ? vec3( 1.0, 0.95, 0.82 ) : vec3( 1.0, 0.52, 0.44 ); gl_FragColor = vec4( mix( c, vec3( 0.2, 0.16, 0.2 ), smoothstep( 0.72, 0.78, vTip ) ) * light, 1.0 ); }', { size: 0.13, body: 0.5, wing: 0.25 });
