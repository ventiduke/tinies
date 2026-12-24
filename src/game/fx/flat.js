// Everything that faces the camera: smoke, fire, sparks, drops, glints. One draw call, from back to front.
// Smoke and fire are not pictures: the shader looks through a small cloud of noise, so they have a lit
// side, a shaded side and hollows, and look right from everywhere.

import * as THREE from 'three';
import { BLEND, GLSL, light } from '../effects/air.js';
import { CAPS, FLAT, LINES } from './kinds.js';
import { MORE, detail } from './volume.js';

const CAP = CAPS.flat, SIZE = 19;
const VERTEX = `
  attribute vec3 aAt, aTo, aTint; attribute vec4 aForm, aMore; // width, height, turn, kind; strength, age, seed, pull towards the camera
  varying vec2 vP; varying vec3 vC, vK, vQ, vMid; varying vec4 vM; varying vec2 vS; varying float vT;
  void main() {
    vC = aTint; vM = aMore; vP = position.xy; vS = aForm.xy; vT = aForm.z; vec3 p, mid = ( viewMatrix * vec4( aAt, 1.0 ) ).xyz; vMid = mid;
    if ( aForm.w > 19.5 ) {
      vec3 a = mid, b = ( viewMatrix * vec4( aTo, 1.0 ) ).xyz; a.z = min( a.z, -0.12 ); b.z = min( b.z, -0.12 );
      vec2 d = b.xy / -b.z - a.xy / -a.z; float l = length( d ); d = l > 1e-5 ? d / l : vec2( 0.0, 1.0 );
      float k = position.y * 0.5 + 0.5; p = mix( a, b, k ); p.xy += ( vec2( d.y, -d.x ) * position.x + d * position.y ) * aForm.x; vK = vec3( aForm.w, length( b - a ) / max( aForm.x, 1e-4 ), 1.0 );
    } else {
      p = mid; vK = vec3( aForm.w, 0.0, 1.0 ); vec2 up = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xy; float tall = length( up );
      if ( aForm.w > 1.5 && aForm.w < 2.5 ) { up = tall > 0.01 ? up / tall : vec2( 0.0, 1.0 ); p += ( viewMatrix * vec4( 0.0, aForm.y * 0.5, 0.0, 0.0 ) ).xyz; vMid = p; p.xy += vec2( up.y, -up.x ) * position.x * aForm.x * 1.25 + up * position.y * ( aForm.y * 0.55 * tall + aForm.x * ( 1.0 - tall ) * 1.2 + 0.05 * aForm.x ); }
      else if ( aForm.w > 2.5 && aForm.w < 3.5 ) { up = normalize( up + vec2( sin( aForm.z ), 0.001 ) ); p.xy += vec2( up.y, -up.x ) * position.x * aForm.x + up * ( position.y + 0.92 ) * aForm.y; }
      else if ( aForm.w < 1.5 ) p.xy += position.xy * max( aForm.x, aForm.y ) * 1.04;
      else { float s = sin( aForm.z ), c = cos( aForm.z ); p.xy += mat2( c, s, -s, c ) * ( position.xy * aForm.xy ) * ( aForm.w > 8.5 && aForm.w < 9.5 ? 0.68 : 1.0 ); }
      vK.z = aForm.w < 1.5 || aForm.w > 5.5 && aForm.w < 6.5 || aForm.w > 10.5 && aForm.w < 11.5 ? ( aAt.y + ( transpose( viewMatrix ) * vec4( p - mid, 0.0 ) ).y ) / max( 0.1, aForm.y * 0.4 ) : 1.0; // clouds thin out where they meet the ground
    }
    vQ = p; p += normalize( -p ) * aMore.w; gl_Position = projectionMatrix * vec4( p, 1.0 );
  }`;
const FRAGMENT = `
  varying vec2 vP; varying vec3 vC, vK, vQ, vMid; varying vec4 vM; varying vec2 vS; varying float vT; ${GLSL} ${MORE}
  float body( vec3 q, float age, vec3 drift ) { float n = vol( q * 0.2 + drift ).r * 0.72 + vol( q * 0.46 + drift * 1.7 ).g * 0.28; return 1.0 - dot( q, q ) - ( 1.0 - n ) * ( 1.18 + age * 0.9 ); }
  void main() {
    float kind = floor( vK.x + 0.5 ), r = length( vP ), age = vM.y, seed = vM.z; vec3 c = vC; float a = 0.0, solid = 1.0; // solid: 1 covers what is behind, 0 only adds light
    if ( kind < 1.5 ) { // a ball of smoke, or of fire that cools into smoke
      mat3 W = transpose( mat3( viewMatrix ) ); vec3 flat_ = vec3( 1.0, vS.x / vS.y, 1.0 ) / vS.x, d = W * normalize( vQ ) * flat_, o = W * -vMid * flat_; float len = length( d ); d /= len; float b = dot( o, d ), h = b * b - dot( o, o ) + 1.0; if ( h <= 0.0 ) discard;
      h = sqrt( h ); float t0 = max( 0.0, -b - h ), t1 = -b + h; if ( t1 <= t0 ) discard;
      vec3 drift = vec3( seed * 0.37, seed * 0.71 - age * 0.09, seed * 0.13 ); bool fire = kind > 0.5; float n = uSteps, go = ( t1 - t0 ) / n, thin = fire ? 11.0 : -log( 1.0 - min( 0.985, vM.x * 0.97 ) ) * 2.5; vec3 sum = vec3( 0.0 ); float seen = 1.0, warm = vT;
      for ( float i = 0.0; i < 24.0; i ++ ) {
        if ( i >= n || seen < 0.03 ) break;
        vec3 q = o + d * ( t0 + ( i + dither() ) * go ); float f = body( q, age, drift ); if ( f <= 0.0 ) continue;
        float cover = 1.0 - exp( -smoothstep( 0.0, fire ? 0.16 : mix( 0.62, 0.14, vM.x ), f ) * go * thin );
        float shade = max( 0.0, body( q + uSun * 0.2, age, drift ) ) * 1.6 + max( 0.0, body( q + uSun * 0.46, age, drift ) ) * 1.5, lit = exp( -shade * 2.1 );
        vec3 col = vC * mix( uDim * 0.92, uSunC * 1.06, lit ) + vC * uTop * 0.13 * max( 0.0, q.y );
        if ( fire ) { // hot in the hollows, dark on the crust
          float t = 1.36 - age * 1.6 * ( 1.0 - warm ) - ( 1.0 - f ) * 0.62 + 1.75 * ( vol( q * 0.27 + drift * 1.3 + 0.3 ).r - 0.45 ); vec3 soot = mix( vec3( 0.2, 0.17, 0.16 ), vec3( 0.42, 0.38, 0.36 ), age ) * mix( uDim, uSunC, lit );
          col = mix( soot, heat( t, vC ), smoothstep( 0.02, 0.4, t ) );
        } else if ( warm > 0.0 ) col += heat( warm * ( 1.0 - lit * 0.4 ) * ( 0.35 + f ), vec3( 1.0, 0.5, 0.16 ) ) * warm; else if ( warm < 0.0 ) col = mix( col, heat( 0.3 + f * 1.3, vC ), -warm );
        sum += col * cover * seen; seen *= 1.0 - cover;
      }
      a = 1.0 - seen; if ( a < 0.004 ) discard; c = sum / a; a *= clamp( vK.z, 0.0, 1.0 ); solid = fire ? mix( 0.78, 1.0, smoothstep( 0.2, 0.55, age ) ) : 1.0;
    } else if ( kind < 2.5 ) { // a standing fire
      mat3 W = transpose( mat3( viewMatrix ) ); vec3 s = vec3( vS.x, vS.y * 0.5, vS.x ), d = ( W * normalize( vQ ) ) / s, o = ( W * -vMid ) / s; float A = dot( d, d ), B = dot( o, d ), h = B * B - A * ( dot( o, o ) - 1.3 ); if ( h <= 0.0 ) discard;
      h = sqrt( h ); float t0 = max( 0.0, ( -B - h ) / A ), go = ( -B + h ) / A - t0, n = uSteps + 2.0; go /= n; float len = go * sqrt( A ), sum = 0.0, top = 0.0;
      for ( float i = 0.0; i < 26.0; i ++ ) {
        if ( i >= n ) break;
        vec3 q = o + d * ( t0 + ( i + dither() ) * go ); float y = q.y * 0.5 + 0.5; if ( y < 0.0 || y > 1.0 ) continue; float slim = vS.y / vS.x;
        vec3 u = vec3( q.x * 0.3, y * 0.16 * slim - uTime * ( 0.34 + 0.05 * slim ), q.z * 0.3 ) + seed * 0.37; vec2 n1 = vol( u ), n2 = vol( u * vec3( 2.1, 1.5, 2.1 ) + vec3( 0.0, -uTime * 0.2, 0.3 ) );
        float lean = y * y; vec2 xz = q.xz + ( vec2( n1.r, n1.g ) - 0.5 ) * vec2( 1.5, 1.5 ) * lean + ( vec2( n2.r, n2.g ) - 0.5 ) * 0.5 * y; float wide = 0.9 * pow( 1.0 - y, 0.5 ) * smoothstep( -0.2, 0.24, y ), f = wide - length( xz ) - ( ( 1.0 - n1.r ) * 0.75 + ( 1.0 - n2.g ) * 0.62 - 0.4 ) * ( 0.42 + y * 0.95 ); if ( f <= 0.0 ) continue;
        float dens = smoothstep( 0.0, 0.09, f ); sum += dens * len; top = max( top, f * 1.15 - y * 0.2 );
      }
      a = 1.0 - exp( -sum * 4.4 ); if ( a < 0.004 ) discard; float t = clamp( 0.2 + top * 1.05 + a * 0.16, 0.0, 0.93 ); c = heat( t, vC ); solid = 0.3 + 0.5 * smoothstep( 0.3, 0.8, t );
    } else if ( kind < 3.5 ) { // a single tongue of fire
      float y = vP.y * 0.5 + 0.5; vec4 n1 = texture2D( uNoise, vec2( vP.x * 0.13 + seed * 0.37, vP.y * 0.12 - uTime * 0.62 + seed * 0.71 ) ), n2 = texture2D( uNoise, vec2( vP.x * 0.3 - seed * 0.21, vP.y * 0.22 - uTime * 1.05 ) );
      float x = vP.x + ( n1.r - 0.5 ) * 1.5 * y + ( n2.g - 0.5 ) * 0.5 * y, wide = 0.62 * pow( 1.0 - y, 0.62 ) * smoothstep( -0.05, 0.22, y ) + 0.02, d = 1.0 - abs( x ) / wide - ( n2.r * 0.95 + n1.g * 0.55 ) * ( 0.12 + y * 1.2 ) + 0.16;
      a = smoothstep( 0.0, 0.13, d ) * smoothstep( 0.0, 0.3, y ); float t = clamp( 0.26 + d * 0.72 - y * 0.3 + 0.12 * smoothstep( 0.0, 0.3, y ), 0.0, 1.0 ); c = heat( t, vC ); solid = 0.3 + 0.55 * smoothstep( 0.1, 0.55, d );
    } else if ( kind < 4.5 ) { float core = smoothstep( 0.32, 0.2, r ), halo = pow( max( 0.0, 1.0 - r ), 2.6 ); c = mix( vC, vec3( 1.0 ), core * 0.85 ); a = max( core, halo * 0.62 ); solid = max( core, 0.35 ); } // a glowing speck
    else if ( kind < 5.5 ) { // a flash: thin rays of different lengths round a white middle
      float w = atan( vP.y, vP.x ), far = 0.4 + 0.6 * texture2D( uNoise, vec2( w * 0.6366 + seed * 0.31, seed * 0.17 ) ).g, ray = pow( abs( sin( w * 4.0 + seed ) ), 18.0 ) * 0.9 + pow( abs( sin( w * 7.0 - seed * 2.0 ) ), 30.0 ) * 0.6;
      float core = pow( max( 0.0, 1.0 - r * 2.9 ), 1.5 ) * 2.4, line = ray * pow( max( 0.0, 1.0 - r / far ), 1.6 ); a = clamp( core + line * 1.5, 0.0, 1.0 ); c = mix( vC, vec3( 1.0 ), clamp( core + line * 0.45, 0.0, 1.0 ) ); solid = 0.7 * a;
    } else if ( kind < 6.5 ) { float d = max( 0.0, 1.0 - r ); a = d * d * clamp( vK.z, 0.0, 1.0 ); solid = 0.6; } // soft light
    else if ( kind < 7.5 ) { // a drop: dark above, bright below, a small hard highlight
      float y = vP.y * 0.5 + 0.5, wide = 0.86 * sqrt( max( 0.0, 1.0 - pow( abs( y * 1.75 - 0.72 ) / 0.98, 2.0 ) ) ) * mix( 1.0, 0.5, smoothstep( 0.45, 1.0, y ) ), e = 1.0 - abs( vP.x ) / max( wide, 0.001 ); a = smoothstep( 0.0, ( fwidth( e ) + 0.02 ) * 1.5, e );
      float edge = 1.0 - clamp( e, 0.0, 1.0 ), dotty = smoothstep( 0.26, 0.12, length( vP - vec2( -0.26, -0.02 ) ) ); c = mix( vC * mix( 0.55, 1.35, 1.0 - y ), uLow, 0.35 * edge * edge ) * mix( uDim + 0.25, uSunC, 0.7 ); c = mix( c, uSunC, dotty ); solid = 0.62 + 0.3 * edge + 0.3 * dotty;
    } else if ( kind < 8.5 ) { // a bubble: almost only its rim, thin colours, and the sky in it
      float w = fwidth( r ) * 1.5, rim = pow( r, 5.0 ), glint = smoothstep( 0.2, 0.1, length( ( vP - vec2( -0.4, 0.45 ) ) * vec2( 1.0, 1.5 ) ) ) + 0.5 * smoothstep( 0.13, 0.06, length( vP - vec2( 0.42, -0.44 ) ) ); a = 1.0 - smoothstep( 1.0 - w, 1.0, r );
      vec3 film = 0.5 + 0.5 * cos( 6.283 * ( r * 1.4 + vP.y * 0.35 + seed + vec3( 0.0, 0.33, 0.67 ) ) ); c = mix( mix( vC, vC * 0.6 + film * 0.55, 0.4 ) * ( uDim * 0.4 + 0.6 ), uSunC, max( glint, rim * 0.35 ) ); a *= clamp( 0.2 + rim * 0.75 + glint, 0.0, 1.0 );
    } else if ( kind < 9.5 ) { // a snowflake: six arms with branches
      float w = atan( vP.y, vP.x ), s = abs( mod( w + 0.5236, 1.0472 ) - 0.5236 ); vec2 q = r * vec2( cos( s ), sin( s ) ); float px = fwidth( r ) * 1.1, line = smoothstep( 0.05 + px, 0.05, q.y ) * step( r, 0.96 );
      for ( float i = 0.0; i < 3.0; i ++ ) { float g = 0.34 + i * 0.22; vec2 e = q - vec2( g, 0.0 ); float l = dot( e, vec2( 0.5, 0.866 ) ); line = max( line, smoothstep( 0.04 + px, 0.04, abs( dot( e, vec2( -0.866, 0.5 ) ) ) ) * step( 0.0, l ) * step( l, 0.3 - i * 0.07 ) ); }
      a = max( line, 0.35 * pow( max( 0.0, 1.0 - r ), 2.0 ) ) * smoothstep( 1.0, 0.94, r ); c = mix( vC, uSunC, 0.5 * line ); solid = 0.8;
    } else if ( kind < 10.5 ) { // a glint: four long thin rays
      vec2 q = abs( vP ); float s = max( 0.0, 1.0 - r ), x = smoothstep( 0.045 * s + 0.006, 0.0, q.y ) * s * s + smoothstep( 0.045 * s + 0.006, 0.0, q.x ) * s * s, core = pow( max( 0.0, 1.0 - r * 3.4 ), 2.0 ); a = clamp( x * 1.4 + core * 1.6 + 0.16 * s * s * s, 0.0, 1.0 ); c = mix( vC, vec3( 1.0 ), clamp( x + core, 0.0, 1.0 ) ); solid = 0.4 * a;
    } else if ( kind < 11.5 ) { // a thin ring of light, brighter on one side
      float w = fwidth( r ), line = smoothstep( 0.93 - 0.05 - w, 0.93, r ) * smoothstep( 1.0, 0.94, r ), tail = smoothstep( 0.6, 0.95, r ) * step( r, 0.95 ); a = ( line * ( 0.6 + 0.4 * sin( atan( vP.y, vP.x ) + seed ) ) + tail * tail * 0.22 ) * clamp( vK.z * 2.0, 0.0, 1.0 ); c = mix( vC, vec3( 1.0 ), line * 0.6 ); solid = 0.5;
    } else if ( kind < 12.5 ) { // a fleck: a torn scrap of ash or paper that turns over
      float turn = cos( vT * 3.0 + seed ), e = 0.72 + 0.4 * ( texture2D( uNoise, vP * 0.11 + seed ).r - 0.5 ) - length( vec2( vP.x, vP.y / max( 0.12, abs( turn ) ) ) ); a = smoothstep( 0.0, fwidth( e ) * 1.5 + 0.01, e ); c = vC * mix( uDim, uSunC, 0.5 + 0.5 * turn );
    } else { // stretched: y is metres along in widths, from the back (0) to the head
      float len = vK.y + 2.0, y = ( vP.y * 0.5 + 0.5 ) * len, x = abs( vP.x ), cap = min( 1.0, min( y, len - y ) ), k = y / len;
      if ( kind < 20.5 ) { float line = smoothstep( 0.5 * k + 0.04, 0.12 * k, x ), halo = pow( max( 0.0, 1.0 - x ), 3.0 ) * 0.4; a = ( line + halo * k ) * k * k * cap; c = mix( vC, vec3( 1.0 ), line * k * 0.75 ); solid = line * 0.8; }
      else if ( kind < 21.5 ) { float line = smoothstep( 0.62 * sqrt( k ) + 0.04, 0.5 * sqrt( k ), x ), shine = smoothstep( 0.2, 0.05, abs( vP.x + 0.2 ) ) * k; a = line * cap; c = mix( vC * mix( uDim + 0.3, uSunC, 0.7 ), uSunC, shine ); solid = 0.6 + 0.4 * shine; }
      else if ( kind < 22.5 ) { // a beam: a white core in streaming light
        float n = texture2D( uNoise, vec2( vP.x * 0.12 + seed, y * 0.02 - uTime * 2.2 ) ).r, m = texture2D( uNoise, vec2( vP.x * 0.3 - seed, y * 0.05 - uTime * 3.6 ) ).g, core = smoothstep( 0.3 + 0.12 * n, 0.12, x ), halo = pow( max( 0.0, 1.0 - x ), 1.8 ) * ( 0.35 + 0.9 * n * m * 1.6 );
        a = clamp( core + halo, 0.0, 1.0 ) * smoothstep( 0.0, 1.0, cap ); c = mix( vC, vec3( 1.0 ), core * 0.9 + 0.35 * halo * m ); solid = core * 0.7; }
      else { float wide = 0.5 * smoothstep( 1.0, 0.72, k ) * smoothstep( 0.0, 0.3, k ) + 0.02, line = smoothstep( wide, wide - 0.06, x ); a = line; c = vC * mix( uDim + 0.2, uSunC, step( 0.0, vP.x ) * 0.8 + 0.2 ); c = mix( c, vec3( 1.0 ), smoothstep( 0.1, 0.03, x ) * 0.7 ); }
    }
    a = min( a, 1.0 ) * ( kind < 0.5 ? smoothstep( 0.0, 0.06, vM.x ) : vM.x ); if ( a < 0.004 ) discard;
    gl_FragColor = vec4( c * a, a * clamp( solid, 0.0, 1.0 ) );
  }`;

export function createFlat(scene) {
  const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const lane = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const lanes = [lane('aAt', 3), lane('aTo', 3), lane('aTint', 3), lane('aForm', 4), lane('aMore', 4)];
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...BLEND, uniforms: { ...light, ...detail() }, vertexShader: VERTEX, fragmentShader: FRAGMENT }));
  mesh.frustumCulled = false; mesh.renderOrder = 4.6; mesh.visible = false; scene.add(mesh);
  const data = new Float32Array(CAP * SIZE), far = new Float32Array(CAP), order = new Uint32Array(CAP); let n = 0;
  return {
    mesh, begin() { n = 0; }, get count() { return n; },
    /** `rgb` is a colour as seen on screen. */
    put(kind, x, y, z, tx, ty, tz, rgb, w, h, turn, fade, age, seed, pull) {
      if (n >= CAP || fade <= 0.003 || w <= 0) return; const i = n++ * SIZE;
      data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = tx; data[i + 4] = ty; data[i + 5] = tz; data[i + 6] = rgb[0]; data[i + 7] = rgb[1]; data[i + 8] = rgb[2]; data[i + 9] = w; data[i + 10] = h; data[i + 11] = turn; data[i + 12] = kind; data[i + 13] = fade; data[i + 14] = age; data[i + 15] = seed; data[i + 16] = pull;
    },
    end(camera) {
      mesh.visible = n > 0; geo.instanceCount = n; if (!n) return; const e = camera.matrixWorldInverse.elements;
      for (let k = 0; k < n; k++) { const i = k * SIZE, s = data[i + 12] >= LINES.spark ? 0.5 : 0; far[k] = e[2] * (data[i] + (data[i + 3] - data[i]) * s) + e[6] * (data[i + 1] + (data[i + 4] - data[i + 1]) * s) + e[10] * (data[i + 2] + (data[i + 5] - data[i + 2]) * s) + data[i + 16]; order[k] = k; }
      const line = order.subarray(0, n); line.sort((a, b) => far[a] - far[b]); // the camera looks down -z, so the furthest has the lowest
      for (let k = 0; k < n; k++) { let i = line[k] * SIZE; for (const l of lanes) { const s = l.itemSize, to = k * s; for (let c = 0; c < s; c++) l.array[to + c] = data[i++]; } }
      for (const l of lanes) { l.clearUpdateRanges(); l.addUpdateRange(0, n * l.itemSize); l.needsUpdate = true; }
    },
  };
}
export const flatKind = (name) => FLAT[name] ?? LINES[name];
