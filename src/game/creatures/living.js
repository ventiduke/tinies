// Movement for the creatures that are finished model files. Those have no joints, so the graphics
// chip bends them instead: legs step, soft bodies ripple along the ground, strikes push the front
// forward, and eyelids close. The model files are not changed.

import * as THREE from 'three';
import { strike, blink } from './motion.js';
import { rimLight } from '../scenery/kit.js';

const DEG = Math.PI / 180;
/**
 * `kind` chooses the movement. `eye` is where the left eye sits and how large it is, `lid` its colour.
 * `step` is the distance covered while a foot is down, or by one ripple of a soft body.
 */
export const LIVING = {
  emberMite: { kind: 'walk', eye: [0.054, 0.134, 0.167, 0.03], lid: '#d8501f', step: 0.16 },
  puddleSlug: { kind: 'crawl', eye: [0.114, 0.46, 0.534, 0.037], lid: '#2f7f9a', step: 0.42, long: 0.57, neck: 0.22 },
  frostSnail: { kind: 'crawl', eye: [0.165, 0.576, 0.563, 0.04], lid: '#9ccbdc', step: 0.36, long: 0.62, neck: 0.2 },
  sparkMoth: { kind: 'fly', eye: [0.045, 0.235, 0.108, 0.028], lid: '#d9a51e' },
};

const BEND = {
  walk: `
    float leg = smoothstep( 0.105, 0.03, p.y ) * smoothstep( 0.05, 0.085, abs( p.x ) );
    float turn = uMove.x + floor( ( 0.145 - p.z ) / 0.11 ) * 3.1416 + ( p.x > 0.0 ? 3.1416 : 0.0 ) + uMore.y;
    p.z += leg * cos( turn ) * 0.034 * uMove.y; p.y += leg * max( 0.0, -sin( turn ) ) * 0.034 * uMove.y;
    p.x *= 1.0 + 0.02 * sin( uMore.x * 2.4 + uMore.y ) * ( 1.0 - leg );`,
  crawl: `
    float low = 1.0 - smoothstep( 0.0, NECK * 1.6, p.y ), front = smoothstep( -LONG, LONG, p.z ), tall = smoothstep( NECK, NECK * 2.4, p.y ) * smoothstep( 0.0, LONG, p.z );
    float ripple = sin( uMove.x + p.z * 9.0 );
    p.z += ripple * 0.03 * uMove.y * ( 0.45 + low ); p.y *= 1.0 + 0.09 * cos( uMove.x + p.z * 9.0 ) * uMove.y;
    p.x *= 1.0 + 0.03 * sin( uMore.x * 1.9 + p.z * 2.0 ) - 0.03 * uMove.y * ripple;
    p.y *= 1.0 + 0.025 * sin( uMore.x * 1.9 + 1.5 ); p.z += uMove.z * 0.2 * front * front; p.y -= max( 0.0, -uMove.z ) * 0.12 * p.y;
    p.x += tall * tall * ( 0.022 * sin( uMore.x * 1.1 + sign( p.x ) ) + 0.03 * uMore.w ); p.z += tall * tall * ( 0.02 * sin( uMore.x * 1.7 + sign( p.x ) * 1.3 ) - 0.03 * uMove.y );`,
  fly: `
    float hang = 1.0 - smoothstep( 0.0, 0.12, p.y ); p.z -= hang * ( 0.03 * uMove.y + 0.008 * sin( uMore.x * 3.0 ) );
    p.x *= 1.0 + 0.025 * sin( uMore.x * 3.1 ); p.y += 0.0;`,
};

/** Teaches a material to bend. `toBody` turns the model file's own units into metres in the body. */
export function bendable(mat, speciesId, toBody) {
  const L = LIVING[speciesId], uniforms = { uMove: { value: new THREE.Vector4() }, uMore: { value: new THREE.Vector4(0, 0, 1, 0) }, uTo: { value: toBody.clone() }, uFrom: { value: toBody.clone().invert() }, uEye: { value: new THREE.Vector4(...L.eye) }, uLid: { value: new THREE.Color(L.lid) } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uMove, uMore; uniform mat4 uTo, uFrom; varying vec3 vBody;')
      .replace('#include <begin_vertex>', `vec3 p = ( uTo * vec4( position, 1.0 ) ).xyz; vBody = p;\n${BEND[L.kind].replaceAll('NECK', (L.neck ?? 0).toFixed(3)).replaceAll('LONG', (L.long ?? 1).toFixed(3))}\nvec3 transformed = ( uFrom * vec4( p, 1.0 ) ).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uMore, uEye; uniform vec3 uLid; varying vec3 vBody;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 eye = vec3( abs( vBody.x ) - uEye.x, vBody.yz - uEye.yz );
        if ( uMore.z < 0.98 && dot( eye, eye ) < uEye.w * uEye.w && eye.y > uEye.w * ( 2.0 * uMore.z - 1.0 ) ) diffuseColor.rgb = uLid;`);
    rimLight(s, mat);
  };
  mat.customProgramCacheKey = () => `living ${speciesId}`;
  return uniforms;
}

/** Moves one body of a creature. `inner` is the model inside its holder; `n` is its place in a swarm. */
export function live(speciesId, inner, uniforms, n) {
  const L = LIVING[speciesId], shift = n * 1.7;
  return (m) => {
    const hit = strike(m), back = Math.max(0, -hit), fore = Math.max(0, hit), hurt = Math.max(0, 1 - m.sinceHurt / 0.28), t = m.time + m.offset;
    const phase = L.step ? (m.walked / L.step) * Math.PI : 0, hop = Math.min(1, Math.max(0, m.rising) * 0.25), fall = Math.min(1, Math.max(0, -m.rising) * 0.25);
    for (const u of uniforms) {
      u.uMove.value.set(phase, m.pace, hit, hurt);
      u.uMore.value.set(t, 0, Math.min(blink(t, 4.3), hurt > 0.3 ? 0.35 : 1), m.turning);
    }
    const flat = back * 0.1 + hurt * 0.2 - hop * 0.16 + fall * 0.05, wide = 1 + flat * 0.55;
    inner.scale.set(wide, 1 - flat, wide);
    if (L.kind === 'fly') {
      inner.position.set(0, Math.sin(t * 2.6 + shift) * 0.05 + Math.sin(t * 1.1) * 0.03, fore * 0.12 - back * 0.1);
      inner.rotation.set((m.pace * 17 + fore * 14 - back * 22 + Math.sin(t * 2.6) * 4) * DEG, 0, -m.turning * 26 * DEG);
    } else if (L.kind === 'walk') {
      const jitter = Math.sin(t * 5.3 + shift * 3) * 0.004 * (1 - m.pace);
      inner.position.set(jitter, Math.abs(Math.sin(phase + shift)) * 0.012 * m.pace + fore * 0.05, fore * 0.09 - back * 0.05);
      inner.rotation.set((-back * 14 + fore * 12) * DEG, (Math.sin(t * 0.7 + shift) * Math.sin(t * 0.33 + shift * 2) * 26 * (1 - m.pace)) * DEG, Math.sin(phase + shift) * 4 * m.pace * DEG);
    } else {
      inner.position.set(0, 0, fore * 0.06 - back * 0.07);
      inner.rotation.set((-back * 5 + fore * 3) * DEG, Math.sin(t * 0.43) * Math.sin(t * 0.19) * 12 * (1 - m.pace) * DEG, 0);
    }
  };
}
