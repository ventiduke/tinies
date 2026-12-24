// What every effect shares: one picture of noise, and the light of the place it happens in.
// Flames, smoke, water and ice take their detail from the noise and their shine from the light, which
// is what sets them apart from the flat-coloured world around them.

import * as THREE from 'three';
import { seeded, shared } from '../scenery/kit.js';

const SIZE = 256;
/** Red and green: two different soft clouds. Blue: distance to the nearest of many points. Alpha: distance to the border between them. All repeat. */
function noisePicture() {
  const rand = seeded(9107), data = new Uint8Array(SIZE * SIZE * 4), smooth = (t) => t * t * (3 - 2 * t);
  const cloud = (first) => {
    const sum = new Float32Array(SIZE * SIZE);
    for (let o = 0, cells = first, amp = 0.5; o < 5; o++, cells *= 2, amp *= 0.55) {
      const grid = Float32Array.from({ length: cells * cells }, () => rand());
      for (let y = 0; y < SIZE; y++) {
        const fy = (y / SIZE) * cells, y0 = Math.floor(fy), ty = smooth(fy - y0), a = y0 * cells, b = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < SIZE; x++) { const fx = (x / SIZE) * cells, x0 = Math.floor(fx), x1 = (x0 + 1) % cells, tx = smooth(fx - x0), p = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * tx, q = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * tx; sum[y * SIZE + x] += (p + (q - p) * ty) * amp; }
      }
    }
    let low = Infinity, high = -Infinity; for (const v of sum) { if (v < low) low = v; if (v > high) high = v; }
    return sum.map((v) => (v - low) / (high - low));
  };
  const one = cloud(4), two = cloud(8), N = 8, px = [], py = [];
  for (let i = 0; i < N * N; i++) { px.push((i % N) + 0.1 + 0.8 * rand()); py.push(Math.floor(i / N) + 0.1 + 0.8 * rand()); }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const fx = (x / SIZE) * N, fy = (y / SIZE) * N, cx = Math.floor(fx), cy = Math.floor(fy); let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = (cx + i + N) % N, gy = (cy + j + N) % N, k = gy * N + gx, d = Math.hypot(px[k] - gx + cx + i - fx, py[k] - gy + cy + j - fy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const k = y * SIZE + x; data[k * 4] = one[k] * 255; data[k * 4 + 1] = two[k] * 255; data[k * 4 + 2] = Math.min(1, f1) * 255; data[k * 4 + 3] = Math.min(1, f2 - f1) * 255;
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const colour = (hex) => ({ value: new THREE.Color(hex) });
/** For every effect shader. Colours are the ones seen on screen. */
export const light = {
  uTime: shared.time, uNoise: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunV: { value: new THREE.Vector3(0, 1, 0) },
  uSunC: colour('#fff'), uDim: colour('#889'), uTop: colour('#8bf'), uLow: colour('#ccc'), uEarth: colour('#564'),
};
let place = 'day';
/** By day a fire hardly lights up its surroundings, at night it does. */
export const lampPower = () => ({ home: 0.4, day: 0.22, night: 1 })[place];
const LIGHTS = {
  home: ['#ffe6c4', '#a58c8a', '#8fb6e4', '#ffdcb0', '#6a5c3c'],
  day: ['#fffdf4', '#93a4b4', '#7cc0f6', '#eef6f4', '#5d6c3a'],
  night: ['#b4cdf4', '#33507a', '#2b4688', '#6fa6cc', '#16323c'],
};
export function setLight(where, sunDirection) {
  place = where;
  light.uNoise.value ||= noisePicture();
  [light.uSunC, light.uDim, light.uTop, light.uLow, light.uEarth].forEach((u, i) => u.value.set(LIGHTS[place][i]).convertLinearToSRGB());
  light.uSun.value.copy(sunDirection).normalize();
}
/** The sun goes on, the colours stay. */
export function turnSun(to) { light.uSun.value.copy(to).normalize(); }
export function turnLight(camera) { light.uSunV.value.copy(light.uSun.value).transformDirection(camera.matrixWorldInverse); }

/** Shader text shared by the effects. `sky` is what a smooth surface reflects in a direction. */
export const GLSL = `
  uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSun, uSunV, uSunC, uDim, uTop, uLow, uEarth;
  vec3 sky( vec3 d ) { vec3 c = mix( uLow, uTop, smoothstep( 0.02, 0.7, d.y ) ); return mix( uEarth, c, smoothstep( -0.12, 0.06, d.y ) ); }
  vec3 hot( float t ) { return clamp( vec3( t * 2.3, t * 1.55 - 0.3, t * t * t * 1.9 - 0.55 ), 0.0, 1.0 ); } // the colour of something glowing with heat
`;
/** Colours in effect shaders are already screen colours, and shaders blend them with the strength multiplied in. */
export const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
