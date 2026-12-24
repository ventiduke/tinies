// What effects do to the ground: puddles, ice, oil, scorched earth, rings of pressure. Each mark is
// worked out per pixel, and all of them are one draw call, laid down with the ground itself.

import * as THREE from 'three';
import { BLEND, GLSL, light } from './air.js';
import { LAND, landUniforms } from '../heights.js';

export const MARKS = { ring: 0, burning: 1, wet: 2, frozen: 3, oiled: 4, sticky: 5, toxic: 6, charged: 7, glowing: 8, lure: 9, fear: 10, mist: 11, scorch: 12, rime: 13, shade: 14 };
const CAP = 120;

export function createMarks(scene) {
  const quad = new THREE.PlaneGeometry(2, 2, 8, 8); quad.rotateX(-Math.PI / 2);
  const say = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); quad.setAttribute('say', say); // kind, age, strength, seed
  const mesh = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
    // Drawn with the ground, before rings, plants and creatures, so a mark never covers any of them.
    // Not marked as transparent, because that would move them behind the creatures in the queue.
    ...BLEND, transparent: false, uniforms: { ...light, ...landUniforms },
    vertexShader: `${LAND} attribute vec4 say; varying vec2 vP, vW; varying vec3 vC, vV; varying vec4 vM; varying float vR; void main() { vP = position.xz; vC = instanceColor; vM = say; vR = length( instanceMatrix[ 0 ].xyz ); vec4 w = instanceMatrix * vec4( position, 1.0 ); w.y += landAt( w.xz ); vW = w.xz; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * laid( viewMatrix * w, 0.4 ); }`,
    fragmentShader: `varying vec2 vP, vW; varying vec3 vC, vV; varying vec4 vM; varying float vR; ${GLSL}
      vec2 bend( vec2 p, float d ) { float o = texture2D( uNoise, p ).g; return vec2( texture2D( uNoise, p + vec2( d, 0.0 ) ).g - o, texture2D( uNoise, p + vec2( 0.0, d ) ).g - o ); }
      void main() { if ( vM.x > 13.5 ) { float s_ = smoothstep( 1.0, 0.15, length( vP ) ) * vM.z; gl_FragColor = vec4( vec3( 0.01, 0.025, 0.05 ) * s_, s_ ); return; } // the soft shadow right under somebody

        float kind = floor( vM.x + 0.5 ), age = vM.y, seed = vM.w, r = length( vP ), px = fwidth( r ) + 0.001; vec2 far = vec2( fract( seed * 0.137 ), fract( seed * 0.291 ) );
        vec4 big = texture2D( uNoise, vW * 0.09 + far ), fine = texture2D( uNoise, vW * 0.31 + far ); vec3 V = normalize( vV ), c = vC; float a = 0.0, solid = 1.0, up = max( 0.0, dot( V, vec3( 0.0, 1.0, 0.0 ) ) );
        // The outline is uneven, but never further than a tenth from the true size.
        float edge = 0.98 - 0.1 * big.g * smoothstep( 0.0, 1.0, vR ) - 0.3 * fine.g * ( 1.0 - smoothstep( 0.9, 1.6, vR ) ), in_ = ( edge - r ) * vR, inside_ = smoothstep( 0.0, px * vR * 1.5, in_ ), line = inside_ * ( 1.0 - smoothstep( 0.035, 0.055 + px * vR, in_ ) );
        float gleam = pow( 1.0 - up, 3.0 );
        if ( kind < 0.5 ) { // a ring of pressure: a hard front with a fading tail behind it
          float w = max( 0.03 / vR, px * 1.2 ), front = smoothstep( 1.0, 1.0 - w * 0.5, r ) * smoothstep( 1.0 - w * 2.2, 1.0 - w, r ), tail = smoothstep( 0.62, 1.0, r ) * step( r, 1.0 - w );
          a = front + tail * tail * 0.32; c = mix( vC, vec3( 1.0 ), front * 0.3 ); solid = 0.6 + 0.3 * front;
        } else if ( kind < 1.5 || kind > 11.5 && kind < 12.5 ) { // charred earth, with heat in its cracks while it burns
          float feather = smoothstep( 1.0, 0.55, r + ( fine.r - 0.5 ) * 0.5 ), burn = kind < 2.0 ? 1.0 : pow( max( 0.0, 1.0 - age * 2.6 ), 2.0 ), crack = 1.0 - smoothstep( 0.0, 0.13, fine.a );
          float heat = burn * ( crack * ( 0.55 + 0.4 * sin( uTime * 3.0 + big.r * 20.0 ) ) + 0.28 * smoothstep( 0.45, 0.8, big.r ) );
          c = max( vec3( 0.085, 0.065, 0.055 ) * ( 0.6 + fine.g ), hot( clamp( heat, 0.0, 0.8 ) ) ); a = feather * 0.86; if ( kind < 2.0 ) { c = mix( c, vec3( 1.0, 0.46, 0.1 ), line ); a = max( a * inside_, line * 0.95 ); }
        } else if ( kind < 2.5 ) { // water: what lies beneath, the sky on top, rings running over it
          vec2 n = bend( vW * 0.16 + uTime * 0.015, 0.02 ) * 0.9 + bend( vW * 0.37 - uTime * 0.02, 0.02 ) * 0.5;
          for ( int i = 0; i < 3; i ++ ) { float f = fract( uTime * 0.55 + float( i ) * 0.37 + seed * 0.1 ), b = floor( uTime * 0.55 + float( i ) * 0.37 + seed * 0.1 ); vec2 o = vP - 0.6 * vec2( sin( b * 7.3 + float( i ) * 2.0 ), cos( b * 5.1 + float( i ) * 4.0 ) ); float l = length( o ) * vR, w = l - f * 0.9; n += o / max( l, 0.01 ) * vR * sin( w * 34.0 ) * exp( -w * w * 90.0 ) * ( 1.0 - f ) * 0.4; }
          n *= 1.0 / ( 1.0 + 26.0 * px * vR ); vec3 N = normalize( vec3( n.x, 0.9, n.y ) ), R = reflect( -V, N ); float mirror = 0.16 + 0.75 * pow( 1.0 - max( 0.0, dot( N, V ) ), 3.0 ), shine = max( 0.0, dot( R, uSun ) );
          c = mix( mix( vC * vec3( 0.34, 0.62, 0.78 ), vec3( 0.16, 0.36, 0.4 ), 0.62 ) * ( uDim * 0.5 + 0.5 ), sky( R ), min( 0.9, mirror + 0.12 ) ); c += uSunC * smoothstep( 0.965, 0.99, shine ) * 0.8; c = mix( c, uSunC, line * 0.55 ); a = inside_ * ( 0.58 + 0.24 * smoothstep( 0.0, 0.7, in_ ) );
        } else if ( kind < 3.5 || kind > 12.5 ) { // ice: cracks, trapped air, frost creeping from the edge
          float melt = kind > 4.0 ? smoothstep( 1.0, 0.3, r + ( fine.a - 0.35 ) * 0.7 + age * 0.3 ) : inside_, crack = 1.0 - smoothstep( 0.0, 0.05, big.a ), hair = 1.0 - smoothstep( 0.0, 0.05, fine.a );
          vec2 n = bend( vW * 0.3, 0.02 ) * 0.5; vec3 N = normalize( vec3( n.x, 1.0, n.y ) ), R = reflect( -V, N ); float shine = max( 0.0, dot( R, uSun ) );
          float frost = smoothstep( 0.55, 1.0, r + 0.35 * ( fine.r - 0.5 ) ) + 0.25 * fine.g; c = mix( vec3( 0.42, 0.7, 0.86 ), vec3( 0.93, 0.98, 1.0 ), clamp( frost + crack * 0.8 + hair * 0.3, 0.0, 1.0 ) ) * mix( uDim + 0.15, uSunC, 0.7 );
          c = mix( c, sky( R ), 0.15 + 0.5 * gleam ); c += uSunC * smoothstep( 0.96, 0.995, shine ) * 0.6; a = melt * ( kind > 4.0 ? 0.75 : 0.84 );
        } else if ( kind < 4.5 ) { // oil: black, mirror-smooth, with a thin film of colour
          vec2 n = bend( vW * 0.1 + uTime * 0.006, 0.03 ) * 0.6; vec3 N = normalize( vec3( n.x, 1.0, n.y ) ), R = reflect( -V, N ); float thick = big.r * 1.2 + in_ * 3.2 / max( 0.6, min( vR, 1.6 ) ) + uTime * 0.03, shine = max( 0.0, dot( R, uSun ) );
          vec3 film = 0.5 + 0.5 * cos( 6.283 * ( thick + vec3( 0.0, 0.33, 0.67 ) ) ); film = mix( vec3( dot( film, vec3( 0.333 ) ) ), film, 0.6 ); float show = smoothstep( 0.42 * min( 1.0, vR ), 0.0, in_ ) * ( 0.4 + 0.6 * big.g ) + 0.12 * smoothstep( 0.6, 0.8, big.g );
          c = vec3( 0.03, 0.025, 0.03 ) + film * show * 0.5 * uSunC; c = mix( c, sky( R ), 0.14 + 0.6 * gleam ); c += uSunC * ( smoothstep( 0.96, 0.99, shine ) * 0.8 + pow( shine, 12.0 ) * 0.12 ); a = inside_ * 0.93;
        } else if ( kind < 5.5 ) { // honey: thick at the rim, light glowing through it
          vec2 n = bend( vW * 0.14 + uTime * 0.004, 0.03 ) * 0.9; float lip = exp( -in_ * 9.0 ); vec3 N = normalize( vec3( n.x, 0.8, n.y ) + vec3( vP.x, 0.0, vP.y ) / max( r, 0.01 ) * lip * 0.9 ), R = reflect( -V, N ); float shine = max( 0.0, dot( R, uSun ) );
          c = mix( vec3( 0.98, 0.68, 0.14 ), vec3( 0.62, 0.31, 0.03 ), clamp( 0.2 + big.r * 0.9 - lip * 0.4, 0.0, 1.0 ) ) * mix( uDim + 0.1, uSunC, 0.75 ); c = mix( c, sky( R ), 0.05 + 0.35 * gleam ); c += uSunC * smoothstep( 0.93, 0.98, shine ) * 0.75; a = inside_ * 0.9;
        } else if ( kind < 6.5 ) { // poison: scum with bubbles in it
          float swirl = texture2D( uNoise, vW * 0.12 + bend( vW * 0.08, 0.05 ) * 0.8 + uTime * 0.012 ).r, cell = smoothstep( 0.62, 0.8, big.r + fine.g * 0.25 );
          c = mix( vec3( 0.1, 0.13, 0.03 ), vec3( 0.52, 0.62, 0.12 ), smoothstep( 0.3, 0.8, swirl ) ) * mix( uDim + 0.2, uSunC, 0.7 ); { vec2 n = bend( vW * 0.13 + uTime * 0.008, 0.02 ) * 1.4; vec3 N = normalize( vec3( n.x, 0.8, n.y ) ), R = reflect( -V, N ); c = mix( c, sky( R ), 0.08 + 0.35 * gleam ); c += uSunC * smoothstep( 0.94, 0.985, max( 0.0, dot( R, uSun ) ) ) * 0.5; } c = mix( c, vec3( 0.78, 0.86, 0.4 ), cell * 0.4 ); c = mix( c, vC * 1.1, line * 0.8 ); a = inside_ * 0.88;
        } else if ( kind < 7.5 ) { // charge: thin arcs crawling over dark ground
          float beat = floor( uTime * 11.0 ), one = abs( texture2D( uNoise, vW * 0.11 + vec2( beat * 0.173, beat * 0.071 ) ).r - 0.5 ), two = abs( texture2D( uNoise, vW * 0.17 - vec2( beat * 0.091, beat * 0.213 ) ).g - 0.5 );
          float w = max( 0.007, px * 0.12 ), arc = smoothstep( w * 1.8, w * 0.6, one ) + smoothstep( w * 1.8, w * 0.6, two ), halo = exp( -min( one, two ) * 34.0 );
          c = mix( vC, vec3( 1.0 ), clamp( arc, 0.0, 1.0 ) * 0.85 ); float burnt = inside_ * ( 0.36 + 0.3 * fine.g ) * smoothstep( 1.02, 0.7, r ), lit_ = inside_ * clamp( arc + halo * 0.5 + line * 0.55, 0.0, 1.0 ); c = mix( vec3( 0.1, 0.09, 0.1 ), c, clamp( lit_ * 1.6, 0.0, 1.0 ) ); a = max( burnt, lit_ ); solid = mix( 1.0, 0.55, lit_ );
        } else if ( kind < 8.5 ) { // a pool of light
          float web = pow( 1.0 - texture2D( uNoise, vW * 0.13 + bend( vW * 0.1 + uTime * 0.02, 0.06 ) * 0.6 ).a, 5.0 ); a = smoothstep( 1.0, 0.15, r ) * ( 0.5 + 0.45 * web ) + 0.16 * line; c = mix( vC, vec3( 1.0, 0.97, 0.86 ), web * 0.6 ); solid = 0.25;
        } else if ( kind < 9.5 ) { // lure: fine rings running inwards
          float wave = fract( r * vR * 0.8 + uTime * 0.6 + seed ), w = fwidth( r * vR * 0.8 ) * 1.3, ring_ = smoothstep( 0.09 + w, 0.05, abs( wave - 0.5 ) ); float haze = texture2D( uNoise, vP * 0.22 + vP / max( r, 0.05 ) * uTime * 0.03 + seed ).r; a = inside_ * ( ring_ * ( 0.15 + 0.5 * r ) * ( 0.4 + 0.9 * haze ) + 0.42 * smoothstep( 0.35, 0.8, haze ) ) + line * 0.35; c = mix( vC, vec3( 1.0 ), ring_ * 0.15 ); solid = 0.8;
        } else if ( kind < 10.5 ) { // fear: dark tongues reaching outwards
          float w = atan( vP.y, vP.x ) * 0.955, n = texture2D( uNoise, vec2( w, r * 0.32 - uTime * 0.16 + seed ) ).g * 0.6 + texture2D( uNoise, vec2( w * 2.0, r * 0.6 - uTime * 0.25 ) ).r * 0.4;
          float wide = smoothstep( 1.4, 2.0, vR ), d = n - 0.36 - mix( 0.34, 0.12, wide ) * r; a = smoothstep( 0.0, 0.2, d ) * smoothstep( 1.0, mix( 0.35, 0.7, wide ), r ) * smoothstep( 0.06, 0.3, r ); float rim = a * ( 1.0 - smoothstep( 0.08, 0.2, d ) ); c = mix( vec3( 0.09, 0.03, 0.2 ), vC * 1.15, rim ); a *= 0.9; c = mix( c, vC, line * step( 1.8, vR ) ); a = max( a, line * 0.6 * step( 1.8, vR ) );
        } else { a = smoothstep( 1.0, 0.3, r ) * ( 0.25 + 0.5 * texture2D( uNoise, vW * 0.07 + uTime * 0.01 ).r ); c = vC * mix( uDim, uSunC, 0.8 ); } // mist lying on the ground
        a = clamp( a, 0.0, 1.0 ) * vM.z; if ( a < 0.004 ) discard;
        gl_FragColor = vec4( c * a, a * solid );
      }`,
  }), CAP);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
  mesh.frustumCulled = false; mesh.renderOrder = -8.4; mesh.visible = false; scene.add(mesh);
  const M = new THREE.Matrix4(), C = new THREE.Color();
  let n = 0;
  return {
    begin() { n = 0; },
    /** `age` runs from 0 to 1 for marks that fade away. */
    mark(kind, x, z, radius, color, { age = 0, strength = 1, seed = 0 } = {}) {
      if (n >= CAP || radius <= 0.01) return;
      mesh.setMatrixAt(n, M.makeScale(radius, 1, radius).setPosition(x, 0.03, z)); mesh.setColorAt(n, C.set(color).convertLinearToSRGB()); say.setXYZW(n, MARKS[kind], age, strength, seed); n += 1;
    },
    end() { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = say.needsUpdate = true; },
  };
}
