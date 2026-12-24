// Bands through a row of points: lightning, trails, streams of water, vines. They turn towards the
// camera, are joined without gaps, and are one draw call together.

import * as THREE from 'three';
import { BLEND, GLSL, light } from '../effects/air.js';
import { CAPS } from './kinds.js';
import { MORE, detail } from './volume.js';

const CAP = CAPS.points;
export function createRibbons(scene) {
  const geo = new THREE.BufferGeometry(), lane = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(CAP * 2 * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const pos = lane('position', 3), side = lane('side', 3), tint = lane('tint', 3), more = lane('more', 4), form = lane('form', 3), index = new THREE.BufferAttribute(new Uint16Array(CAP * 6), 1); index.setUsage(THREE.DynamicDrawUsage); geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    ...BLEND, side: THREE.DoubleSide, uniforms: { ...light, ...detail() },
    vertexShader: 'attribute vec3 side, tint, form; attribute vec4 more; varying vec3 vC, vS, vW, vF; varying vec4 vM; void main() { vC = tint; vS = side; vM = more; vF = form; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }',
    // vM: across (-1 to 1), metres along, strength, seed. vF: kind, how far along (0 to 1), half the width.
    fragmentShader: `varying vec3 vC, vS, vW, vF; varying vec4 vM; ${GLSL} ${MORE}
      void main() {
        float kind = floor( vF.x + 0.5 ), v = vM.x, x = abs( v ), u = vM.y, seed = vM.w, k = vF.y, a = 0.0, solid = 1.0, end = pow( clamp( ( k - 0.86 ) / 0.14, 0.0, 1.0 ), 2.0 ); vec3 c = vC, V = normalize( cameraPosition - vW ), N = normalize( normalize( vS ) * v + V * sqrt( max( 0.0, 1.0 - v * v ) ) );
        float lit = clamp( 0.5 + 0.5 * dot( N, uSun ), 0.0, 1.0 ), shine = max( 0.0, dot( reflect( -V, N ), uSun ) );
        if ( kind < 0.5 ) { float core = smoothstep( 0.24, 0.1, x ), halo = pow( max( 0.0, 1.0 - x ), 2.6 ); a = ( core + halo * 0.55 ) * smoothstep( 0.0, 0.5, k ); c = mix( vC, vec3( 1.0 ), core * 0.8 * k ); solid = core * 0.6; }
        else if ( kind < 1.5 ) { float z = vM.z, core = smoothstep( 0.05 + 0.24 * z, 0.18 * z, x ) * smoothstep( 0.0, 0.2, z ), halo = pow( max( 0.0, 1.0 - x ), 2.6 ) * z; a = core + halo * 0.7; c = mix( vC, vec3( 1.0 ), core * smoothstep( 0.05, 0.6, z ) ); solid = max( core, halo * 0.3 ); } // a stroke gets thinner as it dies, not grey
        else if ( kind < 2.5 ) { // a trail of fire, hottest at the head
          float n = texture2D( uNoise, vec2( u * 0.35 + uTime * 1.1 + seed, v * 0.14 ) ).r * 0.6 + texture2D( uNoise, vec2( u * 0.8 + uTime * 1.9, v * 0.3 + seed ) ).g * 0.5, f = ( 1.0 - x ) * ( 0.45 + 0.75 * k ) - ( 1.0 - k ) * 0.42 - ( n - 0.42 ) * ( 1.3 - 0.8 * k ) - end * ( 0.35 + x );
          a = smoothstep( 0.0, 0.14, f ); c = heat( 0.1 + f * 1.1 + 0.25 * k, vC ); solid = 0.35 + 0.5 * smoothstep( 0.3, 0.8, f ); }
        else if ( kind < 3.5 ) { float n = texture2D( uNoise, vec2( u * 0.2 + seed, v * 0.12 + uTime * 0.03 ) ).r * 0.6 + texture2D( uNoise, vec2( u * 0.5, v * 0.25 + seed ) ).g * 0.4; a = smoothstep( 0.0, 0.35, 1.0 - v * v - ( 1.0 - n ) * ( 1.5 - 0.7 * k ) ); c = vC * mix( uDim, uSunC, clamp( lit * 0.8 + ( n - 0.5 ) * 0.7, 0.0, 1.0 ) ); }
        else if ( kind < 4.5 ) { // a stream of water
          float n = texture2D( uNoise, vec2( u * 0.22 - uTime * 0.9 + seed, v * 0.11 ) ).r, m = texture2D( uNoise, vec2( u * 0.6 - uTime * 1.5, v * 0.3 + seed ) ).g, e = 1.0 - x - ( n - 0.35 ) * 0.5 - end * ( 0.3 + x ); a = smoothstep( 0.0, fwidth( e ) * 1.5 + 0.02, e );
          vec3 W = normalize( N + vec3( n - 0.5, m - 0.5, n - m ) * 1.3 ), Q = reflect( -V, W ); float rim = pow( 1.0 - max( 0.0, dot( W, V ) ), 2.5 ), foam = smoothstep( 0.62, 0.8, m + n * 0.35 - e * 0.5 );
          c = vC * mix( uDim * 0.5 + 0.3, uSunC, 0.45 + 0.5 * m ); c = mix( c, sky( Q ), 0.22 + 0.5 * rim ); c += uSunC * smoothstep( 0.9, 0.98, max( 0.0, dot( Q, uSun ) ) ); c = mix( c, uSunC, foam * 0.75 ); solid = 0.62 + 0.3 * foam + 0.2 * rim; }
        else if ( kind < 5.5 ) { float ring = texture2D( uNoise, vec2( u * 0.5 + seed, v * 0.1 ) ).g; a = smoothstep( 1.0, 1.0 - fwidth( x ) * 1.5, x ); c = vC * ( 0.65 + 0.6 * ring ) * mix( uDim * 0.75, uSunC, smoothstep( 0.25, 0.95, lit ) ); } // a vine or a root
        else if ( kind < 6.5 ) { // air made visible: fine lines side by side
          float n = texture2D( uNoise, vec2( u * 0.04 + seed, v * 0.55 + seed ) ).g, m = texture2D( uNoise, vec2( u * 0.02, v * 1.3 + seed * 1.3 ) ).r; a = smoothstep( 0.5, 0.8, n * 0.55 + m * 0.6 ) * smoothstep( 1.0, 0.5, x ) * sin( min( k * 1.15, 1.0 ) * 3.1416 ) * 0.85; c = vC * mix( uDim + 0.35, uSunC, 0.7 ); solid = 0.7; }
        else { a = smoothstep( 1.0, 1.0 - fwidth( x ) * 1.5, x ); float rim = pow( x, 3.0 ); c = mix( vC * vec3( 0.75, 0.6, 0.5 ), vC * 1.25, clamp( rim + 0.3 * lit, 0.0, 1.0 ) ) * mix( uDim + 0.15, uSunC, 0.6 ); c += uSunC * smoothstep( 0.92, 0.97, shine ); solid = 0.92; }
        a = clamp( a, 0.0, 1.0 ) * ( kind > 0.5 && kind < 1.5 ? 1.0 : vM.z ); if ( a < 0.004 ) discard; gl_FragColor = vec4( c * a, a * clamp( solid, 0.0, 1.0 ) );
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4.5; mesh.visible = false; scene.add(mesh);
  let n = 0, m = 0, bands = 0;
  return {
    mesh, begin() { n = m = bands = 0; }, get count() { return n; },
    /** `at` holds `count` points in the world. Half as wide as `w0` at the start and `w1` at the end; with `belly` it is widest in the middle. */
    put(kind, at, count, w0, w1, rgb, fade, seed, belly, eye) {
      if (count < 2 || n + count > CAP || bands >= CAPS.ribbons || fade <= 0.003) return; bands += 1; let long = 0;
      for (let i = 0; i < count; i++) {
        const a = Math.max(0, i - 1) * 3, b = Math.min(count - 1, i + 1) * 3, p = i * 3, k = i / (count - 1), tx = at[b] - at[a], ty = at[b + 1] - at[a + 1], tz = at[b + 2] - at[a + 2], ex = eye.x - at[p], ey = eye.y - at[p + 1], ez = eye.z - at[p + 2];
        let sx = ty * ez - tz * ey, sy = tz * ex - tx * ez, sz = tx * ey - ty * ex; const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; if (i) long += Math.hypot(at[p] - at[p - 3], at[p + 1] - at[p - 2], at[p + 2] - at[p - 1]);
        const w = (w0 + (w1 - w0) * k) * (belly ? Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 0.7 + 0.001 : 1);
        for (let s = 0; s < 2; s++) { const o = (n + i) * 2 + s, d = s ? 1 : -1; pos.setXYZ(o, at[p] + sx * w * d, at[p + 1] + sy * w * d, at[p + 2] + sz * w * d); side.setXYZ(o, sx, sy, sz); tint.setXYZ(o, rgb[0], rgb[1], rgb[2]); more.setXYZW(o, d, long, fade, seed); form.setXYZ(o, kind, k, w); }
        if (i) { const o = (n + i) * 2; index.array.set([o - 2, o - 1, o, o, o - 1, o + 1], m); m += 6; }
      }
      n += count;
    },
    end() { mesh.visible = m > 0; geo.setDrawRange(0, m); if (!m) return; for (const a of [pos, side, tint, more, form]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 2 * a.itemSize); a.needsUpdate = true; } index.clearUpdateRanges(); index.addUpdateRange(0, m); index.needsUpdate = true; },
  };
}
