// Flames, smoke, sparks, lightning, drops and bubbles: flat pieces that face the camera, each worked
// out per pixel. All of them are one draw call, drawn from back to front.

import { surface, LAND, landUniforms } from '../heights.js';
import * as THREE from 'three';
import { BLEND, GLSL, light } from './air.js';

/** Kinds the shader knows. The first group stands up, the second is stretched between two points. */
export const KINDS = { flame: 0, smoke: 1, blast: 2, drop: 3, bubble: 4, ember: 5, flash: 6, glow: 7, wisp: 8, spark: 20, bolt: 21, jet: 22 };
const CAP = 900, LINES = 20;

export function createSprites(scene) {
  const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const lane = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const at = lane(3), to = lane(3), tint = lane(3), form = lane(4), more = lane(4);
  geo.setAttribute('aAt', at); geo.setAttribute('aTo', to); geo.setAttribute('aTint', tint); geo.setAttribute('aForm', form); geo.setAttribute('aMore', more);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    ...BLEND, uniforms: { ...light, ...landUniforms },
    vertexShader: `${LAND}
      attribute vec3 aAt, aTo, aTint; attribute vec4 aForm, aMore; // width, height, turn, kind; strength, age, seed, pull towards the camera
      varying vec2 vP; varying vec3 vC; varying vec4 vM; varying vec3 vK;
      void main() {
        vC = aTint; vM = aMore; vP = position.xy; float ground = aAt.y; vec3 p;
        if ( aForm.w > 19.5 ) {
          vec3 a = ( viewMatrix * vec4( aAt, 1.0 ) ).xyz, b = ( viewMatrix * vec4( aTo, 1.0 ) ).xyz; a.z = min( a.z, -0.12 ); b.z = min( b.z, -0.12 );
          vec2 d = b.xy / -b.z - a.xy / -a.z; float l = length( d ); d = l > 1e-5 ? d / l : vec2( 0.0, 1.0 );
          float k = position.y * 0.5 + 0.5; p = mix( a, b, k );
          p.xy += ( vec2( d.y, -d.x ) * position.x + d * position.y ) * aForm.x;
          vK = vec3( aForm.w, length( b - a ) / max( aForm.x, 1e-4 ), 1.0 );
        } else {
          p = ( viewMatrix * vec4( aAt, 1.0 ) ).xyz; float s = sin( aForm.z ), c = cos( aForm.z );
          if ( aForm.w < 0.5 ) { vec2 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xy + vec2( s, 0.001 ) ); p.xy += vec2( up.y, -up.x ) * position.x * aForm.x + up * ( position.y + 0.92 ) * aForm.y; }
          else p.xy += mat2( c, s, -s, c ) * ( position.xy * aForm.xy );
          vK = vec3( aForm.w, 0.0, 1.0 );
          float y = aAt.y + ( transpose( viewMatrix ) * vec4( p - ( viewMatrix * vec4( aAt, 1.0 ) ).xyz, 0.0 ) ).y;
          vK.z = aForm.w > 0.5 && aForm.w < 2.5 || aForm.w > 6.5 ? ( y - landAt( aAt.xz ) ) / max( 0.12, aForm.y * 0.5 ) : 1.0; // clouds thin out where they meet the ground
        }
        p += normalize( -p ) * aMore.w; gl_Position = projectionMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: `
      varying vec2 vP; varying vec3 vC; varying vec4 vM; varying vec3 vK; ${GLSL}
      vec4 cloudy( vec2 q ) { return texture2D( uNoise, q ); }
      void main() {
        float kind = floor( vK.x + 0.5 ), r = length( vP ), age = vM.y, seed = vM.z; vec3 c = vC; float a = 0.0, solid = 1.0; // solid: 1 covers what is behind, 0 only adds light
        vec2 q = vP * 0.16 + vec2( fract( seed * 0.617 ), fract( seed * 0.383 ) );
        vec4 n1 = cloudy( kind < 0.5 ? vec2( vP.x * 0.13 + seed * 0.37, vP.y * 0.12 - uTime * 0.62 + seed * 0.71 ) : q + vec2( 0.0, -age * 0.07 ) ), n2 = cloudy( kind < 0.5 ? vec2( vP.x * 0.3 - seed * 0.21, vP.y * 0.22 - uTime * 1.05 ) : q * 2.3 + vec2( age * 0.05, seed ) );
        if ( kind < 0.5 ) { // flame
          float y = vP.y * 0.5 + 0.5, x = vP.x + ( n1.r - 0.5 ) * 1.5 * y + ( n2.g - 0.5 ) * 0.5 * y;
          float wide = 0.62 * pow( 1.0 - y, 0.62 ) * smoothstep( -0.05, 0.22, y ) + 0.02, body = 1.0 - abs( x ) / wide;
          float d = body - ( n2.r * 0.95 + n1.g * 0.55 ) * ( 0.12 + y * 1.2 ) + 0.16; a = smoothstep( 0.0, 0.13, d );
          float t = clamp( 0.3 + d * 0.72 - y * 0.3 + 0.12 * smoothstep( 0.0, 0.3, y ), 0.0, 1.0 ); c = hot( t ); solid = 0.3 + 0.6 * smoothstep( 0.1, 0.55, d ); a *= smoothstep( 0.0, 0.3, y );
        } else if ( kind < 1.5 || kind > 7.5 && kind < 8.5 ) { // smoke and steam, and thinner wisps
          float n = n1.r * 0.62 + n2.g * 0.38, thin = kind > 7.5 ? 0.62 : 0.0, d = 1.0 - r * r - ( 1.0 - n ) * ( 0.95 + age * 0.75 + thin );
          a = smoothstep( 0.0, 0.3 + thin * 0.3, d );
          vec2 toSun = uSunV.xy * 0.045; float m = cloudy( q + vec2( 0.0, -age * 0.07 ) + toSun ).r * 0.62 + cloudy( ( q + toSun ) * 2.3 + vec2( age * 0.05, seed ) ).g * 0.38;
          vec3 round_ = vec3( vP, sqrt( max( 0.0, 1.0 - r * r ) ) );
          float lit = clamp( 0.42 + ( n - m ) * 3.4 + 0.42 * dot( round_, uSunV ), 0.0, 1.0 );
          c = vC * mix( uDim, uSunC, lit ); a *= clamp( vK.z, 0.0, 1.0 );
        } else if ( kind < 2.5 ) { // a ball of fire that cools into smoke
          float n = n1.r * 0.6 + n2.g * 0.4, d = 1.0 - r * r - ( 1.0 - n ) * ( 0.8 + age * 0.95 ); a = smoothstep( 0.0, 0.16, d );
          float t = clamp( ( 1.12 - age * 2.0 ) * ( 0.36 + 0.95 * n ) + d * 0.3 - 0.12, 0.0, 1.0 ), lit = clamp( 0.45 + 0.5 * dot( vec3( vP, 0.4 ), uSunV ), 0.0, 1.0 );
          c = max( hot( t ), vec3( 0.23, 0.2, 0.19 ) * mix( uDim, uSunC, lit ) * 1.3 ); solid = 1.0 - 0.45 * t; a *= clamp( vK.z, 0.0, 1.0 );
        } else if ( kind < 3.5 ) { // a drop: dark above, bright below, a small hard highlight
          float y = vP.y * 0.5 + 0.5, wide = 0.86 * sqrt( max( 0.0, 1.0 - pow( abs( y * 1.75 - 0.72 ) / 0.98, 2.0 ) ) ) * mix( 1.0, 0.5, smoothstep( 0.45, 1.0, y ) ), e = 1.0 - abs( vP.x ) / max( wide, 0.001 );
          float w = fwidth( e ) + 0.02; a = smoothstep( 0.0, w * 1.5, e );
          float edge = 1.0 - clamp( e, 0.0, 1.0 ); c = mix( vC * mix( 0.55, 1.35, 1.0 - y ), uLow, 0.35 * edge * edge ) * mix( uDim + 0.25, uSunC, 0.7 );
          float dotty = smoothstep( 0.26, 0.12, length( vP - vec2( -0.26, -0.02 ) ) ); c = mix( c, uSunC, dotty ); solid = 0.62 + 0.3 * edge + 0.3 * dotty;
        } else if ( kind < 4.5 ) { // a bubble: almost only its rim, and the sky in it
          float w = fwidth( r ) * 1.5; a = 1.0 - smoothstep( 1.0 - w, 1.0, r ); float rim = pow( r, 5.0 );
          float glint = smoothstep( 0.2, 0.1, length( ( vP - vec2( -0.4, 0.45 ) ) * vec2( 1.0, 1.5 ) ) ) + 0.5 * smoothstep( 0.13, 0.06, length( vP - vec2( 0.42, -0.44 ) ) );
          c = mix( vC * ( uDim * 0.4 + 0.6 ), uSunC, max( glint, rim * 0.35 ) ); a *= clamp( 0.24 + rim * 0.72 + glint, 0.0, 1.0 );
        } else if ( kind < 5.5 ) { // a glowing speck: a hard white-hot point in a small halo
          float core = smoothstep( 0.3, 0.2, r ), halo = pow( max( 0.0, 1.0 - r ), 2.6 ); c = mix( vC, vec3( 1.0 ), core * 0.72 ); a = max( core, halo * 0.62 ); solid = core;
        } else if ( kind < 6.5 ) { // a flash: long thin rays round a white middle
          float w = atan( vP.y, vP.x ), ray = pow( abs( sin( w * 2.0 ) ), 26.0 ) + 0.55 * pow( abs( cos( w * 3.0 + seed ) ), 40.0 ) + 0.35 * cloudy( vec2( w * 0.7 + seed, 0.3 ) ).r;
          float core = pow( max( 0.0, 1.0 - r * 1.9 ), 1.6 ) * 2.2, line = ray * pow( max( 0.0, 1.0 - r ), 2.0 ); a = clamp( core + line * 1.3, 0.0, 1.0 ); c = mix( vC, vec3( 1.0 ), clamp( core + line * 0.4, 0.0, 1.0 ) ); solid = 0.75 * a;
        } else if ( kind < 7.5 ) { float d = max( 0.0, 1.0 - r ); a = d * d * clamp( vK.z, 0.0, 1.0 ); solid = 0.0; // soft light
        } else { // stretched: y is metres along in widths, from the back (0) to the head
          float len = vK.y + 2.0, y = ( vP.y * 0.5 + 0.5 ) * len, x = abs( vP.x ), cap = min( 1.0, min( y, len - y ) ), k = y / len;
          if ( kind < 20.5 ) { float body = smoothstep( 0.5 * k + 0.04, 0.12 * k, x ), halo = pow( max( 0.0, 1.0 - x ), 3.0 ) * 0.4; a = ( body + halo * k ) * k * k * cap; c = mix( vC, vec3( 1.0 ), body * k * 0.75 ); solid = body * 0.8; }
          else if ( kind < 21.5 ) { float core = smoothstep( 0.17, 0.09, x ), halo = pow( max( 0.0, 1.0 - x ), 3.2 ); a = clamp( core + halo * 0.6, 0.0, 1.0 ) * smoothstep( 0.0, 1.0, cap ); c = mix( vC, vec3( 1.0 ), core ); solid = max( core, halo * 0.3 ); }
          else { float body = smoothstep( 0.62 * sqrt( k ) + 0.04, 0.5 * sqrt( k ), x ); a = body * cap; float shine = smoothstep( 0.2, 0.05, abs( vP.x + 0.2 ) ) * k; c = mix( vC * mix( uDim + 0.3, uSunC, 0.7 ), uSunC, shine ); solid = 0.6 + 0.4 * shine; }
        }
        a *= vM.x; if ( a < 0.004 ) discard;
        gl_FragColor = vec4( c * a, a * clamp( solid, 0.0, 1.0 ) );
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4.5; mesh.visible = false; scene.add(mesh);

  const all = Array.from({ length: CAP }, () => ({ far: 0, v: new Float32Array(17) })), order = all.slice(), C = new THREE.Color();
  let n = 0;
  const put = (kind, x, y, z, tx, ty, tz, w, h, turn, color, fade, age, seed, pull) => {
    if (n >= CAP) return;
    const v = all[n++].v; C.set(color).convertLinearToSRGB();
    v[0] = x; v[1] = y + surface(x, z); v[2] = z; v[3] = tx; v[4] = ty; if (KINDS[kind] >= LINES) v[4] += surface(tx, tz); v[5] = tz; v[6] = C.r; v[7] = C.g; v[8] = C.b; v[9] = w; v[10] = h; v[11] = turn; v[12] = KINDS[kind]; v[13] = fade; v[14] = age; v[15] = seed; v[16] = pull;
  };
  return {
    begin() { n = 0; },
    /** One piece facing the camera, `w` and `h` metres from its middle to its edge. A flame stands on its point. */
    sprite(kind, x, y, z, w, h, color, { fade = 1, age = 0, seed = 0, turn = 0, pull = 0 } = {}) { put(kind, x, y, z, 0, 0, 0, w, h, turn, color, fade, age, seed, pull); },
    /** One piece stretched from `a` to its head `b`. */
    streak(kind, a, b, width, color, fade = 1) { put(kind, a[0], a[1], a[2], b[0], b[1], b[2], width, width, 0, color, fade, 0, 0, 0); },
    end(camera) {
      mesh.visible = n > 0; geo.instanceCount = n; if (!n) return;
      const e = camera.matrixWorldInverse.elements;
      for (let i = 0; i < n; i++) { const { v } = all[i], s = v[12] >= LINES ? 0.5 : 0, x = v[0] + (v[3] - v[0]) * s, y = v[1] + (v[4] - v[1]) * s, z = v[2] + (v[5] - v[2]) * s; all[i].far = e[2] * x + e[6] * y + e[10] * z; order[i] = all[i]; }
      for (let i = n; i < CAP; i++) order[i] = all[i], all[i].far = Infinity;
      order.sort((p, q) => p.far - q.far); // the camera looks down -z, so the furthest has the lowest
      for (let i = 0; i < n; i++) { const { v } = order[i]; for (let k = 0; k < 3; k++) { at.array[i * 3 + k] = v[k]; to.array[i * 3 + k] = v[3 + k]; tint.array[i * 3 + k] = v[6 + k]; } for (let k = 0; k < 4; k++) { form.array[i * 4 + k] = v[9 + k]; more.array[i * 4 + k] = v[13 + k]; } }
      for (const a of [at, to, tint, form, more]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
  };
}
