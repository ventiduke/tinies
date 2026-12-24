// Curved surfaces with something running over them: shields, whirlwinds, waves, the sweep of a blade,
// pillars of light, doorways. All of them bend one grid in the vertex shader and are one draw call.

import * as THREE from 'three';
import { BLEND, GLSL, light } from '../effects/air.js';
import { CAPS, SHAPES, SKINS } from './kinds.js';
import { MORE, detail } from './volume.js';

const CAP = CAPS.sheets;
export function createSheets(scene) {
  const grid = new THREE.PlaneGeometry(1, 1, 72, 18); grid.translate(0.5, 0.5, 0); const geo = new THREE.InstancedBufferGeometry(); geo.index = grid.index; geo.setAttribute('position', grid.attributes.position);
  const lane = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const lanes = [lane('m0', 4), lane('m1', 4), lane('m2', 4), lane('shape', 4), lane('kind', 4), lane('tint', 4), lane('tintB', 4)];
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    ...BLEND, side: THREE.DoubleSide, uniforms: { ...light, ...detail() },
    vertexShader: `attribute vec4 m0, m1, m2, shape, kind, tint, tintB; varying vec2 vU; varying vec3 vN, vW, vO; varying vec4 vK, vA, vB, vF; uniform sampler2D uNoise; uniform float uTime;
      vec3 bent( float u, float v ) {
        float a = shape.x, b = shape.y, c = shape.z, d = shape.w; vec3 p;
        if ( kind.x < 0.5 ) { float t = u * 6.28319, f = v * 3.14159 * a; p = vec3( sin( t ) * sin( f ), cos( f ), cos( t ) * sin( f ) ); } // a: how much of the ball, from the top
        else if ( kind.x < 1.5 ) { float t = u * 6.28319 + d * v, r = mix( a, b, v ) + c * sin( v * 3.14159 ); p = vec3( sin( t ) * r, v, cos( t ) * r ); } // a, b: radius below and above, c: belly, d: twist
        else if ( kind.x < 2.5 ) { float t = ( u - 0.5 ) * a, thin = pow( max( 0.0, sin( u * 3.14159 ) ), 0.75 ), r = mix( 1.0 - b * thin, 1.0, v ); p = vec3( sin( t ) * r, c * ( 1.0 - v ) * thin, cos( t ) * r ); } // a: angle, b: how wide in the middle, c: how hollow
        else if ( kind.x < 3.5 ) { float t = u * 6.28319; p = vec3( sin( t ) * v, cos( t ) * v, c * v * v ); }
        else if ( kind.x < 4.5 ) { float s = u * 2.0 - 1.0, end = pow( max( 0.0, 1.0 - s * s ), 0.8 ), f = v * ( 1.2 + a ); p = vec3( s, ( v < 0.55 ? v / 0.55 : 1.0 - pow( ( v - 0.55 ) / 0.45, 2.0 ) * 0.42 * a ) * end, ( -pow( 1.0 - min( v / 0.55, 1.0 ), 2.0 ) * 0.7 + max( 0.0, v - 0.45 ) * 1.5 * a ) * end - s * s * b ); } // a: how far the crest leans over
        else { float s = ( u - 0.5 ) * a; p = a > 0.01 ? vec3( sin( s ) / a, v, ( cos( s ) - 1.0 ) / a ) : vec3( u - 0.5, v, 0.0 ); }
        return p;
      }
      vec3 place( vec3 p ) { return vec3( dot( m0, vec4( p, 1.0 ) ), dot( m1, vec4( p, 1.0 ) ), dot( m2, vec4( p, 1.0 ) ) ); }
      void main() {
        float u = position.x, v = position.y, skin = kind.y; vU = vec2( u, v ); vK = kind; vA = tint; vB = tintB; vF = shape; vec3 p = bent( u, v ), q = place( p ), x = place( bent( u + 0.012, v ) ) - place( bent( u - 0.012, v ) ), y = place( bent( u, min( v + 0.03, 1.0 ) ) ) - place( bent( u, max( v - 0.03, 0.0 ) ) );
        vec3 n = cross( x, y ); vN = length( n ) > 1e-9 ? normalize( n ) : vec3( 0.0, 1.0, 0.0 ); if ( kind.x < 0.5 ) vN = -normalize( q - vec3( m0.w, m1.w, m2.w ) ) * -1.0; vO = p;
        if ( skin > 1.5 && skin < 3.5 ) q += vN * ( textureLod( uNoise, vec2( u * 0.5 + kind.w, v * 0.3 - uTime * 0.3 ), 2.0 ).r - 0.5 ) * 0.35 * length( m1.xyz ) * v * ( kind.x < 1.5 ? 1.0 : 0.3 );
        vW = q; gl_Position = projectionMatrix * viewMatrix * vec4( q, 1.0 );
      }`,
    // vK: shape, skin, progress, seed. vA: colour and strength. vB: second colour and a number for the skin.
    fragmentShader: `varying vec2 vU; varying vec3 vN, vW, vO; varying vec4 vK, vA, vB, vF; ${GLSL} ${MORE}
      float whole( float x ) { return max( 1.0, floor( x + 0.5 ) ); } // so a pattern meets itself on the other side
      void main() {
        float skin = floor( vK.y + 0.5 ), k = vK.z, seed = vK.w, u = vU.x, v = vU.y, a = 0.0, solid = 1.0, more = vB.w; bool ball = vK.x < 0.5; vec3 A = vA.rgb, B = vB.rgb, c = A, V = normalize( cameraPosition - vW ), N = normalize( vN ); if ( dot( N, V ) < 0.0 ) N = -N; float face = max( 0.0, dot( N, V ) ), rim = pow( 1.0 - face, 2.4 );
        if ( skin < 0.5 ) { // light on a thin skin: strong at the rim, with veins running through it
          vec2 n = vol( vO * 0.33 + vec3( seed, seed * 0.3 - uTime * 0.09, uTime * 0.05 ) ), m = vol( vO * 0.8 + vec3( -uTime * 0.11, seed, 0.2 ) ); float vein = pow( 1.0 - abs( n.r - m.g ) * 2.0, 9.0 ); float eat = smoothstep( 0.0, 0.12, n.r + 0.12 - k * 1.2 ), burn = smoothstep( 0.12, 0.0, n.r - k * 1.2 + 0.02 ) * step( 0.001, k );
          a = ( rim * 0.85 + vein * 0.34 + 0.05 ) * eat; c = mix( mix( B, A, clamp( rim * 1.3, 0.0, 1.0 ) ), vec3( 1.0 ), clamp( pow( rim, 3.0 ) * 0.8 + vein * 0.3 + burn * 0.7, 0.0, 1.0 ) ); a = max( a, burn * eat * 0.9 ); if ( vK.x > 0.5 && vK.x < 1.5 ) a *= smoothstep( 1.0, 0.45, v ); solid = 0.3 + 0.3 * rim; }
        else if ( skin < 1.5 ) { // a shield of cells: they light up one by one, and where it is struck
          vec2 g = textureLod( uNet, vec2( u, v * vF.x ), 0.0 ).rg; if ( ! ball ) { vec2 q = vec2( u * max( 1.0, floor( more + 0.5 ) ), v * more * 0.5 * 1.1547 ); q.x += 0.0; vec2 s = vec2( 1.0, 1.7320508 ), h = q * vec2( 1.0, 1.5 ); vec4 cell = floor( vec4( h, h - vec2( 0.5, 0.8660254 ) ) / s.xyxy ) + 0.5; vec4 f = vec4( h - cell.xy * s, h - ( cell.zw + 0.5 ) * s ); vec3 w = dot( f.xy, f.xy ) < dot( f.zw, f.zw ) ? vec3( f.xy, cell.x + cell.y * 3.7 ) : vec3( f.zw, cell.z + cell.w * 5.3 + 0.5 ); w.xy = abs( w.xy ); g = vec2( 1.0 - 2.0 * max( dot( w.xy, vec2( 0.5, 0.8660254 ) ), w.x ), fract( sin( w.z * 91.7 ) * 437.5 ) ); }
          float px = fwidth( g.r ), line = smoothstep( 0.1 + px, 0.05, g.r ), on = smoothstep( g.g * 0.75, g.g * 0.75 + 0.25, 1.0 - k ), blink = pow( 0.5 + 0.5 * sin( uTime * 1.7 + g.g * 40.0 ), 6.0 ), sweep = pow( max( 0.0, 1.0 - abs( fract( vO.y * 0.5 - uTime * 0.23 + seed ) - 0.5 ) * 5.0 ), 2.0 );
          float hit = ball && more > 0.0 ? smoothstep( 0.35, 0.0, abs( length( vO - vec3( 0.0, 0.25, 0.97 ) ) - more * 2.0 ) ) * ( 1.0 - more ) : 0.0; float edge = ball ? 0.0 : smoothstep( 0.03, 0.0, min( v, 1.0 - v ) );
          a = ( line * ( 0.3 + 0.5 * rim + 0.5 * sweep + hit ) + rim * 0.42 + blink * 0.13 * g.r + hit * 0.45 * g.r + 0.05 + edge * 0.8 ) * on; c = mix( mix( B, A, clamp( rim + line, 0.0, 1.0 ) ), vec3( 1.0 ), clamp( line * ( 0.25 + 0.6 * sweep ) + hit * 0.7 + edge * 0.5, 0.0, 1.0 ) ); solid = 0.35; }
        else if ( skin < 2.5 ) { // a sheet of fire, rising
          float t_ = u * 6.2832 - v * vF.w; vec2 n = vol( vec3( cos( t_ ) * 0.33 * max( 1.0, more * 0.25 ), v * 0.45 - uTime * 0.75, sin( t_ ) * 0.33 * max( 1.0, more * 0.25 ) ) + seed ); float m = texture2D( uNoise, vec2( u * whole( more * 0.25 ) + seed, v * 0.2 - uTime * 0.95 ) ).g; if ( vK.x > 1.5 ) n = texture2D( uNoise, vec2( u * whole( more * 0.16 ) + seed, v * 0.12 - uTime * 0.6 ) ).rg;
          float f = 0.95 - v * 1.25 - ( n.r * 0.7 + m * 0.62 ) * ( 0.2 + v * 0.95 ) + 0.1 - k * 1.2; f *= smoothstep( 0.0, 0.08, v ) * 0.75 + 0.25; a = smoothstep( 0.0, 0.12, f ) * smoothstep( 0.0, 0.16, v ) * ( vK.x > 4.5 ? smoothstep( 0.0, 0.08, u ) * smoothstep( 1.0, 0.92, u ) : 1.0 ); c = heat( 0.14 + f * 0.95 - 0.25 * smoothstep( 0.2, 0.0, v ), A ); solid = 0.3 + 0.55 * smoothstep( 0.1, 0.55, f ); }
        else if ( skin < 3.5 ) { // water, thin enough to see through, white where it breaks
          vec2 n = texture2D( uNoise, vec2( u * whole( more * 0.25 ) + seed, v * 0.17 - uTime * 0.42 ) ).rg, m = texture2D( uNoise, vec2( u * whole( more * 0.5 ) - seed, v * 0.4 - uTime * 0.75 ) ).rg; vec3 W = normalize( N + ( vec3( n.r, m.g, n.g ) - 0.5 ) * 1.5 ), Q = reflect( -V, W ); float r = pow( 1.0 - max( 0.0, dot( W, V ) ), 2.2 );
          float crest = vK.x > 3.5 && vK.x < 4.5 ? smoothstep( 0.42, 0.85, v + ( n.g - 0.5 ) * 0.5 ) : smoothstep( 0.62, 1.0, v + ( n.g - 0.5 ) * 0.7 ), foam = smoothstep( 0.45, 0.66, m.g * 0.6 + crest * 0.6 + ( vK.x > 0.5 && vK.x < 1.5 ? 0.14 + 0.2 * ( n.r - 0.5 ) : 0.0 ) ), torn = smoothstep( 0.0, 0.05, 1.02 - v - ( n.r * 0.42 + m.r * 0.2 ) * smoothstep( 0.55, 1.0, v ) - k * 1.3 * ( 0.3 + n.r ) );
          c = mix( A * 0.62, A * 1.25, smoothstep( 0.1, 0.8, v ) + 0.3 * ( n.r - 0.5 ) ) * mix( uDim * 0.6 + 0.25, uSunC, 0.7 ); c = mix( c, sky( Q ), 0.16 + 0.55 * r ); c += uSunC * smoothstep( 0.93, 0.985, max( 0.0, dot( Q, uSun ) ) ); c = mix( c, uSunC * 0.97, foam * 0.88 ); a = torn; if ( ball ) { float glint = smoothstep( 0.95, 0.99, max( 0.0, dot( Q, uSun ) ) ); a = clamp( 0.1 + 0.62 * r + 0.2 * smoothstep( 0.6, 0.8, m.g ) * r + glint, 0.0, 1.0 ); c = mix( A * mix( uDim * 0.6 + 0.25, uSunC, 0.7 ), sky( Q ), 0.35 + 0.4 * r ) + uSunC * glint; solid = 1.0; } else solid = 0.6 + 0.4 * max( foam, r ); }
        else if ( skin < 4.5 ) { // wind: fine streaks of dust
          float w = v * 0.35; vec2 n = texture2D( uNoise, vec2( u * whole( more * 0.4 ) - uTime * 0.7 + seed - w * 0.9, v * 0.75 + seed * 0.3 ) ).rg, m = texture2D( uNoise, vec2( u * whole( more * 0.8 ) - uTime * 1.25 - w * 1.6, v * 2.1 - seed ) ).rg; float f = n.g * 0.55 + m.r * 0.5 + n.r * 0.2; a = ( 0.1 + 0.9 * smoothstep( 0.5 + 0.06 * face, 0.8, f ) ) * smoothstep( 0.0, 0.12, v ) * smoothstep( 1.0, 0.66, v ) * 0.92 * smoothstep( 0.0, 0.3, face ); c = A * mix( uDim, uSunC, clamp( 0.3 + 0.6 * dot( N, uSun ) + ( f - 0.6 ) * 1.6, 0.0, 1.0 ) ); a *= 1.0 - k; }
        else if ( skin < 5.5 ) { // the sweep of a blade: a hard bright edge, thin lines left behind it
          float head = k * 1.45, back = head - u, on = k > 1.5 ? 1.0 : smoothstep( 0.0, 0.03, back ) * smoothstep( 0.62, 0.05, back ), n = texture2D( uNoise, vec2( u * 0.1 + seed, v * 0.62 + seed * 0.7 ) ).g, m = texture2D( uNoise, vec2( u * 0.05 - uTime * 0.2, v * 1.6 + seed ) ).r;
          float edge = smoothstep( 0.86, 0.95, v ) * smoothstep( 1.0, 0.985, v ), body = pow( v, 1.7 ) * ( 0.32 + 0.9 * smoothstep( 0.36, 0.72, n * 0.6 + m * 0.5 ) ), end = pow( max( 0.0, sin( u * 3.14159 ) ), 0.45 ); a = clamp( edge * 1.2 + body, 0.0, 1.0 ) * on * end; c = mix( mix( B, A, v ), vec3( 1.0 ), clamp( edge + body * smoothstep( 0.3, 0.0, back ) * 0.75, 0.0, 1.0 ) ); solid = more + ( 1.0 - more ) * edge * 0.6; }
        else if ( skin < 6.5 ) { // a pillar of light
          float n = texture2D( uNoise, vec2( u * whole( more * 0.4 ) + uTime * 0.02 + seed, 0.3 + uTime * 0.013 ) ).g, m = texture2D( uNoise, vec2( u * whole( more * 0.9 ) - uTime * 0.03, 0.7 ) ).r, s = texture2D( uNoise, vec2( u * whole( more * 0.3 ), v * 0.3 - uTime * 0.25 + seed ) ).r; float shaft = smoothstep( 0.35, 0.75, n * 0.6 + m * 0.5 ); a = ( shaft * 0.72 + 0.2 * s ) * pow( 1.0 - v, 1.25 ) * smoothstep( 0.0, 0.6, face ) * ( 1.0 - k ); a += smoothstep( 0.05, 0.0, v ) * 0.4 * ( 1.0 - k ); c = mix( A, vec3( 1.0 ), shaft * 0.45 * ( 1.0 - v ) ); solid = 0.42; }
        else if ( skin < 7.5 ) { // a doorway: arms turning into the middle
          float t = u * 6.28319, r = v, arms = t * 2.0 + 5.0 * log( r + 0.08 ) + uTime * 1.6; vec2 q = vec2( cos( t + 2.6 * ( 1.0 - r ) - uTime * 0.6 ), sin( t + 2.6 * ( 1.0 - r ) - uTime * 0.6 ) ) * r; float n = texture2D( uNoise, q * 0.21 + seed ).r, m = texture2D( uNoise, q * 0.55 - uTime * 0.03 ).g, arm = 0.5 + 0.5 * sin( arms + ( n - 0.5 ) * 7.0 );
          float open = 1.0 - k, e = open * ( 0.93 + 0.1 * ( n - 0.5 ) ), edge = smoothstep( e - 0.13, e - 0.02, r ) * smoothstep( e + 0.012, e - 0.012, r ), in_ = smoothstep( e + 0.012, e - 0.012, r ), star = smoothstep( 0.8, 0.86, texture2D( uNoise, q * 1.9 + uTime * 0.01 ).b ) * step( r, e * 0.8 );
          c = mix( B, A, clamp( pow( arm, 2.0 ) * ( 0.4 + m ) * smoothstep( 0.05, 0.7, r / max( e, 0.01 ) ), 0.0, 1.0 ) ); c = mix( c, vec3( 1.0 ), clamp( edge * 0.75 + pow( arm, 8.0 ) * m * 0.7 * r + star * 0.8, 0.0, 1.0 ) ); a = in_ * ( 0.9 + 0.1 * edge ); solid = 0.95; }
        else if ( skin < 8.5 ) { // darkness: a black body with a thin coloured edge that licks upwards
          vec3 q = vO * ( ball ? 0.32 : 0.62 ) + vec3( seed, -uTime * 0.13, seed * 0.4 ); vec2 n = vol( q ), m = vol( q * 2.3 + vec3( 0.0, -uTime * 0.2, 0.0 ) ); float f = n.r * 0.62 + m.g * 0.45, high = ball ? 0.45 + 0.55 * ( 1.0 - v ) * 0.0 : v, d = f - 0.2 - ( ball ? 0.0 : 0.42 * smoothstep( 0.4, 0.62, texture2D( uNoise, vec2( u * 2.0, seed ) ).g ) ) - high * 0.62 * step( 0.5, vK.x ) - k * 1.1 - ( ball ? 0.12 : 0.0 ); a = smoothstep( 0.0, 0.06, d ); float line = a * smoothstep( 0.16, 0.03, d ); if ( ! ball ) { a *= smoothstep( 0.0, 0.4, v + 0.5 * ( n.g - 0.3 ) ); line *= smoothstep( 0.05, 0.3, v ); } c = mix( vec3( 0.045, 0.02, 0.09 ) + B * 0.12 * rim, A * 1.15, line ); a *= ball ? 0.55 + 0.45 * max( rim, line ) : 0.9; solid = 1.0 - 0.4 * line; }
        else { // ice: clear, with cracks and a frosted rim
          float veins = texture2D( uNoise, vO.xy * 0.32 + vO.z * 0.27 + seed ).a, frost = texture2D( uNoise, vO.zy * 0.4 + seed ).r; vec3 Q = reflect( -V, N ); float shine = max( 0.0, dot( Q, uSun ) ); c = mix( A * mix( uDim * 0.6 + 0.4, uSunC, 0.4 + 0.5 * max( 0.0, dot( N, uSun ) ) ), sky( Q ) + 0.1, 0.25 + 0.4 * rim ); c += 0.45 * ( 1.0 - smoothstep( 0.0, 0.07, veins ) ); c += uSunC * pow( shine, 30.0 ); a = ( 0.2 + 0.55 * rim + 0.3 * ( 1.0 - smoothstep( 0.0, 0.06, veins ) ) + 0.2 * frost + pow( shine, 30.0 ) ) * smoothstep( 0.0, 0.08, 1.0 - k * 1.1 - frost * step( 0.001, k ) ); }
        a = clamp( a, 0.0, 1.0 ) * vA.w; if ( a < 0.004 ) discard; gl_FragColor = vec4( c * a, a * clamp( solid, 0.0, 1.0 ) );
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4.4; mesh.visible = false; scene.add(mesh);
  const all = Array.from({ length: CAP }, () => ({ far: 0, v: new Float32Array(28) })), order = []; let n = 0;
  return {
    mesh, begin() { n = 0; }, get count() { return n; },
    /** `e` holds the matrix it stands in. `shape` is four numbers whose meaning depends on the shape: see the vertex shader. */
    put(form, skin, e, a, b, c, d, rgb, rgbB, fade, k, seed, more) {
      if (n >= CAP || fade <= 0.003) return; const { v } = all[n++];
      for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) v[r * 4 + q] = e[q * 4 + r];
      v[12] = a; v[13] = b; v[14] = c; v[15] = d; v[16] = SHAPES[form]; v[17] = SKINS[skin]; v[18] = k; v[19] = seed; v[20] = rgb[0]; v[21] = rgb[1]; v[22] = rgb[2]; v[23] = fade; v[24] = rgbB[0]; v[25] = rgbB[1]; v[26] = rgbB[2]; v[27] = more;
    },
    end(camera) {
      mesh.visible = n > 0; geo.instanceCount = n; if (!n) return; const m = camera.matrixWorldInverse.elements; order.length = 0;
      for (let i = 0; i < n; i++) { const it = all[i]; it.far = m[2] * it.v[3] + m[6] * it.v[7] + m[10] * it.v[11]; order.push(it); }
      order.sort((p, q) => p.far - q.far); order.forEach(({ v }, i) => lanes.forEach((l, j) => { for (let q = 0; q < 4; q++) l.array[i * 4 + q] = v[j * 4 + q]; })); for (const l of lanes) { l.clearUpdateRanges(); l.addUpdateRange(0, n * 4); l.needsUpdate = true; }
    },
  };
}
