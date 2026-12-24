// Air that bends the view: heat over a fire, the front of a blast, a lens, the pull of a dark hole.
// It takes one copy of the finished picture, and only in frames where something bends. Leave it out
// (never call `fx.after`) and every effect still works.

import * as THREE from 'three';
import { GLSL, light } from '../effects/air.js';
import { BENDS, CAPS } from './kinds.js';

const CAP = CAPS.bends;
export function createBend() {
  const scene = new THREE.Scene(), quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const lane = (name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; }, at = lane('aAt'), more = lane('aMore'), size = new THREE.Vector2(), picture = { value: null }, view = { value: size };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...light, uPicture: picture, uView: view },
    vertexShader: 'attribute vec4 aAt, aMore; varying vec2 vP; varying vec4 vM; varying float vS; void main() { vP = position.xy; vM = aMore; vec4 p = viewMatrix * vec4( aAt.xyz, 1.0 ); vS = aAt.w * projectionMatrix[ 1 ][ 1 ] / max( 0.2, -p.z ) * 0.5; p.xy += position.xy * aAt.w * vec2( 1.0, aMore.x > 0.5 && aMore.x < 1.5 ? 1.5 : 1.0 ); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 vP; varying vec4 vM; varying float vS; uniform sampler2D uPicture; uniform vec2 uView; ${GLSL}
      void main() { // vM: kind, strength, progress, seed. vS: its size as a part of the picture
        float kind = floor( vM.x + 0.5 ), r = length( vP ), k = vM.z, a = vM.y; if ( r > 1.0 ) discard; vec2 d = vP / max( r, 0.001 ), o = vec2( 0.0 );
        if ( kind < 0.5 ) { float x = ( r - 0.86 ) / 0.13; o = d * x * exp( -x * x * 1.6 ) * 0.17; }
        else if ( kind < 1.5 ) { vec2 q = vP * vec2( 1.0, 1.5 ); o = ( texture2D( uNoise, q * 0.16 + vec2( vM.w, -uTime * 0.34 ) ).rg + texture2D( uNoise, q * 0.42 + vec2( -vM.w, -uTime * 0.62 ) ).gr - 1.0 ) * 0.085 * smoothstep( 1.0, 0.25, r ); }
        else if ( kind < 2.5 ) o = -vP * pow( r, 2.0 ) * 0.5 * smoothstep( 1.0, 0.6, r );
        else { float s = pow( 1.0 - r, 2.0 ); o = d * s * 0.55 + vec2( -d.y, d.x ) * s * 0.4; }
        gl_FragColor = vec4( texture2D( uPicture, clamp( gl_FragCoord.xy / uView + o * a * vS * vec2( uView.y / uView.x, 1.0 ), 0.001, 0.999 ) ).rgb, 1.0 );
      }`,
  }));
  mesh.frustumCulled = false; scene.add(mesh); let n = 0;
  return {
    begin() { n = 0; }, get count() { return n; }, picture,
    put(kind, x, y, z, r, strength, k, seed) { if (n >= CAP || strength <= 0.01 || r <= 0.02) return; at.setXYZW(n, x, y, z, r); more.setXYZW(n, BENDS[kind], strength, k, seed); n += 1; },
    draw(renderer, camera) {
      if (!n) return; geo.instanceCount = n; at.needsUpdate = more.needsUpdate = true; renderer.getDrawingBufferSize(size);
      if (!picture.value || picture.value.image.width !== size.x || picture.value.image.height !== size.y) { picture.value?.dispose(); picture.value = new THREE.FramebufferTexture(size.x, size.y); picture.value.minFilter = picture.value.magFilter = THREE.LinearFilter; }
      renderer.copyFramebufferToTexture(picture.value); const auto = renderer.autoClear, info = renderer.info.autoReset; renderer.autoClear = false; renderer.info.autoReset = false; renderer.render(scene, camera); renderer.autoClear = auto; renderer.info.autoReset = info;
    },
    dispose() { picture.value?.dispose(); geo.dispose(); mesh.material.dispose(); },
  };
}
