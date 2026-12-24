// How high the land is, for everything that is drawn. In the rules a creature's height counts from the ground
// under it (core/trip/relief.js), and so do all effects. The drawing lifts them by the height of the land:
// bodies and scenery with `high`, what lies on the ground in its shader with `landAt`. Where the world is flat
// (home, the test modes) both are 0.

import * as THREE from 'three';

const N = 176, STEP = 1.5, MOVE = 24; // points each way, metres between them, and how far the player goes before the net moves
const data = new Float32Array(N * N), tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.FloatType); tex.needsUpdate = true;
/** For any shader that uses LAND. */
export const landUniforms = { uLand: { value: tex }, uLandAt: { value: new THREE.Vector4(0, 0, 1 / STEP, 0) } };
export const LAND = /* glsl */`
  uniform highp sampler2D uLand; uniform vec4 uLandAt;
  /** The height of the ground at x, z, or of the water over it. */
  float landAt( vec2 p ) {
    if ( uLandAt.w < 0.5 ) return 0.0;
    vec2 q = clamp( ( p - uLandAt.xy ) * uLandAt.z, vec2( 0.0 ), vec2( ${(N - 1).toFixed(1)} - 0.01 ) ), f = fract( q ); ivec2 i = ivec2( q );
    float a = texelFetch( uLand, i, 0 ).r, b = texelFetch( uLand, i + ivec2( 1, 0 ), 0 ).r, c = texelFetch( uLand, i + ivec2( 0, 1 ), 0 ).r, d = texelFetch( uLand, i + ivec2( 1, 1 ), 0 ).r;
    return max( 0.0, mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y ) );
  }
  /** Brings a point in view a little closer without moving it on the screen, so what lies on the ground wins from the ground. */
  vec4 laid( vec4 v, float by ) { float d = length( v.xyz ); return vec4( v.xyz * ( 1.0 - min( 0.45, ( by + 0.035 * d ) / max( d, 0.01 ) ) ), v.w ); }`;

let world = null, x0 = NaN, z0 = NaN;
/** The height of the ground. */
export const high = (x, z) => (world ? world.heightAt(x, z) : 0);
/** The height of the ground, or of the water where there is some. Effects use this. */
export const surface = (x, z) => (world ? Math.max(0, world.heightAt(x, z)) : 0);
/** Where somebody stands: on the ground, and in deep water no lower than `draft` under the surface. */
export const afloat = (x, z, draft = 0.3) => (world ? Math.max(-draft, world.heightAt(x, z)) : 0);

/** Keeps the net the shaders read around the player. `next` is the world of a trip, or null where it is flat. */
export function followLand(next, x, z) {
  if (next !== world) { world = next; x0 = NaN; }
  landUniforms.uLandAt.value.w = world ? 1 : 0; if (!world) return;
  const a = (Math.round(x / MOVE) * MOVE) - ((N - 1) * STEP) / 2, b = (Math.round(z / MOVE) * MOVE) - ((N - 1) * STEP) / 2; if (a === x0 && b === z0) return;
  x0 = a; z0 = b; landUniforms.uLandAt.value.set(a, b, 1 / STEP, 1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) data[j * N + i] = world.heightAt(a + i * STEP, b + j * STEP);
  tex.needsUpdate = true;
}

/** Lifts what was built on flat ground: each corner of a mesh by the land under it, each copy by the land at its foot. `flat` ones get the light of the slope as well. Can be called again for another world. */
export function drape(object, at, { flat = false } = {}) {
  object.traverse((o) => {
    if (o.isInstancedMesh) {
      const m = o.instanceMatrix.array, was = o.userData.flat ||= Float32Array.from({ length: o.count }, (_, i) => m[i * 16 + 13]);
      for (let i = 0; i < o.count; i++) m[i * 16 + 13] = was[i] + at(m[i * 16 + 12], m[i * 16 + 14]); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); return;
    }
    const g = o.geometry; if (!g) return;
    if (g.attributes.iAt) { const a = g.attributes.iAt, was = g.userData.flat ||= Float32Array.from({ length: a.count }, (_, i) => a.getY(i)); for (let i = 0; i < a.count; i++) a.setY(i, was[i] + at(a.getX(i), a.getZ(i))); a.needsUpdate = true; return; }
    drapeGeometry(g, at, flat);
  });
  return object;
}
export function drapeGeometry(g, at, flat = false) {
  const p = g.attributes.position.array, n = g.attributes.normal?.array, was = g.userData.flat ||= Float32Array.from({ length: p.length / 3 }, (_, i) => p[i * 3 + 1]);
  for (let i = 0; i < was.length; i++) p[i * 3 + 1] = was[i] + at(p[i * 3], p[i * 3 + 2]);
  if (flat && n) facets(p, n); g.attributes.position.needsUpdate = true; if (n) g.attributes.normal.needsUpdate = true; g.computeBoundingSphere(); return g;
}
/** The light of each triangle by itself. Those that face down are turned over. */
export function facets(p, n) {
  for (let i = 0; i < p.length; i += 9) {
    if ((p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) < (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2])) for (let k = 3; k < 6; k++) { const q = p[i + k]; p[i + k] = p[i + k + 3]; p[i + k + 3] = q; }
    const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = (Math.hypot(x, y, z) || 1) * (y < 0 ? -1 : 1); x /= l; y /= l; z /= l; if (!(y > 0.05)) { x = 0; y = 1; z = 0; }
    for (let k = 0; k < 9; k += 3) { n[i + k] = x; n[i + k + 1] = y; n[i + k + 2] = z; }
  }
}
