// Pictures every effect takes its detail from: a block of noise for smoke and fire with real depth,
// and the net of cells on a shield. Both are worked out once, from seeded numbers.

import * as THREE from 'three';
import { seeded } from '../scenery/kit.js';

const N = 48;
/** Red: big round billows. Green: finer ones. Both repeat in all three directions. */
function block() {
  const rand = seeded(4711), data = new Uint8Array(N * N * N * 2), smooth = Float32Array.from({ length: N }, () => 0);
  const billows = (cells) => { // 1 at the middle of a billow, 0 at the border between two
    const px = new Float32Array(cells ** 3).map(() => rand()), py = px.map(() => rand()), pz = px.map(() => rand()), out = new Float32Array(N ** 3), s = cells / N;
    for (let z = 0, k = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
      const fx = x * s, fy = y * s, fz = z * s, cx = fx | 0, cy = fy | 0, cz = fz | 0; let near = 9;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const i = ((cx + a + cells) % cells) + cells * (((cy + b + cells) % cells) + cells * ((cz + c + cells) % cells)), dx = px[i] + cx + a - fx, dy = py[i] + cy + b - fy, dz = pz[i] + cz + c - fz, d = dx * dx + dy * dy + dz * dz; if (d < near) near = d;
      }
      out[k] = 1 - Math.min(1, Math.sqrt(near));
    }
    return out;
  };
  const cloud = (cells) => {
    const g = new Float32Array(cells ** 3).map(() => rand()), out = new Float32Array(N ** 3); for (let i = 0; i < N; i++) { const f = ((i * cells) / N) % 1; smooth[i] = f * f * (3 - 2 * f); }
    for (let z = 0, k = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, k++) {
      const x0 = ((x * cells) / N) | 0, y0 = ((y * cells) / N) | 0, z0 = ((z * cells) / N) | 0, x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells, z1 = (z0 + 1) % cells, at = (a, b, c) => g[a + cells * (b + cells * c)], u = smooth[x], v = smooth[y], w = smooth[z], m = (a, b, q) => a + (b - a) * q;
      out[k] = m(m(m(at(x0, y0, z0), at(x1, y0, z0), u), m(at(x0, y1, z0), at(x1, y1, z0), u), v), m(m(at(x0, y0, z1), at(x1, y0, z1), u), m(at(x0, y1, z1), at(x1, y1, z1), u), v), w);
    }
    return out;
  };
  const stretch = (f) => { let a = Infinity, b = -Infinity; for (const v of f) { if (v < a) a = v; if (v > b) b = v; } return f.map((v) => (v - a) / (b - a)); };
  const b4 = billows(4), b8 = billows(8), b16 = billows(16), c3 = cloud(3), c6 = cloud(6), one = stretch(b4.map((v, i) => v * 0.55 + b8[i] * 0.27 + c3[i] * 0.4)), two = stretch(b8.map((v, i) => v * 0.55 + b16[i] * 0.32 + c6[i] * 0.3));
  for (let i = 0; i < one.length; i++) { data[i * 2] = one[i] * 255; data[i * 2 + 1] = two[i] * 255; }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
/** A ball covered in even cells, unrolled. Red: distance to the nearest border. Green: a number for each cell. */
function net() {
  const W = 256, H = 128, count = 110, P = [], data = new Uint8Array(W * H * 4);
  for (let i = 0; i < count; i++) { const y = 1 - (2 * i + 1) / count, q = Math.sqrt(1 - y * y), a = i * 2.399963; P.push([Math.sin(a) * q, y, Math.cos(a) * q]); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = ((i + 0.5) / W) * Math.PI * 2, b = ((j + 0.5) / H) * Math.PI, y = Math.cos(b), q = Math.sin(b), x = Math.sin(a) * q, z = Math.cos(a) * q; let one = -2, two = -2, who = 0;
    for (let n = Math.max(0, Math.floor(((1 - y) / 2 - 0.13) * count)), end = Math.min(count, Math.ceil(((1 - y) / 2 + 0.13) * count)); n < end; n++) { const d = x * P[n][0] + y * P[n][1] + z * P[n][2]; if (d > one) { two = one; one = d; who = n; } else if (d > two) two = d; }
    const k = (j * W + i) * 4; data[k] = Math.min(1, (one - two) * 16) * 255; data[k + 1] = ((who * 0.618034) % 1) * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, W, H); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
let made = null;
export const detail = () => (made ||= { uVol: { value: block() }, uNet: { value: net() }, uSteps: { value: 16 } });

/** Shader text on top of the one in effects/air.js. `heat` is how something of a colour glows from barely warm (0) to white-hot (1). */
export const MORE = `
  uniform sampler3D uVol; uniform sampler2D uNet; uniform float uSteps;
  vec3 heat( float t, vec3 c ) { t = clamp( t, 0.0, 1.0 ); return pow( max( c, vec3( 0.012 ) ), vec3( mix( 2.3, 0.16, t * ( 0.55 + 0.45 * t ) ) ) ) * smoothstep( -0.05, 0.3, t ); }
  vec2 vol( vec3 p ) { return textureLod( uVol, p, 0.0 ).rg; }
  float dither() { return fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ); }
`;
